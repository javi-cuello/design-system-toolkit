#!/usr/bin/env node
// tools/component-contract/to-figma.mjs: the plan a contract is drawn from.
import { sourceOf } from './source-of.mjs';
import { resetOverridesOf } from '../shared/overrides.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { trackSizes, writesNoTextFace, lendable, lentSince, hiddenVarKeys, hiddenStyleKeys, styleValuesOf, preferredKeys, DEADLINES, HEARD, dashedFor, runCode, makeProps, pairProps, propKeyFor, faceFor, drawingPage, sizingAxes, varNamer, plan, ownPartsByName, withOwnParts, ownUnmatched, figmaSide, pluginCode, verify, writeDrawn, variantKeys, needs, roundTrip, BEFORE, AFTER, FAILED, unansweredOf, PATCH_BEFORE, PATCH_AFTER, PATCH_FAILED, namedByKey, keyedNames, keptWhole, modeSets, DRAWN_SET, styleColours, styleIdsOf, arrangementOf, setStroke, placeVariants, LOOKUP, lookupWants, keptFor, covers, clearedLook, blendLook, inWordsOf, imageOptionOf, drawSettings, storeKeys, styleFontsOf, textVarsOf, drawRun, shownInside, holdsAt, drawnPageOf, MADE, READBACK, lookupPaged, drawRoute, chooseRoute, wholeAtOf, modeCopiesCode, recordsByName, byIds, ownInPlaced } from './to-figma.mjs';
import { lendCode, nameCode } from './lend.mjs';
import { isDeepStrictEqual } from 'node:util';
import { NS as DATA_NS, LAPSE } from './cloud-draw.mjs';

// the patch's own function on its own, with what the plugin code gives it by name
const patchSource = `((trackSizes) => { ${PATCH_AFTER.match(/^const (RUNS|FIELDS|PLACE|TRACKS) = .*;$/gm).join('\n')}
return ${PATCH_AFTER.slice(PATCH_AFTER.indexOf('await (') + 'await ('.length, PATCH_AFTER.indexOf(')(__res, __target'))}; })(${trackSizes.toString()})`;
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
// DELIBERATE source reads, the only ones in this file: wiring the drawing cannot show offline (a lookup in the library's own
// file, a command-line reader, a busy answer the stand-in never gives), each held as one named clause of the source
// (`toFigmaSource`, below the last assert: what each clause holds is named there). What a placed instance holds inside is no
// longer one: the stand-in's instances take a clone of their main's layers, and those drawings are asserted on the output
// (a DELIBERATE clause says two statements follow one another, whatever the line breaks and indentation between them: formatting is no contract)
const inOrder = (src, a, b) => { const i = src.indexOf(a); return i >= 0 && src.slice(i + a.length).trimStart().startsWith(b); };
const toFigmaSource = () => fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8');
// the drawing run against the stand-in for Figma (offline-figma.mjs): what each node it makes is, and what the drawing set on it
// (`at(name)`: the node a part of that name made); a drawing the stand-in refuses throws, said
// (every name any Figma node type has, from the typings: a read of one no type has, Figma refuses, so the stand-ins here do)
const ANY_NODE = new Set(Object.values(JSON.parse(fs.readFileSync(new URL('./figma-nodes.json', import.meta.url), 'utf8')).types).flatMap((x) => [...x.props, ...x.methods]));
const drawnOffline = async (contract, keys = {}, fakeOpts = {}) => { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const r = await runOffline(pluginCode(contract, keys), fakeFigma(fakeOpts)); if (r.error) throw new Error(r.error);
  return { ...r, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
// (its root lays its parts out in a row, as a contract states it: a box with no layout whose parts carry no point is said, no-guess audit row 30)
// (a walked contract's variables come by its walk's table, by key, snapshot 0.135.0 on: keys a test gives by name, given
// so too, each name's one variable of that key)
const byTable = (vars, more = {}) => ({ vars, idsRecorded: true, varTable: Object.fromEntries(Object.entries(vars).map(([n, k]) => [n, [{ id: `V:${k}`, key: k, collectionId: 'C:0', collection: null }]])), ...more });
const bare = (anatomy, extra = {}) => ({ contract: 1, component: 'X', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, ...anatomy }, ...extra });

const contract = { contract: 1, component: 'chip',
  props: { label: { type: 'string', figma: 'Label' }, icon: { type: 'boolean', default: true, figma: 'Icon', shows: ['icon'] },
    deletable: { type: 'boolean', default: false, figma: 'Deletable' }, feedback: { type: 'enum', values: ['danger', 'neutral'], default: 'neutral', figma: 'Feedback' } },
  anatomy: { root: { kind: 'container', layout: { padding: { end: 'Spacing/8' } }, background: 'B/neutral' }, icon: { kind: 'graphic', parent: 'root', order: 0, width: 16 }, label: { kind: 'text', parent: 'root', order: 1, content: '{label}' } },
  variants: [{ when: { feedback: 'danger' }, set: { 'root.background': 'B/danger' } },
    { when: { icon: false }, remove: ['icon'], set: { 'label.order': 0 } },
    { when: { deletable: true }, add: { close: { kind: 'graphic', parent: 'root', order: 2, width: 16, asset: 'x' } }, set: { 'root.layout': { padding: { end: 'Spacing/4' } } } }] };
const p = plan(contract, { axisOrder: ['Size', 'Role', 'Feedback', 'Disabled', 'State'] });
ok('a boolean that only shows layers stays a boolean; one that also restyles is a True/False axis; axes after booleans, Feedback in figma-standard rule 1\'s place',
  JSON.stringify(p.booleans.map(({ figma, default: d }) => ({ figma, default: d }))) === '[{"figma":"Icon","default":true}]' && JSON.stringify(p.axes) === '["Deletable","Feedback"]');
ok('one variant per axis combination, the default first, values as the library writes them',
  p.variants.length === 4 && p.variants[0].name === 'Deletable=False, Feedback=Neutral' && p.variants.some((v) => v.name === 'Deletable=True, Feedback=Danger'));
const dd = p.variants.find((v) => v.name === 'Deletable=True, Feedback=Danger').anatomy;
ok('each variant drawn with every boolean on, the layers a boolean shows marked with it, text bound to its prop',
  dd.root.background === 'B/danger' && dd.close.asset === 'x' && dd.icon.shownBy === 'Icon' && !dd.label.shownBy && dd.label.textKey === 'label' && dd.label.text === undefined && dd.root.layout.padding.end === 'Spacing/4');
// a boolean the editor links to its part (shows) with no variant that removes it: still bound to that part's visibility
const linked = plan({ contract: 1, component: 'tag', props: { showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['icon'] } },
  anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/check' } }, variants: [] }, {});
ok('a part a boolean shows is bound to it, though no variant removes it', linked.variants[0].anatomy.icon.shownBy === 'Show icon' && !linked.variants[0].anatomy.root.shownBy);
// (2026-12-02: a main is drawn with every boolean on; an absolute part took the place a boolean's entry gives it, a
// loading button's spinner at its place beside an icon Show icon (off by default) does not show)
{ const b = plan({ contract: 1, component: 'btn', props: { showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['icon'] }, state: { type: 'enum', values: ['rest', 'loading'], default: 'rest', figma: 'State' } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/check' } },
    variants: [{ when: { showIcon: false }, remove: ['icon'] },
      { when: { state: 'loading' }, add: { spin: { kind: 'container', parent: 'root', position: 'absolute', absolute: { x: 21, y: 10 } } } },
      { when: { showIcon: true, state: 'loading' }, set: { 'spin.absolute': { x: 35, y: 10 } } }] }, {});
  const loading = b.variants.find((v) => /State=Loading/i.test(v.name));
  ok('an absolute part rests where the booleans\' defaults place it', b.booleans.some((x) => x.key === 'showIcon') && loading && loading.anatomy.spin.absolute.x === 21); }
// a label's Optional: Indicator takes the layer away when required, and the contract adds it back when not
const optional = plan({ contract: 1, component: 'label', props: { indicator: { type: 'boolean', default: true, figma: 'Indicator', shows: ['mark'] }, required: { type: 'boolean', default: true, axis: true, figma: 'Required' } },
  anatomy: { root: { kind: 'container' }, mark: { kind: 'text', parent: 'root', content: '*' } },
  variants: [{ when: { indicator: false }, remove: ['mark'] }, { when: { indicator: false, required: false }, add: { mark: { kind: 'text', parent: 'root', content: 'Optional' } } }] }, {});
const req = (v) => optional.variants.find((x) => x.name === `Required=${v}`).anatomy.mark;
ok('a boolean is bound only in the variants where turning it off takes its layer away', req('True').shownBy === 'Indicator' && !req('False').shownBy);
const both = plan({ contract: 1, component: 'tag', props: { a: { type: 'boolean', default: true, figma: 'A', shows: ['x'] }, b: { type: 'boolean', default: true, figma: 'B' } },
  anatomy: { root: { kind: 'container' }, x: { kind: 'text', parent: 'root', content: 'x' } }, variants: [{ when: { a: false, b: false }, remove: ['x'] }] }, {});
ok('a remove that also asks another boolean off leaves the layer bound to the one that shows it', both.variants[0].anatomy.x.shownBy === 'A');
const loading = plan({ contract: 1, component: 'button', props: { loading: { type: 'boolean', default: false, figma: 'Loading' } },
  anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Label' } },
  variants: [{ when: { loading: true }, add: { spinner: { kind: 'graphic', parent: 'root' } }, remove: ['label'] }] }, {});
ok('a boolean that hides a layer when on is an axis, so that layer is drawn where it is off', loading.axes.includes('Loading') && !loading.booleans.length && loading.variants.some((v) => v.anatomy.label));
const closed = plan({ contract: 1, component: 'dialog', props: { open: { type: 'boolean', default: true, figma: 'Open' } },
  anatomy: { root: { kind: 'container' }, body: { kind: 'container', parent: 'root' } }, variants: [{ when: { open: false }, remove: ['root', 'body'] }] }, {});
ok('a prop that takes the whole component away is not drawn: Figma cannot hide a component\'s root', !closed.booleans.length && !closed.axes.length && closed.variants.length === 1 && !closed.variants[0].anatomy.root.shownBy && /^Open /.test(closed.notDrawn[0]));
const hidden = plan({ contract: 1, component: 'toast', props: { state: { type: 'enum', values: ['rest', 'hover', 'hidden'], default: 'rest', figma: 'State' } },
  anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'hidden' }, remove: ['root'] }] }, {});
ok('an enum keeps its axis and drops only the value that takes the component away', hidden.axes.includes('State') && hidden.variants.length === 2 && hidden.variants.every((v) => !/hidden/.test(v.name)) && hidden.notDrawn[0] === 'State=hidden (takes the whole component away)');
const named = plan({ contract: 1, component: 'tag', props: { showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['showIconIcon', 'showMore'] } },
  anatomy: { root: { kind: 'container' }, showIconIcon: { kind: 'container', parent: 'root' }, showMore: { kind: 'container', parent: 'root' } }, variants: [] }, {});
// 2026-12-23: the layer's own name is the one the contract records (derive's, always, for a layer a boolean shows), never
// cut from its id by the boolean's name; one recorded without is drawn by its id's words and said
ok('a shown layer with no name recorded is drawn by its id\'s words, and said where the id may hold its boolean\'s name', named.variants[0].anatomy.showIconIcon.name === 'Show icon icon' && named.variants[0].anatomy.showMore.name === 'Show more'
  && named.unheld.filter((x) => /'s name: /.test(x)).join() === "showIconIcon's name: the contract records none, and its id may hold its boolean's (Show icon), drawn as Show icon icon", JSON.stringify([named.variants[0].anatomy, named.unheld]));
{ const { derive } = createRequire(import.meta.url)('./derive.cjs'), layer = (name, children = []) => ({ name, type: 'FRAME', w: 20, h: 20, children }), tag = (...children) => ({ type: 'COMPONENT', w: 80, h: 20, layout: 'HORIZONTAL', children });
  const c = derive({ name: 'Tag', id: '1:1', props: { 'Show icon': 'BOOLEAN', Size: ['Large'] }, variants: [{ name: 'Size=Large', ...tag(layer('Body')) }, { name: 'Size=Large, Show icon=True', ...tag(layer('Icon'), layer('Body')) }] }, []);
  const p = plan(c, {});
  const own = { ...c.anatomy, ...Object.assign({}, ...c.variants.map((v) => v.add || {})) }.showIconIcon;
  ok('derive records the own name of the layer a boolean shows, and the drawing takes it, nothing said', own && own.name === 'Icon' && p.variants[0].anatomy.showIconIcon.name === 'Icon' && !p.unheld.some((x) => /'s name: /.test(x)), JSON.stringify([c, p.unheld])); }
// one a boolean on by default shows is in the variant read back already, so read back by its own name: it keeps it whole
const spaced = plan({ contract: 1, component: 'button', props: { icon: { type: 'boolean', default: true, figma: 'Icon', shows: ['content/iconSpacer'] }, gap: { type: 'boolean', default: false, figma: 'Gap', shows: ['content/gapSpacer'] } },
  anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/iconSpacer': { kind: 'graphic', parent: 'content' }, 'content/gapSpacer': { kind: 'graphic', parent: 'content' } }, variants: [] }, {});
ok('a layer a boolean on by default shows is read back in the base, by its id: only one off by default is said', spaced.variants[0].anatomy['content/iconSpacer'].name === 'Icon spacer' && spaced.variants[0].anatomy['content/gapSpacer'].name === 'Gap spacer' && spaced.unheld.filter((x) => /'s name: /.test(x)).length === 1);
// the properties are made in the contract's order, which Figma's panel keeps: Show icon, the Icon it reveals, then Label
const chipContract = { contract: 1, component: 'chip', props: { showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['icon'] }, icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, label: { type: 'string', default: 'Label', figma: 'Label' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figma: 'State' } },
  anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/check' } }, variants: [] };
const chip = plan(chipContract, {});
{ const { fakeFigma, runOffline } = await import('./offline-figma.mjs'), f = fakeFigma(), r = await runOffline(pluginCode(chipContract, {}), f), set = f.nodes.find((n) => n.type === 'COMPONENT_SET');
  const made = Object.keys(set.componentPropertyDefinitions).map((k) => k.split('#')[0]);
  ok('the properties are made in the contract\'s order', JSON.stringify(chip.order) === '["showIcon","icon","label","state"]' && !r.error && made.indexOf('Show icon') >= 0 && made.indexOf('Show icon') < made.indexOf('Label'), JSON.stringify([r.error, made])); }
// two props of one Figma name (Title the boolean, Title the words, keyed title and title_2): two properties, each layer
// linked to its own by key, and the drawing makes, keys and links them by key, never by the name they share
const twin = plan({ contract: 1, component: 'card', props: { title: { type: 'boolean', default: true, figma: 'Title', shows: ['heading'] }, title_2: { type: 'string', default: 'Title', figma: 'Title' } },
  anatomy: { root: { kind: 'container' }, heading: { kind: 'text', parent: 'root', content: '{title_2}' } }, variants: [] }, {});
ok('two props of one name are two properties, each layer linked to its own by key', JSON.stringify(twin.order) === '["title","title_2"]'
  && twin.booleans.map((b) => b.key).join() === 'title' && twin.text.map((t) => t.key).join() === 'title_2'
  && twin.variants[0].anatomy.heading.shownKey === 'title' && twin.variants[0].anatomy.heading.textKey === 'title_2');
// the drawing's properties made by makeProps, the plugin's own (inlined): one per key, each with the default the contract
// states; a swap's default the drawn instance of the main the contract names by key; none stated, the property not made
// and said (2026-12-11, no-guess audit rows 20 and 91: a swap took the first drawn instance's main, a text its name)
{
  const made = [], set = { addComponentProperty: (n, type, d) => { made.push(`${n} ${type} ${d}`); return `${n}#${made.length}`; } };
  const icon = { type: 'INSTANCE' }, comps = [{ anatomy: { icon: { swapProps: ['icon'] } }, nodes: { icon } }];
  const P = { order: ['title', 'icon', 'title_2'], booleans: [{ key: 'title', figma: 'Title', default: true }], text: [{ key: 'title_2', figma: 'Title', default: 'Hello' }], swaps: [{ key: 'icon', figma: 'Icon', default: '1111111111111111111111111111111111111111' }] };
  const refs = {}, defaults = new Map(), missing = new Set();
  makeProps(P, set, comps, new Map([[icon, { id: 'M:1', key: '1111111111111111111111111111111111111111' }]]), refs, defaults, missing);
  // covers to-figma: instance-swap
  ok('makeProps: two props of one name are two properties, each kept by its key; a swap defaults to the drawn instance of the main it names',
    made.join() === 'Title BOOLEAN true,Icon INSTANCE_SWAP M:1,Title TEXT Hello' && JSON.stringify(refs) === '{"title":"Title#1","icon":"Icon#2","title_2":"Title#3"}' && defaults.get('icon') === 'M:1' && !missing.size);
  const made2 = [], set2 = { addComponentProperty: (n, type, d) => { made2.push(`${n} ${type} ${d}`); return n; } }, m2 = new Set();
  makeProps({ order: ['t', 'b', 's', 'o'], booleans: [{ key: 'b', figma: 'B' }], text: [{ key: 't', figma: 'T' }], swaps: [{ key: 's', figma: 'S' }, { key: 'o', figma: 'O', default: '2222222222222222222222222222222222222222' }] }, set2, comps.map((c) => ({ ...c, anatomy: { icon: { swapProps: ['s', 'o'] } } })), new Map([[icon, { id: 'M:1', key: '1111111111111111111111111111111111111111' }]]), {}, new Map(), m2);
  ok('makeProps: a text, boolean or swap whose default the contract does not state is not made, said; a swap whose default no drawn instance places, said',
    !made2.length && [...m2].length === 4 && [...m2].some((m) => /^S \(an instance swap property whose default is not recorded/.test(m)) && [...m2].some((m) => /^O \(no instance of its default 2222222222222222222222222222222222222222 drawn\)/.test(m)) && [...m2].some((m) => /^T \(a text property with no default/.test(m)), JSON.stringify([...m2]));
}
// an update in place pairs each drawn property with one of the library's of its name and type, once
{
  const lib = { 'Title#1:1': { type: 'BOOLEAN' }, 'Title#1:2': { type: 'TEXT' }, 'Old#1:3': { type: 'TEXT' }, Size: { type: 'VARIANT' } };
  const a = pairProps(lib, { 'Title#9:1': { type: 'BOOLEAN' }, 'Title#9:2': { type: 'TEXT' }, Size: { type: 'VARIANT' } });
  const b = pairProps({ 'Title#1:1': { type: 'TEXT' }, 'Title#1:2': { type: 'TEXT' } }, { 'Title#9:1': { type: 'TEXT' } });
  ok('pairProps: two of one name and two types are each paired by type, the one no drawn property is gone; two of one name and type are ambiguous, never paired by order (no-guess audit row 52)',
    JSON.stringify([...a.paired]) === '[["Title#9:1","Title#1:1"],["Title#9:2","Title#1:2"]]' && JSON.stringify(a.gone) === '["Old#1:3"]' && !a.ambiguous.length
    && !b.paired.size && !b.gone.length && JSON.stringify(b.ambiguous) === '["Title (TEXT)"]', JSON.stringify([[...b.paired], b.gone, b.ambiguous]));
}
// a nested instance's `with`, by the property's name and the value's type
{
  // (an instance's componentProperties, as the plugin reads them: a type and a value, no variant options)
  const defs = { 'Title#1:2': { type: 'BOOLEAN', value: true }, 'Title#1:1': { type: 'TEXT', value: 'x' }, Size: { type: 'VARIANT', value: 'Small' }, 'Mark#2:1': { type: 'BOOLEAN', value: true }, 'Mark#2:2': { type: 'BOOLEAN', value: false } };
  ok('propKeyFor: a yes-or-no sets the boolean of its name, words or a number the text; a variant alone of its name is it; of several none fits, none',
    propKeyFor(defs, 'Title', false) === 'Title#1:2' && propKeyFor(defs, 'Title', 'True') === 'Title#1:2' && propKeyFor(defs, 'Title', 'Hello') === 'Title#1:1' && propKeyFor(defs, 'Title', 3) === 'Title#1:1'
    && propKeyFor(defs, 'Size', 'Large') === 'Size' && propKeyFor(defs, 'Mark', 'Hello') === undefined && propKeyFor(defs, 'Gone', 1) === undefined);
  // (report 6aa4c324: the first of two that fit was taken, by the order Figma lists them in)
  const twins = { 'Label#1:2': { type: 'TEXT' }, 'Label#1:3': { type: 'TEXT' }, 'Mark#2:1': { type: 'TEXT' }, 'Mark#2:2': { type: 'INSTANCE_SWAP' } };
  ok('propKeyFor: of several one value fits, none is taken, whichever comes first (report 6aa4c324)', propKeyFor(twins, 'Label', 'Hello') === undefined && propKeyFor(twins, 'Mark', 'Hello') === undefined);
}
// a layer a boolean on by default shows is not said nameless, though another boolean of its name is off by default
{
  const two = plan({ contract: 1, component: 'card', props: { title: { type: 'boolean', default: false, figma: 'Title', shows: ['titleMark'] }, title_2: { type: 'boolean', default: true, figma: 'Title', shows: ['titleIcon'] } },
    anatomy: { root: { kind: 'container' }, titleMark: { kind: 'container', parent: 'root' }, titleIcon: { kind: 'container', parent: 'root' } }, variants: [] }, {});
  ok('a boolean off by default is known by its key, not its name', two.unheld.filter((x) => /'s name: /.test(x)).map((x) => x.split("'")[0]).join() === 'titleMark' && two.variants[0].anatomy.titleIcon.name === 'Title icon', JSON.stringify(two.unheld));
}

// a button its own boolean shows, in a row another shows: each linked to its own
const rowed = plan({ contract: 1, component: 'bar', props: { showSecond: { type: 'boolean', default: true, figma: 'Show second', shows: ['row/b'] }, showButtons: { type: 'boolean', default: true, figma: 'Show buttons', shows: ['row'] } },
  anatomy: { root: { kind: 'container' }, row: { kind: 'container', parent: 'root' }, 'row/b': { kind: 'instance', parent: 'row', component: 'Button' } },
  variants: [{ when: { showButtons: false }, remove: ['row', 'row/b'] }, { when: { showSecond: false }, remove: ['row/b'] }] }, {});
ok('a layer its own boolean shows is linked to it, not to the one that shows the row it is in', rowed.variants[0].anatomy['row/b'].shownBy === 'Show second' && rowed.variants[0].anatomy.row.shownBy === 'Show buttons');

// what the library drew is drawn back: its own names and spellings, its boolean properties, its swaps
const libC = { contract: 1, component: 'Menu/Item / Default', props: {
  size: { type: 'enum', values: ['lg', 'sm'], figmaValues: ['lg', 'sm'], default: 'lg', figma: 'Size' },
  showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['icon'] },
  i20: { type: 'instance', figma: 'Icon (20)', swaps: ['icon'] }, i16: { type: 'instance', figma: 'Icon (16)', swaps: ['icon'] } },
  anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/x', swappedBy: 'i20' } },
  variants: [{ when: { size: 'sm' }, set: { 'icon.swappedBy': 'i16' } }, { when: { showIcon: true, size: 'sm' }, set: { 'root.width': 40 } }] };
const lib = plan(libC, {});
ok('a name Figma gave is kept, and an option spelt as Figma spells it', lib.name === 'Menu/Item / Default' && lib.variants.map((v) => v.name).join() === 'Size=lg,Size=sm');
ok('a boolean that only shares a layer with an axis stays a property', lib.booleans.some((b) => b.figma === 'Show icon') && !lib.axes.includes('Show icon'));
ok('each swap property is drawn, linked to the instance that is its at each value, or to any that lists it where none is named', lib.swaps.map((x) => x.figma).join() === 'Icon (20),Icon (16)'
  && lib.variants[0].anatomy.icon.swapProps.join() === 'i20' && lib.variants[1].anatomy.icon.swapProps.join() === 'i16'
  && plan({ ...libC, anatomy: { ...libC.anatomy, icon: { ...libC.anatomy.icon, swappedBy: undefined } }, variants: [] }, {}).variants[0].anatomy.icon.swapProps.join() === 'i20,i16');

// the keys an instance records in the snapshot: its set's, by variant name, only for the components asked for
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'to-figma-'));
fs.mkdirSync(path.join(dir, 'chip')); fs.mkdirSync(path.join(dir, 'empty'));
fs.writeFileSync(path.join(dir, 'chip', 'figma.json'), JSON.stringify({ variants: [{ children: [{ type: 'INSTANCE', instanceOf: 'Icon/check / Size=16', instanceOfKey: 'k16', children: [{ type: 'INSTANCE', instanceOf: 'Badge', instanceOfKey: 'kb' }] }, { type: 'INSTANCE', instanceOf: 'Avatar / Size=sm', instanceOfKey: 'ka' }, { type: 'INSTANCE', instanceOf: 'Menu/Item / Default / State=Rest', instanceOfKey: 'km' }] }] }));
const vk = variantKeys(dir, ['Badge', 'Menu/Item / Default'], ['check', 'Label']);
fs.rmSync(dir, { recursive: true, force: true });
ok('the snapshot names each placed component\'s key by its variant, nested ones too, a name holding " / " whole, a swap\'s by its last name, and only those asked for',
  JSON.stringify(vk) === '{"Icon/check":{"Size=16":"k16"},"Badge":{"Badge":"kb"},"Menu/Item / Default":{"State=Rest":"km"}}');

{
  // a focus ring at a point, stretched with its box: constrained only once the box has its final size (constrained
  // before, the box shrinking to hug its contents flipped it, off its box)
  const code = pluginCode(contract, {});
  ok('a part\'s constraints are set after every box has its final size', code.indexOf("if (e.constraints && 'constraints' in n) n.constraints =") > code.indexOf('toStyle.map'));
}
ok('the plugin code carries each distinct element once', (pluginCode(contract, {}).match(/"kind":"text"/g) || []).length === 1);

// the drawing read back: one variant drawn right, one with a colour bound to the wrong variable, one not drawn
const vp = { variants: [{ name: 'A', anatomy: { root: { kind: 'container' }, label: { kind: 'text', name: 'Label', typography: 'T/sm', color: 'C/text' } } }, { name: 'B', anatomy: { root: { kind: 'container' }, icon: { kind: 'graphic', name: 'Icon', background: 'C/icon' } } }, { name: 'C', anatomy: { root: { kind: 'container' } } }] };
const rows = verify(vp, { variants: [{ variant: 'A', layers: { Label: { textStyle: 'T/sm', fill: 'C/text' } } }, { variant: 'B', layers: { Icon: { inner: 'C/other' } } }] });
ok('a drawing read back is held to its contract: the same, a different binding, nothing bound, a variant not drawn',
  rows.filter((r) => r.verdict === 'same').length === 2 && rows.find((r) => r.what === 'Icon colour').verdict === 'differs' && rows.find((r) => r.variant === 'C').verdict === 'not drawn');

// a text whose face is its fields is held field by field to what each is bound to, never to a style; words of its own name
// nothing to bind
{ const typed = (typography) => verify({ variants: [{ name: 'A', anatomy: { root: { kind: 'container' }, label: { kind: 'text', name: 'Label', typography, letterSpacing: { token: 'T/track' } } } }] }, { variants: [{ variant: 'A', layers: { '(root)': {}, Label: { textStyle: null, bound: { fontFamily: 'T/family', fontSize: 'T/other' } } } }] }).map((r) => [r.what, r.want, r.got, r.verdict].join('|'));
  ok('a text whose type is fields is read by field: bound as said, bound to another, not bound; one of literal words names no style',
    JSON.stringify(typed({ fontFamily: { token: 'T/family' }, fontSize: 'T/size', lineHeight: 20, fontWeight: 600 })) === JSON.stringify(['Label fontFamily|T/family|T/family|same', 'Label fontSize|T/size|T/other|differs', 'Label letterSpacing|T/track||not bound'])
    && JSON.stringify(typed('literal 18/24 semibold Brand Sans')) === JSON.stringify(['Label letterSpacing|T/track||not bound']), JSON.stringify([typed({ fontFamily: { token: 'T/family' }, fontSize: 'T/size', lineHeight: 20, fontWeight: 600 }), typed('literal 18/24 semibold Brand Sans')])); }
// …and read back run by run: a field bound on a part of the text alone is said so, never as bound (figma-fact:part-bound-reads-as-bound)
{ const alias = (id) => ({ type: 'VARIABLE_ALIAS', id }), label = { type: 'TEXT', name: 'Label', visible: true, fills: [], strokes: [], textStyleId: '', boundVariables: { fontFamily: [alias('v:f')], fontSize: [alias('v:s')] }, getStyledTextSegments: () => [{ boundVariables: { fontFamily: alias('v:f'), fontSize: alias('v:s') } }, { boundVariables: { fontFamily: alias('v:f') } }] };
  const comp = { type: 'COMPONENT', name: 'A', visible: true, fills: [], strokes: [], children: [label] }, was = globalThis.figma;
  globalThis.figma = { loadAllPagesAsync: async () => {}, root: { children: [] }, getNodeByIdAsync: async () => comp, variables: { getVariableByIdAsync: async (id) => ({ id, name: { 'v:f': 'T/family', 'v:s': 'T/size' }[id] }) }, getStyleByIdAsync: async () => null };
  let back; try { back = await new (async () => {}).constructor(`const DATA_NS = 'x'; return (${READBACK.toString()})('Chip', '1:1');`)(); } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; }
  ok('a text read back names what each field is bound to, run by run', JSON.stringify(back.variants[0].layers.Label.bound) === JSON.stringify({ fontFamily: 'T/family', fontSize: 'T/size, none' }), JSON.stringify(back)); }
// a boolean is off by default only where the contract says so: with none recorded, its layer is not said nameless
{ const said = (d) => plan({ component: 'Chip', props: { showIcon: { type: 'boolean', figma: 'Show icon', shows: ['showIconMark'], ...d } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, showIconMark: { kind: 'container', parent: 'root', order: 0 } }, variants: [{ when: { showIcon: false }, remove: ['showIconMark'] }] }).unheld.filter((x) => /'s name: /.test(x)).length;
  ok('a shown layer is said nameless only where its boolean is recorded off by default', said({ default: false }) === 1 && said({ default: true }) === 0 && said({}) === 0, JSON.stringify([said({ default: false }), said({ default: true }), said({})])); }

const ip = { variants: [{ name: 'A', anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', name: 'Icon', component: 'Icon/check' }, badge: { kind: 'instance', name: 'Badge', component: 'Badge' } } }] };
ok('an instance is of its component by name or, as a swap names it, by its last name; another name differs',
  verify(ip, { variants: [{ variant: 'A', layers: { '(root)': {}, Icon: { instanceOf: 'check' }, Badge: { instanceOf: 'Tag' } } }] }).map((r) => r.verdict).join() === 'same,differs');

// the set's grid: a row per combination of the axes but the last, a column per value of the last
const gp = plan({ contract: 1, component: 'g', props: { a: { type: 'enum', values: ['p', 'q'], default: 'p', figma: 'A' }, b: { type: 'enum', values: ['r', 's', 't'], default: 'r', figma: 'B' } },
  anatomy: { root: { kind: 'container' } }, variants: [], invalid: [{ a: 'q', b: 's' }] }, {});
ok('each variant has its cell in the set\'s grid; one not drawn leaves its cell empty, the rest of its row in their columns',
  gp.rows === 2 && gp.cols === 3 && JSON.stringify(gp.variants.find((v) => v.name === 'A=Q, B=T').cell) === '[1,2]' && gp.variants.length === 5);
ok('the plugin code carries each variant\'s cell', /"cell":\[1,2\]/.test(pluginCode({ ...gp, contract: 1, component: 'g', props: { a: { type: 'enum', values: ['p', 'q'], default: 'p', figma: 'A' }, b: { type: 'enum', values: ['r', 's', 't'], default: 'r', figma: 'B' } }, anatomy: { root: { kind: 'container' } }, variants: [], invalid: [{ a: 'q', b: 's' }] }, {})));
// the library's own arrangement: each variant at the place its stored spec records in its set, the set at its size
{ const gc = { contract: 1, component: 'g', props: { a: { type: 'enum', values: ['p', 'q'], default: 'p', figma: 'A' }, b: { type: 'enum', values: ['r', 's', 't'], default: 'r', figma: 'B' } },
    anatomy: { root: { kind: 'container' } }, variants: [], invalid: [{ a: 'q', b: 's' }] };
  const names = plan(gc, {}).variants.map((v) => v.name);
  // a made-up stored spec: the library names its axes in its own order, a boolean's flip (no place: not a child of
  // the set) beside them
  const at = { 'A=P, B=R': [20, 20], 'A=P, B=S': [160, 20], 'A=P, B=T': [300, 20], 'A=Q, B=R': [20, 100], 'A=Q, B=T': [300, 100] };
  const stored = { name: 'G', set: { w: 420, h: 160 }, variants: [...Object.entries(at).map(([n, [x, y]]) => ({ name: n.split(', ').reverse().join(', '), type: 'COMPONENT', w: 100, h: 40, place: { x, y } })), { name: 'B=R, A=P, Icon=False', type: 'COMPONENT', w: 100, h: 40 }] };
  const arr = arrangementOf(stored, names);
  ok('each variant\'s place is read from the stored spec by its axis values, whatever order either names them in, and the set\'s size with them',
    arr && JSON.stringify(arr.set) === '{"w":420,"h":160}' && names.every((n) => arr.places[n]) && JSON.stringify(arr.places['A=Q, B=T']) === '{"x":300,"y":100}');
  const short = { ...stored, variants: stored.variants.filter((v) => v.name !== 'B=T, A=Q') };
  ok('a spec that places only some of the drawn variants, or records no set, gives no arrangement: the grid draws them all',
    arrangementOf(short, names) === null && arrangementOf({ ...stored, set: undefined }, names) === null && arrangementOf(null, names) === null);
  const code = pluginCode(gc, {}, { arrangement: arr });
  ok('the plugin code carries each variant\'s place and the set\'s size; none without an arrangement',
    /"place":\{"x":300,"y":100\}/.test(code) && /"setSize":\{"w":420,"h":160\}/.test(code) && !/"place":|"setSize":/.test(pluginCode(gc, {})));
  // (2026-12-01: a set of one variant, an axis of one value, was always placed by the grid, never at the library's size)
  const one = { contract: 1, component: 'o', props: { a: { type: 'enum', values: ['p'], default: 'p', figmaValues: ['P'], figma: 'A' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const oneArr = arrangementOf({ name: 'O', set: { w: 344, h: 49, layout: 'VERTICAL', pad: [20, 20, 20, 20], gap: 10, sizing: 'FIXED/HUG' }, variants: [{ name: 'A=P', type: 'COMPONENT', w: 304, h: 9, place: { x: 20, y: 20 } }] }, plan(one, {}).variants.map((v) => v.name));
  const single = { ...one, props: { a: { type: 'enum', values: ['p'], default: 'p' } } };
  ok('a set of one variant takes the library\'s arrangement too; a single component, which has no set, none',
    plan(one, {}).asSet && /"setSize":\{"w":344,"h":49/.test(pluginCode(one, {}, { arrangement: oneArr })) && !/"setSize":/.test(pluginCode(single, {}, { arrangement: oneArr })));
  { // (drawn against the stand-in for Figma: the one variant at its place in a set placed by hand, and a set the library lays
    // out itself at its size and layout)
    const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const byHand = arrangementOf({ name: 'O', set: { w: 344, h: 49 }, variants: [{ name: 'A=P', type: 'COMPONENT', w: 100, h: 9, place: { x: 20, y: 30 } }] }, ['A=P']);
    const hand = await runOffline(pluginCode(one, {}, { arrangement: byHand }), fakeFigma()), laid = await runOffline(pluginCode(one, {}, { arrangement: oneArr }), fakeFigma());
    const setOf = (r) => (Object.entries(r.shape || {}).find(([k]) => !k.includes('/')) || [, {}])[1], variantOf = (r) => (Object.entries(r.shape || {}).find(([k]) => k.endsWith('/A=P')) || [, {}])[1];
    // covers to-figma: layout-direction size-fixed size-hug item-spacing padding
    ok('…drawn so: its one variant at its place and the set at the library\'s size by hand, or laid out as the library lays it (its width fixed, its height hugging what it holds)',
      setOf(hand).type === 'COMPONENT_SET' && setOf(hand).width === 344 && setOf(hand).height === 49 && variantOf(hand).x === 20 && variantOf(hand).y === 30
      && setOf(laid).layoutMode === 'VERTICAL' && setOf(laid).width === 344 && setOf(laid).layoutSizingHorizontal === 'FIXED' && setOf(laid).layoutSizingVertical === 'HUG' && setOf(laid).itemSpacing === 10 && setOf(laid).paddingTop === 20, JSON.stringify([hand, laid])); }
  // the image variant is the context document's (variants.imageVariant); unsaid, none, an option that names an image said
  // with the setting to add (2026-12-11, no-guess audit row 65: one such option was taken by its name)
  // (for the library, or by component name, 2026-12-15: one library's image option sits on four different axes, a list
  // item's Leading, a leading element's Type, an avatar's size, an app bar's Configuration: null, none, one left out unsaid)
  const iv = drawSettings({ lib: { tokens: { imageVariant: 'Media=Picture' } } }).imageVariant;
  const holds = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, ...Object.fromEntries(['List item', 'Avatar', 'Chip', 'Card'].map((x, i) => [`p${i}`, { kind: 'instance', component: x, parent: 'root' }])) }, variants: [] };
  const packedIv = (given) => { const m = /"imageVariants":(\{[^}]*\})/.exec(pluginCode(holds, {}, { imageVariant: given })); return m ? JSON.parse(m[1]) : null; };
  ok('the image variant a placed component takes is the settings\', carried to the drawing, for the library or by component name; unsaid, none, never one taken by its name',
    isDeepStrictEqual(packedIv(iv), { 'List item': ['Media', 'Picture'], Avatar: ['Media', 'Picture'], Chip: ['Media', 'Picture'], Card: ['Media', 'Picture'] })
    && isDeepStrictEqual(packedIv({ 'List item': 'Leading=Image', Avatar: 'size=Image', Chip: null }), { 'List item': ['Leading', 'Image'], Avatar: ['size', 'Image'], Chip: null })
    && packedIv(null) === null && isDeepStrictEqual(imageOptionOf('Content', ['Text', 'Photo'], null), { option: null })
    && isDeepStrictEqual(imageOptionOf('Media', ['None', 'Picture'], ['Media', 'Picture']), { option: 'Picture' }) && imageOptionOf('Content', ['Photo'], ['Media', 'Picture']).option === null
    && imageOptionOf('Content', ['Text', 'Photo']).option === null && /no image variant is taken unsaid.*variants\.imageVariant/.test(imageOptionOf('Content', ['Text', 'Photo']).said)
    && imageOptionOf('Content', ['Photo', 'Image']).option === null && /say which in audit-settings variants\.imageVariant/.test(imageOptionOf('Content', ['Photo', 'Image']).said)
    && !('imageVariant' in drawSettings({ lib: {} })));
  // (an entry that is not `Axis=Option` or null is refused naming the setting, never a crash in the plugin; and the drawing
  // places the variant it names, review 2026-12-15)
  ok('…an entry neither "Axis=Option" nor null is refused, naming the setting',
    ['Leading', true, 'Leading=Image=x'].every((bad) => { try { pluginCode(holds, {}, { imageVariant: { 'List item': bad } }); return false; } catch (e) { return /variants\.imageVariant: List item: /.test(e.message); } }));
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const li = bare({ p: { kind: 'instance', parent: 'root', component: 'List item', key: 'k-li', image: true } });
    const known = { 'k-li': { name: 'List item', key: 'k-li', variants: { 'Leading=None': 'k-n', 'Leading=Image': 'k-i' }, defaultVariant: 'Leading=None', props: { Leading: { type: 'VARIANT', variantOptions: ['None', 'Image'], defaultValue: 'None' } } } };
    const placed = async (iv) => { const f = fakeFigma({ known }), r = await runOffline(pluginCode(li, { sets: { 'List item': 'k-li' } }, { imageVariant: iv }), f); if (r.error) throw new Error(r.error); return f.nodes.filter((n) => n.type === 'INSTANCE').map((n) => n.mainComponent && n.mainComponent.name).join(); };
    const [named, unsaid] = [await placed({ 'List item': 'Leading=Image' }), await placed(null)];
    ok('…and a placed component showing an image takes the variant its entry names; unsaid, its default', named === 'Leading=Image' && unsaid === 'Leading=None', JSON.stringify([named, unsaid])); }
  const node = () => ({ x: 0, y: 0 });
  const set = { layoutMode: 'GRID', width: 0, height: 0, resizeWithoutConstraints(w, h) { this.width = w; this.height = h; } };
  const comps = [{ node: node(), place: { x: 20, y: 20 } }, { node: node(), place: { x: 300, y: 100 } }];
  placeVariants(set, comps, { w: 420, h: 160 });
  // covers to-figma: layout-none position-xy
  ok('…and the drawing puts each variant at its place in a set laid out by hand, at the library\'s size',
    set.layoutMode === 'NONE' && comps[1].node.x === 300 && comps[1].node.y === 100 && set.width === 420 && set.height === 160);
  // a set the library lays out itself (snapshot 0.102.0 records its auto layout): laid out so, its variants in the
  // order of their places along it, a variant whose root fills filling it (2026-11-30: drawn by hand, FILL came back FIXED)
  {
    const kids = [];
    const auto = { layoutMode: 'NONE', width: 0, height: 0, resizeWithoutConstraints(w, h) { this.width = w; this.height = h; }, insertChild(i, n) { kids.splice(i, 0, n); } };
    const lower = { node: { name: 'B' }, place: { x: 20, y: 60 }, order: 1, anatomy: { root: { width: 'fill' } } }, upper = { node: { name: 'A' }, place: { x: 20, y: 20 }, order: 0, anatomy: { root: { width: 'fill' } } };
    placeVariants(auto, [lower, upper], { w: 240, h: 120, layout: 'VERTICAL', pad: [20, 20, 20, 20], gap: 0, wrap: false, align: 'MIN/MIN', sizing: 'FIXED/HUG' });
    // covers to-figma: layout-direction padding item-spacing size-fixed size-hug size-fill-cross children-order
    ok('a set the library lays out itself is drawn in that layout, its variants in order, a filling variant FILL',
      auto.layoutMode === 'VERTICAL' && auto.paddingLeft === 20 && auto.itemSpacing === 0 && auto.layoutSizingHorizontal === 'FIXED' && auto.layoutSizingVertical === 'HUG' && auto.width === 240
      && kids.map((n) => n.name).join() === 'A,B' && lower.node.layoutSizingHorizontal === 'FILL' && upper.node.layoutSizingHorizontal === 'FILL' && !('x' in lower.node));
  }
  // a fixed side keeps the library's size: Figma sizes an auto layout set by its sizing when it is resized, so a resize
  // before the sizing is set hugs the variants and the FIXED set after it keeps that hug (2026-11-30: a set drawn 100
  // wide for the library's 498; a wrapping one 1992 for 492, in one line)
  {
    const sized = { layoutMode: 'NONE', width: 0, height: 0, insertChild() {},
      set layoutMode(m) { this._m = m; if (m !== 'NONE') { this.layoutSizingHorizontal = 'HUG'; this.layoutSizingVertical = 'HUG'; } }, get layoutMode() { return this._m; },
      resizeWithoutConstraints(w, h) { this.width = this.layoutSizingHorizontal === 'FIXED' ? w : 100; this.height = this.layoutSizingVertical === 'FIXED' ? h : 56; } };
    placeVariants(sized, [{ node: {}, order: 0, anatomy: { root: {} } }], { w: 498, h: 56, layout: 'HORIZONTAL', pad: [20, 20, 20, 20], gap: 20, wrap: false, align: 'CENTER/CENTER', sizing: 'FIXED/HUG' });
    // covers to-figma: size-fixed size-hug
    ok('an auto layout set\'s fixed side is drawn at the library\'s size, not its variants\' hug', sized.width === 498 && sized.layoutSizingHorizontal === 'FIXED' && sized.layoutSizingVertical === 'HUG', [sized.width, sized.layoutSizingHorizontal]);
  }
  // …in the set's own order, as the walk read its children, never by place: a wrapping row centred puts a short last
  // line's first variant right of the line above's first (by y then x it read in order here, by chance; reversed, not)
  {
    const kids = [];
    const auto = { layoutMode: 'NONE', resizeWithoutConstraints() {}, insertChild(i, n) { kids.splice(i, 0, n); } };
    const v = (name, x, y, order) => ({ node: { name }, place: { x, y }, order, anatomy: { root: {} } });
    placeVariants(auto, [v('C', 70, 60, 0), v('A', 20, 20, 1), v('B', 120, 20, 2)], { w: 240, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, wrap: true, crossGap: 0, align: 'CENTER/MIN', sizing: 'FIXED/HUG' });
    // covers to-figma: children-order
    ok('an auto layout set\'s variants go in the set\'s own order, not their places\'', kids.map((n) => n.name).join() === 'C,A,B', kids.map((n) => n.name));
    const ordered = arrangementOf({ set: { w: 1, h: 1 }, variants: [{ name: 'A=Q, B=R', type: 'COMPONENT', place: { x: 0, y: 0 } }, { name: 'A=P, B=R', type: 'COMPONENT', place: { x: 50, y: 0 } }] }, ['A=P, B=R', 'A=Q, B=R']);
    ok('…the order read from the stored set\'s variants', ordered && ordered.order['A=Q, B=R'] === 0 && ordered.order['A=P, B=R'] === 1, ordered);
  }
  ok('a spec whose variants cannot be read gives no arrangement: the grid draws them all',
    arrangementOf({ set: { w: 1, h: 1 }, get variants() { throw new Error('a broken delta'); } }, names) === null);
  // the walk records no fill, stroke or corner of a set (only its size): the set's own look is the drawing's, in either
  // arrangement
  // the drawing's own stroke on a set takes no room: counted in an auto layout set's layout, every variant sat 1 in and
  // each hugging side grew by 2 (2026-11-30); the walk records no stroke of a set, so none of the library's to follow
  // (a set with no auto layout is drawn, its stroke's room not said: asserted below on the drawing, where the stand-in refuses it)
  // the library's set keeping room for its own stroke (a project's radio: pad 24, every variant at 25, the set 506 x 74
  // for 504 x 72 of padding and variants): drawn taking that room, so each variant sits where the library's does and the
  // set hugs to its size (2026-12-02: 38 sets drawn 2 px short once the walk recorded their auto layout); a set whose
  // variants sit on its padding keeps its stroke out (2026-11-30). From snapshot 0.108.0 the walk records the set's
  // stroke; an older walk's set records none, and the room its places keep is said, never read as a stroke's weight
  // (2026-12-11, no-guess audit row 11)
  {
    const vals = Array.from({ length: 10 }, (_, i) => `v${i}`);
    const ten = { contract: 1, component: 'r', props: { a: { type: 'enum', values: vals, default: 'v0', figmaValues: vals.map((x) => x.toUpperCase()), figma: 'A' } }, anatomy: { root: { kind: 'container', width: 24, height: 24 } }, variants: [] };
    const vn = plan(ten, {}).variants.map((v) => v.name);
    const radio = (room, set = {}, extra = []) => ({ name: 'R', set: { w: 10 * 24 + 9 * 24 + 48 + 2 * room, h: 24 + 48 + 2 * room, layout: 'HORIZONTAL', pad: [24, 24, 24, 24], gap: 24, wrap: false, align: 'MIN/CENTER', sizing: 'HUG/HUG', ...set },
      variants: [...vals.map((x, i) => ({ name: `A=${x.toUpperCase()}`, type: 'COMPONENT', w: 24, h: 24, place: { x: 24 + room + 48 * i, y: 24 + room } })), ...extra] });
    const older = arrangementOf(radio(1), vn), none = arrangementOf(radio(0), vn);
    ok('an older walk\'s set: the room it keeps round its variants on its hugging sides is said, never read as its stroke; nothing said where they sit on its padding',
      !('stroke' in older.set) && /not read as its stroke: the walk before snapshot 0\.108\.0 records no set stroke/.test(older.set.strokeUnread) && !('stroke' in none.set) && !('strokeUnread' in none.set), [older.set, none.set]);
    const walked = arrangementOf(radio(1, { strokes: ['#9747FF'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: true }), vn);
    const unpainted = arrangementOf(radio(0, { strokesInLayout: true }), vn);
    ok('a walk that records the set\'s stroke is drawn by it, as Figma draws: room only where it paints one',
      isDeepStrictEqual(walked.set.stroke, { sides: [1, 1, 1, 1], align: 'INSIDE', inLayout: true }) && isDeepStrictEqual(unpainted.set.stroke, { inLayout: false }), [walked.set.stroke, unpainted.set.stroke]);
    const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const drawn = async (arrangement) => { const fake = fakeFigma(); const r = await runOffline(pluginCode(ten, {}, { arrangement }), fake); const set = fake.nodes.find((n) => n.type === 'COMPONENT_SET'); return { r, set, kids: set ? [...set.children] : [] }; };
    { const { r, set, kids } = await drawn(walked);
      // covers to-figma: strokes-in-layout
      ok('…drawn so (recorded by the walk): the set 506 x 74, every variant 1 in from its padding, at 25, its stroke the stored paint',
        !r.error && set.width === 506 && set.height === 74 && set.strokesIncludedInLayout === true && kids[0].x === 25 && kids[0].y === 25 && kids[1].x === 73
        && set.strokes.length === 1 && Math.round(set.strokes[0].color.r * 255) === 0x97 && Math.round(set.strokes[0].color.g * 255) === 0x47 && Math.round(set.strokes[0].color.b * 255) === 0xff, JSON.stringify(r.error || [set.width, set.height, kids.map((k) => [k.x, k.y]), set.strokes])); }
    { const { r, set } = await drawn(older);
      ok('…an older walk\'s set: its stroke\'s weight, room and paint not written, each said', !r.error && !set.strokes.length && (r.missing || []).some((m) => /not read as its stroke/.test(m)) && (r.missing || []).some((m) => /^the set's own stroke paint \(not recorded/.test(m)), JSON.stringify(r.error || r.missing)); }
    const out = await drawn(none);
    // covers to-figma: strokes-in-layout
    ok('…and a set whose variants sit on its padding, its stroke not recorded: 504 x 72, variants at 24, its stroke said',
      out.set.width === 504 && out.set.height === 72 && out.kids[0].x === 24 && (out.r.missing || []).some((m) => /^the set's own stroke paint/.test(m)), JSON.stringify([out.set.width, out.kids.map((k) => k.x), out.r.missing]));
    // (a set fixed on one side reads its room from the side that hugs, a filling variant given the rest; a hidden variant
    // says nothing of it)
    const fixedHug = arrangementOf(radio(1, { w: 600, sizing: 'FIXED/HUG' }), vn);
    const hidden = arrangementOf(radio(0, {}, [{ name: 'A=H', w: 24, h: 24, visible: false, place: { x: 900, y: 0 } }]), vn);
    ok('a set fixed across and hugging down says the room on its hugging sides; a hidden variant is left out of it',
      !('stroke' in fixedHug.set) && /top 1, bottom 1/.test(fixedHug.set.strokeUnread) && !('stroke' in hidden.set) && !('strokeUnread' in hidden.set), [fixedHug.set, hidden.set]);
    // (a recorded weight bound to a variable is drawn bound to it, through the same import as every binding)
    const boundSet = arrangementOf(radio(1, { strokes: ['#9747FF'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: true, bindings: { strokeWeight: ['Stroke/1', 'Stroke/1', 'Stroke/1', 'Stroke/1'] } }), vn);
    const keysFor = { vars: { 'Stroke/1': 'k-stroke-1' }, values: { 'Stroke/1': 1 } };
    const bfake = fakeFigma({ names: { 'k-stroke-1': 'Stroke/1' } }), br = await runOffline(pluginCode(ten, keysFor, { arrangement: boundSet }), bfake);
    const bshape = br.shape && Object.entries(br.shape).find(([k]) => !k.includes('/'))[1];
    // covers to-figma: var-float
    ok('a set\'s stroke weight the library binds is drawn bound to that variable, on every side; the variable asked for as every binding\'s is',
      isDeepStrictEqual(boundSet.set.stroke.bound, ['Stroke/1', 'Stroke/1', 'Stroke/1', 'Stroke/1']) && needs(plan(ten, {}), () => true, null, boundSet.set).vars.includes('Stroke/1')
      && !!bshape && ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].every((f) => bshape.bound && /Stroke\/1$/.test(bshape.bound[f])), JSON.stringify(br.error || bshape && bshape.bound));
    // (a set with no auto layout whose padding and gap the library binds all the same, as Figma keeps them: drawn bound.
    // 2026-12-16: a project's Button set, no layout, its pad and gap bound to Spacing/24, drawn unbound, the Figma leg
    // one row left, report 369a9c15)
    { const flat = arrangementOf(radio(0, { layout: undefined, pad: undefined, gap: undefined, align: undefined, sizing: undefined, wrap: undefined, bindings: { pad: ['Spacing/24', 'Spacing/24', 'Spacing/24', 'Spacing/24'], gap: 'Spacing/24' } }), vn);
      const fk = fakeFigma({ names: { 'k-sp-24': 'Spacing/24' } }), fr = await runOffline(pluginCode(ten, { vars: { 'Spacing/24': 'k-sp-24' }, values: { 'Spacing/24': 24 }, idsRecorded: true }, { arrangement: flat }), fk);
      const fs = fk.nodes.find((n) => n.type === 'COMPONENT_SET'), fb = fs && fs.boundVariables || {};
      ok('a set with no auto layout: its padding and gap the library binds are drawn bound to that variable, its variants where the library places them',
        !fr.error && fs.layoutMode === 'NONE' && ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing'].every((f) => fb[f] && /k-sp-24/.test(JSON.stringify(fb[f]))) && fs.children[1].x === 72,
        JSON.stringify(fr.error || [fs && fs.layoutMode, fb, fs && fs.children.map((k) => k.x)])); }
    // (what the places cannot say is said, never guessed: room a clamp may hold, unequal sides, no plausible stroke)
    const unread = (stored) => setStroke(stored.set, stored.variants.filter((v) => v.place && !v.absolute));
    const clamp = radio(2, { minWidth: 520, align: 'CENTER/CENTER' });
    const uneven = radio(1, { h: 24 + 48 + 4 });
    const wide = radio(10);
    ok('a room a minimum or maximum may hold, unequal hugging sides, or any other room is not read as a stroke, and is said',
      [clamp, uneven, wide].every((x) => /records no set stroke/.test(unread(x).strokeUnread) && !('stroke' in unread(x))), JSON.stringify([unread(clamp), unread(uneven), unread(wide)]));
    const r = (await drawn(arrangementOf(uneven, vn))).r;
    ok('…in the drawing\'s report', (r.missing || []).some((m) => /not read as its stroke: the walk before snapshot 0\.108\.0/.test(m)), JSON.stringify(r.missing));
    // (a vertical set whose narrower variants leave room on the side its widest fills: none; a variant placed absolutely,
    // out of the flow, says nothing of the room)
    const column = { set: { w: 148, h: 24 * 3 + 48 + 2 * 24, layout: 'VERTICAL', pad: [24, 24, 24, 24], gap: 24, align: 'MIN/MIN', sizing: 'HUG/HUG' },
      variants: [100, 60, 40].map((w, i) => ({ name: `A=V${i}`, w, h: 24, place: { x: 24, y: 24 + 48 * i } })) };
    const loose = radio(0, {}, [{ name: 'A=X', w: 24, h: 24, absolute: true, place: { x: 600, y: 0 } }]);
    ok('a vertical set on its padding, its narrower variants inside its widest, keeps no room; nor does one with a variant placed absolutely outside it',
      isDeepStrictEqual(unread(column), {}) && isDeepStrictEqual(unread(loose), {}), JSON.stringify([unread(column), unread(loose)]));
  // a set with no auto layout is drawn with no error, its stroke's room not said (the stand-in refuses it on one, as Figma
  // does); every set, in either arrangement, leaves its fills, dash and corners as Figma makes it and says so, the walk
  // recording none; one with no stored arrangement is not laid out, said (2026-12-11, no-guess audit rows 11 and 31: the
  // drawing wrote its own purple, dash 10 5 and corners 5, and a 24-apart grid)
  { const flat = arrangementOf(radio(1, { layout: 'NONE', strokes: ['#9747FF'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: true }), vn);
    const styled = [];
    for (const [how, arr] of [['recorded by the walk', walked], ['no auto layout', flat], ['no arrangement', undefined]]) {
      // (a stroke's room written on a frame with no auto layout makes the stand-in throw, as Figma does: that is a failure of this assert, by name)
      const { r, set } = await drawn(arr).catch((e) => ({ r: { error: String(e) }, set: null }));
      const m = r.missing || [];
      styled.push([how, !r.error && !!set && !('dashPattern' in (r.shape[Object.keys(r.shape).find((k) => !k.includes('/'))] || {})) && !('cornerRadius' in (r.shape[Object.keys(r.shape).find((k) => !k.includes('/'))] || {}))
        && m.includes("the set's own fills, dash and corner radius (not recorded: the walk's set.fills, set.dashed, set.radius; retake at 0.135.0)") && (arr ? set.strokes.length === 1 : m.some((x) => /^the set's arrangement \(no stored place/.test(x)) && set.layoutMode !== 'GRID')]);
    }
    ok('…and the set drawn at the library\'s places, with no auto layout, or with none stored: its fills, dash and corners left as Figma makes them and said, its stroke the stored one; none stored, not laid out, said; no error where Figma refuses a stroke\'s room', styled.every(([, good]) => good), JSON.stringify(styled)); }
  }
}

// a False/True axis the library spells its own way (lower case, true first): derived, drawn and placed by that
// spelling, so the drawn names find the library's places
{ const { createRequire } = await import('node:module');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const box = (size, off, x, y) => ({ name: `size=${size}, isOff=${off}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', w: 40, h: 20, place: { x, y },
    children: [{ name: 'Mark', type: 'RECTANGLE', sizing: 'FIXED/FIXED', w: size === 'sm' ? 8 : 16, h: 8, fills: [off === 'true' ? 'Grey' : 'Ink'] }] });
  const stored = { name: 'Flagged', id: '9:1', set: { w: 200, h: 100 }, props: { size: ['sm', 'lg'], isOff: ['true', 'false'] },
    variants: [box('sm', 'false', 20, 20), box('lg', 'false', 100, 20), box('sm', 'true', 20, 60), box('lg', 'true', 100, 60)] };
  const c = derive(stored);
  ok('a False/True axis keeps the library\'s spelling and order of its options where they are not False, True',
    c.props.isOff.axis === true && JSON.stringify(c.props.isOff.figmaValues) === '["true","false"]');
  const plain = derive({ ...stored, props: { size: ['sm', 'lg'], isOff: ['False', 'True'] }, variants: stored.variants.map((v) => ({ ...v, name: v.name.replace(/=false$/, '=False').replace(/=true$/, '=True') })) });
  ok('…and none where they are: absence is False, True', plain.props.isOff.axis === true && !('figmaValues' in plain.props.isOff)
    && plan(plain, {}).variants.some((v) => v.name === 'isOff=True, size=lg'));
  const names = plan(c, {}).variants.map((v) => v.name);
  ok('…and is drawn by it: isOff=false, not isOff=False',
    names.includes('isOff=false, size=sm') && names.includes('isOff=true, size=lg') && !names.some((n) => /=(True|False)\b/.test(n)));
  const arr = arrangementOf(stored, names);
  ok('…so every drawn variant finds its place in the library\'s set', arr && names.every((n) => arr.places[n]) && JSON.stringify(arr.places['isOff=true, size=lg']) === '{"x":100,"y":60}'); }
// a component with no axes is one variant: drawn as a component, read back as one
const one = plan({ contract: 1, component: 'divider', props: {}, anatomy: { root: { kind: 'container', background: 'C/line' } }, variants: [] }, {});
ok('a component with no axes is one variant, at the grid\'s one cell', one.variants.length === 1 && one.rows === 1 && one.cols === 1 && JSON.stringify(one.variants[0].cell) === '[0,0]');
// a library's set of one variant (an enum of one value) is drawn as a set; a component with no axis stays one
// (2026-11-30: two such sets were drawn as plain components, their axis lost)
{
  const arrow = plan({ contract: 1, component: 'Arrow', props: { dir: { type: 'enum', values: ['default'], default: 'default', figmaValues: ['Default'], figma: 'Dir' } }, anatomy: { root: { kind: 'container' } }, variants: [] }, {});
  // (one read from code, a story's prop of one option, draws as before: a component)
  const coded = plan({ contract: 1, component: 'Arrow', code: { from: 'code' }, props: { dir: { type: 'enum', values: ['default'], default: 'default', figma: 'Dir' } }, anatomy: { root: { kind: 'container' } }, variants: [] }, {});
  const spelt = plan({ contract: 1, component: 'Arrow', props: { dir: { type: 'enum', values: ['default'], default: 'default', figma: 'Dir' } }, anatomy: { root: { kind: 'container' } }, variants: [] }, {});
  ok('an enum of one value the library spelt is a set of one variant; one read from code or unspelt, and no axis, a component', arrow.variants.length === 1 && arrow.variants[0].name === 'Dir=Default' && arrow.asSet === true && one.asSet === false && coded.asSet === false && spelt.asSet === false);
  // …and drawn, the one a set of one variant is a component set, the others a component
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const kind = async (c) => { const f = fakeFigma(), r = await runOffline(pluginCode(c, {}), f); return r.error || f.nodes.filter((x) => /^COMPONENT/.test(x.type)).map((x) => x.type).join(); };
    const one1 = { contract: 1, component: 'Arrow', props: { dir: { type: 'enum', values: ['default'], default: 'default', figmaValues: ['Default'], figma: 'Dir' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    ok('…drawn, an enum of one value the library spelt is a set; one read from code, and one with no axis, a component', await kind(one1) === 'COMPONENT,COMPONENT_SET' && await kind({ ...one1, code: { from: 'code' }, props: { dir: { type: 'enum', values: ['default'], default: 'default', figma: 'Dir' } } }) === 'COMPONENT' && await kind({ contract: 1, component: 'card', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }) === 'COMPONENT'); }
}
ok('and its drawing, a component of its own name, is held to it', verify(one, { variants: [{ variant: 'Divider', layers: { '(root)': { fill: 'C/line' } } }] }).map((r) => r.verdict).join() === 'same');

// a prop the contract says is code's alone is no axis of the drawing: its other values' variants go
{
  const two = { contract: 1, component: 'tag', props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' }, graphic: { type: 'enum', values: ['none', 'cup'], default: 'none', only: 'code' } },
    anatomy: { root: { kind: 'container', background: 'C/a' } },
    variants: [{ when: { size: 'lg' }, set: { 'root.background': 'C/b' } }, { when: { graphic: 'cup' }, set: { 'root.background': 'C/c' } }, { when: { size: 'lg', graphic: 'none' }, set: { 'root.radius': 'R/1' } }] };
  const f = figmaSide(two);
  ok('a code-only prop is no axis of the drawing; a combination at its default stays, one away from it goes',
    !('graphic' in f.props) && f.variants.length === 2 && JSON.stringify(f.variants[1].when) === '{"size":"lg"}' && plan(two).variants.length === 2);
  { // (a slot's filled mark is no row of its own: what the slot holds is compared layer by layer, review of 2026-12-02)
    const held = (filled) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, s: { kind: 'slot', parent: 'root', order: 0, ...(filled && { filled: true }) } }, variants: [] });
    const child = (filled) => { const c = held(filled); if (filled) c.anatomy['s/item'] = { kind: 'instance', parent: 's', order: 0, component: 'Row', key: 'k-row', name: 'Item', with: {} }; return c; };
    const rows = (x, y) => roundTrip(x, y).rows.map((r) => r.at);
    ok('…but a child one side fills it with and the other lacks is a row', rows(child(true), child(false)).some((r) => r.startsWith('s/item')) && rows(child(false), child(true)).some((r) => r.startsWith('s/item')), JSON.stringify(roundTrip(child(true), child(false)).rows));
    ok('a slot\'s filled mark is never a row of its own', roundTrip(held(true), held(false)).rows.length === 0 && roundTrip(held(false), held(true)).rows.length === 0, JSON.stringify(roundTrip(held(true), held(false)).rows)); }
  { const pin = (y) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'graphic', parent: 'root', absolute: { x: 0, y } } }, variants: [] });
    const fin = (end) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'graphic', parent: 'root', absolute: { x: 0, y: 0, end } } }, variants: [] });
    const n = (a, b, o = { layoutUnit: true }) => roundTrip(pin(a), pin(b), o).rows.filter((r) => r.at.startsWith('dot.absolute')).length;
    ok('a place within a browser\'s layout unit (1/64 px) of the design\'s is the same place where a browser read it; one further is not, nor any difference between Figma\'s own numbers', n(30.78, 30.77) === 0 && n(-15.76, -15.75) === 0 && n(30.78, 30.75) === 1 && n(30.78, 30.76) === 0 && n(30.78, 30.77, {}) === 1);
    // (a far edge a browser derives from two places it snapped, its parent less the near offset and the size: within two units, a bun shape's 38.875 read 38.91 on a part scaled with its parent)
    const far = (a, b, o = { layoutUnit: true }) => roundTrip(fin(a), fin(b), o).rows.filter((r) => r.at.startsWith('dot.absolute.end')).length;
    ok('a far edge a browser derives from its near offset and size is the same within two layout units, never one further, nor on Figma\'s own numbers', far(38.875, 38.91) === 0 && far(38.91, 38.88) === 0 && far(38.875, 38.8) === 1 && far(38.875, 38.91, {}) === 1);
    // (a size too: a checkbox's mark drawn 8.65 wide lays out at 553/64 px, read back 8.64)
    const box = (w) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', width: w, height: 7.23 } }, variants: [] });
    const m = (a, b, o = { layoutUnit: true }) => roundTrip(box(a), box(b), o).rows.length;
    ok('a size within a browser\'s layout unit of the design\'s is the same size where a browser read it; one further is not, nor between Figma\'s own', m(8.65, 8.64) === 0 && m(8.65, 8.62) === 1 && m(8.65, 8.64, {}) === 1 && m('hug', 8.64) === 1);
    // 2026-12-21: a ripple scaled in a box its label sizes, read off the label's words in another order (from-code standIn:
    // "baT" is 24.25 wide where "Tab" is 23.34, a kerned pair), so its px move and its share of that box does not
    const scaled = (px, { up = 'fill', root = 'hug', to = 'scale' } = {}) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' }, width: root }, layer: { kind: 'container', parent: 'root', layout: { direction: 'column' }, width: up, order: 0 },
      dot: { kind: 'graphic', parent: 'layer', order: 0, position: 'absolute', width: px[1], height: 9, absolute: { x: px[0], y: 0, end: px[2], bottom: 0 }, constraints: { horizontal: to, vertical: 'min' } } }, variants: [] });
    const own = [18.664063, 56, -18.664063], read = [18.73, 56.25, -18.73], sr = (a, b, how, o = { layoutUnit: true }) => roundTrip(scaled(a, how), scaled(b, how), o).rows.map((r) => r.at).sort().join();
    ok('a part scaled with a parent its words size (hugging, or filling one that hugs) is held by its share of that parent, whatever width a browser lays the words out at',
      sr(own, read) === '' && sr(own, read, { up: 'hug' }) === '' && sr([10, 20, 10], [11, 22, 11]) === '', [sr(own, read), sr(own, read, { up: 'hug' })]);
    ok('…a share that differs is a row, by less than a px too; so are its px where the parent is a number or fills one, where it is not scaled, and between Figma\'s own numbers',
      sr(own, [18.73, 56, -18.48]) === 'dot.absolute.end,dot.width' && sr(own, [18.98, 56.25, -18.98]) === 'dot.absolute.end,dot.absolute.x' && /dot\.width/.test(sr(own, read, { root: 56 })) && /dot\.width/.test(sr(own, read, { up: 56 }))
      && /dot\.width/.test(sr(own, read, { to: 'min' })) && /dot\.width/.test(sr(own, read, {}, {})), [sr(own, [18.73, 56, -18.48]), sr(own, [18.98, 56.25, -18.98]), sr(own, read, { root: 56 }), sr(own, read, { up: 56 }), sr(own, read, { to: 'min' }), sr(own, read, {}, {})]);
    // (the parent hugs on both sides, so no other row says its size moved: each restatement is said, with both sizes)
    const st = (a, b, how, o = { layoutUnit: true }) => roundTrip(scaled(a, how), scaled(b, how), o), five = st([10, 20, 10], [50, 100, 50]);
    ok('…and what was restated is said beside the result, the parent\'s size on each side, never a row nor a field not compared; nothing where the two sizes are one, or nothing is restated',
      !five.rows.length && !five.notCompared && JSON.stringify(five.restated) === '["layer.width: 40 → 200, by dot"]' && JSON.stringify(st(own, read).restated) === '["layer.width: 56 → 56.25, by dot"]'
      && !('restated' in st(own, own)) && !('restated' in st(own, read, { to: 'min' })) && !('restated' in st(own, read, {}, {})), JSON.stringify([five, st(own, read)]));
    // 2026-12-11 (no guesses): a reading from code names a token only where the code's var names it; a value it wrote raw
    // stays raw, and the compare holds it to the design's token by that token's value in the mode in force there (the
    // nearest part that sets its axis, else the collection's recorded default mode): the same, counted in byValue; a
    // value that differs, a token whose mode is unstated, or another token's name stays a row
    { const { tokenValueAt } = await import('./to-figma.mjs');
      const tokens = { collections: { Theme: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'bg/surface': '#ffffff', 'bg/mute': 'rgb(141 141 141 / 0.12)' }, Dark: { 'bg/surface': '#161616', 'bg/mute': 'rgb(0 0 0 / 0.5)' } } },
        Space: { modes: ['Mode 1'], defaultMode: 'Mode 1', values: { 'Mode 1': { 'space/8': 8 } } },
        Old: { modes: ['A', 'B'], values: { A: { 'old/x': '#000000' }, B: { 'old/x': '#111111' } } } } };
      const c = (bg, gap, modes, extra = {}) => ({ contract: 1, component: 'P', props: {}, variants: [], anatomy: { root: { kind: 'container', ...(modes && { modes }), layout: { direction: 'row', gap } }, box: { kind: 'container', parent: 'root', background: bg, ...extra } } });
      const rt = (a, b, o = {}) => roundTrip(a, b, { layoutUnit: true, tokens, ...o });
      ok('a raw value the code wrote is the design\'s token where it is that token\'s value in the mode in force; counted, never a row',
        rt(c('bg/surface', 'space/8'), c('rgba(255, 255, 255, 1)', 8)).rows.length === 0 && JSON.stringify(rt(c('bg/surface', 'space/8'), c('rgba(255, 255, 255, 1)', 8)).byValue) === '["box.background","root.layout.gap"]'
        && rt(c('bg/mute', 'space/8'), c('rgba(141, 141, 141, 0.12)', 8)).rows.length === 0
        && rt(c('bg/surface', 'space/8', { theme: 'dark' }), c('rgba(22, 22, 22, 1)', 8, { theme: 'dark' })).rows.length === 0, JSON.stringify(rt(c('bg/surface', 'space/8'), c('rgba(255, 255, 255, 1)', 8))));
      ok('…and a row where the value is another, the mode set on the part is another, a mode no collection names, or no default mode is recorded; without the tokens, a row',
        rt(c('bg/surface', 'space/8'), c('rgba(22, 22, 22, 1)', 8)).rows.length === 1 && rt(c('bg/surface', 'space/8', { theme: 'dark' }), c('rgba(255, 255, 255, 1)', 8, { theme: 'dark' })).rows.length === 1
        && rt(c('bg/surface', 'space/8', { theme: 'dim' }), c('rgba(255, 255, 255, 1)', 8, { theme: 'dim' })).rows.length === 1 && rt(c('old/x', 'space/8'), c('rgba(0, 0, 0, 1)', 8)).rows.length === 1
        && roundTrip(c('bg/surface', 'space/8'), c('rgba(255, 255, 255, 1)', 8), { layoutUnit: true }).rows.length === 2 && rt(c('bg/surface', 'space/8'), c('bg/mute', 8)).rows.length === 1);
      ok('…a number to a browser\'s two decimals only where a browser read it, and either side may be the reading',
        rt(c('bg/surface', 'space/8'), c('#ffffff', 8.004)).rows.length === 0 && roundTrip(c('bg/surface', 'space/8'), c('#ffffff', 8.004), { tokens }).rows.length === 1
        && rt(c('rgba(255, 255, 255, 1)', 8), c('bg/surface', 'space/8')).rows.length === 0);
      ok('the mode in force is the nearest part\'s that sets the axis; a name two collections hold at different values there is unstated',
        tokenValueAt(tokens, 'bg/surface', { root: { modes: { theme: 'dark' } }, box: { parent: 'root' } }, 'box') === '#161616' && tokenValueAt(tokens, 'bg/surface', { root: {}, box: { parent: 'root' } }, 'box') === '#ffffff'
        && tokenValueAt({ collections: { ...tokens.collections, Two: { modes: ['M'], defaultMode: 'M', values: { M: { 'space/8': 9 } } } } }, 'space/8', { root: {} }, 'root') === undefined
        && tokenValueAt(tokens, 'nope', { root: {} }, 'root') === undefined);
      // (review: a one-mode collection's mode is its default though none is recorded; an axis two collections share is set
      // on the one `modeIn` names; an alpha held at the byte both store)
      const shared = { collections: { A: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { a: '#000000' }, Dark: { a: '#111111' } } }, B: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { b: '#222222' }, Dark: { b: '#333333' } } } } };
      ok('…a one-mode collection with no default recorded is its one mode; an axis set on another collection (modeIn) is not this one\'s; an alpha at its byte',
        tokenValueAt({ collections: { S: { modes: ['Only'], values: { Only: { s: 4 } } } } }, 's', { root: {} }, 'root') === 4
        && tokenValueAt(shared, 'b', { root: { modes: { theme: 'dark' }, modeIn: { theme: 'A' } } }, 'root') === '#222222' && tokenValueAt(shared, 'a', { root: { modes: { theme: 'dark' }, modeIn: { theme: 'A' } } }, 'root') === '#111111'
        && rt(c('bg/x', 'space/8'), c('rgba(1, 2, 3, 0.12)', 8), { tokens: { collections: { ...tokens.collections, Theme: { ...tokens.collections.Theme, values: { ...tokens.collections.Theme.values, Light: { ...tokens.collections.Theme.values.Light, 'bg/x': '#0102031f' } } } } } }).rows.length === 0);
      // (2026-12-15: a bottom rule the code writes through a knob var, var(--list-divider, var(--stroke-1)), is read raw, and
      // derive keeps a raw weight per side as its sides alone: held to the design's per-side tokens by value)
      const ruled = (border) => ({ contract: 1, component: 'P', props: {}, variants: [], anatomy: { root: { kind: 'container', border } } });
      const sides = { top: 0, end: 0, bottom: 1, start: 0 };
      const st = { collections: { ...tokens.collections, Stroke: { modes: ['Mode 1'], defaultMode: 'Mode 1', values: { 'Mode 1': { 'stroke/1': 1, 'stroke/2': 2 } } } } };
      const br = (lib, drawn, o = {}) => roundTrip(ruled(lib), ruled(drawn), { layoutUnit: true, tokens: st, ...o });
      ok('a weight per side the code wrote raw, kept as its sides alone, is the design\'s per-side tokens where each holds that side\'s number; counted, never a row',
        br({ color: '#000000', width: [0, 0, 'stroke/1', 0], sides }, { color: 'rgba(0, 0, 0, 1)', sides }).rows.length === 0
        && JSON.stringify(br({ color: '#000000', width: [0, 0, 'stroke/1', 0], sides }, { color: 'rgba(0, 0, 0, 1)', sides }).byValue) === '["root.border.width"]'
        && br({ color: 'rgba(0, 0, 0, 1)', sides }, { color: '#000000', width: [0, 0, 'stroke/1', 0], sides }).rows.length === 0);
      ok('…and a row where a side\'s token holds another number, the tokens are not given, or the sides differ',
        br({ color: '#000000', width: [0, 0, 'stroke/2', 0], sides }, { color: '#000000', sides }).rows.length === 1
        && br({ color: '#000000', width: [0, 0, 'stroke/1', 0], sides }, { color: '#000000', sides }, { tokens: null }).rows.length === 1
        && br({ color: '#000000', width: [0, 0, 'stroke/1', 0], sides }, { color: '#000000', sides: { ...sides, top: 1 } }).rows.length >= 1); }
    // (review of 2026-11-30: a gap below 0 on a box with one child in the flow draws nothing, a token's by its value; the
    // second leg's library is a reading parsed from JSON, which carries no settings: the names given, or the pointer
    // states' contract's, say it)
    { const one = (gap) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', ...(gap !== undefined && { gap }) } }, a: { kind: 'graphic', parent: 'root', width: 8, height: 8 } }, variants: [] });
      const rows = (o) => roundTrip(JSON.parse(JSON.stringify(one('space/neg'))), one(undefined), { layoutUnit: true, ...o }).rows.filter((r) => /gap/.test(r.at)).length;
      const from = Object.assign(one(), { [Symbol.for('toolkit.librarySettings')]: { belowZero: ['space/neg'] } });
      ok('a lone gap token below 0 on a plain-JSON library is no row by the names given or the pointer states\' contract\'s; unknown, it is one',
        rows({ belowZero: ['space/neg'] }) === 0 && rows({ pointerFrom: from }) === 0 && rows({}) === 1); }
    // 2026-12-10: which child paints on top of a box drawing one child or none on both sides orders nothing, no value of
    // either side (unstacked): a plain box's, and a placed instance's whose component draws one child at its props (a
    // pill's, a toggletip's, which the reader took from the design); of two children it is still a row, on a placed
    // instance whose component draws two too, and on a slot, whose callers put more in
    { const D = createRequire(import.meta.url)('./derive.cjs');
      const lay = (top) => ({ direction: 'row', gap: 0, ...(top && { firstOnTop: true }) });
      const plain = (top, n) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: lay(false) }, box: { kind: 'container', parent: 'root', layout: lay(top) }, ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`box/k${i}`, { kind: 'text', parent: 'box' }])) }, variants: [] });
      const main = (n) => ({ contract: 1, component: 'Pill', props: {}, anatomy: { root: { kind: 'container', layout: lay(false) }, ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, { kind: 'text', parent: 'root' }])) }, variants: [] });
      const placed = (top) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: lay(false) }, pill: { kind: 'instance', parent: 'root', component: 'Pill', layout: lay(top) } }, variants: [] });
      const slot = (top) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: lay(false) }, s: { kind: 'slot', parent: 'root', layout: lay(top) } }, variants: [] });
      const top = (a, b, o) => roundTrip(a, b, o).rows.filter((r) => /firstOnTop/.test(r.at)).length;
      { // S2 F10 (2026-12-10): a focus ring code draws as its box's outline holds no place; only the siblings that may
        // reach its band show where it is (to-code ringOver), so where both sides paint the same of them over it, its
        // order is no value of either side (ringUnplaced); where they differ, a row. Here a padded text clear of the band
        // and a filled part out of the flow over it, which code too paints over the outline
        const state = { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction', pointer: ['focus'], figma: 'State' };
        const ringed = (ringAt, fillAt, wordsAt = 0) => ({ contract: 1, component: 'In', props: { state }, anatomy: {
          root: { kind: 'container', width: 200, height: 48, layout: { direction: 'row', gap: 16, crossAlign: 'center', padding: { top: 15, end: 16, bottom: 15, start: 16 } } },
          words: { kind: 'container', parent: 'root', width: 'fill', height: 18, overflow: 'hidden', order: wordsAt },
          fill: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, background: 'Field', order: fillAt } },
        variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, order: ringAt } } }] });
        const orders = (a, b) => roundTrip(a, b, { layoutUnit: true }).rows.filter((r) => /\.order$/.test(r.at)).map((r) => r.at).sort().join();
        ok('ringUnplaced: a ring read at another place that paints the same siblings over it is no row, on every leg; one that paints a reaching sibling otherwise keeps its order rows, whichever side',
          orders(ringed(1, 2), ringed(0, 2, 1)) === '' && orders(ringed(1, 2), ringed(2, 1)) === 'fill.order,ring.order' && orders(ringed(2, 1), ringed(1, 2)) === 'fill.order,ring.order',
          [orders(ringed(1, 2), ringed(0, 2, 1)), orders(ringed(1, 2), ringed(2, 1)), orders(ringed(2, 1), ringed(1, 2))]); }
      ok('unstacked: a box of one child or none says no stacking on either side, on every leg; of two it is a row',
        top(plain(true, 1), plain(false, 1), { layoutUnit: true }) === 0 && top(plain(true, 0), plain(false, 0)) === 0 && top(plain(false, 1), plain(true, 1)) === 0 && top(plain(true, 2), plain(false, 2), { layoutUnit: true }) === 1);
      ok('…a placed instance\'s children counted as its component draws them at its props: one, no row; two, a row; a slot is still a row',
        top(placed(true), placed(false), { layoutUnit: true, mains: D.byComponentName([main(1)]) }) === 0 && top(placed(true), placed(false), { layoutUnit: true, mains: D.byComponentName([main(2)]) }) === 1
        && top(slot(true), slot(false), { layoutUnit: true }) === 1);
      // (and a placed instance whose layout only its stacking set apart from its component's: that stacking gone, the
      // layout is its component's own, so a side stating none, as derive cuts it, is no row; one laid out otherwise is)
      { const bare = () => { const x = placed(false); delete x.anatomy.pill.layout; return x; }, other = () => { const x = placed(true); x.anatomy.pill.layout.direction = 'column'; return x; };
        const rows = (a, b) => roundTrip(a, b, { layoutUnit: true, mains: D.byComponentName([main(1)]) }).rows.filter((r) => /^pill\.layout/.test(r.at)).length;
        ok('…a placed instance\'s layout its stacking alone set apart is its component\'s own once that stacking orders nothing: no row against none; laid out otherwise, a row',
          rows(placed(true), bare()) === 0 && rows(bare(), placed(true)) === 0 && rows(other(), bare()) === 1, [rows(placed(true), bare()), rows(bare(), placed(true)), rows(other(), bare())]); }
      // (a slot on the design's side against a container on the code's keeps the row; an instance listing an inside of
      // its own beside its component's other layer counts both, once each)
      const asBox = (top) => { const x = slot(top); x.anatomy.s = { kind: 'container', parent: 'root', layout: lay(top) }; return x; };
      const listed = (top) => { const x = placed(top); x.anatomy['pill/k0'] = { kind: 'text', parent: 'pill' }; return x; };
      ok('…a slot against a container is still a row; listed insides join the component\'s own, counted once',
        top(slot(true), asBox(false), { layoutUnit: true }) === 1 && top(listed(true), listed(false), { layoutUnit: true, mains: D.byComponentName([main(2)]) }) === 1 && top(listed(true), listed(false), { layoutUnit: true, mains: D.byComponentName([main(1)]) }) === 0);
      const closed = { ...main(1), anatomy: { ...main(1).anatomy, pop: { kind: 'container', parent: 'root', width: 0.001, height: 0.001 } } };
      const opened = { ...main(1), anatomy: { ...main(1).anatomy, pop: { kind: 'container', parent: 'root', width: 0.001, height: 0.001 }, 'pop/body': { kind: 'text', parent: 'pop' } } };
      ok('…a child that paints nothing (empty, unpainted, of no area) is no child to stack; one holding a layer is',
        top(placed(true), placed(false), { layoutUnit: true, mains: D.byComponentName([closed]) }) === 0 && top(placed(true), placed(false), { layoutUnit: true, mains: D.byComponentName([opened]) }) === 1);
      ok('drawnChildren: those listed under a box and a placed instance\'s own at its props, as its insides are keyed',
        [...D.drawnChildren({ pill: { kind: 'instance', component: 'Pill' }, 'pill/k0': { kind: 'text', parent: 'pill' } }, 'pill', D.byComponentName([main(2)]))].sort().join() === 'pill/k0,pill/k1'); }
    // 2026-11-26: whether a nested instance is exposed is the Figma component's API, which no drawing or reading holds
    const sw = (x) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', ...x } }, variants: [] });
    ok('an exposed nested instance is never a row against a side that does not say it', roundTrip(sw({ exposed: true }), sw({})).rows.length === 0 && roundTrip(sw({ exposed: true }), sw({}), { layoutUnit: true }).rows.length === 0);
    // 2026-12-01, review: a drawing that left a slot's preferred instance out read the same, slots compared by kind alone
    const slotted = (preferred, settings = { minChildren: 1 }) => ({ contract: 1, component: 'P', props: { items: { type: 'slot', figma: 'Items', settings, preferred } }, anatomy: { root: { kind: 'container' } }, variants: [] });
    const slotRows = (a, b) => roundTrip(a, b).rows.filter((r) => r.at.startsWith('props.Items.'));
    ok('a slot\'s preferred instances and settings are compared: one left out is a row, their order and a key order in the settings none',
      JSON.stringify(slotRows(slotted(['k1', 'k2']), slotted(['k2'])).map((r) => [r.at, r.library, r.drawn])) === '[["props.Items.preferred","[\\"k1\\",\\"k2\\"]","[\\"k2\\"]"]]'
      && !slotRows(slotted(['k1', 'k2']), slotted(['k2', 'k1'])).length && !slotRows(slotted([], { a: 1, b: 2 }), slotted([], { b: 2, a: 1 })).length
      && JSON.stringify(slotRows(slotted([]), slotted([], null)).map((r) => [r.at, r.library, r.drawn])) === '[["props.Items.settings","{\\"minChildren\\":1}","{\\"minChildren\\":null}"]]', JSON.stringify(slotRows(slotted(['k1', 'k2']), slotted(['k2']))));
    // (figma-fact:slot-settings-all-or-none: once one setting is set, Figma reports all five, the rest at their defaults)
    const full = { stretchChildOnInsert: false, displayEmptyByDefault: false, minChildren: 1, maxChildren: null, allowPreferredValuesOnly: false };
    ok('…settings by the keys the library states only: the drawing\'s defaults beside them no row; none stated is said not compared, never read as null',
      !slotRows(slotted([]), slotted([], full)).length && !slotRows(slotted([], null), slotted([], full)).length && !slotRows(slotted([], {}), slotted([], full)).length
      && JSON.stringify(roundTrip(slotted([], null), slotted([], full)).notCompared) === '["props.Items.settings (the library states none)"]'
      && roundTrip(slotted([]), slotted([], full)).notCompared === undefined, JSON.stringify(roundTrip(slotted([], null), slotted([], full))));
    // (2026-12-09: a slot the library never set, drawn from a contract stating none, was refused as not compared)
    ok('…a slot neither side states settings for is the same: no row, nothing said not compared',
      !slotRows(slotted([], null), slotted([], null)).length && roundTrip(slotted([], null), slotted([], {})).notCompared === undefined, JSON.stringify(roundTrip(slotted([], null), slotted([], null))));
    const corner = (r) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', radius: r } }, variants: [] });
    const k = (a, b, o = { layoutUnit: true }) => roundTrip(corner(a), corner(b), o).rows.length;
    ok('any number a browser read to two decimals is the same within half its last digit (a corner stored 7.800317, read 7.8); one a hundredth off is not, nor between Figma\'s own',
      k(7.800317, 7.8) === 0 && k(7.806, 7.81) === 0 && k(7.8, 7.81) === 1 && k(7.800317, 7.8, {}) === 1);
    // (2026-12-10: a turn the walk stores at six decimals, -90.000003, read back by from-code's unturn at two, -90, was a row
    // on 7 components of one library)
    const turn = (r) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, bar: { kind: 'graphic', parent: 'root', order: 0, rotation: r } }, variants: [] });
    const tk = (a, b, o = { layoutUnit: true }) => roundTrip(turn(a), turn(b), o).rows.length;
    ok('a turn a browser read to two decimals is the same within half its last digit (-90.000003 read -90); a hundredth off is not',
      tk(-90.000003, -90) === 0 && tk(12.3456, 12.35) === 0 && tk(-90, -90.01) === 1 && tk(-90, -90.01, {}) === 1);
    // (2026-12-10: a vector's path a browser serialises at six significant digits, 2.454481 as 2.45448 (Chrome's computed
    // clip-path), was a row on 7 components of one library the same apart from it)
    const traced = (d) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, ripple: { kind: 'graphic', parent: 'root', order: 0, paths: [{ windingRule: 'NONZERO', data: d }] } }, variants: [] });
    const pk = (a, b, o = { layoutUnit: true }) => roundTrip(traced(a), traced(b), o).rows.length;
    const lib = 'M 75 2.454481 L 75 22 C 0 9.849735 23.007586 0 51.388886 0 L 1234.56789 0.000123 Z';
    ok('a path a browser read at six significant digits is the same path (2.454481 read 2.45448, 1234.56789 read 1234.57); a point off in its sixth digit is not, nor a command',
      pk(lib, 'M 75 2.45448 L 75 22 C 0 9.84974 23.0076 0 51.3889 0 L 1234.57 0.000123 Z') === 0
      && pk(lib, 'M 75 2.45449 L 75 22 C 0 9.84974 23.0076 0 51.3889 0 L 1234.57 0.000123 Z') === 1
      && pk(lib, 'M 75 2.45448 L 75 22 L 0 9.84974 23.0076 0 51.3889 0 L 1234.57 0.000123 Z') === 1
      // (Chrome holds a path's numbers as 32-bit floats before it writes six digits: 6.470905 is 6.4709048, read 6.4709)
      && pk('M 176 6.470905 L 0 3.123885 Z', 'M 176 6.4709 L 0 3.12388 Z') === 0 && pk('M 176 6.470905 L 0 3.123885 Z', 'M 176 6.47091 L 0 3.12389 Z') === 1
      // (a reading at finer digits than six, a mask's path read as written, is held to them: 2.4544811 against 2.4544814 is a row)
      && pk('M 0 2.4544811 Z', 'M 0 2.4544814 Z') === 1);
    // (2026-12-09: corner smoothing, which CSS writes as nothing, was a row on every code leg once from-code stopped reading it)
    const smooth = (s) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', radius: 8, smoothing: s } }, variants: [] });
    ok('a corner\'s smoothing is never compared on a code leg (a browser\'s reading), and is on the Figma leg',
      roundTrip(smooth(0.6), smooth(undefined), { layoutUnit: true }).rows.length === 0 && roundTrip(smooth(0.6), smooth(0.3), { layoutUnit: true }).rows.length === 0 && roundTrip(smooth(0.6), smooth(0.3)).rows.length === 1);
    const faded = (o) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', opacity: o } }, variants: [] });
    ok('…a size in px only: an opacity a hair off is a difference', roundTrip(faded(0.501), faded(0.5), { layoutUnit: true }).rows.length === 1);
    const wrapped = (g, o) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, wrap: true, crossGap: g }, outline: { width: 2, offset: o, color: '#000' } } }, variants: [] });
    ok('…a nested px field too: a wrap\'s cross gap and an outline\'s offset', roundTrip(wrapped(4.800317, 2.000317), wrapped(4.8, 2), { layoutUnit: true }).rows.length === 0
      && roundTrip(wrapped(4.8, 2), wrapped(4.81, 2.01), { layoutUnit: true }).rows.length === 2); }
  ok('and the round trip compares no combination of it', roundTrip(two, two).combinations === 2);
  { // Figma's own floors: a 0 the plugin API cannot resize to (it draws 0.01), and a text the library's snapshot recorded
    // no values for; the text not where one side is a browser's reading (a 0.01 there is within its layout unit anyway)
    const box = (h, t) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, rail: { kind: 'container', parent: 'root', width: 'fill', height: h }, label: { kind: 'text', parent: 'root', typography: t } }, variants: [] });
    const r = (a, b, o = {}) => roundTrip(a, b, o).rows.map((x) => x.at).join();
    ok('a size the library holds at 0 is the same as Figma\'s least, 0.01, on Figma\'s side; a bare literal text of a walk that recorded no size or face is any literal drawn there',
      r(box(0, 'literal'), box(0.01, 'literal 12/0 regular Inter'), { libraryRelease: '0.81.0' }) === '' && r(box(0, 'literal'), box(0.02, 'literal')) === 'rail.height'
      && r(box(0, 'literal'), box(0.01, 'literal 12/0 regular Inter'), { layoutUnit: true, libraryRelease: '0.81.0' }) === 'label.typography'
      && r(box(0, 'Body/01'), box(0, 'literal 12/0 regular Inter')) === 'label.typography' && r(box(0, 'literal 14/20 regular Inter'), box(0, 'literal')) === 'label.typography');
    { const F = await import('./to-figma.mjs'), { sendRefusal } = await import('./draw-target.mjs'), facts = () => ({ registered: new Set(), unread: [], toolkitLibraries: new Set() });
      const door = F.readsBy && F.readsBy((code, key, ms, says) => sendRefusal(key, { ...says, code, facts })), put = "figma.createFrame(); return 1;";
      ok('a read of the drawing that says nothing is judged by its code, so a write never passes as one; each that builds as it reads says its own words', !!door && /its code may write: figma\.createFrame/.test(door(put, 'S', 1) || '') && door('return 1', 'S', 1) === null
        && door(F.lookupSource({}), 'S', 1) !== null && Object.values(F.LEAVES).every((leaves) => door(F.lookupSource({}), 'S', 1, { leaves }) === null) && new Set(Object.values(F.LEAVES)).size === 3); }
    ok('…and of a walk that records them, or one whose release is not told, it is a row: the library says one text the drawing does not',
      ['0.82.0', '0.140.0', undefined].every((libraryRelease) => r(box(0, 'literal'), box(0, 'literal 12/0 regular Inter'), { libraryRelease }) === 'label.typography') && r(box(0, 'literal'), box(0, 'literal 12/0 regular Inter'), { libraryRelease: null }) === '' && r(box(0, 'literal'), box(0, 'literal'), { libraryRelease: '0.140.0' }) === ''); }
  { // a text's vertical alignment no CSS writes: where the design's text grows to its words it shows nowhere, so a
    // browser's reading is not held to it, at any combination; a design box of its own height is, a reading that hugs
    // there too (the alignment row beside its height row), and Figma's own drawing always (the file unchanged)
    const tv = (e, set) => ({ contract: 1, component: 'V', props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', ...e } }, variants: set ? [{ when: { size: 'l' }, set }] : [] });
    const r = (a, b, o = { layoutUnit: true }) => roundTrip(a, b, o).rows.filter((x) => x.at.endsWith('.verticalAlign')).map((x) => x.at).join();
    ok('a text the design grows to its words is not held to a vertical alignment where a browser read it; one of its own height is, a hugging reading too, and a drawing in Figma always',
      r(tv({ autoResize: 'height', verticalAlign: 'center' }), tv({ autoResize: 'height' })) === '' && r(tv({ autoResize: 'none', height: 40 }, { 't.verticalAlign': 'end' }), tv({ height: 'hug' })) === 't.verticalAlign'
      && r(tv({ autoResize: 'none', height: 40, verticalAlign: 'center' }), tv({ autoResize: 'none', height: 40 })) === 't.verticalAlign'
      && r(tv({ autoResize: 'height', verticalAlign: 'center' }), tv({ autoResize: 'height' }), {}) === 't.verticalAlign');
    ok('a design text at the top is where a reading that says none places it, of its own height or cut; one with no resizing that hugs or states no height grows',
      r(tv({ autoResize: 'none', height: 40, verticalAlign: 'center' }, { 't.verticalAlign': 'start' }), tv({ autoResize: 'none', height: 40 })) === 't.verticalAlign'
      && r(tv({ autoResize: 'truncate', height: 40 }, { 't.verticalAlign': 'start' }), tv({ height: 'hug' })) === ''
      && r(tv({ autoResize: 'none', height: 40 }, { 't.verticalAlign': 'start' }), tv({ height: 'hug' })) === ''
      && r(tv({ height: 'hug', verticalAlign: 'center' }), tv({ height: 'hug' })) === '' && r(tv({ verticalAlign: 'end' }), tv({})) === ''
      && r(tv({ autoResize: 'none', height: 40 }, { 't.verticalAlign': 'start' }), tv({ height: 'hug' }), {}) === 't.verticalAlign'); }
  { // a text's own words where the design binds none are a difference from a reading bound to a prop, even where they are
    // that prop's default: Figma's layer there ignores the prop, code's follows it, and a reading at the defaults cannot
    // tell the two apart, so neither side is folded into the other
    const tx = (when, w) => ({ contract: 1, component: 'F', props: { style: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Style' }, label: { type: 'string', default: 'Label', figma: 'Label', sets: ['label'] } },
      anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{label}' } }, variants: when ? [{ when, set: { 'label.content': w } }] : [] });
    const read = (w) => ({ contract: 1, component: 'F', code: { from: 'code' }, props: { style: { type: 'enum', values: ['a', 'b'], default: 'a', code: 'style', figma: 'Style' }, label: { type: 'string', code: 'label', figma: 'Label' } },
      anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: w } }, variants: [] });
    const rows = (a, b) => roundTrip(a, b, { layoutUnit: true }).rows.map((r) => `${r.at} ${r.library} ${r.drawn}`);
    ok('a literal the design holds stays a difference from a reading bound to the prop whose default it equals; read as the same literal, it is the same',
      rows(tx({ style: 'b' }, 'Label'), read('{label}')).join() === 'label.content Label {label}' && rows(tx(null), read('Label')).join() === 'label.content {label} Label'
      && rows({ ...tx(null), anatomy: { ...tx(null).anatomy, label: { kind: 'text', parent: 'root', content: 'Label' } } }, read('Label')).length === 0); }
  { // a row is a pointer state's (`pointer`) only where, at every combination it was found in, a variant of a pointer state
    // sets that field there: a search's query typed at focus and when filled, read wrong only at focus
    const st = (variants, pointer = ['hover', 'focus']) => ({ contract: 1, component: 'S', props: { state: { type: 'enum', values: ['rest', 'hover', 'focus', 'disabled'], default: 'rest', role: 'interaction', pointer, figma: 'State' }, selected: { type: 'boolean', default: false, figma: 'Selected' }, p: { type: 'string', default: 'Hint', figma: 'P', sets: ['t'] } },
      anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: '{p}' } }, variants });
    const design = st([{ when: { state: 'focus' }, set: { 't.content': 'Search' } }, { when: { selected: true }, set: { 't.content': 'Search' } }]);
    const o = { layoutUnit: true }, sel = { when: { selected: true }, set: { 't.content': 'Search' } };
    const [r] = roundTrip(design, st([sel]), o).rows, [h] = roundTrip(design, st([sel, { when: { state: 'hover', selected: true }, set: { 't.content': '{p}' } }]), o).rows;
    ok('a row found only where a pointer state sets the words says so; one found where another state sets them (hover and selected) does not, nor any between Figma drawings',
      r && r.pointer === true && r.in === 1 && h && h.in === 2 && h.pointer === undefined && roundTrip(design, st([sel])).rows[0].pointer === undefined);
    // (where a pointer state and another state that applies there both set the words, focus and selected, the markup holds
    // them through the other state: a wrong reading there stays a difference)
    const [fs] = roundTrip(design, st([sel, { when: { state: 'focus', selected: true }, set: { 't.content': '{p}' } }]), o).rows;
    ok('a row found where a pointer state and another state both set the words is no pointer state\'s', fs && fs.in === 2 && fs.pointer === undefined);
    // (review of 2026-11-27: a pointer row carries the design's value at rest there, `rest`, the one thing the markup can
    // draw at a pointer combination, for eval's gapOf to hold the reading to; one no pointer state's carries none)
    const mixed = roundTrip(st([{ when: { selected: true }, set: { 't.content': 'Picked' } }, { when: { state: 'focus' }, set: { 't.content': 'Search' } }]), st([{ when: { state: 'focus' }, set: { 't.content': 'Other' } }]), o).rows.find((y) => y.library === 'Search');
    ok('a pointer row carries the design\'s value at rest there; one over combinations whose rests differ, or no pointer state\'s, carries none',
      Object.hasOwn(r, 'rest') && r.rest === r.drawn && !Object.hasOwn(h, 'rest') && mixed && mixed.pointer === true && mixed.in === 2 && !Object.hasOwn(mixed, 'rest'), [r, h, mixed]);
    // (review: the rest is held to the reading as the rows are, through diff()'s spellings: a placed instance's boolean
    // prop true at rest, read back as True, is the rest the reading drew, so the row carries the reading's spelling)
    const sw = (variants) => ({ ...st(variants), anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', with: { On: true } } } });
    const [spelt] = roundTrip(sw([{ when: { state: 'focus' }, set: { 'sw.with': { On: false } } }]), sw([{ when: {}, set: { 'sw.with': { On: 'True' } } }]), o).rows.filter((y) => y.pointer);
    ok('a pointer row\'s rest is read through diff()\'s spellings: a boolean true at rest read back as True is the rest drawn', spelt && spelt.at === 'sw.with.On' && spelt.rest === 'True', spelt);
    // (held to a reading, the pointer states are the design's: a reading may force disabled as a pseudo state too)
    const reading = st([{ when: { state: 'disabled' }, set: { 't.content': 'Off' } }], ['hover', 'focus', 'disabled']);
    ok('the pointer states are the given design\'s, never the reading\'s own list', roundTrip(reading, st([]), { ...o, pointerFrom: st([]) }).rows[0].pointer === undefined && roundTrip(reading, st([]), o).rows[0].pointer === true); }
  { // (and where a pointer state's variant puts the part there again last, as expand() layers them: its fields there are
    // that state's, the modes another variant gave the part not drawn; 2026-11-26, a link's icon at press)
    const lk = (add) => ({ contract: 1, component: 'L', props: { state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'], figma: 'State' }, blank: { type: 'boolean', default: false, figma: 'Blank' } },
      anatomy: { root: { kind: 'container' } }, variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', modes: { theme: 'link' } } } }, ...add] });
    const pressAdd = [{ when: { state: 'press', blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' } } }];
    const [r] = roundTrip(lk(pressAdd), lk([]), { layoutUnit: true }).rows;
    const [n] = roundTrip(lk([{ when: { blank: true }, set: { 'icon.modes': null } }]), lk([]), { layoutUnit: true }).rows;
    // (the last to touch it wins: a state that sets the field after the press add, or re-adds the part, makes it no
    // pointer state's; a press add as the combination, layered last, is the press's even listed first; review)
    const after = (x) => roundTrip(lk([...pressAdd, x]), lk([]), { layoutUnit: true }).rows.find((y) => y.at === 'icon.modes');
    const laterSet = after({ when: { blank: true }, set: { 'icon.modes': null } }), laterAdd = after({ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' } } });
    const combo = roundTrip(lk([{ ...pressAdd[0], combination: true }, { when: { blank: true }, set: { 'icon.modes': { theme: 'link' } } }]), lk([]), { layoutUnit: true }).rows.find((y) => y.at === 'icon.modes');
    ok('a field on a part a pointer state\'s variant adds again, last, is that state\'s; one another state sets is not', r && r.at === 'icon.modes' && r.pointer === true && n && n.pointer === undefined && JSON.stringify(r.rest) === '{"theme":"link"}', [r, n]);
    // (and a pointer state's set, last, over another state's other value: a link's colour mode at press over its rest one)
    const md = (press) => ({ ...lk([]), anatomy: { root: { kind: 'container' } }, variants: [{ when: { blank: true }, set: { 'root.modes': { c: 'link' } } }, ...(press ? [{ when: { state: 'press', blank: true }, set: { 'root.modes': { c: press } } }] : [])] });
    const pm = roundTrip(md('link-pressed'), md(null), { layoutUnit: true }).rows.find((y) => y.at.startsWith('root.modes'));
    ok('a pointer state\'s set, last, over another state\'s other value is that state\'s row', pm && pm.pointer === true, pm);
    // (and not where another state gives the same value at the row: the press's own sibling key changed, or the press
    // saying what the rest says; review of 2026-11-26)
    const sib = (pc, dc) => ({ ...lk([]), anatomy: { root: { kind: 'container' } }, variants: [{ when: { blank: true }, set: { 'root.modes': { c: 'x', d: 'y' } } }, { when: { state: 'press', blank: true }, set: { 'root.modes': { c: pc, d: dc } } }] });
    const sr = roundTrip(sib('x', 'q'), sib('z', 'q'), { layoutUnit: true }).rows.find((y) => y.at === 'root.modes.c' || y.at === 'root.modes');
    const same = roundTrip(sib('x', 'y'), sib('z', 'y'), { layoutUnit: true }).rows.find((y) => y.at.startsWith('root.modes'));
    // (a press's set that a later state's adding the part again wipes is not the press's)
    const wipe = { ...lk([]), variants: [{ when: { state: 'press', blank: true }, set: { 'icon.modes': { theme: 'p' } } }, { when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', modes: { theme: 'link' } } } }] };
    const drawnAtPress = { ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', modes: { theme: 'link' } } } }, { when: { state: 'press', blank: true }, set: { 'icon.modes': { theme: 'q' } } }] };
    const wr = roundTrip(wipe, drawnAtPress, { layoutUnit: true }).rows.find((y) => y.at.startsWith('icon.modes'));
    ok('a pointer state\'s set wiped by a later state adding the part again is not that state\'s row', wr && wr.pointer === undefined, wr);
    // (nor where the press's set leaves the row's value as the rest draws it: a key it never had, or the mode repeated)
    const noMode = (press) => ({ ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', ...(press === 'repeat' && { modes: { theme: 'link' } }) } } }, { when: { state: 'press', blank: true }, set: { 'icon.modes': press === 'repeat' ? { theme: 'link' } : { d: 'a' } } }] });
    const drawnQ = (press) => ({ ...noMode(press), variants: [...noMode(press).variants.slice(0, 1), { when: { state: 'press', blank: true }, set: { 'icon.modes': { d: 'a', theme: 'q' } } }] });
    const kept = ['absent', 'repeat'].map((k) => roundTrip(noMode(k), drawnQ(k), { layoutUnit: true }).rows.find((y) => y.at === 'icon.modes.theme' || y.at === 'icon.modes'));
    ok('…nor where the press leaves the row\'s value as the rest draws it (a key it never had, a mode repeated)', kept.every((y) => y && y.pointer === undefined), kept);
    // (but a part only the press draws there is the press's change, whatever its field reads: a link's icon at press)
    const only = (m) => ({ ...lk([]), variants: [{ when: { state: 'press', blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', ...(m && { modes: m }) } } }] });
    const op = roundTrip(only(null), only({ theme: 'link' }), { layoutUnit: true }).rows.find((y) => y.at.startsWith('icon.modes'));
    ok('…but a part only the press draws there is the press\'s, its fields with it', op && op.pointer === true, op);
    // (and a field only the comparison's own forms hold, missing from the stored anatomy, stays the press's: a glyph's
    // colour said on its instance; review)
    const gl = (col) => ({ ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' }, 'icon/v': { kind: 'graphic', parent: 'icon', background: 'a' } } }, { when: { state: 'press', blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' }, 'icon/v': { kind: 'graphic', parent: 'icon', background: col } } }] });
    const gr = roundTrip(gl('b'), gl('c'), { layoutUnit: true }).rows.filter((y) => y.at.startsWith('icon'));
    ok('…and a field only the comparison forms (a glyph\'s colour on its instance) stays the press\'s', gr.length > 0 && gr.every((y) => y.pointer === true), gr);
    // (read as the rows are: an instance's opacity folded with its glyph's, which only the press changes, is the press's;
    // a prop the rest never gives and the press leaves out is none on both, not the press's; review)
    const op2 = (g) => ({ ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', opacity: 0.5 }, 'icon/v': { kind: 'graphic', parent: 'icon', background: 'a', opacity: 1 } } }, { when: { state: 'press', blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', opacity: 0.5 }, 'icon/v': { kind: 'graphic', parent: 'icon', background: 'a', opacity: g } } }] });
    const orow = roundTrip(op2(0.5), op2(1), { layoutUnit: true }).rows.filter((y) => /opacity/.test(y.at));
    const wp = (pressWith) => ({ ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' } } }, { when: { state: 'press', blank: true }, set: { 'icon.with': pressWith } }] });
    const wrow = roundTrip(wp({ Other: 'x' }), wp({ Other: 'x', Size: 'L' }), { layoutUnit: true }).rows.find((y) => /icon\.with/.test(y.at));
    ok('…an instance\'s opacity the press changes through its glyph is the press\'s; a prop it never gives, left out, is not', orow.length > 0 && orow.every((y) => y.pointer === true) && wrow && wrow.pointer === undefined, [orow, wrow]);
    // (and the reverse: a press whose raw value differs but folds to the rest's, an icon's Size said at its own width, is
    // not the press's; review)
    const sz = (size) => ({ ...lk([]), variants: [{ when: { blank: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', width: 20, height: 20 } } }, { when: { state: 'press', blank: true }, set: { 'icon.with': { Size: size } } }] });
    const srow = roundTrip(sz('20'), sz('24'), { layoutUnit: true }).rows.find((y) => /icon\.with/.test(y.at));
    ok('…nor a press whose value differs raw but folds to the rest\'s (an icon\'s Size said at its own width)', !srow || srow.pointer === undefined, srow);
    ok('…never where another state there gives the same value at the row (a sibling key the press changes, or the same value)', sr && sr.pointer === undefined && same && same.pointer === undefined, [sr, same]);
    ok('…the last variant to touch it decides, as expand() layers them, a combination last', (!laterSet || laterSet.pointer === undefined) && (!laterAdd || laterAdd.pointer === undefined) && combo && combo.pointer === true, [laterSet, laterAdd, combo]); }
  ok('a combination the library does not draw is not compared, and counted', (() => { const r = roundTrip({ ...two, invalid: [{ size: 'lg' }] }, two); return r.combinations === 1 && r.invalid === 1; })());
  { // a placed instance's key is compared only where both sides hold one: a reading from code holds none
    const placed = (key) => ({ ...two, anatomy: { ...two.anatomy, i: { kind: 'instance', parent: 'root', component: 'Button', ...(key && { key }) } } });
    const at = (a, b) => roundTrip(placed(a), placed(b)).rows.filter((r) => r.at === 'i.key').length;
    ok('a key one side lacks is no row; two keys that differ are one', at('web', null) === 0 && at('web', 'mobile') === 1 && at('web', 'web') === 0);
    // where the components already differ (Icons/stars against Icons/stars_filled), their keys differing is that same difference
    const icon = (component, key) => ({ ...two, anatomy: { ...two.anatomy, i: { kind: 'instance', parent: 'root', component, key } } });
    const r = roundTrip(icon('Icons/stars', 'k1'), icon('Icons/stars_filled', 'k2')).rows;
    ok('where the components differ, the key is no second row', r.filter((x) => x.at === 'i.component').length === 1 && r.filter((x) => x.at === 'i.key').length === 0);
    // (the keys of its swaps, derive's withKeys, alike: a reading from code holds none; two that differ are a row)
    const swapped = (wk) => ({ ...two, anatomy: { ...two.anatomy, i: { kind: 'instance', parent: 'root', component: 'Button', with: { Icon: 'x' }, ...(wk && { withKeys: wk }) } } });
    const wat = (a, b) => roundTrip(swapped(a), swapped(b)).rows.filter((x) => /^i\.withKeys/.test(x.at)).length;
    ok("a swap's key one side lacks is no row; two that differ are one", wat({ Icon: 'k1' }, null) === 0 && wat(null, { Icon: 'k1' }) === 0 && wat({ Icon: 'k1' }, { Icon: 'k2' }) === 1 && wat({ Icon: 'k1' }, { Icon: 'k1' }) === 0, [wat({ Icon: 'k1' }, null), wat({ Icon: 'k1' }, { Icon: 'k2' })]);
  }
  { // a placed instance's boolean axis in the design's spelling (true) and a reading's (True) is one value; a text is its own words
    const placed = (w) => ({ ...two, anatomy: { ...two.anatomy, i: { kind: 'instance', parent: 'root', component: 'Box', with: w } } });
    const rows = (a, b) => roundTrip(placed(a), placed(b)).rows.filter((r) => r.at.startsWith('i.with')).length;
    ok('a boolean word is the boolean in any case; true against False, or a text in another case, still differs',
      rows({ isChecked: 'true' }, { isChecked: 'True' }) === 0 && rows({ on: true }, { on: 'True' }) === 0 && rows({ isChecked: 'true' }, { isChecked: 'False' }) === 1 && rows({ Label: 'Go' }, { Label: 'go' }) === 1);
  }
  ok('every combination is compared unless a caller cuts them, and a cut is said, never silent', roundTrip(two, two).cut === undefined && roundTrip(two, two, { limit: 1 }).cut === 1 && roundTrip(two, two, { limit: 1 }).combinations === 1);
  const g = figmaSide({ ...two, variants: [{ when: { graphic: 'none' }, set: { 'root.radius': 'R/1' } }], invalid: [{ size: 'lg', graphic: 'none' }, { graphic: 'cup' }] });
  ok('a variant naming only its default holds everywhere; a combination not drawn loses it, or goes with its other values',
    g.variants.length === 1 && JSON.stringify(g.variants[0].when) === '{}' && JSON.stringify(g.invalid) === '[{"size":"lg"}]');
  // an icon's folded clip (derive's clipFolded) likewise: a combination at a code-only prop's other value goes, one at
  // its default loses it, and one left with nothing holds everywhere
  const h = figmaSide({ ...two, clipFolded: { a: [{ size: 'lg', graphic: 'none' }, { graphic: 'cup' }], b: [{ graphic: 'none' }], c: [{ graphic: 'cup' }] } });
  ok('a folded clip\'s combinations lose a code-only prop as a variant\'s do: its other values go, its default is left out, an emptied one is {}',
    JSON.stringify(h.clipFolded) === '{"a":[{"size":"lg"}],"b":[{}]}', JSON.stringify(h.clipFolded));
  // (and a hug kept at a size, derive's hugHeld, alike)
  const hh = figmaSide({ ...two, hugHeld: { 'a.width': [{ size: 'lg', graphic: 'none' }, { graphic: 'cup' }], 'c.height': [{ graphic: 'cup' }] } });
  ok('…and hugHeld alike', JSON.stringify(hh.hugHeld) === '{"a.width":[{"size":"lg"}]}', JSON.stringify(hh.hugHeld));
  ok('one matcher says whether a combination holds at a point: every key it names alike, none named holds everywhere',
    holdsAt({ size: 'lg' }, { size: 'lg', on: true }) && holdsAt({}, { size: 'sm' }) && !holdsAt({ size: 'lg' }, { size: 'sm' }) && !holdsAt({ on: false }, { on: true })
    && (() => { const t = { contract: 1, component: 'tag', props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
      const cut = (invalid) => roundTrip({ ...t, invalid }, t).invalid; return cut([{ size: 'lg' }]) === 1 && !cut([{ size: 'lg', mood: 'x' }]) && cut([{}]) === 2; })());
  ok('only a contract read from code recolours an instance', plan(two).fromCode === false && plan({ ...two, code: { from: 'code' } }).fromCode === true);
}

{ // a mode is set on every collection of its axis, each reached by one of its variables, its mode by the name Figma gives it
  const m = modeSets({ collections: { '2. Primitives - Colour': { modes: ['Light', 'Dark'], keys: { 'Blue/1': 'k1' } }, '3. Semantic': { modes: ['Light', 'Dark'], keys: { 'Text/strong': 'k2' } },
    '5. Responsive type': { modes: ['Desktop', 'Mobile'], hidden: ['Heading/size'], keys: { 'Heading/size': 'k5', 'Body/size': 'k3' } }, '1. Global': { modes: ['Mode 1'], keys: { 'S/1': 'k4' } } } });
  ok('each axis names its collections, a published variable of each, and its modes by the contract\'s spelling',
    m.theme.map((x) => x.key).join() === 'k1,k2' && m.theme[0].names.dark === 'Dark' && m['5-responsive-type'][0].names.mobile === 'Mobile' && m['5-responsive-type'][0].key === 'k3' && Object.keys(m).length === 2);
  const hid = { collections: { '5. Responsive type': { modes: ['Desktop', 'Mobile'], hidden: ['Heading/size', 'Body/size'], keys: { 'Heading/size': 'k5', 'Body/size': 'k3' } } } };
  ok('…a collection all hidden from publishing has no key another file could import; in the library\'s own file it has one, with its name',
    modeSets(hid)['5-responsive-type'][0].key === undefined && modeSets(hid, { ownFile: true })['5-responsive-type'][0].key === 'k5' && modeSets(hid, { ownFile: true })['5-responsive-type'][0].name === 'Heading/size');
  const remote = { collections: { 'Icon helper': { remote: true, modes: ['Default', 'Link'], hidden: ['color/icon'], keys: { 'color/icon': 'k9' } } } };
  ok('…another library\'s collection, all hidden, has none even in the library\'s own file: the desktop app never answers its import', modeSets(remote, { ownFile: true })['icon-helper'][0].key === undefined, JSON.stringify(modeSets(remote, { ownFile: true })));
}

// a part turned a quarter is sized on the parent's axes in Figma: its own width by the vertical sizing, as derive reads it
ok('a part turned a quarter sets its own width by Figma\'s vertical sizing and its height by the horizontal; any other by its own axes',
  JSON.stringify(sizingAxes({ rotation: 90 }, true)) === '[["width","layoutSizingVertical"],["height","layoutSizingHorizontal"]]' && sizingAxes({ rotation: -90 }, true)[0][1] === 'layoutSizingVertical'
  && sizingAxes({ rotation: 45 }, true)[0][1] === 'layoutSizingHorizontal' && sizingAxes({}, true)[0][1] === 'layoutSizingHorizontal'
  // (only a part code draws in a wrapper, to-code turnedParts, carried to the drawing as P.turned)
  && sizingAxes({ rotation: 90 }, false)[0][1] === 'layoutSizingHorizontal' && /"turned":\[\]/.test(pluginCode(chipContract, {})));

// the run's guards, run against a stand-in for Figma's file: its pages, and the plugin data each keeps
const data = () => { const d = {}; return { getSharedPluginData: (ns, k) => d[k] || '', setSharedPluginData: (ns, k, v) => { d[k] = v; } }; };
const page = (name) => ({ name, type: 'PAGE', children: [], ...data() });
const file = (names) => {
  const root = { children: names.map(page), ...data(), insertChild(i, p) { const at = this.children.indexOf(p); if (at >= 0) this.children.splice(at, 1); this.children.splice(i, 0, p); } };
  globalThis.figma = { root, currentPage: root.children[0], loadAllPagesAsync: async () => {}, getNodeByIdAsync: async () => null,
    createPage() { const p = page('Page'); root.children.push(p); return p; }, setCurrentPageAsync: async (p) => { globalThis.figma.currentPage = p; } };
  return root;
};
const Guarded = Object.getPrototypeOf(async () => {}).constructor;
const run = (code) => new Guarded(code)();
let root = file(['Alpha', 'Zeta']);
root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(Date.now())); root.setSharedPluginData('toolkit.roundtrip', 'to-figma-beat', String(Date.now()));
const refused = await run(BEFORE('Chip') + 'return { ran: true };');
ok('while another drawing runs, a run is refused before it makes a page or shows one',
  /still running/.test(refused.refused) && root.children.map((p) => p.name).join() === 'Alpha,Zeta' && figma.currentPage.name === 'Alpha');
root = file(['Alpha', 'Zeta']);
const ran = await run(BEFORE('Chip') + 'return { token: String(__token) };');
ok('with none running, it takes the file\'s token and draws on a page of its own name, put among the others by name',
  ran.token === root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') && root.children.map((p) => p.name).join() === 'Alpha,Chip,Zeta' && figma.currentPage.name === 'Chip');
{ // (2026-12-04) the record moved to shared plugin data, which Figma's cloud reads too: a page recorded before, its record
  // private, is read from that once, and written shared; where private plugin data is refused (the cloud) it is none
  root = file(['Chip']);
  const old = root.children[0]; old.getPluginData = (k) => (k === 'drawings' ? JSON.stringify({ by: {}, all: ['kept:7:7'] }) : '');
  figma.getNodeByIdAsync = async (id) => (id === '7:7' ? { id, type: 'COMPONENT', name: 'Chip', getInstancesAsync: async () => [{}] } : null);
  const moved = await run(BEFORE('Chip') + 'return __rec;');
  ok('a page whose record is private (drawn before the move) is read from it, and the record written shared', JSON.stringify(moved.all) === '["kept:7:7"]' && JSON.parse(old.getSharedPluginData(DATA_NS, 'drawings')).all.includes('kept:7:7'), moved);
  root = file(['Chip']);
  root.children[0].getPluginData = () => { throw new Error('figma.getPluginData is not supported in this host runtime'); };
  const cloud = await run(BEFORE('Chip') + 'return __rec;');
  ok('…and where private plugin data is refused, the page has no record yet', JSON.stringify(cloud.all) === '[]', cloud);
}
{ // --adopt-legacy: the records the bridge kept privately copied to shared, exactly, once; and a cloud draw into a file whose
  // records are private refuses before it claims the file
  const { ADOPT, MADE } = await import('./to-figma.mjs');
  // a node holding shared and private plugin data apart, as Figma does
  const node = (name, kids = [], priv = {}) => { const sh = {}, pr = { ...priv }; return { name, type: 'FRAME', children: kids, sh, pr, getSharedPluginData: (ns, k) => (ns === DATA_NS ? sh[k] || '' : ''), setSharedPluginData: (ns, k, v) => { if (ns === DATA_NS) sh[k] = v; }, getPluginData: (k) => pr[k] || '', setPluginData: (k, v) => { pr[k] = v; }, async loadAsync() {} }; };
  const record = JSON.stringify({ by: { Chip: '9:9' }, all: ['9:9', 'kept:8:8'] });
  const build = () => {
    const mine = node('Chip set', [], { [MADE]: 'made:1:1' }), theirs = node('A person\'s frame'), shared = node('Already shared', [], { [MADE]: 'made:2:2' });
    shared.sh[MADE] = 'made:shared:2';
    const chip = node('Chip', [mine, theirs, shared], { drawings: record }), empty = node('Page 1'), done = node('Done', [], { drawings: 'private' });
    done.sh.drawings = 'shared record';
    const rootNode = node('root', [chip, empty, done], { 'round-trip-project': 'one' });
    globalThis.figma = { root: rootNode, loadAllPagesAsync: async () => {} };
    return { rootNode, chip, mine, theirs, shared, done, empty };
  };
  const w = build();
  const first = await run(ADOPT);
  ok('--adopt-legacy: a page\'s private record, a child\'s private marker and the file\'s owner claim are copied to shared as they were',
    w.chip.sh.drawings === record && w.mine.sh[MADE] === 'made:1:1' && w.rootNode.sh['round-trip-project'] === 'one' && JSON.stringify(first) === '{"owner":1,"pages":1,"nodes":1}', first);
  ok('…what the tool did not record stays unrecorded, and a shared value already there is not overwritten', Object.keys(w.theirs.sh).length === 0 && w.shared.sh[MADE] === 'made:shared:2' && w.done.sh.drawings === 'shared record' && Object.keys(w.empty.sh).length === 0, { theirs: w.theirs.sh, done: w.done.sh });
  ok('…the private data is left where it was', w.chip.pr.drawings === record && w.rootNode.pr['round-trip-project'] === 'one');
  const second = await run(ADOPT);
  ok('…and a second run copies nothing', JSON.stringify(second) === '{"owner":0,"pages":0,"nodes":0}', second);
  // control: a host that refuses private plugin data (the cloud) copies nothing and does not throw
  build(); for (const n of [figma.root, ...figma.root.children, ...figma.root.children.flatMap((c) => c.children)]) n.getPluginData = () => { throw new Error('not supported in this host runtime'); };
  ok('control: where private plugin data is refused, nothing is copied', JSON.stringify(await run(ADOPT)) === '{"owner":0,"pages":0,"nodes":0}');
  // the cloud draw: no shared claim and a page with content and no shared record refuses before claiming; the record shared, it claims
  const { drawRun, HEARD } = await import('./to-figma.mjs');
  const owner = (z) => async (code) => { if (!code.startsWith('const p = ')) throw new Error('drawn'); return run(code); };
  const cloudTry = async (project = 'one') => { try { await drawRun(owner(), contract, {}, { into: 'F', project, cloud: true }); return null; } catch (e) { return e.message; } };
  { const b = build(); b.rootNode.pr = {}; b.rootNode.getPluginData = () => ''; for (const n of b.rootNode.children) n.getPluginData = () => '';
    const said = await cloudTry();
    ok('a cloud draw into a file with no shared claim and a page with content and no shared record refuses, naming it, before claiming', /^refused: F has no owner claim the cloud can read, and a page holds content with no shared record \(Chip\).*run eval\.mjs --adopt-legacy through the Bridge first/.test(said || '') && !b.rootNode.sh['round-trip-project'], said);
    b.chip.sh.drawings = record;
    const after = await cloudTry();
    ok('…and once that page has its shared record it goes on to draw (the stand-in stops it there) and claims the file', after === 'drawn' && b.rootNode.sh['round-trip-project'] === 'one', after);
    b.rootNode.sh['round-trip-project'] = '';
    b.chip.sh.drawings = '';
    b.chip.children = [];
    ok('control: a file whose pages hold nothing without a record is claimed, never refused', (await cloudTry()) === 'drawn' && b.rootNode.sh['round-trip-project'] === 'one');
    b.rootNode.sh['round-trip-project'] = '';
    b.chip.loadAsync = async () => { throw new Error('page not loaded'); };
    const unloaded = await cloudTry();
    ok('…and a page the host will not load refuses the claim, named as not loaded: what it holds is unknown', /a page holds content with no shared record \(Chip \(not loaded\)\)/.test(unloaded || '') && !b.rootNode.sh['round-trip-project'], unloaded); }
}
{ // (2026-12-04) every reader of a drawing's records reads a private one too (drawn before the move), so the bridge and
  // the cloud see the same records; and a drawing by older code, holding the file under the private keys, still excludes
  root = file(['Alpha']);
  const priv = { 'to-figma-running': String(Date.now()), 'to-figma-beat': String(Date.now()) };
  root.getPluginData = (k) => priv[k] || '';
  ok('a drawing by older code that holds the file under the private keys refuses a run', /still running/.test((await run(BEFORE('Chip') + 'return { ran: true };')).refused || ''));
  ok('…and a patch', /still running/.test((await run(PATCH_BEFORE('1:2') + 'return { ran: true };')).refused || ''));
  const old = page('Mine'); old.getPluginData = (k) => (k === 'drawings' ? '{"by":{}}' : '');
  ok('drawnPageOf knows a page by its private record', drawnPageOf({ type: 'FRAME', parent: old }) === true && drawnPageOf({ type: 'FRAME', parent: page('Theirs') }) === false);
  root = file(['Chip']);
  const left = { id: '5:5', type: 'FRAME', ...data(), getPluginData: (k) => (k === MADE ? 'made:5:5' : ''), remove() { this.gone = true; } };
  root.children[0].children.push(left);
  await run(BEFORE('Chip') + 'return null;');
  ok('the sweep of a stopped run\'s unplaced nodes reads their private marker too', left.gone === true);
  root = file(['Chip']);
  root.children[0].getPluginData = (k) => (k === 'drawings' ? JSON.stringify({ by: { Chip: '9:9' }, all: ['9:9'] }) : '');
  const asked = []; figma.getNodeByIdAsync = async (id) => { asked.push(id); return null; };
  await new Guarded(`const DATA_NS = ${JSON.stringify(DATA_NS)}; return (${READBACK.toString()})('Chip', null, 'Chip');`)();
  ok('READBACK finds a drawing by its page\'s private record', asked.includes('9:9'), asked);
  figma.getNodeByIdAsync = async () => null;
}
root = file(['Alpha']);
const stale = await run(BEFORE('Chip') + `figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); figma.currentPage.setSharedPluginData('toolkit.roundtrip', 'drawings', 'theirs'); ${FAILED} return { left: figma.currentPage.getSharedPluginData('toolkit.roundtrip', 'drawings'), token: figma.root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') };`);
ok('a run that fails after a newer one took over touches neither that run\'s record nor its token', stale.left === 'theirs' && stale.token === 'newer');
root = file(['Alpha']);
{ const gone = []; figma.getNodeByIdAsync = async (id) => ({ id, removed: false, remove() { gone.push(id); } });
  const quit = await run(BEFORE('Chip') + `__given.push('1:1', '1:2'); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); try { throw new Error('any failure: its own, or a removed node'); } catch (e) { ${FAILED} return { token: figma.root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') }; }`);
  ok('a run given up on clears the parts it made, which its page\'s record never named, and leaves the token free', gone.join() === '1:1,1:2' && quit.token === ''); }
root = file(['Alpha']);
const given = await run(BEFORE('Chip', 123) + 'return String(__token);');
ok('the runner chooses the run\'s token, so it can take back its own and leave a newer run\'s alone', given === '123' && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === '123');
{ // an import Figma left unanswered fails the drawing: the set is removed, never kept with values unbound, and the token freed
  const gone = [], setAsks = []; figma.getNodeByIdAsync = async (id) => ({ id, removed: false, remove() { gone.push(id); } });
  // (the page holds an earlier drawing of it, 1:1, the new set, 9:9, and a part this run made and never placed, 9:11)
  const after = (missing) => { root = file(['Alpha']); gone.length = 0; setAsks.length = 0; figma.__set = { id: '9:9', remove() { gone.push('9:9'); } };
    figma.getNodeByIdAsync = async (id) => { if (id === '9:9') setAsks.push(id); return { id, type: 'COMPONENT', getInstancesAsync: async () => [], removed: false, remove() { gone.push(id); } }; };
    return run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', '9:9'); __page.children.push(figma.__set, { id: '9:11', remove() { figma.__stray = true; } }); const __res = { set: '9:9', parts: ['9:10'], missing: ${JSON.stringify(missing)} }; ${AFTER('Chip')} return { kept: JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings')).by.Chip || null };`); };
  figma.__stray = false;
  const silent = await after(['Space/150 (no answer)', 'a fill (not bound)']);
  const rec = JSON.parse(root.children[1].getSharedPluginData('toolkit.roundtrip', 'drawings'));
  ok('a drawing an import went unanswered in is removed and refused, naming the import; the page records no drawing of it',
    /went unanswered.*Space\/150 \(no answer\)/.test(silent.refused || '') && !/not bound/.test(silent.refused) && gone.includes('9:9') && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === '' && !rec.all.includes('9:9'), silent);
  ok('…the set removed by the page sweep, never read first (a busy Figma would hold the refusal a minute on it)', !setAsks.length, setAsks);
  ok('…the earlier drawing of it survives, still the one the page records, and a part made but never placed is swept', rec.by.Chip === '1:1' && rec.all.includes('1:1') && !gone.includes('1:1') && figma.__stray === true, { rec, gone });
  const font = await after(['font of Label (no answer)']);
  ok('…a font that never loads is the machine\'s, a row of the reading: the drawing is kept, and replaces the earlier one', !font.refused && font.kept === '9:9' && !gone.includes('9:9') && gone.includes('1:1'), font);
  ok('…the predicate is the one eval.mjs reads a drawing\'s output with', JSON.stringify(unansweredOf(['x (no answer)', ' font of y (no answer)', 'z (failed)'])) === '["x (no answer)"]'); }
{ // a superseded drawing whose use Figma leaves unanswered is kept, recorded unsure; the next drawing asks again and
  // removes it once it has no instances, so superseded drawings never pile up; its components asked twenty at a time
  const quietT = globalThis.setTimeout, quietI = globalThis.setInterval, gone = [], asked = new Set();
  let inFlight = 0, most = 0, answers = false, onAsk = () => {};
  // (each drawing's 45 components; `answers`: true, false (never), 'partly' (every other one never), 'refused', 'used'
  // (one instance each), or a function of the drawing's id giving one of those)
  const ask = (id, i) => { inFlight++; most = Math.max(most, inFlight); asked.add(id); onAsk();
    const how = typeof answers === 'function' ? answers(id) : answers, a = how === 'partly' ? i % 2 === 0 : how;
    return a === 'refused' ? Promise.reject(new Error('not loaded')) : a ? Promise.resolve(a === 'used' ? [{}] : []).finally(() => inFlight--) : new Promise(() => {}); };
  const node = (id) => ({ id, type: 'COMPONENT_SET', name: 'Chip', y: 0, height: 10, removed: false, findAll: (f) => Array.from({ length: 45 }, (_, i) => ({ type: 'COMPONENT', id: `${id}/c${i}`, getInstancesAsync: () => ask(id, i) })).filter(f), remove() { gone.push(id); } });
  // (the timer holds the process until the race settles, so a run that hangs is 'held', an assertion, never a hang)
  const held = (p) => { let t; return Promise.race([p, new Promise((r) => { t = quietT(() => r('held'), 3000); })]).finally(() => clearTimeout(t)); };
  const fresh = () => { inFlight = 0; most = 0; asked.clear(); };
  const superseded = () => held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1'); const __res = { set: '9:9', parts: [], missing: [] }; ${AFTER('Chip')} return JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings'));`));
  const next = () => held(run(BEFORE('Chip') + `return JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings'));`));
  globalThis.setTimeout = (f, ms) => quietT(f, ms === 60000 ? 0 : ms);
  try {
    const reset = () => { root = file(['Alpha']); gone.length = 0; figma.getNodeByIdAsync = async (id) => (gone.includes(id) || /^(kept|unsure):/.test(id) ? null : node(id)); };
    reset();
    const first = await superseded();
    ok('a superseded drawing whose instances Figma never counts is kept, recorded unsure, its components asked twenty at a time',
      first !== 'held' && first.all.includes('unsure:1:1') && first.by.Chip === '9:9' && !gone.includes('1:1') && most === 20, { first, most });
    answers = true; fresh();
    const second = await next();
    ok('…the next drawing asks again, and one with no instances is removed, its record with it',
      second !== 'held' && !second.all.some((x) => x.endsWith('1:1')) && gone.includes('1:1') && second.all.includes('9:9') && most <= 20, { second, gone, most });
    // a batch Figma answers in part, or refuses, is no answer: kept unsure
    for (const how of ['partly', 'refused']) {
      reset(); answers = how; fresh();
      const r = await superseded();
      ok(`…a batch Figma ${how === 'partly' ? 'answers only in part' : 'refuses'} is no answer: the drawing kept, unsure`, r !== 'held' && r.all.includes('unsure:1:1') && !gone.includes('1:1'), r);
    }
    // two unsure: the first batch silent ends the asking for this run, the other never asked; the beat kept while it waits
    reset();
    const pre = await held(run(BEFORE('Chip') + `__rec.all.push('unsure:2:1', 'unsure:3:1'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    let timers = 0;
    globalThis.setInterval = () => { timers++; return 0; };
    answers = false; fresh(); onAsk = () => {};
    const silentRun = await next();
    ok('…the first batch Figma leaves silent ends the asking for the run: one wait, the other unsure drawing never asked', pre === 1 && silentRun !== 'held' && asked.has('2:1') && !asked.has('3:1') && silentRun.all.includes('unsure:2:1') && silentRun.all.includes('unsure:3:1'), { silentRun, asked: [...asked] });
    ok('…and it waits with no timer beating inside the call (one broke a cloud call, 2026-12-07): its minute is inside the claim\'s lapse', timers === 0 && LAPSE > 60000, timers);
    // a newer drawing took the file while it waited: nothing changed, the record left as it was
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    answers = true; fresh(); onAsk = () => root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer');
    const lost = await next();
    const kept = JSON.parse(root.children.find((p) => p.name === 'Chip').getSharedPluginData('toolkit.roundtrip', 'drawings'));
    ok('…a run a newer one took over from while it asked changes nothing: refused, no drawing removed, the record as it was',
      lost !== 'held' && /a newer drawing began/.test(lost.refused || '') && !gone.length && kept.all.includes('unsure:2:1') && kept.all.includes('unsure:3:1'), { lost, gone, kept });
    globalThis.setInterval = quietI;
    // every read before the drawing is bounded: one Figma leaves unanswered refuses the drawing as Figma busy, naming
    // it, the token given back and nothing changed (the record's drawings, a failed one's sweep, the page's instances)
    const pageOf = () => root.children.find((p) => p.name === 'Chip');
    reset();
    await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', '2:2'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    figma.getNodeByIdAsync = () => new Promise(() => {});
    const recSilent = await next();
    ok('…a record Figma never says the drawings of refuses the drawing, Figma busy, its token given back, nothing removed',
      recSilent !== 'held' && recSilent.refused === "Figma busy: refused at its page's record of drawings" && JSON.stringify(recSilent.unanswered) === '["its page\'s record of drawings (no answer: Figma busy)"]'
      && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === '' && !gone.length, recSilent);
    // (2:2 a drawing that failed partway: answered once for the record, silent for its sweep)
    let asks = 0; figma.getNodeByIdAsync = (id) => (++asks > 2 ? new Promise(() => {}) : Promise.resolve(node(id)));
    const sweepSilent = await next();
    ok('…so too the sweep of a drawing that failed partway', sweepSilent !== 'held' && /^Figma busy: refused at a drawing that failed partway/.test(sweepSilent.refused || '') && !gone.length, sweepSilent);
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    asks = 0; figma.getNodeByIdAsync = (id) => { if (++asks > 2) root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); return Promise.resolve(node(id)); };
    const sweepLost = await next();
    ok('…and a sweep a newer drawing took the file during removes nothing', sweepLost !== 'held' && /a newer drawing began/.test(sweepLost.refused || '') && !gone.length, sweepLost);
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    reset();
    await held(run(BEFORE('Chip') + 'return 1;'));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    pageOf().children.push({ id: '7:7', type: 'INSTANCE', name: 'Placed', getMainComponentAsync: () => new Promise(() => {}) }, { id: '7:8', type: 'INSTANCE', name: 'Other', getMainComponentAsync: () => Promise.reject(new Error('gone')) });
    const otherSilent = await next();
    ok("…and the main components of the page's instances, asked at once (one refused never failing its siblings)",
      otherSilent !== 'held' && /^Figma busy: refused at the components of the instances on its page/.test(otherSilent.refused || '') && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === '', otherSilent);
    pageOf().children.length = 0;
    // a drawing refused as Figma busy takes what it made and did not finish with it, the page's drawing kept
    reset();
    const dropped = await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1'); for (const id of ['5:5', '5:6']) { __started(id); __given.push(id); } await __drop(); ${FAILED} return JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings'));`));
    ok('…a drawing refused as Figma busy removes the parts it made and never finished, the earlier drawing kept and still recorded',
      dropped !== 'held' && gone.includes('5:5') && gone.includes('5:6') && !gone.includes('1:1') && JSON.stringify(dropped.all) === '["1:1"]', { dropped, gone });
    // a read Figma refuses (rejects) is no proof a drawing is gone: the record's drawing, a failed one and an unsure one
    // all stay recorded, none removed
    reset();
    await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', '2:2', 'unsure:3:3'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    figma.getNodeByIdAsync = () => Promise.reject(new Error('not loaded'));
    const rejected = await next();
    ok('…a read Figma refuses keeps the drawing recorded: the last drawing, a failed one and an unsure one, none removed',
      rejected !== 'held' && !rejected.refused && JSON.stringify(rejected.all) === '["1:1","2:2","unsure:3:3"]' && rejected.by.Chip === '1:1' && !gone.length, { rejected, gone });
    // AFTER's read of the last drawing bounded: unanswered or refused, the drawing is refused, Figma busy, the new set
    // removed and the last drawing still the one recorded (left beside it unrenamed, a lookup by name took either); the
    // set, on the page, removed by FAILED's page sweep, so a set Figma leaves silent too is removed all the same
    const before = '{"by":{"Chip":"1:1"},"all":["1:1","9:9"]}';
    const replaced = () => held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', '9:9'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); __given.push('9:9', '9:10'); __page.children.push(globalThis.__set); const __res = { set: '9:9', parts: ['9:10'], missing: [] }; ${AFTER('Chip')}`));
    const never = () => new Promise(() => {});
    for (const [how, read, setRead] of [['unanswered', never], ['refused', () => Promise.reject(new Error('not loaded'))], ['unanswered, and the set\'s own read silent too', never, never]]) {
      reset(); globalThis.__set = node('9:9');
      figma.getNodeByIdAsync = async (id) => (id === '1:1' ? read() : id === '9:9' && setRead ? setRead() : /^(kept|unsure):/.test(id) ? null : node(id));
      const r = await replaced(), rec = JSON.parse(pageOf().getSharedPluginData('toolkit.roundtrip', 'drawings'));
      ok(`…AFTER's read of the last drawing ${how}: refused, Figma busy, the new set removed, the last drawing kept as the one recorded`,
        r !== 'held' && (r || {}).refused === 'Figma busy: refused at the last drawing' && JSON.stringify((r || {}).unanswered) === '["the last drawing (no answer: Figma busy)"]'
        && gone.includes('9:9') && !gone.includes('1:1') && rec.by.Chip === '1:1' && JSON.stringify(rec.all) === '["1:1"]' && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === '', { r, rec, gone });
    }
    // a newer drawing took the file while AFTER waited on the last drawing (its read unanswered or answered, or its
    // instances being counted): refused as a newer drawing, never Figma busy; the last drawing neither removed nor
    // renamed, the record as the newer run has it, its token left alone, and what this run made swept
    // (counted: the token flipped at the first count, the last drawing in use or not; no batch asked after it)
    for (const how of ['unanswered', 'answered', 'counted', 'counted, in use']) {
      reset(); globalThis.__set = node('9:9'); answers = how === 'counted, in use' ? 'used' : true; fresh();
      const flip = () => root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'), last = node('1:1');
      let counts = 0;
      onAsk = how.startsWith('counted') ? () => { counts++; flip(); } : () => {};
      figma.getNodeByIdAsync = async (id) => { if (id === '1:1') { if (!how.startsWith('counted')) flip(); return how === 'unanswered' ? new Promise(() => {}) : last; } return /^(kept|unsure):/.test(id) ? null : node(id); };
      const takenOver = await replaced();
      ok(`…a newer drawing took the file while AFTER's read of the last drawing was ${how}: refused as that, the last drawing neither removed nor renamed, the record and the token the newer run's, what this run made swept`,
        takenOver !== 'held' && /^a newer drawing began/.test((takenOver || {}).refused || '') && !(takenOver || {}).unanswered && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === 'newer'
        && !gone.includes('1:1') && last.name === 'Chip' && gone.includes('9:9') && gone.includes('9:10') && pageOf().getSharedPluginData('toolkit.roundtrip', 'drawings') === before && counts <= 20,
        { takenOver, gone, name: last.name, counts, rec: pageOf().getSharedPluginData('toolkit.roundtrip', 'drawings') });
      root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); onAsk = () => {}; answers = true;
    }
    // a read before the drawing Figma leaves silent while a newer run took the file: refused as a newer drawing, never
    // Figma busy, the token the newer run's
    reset();
    await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    figma.getNodeByIdAsync = () => { root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); return new Promise(() => {}); };
    const busyLost = await next();
    ok('…a read before the drawing left silent while a newer run took the file: refused as a newer drawing, never Figma busy',
      busyLost !== 'held' && /^a newer drawing began/.test((busyLost || {}).refused || '') && !(busyLost || {}).unanswered && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === 'newer', busyLost);
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    // a drawing's use asked after a newer run took the file is null, never false: a run taken over removes nothing
    reset(); answers = true; fresh(); globalThis.__n = node('1:1');
    const inUseLost = await held(run(BEFORE('Chip') + `figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); return await __inUse(globalThis.__n);`));
    ok('…a drawing\'s use asked once a newer run took the file is null, never false (which would remove it)', inUseLost === null && !asked.size, { inUseLost, asked: [...asked] });
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    // a run a newer one took over writes no step of its own: the step is the newer run's
    reset();
    const stepped = await held(run(BEFORE('Chip') + `figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-step', 'theirs'); __step('mine'); return figma.root.getSharedPluginData('toolkit.roundtrip', 'to-figma-step');`));
    ok('…a run a newer one took over writes no step: the step stays the newer run\'s', stepped === 'theirs', stepped);
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    // a newer drawing took the file while the page's instances were asked about: refused as that, never as the page
    // holding something this tool did not draw
    reset();
    await held(run(BEFORE('Chip') + 'return 1;'));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    pageOf().children.push({ id: '7:7', type: 'INSTANCE', name: 'Placed', getMainComponentAsync: async () => { root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); return null; } });
    const otherLost = await next();
    ok("…a newer drawing took the file while its page's instances were asked about: refused as that, never as a stranger on the page",
      otherLost !== 'held' && /a newer drawing began/.test((otherLost || {}).refused || '') && root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') === 'newer', otherLost);
    pageOf().children.length = 0; root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    // a run a newer one took over from clears what it made with a bounded read (FAILED's other branch): Figma silent, it
    // ends; Figma answering, the parts are removed
    reset();
    figma.getNodeByIdAsync = () => new Promise(() => {});
    const lostFailed = await held(run(BEFORE('Chip') + `__given.push('5:5'); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); ${FAILED} return 1;`));
    ok("…FAILED's sweep for a run a newer one took over is bounded: Figma silent, it ends, nothing removed", lostFailed === 1 && !gone.length, { lostFailed, gone });
    reset();
    const lostAnswered = await held(run(BEFORE('Chip') + `__given.push('5:5', '5:6'); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); ${FAILED} return 1;`));
    ok('…and Figma answering, the parts it made are removed', lostAnswered === 1 && gone.join() === '5:5,5:6', { lostAnswered, gone });
    // AFTER in a run a newer one took over from: everything it made swept as FAILED sweeps, the set asked once
    reset();
    let setAsks = 0;
    figma.getNodeByIdAsync = async (id) => { if (id === '9:9') setAsks++; return /^(kept|unsure):/.test(id) ? null : node(id); };
    const lostSet = await held(run(BEFORE('Chip') + `__given.push('9:9', '9:10'); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'newer'); const __res = { set: '9:9', parts: ['9:10'], missing: [] }; ${AFTER('Chip')}`));
    ok("…AFTER in a run a newer one took over: what it made is swept whole, as FAILED sweeps, the set read once",
      lostSet !== 'held' && /a newer drawing began/.test((lostSet || {}).refused || '') && gone.includes('9:9') && gone.includes('9:10') && setAsks === 1, { lostSet, gone, setAsks });
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    // a failed drawing's sweep: one answered removed, one gone forgotten, one refused kept recorded
    reset();
    await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', '2:2', '3:3', '4:4'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    let sweeps = 0;
    figma.getNodeByIdAsync = async (id) => (++sweeps <= 4 ? node(id) : id === '3:3' ? null : id === '4:4' ? Promise.reject(new Error('not loaded')) : node(id));
    const mixed = await next();
    ok('…a sweep that meets an answered, a gone and a refused drawing: removes the first, forgets the second, keeps the third recorded',
      mixed !== 'held' && gone.join() === '2:2' && JSON.stringify(mixed.all) === '["1:1","4:4"]', { mixed, gone });
    // __drop with a part Figma refuses: the answered one removed, the refused one kept recorded
    reset();
    figma.getNodeByIdAsync = async (id) => (id === '5:6' ? Promise.reject(new Error('not loaded')) : /^(kept|unsure):/.test(id) ? null : node(id));
    const dropFail = await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1'); for (const id of ['5:5', '5:6']) { __started(id); __given.push(id); } await __drop(); ${FAILED} return JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings'));`));
    ok('…a busy refusal\'s sweep with a part Figma refuses: the answered part removed, the refused one kept recorded for the next sweep',
      dropFail !== 'held' && gone.join() === '5:5' && JSON.stringify(dropFail.all) === '["1:1","5:6"]', { dropFail, gone });
    // an unsure drawing whose read Figma refuses is skipped, the next one still asked
    reset();
    await held(run(BEFORE('Chip') + `__rec.all.push('unsure:2:1', 'unsure:3:1'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    answers = true; fresh(); onAsk = () => {};
    figma.getNodeByIdAsync = async (id) => (id === '2:1' ? Promise.reject(new Error('not loaded')) : /^(kept|unsure):/.test(id) ? null : node(id));
    const skipped = await next();
    ok('…an unsure drawing whose read Figma refuses is skipped, kept unsure, and the next one still asked',
      skipped !== 'held' && skipped.all.includes('unsure:2:1') && !skipped.all.some((x) => x.endsWith('3:1')) && gone.includes('3:1') && !gone.includes('2:1'), { skipped, gone });
    // an unsure drawing whose instances Figma refuses to count is skipped the same, the next one still asked
    reset();
    await held(run(BEFORE('Chip') + `__rec.all.push('unsure:2:1', 'unsure:3:1'); __page.setSharedPluginData('toolkit.roundtrip', 'drawings', JSON.stringify(__rec)); return 1;`));
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    answers = (id) => (id === '2:1' ? 'refused' : true); fresh();
    const uncounted = await next();
    ok('…an unsure drawing whose instances Figma refuses to count is skipped, kept unsure, and the next one still asked',
      uncounted !== 'held' && uncounted.all.includes('unsure:2:1') && !uncounted.all.some((x) => x.endsWith('3:1')) && gone.includes('3:1') && !gone.includes('2:1'), { uncounted, gone });
    // a superseded drawing's tag recorded once, though the record already holds it
    reset();
    answers = 'used'; fresh();
    const tagged = await held(run(BEFORE('Chip') + `__rec.by.Chip = '1:1'; __rec.all.push('1:1', 'kept:1:1'); const __res = { set: '9:9', parts: [], missing: [] }; ${AFTER('Chip')} return JSON.parse(__page.getSharedPluginData('toolkit.roundtrip', 'drawings'));`));
    ok('…a superseded drawing\'s tag is recorded once, though the record already held it', tagged !== 'held' && JSON.stringify(tagged.all) === '["kept:1:1","9:9"]' && tagged.by.Chip === '9:9', tagged);
    // one kept as in use (a run stopped before its reading was written leaves it so too): asked again by its recorded id,
    // removed once nothing uses it, left where something still does or Figma does not say
    for (const [how, all] of [[true, '["9:9"]'], ['used', '["kept:1:1","9:9"]'], [false, '["kept:1:1","9:9"]'], ['refused', '["kept:1:1","9:9"]']]) {
      reset(); answers = 'used'; fresh(); await superseded();
      root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
      answers = how; fresh(); const settled = await next();
      ok(`…a superseded drawing kept as in use is asked again by the next one: ${how === true ? 'no longer used, removed' : how === 'used' ? 'still used, kept' : `${how || 'silent'}, kept`}`, settled !== 'held' && asked.has('1:1/c0') === false && asked.has('1:1') && JSON.stringify(settled.all) === all && gone.includes('1:1') === (how === true), { settled, gone, asked: [...asked] });
    }
    // the drawing its page records is found by that record, though another set there has its name
    reset(); answers = 'used'; fresh(); await superseded();
    { const page = root.children.find((p) => p.name === 'Chip'); page.children.unshift({ id: '7:7', type: 'COMPONENT_SET', name: 'Chip' });
      const found = await run(`const n = ${DRAWN_SET('Chip')}; return n && n.id;`), none = await run(`return ${DRAWN_SET('Alpha')};`);
      ok('the drawn set is the one its page records, never one of its name', found === '9:9' && none === null, { found, none }); }
    answers = true;
  } finally { globalThis.setTimeout = quietT; globalThis.setInterval = quietI; }
}
{ // a drawing in the library's own file: its component binds a variable of another library, hidden from publishing, whose
  // name the snapshot keys to another variable of the same name (two remote collections of one name); the one bound is
  // taken from the file by name, never the snapshot's key imported (which fails, and left the padding a raw number)
  const calls = [];
  const v = (id, key, name, col) => ({ id, key, name, variableCollectionId: col, remote: true, hiddenFromPublishing: true });
  const byId = { 'V:pad': v('V:pad', 'k-bound', 'Space/150', 'C:space'), 'V:mode': v('V:mode', 'k-mode-bound', 'Tone/fg', 'C:tone'), 'V:nested': v('V:nested', 'k-nested', 'Tone/fg', 'C:nested'), 'V:elsewhere': v('V:elsewhere', 'k-elsewhere', 'Tone/fg', 'C:other'),
    'V:copyA': v('V:copyA', 'k-mode-snapshot', 'Tone/fg', 'C:toneA'), 'V:copyB': v('V:copyB', 'k-copyB', 'Tone/fg', 'C:toneB') };
  const collections = { 'C:tone': 'Tone', 'C:nested': 'Tone', 'C:other': 'Size', 'C:toneA': 'Tone', 'C:toneB': 'Tone' };
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  // walked first: a placed instance whose insides bind another library's variable of the same name
  const comp = { type: 'COMPONENT_SET', name: 'Chip', parent: { type: 'PAGE', getSharedPluginData: () => '' }, fills: [], strokes: [] };
  // (its main, read for what it binds itself: `mainBinds`, set per case; null, a main not read)
  let mainBinds = null;
  const placed = { type: 'INSTANCE', parent: comp, fills: [], strokes: [], getMainComponentAsync: async () => (mainBinds ? { boundVariables: mainBinds } : null) };
  const nested = { type: 'FRAME', parent: placed, boundVariables: { itemSpacing: alias('V:nested') }, fills: [], strokes: [] };
  // (modeVars: what the component's own frames bind for the mode; padOnPlaced: the padding bound on the placed instance
  // itself, as its main component in another library binds it, and not on the component)
  const stand = (ownFile, modeVars = ['V:mode'], padOnPlaced = false, modes = true) => {
    comp.boundVariables = padOnPlaced ? {} : { paddingLeft: alias('V:pad') };
    placed.boundVariables = padOnPlaced ? { paddingLeft: alias('V:pad') } : {};
    const own = modeVars.map((id) => ({ type: 'FRAME', parent: comp, boundVariables: { itemSpacing: alias(id) }, fills: [], strokes: [] }));
    comp.findAll = () => [placed, nested, ...own];
    const root = { children: [], ...data(), findAllWithCriteria: () => [comp] };
    root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '1');
    globalThis.figma = { root, currentPage: page('Chip'), mixed: Symbol('mixed'), getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getStyleByIdAsync: async () => null,
      // the drawing is stopped once its imports are made: what it asked for is the finding
      loadFontAsync: async () => { root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', 'stop'); },
      variables: { getLocalVariablesAsync: async () => [], getVariableByIdAsync: async (id) => byId[id] || null,
        importVariableByKeyAsync: async (k) => { calls.push(`import ${k}`); throw new Error('hidden from publishing'); },
        // (a collection's name read is said `collection`, the collection read for it; its variables, read for a key, `members`)
        getVariableCollectionByIdAsync: async (id) => ({ id, get name() { calls.push(`collection ${id}`); return collections[id]; }, get variableIds() { calls.push(`members ${id}`); return Object.values(byId).filter((x) => x.variableCollectionId === id).map((x) => x.id); }, modes: [{ name: 'Dark', modeId: 'm2' }] }) } };
    return pluginCode({ contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container', modes: { tone: 'dark' }, layout: { direction: 'row', padding: { start: 'Space/150' }, gap: 'Space/other' } } }, variants: [] },
      { ownFile, vars: { 'Space/150': 'k-snapshot', 'Space/other': 'k-other' }, values: { 'Space/150': 12 }, ...(modes && { modes: { tone: [{ collection: 'Tone', key: 'k-mode-snapshot', name: 'Tone/fg', names: { dark: 'Dark' } }] } }) });
  };
  const quiet = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms) => { const t = quiet(f, ms); if (t && t.unref) t.unref(); return t; };
  try {
    await run('const __token = 1;\n' + stand(true)).catch(() => null);
    ok('in the library\'s own file, a variable its component binds is taken by name, its snapshot key never imported; one it does not bind is still imported by key',
      !calls.includes('import k-snapshot') && calls.includes('import k-other'));
    ok('…and a mode\'s collection is reached by the variable of it the component\'s own layers bind, hidden as it is, never one a placed instance binds inside',
      calls.includes('collection C:tone') && !calls.includes('collection C:nested') && !calls.includes('import k-mode-snapshot'));
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true, ['V:elsewhere'])).catch(() => null);
    ok('…a variable of that name in another collection is not the mode\'s: its key is imported as before', calls.includes('import k-mode-snapshot'));
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true, ['V:elsewhere', 'V:mode'])).catch(() => null);
    ok('…two bound of the mode\'s name, in two collections: the one of the mode\'s collection reaches it', calls.includes('collection C:tone') && !calls.includes('import k-mode-snapshot'));
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true, ['V:copyB', 'V:copyA'])).catch(() => null);
    ok('…two copies of a library, each with its collection of the mode\'s name: the copy the snapshot\'s key names reaches it', calls.includes('collection C:toneA') && !calls.includes('collection C:toneB'));
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true, ['V:mode'], true)).catch(() => null);
    ok('…a variable bound on a placed instance itself (its main component\'s, another library\'s) is not the component\'s own: the snapshot key is imported', calls.includes('import k-snapshot'));
    // (2026-12-08: a library's Banner bound its slot instance's padding to a hidden variable its main binds otherwise)
    calls.length = 0;
    mainBinds = { paddingLeft: alias('V:pad') };
    await run('const __token = 1;\n' + stand(true, ['V:mode'], true)).catch(() => null);
    ok('…one its main binds the same is still the main\'s: the snapshot key is imported', calls.includes('import k-snapshot') && calls.includes('import k-other'), calls);
    calls.length = 0;
    mainBinds = { paddingLeft: alias('V:elsewhere') };
    await run('const __token = 1;\n' + stand(true, ['V:mode'], true)).catch(() => null);
    ok('…one the component overrides on the instance, its main binding that field to another, is the component\'s own: taken by name, never imported', !calls.includes('import k-snapshot') && calls.includes('import k-other'), calls);
    calls.length = 0;
    mainBinds = {};
    await run('const __token = 1;\n' + stand(true, ['V:mode'], true)).catch(() => null);
    ok('…and so is one its main leaves unbound', !calls.includes('import k-snapshot') && calls.includes('import k-other'), calls);
    // (a main whose bindings cannot be read is no answer: none taken, the key imported as before; and the pass leaves no
    // layer after it taken as the component's own: the nested frame inside the instance still is not)
    calls.length = 0;
    mainBinds = 'unreadable';
    await run('const __token = 1;\n' + stand(true, ['V:mode'], true)).catch(() => null);
    ok('…a main whose bindings are no object takes nothing: the snapshot key is imported', calls.includes('import k-snapshot') && calls.includes('import k-other'), calls);
    mainBinds = null;
    calls.length = 0;
    await run('const __token = 1;\n' + stand(false)).catch(() => null);
    ok('…in another file, the snapshot key is imported as before', calls.includes('import k-snapshot') && calls.includes('import k-mode-snapshot'));
    // a variable key the component's own layers leave wanted, held by a collection its layers reach (another variable of
    // it bound, or a mode set on it): taken from there, never imported (an import Figma's servers never answered failed
    // the drawing on every try, the variable in the file all along); one none of them holds is imported as before
    byId['V:other'] = v('V:other', 'k-other', 'Space/other', 'C:space');
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true)).catch(() => null);
    ok('in the library\'s own file, a variable key its component leaves wanted is taken from a collection its layers reach, never imported; the rest as before',
      !calls.includes('import k-other') && !calls.includes('import k-snapshot') && calls.includes('collection C:tone') && !calls.includes('collection C:nested') && calls.includes('members C:space'), calls);
    // every variable key settled by the component's own layers (a name bound there, whose snapshot key is another's, is
    // settled by that binding): no collection's variables are read, not even a placed instance's insides' (C:nested)
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true, ['V:mode', 'V:other'], false, false)).catch(() => null);
    ok('…with no variable key left wanted, no collection it reaches is read for one, a placed instance\'s inside the least',
      !calls.some((c) => c.startsWith('members ')) && !calls.includes('import k-snapshot') && !calls.includes('import k-other'), calls);
    delete byId['V:other'];
    calls.length = 0;
    await run('const __token = 1;\n' + stand(true)).catch(() => null);
    ok('…a key none of those collections holds is still imported', calls.includes('import k-other'), calls);
    // a mode's variable no layer binds (hidden from publishing), its collection reached by the modes the component sets
    calls.length = 0;
    comp.explicitVariableModes = { 'C:toneA': 'm2' };
    await run('const __token = 1;\n' + stand(true, ['V:elsewhere'])).catch(() => null);
    delete comp.explicitVariableModes;
    ok('…a mode\'s variable no layer binds, of a collection the component sets modes on, is taken from that collection, its key never imported',
      !calls.includes('import k-mode-snapshot'), calls);
    // a name two collections hold, the part saying which (the walk's `collections`): that collection's variable, the
    // component's own taken from the file by its collection's name, never the first by name nor the held one's key imported
    byId['V:pad2'] = v('V:pad2', 'k-held', 'Space/150', 'C:size'); collections['C:size'] = 'Size'; collections['C:space'] = 'Space';
    const twin = { type: 'FRAME', parent: comp, boundVariables: { itemSpacing: alias('V:pad2') }, fills: [], strokes: [] };
    const heldCode = (ownFile, more = () => {}) => { const code = stand(ownFile); more(); assert.ok(code.includes('"vars":{"Space/150"')); return code.replace('"vars":{"Space/150"', '"held":{"Size\\u0000Space/150":"k-held"},"vars":{"Space/150"'); };
    calls.length = 0;
    const plain = comp.findAll;
    await run('const __token = 1;\n' + heldCode(true, () => { const was = comp.findAll(); comp.findAll = () => [...was, twin]; })).catch(() => null);
    comp.findAll = plain;
    ok('a name two collections hold, bound from the one the part says: in the library\'s own file, the variable of that collection is taken from the file, its key never imported',
      calls.includes('collection C:size') && !calls.includes('import k-held'));
    calls.length = 0;
    await run('const __token = 1;\n' + heldCode(false)).catch(() => null);
    ok('…in another file, that collection\'s variable is imported by its own key, beside the one by name', calls.includes('import k-held') && calls.includes('import k-snapshot'));
    // the scan walks to its end however slow the machine: a clock that runs ten seconds a call (a slow Figma) draws
    // with the same variable and the same mode's collection as a fast one
    calls.length = 0;
    const now = Date.now; let fake = now();
    Date.now = () => (fake += 10000);
    try { await run('const __token = 1;\n' + stand(true)).catch(() => null); } finally { Date.now = now; }
    ok('the own-file scan is never cut by the clock: on a slow machine the bound variable and its mode\'s collection are still the ones drawn',
      !calls.includes('import k-snapshot') && calls.includes('collection C:tone') && !calls.includes('import k-mode-snapshot'));
    // a component past the scan's bound fails the drawing, naming the bound, never draws from the part it reached
    calls.length = 0;
    const big = stand(true), many = Array.from({ length: 100001 }, () => ({ type: 'FRAME', parent: comp, boundVariables: {}, fills: [], strokes: [] }));
    const short = comp.findAll; comp.findAll = () => many;
    const failed = await run('const __token = 1;\n' + big).then(() => null, (e) => e);
    comp.findAll = short;
    ok('…a component past the scan\'s bound on layers fails the drawing, naming the bound', failed && /100000 layers/.test(failed.message) && !calls.length);
    // a listing Figma never answers refuses the drawing through the breaker, Figma busy, naming it, rather than going
    // on without it: a refusal that carries the unanswered row, as any read of the file's own left unanswered does
    const hung = stand(true);
    figma.variables.getLocalVariablesAsync = () => new Promise(() => {});
    globalThis.setTimeout = (f, ms) => quiet(f, ms >= 60000 ? 0 : ms);
    const stalled = await run('const __token = 1;\n' + hung).then((r) => r, (e) => e);
    globalThis.setTimeout = (f, ms) => { const t = quiet(f, ms); if (t && t.unref) t.unref(); return t; };
    ok('…a listing Figma never answers refuses the drawing as Figma busy, naming the listing, its row carried as unanswered',
      stalled && /^Figma busy: refused at .*this file's variables/.test(stalled.refused) && JSON.stringify(stalled.unanswered) === JSON.stringify(["this file's variables (no answer: Figma busy)"]), stalled);
    // the stall bound is on each answer, never the whole scan: a big component in a slow Figma, every answer well inside
    // the bound and the scan as a whole past it, still draws with what it binds (the bound scaled to 100 ms, each
    // batch of answers 40 ms, four batches)
    calls.length = 0;
    const slow = stand(true), wide = Array.from({ length: 250 }, (_, i) => ({ type: 'FRAME', parent: comp, boundVariables: { itemSpacing: alias(`V:wide${i}`) }, fills: [], strokes: [] }));
    const narrow = comp.findAll, kept = [...comp.findAll()]; comp.findAll = () => [...kept, ...wide];
    const later = (v) => new Promise((r) => quiet(() => r(v), 40));
    figma.variables.getVariableByIdAsync = (id) => later(byId[id] || null);
    globalThis.setTimeout = (f, ms) => quiet(f, ms >= 60000 ? 100 : ms);
    const slowRun = await run('const __token = 1;\n' + slow).then((r) => (r && r.refused ? r : null), (e) => e);
    globalThis.setTimeout = (f, ms) => { const t = quiet(f, ms); if (t && t.unref) t.unref(); return t; };
    comp.findAll = narrow;
    ok('…the stall bound is on each answer, never the scan as a whole: a slow Figma with a big component still binds by name',
      !(slowRun && /no answer|busy/.test(slowRun.message || slowRun.refused)) && !calls.includes('import k-snapshot') && calls.includes('collection C:tone'));
  } finally { globalThis.setTimeout = quiet; }
}
{ // (2026-12-07: in Figma's desktop app the import of a component hidden from publishing never answered, and every import the
  // plugin asked after it waited behind it for good: a project's _Dialog modal held the bridge until the plugin was reopened)
  const part = (component) => bare({ p: { kind: 'instance', parent: 'root', component, key: 'k-p' } });
  const known = { 'k-p': { name: 'Part', key: 'k-p' } };
  const hid = await drawnOffline(part('_Part'), { variants: { _Part: { _Part: 'k-p' } } }, { known: { 'k-p': { ...known['k-p'], name: '_Part' } } });
  const pub = await drawnOffline(part('Part'), { variants: { Part: { Part: 'k-p' } } }, { known });
  ok('a component hidden from publishing is never imported in another file, said; a published one is', hid.missing.some((m) => /^_Part .*hidden from publishing/.test(m)) && !pub.missing.some((m) => /hidden from publishing/.test(m)), JSON.stringify([hid.missing, pub.missing]));
}
{ // (2026-12-18: derive cut a hidden menu item's keyboard shortcut icon as its component's own, so the box standing in for
  // the item, which draws nothing of its own, drew no icon: a part the design draws, gone. keys.ownParts, derive's ownCut)
  const part = (component) => bare({ p: { kind: 'instance', parent: 'root', component, key: 'k-p' } });
  // (derive's cut, by the variant's when, as drawingOf names it: the one variant's empty when, the plan's one name)
  const own = ownPartsByName(new Map([[JSON.stringify({}), { 'p/mark': { kind: 'container', parent: 'p', width: 8, height: 8, order: 0, name: 'Mark' },
    'p/mark/dot': { kind: 'container', parent: 'p/mark', width: 4, height: 4, order: 0, name: 'Dot' }, 'p/mark/label': { kind: 'text', parent: 'p/mark', content: 'Hi', typography: 'Body', order: 1, name: 'Label' } }]]));
  const named = (r, n) => Object.keys(r.shape).filter((k) => k.endsWith(`/${n}`));
  const said = (r) => r.missing.filter((m) => /^text style Body /.test(m));
  const draw = (name, more = {}) => drawnOffline(part(name), { variants: { [name]: { [name]: 'k-p' } }, ownParts: own, ownUnkeyed: ['text style Body'], ...more }, { known: { 'k-p': { name, key: 'k-p' } } });
  const boxed = await draw('_Part'), placed = await draw('Part');
  ok('a layer derive cut as its component\'s own is drawn in the box standing in for that component, with the layers under it, and never where the component is placed',
    plan(part('_Part')).variants[0].name in own && named(boxed, 'Mark').length === 1 && boxed.shape[named(boxed, 'Mark')[0]].type === 'FRAME' && boxed.shape[named(boxed, 'Mark')[0]].width === 8
    && named(boxed, 'Mark/Dot').length === 1 && named(placed, 'Mark').length === 0 && named(placed, 'Dot').length === 0 && !placed.missing.some((m) => /Mark|Dot|Label/.test(m)), JSON.stringify([Object.keys(boxed.shape), Object.keys(placed.shape), placed.missing]));
  ok('…a text style the walk keys by name alone that only such a layer needs is said where the box draws it, never where the component is placed',
    said(boxed).length === 1 && said(placed).length === 0, JSON.stringify([boxed.missing, placed.missing]));
  const lost = await drawnOffline(part('_Part'), { variants: { _Part: { _Part: 'k-p' } }, ownParts: { 'State=Gone': own[''] } }, { known: { 'k-p': { name: '_Part', key: 'k-p' } } });
  ok('…and the layers cut in a variant the plan draws none of are said, never dropped unsaid', lost.missing.some((m) => /cut as a component's own in State=Gone .*not drawn/.test(m)) && named(lost, 'Mark').length === 0, JSON.stringify(lost.missing));
  // (a boolean is a property of the plan's variant, not a variant: derive's variant with it shown, `Badge=true`, gives
  // the plan's variant its layers, as the drawing reads derive's whole and cut; two that cut one layer differently give none)
  const flagged = { ...part('_Part'), props: { badge: { type: 'boolean', figma: 'Badge', default: false } } };
  const onP = plan(flagged), mark = own['']['p/mark'];
  const shownOwn = withOwnParts(onP, { 'Badge=true': { 'p/mark': mark } }), clashed = withOwnParts(onP, { '': { 'p/mark': mark }, 'Badge=true': { 'p/mark': { ...mark, width: 9 } } });
  ok('…a layer cut where a boolean is shown is the plan variant\'s own layer; one cut differently there and without it is taken from neither, and said',
    onP.booleans.length === 1 && !!shownOwn.variants[0].anatomy['p/mark'] && shownOwn.variants[0].anatomy['p/mark'].own && ownUnmatched(onP, { 'Badge=true': {} }).length === 0
    && !clashed.variants[0].anatomy['p/mark'] && JSON.stringify(clashed.variants[0].ownClash) === '["p/mark"]', JSON.stringify([onP.booleans, shownOwn.variants[0], clashed.variants[0].ownClash]));
}
{ // (review of 4207b1a1: a layer cut differently in two of derive's variants went, but the layers under it stayed, drawn
  // nowhere and unsaid, their styles still asked for; and a variant took the layers cut with a boolean off and with it on,
  // drawing a hint and a badge at once, which no state of the component shows)
  const flagged = { ...bare({ p: { kind: 'instance', parent: 'root', component: '_Part', key: 'k-p' } }), props: { badge: { type: 'boolean', figma: 'Badge', default: false } } };
  const onP = plan(flagged), mark = { kind: 'container', parent: 'p', width: 8, height: 8, order: 0, name: 'Mark' }, dot = { kind: 'text', parent: 'p/mark', content: 'x', typography: 'Body', order: 0, name: 'Dot' };
  const clashed = withOwnParts(onP, { '': { 'p/mark': mark, 'p/mark/dot': dot }, 'Badge=true': { 'p/mark': { ...mark, width: 9 }, 'p/mark/dot': dot } });
  ok('a layer cut differently in two of derive\'s variants goes from the plan variant with every layer under it, the layer said',
    !clashed.variants[0].anatomy['p/mark'] && !clashed.variants[0].anatomy['p/mark/dot'] && JSON.stringify(clashed.variants[0].ownClash) === '["p/mark"]', JSON.stringify(clashed.variants[0]));
  const both = withOwnParts(onP, { 'Badge=false': { 'p/hint': { ...mark, name: 'Hint' } }, 'Badge=true': { 'p/badge': { ...mark, name: 'Badge' } } });
  const lostOff = ownUnmatched(onP, { 'Badge=false': { 'p/hint': mark }, 'Badge=true': { 'p/badge': mark } });
  ok('…a plan variant, drawn with its booleans shown, takes only the layers cut with them shown; one cut only with a boolean off is said, never drawn beside them',
    !!both.variants[0].anatomy['p/badge'] && !both.variants[0].anatomy['p/hint'] && JSON.stringify(lostOff) === JSON.stringify([{ name: 'Badge=false', ids: ['p/hint'] }]), JSON.stringify([both.variants[0].anatomy, lostOff]));
  ok('…one cut with a boolean off that it also cuts with it shown is drawn there, and not said', ownUnmatched(onP, { 'Badge=false': { 'p/mark': mark }, 'Badge=true': { 'p/mark': mark } }).length === 0);
}
{ // (2026-12-08: a split button's padding named "⚠️ Space025", no slash and not in the tokens, was left as it was in silence)
  const pad = (start) => bare({}, { anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', padding: { top: 4, end: 4, bottom: 4, start } } } } });
  const odd = await drawnOffline(pad('⚠️ Space025'));
  const plain = await drawnOffline(pad(2));
  ok('a numeric field named by a token the drawing neither reaches nor has a value for is said, never passed in silence; a number is drawn as it is',
    odd.missing.some((m) => /^⚠️ Space025 \(paddingLeft: no variable of that name/.test(m)) && !plain.missing.some((m) => /no variable of that name/.test(m)), JSON.stringify([odd.missing, plain.missing]));
  // (review: and so on every path a numeric field takes. A placed instance's stroke weight and corners, compared with what
  // it has first (sameNum), were taken as the same when the name had no value; a padding overridden inside one (differs);
  // a size; and a name already said for its colour is said once)
  const said = (r, f) => r.missing.filter((m) => m.startsWith(`⚠️ W (${f}: no variable of that name`)).length;
  const look = { kind: 'instance', parent: 'root', component: 'Box', key: 'k-box', border: { color: 'C/b', width: '⚠️ W', align: 'inside' }, radius: '⚠️ W' };
  const keys = { variants: { Box: { Box: 'k-box' } }, vars: { 'C/b': 'k-b' } }, names = { 'k-b': 'C/b' };
  const placed = await drawnOffline(bare({ i: look }), keys, { names });
  ok('…a placed instance\'s stroke weight and corners named by such a token: said, never taken as already the same',
    said(placed, 'strokeTopWeight') === 1 && said(placed, 'topLeftRadius') === 1, JSON.stringify(placed.missing));
  const sized = await drawnOffline(bare({}, { anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', gap: '⚠️ W' }, minWidth: '⚠️ W' } } }));
  ok('…a gap and a size named by one: said', said(sized, 'itemSpacing') === 1 && said(sized, 'minWidth') === 1, JSON.stringify(sized.missing));
  const twice = await drawnOffline(bare({}, { anatomy: { root: { kind: 'container', width: 100, height: 40, background: '⚠️ W', layout: { direction: 'row', gap: '⚠️ W' } } } }));
  ok('…one already said for its colour is not said again for a number', twice.missing.filter((m) => m.startsWith('⚠️ W')).length === 1, JSON.stringify(twice.missing));
}
{ // (2026-12-07: Figma's desktop app stopped answering every component and style import of the Desktop Bridge's plugin, a
  // key that does not exist too, while it answered a lookup by id, and the cloud imported the same keys in under a second)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const part = bare({ p: { kind: 'instance', parent: 'root', component: 'Part', key: 'k-p' } });
  const known = { 'k-p': { name: 'Part', key: 'k-p' } };
  const run = async (lent) => {
    const f = fakeFigma({ known });
    const pre = await f.figma.importComponentByKeyAsync('k-p');
    const asked = [];
    f.figma.importComponentByKeyAsync = async (k) => { asked.push(k); return pre; };
    f.figma.importComponentSetByKeyAsync = async (k) => { asked.push(k); throw new Error('not a set'); };
    const r = await runOffline(pluginCode(part, { variants: { Part: { Part: 'k-p' } }, ...(lent && { lent: { 'k-p': { id: pre.id } } }) }), f);
    if (r.error) throw new Error(r.error);
    return { asked, placed: Object.values(r.shape).some((n) => n && n.type === 'INSTANCE') };
  };
  // (a style and a variable lent are taken by their ids too; an id whose node is another key's is imported as before)
  const styled = bare({ t: { kind: 'text', parent: 'root', name: 'T', typography: 'Body', content: 'x' }, b: { kind: 'container', parent: 'root', name: 'B', background: 'layer' } });
  const runSV = async (lent) => {
    const f = fakeFigma({ names: { 'k-layer': 'layer' } }), asked = [];
    const st = f.figma.importStyleByKeyAsync, vr = f.figma.variables.importVariableByKeyAsync;
    f.figma.importStyleByKeyAsync = (k) => (asked.push(`style ${k}`), st(k)); f.figma.variables.importVariableByKeyAsync = (k) => (asked.push(`var ${k}`), vr(k));
    const r = await runOffline(pluginCode(styled, { styles: { Body: 'k-body' }, vars: { layer: 'k-layer' }, lent }), f);
    if (r.error) throw new Error(r.error);
    return asked.sort().join();
  };
  // 2026-12-08: a variable hidden from publishing is never imported (Figma's desktop app never answers that import, and a
  // library's Banner waited on its spacing's until the drawing gave up): refused at once and said; one published is imported
  const runHid = async (hiddenVars, lent) => {
    const f = fakeFigma({ names: { 'k-layer': 'layer' } }), asked = [];
    const vr = f.figma.variables.importVariableByKeyAsync;
    f.figma.variables.importVariableByKeyAsync = (k) => (asked.push(k), vr(k));
    const r = await runOffline(pluginCode(styled, { styles: { Body: 'k-body' }, vars: { layer: 'k-layer' }, hiddenVars, lent }), f);
    if (r.error) throw new Error(r.error);
    return { asked, missing: r.missing || [] };
  };
  const hidV = await runHid(['k-layer']), pubV = await runHid([]);
  const heldV = await runHid(['k-layer'], { 'k-layer': { id: 'V:k-layer', variable: true } });
  ok('…while one hidden that the file holds is taken from it, never refused', !heldV.asked.includes('k-layer') && !heldV.missing.some((m) => /hidden from publishing/.test(m)), JSON.stringify(heldV));
  ok('a variable hidden from publishing is never imported, and said; one published is imported as before',
    !hidV.asked.includes('k-layer') && hidV.missing.some((m) => m === 'layer (hidden from publishing: no file can import it)') && pubV.asked.includes('k-layer') && !pubV.missing.some((m) => /hidden from publishing/.test(m)), JSON.stringify([hidV, pubV]));
  ok('…its key known from the tokens\' hidden names, among the keys the drawing wants',
    JSON.stringify(hiddenVarKeys({ collections: { S: { keys: { 'space/075': 'k-h', 'space/100': 'k-p' }, hidden: ['space/075'] }, T: { keys: { x: 'k-x' }, hidden: ['x'] } } }, ['k-h', 'k-p'])) === JSON.stringify(['k-h']));
ok('a refused text style is drawn in its recorded face, size and line height (a ratio of its size below 4, else pixels; none: auto) (report 74af6cbe)',
  JSON.stringify(styleValuesOf({ textStyles: [{ key: 'a', family: 'Inter Display', weight: 'Medium', size: 28, lineHeight: 1.2143 }, { key: 'b', family: 'Inter', weight: 'Regular', size: 14, lineHeight: 20 }, { key: 'c', family: 'Inter', weight: 'Bold', size: 12, lineHeight: null }, { key: 'd', family: 'Inter', weight: 'Bold', size: 12 }] }, ['a', 'b', 'c']))
  === JSON.stringify({ a: { fontName: { family: 'Inter Display', style: 'Medium' }, size: 28, lineHeight: 34 }, b: { fontName: { family: 'Inter', style: 'Regular' }, size: 14, lineHeight: 20 }, c: { fontName: { family: 'Inter', style: 'Bold' }, size: 12, lineHeight: null } }));
ok('the bridge alone refuses those styles: the cloud answers their import, and keys are set after the lookup merges what it found', /keys\.hiddenStyles = cloud \? \[\] : hiddenStyleKeys\(/.test(fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8')) && fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8').indexOf('keys.hiddenStyles = cloud') > fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8').lastIndexOf('mergeFound(keys, found)'));
ok('a text style binding a variable hidden from publishing is never imported: its key is listed, one binding only published ones is not (report 74af6cbe)',
  JSON.stringify(hiddenStyleKeys({ collections: { R: { keys: { 'Label/size': 'v-h', 'Label/weight': 'v-p' }, hidden: ['Label/size'] } }, textStyles: [{ key: 's-h', bound: { fontSize: { key: 'v-h' } } }, { key: 's-p', bound: { fontWeight: { key: 'v-p' } } }, { key: 's-n' }, { key: 's-other', bound: { fontSize: { key: 'v-h' } } }] }, ['s-h', 's-p', 's-n'])) === JSON.stringify(['s-h']));
  const svLent = await runSV({ 'k-body': { id: 'S:k-body', style: true }, 'k-layer': { id: 'V:k-layer', variable: true } });
  const svWrong = await runSV({ 'k-body': { id: 'S:other', style: true }, 'k-layer': { id: 'V:other', variable: true } });
  ok('a lent style and variable are taken by their ids, never imported here; an id that is another key\'s is imported as before',
    svLent === '' && svWrong === 'style k-body,var k-layer', JSON.stringify([svLent, svWrong]));
  const withLent = await run(true), without = await run(false);
  ok('a key the cloud lent is taken in the file by its id, never imported here; one it did not is imported as before',
    withLent.asked.length === 0 && withLent.placed && without.asked.includes('k-p') && without.placed, JSON.stringify([withLent, without]));
  const c = { props: { s: { type: 'slot', preferred: ['k-s', 'k-t'], preferredTypes: { 'k-t': 'COMPONENT' } } } };
  const want = lendable(c, { styles: { Body: 'k-st' }, effects: { Shadow: 'k-fx' }, iconContainer: 'k-ic', icons: { add: 'k-i' }, sets: { Part: 'k-set', _Hidden: 'k-h' }, variants: { Part: { a: 'k-v1', b: 'k-v2' }, '.Private': { a: 'k-h2' } }, swapKeys: { p: { icon: { add: 'k-sw' } } }, vars: { Space: 'k-var', Hid: 'k-hid' }, held: { 'C\0Tone': 'k-held' }, textVars: { Size: { key: 'k-tv' } }, modes: { tone: [{ collection: 'C', key: 'k-mode' }] } }, new Set(['Hid']));
  const keysOf = (f) => want.filter(f).map((x) => x.key).sort().join();
  const hidOut = lendable({}, { styles: { _Body: 'k-hs' }, effects: { '.Fx': 'k-hf' }, icons: { _x: 'k-hi' }, swapKeys: { p: { icon: { _Glyph: 'k-hw', Glyph: 'k-w' } } }, modes: { Theme: [{ collection: '_Helper', key: 'k-hm' }, { collection: 'Theme', key: 'k-m' }] } }).map((x) => x.key).sort().join();
  ok('lendable: a style, icon, swap or mode collection hidden from publishing by its name is left out', hidOut === 'k-m,k-w', hidOut);
  ok('lendable: every component, set, style and variable key the drawing may import, each once; none hidden from publishing, nor a preferred instance whose type is recorded',
    keysOf((x) => !x.style && !x.variable) === 'k-i,k-ic,k-s,k-set,k-sw,k-v1,k-v2' && keysOf((x) => x.style) === 'k-fx,k-st' && keysOf((x) => x.variable) === 'k-held,k-mode,k-tv,k-var', JSON.stringify(want));
  // (report 59780263: a walked contract's swap is imported by the key its walk recorded (keys.records, the part's `rec.swaps`),
  // not the set key derive gives swapKeys; left out of the lend, a project's sun, moon-star and menu were imported on the
  // desktop app, which never answered, and Top navigation was never drawn on the bridge)
  const recWant = lendable({}, { swapKeys: { p: { 'Icon swap': { sun: 'k-sun-set' } } }, records: { 'Size=md': { p: { id: '1:2', swaps: { 'Icon swap': { id: '3:4', key: 'k-sun', setKey: 'k-sun-set', variant: 'Size=20' } } }, q: null, r: { id: '5:6' } }, 'Size=lg': { p: { id: '1:9', swaps: { 'Icon swap': { id: '3:5', key: 'k-menu' }, Other: { id: '3:6' } } } } } }).map((x) => x.key).sort().join();
  ok('lendable: each swap the walk recorded by key (keys.records) is lent, beside derive\'s swapKeys; a record with no key, or none, adds nothing', recWant === 'k-menu,k-sun,k-sun-set', recWant);
  const f = fakeFigma({ known: { 'k-set': { name: 'Set', key: 'k-set', variants: { 'a=1': 'k-v1' } } } });
  const was = globalThis.figma; globalThis.figma = f.figma;
  const lentNow = await new (Object.getPrototypeOf(async () => {}).constructor)(lendCode([{ key: 'k-set' }, { key: 'k-v1' }, { key: 'k-st', style: true }, { key: 'k-var', variable: true }]))().finally(() => { globalThis.figma = was; });
  ok('lendCode answers key → id for each it imported, a style and a variable marked so', lentNow['k-set'] && lentNow['k-v1'] && lentNow['k-st'] && lentNow['k-st'].style === true && !lentNow['k-set'].style && lentNow['k-var'] && lentNow['k-var'].variable === true, JSON.stringify(lentNow));
}
{ // (2026-12-07: three slots named deleted components; the cloud said "not found" at once, the desktop app never answered
  // and the walk of three drawn sets was given up on): the names are asked of the cloud and given to the walk
  const k = (c) => c.repeat(40);
  ok('preferredKeys: every key a property prefers, each once, a key only', preferredKeys({ props: { s: { type: 'slot', preferred: [k('a'), k('b')] }, i: { type: 'instance', preferred: [k('a'), 'Button'] }, t: { type: 'text' } } }).join() === [k('a'), k('b')].join());
  const was = globalThis.figma;
  const set = { type: 'COMPONENT_SET', name: 'Card' };
  globalThis.figma = {
    importComponentSetByKeyAsync: async (key) => { if (key === k('a')) return set; if (key === k('c')) return new Promise(() => {}); throw new Error(`Component set with key "${key}" not found`); },
    importComponentByKeyAsync: async (key) => { if (key === k('b')) return { type: 'COMPONENT', name: 'size=sm', parent: set }; if (key === k('c')) return new Promise(() => {}); if (key === k('e')) throw new Error('Internal error'); throw new Error(`Component with key "${key}" not found`); },
  };
  const named = await new (Object.getPrototypeOf(async () => {}).constructor)(nameCode([k('a'), k('b'), k('d'), k('c'), k('e')], 50))().finally(() => { globalThis.figma = was; });
  ok('nameCode: a set by its name, a variant by its set\'s, a key Figma says not found null; one unanswered or refused otherwise left for the walk',
    named[k('a')] === 'Card' && named[k('b')] === 'Card' && named[k('d')] === null && !(k('c') in named) && !(k('e') in named), JSON.stringify(named));
}
delete globalThis.figma;
{ // a placed instance whose fill the walk bound from another collection holding the same name, drawn in the library's
  // own file: its paint is bound to that collection's variable, never the first by name (a stand-in for Figma's file
  // that draws the set as far as its parts, every paint bound recorded)
  const painted = [];
  const drawHeld = async (collections, twins, heldKey = 'k-b') => {
    let ids = 0; painted.length = 0;
    const node = (type, extra = {}) => new Proxy({ id: `N:${++ids}`, type, name: type, children: [], fills: [], strokes: [], effects: [], removed: false, layoutMode: 'NONE', width: 10, height: 10, x: 0, y: 0, ...data(),
      appendChild(c) { c.parent = this; this.children.push(c); }, insertChild(i, c) { c.parent = this; this.children.splice(i, 0, c); }, remove() { this.removed = true; }, resize(w, h) { this.width = w; this.height = h; },
      findAll: () => [], findAllWithCriteria: () => [], findOne: () => null, setBoundVariable() {}, ...extra },
    { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(set|get|reset|swap|clear)[A-Z]/.test(k) ? () => undefined : undefined) });
    const v = (id, key, col) => ({ id, key, name: 'Surface/x', variableCollectionId: col, remote: false, resolvedType: 'COLOR', valuesByMode: {} });
    const vars = twins || { 'V:a': v('V:a', 'k-a', 'C:a'), 'V:b': v('V:b', 'k-b', 'C:b') }, cols = { 'C:a': 'Brand', 'C:b': 'Size' };
    const tag = node('COMPONENT', { name: 'Tag', key: 'tagkey', createInstance: () => node('INSTANCE', { name: 'Tag', mainComponent: tag, componentProperties: {}, getMainComponentAsync: async () => tag }) });
    const pg = node('PAGE', { name: 'Chip' }), rt = { children: [pg], ...data(), findAllWithCriteria: () => [], findAll: () => [] };
    rt.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '1');
    globalThis.figma = { root: rt, currentPage: pg, mixed: Symbol('mixed'), loadAllPagesAsync: async () => {}, getNodeByIdAsync: async () => null, setCurrentPageAsync: async () => {},
      getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getStyleByIdAsync: async () => null, loadFontAsync: async () => {},
      createComponent: () => node('COMPONENT'), createFrame: () => node('FRAME'), createText: () => node('TEXT', { fontName: { family: 'X', style: 'R' } }), createPage: () => node('PAGE'), combineAsVariants: (ns) => node('COMPONENT_SET', { children: ns }),
      importComponentByKeyAsync: async (k) => { if (k === 'tagkey') return tag; throw new Error('no'); }, importComponentSetByKeyAsync: async () => { throw new Error('no'); },
      variables: { getLocalVariablesAsync: async () => Object.values(vars), getVariableByIdAsync: async (id) => vars[id] || null, importVariableByKeyAsync: async (k) => { painted.push(`import ${k}`); throw new Error('no'); },
        getVariableCollectionByIdAsync: async (id) => ({ id, name: cols[id], modes: [] }), setBoundVariableForPaint: (p, f, x) => { painted.push(x.id); return { ...p, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: x.id } } }; } } };
    const c = { contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag', background: 'Surface/x', ...(collections && { collections: { 'Surface/x': collections } }) } }, variants: [] };
    const keys = { ownFile: true, vars: { 'Surface/x': 'k-a' }, variants: { Tag: 'tagkey' }, values: { 'Surface/x': '#ff0000' }, ...(typeof collections === 'string' && { held: { [`${collections}\0Surface/x`]: heldKey } }) };
    await run('const __token = 1;\n' + pluginCode(c, keys)).catch(() => null);
    return [...painted];
  };
  // covers to-figma: var-color
  ok('a placed instance whose fill was bound from another collection holding its name binds that collection\'s variable, taken from the file, never the first by name',
    JSON.stringify(await drawHeld('Size')) === '["V:b"]');
  // covers to-figma: var-color
  ok('…one that says no collection, or a list of them, binds the name\'s own', JSON.stringify(await drawHeld(null)) === '["V:a"]' && JSON.stringify(await drawHeld(['Brand', 'Size'])) === '["V:a"]');
  // 2026-12-08: two copies of one variable under one key in the library's own file, an older one renamed beside it: the
  // token asked for by its name takes the copy of that name, whichever the file lists first (a library's page layout drew
  // its text in the copy renamed "⚠️ Potential deprecation")
  { const twin = (id, name) => ({ id, key: 'k-a', name, variableCollectionId: 'C:a', remote: true, resolvedType: 'COLOR', valuesByMode: {} });
    const cur = twin('V:a', 'Surface/x'), old = twin('V:old', 'Surface/x ⚠️ Potential deprecation');
    const first = await drawHeld(null, { 'V:a': cur, 'V:old': old }), last = await drawHeld(null, { 'V:old': old, 'V:a': cur });
    ok('…a key two copies share binds the copy of the name asked for, in either order the file lists them', JSON.stringify(first) === '["V:a"]' && JSON.stringify(last) === '["V:a"]', JSON.stringify([first, last]));
    // (review: two copies, neither of the name: the one of the lowest id in either order, never the last met)
    const ren = twin('V:20', 'Surface/x (old)'), ren2 = twin('V:3', 'Surface/x (older)');
    const o1 = await drawHeld(null, { 'V:20': ren, 'V:3': ren2 }), o2 = await drawHeld(null, { 'V:3': ren2, 'V:20': ren });
    ok('…two copies, neither of the name: the same copy in either order, by id, and said', JSON.stringify(o1) === '["V:3"]' && JSON.stringify(o2) === '["V:3"]', JSON.stringify([o1, o2]));
    // (two of the same name: the lowest id by number, V:9 before V:10, in either order, and said)
    const n9 = twin('V:9', 'Surface/x'), n10 = twin('V:10', 'Surface/x');
    const s1 = await drawHeld(null, { 'V:10': n10, 'V:9': n9 }), s2 = await drawHeld(null, { 'V:9': n9, 'V:10': n10 });
    ok('…two of the name asked for: the lowest id by number in either order', JSON.stringify(s1) === '["V:9"]' && JSON.stringify(s2) === '["V:9"]', JSON.stringify([s1, s2]));
    // (and each said in the drawing's missing, read where the stand-in draws to the end)
    const said = async (locals) => (await drawnOffline({ contract: 1, component: 'Chip', props: {}, variants: [], anatomy: { root: { kind: 'container', background: 'Surface/x' } } }, { ownFile: true, vars: { 'Surface/x': 'k-a' }, values: { 'Surface/x': '#ff0000' } }, { locals })).missing;
    const m1 = JSON.stringify(await said([ren, ren2])), m2 = JSON.stringify(await said([n10, n9])), m0 = JSON.stringify(await said([n9]));
    ok('…and said: none of the name, or two of it, each with the copy bound; one of the name, nothing', m1.includes('none of that name') && m1.includes('V:3') && m2.includes('2 of that name') && m2.includes('V:9') && !m0.includes('copies in this file'), [m1, m2, m0]);
    // (one copy under the key, of another name: the file's own copy of the key, as before, and nothing said)
    const r1 = twin('V:r', 'Surface/x (renamed)'), one = await drawHeld(null, { 'V:r': r1 }), mr = JSON.stringify(await said([r1]));
    ok('…one copy of another name: the key\'s one copy, nothing said', JSON.stringify(one) === '["V:r"]' && !mr.includes('copies in this file'), JSON.stringify([one, mr])); }
  // 2026-12-09: one key in two collections of the library's tokens, the file holding a copy in each: the part that names its
  // collection binds that collection's copy, the lowest id never (a glyph read back in its colour helper, not its own collection)
  { const twin = (id, col) => ({ id, key: 'k-a', name: 'Surface/x', variableCollectionId: col, remote: false, resolvedType: 'COLOR', valuesByMode: {} });
    const two = { 'V:a': twin('V:a', 'C:a'), 'V:b': twin('V:b', 'C:b') };
    const size = await drawHeld('Size', two, 'k-a'), brand = await drawHeld('Brand', two, 'k-a'), none = await drawHeld(null, two);
    ok('…one key in two collections: the part binds the copy of the collection it names, in either', JSON.stringify(size) === '["V:b"]' && JSON.stringify(brand) === '["V:a"]', JSON.stringify([size, brand]));
    ok('…and the copy chosen by the name alone, no collection named, is the lowest id as before', JSON.stringify(none) === '["V:a"]', JSON.stringify(none));
  }
  { const part = (collections) => bare({ t: { kind: 'text', parent: 'root', color: 'Text/inverse', collections: { 'Text/inverse': collections } } });
    const names = { 'k-brand': 'Brand:Text/inverse', 'k-color': 'Color:Text/inverse' }, keys = { vars: { 'Text/inverse': 'k-brand' }, held: { 'Color\0Text/inverse': 'k-color' } };
    const listed = await drawnOffline(part(['Brand', 'Color']), keys, { names }), named = await drawnOffline(part('Color'), keys, { names });
    ok('…a list is said, never bound silently by the name', listed.missing.some((m) => /^Text\/inverse from Brand and Color/.test(m)) && listed.at('T').fills[0].boundVariables.color === 'var Brand:Text/inverse'
      && !named.missing.filter((m) => m && /Text\/inverse/.test(m)).length && named.at('T').fills[0].boundVariables.color === 'var Color:Text/inverse', JSON.stringify([listed.missing, named.missing])); }
  delete globalThis.figma;
}
{
  // a nested instance is exposed as the contract says, the library's API: one the walk read exposed (an icon with no
  // props among them), and no other; only a reading from code, which says none, offers the ones with props of their own
  const planned = plan({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon', exposed: true }, b: { kind: 'instance', parent: 'root', component: 'Box' } }, variants: [] }).variants[0].anatomy;
  const src = toFigmaSource();
  const line = src.split('\n').find((l) => /^\s*const exposes = \(e, props, walked\) =>/.test(l));
  const exposes = line && new Function(`${line.trim()} return exposes;`)();
  const none = {}, own = { 'Label#1:0': { type: 'TEXT' } }, axes = { Size: { type: 'VARIANT' } };
  ok('a nested instance is exposed where the contract says, with or without props, and nowhere else; from code, where it has props beyond its variants',
    !!exposes && planned.a.exposed === true && exposes(planned.a, none, true) === true && exposes(planned.b, own, true) === false
    && exposes({}, own, false) === true && exposes({}, axes, false) === false && exposes({ exposed: true }, none, false) === false);
  // (review: a contract made in the editor, with a key but no walked node, or read from code says no exposure, so the
  // props rule holds there; only one read from a walk is drawn as it says)
  const walkedOf = (extra) => plan({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' } }, variants: [], ...extra }).walked;
  ok('a contract is drawn exposed as it says only where it was read from a walk: not one made in the editor, nor one read from code',
    walkedOf({ figma: { name: 'Row', key: 'k', id: '1:2' } }) === true && walkedOf({ figma: { key: 'k' } }) === false && walkedOf({}) === false
    && walkedOf({ figma: { name: 'Row', key: 'k', id: '1:2' }, code: { from: 'code' } }) === false);
}
{
  // an instance that stops its component's clip (rules.mjs UNCLIPPED, `visible`) reaches the drawing as said, where the
  // placed layer's look sets clipsContent to whether the contract says hidden: false for visible
  const drawnB = plan({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Box', overflow: 'visible' } }, variants: [] }).variants[0].anatomy.b;
  const src = toFigmaSource();
  const line = src.split('\n').find((l) => /^\s*const clipOver = \(n, e\) =>/.test(l));
  const clipOver = line && new Function(`${line.trim()} return clipOver;`)();
  const node = (c) => ({ name: 'B', clipsContent: c });
  const after = (c, e) => { const n = node(c); clipOver(n, e); return n.clipsContent; };
  // covers to-figma: clips-content
  ok('an instance said unclipped is planned so, and its clip set off where it clips; hidden sets it on; unsaid leaves it',
    drawnB.overflow === 'visible' && !!clipOver && after(true, { overflow: 'visible' }) === false && after(false, { overflow: 'hidden' }) === true && after(true, {}) === true);
  // an instance whose styling stays as walked (asWalked: its main not resolved), as that component, is planned so, and its
  // unsaid clip is none (the library's icon whose clip an override turned off, drawn clipping as its main does)
  const walkedPlan = (asWalked) => plan({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icons/dot', key: 'k1' } }, variants: [], ...(asWalked && { asWalked }) }).variants[0].anatomy.i;
  const inst = (c) => ({ type: 'INSTANCE', name: 'I', clipsContent: c });
  const afterI = (c, e) => { const n = inst(c); clipOver(n, e); return n.clipsContent; };
  // covers to-figma: clips-content
  ok('an instance as walked is planned so, as that component alone, and its unsaid clip is turned off; one not walked keeps its main\'s',
    walkedPlan({ i: ['Icons/dot#k1'] }).walked === true && walkedPlan({ i: ['Icons/dot#k2'] }).walked === undefined && walkedPlan(null).walked === undefined
    && afterI(true, { walked: true }) === false && afterI(true, {}) === true && afterI(false, { walked: true, overflow: 'hidden' }) === true && after(true, { walked: true }) === true);
  // an icon as walked whose one glyph scales with it: where derive's ownGlyph folded its clip into the icon as its own
  // (the contract's clipFolded, beside asWalked, at the combinations it holds at) it is drawn clipping; where the library
  // left it unclipped, not (a radio's icon its library draws unclipped, drawn clipped when the shape alone was asked)
  const glyphPlan = (folded, size = 'small') => plan({ contract: 1, component: 'Row', props: { size: { type: 'enum', values: ['small', 'medium'], default: 'small', figma: 'Size' } },
    anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icons/dot', key: 'k1' },
      'i/v': { kind: 'graphic', parent: 'i', width: 10, height: 6, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [], asWalked: { i: ['Icons/dot#k1'] }, ...(folded && { clipFolded: { i: folded } }) }).variants.find((v) => v.name === `Size=${size === 'small' ? 'Small' : 'Medium'}`).anatomy.i;
  // covers to-figma: clips-content
  ok('a glyphed icon as walked the library left unclipped is drawn unclipped', glyphPlan(null).walked === true && afterI(true, glyphPlan(null)) === false);
  // covers to-figma: clips-content
  ok('a glyphed icon as walked whose clip ownGlyph folded in is drawn clipping, its clip set on', afterI(false, glyphPlan([{}])) === true && afterI(true, glyphPlan([{}])) === true);
  // and the drawing read back: an icon whose main clips, drawn unclipped, reads as its clip stopped (`overflow: visible`,
  // a row against the contract's none); drawn clipping as its folded clip says, it reads nothing (a toggletip's icon)
  { const { createRequire } = await import('node:module');
    const { derive, mainsFrom } = createRequire(import.meta.url)('./derive.cjs');
    const icon = { name: 'Icons/dot', id: '9:5', props: {}, variants: [{ name: 'Icons/dot', type: 'COMPONENT', sizing: 'FIXED/FIXED', w: 20, h: 20, clips: true, children: [] }] };
    const readBack = (clips) => derive({ name: 'Row', id: '9:6', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
      { name: 'I', type: 'INSTANCE', instanceOf: 'Icons/dot', w: 20, h: 20, sizing: 'FIXED/FIXED', ...(clips && { clips: true }), children: [] }] }] }, ['Icons/dot'], { mains: mainsFrom({ 'Icons/dot': icon }) }).anatomy.i.overflow;
    ok('a folded icon drawn as planned reads back with no overflow row; drawn unclipped it read back visible',
      readBack(afterI(false, glyphPlan([{}]))) === undefined && readBack(afterI(true, { walked: true })) === 'visible'); }
  // covers to-figma: clips-content
  ok('a clip folded in at one size only is drawn there, and not at the others', afterI(false, glyphPlan([{ size: 'medium' }], 'medium')) === true && afterI(true, glyphPlan([{ size: 'medium' }], 'small')) === false);
  // the note is the contract's, never a part's: a contract with it and one without read back the same, no rows
  { const base = { contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icons/dot', key: 'k1', width: 20, height: 20 } }, variants: [], asWalked: { i: ['Icons/dot#k1'] } };
    const noted = { ...base, clipFolded: { i: [{}] } };
    ok('a contract with the clip note and one without round-trip to no rows', roundTrip(noted, base).rows.length === 0 && roundTrip(base, noted).rows.length === 0 && roundTrip(noted, noted).rows.length === 0); }
}
{
  // a layer, or a layer kept inside an instance, has the blend its part states where it differs: `normal` is Figma's NORMAL
  // on every kind (a frame's children blend among themselves alone), `none` a blend set back to Figma's PASS_THROUGH, unsaid
  // the layer's own
  const after = (type, m, e) => { const n = { type, blendMode: m }; blendLook(n, e); return n.blendMode; };
  // covers to-figma: blend-standard
  ok('a hyphenated blend, as CSS writes it, is set in Figma\'s spelling', after('RECTANGLE', 'NORMAL', { blend: 'color-dodge' }) === 'COLOR_DODGE');
  // covers to-figma: blend-pass-through blend-standard
  ok('a blend of normal is NORMAL and one of none PASS_THROUGH, on every kind of layer; unsaid leaves the layer\'s own; a mode is set',
    ['INSTANCE', 'FRAME', 'GROUP', 'RECTANGLE', 'TEXT'].every((t) => ['DARKEN', 'NORMAL', 'PASS_THROUGH'].every((m) => after(t, m, { blend: 'normal' }) === 'NORMAL' && after(t, m, { blend: 'none' }) === 'PASS_THROUGH' && after(t, m, {}) === m && after(t, m, { blend: 'multiply' }) === 'MULTIPLY')));
}
{
  // a layer kept inside a placed instance at an opacity of its own (a disabled state's glyph at 0.38 inside its icon, a
  // slider's stop dot): set in the kept layer's override, as its paint is, where it differs; unsaid, its component's stands
  const src = toFigmaSource();
  const lineOf = (name) => src.split('\n').find((l) => new RegExp(`^\\s*const ${name} = async \\(`).test(l));
  const vars = { 'Opacity/disabled': { id: 'V:dis' } }, set = [];
  const opacityOver = lineOf('opacityOver') && new Function('V', 'K', 'sameVar', `${lineOf('num').trim()} ${lineOf('opacityOver').trim()} return opacityOver;`)(async (t) => vars[t] || null, { values: { 'Opacity/disabled': 38, 'Opacity/raw': 38 } }, async (n, cur, v) => cur === v.id);
  const after = async (n, e) => { const node = { opacity: 1, boundVariables: {}, setBoundVariable(f, v) { set.push([f, v.id]); this.boundVariables[f] = v; }, ...n }; await opacityOver(node, e); return node; };
  // covers to-figma: opacity var-float
  ok('a kept layer\'s own opacity is set where it differs: a number, a token bound, an unbound token\'s percent as a fraction; the same, or unsaid, leaves it',
    !!opacityOver && (await after({}, { opacity: 0.38 })).opacity === 0.38 && (await after({}, { opacity: 'Opacity/raw' })).opacity === 0.38
    && (await after({}, { opacity: 'Opacity/disabled' })).boundVariables.opacity.id === 'V:dis'
    && (set.length = 0, await after({ opacity: 0.3799999952316284 }, { opacity: 0.38 }), await after({ boundVariables: { opacity: { id: 'V:dis' } } }, { opacity: 'Opacity/disabled' }), set.length === 0)
    && (await after({ opacity: 0.333 }, { opacity: 0.33 })).opacity === 0.333 && (await after({ opacity: 0.5 }, {})).opacity === 0.5 && (await after({ opacity: 0.5 }, { opacity: 0.38 })).opacity === 0.38);
}
{
  // 2026-12-09: an instance the library stores exposed whose lone main references none of its properties (Figma refuses a
  // new exposure there, figma-fact:expose-needs-property-reference) is born a clone of an exposed instance of that main
  // already in the file, held in the variant's root, its overrides reset and its properties back at the main's defaults
  const src = toFigmaSource(), a = src.indexOf('  const seeds = new Map();'), b = src.indexOf('  // every call to Figma is made up front');
  const make = (P, read = (_, f) => f()) => new Function('P', 'read', 'DATA_NS', 'resetOverridesOf', `${src.slice(a, b)} return born;`)(P, read, 'ns', resetOverridesOf);
  const kept = [], made = [];
  const seed = (extra = {}) => ({ isExposedInstance: true, removed: false, getSharedPluginData: () => '', componentProperties: { 'Label#1:0': { type: 'TEXT', value: '0' }, Size: { type: 'VARIANT', value: 'S' } }, resetOverrides() { kept.push('reset'); }, setProperties(p) { kept.push(p); }, clone() { const c = { ...this, constraints: null }; made.push(c); return c; }, ...extra });
  const main = (extra = {}) => ({ id: '1:1', name: 'Value', type: 'COMPONENT', parent: { type: 'PAGE' }, componentPropertyDefinitions: { 'Label#1:0': { type: 'TEXT', defaultValue: '50' } }, findAll: () => [], createInstance: () => ({ fresh: true }), getInstancesAsync: async () => [], ...extra });
  const root = () => ({ held: [], appendChild(n) { this.held.push(n); } });
  const exp = { exposed: true };
  const r = root(), seeded = await make({ walked: true })(main({ getInstancesAsync: async () => [seed({ isExposedInstance: false }), seed({ removed: true }), seed()] }), exp, r);
  ok('an exposed instance of a lone main with no reference is a clone of one exposed in the file, held in the root, reset, its props at the main\'s defaults',
    seeded === made[0] && r.held[0] === seeded && kept[0] === 'reset' && JSON.stringify(kept[1]) === '{"Label#1:0":"50"}' && JSON.stringify(seeded.constraints) === '{"horizontal":"MIN","vertical":"MIN"}', [kept, made.length]);
  const fresh = async (P, m, e) => (await make(P)(m, e, root())).fresh === true;
  ok('…a fresh one where none is exposed in the file; where the contract does not say exposed or was not walked; where the main is a variant set\'s or references a property or exposes an instance',
    await fresh({ walked: true }, main(), exp) && await fresh({ walked: true }, main({ getInstancesAsync: async () => [seed()] }), {}) && await fresh({}, main({ getInstancesAsync: async () => [seed()] }), exp)
    && await fresh({ walked: true }, main({ parent: { type: 'COMPONENT_SET' }, getInstancesAsync: async () => [seed()] }), exp)
    && await fresh({ walked: true }, main({ findAll: () => [{ componentPropertyReferences: { characters: 'k' } }], getInstancesAsync: async () => [seed()] }), exp)
    && await fresh({ walked: true }, main({ findAll: () => [{ type: 'INSTANCE', isExposedInstance: true }], getInstancesAsync: async () => [seed()] }), exp)
    && await fresh({ walked: true }, main({ getInstancesAsync: async () => [seed({ getSharedPluginData: () => 'tok:9:9' })] }), exp));
}
{
  // 2026-12-01: a nested instance the contract says is exposed that Figma refuses to expose (its props reference none of
  // its layers), or leaves unexposed, was passed in silence, and its exposure read back as a difference no one named:
  // said as a row, with Figma's words
  const src = toFigmaSource();
  const line = src.split('\n').find((l) => /^\s*const expose = \(/.test(l));
  const run = (n, said = true) => { const missing = new Set(); new Function(`${line.trim()} return expose;`)()(n, { name: 'Shortcut' }, missing, said); return [n.isExposedInstance, [...missing]]; };
  const takes = { isExposedInstance: false }, refuses = { get isExposedInstance() { return false; }, set isExposedInstance(v) { throw new Error('in set_isExposedInstance: no property references its layers'); } };
  const ignores = { get isExposedInstance() { return false; }, set isExposedInstance(v) { /* left as it was */ } };
  // covers to-figma: nested-instance
  ok('a nested instance exposed where the contract says: set; refused or left unexposed, said with why, never silent',
    !!line && JSON.stringify(run(takes)) === '[true,[]]' && /^Shortcut's exposure \(in set_isExposedInstance: no property references its layers\)$/.test(run(refuses)[1][0] || '')
    && /^Shortcut's exposure \(Figma left it unexposed\)$/.test(run(ignores)[1][0] || ''), [run(takes), run(refuses), run(ignores)]);
  // (review: a contract read from code or made in the editor only tries an instance with props: no row where it will not take)
  ok('…a contract not read from a walk tries, and says nothing where Figma refuses or leaves it unexposed', !!line && !run(refuses, false)[1].length && !run(ignores, false)[1].length && run(takes, false)[0] === true);
}
{
  // 2026-12-01: a layer of an instance drawn open (its component not in the library, so its layers are stated as walked)
  // that states no colour style has none: the walk records one wherever a layer has it. A time picker's option text
  // whose fills the library set by hand kept its component's style in the drawing (76 rows). Detached with the others
  // at the end; one that states a style, a nested instance (its own component's), or one with none, is left
  const src = toFigmaSource();
  const line = src.split('\n').find((l) => /^\s*const unstyleOpen = \(/.test(l));
  const run = (n, e) => { const toFill = []; new Function('toFill', `${line.trim()} return unstyleOpen;`)(toFill)(n, e); return toFill.map((x) => x[1].id); };
  ok('an open instance\'s layer that states no colour style has its component\'s detached; one stating a style, an instance, or one with none, is left',
    !!line && JSON.stringify(run({ type: 'TEXT', fillStyleId: 'S:1' }, { kind: 'text' })) === '[""]' && run({ type: 'TEXT', fillStyleId: 'S:1' }, { kind: 'text', fillStyle: 'Text/x' }).length === 0
    && run({ type: 'INSTANCE', fillStyleId: 'S:1' }, { kind: 'instance' }).length === 0 && run({ type: 'TEXT', fillStyleId: '' }, { kind: 'text' }).length === 0);
}
{
  // 2026-12-01: a placed instance whose library overrides its bound padding with the same number, unbound (an icon's
  // `space/0` padding set to a literal 0): the drawing kept the binding, as the number was the same, so the drawn
  // instance held no override and its insides read as missing. A raw number where a variable is bound differs, and is
  // written unbound; a contract read from code, whose numbers are never bindings, leaves a binding as it is
  const src = toFigmaSource();
  const lineOf = (name) => src.split('\n').find((l) => new RegExp(`^\\s*const ${name} = async \\(`).test(l));
  const vars = {};
  const sameVarSrc = (src.match(/^ *const sameVar = async [\s\S]*?\n {2}\};/m) || [''])[0];
  const make = (P) => lineOf('differs') && sameVarSrc && new Function('V', 'K', 'P', 'read', 'figma', 'held', 'collectionOf', `${lineOf('num').trim()} ${sameVarSrc} ${lineOf('differs').trim()} return { differs, num };`);
  // a copy of a variable under another id, of its name and value (the file holds the library's tokens twice)
  const val = (name, value) => ({ name, resolveForConsumer: () => ({ resolvedType: 'FLOAT', value }) });
  const copies = { 'V:copy': val('space/0', 0), 'V:other': val('space/0', 4), 'V:named': val('space/025', 0) };
  vars['space/0'] = { id: 'V:s0', ...val('space/0', 0) };
  const node = (bound) => { const calls = []; return { calls, name: 'n', paddingTop: 0, boundVariables: bound ? { paddingTop: { id: bound } } : {}, setBoundVariable(f, v) { calls.push([f, v && v.id]); if (v) this.boundVariables[f] = { id: v.id }; else delete this.boundVariables[f]; } }; };
  const at = (P, held = null) => make(P)(async (t) => vars[t] || null, { values: { 'space/0': 0 } }, P, (w, f) => f(), { variables: { getVariableByIdAsync: async (id) => copies[id] || null } }, held, async (name, v) => ({ name: v.collection || 'Spacing' }));
  const walked = {}, coded = { fromCode: true };
  const bound = node('V:s0'), plain = node(null), codeBound = node('V:s0');
  const f = make(walked) && at(walked), g = make(walked) && at(walked), h = make(coded) && at(coded);
  const results = f && [await f.differs(bound, 'paddingTop', 0), await f.differs(bound, 'paddingTop', 'space/0'), await g.differs(plain, 'paddingTop', 0), await h.differs(codeBound, 'paddingTop', 0)];
  if (f) await f.num(bound, 'paddingTop', 0);
  const dups = f && [await f.differs(node('V:copy'), 'paddingTop', 'space/0'), await f.differs(node('V:other'), 'paddingTop', 'space/0'), await f.differs(node('V:named'), 'paddingTop', 'space/0')];
  copies['V:copy'].collection = 'Spacing'; vars['space/0'].collection = '🌮 Spacing';
  const named = at(walked, { 'space/0': '🌮 Spacing' }), same = at(walked, { 'space/0': 'Spacing' });
  const byCol = [await named.differs(node('V:copy'), 'paddingTop', 'space/0'), await same.differs(node('V:copy'), 'paddingTop', 'space/0')];
  ok('a copy of the token in another collection than the one the part names is an override (moved from one collection to another); in the one it names, none',
    JSON.stringify(byCol) === '[true,false]', byCol);
  ok('a variable bound that is another copy of the token (its name, its value in the layer\'s modes) is no override; another value or another name is',
    !!f && JSON.stringify(dups) === '[false,true,true]', dups);
  // the padding of a frame with no auto layout: only the sides it names, only where the layer differs, only where no layout flows
  const written = [];
  const padNone = lineOf('padNone') && new Function('differs', 'num', 'SIDES', `${lineOf('padNone').trim()} return padNone;`)(async (n, field, t) => n[field] !== t, async (n, field, t) => { written.push([field, t]); n[field] = t; }, [['top', 'paddingTop'], ['end', 'paddingRight'], ['bottom', 'paddingBottom'], ['start', 'paddingLeft']]);
  if (padNone) { await padNone({ layoutMode: 'NONE', paddingRight: 0, paddingLeft: 'space/025' }, { padding: { end: 'space/025', start: 'space/025' } }); await padNone({ layoutMode: 'HORIZONTAL', paddingRight: 0 }, { padding: { end: 'space/025' } }); await padNone({ layoutMode: 'NONE', paddingRight: 0 }, {}); }
  ok('a frame with no auto layout is given the sides its contract binds where they differ; one that flows, or a contract with none, is left',
    !!padNone && JSON.stringify(written) === '[["paddingRight","space/025"]]', written);
  // covers to-figma: var-float
  ok('a raw number where a variable is bound differs, and is written unbound; the same variable, or the same number unbound, does not; a reading from code keeps the binding',
    !!f && JSON.stringify(results) === '[true,false,false,false]' && !bound.boundVariables.paddingTop && JSON.stringify(bound.calls) === '[["paddingTop",null]]', results);
}
{
  // a layer the contract keeps inside a placed instance was shown where it was read (the walk skips a hidden one
  // there), so it is shown in the drawing though its component hides it: a slider's handle shows its state layer,
  // hidden in the handle's own component, and the drawing left it hidden (2026-11-30: 240 rows of one component, and
  // as many in another library)
  const node = (visible, refuse = false) => { let v = visible; return { name: 'State-layer', get visible() { return v; }, set visible(x) { if (refuse) throw new Error('locked'); v = x; } }; };
  const booleans = [{ key: 'showDot', figma: 'Show dot', default: false }, { key: 'showIcon', figma: 'Show icon', default: true }];
  const run = (n, e) => { const missing = new Set(); shownInside(n, e, booleans, missing); return { visible: n.visible, missing: [...missing] }; };
  const hiddenShown = run(node(false), { kind: 'graphic' }), shownStays = run(node(true), { kind: 'graphic' });
  const offByDefault = run(node(true), { kind: 'graphic', shownBy: 'Show dot', shownKey: 'showDot' }), onByDefault = run(node(false), { kind: 'graphic', shownBy: 'Show icon', shownKey: 'showIcon' });
  const refused = run(node(false, true), { kind: 'graphic', name: 'State-layer' });
  // covers to-figma: hidden-layer
  ok('a layer kept inside a placed instance is shown where its component hides it; one a boolean shows takes that boolean\'s default; one Figma will not show is said',
    hiddenShown.visible === true && shownStays.visible === true && offByDefault.visible === false && onByDefault.visible === true
    && refused.visible === false && /State-layer \(its visibility: locked\)/.test(refused.missing[0] || '') && !hiddenShown.missing.length,
    { hiddenShown, offByDefault, onByDefault, refused });
  // (and the drawing runs it on each such layer, before its overrides)
}

// a drawing compared with the component it was derived from, field by field: what it named otherwise or left out
{
  const panel = plan({ contract: 1, component: 'panel', props: {
    items: { type: 'slot', figma: 'Items', settings: { minChildren: 1 }, description: 'What it lists', preferred: [] },
    showSearch: { type: 'boolean', default: false, figma: 'Show search', shows: ['showSearchSearchInput'] } },
  anatomy: { root: { kind: 'container', width: 'Size/panel', opacity: 'O/half', radius: ['R/4', 0, 'R/4', 0] },
    box: { kind: 'slot', parent: 'root', content: '{items}', border: { color: 'C/line', width: ['S/1', 0, 'S/1', 0] } },
    'box/option': { kind: 'container', parent: 'box' }, 'box/option_2': { kind: 'container', parent: 'box' },
    showSearchSearchInput: { kind: 'container', parent: 'root', name: 'Search input' }, 'showSearchSearchInput/field': { kind: 'container', parent: 'showSearchSearchInput' } }, variants: [] }, {});
  const a = panel.variants[0].anatomy;
  ok('a part is named as Figma names it: a repeat as the first, a name its id cannot say from the contract, a slot as its prop', a['box/option_2'].name === 'Option' && a.showSearchSearchInput.name === 'Search input' && a.box.name === 'Items');
  ok('a slot\'s settings and description go with the drawing', JSON.stringify(panel.slots) === '[{"figma":"Items","settings":{"minChildren":1},"description":"What it lists","preferred":[]}]');
  ok('a boolean shows the topmost of what it shows, not each layer inside it', a.showSearchSearchInput.shownBy === 'Show search' && !a['showSearchSearchInput/field'].shownBy);
  const want = needs({ variants: [{ anatomy: { root: { kind: 'container', width: 'Size/panel', opacity: 'O/half', radius: ['R/4', 0, 'R/4', 0], border: { color: 'C/line', width: ['S/1', 0, 'S/1', 0] }, layout: { wrap: true, crossGap: 'S/8' } } } }] }, varNamer(['Size/panel', 'O/half', 'R/4', 'S/1', 'S/8', 'C/line'])).vars;
  ok('every token a part is drawn with is looked up: a size, an opacity, a corner, a side, the gap between wrapped rows', ['Size/panel', 'O/half', 'R/4', 'S/1', 'S/8', 'C/line'].every((t) => want.includes(t)));
  // a layer a boolean variable shows per mode (contract visible, snapshot 0.95.0): its variable looked up and bound to the layer
  const shown = await (async () => { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const r = await runOffline(pluginCode({ contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container' }, badge: { kind: 'container', parent: 'root', visible: 'Show/Badge' } } }, { vars: { 'Show/Badge': 'k-show' } }), fakeFigma({ names: { 'k-show': 'Show/Badge' }, types: { 'k-show': 'BOOLEAN' } }));
    if (r.error) throw new Error(r.error); return Object.entries(r.shape).find(([k]) => k.endsWith('/Badge'))[1]; })();
  ok('a visibility a boolean variable binds is looked up, and the drawing binds the layer\'s visible to it',
    needs({ variants: [{ anatomy: { root: { kind: 'container' }, badge: { kind: 'container', parent: 'root', visible: 'Show/Badge' } } }] }, varNamer(['Show/Badge'])).vars.includes('Show/Badge') && shown.bound && shown.bound.visible === 'var Show/Badge', JSON.stringify(shown));
}

{
  // a name two collections hold: the part's `collections` says which, and its key is that collection's, where the one by
  // name (the first collection holding it) is another; one the first collection holds, or unsaid, needs nothing more
  const tokenFile = { collections: { Brand: { keys: { 'Text/inverse': 'k-brand' } }, Color: { keys: { 'Text/inverse': 'k-color', 'Text/plain': 'k-plain' } } } };
  const tokensIn = varNamer(['Text/inverse', 'Text/plain']);
  const want = needs({ variants: [{ anatomy: { root: { kind: 'container', background: 'Text/plain' }, label: { kind: 'text', parent: 'root', color: 'Text/inverse', collections: { 'Text/inverse': 'Color', 'Gone/x': 'Color' } }, other: { kind: 'text', parent: 'root', color: 'Text/inverse', collections: { 'Text/inverse': 'Brand' } } } }] }, tokensIn);
  const keys = storeKeys(want, tokenFile, {});
  ok('a name two collections hold is bound from the collection the part says: its key is that collection\'s, beside the one by name',
    keys.vars['Text/inverse'] === 'k-brand' && JSON.stringify(keys.held) === JSON.stringify({ 'Color\0Text/inverse': 'k-color' }));
  // (in the drawing, each part binds from what it says, drawn whole before the next: run against the stand-in, what each text's fill is bound to)
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const c = { contract: 1, component: 'Chip', props: {}, variants: [], anatomy: { root: { kind: 'container', background: 'Text/plain' }, label: { kind: 'text', parent: 'root', color: 'Text/inverse', collections: { 'Text/inverse': 'Color' } }, other: { kind: 'text', parent: 'root', color: 'Text/inverse', collections: { 'Text/inverse': 'Brand' } }, plain: { kind: 'text', parent: 'root', color: 'Text/inverse' } } };
    const r = await runOffline(pluginCode(c, storeKeys(needs({ variants: [{ anatomy: c.anatomy }] }, tokensIn), tokenFile, {})), fakeFigma({ names: { 'k-brand': 'Brand:Text/inverse', 'k-color': 'Color:Text/inverse', 'k-plain': 'Text/plain' } }));
    if (r.error) throw new Error(r.error);
    const bound = (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1].fills[0].boundVariables.color;
    ok('…and the drawing binds the part\'s name from that collection, the name\'s own where it is not reached',
      bound('Label') === 'var Color:Text/inverse' && bound('Other') === 'var Brand:Text/inverse' && bound('Plain') === 'var Brand:Text/inverse', JSON.stringify(Object.entries(r.shape).map(([k, v]) => [k, v.fills && v.fills[0] && v.fills[0].boundVariables]))); }
}

{
  // the update in place is one script the plugin runs: it must parse, with the target named and the version saved first
  const AsyncFunction = (async () => {}).constructor;
  const code = pluginCode({ component: 'Chip', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, {}, { before: PATCH_BEFORE('1:2'), after: PATCH_AFTER, failed: PATCH_FAILED });
  let parsed = true; try { new AsyncFunction(code); } catch { parsed = false; }
  ok('an update in place is one script that parses, saving a version before it changes anything', parsed && code.indexOf('saveVersionHistoryAsync') < code.indexOf('const P =') && code.includes('"1:2"'));
}

// (a drawing made inside the library's own file: its lookups run only with the file as the library, which the stand-in does not draw; held in the DELIBERATE block at the end)

{
  // Review of 30 October 2026: --verify rewrote <report>.drawn.json with a new time on every run, nothing else changed
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-'));
  const out = path.join(dir, 'chip.drawn.json');
  const rows = [{ variant: 'Feedback=neutral', what: 'Label colour', want: 'B/neutral', got: 'B/neutral', verdict: 'same' }];
  const first = writeDrawn(out, rows), was = fs.readFileSync(out, 'utf8');
  const again = writeDrawn(out, JSON.parse(JSON.stringify(rows)));
  ok('verify writes its .drawn.json when the rows are new, and leaves it untouched when they are the same',
    first === true && again === false && fs.readFileSync(out, 'utf8') === was);
  ok('verify rewrites it when a row changed', writeDrawn(out, [{ ...rows[0], got: null, verdict: 'not bound' }]) === true
    && JSON.parse(fs.readFileSync(out, 'utf8')).rows[0].verdict === 'not bound');
  fs.rmSync(dir, { recursive: true, force: true });
}


// roundTrip: a drawing from code held to the library's own component, by what each combination draws
{
  const lib = { contract: 1, component: 'Badge', props: { label: { type: 'string', default: 'Label', figma: 'Label' }, feedback: { type: 'enum', values: ['danger', 'info'], default: 'danger', figma: 'Feedback' } },
    anatomy: { root: { kind: 'container', background: 'Bg/danger' }, label: { kind: 'text', parent: 'root', color: 'Text/danger', content: '{label}' } },
    variants: [{ when: { feedback: 'info' }, set: { 'root.background': 'Bg/info', 'label.color': 'Text/info' } }] };
  // worded the other way round: info the default, its values in another order; it draws the same
  const same = { contract: 1, component: 'Badge', props: { label: { type: 'string', default: 'Label', figma: 'Label' }, feedback: { type: 'enum', values: ['info', 'danger'], default: 'info', figma: 'Feedback' } },
    anatomy: { root: { kind: 'container', background: 'Bg/info' }, label: { kind: 'text', parent: 'root', color: 'Text/info', content: '{label}' } },
    variants: [{ when: { feedback: 'danger' }, set: { 'root.background': 'Bg/danger', 'label.color': 'Text/danger' } }] };
  ok('a drawing worded differently that draws every combination the same has no difference', roundTrip(lib, same).rows.length === 0 && roundTrip(lib, same).combinations === 2);
  // a reading names its rest state `rest` where the design says Enabled (a library's button): a layer of the reading at rest
  // holds at the design's default state, as designCombo maps a render's rest to it; another state is still its own word
  {
    const st = (values, def, layers) => ({ contract: 1, component: 'Button', props: { type: { type: 'enum', values: ['text', 'icon'], default: 'text', figma: 'Type' }, state: { type: 'enum', values, default: def, figma: 'State', role: 'interaction', pointer: ['hover'] } },
      anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root', position: 'absolute', absolute: { x: 1, y: 1 } } }, variants: layers });
    const design = st(['enabled', 'hover'], 'enabled', [{ when: { type: 'icon' }, set: { 'icon.position': null, 'icon.absolute': null } }]);
    const reading = st(['rest', 'hover'], 'rest', [{ when: { type: 'icon' }, set: { 'icon.absolute': { x: 2, y: 1 } } }, { when: { type: 'icon', state: 'rest' }, set: { 'icon.position': null, 'icon.absolute': null } }, { when: { type: 'icon', state: 'hover' }, set: { 'icon.position': null, 'icon.absolute': null } }]);
    ok('a reading\'s layer at its rest state holds at the design\'s default state', roundTrip(design, reading).rows.length === 0
      && roundTrip(design, { ...reading, variants: reading.variants.slice(0, 2) }).rows.length === 2);
  }
  // the label an empty slot, as from-code drew Badge on 2026-11-12: the bindings check passed it
  const slot = JSON.parse(JSON.stringify(lib));
  slot.props = { children: { type: 'slot', figma: 'Children' }, feedback: lib.props.feedback };
  slot.anatomy.label = { kind: 'slot', parent: 'root', width: 100, height: 100, content: '{children}' };
  const r = roundTrip(lib, slot);
  ok('a text drawn as an empty slot is a difference in every combination, and so are the props', r.rows.some((x) => x.at === 'label.kind' && x.library === 'text' && x.drawn === 'slot' && x.in === 2) && r.rows.some((x) => x.at === 'props'));
  {
    const ic = (anatomy) => ({ contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, ...anatomy }, variants: [] });
    const figma = (g) => ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house' }, 'icon/vector': { kind: 'graphic', parent: 'icon', background: 'Icon/strong', ...g } });
    const code = (c) => ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house', background: c } });
    ok('an icon coloured on its glyph (Figma) and on the instance (code) is the same colour; another colour differs',
      roundTrip(figma(), code('Icon/strong')).rows.length === 0 && roundTrip(figma(), code('Icon/soft')).rows.length === 1);
    // (and one that says the collection its colour's variable came from, snapshot 0.96.0: no more than its colour, as the
    // comparison never holds a collection; a library's tag icon at its base, 2026-11-29)
    ok('…a glyph that also says its colour\'s collection still folds into the icon',
      roundTrip(figma({ collections: { 'Icon/strong': 'Palette' } }), code('Icon/strong')).rows.length === 0);
    ok('a glyph that overrides more than its colour (its size) is compared as it is, never folded away',
      roundTrip(figma({ width: 16.67 }), figma({ width: 20 })).rows.length === 1 && roundTrip(figma({ width: 16.67 }), code('Icon/strong')).rows.length > 0);
    // (2026-12-18: to-code colours the instance with any coloured lone glyph, whatever else it says (a disabled icon's
    // stroke): its colour folds the same, the rest stays the glyph's, so one difference is one row, never two)
    const stroked = figma({ border: { color: 'Icon/strong', width: 1 } });
    const codeStroked = ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house', background: 'Icon/strong' }, 'icon/vector': { kind: 'graphic', parent: 'icon', border: { color: 'Icon/strong', width: 1 } } });
    ok('a glyph that also says a stroke folds its colour into the icon as code draws it; its stroke compared as the glyph\'s',
      roundTrip(stroked, codeStroked).rows.length === 0 && roundTrip(stroked, code('Icon/strong')).rows.length === 1 && roundTrip(stroked, code('Icon/soft')).rows.length === 2, JSON.stringify(roundTrip(stroked, code('Icon/strong')).rows));
    // (review: its opacity stays the glyph's, as to-code moves it only where heldGlyph holds; and its colour's collection
    // goes with its colour, so a closed icon's glyph leaves no part the drawing lacks)
    const faded = figma({ border: { color: 'Icon/strong', width: 1 }, opacity: 0.5 });
    ok('…a stroked glyph\'s opacity stays on the glyph, never moved onto the icon',
      roundTrip(faded, codeStroked).rows.length === 1 && roundTrip(faded, codeStroked).rows[0].at === 'icon/vector.opacity', JSON.stringify(roundTrip(faded, codeStroked).rows));
    const closedPaths = figma({ border: { color: 'Icon/strong', width: 1 }, collections: { 'Icon/strong': 'Palette' } });
    ok('…its colour\'s collection goes with its colour', !Object.keys(roundTrip(closedPaths, codeStroked).rows).length, JSON.stringify(roundTrip(closedPaths, codeStroked).rows));
    // (an icon of the library's whose glyph the design leaves to its component, cut as its copy, is coloured as that glyph:
    // a reading that states that colour on the icon is no row, another colour is)
    { const D = createRequire(import.meta.url)('./derive.cjs');
      const house = { contract: 1, component: 'Icon/house', props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', background: 'Gray/100' } }, variants: [] };
      const cut = ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house' } }), mains = D.byComponentName([house]);
      ok('an icon whose glyph is left to its component is coloured as that glyph: its colour stated on the reading is no row, another is',
        roundTrip(cut, code('Gray/100'), { mains }).rows.length === 0 && roundTrip(code('Gray/100'), cut, { mains }).rows.length === 0 && roundTrip(cut, code('Icon/soft'), { mains }).rows.length === 1);
      // (a glyph listed open with its own component's outline is that component's: only its colour counts against a copy
      // cut inside a held instance; another outline stays a row)
      { const P = [{ windingRule: 'NONZERO', data: 'M 0 0 L 1 1 Z' }], own = { contract: 1, component: 'Icon/house', props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', background: 'Gray/100', paths: P } }, variants: [] };
        const note = { contract: 1, component: 'Note', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', component: 'Icon/house' }, 'info/vector': { kind: 'graphic', parent: 'info', background: 'Icon/strong' } }, variants: [] };
        const cutIn = ic({ note: { kind: 'instance', parent: 'root', component: 'Note' }, 'note/info': { kind: 'instance', parent: 'note', component: 'Icon/house' } });
        const openIn = (p) => ic({ note: { kind: 'instance', parent: 'root', component: 'Note' }, 'note/info': { kind: 'instance', parent: 'note', component: 'Icon/house' }, 'note/info/vector': { kind: 'graphic', parent: 'note/info', background: 'Icon/strong', paths: p } });
        const m = D.byComponentName([own, note]);
        ok('a glyph drawn open with its own component\'s outline compares as its colour against a cut copy; another outline is a row',
          roundTrip(cutIn, openIn(P), { mains: m }).rows.length === 0 && roundTrip(cutIn, openIn([{ windingRule: 'NONZERO', data: 'M 0 0 L 2 2 Z' }]), { mains: m }).rows.length > 0); }
      // (and an open outline's stroke, whose alignment openStroke reads off the outline: the copy cut of its outline keeps
      // its alignment, the open one compared alike)
      { const L = [{ windingRule: 'NONE', data: 'M 0 7 L 7 0' }], grip = { contract: 1, component: 'Grip', props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', paths: L, border: { color: 'Icon/soft', align: 'center', width: 1 } } }, variants: [] };
        const g = (p) => ic({ grip: { kind: 'instance', parent: 'root', component: 'Grip' }, 'grip/vector': { kind: 'graphic', parent: 'grip', border: { color: 'Icon/strong', align: 'center', width: 1 }, ...(p && { paths: p }) } });
        ok('…and an open outline its component draws, against a copy cut of it, keeps its stroke\'s alignment alike',
          roundTrip(g(), g(L), { mains: D.byComponentName([grip]) }).rows.length === 0); }
      // (2026-12-19, S2: a disabled button's add icon, its glyph stroked inside 1 px in the colour it is filled with: that
      // stroke draws nothing the fill does not (figma-fact:inside-stroke-under-own-fill), and code draws the fill alone.
      // Opaque only: a translucent paint's band shows (a bound paint's opacity is its variable's alpha,
      // figma-fact:bound-paint-opacity-is-its-variables); a layer's own opacity composites it whole, so still folds; closed
      // only, and filled: an open outline's stroke is centred, and windingRule NONE has no fill area; its own paint only;
      // inside only)
      { const closed = [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 0 L 8 8 L 0 8 Z' }], open = [{ windingRule: 'NONE', data: 'M 0 0 L 8 8' }], unfilled = [{ windingRule: 'NONE', data: 'M 0 0 L 8 0 L 8 8 L 0 8 Z' }];
        const add = (p) => D.byComponentName([{ contract: 1, component: 'Icon/house', props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', background: 'Gray/100', paths: p } }, variants: [] }]);
        const theme = (v) => ({ collections: { Theme: { modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Icon/strong': v } } } } });
        const inked = (border, bg = 'Icon/strong', more = {}) => figma({ background: bg, border, ...more });
        const rows = (f, p = closed, t = theme('#c6c6c6'), c = bg0) => roundTrip(f, code(c), { mains: add(p), tokens: t }).rows;
        const bg0 = 'Icon/strong';
        ok('a closed glyph stroked inside in its own opaque fill\'s paint draws its fill alone: no row against code drawing the fill',
          rows(inked({ color: 'Icon/strong', width: 1 })).length === 0 && rows(inked({ color: '#c6c6c6', width: 1 }, '#c6c6c6'), closed, null, '#c6c6c6').length === 0
          && rows(inked({ color: 'Icon/strong', width: 1 }, 'Icon/strong', { opacity: 0.5 })).filter((r) => /border|stroke/i.test(JSON.stringify(r))).length === 0,
          JSON.stringify(rows(inked({ color: 'Icon/strong', width: 1 }))));
        // (a token's opacity is its value in the mode in force: translucent by default and opaque there folds, the reverse
        // stays; a holed outline folds, figma-fact:inside-stroke-under-own-fill probed one)
        const two = (a, b) => ({ collections: { Theme: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Icon/strong': a }, Dark: { 'Icon/strong': b } } } } });
        const dark = (f) => ({ ...f, anatomy: { ...f.anatomy, root: { ...f.anatomy.root, modes: { theme: 'dark' } } } });
        const inDark = (t) => roundTrip(dark(inked({ color: 'Icon/strong', width: 1 })), dark(code(bg0)), { mains: add(closed), tokens: t }).rows;
        ok('a token translucent by default and opaque in the mode in force folds; opaque by default and translucent there stays a row; a holed outline folds',
          inDark(two('#c6c6c680', '#c6c6c6')).length === 0 && inDark(two('#c6c6c6', '#c6c6c680')).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1 }), [{ windingRule: 'EVENODD', data: 'M 0 0 L 8 0 L 8 8 L 0 8 Z M 2 2 L 6 2 L 6 6 L 2 6 Z' }]).length === 0,
          JSON.stringify([inDark(two('#c6c6c680', '#c6c6c6')), inDark(two('#c6c6c6', '#c6c6c680'))]));
        ok('…but not translucent, open, unfilled (windingRule NONE), blended, of another paint, outside, or where the token\'s value is not stated',
          rows(inked({ color: 'Icon/strong', width: 1 }), closed, theme('#c6c6c680')).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1 }), open).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1 }), unfilled).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1 }, 'Icon/strong', { blend: 'multiply' })).some((r) => /border/.test(JSON.stringify(r)))
          && rows(inked({ color: 'Icon/soft', width: 1 })).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1, align: 'outside' })).length === 1
          && rows(inked({ color: 'Icon/strong', width: 1 }), closed, null).length === 1); }
      // (2026-12-18, S2: a vector in a frame of the placed component, its nearest instance an ancestor, not its parent: a
      // read-only checkbox's check drawn in a plain frame inside it. The walk records no paths inside an instance, a reading
      // lists the component's own: compared as unsaid; another outline is still a row)
      { const P = [{ windingRule: 'NONZERO', data: 'M 0 0 L 4 4 L 0 4 Z' }], box = { contract: 1, component: 'Box', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'container', parent: 'root' }, 'mark/vector': { kind: 'graphic', parent: 'mark', paths: P, background: 'Icon/soft' } }, variants: [] };
        const b = (p) => ic({ box: { kind: 'instance', parent: 'root', component: 'Box' }, 'box/mark': { kind: 'container', parent: 'box' }, 'box/mark/vector': { kind: 'graphic', parent: 'box/mark', background: 'Icon/strong', ...(p && { paths: p }) } });
        ok('…a vector in a frame inside the instance, its component\'s own outline, against a copy cut of it, is no row; another outline is',
          roundTrip(b(), b(P), { mains: D.byComponentName([box]) }).rows.length === 0 && roundTrip(b(), b([{ windingRule: 'NONZERO', data: 'M 0 0 L 2 2 Z' }]), { mains: D.byComponentName([box]) }).rows.length > 0);
        // (2026-12-20, S2 second leg: a placed icon's glyph the first reading read as written, the component's own outline,
        // dropped as unsaid, and the second read through a clip-path at six significant digits kept: a row on 15
        // combinations of one link. A browser's reading of the component's outline is that outline; a digit off is not)
        const Q = [{ windingRule: 'EVENODD', data: 'M 2 1.5 C 1.723858 1.5 1.5 1.723858 1.5 2 L 13.664213 8.530331 Z' }], qbox = { ...box, anatomy: { ...box.anatomy, 'mark/vector': { ...box.anatomy['mark/vector'], paths: Q } } };
        const served = (d) => [{ windingRule: 'EVENODD', data: d }], qm = { mains: D.byComponentName([qbox]), layoutUnit: true };
        ok('…the component\'s outline a browser served at six significant digits, against the exact one, is no row; a sixth digit off, or not a browser\'s reading, is',
          roundTrip(b(Q), b(served('M 2 1.5 C 1.72386 1.5 1.5 1.72386 1.5 2 L 13.6642 8.53033 Z')), qm).rows.length === 0
          && roundTrip(b(Q), b(served('M 2 1.5 C 1.72387 1.5 1.5 1.72386 1.5 2 L 13.6642 8.53033 Z')), qm).rows.length > 0
          && roundTrip(b(Q), b(served('M 2 1.5 C 1.72386 1.5 1.5 1.72386 1.5 2 L 13.6642 8.53033 Z')), { mains: qm.mains }).rows.length > 0);
        // (review of the above: the contract's own override, differing from the outline only past six digits, against the
        // browser's served copy, is the same outline on both sides, no row, as roundTrip's paths compare holds it)
        ok('…a contract\'s override past six digits of the outline, against a browser\'s served copy, is no row',
          roundTrip(b(served('M 2 1.5 C 1.7238581 1.5 1.5 1.723858 1.5 2 L 13.664213 8.530331 Z')), b(served('M 2 1.5 C 1.72386 1.5 1.5 1.72386 1.5 2 L 13.6642 8.53033 Z')), qm).rows.length === 0); }
      // (inside a held instance, as that instance's component colours its icon there, never the icon's own glyph colour)
      const tip = { contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', component: 'Icon/house' }, 'info/vector': { kind: 'graphic', parent: 'info', background: 'Icon/soft' } }, variants: [] };
      const held = (inner) => ic({ tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Icon/house', ...inner } });
      const both = D.byComponentName([house, tip]);
      ok('…inside a held instance, as that instance\'s component colours its icon there',
        roundTrip(held({ background: 'Icon/soft' }), held({}), { mains: both }).rows.length === 0 && roundTrip(held({ background: 'Gray/100' }), held({}), { mains: both }).rows.length === 1); }
    // (a raw shadow's Figma defaults, blend mode NORMAL and no shadow behind the node, are unsaid: a reading from code says
    // neither; another blend mode stays a row)
    { const sh = (l) => ic({ ring: { kind: 'container', parent: 'root', shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, blur: 0, spread: 2, color: '#0f62fe', ...l }] } } });
      ok('a shadow layer\'s blend mode NORMAL and showShadowBehindNode false are Figma\'s defaults, no row against a reading saying neither; MULTIPLY is a row',
        roundTrip(sh({ blendMode: 'NORMAL', showShadowBehindNode: false }), sh({})).rows.length === 0 && roundTrip(sh({ blendMode: 'MULTIPLY' }), sh({})).rows.length === 1); }
    // (an instance's clip its component's root has is that component's own: no row against a side not stating it; a clip
    // its component does not have is a row)
    { const D = createRequire(import.meta.url)('./derive.cjs');
      const clipped = (o) => ({ contract: 1, component: 'Icon/house', props: {}, anatomy: { root: { kind: 'container', ...(o && { overflow: o }) }, vector: { kind: 'graphic', parent: 'root', background: 'Gray/100' } }, variants: [] });
      const at = (o) => ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house', background: 'Icon/strong', ...(o && { overflow: o }) } });
      ok('an instance\'s clip its component\'s root has is its own, no row against none; one its component lacks is a row',
        roundTrip(at(), at('hidden'), { mains: D.byComponentName([clipped('hidden')]) }).rows.length === 0 && roundTrip(at(), at('hidden'), { mains: D.byComponentName([clipped()]) }).rows.length === 1); }
    // (2026-11-27, review: a glyph scaled with its icon both ways keeps its box, derive's ownGlyph, the icon drawn open:
    // its colour still folds into the icon, its box stays the glyph's, compared as it is)
    const sc = (x) => figma({ width: 14, height: 14, absolute: { x: 1, y: x }, constraints: { horizontal: 'scale', vertical: 'scale' } });
    const scRows = (a, b) => roundTrip(sc(a), sc(b)).rows;
    ok('a glyph scaled with its icon folds its colour into the icon, its box kept and compared as the glyph\'s',
      scRows(1, 1).length === 0 && scRows(1, 2).length === 1 && /absolute/.test(JSON.stringify(scRows(1, 2)[0])) && roundTrip(sc(1), { ...sc(1), anatomy: { ...sc(1).anatomy, 'icon/vector': { ...sc(1).anatomy['icon/vector'], background: 'Icon/soft' } } }).rows.some((r) => /^icon\.background/.test(r.at || r.path || JSON.stringify(r))));
    // (but an icon left closed, a mark, its glyph its component's: the glyph goes whole, as before its box was kept; a
    // library's button icon a prop swaps read its glyph's box missing beside the mark, 2026-11-27)
    ok('…only where the icon is drawn open (`opened`): a closed one\'s glyph goes whole, its colour on the icon',
      roundTrip(sc(1), code('Icon/strong'), { opened: new Set() }).rows.length === 0 && roundTrip(sc(1), code('Icon/strong'), { opened: new Set(['icon']) }).rows.length > 0 && scRows(1, 2).length === 1);
    // (and a closed icon's glyph read with a shape of its own (a reading's rectangle), its drawing its component's: folded
    // as the design's glyph is, its opacity with it; drawn open, the shape is compared)
    ok('…a closed icon\'s glyph read with a shape of its own folds as the design\'s does; open, the shape is a row',
      roundTrip(figma({ opacity: 0.64 }), figma({ opacity: 0.64, shape: 'rectangle' }), { opened: new Set() }).rows.length === 0
      && roundTrip(figma({ opacity: 0.64 }), figma({ opacity: 0.64, shape: 'rectangle' }), { opened: new Set(['icon']) }).rows.length > 0,
      JSON.stringify(roundTrip(figma({ opacity: 0.64 }), figma({ opacity: 0.64, shape: 'rectangle' }), { opened: new Set() }).rows));
    // (and a glyph read with its box in pixels, no scale said, inside an icon left closed: its colour still the icon's, its box
    // the component's; a held toggletip's info glyph read under the checkbox placing it)
    const px = { ...figma({ width: 14, height: 14 }) };
    ok('…a closed icon\'s glyph read with a box of its own still folds its colour into the icon', roundTrip(sc(1), px, { opened: new Set() }).rows.length === 0 && roundTrip(sc(1), px).rows.length > 0, JSON.stringify(roundTrip(sc(1), px, { opened: new Set() }).rows));
    // a lone glyph's opacity shows at the instance's times its own (a library's disabled chip: 0.38 on the glyph, and on
    // the instance too where it is elevated), as code says it on the instance it colours
    const held = (e, g) => ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house', ...e }, ...(g && { 'icon/vector': { kind: 'graphic', parent: 'icon', background: 'Icon/strong', ...g } }) });
    ok('a lone glyph\'s opacity is the instance\'s, times the instance\'s own; another opacity differs',
      roundTrip(held({}, { opacity: 0.38 }), held({ background: 'Icon/strong', opacity: 0.38 }, null)).rows.length === 0
      && roundTrip(held({ opacity: 0.38 }, { opacity: 0.38 }), held({ background: 'Icon/strong', opacity: 0.144 }, null)).rows.length === 0
      && roundTrip(held({}, { opacity: 0.38 }), code('Icon/strong')).rows.length === 1);
    // a stroke of no width on every side draws nothing: no stroke, as a reading reads none; one side drawn stays a stroke
    const box = (b) => ic({ frame: { kind: 'container', parent: 'root', ...(b && { border: b }) } });
    ok('a stroke of no width on every side is no stroke; one with a side drawn differs from none',
      roundTrip(box({ color: 'C/line', sides: { top: 0, end: 0, bottom: 0, start: 0 }, align: 'center' }), box()).rows.length === 0
      && roundTrip(box({ color: 'C/line', sides: { top: 1, end: 0, bottom: 0, start: 0 }, align: 'center' }), box()).rows.length === 1);
    // (and per combination: a variant that draws one side over the base's sides of none is a stroke there, a row)
    const zero = { color: 'C/line', sides: { top: 0, end: 0, bottom: 0, start: 0 }, align: 'center' };
    const shown = { ...box(zero), props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, variants: [{ when: { on: true }, set: { 'frame.border.sides': { top: 1, end: 0, bottom: 0, start: 0 } } }] };
    const plain = { ...box(), props: shown.props };
    const vr = roundTrip(shown, plain).rows;
    ok('…a variant that draws one side over sides of none is a stroke there: a row at that combination alone', vr.length === 1 && vr[0].at.startsWith('frame.border') && vr[0].in === 1, JSON.stringify(vr));
    // a lone glyph painted with nothing (its fills emptied, behind its swap's other layer) is the instance's no colour:
    // code's transparent, read as none; one the code colours stays a row, and so does such a glyph in a held component
    const bare = ic({ icon: { kind: 'instance', parent: 'root', component: 'Icon/house' }, 'icon/vector': { kind: 'graphic', parent: 'icon' } });
    ok('a lone glyph painted with nothing is its icon\'s no colour; an icon code colours differs; one in a held component stays',
      roundTrip(bare, code()).rows.length === 0 && roundTrip(bare, code('Icon/strong')).rows.length >= 1
      && roundTrip(bare, code(), { mains: (n) => (n === 'Icon/house' ? ic({}) : null) }).rows.some((r) => r.at === 'icon/vector'));
    // (nor one placed inside another instance, where code does not reach it to colour it: the one rule, rules.mjs bareGlyph)
    const nest = (g) => ic({ card: { kind: 'instance', parent: 'root', component: 'Card' }, 'card/icon': { kind: 'instance', parent: 'card', component: 'Icon/house' }, ...(g && { 'card/icon/vector': { kind: 'graphic', parent: 'card/icon' } }) });
    ok('…and one inside an icon placed inside another instance stays', roundTrip(nest(true), nest(false)).rows.some((r) => r.at === 'card/icon/vector'));
  }
  {
    const at = (e) => ({ contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/x', ...e } }, variants: [] });
    ok('an icon at Size 20 and 20 wide is the icon 20 wide; at Size 16 and 20 wide it is not',
      roundTrip(at({ width: 20, height: 20, with: { Size: '20' } }), at({ width: 20, height: 20 })).rows.length === 0
      && roundTrip(at({ width: 20, height: 20, with: { Size: '16' } }), at({ width: 20, height: 20 })).rows.length === 1);
  }
  ok('another name is a difference', roundTrip(lib, { ...same, component: 'Badge-x' }).rows.some((x) => x.at === 'name'));
  const withIcon = (c) => ({ ...lib, anatomy: { ...lib.anatomy, icon: { kind: 'instance', parent: 'root', component: c } } });
  ok('an icon named by its set alone in the drawing is the library\'s Icon/house; another icon is still a difference',
    roundTrip(withIcon('Icon/house'), withIcon('house')).rows.length === 0 && roundTrip(withIcon('Icon/house'), withIcon('check')).rows.length === 1);
}

{
  // a part of a placed component the library keeps and the reading leaves to the component (a library's dropdown chevron's
  // Chevron--down, a library's leading element's icon) is filled from it as the library keeps it: its constraints, equal to
  // the component's and so left out of the library's (derive's inherit), are left out of the fill too
  const chev = { component: 'Chev', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, down: { kind: 'instance', parent: 'root', component: 'Down', width: 16, height: 16, constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 0, y: 0 } } }, variants: [] };
  const mains = (n) => (n === 'Chev' ? chev : null);
  const holder = (kept) => ({ component: 'Select', props: {}, anatomy: { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Chev', width: 16, height: 16 }, ...(kept && { 'c/down': { kind: 'instance', parent: 'c', component: 'Down', width: 16, height: 16, overflow: 'hidden' } }) }, variants: [] });
  ok('a part filled from the placed component it is the direct part of keeps no constraints, as the library keeps none for it: only its override differs', JSON.stringify(roundTrip(holder(true), holder(false), { mains }).rows.map((r) => r.at)) === '["c/down.overflow"]');
  // (every row checked: the library's own override, the clipping, is the one row; a constraints row was the defect)
  // (an icon a placed component's swap puts in, its glyph in a box of its own and kept for a colour: the glyph's scale,
  // its component's own, is left out of the library's as derive's inherit leaves it, a glyph directly and alone inside
  // an instance excepted (loneGlyph), so it is filled without it too: only the colour differs)
  { const img = { component: 'Img', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, icon: { kind: 'container', parent: 'root', width: 14, height: 14, absolute: { x: 1, y: 1 }, order: 0 }, 'icon/glyph': { kind: 'graphic', parent: 'icon', width: 14, height: 14, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/icon', order: 0 } }, variants: [] };
    const ic = { component: 'Ic', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['ii'] } }, anatomy: { root: { kind: 'container' }, ii: { kind: 'instance', parent: 'root', component: 'Star', width: 16, height: 16, order: 0 }, 'ii/icon': { kind: 'container', parent: 'ii', width: 14, height: 14, order: 0 } }, variants: [] };
    const side = (kept) => ({ component: 'Btn', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Ic', with: { Icon: 'Img' }, order: 0 }, ...(kept && { 'b/ii': { kind: 'instance', parent: 'b', component: 'Img', width: 16, height: 16, order: 0 }, 'b/ii/icon': { kind: 'container', parent: 'b/ii', width: 14, height: 14, order: 0 }, 'b/ii/icon/glyph': { kind: 'graphic', parent: 'b/ii/icon', width: 14, height: 14, background: kept, order: 0 } }) }, variants: [] });
    const rows = roundTrip(side('C/other'), side(null), { mains: (n) => ({ Img: img, Ic: ic })[n] || null }).rows.map((r) => r.at);
    ok('a glyph in a box of a swapped-in icon, kept for its colour, is filled without the scale its component gives it: only the colour differs', JSON.stringify(rows) === '["b/ii/icon/glyph.background"]', JSON.stringify(rows));
    // (and the other way, a reading that states the glyph with that scale against a side that leaves it to the component:
    // filled with the scale, no row)
    const stated = side('C/icon'); stated.anatomy['b/ii/icon/glyph'].constraints = { horizontal: 'scale', vertical: 'scale' };
    const back = roundTrip(side(null), stated, { mains: (n) => ({ Img: img, Ic: ic })[n] || null }).rows.map((r) => r.at);
    ok('…a side stating the glyph with its component\'s scale, against one leaving it unsaid, is no row', JSON.stringify(back) === '[]', JSON.stringify(back)); }
  const box = { component: 'Box', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, mark: { kind: 'graphic', parent: 'root', width: 8, height: 2, background: 'Icon/inverse', paths: [{ windingRule: 'EVENODD', data: 'M 0 0 L 8 0 L 8 2 Z' }] } }, variants: [] };
  const host = (kept) => ({ component: 'Check', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Box' }, ...(kept && { 'b/mark': { kind: 'graphic', parent: 'b', width: 8, height: 2, background: kept } }) }, variants: [] });
  ok('a vector filled from the placed component is held without its paths where the library states none (the walk records none inside an instance): only its override differs', 
    JSON.stringify(roundTrip(host('Icon/other'), host(null), { mains: (n) => (n === 'Box' ? box : null) }).rows.map((r) => r.at)) === '["b.background"]');
  // S2 I11: a part filled from the placed component, scaled or stretched with it, is the size Figma resizes it to in the
  // instance: a thumbnail of 278 stretched between insets of 56 in a bar of 412 draws its scaled image 300 wide, which
  // the walk records; filled at the component's own 278 it read as a difference the drawing does not hold
  { const thumb = { component: 'Thumb', props: {}, anatomy: { root: { kind: 'container', width: 278, height: 40 }, img: { kind: 'graphic', parent: 'root', width: 278, height: 40, constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 0, y: 0 }, shape: 'rectangle' }, edge: { kind: 'graphic', parent: 'root', width: 270, height: 40, constraints: { horizontal: 'stretch', vertical: 'scale' }, absolute: { x: 4, y: 0 }, shape: 'rectangle' } }, variants: [] };
    const host = (lib) => ({ component: 'Bar', ...(!lib && { code: { from: 'code' } }), props: {}, anatomy: { root: { kind: 'container', width: 412, height: 64 }, t: { kind: 'instance', parent: 'root', component: 'Thumb', key: 'k2', height: 40, position: 'absolute', absolute: { x: 56, y: 12, end: 56, bottom: 12 }, constraints: { horizontal: 'stretch', vertical: 'center' } }, ...(lib && { 't/img': { kind: 'graphic', parent: 't', width: 300, height: 40, shape: 'rectangle' }, 't/edge': { kind: 'graphic', parent: 't', width: 292, height: 40, shape: 'rectangle' } }) }, variants: [] });
    const rows = roundTrip(host(true), host(false), { mains: (n) => (n === 'Thumb' ? thumb : null) }).rows.map((x) => [x.at, x.library, x.drawn]);
    ok('a part filled from a placed component it scales or stretches with is sized as the instance resizes it, not at the component\'s own size', JSON.stringify(rows) === '[]');
    // (the instance stating its size: a 556 thumbnail scales its image to 556 and stretches its edge to 548; stating the
    // component's own 278, nothing moves; a component whose root lays its parts out in auto layout resizes none of its
    // flowing parts by their constraints, which Figma ignores there, only one placed absolutely. Filled as ownInPlaced
    // fills a part the library lists and the drawing leaves out: a library listing one at the size derive cuts as the
    // instance's own keeps the host whole, never filled, so the fill is asserted where it happens)
    const filled = (w, main = thumb) => { const t = { kind: 'instance', parent: 'root', component: 'Thumb', key: 'k2', width: w, height: 40 };
      const lib = { root: { kind: 'container', width: 600, height: 64 }, t, 't/img': { kind: 'graphic', parent: 't', opacity: 0.5 }, 't/edge': { kind: 'graphic', parent: 't', opacity: 0.5 } };
      const got = ownInPlaced(lib, { root: lib.root, t }, (n) => (n === 'Thumb' ? main : null), new Set(), { byPlace: true });
      return [got['t/img'] && got['t/img'].width, got['t/edge'] && got['t/edge'].width]; };
    ok('a part filled from a placed component is scaled or stretched to the size the instance states', JSON.stringify(filled(556)) === '[556,548]', filled(556));
    ok('a part filled from a placed component stated at the component\'s own size keeps its own', JSON.stringify(filled(278)) === '[278,270]', filled(278));
    const flowing = { ...thumb, anatomy: { root: { ...thumb.anatomy.root, layout: { direction: 'row' } }, img: { ...thumb.anatomy.img, absolute: undefined }, edge: { ...thumb.anatomy.edge, position: 'absolute' } } };
    ok('a component laying its parts out in auto layout resizes only a part placed absolutely by its constraints, never one in the flow',
      JSON.stringify(filled(556, flowing)) === '[278,548]', filled(556, flowing)); }
  // 2026-12-18 (S2, carbon): a part the placed component pins to both edges of its root (constraints stretch, offsets
  // 0) has no size of its own in the component; the design's walk records the number Figma lays it out at in the
  // instance (a skeleton's fill 63 by 8 in a 63 by 8 instance). A reading says a size only where this component writes
  // one, so the part it leaves unsaid is the component's own there, at the instance's size: the same, never a row;
  // a size the instance's own cannot give is still a row
  { const skel = { component: 'Skel', props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 }, fill: { kind: 'container', parent: 'root', background: 'Skeleton/bg', constraints: { horizontal: 'stretch', vertical: 'stretch' }, absolute: { x: 0, y: 0, end: 0, bottom: 0 } } }, variants: [] };
    const host = (lib, w, h, sized) => ({ component: 'Row', ...(!lib && { code: { from: 'code' } }), props: {}, anatomy: { root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'Skel', key: 'k9', width: w, height: h }, 's/fill': { kind: 'container', parent: 's', background: 'Skeleton/bg', ...(sized && { width: sized[0], height: sized[1] }) } }, variants: [] });
    const rows = (l, d) => roundTrip(l, d, { mains: (n) => (n === 'Skel' ? skel : null) }).rows.map((x) => [x.at, x.library, x.drawn]);
    ok('a part its component pins to both edges, sized by the library at the instance\'s size and left unsaid by a reading, is the component\'s own: no row',
      JSON.stringify(rows(host(true, 63, 8, [63, 8]), host(false, 63, 8))) === '[]', JSON.stringify(rows(host(true, 63, 8, [63, 8]), host(false, 63, 8))));
    ok('…at the component\'s own size too',
      JSON.stringify(rows(host(true, 160, 16, [160, 16]), host(false, 160, 16))) === '[]');
    { const icon = { component: 'Icon', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, vector: { kind: 'graphic', parent: 'root', width: 14, height: 14, background: 'Gray/100' } }, variants: [] };
      const lib = { component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, ic: { kind: 'instance', parent: 'root', component: 'Icon', key: 'k8', width: 16, height: 16 }, 'ic/vector': { kind: 'graphic', parent: 'ic', width: 14, height: 14, background: 'Icon/primary' } }, variants: [] };
      const red = { component: 'Row', code: { from: 'code' }, props: {}, anatomy: { root: { kind: 'container' }, ic: { kind: 'instance', parent: 'root', component: 'Icon', key: 'k8', width: 16, height: 16, background: 'Icon/primary' } }, variants: [] };
      const r = roundTrip(lib, red, { mains: (n) => (n === 'Icon' ? icon : null), opened: new Set() }).rows.map((x) => x.at);
      ok('a lone glyph an icon left closed has folded into the colour the reading says on the icon is not filled back from its component beside it', r.length === 0, JSON.stringify(r));
      const at = (libV, redBg, iconV) => roundTrip({ ...lib, anatomy: { ...lib.anatomy, ...libV } }, { ...red, anatomy: { ...red.anatomy, ic: { ...red.anatomy.ic, background: redBg } } }, { mains: (n) => (n === 'Icon' ? (iconV ? { ...icon, anatomy: { ...icon.anatomy, ...iconV } } : icon) : null), opened: new Set() }).rows.map((x) => x.at);
      const d = at({}, 'Icon/danger');
      ok('a lone glyph folded into the icon\'s colour still raises a row when the colour read differs', d.length > 0, JSON.stringify(d));
      const b = at({ 'ic/vector': { ...lib.anatomy['ic/vector'], border: { width: 1, color: 'Icon/primary' } } }, 'Icon/primary');
      ok('a glyph that carries its own border is not folded, so its rows stay', b.length > 0, JSON.stringify(b));
      const two = at({ 'ic/dot': { kind: 'graphic', parent: 'ic', width: 4, height: 4, background: 'Icon/primary' } }, 'Icon/primary', { dot: { kind: 'graphic', parent: 'root', width: 4, height: 4, background: 'Gray/100' } });
      ok('an icon with a second vector folds neither, so its rows stay', two.length > 0, JSON.stringify(two)); }
    ok('…but where the instance states no size, nothing gives the part one: the recorded number stays a row',
      JSON.stringify(rows(host(true, 'fill', 8, [83, 8]), host(false, 'fill', 8)).map((r) => r[0])) === '["s/fill.width"]', JSON.stringify(rows(host(true, 'fill', 8, [83, 8]), host(false, 'fill', 8))));
    ok('…but a size the instance does not give it is still a row',
      JSON.stringify(rows(host(true, 63, 8, [50, 8]), host(false, 63, 8)).map((r) => r[0])) === '["s/fill.width"]', JSON.stringify(rows(host(true, 63, 8, [50, 8]), host(false, 63, 8))));
    ok('…and a reading stating another size is still a row',
      JSON.stringify(rows(host(true, 63, 8, [63, 8]), host(false, 63, 8, [40, 8])).map((r) => r[0])) === '["s/fill.width"]'); }
  // S2 I9: a layer inside an instance the contract keeps open (derive `open`: mains did not resolve it when derived) states
  // its fill whole, so one stating none has none, as to-figma draws it (unpaintOpen): a slider's track dot whose fill the
  // design removed, read as none, was held to no fill at all, a difference
  { const dot = { component: 'Dot', props: {}, anatomy: { root: { kind: 'container', width: 4, height: 4 }, d: { kind: 'graphic', parent: 'root', width: 4, height: 4, shape: 'ellipse', background: '#0b57d0' } }, variants: [] };
    const lib = (open) => ({ component: 'Range', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Dot', key: 'k1' }, 't/d': { kind: 'graphic', parent: 't', width: 4, height: 4, shape: 'ellipse' } }, variants: [], ...(open && { open: { t: ['Dot#k1'] } }) });
    const read = (bg) => ({ component: 'Range', code: { from: 'code' }, props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Dot', key: 'k1' }, 't/d': { kind: 'graphic', parent: 't', width: 4, height: 4, shape: 'ellipse', background: bg } }, variants: [] });
    const at = (l, r) => JSON.stringify(roundTrip(l, r, { mains: (n) => (n === 'Dot' ? dot : null) }).rows.map((x) => x.at));
    ok('a layer inside an instance kept open stating no fill has none: read as none it is the same, read in its component\'s colour a difference (said on the instance, as code colours it)',
      at(lib(true), read('none')) === '[]' && at(lib(true), read('#0b57d0')) === '["t.background"]'); }
  // 2026-11-27: an icon inside a placed component (a toggletip's information icon) the design colours on its lone glyph and
  // the code on the icon itself: the glyph is not filled under the code's coloured icon from the placed component (its own
  // colour there), which would leave an extra vector beside the instance's colour; the two colours are compared as one
  const tip = { component: 'Tip', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16 }, 'info/vector': { kind: 'graphic', parent: 'info', background: 'Icon/secondary' } }, variants: [] };
  const tipHost = (on) => ({ component: 'Field', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Tip' }, 't/info': { kind: 'instance', parent: 't', component: 'Info', width: 16, height: 16, ...(on === 'instance' && { background: 'Icon/disabled' }) }, ...(on === 'glyph' && { 't/info/vector': { kind: 'graphic', parent: 't/info', background: 'Icon/disabled' } }) }, variants: [] });
  const tipRows = (code) => roundTrip(tipHost('glyph'), code, { mains: (n) => (n === 'Tip' ? tip : null), layoutUnit: true }).rows.map((r) => r.at);
  ok('an icon in a placed component coloured on its glyph (design) and on the icon (code) is one colour, no glyph filled extra; another colour differs',
    tipRows(tipHost('instance')).length === 0 && JSON.stringify(tipRows({ ...tipHost('instance'), anatomy: { ...tipHost('instance').anatomy, 't/info': { ...tipHost('instance').anatomy['t/info'], background: 'Icon/primary' } } })) === '["t/info.background"]', tipRows(tipHost('instance')));
  // 2026-12-18: a closed icon whose lone glyph the design colours, scales and strokes (a disabled button's add icon at its
  // largest size), read with the colour on the icon and no glyph: the glyph glyph() keeps for its stroke is filled on the
  // reading's side as glyph() folds it, its colour said on the icon and its box its component's, so the stroke alone is
  // the row, never the component's own colour and box beside it
  { const add = { component: 'Add', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, vector: { kind: 'graphic', parent: 'root', width: 8, height: 8, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'Gray', absolute: { x: 4, y: 4 } } }, variants: [] };
    const lib = (stroke) => ({ component: 'Btn', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Add', key: 'ka', width: 20, height: 20 }, 'i/vector': { kind: 'graphic', parent: 'i', width: 10, height: 10, background: 'Dis', ...(stroke && { border: { color: 'Dis', width: 1 } }) } }, variants: [] });
    const read = { component: 'Btn', code: { from: 'code' }, props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Add', key: 'ka', width: 20, height: 20, background: 'Dis' } }, variants: [] };
    const at = (l) => roundTrip(l, read, { mains: (n) => (n === 'Add' ? add : null), layoutUnit: true, opened: new Set() }).rows.map((r) => `${r.at} ${JSON.stringify(r.library)}|${JSON.stringify(r.drawn)}`);
    ok('a closed icon\'s stroked glyph read as a coloured icon: the stroke alone is the row, not its component\'s colour and box filled beside it',
      at(lib(false)).length === 0 && JSON.stringify(at(lib(true))) === JSON.stringify(['i/vector.border {"color":"Dis","width":1}|null']), JSON.stringify([at(lib(false)), at(lib(true))])); }
}
// 2026-11-26: a placed checkbox the design lists only by its overridden row in one variant (its label and box left out
// as its component's own) and whole in another (its tip hidden): what the first leaves out is not hidden, so the code's
// label and box there are the component's own, no difference
{
  const cb = { component: 'Cb', props: { label: { type: 'boolean', default: true, figma: 'Label', shows: ['label'] } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', color: 'C/t', order: 0 }, row: { kind: 'container', parent: 'root', order: 1 }, 'row/box': { kind: 'container', parent: 'row', background: 'C/b', order: 0 }, tip: { kind: 'container', parent: 'root', order: 2 } }, variants: [] };
  const lbl = { 'c/label': { kind: 'text', parent: 'c', color: 'C/t', order: 0 } }, box = { 'c/row/box': { kind: 'container', parent: 'c/row', background: 'C/b', order: 0 } };
  const group = (all) => ({ component: 'Group', props: { horizontal: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Cb', with: { Label: true } }, ...(all && lbl), 'c/row': { kind: 'container', parent: 'c', order: 1, modes: { m: 'x' } }, ...(all && box) },
    variants: [{ when: { horizontal: true }, add: all ? {} : { ...lbl, ...box } }] });
  const rows = (lib) => roundTrip(lib, group(true), { mains: (n) => (n === 'Cb' ? cb : null) }).rows.map((r) => r.at);
  ok('what a placed component listed by its overrides alone leaves out is its component\'s own, not hidden: drawn there, no row',
    rows(group(false)).length === 0);
  // a layer a combination listing it whole hides (the tip, at horizontal) stays hidden: drawn at the default, a row
  const tipped = group(true); tipped.anatomy['c/tip'] = { kind: 'container', parent: 'c', order: 2 }; tipped.variants[0].remove = ['c/tip'];
  ok('…while a layer a whole listing hides stays a row where the code draws it', JSON.stringify(roundTrip(group(false), tipped, { mains: (n) => (n === 'Cb' ? cb : null) }).rows.map((r) => r.at)) === '["c/tip"]');
  // (known limit: a host hiding a layer with every layer it shows overridden lists as overrides alone, and is read so)
}

// a part of a placed component one combination overrides (a field's tag content, pulled in at read-only) that the code
// draws wherever the tag is placed: where the design leaves it out, it is the tag's own there, held to that, no extra part;
// where the code draws it otherwise, that field is the row
{
  const tag = { component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: 4 } } }, variants: [] };
  const field = (ro) => ({ component: 'Field', props: { ro: { type: 'boolean', default: false, figma: 'RO' } }, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag' }, ...(ro === 'both' && { 'tag/content': { kind: 'container', parent: 'tag', order: 0, layout: { direction: 'row', gap: 4 } } }) },
    variants: [{ when: { ro: true }, ...(ro === 'both' ? { set: { 'tag/content.layout': { direction: 'row', gap: ro === 'both' ? -4 : 0 } } } : { add: { 'tag/content': { kind: 'container', parent: 'tag', order: 0, layout: { direction: 'row', gap: -4 } } } }) }] });
  const mains = (n) => (n === 'Tag' ? tag : null), at = (r) => r.rows.map((x) => x.at);
  ok('a placed part a combination overrides, drawn where the design leaves it to its component, is that component\'s own there',
    at(roundTrip(field('one'), field('both'), { mains })).length === 0, JSON.stringify(roundTrip(field('one'), field('both'), { mains }).rows));
  // (review: a pointer row on such a part has the rest the rows' design side has there, filled as that component's own,
  // never none: a tag's label pulled in at focus, read back with the tag's own words)
  { const lt = { component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] };
    const fp = (lib) => ({ component: 'Field', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag' }, ...(!lib && { 'tag/label': { kind: 'text', parent: 'tag', content: 'A' } }) },
      variants: lib ? [{ when: { state: 'focus' }, add: { 'tag/label': { kind: 'text', parent: 'tag', content: 'Hot' } } }] : [] });
    const [lr] = roundTrip(fp(true), fp(false), { mains: (n) => (n === 'Tag' ? lt : null), layoutUnit: true }).rows;
    ok('a pointer row on a part filled as its component\'s own carries that own value as its rest', lr && lr.at === 'tag/label.content' && lr.pointer === true && lr.rest === 'A', lr); }
  const off = field('both'); off.anatomy['tag/content'] = { ...off.anatomy['tag/content'], layout: { direction: 'row', gap: 8 } };
  ok('…and one the code draws otherwise there is a row of that field, never an extra part', JSON.stringify(at(roundTrip(field('one'), off, { mains }))) === '["tag/content.layout.gap"]', JSON.stringify(roundTrip(field('one'), off, { mains }).rows));
  // (a part the component has no such layer for is no component's own: still an extra part where the code draws it)
  const stray = field('both'); stray.anatomy['tag/badge'] = { kind: 'container', parent: 'tag', order: 1 };
  ok('…while a part the placed component lacks is still counted extra', JSON.stringify(at(roundTrip(field('one'), stray, { mains }))) === '["tag/badge"]', JSON.stringify(roundTrip(field('one'), stray, { mains }).rows));
}

{
  // an instance's prop at its own component's default is that prop unstated: the library states it, a reading does not
  const button = { component: 'Button', props: { size: { type: 'enum', values: ['sm', 'lg'], figmaValues: ['Sm', 'Lg'], default: 'sm', figma: 'Size' }, disabled: { type: 'boolean', default: false, figma: 'Disabled' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const holder = (w) => ({ component: 'Card', props: {}, anatomy: { root: { kind: 'container' }, action: { kind: 'instance', parent: 'root', component: 'Button', ...(w && { with: w }) } }, variants: [] });
  const mains = (n) => (n === 'Button' ? button : null);
  ok('an instance\'s prop at its component\'s default, in its code word or Figma\'s, is the same as unstated; another value is still a difference',
    roundTrip(holder({ Size: 'Sm', Disabled: 'False' }), holder(null), { mains }).rows.length === 0
    && roundTrip(holder({ Size: 'Lg' }), holder(null), { mains }).rows.length === 1
    && roundTrip(holder({ Size: 'Sm' }), holder(null)).rows.length === 1);
  const tagged = { ...button, props: { ...button.props, label: { type: 'string', default: 'New', figma: 'Label' } } };
  const iconed = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['i'] } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: {}, add: { i: { kind: 'instance', parent: 'root', component: 'Icon/house' } } }] };
  ok('a swap at the icon its component draws there is unstated; another icon is stated', roundTrip(holder({ Icon: 'house' }), holder(null), { mains: (n) => (n === 'Button' ? iconed : null) }).rows.length === 0 && roundTrip(holder({ Icon: 'x' }), holder(null), { mains: (n) => (n === 'Button' ? iconed : null) }).rows.length === 1);
  { const inert = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon' } }, anatomy: { root: { kind: 'container' }, dot: { kind: 'graphic', parent: 'root' } }, variants: [] };
    const driven = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon' } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/house', swappedBy: 'icon' } }, variants: [] };
    const m = (main) => ({ mains: (n) => (n === 'Button' ? main : null) });
    // (inside the instance: its own dot, which says nothing of a swap; an icon the design draws there, which does)
    const within = (w, part) => { const h = holder(w); h.anatomy['action/in'] = { parent: 'action', ...part }; return h; };
    ok('a swap that drives no layer its component holds draws nothing and is unstated; one a layer names is stated, and so is one where the design draws an instance inside',
      roundTrip(within({ Icon: 'x' }, { kind: 'graphic' }), within(null, { kind: 'graphic' }), m(inert)).rows.length === 0
      && roundTrip(holder({ Icon: 'x' }), holder(null), m(driven)).rows.length === 1
      && roundTrip(within({ Icon: 'x' }, { kind: 'instance', component: 'Icon/x' }), within(null, { kind: 'instance', component: 'Icon/x' }), m(inert)).rows.length === 1); }
  { // (an instance drawn inside at a layer another swap of the placed component drives, a shortcut's first icon its Icon 1's,
    // says nothing of a second swap that drives no layer: that one stays unstated)
    const two = { component: 'Button', props: { first: { type: 'instance', figma: 'Icon 1', swaps: ['in'] }, second: { type: 'instance', figma: 'Icon 2' } }, anatomy: { root: { kind: 'container' }, in: { kind: 'instance', parent: 'root', component: 'Icon/x', swappedBy: 'first' } }, variants: [] };
    const within = (w) => { const h = holder(w); h.anatomy['action/in'] = { parent: 'action', kind: 'instance', component: 'Icon/x' }; return h; };
    const m = { mains: (n) => (n === 'Button' ? two : null) };
    ok('a swap that drives no layer is unstated where the instance drawn inside is at a layer another swap drives; that other swap stays stated',
      roundTrip(within({ 'Icon 2': 'y' }), within({ 'Icon 2': 'x' }), m).rows.length === 0 && roundTrip(within({ 'Icon 1': 'y' }), within(null), m).rows.length === 1);
    // (and its key, derive's withKeys, goes with it: a reading that keys the unstated swap by the glyph drawn inside, the
    // first icon's, says no more of it than its value does; the stated swap's key stays held)
    const keyed = (w, ks) => { const h = within(w); h.anatomy.action.withKeys = ks; return h; };
    const keyRows = roundTrip(keyed({ 'Icon 1': 'x', 'Icon 2': 'y' }, { 'Icon 1': 'kx', 'Icon 2': 'ky' }), keyed({ 'Icon 1': 'x', 'Icon 2': 'x' }, { 'Icon 1': 'kx', 'Icon 2': 'kx' }), m).rows;
    ok('a swap that drives no layer is unstated by its key too (withKeys); a stated swap\'s key that differs is still a row',
      keyRows.length === 0 && roundTrip(keyed({ 'Icon 1': 'x' }, { 'Icon 1': 'kx' }), keyed({ 'Icon 1': 'x' }, { 'Icon 1': 'kz' }), m).rows.length === 1, JSON.stringify(keyRows)); }
  { // (a layer a variant adds again under the base's id, without the base's tie: the swap the base ties to it still drives it)
    const again = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon' }, big: { type: 'boolean', default: false, figma: 'Big' } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/house', swappedBy: 'icon' } }, variants: [{ when: { big: true }, add: { i: { kind: 'instance', parent: 'root', component: 'Icon/house' } } }] };
    ok('a swap tied to a base layer a variant adds again stays stated', roundTrip(holder({ Icon: 'x' }), holder(null), { mains: (n) => (n === 'Button' ? again : null) }).rows.length === 1); }
  { // (a text prop whose layer the placed component does not draw at the instance's props, a select's placeholder while it
    // holds a value: unstated; where it draws it, stated)
    const sel = { component: 'Button', props: { ph: { type: 'string', default: 'Value', figma: 'Placeholder', sets: ['ph'] }, state: { type: 'enum', values: ['rest', 'hydrate'], figmaValues: ['rest', 'hydrate'], default: 'rest', figma: 'state' } },
      anatomy: { root: { kind: 'container' }, ph: { kind: 'text', parent: 'root', content: '{ph}' } }, variants: [{ when: { state: 'hydrate' }, remove: ['ph'] }] };
    const m = { mains: (n) => (n === 'Button' ? sel : null) };
    ok('a text prop whose layer the placed component does not draw at the instance\'s props is unstated; one it draws is stated',
      roundTrip(holder({ state: 'hydrate', Placeholder: '12/25' }), holder({ state: 'hydrate' }), m).rows.length === 0 && roundTrip(holder({ state: 'rest', Placeholder: '12/25' }), holder({ state: 'rest' }), m).rows.length === 1); }
  { const pair = { component: 'Button', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] }, iconOn: { type: 'instance', figma: 'Icon (on)', swaps: ['a', 'b'] } },
      anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/full' }, b: { kind: 'instance', parent: 'root', component: 'Icon/line' } }, variants: [] };
    const m = { mains: (n) => (n === 'Button' ? pair : null) };
    ok('a swap tied to several layers is at its default where it names the icon any of them draws; another icon is stated',
      roundTrip(holder({ Icon: 'line', 'Icon (on)': 'full' }), holder(null), m).rows.length === 0 && roundTrip(holder({ Icon: 'star' }), holder(null), m).rows.length === 1
      // (but a layer said to be its own is the one it drives: the other's icon is stated)
      && roundTrip(holder({ Icon: 'full' }), holder(null), { mains: (n) => (n === 'Button' ? { ...pair, anatomy: { ...pair.anatomy, b: { ...pair.anatomy.b, swappedBy: 'icon' } } } : null) }).rows.length === 1); }
  { // (review: a layer said to be the swap's own is reached though the first layer is another prop's; a later layer is held
    // only to what it draws at these props; a library whose snapshot recorded no links unstates no swap)
    const turn = { component: 'Button', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] }, iconOn: { type: 'instance', figma: 'Icon (on)', swaps: ['a', 'b'] } },
      anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/full' }, b: { kind: 'instance', parent: 'root', component: 'Icon/line' } },
      variants: [{ when: { on: true }, set: { 'a.swappedBy': 'iconOn', 'b.swappedBy': 'icon', 'b.component': 'Icon/star' } }] };
    const m = (main) => ({ mains: (n) => (n === 'Button' ? main : null) });
    ok('a swap whose own layer is not the first is held to that layer: another icon there is stated, its own icon is not',
      roundTrip(holder({ On: 'True', Icon: 'x' }), holder({ On: 'True' }), m(turn)).rows.length === 1 && roundTrip(holder({ On: 'True', Icon: 'star' }), holder({ On: 'True' }), m(turn)).rows.length === 0);
    const late = { component: 'Button', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, icon: { type: 'instance', figma: 'Icon', swaps: ['a', 'b'] } },
      anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/line' } }, variants: [{ when: { on: true }, add: { b: { kind: 'instance', parent: 'root', component: 'Icon/full' } } }] };
    ok('a later layer not drawn at the instance\'s props says nothing of its default there', roundTrip(holder({ On: 'False', Icon: 'full' }), holder({ On: 'False' }), m(late)).rows.length === 1);
    const inert = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const old = Object.assign((n) => (n === 'Button' ? inert : null), { linked: false });
    ok('where the snapshot recorded no links, a swap with none is not taken for one driving nothing', roundTrip(holder({ Icon: 'x' }), holder(null), { mains: old }).rows.length === 1); }
  const sized = { component: 'Button', props: { size: { type: 'enum', values: ['lg', 'xs'], figmaValues: ['lg', 'xs'], default: 'lg', figma: 'Size' }, icon: { type: 'instance', figma: 'Icon', swaps: ['i'] } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/house' } }, variants: [{ when: { size: 'xs' }, set: { 'i.component': 'Icon/star' } }] };
  ok('a swap is held to the icon drawn at the instance\'s own props: house at xs, where xs draws star, is stated', roundTrip(holder({ Size: 'xs', Icon: 'house' }), holder({ Size: 'xs' }), { mains: (n) => (n === 'Button' ? sized : null) }).rows.length === 1);
  const twoSwaps = { component: 'Button', props: { size: { type: 'enum', values: ['lg', 'xs'], figmaValues: ['lg', 'xs'], default: 'lg', figma: 'Size' }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['i'] }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['i'] } },
    anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/plus', swappedBy: 'icon20' } }, variants: [{ when: { size: 'xs' }, set: { 'i.swappedBy': 'icon16' } }] };
  ok('a swap another prop drives the layer for at the instance\'s props draws nothing and is not compared; the one that drives it is', (() => { const m = { mains: (n) => (n === 'Button' ? twoSwaps : null) };
    return roundTrip(holder({ Size: 'xs', 'Icon (20)': 'x', 'Icon (16)': 'x' }), holder({ Size: 'xs', 'Icon (16)': 'x' }), m).rows.length === 0
      && roundTrip(holder({ Size: 'xs', 'Icon (16)': 'x' }), holder({ Size: 'xs', 'Icon (16)': 'house' }), m).rows.length === 1; })());
  { const box = (gap, align, orders) => ({ component: 'Bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap, align } }, ...Object.fromEntries(orders.map((o, i) => [`c${i}`, { kind: 'container', parent: 'root', order: o }])) }, variants: [] });
    ok('a gap under space-between is no value: Figma spaces the children itself', roundTrip(box(12, 'space-between', [0, 1]), box('Spacing/0', 'space-between', [0, 1])).rows.length === 0 && roundTrip(box(12, 'start', [0, 1]), box('Spacing/0', 'start', [0, 1])).rows.length === 1);
    ok('a child\'s order is its place among its siblings: ties and gaps are the same places; another place is a difference', roundTrip(box(0, 'start', [0, 0, 2]), box(0, 'start', [0, 1, 2])).rows.length === 0 && roundTrip(box(0, 'start', [1, 0]), box(0, 'start', [0, 1])).rows.length === 2);
    // 2026-12-03: a child the drawing places absolutely where the library lays it in the flow (a date input's field laid
    // over the box in code) differs by its position, one row: never its order too, nor its sibling's place after it
    { const lib = box(0, 'start', [0, 1, 2]), drawn = box(0, 'start', [0, 2, 1]);
      drawn.anatomy.c1 = { ...drawn.anatomy.c1, position: 'absolute' };
      const r = roundTrip(lib, drawn).rows.map((x) => x.at);
      ok('a child placed absolutely on one side only is its position\'s row alone: no order row of its own or its siblings\'', JSON.stringify(r) === '["c1.position"]', JSON.stringify(r)); }
    // (review 2026-12-03: placed as the flow count takes it, lone(): a child placed with no place recorded, a library's
    // placeUnrecorded, is out of the ranking too, never a row of its order against one the drawing lays in the flow)
    { const lib = box(0, 'start', [0, 1, 2]), drawn = box(0, 'start', [0, 2, 1]);
      lib.anatomy.c1 = { ...lib.anatomy.c1, placeUnrecorded: true };
      const r = roundTrip(lib, drawn).rows.map((x) => x.at);
      ok('a child whose place the library does not record is out of the ranking: no order row of its own or its siblings\'', !r.some((x) => /\.order$/.test(x)), JSON.stringify(r)); }
    // (a box whose stacking the reading could not tell, read as painted: its children's order compared in the design's
    // direction, one row for the stacking it could not read, never one per child; a wrong order still each its own)
    { const first = (orders) => { const x = box(0, 'start', orders); x.anatomy.root.layout.firstOnTop = true; return x; }, unknown = (orders) => { const x = box(0, 'start', orders); x.anatomy.root.stackUnknown = true; return x; };
      const r = roundTrip(first([0, 1, 2]), unknown([2, 1, 0])).rows, w = roundTrip(first([0, 1, 2]), unknown([1, 2, 0])).rows;
      ok('a box whose stacking the reading could not tell is one row, its children\'s order compared in the design\'s direction', r.length === 1 && !r.some((x) => /\.order$/.test(x.at)) && w.some((x) => /\.order$/.test(x.at)), JSON.stringify(r)); }
    { const L = { layoutUnit: true }, abs = (x) => { x.anatomy.c1.position = 'absolute'; return x; }, slot = (x) => { x.anatomy.root.kind = 'slot'; return x; };
      ok('a gap below 0 with fewer than two children in the flow is no value against a reading from code: there is nothing to space', roundTrip(box(-8, 'start', [0]), box(0, 'start', [0]), L).rows.length === 0
        && roundTrip(abs(box(-8, 'start', [0, 1])), abs(box(0, 'start', [0, 1])), L).rows.length === 0
        && roundTrip(box(-8, 'start', [0, 1]), box(0, 'start', [0, 1]), L).rows.length === 1
        && roundTrip(box(-8, 'start', [0]), box(0, 'start', [0])).rows.length === 1
        && roundTrip(slot(box(-8, 'start', [0])), slot(box(0, 'start', [0])), L).rows.length === 1
        && roundTrip(box(-8, 'start', [0]), box(4, 'start', [0]), L).rows.length === 1); }
    const less = box(0, 'start', [0, 1]); delete less.anatomy.c0;
    ok('a sibling one side lacks is its own row, not a shift of every place after it', roundTrip(box(0, 'start', [0, 1]), less).rows.length === 1); }
  { const placed = (rootW, cons, at) => ({ component: 'Spin', props: {}, anatomy: { root: { kind: 'container', width: rootW, layout: { direction: 'row' } }, dot: { kind: 'container', parent: 'root', order: 0, constraints: cons, absolute: at } }, variants: [] });
    const mid = { horizontal: 'center', vertical: 'center' };
    ok('a part centred in a parent that hugs has no offset to compare', roundTrip(placed('hug', mid, { x: 21, y: 4 }), placed('hug', mid, { x: 20.14, y: 4.5 })).rows.length === 0);
    // scaled with a parent that states no number: its far edges, which derive.cjs writes there and from-code reads as
    // measured, compared where both sides say them (the parent's size it is a share of); a side that says none, as derive
    // writes none where the parent is fixed, leaves the point and size alone to compare, never a row of a far edge
    { const sc = { horizontal: 'scale', vertical: 'scale' }, rows = (a, b) => roundTrip(placed('fill', sc, a), placed('fill', sc, b)).rows.map((r) => r.at).sort();
      // covers to-figma: constraint-scale
      ok('a part scaled with its parent compares its far edges where both sides say them, and only its point where one does not',
        JSON.stringify(rows({ x: 18.66, y: -36, end: -18.66, bottom: -36 }, { x: 18.66, y: -36, end: -10, bottom: -36 })) === '["dot.absolute.end"]'
        && rows({ x: 18.66, y: -36 }, { x: 18.66, y: -36, end: -18.66, bottom: -36 }).length === 0
        && JSON.stringify(rows({ x: 18.66, y: -36 }, { x: 0.13, y: -36, end: -18.66, bottom: -36 })) === '["dot.absolute.x"]');
      // (a far edge one side alone states is said, counted in notCompared, never dropped in silence)
      const said = (a, b) => roundTrip(placed('fill', sc, a), placed('fill', sc, b)).notCompared || [];
      ok('…a far edge only one side states is counted in notCompared, by part and edge; both or neither stating it, nothing',
        said({ x: 18.66, y: -36 }, { x: 18.66, y: -36, end: -18.66, bottom: -36 }).some((l) => /far edge stated on one side only.*: 2$/.test(l))
        && said({ x: 18.66, y: -36, end: -18.66 }, { x: 18.66, y: -36 }).some((l) => /: 1$/.test(l) && /far edge/.test(l))
        && !said({ x: 18.66, y: -36, end: -18.66, bottom: -36 }, { x: 18.66, y: -36, end: -18.66, bottom: -36 }).some((l) => /far edge/.test(l))
        && !said({ x: 18.66, y: -36 }, { x: 18.66, y: -36 }).some((l) => /far edge/.test(l))
        && !(roundTrip(sizedAt(56, 48, { x: 18.66, y: -36 }), sizedAt(56, 48, { x: 18.66, y: -36, end: -18.66, bottom: -36 })).notCompared || []).some((l) => /far edge/.test(l)));
      // (…where the side stating none gives it by its own numbers, a parent of a fixed size, its point and its size: nothing unstated)
      function sizedAt(w, h, at) { const c = placed(w, sc, at); c.anatomy.root.height = h; Object.assign(c.anatomy.dot, { width: 56, height: 120 }); return c; } }
    { const rows = (a, b, o = {}) => roundTrip(placed('fill', mid, a), placed('fill', mid, b), o).rows.map((r) => r.at);
      ok('a part centred in a parent that fills is compared by its centre\'s offset where both sides say both edges, and by the room about it (its parent less itself): another offset at the same room is one row, the same offset in more room another (a 24 icon in a state layer 40 tall in Figma, 44 in code)',
        JSON.stringify(rows({ x: 40, y: 4, end: 40, bottom: 4 }, { x: 40, y: 4, end: 30, bottom: 4 })) === '["dot.absolute.xFromCentre","dot.absolute.xRoom"]'
        && JSON.stringify(rows({ x: 40, y: 4, end: 40, bottom: 4 }, { x: 35, y: 4, end: 45, bottom: 4 })) === '["dot.absolute.xFromCentre"]'
        && JSON.stringify(rows({ x: 8, y: 4, end: 8, bottom: 4 }, { x: 10, y: 4, end: 10, bottom: 4 })) === '["dot.absolute.xRoom"]'
        && rows({ x: 8, y: 4, end: 8, bottom: 4 }, { x: 8.01, y: 4, end: 8, bottom: 4 }, { layoutUnit: true }).length === 0
        && rows({ x: 8, y: 4, end: 8, bottom: 4 }, { x: 8.015, y: 4, end: 8.015, bottom: 4 }, { layoutUnit: true }).length === 0); }
    { const sized = (rootW, w, at) => { const c = placed(rootW, mid, at); c.anatomy.dot.width = w; return c; };
      const rows = (a, b) => roundTrip(a, b).rows.map((r) => r.at).sort();
      ok('a centred part whose own size or whose parent\'s differs is that size\'s row alone, the room about it not a second',
        JSON.stringify(rows(sized('fill', 24, { x: 8, y: 4, end: 8, bottom: 4 }), sized('fill', 28, { x: 6, y: 4, end: 6, bottom: 4 }))) === '["dot.width"]'
        && JSON.stringify(rows(sized(40, 'S/24', { x: 8, y: 4, end: 8, bottom: 4 }), sized(44, 'S/24', { x: 10, y: 4, end: 10, bottom: 4 }))) === '["root.width"]'
        && JSON.stringify(rows(sized(40, 24, { x: 8, y: 4, end: 8, bottom: 4 }), sized(40, 24, { x: 6, y: 4, end: 9, bottom: 4 }))) === '["dot.absolute.xFromCentre"]'); }
    // (no-guess row 89: an odd room's edges, 19 and 18, are half a pixel off the middle as stated, on every side: no pixel
    // grid assumed for a design, a drawing or code)
    const odd = (a, b) => roundTrip(placed('fill', mid, a), placed('fill', mid, b)).rows.length;
    ok('centred in an odd room is half a pixel off the middle, on every side alike: 19 and 18 against 18.5 and 18.5 is a row, against 19 and 18 none',
      odd({ x: 19, y: 4, end: 18, bottom: 4 }, { x: 18.5, y: 4, end: 18.5, bottom: 4 }) === 1 && odd({ x: 19, y: 4, end: 18, bottom: 4 }, { x: 19, y: 4, end: 18, bottom: 4 }) === 0
      && odd({ x: 134, y: 4, end: 133, bottom: 4 }, { x: 133.5, y: 4, end: 133.5, bottom: 4 }) === 1 && odd({ x: 134, y: 4, end: 133, bottom: 4 }, { x: 135, y: 4, end: 132, bottom: 4 }) === 1
      && roundTrip(placed('fill', mid, { x: 18.5, y: 4, end: 18.5, bottom: 4 }), { ...placed('fill', mid, { x: 19, y: 4, end: 18, bottom: 4 }), code: { from: 'code' } }).rows.length === 1);
    // (the walk stores a layer's point and size at six decimals, the drawing is read at two: held at the two a reading keeps, a
    // point 18.6640625 drawn and read 18.66 is the same, and a centre worked out from the fine edges is the drawn one's)
    { const rows = (a, b) => roundTrip(placed(100, { horizontal: 'min', vertical: 'min' }, a), placed(100, { horizontal: 'min', vertical: 'min' }, b)).rows.map((r) => r.at);
      ok('a point or size the library holds finer than the two decimals a drawing is read at is the same read, a hundredth off it a row',
        rows({ x: 18.6640625, y: 4 }, { x: 18.66, y: 4 }).length === 0 && rows({ x: 18.6640625, y: 4 }, { x: 18.67, y: 4 }).length === 1
        && roundTrip({ ...placed(33.776800, mid, { x: 1, y: 1 }) }, { ...placed(33.78, mid, { x: 1, y: 1 }) }).rows.length === 0
        && JSON.stringify(roundTrip(placed('fill', mid, { x: 18.664, y: 4, end: 10.336, bottom: 4 }), placed('fill', mid, { x: 18.66, y: 4, end: 10.34, bottom: 4 })).rows.map((r) => r.at)) === '[]'); }
    // (a vector's rounded vertices are a set: Figma orders its network from the paths, not as the library's was; the same
    // triples at the two decimals are the same, a radius or a point off by a hundredth is a row)
    { const v = (vr) => ({ component: 'V', props: {}, variants: [], anatomy: { root: { kind: 'container' }, p: { kind: 'graphic', parent: 'root', width: 9, height: 9, radius: 'mixed', vertexRadii: vr, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 9 0 L 9 9 Z' }] } } });
      ok('a vector\'s vertex radii in another order are the same, six decimals read at two too; a radius or a point a hundredth off is one row',
        roundTrip(v([[0, 0, 2], [9, 0, 3.001], [9, 9.0049, 4]]), v([[9, 9, 4], [0, 0, 2], [9, 0, 3]])).rows.length === 0
        && roundTrip(v([[0, 0, 2], [9, 0, 3]]), v([[9, 0, 3.01], [0, 0, 2]])).rows.length === 1
        && roundTrip(v([[0, 0, 2], [9, 0, 3]]), v([[9, 0, 3], [0, 0.01, 2]])).rows.length === 1
        && roundTrip(v([[0, 0, 2], [9, 0, 3]]), v([[9, 0, 3]])).rows.length === 1); }
    ok('a part centred in a parent of fixed size is one row where it moves, its far edge following from the sizes (not a second)', roundTrip(placed(100, mid, { x: 40, y: 4, end: 40, bottom: 4 }), placed(100, mid, { x: 30, y: 4, end: 50, bottom: 4 })).rows.length === 1);
    ok('a part centred in a parent of fixed size, or one that fills, keeps its offset', roundTrip(placed(100, mid, { x: 40, y: 4 }), placed(100, mid, { x: 30, y: 4 })).rows.length === 1 && roundTrip(placed('fill', mid, { x: 10, y: 4 }), placed('fill', mid, { x: 60, y: 4 })).rows.length === 1);
    const foot = { horizontal: 'min', vertical: 'max' };
    ok('a part pinned to the bottom is compared by its bottom, not the y its parent\'s height gives', roundTrip(placed('hug', foot, { x: 0, y: 300, bottom: 0 }), placed('hug', foot, { x: 0, y: 280, bottom: 0 })).rows.length === 0 && roundTrip(placed('hug', foot, { x: 0, y: 300, bottom: 0 }), placed('hug', foot, { x: 0, y: 300, bottom: 8 })).rows.length === 1);
    ok('an axis pinned differently is one constraints row, its offsets not repeated', roundTrip(placed('hug', foot, { x: 0, y: 300, bottom: 0 }), placed('hug', { horizontal: 'min', vertical: 'min' }, { x: 0, y: 0 })).rows.length === 1); }
  { const sw = (by) => ({ component: 'B', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/x', ...(by && { swappedBy: by }) } }, variants: [] });
    ok('which swap drives a layer is the design\'s own tie, no value code reads back', roundTrip(sw('i16'), sw(null)).rows.length === 0 && roundTrip(sw('i16'), sw('i20')).rows.length === 1); }
  ok('a text at its default is unstated only as written: NEW is not the default New', roundTrip(holder({ Label: 'NEW' }), holder(null), { mains: (n) => (n === 'Button' ? tagged : null) }).rows.length === 1 && roundTrip(holder({ Label: 'New' }), holder(null), { mains: (n) => (n === 'Button' ? tagged : null) }).rows.length === 0);
}

{
  // a root that fills its room is that room's width (a ruling): 320 fixed is a fill read in a room 320 wide, not one 724 wide
  const c = (root) => ({ component: 'X', props: {}, anatomy: { root }, variants: [] });
  ok('a root filling a room as wide as the library\'s fixed width comes back the same; a wider room is a difference',
    roundTrip(c({ width: 320, height: 'hug' }), c({ width: 'fill', height: 'hug', canvas: { width: 320 } })).rows.length === 0
    && roundTrip(c({ width: 320, height: 'hug' }), c({ width: 'fill', height: 'hug', canvas: { width: 724 } })).rows.length === 1);
  ok('a root in per cent of its room is, in Figma, as wide as it came to there',
    roundTrip(c({ width: 160, height: 'hug' }), c({ width: '50%', height: 'hug', canvas: { width: 160 } })).rows.length === 0
    && roundTrip(c({ width: 160, height: 'hug' }), c({ width: '50%', height: 'hug', canvas: { width: 362 } })).rows.length === 1);
}

{
  // a line's stroke alignment shows nowhere (Figma draws a line's stroke however aligned; code draws one edge): not
  // compared; a box's is
  const c = (part, align) => ({ component: 'L', props: {}, anatomy: { root: { kind: 'container' }, d: { kind: 'graphic', parent: 'root', ...part, border: { color: 'C/s', width: 'S/1', ...(align && { align }) } } }, variants: [] });
  ok('a line\'s stroke alignment is not compared; a box\'s is',
    roundTrip(c({ width: 0, height: 'fill' }, 'center'), c({ width: 0, height: 'fill' })).rows.length === 0
    && roundTrip(c({ width: 'fill', height: 0 }), c({ width: 'fill', height: 0 }, 'center')).rows.length === 0
    && roundTrip(c({ width: 10, height: 10 }, 'center'), c({ width: 10, height: 10 })).rows.length === 1);
  // (S2 F25) an open path's stroke alignment shows nowhere either: Figma strokes it centred whatever it records
  // (figma-fact:open-path-stroke-centred), code's SVG stroke so; a closed path's is compared
  const open = [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], shut = [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 Z' }];
  // covers to-figma: vector-shape
  ok('an open path\'s stroke alignment is not compared; a closed path\'s is',
    roundTrip(c({ width: 20, height: 4, paths: open }, 'outside'), c({ width: 20, height: 4, paths: open }, 'center')).rows.length === 0
    && roundTrip(c({ width: 20, height: 4, paths: open }), c({ width: 20, height: 4, paths: open }, 'center')).rows.length === 0
    && roundTrip(c({ width: 10, height: 10, paths: shut }, 'outside'), c({ width: 10, height: 10, paths: shut }, 'center')).rows.length === 1
    && roundTrip(c({ width: 20, height: 4, paths: [...open, ...shut] }, 'outside'), c({ width: 20, height: 4, paths: [...open, ...shut] }, 'center')).rows.length === 1);
  // an outside or centre stroke is out of the layout whatever the frame says (Figma lays it out as an outline): its
  // inLayout is not compared; an inside stroke's is
  const s = (align, inLayout) => ({ component: 'S', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, border: { color: 'C/s', width: 'S/1', align, ...(inLayout && { inLayout }) } } }, variants: [] });
  ok('an outside or centre stroke\'s inLayout is not compared; an inside stroke\'s is',
    roundTrip(s('outside', true), s('outside')).rows.length === 0 && roundTrip(s('center', true), s('center')).rows.length === 0
    && roundTrip(s('inside', true), s('inside')).rows.length === 1);
}

{
  // a space at either end of a text shows in neither (HTML collapses it); one inside the words does
  const t = (content) => ({ component: 'T', props: {}, anatomy: { root: { kind: 'container' }, l: { kind: 'text', parent: 'root', content } }, variants: [] });
  ok('a text\'s end spaces are not compared; its inner words are',
    roundTrip(t('Check your inbox. '), t('Check your inbox.')).rows.length === 0 && roundTrip(t('Check  your'), t('Check your')).rows.length === 1);
}

{ const { arcs } = await import('./to-figma.mjs');
  const a = (start, end) => arcs({ p: { arc: { start, end, inner: 0.75 } } }).p.arc;
  ok('an arc is compared by where it starts on the turn and how far it sweeps',
    JSON.stringify(a(270, 0)) === JSON.stringify(a(270, 360)) && JSON.stringify(a(-90, 0)) === JSON.stringify(a(270, 360)) && a(0, 360).end === 360 && a(0, 0).end === 360 && a(270, 90).end === 450); }
{ const { dashes } = await import('./to-figma.mjs');
  ok('a dash is compared as dashed or not: the design\'s pattern and code\'s dashed outline are one',
    JSON.stringify(dashes({ a: { border: { dash: [2, 2] } } })) === JSON.stringify(dashes({ a: { border: { dash: 'dashed' } } })) && !dashes({ a: { border: { color: 'x' } } }).a.border.dash);
  ok('a dash\'s cap goes with its pattern: a square-capped dash and code\'s dashed outline are one, a cap on a solid stroke stays',
    JSON.stringify(dashes({ a: { border: { dash: [1, 1], cap: 'square' } } })) === JSON.stringify(dashes({ a: { border: { dash: 'dashed' } } })) && dashes({ a: { border: { cap: 'round' } } }).a.border.cap === 'round'); }
{ const byKey = { k1: 'Graphic/gold cup', k2: 'Button', k3: 'Icons/Icon/arrow' };
  const walk = { children: [{ instanceOf: 'gold cup', instanceOfKey: 'k1' }, { instanceOf: 'Button / Size=md', instanceOfKey: 'k2' }, { instanceOf: 'gold cup', instanceOfKey: 'other' }, { instanceOf: 'Close', instanceOfKey: 'k1' }, { instanceOf: 'Icon/arrow', instanceOfKey: 'k3' }] };
  namedByKey(walk, { names: byKey, placedOnly: new Set() });
  ok('a remote main the walk names bare is named back by its key, as the library names it with its folder; another key, or another name, stays',
    JSON.stringify(walk.children.map((x) => x.instanceOf)) === JSON.stringify(['Graphic/gold cup', 'Button / Size=md', 'gold cup', 'Close', 'Icons/Icon/arrow'])); }
{ // a component hidden from publishing is placed from its own drawing in the scratch file, under that file's key: keyed
  // back to the library's one component of that name; a published one under another key, or a hidden name two keys
  // hold, stays as walked
  const byKey = { kl: '_Label', kb: 'Button', kd1: '_Dot', kd2: '_Dot' };
  const walk = { children: [{ instanceOf: '_Label / Required=True', instanceOfKey: 'scratch1', children: [{ instanceOf: '_Label', instanceOfKey: 'scratch2' }] }, { instanceOf: 'Button / Size=md', instanceOfKey: 'scratch3' }, { instanceOf: '_Dot', instanceOfKey: 'scratch4' }, { instanceOf: '_Label', instanceOfKey: 'kl' }] };
  namedByKey(walk, { names: byKey, placedOnly: new Set() });
  ok('a stand-in drawn in the scratch file for a component hidden from publishing is held under the library\'s key; a published name, or a hidden one two keys hold, keeps its own',
    JSON.stringify([walk.children[0].instanceOfKey, walk.children[0].children[0].instanceOfKey, ...walk.children.slice(1).map((x) => x.instanceOfKey)]) === JSON.stringify(['kl', 'kl', 'scratch3', 'scratch4', 'kl'])); }
{ // a hidden component in a folder (the library's name holds the folder, the walk names the stand-in bare), and one in
  // a hidden folder: keyed back and named back by the key; a hidden name inside another library's instance is that
  // component's own part, never keyed
  const byKey = { kp: 'Drawer/_Panel', kc: 'App bars/.Building Blocks/Content', kl: '_Label' };
  const walk = { children: [{ instanceOf: '_Panel / Size=md', instanceOfKey: 's1' }, { instanceOf: 'Content', instanceOfKey: 's2' }, { instanceOf: 'Elsewhere', instanceOfKey: 'other-library', children: [{ instanceOf: '_Label', instanceOfKey: 'theirs' }, { children: [{ instanceOf: '_Panel', instanceOfKey: 'theirs2' }] }] }] };
  namedByKey(walk, { names: byKey, placedOnly: new Set() });
  const [a, b, c] = walk.children;
  ok('a stand-in for a hidden component in a folder, or in a hidden folder, is keyed and named back by the library\'s key',
    a.instanceOfKey === 'kp' && a.instanceOf === 'Drawer/_Panel / Size=md' && b.instanceOfKey === 'kc' && b.instanceOf === 'App bars/.Building Blocks/Content', JSON.stringify(walk));
  ok('inside another library\'s instance, at any depth, a hidden name is that component\'s own part: never keyed back',
    c.children[0].instanceOfKey === 'theirs' && c.children[1].children[0].instanceOfKey === 'theirs2', JSON.stringify(walk)); }
{ // the drawing's own stand-in for a published component (its import failed: placed from its page here, under this
  // file's key) is no other library's: a hidden stand-in inside it is still keyed back; the published one keeps its key
  const byKey = { kb: 'Buttons/Button', kl: '_Label' };
  const walk = { children: [{ instanceOf: 'Button / Size=md', instanceOfKey: 'scratchB', children: [{ children: [{ instanceOf: '_Label', instanceOfKey: 'scratchL' }] }] }] };
  namedByKey(walk, { names: byKey, placedOnly: new Set() });
  const [own] = walk.children;
  ok('inside the drawing\'s own stand-in for a published component, a hidden stand-in is keyed back; the published one keeps the key it was drawn under',
    own.instanceOfKey === 'scratchB' && own.children[0].children[0].instanceOfKey === 'kl', JSON.stringify(walk)); }
{ // a `.` stand-in the walk names after its page (Label/.Label): keyed back, and named as the library names it, its
  // variant kept
  const byKey = { kd: '.Label' };
  const walk = { children: [{ instanceOf: 'Label/.Label / Size=sm', instanceOfKey: 'scratch' }] };
  namedByKey(walk, { names: byKey, placedOnly: new Set() });
  ok('a stand-in walked after its page (Label/.Label) is keyed back and named as the library names it, its variant kept',
    walk.children[0].instanceOfKey === 'kd' && walk.children[0].instanceOf === '.Label / Size=sm', JSON.stringify(walk)); }
{ // a published stand-in whose name two specs hold is no one spec's stand-in, so what is below it is another library's
  const walk = { children: [{ instanceOf: 'Button', instanceOfKey: 'scratch', children: [{ instanceOf: '_Label', instanceOfKey: 'scratch2' }] }] };
  namedByKey(walk, { names: { kl: '_Label', kb1: 'Web/Button', kb2: 'Mobile/Button' }, placedOnly: new Set() });
  ok('a stand-in of a published name two specs hold is not this library\'s: nothing below it is keyed back',
    walk.children[0].instanceOfKey === 'scratch' && walk.children[0].children[0].instanceOfKey === 'scratch2', JSON.stringify(walk)); }
{ // ours or another library's by key alone: a main held only by placement is another library's even where its name is
  // a spec's (two libraries' Dialog), and below it nothing is keyed back; its placed name takes no part in finding a
  // stand-in (a placed _Week beside the spec's _Week leaves the spec's the one)
  const keyed = { names: { kd: 'Dialog', kw: '_Week', 'their-dialog': 'Dialog', 'their-week': '_Week' }, placedOnly: new Set(['their-dialog', 'their-week']) };
  const walk = { children: [{ instanceOf: 'Dialog', instanceOfKey: 'their-dialog', children: [{ instanceOf: '_Week', instanceOfKey: 'x1' }] }, { instanceOf: 'Dialog', instanceOfKey: 'kd', children: [{ instanceOf: '_Week', instanceOfKey: 'x2' }] }, { instanceOf: '_Week', instanceOfKey: 'x3' }] };
  namedByKey(walk, keyed);
  const [theirs, ours, top] = walk.children;
  ok('a placement-only main named like a spec is another library\'s: nothing below it is keyed back; below the spec\'s own, and at the top, a stand-in is',
    theirs.children[0].instanceOfKey === 'x1' && ours.children[0].instanceOfKey === 'kw' && top.instanceOfKey === 'kw', JSON.stringify(walk));
  let refused = null; try { namedByKey({}, { kd: 'Dialog' }); } catch (e) { refused = e.message; }
  ok('namedByKey refuses names by key without their placement-only keys: losing them is an error, never a guess', /keyedNames' \{ names, placedOnly \}/.test(refused || ''), refused); }
{ // named once, never twice: a stand-in whose library name ends in the walk's and holds ` / ` of its own (Forms/_Label /
  // Default for _Label / Default), and one the walk already names as the library does (_Dot), each take the library's
  // name with the variant kept, never the folder doubled nor the name cut at its own ` / `
  const walk = { children: [{ instanceOf: '_Label / Default / Size=sm', instanceOfKey: 's1' }, { instanceOf: '_Dot / On=true', instanceOfKey: 's2' }] };
  namedByKey(walk, { names: { kl: 'Forms/_Label / Default', kd: '_Dot' }, placedOnly: new Set() });
  ok('a stand-in is named as the library names it exactly once: a folder taken once, a name holding ` / ` kept whole, a name the walk already gives kept',
    walk.children[0].instanceOf === 'Forms/_Label / Default / Size=sm' && walk.children[0].instanceOfKey === 'kl' && walk.children[1].instanceOf === '_Dot / On=true' && walk.children[1].instanceOfKey === 'kd', JSON.stringify(walk)); }
{ // a hidden name holding ` / ` of its own: the instance's component is cut at its variant, never at its first ` / `
  const walk = { children: [{ instanceOf: '_Label / Default / Required=True', instanceOfKey: 'scratch' }] };
  namedByKey(walk, { names: { ka: '_Label', kb: '_Label / Default' }, placedOnly: new Set() });
  ok('a stand-in of a hidden name holding ` / ` (_Label / Default) is keyed back to that spec, not to the one its first part names',
    walk.children[0].instanceOfKey === 'kb' && walk.children[0].instanceOf === '_Label / Default / Required=True', JSON.stringify(walk)); }
{ // a placement-only main of a spec's name, with no placed name clashing a stand-in's: still another library's
  const walk = { children: [{ instanceOf: 'Dialog', instanceOfKey: 'their-dialog', children: [{ instanceOf: '_Week', instanceOfKey: 'x1' }] }] };
  namedByKey(walk, { names: { kd: 'Dialog', kw: '_Week', 'their-dialog': 'Dialog' }, placedOnly: new Set(['their-dialog']) });
  ok('a placement-only main named like a spec, no name clashing, is another library\'s: nothing below it is keyed back',
    walk.children[0].children[0].instanceOfKey === 'x1', JSON.stringify(walk)); }
{ // a main held only as one a spec places (keyedNames' placedOnly), with no spec of its name, is another library's
  // for what is below it; one a spec of its own holds is this library's
  const os = await import('node:os'); const fsm = await import('node:fs'); const pth = await import('node:path');
  const dir = fsm.mkdtempSync(pth.join(os.tmpdir(), 'keyed-placed-'));
  for (const [f, spec] of [['label', { name: '_Label', key: 'kl' }], ['card', { name: 'Card', key: 'kc', default: { children: [{ type: 'INSTANCE', instanceOf: 'Their chip / Size=sm', instanceOfKey: 'kx' }] } }]]) { fsm.mkdirSync(pth.join(dir, f)); fsm.writeFileSync(pth.join(dir, f, 'figma.json'), JSON.stringify(spec)); }
  const keyed = keyedNames(dir); fsm.rmSync(dir, { recursive: true });
  const walk = { children: [{ instanceOf: 'Their chip / Size=sm', instanceOfKey: 'kx', children: [{ instanceOf: '_Label', instanceOfKey: 'theirs' }] }, { instanceOf: 'Card', instanceOfKey: 'kc', children: [{ instanceOf: '_Label', instanceOfKey: 'scratch' }] }] };
  namedByKey(walk, keyed);
  ok('keyedNames keeps the keys held only as a placed main apart; below such a main nothing is keyed back, below a spec\'s own it is',
    keyed.placedOnly.has('kx') && !keyed.placedOnly.has('kc') && Object.keys(keyed.names).length === 3
    && walk.children[0].children[0].instanceOfKey === 'theirs' && walk.children[1].children[0].instanceOfKey === 'kl', JSON.stringify(walk)); }
{ // only a swap's value is a component to look up: a placed slot item's words and variant values are not, where its
  // main is the library's; an instance whose main the library does not hold keeps every word, drawn by name
  const item = { component: '_Menu item', figma: { key: 'km' }, props: { label: { type: 'text', figma: 'Label' }, state: { type: 'variant', figma: 'State' }, checked: { type: 'boolean', figma: 'Checked' }, icon: { type: 'instance', figma: 'Icon#12:3' } }, anatomy: {}, variants: [] };
  const mains = (await import('./derive.cjs')).default.byComponentName([item]);
  const p = { variants: [{ anatomy: { root: { kind: 'container' }, slot: { kind: 'slot', parent: 'root' }, item: { kind: 'instance', parent: 'slot', component: '_Menu item', key: 'km', with: { Label: 'Caption', State: 'Rest', Checked: 'False', Icon: 'user-round' } }, other: { kind: 'instance', parent: 'root', component: 'Elsewhere', with: { Size: '16' } } } }] };
  ok('a slot item\'s text and variant values are not looked up as swaps; its swap\'s value is, and an unheld main\'s every word',
    JSON.stringify(needs(p, undefined, mains).swaps) === JSON.stringify(['user-round', '16']), needs(p, undefined, mains).swaps); }
{ const os = await import('node:os'); const fsm = await import('node:fs'); const pth = await import('node:path');
  const dir = fsm.mkdtempSync(pth.join(os.tmpdir(), 'keyed-')); fsm.mkdirSync(pth.join(dir, 'button'));
  fsm.writeFileSync(pth.join(dir, 'button', 'figma.json'), JSON.stringify({ name: 'Button', key: 'kb', default: { children: [{ type: 'INSTANCE', instanceOf: 'Icon/x / Size=16', instanceOfKey: 'ki' }] } }));
  const k = keyedNames(dir); fsm.rmSync(dir, { recursive: true });
  ok('the library\'s components by key, and each main its specs place (an icon), named as the library names it', k.names.kb === 'Button' && k.names.ki === 'Icon/x' && k.placedOnly.has('ki') && !k.placedOnly.has('kb')); }
{ // an input's label overridden, its field its own: trimmed, so the field is not hidden; the same with the field's
  // own look listed too: kept whole, so a layer it does not list is hidden
  const field = { component: 'Field', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', color: 'A' }, input: { kind: 'container', parent: 'root', background: 'B' } }, variants: [] };
  const mains = (n) => (n === 'Field' ? field : null);
  const trimmed = { root: { kind: 'container' }, f: { kind: 'instance', parent: 'root', component: 'Field' }, 'f/label': { kind: 'text', parent: 'f', color: 'Z' } };
  const whole = { ...trimmed, 'f/input': { kind: 'container', parent: 'f', background: 'B' } };
  ok('an instance\'s insides are kept whole only where they list a layer that is its component\'s own', keptWhole(trimmed, mains).length === 0 && JSON.stringify(keptWhole(whole, mains)) === '["f"]'); }
{ // a part the library keeps inside a placed instance (an override there: a flush header's padding) that the reading
  // does not hold, as a reading keeps none equal to its component's: compared as that component's own, field by field
  const head = { component: 'Head', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: { start: 16 } } } }, variants: [] };
  const item = { component: 'Item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } },
    head: { kind: 'instance', parent: 'root', component: 'Head', order: 0, width: 'fill' },
    box: { kind: 'container', parent: 'root', order: 1 }, 'box/dot': { kind: 'graphic', parent: 'box', order: 0, width: 4, absolute: { x: 2, y: 2 }, constraints: { horizontal: 'min', vertical: 'min' } } }, variants: [] };
  const mains = (n) => ({ Head: head, Item: item }[n] || null);
  const host = (insides) => ({ contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Item', order: 0 }, ...insides }, variants: [] });
  const lib = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, width: 'fill', layout: { direction: 'row', padding: { start: 0 } } },
    'i/box': { kind: 'container', parent: 'i', order: 1 }, 'i/box/dot': { kind: 'graphic', parent: 'i/box', order: 0, width: 6 } });
  const rows = roundTrip(lib, host({}), { mains }).rows.map((r) => r.at).sort();
  ok('a part kept inside a placed instance that a reading leaves to its component is compared as that component\'s own, field by field, never the whole part missing; no place inside a box with no auto layout',
    JSON.stringify(rows) === '["i/box/dot.width","i/head.layout"]');
  const other = host({ 'i/head': { kind: 'graphic', parent: 'i', order: 0 } });
  ok('one its component draws as another kind stays missing', roundTrip(other, host({}), { mains }).rows.some((r) => r.at === 'i/head' && r.drawn == null));
  // a nested instance both sides hold, whose look the reading leaves unsaid (it says an instance's styling only where
  // this component writes it): that field is the placed component's own record of it, compared as that, in an instance
  // kept whole too; one the library overrides stays a row
  const itemR = { ...item, anatomy: { ...item.anatomy, head: { ...item.anatomy.head, radius: 3 } } }, mainsR = (n) => ({ Head: head, Item: itemR }[n] || null);
  const said = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, width: 'fill', radius: 3 }, 'i/box': { kind: 'container', parent: 'i', order: 1 } });
  const read = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, width: 'fill' }, 'i/box': { kind: 'container', parent: 'i', order: 1 } });
  ok('a nested instance\'s look a reading leaves unsaid is its placed component\'s own record of it; an override of it stays a row',
    !roundTrip(said, read, { mains: mainsR }).rows.some((r) => /head\.radius/.test(r.at)) && roundTrip(said, read, { mains }).rows.some((r) => r.at === 'i/head.radius'));
  // an instance the library keeps whole (it lists a layer equal to its component's, i/box, so dot is hidden there): the
  // reading keeps it whole too, so a part it lacks there is one code did not draw
  const kept = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, width: 'fill', layout: { direction: 'row', padding: { start: 0 } } }, 'i/box': { kind: 'container', parent: 'i', order: 1 } });
  ok('a part inside an instance the library keeps whole stays missing', roundTrip(kept, host({}), { mains }).rows.some((r) => r.at === 'i/head' && r.drawn == null));
  // nested: Item restyles its Head's label; the outermost instance that holds the part says its own there
  const head2 = { component: 'Head', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, color: 'A' } }, variants: [] };
  const item2 = { component: 'Item', props: { size: { type: 'enum', values: ['large', 'small'], default: 'large', figmaValues: ['Large', 'Small'], figma: 'Size' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, head: { kind: 'instance', parent: 'root', component: 'Head', order: 0 }, 'head/label': { kind: 'text', parent: 'head', order: 0, color: 'B' },
      box: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'row' } }, 'box/dot': { kind: 'graphic', parent: 'box', order: 0, width: 4 } },
    variants: [{ when: { size: 'small' }, set: { 'box/dot.width': 2 } }] };
  const mains2 = (n) => ({ Head: head2, Item: item2 }[n] || null);
  const nested = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0 }, 'i/head/label': { kind: 'text', parent: 'i/head', order: 0, color: 'C' } });
  ok('a part inside a nested instance is held to the outermost override of it (Item\'s label colour), not the inner component\'s own',
    JSON.stringify(roundTrip(nested, host({}), { mains: mains2 }).rows.map((r) => [r.at, r.library, r.drawn])) === '[["i/head/label.color","C","B"]]');
  // the instance's own props pick the variant its component draws there
  const sized = (x) => ({ ...x, anatomy: { ...x.anatomy, i: { ...x.anatomy.i, with: { Size: 'Small' } } } });
  const small = sized(host({ 'i/box': { kind: 'container', parent: 'i', order: 1, layout: { direction: 'row' } }, 'i/box/dot': { kind: 'graphic', parent: 'i/box', order: 0, width: 6 } }));
  ok('the component\'s own is taken at the instance\'s props (its Size picks the variant)',
    JSON.stringify(roundTrip(small, sized(host({})), { mains: mains2 }).rows.map((r) => [r.at, r.library, r.drawn])) === '[["i/box/dot.width",6,2]]');
  // kept whole in one variant only (open adds i/box, equal to its component's, so dot is hidden there): whole over the
  // whole contract, as the reading's wholeIn is, so no combination fills the part
  const one = { ...host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, width: 'fill', layout: { direction: 'row', padding: { start: 0 } } } }),
    props: { open: { type: 'boolean', default: false, axis: true, figma: 'Open' } }, variants: [{ when: { open: true }, add: { 'i/box': { kind: 'container', parent: 'i', order: 1 } } }] };
  const bare = { ...host({}), props: one.props };
  ok('a host kept whole in one variant is kept whole in every combination: nothing filled in it',
    roundTrip(one, bare, { mains }).rows.filter((r) => r.at === 'i/head' && r.drawn == null).reduce((t, r) => t + r.in, 0) === 2);
  // the reading keeps a host whole in every combination once the design does in any. Where a combination lists nothing
  // inside it (closed) the reading's parts there are that component's own, no difference (box); but not a layer the
  // design hides in another (dot, at open): one listing nothing may hide it by visibility alone, which the snapshot
  // never records, so a dot drawn at closed stays a difference too, as it is at open
  const pane = { component: 'Pane', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0 }, 'box/dot': { kind: 'graphic', parent: 'box', order: 0, width: 4 } }, variants: [] };
  const paneOf = (n) => (n === 'Pane' ? pane : null);
  const holder = (insides, props = {}) => ({ contract: 1, component: 'Holder', props, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Pane', order: 0 }, ...insides }, variants: [] });
  const openP = { open: { type: 'boolean', default: false, axis: true, figma: 'Open' } };
  const plain = { ...holder({}, openP), variants: [{ when: { open: true }, add: { 'i/box': { kind: 'container', parent: 'i', order: 0 } } }] };
  const readWhole = holder({ 'i/box': { kind: 'container', parent: 'i', order: 0 }, 'i/box/dot': { kind: 'graphic', parent: 'i/box', order: 0, width: 4 } }, openP);
  ok('a part the reading keeps in a host a combination lists nothing inside is its component\'s own; still a difference where the combination hides it',
    JSON.stringify(roundTrip(plain, readWhole, { mains: paneOf }).rows.map((r) => [r.at, r.library, r.in])) === '[["i/box/dot",null,2]]');
  // the reviewer's shape: open hides dot by visibility alone (lists nothing, as closed does), big lists box (Pane's own) beside the
  // hidden dot; code drawing dot at open is a difference, never filled away
  const bigP = { open: openP.open, big: { type: 'boolean', default: false, axis: true, figma: 'Big' } };
  const vis = { ...holder({}, bigP), variants: [{ when: { big: true }, add: { 'i/box': { kind: 'container', parent: 'i', order: 0 } } }] };
  const dotAtOpen = { ...holder({}, bigP), variants: [{ when: { open: true }, add: { 'i/box': { kind: 'container', parent: 'i', order: 0 }, 'i/box/dot': { kind: 'graphic', parent: 'i/box', order: 0, width: 4 } } },
    { when: { big: true }, add: { 'i/box': { kind: 'container', parent: 'i', order: 0 } } }] };
  ok('a layer the design hides in one combination is never filled where another lists nothing: drawn there it stays a difference',
    roundTrip(vis, dotAtOpen, { mains: paneOf }).rows.filter((r) => r.at === 'i/box/dot' && r.library == null).reduce((t, r) => t + r.in, 0) === 2);
  // a combination that hides a layer and lists only overrides beside it (open: box at 10 where Pane's is 8, dot hidden)
  // reads like one that left equal parts out; it lists insides, so nothing is filled there, and the hidden dot drawn
  // stays a difference (here in every combination: the others list insides too)
  const pane8 = { ...pane, anatomy: { ...pane.anatomy, box: { ...pane.anatomy.box, width: 8 }, tag: { kind: 'text', parent: 'root', order: 1, content: 'T' } } };
  const big = { open: openP.open, big: { type: 'boolean', default: false, axis: true, figma: 'Big' } };
  const hides = { ...holder({ 'i/box': { kind: 'container', parent: 'i', order: 0, width: 12 } }, big), variants: [
    { when: { open: true }, set: { 'i/box.width': 10 } },
    { when: { big: true }, add: { 'i/tag': { kind: 'text', parent: 'i', order: 1, content: 'T' } } }] };
  const drawsAll = holder({ 'i/box': { kind: 'container', parent: 'i', order: 0, width: 12 }, 'i/box/dot': { kind: 'graphic', parent: 'i/box', order: 0, width: 4 }, 'i/tag': { kind: 'text', parent: 'i', order: 1, content: 'T' } }, big);
  ok('a combination hiding a layer beside overrides only is not taken to hide nothing: the hidden layer drawn stays a difference',
    roundTrip(hides, drawsAll, { mains: (n) => (n === 'Pane' ? pane8 : null) }).rows.filter((r) => r.at === 'i/box/dot' && r.library == null).reduce((t, r) => t + r.in, 0) === 4);
  // an inner instance placed at props other than its defaults (Item places its Head small): a part inside it that no
  // outer instance holds is that inner component's own at those props
  const head3 = { component: 'Head', props: { size: { type: 'enum', values: ['large', 'small'], default: 'large', figmaValues: ['Large', 'Small'], figma: 'Size' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, color: 'A' } }, variants: [{ when: { size: 'small' }, set: { 'label.color': 'S' } }] };
  const item3 = { component: 'Item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, head: { kind: 'instance', parent: 'root', component: 'Head', order: 0, with: { Size: 'Small' } } }, variants: [] };
  const mains3 = (n) => ({ Head: head3, Item: item3 }[n] || null);
  const inner = host({ 'i/head': { kind: 'instance', parent: 'i', component: 'Head', order: 0, with: { Size: 'Small' } }, 'i/head/label': { kind: 'text', parent: 'i/head', order: 0, color: 'C' } });
  ok('a part inside an inner instance placed at other props is held to that component\'s own at those props',
    JSON.stringify(roundTrip(inner, host({}), { mains: mains3 }).rows.map((r) => [r.at, r.library, r.drawn])) === '[["i/head/label.color","C","S"]]'); }
{ // 2026-11-22: the live walk records the size of a text with no style (0.82.0 on), an older snapshot does not: the same
  // library must not read as changed against one, and only against one is anything of the live read left out. Which it
  // is, the stored figma.json says by what it records, never the contract's text (which drops a text equal to its
  // component's own, says nothing of a face with no weight, and may name a prop textCase)
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { derive } = req('./derive.cjs'), { compact } = req('../snapshot/spec.cjs');
  const { walkedAs } = await import('./to-figma.mjs');
  const { knownOf } = await import('./geometry.mjs');
  // (which fields the stored snapshot records, by the store's one version gate: here, a release other than the walk's)
  // (as stored: through JSON, so a field set undefined is none)
  const kn = (snap, ...more) => knownOf({}, Object.fromEntries([snap, ...more].map((x, i) => [`c${i}`, compact(JSON.parse(JSON.stringify(x)))])), "9.9.9");
  const j = JSON.stringify;
  const one = (name, children, props = {}) => ({ name, props, variants: [{ name, type: 'COMPONENT', layout: 'VERTICAL', children }] });
  const text = (x) => ({ name: 'L', type: 'TEXT', text: 'Hi', textStyle: 'literal', lineHeight: '20', ...x });
  const sizes = (fontStyle = 'Regular') => ({ fontSize: 14, fontFamily: 'Inter', fontStyle });
  const glyph = (fill) => ({ name: 'G', type: 'VECTOR', w: 8, h: 8, sizing: 'FIXED/FIXED', fills: [fill] });
  // Item, and a host that places it with its glyph alone overridden: the text is Item's own, and derive drops it
  const host = (x) => one('Host', [{ name: 'I', type: 'INSTANCE', instanceOf: 'Item', overrides: ['fills'], children: [text(x), glyph('#ff0000')] }]);
  const read = (spec, item) => derive(spec, ['Item', 'Host'], { mains: (name) => (name === 'Item' && item ? derive(item) : null) });
  // refused: the live read, as --patch holds it to the snapshot the contract came from, is not that contract
  const refused = (live, snap, item) => j(read(compact(walkedAs(live, kn(snap))), item)) !== j(read(compact(snap), item));
  const item = (x) => one('Item', [text(x), glyph('#000000')]);
  ok('1: a host whose only text is its component\'s own, dropped from the contract, read live is the same: no refusal, no row',
    !refused(host(sizes()), host(sizes()), item(sizes())) && roundTrip(read(host(sizes()), item(sizes())), read(compact(walkedAs(host(sizes()), kn(host(sizes())))), item(sizes()))).rows.length === 0);
  const bold = sizes('Display Bold');
  ok('2: a case added to a text whose face has no weight is still a change, inside an instance and on its own',
    refused(host({ ...bold, textCase: 'UPPER' }), host(bold), item(bold)) && refused(one('Top', [text({ ...bold, textCase: 'UPPER' })]), one('Top', [text(bold)]))
    && !refused(one('Top', [text(bold)]), one('Top', [text(bold)])));
  ok('3: where the snapshot records sizes, a size that changes is seen, whatever stale rules derived beside it',
    refused(one('Top', [text({ ...sizes(), fontSize: 16 })]), one('Top', [text(sizes())]))
    && j(walkedAs(one('Top', [text(sizes())]), kn(one('Top', [text(sizes())])))).includes('"fontSize":14'));
  const said = { letterSpacing: '0.16', textCase: 'UPPER' }, named = { textCase: 'Upper', letterSpacing: '0' };
  ok('4: the same library read live against an older snapshot is as stored, one with a prop named textCase too',
    !refused(one('Top', [text({ ...said, ...sizes() })]), one('Top', [text(said)])) && !refused(one('Top', [text({ ...said, ...sizes() })], named), one('Top', [text(said)], named))
    && !refused(host(sizes()), host({}), item({})) && refused(one('Top', [text({ ...sizes(), textStyle: 'Body/md' })]), one('Top', [text(said)])));
  // (a variant is kept as what differs from the first: a size in a delta names no textStyle beside it)
  const two = (a, b) => ({ name: 'Two', props: { V: ['A', 'B'] }, variants: [['A', a], ['B', b]].map(([v, x]) => ({ name: `V=${v}`, type: 'COMPONENT', layout: 'VERTICAL', children: [text(x)] })) });
  ok('…a variant kept as a delta is read whole, on both sides',
    !refused(two(sizes(), { ...sizes(), fontSize: 18 }), two({}, {})) && refused(two(sizes(), { ...sizes(), fontSize: 20 }), two(sizes(), { ...sizes(), fontSize: 18 })));
  ok('…with no stored snapshot to ask, nothing of the live read is left out', j(walkedAs(one('Top', [text(sizes())]), null)).includes('"fontSize":14'));
  // 2026-12-14 (S2 F46 review): a library walked before 0.138.0 keeps a text's list spacing in its contract; the drawing's
  // walk, which records the text holds no list, is held to it without the type, so no row; one walked at 0.138.0 on drops it alike
  const spaced = (x) => one('Top', [text({ ...sizes(), listSpacing: 8, ...x })]);
  ok('5: a drawing read live with a list type is held to a library walked before the type as that library: no refusal, no row; one that records the type drops the spacing on both sides',
    !refused(spaced({ listType: 'NONE' }), spaced({})) && !j(walkedAs(spaced({ listType: 'NONE' }), kn(spaced({})))).includes('listType')
    && !refused(spaced({ listType: 'NONE' }), spaced({ listType: 'NONE' })) && !('listSpacing' in read(compact(walkedAs(spaced({ listType: 'NONE' }), kn(spaced({ listType: 'NONE' })))), null).anatomy.l));
  // 2026-11-23: the live walk says each layer's place among all its parent's children (0.83.0 on), which orders two
  // layers two booleans show where they would tie; against an older snapshot it is left out, so the same library is no
  // change, and against one that records it, it is kept
  const at = (index, x = {}) => ({ name: x.name || 'Spacer', type: 'FRAME', w: 8, h: 8, sizing: 'FILL/FIXED', index, ...x });
  const menu = (placed) => { const i = (n) => (placed ? n : undefined); return { name: 'Menu', props: { Divider: 'BOOLEAN', 'Top spacer': 'BOOLEAN', State: ['Rest'] }, variants: [
    { name: 'State=Rest', type: 'COMPONENT', layout: 'VERTICAL', children: [at(i(2), { name: 'Content' })] },
    { name: 'State=Rest, Divider=True', type: 'COMPONENT', layout: 'VERTICAL', children: [at(i(1), { name: 'Divider' }), at(i(2), { name: 'Content' })] },
    { name: 'State=Rest, Top spacer=True', type: 'COMPONENT', layout: 'VERTICAL', children: [at(i(0), { name: 'Top spacer' }), at(i(2), { name: 'Content' })] }] }; };
  ok('the same library read live against a snapshot from before each layer\'s place was recorded is as stored; against one that records it, the place is kept',
    !refused(menu(true), menu(false)) && !refused(menu(true), menu(true)) && j(walkedAs(menu(true), kn(menu(true)))).includes('"index":1')
    && j(read(compact(menu(true)))) !== j(read(compact(menu(false)))));
  // a vector's outline and paths (0.85.0, 0.86.0): left out against a snapshot that records no outline, kept against one that does
  const dot = (drawn) => one('Dot', [{ name: 'V', type: 'VECTOR', w: 8, h: 8, sizing: 'FIXED/FIXED', ...(drawn ? { outline: 'a1b2c3d4', paths: [{ windingRule: 'NONE', data: 'M 8 4 C 8 6.21 6.21 8 4 8 Z' }] } : {}) }]);
  ok('the same library read live against a snapshot from before a vector\'s outline was recorded is as stored; against one that records it, its paths are kept',
    !refused(dot(true), dot(false)) && j(walkedAs(dot(true), kn(dot(false)))).indexOf('outline') < 0 && j(walkedAs(dot(true), kn(dot(true)))).includes('"paths"')
    && roundTrip(read(compact(dot(false))), read(compact(walkedAs(dot(true), kn(dot(false)))))).rows.length === 0);
  // (review 2026-11-24) one gate, the store's (knownFor), decides what the live read keeps: by the release that took the
  // snapshot, and across every spec its file recorded, never by which fields one component's trees happen to show
  ok('a snapshot taken by the walk\'s own release keeps every field of the live read, though no stored layer shows one',
    j(walkedAs(dot(true), knownOf({ _meta: { plugin: '9.9.9' } }, { d: compact(dot(false)) }, '9.9.9'))).includes('"paths"'));
  ok('an older release\'s snapshot that records sizes on another component keeps a text size added to this one',
    j(walkedAs(one('Top', [text(sizes())]), kn(one('Top', [{ name: 'Box', type: 'FRAME' }]), one('Other', [text(sizes())])))).includes('"fontSize":14'));
  // (review 2026-11-24, second and third) gated per file: the release that recorded a component's own file, over every
  // spec that file recorded. In a two-file library snapshotted by two releases, a field only the newer file records is
  // unknown for the older file's components; within one file, a field another component records is known
  const twoFiles = { _meta: { plugin: '9.9.9', sources: { A: { plugin: '0.81.0' }, B: { plugin: '0.86.0' } } } };
  const stored = (x) => compact(JSON.parse(JSON.stringify(x)));
  const specs = { top: stored(one('Top', [text({})])), mate: stored(one('Mate', [text(sizes())])), other: stored(one('Other', [text(sizes())])) };
  const fileOf = (f) => (f === 'other' ? 'B' : 'A');
  ok('a component of the older file keeps a field another component of its own file records',
    j(walkedAs(one('Top', [text(sizes())]), knownOf(twoFiles, specs, '9.9.9', { file: 'A', fileOf }))).includes('"fontSize":14'));
  const noMate = { top: specs.top, other: specs.other };
  ok('…and drops one only the other file records',
    !j(walkedAs(one('Top', [text(sizes())]), knownOf(twoFiles, noMate, '9.9.9', { file: 'A', fileOf }))).includes('"fontSize"'));
}
{ // (review 2026-11-24) a new text's font is the one Figma gives it, asked of Figma: no font is named by the drawing (the stand-in's
  // new text is made in a font of its own, and that is the one the drawing loads)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const f = fakeFigma(), loads = [], make = f.figma.createText, load = f.figma.loadFontAsync;
  f.figma.createText = () => { const t = make(); t.__set('fontName', { family: 'Zeta', style: 'Plain' }); return t; };
  f.figma.loadFontAsync = async (x) => { loads.push(`${x.family} ${x.style}`); return load(x); };
  const r = await runOffline(pluginCode(bare({ t: { kind: 'text', parent: 'root', content: 'Hi' } }), {}), f);
  ok('a new text\'s font is the one Figma gave it, asked of Figma: no font is named by the drawing', !r.error && loads.length > 0 && loads.every((x) => x === 'Zeta Plain') && r.shape['X/T'].characters === 'Hi', JSON.stringify([r.error, loads])); }
{ // 2026-11-22: with two platforms an index holds one name twice: --patch read the first's figma.json, so it refused
  // an unchanged library and passed a change
  const to = await import('./to-figma.mjs');
  // (as the lookup was, where there is none yet: the first of that name)
  const entryOf = to.entryOf || ((index, name) => Object.keys(index).find((k) => index[k].name === name));
  const index = { 'web-button': { name: 'Button', file: 'WEB' }, 'ios-button': { name: 'Button', file: 'IOS', platform: 'ios' }, card: { name: 'Card', file: 'WEB' } };
  const keyAt = (k) => ({ 'web-button': 'k-web', 'ios-button': 'k-ios' })[k];
  ok('of two entries of one name, the one in the file patched, else of the component\'s key, is its own; where neither tells, none',
    entryOf(index, 'Button', { file: 'IOS', key: 'k-web', keyAt }) === 'ios-button' && entryOf(index, 'Button', { file: 'SCRATCH', key: 'k-ios', keyAt }) === 'ios-button'
    && entryOf(index, 'Button', { file: 'SCRATCH', keyAt }) === undefined && entryOf(index, 'Card', { file: 'SCRATCH', keyAt }) === 'card' && entryOf(index, 'None', { keyAt }) === undefined);
}
{ // 2026-11-22: --verify with no --folder and two platforms of one name skipped the library round trip and exited 0,
  // --library given or not
  const to = await import('./to-figma.mjs');
  // (as the choice was, where there is none yet: the folder found, else nothing held)
  const heldTo = to.heldTo || ((index, name, { folder, library, key, keyAt, fileOf }) => { const at = folder || to.entryOf(index, name, { key, keyAt }); return at ? { folder: at, file: library || fileOf(at) } : {}; });
  const index = { 'web-button': { name: 'Button', file: 'WEB' }, 'ios-button': { name: 'Button', file: 'IOS' } };
  const o = { keyAt: (k) => ({ 'web-button': 'k-web', 'ios-button': 'k-ios' })[k], fileOf: (k) => `${k}/contract.json` };
  ok('--verify of two entries of one name, neither told apart, is refused asking for --folder, never passed unheld',
    /--folder/.test(heldTo(index, 'Button', o).refused || '') && /--folder/.test(heldTo(index, 'Button', { ...o, library: 'mine.json' }).refused || ''));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok('…an explicit --library is the one held to: it chooses the twin by its key, and stands where the index has none of that name',
    same(heldTo(index, 'Button', { ...o, library: 'mine.json', libraryKey: 'k-ios' }), { folder: 'ios-button', file: 'mine.json' })
    && same(heldTo({}, 'Button', { ...o, library: 'mine.json' }), { file: 'mine.json' }) && same(heldTo({}, 'Button', o), {})
    && same(heldTo(index, 'Button', { ...o, folder: 'web-button' }), { folder: 'web-button', file: 'web-button/contract.json' }));
  ok('a folder named or chosen with no contract there is refused, never a round trip skipped',
    /no contract/.test(heldTo(index, 'Button', { ...o, folder: 'ios-buton', exists: () => false }).refused || ''));
}
{
  // the plugin code runs in Figma, where nothing this module imports exists: every imported helper it names (the
  // drawing's and an update's, RUNTIME and PATCH_*) is written out at the script's top level, where all of them see it
  // (a drawing stopped on "bareProp is not defined" the first time a placed instance set its props)
  const src = toFigmaSource();
  const imported = [...src.matchAll(/^import \{([^}]+)\} from/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()));
  const code = pluginCode({ component: 'Chip', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, {}, { before: PATCH_BEFORE('1:2'), after: PATCH_AFTER, failed: PATCH_FAILED });
  const named = imported.filter((n) => new RegExp(`(^|[^.\\w])${n}\\b`).test(code.replace(/^const \w+ = .*$/gm, '')));
  const free = named.filter((n) => !new RegExp(`^const ${n} = `, 'm').test(code));
  ok(`the plugin code names no helper only this module imports (${free.join(', ') || 'none'}; written out: ${named.join(', ')})`, named.includes('bareProp') && !free.length);
}


{
  // in the library's own file a drawing's page is marked as the round trip's, never the library's own page of that name
  // (the own-file lookup of what other libraries lent runs in the library's file only: the stand-in draws with ownFile off. Its wiring is held in the one DELIBERATE block at the end)
  // (2026-12-11, no-guess audit row 62: a name the tokens do not hold is no variable, though it holds a "/")
  ok('a variable is a variable where the project\'s tokens name it, and only there; a literal never',
    (() => { const v = varNamer(['layer-hover (contextual)']); return v('layer-hover (contextual)') && !v('Colour/Primary') && !v('#808080') && !v('16px (1rem)') && !varNamer()('layer-hover (contextual)'); })()
    && needs({ variants: [{ anatomy: { root: { background: 'layer-hover (contextual)' } } }] }, varNamer(['layer-hover (contextual)'])).vars.includes('layer-hover (contextual)')
    && await (async () => { const r = await drawnOffline(bare({ b: { kind: 'container', parent: 'root', background: 'layer-hover (contextual)' }, c: { kind: 'container', parent: 'root', background: '#808080' } }), { vars: { 'layer-hover (contextual)': 'k-lh' } }, { names: { 'k-lh': 'layer-hover (contextual)' } });
      return r.at('B').fills[0].boundVariables.color === 'var layer-hover (contextual)' && !r.at('C').fills[0].boundVariables; })());
  // (2026-12-11: photo-upload-preview-item's scrim, rgb(0 0 0 / 0.5), was wanted from the library as a variable by its "/")
  ok('a raw colour in a CSS colour function, its alpha after a "/", is a literal, never a variable; a name the tokens hold stays one',
    (() => { const v = varNamer(['Colour/Primary']); return ['rgb(0 0 0 / 0.5)', 'rgba(0 0 0 / 50%)', 'hsl(0 0% 0% / 0.5)', 'HSLA(0 0% 0% / .5)', 'hwb(0 0% 0% / 0.5)', 'lab(50% 0 0 / 0.5)', 'lch(50% 0 0 / 0.5)', 'oklab(0.5 0 0 / 0.5)', 'oklch(0.5 0 0 / 0.5)', 'color(srgb 0 0 0 / 0.5)', ' rgb(0 0 0 / 0.5)'].every((c) => !v(c)) && v('Colour/Primary') && !v('Colour/Scrim (rgb)') && varNamer(['rgb(0 0 0 / 0.5)'])('rgb(0 0 0 / 0.5)'); })()
    && !needs({ variants: [{ anatomy: { root: { background: 'rgb(0 0 0 / 0.5)' } } }] }, varNamer([])).vars.length
    // (and the drawing's own code paints it as the colour, never said unbound as a variable it could not import)
    && await (async () => { const r = await drawnOffline(bare({ s: { kind: 'container', parent: 'root', background: 'rgb(0 0 0 / 0.5)' } }), {}, {});
      const f = r.at('S').fills[0]; return !f.boundVariables && Math.abs(f.opacity - 0.5) < 1e-9 && !JSON.stringify(r.res || r).includes('rgb(0 0 0 / 0.5)'); })());
  { const W = (await import('node:module')).createRequire(import.meta.url)('../tokens/dtcg.js').WEIGHTS, L = [['G', 'Regular'], ['G', 'Semi Bold'], ['G', 'Semi Bold Italic'], ['G', 'Italic'], ['O', 'DemiBold']].map(([family, style]) => ({ fontName: { family, style } }));
    ok('a text no style names takes the face of its weight and slant that Figma lists for the family, however the font spells it; none listed, none',
      JSON.stringify([faceFor(L, 'G', 'semibold', false, W), faceFor(L, 'G', 'semibold', true, W), faceFor(L, 'G', 'regular', true, W), faceFor(L, 'O', 'semibold', false, W)].map((x) => x.style)) === '["Semi Bold","Semi Bold Italic","Italic","DemiBold"]'
      && faceFor(L, 'G', 'bold', false, W) === null && faceFor(L, 'Absent', 'regular', false, W) === null
      && faceFor([{ fontName: { family: 'U', style: 'Ultra Bold' } }, { fontName: { family: 'U', style: 'Extra Bold' } }], 'U', 'extrabold', false, W).style === 'Extra Bold'); }
  { const r = await drawnOffline(bare({ t: { kind: 'text', parent: 'root', typography: 'literal 14/20 bold Brand Sans', content: 'Hi' } }), {}, { families: ['Brand Sans'] }), t = r.at('T');
    ok('a text no style names is drawn in its values\' face, size and line height',
      t.fontName.family === 'Brand Sans' && /^bold$/i.test(t.fontName.style) && t.fontSize === 14 && t.lineHeight.value === 20 && t.lineHeight.unit === 'PIXELS' && !r.missing.length, JSON.stringify([t, r.missing])); }
  { const r = await drawnOffline(bare({ t: { kind: 'text', parent: 'root', typography: 'literal 14/20 bold Brand Sans', content: 'Hi', textDecoration: 'underline', textDecorationStyle: 'wavy', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false, paragraphIndent: 12, textWrapStyle: 'balance', hangingPunctuation: true, hangingList: true } }), {}, { families: ['Brand Sans'] }), t = r.at('T');
    // covers to-figma: decoration-style decoration-offset decoration-thickness decoration-color decoration-skip-ink paragraph-indent hanging-punctuation hanging-list wrap-balance
    ok('a text\'s decoration face, paragraph indent, wrap style and hanging settings are drawn as Figma holds them',
      t.textDecoration === 'UNDERLINE' && t.textDecorationStyle === 'WAVY' && t.textDecorationOffset.unit === 'PIXELS' && t.textDecorationOffset.value === 3 && t.textDecorationThickness.unit === 'PERCENT' && t.textDecorationThickness.value === 8
      && t.textDecorationColor.value.type === 'SOLID' && Math.round(t.textDecorationColor.value.color.r * 255) === 255 && t.textDecorationColor.value.color.g === 0 && t.textDecorationSkipInk === false
      && t.paragraphIndent === 12 && t.textWrapStyle === 'BALANCE' && t.hangingPunctuation === true && t.hangingList === true && !r.missing.length, JSON.stringify([t, r.missing]));
    const clear = (await drawnOffline(bare({ t: { kind: 'text', parent: 'root', typography: 'literal 14/20 bold Brand Sans', content: 'Hi', textDecoration: 'underline', textDecorationColor: 'rgb(255 0 0 / 0.5)' } }), {}, { families: ['Brand Sans'] })).at('T');
    // covers to-figma: decoration-color
    ok('…a translucent decoration colour keeps its alpha', clear.textDecorationColor.value.opacity === 0.5 && clear.textDecorationColor.value.color.r === 1, JSON.stringify(clear.textDecorationColor));
    const bareText = (await drawnOffline(bare({ t: { kind: 'text', parent: 'root', typography: 'literal 14/20 bold Brand Sans', content: 'Hi' } }), {}, { families: ['Brand Sans'] })).at('T');
    // covers to-figma: decoration-style
    ok('…an undecorated text is given no face', ['textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk', 'textWrapStyle'].every((k) => bareText[k] === undefined || bareText[k] === null || bareText[k] === 'AUTO') && !bareText.paragraphIndent && !bareText.hangingList, JSON.stringify(bareText));
    const pretty = (await drawnOffline(bare({ t: { kind: 'text', parent: 'root', typography: 'literal 14/20 bold Brand Sans', content: 'Hi', textWrapStyle: 'pretty' } }), {}, { families: ['Brand Sans'] })).at('T');
    // covers to-figma: wrap-pretty
    ok('…a pretty wrap, and none of them said where the contract says none', pretty.textWrapStyle === 'PRETTY' && !pretty.textDecorationStyle && !pretty.paragraphIndent && !pretty.hangingList, JSON.stringify(pretty)); }
  { const g = { g: { kind: 'graphic', parent: 'root', width: 8, height: 8 } };
    const line = { kind: 'graphic', parent: 'root', shape: 'line', width: 5, height: 0, position: 'absolute', absolute: { x: 10, y: 2, end: 10 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    const [fig, code, stretched] = [await drawnOffline(bare(g)), await drawnOffline(bare(g, { code: { from: 'code' } })), await drawnOffline(bare({ l: line }))];
    ok('a Figma contract\'s graphic with no shape, parts, icon or corners is a vector, never a frame (one read from code stays a frame); no vector keeps Figma\'s own stroke; a line a stretch sizes is drawn that long',
      fig.at('G').type === 'VECTOR' && fig.at('G').strokes.length === 0 && code.at('G').type === 'FRAME' && stretched.at('L').type === 'LINE' && stretched.at('L').width === 80 && stretched.at('L').height === 0, JSON.stringify([fig.at('G'), code.at('G'), stretched.at('L')])); }
  { // a line the library drew as Figma's line is drawn as one (its length its width, no height, never resized to a box), and
    // a rectangle stays one at no width or height, both before a box of no width or height is taken for a vector line
    const r = await drawnOffline(bare({ l: { kind: 'graphic', parent: 'root', shape: 'line', width: 20, height: 0 }, r: { kind: 'graphic', parent: 'root', shape: 'rectangle', width: 0, height: 4 }, z: { kind: 'graphic', parent: 'root', width: 0, height: 5 } }));
    ok('a line is drawn as Figma\'s line and a rectangle as one at any size, before a zero-size box becomes a vector; a line is only ever sized along its length',
      r.at('L').type === 'LINE' && r.at('L').width === 20 && r.at('L').height === 0 && r.at('R').type === 'RECTANGLE' && r.at('R').height === 4 && r.at('Z').type === 'VECTOR', JSON.stringify([r.at('L'), r.at('R'), r.at('Z')])); }
  { const P = [{ windingRule: 'NONE', data: 'M 8 4 C 8 6.21 6.21 8 4 8 Z' }];
    // (sized to its part, which scales its paths, where the part's size is not theirs: in the flow and placed out of it)
    const r = await drawnOffline(bare({ dot: { kind: 'graphic', parent: 'root', width: 8, height: 8, radius: 4, paths: P }, big: { kind: 'graphic', parent: 'root', width: 20, height: 12, paths: P },
      held: { kind: 'graphic', parent: 'root', width: 8, height: 8, paths: P }, 'held/part': { kind: 'graphic', parent: 'held', width: 2, height: 2 } }));
    ok('a graphic with paths of its own is drawn with them, a dot round as given and not its box, whatever its corners or size; one with parts is not',
      ['Dot', 'Big'].every((n) => r.at(n).type === 'VECTOR' && (r.at(n).vectorPaths || []).length === 1 && r.at(n).vectorPaths[0].data === P[0].data && r.at(n).vectorPaths[0].windingRule === 'NONE')
      && r.at('Big').width === 20 && r.at('Big').height === 12 && r.at('Held').type === 'FRAME', JSON.stringify([r.at('Dot'), r.at('Big'), r.at('Held')])); }
  { // a vector Figma sizes to its paths under a hundredth from its part, 33.574 against 33.58, is resized: it read back
    // 33.57 where the library keeps 33.58 (material3's loading indicator and shapes, 2026-12-08)
    const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const fake = fakeFigma(), f = fake.figma || fake, made = f.createVector.bind(f);
    f.createVector = () => { const n = made(); n.resize(29.994, 33.574); return n; };
    const r = await runOffline(pluginCode(bare({ s: { kind: 'graphic', parent: 'root', width: 30, height: 33.58, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 0 L 8 8 Z' }] } }), {}), fake);
    const s = Object.entries(r.shape).find(([k]) => k.endsWith('/S'))[1];
    ok('a vector its paths size under a hundredth off its part is resized to it, never left to read back a hundredth apart', s.width === 30 && s.height === 33.58, JSON.stringify(s)); }
  { // an auto layout placed out of the flow, stretched across its parent, whose axis hugs empty content to 0: the resize
    // that stretches it gives that axis 0.01 and fixes it, so it hugs again after (carbon's Tag operational popover read
    // back fixed at 0.01 where the library's hugs, 2026-12-08)
    const r = await drawnOffline(bare({ pop: { kind: 'container', parent: 'root', layout: { direction: 'column', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, height: 'hug', position: 'absolute', absolute: { x: -30, y: 32, end: -31 }, constraints: { horizontal: 'stretch', vertical: 'min' } }, 'pop/l': { kind: 'graphic', parent: 'pop', shape: 'line', width: 20, height: 0 } }));
    ok('a stretched part whose axis hugs to nothing hugs again after the resize, never fixed at 0.01', r.at('Pop').width === 161 && r.at('Pop').layoutSizingVertical === 'HUG' && r.at('Pop').height === 0, JSON.stringify(r.at('Pop'))); }
  { // (an axis it is stretched on stays at the stretch, though the contract says it hugs: its width hugged its line back
    // to 20 from the 80 its parent less its offsets gives, in an independent review's reading, 2026-12-08)
    const r = await drawnOffline(bare({ pop: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'hug', height: 'hug', position: 'absolute', absolute: { x: 10, y: 5, end: 10 }, constraints: { horizontal: 'stretch', vertical: 'min' } }, 'pop/l': { kind: 'graphic', parent: 'pop', shape: 'line', width: 20, height: 0 } }));
    ok('…never on an axis it is stretched on', r.at('Pop').width === 80 && r.at('Pop').layoutSizingHorizontal === 'FIXED', JSON.stringify(r.at('Pop'))); }
  { // (one with no padding either keeps Figma's size: a frame drawn by hand or in the editor stays there to drop into)
    const box = (e) => ({ kind: 'container', parent: 'root', width: 'hug', height: 'hug', layout: { direction: 'row', gap: 0, ...e } });
    const r = await drawnOffline(bare({ padded: box({ padding: { top: 4, end: 6, bottom: 4, start: 6 } }), none: box({}), kept: { ...box({ padding: { top: 4, end: 6, bottom: 4, start: 6 } }), minWidth: 30, whileEmpty: ['minWidth'] } }));
    ok('an empty auto layout that hugs is drawn at the size it kept while empty, else at its padding, never Figma\'s 100 for an empty frame',
      r.at('Padded').width === 12 && r.at('Padded').height === 8 && r.at('Kept').width === 30 && r.at('Kept').height === 8 && r.at('None').width === 100 && r.at('None').height === 100, JSON.stringify([r.at('Padded'), r.at('Kept'), r.at('None')])); }
  { const look = { kind: 'instance', parent: 'root', component: 'Box', key: 'k-box', background: 'C/a', border: { color: 'C/b', width: 2, align: 'inside' }, radius: 6, overflow: 'visible' };
    const keys = { variants: { Box: { Box: 'k-box' } }, vars: { 'C/a': 'k-a', 'C/b': 'k-b' } }, names = { 'k-a': 'C/a', 'k-b': 'C/b' };
    const fig = (await drawnOffline(bare({ i: look }), keys, { names })).at('I'), code = (await drawnOffline(bare({ i: look }, { code: { from: 'code' } }), keys, { names })).at('I');
    ok('a placed instance takes its own fill, stroke, corners, shadow and clipping, and a layer inside one its stroke\'s weights and place, never its colour alone; a contract read from code the same',
      fig.fills[0].boundVariables.color === 'var C/a' && fig.strokes[0].boundVariables.color === 'var C/b' && ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].every((f) => fig[f] === 2)
      && fig.topLeftRadius === 6 && fig.bottomRightRadius === 6 && fig.clipsContent === false
      && ['fills', 'strokes', 'strokeTopWeight', 'strokeLeftWeight', 'topLeftRadius', 'bottomRightRadius', 'clipsContent'].every((f) => isDeepStrictEqual(code[f], fig[f])), JSON.stringify([fig, code])); }
  { const cleared = await drawnOffline(bare({ i: { kind: 'instance', parent: 'root', component: 'Y', key: 'k-y', shadow: 'none' } }), { variants: { Y: { Y: 'k-y' } } });
    ok('a shadow an instance clears empties its effects, the style with them; none is never an effect style looked up',
      !(cleared.at('I').effects || []).length && !cleared.at('I').effectStyleId && !cleared.missing.some((m) => /none/.test(m))
      && !needs({ component: 'X', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Y', shadow: 'none' } }, variants: [] }).effects.includes('none'), JSON.stringify([cleared.at('I'), cleared.missing])); }
  // an instance that clears its component's colour style or stroke (`none`, rules.mjs CLEARED): the style detached, no
  // strokes; `none` never looked up as a style's name
  const node = () => ({ type: 'INSTANCE', fillStyleId: 'S:1', strokes: [{ type: 'SOLID' }], fills: [{ type: 'SOLID' }] });
  const a = node(), ra = clearedLook(a, { fillStyle: 'none', border: 'none' }, 'none');
  const b = node(), rb = clearedLook(b, { fillStyle: 'Brand/fill', border: { color: 'Line' } }, 'none');
  const c = { type: 'INSTANCE', fillStyleId: '', strokes: [] }, rc = clearedLook(c, { fillStyle: 'none', border: 'none' }, 'none');
  ok('a placed instance whose colour style or stroke the contract clears has its style detached and its strokes none',
    ra.detach && a.strokes.length === 0 && a.fills.length === 1 && !rb.detach && b.strokes.length === 1 && !rc.detach && rc.handled.fill && rc.handled.stroke && !rb.handled.fill && !rb.handled.stroke
    && !needs({ variants: [{ anatomy: { b: { kind: 'instance', component: 'B', fillStyle: 'none', border: 'none' } } }] }).fillStyles.length
    && plan({ component: 'Card', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }).cleared === 'none');
  { const c = bare({}, { component: 'Button' }), page = (own) => runCode(c, {}, { own });
    ok('a drawing in the library\'s own file goes on a page of its own, which every reader of the drawing asks for (the code drawRun runs names it; the page\'s own name is not the design\'s)',
      drawingPage('Button', true) === 'Round trip · Button' && drawingPage('Button', false) === 'Button'
      && page(true).includes('__page.name = "Round trip · Button";') && page(false).includes('__page.name = "Button";') && !page(false).includes('__page.name = "Round trip')); }
}

{
  // 2026-11-23: a layer the library paints with a colour style is drawn with that style, never its colour alone
  const lib = { contract: 1, component: 'S', props: {}, anatomy: { root: { kind: 'container', background: 'C/error', fillStyle: 'Sys/error' } }, variants: [] };
  const plain = { ...lib, anatomy: { root: { kind: 'container', background: 'C/error' } } };
  ok('a colour style the drawing lost is a row; a reading from code, which has no styles, is not held to one',
    roundTrip(lib, plain).rows.some((r) => r.at === 'root.fillStyle' && r.library === 'Sys/error' && r.drawn === null)
    && !roundTrip(lib, plain, { layoutUnit: true }).rows.length && !roundTrip(lib, lib).rows.length);
  // an icon's glyph painted with a style is still a colour code says on the instance: folded there with its style, which
  // a reading from code is not held to, and which a drawing that lost it still differs by
  const icon = (g) => ({ contract: 1, component: 'I', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/check', order: 0 }, 'icon/glyph': { kind: 'graphic', parent: 'icon', order: 0, background: 'C/on', ...g } }, variants: [] });
  const code = { ...icon({}), anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/check', order: 0, background: 'C/on' } } };
  ok('…a styled glyph folds onto its instance as an unstyled one does; a drawing that lost the style is a row at the instance',
    !roundTrip(icon({ fillStyle: 'Sys/on' }), code, { layoutUnit: true }).rows.length
    && JSON.stringify(roundTrip(icon({ fillStyle: 'Sys/on' }), icon({})).rows.map((r) => [r.at, r.library, r.drawn])) === '[["icon.fillStyle","Sys/on",null]]');
  ok('which collection a bound name came from is never a row: a drawing or a reading from code holds none', !roundTrip({ ...lib, anatomy: { root: { ...lib.anatomy.root, collections: { 'C/error': 'Shades 1' } } } }, lib).rows.length);
  ok('…the styles a plan paints with are among what it needs keys for', JSON.stringify(needs({ variants: [{ anatomy: lib.anatomy }] }).fillStyles) === '["Sys/error"]');
  { const cols = (c) => ({ fillStyles: { 'Sys/error': 'k-sys' }, fillStyleColours: { 'Sys/error': c }, vars: { 'C/error': 'k-e' } }), part = { b: { kind: 'container', parent: 'root', background: 'C/error', fillStyle: 'Sys/error' } };
    const [same, other] = [await drawnOffline(bare(part), cols(['C/error']), { names: { 'k-e': 'C/error' } }), await drawnOffline(bare(part), cols(['C/other']), { names: { 'k-e': 'C/error' } })];
    ok('…applied by its key once the layer is painted (the colour kept bound beside it)', same.at('B').fillStyleId === 'S:k-sys' && same.at('B').fills[0].boundVariables.color === 'var C/error');
    // (the style and the colour are two sources: a style is set only where its recorded colour is the part's)
    ok('…and the drawing sets one only where that colour is the part\'s, else draws the colour and says so',
      !other.at('B').fillStyleId && other.at('B').fills[0].boundVariables.color === 'var C/error' && other.missing.includes('colour style Sys/error (it no longer matches its colour: the colour drawn)') && !same.missing.length, JSON.stringify([other.at('B'), other.missing]));
    // (its key looked up in the library, never claimed from the snapshot's recorded one)
    const tfs = { collections: { C: { modes: ['L'], values: { L: { 'C/error': 'rgb(255 0 0)' } } } }, paintStyles: [{ name: 'Sys/error', key: 'k-from-the-snapshot', paints: [{ type: 'SOLID', color: 'C/error' }] }] };
    const wanted = storeKeys(needs({ variants: [{ anatomy: lib.anatomy }] }), tfs, {});
    ok('…a style\'s key is asked of the library, never taken from the snapshot\'s', !Object.keys(wanted.fillStyles || {}).length && wanted.missing.fillStyles.includes('Sys/error'), JSON.stringify(wanted)); }
  // review: the style and the colour are two sources: a style is set only where its recorded colour is the part's
  const tf = { collections: { C: { modes: ['L', 'D'], values: { L: { 'C/clear': 'rgb(255 255 255 / 0)', 'C/half': 'rgb(0 0 0 / 0)' }, D: { 'C/clear': 'rgb(0 0 0 / 0)', 'C/half': 'rgb(0 0 0 / 0.5)' } } } },
    paintStyles: [{ name: 'S/a', paints: [{ type: 'SOLID', color: 'C/a' }] }, { name: 'S/clear', paints: [{ type: 'SOLID', color: 'C/clear' }] }, { name: 'S/half', paints: [{ type: 'SOLID', color: 'C/half' }] }, { name: 'S/other', paints: [] }, { name: 'S/img', paints: [{ type: 'SOLID', color: 'C/a' }, { type: 'IMAGE' }] }] };
  ok('…each style\'s colour as recorded, a colour clear in every mode left out as derive leaves it out',
    JSON.stringify(styleColours(tf, ['S/a', 'S/clear', 'S/half', 'S/img'])) === '{"S/a":["C/a"],"S/clear":[],"S/half":["C/half"],"S/img":["C/a","IMAGE"]}');
  // review: one walk finds the styles a layer uses, in the drawing's own-file scan and in the library lookup alike
  const fake = (n) => ({ type: 'FRAME', fillStyleId: '', effectStyleId: '', ...n });
  ok('…one reading of the styles a layer uses, any layer kind, for both walks',
    JSON.stringify(styleIdsOf(fake({ type: 'STAR', fillStyleId: 'f', effectStyleId: 'e' }))) === '["e","f"]'
    && JSON.stringify(styleIdsOf({ type: 'TEXT', textStyleId: 't', fillStyleId: Symbol('mixed'), getStyledTextSegments: (f) => (f[0] === 'fillStyleId' ? [{ fillStyleId: 'f1' }, { fillStyleId: '' }] : []) })) === '["t","f1"]');
}

// the library lookup once for a run: over a made-up library file, every component's keys from the one walk over all
// their wants are exactly what its own walk finds (the same first match where two layers carry one name), so the plugin
// code each draws is the same
{
  const styles = { s1: { type: 'TEXT', name: 'Body', key: 'kBody1' }, s2: { type: 'TEXT', name: 'Body', key: 'kBody2' }, s3: { type: 'TEXT', name: 'Label', key: 'kLabel' }, p1: { type: 'PAINT', name: 'Brand/red', key: 'kRed1' }, p2: { type: 'PAINT', name: 'Brand/red', key: 'kRed2' } };
  const vars = { v1: { name: 'Colour/a', key: 'kva' }, v2: { name: 'Colour/b', key: 'kvb' }, v3: { name: 'Colour/a', key: 'kva2' } };
  const main = (name, key) => ({ name, key });
  const nodes = [
    { type: 'FRAME', boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'v2' } }, fills: [{ boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'v1' } } }], fillStyleId: 'p1' },
    { type: 'TEXT', textStyleId: 's1', fillStyleId: '', getStyledTextSegments: () => [] },
    { type: 'INSTANCE', mc: main('Icon/x', 'kx1'), fills: [{ boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'v3' } } }] },
    { type: 'COMPONENT_SET', name: 'Button', key: 'kButton1' },
    { type: 'TEXT', textStyleId: 's2', fillStyleId: 'p2', getStyledTextSegments: () => [] },
    { type: 'INSTANCE', mc: main('Icon/x', 'kx2') }, { type: 'INSTANCE', mc: main('Icon/y', 'ky') },
    { type: 'COMPONENT_SET', name: 'Icons/sun', key: 'kSun' }, { type: 'COMPONENT_SET', name: 'Icon container', key: 'kCont' },
    { type: 'TEXT', textStyleId: 's3', fillStyleId: '', getStyledTextSegments: () => [] }, { type: 'COMPONENT_SET', name: 'Button', key: 'kButton2' }, { type: 'COMPONENT_SET', name: 'Late', key: 'kLate' },
  ].map((x) => ({ ...x, getMainComponentAsync: async () => x.mc || null }));
  const saved = globalThis.figma;
  globalThis.figma = { loadAllPagesAsync: async () => {}, getStyleByIdAsync: async (id) => styles[id] || null, getLocalPaintStylesAsync: async () => [{ name: 'Brand/blue', key: 'kBlue' }],
    variables: { getVariableByIdAsync: async (id) => vars[id] || null },
    root: { findAll: (f) => nodes.filter(f), findAllWithCriteria: ({ types }) => nodes.filter((x) => types.includes(x.type)) } };
  try {
    for (const container of ['Icon container', null]) {
      const wants = [
        { styles: ['Body'], fillStyles: ['Brand/red'], icons: ['Icon/x'], container, vars: ['Colour/a'], components: ['Button', 'Late'], swaps: ['sun'] },
        { styles: ['Label', 'Body'], fillStyles: ['Brand/blue', 'Brand/red'], icons: ['Icon/y', 'Icon/x'], container, vars: ['Colour/b'], components: [], swaps: [] },
        { styles: [], fillStyles: [], icons: [], container, vars: [], components: [], swaps: [] },
        { styles: ['Missing'], fillStyles: ['Gone'], icons: ['Icon/z'], container, vars: ['Colour/c'], components: ['Nope'], swaps: ['moon'] },
      ];
      const once = await LOOKUP(lookupWants(wants));
      for (const [i, w] of wants.entries()) {
        const { at: _, ...own } = await LOOKUP(w), shared = keptFor(once, w);
        ok(`the run's one lookup gives component ${i} exactly its own lookup's keys (container ${container ? 'named' : 'none'})`, isDeepStrictEqual(shared, own), { own, shared });
        ok(`…so its plugin code, which carries the keys whole, is the same (component ${i})`, pluginCode(contract, own) === pluginCode(contract, shared));
      }
      // component 0's own walk stops at the icon container (its style and icon found by then) where one is named, so a
      // set after it, which the run's walk reaches for another component's sake, is not handed to it
      ok(`a set past a component's own stopping point is not handed over (container ${container ? 'named' : 'none'})`, once.sets.Late === 'kLate' && (container ? !('Late' in keptFor(once, wants[0]).sets) : keptFor(once, wants[0]).sets.Late === 'kLate'));
      ok('the one lookup finds each name at its first layer, as each component\'s own did', once.styles.Body === 'kBody1' && once.icons['Icon/x'] === 'kx1' && once.sets.Button === 'kButton1' && once.vars['Colour/a'] === 'kva');
      // (2026-12-12, no-guess audit row 58: a colour style two lent styles of one name answer to is keyed by neither, said)
      ok('…but a colour style name two lent styles answer to is keyed by neither, and said ambiguous', !('Brand/red' in once.fillStyles) && (once.ambiguous || []).includes('fillStyles Brand/red'), JSON.stringify(once));
      ok('a component wanting what the run did not look up is not given the run\'s keys', !covers(lookupWants(wants.slice(0, 2)), wants[3]) && covers(lookupWants(wants), wants[1]));
    }
  } finally { globalThis.figma = saved; }
}

// a set of a wanted name on a page the drawings record is a drawing, never the library's: the lookup leaves it out (a
// drawing's key, taken at a run's start, was gone once that component was drawn again, and its import never answered)
{
  const page = (drawings, name = 'Radio') => ({ type: 'PAGE', name, getSharedPluginData: (ns, k) => (k === 'drawings' && drawings ? '{"by":{}}' : '') });
  // (a page of drawings by its record, or by the round trip's name alone, its record not written yet)
  const nodes = [{ type: 'COMPONENT_SET', name: 'Radio', key: 'kDrawn', parent: page(true) }, { type: 'COMPONENT_SET', name: 'Toggle', key: 'kNamed', parent: page(false, 'Round trip · Toggle') },
    { type: 'COMPONENT_SET', name: 'Banner', key: 'kBanner', parent: { type: 'FRAME', parent: page(false) } }];
  const saved = globalThis.figma;
  globalThis.figma = { loadAllPagesAsync: async () => {}, root: { findAll: () => [], findAllWithCriteria: ({ types }) => nodes.filter((x) => types.includes(x.type)) } };
  try {
    const found = await LOOKUP({ styles: [], fillStyles: [], icons: [], vars: [], components: ['Radio', 'Toggle', 'Banner'], swaps: ['Radio', 'Toggle', 'Banner'], container: 'Radio' });
    ok('the lookup never takes a set from a page of drawings, by its record or its name, as a component\'s set, a swap\'s or the Icon container; one elsewhere is taken as before',
      !('Radio' in found.sets) && !('Toggle' in found.sets) && found.sets.Banner === 'kBanner' && !('Radio' in found.swaps) && !('Toggle' in found.swaps) && found.swaps.Banner === 'kBanner' && found.iconContainer === null, found);
    const other = await LOOKUP({ styles: [], fillStyles: [], icons: [], vars: [], components: [], swaps: [], container: 'Banner' });
    ok('…an Icon container elsewhere is taken as before', other.iconContainer === 'kBanner', other);
  } finally { globalThis.figma = saved; }
}

// a library the drawing is not drawn into is looked up over REST, read-only: LOOKUP's own code over one GET of the file,
// no plugin run there (2026-12-11: a production library the user ruled never to be touched left 21 of 30 drawings stale,
// its lookup asking the Desktop Bridge in a file that was not open)
{
  const { lookupOverRest, lookupFigma } = await import('./rest-lookup.mjs');
  const { lookupSource, libraryLookup } = await import('./to-figma.mjs');
  const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const page = (id, name, children, drawings) => ({ id, type: 'CANVAS', name, children, ...(drawings && { sharedPluginData: { [DATA_NS]: { drawings: '{"by":{}}' } } }) });
  const file = (extra = [], lentVars = true) => ({
    document: { id: '0:0', type: 'DOCUMENT', children: [
      // (a page of drawings first in the file, by its record: its set is never taken, though the walk meets it first)
      page('3:0', 'Drawn', [{ id: '10:5', type: 'COMPONENT_SET', name: 'Button', children: [] }], true),
      page('1:0', 'Components', [
        { id: '1:1', type: 'FRAME', name: 'f', ...(lentVars && { boundVariables: { itemSpacing: alias('VariableID:kvb/2:2') }, fills: [{ type: 'SOLID', boundVariables: { color: alias('VariableID:kva/2:1') } }] }), styles: { fill: 'S:p1' }, children: [
          { id: '1:2', type: 'TEXT', name: 't', styles: { text: 'S:s1' } },
          { id: '1:3', type: 'INSTANCE', name: 'i', componentId: 'C:x1' }] },
        { id: '10:1', type: 'COMPONENT_SET', name: 'Button', children: [] },
        { id: '1:4', type: 'TEXT', name: 't2', styles: { text: 'S:s2', fill: 'S:p2' } },
        { id: '1:5', type: 'INSTANCE', name: 'i2', componentId: 'C:x2' },
        { id: '10:2', type: 'COMPONENT_SET', name: 'Icons/sun', children: [] }, { id: '10:3', type: 'COMPONENT_SET', name: 'Icon container', children: [] }, ...extra]),
      page('2:0', 'Round trip · Late', [{ id: '10:4', type: 'COMPONENT_SET', name: 'Late', children: [] }]),
      ] },
    styles: { 'S:s1': { key: 'kBody1', name: 'Body', styleType: 'TEXT' }, 'S:s2': { key: 'kBody2', name: 'Body', styleType: 'TEXT', remote: true }, 'S:p1': { key: 'kRed1', name: 'Brand/red', styleType: 'FILL', remote: true },
      'S:p2': { key: 'kRed2', name: 'Brand/red', styleType: 'FILL', remote: true }, 'S:b': { key: 'kBlue', name: 'Brand/blue', styleType: 'FILL' } },
    components: { 'C:x1': { key: 'kx1', name: 'Icon/x', remote: true }, 'C:x2': { key: 'kx2', name: 'Icon/x' } },
    componentSets: { '10:1': { key: 'kButton1', name: 'Button' }, '10:2': { key: 'kSun', name: 'Icons/sun' }, '10:3': { key: 'kCont', name: 'Icon container' }, '10:4': { key: 'kLate', name: 'Late' }, '10:5': { key: 'kDrawn', name: 'Button' } },
  });
  const tokens = { collections: { C: { modes: ['Light'], defaultMode: 'Light', keys: { 'Colour/a': 'kva', 'Colour/b': 'kvb' }, values: { Light: { 'Colour/a': '#000000', 'Colour/b': '#ffffff', 'Colour/c': '#111111' } } } } };
  const asked = [];
  const answer = (body, status = 200) => async (url, init) => { asked.push({ url, init }); return { ok: status === 200, status, json: async () => body, headers: { get: () => null } }; };
  const want = { styles: ['Body'], fillStyles: ['Brand/red', 'Brand/blue'], icons: ['Icon/x'], container: 'Icon container', vars: [], components: ['Button', 'Late'], swaps: ['sun'] };
  const found = await lookupOverRest({ fileKey: 'LIB', token: 'tok', want, source: lookupSource(want), tokens, fetch: answer(file()) });
  ok('REST lookup: each name at its first layer in the file\'s order, a local colour style by name, two lent colour styles of one name keyed by neither, a set on a page of drawings never taken',
    found.styles.Body === 'kBody1' && !('Brand/red' in found.fillStyles) && (found.ambiguous || []).includes('fillStyles Brand/red') && found.fillStyles['Brand/blue'] === 'kBlue' && found.icons['Icon/x'] === 'kx1' && found.iconContainer === 'kCont'
    && found.sets.Button === 'kButton1' && !('Late' in found.sets) && found.swaps['Icons/sun'] === 'kSun' && !found.unread, found);
  ok('REST lookup: where each was found, so keptFor hands a component what its own walk would reach', typeof found.at.container === 'number' && typeof found.at.styles.Body === 'number' && !('Late' in keptFor(found, { ...want, components: ['Button', 'Late'] }).sets));
  ok('REST lookup: one GET of the library file, with the token, shared plugin data asked, nothing written',
    asked.length === 1 && asked[0].url === 'https://api.figma.com/v1/files/LIB?plugin_data=shared' && asked[0].init.headers['X-Figma-Token'] === 'tok' && !asked[0].init.method, asked);
  // the same LOOKUP the plugin runs, over the same layers as the plugin API gives them: the same answer
  { const { figma } = lookupFigma(file()); const saved = globalThis.figma; globalThis.figma = figma;
    try { ok('REST lookup: the answer of LOOKUP itself over the stand-in, so the lookup has one owner', isDeepStrictEqual(await LOOKUP(want), found)); } finally { globalThis.figma = saved; } }
  // a variable REST names by id alone: told absent only where the stored tokens do not name it
  const local = [{ id: '1:9', type: 'FRAME', name: 'own', boundVariables: { opacity: alias('VariableID:3:3') }, children: [] }];
  const unread = await lookupOverRest({ fileKey: 'LIB', token: 't', want: { ...want, vars: ['Colour/c', 'rgb(0 0 0 / 0.5)'] }, source: lookupSource({ ...want, vars: ['Colour/c', 'rgb(0 0 0 / 0.5)'] }), tokens, fetch: answer(file(local, false)) });
  ok('REST lookup: a wanted variable the tokens name unkeyed, behind an id REST names alone, is unread, said; one they never name is unfound',
    isDeepStrictEqual(unread.unread && unread.unread.vars, ['Colour/c']) && /by id alone/.test(unread.unread.why) && !unread.vars['rgb(0 0 0 / 0.5)'], unread.unread);
  const none = await lookupOverRest({ fileKey: 'LIB', token: 't', want: { ...want, vars: ['rgb(0 0 0 / 0.5)'] }, source: lookupSource({ ...want, vars: ['rgb(0 0 0 / 0.5)'] }), tokens, fetch: answer(file(local, false)) });
  ok('…and a lookup wanting only names the library cannot hold is answered whole', !none.unread);
  // (the stand-in's lent ids, VariableID:<key>/<id>, are another library's, which the tokens may not hold: any unfound wanted one is unread)
  const lent = await lookupOverRest({ fileKey: 'LIB', token: 't', want: { ...want, vars: ['rgb(0 0 0 / 0.5)'] }, source: lookupSource({ ...want, vars: ['rgb(0 0 0 / 0.5)'] }), tokens, fetch: answer(file()) });
  ok('…but behind another library\'s variable REST names by id alone, any unfound wanted one is unread', isDeepStrictEqual(lent.unread && lent.unread.vars, ['rgb(0 0 0 / 0.5)']), lent.unread);
  await assert.rejects(lookupOverRest({ fileKey: 'LIB', token: null, want, source: lookupSource(want), tokens, fetch: answer(file()) }), /no Figma token/);
  await assert.rejects(lookupOverRest({ fileKey: 'LIB', token: 't', want, source: lookupSource(want), tokens, fetch: answer({}, 403) }), /Figma answered 403/);
  ok('REST lookup: no token, or Figma\'s refusal, is said', true);
  // the route: a plugin runs only in the file drawn into; any other library is read over REST, refused (named) where it cannot be
  const calls = [];
  const rest = (r) => async () => { calls.push('rest'); if (r instanceof Error) throw r; return r; }, plugin = async () => { calls.push('plugin'); return 'P'; };
  const viaRest = await libraryLookup({ into: 'SCRATCH', libKey: 'LIB', rest: rest('R'), plugin });
  ok('libraryLookup: a library not drawn into is read over REST, no plugin run in it', viaRest === 'R' && isDeepStrictEqual(calls, ['rest']), calls);
  calls.length = 0;
  await assert.rejects(libraryLookup({ into: 'SCRATCH', libKey: 'LIB', rest: rest(new Error('Figma answered 500')), plugin }), (e) => e.refused === true && /no plugin is run in the library file LIB/.test(e.message) && /Figma answered 500/.test(e.message));
  ok('libraryLookup: where REST fails, refused with why, never opened with a plugin', isDeepStrictEqual(calls, ['rest']), calls);
  calls.length = 0;
  await assert.rejects(libraryLookup({ into: 'LIB', libKey: 'LIB', rest: rest('R'), plugin: async () => { throw new Error('wrong_file_not_open'); } }), (e) => !e.refused && /the library file \(LIB\) is not open with the Desktop Bridge: wrong_file_not_open/.test(e.message));
  calls.length = 0;
  ok('libraryLookup: the library\'s own file, drawn into, is asked through the plugin as before', await libraryLookup({ into: 'LIB', libKey: 'LIB', rest: rest('R'), plugin }) === 'P' && isDeepStrictEqual(calls, ['plugin']), calls);
}

// a raw colour is that colour in any spelling: Figma's hex beside a browser's rgba(), channel for channel; another stays a row
{ const c = (color) => ({ contract: 1, component: 'T', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', color } }, variants: [] });
  ok('a raw colour in another spelling is the same colour; another colour is a row', roundTrip(c('#ae2a19'), c('rgba(174, 42, 25, 1)'), { layoutUnit: true }).rows.length === 0
    && roundTrip(c('#ae2a19'), c('rgb(174 42 25 / 1)'), { layoutUnit: true }).rows.length === 0 && roundTrip(c('#ae2a19'), c('rgba(0, 0, 0, 1)'), { layoutUnit: true }).rows.length === 1
    && roundTrip(c('Text/strong'), c('rgba(0, 0, 0, 1)'), { layoutUnit: true }).rows.length === 1); }

// a browser reading's none on a placed component of no known main is no paint, as one not recorded is, at every
// combination; none against a real paint, a layer one side lacks, Figma's own leg or a known main stay a row (a project's placed graphic: the library records no background, the code reads none, 2026-12-08)
{ const g = (background, more = {}) => ({ contract: 1, component: 'N', props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md' } },
    anatomy: { root: { kind: 'container' }, gr: { kind: 'instance', parent: 'root', component: 'Graphic', ...(background !== undefined && { background }) }, ...more }, variants: [{ when: { size: 'sm' }, set: { 'gr.width': 'fill' } }] });
  const rows = (a, b) => roundTrip(a, b, { layoutUnit: true }).rows;
  const noGr = { ...g(undefined), anatomy: { root: { kind: 'container' } } };
  ok('a browser reading\'s none on a placed component of no known main is the same as none recorded, either way round and at every combination; none against a paint, a layer one side lacks, Figma\'s own leg, a known main or a layer that is no placed component keep the row',
    rows(g(undefined), g('none')).length === 0 && rows(g('none'), g(undefined)).length === 0 && rows(g(null), g('none')).length === 0
    && rows(g(undefined, { t: { kind: 'text', parent: 'root' } }), g(undefined, { t: { kind: 'text', parent: 'root', color: 'none' } })).length === 1
    && rows(g('Fill/red'), g('none')).length === 1 && rows(g('none'), g('#ff0000')).length === 1
    && rows(noGr, g('none')).some((r) => r.at === 'gr')
    // (Figma's own leg, where a paint not recorded is the main's own, and a placed component whose main is known, keep the row)
    && roundTrip(g(undefined), g('none')).rows.length === 1 && roundTrip(g('none'), g(undefined)).rows.length === 1
    && roundTrip(g(undefined), g('none'), { layoutUnit: true, mains: (c) => (c === 'Graphic' ? { anatomy: { root: { kind: 'container', background: 'Fill/red' } } } : null) }).rows.length === 1,
    JSON.stringify([rows(g(undefined), g('none')), rows(g('Fill/red'), g('none')), rows(noGr, g('none'))])); }

// (S2 NG-b, no-guess row 89: a drawn prop is the design's only under its exact Figma name and type, and a value only as
// spelled; one in another case was taken for it, a guess: now passed as the design spells it, the difference shown)
{ const lib = { props: { showTitle: { type: 'boolean', figma: 'title' } } }, drawn = { props: { showTitle: { type: 'boolean', figma: 'title' }, title: { type: 'string', figma: 'Title' } } };
  ok('a combination takes the drawing\'s prop of its exact Figma name and type: a boolean title beside a string Title is the boolean; one only another case spells is not taken',
    JSON.stringify(inWordsOf(lib, drawn)({ showTitle: false })) === '{"showTitle":false}'
    && JSON.stringify(inWordsOf(lib, { props: { title: drawn.props.title, show: { type: 'boolean', figma: 'TITLE' } } })({ showTitle: false })) === '{"showTitle":false}'); }
ok('inWordsOf: neither a drawn prop of another case nor one of another type is the design\'s, and an enum value is taken only as spelled',
  JSON.stringify(inWordsOf({ props: { title: { type: 'boolean', figma: 'Title', default: true } } }, { props: { words: { type: 'string', figma: 'Title' }, shown: { type: 'boolean', figma: 'title' } } })({ title: false })) === '{"title":false}'
  && JSON.stringify(inWordsOf({ props: { size: { type: 'enum', figma: 'Size', values: ['Sm', 'Md'] } } }, { props: { size: { type: 'enum', figma: 'Size', values: ['sm', 'md'] } } })({ size: 'Sm' })) === '{"size":"Sm"}');
// asked `whens`, each row carries the design's combinations it was found in (eval's gapOf holds it there); unasked, none
{ const lib = { contract: 1, component: 'Box', props: { size: { type: 'enum', values: ['s', 'l'], default: 's' } }, anatomy: { root: { kind: 'container', width: 10 } }, variants: [{ when: { size: 'l' }, set: { 'root.width': 20 } }] };
  const drawn = { ...lib, anatomy: { root: { kind: 'container', width: 10 } }, variants: [] };
  const r = roundTrip(lib, drawn, { whens: true }).rows, plain = roundTrip(lib, drawn).rows;
  ok('roundTrip, asked whens, says the combinations each row was found in; unasked, says none',
    r.length === 1 && JSON.stringify(r[0].whens) === '[{"size":"l"}]' && plain.length === 1 && !('whens' in plain[0])); }
{ // (2026-12-20) a vector placed inside an instance scaled from its main (a 14 by 24 flag at 10.5 by 18), its corners
  // rounded vertex by vertex: drawn through the placed component, its corners in the instance's pixels as the walk records
  // them ([10.5, 0, 1.5]), no paths where the reading states none; unevenly scaled, no radii
  const { ownInPlaced } = await import('./to-figma.mjs');
  const fr = [[14, 0, 2], [14, 13, 2]], paths = [{ windingRule: 'NONE', data: 'M 0 24 L 0 0 L 14 0 L 14 13 L 1.5 13 L 1.5 24 L 0 24 Z' }];
  const main = { component: 'Tele', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 14, height: 24 }, flag: { kind: 'graphic', parent: 'root', width: 14, height: 24, constraints: { horizontal: 'scale', vertical: 'scale' }, radius: 'mixed', vertexRadii: fr, paths } } };
  const at = (w, h, vr) => { const lib = { root: { kind: 'container' }, tele: { kind: 'instance', parent: 'root', component: 'Tele', width: w, height: h }, 'tele/flag': { kind: 'graphic', parent: 'tele', width: w, height: h, radius: 'mixed', ...(vr ? { vertexRadii: vr } : {}) } };
    return ownInPlaced(lib, { root: lib.root, tele: lib.tele }, (n) => (n === 'Tele' ? main : null))['tele/flag'] || {}; };
  const s = at(10.5, 18, [[10.5, 0, 1.5], [10.5, 9.75, 1.5]]), own = at(14, 24, fr), uneven = at(10.5, 24, [[10.5, 0, 2]]);
  ok('a placed vector scaled with its instance is drawn with its corners in the instance\'s pixels, no paths; at its own size its own; unevenly none',
    JSON.stringify(s.vertexRadii) === '[[10.5,0,1.5],[10.5,9.75,1.5]]' && !s.paths && JSON.stringify(own.vertexRadii) === JSON.stringify(fr) && !('vertexRadii' in uneven), JSON.stringify([s, own, uneven])); }
{ // (2026-11-27) a part inside an instance placed in another: where the inner instance states props of its own (an app
  // bar's leading icon button given Icon: account_circle), the outer one's drawing of it is not it, so the inner one fills
  // the part, its swap applied
  const { ownInPlaced } = await import('./to-figma.mjs');
  const btn = { component: 'Btn', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/star' }, 'icon/g': { kind: 'graphic', parent: 'icon', background: 'C/a' } }, variants: [] };
  const bar = { component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, lead: { kind: 'instance', parent: 'root', component: 'Btn', with: { Icon: 'star' } }, 'lead/icon': { kind: 'instance', parent: 'lead', component: 'Icons/star' }, 'lead/icon/g': { kind: 'graphic', parent: 'lead/icon', background: 'C/a' } }, variants: [] };
  const mains = (n) => ({ Btn: btn, Bar: bar })[n] || null;
  const lib = { root: { kind: 'container' }, bar: { kind: 'instance', parent: 'root', component: 'Bar' }, 'bar/lead': { kind: 'instance', parent: 'bar', component: 'Btn', with: { Icon: 'person' }, withKeys: { Icon: 'kp' } }, 'bar/lead/icon': { kind: 'instance', parent: 'bar/lead', component: 'Icons/person', key: 'kp' }, 'bar/lead/icon/g': { kind: 'graphic', parent: 'bar/lead/icon', background: 'C/b' } };
  const drawn = { root: lib.root, bar: lib.bar, 'bar/lead': lib['bar/lead'] };
  const out = ownInPlaced(lib, drawn, mains);
  ok('a part inside an inner instance that states its own props is filled by that instance, its swap applied', (out['bar/lead/icon'] || {}).key === 'kp' && /person$/i.test((out['bar/lead/icon'] || {}).component), JSON.stringify(out));
  // (2026-12-20: the swap's key is the one stated beside its value; none stated, none taken from a name built from the
  // main's own icon's folder, so the part is left missing, a gap, never filled under a guessed name)
  const { withKeys: _wk, ...unkeyedLead } = lib['bar/lead'], unkeyed = { ...lib, 'bar/lead': unkeyedLead };
  const outU = ownInPlaced(unkeyed, { root: lib.root, bar: lib.bar, 'bar/lead': unkeyedLead }, mains);
  ok('…its key the one stated beside the swap\'s value; with none stated, the part stays missing, never named from a folder', !('bar/lead/icon' in outU), JSON.stringify(outU));
  // (review: only the prop that swaps that part counts; another the inner one restates leaves it missing)
  const sized = { ...btn, props: { ...btn.props, size: { type: 'enum', figma: 'Size', values: ['s', 'l'], default: 's' } } };
  const mains2 = (n) => ({ Btn: sized, Bar: { ...bar, anatomy: { ...bar.anatomy, lead: { ...bar.anatomy.lead, with: { Icon: 'star', Size: 's' } }, 'lead/icon': { ...bar.anatomy['lead/icon'], component: 'Icons/moon' } } } })[n] || null;
  const lib2 = { ...lib, 'bar/lead': { ...lib['bar/lead'], with: { Icon: 'star', Size: 'l' } }, 'bar/lead/icon': { ...lib['bar/lead/icon'], component: 'Icons/star' } };
  const out2 = ownInPlaced(lib2, { root: lib.root, bar: lib.bar, 'bar/lead': lib2['bar/lead'] }, mains2);
  ok('…but only the prop that swaps it: another prop restated leaves a different part missing', !('bar/lead/icon' in out2), JSON.stringify(out2)); }
{ // (2026-12-20) a part inside an inner instance swapped for another component than the outer one places there (a cell's
  // icon tile swapped for another tile): the outer one's part at that path is its own tile's, never the one drawn, so the
  // inner instance fills it, at its own props (a library's table column, its tile's box read at 0 padding beside 4)
  const { ownInPlaced } = await import('./to-figma.mjs');
  const tileA = { component: 'Tile A', figma: { key: 'KA' }, props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', layout: { direction: 'row', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'inner/s' } }, variants: [] };
  const tileB = { component: 'Tile B', figma: { key: 'KB' }, props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', layout: { direction: 'row', padding: { top: 4, end: 4, bottom: 4, start: 4 } }, width: 24 } }, variants: [] };
  const cell = { component: 'Cell', props: {}, anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', component: 'Tile A', key: 'KA' }, 'slot/box': { ...tileA.anatomy.box, parent: 'slot' } }, variants: [] };
  const mains = (n, k) => [tileA, tileB, cell].find((c) => (k ? (c.figma || {}).key === k : c.component === n)) || null;
  const lib = { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' }, 'cell/slot': { kind: 'instance', parent: 'cell', component: 'Tile B', key: 'KB' }, 'cell/slot/box': { ...tileB.anatomy.box, parent: 'cell/slot' } };
  const out = ownInPlaced(lib, { root: lib.root, cell: lib.cell, 'cell/slot': lib['cell/slot'] }, mains, new Set(), { byPlace: true });
  ok('a part inside an inner instance swapped for another component is filled by that instance, never the outer one\'s own there',
    JSON.stringify((out['cell/slot/box'] || {}).layout) === JSON.stringify(tileB.anatomy.box.layout) && out['cell/slot/box'].width === 24, JSON.stringify(out['cell/slot/box']));
  // (the outer one's own there where it places that same component: its overrides still win, Figma's outermost override)
  const cellB = { ...cell, anatomy: { ...cell.anatomy, slot: { ...cell.anatomy.slot, component: 'Tile B', key: 'KB' }, 'slot/box': { ...tileB.anatomy.box, parent: 'slot', width: 30 } } };
  const mainsB = (n, k) => [tileA, tileB, cellB].find((c) => (k ? (c.figma || {}).key === k : c.component === n)) || null;
  const outB = ownInPlaced(lib, { root: lib.root, cell: lib.cell, 'cell/slot': lib['cell/slot'] }, mainsB, new Set(), { byPlace: true });
  ok('…where the outer one places that same component, its own part there still fills it', (outB['cell/slot/box'] || {}).width === 30, JSON.stringify(outB['cell/slot/box']));
  // (and under an inner instance the drawn side misses, which the library holds as another component than the outer one
  // places there: its parts are that other one's, filled from neither)
  const tileC = { ...tileA, anatomy: { ...tileA.anatomy, mark: { kind: 'instance', parent: 'box', component: 'Mark A', key: 'MA' }, 'mark/glyph': { kind: 'container', parent: 'mark', width: 16 } } };
  const cellC = { ...cell, anatomy: { ...cell.anatomy, 'slot/mark': { ...tileC.anatomy.mark, parent: 'slot/box' }, 'slot/mark/glyph': { ...tileC.anatomy['mark/glyph'], parent: 'slot/mark' } } };
  const mainsC = (n, k) => [tileC, cellC].find((c) => (k ? (c.figma || {}).key === k : c.component === n)) || null;
  const libC = { root: lib.root, cell: lib.cell, 'cell/slot': { ...lib['cell/slot'], component: 'Tile A', key: 'KA' }, 'cell/slot/mark': { kind: 'instance', parent: 'cell/slot', component: 'Mark B', key: 'MB' }, 'cell/slot/mark/glyph': { kind: 'container', parent: 'cell/slot/mark', width: 14 } };
  const outC = ownInPlaced(libC, { root: libC.root, cell: libC.cell, 'cell/slot': libC['cell/slot'] }, mainsC, new Set(), { byPlace: true });
  ok('…and a part under an instance the drawn side misses, the library\'s another component there, is filled from neither', !('cell/slot/mark/glyph' in outC), JSON.stringify(outC['cell/slot/mark/glyph'])); }
{ // (2026-12-20) an icon button placed in a host, its content icon swapped by an instance-swap property: a reading that
  // draws the button whole states the swap's value and no key (no child read to key it by), the library's same instance
  // the same value with its key beside it; the swap's target is that key's, so the icon is filled (a section's pagination
  // arrow left missing beside it)
  const { ownInPlaced } = await import('./to-figma.mjs');
  const btn = { component: 'Btn', figma: { key: 'KB' }, props: { icon: { type: 'instance', figma: 'Icon (16)', swaps: ['content/icon'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, content: { kind: 'container', parent: 'root', layout: { direction: 'row' }, order: 0 }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/star', key: 'ks', width: 16, height: 16, order: 0 } }, variants: [] };
  const mains = (n, k) => ((k ? k === 'KB' : n === 'Btn') ? btn : null);
  const next = { kind: 'instance', parent: 'root', component: 'Btn', key: 'KB', with: { 'Icon (16)': 'arrow-right' } };
  const lib = { root: { kind: 'container' }, next: { ...next, withKeys: { 'Icon (16)': 'ar' } }, 'next/content': { kind: 'container', parent: 'next', layout: { direction: 'row' }, order: 0 }, 'next/content/arrowRight': { kind: 'instance', parent: 'next/content', component: 'Icon/arrow-right', key: 'ar', width: 16, height: 16, order: 0, name: 'arrow-right' } };
  const out = ownInPlaced(lib, { root: lib.root, next, 'next/content': lib['next/content'] }, mains, new Set(), { byPlace: true });
  ok('a placed icon button\'s swapped icon, its value the library\'s there, takes the key the library states beside it: filled', (out['next/content/arrowRight'] || {}).key === 'ar', JSON.stringify(out['next/content/arrowRight']));
  // (the reading's value another than the library's: no key taken, the part left missing, a row)
  const outO = ownInPlaced(lib, { root: lib.root, next: { ...next, with: { 'Icon (16)': 'arrow-left' } }, 'next/content': lib['next/content'] }, mains, new Set(), { byPlace: true });
  ok('…its value another than the library\'s: no key taken, left missing', !('next/content/arrowRight' in outO), JSON.stringify(outO['next/content/arrowRight'])); }
{ // (2026-12-20) a host that overrides the colour of its placed icon button's glyph, the button's icon swapped by the
  // button's own prop: Figma keeps an override across a swap where the layers' names match
  // (help.figma.com/hc/en-us/articles/360039150733), so the glyph is the host's colour, never the button's own beside it
  const { ownInPlaced } = await import('./to-figma.mjs');
  const btn = { component: 'Btn', figma: { key: 'KB' }, props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/star', key: 'ks' }, 'icon/g': { kind: 'graphic', parent: 'icon', background: 'C/btn', name: 'g' } }, variants: [] };
  const bar = { component: 'Bar', figma: { key: 'KR' }, props: {}, anatomy: { root: { kind: 'container' }, lead: { kind: 'instance', parent: 'root', component: 'Btn', key: 'KB', with: { Icon: 'star' } }, 'lead/icon': { kind: 'instance', parent: 'lead', component: 'Icons/star', key: 'ks' }, 'lead/icon/g': { kind: 'graphic', parent: 'lead/icon', background: 'C/bar', name: 'g' } }, variants: [] };
  const mains = (n, k) => [btn, bar].find((c) => (k ? c.figma.key === k : c.component === n)) || null;
  const lead = { kind: 'instance', parent: 'bar', component: 'Btn', key: 'KB', with: { Icon: 'person' }, withKeys: { Icon: 'kp' } };
  const lib = { root: { kind: 'container' }, bar: { kind: 'instance', parent: 'root', component: 'Bar', key: 'KR' }, 'bar/lead': lead, 'bar/lead/icon': { kind: 'instance', parent: 'bar/lead', component: 'Icons/person', key: 'kp' }, 'bar/lead/icon/g': { kind: 'graphic', parent: 'bar/lead/icon', background: 'C/bar', name: 'g' } };
  const out = ownInPlaced(lib, { root: lib.root, bar: lib.bar, 'bar/lead': lead }, mains);
  ok('a glyph its host recolours inside a placed button whose icon the button swaps keeps the host\'s colour, Figma\'s override kept across the swap', (out['bar/lead/icon/g'] || {}).background === 'C/bar', JSON.stringify(out['bar/lead/icon/g']));
  // (the host stating the button's own colour there overrides nothing: the button's own fills it)
  const mainsS = (n, k) => [btn, { ...bar, anatomy: { ...bar.anatomy, 'lead/icon/g': { ...bar.anatomy['lead/icon/g'], background: 'C/btn' } } }].find((c) => (k ? c.figma.key === k : c.component === n)) || null;
  const outS = ownInPlaced({ ...lib, 'bar/lead/icon/g': { ...lib['bar/lead/icon/g'], background: 'C/btn' } }, { root: lib.root, bar: lib.bar, 'bar/lead': lead }, mainsS);
  ok('…the host stating the button\'s own colour there: the button\'s own', (outS['bar/lead/icon/g'] || {}).background === 'C/btn', JSON.stringify(outS['bar/lead/icon/g'])); }
{ // (2026-12-18) a 16 drawing swapped into an icon's 12 slot, its layers a box and a glyph: a reading from code draws it as a
  // mark at 12 and says none of its insides, so each is filled at the drawing's own size at that box (12/16), as the
  // mark draws the whole drawing, never at its own 16; a drawing placed at its own box keeps its sizes
  const { ownInPlaced } = await import('./to-figma.mjs');
  const chev = { component: 'Chev', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, box: { kind: 'container', parent: 'root', width: 13, height: 7, order: 0 }, 'box/glyph': { kind: 'graphic', parent: 'box', width: 13, height: 7, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/icon', order: 0 } }, variants: [] };
  const icon = { component: 'Icon', props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['slot'] } }, anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', component: 'Chev', width: 12, height: 12, order: 0 } }, variants: [] };
  const mains = (n) => ({ Chev: chev, Icon: icon })[n] || null;
  const lib = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', order: 0 }, 'i/slot': { kind: 'instance', parent: 'i', component: 'Chev', width: 12, height: 12, order: 0 }, 'i/slot/box': { kind: 'container', parent: 'i/slot', width: 9.75, height: 5.25, order: 0 }, 'i/slot/box/glyph': { kind: 'graphic', parent: 'i/slot/box', width: 9.75, height: 5.25, background: 'C/icon', order: 0 } };
  const out = ownInPlaced(lib, { root: lib.root, i: lib.i, 'i/slot': lib['i/slot'] }, mains);
  // (review of 2026-12-18: a part the walk states no constraint for is MIN, the walk omitting MIN/MIN, and MIN keeps its
  // size (figma-fact resize-moves-absolute-by-constraint); one inside a box that kept its size is not resized either)
  ok('a drawing placed at another box than its own: a part of default constraints keeps its own size, and so does what it holds',
    out['i/slot/box'].width === 13 && out['i/slot/box'].height === 7 && out['i/slot/box/glyph'].width === 13 && out['i/slot/box/glyph'].height === 7, JSON.stringify(out));
  const scaled = { ...chev, anatomy: { ...chev.anatomy, box: { ...chev.anatomy.box, constraints: { horizontal: 'scale', vertical: 'scale' } } } };
  const sc = ownInPlaced(lib, { root: lib.root, i: lib.i, 'i/slot': lib['i/slot'] }, (n) => ({ Chev: scaled, Icon: icon })[n] || null);
  ok('…and a part that scales, with what scales in it, is filled at that box\'s share of its root',
    sc['i/slot/box'].width === 9.75 && sc['i/slot/box'].height === 5.25 && sc['i/slot/box/glyph'].width === 9.75 && sc['i/slot/box/glyph'].height === 5.25, JSON.stringify(sc));
  const at16 = { ...lib, 'i/slot': { ...lib['i/slot'], width: 16, height: 16 } };
  const own = ownInPlaced(at16, { root: lib.root, i: lib.i, 'i/slot': at16['i/slot'] }, mains);
  ok('…and one placed at its own box keeps its own sizes', own['i/slot/box'].width === 13 && own['i/slot/box/glyph'].height === 7, JSON.stringify(own));
  // (review of 2026-12-18: the drawing placed itself, a part's constraint scale one way and min the other: scaled that
  // way alone; a min both ways keeps its own size)
  const held = (h, v) => ({ ...chev, anatomy: { ...chev.anatomy, box: { ...chev.anatomy.box, constraints: { horizontal: h, vertical: v } } } });
  const placed = (c) => { const ms = (n) => ({ Chev: c })[n] || null, L = { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Chev', width: 12, height: 12, order: 0 }, 'c/box': { kind: 'container', parent: 'c', width: 1, height: 1, order: 0 } }; return ownInPlaced(L, { root: L.root, c: L.c }, ms)['c/box']; };
  const sm = placed(held('scale', 'min')), mm = placed(held('min', 'min'));
  ok('…by scale only the way its constraint scales; a min way keeps its own size', sm.width === 9.75 && sm.height === 7 && mm.width === 13 && mm.height === 7, JSON.stringify([sm, mm])); }
{ // (2026-12-15, report 946f171c, a side panel section's pagination) a reading from code places an icon button given Icon
  // (16) arrow-right, an icon the library holds no contract for; the design walks the swapped-in icon under its own name
  // (content/arrowRight) and its lone glyph in the colour the button gives it. The part filled by place is followed down:
  // its glyph is the button's content/icon/icon, so the colour is said on both sides, never a row (the arrow's own
  // drawing a hair off the button's plus, as walked, so the design lists the button's insides and the reading fills them;
  // the icon left closed, as eval's self leg compares it, its glyph's box its component's)
  const ib = { contract: 1, component: 'Icon button', figma: { key: 'ib' }, props: { icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['content/icon'] }, hierarchy: { type: 'enum', values: ['primary', 'secondary'], default: 'primary', figmaValues: ['Primary', 'Secondary'], figma: 'Hierarchy' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, content: { kind: 'container', parent: 'root', layout: { direction: 'row' }, order: 0 }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/plus', key: 'plus', with: { Size: '16' }, width: 16, height: 16, order: 0, swappedBy: 'icon16' }, 'content/icon/icon': { kind: 'graphic', parent: 'content/icon', width: 10.666667, height: 10.666667, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/inverse', order: 0, absolute: { x: 2.666667, y: 2.666667 } } },
    variants: [{ when: { hierarchy: 'secondary' }, set: { 'content/icon/icon.background': 'C/strong' } }] };
  const mains = (n, k) => (n === 'Icon button' || k === 'ib' ? ib : null);
  const host = { kind: 'instance', parent: 'root', component: 'Icon button', key: 'ib', order: 0 };
  const design = { contract: 1, component: 'Section', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' } },
    next: { ...host, with: { 'Icon (16)': 'arrow-right', Hierarchy: 'Secondary' }, withKeys: { 'Icon (16)': 'ar' } },
    'next/content': { kind: 'container', parent: 'next', layout: { direction: 'row' }, order: 0 },
    'next/content/arrowRight': { kind: 'instance', parent: 'next/content', component: 'Icon/arrow-right', key: 'ar', with: { Size: '16' }, width: 16, height: 16, order: 0, name: 'arrow-right' },
    'next/content/arrowRight/icon': { kind: 'graphic', parent: 'next/content/arrowRight', width: 10.666667, height: 10.666541, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/strong', order: 0, absolute: { x: 2.666667, y: 2.666729 } } } };
  const read = (w) => ({ contract: 1, component: 'Section', code: { from: 'code' }, props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, next: { ...host, with: w, withKeys: { 'Icon (16)': 'ar' } } } });
  // (the reading carries the swap's key beside its value, as from-code reads it (its withKeys), which names the part)
  const rows = roundTrip(design, read({ 'Icon (16)': 'arrow-right', Hierarchy: 'Secondary' }), { mains, layoutUnit: true, opened: new Set() }).rows;
  ok('a glyph inside an icon a placed component\'s prop swaps in, found by place in a reading from code, is filled at its colour there: no row', !rows.length, JSON.stringify(rows));
  // (the colour is still compared: the button at another hierarchy colours it otherwise, a row at the icon)
  const other = roundTrip(design, read({ 'Icon (16)': 'arrow-right', Hierarchy: 'Primary' }), { mains, layoutUnit: true, opened: new Set() }).rows;
  ok('…placed at props that colour it otherwise, the colour is a row', other.some((r) => /^next\/content\/arrowRight(\/icon)?\.background$/.test(r.at)), JSON.stringify(other)); }
{ // (2026-11-28, a checkbox group's rows: a layer inside a placed instance at its component's own modes is the same
  // whether a side says them or leaves them unsaid, as the walk does; another mode stays a row)
  const { roundTrip: rt, ownModes } = await import('./to-figma.mjs');
  const box = { contract: 1, component: 'Box', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'container', parent: 'root', order: 0, width: 'hug', modes: { ai: 'no-ai' } } }, variants: [] };
  const mains = (n) => ({ Box: box })[n] || null;
  const side = (row) => ({ contract: 1, component: 'Group', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', order: 0, component: 'Box' }, 'box/row': { kind: 'container', parent: 'box', order: 0, width: 'fill', ...row } }, variants: [] });
  ok('a layer inside a placed instance at its component\'s own modes, said on one side and unsaid on the other, raises no row', !rt(side({}), side({ modes: { ai: 'no-ai' } }), { mains }).rows.length, JSON.stringify(rt(side({}), side({ modes: { ai: 'no-ai' } }), { mains }).rows));
  ok('…one in another mode than its component\'s raises the row', rt(side({ modes: { ai: 'layer-only' } }), side({ modes: { ai: 'no-ai' } }), { mains }).rows.some((r) => /box\/row\.modes/.test(r.at)));
  { // (a layer the instance names otherwise, matched to its component's part as derive matches it)
    const renamed = (row) => ({ contract: 1, component: 'Group', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', order: 0, component: 'Box' }, 'box/line': { kind: 'container', parent: 'box', order: 0, width: 'fill', ...row } }, variants: [] });
    ok('…and so does one the instance names otherwise, matched to its component\'s part', !rt(renamed({}), renamed({ modes: { ai: 'no-ai' } }), { mains }).rows.length, JSON.stringify(rt(renamed({}), renamed({ modes: { ai: 'no-ai' } }), { mains }).rows)); }
  ok('…and a placed instance\'s own modes are kept', !!ownModes({ root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Box', modes: { ai: 'no-ai' } } }, mains).box.modes); }
// an effect with no style, its layers compared field by field: a colour in any spelling and a px to its read are the same,
// another blur a row at that layer's field (2026-11-28)
{ const { roundTrip: rt } = await import('./to-figma.mjs');
  const one = (shadow) => ({ contract: 1, component: 'G', props: {}, anatomy: { root: { kind: 'container', shadow } }, variants: [] });
  const lib = one({ layers: [{ type: 'DROP_SHADOW', x: 0, y: 2.5, blur: 6, spread: 0, color: 'rgb(0 0 0 / 0.25)' }] });
  const same = rt(lib, one({ layers: [{ type: 'DROP_SHADOW', x: 0, y: 2.5, blur: 6, spread: 0, color: 'rgba(0, 0, 0, 0.25)' }] }), { layoutUnit: true });
  const other = rt(lib, one({ layers: [{ type: 'DROP_SHADOW', x: 0, y: 2.5, blur: 8, spread: 0, color: 'rgba(0, 0, 0, 0.25)' }] }), { layoutUnit: true });
  ok('an effect with no style read back in another colour spelling is the same; another blur is a row at that field',
    same.rows.length === 0 && other.rows.length === 1 && other.rows[0].at === 'root.shadow.layers.0.blur', JSON.stringify([same.rows, other.rows])); }
{ // a part whose point no tree records where the drawing draws it (a boolean off by default, its tree walked from a copy
  // 400 wide with no constraint recorded: placeUnrecorded with the boolean on) is drawn centred in its parent, out of
  // the flow, and the plan says so in a note, never a point guessed
  const { createRequire } = await import('node:module');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const box = (name, w, h, x, y) => ({ name, type: 'FRAME', w, h, x, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const group = (kids, w, h, rootW) => ({ name: 'Group', type: 'FRAME', w, h, x: (rootW - w) / 2, y: 30, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/HUG', absolute: true, children: kids });
  const tree = (name, kids, w, h, rootW) => ({ name, type: 'COMPONENT', w: rootW, h: 240, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [group(kids, w, h, rootW)] });
  const offSpec = { name: 'Panel', id: '9:7', props: { 'Show trail': 'BOOLEAN', Size: ['md'] }, links: { 'Show trail': { kind: 'visible', layers: [['Group', 'Trail']] } },
    variants: [tree('Size=md', [box('Lead', 24, 24, 0, 0)], 24, 24, 120), tree('Size=md, Show trail=True', [box('Lead', 24, 24, 20, 0), box('Trail', 64, 64, 0, 28)], 64, 92, 400)] };
  const pl = plan(derive(offSpec)), g = pl.variants.find((v) => /Show trail=True/.test(v.name)).anatomy.group;
  ok('a part placed nowhere recorded where it is drawn is said in the plan\'s notes, drawn out of the flow with no point',
    g.placeUnrecorded === true && g.absolute == null && g.position === 'absolute' && pl.unplaced.length === 1 && /^group at .*placeUnrecorded/.test(pl.unplaced[0]), JSON.stringify([g, pl.unplaced]));
  // held to a reading that places it: a hand-built unit check (the derived contract with the part given a point and the
  // constraints a reading reads back from its insets; test-from-code.mjs holds a real reading to the same): one row on
  // placeUnrecorded naming what it leaves unchecked, the point and constraints not compared
  const lib = derive(offSpec), read = JSON.parse(JSON.stringify(lib));
  for (const v of read.variants) if (v.set && v.set['group.placeUnrecorded']) { delete v.set['group.placeUnrecorded']; v.set['group.absolute'] = { x: 28, y: 30 }; v.set['group.constraints'] = { horizontal: 'center', vertical: 'min' }; }
  const held = roundTrip(lib, read).rows;
  ok('…and held to a reading that places it, one row on placeUnrecorded, its point and constraints not compared',
    held.length === 1 && held[0].at === 'group.placeUnrecorded' && JSON.stringify(held[0].library) === '{"placeUnrecorded":true,"notChecked":["absolute","constraints","a width or height its stretched insets give"]}', JSON.stringify(held));
  // in a root no auto layout places (layout none): the plan says it there too, as the drawing centres it there
  const flat = JSON.parse(JSON.stringify(offSpec)); for (const v of flat.variants) { v.layout = 'NONE'; delete v.pad; delete v.gap; delete v.align; }
  const pn = plan(derive(flat));
  ok('…and one in a parent no auto layout places is said in the plan\'s notes too', pn.unplaced.length === 1 && /^group at .*placeUnrecorded/.test(pn.unplaced[0]), JSON.stringify(pn.unplaced)); }

// 2026-11-30: a text's typography as the library sets it. A label with no style binds its family to a variable on the
// layer (read back with no binding, every variant), and a placed cell's text takes another style than its main's
// (read back in the main's). The variable's field is the one its scopes name, never guessed from its name
{ const tokens = { collections: {
    Type: { scopes: { 'Font Family/Heading': ['FONT_FAMILY'], 'Font Any': ['ALL_SCOPES'], 'Size/two': ['FONT_SIZE', 'LINE_HEIGHT'], 'Size/unkeyed': ['FONT_SIZE'] }, keys: { 'Font Family/Heading': 'k-ff', 'Font Any': 'k-any' } },
    Colour: { scopes: { 'Ink/fg': ['TEXT_FILL'], 'Ink/line': ['ALL_SCOPES'], 'Shade/x': ['TEXT_FILL'] }, keys: { 'Ink/fg': 'k-ink' } } } };
  const text = (e) => plan({ contract: 1, component: 'T', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', ...e } }, variants: [] });
  const tv = textVarsOf(text({ typography: 'literal 11/16 bold Brand Sans', color: 'Ink/fg', border: { color: 'Ink/line' }, collections: { 'Font Family/Heading': 'Type', 'Font Any': 'Type', 'Size/two': 'Type', 'Shade/x': 'Colour', 'Ink/fg': 'Colour', 'Ink/line': 'Colour', 'Gone/x': 'Nowhere' } }), tokens);
  ok('a literal text\'s typography variables: each on the one text field its scopes name, keyed in the collection the layer names; several, all or no text scopes, no field (said); its own colours and an unknown collection left out',
    JSON.stringify(tv) === JSON.stringify({ 'Font Family/Heading': { field: 'fontFamily', key: 'k-ff', collection: 'Type' }, 'Font Any': { field: null, key: 'k-any', collection: 'Type' }, 'Size/two': { field: null, key: null, collection: 'Type' }, 'Shade/x': { field: null, key: null, collection: 'Colour' } }), JSON.stringify(tv));
  ok('…a styled text takes them from its style: none', JSON.stringify(textVarsOf(text({ typography: 'Body/S', collections: { 'Font Family/Heading': 'Type' } }), tokens)) === '{}');
  // the drawing, against a stand-in for Figma deep enough to draw one variant: what it binds and which styles it sets
  const log = [], pd = { 'to-figma-running': '1' };
  let ids = 0;
  const mk = (type, extra = {}) => {
    const t = { type, id: `n${++ids}`, name: '', children: [], parent: null, boundVariables: {}, fills: [], strokes: [], effects: [], textStyleId: '', fontName: { family: 'Inter', style: 'Regular' }, characters: '', layoutMode: 'NONE', width: 10, height: 10, componentProperties: {}, componentPropertyDefinitions: {}, variantProperties: {}, ...extra,
      appendChild(c) { c.parent = this; this.children.push(c); }, insertChild(i, c) { c.parent = this; this.children.splice(i, 0, c); }, resize(w, h) { this.width = w; this.height = h; },
      setBoundVariable(f, v) { log.push(`bind ${this.name}.${f} ${v.key}`); }, async setTextStyleIdAsync(id) { log.push(`style ${this.name} ${id}`); this.textStyleId = id; }, remove() {},
      getSharedPluginData: () => '', setSharedPluginData() {}, findAll: () => [], findAllWithCriteria: () => [], findOne: () => null, getRangeAllFontNames() { return [this.fontName]; } };
    // (any other call a drawing makes on a node, a no-op)
    return new Proxy(t, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(set|get|create|add|remove|find)/.test(k) ? () => undefined : undefined) });
  };
  const main = mk('COMPONENT', { name: 'Cell', key: 'k-cell' });
  let mainStyle = 'S:k-main';
  main.createInstance = () => { const i = mk('INSTANCE', { name: 'Cell' }); i.getMainComponentAsync = async () => main; i.appendChild(mk('TEXT', { name: 'Text', textStyleId: mainStyle })); return i; };
  // (the main's style, and a lent copy of the cell's style under another id)
  const named = { 'S:k-main': { id: 'S:k-main', name: 'Body/M' }, 'S:lent': { id: 'S:lent', name: 'Body/S' } };
  const saved = globalThis.figma;
  globalThis.figma = { root: { children: [], getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData(ns, k, v) { pd[k] = v; } }, currentPage: mk('PAGE'), mixed: Symbol('mixed'),
    createText: () => mk('TEXT'), createComponent: () => mk('COMPONENT'), createFrame: () => mk('FRAME'), combineAsVariants: (cs) => { const s = mk('COMPONENT_SET'); cs.forEach((c) => s.appendChild(c)); return s; },
    loadFontAsync: async () => {}, listAvailableFontsAsync: async () => [{ fontName: { family: 'Brand Sans', style: 'Bold' } }], getStyleByIdAsync: async (id) => named[id] || null,
    importStyleByKeyAsync: async (k) => ({ id: `S:${k}`, key: k, name: k, fontName: { family: 'Inter', style: 'Regular' } }),
    importComponentByKeyAsync: async () => main, importComponentSetByKeyAsync: async () => { throw new Error('a component, not a set'); },
    variables: { importVariableByKeyAsync: async (k) => ({ id: `V:${k}`, key: k, name: k }), getVariableByIdAsync: async () => null, setBoundVariableForPaint: (p) => p, createVariableAlias: () => ({}) } };
  // (ownFile: the drawing in the library's own file, its component Tag binding these variables on its own layers, two of
  // one name in two collections both called Type)
  const twins = { 'V:a': { id: 'V:a', key: 'k-a', name: 'Font Family/Heading', variableCollectionId: 'C:1' }, 'V:b': { id: 'V:b', key: 'k-b', name: 'Font Family/Heading', variableCollectionId: 'C:2' } };
  const ownFile = (on) => {
    const own = { type: 'COMPONENT_SET', name: 'Tag', parent: { type: 'PAGE', getSharedPluginData: () => '' }, boundVariables: {}, fills: [], strokes: [],
      findAll: () => Object.keys(twins).map((id) => ({ type: 'TEXT', parent: own, boundVariables: { fontFamily: { type: 'VARIABLE_ALIAS', id } }, fills: [], strokes: [] })) };
    Object.assign(figma.root, { findAllWithCriteria: () => (on ? [own] : []) });
    Object.assign(figma, { getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [] });
    Object.assign(figma.variables, { getLocalVariablesAsync: async () => [], getVariableByIdAsync: async (id) => twins[id] || null, getVariableCollectionByIdAsync: async () => ({ name: 'Type', modes: [] }) });
  };
  const drawn = async (cellStyle, { vars = {}, label = {}, textVars = true, gap = 0, own = false, tv = (x) => x } = {}) => {
    log.length = 0;
    ownFile(own);
    const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap, padding: { top: 0, end: 0, bottom: 0, start: 0 } } },
      label: { kind: 'text', parent: 'root', name: 'Label', typography: 'literal 11/16 bold Brand Sans', collections: { 'Font Family/Heading': 'Type', 'Ink/fg': 'Colour' }, color: 'Ink/fg', content: 'Hi', order: 0, ...label },
      cell: { kind: 'instance', parent: 'root', component: 'Cell', key: 'k-cell', order: 1 }, 'cell/text': { kind: 'text', parent: 'cell', name: 'Text', typography: cellStyle, content: '{x}' } }, variants: [] };
    const out = await run('const __token = 1;\n' + pluginCode(c, { vars: { 'Ink/fg': 'k-ink', ...vars }, ...(own && { ownFile: true }), ...(textVars && { textVars: tv(textVarsOf(plan(c), tokens)) }), styles: { 'Body/S': 'k-body', 'Body/M': 'k-main' }, variants: { Cell: { Cell: 'k-cell' } } }));
    return [...log, ...out.missing];
  };
  try {
    const set = await drawn('Body/S');
    // covers to-figma: text-style bound-text-fields
    ok('the drawing binds a literal text\'s family variable on the layer, and sets a placed text\'s own style over its main\'s', set.some((x) => /^bind .*\.fontFamily k-ff$/.test(x)) && set.includes('style Text S:k-body'), set);
    const same = await drawn('Body/M');
    // covers to-figma: text-style
    ok('…a placed text already in the style the design names keeps it: no override set', !same.some((x) => /^style Text/.test(x)), same);
    mainStyle = 'S:lent';
    const lent = await drawn('Body/S');
    mainStyle = 'S:k-main';
    // covers to-figma: text-style
    ok('…the placed text\'s style held by name too: a lent copy of the named style under another id is kept, nothing said', !lent.some((x) => /^style Text|Body\/S/.test(x)), lent);
    const literal = await drawn('literal 12/16 regular Inter');
    ok('…the design\'s own values on a placed text whose main is styled are said, not left silently', literal.some((x) => /^Text \(literal 12\/16 regular Inter over its main's style Body\/M/.test(x)), literal);
    const face = { fontFamily: { token: 'Font Family/Heading' }, fontSize: 12, fontWeight: 700 }, over = await drawn(face, { vars: { 'Font Family/Heading': 'k-ff' } });
    mainStyle = '';
    const open = await drawn(face, { vars: { 'Font Family/Heading': 'k-ff' } });
    mainStyle = 'S:k-main';
    ok('…nor one held by its fields; over a main with no style its token is bound on the placed text, or said where its font is not to be had', over.some((x) => /^Text \(\{.*over its main's style Body\/M/.test(x)) && open.some((x) => /^Text's fontFamily Font Family\/Heading \(a font of it did not load: not bound\)/.test(x)) && ![...over, ...open].some((x) => /object Object/.test(x)), [over, open]);
    const byName = await drawn('Body/S', { vars: { 'Font Family/Heading': 'k-wrong' }, gap: 'Font Family/Heading' });
    // covers to-figma: bound-text-fields var-float
    ok('…a text variable is bound by its own collection\'s key, and the same name bound elsewhere (a gap) by the key the rest of the drawing has for it',
      byName.some((x) => /^bind .*\.fontFamily k-ff$/.test(x)) && byName.some((x) => /^bind .*\.itemSpacing k-wrong$/.test(x)) && !byName.some((x) => /fontFamily k-wrong/.test(x)), byName);
    const dropped = await drawn('Body/S', { label: { collections: { 'Font Family/Heading': 'Type', 'Ink/fg': 'Colour', 'Gone/x': 'Nowhere' } } });
    ok('…a name the layer binds whose collection or scopes the tokens lack is said, its colour not', dropped.some((x) => /^Gone\/x on Label \(its collection or scopes not in the snapshot/.test(x)) && !dropped.some((x) => /^Ink\/fg on/.test(x)), dropped);
    const twin = await drawn('Body/S', { own: true, tv: (x) => ({ ...x, 'Font Family/Heading': { ...x['Font Family/Heading'], key: null } }) });
    ok('…in the library\'s own file, two bound of the name in collections of that name and no key to tell them: said, neither taken', twin.some((x) => /^Font Family\/Heading \(of Type: 2 bound here/.test(x)) && !twin.some((x) => /fontFamily/.test(x)), twin);
    const keyed = await drawn('Body/S', { own: true, tv: (x) => ({ ...x, 'Font Family/Heading': { ...x['Font Family/Heading'], key: 'k-b' } }) });
    // covers to-figma: bound-text-fields
    ok('…and the one the key names where it names one', keyed.some((x) => /^bind .*\.fontFamily k-b$/.test(x)), keyed);
    const unkeyed = await drawn('Body/S', { label: { collections: { 'Size/unkeyed': 'Type', 'Shade/x': 'Colour' } } });
    ok('…one with no key and none bound in its collection, and one whose scopes name no text field, are each said', unkeyed.some((x) => /^Size\/unkeyed \(of Type: no key/.test(x)) && unkeyed.some((x) => /^Shade\/x \(bound on Label: its scopes name no one text field/.test(x)), unkeyed);
    const bare = await drawn('Body/S', { textVars: false });
    ok('…code printed with no text variables handed in says each it leaves unbound, never its colour', bare.some((x) => /^Font Family\/Heading on Label \(no text variables handed in/.test(x)) && !bare.some((x) => /^Ink\/fg on/.test(x)), bare);
    // a line the library drew as Figma's line (a divider): drawn with the contract's stroke, weight, align, dash and cap,
    // and no fill; a line has no corners, smoothing or clip, so none is set on it
    let line = null, lines = 0;
    figma.createLine = () => { lines++; return (line = mk('LINE', { strokeWeight: 1, strokeAlign: 'CENTER', strokeCap: 'NONE', dashPattern: [], topLeftRadius: 0, cornerSmoothing: 0, clipsContent: false })); };
    ownFile(false);
    const rule = (part) => ({ contract: 1, component: 'Rule', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, line: { kind: 'graphic', parent: 'root', name: 'Line', shape: 'line', width: 120, ...part } }, variants: [] });
    await run('const __token = 1;\n' + pluginCode(rule({ background: '#00ff00', radius: 4, smoothing: 0.6, overflow: 'hidden', border: { color: '#ff0000', width: 2, align: 'inside', dash: [6, 2], cap: 'round' } }), {}));
    const s = line && line.strokes[0];
    // covers to-figma: stroke-solid stroke-weight stroke-inside stroke-dash stroke-cap
    ok('a contract line part is drawn as Figma\'s line with its stroke, weight, align, dash and cap, and no fill; its corners, smoothing and clip untouched',
      !!s && s.type === 'SOLID' && Math.round(s.color.r * 255) === 255 && s.color.g === 0 && line.strokeWeight === 2 && line.strokeAlign === 'INSIDE'
      && JSON.stringify(line.dashPattern) === '[6,2]' && line.strokeCap === 'ROUND' && line.fills.length === 0 && line.width === 120 && line.height === 0
      && line.topLeftRadius === 0 && line.cornerSmoothing === 0 && line.clipsContent === false,
      line && { strokes: line.strokes, weight: line.strokeWeight, align: line.strokeAlign, dash: line.dashPattern, cap: line.strokeCap, fills: line.fills, w: line.width, h: line.height, r: line.topLeftRadius, sm: line.cornerSmoothing, clip: line.clipsContent });
    // a dash the code states as `dashed` alone is drawn as Chrome draws a dashed border of that width, measured (dashedFor's probe):
    // width 1 -> dash 3 gap 2; 2 -> 6, 4; 3 -> 6, 3; 4 -> 8, 4; 6 -> 12, 6; 8 -> 16, 9 (a gap stretched to fit the edge, within 1px)
    ok('a dashed border with no stated length is drawn at the dash and gap Chrome draws at its width', [[1, 3, 2], [2, 6, 4], [3, 6, 3], [4, 8, 4], [6, 12, 6], [8, 16, 9]].every(([w, d, g]) => { const p = dashedFor(w); return p[0] === d && Math.abs(p[1] - g) <= 1; }) && dashedFor(0)[0] === 3);
    // one pattern for the box: a border of mixed side widths is dashed at its widest side's
    line = null;
    await run('const __token = 1;\n' + pluginCode(rule({ border: { color: '#ff0000', width: [1, 0, 4, 0], dash: 'dashed' } }), {}));
    ok('…and a border of sides 1, 0, 4 and 0 is one pattern, the widest side\'s ([8,4])', !!line && JSON.stringify(line.dashPattern) === '[8,4]', line && line.dashPattern);
    for (const [w, want] of [[1, '[3,2]'], [3, '[6,3]']]) {
      line = null;
      await run('const __token = 1;\n' + pluginCode(rule({ border: { color: '#ff0000', width: w, dash: 'dashed' } }), {}));
      ok(`…on the part drawn, a ${w}px one is ${want}, never a fixed [4,4]`, !!line && JSON.stringify(line.dashPattern) === want, line && line.dashPattern);
    }
    // (a line read from code with a bottom border only: its one weight is that side's, never the top's 0)
    for (const w of [1, 3]) {
      line = null;
      await run('const __token = 1;\n' + pluginCode(rule({ border: { color: '#ff0000', width: [0, 0, w, 0] } }), {}));
      // covers to-figma: stroke-weight
      ok(`…a line whose border has one side only takes that side's weight (${w})`, !!line && line.strokeWeight === w && line.strokes.length === 1, line && { weight: line.strokeWeight, strokes: line.strokes });
    }
    lines = 0; figma.createVector = () => mk('VECTOR');
    const held = rule({ border: { color: '#ff0000', width: 1 } });
    held.anatomy.dot = { kind: 'graphic', parent: 'line', name: 'Dot', width: 4, height: 4 };
    await run('const __token = 1;\n' + pluginCode(held, {}));
    ok('…a line part that holds parts is not drawn as Figma\'s line, which holds none', lines === 0, lines);
  } finally { globalThis.figma = saved; } }

// a boolean a contract read from Figma holds as a property (no axis: true) stays one, though its variant moves another
// layer; one from code is an axis where it styles, and one Figma made an axis stays one (carbon's Button Resizer, 2026-12-08)
{ const c = (extra = {}, prop = {}) => ({ contract: 1, component: 'B', figma: { name: 'B', key: 'k1', id: '1:1' }, ...extra, props: { resizer: { type: 'boolean', default: false, figma: 'Resizer', shows: ['resizer'], ...prop } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, icon: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: 92, y: 16, end: 16, bottom: 16 }, constraints: { horizontal: 'max', vertical: 'center' } } },
    variants: [{ when: { resizer: true }, set: { 'icon.absolute': { x: 128, y: 16, end: 16, bottom: 16 } }, add: { resizer: { kind: 'graphic', parent: 'root', width: 36 } } }] });
  const kinds = (x) => { const p = plan(x); return [p.booleans.map((b) => b.key).join(), p.axes.join()]; };
  ok('a Figma property stays a boolean though its variant moves a layer; from code, unkeyed, a Figma axis, one that also restyles or removes, or moves a layer its constraints do not bring back, it is an axis',
    JSON.stringify(kinds(c())) === JSON.stringify(['resizer', '']) && JSON.stringify(kinds(c({ figma: undefined }))) === JSON.stringify(['', 'Resizer']) && JSON.stringify(kinds(c({ code: { from: 'code' } }))) === JSON.stringify(['', 'Resizer'])
    && JSON.stringify(kinds(c({}, { axis: true }))) === JSON.stringify(['', 'Resizer'])
    // (one whose variant also sets a fill, a size, or takes a layer away when on, keeps its axis: a property cannot draw that)
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], set: { ...c().variants[0].set, 'root.background': '#f00' } }] })) === JSON.stringify(['', 'Resizer'])
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], set: { ...c().variants[0].set, 'icon.width': 20 } }] })) === JSON.stringify(['', 'Resizer'])
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], remove: ['icon'] }] })) === JSON.stringify(['', 'Resizer'])
    // (a place its constraints do not bring back, pinned to the start and moved along, keeps the axis: the base's is the one drawn)
    && JSON.stringify(kinds({ ...c(), anatomy: { ...c().anatomy, icon: { ...c().anatomy.icon, constraints: { horizontal: 'min', vertical: 'center' } } } })) === JSON.stringify(['', 'Resizer'])
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], set: { 'icon.absolute': { x: 128, y: 16, end: 20, bottom: 16 } } }] })) === JSON.stringify(['', 'Resizer'])
    // (kept within the measure's tolerance, a pinned end read at 16.001999; and stretched, both offsets kept: a property)
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], set: { 'icon.absolute': { x: 128, y: 16, end: 16.001999, bottom: 16 } } }] })) === JSON.stringify(['resizer', ''])
    && JSON.stringify(kinds({ ...c(), variants: [{ ...c().variants[0], set: { 'icon.absolute': { x: 128, y: 16, end: 16.02, bottom: 16 } } }] })) === JSON.stringify(['', 'Resizer'])
    && JSON.stringify(kinds({ ...c(), anatomy: { ...c().anatomy, icon: { ...c().anatomy.icon, constraints: { horizontal: 'min', vertical: 'stretch' } } }, variants: [{ ...c().variants[0], set: { 'icon.absolute': { x: 92, y: 16, end: 52, bottom: 16 } } }] })) === JSON.stringify(['resizer', ''])
    && JSON.stringify(kinds({ ...c(), anatomy: { ...c().anatomy, icon: { ...c().anatomy.icon, constraints: { horizontal: 'min', vertical: 'stretch' } } }, variants: [{ ...c().variants[0], set: { 'icon.absolute': { x: 92, y: 16, end: 52, bottom: 20 } } }] })) === JSON.stringify(['', 'Resizer']), JSON.stringify([kinds(c()), kinds(c({ code: { from: 'code' } })), kinds(c({}, { axis: true }))])); }

// drawRun: the one runner (--run, --patch, the battery), against a file that answers as the bridge does
{
  const { HEARD, stalledAt } = await import('./to-figma.mjs');
  // (`heard`: where the drawing says it is, as HEARD reads it, the keep-alive's question)
  const file = ({ owner = null, draw = () => ({ set: 'S1', missing: [] }), heard = () => ['', 0], ownerAnswers = true } = {}) => {
    const f = { owner, sent: [], drawn: null, released: null, waited: null };
    f.exec = async (code, timeout) => {
      f.sent.push(code);
      if (code.startsWith('figma.skipInvisibleInstanceChildren = false;')) { f.drawn = code; return draw(); }
      if (code === HEARD) return heard();
      const back = /=== '(\d+)'\) figma\.root\.setSharedPluginData\("toolkit\.roundtrip", 'to-figma-running', ''\)/.exec(code);
      if (back) { f.released = back[1]; return code.endsWith(HEARD) ? heard() : 1; }
      if (code.includes("getSharedPluginData(\"toolkit.roundtrip\", 'round-trip-project')") && !ownerAnswers) { f.waited = timeout; throw new Error('plugin_timeout: The code may still be running in Figma and its writes may still land: read what it changed before running it again.'); }
      if (code.includes("getSharedPluginData(\"toolkit.roundtrip\", 'round-trip-project')")) { const was = f.owner; if (!was && code.includes('setSharedPluginData')) f.owner = /setSharedPluginData\("toolkit\.roundtrip", 'round-trip-project', "([^"]*)"\)/.exec(code)[1]; return was; }
      throw new Error(`unexpected code: ${code.slice(0, 80)}`);
    };
    return f;
  };
  const refusal = (pr) => pr.then(() => null, (e) => e.message);
  { // (2026-12-04) in Figma's cloud nothing needs keeping awake, and each read is an agent's session: none is sent
    const slow = file({ draw: () => new Promise((ok) => setTimeout(() => ok({ set: 'S1', missing: [] }), 2500)) });
    await drawRun(slow.exec, contract, {}, { into: 'F', project: 'one', cloud: true });
    const awake = file({ draw: () => new Promise((ok) => setTimeout(() => ok({ set: 'S1', missing: [] }), 2500)) });
    await drawRun(awake.exec, contract, {}, { into: 'F', project: 'one' });
    const quick = file({ draw: () => new Promise((ok) => setTimeout(() => ok({ set: 'S1', missing: [] }), 20)) }), from = Date.now(), pause = globalThis.setTimeout, stop = globalThis.clearTimeout, pauses = new Set();
    globalThis.setTimeout = (f, ms, ...a) => { const t = pause(f, ms, ...a); if (ms === 2000) pauses.add(t); return t; }; globalThis.clearTimeout = (t) => { pauses.delete(t); stop(t); };
    try { await drawRun(quick.exec, contract, {}, { into: 'F', project: 'one' }); } finally { globalThis.setTimeout = pause; globalThis.clearTimeout = stop; }
    ok('drawRun: a drawing done is handed back at once, never after the pause between two reads (each waited up to 2 s, 2026-12-23)', Date.now() - from < 1500 && !pauses.size, `${Date.now() - from} ms`);
    ok('drawRun: a cloud drawing sends no read while it draws; a bridge drawing keeps the plugin awake', !slow.sent.includes(HEARD) && awake.sent.includes(HEARD), slow.sent.map((x) => x.slice(0, 40)));
  }
  const a = file();
  const r = await drawRun(a.exec, contract, {}, { into: 'F', project: 'one', own: true, axisOrder: ['Feedback'] });
  ok('drawRun: an unclaimed file is claimed for the project, drawn on the drawing page own says, the plan and its notes handed back',
    a.owner === 'one' && a.drawn.includes(`__page = figma.root.children.find((p) => p.name === ${JSON.stringify(drawingPage(p.name, true))})`) && r.res.set === 'S1' && r.p.name === p.name && Array.isArray(r.notes) && typeof r.ms === 'number');
  { const { runCode } = await import('./to-figma.mjs'), token = +(/const __token = (\d+);/.exec(a.drawn) || [])[1];
    ok('drawRun: the code it runs is runCode\'s, the one drawingKey hashes (with the run\'s token)', !!token && a.drawn === runCode(contract, {}, { own: true, token, axisOrder: ['Feedback'] })); }
  const b = file({ owner: 'two' });
  ok("drawRun: another project's file is refused, nothing drawn", /^refused: F is two's scratch file/.test(await refusal(drawRun(b.exec, contract, {}, { into: 'F', project: 'one' }))) && !b.drawn && b.owner === 'two');
  // the drawing's first read, the file's owner, left unanswered (an 840-variant drawing's readback left Figma busy past
  // its thirty seconds, and the next component failed with no step named): a minute, as any read of the file's own, then
  // refused as Figma busy with the row eval.mjs draws again after the rest, and where the file stood read back, bounded
  { const o = file({ ownerAnswers: false, heard: () => ['05:16:37 the instances of X, 21 to 24 of 24', Date.now() - 4000, ''] });
    const e = await drawRun(o.exec, contract, {}, { into: 'F', project: 'one' }).then(() => null, (x) => x);
    ok('drawRun: an owner read left unanswered waits a minute, then is refused as Figma busy, nothing drawn, its row handed on',
      o.waited === 60000 && !o.drawn && e && /^refused: Figma busy: refused at the scratch file's owner, before the drawing; nothing was changed\. Where it stopped: at its first read of the file, before any step of its own\.$/.test(e.message)
      && JSON.stringify(e.unanswered) === JSON.stringify(["the scratch file's owner, before the drawing (no answer: Figma busy)"]) && o.sent.at(-1) === HEARD, e && e.message);
    const held = await refusal(drawRun(file({ ownerAnswers: false, heard: () => ['06:00:00 variant 3 of 840', Date.now() - 5000, '123'] }).exec, contract, {}, { into: 'F', project: 'one' }));
    // (in the words eval.mjs waits out, `still running in this file`, as it waits out the drawing's own refusal)
    ok("…a file another drawing still holds is said, with that drawing's last step, in the words the runner waits out", /Where it stopped: at its first read of the file, before any step of its own; another drawing is still running in this file, last at 06:00:00 variant 3 of 840 \(5 s before\)\.$/.test(held), held);
    const deaf = await refusal(drawRun(file({ ownerAnswers: false, heard: () => { throw new Error('plugin_timeout'); } }).exec, contract, {}, { into: 'F', project: 'one' }));
    ok('…and a read back left unanswered too is said so, Figma not answering, never a step guessed', /before any step of its own; Figma not answering: the read of where the file stood went unanswered too\.$/.test(deaf), deaf);
    const other = await refusal(drawRun(async () => { throw new Error('the bridge refused the code'); }, contract, {}, { into: 'F', project: 'one' }));
    ok('…a failure that is no silence is thrown as it was', other === 'the bridge refused the code', other); }
  // --verify's reads (the drawing read back, its set found, its walk), left unanswered: Figma busy, which read said, the
  // row handed on for eval.mjs to draw it again; never a bare plugin_timeout
  // (where the file stands read once after a timeout, bounded: unanswered too, or a drawing holding it, Figma busy; answered
  // with the file free, the read itself outran its time, said as that, a failure, never busy on every run)
  { const { walkedWhole } = await import('./to-figma.mjs');
    let n = 0; const whole = await walkedWhole(async () => (++n === 1 ? { unanswered: 3, unread: [{ id: '1:2', kind: 'main component' }] } : { components: [1] }));
    ok('walkedWhole: a walk that gave up on a layer is read once more, and the whole one taken', n === 2 && whole && !whole.unanswered && whole.components.length === 1, n);
    let m = 0, said = null; await walkedWhole(async () => { m++; return { unanswered: 2, unread: [{ id: '1:2', kind: 'main component' }] }; }).catch((e) => { said = e; });
    ok('walkedWhole: given up on twice, it is refused as Figma busy, never measured', m === 2 && said && /Figma busy/.test(said.message) && said.unanswered && /main component 1:2/.test(said.message) && /twice: main component 1:2\)/.test(said.unanswered[0]), said && said.message);
    { const { settleWalk } = await import('./to-figma.mjs');
      const planted = () => ({ components: [{ preferred: ['dcfd'], preferredNames: [null] }], unanswered: 1, unread: [{ id: 'dcfd', kind: 'component' }] });
      const rest = (status, body = {}) => async () => ({ status, json: async () => body });
      const opts = (send) => ({ token: 't', send, sleep: async () => {} });
      const gone = await walkedWhole(async () => planted(), (lv) => settleWalk(lv, opts(rest(404))));
      ok('walkedWhole: a lookup REST says is gone (404) settles it, and the reading stands', gone && !gone.unanswered && !gone.unread && gone.components.length === 1);
      const found = await walkedWhole(async () => planted(), (lv) => settleWalk(lv, opts(async (u) => (/component_sets/.test(u) ? { status: 404, json: async () => ({}) } : { status: 200, json: async () => ({ meta: { name: 'Item' } }) }))));
      ok('walkedWhole: a component REST names is recorded under its name, as the snapshot does', !found.unanswered && found.components[0].preferredNames[0] === 'Item', JSON.stringify(found.components));
      let e1 = null; await walkedWhole(async () => planted(), (lv) => settleWalk(lv, opts(rest(403, { message: 'Invalid scope' })))).catch((e) => { e1 = e; });
      ok('walkedWhole: REST refusing the token leaves it unanswered, with the reason', e1 && e1.unanswered && /refused the token \(403: Invalid scope\)/.test(e1.message) && /component dcfd/.test(e1.unanswered[0]), e1 && e1.message);
      let e2 = null; await walkedWhole(async () => planted(), (lv) => settleWalk(lv, { token: null })).catch((e) => { e2 = e; });
      ok('walkedWhole: no token, it stays unanswered and says so', e2 && /no Figma token/.test(e2.message), e2 && e2.message);
      let e3 = null; await walkedWhole(async () => ({ unanswered: 1, unread: [{ id: '1:2', kind: 'main component' }] }), (lv) => settleWalk(lv, opts(rest(404)))).catch((e) => { e3 = e; });
      ok('walkedWhole: a layer (not a component key) is never settled by REST', e3 && /main component 1:2/.test(e3.message)); }
    let k = 0; await walkedWhole(async () => { k++; return { components: [] }; });
    ok('walkedWhole: a whole walk is read once', k === 1, k);
  }
  { const { busyRead } = await import('./to-figma.mjs');
    { const { figmaFault, unansweredOf } = await import('./to-figma.mjs');
      const e = figmaFault(new Error('use_figma answered with no result: An unexpected error occurred. Figma Debug UUID: 0bf1fe60-49ea-431d-9f2d-023400085453'), 'the drawing');
      ok("Figma's own \"unexpected error\" is marked gone unanswered, its debug id said, so eval draws it again after the rest", JSON.stringify(e.unanswered) === JSON.stringify(['the drawing (no answer: Figma\'s own error, "An unexpected error occurred", debug id 0bf1fe60-49ea-431d-9f2d-023400085453)']) && unansweredOf(e.unanswered).length === 1, e.unanswered);
      ok('…and no other failure is', figmaFault(new Error('refused: other'), 'x').unanswered === undefined);
      let n4 = 0; const got = await busyRead(async () => { n4++; if (n4 === 1) throw new Error('An unexpected error occurred. Figma Debug UUID: 1'); return 'w'; }, 'the walk')('walk', 1000);
      ok('…a read so failed is read once more', got === 'w' && n4 === 2); }
    { let tries = 0; const host = async () => { tries++; if (tries === 1) throw new Error('a value that cannot be said (unknown)'); return 'read'; };
      ok('busyRead: a value Figma\'s host threw is read once more, and the second answer taken', await busyRead(host, 'the walk')('walk', 1000) === 'read' && tries === 2, tries);
      let n2 = 0, got = null; try { await busyRead(async () => { n2++; throw new Error('[unsupported type]'); }, 'the walk')('walk', 1000); } catch (x) { got = x.message; }
      ok('…once only, then thrown as it was', n2 === 2 && got === '[unsupported type]', { n2, got });
      let n3 = 0; try { await busyRead(async () => { n3++; throw new Error('refused: other'); }, 'the walk')('walk', 1000); } catch { /* thrown */ }
      ok('…and no other failure is read again', n3 === 1, n3); }
    const asked = [], timeout = () => { throw new Error('plugin_timeout: The code may still be running in Figma'); };
    const silent = await busyRead(async (code, ms) => { asked.push([code, ms]); timeout(); }, "the snapshot's walk of the drawn set")('walk', 120000).then(() => null, (x) => x);
    ok("busyRead: a --verify read left unanswered, and where the file stands too, is refused as Figma busy, not answering, naming the read, its row handed on",
      JSON.stringify(asked) === JSON.stringify([['walk', 120000], [HEARD, 10000]]) && silent && silent.message === "refused: Figma busy: refused at the snapshot's walk of the drawn set, reading the drawing back; nothing was changed. Where it stopped: the snapshot's walk of the drawn set, unanswered in 120 s; Figma not answering: the read of where the file stood went unanswered too."
      && JSON.stringify(silent.unanswered) === JSON.stringify(["the snapshot's walk of the drawn set (no answer: Figma busy)"]) && !silent.outran, silent && silent.message);
    const held = await busyRead(async (code) => { if (code === HEARD) return ['06:00:00 variant 3 of 840', 1000, '123']; timeout(); }, 'the drawn set, found on its page', () => 6000)('find', 60000).then(() => null, (x) => x);
    ok('…a drawing holding the file is Figma busy too, that drawing named with its last step',
      held && held.unanswered && /unanswered in 60 s; another drawing is still running in this file, last at 06:00:00 variant 3 of 840 \(5 s before\)\.$/.test(held.message), held && held.message);
    // (the service's own word for a call it held back behind another run, never sent: Figma busy as a timeout is)
    const queued = await busyRead(async (code) => { if (code === HEARD) return ['06:00:00 variant 3 of 840', 1000, '123']; throw new Error('held: the file is busy with run 7 (900 chars, since 06:00:00), not yet finished; this call waited 60 s and was not sent'); }, 'the drawn set, found on its page', () => 6000)('find', 60000).then(() => null, (x) => x);
    ok('…a call the service held back behind another run is Figma busy too, never a plain failure', queued && queued.unanswered && /another drawing is still running in this file/.test(queued.message), queued && queued.message);
    const slow = await busyRead(async (code) => { if (code === HEARD) return ['05:00:00 done', 1000, '']; timeout(); }, "the snapshot's walk of the drawn set")('walk', 120000).then(() => null, (x) => x);
    ok('…Figma answering at once with the file free: the read outran its time, said as that, no row, never busy',
      slow && slow.outran && !slow.unanswered && slow.message === "the snapshot's walk of the drawn set outran its 120 s: Figma answered a read at once after it, with no drawing holding the file, so the read is too slow for its time, not Figma busy", slow && slow.message);
    const other = await busyRead(async () => { throw new Error('the bridge refused the code'); }, 'x')('c', 1000).then(() => null, (x) => x);
    ok('…any other failure thrown as it was, with no row', other && other.message === 'the bridge refused the code' && !other.unanswered, other && other.message);
    ok('…and an answer handed back as it came', (await busyRead(async () => 7, 'x')('c', 1000)) === 7); }
  const c = file();
  await drawRun(c.exec, contract, {}, { into: 'F' });
  const d = file({ owner: 'one' });
  ok('drawRun: with no project, an unclaimed file stays unclaimed and is drawn on the bare page; a claimed one refused',
    c.owner === null && c.drawn.includes(`__page = figma.root.children.find((p) => p.name === ${JSON.stringify(p.name)})`) && /^refused: F is one's scratch file/.test(await refusal(drawRun(d.exec, contract, {}, { into: 'F' }))) && !d.drawn);
  const e = file({ draw: () => { throw new Error('the plugin timed out'); } });
  const lost = await refusal(drawRun(e.exec, contract, {}, { into: 'F', project: 'one' }));
  ok('drawRun: a drawing that times out has its own token taken back, and the failure thrown', /^the plugin timed out Where it stopped: /.test(lost) && e.released && e.drawn.includes(`const __token = ${e.released};`), lost);
  // where it stopped, as the drawing last said (read while it ran, and once more as it is given up on)
  const step = '23:10:04 variant 3 of 120 (Size=M) › handle › setProperties on Handle';
  const named = await refusal(drawRun(file({ draw: () => { throw new Error('Execution timed out after 540000ms'); }, heard: () => [step, Date.now()] }).exec, contract, {}, { into: 'F', project: 'one' }));
  ok('drawRun: a drawing that outruns its time says where it stopped: the variant, the part and the call it last said', named.startsWith('Execution timed out after 540000ms Where it stopped: ' + step + ' (its last step, said '), named);
  const before = await refusal(drawRun(file({ draw: () => { throw new Error('Execution timed out after 540000ms'); }, heard: () => ['09:00:00 an earlier run', 1] }).exec, contract, {}, { into: 'F', project: 'one' }));
  ok("…a step said before this run began is an earlier run's: this one said none, so it stopped before its first", /Where it stopped: it said no step of its own, so before its first/.test(before), before);
  // a file another run took over holds that run's token and step: said taken over, never the newer run's step as this one's
  const timedOut = () => { throw new Error('Execution timed out after 540000ms'); }, tokenOf = (f) => +(/const __token = (\d+);/.exec(f.drawn) || [])[1];
  const newer = file({ draw: timedOut, heard: () => ['23:10:04 the newer run\'s step', Date.now(), String(tokenOf(newer) + 1)] });
  const taken = await refusal(drawRun(newer.exec, contract, {}, { into: 'F', project: 'one' }));
  ok('…a drawing taken over by a newer run is said so, never with the newer run\'s step as its own', /Where it stopped: it was taken over by a newer run/.test(taken) && !/the newer run's step \(its last step/.test(taken), taken);
  const earlier = file({ draw: timedOut, heard: () => ['23:10:04 the earlier run\'s step', Date.now(), String(tokenOf(earlier) - 1)] });
  const held0 = await refusal(drawRun(earlier.exec, contract, {}, { into: 'F', project: 'one' }));
  ok('…a file an earlier run still held (its token before this one\'s) is said so, never taken over, never its step', /Where it stopped: an earlier run still held the file; this one never began\.$/.test(held0) && !/step/.test(held0.split('Where it stopped:')[1]), held0);
  const inPlace = await refusal(drawRun(file({ draw: timedOut, heard: () => ['23:10:04 its own step', Date.now(), '1'] }).exec, contract, {}, { into: 'F', project: 'one', patch: '1:2' }));
  ok('…an update in place, whose token is its own, never says taken over or held: it names its step', /Where it stopped: 23:10:04 its own step \(its last step/.test(inPlace), inPlace);
  ok('…its own token, or none (taken back as it was given up on), still names its step; an update in place, with a token of its own, is never said taken over',
    /^Where it stopped: 10:00:00 x \(its last step/.test(stalledAt(['10:00:00 x', 1000, '5'], 500, 0, 3000, 5)) && /^Where it stopped: 10:00:00 x \(its last step/.test(stalledAt(['10:00:00 x', 1000, ''], 500, 0, 3000, 5))
    && /^Where it stopped: 10:00:00 x \(its last step/.test(stalledAt(['10:00:00 x', 1000, '9'], 500, 0, 3000, null)));
  ok('…Figma silent while it ran is said: busy in calls that do not wait, not waiting on one; the seconds since its step said',
    stalledAt(['10:00:00 variant 1 of 2 (A=1) › root', 1000], 500, 30000, 3000) === 'Where it stopped: 10:00:00 variant 1 of 2 (A=1) › root (its last step, said 2 s before it was given up on); Figma answered nothing in its last 30 s, so it was busy in calls that do not wait, not waiting on one.'
    && !/busy/.test(stalledAt(['10:00:00 x', 1000], 500, 7000, 3000)));
  const g = file({ draw: () => ({ refused: 'another drawing is still running in this file' }) });
  ok("drawRun: the drawing's own refusal thrown as one", (await refusal(drawRun(g.exec, contract, {}, { into: 'F', project: 'one' }))) === 'refused: another drawing is still running in this file');
  const quietRows = await drawRun(file({ draw: () => ({ refused: 'Figma busy: refused at x', unanswered: ['Row, a: b (no answer: Figma busy)'] }) }).exec, contract, {}, { into: 'F', project: 'one' }).then(() => null, (e) => e);
  ok("drawRun: a refusal for silence hands on what went unanswered as data, for the runner's one `unanswered:` line", quietRows && quietRows.message === 'refused: Figma busy: refused at x' && JSON.stringify(quietRows.unanswered) === '["Row, a: b (no answer: Figma busy)"]', quietRows);
  const h = file({ owner: 'two' });
  await drawRun(h.exec, contract, {}, { into: 'F', project: 'one', patch: '1:2' });
  const pt = file({ draw: () => { throw new Error('the plugin timed out'); } });
  const ptLost = await refusal(drawRun(pt.exec, contract, {}, { into: 'F', project: 'one', patch: '1:2' }));
  ok("drawRun: an update in place that times out keeps its token (PATCH_BEFORE's own, never taken back from here), the failure thrown",
    /^the plugin timed out Where it stopped: /.test(ptLost) && pt.released === null, ptLost);
  ok('drawRun: an update in place is neither claimed nor placed on a page: the set by its id', h.owner === 'two' && h.drawn.includes(PATCH_BEFORE('1:2')) && !h.sent.some((x) => x.includes("'round-trip-project'")));
}
{ // no call to Figma that waits can hold a drawing (2026-11-30: two components timed out on every redraw, with no hint of
  // where): each is bounded by its kind, its silence said; and the drawing says where it is as it goes
  const { unansweredFrom } = await import('./to-figma.mjs');
  const CALL = /\.(getMainComponentAsync|getNodeByIdAsync|loadAsync|getVariableCollectionByIdAsync|getStyleByIdAsync|loadFontAsync|import\w*ByKeyAsync|getInstancesAsync|set\w*StyleIdAsync|listAvailableFontsAsync|getVariableByIdAsync|getLocal\w*Async)\(|\b(either|imp|importVar|importStyle)\(|\bawait \w+\[\w+\]\(/;
  const BOUND = /\b(answer|tried|read|answered|settle|listing|__bounded)\(/;
  const body = pluginCode({ contract: 1, component: 'C', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, {});
  const loose = body.slice(body.indexOf('const missing = new Set()')).split('\n').filter((l) => CALL.test(l) && !BOUND.test(l) && !/^\s*const (either|imp|lent|importVar|importStyle) = /.test(l)).map((l) => l.trim().slice(0, 100));
  ok("every call the drawing waits on Figma for is bounded (answer, tried, read, quiet, __bounded), and the helpers that wrap an import (either, imp, lent, importVar, importStyle) are only ever called under one", !loose.length, loose);
  const pd = { 'to-figma-running': '1' }, sets = [], texts = [];
  let ids = 0, stepWrites = 0, onFrame = () => {};
  const mk = (type, extra = {}) => {
    const t = { type, id: `n${++ids}`, name: '', children: [], parent: null, boundVariables: {}, fills: [], strokes: [], effects: [], layoutMode: 'NONE', width: 10, height: 10, componentProperties: {}, componentPropertyDefinitions: {}, ...extra,
      appendChild(c) { if (c.name === 'Cell' && c.type === 'INSTANCE') { if (refuseAppend) throw new Error('in appendChild: unloaded font'); log.push('append'); } c.parent = this; this.children.push(c); }, resize(w, h) { this.width = w; this.height = h; }, remove() { this.removed = true; }, getSharedPluginData: () => '', setSharedPluginData() {}, findAll: () => [], findAllWithCriteria: () => [] };
    return new Proxy(t, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(set|get|create|add|remove|find)/.test(k) ? () => undefined : undefined) });
  };
  // a placed Cell with three props, its words in a font Figma never loads, and inside it an Icon whose main component
  // Figma never gives
  const main = mk('COMPONENT', { name: 'Cell', key: 'k-cell' });
  main.createInstance = () => {
    const i = mk('INSTANCE', { name: 'Cell', effectStyleId: '', componentProperties: { Size: { type: 'VARIANT', value: 'S', variantOptions: ['S', 'M'] }, 'Show#1:0': { type: 'BOOLEAN', value: false }, 'Label#2:0': { type: 'TEXT', value: perVariant ? 'Hi' : '' }, 'Icon#3:0': { type: 'INSTANCE_SWAP', value: 'n-now' } } });
    i.setProperties = (p) => { log.push('props'); sets.push(Object.keys(p).map((k) => k.split('#')[0]).join('+')); if (p['Label#2:0'] === 'bad') throw new Error('refused'); if (p['Icon#3:0']) throw new Error('not a preferred instance'); if (perVariant) { for (const [k, v] of Object.entries(p)) i.componentProperties[k].value = v; if (p.Size === 'M') i.componentProperties['Label#2:0'].value = 'Bye'; } };
    i.getMainComponentAsync = async () => main;
    i.findAllWithCriteria = () => (words ? i.children.filter((c) => c.type === 'TEXT' && !(noteHidden && c.name === 'Note')) : [mk('TEXT', { name: 'Words', fontName: { family: slowWords ? 'Slow' : 'Fast', style: 'Regular' } })]);
    for (const [name, family] of words ? [['Words', slowWords ? 'Slow' : 'Fast'], ['Note', noteHidden ? 'Slow' : 'Fast']] : []) i.appendChild(mk('TEXT', { name, characters: 'x', fontName: { family, style: 'Regular' } }));
    // (two icons of two names: of one name, which is which is not recorded, and neither is found, no-guess audit row 60)
    for (const name of ['Icon', 'Icon 2']) { const icon = mk('INSTANCE', { name }); icon.getMainComponentAsync = () => (iconsSilent ? new Promise(() => {}) : Promise.resolve(null)); i.appendChild(icon); }
    return i;
  };
  const never = () => new Promise(() => {});
  let iconsSilent = false, perVariant = false, words = false, slowWords = false, newSilent = false, noteHidden = false, refuseAppend = false;
  const log = [];
  const saved = globalThis.figma, quiet = globalThis.setTimeout, waits = [];
  // (and a page of a component drawn here, which Figma refuses to load)
  const refusing = { type: 'PAGE', name: '_Part', children: [], loadAsync: () => Promise.reject(new Error('cannot load')) };
  globalThis.figma = { root: { children: [refusing], getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData(ns, k, v) { if (k === 'to-figma-step') stepWrites++; pd[k] = v; }, findAllWithCriteria: () => [] }, currentPage: mk('PAGE'), mixed: Symbol('mixed'),
    createComponent: () => mk('COMPONENT'), createFrame: () => { onFrame(); return mk('FRAME'); }, createText: () => { const t = mk('TEXT', { fontName: { family: 'Inter', style: 'Regular' } }); texts.push(t); return t; },
    combineAsVariants: (ns) => { const set = mk('COMPONENT_SET', { resizeWithoutConstraints() {}, addComponentProperty: (name) => `${name}#0:1` }); for (const c of ns) set.appendChild(c); return set; },
    loadFontAsync: (f) => (log.push(`font ${f.family}`), /^(Slow|Brand Sans)$/.test(f.family) || (newSilent && f.family === 'Inter') ? never() : Promise.resolve()), listAvailableFontsAsync: async () => [{ fontName: { family: 'Brand Sans', style: 'Bold' } }, { fontName: { family: 'Fast', style: 'Bold' } }],
    importStyleByKeyAsync: async (k) => ({ id: `S:${k}`, key: k, name: 'Body', type: 'TEXT', fontName: { family: 'Fast', style: 'Regular' } }), getStyleByIdAsync: async () => null, getNodeByIdAsync: async () => null,
    importComponentByKeyAsync: (k) => (/^k-gone/.test(k) ? never() : Promise.resolve(main)), importComponentSetByKeyAsync: (k) => (/^k-gone/.test(k) ? never() : Promise.reject(new Error('a component, not a set'))),
    variables: { importVariableByKeyAsync: async () => null, getVariableByIdAsync: async () => null, setBoundVariableForPaint: (p) => p, createVariableAlias: () => ({}) } };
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
  const text = (name, characters, family, extra = {}) => ({ type: 'TEXT', name, characters, fontName: { family, style: 'Regular' }, fontSize: 14, opacity: 1, textStyleId: '', x: 0, y: 0, width: 10, height: 10, boundVariables: {}, getRangeAllFontNames() { return [this.fontName]; }, ...extra });
  const comp = (id, kids) => { const c = { type: 'COMPONENT', name: 'C', id, children: kids, componentPropertyDefinitions: {}, x: 0, y: 0, width: 10, height: 10, boundVariables: {}, findAllWithCriteria: () => kids, remove() { this.removed = true; } }; for (const k of kids) k.parent = c; return c; };
  const patchWith = async ({ onLoad = () => {} } = {}) => {
    const fresh = comp('New', [text('Label', 'New', 'Slow', { fontSize: 16, opacity: 0.5 }), text('Hint', 'New', 'Slower'), text('Same', 'Same', 'Never', { opacity: 0.5 })]), target = comp('Old', [text('Label', 'Old', 'Slow'), text('Hint', 'Old', 'Slower'), text('Same', 'Same', 'Never')]);
    const token = now(), pd = { 'to-figma-running': String(token) }, events = [];
    let tick = () => {}, stepAt = null;
    globalThis.figma = { root: { getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData: (ns, k, v) => { pd[k] = v; } }, mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh,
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
    globalThis.figma = { root: { getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData: (ns, k, v) => { pd[k] = v; } }, mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh, loadFontAsync: async (f) => { loaded.add(f.family); } };
    let swapped;
    try { swapped = await after({ set: 'New', missing: [] }, target, token, () => {}).catch((e) => e); } finally { globalThis.figma = saved; }
    ok('…a swap and a text prop in the patch: the swapped-in texts\' fonts loaded before, the prop set, never refused midway',
      !(swapped instanceof Error) && target.children[0].main.id === 'B' && target.children[0].componentProperties['Label#1:0'].value === 'Hi', swapped);
    // the swapped-in texts' font refused: the update refused before anything changes, never midway
    const fresh2 = comp2('New', [inst({ id: 'B' }, 'Hi', [text('Words', 'Hi', 'Swapped')])]), target2 = comp2('Old', [inst({ id: 'A' }, 'Old', [])]);
    const token2 = now(), pd2 = { 'to-figma-running': String(token2) };
    loaded.clear();
    globalThis.figma = { root: { getSharedPluginData: (ns, k) => pd2[k] || '', setSharedPluginData: (ns, k, v) => { pd2[k] = v; } }, mixed: Symbol('mixed'), getNodeByIdAsync: async () => fresh2,
      loadFontAsync: async (f) => { if (f.family === 'Swapped') throw new Error('font not found'); loaded.add(f.family); } };
    let refusedFont;
    try { refusedFont = await after({ set: 'New', missing: [] }, target2, token2, () => {}).catch((e) => e); } finally { globalThis.figma = saved; }
    ok('…a font Figma refuses there refuses the update before it changes anything, naming the font; the library as it was',
      !(refusedFont instanceof Error) && refusedFont.refused === 'a font would not load (Swapped Regular); nothing was changed' && target2.children[0].main.id === 'A' && target2.children[0].componentProperties['Label#1:0'].value === 'Old' && fresh2.removed, refusedFont);
  }
  const late = await patchWith({ onLoad: () => { Date.now = () => now() + 400000; } });
  ok('…one out of its time once they loaded changes nothing', /^the drawing took too long while its fonts loaded/.test(late.res.refused || '') && late.target.children[0].characters === 'Old', late.res);
}
{ // the Figma leg compared at report time: --verify keeps the walked drawing (packWalked) and holds it to the store as it
  // stands (heldInStore), the one compare eval.mjs runs again at each report; a reading is keyed by what its drawing
  // would be (drawingKey), not by the compare or the rest of the store
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { derive, byComponentName } = req('./derive.cjs'), { compact } = req('../snapshot/spec.cjs');
  const { packWalked, unpackWalked, storeContext, heldInStore, heldToLibrary, drawingKey, drawingOf } = await import('./to-figma.mjs');
  const { knownOf, mainsIn } = await import('./geometry.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'to-figma-walked-'));
  const text = { name: 'L', type: 'TEXT', text: 'Hi', textStyle: 'literal', lineHeight: '20', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular' };
  const spec = (name, w, children = [text]) => ({ name, key: `K-${name}`, props: {}, variants: [{ name, type: 'COMPONENT', layout: 'VERTICAL', w, h: 20, sizing: 'FIXED/FIXED', fills: ['Colour/Primary'], children }] });
  const names = ['Tag', 'Pill'];
  const tag = derive(compact(spec('Tag', 40)), names), pill = derive(compact(spec('Pill', 30)), names);
  for (const [f, s, c] of [['tag', spec('Tag', 40), tag], ['pill', spec('Pill', 30), pill]]) { fs.mkdirSync(path.join(home, 'components', f), { recursive: true }); fs.writeFileSync(path.join(home, 'components', f, 'figma.json'), JSON.stringify(s)); fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify(c)); }
  const tokens = (k) => fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify({ collections: { Colour: { keys: { 'Colour/Primary': k } } } }));
  tokens('k1');
  fs.writeFileSync(path.join(home, 'index.json'), JSON.stringify({ components: { tag: { name: 'Tag' }, pill: { name: 'Pill' } } }));
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: path.join(home, 'tokens.json'), index: path.join(home, 'index.json') } };
  const mains = byComponentName([tag, pill]);
  const quiet = (f) => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
  // a drawing whose width is not the library's: one contract row, one geometry row
  const comp = spec('Tag', 44);
  const packed = packWalked(comp);
  ok('packWalked: the walked drawing kept gzipped and read back whole, a fraction of its JSON for a repeating walk',
    JSON.stringify(unpackWalked(packed)) === JSON.stringify(comp) && packWalked({ variants: Array(200).fill(comp.variants[0]) }).length < JSON.stringify({ variants: Array(200).fill(comp.variants[0]) }).length / 10);
  const was = JSON.stringify(comp);
  const r = quiet(() => heldInStore(storeContext(where, { mains, walkVersion: '9.9.9' }), 'tag', tag, comp));
  // (heldToLibrary given by hand what --verify read before: the stored figma.json, the version gate, every spec's mains)
  const specs = { tag: compact(spec('Tag', 40)), pill: compact(spec('Pill', 30)) };
  const by = quiet(() => heldToLibrary(tag, comp, spec('Tag', 40), { names, deriveOptions: {}, mains, known: knownOf({ collections: {} }, specs, '9.9.9'), mainOf: mainsIn(specs), libraryRelease: null }));
  ok('heldInStore: the store read as --verify read it, the same rows as heldToLibrary given those inputs by hand, the drawing left as given',
    JSON.stringify(r) === JSON.stringify(by) && r.rt.rows.some((x) => x.at === 'root.width') && r.geo.some((x) => x.at === 'Tag.w') && JSON.stringify(comp) === was, { r, by });
  { // (2026-12-01: an instance the library's walk recorded the layers of and the drawing's did not, its main's layers
    // the store's, was compared by its layers on one side alone: the contract compare opens it from its main as the
    // geometry does, so a frame Figma hugs at its size round a placed backdrop says so on both sides, and the
    // instance's text props are applied to the layers they drive)
    const back = { name: 'Back', type: 'RECTANGLE', w: 40, h: 20, x: 0, y: 0, absolute: true, sizing: 'FIXED/FIXED', fills: ['Colour/Primary'] };
    const label = (t) => ({ ...text, name: 'Label', text: t, w: 20, h: 20, x: 10, y: 0, sizing: 'HUG/HUG' });
    const box = { layout: 'HORIZONTAL', pad: [0, 10, 0, 10], gap: 0, wrap: false, align: 'MIN/MIN', w: 40, h: 20, sizing: 'HUG/HUG' };
    const dot = { name: 'Dot', key: 'K-Dot', props: { Label: 'TEXT' }, links: { Label: { kind: 'characters', layers: [['Label']] } },
      variants: [{ name: 'Dot', type: 'COMPONENT', ...box, children: [{ name: 'Slot', type: 'FRAME', ...box, x: 0, y: 0, pad: [0, 0, 0, 0], children: [back] }, label('Hi')] }] };
    const placed = (kids, t = 'Hi') => ({ name: 'Dot', type: 'INSTANCE', ...box, x: 0, y: 0, instanceOf: 'Dot', instanceOfKey: 'K-Dot', props: { Label: t }, ...(kids && { overrides: ['fills'], children: kids }) });
    const row = (kids, t) => ({ name: 'Row', key: 'K-Row', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'VERTICAL', w: 40, h: 20, sizing: 'HUG/HUG', pad: [0, 0, 0, 0], gap: 0, children: [placed(kids, t)] }] });
    const opened = (t) => [{ name: 'Slot', type: 'FRAME', ...box, x: 0, y: 0, pad: [0, 0, 0, 0], children: [back] }, label(t)];
    const rnames = ['Row', 'Dot'], dc = derive(compact(dot), rnames);
    const rspecs = { row: compact(row(opened('Hi'))), dot: compact(dot) };
    const rmains = byComponentName([derive(compact(row(opened('Hi'))), rnames), dc]);
    const held = (t) => derive(compact(row(opened(t), t)), rnames);
    const compare = (t) => quiet(() => heldToLibrary(held(t), row(null, t), row(opened(t), t), { names: rnames, deriveOptions: {}, mains: rmains, known: null, mainOf: mainsIn(rspecs), libraryRelease: null }));
    const same = compare('Hi');
    ok('heldToLibrary: an instance the library recorded the layers of and the drawing left bare is opened from its main in the contract compare too: no row', !same.rt.rows.length && !same.geo.length, JSON.stringify(same));
    const typed = compare('Bye');
    ok('…its text props applied to the layers they drive', !typed.rt.rows.length, typed.rt.rows);
  }
  fs.writeFileSync(path.join(home, 'components', 'tag', 'figma.json'), JSON.stringify(spec('Tag', 44)));
  const again = quiet(() => heldInStore(storeContext(where, { mains, walkVersion: '9.9.9' }), 'tag', tag, comp));
  ok('heldInStore: a figma.json re-snapshotted since is held to as it is now', !again.geo.length && again.rt.rows.length === r.rt.rows.length);
  { // a drawn icon's glyph, which the walk reads only of the file's own mains, is the store's for its key (glyphsIn)
    const ic = (key, g) => ({ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, x: 0, y: 0, instanceOf: 'Icons/check', instanceOfKey: key, ...(g && { glyph: g, glyphCollection: 'Colour' }) });
    fs.writeFileSync(path.join(home, 'components', 'tag', 'figma.json'), JSON.stringify(spec('Tag', 40, [text, ic('K-ic', 'Colour/Primary')])));
    const glyphRows = (key) => quiet(() => heldInStore(storeContext(where, { mains, walkVersion: '9.9.9' }), 'tag', tag, spec('Tag', 40, [text, ic(key)]))).geo.filter((x) => /glyph/.test(x.at));
    const read = glyphRows('K-ic'), unstored = glyphRows('K-none');
    ok('heldInStore: a drawn icon\'s glyph is the store\'s for its key, compared: no row', read.length === 0, read);
    ok('…a key the store records none for is set aside by name, saying so', unstored.length === 2 && unstored.every((x) => x.undrawn === 'unstored-glyph'), unstored);
  }
  fs.writeFileSync(path.join(home, 'components', 'tag', 'figma.json'), JSON.stringify(spec('Tag', 40)));
  // what the drawing would be
  const S = drawSettings({ libKey: 'L', lib: {} });
  const key = (c = tag, o = {}) => quiet(() => drawingKey(c, where, { settings: S, into: 'F', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')), index: {}, ...o }));
  const k0 = key();
  ok('drawingKey: a hash, the same twice', /^[0-9a-f]{40}$/.test(k0) && key() === k0);
  ok('drawingKey: moves with the contract, the draw settings, and the file drawn into where it is the library\'s own',
    key({ ...tag, anatomy: { ...tag.anatomy, root: { ...tag.anatomy.root, width: 41 } } }) !== k0 && key(tag, { settings: drawSettings({ libKey: 'L', lib: { tokens: { axisOrder: ['Size'] } } }) }) !== k0
    && key(tag, { into: 'L' }) !== k0 && key(tag, { into: 'G' }) === k0);
  tokens('k2');
  ok('drawingKey: moves with a key the store gives the drawing (a variable it binds)', key() !== k0 && quiet(() => drawingOf(tag, where, { settings: S, into: 'F', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) })).keys.vars['Colour/Primary'] === 'k2');
  tokens('k1');
  fs.writeFileSync(path.join(home, 'components', 'pill', 'figma.json'), JSON.stringify(spec('Pill', 33)));
  fs.writeFileSync(path.join(home, 'components', 'tag', 'figma.json'), JSON.stringify(spec('Tag', 46)));
  ok('drawingKey: not with a figma.json it draws nothing from (a one-variant set\'s width, another component\'s)', key() === k0);
  // what shapes a drawing outside its plugin code: the library file's lookup and the merge of its answer into the keys
  const { drawingSource, mergeFound, unfoundOf, LOOKUP, keptFor, covers, lookupWants, drawRun, runCode, houseSettings } = await import('./to-figma.mjs');
  const src = quiet(() => drawingSource(tag, where, { settings: S, into: 'F', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')), index: {} }));
  ok('drawingKey: hashes the source of the lookup, of what merges its answer into the keys, and of the runner', [LOOKUP, styleIdsOf, keptFor, covers, lookupWants, mergeFound, drawRun].every((f) => src.includes(String(f))));
  ok('drawingKey: hashes the house\'s settings, which a contract with none of its library\'s is read under', src.includes(JSON.stringify(houseSettings())));
  { const { lookupFigma, unreadVars, lookupOverRest } = await import('./rest-lookup.mjs');
    const own = quiet(() => drawingSource(tag, where, { settings: S, into: 'L', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')), index: {} }));
    ok('drawingKey: hashes the REST lookup\'s stand-in where the library is not the file drawn into, and only there', [lookupFigma, unreadVars, lookupOverRest].every((f) => src.includes(String(f)) && !own.includes(String(f)))); }
  { // a contract read from a file carries no library settings (a symbol JSON drops): --run gives it its library's
    // (withLibrarySettings), so to-code's conventions read in the drawing are the ones drawingKey hashed. Here the
    // library names its text entry's props, the house would guess them by name and find none
    const { recordSettings } = req('../snapshot/projects.cjs');
    const { turnedParts } = await import('./to-code.mjs');
    const { withLibrarySettings } = await import('./to-figma.mjs');
    const entry = () => ({ contract: 1, component: 'Field', props: { hint: { type: 'text', figma: 'Hint', default: 'Search', sets: ['hintText'] }, typed: { type: 'text', figma: 'Typed', default: '', sets: ['valueText'] }, filled: { type: 'boolean', figma: 'Filled', default: false } },
      anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', order: 0 }, hintText: { kind: 'text', parent: 'box', order: 0, content: '{hint}' } },
      variants: [{ when: { filled: true }, add: { valueText: { kind: 'text', parent: 'box', order: 0, content: '{typed}', rotation: 90 } }, remove: ['hintText'] }] });
    const lib = { ...houseSettings(), textEntry: { placeholder: 'Hint', value: 'Typed' } };
    const official = recordSettings(entry(), lib), read = JSON.parse(JSON.stringify(official));
    const code = (x) => quiet(() => runCode(x, {}, { token: 0 }));
    ok('withLibrarySettings: the library\'s text entry, which the house would not find, decides what turns',
      turnedParts(official).size === 0 && quiet(() => turnedParts(read)).size === 1 && code(read) !== code(official));
    ok('withLibrarySettings: a contract read from a file, given its folder\'s library settings, draws as its official one does',
      code(withLibrarySettings(read, 'field', (f) => (f === 'field' ? lib : null))) === code(official) && withLibrarySettings(entry(), null, () => lib) && code(withLibrarySettings(entry(), null, () => lib)) !== code(official)); }
  ok('drawingKey: hashes the code drawRun runs, at token 0', src.includes(runCode(tag, quiet(() => drawingOf(tag, where, { settings: S, into: 'F', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) })).keys, { token: 0, ...quiet(() => drawingOf(tag, where, { settings: S, into: 'F', folder: 'tag', mains, tokenFile: JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) })).opts })));
  const merged = mergeFound({ styles: { a: 1 }, fillStyles: {}, vars: { v: 1 }, variants: { Star: { Star: 'k0' } }, icons: {} }, { styles: { b: 2 }, fillStyles: { f: 3 }, icons: { i: 4 }, iconContainer: 'C', vars: { w: 5 }, sets: { S: 6 }, swaps: { 'Icons/Star': 'k1', 'Icons/Moon': 'k2' } });
  ok('mergeFound: the library file\'s answer merged over what the store gave, as the run path merged it',
    JSON.stringify(merged) === JSON.stringify({ styles: { a: 1, b: 2 }, fillStyles: { f: 3 }, vars: { v: 1, w: 5 }, variants: { Star: { Star: 'k0' }, 'Icons/Star': { 'Icons/Star': 'k1' }, 'Icons/Moon': { 'Icons/Moon': 'k2' } }, icons: { i: 4 }, iconContainer: 'C', sets: { S: 6 } }), merged);
  ok('unfoundOf: each name the drawing wanted that the answer does not hold, by list',
    JSON.stringify(unfoundOf({ styles: ['a', 'b'], fillStyles: [], icons: ['i'], vars: ['v'], components: ['S', 'T'], swaps: ['Star', 'Sun'], container: 'C' }, { styles: { a: 1 }, icons: {}, vars: { v: 1 }, sets: { S: 1 }, swaps: { 'Icons/Star': 1 }, iconContainer: null }))
      === JSON.stringify(['styles b', 'icons i', 'components T', 'swaps Sun', 'container C']));
  fs.rmSync(home, { recursive: true, force: true }); }
{ // drawn against the stand-in for Figma (offline-figma.mjs): what the drawing sets on the nodes it makes
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const drawn = async (c) => { const r = await runOffline(pluginCode(c, {}), fakeFigma()); if (r.error) throw new Error(r.error); return { ...r, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
  // (2026-11-30: a frame Figma hugs at a size it keeps, holding only a layer placed out of its flow (a slot round its
  // backdrop), was drawn fixed: derive's hugHeld says it hugs there)
  const slot = (held) => ({ contract: 1, component: 'Card', props: {}, ...(held && { hugHeld: { 'slot.width': [{}], 'slot.height': [{}] } }),
    anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'hug', height: 'hug' },
      slot: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 160, height: 160 },
      'slot/backdrop': { kind: 'graphic', parent: 'slot', order: 0, shape: 'rectangle', position: 'absolute', absolute: { x: 0, y: 0 }, width: 10, height: 10 } }, variants: [] });
  const held = (await drawn(slot(true))).at('Slot'), fixed = (await drawn(slot(false))).at('Slot');
  // (2026-12-01, review: hugging from the start, it took its backdrop's 10 as that joined its flow, and kept it once the
  // backdrop was placed absolutely; the stand-in re-hugs as Figma does, so the backdrop here is smaller than the hug)
  // covers to-figma: size-hug size-fixed
  ok('a frame Figma hugs at the size it holds only placed layers at (hugHeld) is drawn hugging at that size, its smaller placed layer not taken; one not held is fixed',
    held.layoutSizingHorizontal === 'HUG' && held.layoutSizingVertical === 'HUG' && held.width === 160 && held.height === 160 && fixed.layoutSizingHorizontal === 'FIXED' && fixed.layoutSizingVertical === 'FIXED', JSON.stringify([held, fixed]));
  // (a held size bound to a token: hugging at the token's value, unbound, as a hug has no size of its own to bind)
  const tok = slot(true); tok.anatomy.slot = { ...tok.anatomy.slot, width: 'Size/160', height: 'Size/160' };
  const t = await runOffline(pluginCode(tok, { values: { 'Size/160': 160 } }), fakeFigma()), ts = Object.entries(t.shape).find(([k]) => k.endsWith('/Slot'))[1];
  // covers to-figma: size-hug
  ok('…a held size a token gives too: hugging at its value', ts.layoutSizingHorizontal === 'HUG' && ts.layoutSizingVertical === 'HUG' && ts.width === 160 && ts.height === 160 && !(ts.bound || {}).width, JSON.stringify(ts));
  // (2026-12-03: a card hugging its height while its content fills it there, held at its drawn size by derive
  // (figma-fact:hug-along-fill-keeps-size): drawn hugging at that size, its content filling what is left)
  const card = { contract: 1, component: 'Card', props: {}, hugHeld: { 'root.height': [{}] },
    anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 100, height: 120 },
      top: { kind: 'graphic', parent: 'root', order: 0, shape: 'rectangle', width: 'fill', height: 40 },
      content: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'column', gap: 0 }, width: 'fill', height: 'fill' } }, variants: [] };
  const cr = await drawn(card), cRoot = cr.shape.Card, cContent = cr.at('Content');
  // covers to-figma: size-hug size-fill-main
  ok('…and a frame hugging along a layer that fills there, held at its drawn size: hugging at it, the filling layer sized, not frozen, there',
    cRoot.layoutSizingVertical === 'HUG' && cRoot.height === 120 && cContent.layoutSizingVertical === 'FILL' && !(cContent.frozen || {}).height, JSON.stringify([cRoot, cContent]));
  // (at the combinations it holds at only: fixed at the others)
  const mixed = { ...slot(false), props: { status: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Status' } }, hugHeld: { 'slot.height': [{ status: 'a' }] } };
  const m = await drawn(mixed), at = (v) => Object.entries(m.shape).find(([k]) => k.endsWith(`Status=${v}/Slot`))[1];
  // covers to-figma: size-hug size-fixed
  ok('…at the combinations derive says it hugs at, fixed at the rest', at('A').layoutSizingVertical === 'HUG' && at('A').layoutSizingHorizontal === 'FIXED' && at('B').layoutSizingVertical === 'FIXED', JSON.stringify(Object.keys(m.shape)));
  // (2026-12-01: a box with a minimum width and no auto layout, its own or its parent's, was said and drawn without it;
  // Figma refuses one there but keeps one set while auto layout is on once it is off, figma-fact:min-kept-after-layout-off)
  { const block = { contract: 1, component: 'Block', props: {}, anatomy: { root: { kind: 'container', width: 160, height: 40, minWidth: 160 },
      box: { kind: 'container', parent: 'root', order: 0, width: 80, height: 20, minWidth: 64, absolute: { x: 10, y: 10 } },
      'box/dot': { kind: 'graphic', parent: 'box', order: 0, shape: 'rectangle', width: 4, height: 4, absolute: { x: 3, y: 5 } } }, variants: [] };
    const r = await drawn(block), root = Object.entries(r.shape).find(([k]) => !k.includes('/'))[1], box = r.at('Box'), dot = r.at('Dot');
    // covers to-figma: min-width layout-none position-xy
    ok('a box with a minimum and no auto layout holds it, its auto layout off again, its size and its layers\' points as drawn, nothing said',
      root.minWidth === 160 && root.layoutMode === 'NONE' && root.width === 160 && root.height === 40 && box.minWidth === 64 && box.layoutMode === 'NONE' && box.width === 80 && box.height === 20
      && dot.x === 3 && dot.y === 5 && !r.missing.some((x) => /minWidth/.test(x)), JSON.stringify([root, box, dot, r.missing])); }
  // (2026-12-01: a layer the library drew as a group was drawn as a frame: a checkbox's group read FRAME, its marks 28
  // off. The contract states a group's layers' points in the group's box (derive's inGroup, 2026-12-17), and Figma in
  // the frame that holds the group: restated by the group's point)
  { const grouped = (parentLayout, kids = true, more = {}, props = {}) => ({ contract: 1, component: 'Mark', props, anatomy: { root: { kind: 'container', width: 60, height: 20, ...(parentLayout && { layout: { direction: 'row', gap: 8, align: 'start', crossAlign: 'start' } }) },
      lead: { kind: 'container', parent: 'root', order: 0, width: 20, height: 20, ...(!parentLayout && { absolute: { x: 0, y: 0 } }) },
      g: { kind: 'container', parent: 'root', order: 1, name: 'Cluster', width: 20, height: 20, ...(!parentLayout && { absolute: { x: 28, y: 0 } }), ...more },
      ...(kids && { 'g/a': { kind: 'graphic', parent: 'g', order: 0, name: 'A', shape: 'rectangle', width: 20, height: 20, absolute: { x: 0, y: 0 } },
        'g/b': { kind: 'graphic', parent: 'g', order: 1, name: 'B', shape: 'rectangle', width: 10, height: 10, absolute: { x: 5, y: 5 } } }) }, variants: [] });
    const draw = async (c, groups, keys = {}) => { const r = await runOffline(pluginCode(c, { groups, ...keys }), fakeFigma()); if (r.error) throw new Error(r.error); return r; };
    const pathOf = (r, name, under = '') => Object.keys(r.shape).find((k) => k.endsWith(`/${name}`) && k.includes(under));
    const one = { '': ['g'] };
    { // (review, 2026-12-17) a layer stretched across a group whose width is a token, not a number: its width is not
      // worked out from the far edge a group cannot pin, and the drawing says so rather than drop it unsaid
      const c = grouped(false, false, { width: 'Size/Wide' });
      c.anatomy['g/a'] = { kind: 'graphic', parent: 'g', order: 0, name: 'A', shape: 'rectangle', height: 20, absolute: { x: 2, y: 0, end: 3 }, constraints: { horizontal: 'stretch' } };
      const r = await draw(c, one);
      // covers to-figma: group constraint-stretch
      ok('a layer stretched across a group whose width is no number says its width is not drawn', (r.missing || []).some((m) => /^A's width \(stretched across a group/.test(m)), JSON.stringify(r.missing)); }
    for (const flow of [false, true]) {
      const r = await draw(grouped(flow), one);
      const g = r.shape[pathOf(r, 'Cluster')], a = r.shape[pathOf(r, 'A')], b = r.shape[pathOf(r, 'B')];
      // covers to-figma: group position-xy
      // (in an auto layout no point of the group's is recorded: the point the layout gives it is added, 28 past the lead)
      const o = 28;
      ok(`a layer the library drew as a group is drawn as a group of its layers, at its place among its siblings, its layers at their points in the frame that holds it, by the group's point (${flow ? 'in an auto layout' : 'in a frame no auto layout places'})`,
        g && g.type === 'GROUP' && g.index === 1 && pathOf(r, 'A').endsWith('/Cluster/A') && a.x === o && a.y === 0 && b.x === o + 5 && b.y === 5 && !r.missing.length, JSON.stringify([r.shape, r.missing]));
    }
    const plain = await draw(grouped(false), null);
    ok('…one not marked a group stays a frame', plain.shape[pathOf(plain, 'Cluster')].type === 'FRAME');
    const empty = await draw(grouped(false, false), one);
    ok('…one holding nothing stays a frame, said: Figma makes no empty group', empty.shape[pathOf(empty, 'Cluster')].type === 'FRAME' && empty.missing.some((x) => /Cluster \(a group holding nothing/.test(x)), JSON.stringify(empty.missing));
    // (review, 2026-12-01: one placed absolutely in an auto layout lost that placement once grouped)
    const abs = await draw(grouped(true, true, { absolute: { x: 28, y: 0 } }), one), ag = abs.shape[pathOf(abs, 'Cluster')], aa = abs.shape[pathOf(abs, 'A')];
    // covers to-figma: group absolute-in-auto-layout
    ok('…one placed absolutely in an auto layout stays placed so as a group, its layers at their points', ag.type === 'GROUP' && ag.layoutPositioning === 'ABSOLUTE' && aa.x === 28 && !abs.missing.length, JSON.stringify([ag, aa, abs.missing]));
    const tok = await draw(grouped(false, true, { width: 'Size/20' }), one, { values: { 'Size/20': 20 } });
    ok('…a size bound to a token is not carried to the group, said: a group\'s size is its layers\'', tok.shape[pathOf(tok, 'Cluster')].type === 'GROUP' && tok.missing.some((x) => /^Cluster's width Size\/20 \(a group's size is its layers'/.test(x)), JSON.stringify(tok.missing));
    // (review: a part a group in one variant only was drawn a group in every variant; one with a frame's own look or
    // layout is never grouped, whatever it is marked)
    const tone = { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } };
    const pv = await draw(grouped(false, true, {}, tone), { 'Tone=A': ['g'] });
    // covers to-figma: group
    ok('…a group in one variant only is drawn a group there alone', pv.shape[pathOf(pv, 'Cluster', 'Tone=A/')].type === 'GROUP' && pv.shape[pathOf(pv, 'Cluster', 'Tone=B/')].type === 'FRAME', JSON.stringify(Object.keys(pv.shape)));
    for (const [what, more] of [['an auto layout', { layout: { direction: 'row' } }], ['a fill', { background: '#ff0000' }], ['corners', { radius: 4 }], ['a clip', { overflow: 'hidden' }], ['a minimum', { minWidth: 20 }]]) {
      const r = await draw(grouped(false, true, more), one);
      ok(`…one with ${what} of its own stays a frame, said`, r.shape[pathOf(r, 'Cluster')].type === 'FRAME' && r.missing.some((x) => /^Cluster \(a group with a frame's own .*: drawn as a frame\)$/.test(x)), JSON.stringify(r.missing));
    }
    // (review: one kept a frame took its layers' points, then stated in the frame that holds the group, inside itself; now
    // stated in the group's box, they stand in the frame as they are)
    const turned = await draw(grouped(false, true, { rotation: 90 }), one), ta = turned.shape[pathOf(turned, 'A')], tb = turned.shape[pathOf(turned, 'B')];
    // covers to-figma: position-xy
    ok('…one kept a frame has its layers at their points in it', turned.shape[pathOf(turned, 'Cluster')].type === 'FRAME' && ta.x === 0 && ta.y === 0 && tb.x === 5 && tb.y === 5, JSON.stringify([ta, tb]));
    // (third review: a turned or mirrored frame turns its layers again, which a restated point does not undo; Figma's
    // own turn of a group's layers is not probed, so said, never claimed kept)
    ok('…one kept a frame because it is turned says its layers\' turn is not carried', turned.missing.some((x) => /^Cluster \(a group turned or mirrored: drawn as a frame; its layers' turn not carried/.test(x)), JSON.stringify(turned.missing));
    const sideOnly = await draw(grouped(false, true, { constraints: { horizontal: 'max' } }), one);
    ok('…a constraint given on one axis only, the other min, is said dropped', sideOnly.missing.some((x) => /^Cluster's constraints \(a group has none/.test(x)), JSON.stringify(sideOnly.missing));
    const minOnly = await draw(grouped(false, true, { constraints: { horizontal: 'min' } }), one);
    ok('…one given min on one axis, the other left out, is no constraint to drop', !minOnly.missing.some((x) => /constraints/.test(x)), JSON.stringify(minOnly.missing));
    // (second review: the origin was the least point of the layers set directly in it and unturned; a turned layer, and
    // an inner group's layers, were left at the outer frame's points)
    const nested = grouped(false, true, { radius: 4, absolute: { x: 20, y: 0 } });
    nested.anatomy.g.width = 30;
    nested.anatomy['g/h'] = { kind: 'container', parent: 'g', order: 2, name: 'Inner', width: 10, height: 10, absolute: { x: 20, y: 10 } };
    nested.anatomy['g/h/c'] = { kind: 'graphic', parent: 'g/h', order: 0, name: 'C', shape: 'rectangle', width: 10, height: 10, absolute: { x: 0, y: 0 } };
    nested.anatomy['g/a'] = { ...nested.anatomy['g/a'], rotation: 90, absolute: { x: 8, y: 0 } };
    nested.anatomy['g/b'] = { ...nested.anatomy['g/b'], absolute: { x: 13, y: 5 } };
    const nr = await draw(nested, { '': ['g', 'g/h'] }), nn = (name) => nr.shape[pathOf(nr, name)];
    // covers to-figma: position-xy
    ok('…one kept a frame holds its layers at their points, a turned one too, and an inner group\'s restated in it by the inner group\'s point',
      nn('Cluster').type === 'FRAME' && nn('Inner').type === 'GROUP' && nn('A').x === 8 && nn('B').x === 13 && nn('B').y === 5 && nn('C').x === 20 && nn('C').y === 10, JSON.stringify([nn('A'), nn('B'), nn('C'), nr.missing]));
    const held = grouped(false, true, { radius: 4 }); held.anatomy['g/b'] = { ...held.anatomy['g/b'], constraints: { horizontal: 'max', vertical: 'min' } };
    const hr = await draw(held, one);
    ok('…its layers\' constraints, stated for the frame that holds the group, said to apply to it now', hr.missing.some((x) => /^Cluster's layers' constraints \(/.test(x)), JSON.stringify(hr.missing));
    const pinned = await draw(grouped(false, true, { constraints: { horizontal: 'max', vertical: 'min' } }), one);
    ok('…a group made of one that had constraints of its own says they are dropped', pinned.missing.some((x) => /^Cluster's constraints \(a group has none/.test(x)), JSON.stringify(pinned.missing));
    // (2026-12-18: derive gives a group the word every layer of it states, groupConstraints; nothing is dropped then)
    const theirs = grouped(false, true, { constraints: { horizontal: 'scale', vertical: 'scale' } });
    for (const k of ['g/a', 'g/b']) theirs.anatomy[k] = { ...theirs.anatomy[k], constraints: { horizontal: 'scale', vertical: 'scale' } };
    const tr = await draw(theirs, one);
    // a group's constraints, as derive writes them
    ok('…one whose every layer states its constraints is no constraint to drop', !tr.missing.some((x) => /^Cluster's constraints/.test(x)), JSON.stringify(tr.missing));
    // (review: a layer with no point recorded, in a group, was centred on the group, not on the frame that holds it)
    const lone = grouped(false); lone.anatomy['g/c'] = { kind: 'graphic', parent: 'g', order: 2, name: 'C', shape: 'rectangle', width: 10, height: 10, position: 'absolute', placeUnrecorded: true };
    const lc = await draw(lone, one), c = lc.shape[pathOf(lc, 'C')];
    // covers to-figma: position-xy
    // (2026-12-11, no-guess audit row 65: it was centred; its point not recorded, it is not placed, said)
    ok('…a layer of a group with no point recorded is not placed, never centred, and said', c.x === undefined && c.y === undefined && lc.missing.some((x) => /^C's place \(no point recorded: not placed\)$/.test(x)), JSON.stringify([c, lc.missing])); }
  // (2026-12-01: a deprecated text style another library lent withheld its font, a symbol, and its text was drawn
  // unstyled in the font a new text is made in, nothing said of why)
  { const lent = { contract: 1, component: 'Note', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 'hug', height: 'hug' }, label: { kind: 'text', parent: 'root', order: 0, typography: 'Old/Body', content: 'Hi' } }, variants: [] };
    const withheld = () => { const f = fakeFigma(), loaded = []; f.figma.importStyleByKeyAsync = async (key) => ({ id: `S:${key}`, key: `copy of ${key}`, name: 'Old/Body', type: 'TEXT', fontName: Symbol('withheld'), fontSize: 14 }); const load = f.figma.loadFontAsync; f.figma.loadFontAsync = async (x) => { loaded.push(x); return load(x); }; return { f, loaded }; };
    const a = withheld(), r1 = await runOffline(pluginCode(lent, { styles: { 'Old/Body': 'k1' }, styleFonts: { 'Old/Body': { family: 'Glyphic Sans', style: 'Regular' } } }), a.f), l1 = Object.entries(r1.shape).find(([k]) => k.endsWith('/Label'))[1];
    const b = withheld(), r2 = await runOffline(pluginCode(lent, { styles: { 'Old/Body': 'k1' } }), b.f), l2 = Object.entries(r2.shape).find(([k]) => k.endsWith('/Label'))[1];
    // covers to-figma: text-style
    ok('a lent style whose copy withholds its font is drawn in the font the snapshot recorded for it; with none recorded, said, never drawn silently',
      a.loaded.some((x) => x && x.family === 'Glyphic Sans' && x.style === 'Regular') && l1.textStyleId === 'S:k1' && !r1.missing.some((x) => /withholds/.test(x))
      && !l2.textStyleId && r2.missing.some((x) => /^font of Old\/Body \(its copy withholds its font/.test(x)), JSON.stringify([l1, r1.missing, l2, r2.missing])); }
  // (2026-12-02: a pager's second icon renamed arrow-right in the library, its own name kept by derive (a swap keeps a
  // layer's name, figma-fact:swap-keeps-layer-name): a drawing that leaves it Icon is a row; code, which names no layer,
  // drawing the component's icon there is none)
  { const btn = { contract: 1, component: 'Button', props: {}, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', order: 0 }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/plus', with: { Size: '16' }, order: 0 } }, variants: [] };
    const mains = (n) => (n === 'Button' ? btn : null);
    const page = (inner, code) => ({ contract: 1, component: 'Pager', ...(code && { code: { from: 'code' } }), props: {}, variants: [], anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: {}, order: 0 }, ...inner } });
    const renamed = { 'b/content': { kind: 'container', parent: 'b', order: 0 }, 'b/content/arrowRight': { kind: 'instance', parent: 'b/content', component: 'Icon/plus', with: { Size: '16' }, order: 0, name: 'arrow-right' } };
    const lib = page(renamed);
    ok('a layer the library renames inside an instance, left unnamed by code, is its component\'s at its place: no row; a drawing that leaves it unrenamed is one',
      !roundTrip(lib, page({}, true), { mains }).rows.length && roundTrip(lib, page({}), { mains }).rows.some((r) => r.at === 'b/content/arrowRight'),
      JSON.stringify([roundTrip(lib, page({}, true), { mains }).rows, roundTrip(lib, page({}), { mains }).rows]));
    // (review: a reading that holds its own layer at that place, an override of it, is never filled beside it: one layer
    // at order 0, not two)
    const own = page({ 'b/content': { kind: 'container', parent: 'b', order: 0 }, 'b/content/icon': { kind: 'instance', parent: 'b/content', component: 'Icon/plus', with: { Size: '16' }, order: 0, opacity: 0.5 } }, true);
    const rows = roundTrip(lib, own, { mains }).rows;
    ok('…a reading holding its own layer at that place is not filled beside it: no order rows doubled', !rows.some((r) => /\.order$/.test(r.at)) && rows.filter((r) => r.at === 'b/content/icon').length <= 1, JSON.stringify(rows)); }
  // (2026-12-02: a card's type pinned to Mobile on its root, the collection's every variable hidden from publishing and
  // bound only by its text styles, was drawn at Desktop, said unreachable; a mode reaches a style's variables through the
  // frame above the text, figma-fact:explicit-mode-reaches-style-variables)
  { const typed = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 'hug', height: 'hug', modes: { 'responsive-type': 'mobile' } }, label: { kind: 'text', parent: 'root', order: 0, typography: 'Heading/md', content: 'Hi' } }, variants: [] };
    const f = fakeFigma();
    f.figma.importStyleByKeyAsync = async (key) => ({ id: `S:${key}`, key, name: 'Heading/md', type: 'TEXT', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 28, boundVariables: { fontSize: { type: 'VARIABLE_ALIAS', id: 'V:size' } } });
    f.figma.getStyleByIdAsync = async (id) => f.figma.importStyleByKeyAsync(id.slice(2));
    f.figma.variables.getVariableByIdAsync = async (id) => (id === 'V:size' ? { id, key: 'k-size', name: 'Heading/md/size', variableCollectionId: 'C:type' } : null);
    f.figma.variables.getVariableCollectionByIdAsync = async (id) => (id === 'C:type' ? { id, name: '5. Responsive type', modes: [{ name: 'Desktop', modeId: 'M:d' }, { name: 'Mobile', modeId: 'M:m' }], defaultModeId: 'M:d' } : null);
    const r = await runOffline(pluginCode(typed, { styles: { 'Heading/md': 'k-head' }, modes: { 'responsive-type': [{ collection: '5. Responsive type', names: { mobile: 'Mobile', desktop: 'Desktop' } }] } }), f);
    const rootShape = (r.shape || {}).Card;
    // covers to-figma: explicit-mode
    ok('a mode whose collection only the text styles under the layer bind is reached through them and set',
      JSON.stringify(rootShape.modes) === JSON.stringify({ '5. Responsive type': 'M:m' }) && !(r.missing || []).some((x) => /mode/.test(x)), JSON.stringify([r.error, rootShape && rootShape.modes, r.missing]));
    // (review: and the style a text already has, none queued for it (a text inside a placed instance), read by its id)
    const g = fakeFigma(), asked = [];
    for (const k of ['importStyleByKeyAsync']) g.figma[k] = f.figma[k];
    g.figma.getStyleByIdAsync = async (id) => { asked.push(id); return f.figma.importStyleByKeyAsync(id.slice(2)); };
    g.figma.variables.getVariableByIdAsync = f.figma.variables.getVariableByIdAsync; g.figma.variables.getVariableCollectionByIdAsync = f.figma.variables.getVariableCollectionByIdAsync;
    const make = g.figma.createText; g.figma.createText = () => { const t = make(); t.__set('textStyleId', 'S:k-had'); return t; };
    const bare = { ...typed, anatomy: { ...typed.anatomy, label: { kind: 'text', parent: 'root', order: 0, content: 'Hi' } } };
    const r2 = await runOffline(pluginCode(bare, { modes: { 'responsive-type': [{ collection: '5. Responsive type', names: { mobile: 'Mobile', desktop: 'Desktop' } }] } }), g);
    // covers to-figma: explicit-mode
    ok('…and through the style a text already has, by its id, none queued for it', JSON.stringify(((r2.shape || {}).Card || {}).modes) === JSON.stringify({ '5. Responsive type': 'M:m' }) && asked.includes('S:k-had'), JSON.stringify([r2.error, asked, r2.shape && r2.shape.Card && r2.shape.Card.modes, r2.missing])); }
  // (2026-12-01: a library held two components of one last name, and a swap to it, said by that name, drew the first)
  { const bar = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start' }, width: 'hug', height: 'hug' }, btn: { kind: 'instance', parent: 'root', order: 0, component: 'Button', key: 'kb', with: { Icon: 'settings' } } }, variants: [] };
    const known = { kb: { name: 'Button', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: '' } } }, k1: { name: 'Icons/settings' }, k2: { name: 'Icons/settings' } };
    // (each import's node by its key, distinct ids for the two of one name, and the node the drawn instance's swap points at)
    const swapped = async (more) => { const f = fakeFigma({ known }), asked = [], byKey = {}, imp = f.figma.importComponentByKeyAsync; f.figma.importComponentByKeyAsync = async (k) => { asked.push(k); const c = await imp(k); byKey[k] = c.id; return c; };
      const r = await runOffline(pluginCode(bar, { variants: { 'Icons/settings': { 'Icons/settings': 'k1' } }, ...more }), f);
      const btn = f.nodes.find((x) => x.type === 'INSTANCE' && x.name === 'Btn'), icon = Object.entries(btn.componentProperties).find(([pk]) => pk.startsWith('Icon'))[1].value;
      const both = [(await imp('k1')).id, (await imp('k2')).id]; return { asked, r, to: Object.keys(byKey).find((k) => byKey[k] === icon) || null, apart: both[0] !== both[1] }; };
    const byKey = await swapped({ swapKeys: { btn: { Icon: { settings: 'k2' } } } }), byName = await swapped({}), other = await swapped({ swapKeys: { btn: { Icon: { more: 'k2' } } } });
    // covers to-figma: instance-swap
    ok('a swap is drawn by the key the library\'s walk found its component by, never the first of its name; by name only where no key is recorded for that value',
      byKey.to === 'k2' && !byKey.asked.includes('k1') && byKey.r.shape['Bar/Btn'].props.Icon === 'node Icons/settings' && !byKey.r.missing.length
      && byName.to === 'k1' && !byName.asked.includes('k2') && other.to === 'k1' && byKey.apart, JSON.stringify([byKey, byName, other]));
    const unkeyed = await swapped({ swapKeys: { btn: { $unkeyed: "its main's name, Button, is two folders'" } } });
    ok('a swap derive could key no main for, its name two folders\', is drawn by name and says why',
      unkeyed.to === 'k1' && unkeyed.r.missing.some((x) => /^\S.* Icon=settings \(no key for it: its main's name, Button, is two folders'; drawn by its name\)$/.test(x)), JSON.stringify(unkeyed.r.missing));
    ok('the keys of the swaps ride on their parts, never in the keys the drawing is handed', /"withKeys":\{"Icon":"k2"\}/.test(pluginCode(bar, { swapKeys: { btn: { Icon: { settings: 'k2' } } } })) && !/"swapKeys"/.test(pluginCode(bar, { swapKeys: { btn: { Icon: { settings: 'k2' } } } }))); }
  // the plugin code carries the one rule for a name hidden from publishing, and imports no set it hides (a folder of
  // its name included): placed from this file's own page instead
  { const card = { contract: 1, component: 'Card', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 10, height: 10 } } };
    const f = fakeFigma({ known: { 'k-part': { name: 'Part', variants: { 'A=1': 'k-p1' } }, 'k-pub': { name: 'Pub', variants: { 'A=1': 'k-q1' } } } }), asked = [], set = f.figma.importComponentSetByKeyAsync;
    f.figma.importComponentSetByKeyAsync = (k) => (asked.push(k), set(k));
    const code = pluginCode(card, { sets: { 'Cards/.Building Blocks/Part': 'k-part', Pub: 'k-pub' } });
    await runOffline(code, f);
    ok('a set in a hidden folder is never imported, a published one is',
      !asked.includes('k-part') && asked.includes('k-pub'), JSON.stringify(asked)); }
  // (2026-12-01: a slot's preferred set answered neither import, and its silence refused the whole drawing)
  // (and, from the review: a key a part imported is taken from its answer, never asked again; a silence is not kept, so
  // a second slot preferring that key asks again, and says it again)
  { const card = { contract: 1, component: 'Card', props: { items: { type: 'slot', figma: 'Items', preferred: ['k-silent', 'k-set', 'k-comp'] }, more: { type: 'slot', figma: 'More', preferred: ['k-silent', 'k-comp'] } }, variants: [],
      anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'hug', height: 'hug' }, items: { kind: 'slot', parent: 'root', order: 0, name: 'Items', layout: { direction: 'column', gap: 0 }, width: 100, height: 100 },
        row: { kind: 'instance', parent: 'root', order: 1, name: 'Row', component: 'Row', key: 'k-comp' } } };
    const f = fakeFigma({ known: { 'k-set': { name: 'List', variants: { 'A=1': 'k-v1' } }, 'k-comp': { name: 'Row' } } }), never = () => new Promise(() => {});
    const set = f.figma.importComponentSetByKeyAsync, comp = f.figma.importComponentByKeyAsync, make = f.figma.createComponent;
    const asked = {}, count = (k) => { asked[k] = (asked[k] || 0) + 1; };
    f.figma.importComponentSetByKeyAsync = (k) => (count(k), k === 'k-silent' ? never() : set(k)); f.figma.importComponentByKeyAsync = (k) => (count(k), k === 'k-silent' ? never() : comp(k));
    // (Figma makes a slot's property with its layer, as the stand-in does; More has no layer here, so it is given its property)
    f.figma.createComponent = () => { const c = make(); c.addComponentProperty('More', 'SLOT'); return c; };
    const quiet = globalThis.setTimeout; globalThis.setTimeout = (fn, ms) => quiet(fn, ms === 8000 ? 0 : ms);
    const r = await runOffline(pluginCode(card, { variants: { Row: { Row: 'k-comp' } } }), f).finally(() => { globalThis.setTimeout = quiet; });
    const owner = f.nodes.find((n) => ['COMPONENT', 'COMPONENT_SET'].includes(n.type) && Object.values(n.componentPropertyDefinitions || {}).some((d) => d.preferredValues));
    const slotDef = (name) => owner && Object.entries(owner.componentPropertyDefinitions).find(([k, d]) => d.type === 'SLOT' && k.startsWith(`${name}#`))[1].preferredValues;
    const prefs = slotDef('Items');
    // covers to-figma: slot
    ok('…a preferred key a part imported is taken from that import, asked of Figma once (a set and a component import at once); a silence is not kept, asked again for the next slot and said there too',
      asked['k-comp'] === 2 && asked['k-silent'] === 4 && JSON.stringify(slotDef('More')) === '[{"type":"COMPONENT","key":"k-comp"}]'
      && (r.missing || []).filter((m) => /preferred instance k-silent/.test(m)).length === 2, JSON.stringify([asked, slotDef('More'), r.missing]));
    // covers to-figma: slot
    ok('a slot\'s preferred instance whose import never answers is left out and said as a row that refuses nothing; the others are set with the type their import gave',
      !r.error && JSON.stringify(prefs) === '[{"type":"COMPONENT_SET","key":"k-set"},{"type":"COMPONENT","key":"k-comp"}]'
      && (r.missing || []).includes("Items's preferred instance k-silent (its type unknown: no import gave it in 8 s (one may have failed, the other not answered), so it is left out)") && !unansweredOf(r.missing || []).length, JSON.stringify([r.error, prefs, r.missing])); }
  // (2026-12-01, review: of two styles of one name, the first's font was lent to the one storeKeys imports, the last)
  { const two = { textStyles: [{ name: 'A', key: 'ka', family: 'Glyphic Sans', weight: 'SemiBold' }, { name: 'A', key: 'ka2', family: 'Glyphic Serif', weight: 'Bold' }, { name: 'B', key: 'kb', family: 'X', weight: 'Bold' }, { name: 'B', key: 'kb2', family: 'X', weight: 'Bold' }, { name: 'C', key: 'kc', weight: 'Bold' }] };
    const keyedTwo = storeKeys({ styles: ['A'], vars: [], fillStyles: [], icons: [], components: [], swaps: [] }, two, '/nonexistent', null, () => []), chosen = keyedTwo.styles;
    // (2026-12-12, no-guess audit row 58: two styles of one name key neither, never the last listed, and the name is not
    // looked up in the library file by name either)
    ok('two text styles of one name in the tokens key neither, and are not looked up by name: which one is not stated',
      !('A' in chosen) && !keyedTwo.missing.styles.includes('A'), JSON.stringify(keyedTwo));
    ok('a style\'s font is the one of the entry the drawing imports, by its name; two of one name that disagree and none chosen, none; that agree, theirs; one with no family, none',
      isDeepStrictEqual(styleFontsOf(two, ['A', 'B', 'C'], { A: 'ka2' }), { A: { family: 'Glyphic Serif', style: 'Bold' }, B: { family: 'X', style: 'Bold' } })
      && isDeepStrictEqual(styleFontsOf(two, ['A', 'B', 'C']), { B: { family: 'X', style: 'Bold' } }), JSON.stringify([chosen, styleFontsOf(two, ['A', 'B', 'C'], chosen)])); }
  // (2026-12-01: Figma links no property to a layer inside a slot: a text there kept its prop's name for words, "Header
  // text" for "Header", and a layer a boolean off by default shows stayed shown, as every boolean is drawn on)
  const slotted = await drawn({ contract: 1, component: 'Card', props: { headerText: { type: 'string', figma: 'Header text', default: 'Header' }, showNote: { type: 'boolean', figma: 'Show note', default: false, shows: ['content/note'] }, content: { type: 'slot', figma: 'Content' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, content: { kind: 'slot', parent: 'root', order: 0, content: '{content}', layout: { direction: 'column' } },
      'content/header': { kind: 'text', parent: 'content', order: 0, content: '{headerText}' }, 'content/note': { kind: 'container', parent: 'content', order: 1, width: 10, height: 10 } },
    variants: [{ when: { showNote: false }, remove: ['content/note'] }] });
  const header = Object.entries(slotted.shape).find(([k]) => /\/Header text$|\/Header$/.test(k)), note = slotted.at('Note');
  // covers to-figma: characters
  ok('a text inside a slot, its link refused, reads its prop\'s default; a layer a boolean off by default shows is hidden there, both links said',
    header && header[1].characters === 'Header' && note.visible === false && slotted.missing.filter((x) => /link to (characters|visible) \(in set_componentPropertyReferences: Cannot set component property references on slot sublayer\)/.test(x)).length === 2, JSON.stringify([header, note, slotted.missing]));
  ok('…the layer left at its default said: no boolean can show or hide it there', slotted.missing.includes('Note (hidden for good: Show note cannot show or hide it)'), JSON.stringify(slotted.missing));
  const blank = await drawn({ contract: 1, component: 'Tag', props: { labelText: { type: 'string', figma: 'Label text', default: '' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, content: '{labelText}' } }, variants: [] });
  // covers to-figma: characters
  ok('…a prop whose default is empty draws its text empty, never its name', blank.at('Label').characters === '', JSON.stringify(blank.at('Label')));
  // (2026-11-30: a minimum on a layer with no auto layout of its own, in one that has one, was never drawn: an image
  // tile at least 128 wide in a wrapping row; a root with no auto layout holds one too, set with its auto layout on)
  const tiles = await drawn({ contract: 1, component: 'Grid', props: {},
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, wrap: true, align: 'start', crossAlign: 'start' }, width: 400, height: 'hug' },
      tile: { kind: 'container', parent: 'root', order: 0, width: 'fill', height: 176, minWidth: 128, maxWidth: 370 } }, variants: [] });
  const bare = await drawn({ contract: 1, component: 'Block', props: {}, anatomy: { root: { kind: 'container', width: 96, height: 96, minWidth: 96 } }, variants: [] });
  // covers to-figma: min-width max-width
  ok('a minimum and maximum on a layer an auto layout holds are drawn; a root with no auto layout holds one too',
    tiles.at('Tile').minWidth === 128 && tiles.at('Tile').maxWidth === 370 && !tiles.missing.length && !bare.missing.length && bare.shape.Block.minWidth === 96, JSON.stringify([tiles.at('Tile'), tiles.missing, bare.missing]));
  // (2026-12-01: a placed instance's props set to the values they had marked it overridden, so the walk recorded its
  // layers on the drawn side alone and they could not be compared: only a prop that differs is set)
  const known = { 'k-cell': { name: 'Cell', props: { 'Show#1:0': { type: 'BOOLEAN', defaultValue: true }, 'Label#2:0': { type: 'TEXT', defaultValue: 'Hi' } } } };
  const placed = (w) => ({ contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, cell: { kind: 'instance', parent: 'root', order: 0, component: 'Cell', key: 'k-cell', with: w } } });
  const cellOf = async (w) => { const r = await runOffline(pluginCode(placed(w), { variants: { Cell: { Cell: 'k-cell' } } }), fakeFigma({ known })); if (r.error) throw new Error(r.error); return Object.entries(r.shape).find(([k]) => k.endsWith('/Cell'))[1]; };
  const same = await cellOf({ Show: true, Label: 'Hi' }), other = await cellOf({ Show: true, Label: 'Bye' });
  // covers to-figma: instance-overrides
  ok('a placed instance\'s props at its own values are not set; one that differs is, alone', !same.props && JSON.stringify(other.props) === JSON.stringify({ Label: 'Bye' }), JSON.stringify([same, other]));
}
{ // overrides on a placed instance's own layers, drawn as the library makes them: a frame's padding there, a layer's size,
  // a glyph's fill an instance of a component the library does not hold clears, every layer of an instance walked with
  // none showing hidden, and a variable mode whose collection no key reaches set through what the instance binds; each
  // guard held by a case that would pass without it
  const pd = { 'to-figma-running': '1' }, modesSet = [];
  let clearThrows = false, noModes = false;
  let ids = 0;
  const mk = (type, extra = {}) => {
    const t = { type, id: `n${++ids}`, name: '', visible: true, removed: false, children: [], parent: null, boundVariables: {}, fills: [], strokes: [], effects: [], layoutMode: 'NONE', width: 10, height: 10,
      layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', rotation: 0,
      paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, itemSpacing: 0, primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN', componentProperties: {}, componentPropertyDefinitions: {}, variantProperties: {}, ...extra,
      appendChild(c) { c.parent = this; this.children.push(c); }, insertChild(i, c) { c.parent = this; this.children.splice(i, 0, c); },
      // (Figma pins both axes a resize sizes)
      resize(w, h) { this.width = w; this.height = h; this.layoutSizingHorizontal = 'FIXED'; this.layoutSizingVertical = 'FIXED'; }, resizeWithoutConstraints(w, h) { this.width = w; this.height = h; },
      setBoundVariable() {}, setExplicitVariableModeForCollection(c, m) { modesSet.push(`${c.id} ${m}`); }, clearExplicitVariableModeForCollection(c) { if (clearThrows) throw 'refused as a string'; modesSet.push(`clear ${c.id}`); }, remove() {}, fillStyleId: '', async setFillStyleIdAsync(id) { this.fillStyleId = id; },
      getSharedPluginData: () => '', setSharedPluginData() {}, findAll(f = () => true) { const out = []; const w = (x) => { for (const c of x.children) { if (f(c)) out.push(c); w(c); } }; w(this); return out; }, findAllWithCriteria: () => [], findOne: () => null };
    // (Figma's refusals: a fill only under an auto layout parent, a hug only on an auto layout or a text)
    const flows = (x) => !!x && !!x.layoutMode && x.layoutMode !== 'NONE';
    // (and a hugging auto layout hugs what shows in its flow, as the stand-in for Figma does, when set to hug and when a
    // layer in it is shown or hidden: its layers along its direction with its gaps, the largest across, its padding
    // round both; with nothing there it keeps its size, figma-fact:hug-follows-flow-child, empty-hug-keeps-size)
    const rehug = (q) => {
      if (!q || !/^(HORIZONTAL|VERTICAL)$/.test(q.layoutMode || '')) return;
      const kids = q.children.filter((x) => x.visible !== false && x.layoutPositioning !== 'ABSOLUTE'), row = q.layoutMode === 'HORIZONTAL';
      if (!kids.length) return;
      const main = kids.reduce((x, c) => x + (row ? c.width : c.height), 0) + q.itemSpacing * (kids.length - 1) + (row ? q.paddingLeft + q.paddingRight : q.paddingTop + q.paddingBottom);
      const cross = Math.max(...kids.map((c) => (row ? c.height : c.width))) + (row ? q.paddingTop + q.paddingBottom : q.paddingLeft + q.paddingRight);
      const was = [q.width, q.height];
      if (q.layoutSizingHorizontal === 'HUG') q.width = row ? main : cross;
      if (q.layoutSizingVertical === 'HUG') q.height = row ? cross : main;
      // (its own parent follows, where it is in that parent's flow)
      if ((q.width !== was[0] || q.height !== was[1]) && q.layoutPositioning !== 'ABSOLUTE') rehug(q.parent);
    };
    // (a node rebuilt away throws on any read but removed, as Figma's does)
    const proxy = new Proxy(t, { get: (o, k) => (o.removed === true && k !== 'removed' && typeof k === 'string' ? (() => { throw new Error(`The node (${o.name}) has been removed`); })() : k in o ? o[k] : typeof k === 'string' && /^(set|get|create|add|remove|find)/.test(k) ? () => undefined : typeof k === 'string' && k !== 'then' && !ANY_NODE.has(k) ? (() => { throw new Error(`node.${k}: no such property '${k}' on ${o.type} node`); })() : undefined),
      set: (o, k, v) => { if (/^layoutSizing/.test(k) && ((v === 'FILL' && !flows(o.parent)) || (v === 'HUG' && !flows(o) && o.type !== 'TEXT'))) throw new Error(`${k} ${v} refused on ${o.name}`); o[k] = v;
        if ((/^layoutSizing/.test(k) && v === 'HUG') || k === 'layoutMode') rehug(proxy); if (k === 'visible') rehug(o.parent);
        return true; } });
    return proxy;
  };
  const paint = (extra = {}) => ({ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, ...extra });
  // the variables the main binds, each of a collection: a mode's collections are reached through them
  let binds = [], collections = {};
  const host = mk('COMPONENT', { name: 'Host', key: 'k-host' }), base = mk('COMPONENT', { name: 'Base', key: 'k-base' });
  const hidAt = [];
  const lastHost = { inst: null, find: (n) => lastHost.inst.children.find((x) => x.name === n) }, lastBase = { inst: null, find: (n) => lastBase.inst.children.find((x) => x.name === n) };
  const layers = () => [(() => { const pad = mk('FRAME', { name: 'Pad', layoutMode: 'HORIZONTAL', paddingBottom: 2 }); pad.appendChild(subOf()); return pad; })(), mk('FRAME', { name: 'Ring', width: 16, height: 16 }),
    mk('FRAME', { name: 'Hug', layoutMode: 'HORIZONTAL', width: 16, height: 16, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }),
    mk('FRAME', { name: 'Scaled', width: 16, height: 16 }), mk('FRAME', { name: 'Filler', width: 16, height: 16 }), mk('TEXT', { name: 'Words', width: 16, height: 16 }), mk('LINE', { name: 'Rule', width: 16, height: 0 }), mk('FRAME', { name: 'Turned', width: 16, height: 16, rotation: 90 }),
    mk('VECTOR', { name: 'Glyph', fills: [paint()] }), mk('VECTOR', { name: 'Unseen', fills: [paint({ visible: false })] }), mk('VECTOR', { name: 'Stated', fills: [paint()] }), mk('VECTOR', { name: 'Unlisted', fills: [paint()] }),
    (() => { const h = mk('FRAME', { name: 'Held', layoutMode: 'HORIZONTAL', width: 16, height: 16, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }); const kid = mk('FRAME', { name: 'Kid', width: 8, height: 8 }); let shown = true;
      // (Held's sizing when its flow layer is hidden: a hug then would keep only what is left, figma-fact:hidden-children-keep-size)
      Object.defineProperty(kid, 'visible', { configurable: true, get: () => shown, set: (x) => { if (!x) hidAt.push(`${h.layoutSizingHorizontal}/${h.layoutSizingVertical}`); shown = x; } }); h.appendChild(kid); h.appendChild(mk('FRAME', { name: 'Dot', layoutPositioning: 'ABSOLUTE' })); h.appendChild(mk('VECTOR', { name: 'Spot', layoutPositioning: 'ABSOLUTE', fills: [paint()] })); return h; })(),
    mk('FRAME', { name: 'Flat', width: 16, height: 16 }), mk('FRAME', { name: 'Snug', layoutMode: 'HORIZONTAL', width: 30, height: 16 }),
    mk('FRAME', { name: 'Stretched', layoutMode: 'HORIZONTAL', width: 16, height: 16 }),
    // (a resize to the size it has leaves its sizing as it was: figma-fact:resize-pins-fixed-sizing, the evidence conflicting)
    (() => { const p = mk('FRAME', { name: 'Pinned', layoutMode: 'HORIZONTAL', width: 30, height: 16, layoutSizingHorizontal: 'HUG' }); p.resize = function resize(w, h) { if (w !== this.width || h !== this.height) { this.layoutSizingHorizontal = 'FIXED'; this.layoutSizingVertical = 'FIXED'; } this.width = w; this.height = h; }; return p; })(),
    // (a layer the contract gives no number: never resized, its hugs left as its component has them)
    (() => { const p = mk('FRAME', { name: 'Loose', layoutMode: 'HORIZONTAL', width: 30, height: 16, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }); p.resized = 0; p.resize = function resize() { this.resized++; this.layoutSizingHorizontal = 'FIXED'; this.layoutSizingVertical = 'FIXED'; }; return p; })(),
    subOf(),
    // (an instance a swap renamed after its new component: drawn as the contract's Icon at its place)
    mk('INSTANCE', { name: 'Star' })];
  // (props set on an instance remove its descendants and make them again, its siblings kept
  // (figma-fact:nested-props-rebuild-descendants). The host's are made again as its component has them, or (`without`)
  // as a variant of it without Held has them)
  const rebuildHost = (keep = null) => { const h = lastHost.inst, kept = keep && keep.parent === h; for (const d of h.findAll()) if (d !== keep) d.removed = true; h.children.length = 0; for (const l of layers()) if (!without || l.name !== 'Held') h.appendChild(l.name === 'Sub' && kept ? keep : l); };
  // (the drawing sets no props on an instance once layers under it are found: props set late on the host are stood in
  // for here, made when a Sub of its, one beside Held or one a level down in Pad, has its own set; that Sub is kept, so
  // its own call returns. The guards these cases check are kept for such a late set)
  const subOf = () => { const sub = mk('INSTANCE', { name: 'Sub', componentProperties: { 'On#1:2': { type: 'BOOLEAN', value: false } } }); sub.getMainComponentAsync = async () => ({ name: 'Sub' });
    sub.setProperties = () => { if (rebuilds) rebuildHost(sub); }; if (subKids) { sub.appendChild(mk('FRAME', { name: 'Tag' })); sub.appendChild(mk('TEXT', { name: 'Note' })); }
    if (subKids === 'deep') { const d = mk('INSTANCE', { name: 'Deep' }); d.getMainComponentAsync = async () => ({ name: 'Deep' }); d.appendChild(mk('FRAME', { name: 'Leaf' })); d.appendChild(mk('TEXT', { name: 'Spare' })); sub.appendChild(d); } return sub; };
  let subKids = false, rebuilds = false, without = true, hostFlows = false, failMain = false, hostModes = {};
  host.createInstance = () => { const i = mk('INSTANCE', { name: 'Host', explicitVariableModes: hostModes, ...(hostFlows && { layoutMode: 'HORIZONTAL' }) }); if (noModes) delete i.setExplicitVariableModeForCollection; i.getMainComponentAsync = async () => { if (failMain) throw new Error('main unreadable'); return host; }; for (const l of layers()) i.appendChild(l); return (lastHost.inst = i); };
  base.createInstance = () => { const i = mk('INSTANCE', { name: 'Base' }); i.getMainComponentAsync = async () => base; i.appendChild(mk('FRAME', { name: 'A' })); i.appendChild(mk('VECTOR', { name: 'Glyph', fills: [paint()] })); i.appendChild(mk('VECTOR', { name: 'B', fills: [paint()] })); return (lastBase.inst = i); };
  const saved = globalThis.figma;
  globalThis.figma = { root: { children: [], getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData(ns, k, v) { pd[k] = v; } }, currentPage: mk('PAGE'), mixed: Symbol('mixed'),
    createText: () => mk('TEXT'), createComponent: () => mk('COMPONENT'), createFrame: () => mk('FRAME'), combineAsVariants: (cs) => { const st = mk('COMPONENT_SET'); cs.forEach((c) => st.appendChild(c)); return st; },
    loadFontAsync: async () => {}, listAvailableFontsAsync: async () => [], getStyleByIdAsync: async () => null, importStyleByKeyAsync: async () => null,
    importComponentByKeyAsync: async (k) => (k === 'k-base' ? base : host), importComponentSetByKeyAsync: async () => { throw new Error('a component, not a set'); },
    variables: { importVariableByKeyAsync: async () => { throw new Error('hidden from publishing'); }, getVariableByIdAsync: async (id) => (id.startsWith('V:') ? { id, key: id, name: id, variableCollectionId: id.slice(2) } : null),
      getVariableCollectionByIdAsync: async (id) => collections[id] || null, setBoundVariableForPaint: (p) => p, createVariableAlias: () => ({}) } };
  const setMain = () => { host.children.length = 0; host.appendChild(mk('VECTOR', { name: 'Glyph', fills: binds.map((c) => paint({ boundVariables: { color: { type: 'VARIABLE_ALIAS', id: `V:${c}` } } })) })); };
  const col = (id, name, ...modes) => ({ id, name, modes: modes.map((m) => ({ name: m, modeId: `${id}:${m}` })) });
  const c = { contract: 1, component: 'Row', props: {}, open: { i: ['Host#k-host'] }, hugHeld: { 'i/held.width': [{}], 'i/flat.width': [{}], 'i/snug.width': [{}], 'i/stretched.width': [{}] }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } },
    i: { kind: 'instance', parent: 'root', component: 'Host', key: 'k-host', order: 0 },
    'i/pad': { kind: 'container', parent: 'i', name: 'Pad', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 2.5, start: 0 } }, order: 0 },
    'i/ring': { kind: 'container', parent: 'i', name: 'Ring', width: 24, height: 24, order: 1 },
    'i/hug': { kind: 'container', parent: 'i', name: 'Hug', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 30, height: 'hug', order: 2 },
    'i/held': { kind: 'container', parent: 'i', name: 'Held', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 30, height: 'hug', order: 11 },
    'i/held/dot': { kind: 'container', parent: 'i/held', name: 'Dot', position: 'absolute', order: 0 },
    'i/flat': { kind: 'container', parent: 'i', name: 'Flat', width: 30, height: 16, order: 12 },
    'i/stretched': { kind: 'container', parent: 'i', name: 'Stretched', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 30, height: 16, constraints: { horizontal: 'stretch', vertical: 'top' }, order: 14 },
    'i/snug': { kind: 'container', parent: 'i', name: 'Snug', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 30, height: 16, order: 13 },
    'i/pinned': { kind: 'container', parent: 'i', name: 'Pinned', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 30, height: 16, order: 15 },
    'i/loose': { kind: 'container', parent: 'i', name: 'Loose', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'hug', height: 'hug', order: 16 },
    'i/filler': { kind: 'container', parent: 'i', name: 'Filler', width: 'fill', height: 24, order: 10 },
    'i/scaled': { kind: 'container', parent: 'i', name: 'Scaled', width: 24, height: 24, constraints: { horizontal: 'scale', vertical: 'scale' }, order: 3 },
    'i/words': { kind: 'text', parent: 'i', name: 'Words', width: 24, height: 24, order: 4 },
    'i/rule': { kind: 'graphic', parent: 'i', name: 'Rule', shape: 'line', width: 24, height: 0, order: 5 },
    'i/turned': { kind: 'container', parent: 'i', name: 'Turned', width: 24, height: 24, rotation: 90, order: 6 },
    'i/glyph': { kind: 'graphic', parent: 'i', name: 'Glyph', order: 7 }, 'i/unseen': { kind: 'graphic', parent: 'i', name: 'Unseen', order: 8 },
    'i/stated': { kind: 'graphic', parent: 'i', name: 'Stated', background: '#ff0000', order: 9 },
    j: { kind: 'instance', parent: 'root', component: 'Base', key: 'k-base', order: 1 }, 'j/glyph': { kind: 'graphic', parent: 'j', name: 'Glyph', order: 0 } }, variants: [] };
  const name = plan(c).variants[0].name.split(',').map((x) => x.trim()).sort().join(', ');
  const drawn = async (contract, keys = {}, opts = {}) => { modesSet.length = 0; ids = 0; setMain(); return run('const __token = 1;\n' + pluginCode(contract, { variants: { Host: { Host: 'k-host' }, Base: { Base: 'k-base' } }, ...keys }, opts)); };
  try {
    const first = await drawn(c, {}, { whole: { [name]: ['j'] } });
    // covers to-figma: padding
    ok('a frame inside a placed instance takes the padding the design gives it there, 2.5 drawn 2.5', lastHost.find('Pad').paddingBottom === 2.5, lastHost.find('Pad').paddingBottom);
    // covers to-figma: size-fixed
    ok('…and a layer the design sizes there is drawn at that size, its component\'s 16 resized to 24', lastHost.find('Ring').width === 24 && lastHost.find('Ring').height === 24, [lastHost.find('Ring').width, lastHost.find('Ring').height]);
    const hug = lastHost.find('Hug');
    // covers to-figma: size-fixed size-hug
    ok('…a resize there sizes only the axis the contract gives a number: the one it says hugs is said so again', hug.width === 30 && hug.height === 16 && hug.layoutSizingHorizontal === 'FIXED' && hug.layoutSizingVertical === 'HUG', [hug.width, hug.height, hug.layoutSizingHorizontal, hug.layoutSizingVertical]);
    const held = lastHost.find('Held'), flat = lastHost.find('Flat'), snug = lastHost.find('Snug');
    ok('…one Figma hugs at the size the design gives it there (derive\'s hugHeld), a layer in its flow still showing: fixed at that size, said', held.width === 30 && held.layoutSizingHorizontal === 'FIXED' && first.missing.some((x) => /^Held's width hugging \(a layer in its flow still shows/.test(x)), [held.width, held.layoutSizingHorizontal, first.missing]);
    ok('…one with no auto layout of its own is never hugged, said', flat.width === 30 && flat.layoutSizingHorizontal === 'FIXED' && first.missing.some((x) => /^Flat's width hugging \(no auto layout/.test(x)), [flat.width, flat.layoutSizingHorizontal, first.missing]);
    // covers to-figma: size-hug
    ok('…one at that size already hugs, its hug the only override', snug.width === 30 && snug.layoutSizingHorizontal === 'HUG', [snug.width, snug.layoutSizingHorizontal]);
    // (2026-12-01: a number at the size the layer has already left its hug in place, and the next resize moved it)
    const loose = lastHost.find('Loose');
    // covers to-figma: size-hug
    ok('…a layer given no number is never resized nor pinned: its hugs stay', loose.resized === 0 && loose.layoutSizingHorizontal === 'HUG' && loose.layoutSizingVertical === 'HUG', [loose.resized, loose.layoutSizingHorizontal, loose.layoutSizingVertical]);
    const pinned = lastHost.find('Pinned');
    // covers to-figma: size-fixed
    ok('…a number at the size it already has still pins that axis fixed', pinned.width === 30 && pinned.layoutSizingHorizontal === 'FIXED' && pinned.layoutSizingVertical === 'FIXED', [pinned.width, pinned.layoutSizingHorizontal, pinned.layoutSizingVertical]);
    const stretched = lastHost.find('Stretched');
    ok('…one its constraints stretch on that axis is left as override leaves it', stretched.width === 16 && stretched.layoutSizingHorizontal === 'FIXED', [stretched.width, stretched.layoutSizingHorizontal]);
    const filler = lastHost.find('Filler');
    ok('…a fill said back only under a parent with auto layout: under one without, the axis as it was, and the variant drawn', filler.height === 24 && filler.layoutSizingHorizontal === 'FIXED', [filler.height, filler.layoutSizingHorizontal]);
    ok('…and a text, a line, a turned layer and an axis its constraints scale are not resized', ['Words', 'Rule', 'Turned', 'Scaled'].every((x) => lastHost.find(x).width === 16), ['Words', 'Rule', 'Turned', 'Scaled'].map((x) => lastHost.find(x).width));
    ok('…a glyph of an instance drawn open (the contract\'s open) that states no fill has its component\'s fill cleared', lastHost.find('Glyph').fills.length === 0, lastHost.find('Glyph').fills);
    ok('…a paint the walk dropped as unseen is left as it is', lastHost.find('Unseen').fills.length === 1);
    ok('…one there that states a fill keeps one, and one not listed is not touched', lastHost.find('Stated').fills.length === 1 && lastHost.find('Unlisted').fills.length === 1);
    ok('…a layer of a held instance (not open) that states no fill keeps its component\'s', lastBase.find('Glyph').fills.length === 1);
    // covers to-figma: hidden-layer
    ok('…an instance kept whole that lists nothing inside has every layer it does not list hidden', lastBase.find('A').visible === false && lastBase.find('B').visible === false && lastBase.find('Glyph').visible === true);
    // (kept whole, its unlisted layer in its flow hidden first: then hugging, at the size, not that layer's)
    await drawn(c, {}, { whole: { [name]: ['i', 'j'] } });
    const heldWhole = lastHost.find('Held');
    // covers to-figma: size-hug
    ok('…hugging once the layers the drawing hides are hidden, its size kept, not its hidden layer\'s', heldWhole.width === 30 && heldWhole.layoutSizingHorizontal === 'HUG' && heldWhole.layoutSizingVertical === 'HUG' && heldWhole.children.find((x) => x.name === 'Kid').visible === false, [heldWhole.width, heldWhole.layoutSizingHorizontal, heldWhole.layoutSizingVertical]);
    // (its layer gone, props set late on the host having rebuilt it: the host, kept whole with its layers all hidden
    // and an auto layout, is not hugged in its place, nor its mode set; said)
    rebuilds = true; hostFlows = true;
    const rebuilt = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/held': { ...c.anatomy['i/held'], modes: { 'colour-helper': 'link' } }, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', with: { On: true }, order: 20 } } }, {}, { whole: { [name]: ['i', 'j'] } });
    rebuilds = false; hostFlows = false;
    // (the same, kept whole with Held's dot listed: Held, rebuilt away, is said, never its host's layers hidden for its)
    rebuilds = true;
    // (Held not held here: the hide pass's own word that it is gone is what is said)
    const { 'i/held.width': _held, ...notHeld } = c.hugHeld;
    const rebuiltWhole = await drawn({ ...c, hugHeld: notHeld, anatomy: { ...c.anatomy, 'i/pad/sub': { kind: 'instance', parent: 'i/pad', name: 'Sub', component: 'Sub', with: { On: true }, order: 5 } } }, {}, { whole: { [name]: ['i'] } });
    rebuilds = false;
    ok('…a layer kept whole rebuilt away: its host\'s layers the contract lists stay shown, said', ['Pad', 'Ring', 'Snug'].every((x) => lastHost.find(x).visible) && rebuiltWhole.missing.some((x) => /^Held \(not found again after props set on I rebuilt it/.test(x)), [lastHost.inst.children.map((x) => `${x.name}:${x.visible}`), rebuiltWhole.missing]);
    // (props set late on the host, rebuilding it before Held's own layers are looked for: none looked for in the host above,
    // so no vector of the host recoloured nor its Pad padded)
    rebuilds = true;
    const probe = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', with: { On: true }, order: 20 },
      'i/held/mark': { kind: 'graphic', parent: 'i/held', name: 'Mark', background: '#00ff00', order: 1 },
      'i/held/pad': { kind: 'container', parent: 'i/held', name: 'Pad', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 7, start: 0 } }, order: 2 } } }, {}, { whole: { [name]: ['j'] } });
    rebuilds = false;
    const vectors = lastHost.inst.children.filter((x) => x.type === 'VECTOR' && x.fills.length);
    ok('…layers under one rebuilt away are not looked for in the host: none of its vectors recoloured, its Pad not given Held\'s padding, said', vectors.every((x) => x.fills[0].color.g === 0) && lastHost.find('Pad').paddingBottom !== 7 && probe.missing.some((x) => /^Mark inside Held \(that layer was not found\)/.test(x)), [vectors.map((x) => x.fills), lastHost.find('Pad').paddingBottom, probe.missing]);
    // (a container inside an instance kept whole that lists no layer: its layers, all hidden where the library read it, are
    // hidden; where the instance is not kept whole they stay as its component has them)
    const { 'i/held/dot': _dot, ...noDot } = c.anatomy;
    hidAt.length = 0;
    await drawn({ ...c, anatomy: noDot }, {}, { whole: { [name]: ['i'] } });
    const kidsShown = (n) => lastHost.find(n).children.map((x) => x.visible !== false);
    const closedHeld = kidsShown('Held'), closedHug = ((h) => [h.layoutSizingHorizontal, h.layoutSizingVertical, h.width])(lastHost.find('Held')), hidWhile = [...hidAt];
    await drawn({ ...c, anatomy: noDot }, {}, { whole: { [name]: ['j'] } });
    // covers to-figma: size-hug
    ok('…its hugging axes fixed at their size while its layers are hidden, and hugging again after, at that size', JSON.stringify(hidWhile) === '["FIXED/FIXED"]' && JSON.stringify(closedHug) === '["HUG","HUG",30]', [hidWhile, closedHug]);
    // covers to-figma: hidden-layer
    ok('…a container listed with no layer inside an instance kept whole has its layers hidden, and only there', closedHeld.length === 3 && closedHeld.every((x) => !x) && kidsShown('Held').every((x) => x) && kidsShown('Pad').every((x) => x), [closedHeld, kidsShown('Held'), kidsShown('Pad')]);
    // (kept whole, Held lost before the hide pass: the host's other layers are left showing, said apart from Held's line)
    rebuilds = true;
    const shown = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', with: { On: true }, order: 20 },
      'i/held/mark': { kind: 'graphic', parent: 'i/held', name: 'Mark', background: '#00ff00', order: 1 },
      'i/held/box': { kind: 'container', parent: 'i/held', name: 'Box', order: 2 }, 'i/held/box/deep': { kind: 'container', parent: 'i/held/box', name: 'Deep', order: 0 } } }, {}, { whole: { [name]: ['i'] } });
    rebuilds = false;
    ok('…a hide left undone for a layer lost before it says the host\'s other layers show', shown.missing.some((x) => /'s layers the design hides are left showing \(Held not found again\)$/.test(x)) && shown.missing.filter((x) => /^Held \(not found again after props set on I rebuilt it/.test(x)).length === 1, shown.missing);
    ok('…a layer two below one rebuilt away is said inside the one not found, never its parent that was never looked for', shown.missing.includes('Deep inside Held (that layer was not found)') && !shown.missing.some((x) => /^Box \(not found again after props set on I rebuilt it/.test(x)), shown.missing);
    // (an instance a swap renamed, made again under its old name by props set late on the host: its parent's hide left as it is, never it hidden)
    rebuilds = true;
    const starAt = layers().findIndex((x) => x.name === 'Star');
    const swapped = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/icon': { kind: 'instance', parent: 'i', name: 'Icon', component: 'Icon', order: starAt }, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', with: { On: true }, order: 20 } } }, {}, { whole: { [name]: ['i'] } });
    rebuilds = false;
    // (2026-12-11, no-guess audit row 60: the instance at its place was taken for it and renamed; now none of its name is
    // there, so it is not found, said, and the one at its place is left as it is)
    ok('…an instance a swap renamed, none of its name there: not taken by its place, said; the one there not hidden', lastHost.find('Star').visible === true && swapped.missing.some((x) => /^Icon inside /.test(x)), [lastHost.inst.children.map((x) => `${x.name}:${x.visible}`), swapped.missing]);
    // (and the name the library gives a swapped instance, which no swap gives it (figma-fact:swap-keeps-layer-name), set on
    // the instance at its place once its host is placed: 2026-12-02, a pager's arrow-right drawn as Icon)
    const arrow = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/arrowRight': { kind: 'instance', parent: 'i', name: 'arrow-right', component: 'Icon', order: starAt } } }, {}, { whole: { [name]: ['i'] } });
    ok('…an instance the library names otherwise than the swap leaves it is not found by its place, said; the one there keeps its name', !lastHost.find('arrow-right') && !!lastHost.find('Star') && arrow.missing.some((x) => /^arrow-right inside /.test(x)), [lastHost.inst.children.map((x) => x.name), arrow.missing]);
    // (the case Figma makes: props set on an instance once layers under it were found make those layers again, each
    // found again by its name; here the host made again as its component has them. Its unlisted layers hidden on the
    // layers made again, its listed ones shown, a colour style queued for one set on the one made again, nothing said gone)
    rebuilds = true; without = false;
    const styleImport = figma.importStyleByKeyAsync; figma.importStyleByKeyAsync = async (k) => ({ id: `S:${k}`, key: k, name: k });
    const again = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/stated': { ...c.anatomy['i/stated'], fillStyle: 'Brand/Fill' }, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', with: { On: true }, order: 20 } } }, { fillStyles: { 'Brand/Fill': 'k-fill' } }, { whole: { [name]: ['i'] } });
    rebuilds = false; without = true; figma.importStyleByKeyAsync = styleImport;
    // covers to-figma: hidden-layer fill-style
    ok('…layers made again by props set on their instance are found again: hidden, shown and styled there, nothing said gone', !again.error && lastHost.find('Unlisted').visible === false && ['Pad', 'Ring', 'Held'].every((x) => lastHost.find(x).visible) && lastHost.find('Stated').fillStyleId === 'S:k-fill' && !again.missing.some((x) => /not found again|has been removed/.test(x)), [again.error, lastHost.inst.children.map((x) => `${x.name}:${x.visible}`), lastHost.find('Stated').fillStyleId, again.missing]);
    ok('…a held layer props set late on the host rebuilt away: its host neither hugged nor its mode set in its place, said', lastHost.inst.layoutSizingHorizontal === 'FIXED' && lastHost.inst.width === 10 && !modesSet.length && rebuilt.missing.filter((x) => /^Held \(not found again after props set on I rebuilt it/.test(x)).length === 1, [lastHost.inst.layoutSizingHorizontal, lastHost.inst.width, modesSet, rebuilt.missing]);
    // (a layer under one never found there is not looked for in the layer above that, which holds another of its name)
    const ghost = await drawn({ ...c, anatomy: { ...c.anatomy, 'i/ghost': { kind: 'container', parent: 'i', name: 'Ghost', order: 30 }, 'i/ghost/pad': { kind: 'container', parent: 'i/ghost', name: 'Pad', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 7, start: 0 } }, order: 0 },
      'i/ghost/mark': { kind: 'graphic', parent: 'i/ghost', name: 'Mark', background: '#00ff00', order: 1 }, 'i/held/mark': { kind: 'graphic', parent: 'i/held', name: 'Mark', background: '#00ff00', order: 1 } } }, {}, { whole: { [name]: ['j'] } });
    const black = (v) => v.fills.length === 1 && v.fills[0].color.g === 0;
    ok('…a layer under one never found is not looked for above it, said; nothing above it hidden or recoloured', lastHost.find('Pad').paddingBottom === 2.5 && ghost.missing.some((x) => /^Pad inside Ghost \(that layer was not found\)/.test(x))
      && lastHost.inst.children.every((x) => x.visible) && black(lastHost.find('Unlisted')), [lastHost.find('Pad').paddingBottom, ghost.missing, lastHost.find('Unlisted').fills]);
    const spot = lastHost.find('Held').children.find((x) => x.name === 'Spot');
    ok('…a graphic not found under a frame (not an instance) leaves that frame\'s vectors as they are, said', black(spot) && ghost.missing.includes('Mark inside Held'), [spot.fills, ghost.missing]);
    // (a nested instance in one kept whole that derive cut to its overrides at its own turn (derive's `cut`): a layer of it
    // the contract does not list is its component's own, showing; the host's own unlisted layer still hidden. 2026-12-02:
    // a sidebar's menu, kept whole, drew its items' label, texts and check hidden, each item cut to its avatar)
    subKids = true;
    const nested = { ...c, anatomy: { ...c.anatomy, 'i/sub': { kind: 'instance', parent: 'i', name: 'Sub', component: 'Sub', key: 'k-sub', order: 20 }, 'i/sub/tag': { kind: 'container', parent: 'i/sub', name: 'Tag', order: 0 } } };
    const subMain = { component: 'Sub', anatomy: { root: { kind: 'container' } } };
    const hostMain = { component: 'Host', anatomy: { root: { kind: 'container' }, sub: { kind: 'instance', parent: 'root', name: 'Sub', component: 'Sub', key: 'k-sub', order: 20 }, 'sub/tag': { kind: 'container', parent: 'sub', name: 'Tag', order: 0 } } };
    const resolving = (n) => (n === 'Sub' ? subMain : n === 'Host' ? hostMain : null);
    const sub = () => lastHost.inst.children.filter((x) => x.name === 'Sub').find((x) => x.children.length);
    const shows = (n, at = sub()) => at.children.find((x) => x.name === n).visible;
    await drawn(nested, {}, { whole: { [name]: ['i'] }, cut: { [name]: ['i/sub'] }, mains: resolving });
    ok('…a nested instance derive cut to its overrides inside one kept whole: its unlisted layer shows, the host\'s is hidden', shows('Note') === true && shows('Tag') === true && lastHost.find('Unlisted').visible === false, [sub().children.map((x) => `${x.name}:${x.visible}`), lastHost.find('Unlisted').visible]);
    // (the cut is derive's word, never guessed with the drawing's mains, which resolve more: one derive did not cut, its
    // mains not resolving it, stays held to its list, the drawing's resolving it or not)
    await drawn(nested, {}, { whole: { [name]: ['i'] }, mains: resolving });
    ok('…one derive did not cut stays listed in full though the drawing\'s mains resolve it: its unlisted layer hidden', shows('Note') === false && shows('Tag') === true, sub().children.map((x) => `${x.name}:${x.visible}`));
    // (and one the contract keeps open (its component no root at its props in derive's reading) is never cut, said cut or not)
    await drawn({ ...nested, open: { 'i/sub': ['Sub#k-sub'] } }, {}, { whole: { [name]: ['i'] }, cut: { [name]: ['i/sub'] }, mains: resolving });
    ok('…one the contract keeps open is listed as walked, never cut: its unlisted layer hidden', shows('Note') === false && shows('Tag') === true, sub().children.map((x) => `${x.name}:${x.visible}`));
    // (no word from derive for the variant, the drawing's own cut (keptWhole) keeping the host whole: no cut at all, all
    // under it held to its list)
    await drawn(nested, {}, { whole: {}, cut: { [name]: ['i/sub'] }, mains: resolving });
    ok('…the drawing\'s own cut keeping a host whole (derive read no such variant): nothing under it cut, its unlisted layer hidden', lastHost.find('Unlisted').visible === false && shows('Note') === false, [sub().children.map((x) => `${x.name}:${x.visible}`), lastHost.find('Unlisted').visible]);
    // (whole, cut, whole: the nearest above a level decides, so an instance kept whole inside a cut one hides what it does not list)
    subKids = 'deep';
    const deep = { ...nested, anatomy: { ...nested.anatomy, 'i/sub/deep': { kind: 'instance', parent: 'i/sub', name: 'Deep', component: 'Deep', key: 'k-deep', order: 1 }, 'i/sub/deep/leaf': { kind: 'container', parent: 'i/sub/deep', name: 'Leaf', order: 0 } } };
    await drawn(deep, {}, { whole: { [name]: ['i', 'i/sub/deep'] }, cut: { [name]: ['i/sub'] }, mains: resolving });
    const deepAt = () => sub().children.find((x) => x.name === 'Deep');
    ok('…kept whole inside one cut inside one kept whole: the inner whole hides its unlisted layer, the cut one\'s shows', shows('Spare', deepAt()) === false && shows('Leaf', deepAt()) === true && shows('Note') === true, [deepAt().children.map((x) => `${x.name}:${x.visible}`), sub().children.map((x) => `${x.name}:${x.visible}`)]);
    subKids = false;
    await drawn({ ...c, open: {} }, {}, { whole: { [name]: [] } });
    ok('…not open, no fill is cleared; without whole, nothing hidden', lastHost.find('Glyph').fills.length === 1 && lastBase.find('A').visible === true);
    // (2026-12-01: an image on a layer inside a placed instance was painted as a solid, grey: the library's picture of
    // that layer's name, at the contract's scale; none found, the layer's own paint left as it is, said)
    // (at the layer's own path of names, I/Glyph: never one found by its name alone elsewhere, no-guess audit row 18)
    const pics = mk('COMPONENT', { name: 'Pictures' }), picsI = mk('FRAME', { name: 'I' }); picsI.appendChild(mk('VECTOR', { name: 'Glyph', fills: [{ type: 'IMAGE', imageHash: 'h-glyph', scaleMode: 'FILL' }] })); pics.appendChild(picsI);
    const named = mk('COMPONENT', { name: 'Pictures' }); named.appendChild(mk('VECTOR', { name: 'Glyph', fills: [{ type: 'IMAGE', imageHash: 'h-named', scaleMode: 'FILL' }] }));
    const importComp = figma.importComponentByKeyAsync; figma.importComponentByKeyAsync = async (k) => (k === 'k-pics' ? pics : k === 'k-named' ? named : importComp(k));
    const imaged = { ...c, anatomy: { ...c.anatomy, 'i/glyph': { ...c.anatomy['i/glyph'], background: 'IMAGE:TILE' } } };
    await drawn(imaged, { image: 'k-pics' }, { whole: { [name]: [] } });
    const pic = lastHost.find('Glyph').fills;
    const none = await drawn(imaged, {}, { whole: { [name]: [] } });
    const byNameOnly = await drawn(imaged, { image: 'k-named' }, { whole: { [name]: [] } }), byNameFills = lastHost.find('Glyph').fills;
    // (review of 2026-12-01: two layers of one name with two pictures: the one at the layer's own path, never the first;
    // at a path the library holds none at, the name alone answers only where one layer carries it)
    const two = mk('COMPONENT', { name: 'Pictures' });
    for (const [frame, hash] of [['X', 'h-x'], ['I', 'h-i']]) { const f = mk('FRAME', { name: frame }); f.appendChild(mk('VECTOR', { name: 'Glyph', fills: [{ type: 'IMAGE', imageHash: hash, scaleMode: 'FILL' }] })); two.appendChild(f); }
    figma.importComponentByKeyAsync = async (k) => (k === 'k-two' ? two : importComp(k));
    const atPath = await drawn({ ...imaged, anatomy: { ...imaged.anatomy, i: { ...imaged.anatomy.i, name: 'I' } } }, { image: 'k-two' }, { whole: { [name]: [] } });
    const byPath = lastHost.find('Glyph').fills;
    const elsewhere = await drawn({ ...imaged, anatomy: { ...imaged.anatomy, i: { ...imaged.anatomy.i, name: 'Y' } } }, { image: 'k-two' }, { whole: { [name]: [] } });
    const byName = lastHost.find('Glyph').fills;
    // (second review: a layer the drawing makes is painted before it is placed, so its path is the contract's, never the
    // page's: the picture at Box/Photo, not the first Photo)
    const boxed = mk('COMPONENT', { name: 'Pictures' });
    for (const [frame, hash] of [['Other', 'h-other'], ['Box', 'h-box']]) { const f = mk('FRAME', { name: frame }); f.appendChild(mk('RECTANGLE', { name: 'Photo', fills: [{ type: 'IMAGE', imageHash: hash, scaleMode: 'FILL' }] })); boxed.appendChild(f); }
    figma.importComponentByKeyAsync = async (k) => (k === 'k-boxed' ? boxed : importComp(k));
    const frames = [], createFrame = figma.createFrame; figma.createFrame = () => { const f = createFrame(); frames.push(f); return f; };
    const own = await drawn({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', name: 'Box', order: 0, layout: { direction: 'row' } },
      'box/photo': { kind: 'container', parent: 'box', name: 'Photo', order: 0, width: 10, height: 10, background: 'IMAGE:FILL' } }, variants: [] }, { image: 'k-boxed' });
    figma.createFrame = createFrame; figma.importComponentByKeyAsync = importComp;
    const photo = frames.find((f) => f.name === 'Photo');
    ok('…a layer the drawing makes takes the picture at its own path in the contract, before it is placed',
      photo && photo.fills.length === 1 && photo.fills[0].imageHash === 'h-box' && !own.missing.includes('an image fill (IMAGE:FILL)'), JSON.stringify([photo && photo.fills, own.missing, own.error]));
    ok('…two layers of one name: the picture at the layer\'s own path; at another path, none by a name two carry, said',
      byPath[0].imageHash === 'h-i' && byName.every((f) => f.type === 'SOLID') && elsewhere.missing.includes('an image fill (IMAGE:TILE)') && !atPath.missing.includes('an image fill (IMAGE:TILE)'), JSON.stringify([byPath, byName, elsewhere.missing]));
    // covers to-figma: fill-image-tile
    ok('an image on a layer inside an instance is the library\'s picture at its path, at the contract\'s scale; none found, or one of its name at another path, the layer\'s own kept, said',
      byNameFills.every((f) => f.type === 'SOLID') && byNameOnly.missing.includes('an image fill (IMAGE:TILE)') && pic.length === 1 && pic[0].type === 'IMAGE' && pic[0].imageHash === 'h-glyph' && pic[0].scaleMode === 'TILE' && lastHost.find('Glyph').fills.every((f) => f.type === 'SOLID' && f.color.r === 0) && none.missing.includes('an image fill (IMAGE:TILE)'), JSON.stringify([pic, lastHost.find('Glyph').fills, none.missing]));
    // a mode: through the variables the instance's main binds, by the collection the tokens name exactly, else (none named) by
    // the contract's spelling; only one collection and one mode answering
    const moded = (modes) => ({ ...c, anatomy: { ...c.anatomy, i: { ...c.anatomy.i, modes } } });
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default', 'Link') };
    let out = await drawn(moded({ 'colour-helper': 'link' }));
    // covers to-figma: explicit-mode
    ok('a mode no collection of the tokens holds is set through the collection a variable the main binds is of, by the contract\'s spelling', modesSet.includes('C:h C:h:Link'), [modesSet, out.missing]);
    // (2026-12-01: a mode set to the one the layer has from its main marked it overridden, so the walk recorded the
    // instance's layers on the drawn side alone: only a mode that differs is set)
    hostModes = { 'C:h': 'C:h:Link' };
    out = await drawn(moded({ 'colour-helper': 'link' }));
    hostModes = {};
    ok('…one the layer already has is not set again', !modesSet.length && !out.missing.some((x) => /mode/.test(x)), [modesSet, out.missing]);
    // (2026-12-07: atlassian's Link set its icon's mode of a collection another library publishes, hidden, so no key reaches it
    // and its main binds none of it: in the library's own file the collection is the one its own component sets modes of)
    { const binds0 = binds, cols0 = collections; binds = []; collections = { 'C:o': col('C:o', 'Colour helper', 'Default', 'Link') };
      const own = { type: 'COMPONENT_SET', name: 'Row', parent: { type: 'PAGE', name: 'Row', getSharedPluginData: () => '' }, explicitVariableModes: {}, findAll: () => [{ explicitVariableModes: { 'C:o': 'C:o:Link' } }] };
      const keep = figma.root.findAllWithCriteria; figma.root.findAllWithCriteria = () => [own];
      // (the own file's lists, empty: what the drawing reads of it before it draws)
      const lists = { getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [] }, had = Object.keys(lists).filter((k) => k in figma);
      Object.assign(figma, Object.fromEntries(Object.entries(lists).filter(([k]) => !had.includes(k))));
      const vkeep = figma.variables.getLocalVariablesAsync; figma.variables.getLocalVariablesAsync ||= async () => [];
      try {
        out = await drawn(moded({ 'colour-helper': 'link' }), { ownFile: true });
        // covers to-figma: explicit-mode
        ok('…in the library\'s own file, one no key nor binding reaches is set on the collection of its name the library\'s own component sets modes of', modesSet.includes('C:o C:o:Link'), [modesSet, out.missing]);
        out = await drawn(moded({ 'colour-helper': 'link' }));
        ok('…in another file, never: said', !modesSet.length && out.missing.some((x) => /colour-helper/.test(x)), [modesSet, out.missing]);
        // (2026-12-07: atlassian's Button: its glyph's binding still reached an older copy of the helper, of the same name and
        // holding the mode; the library sets it on the copy its own component sets use)
        binds = ['C:a']; collections = { ...collections, 'C:a': col('C:a', 'Colour helper', 'Default', 'Link') };
        out = await drawn(moded({ 'colour-helper': 'link' }), { ownFile: true });
        ok('…and where the layer binds an older copy of that name, the one the library\'s own component sets use is set, said', modesSet.includes('C:o C:o:Link') && !modesSet.some((x) => /^C:a /.test(x)) && out.missing.some((x) => /own component sets use/.test(x)), [modesSet, out.missing]);
        binds = ['C:o'];
        out = await drawn(moded({ 'colour-helper': 'link' }), { ownFile: true });
        ok('…one that binds the copy they use is set there, nothing said', modesSet.includes('C:o C:o:Link') && !out.missing.some((x) => /colour|Colour/.test(x)), [modesSet, out.missing]);
      } finally { figma.root.findAllWithCriteria = keep; binds = binds0; collections = cols0; for (const k of Object.keys(lists)) if (!had.includes(k)) delete figma[k]; figma.variables.getLocalVariablesAsync = vkeep; }
    }
    // (2026-12-01: a mode the instance cleared on a layer its component sets one on, said none per collection: cleared there,
    // the collection found among the layer's own explicit modes by name; none set there, nothing to clear and nothing said)
    hostModes = { 'C:h': 'C:h:Link' };
    out = await drawn(moded({ 'colour-helper': 'none' }));
    hostModes = {};
    const clearedThere = [...modesSet];
    out = await drawn(moded({ 'colour-helper': 'none' }));
    // covers to-figma: explicit-mode
    ok('…a mode said cleared is cleared where the layer sets one, by its collection; where it sets none, nothing is done or said',
      JSON.stringify(clearedThere) === '["clear C:h"]' && !modesSet.length && !out.missing.some((x) => /mode/.test(x)), [clearedThere, modesSet, out.missing]);
    // (review: a collection the layer sets that will not be found is said, never passed; a clear Figma refuses is said in its
    // words, a thrown string too; a layer that holds no modes, only cleared ones asked, has nothing to clear and says nothing)
    hostModes = { 'C:gone': 'C:gone:x' };
    const lost = await drawn(moded({ 'colour-helper': 'none' }));
    hostModes = { 'C:h': 'C:h:Link' }; clearThrows = true;
    const refused = await drawn(moded({ 'colour-helper': 'none' }));
    hostModes = {}; clearThrows = false; noModes = true;
    const modeless = await drawn(moded({ 'colour-helper': 'none' }));
    noModes = false;
    ok('…a collection not found is said; a refused clear is said in its words; a layer holding no modes says nothing of a cleared one',
      lost.missing.some((x) => /mode cleared: the collection C:gone was not found\)$/.test(x)) && refused.missing.some((x) => /mode cleared: refused as a string\)$/.test(x))
      && !modeless.missing.some((x) => /mode/.test(x)), [lost.missing, refused.missing, modeless.missing]);
    binds = ['C:h', 'C:x']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default', 'Link'), 'C:x': col('C:x', 'Colour-Helper', 'Link') };
    out = await drawn(moded({ tone: 'link' }), { modes: { tone: [{ collection: 'Colour helper', names: { link: 'Link' } }] } });
    ok('…one the tokens name, by that name exactly, though another answers to its spelling', modesSet.join() === 'C:h C:h:Link', [modesSet, out.missing]);
    out = await drawn(moded({ tone: 'link' }), { modes: { tone: [{ collection: 'Colour Helper!', names: { link: 'Link' } }] } });
    ok('…and never by its spelling: a name the tokens give that none has is said', !modesSet.length && out.missing.some((x) => /Colour Helper!: link/.test(x)), [modesSet, out.missing]);
    // (2026-12-09: an axis of three collections sharing one mode set, the layer binding one: only that one is set; binding none, all)
    const tri = { tone: ['Helper', 'Tile colour', 'Tile'].map((c, i) => ({ collection: c, key: `k-t${i + 1}`, name: `t${i + 1}`, names: { link: 'Link' } })) };
    const importVar0 = figma.variables.importVariableByKeyAsync; figma.variables.importVariableByKeyAsync = async (k) => (/^k-t\d$/.test(k) ? { id: `V:C:${k[3]}`, key: k, name: `t${k[3]}`, variableCollectionId: `C:${k[3]}` } : importVar0(k));
    collections = { 'C:1': col('C:1', 'Helper', 'Default', 'Link'), 'C:2': col('C:2', 'Tile colour', 'Default', 'Link'), 'C:3': col('C:3', 'Tile', 'Default', 'Link') };
    binds = ['C:1'];
    out = await drawn(moded({ tone: 'link' }), { modes: tri });
    const boundOne = [...modesSet];
    binds = [];
    out = await drawn(moded({ tone: 'link' }), { modes: tri });
    ok('…an axis of three collections: the one the layer binds is set alone; where it binds none, all three', boundOne.join() === 'C:1 C:1:Link' && modesSet.filter((x) => / C:\d:Link$/.test(x)).length === 3, [boundOne, modesSet, out.missing]);
    figma.variables.importVariableByKeyAsync = async (k) => (/^k-t\d$/.test(k) ? { id: `V:C:${k[3]}`, key: k, name: `t${k[3]}`, variableCollectionId: `C:${k[3]}` } : importVar0(k));
    binds = [];
    out = await drawn({ ...c, anatomy: { ...c.anatomy, i: { ...c.anatomy.i, modes: { tone: 'link' }, modeIn: { tone: 'Tile colour' } } } }, { modes: tri });
    ok('…and where the contract names the collection the library set, that one alone, whatever the layer binds', modesSet.join() === 'C:2 C:2:Link', [modesSet, out.missing]);
    // (2026-12-09: the instance made from its main already holds the axis's other collections' modes, a default's: cleared, so the layer holds the one the library set)
    hostModes = { 'C:1': 'C:1:Default', 'C:2': 'C:2:Default' }; binds = [];
    out = await drawn({ ...c, anatomy: { ...c.anatomy, i: { ...c.anatomy.i, modes: { tone: 'link' }, modeIn: { tone: 'Tile' } } } }, { modes: tri });
    hostModes = {};
    ok('…and the others the layer holds on that axis are cleared, the named one set', modesSet.includes('clear C:1') && modesSet.includes('clear C:2') && modesSet.includes('C:3 C:3:Link') && !modesSet.some((x) => /^C:[12] C:[12]:Link/.test(x)), [modesSet, out.missing]);
    // (one of those others Figma gives no collection for cannot be told from a mode the layer keeps: said, nothing cleared)
    hostModes = { 'C:gone': 'C:gone:Default' };
    out = await drawn({ ...c, anatomy: { ...c.anatomy, i: { ...c.anatomy.i, modes: { tone: 'link' }, modeIn: { tone: 'Tile' } } } }, { modes: tri });
    hostModes = {};
    ok('…and one Figma gives no collection for is said, its mode left', modesSet.join() === 'C:3 C:3:Link' && out.missing.some((x) => /^the collection C:gone .* sets a mode of \(Figma gave none/.test(x)), [modesSet, out.missing]);
    figma.variables.importVariableByKeyAsync = importVar0; binds = ['C:h', 'C:x'];
    collections = { 'C:h': col('C:h', 'Colour helper', 'Link'), 'C:x': col('C:x', 'Colour helper', 'Link') };
    out = await drawn(moded({ tone: 'link' }), { modes: { tone: [{ collection: 'Colour helper', names: { link: 'Link' } }] } });
    ok('…two collections of that name: neither set, said', !modesSet.length && out.missing.some((x) => /two collections answer to Colour helper/.test(x)), [modesSet, out.missing]);
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Link', 'link') };
    out = await drawn(moded({ 'colour-helper': 'link' }));
    ok('…two modes answering to the contract\'s spelling: neither set, said', !modesSet.length && out.missing.some((x) => /two modes answer to link/.test(x)), [modesSet, out.missing]);
    // (2026-12-01: two copies of an icon's colour helper share a name, each with its own modes; the icon's mode was lost
    // between them, or set on the copy the tokens' key reached while its glyph bound the other)
    binds = ['C:h', 'C:x']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default', 'Selected'), 'C:x': col('C:x', 'Colour helper', 'Default', 'Primary') };
    out = await drawn(moded({ tone: 'primary' }), { modes: { tone: [{ collection: 'Colour helper', names: { primary: 'Primary' } }] } });
    ok('…two collections of that name its layers bind, one holding the mode: set on that one, the shared name said', modesSet.join() === 'C:x C:x:Primary' && out.missing.some((x) => /two collections share the name Colour helper: set on the one its layers bind/.test(x)), [modesSet, out.missing]);
    binds = ['C:x']; collections = { 'C:h': col('C:h', 'Colour helper', 'Primary'), 'C:x': col('C:x', 'Colour helper', 'Primary') };
    const importVar = figma.variables.importVariableByKeyAsync; figma.variables.importVariableByKeyAsync = async (k) => (k === 'k-tone' ? { id: 'V:C:h', key: k, name: 'tone', variableCollectionId: 'C:h' } : importVar(k));
    out = await drawn(moded({ tone: 'primary' }), { modes: { tone: [{ collection: 'Colour helper', key: 'k-tone', name: 'tone', names: { primary: 'Primary' } }] } });
    figma.variables.importVariableByKeyAsync = importVar;
    ok('…the tokens\' key reaching one copy and the layer binding the other: set on the one it binds, said', modesSet.join() === 'C:x C:x:Primary' && out.missing.some((x) => /two collections share the name Colour helper: set on the one its layers bind/.test(x)), [modesSet, out.missing]);
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default', 'Selected') };
    out = await drawn(moded({ tone: 'primary' }), { modes: { tone: [{ collection: 'Colour helper', names: { primary: 'Primary' } }] } });
    const unheld = await drawn(moded({ tone: 'brand' }), { modes: { tone: [{ collection: 'Colour helper', names: { primary: 'Primary' } }] } });
    binds = ['C:h', 'C:x']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default'), 'C:x': col('C:x', 'Colour helper', 'Selected') };
    const neither = await drawn(moded({ tone: 'primary' }), { modes: { tone: [{ collection: 'Colour helper', names: { primary: 'Primary' } }] } });
    ok('…two of that name, neither holding the mode: none set, said as held by neither', !modesSet.length && neither.missing.some((x) => /no collection named Colour helper its layers bind holds mode Primary; they hold Default, Selected\)$/.test(x)), neither.missing);
    binds = []; collections = { 'C:z': col('C:z', 'Other', 'Primary') };
    const importOther = figma.variables.importVariableByKeyAsync; figma.variables.importVariableByKeyAsync = async (k) => (k === 'k-tone' ? { id: 'V:C:z', key: k, name: 'tone', variableCollectionId: 'C:z' } : importOther(k));
    const otherName = await drawn(moded({ tone: 'primary' }), { modes: { tone: [{ collection: 'Colour helper', key: 'k-tone', name: 'tone', names: { primary: 'Primary' } }] } });
    figma.variables.importVariableByKeyAsync = importOther;
    ok('…the tokens\' key reaching a collection of another name: never set there, said', !modesSet.length && otherName.missing.some((x) => /the tokens' key reaches Other, not Colour helper\)$/.test(x)), [modesSet, otherName.missing]);
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Default', 'Selected') };
    ok('…a mode the collection does not hold: none set, said with the modes it holds; one the tokens do not hold, said so', !modesSet.length && out.missing.some((x) => /Colour helper holds no mode Primary; it holds Default, Selected\)$/.test(x)) && unheld.missing.some((x) => /the tokens' Colour helper holds no mode brand\)$/.test(x)), [out.missing, unheld.missing]);
    // (the main a later mode looks through not read, Figma not busy: said as a row, the drawing going on)
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Link') }; failMain = true;
    out = await drawn(moded({ 'colour-helper': 'link' }));
    failMain = false;
    ok('…a main component that would not be read is said as a row, the drawing going on', !out.error && out.missing.some((x) => /^the main component of I \(main unreadable\)/.test(x)), [out.error, out.missing]);
    // two variants that say one failure in the same words, the second's mode set: the first's failure stays said
    binds = ['C:h']; collections = { 'C:h': col('C:h', 'Colour helper', 'Link') };
    const twoWays = { contract: 1, component: 'Row', props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, i: { kind: 'instance', parent: 'root', component: 'Base', key: 'k-base', name: 'I', order: 0, modes: { 'colour-helper': 'link' } } },
      variants: [{ when: { tone: 'b' }, set: { 'i.component': 'Host', 'i.key': 'k-host' } }] };
    out = await drawn(twoWays);
    ok('…a mode set in one variant leaves another variant\'s failure said in the same words', modesSet.length === 1 && out.missing.some((x) => /^I \(its colour-helper mode link: no collection the tokens hold/.test(x)), [modesSet, out.missing]);
  } finally { globalThis.figma = saved; binds = []; } }
{ // a placed instance's own stacking, drawn where the design overrides it there: a checkbox's toggletip whose instance
  // paints its first layer on top, its component the other way (2026-12-01: never written on an instance, read back none)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const row = (firstOnTop) => ({ contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } },
    tip: { kind: 'instance', parent: 'root', order: 0, component: 'Tip', key: 'k-tip', layout: { direction: 'column', gap: 0, align: 'start', crossAlign: 'start', ...(firstOnTop && { firstOnTop: true }) } } } });
  const tipOf = async (c, own) => { const r = await runOffline(pluginCode(c, { variants: { Tip: { Tip: 'k-tip' } } }), fakeFigma({ known: { 'k-tip': { name: 'Tip', own: { layoutMode: 'VERTICAL', ...own } } } })); if (r.error) throw new Error(r.error); return Object.entries(r.shape).find(([k]) => k.endsWith('/Tip'))[1]; };
  const over = await tipOf(row(true), {}), same = await tipOf(row(true), { itemReverseZIndex: true }), none = await tipOf(row(false), {});
  // covers to-figma: reverse-z-index
  ok('a placed instance whose design paints its first layer on top, its component not, is drawn so; one whose component already does, or that says none, is left as it is',
    over.itemReverseZIndex === true && !('itemReverseZIndex' in same) && !('itemReverseZIndex' in none), JSON.stringify([over, same, none]));
}
{ // a placed instance that carries the colour style the design names, as its component has it: neither painted over nor
  // styled again, its colour still held to the style's (2026-12-01: a time picker's Select menu, its component's style a
  // same-named remote one painting white, was painted that white, which strips the style in Figma, and the style then
  // refused as the library's own Transparent no longer matching it)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const row = { contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } },
    menu: { kind: 'instance', parent: 'root', order: 0, component: 'Menu', key: 'k-menu', background: '#ffffff', fillStyle: 'Clear/Clear' } } };
  const white = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, opacity: 1, blendMode: 'MULTIPLY' }], black = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 1 }];
  const menuOf = async (own, colours) => { const r = await runOffline(pluginCode(row, { variants: { Menu: { Menu: 'k-menu' } }, fillStyles: { 'Clear/Clear': 'k-clear' }, fillStyleColours: { 'Clear/Clear': colours } }), fakeFigma({ known: { 'k-menu': { name: 'Menu', own } }, names: { 'k-clear': 'Clear/Clear', 'k-remote': 'Clear/Clear' } })); if (r.error) throw new Error(r.error); return { menu: Object.entries(r.shape).find(([k]) => k.endsWith('/Menu'))[1], missing: r.missing }; };
  const same = await menuOf({ fillStyleId: 'S:k-clear', fills: white }, ['#ffffff']), stale = await menuOf({ fillStyleId: 'S:k-clear', fills: white }, []);
  // covers to-figma: fill-style
  ok('a placed instance carrying the design\'s colour style is neither painted nor styled again; its colour matching the style\'s, nothing said',
    !('fills' in same.menu) && !('fillStyleId' in same.menu) && !same.missing.some((x) => /colour style/.test(x)), JSON.stringify(same));
  ok('…one whose colour the style no longer gives keeps the style, the difference said', !('fills' in stale.menu) && !('fillStyleId' in stale.menu)
    && stale.missing.includes('colour style Clear/Clear (it no longer matches its colour: the style kept, as its component has it)'), JSON.stringify(stale));
  const carried = await menuOf({ fillStyleId: 'S:k-remote', fills: white }, []), other = await menuOf({ fillStyleId: 'S:k-remote', fills: black }, []);
  ok('…a style of that name its component carries (another key) whose own paints are the design\'s colour is kept, nothing said',
    !('fills' in carried.menu) && !('fillStyleId' in carried.menu) && !carried.missing.some((x) => /colour style/.test(x)), JSON.stringify(carried));
  // covers to-figma: fill-solid
  ok('…one whose paints are another colour is painted the design\'s, as before, and its style held to it', JSON.stringify(other.menu.fills) === '[{"color":{"b":1,"g":1,"r":1},"opacity":1,"type":"SOLID"}]'
    && other.missing.includes('colour style Clear/Clear (it no longer matches its colour: the colour drawn)'), JSON.stringify(other));
  // a layer that says no colour (`none`) under a style painting only clear (its recorded colours none): styled, nothing said
  const bare = { ...row, anatomy: { ...row.anatomy, menu: { ...row.anatomy.menu, background: 'none' } } };
  const r = await runOffline(pluginCode(bare, { variants: { Menu: { Menu: 'k-menu' } }, fillStyles: { 'Clear/Clear': 'k-clear' }, fillStyleColours: { 'Clear/Clear': [] } }), fakeFigma({ known: { 'k-menu': { name: 'Menu', own: { fills: white } } }, names: { 'k-clear': 'Clear/Clear' } }));
  const clear = Object.entries(r.shape || {}).find(([k]) => k.endsWith('/Menu'));
  ok('…a layer saying no colour takes a style that paints only clear, nothing said (a read-only tag under Transparent, 2026-12-07)',
    !r.error && clear && clear[1].fillStyleId === 'S:k-clear' && !(clear[1].missing || r.missing || []).some((x) => /colour style/.test(x)), JSON.stringify(r).slice(0, 600));
  const r2 = await runOffline(pluginCode(bare, { variants: { Menu: { Menu: 'k-menu' } }, fillStyles: { 'Clear/Clear': 'k-clear' }, fillStyleColours: { 'Clear/Clear': ['#ffffff'] } }), fakeFigma({ known: { 'k-menu': { name: 'Menu', own: { fills: white } } }, names: { 'k-clear': 'Clear/Clear' } }));
  const painted = Object.entries(r2.shape || {}).find(([k]) => k.endsWith('/Menu'));
  ok('…one under a style that paints a colour is not styled, the difference said (review round 2)', !r2.error && painted && painted[1].fillStyleId !== 'S:k-clear' && (r2.missing || []).some((x) => /colour style Clear\/Clear \(it no longer matches/.test(x)), JSON.stringify(r2).slice(0, 600));
}
{ // a placed instance's first-on-top refused is said, never thrown (the stand-in refuses it where a case says Figma would)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const c = { contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } },
    tip: { kind: 'instance', parent: 'root', order: 0, component: 'Tip', key: 'k-tip', layout: { direction: 'column', gap: 0, align: 'start', crossAlign: 'start', firstOnTop: true } } } };
  const r = await runOffline(pluginCode(c, { variants: { Tip: { Tip: 'k-tip' } } }), fakeFigma({ known: { 'k-tip': { name: 'Tip', own: { layoutMode: 'VERTICAL', __refuses: ['itemReverseZIndex'] } } } }));
  ok('a placed instance whose first-on-top is refused is drawn, the refusal said', !r.error && r.missing.some((x) => /^Tip's first layer on top \(refused: /.test(x)), JSON.stringify([r.error, r.missing]));
}
{ // strokes taking room, set on an auto layout frame with no stroke of its own, as the contract says
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const rule = (on) => ({ contract: 1, component: 'rule', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' }, ...(on !== null && { strokesInLayout: on }) },
    line: { kind: 'graphic', parent: 'root', width: 'fill', height: 0, shape: 'line', border: { color: 'C/line', align: 'center', width: 1 } } }, variants: [] });
  const rootOf = (r) => Object.entries(r.shape || {}).find(([k]) => !k.includes('/'))[1];
  const on = await runOffline(pluginCode(rule(true), {}), fakeFigma()), off = await runOffline(pluginCode(rule(false), {}), fakeFigma());
  const unsaid = await runOffline(pluginCode(rule(null), {}), fakeFigma());
  ok('strokes in layout on a frame painting no stroke is never written: it draws nothing in Figma (figma-fact:stroke-room-own-inside-only), so an update in place leaves the library\'s as it is', ['on', 'off'].every((k, i) => !('strokesIncludedInLayout' in rootOf([on, off][i])) || rootOf([on, off][i]).strokesIncludedInLayout === rootOf(unsaid).strokesIncludedInLayout), JSON.stringify([rootOf(on), rootOf(unsaid)].map((r) => r.strokesIncludedInLayout)));
}
{ // a slot's preferred value with the type the walk recorded is written with it, importing nothing: an import only learns a
  // type Figma stores unchecked (figma-fact:slot-preferred-unchecked), and one that never answered dropped the key
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const card = { contract: 1, component: 'Card', variants: [], props: { items: { type: 'slot', figma: 'Items', preferred: ['k-silent', 'k-comp'], preferredTypes: { 'k-silent': 'COMPONENT_SET' } } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'hug', height: 'hug' }, items: { kind: 'slot', parent: 'root', order: 0, name: 'Items', layout: { direction: 'column', gap: 0 }, width: 100, height: 100 } } };
  const f = fakeFigma({ known: { 'k-comp': { name: 'Row' } } }), never = () => new Promise(() => {});
  const set = f.figma.importComponentSetByKeyAsync, comp = f.figma.importComponentByKeyAsync;
  const asked = [];
  f.figma.importComponentSetByKeyAsync = (k) => (asked.push(k), k === 'k-silent' ? never() : set(k)); f.figma.importComponentByKeyAsync = (k) => (asked.push(k), k === 'k-silent' ? never() : comp(k));
  const quiet = globalThis.setTimeout; globalThis.setTimeout = (fn, ms) => quiet(fn, ms === 8000 ? 0 : ms);
  const r = await runOffline(pluginCode(card, {}), f).finally(() => { globalThis.setTimeout = quiet; });
  const owner = f.nodes.find((n) => ['COMPONENT', 'COMPONENT_SET'].includes(n.type) && Object.values(n.componentPropertyDefinitions || {}).some((d) => d.preferredValues));
  const prefs = owner && Object.values(owner.componentPropertyDefinitions).find((d) => d.type === 'SLOT').preferredValues;
  // covers to-figma: slot
  ok('a preferred value whose type the contract carries is written with it, never imported; one without is imported for its type as before',
    !r.error && JSON.stringify(prefs) === '[{"type":"COMPONENT_SET","key":"k-silent"},{"type":"COMPONENT","key":"k-comp"}]' && !asked.includes('k-silent') && asked.includes('k-comp')
    && !(r.missing || []).some((m) => /k-silent/.test(m)), JSON.stringify([r.error, prefs, asked, r.missing]));
}
{ // a vector's corners rounded vertex by vertex: its network written with each recorded radius at the vertex in its place
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const arrow = { contract: 1, component: 'arrow', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 15, height: 9 },
    carat: { kind: 'graphic', parent: 'root', width: 15, height: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 2]], paths: [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }] } } };
  const r = await runOffline(pluginCode(arrow, {}), fakeFigma());
  const carat = Object.entries(r.shape || {}).find(([k]) => k.endsWith('/Carat'));
  const call = carat && (carat[1].calls || []).find((c) => c.startsWith('setVectorNetworkAsync('));
  const verts = call && JSON.parse(call.slice('setVectorNetworkAsync('.length, -1)).vertices;
  ok('a vector\'s recorded vertex radii are written on its network, at the vertex in their place, the others left square',
    !!verts && verts.filter((v) => v.cornerRadius === 2).length >= 1 && verts.filter((v) => v.cornerRadius === 2).every((v) => v.x === 7.5 && v.y === 0) && verts.some((v) => !v.cornerRadius), JSON.stringify([r.error, carat, r.missing]));
}
{ // a vector's one radius (none per vertex): Figma has it as the vector's cornerRadius, not a box's four, and gives it every vertex
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const dot = (e) => ({ contract: 1, component: 'dot', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 15, height: 9 },
    gem: { kind: 'graphic', parent: 'root', width: 15, height: 9, paths: [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }], ...e } } });
  const drawn = async (e) => { const r = await runOffline(pluginCode(dot(e), {}), fakeFigma()); return { r, g: Object.entries(r.shape || {}).find(([k]) => k.endsWith('/Gem')) }; };
  const one = await drawn({ radius: 60 }), mixed = await drawn({ radius: 'mixed', vertexRadii: [[7.5, 0, 2]] }), none = await drawn({});
  ok('a vector\'s scalar radius is written as its cornerRadius; mixed with vertex radii, or none, writes none there',
    !!one.g && one.g[1].cornerRadius === 60 && !!mixed.g && !mixed.g[1].cornerRadius && !!none.g && !none.g[1].cornerRadius && !one.r.error, JSON.stringify([one.r.error, one.g, one.r.missing]));
}
{ // a part placed absolutely in a box with no auto layout (a range slider's stops): ABSOLUTE, reached by the layout turned on and off
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const stops = (position) => ({ contract: 1, component: 'range', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 20 },
    a: { kind: 'container', parent: 'root', width: 4, height: 4, background: '#000000', ...(position && { position }), absolute: { x: 10, y: 3 } },
    b: { kind: 'container', parent: 'root', width: 4, height: 4, background: '#000000', ...(position && { position }), absolute: { x: 80, y: 3 } } } });
  const at = async (c) => { const r = await runOffline(pluginCode(c, {}), fakeFigma()); const one = (n) => Object.entries(r.shape || {}).find(([k]) => k.endsWith('/' + n)); return { r, a: one('A') || one('a'), b: one('B') || one('b') }; };
  const abs = await at(stops('absolute')), flow = await at(stops(null));
  const root = (o) => Object.values(o.r.shape || {}).find((x) => x.layoutMode !== undefined && x.width === 100) || {};
  ok('stops placed absolutely in a box with no layout are ABSOLUTE at their points, the box still unlaid and its size kept; placed without that word they are not',
    !!abs.a && abs.a[1].layoutPositioning === 'ABSOLUTE' && abs.a[1].x === 10 && abs.b[1].layoutPositioning === 'ABSOLUTE' && abs.b[1].x === 80 && !abs.r.error
    && !!flow.a && flow.a[1].layoutPositioning !== 'ABSOLUTE' && flow.a[1].x === 10, JSON.stringify([abs.r.error, abs.a, abs.b, flow.a, abs.r.missing]));
}
{ // a placed instance's slot holds what the design put in it, never its component's samples: a menu whose component
  // holds five rows where the design kept three (the instance kept whole) is drawn with three, and one whose slot the
  // design fills with rows of its own (none named as a sample) is drawn holding them alone, each placed, in order
  // (2026-12-02: a project's menus drawn with their component's samples, two extra rows and a tab bar 540 wide for 360)
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const row = (id, name, order, extra = {}) => [id, { kind: 'instance', parent: 'menu/options', component: 'Row', key: 'k-row', name, order, with: {}, ...extra }];
  const bar = (rows, filled = false) => ({ contract: 1, component: 'Bar', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } },
    menu: { kind: 'instance', parent: 'root', order: 0, component: 'Menu', key: 'k-menu', with: {} },
    'menu/options': { kind: 'slot', parent: 'menu', order: 0, name: 'Options', layout: { direction: 'column', gap: 0 }, ...(filled && { filled: true }) }, ...Object.fromEntries(rows) } });
  // (`whole` the instances kept whole, undefined for none said; `refused` the sample Figma will not take out)
  const drawn = async (c, samples, whole, refused = -1, byWhen = null) => {
    const f = fakeFigma({ known: { 'k-menu': { name: 'Menu' }, 'k-row': { name: 'Row' } } }), imp = f.figma.importComponentByKeyAsync;
    // (the menu's component holds a slot of sample rows, which the stand-in's stub main does not: each instance made with them)
    f.figma.importComponentByKeyAsync = async (k) => { const c0 = await imp(k); if (k !== 'k-menu') return c0; const rowMain = await imp('k-row');
      return new Proxy(c0, { get: (o, p) => (p === 'createInstance' ? () => { const i = o.createInstance(), s = f.figma.createComponent().createSlot(); s.name = 'Options'; s.layoutMode = 'VERTICAL'; i.appendChild(s); for (let j = 0; j < samples; j++) { const r = rowMain.createInstance(); r.name = 'Item'; s.appendChild(r); if (j === refused) r.__set('__refuses', ['remove']); } return i; } : o[p]) }); };
    const r = await runOffline(pluginCode(c, { variants: { Menu: { Menu: 'k-menu' }, Row: { Row: 'k-row' } } }, byWhen ? { whole: byWhen } : whole === undefined ? {} : { whole: { '': whole || [] } }), f);
    if (r.error) throw new Error(r.error);
    const slot = f.nodes.find((x) => x.type === 'SLOT' && !x.removed && x.parent && x.parent.type === 'INSTANCE');
    return { names: slot.children.filter((x) => x.visible !== false).map((x) => x.name), all: slot.children.length, missing: r.missing };
  };
  const kept = await drawn(bar([row('menu/options/item', 'Item', 0), row('menu/options/item_2', 'Item', 1), row('menu/options/item_3', 'Item', 2)]), 5, ['menu']);
  // covers to-figma: slot
  ok('a slot of an instance kept whole holds the rows the design lists, its other samples taken out', JSON.stringify(kept.names) === '["Item","Item","Item"]', JSON.stringify(kept));
  // (one a boolean shows, kept whole where derive read it on (its `when` Show menu=True, the runner's key): the variant is
  // drawn with every boolean on, so it holds there too. 2026-12-02: a sidebar's two menus, each behind a boolean, drew
  // their component's five samples for the design's three and two)
  const behind = bar([row('menu/options/item', 'Item', 0), row('menu/options/item_2', 'Item', 1), row('menu/options/item_3', 'Item', 2)]);
  const menuOn = Object.fromEntries(Object.entries(behind.anatomy).filter(([k]) => k.startsWith('menu')));
  for (const k of Object.keys(menuOn)) delete behind.anatomy[k];
  Object.assign(behind, { props: { showMenu: { type: 'boolean', default: false, figma: 'Show menu', shows: ['menu'] } }, variants: [{ when: { showMenu: true }, add: menuOn }] });
  const shownKept = await drawn(behind, 5, undefined, -1, { '': [], 'Show menu=True': ['menu'] });
  ok('…and one a boolean shows, kept whole where that boolean is on, holds the rows the design lists there', JSON.stringify(shownKept.names) === '["Item","Item","Item"]', JSON.stringify(shownKept));
  const filled = await drawn(bar([row('menu/options/tab', 'Tab', 0), row('menu/options/tab_2', 'Tab', 1), row('menu/options/item', 'Item', 2)], true), 3, null);
  // covers to-figma: slot
  ok('…a slot the design fills holds what fills it, a component the samples do not hold placed there, in order, the samples it does not list gone',
    JSON.stringify(filled.names) === '["Tab","Tab","Item"]' && !filled.missing.some((m) => /inside Options|placed:/.test(m)), JSON.stringify(filled));
  // (derive's own mark carried through: a placed menu whose slot holds rows of its own, cut by derive's ownInsides
  // against the menu's contract, is marked filled there and drawn holding them alone)
  const { ownInsides } = (await import('node:module')).createRequire(import.meta.url)('./derive.cjs');
  const menuMain = { contract: 1, component: 'Menu', props: {}, variants: [], anatomy: { root: { kind: 'container' }, options: { kind: 'slot', parent: 'root', order: 0, name: 'Options' },
    ...Object.fromEntries([0, 1, 2].map((i) => [`options/item${i ? `_${i + 1}` : ''}`, { kind: 'instance', parent: 'options', component: 'Row', key: 'k-row', name: 'Item', order: i }])) } };
  const viaDerive = bar([row('menu/options/tab', 'Tab', 0), row('menu/options/tab_2', 'Tab', 1)]);
  ownInsides(viaDerive.anatomy, (name) => (name === 'Menu' ? menuMain : null));
  const derived = await drawn(viaDerive, 3, null);
  ok('…derive marks the slot the design fills, and the drawing holds it to what fills it by that mark', viaDerive.anatomy['menu/options'].filled === true && JSON.stringify(derived.names) === '["Tab","Tab"]', JSON.stringify([viaDerive.anatomy['menu/options'], derived]));
  // (and one filled with a text and a frame holding a text, no component: each drawn there, never said missing)
  const own = await drawn(bar([['menu/options/note', { kind: 'text', parent: 'menu/options', name: 'Note', order: 0, typography: 'literal Inter Regular 14', text: 'Hi' }],
    ['menu/options/box', { kind: 'container', parent: 'menu/options', name: 'Box', order: 1, layout: { direction: 'row', gap: 0 } }], ['menu/options/box/label', { kind: 'text', parent: 'menu/options/box', name: 'Label', order: 0, typography: 'literal Inter Regular 14', text: 'In' }]], true), 2, null);
  ok('…a slot filled with a text and a frame, no component, holds them, drawn there in order, its samples gone, nothing said missing',
    JSON.stringify(own.names) === '["Note","Box"]' && !own.missing.some((m) => /inside (Options|Box)/.test(m)), JSON.stringify(own));
  const asIs = await drawn(bar([row('menu/options/item_2', 'Item', 1, { with: { Label: 'Two' } })]), 3, null);
  ok('…one listing only an override among its samples, kept neither whole nor filled, keeps every sample as its component\'s', JSON.stringify(asIs.names) === '["Item","Item","Item"]', JSON.stringify(asIs));
  // (review of 2026-12-02: a slot is held only where derive marks it filled, never because a layer was not found; only
  // where the contract says which instances are kept whole; and a sample Figma will not take out is hidden, said)
  const short = await drawn(bar([row('menu/options/item_5', 'Item', 4, { with: { Label: 'Five' } })]), 4, null);
  ok('…one whose listed override the drawn instance lacks (an unfilled slot): the row placed and said, every sample kept', JSON.stringify(short.names) === '["Item","Item","Item","Item","Item"]'
    && short.missing.includes('Item in Options (placed: the drawn instance has no such sample)') && !kept.missing.some((m) => /placed:/.test(m)), JSON.stringify(short));
  const unsaid = await drawn(bar([row('menu/options/item', 'Item', 0), row('menu/options/item_2', 'Item', 1)]), 4, undefined);
  ok('…with no word on which instances are kept whole, no sample is taken out', unsaid.all === 4, JSON.stringify(unsaid));
  const vague = await drawn(bar([row('menu/options/item_5', 'Item', 4, { with: { Label: 'Five' } })]), 4, undefined);
  ok('…with no word on which instances are kept whole, a listed row the instance lacks is placed and said only as not there',
    vague.missing.includes('Item in Options (placed: not in the drawn instance)') && !vague.missing.some((m) => /no such sample/.test(m)), JSON.stringify(vague));
  const stuck = await drawn(bar([row('menu/options/item', 'Item', 0), row('menu/options/item_2', 'Item', 1)]), 4, ['menu'], 3);
  ok('…a sample Figma will not take out is hidden and said', JSON.stringify(stuck.names) === '["Item","Item"]' && stuck.all === 3
    && stuck.missing.some((m) => /^Item in Options \(Figma would not take it out: in remove: refused .*; hidden\)$/.test(m)), JSON.stringify(stuck));
}
{ // an update in place that brings a slot new to the set: each variant's createSlot puts its property on the set
  // (figma-fact:slot-on-variant-goes-to-set), one kept, both variants' slots referencing it, the drawing's settings on
  // it, never on a property of that name the set held before (review of 2026-12-02)
  const { fakeFigma } = await import('./offline-figma.mjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), DATA_NS);
  const { figma: F } = fakeFigma(), saved = globalThis.figma;
  const variant = (name, slot) => { const v = F.createComponent(); v.name = name; v.layoutMode = 'VERTICAL'; if (slot) { const sl = v.createSlot(); sl.name = slot; const r = F.createFrame(); r.name = 'Row'; sl.appendChild(r); } return v; };
  const target = F.combineAsVariants([variant('Size=sm'), variant('Size=lg')], F.currentPage);
  const fresh = F.combineAsVariants([variant('Size=sm', 'Content'), variant('Size=lg', 'Content')], F.currentPage);
  fresh.editComponentProperty(Object.keys(fresh.componentPropertyDefinitions).find((k) => k.startsWith('Content#')), { description: 'Rows' });
  const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
  globalThis.figma = F;
  let res; try { res = await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
  const slots = Object.entries(target.componentPropertyDefinitions).filter(([, d]) => d.type === 'SLOT');
  const refs = target.children.map((v) => (v.children.find((c) => c.type === 'SLOT') || { componentPropertyReferences: {} }).componentPropertyReferences.slotContentId);
  // covers to-figma: slot
  ok('an update in place bringing a slot new to the set gives the set one property of its name, both variants\' slots referencing it, its settings on it',
    !res.refused && slots.length === 1 && /^Content#/.test(slots[0][0]) && refs.every((r) => r === slots[0][0]) && slots[0][1].description === 'Rows' && !(res.missing || []).some((m) => /slot Content/.test(m)), JSON.stringify([res, slots, refs]));
}
{ // the patch keeps a library's corner smoothing only where the drawing's draws the same corner, on the drawing's
  // sizing (spec.cjs sameDrawnSmoothing): a hugging layer's 0.5 against a drawing's 0.6 is written; a fixed one, where
  // both are cut to 0.5 by its 48 high side, is kept (review of 2748e948f)
  const { fakeFigma } = await import('./offline-figma.mjs');
  const spec = createRequire(import.meta.url)('../snapshot/spec.cjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'smoothingEffect', 'sameDrawnSmoothing', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), spec.smoothingEffect, spec.sameDrawnSmoothing, DATA_NS);
  const run = async (sizing) => {
    const { figma: F } = fakeFigma(), saved = globalThis.figma;
    const variant = (s) => { const v = F.createComponent(); v.name = 'Size=md'; v.layoutMode = 'HORIZONTAL'; const c = F.createFrame(); c.name = 'Container'; c.layoutMode = 'HORIZONTAL'; v.appendChild(c); c.resize(97, 48); c.cornerRadius = 16; c.cornerSmoothing = s; c.layoutSizingHorizontal = sizing; c.layoutSizingVertical = sizing; return v; };
    const target = F.combineAsVariants([variant(0.5)], F.currentPage), fresh = F.combineAsVariants([variant(0.6)], F.currentPage);
    const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
    globalThis.figma = F;
    try { await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
    return target.children[0].children[0].cornerSmoothing;
  };
  // covers to-figma: corner-smoothing
  ok('the patch writes a hugging layer\'s smoothing that draws differently, and keeps a fixed one\'s that draws alike', (await run('HUG')) === 0.6 && (await run('FIXED')) === 0.5, JSON.stringify([await run('HUG'), await run('FIXED')]));
}
{ // 2026-12-14 (S2 F46 review): an update in place keeps the library's list spacing on a text of its that holds no list
  // (read off its segments' listOptions: it spaces nothing), where the drawing, whose contract left it out, has none;
  // on a text that holds a list, or one whose list the library's text does not say, the drawing's is written
  const { fakeFigma } = await import('./offline-figma.mjs');
  const spec = createRequire(import.meta.url)('../snapshot/spec.cjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'smoothingEffect', 'sameDrawnSmoothing', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), spec.smoothingEffect, spec.sameDrawnSmoothing, DATA_NS);
  // (the patch's font wait races a timer the plugin's code defines)
  new Function(DEADLINES)();
  const spaced = async (type) => {
    const { figma: F } = fakeFigma(), saved = globalThis.figma;
    const variant = (ls, listType) => { const v = F.createComponent(); v.name = 'Size=md'; v.layoutMode = 'HORIZONTAL'; const t = F.createText(); t.name = 'Label'; t.characters = 'Hi'; t.listSpacing = ls; if (listType) t.setRangeListOptions(0, 2, { type: listType }); v.appendChild(t); return v; };
    const target = F.combineAsVariants([variant(8, type)], F.currentPage), fresh = F.combineAsVariants([variant(0)], F.currentPage);
    const token = Date.now(); F.root.setSharedPluginData(DATA_NS, 'to-figma-running', String(token));
    globalThis.figma = F;
    try { await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
    return target.children[0].children[0].listSpacing;
  };
  const got = [await spaced('NONE'), await spaced('UNORDERED'), await spaced(null)];
  // covers to-figma: list-spacing
  ok('an update in place keeps a library text\'s list spacing where the text holds no list, and writes the drawing\'s on a list or a text that says nothing of its list', JSON.stringify(got) === '[8,0,0]', JSON.stringify(got));
}
{ // an update in place carries a layer's colour style over with its fills: the drawing's style set on the library's layer
  const { fakeFigma } = await import('./offline-figma.mjs');
  const spec = createRequire(import.meta.url)('../snapshot/spec.cjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'smoothingEffect', 'sameDrawnSmoothing', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), spec.smoothingEffect, spec.sameDrawnSmoothing, DATA_NS);
  const patched = async (styleOf) => {
    const { figma: F } = fakeFigma(), saved = globalThis.figma;
    const variant = async (style) => { const v = F.createComponent(); v.name = 'Size=md'; v.layoutMode = 'HORIZONTAL'; const c = F.createFrame(); c.name = 'Container'; v.appendChild(c); if (style) await c.setFillStyleIdAsync(style); return v; };
    const target = F.combineAsVariants([await variant(styleOf.library)], F.currentPage), fresh = F.combineAsVariants([await variant(styleOf.drawing)], F.currentPage);
    const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
    globalThis.figma = F;
    try { await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
    return target.children[0].children[0].fillStyleId;
  };
  ok('an update in place carries a layer\'s colour style over with its fills, and leaves the library\'s where the drawing has none', (await patched({ library: 'S:old', drawing: 'S:new' })) === 'S:new' && (await patched({ library: '', drawing: 'S:new' })) === 'S:new' && (await patched({ library: 'S:old', drawing: 'S:old' })) === 'S:old');
  // each field a contract states under Figma's own name goes over too: a box's and a text's, the drawing's over the library's
  const carried = {
    FRAME: { counterAxisAlignContent: 'SPACE_BETWEEN', strokeJoin: 'ROUND', strokeMiterLimit: 9, maskType: 'LUMINANCE', overflowDirection: 'VERTICAL', layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }], variableWidthStrokeProperties: { widthProfile: 'TAPER' }, annotations: [{ labelMarkdown: 'Read me' }] },
    TEXT: { leadingTrim: 'CAP_HEIGHT', hyperlink: { type: 'URL', value: 'https://example.com' } } };
  const { figma: F } = fakeFigma(), saved = globalThis.figma;
  const variant = (own) => { const v = F.createComponent(); v.name = 'Size=md'; v.layoutMode = 'HORIZONTAL'; const c = F.createFrame(), t = F.createText(); c.name = 'Container'; t.name = 'Words'; v.appendChild(c); v.appendChild(t); c.layoutMode = 'HORIZONTAL'; c.layoutWrap = 'WRAP'; if (own) { Object.assign(c, carried.FRAME); Object.assign(t, carried.TEXT); } return v; };
  const target = F.combineAsVariants([variant(false)], F.currentPage), fresh = F.combineAsVariants([variant(true)], F.currentPage);
  const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
  globalThis.figma = F;
  try { await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
  const left = target.children[0].children.flatMap((c) => Object.entries(carried[c.type]).filter(([k, v]) => !isDeepStrictEqual(c[k], v)).map(([k]) => [k, c[k]]));
  ok('…and each fact a contract states under Figma\'s own name: the join, the tracks, the mask, the guides, the scrolling, the notes, the trim and the link', !left.length, JSON.stringify(left));
}
{ // an update in place whose variable, mode or style Figma does not give keeps what the library's layer holds and says which; a text style the drawing has none of is let go
  const { fakeFigma } = await import('./offline-figma.mjs');
  const spec = createRequire(import.meta.url)('../snapshot/spec.cjs');
  const after = new Function('pairProps', 'bareProp', 'smoothingEffect', 'sameDrawnSmoothing', 'DATA_NS', `return ${patchSource}`)(pairProps, (k) => k.replace(/#.*$/, ''), spec.smoothingEffect, spec.sameDrawnSmoothing, DATA_NS);
  new Function(DEADLINES)();
  const patched = async (library, drawing, lost = []) => {
    const { figma: F } = fakeFigma(), saved = globalThis.figma, ask = F.variables.getVariableByIdAsync;
    F.variables.getVariableByIdAsync = async (id) => (lost.includes(id) ? null : ask(id));
    const variant = async (x) => { const v = F.createComponent(); v.name = 'Size=md'; v.layoutMode = 'HORIZONTAL'; const c = F.createFrame(), t = F.createText(); c.name = 'Row'; c.layoutMode = 'HORIZONTAL'; t.name = 'Words'; v.appendChild(c); v.appendChild(t); t.characters = 'Hi';
      if (x.space != null) c.itemSpacing = x.space; if (x.gap) c.setBoundVariable('itemSpacing', { id: x.gap }); if (x.run) { t.setRangeBoundVariable(0, 2, 'fontSize', { id: x.run }); t.__set('boundVariables', { fontSize: [{ type: 'VARIABLE_ALIAS', id: x.run }] }); } if (x.style) await t.setTextStyleIdAsync(x.style);
      return v; };
    const target = F.combineAsVariants([await variant(library)], F.currentPage), fresh = F.combineAsVariants([await variant(drawing)], F.currentPage);
    const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
    globalThis.figma = F;
    let res; try { res = await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
    const [c, t] = target.children[0].children, run = (t.getStyledTextSegments(['boundVariables'])[0].boundVariables || {}).fontSize;
    return { missing: res.missing, layers: res.changed.layers, gap: ((c.boundVariables || {}).itemSpacing || {}).id, space: c.itemSpacing, run: run && run.id, style: t.textStyleId };
  };
  const base = await patched({ gap: 'V:old', run: 'V:old' }, { gap: 'V:old', run: 'V:old' }), kept = await patched({ gap: 'V:old', space: 8 }, { gap: 'V:new', space: 12 }, ['V:new']), run = await patched({ run: 'V:old' }, { run: 'V:new' }, ['V:new']), given = await patched({ gap: 'V:old', space: 8 }, { gap: 'V:new', space: 12 }), none = await patched({ gap: 'V:old' }, {}), bare = await patched({ space: 8 }, { gap: 'V:new', space: 12 }, ['V:new']);
  ok('an update in place keeps a gap\'s binding and value where Figma does not give the variable the drawing asks, says which, and counts no change', kept.gap === 'V:old' && kept.space === 8 && kept.missing.some((m) => /^Row itemSpacing bound to V:new \(Figma gave no variable/.test(m)) && kept.layers === base.layers, JSON.stringify([base, kept]));
  ok('…and a run of text\'s', run.run === 'V:old' && run.missing.some((m) => /^Words fontSize of 0-2 bound to V:new \(Figma gave no variable/.test(m)) && run.layers === base.layers, JSON.stringify([base, run]));
  ok('…one it gives is bound, one the drawing does not bind is let go, and a layer that held none takes the drawing\'s value', given.gap === 'V:new' && given.space === 12 && !given.missing.length && none.gap === undefined && !none.missing.length && bare.space === 12 && bare.gap === undefined && bare.missing.length === 1, JSON.stringify([given, none, bare]));
  const cleared = await patched({ style: 'S:old' }, {}), styled = await patched({ style: 'S:old' }, { style: 'S:new' });
  ok('a library text\'s style the drawing has none of is let go, as a colour style is', cleared.style === '' && styled.style === 'S:new' && !cleared.missing.length, JSON.stringify([cleared, styled]));
}
{ // library settings that cannot be followed are said a line each, exit 2, wherever the command meets them
  const os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process'), R = fs.mkdtempSync(path.join(os.tmpdir(), 'state-values-'));
  try {
    const contract = path.join(R, 'c.json'), stand = path.join(R, 'stand.mjs'); fs.writeFileSync(contract, JSON.stringify({ component: 'Chip', props: {} }));
    fs.writeFileSync(stand, `import { createRequire } from 'node:module'; createRequire(${JSON.stringify(import.meta.url)})('../snapshot/projects.cjs').layout = () => { throw Object.assign(new Error('first line\\nsecond line'), { code: 'STATE_VALUES' }); };`);
    const r = spawnSync(process.execPath, ['--import', stand, new URL('./to-figma.mjs', import.meta.url).pathname, contract, '--run', '--project', 'good', '--into', 'COPY'], { encoding: 'utf8', timeout: 60000 });
    ok('to-figma says library settings that cannot be followed a line each, exit 2', r.status === 2 && r.stderr === 'to-figma: first line\nto-figma: second line\n', JSON.stringify([r.status, r.stdout, r.stderr]));
  } finally { fs.rmSync(R, { recursive: true, force: true }); }
}
{ // the update path matches a slot's property by the drawing's id, never its name: two slots of one name are two
  // properties (figma-fact:slot-same-name-in-component-kept-apart); every slot references a property the set holds,
  // and none is left that no slot references (review round 3, 2026-12-02)
  const { fakeFigma } = await import('./offline-figma.mjs');
  const src = patchSource;
  const after = new Function('pairProps', 'bareProp', 'DATA_NS', `return ${src}`)(pairProps, (k) => k.replace(/#.*$/, ''), DATA_NS);
  const run = async (build) => {
    const { figma: F } = fakeFigma(), saved = globalThis.figma;
    const variant = (name, slots = 0) => { const v = F.createComponent(); v.name = name; v.layoutMode = 'VERTICAL'; for (let i = 0; i < slots; i++) { const sl = v.createSlot(); sl.name = 'Content'; } return v; };
    // a slot made on a variant already in a set: its property is the set's and merges with none (figma-fact:slot-on-variant-goes-to-set)
    const later = (v, link) => { const sl = v.createSlot(); sl.name = 'Content'; if (link) { const own = sl.componentPropertyReferences.slotContentId; sl.componentPropertyReferences = { slotContentId: link }; v.parent.deleteComponentProperty(own); } return sl; };
    const { target, fresh } = build(F, variant, later);
    const token = Date.now(); F.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', String(token));
    globalThis.figma = F;
    let res; try { res = await after({ set: fresh.id, missing: [] }, target, token, () => {}); } finally { globalThis.figma = saved; }
    const defs = Object.entries(target.componentPropertyDefinitions).filter(([, d]) => d.type === 'SLOT').map(([k]) => k);
    const slots = Object.fromEntries(target.children.map((v) => [v.name, v.children.filter((c) => c.type === 'SLOT').map((c) => (c.componentPropertyReferences || {}).slotContentId)]));
    const used = new Set(Object.values(slots).flat());
    // (a variant missing under its name, Figma's rewrite of it left, reads as holding no slot)
    return { res, defs, slots: new Proxy(slots, { get: (o, k) => o[k] || [] }), names: target.children.map((v) => v.name), sound: Object.values(slots).flat().every((r) => defs.includes(r)) && defs.every((k) => used.has(k)) };
  };
  const a = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('Size=sm', 1), variant('Size=lg', 1)], F.currentPage);
    const fresh = F.combineAsVariants([variant('Size=sm', 1), variant('Size=lg', 1)], F.currentPage);
    later(fresh.children[0]);
    return { target, fresh };
  });
  // covers to-figma: slot
  // (2026-12-11, no-guess audit row 52: the first of the drawing's two was taken for the library's one by its order; which
  // is which is not recorded, so the update is refused before anything changes)
  ok('an update in place: the set holds Content and the drawing has a second Content slot: which of the two is the library\'s is not recorded, so nothing changes, said',
    /^two or more properties of one name and type \(Content \(SLOT\)\)/.test((a.res || {}).refused || '') && a.defs.length === 1 && a.slots['Size=sm'].length === 1, JSON.stringify(a));
  const a2 = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('Size=sm'), variant('Size=lg')], F.currentPage);
    const fresh = F.combineAsVariants([variant('Size=sm'), variant('Size=lg')], F.currentPage);
    later(fresh.children[0]); later(fresh.children[0]);
    return { target, fresh };
  });
  // covers to-figma: slot
  ok('…two slots of one name, both new, in one variant: two properties, each slot on its own, never folded by the name',
    a2.sound && a2.defs.length === 2 && a2.slots['Size=sm'].length === 2 && a2.slots['Size=sm'][0] !== a2.slots['Size=sm'][1], JSON.stringify(a2));
  const b = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('Size=sm')], F.currentPage);
    const fresh = F.combineAsVariants([variant('Size=sm'), variant('Size=lg')], F.currentPage);
    const sl = later(fresh.children[0]); later(fresh.children[1], sl.componentPropertyReferences.slotContentId);
    return { target, fresh };
  });
  // covers to-figma: slot
  ok('…an added variant carrying a slot a kept variant also gains: its slot keeps the link to the property made for it, one in the set',
    b.sound && b.defs.length === 1 && b.slots['Size=lg'].length === 1 && b.slots['Size=lg'][0] === b.slots['Size=sm'][0], JSON.stringify(b));
  const b2 = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('Size=sm')], F.currentPage);
    const fresh = F.combineAsVariants([variant('Size=sm'), variant('Size=lg')], F.currentPage);
    later(fresh.children[1]);
    return { target, fresh };
  });
  ok('…an added variant alone carrying it, the set holding none of its name: the property the move gives it kept, one, its name the drawing\'s',
    b2.sound && b2.defs.length === 1 && (b2.slots['Size=lg'] || []).length === 1 && JSON.stringify(b2.names) === '["Size=sm","Size=lg"]' && !b2.res.missing.length, JSON.stringify(b2));
  // (the probe's own shape, figma-fact:slot-merges-on-move: the set's State=A holds Content, a variant moved in with a
  // slot of that name is relinked to it; the drawing's A has no slot, so its property is the moved one's)
  const moved = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('State=A', 1), variant('State=B')], F.currentPage);
    const fresh = F.combineAsVariants([variant('State=A'), variant('State=B'), variant('State=C')], F.currentPage);
    later(fresh.children[2]);
    return { target, fresh };
  });
  ok('…a variant moved in whose slot Figma relinks to the set\'s property of its name: that one its key, no stray, its name set back',
    moved.sound && moved.defs.length === 1 && (moved.slots['State=C'] || []).length === 1 && JSON.stringify(moved.names) === '["State=A","State=B","State=C"]', JSON.stringify(moved));
  // (the set's Content held by another of the drawing's properties: the moved slot is left unlinked and said, the two
  // never folded into one)
  const two = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('State=A', 1), variant('State=B')], F.currentPage);
    const fresh = F.combineAsVariants([variant('State=A', 1), variant('State=B'), variant('State=C')], F.currentPage);
    later(fresh.children[2]);
    return { target, fresh };
  });
  // (2026-12-11, no-guess audit row 52: the drawing's two Content slots against the set's one, which is which not recorded:
  // the update refused before anything changes, never one folded into the other)
  ok('…a variant moved in with a second Content slot beside the set\'s one: which is the set\'s is not recorded, so nothing changes, said, never merged silently',
    two.defs.length === 1 && two.slots['State=A'][0] === two.defs[0] && /^two or more properties of one name and type \(Content \(SLOT\)\)/.test((two.res || {}).refused || ''), JSON.stringify(two));
  const c = await run((F, variant, later) => {
    const target = F.combineAsVariants([variant('Size=sm', 1), variant('Size=lg')], F.currentPage);
    const fresh = F.combineAsVariants([variant('Size=sm', 1), variant('Size=lg')], F.currentPage);
    later(fresh.children[1], fresh.children[0].children[0].componentPropertyReferences.slotContentId);
    return { target, fresh };
  });
  // covers to-figma: slot
  ok('…a variant gaining a slot whose property the set already holds: linked to it, its own made one deleted, no stray',
    c.sound && c.defs.length === 1 && c.slots['Size=lg'].length === 1 && c.slots['Size=lg'][0] === c.slots['Size=sm'][0], JSON.stringify(c));
}

{ // a drawing the runner gave up on leaves nothing on its page that the next drawing refuses (report 74eb0ecf): what it
  // made and had not placed yet (Figma parents each node made under the current page) is marked as this tool's, so the
  // next drawing sweeps it; a person's node, or a copy someone made of a marked one, still refuses the page
  const { fakeFigma } = await import('./offline-figma.mjs'), { runCode, MADE } = await import('./to-figma.mjs');
  const Async = Object.getPrototypeOf(async () => {}).constructor;
  const contract = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, btn: { kind: 'instance', parent: 'root', component: 'Button', with: { Icon: 'x' } } }, variants: [] };
  const keys = { variants: { Button: { Button: 'kB' } } }, name = plan(contract).name;
  const setUp = () => {
    const fake = fakeFigma({ known: { kB: { name: 'Button', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } } } } });
    fake.figma.currentPage.name = name; globalThis.figma = fake.figma;
    return fake;
  };
  const draw = (token) => new Async(runCode(contract, keys, { token }))().then((r) => r, (e) => ({ threw: String(e && e.message || e) }));
  const next = () => new Async(BEFORE(name) + 'return { drew: true };')();
  const pageOf = () => figma.root.children.find((p) => p.name === name);
  const quietT = globalThis.setTimeout;
  try {
    // given up on while a nested instance was made and not yet placed (its swap asked about): the instance stays on the page
    let fake = setUp();
    const imp = fake.figma.importComponentByKeyAsync;
    fake.figma.importComponentByKeyAsync = async (k) => { figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); return imp(k); };
    const first = await draw(11);
    const left = pageOf().children.map((c) => c.name);
    const again = await next();
    ok('a drawing given up on while a nested instance waited to be placed: the next drawing sweeps that instance, never refuses the page for it',
      /given up on/.test(first.threw || '') && left.includes('Button') && again.drew === true && !pageOf().children.some((c) => c.name === 'Button'), { first, left, again, now: pageOf().children.map((c) => c.name) });
    // given up on as a variant was made, and the clearing of what it made left unanswered by Figma: the variant stays
    fake = setUp();
    const mkC = fake.figma.createComponent;
    fake.figma.createComponent = () => { figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); return mkC(); };
    const answer = fake.figma.getNodeByIdAsync;
    fake.figma.getNodeByIdAsync = () => new Promise(() => {});
    globalThis.setTimeout = (f, ms) => quietT(f, ms === 60000 ? 0 : ms);
    const second = await draw(12);
    globalThis.setTimeout = quietT; fake.figma.getNodeByIdAsync = answer;
    const left2 = pageOf().children.map((c) => c.type);
    const again2 = await next();
    ok('…so too a variant made as it was given up on, its clearing left unanswered by Figma: recorded nowhere, still swept',
      /given up on/.test(second.threw || '') && left2.includes('COMPONENT') && again2.drew === true && !pageOf().children.length, { second, left2, again2 });
    // a person's frame, and a copy someone made of a marked node (its mark names another node), refuse as before
    fake = setUp(); await new Async(BEFORE(name) + 'return 1;')(); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    const theirs = figma.createFrame(); theirs.name = 'Theirs';
    const copy = figma.createFrame(); copy.name = 'Copy'; copy.setSharedPluginData(DATA_NS, MADE, `11:${theirs.id}`);
    const refusedBoth = await next();
    figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); theirs.remove();
    const refusedCopy = await next();
    ok("…a person's node still refuses the page, and so does a copy of a marked node, its mark naming another",
      /holds something this tool did not draw: Theirs, Copy/.test(refusedBoth.refused || '') && /did not draw: Copy$/.test(refusedCopy.refused || ''), { refusedBoth, refusedCopy });
    // a text made after a newer run's sweep removed the variant it goes in: Figma refuses the append, and the text stays
    fake = setUp();
    const textContract = { ...contract, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', text: 'Hi' } } };
    const mkT = fake.figma.createText;
    fake.figma.createText = () => { const root = pageOf().children.find((c) => c.type === 'COMPONENT'); if (root) { figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', ''); root.remove(); } return mkT(); };
    const third = await new Async(runCode(textContract, keys, { token: 13 }))().then((r) => r, (e) => ({ threw: String(e && e.message || e) }));
    const left3 = pageOf().children.map((c) => c.type);
    const again3 = await next();
    ok('…so too a text made after the variant it goes in was swept: Figma refuses the append, and the next drawing sweeps the text',
      /was removed/.test(third.threw || '') && left3.includes('TEXT') && again3.drew === true && !pageOf().children.length, { third, left3, again3 });
    // a drawing that ends well leaves no mark on anything it made
    fake = setUp(); figma.root.setSharedPluginData('toolkit.roundtrip', 'to-figma-running', '');
    const good = await new Async(runCode({ ...contract, props: { kind: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Kind', figmaValues: ['A', 'B'] } }, anatomy: { ...contract.anatomy, label: { kind: 'text', parent: 'root', text: 'Hi' }, box: { kind: 'container', parent: 'root' } } }, { variants: { Button: { Button: 'kB' } } }, { token: 14 }))();
    const marked = fake.nodes.filter((x) => !x.removed && x.getSharedPluginData(DATA_NS, MADE));
    ok('…a drawing that ends well leaves no mark on anything it made: its set, its variants, their parts',
      good && good.set && fake.nodes.some((x) => x.type === 'COMPONENT_SET') && !marked.length, { good, marked: marked.map((x) => [x.type, x.name]) });
  } finally { globalThis.setTimeout = quietT; }
}
// (report 871fe503: a padding drawn in another value on every side the same way is one difference, one row at the
// padding; split per side only where its sides differ apart)
{ const box = (pad) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: pad } } }, variants: [] });
  const rows = (a, b) => roundTrip(box(a), box(b), { layoutUnit: true }).rows;
  const zero = rows({ top: 'S/0', end: 'S/0', bottom: 'S/0', start: 'S/0' }, { top: 0, end: 0, bottom: 0, start: 0 });
  ok('a padding whose every side differs the same way is one row at the padding', zero.length === 1 && zero[0].at === 'root.layout.padding' && zero[0].library === 'S/0' && zero[0].drawn === 0, JSON.stringify(zero));
  const apart = rows({ top: 12, end: 16, bottom: 12, start: 16 }, { top: 16, end: 32, bottom: 16, start: 32 });
  ok('…one whose sides differ apart, a row per side', apart.map((r) => r.at).join() === 'root.layout.padding.top,root.layout.padding.end,root.layout.padding.bottom,root.layout.padding.start', JSON.stringify(apart));
  const two = rows({ top: 0, end: 16, bottom: 0, start: 16 }, { top: 0, end: 32, bottom: 0, start: 32 });
  ok('…and one with some sides the same, a row per side that differs', two.map((r) => r.at).join() === 'root.layout.padding.end,root.layout.padding.start', JSON.stringify(two));
  ok('…and the same on every side, none', rows({ top: 4, end: 4, bottom: 4, start: 4 }, { top: 4, end: 4, bottom: 4, start: 4 }).length === 0); }
// (report cd3ae23b: a cross gap spaces a wrapping stack's lines; on a stack that does not wrap it draws nothing, the
// wrap row says the difference once)
{ const box = (layout) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, ...layout } } }, variants: [] });
  const ats = (a, b) => roundTrip(box(a), box(b), { layoutUnit: true }).rows.map((r) => r.at).join();
  ok('a cross gap on a stack only one side wraps is no row: the wrap row says it', ats({}, { wrap: true, crossGap: 'S/2' }) === 'root.layout.wrap' && ats({ wrap: true, crossGap: 'S/2' }, {}) === 'root.layout.wrap', ats({}, { wrap: true, crossGap: 'S/2' }));
  ok('…one neither wraps holds, none', ats({ crossGap: 'S/2' }, {}) === '');
  ok('…and one both wrap, compared', ats({ wrap: true, crossGap: 'S/2' }, { wrap: true, crossGap: 'S/4' }) === 'root.layout.crossGap'); }
// (report 9026bfd4: a size the design keeps only while a part is empty, derive's whileEmpty, draws nothing where the drawn
// part holds a child; where the drawn part holds none it is compared, as from-code's case of code drawing every child as none)
{ const box = (own, kid) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, slot: { kind: 'container', parent: 'root', order: 0, ...own }, ...(kid && { item: { kind: 'container', parent: 'slot', order: 0, width: 8, height: 8 } }) }, variants: [] });
  const kept = { minWidth: 91, minHeight: 44, whileEmpty: ['minWidth', 'minHeight'] };
  const ats = (a, b, o = { layoutUnit: true }) => roundTrip(a, b, o).rows.map((r) => r.at).join();
  ok('an empty-only size on a part the drawing fills is no row', ats(box(kept, true), box({}, true)) === '' && ats(box(kept, false), box({}, true)) === 'item', ats(box(kept, false), box({}, true)));
  ok('…where the drawing holds none and the design some, compared beside the child', ats(box(kept, true), box({}, false)) === 'slot.minWidth,slot.minHeight,slot.whileEmpty,item', ats(box(kept, true), box({}, false)));
  ok('…and on one empty on both sides, compared', ats(box(kept, false), box({}, false)) === 'slot.minWidth,slot.minHeight,slot.whileEmpty');
  ok('…a minimum the code keeps whatever the part holds is still a row', ats(box(kept, true), box({ minWidth: 91 }, true)) === 'slot.minWidth'); }
{ // (2026-12-07) the route: the Desktop Bridge by default, the cloud where asked, anything else refused
  let bad = null; try { drawRoute({ TOOLKIT_DRAW_ROUTE: 'desktop' }); } catch (e) { bad = e.message; }
  // (report d6123dce, 2026-12-15: to-figma re-exported drawRoute with `export … from`, which binds no local name, and called
  // it in main: every drawing failed "drawRoute is not defined". A name re-exported so is never called in the file itself)
  { const src = fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8');
    const reexported = [...src.matchAll(/^export \{([^}]*)\} from /gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop()).filter(Boolean));
    const calledUnbound = reexported.filter((n) => new RegExp(`(^|[^.\\w])${n}\\(`, 'm').test(src.replace(/^export \{[^}]*\} from [^\n]*$/gm, '')) && !new RegExp(`^import \\{[^}]*\\b${n}\\b[^}]*\\} from `, 'm').test(src));
    ok('to-figma calls no name it only re-exports (export … from binds none locally)', calledUnbound.length === 0, calledUnbound); }
  // (2026-12-15, a product's retake: an avatar's icon set by an override the code cannot pass was one gap at `with` and
  // again a row at `withKeys`, the key of the icon each side shows. A key row only where the swap's value is the same)
  { const placed = (w, k) => ({ contract: 1, component: 'P', props: {}, variants: [], anatomy: { root: { kind: 'container' }, avatar: { kind: 'instance', parent: 'root', component: 'Avatar', ...(w && { with: w }), ...(k && { withKeys: k }) } } });
    const rowsAt = (a, b) => roundTrip(placed(...a), placed(...b), { layoutUnit: true }).rows.map((r) => r.at);
    const differ = rowsAt([{ Icon: 'briefcase' }, { Icon: 'k1' }], [null, { Icon: 'k2' }]), same = rowsAt([{ Icon: 'briefcase' }, { Icon: 'k1' }], [{ Icon: 'briefcase' }, { Icon: 'k2' }]);
    ok('a swap\'s key is no row where the swap\'s value already differs; where the value is the same, two keys are two components, a row', !differ.some((at) => /withKeys/.test(at)) && differ.length >= 1 && same.some((at) => /withKeys/.test(at)), { differ, same }); }
  ok('the drawing route is the bridge by default, the cloud where asked, and nothing else', drawRoute({}) === 'bridge' && drawRoute({ TOOLKIT_DRAW_ROUTE: 'cloud' }) === 'cloud' && /^refused: TOOLKIT_DRAW_ROUTE is bridge \(the default\) or cloud, not desktop/.test(bad || ''));
  // (2026-12-11) the route a run draws by, once the bridge was probed: a bridge not fit for this run, for a cause the cloud does not share, leaves the job to the cloud, which can do it
  const unfit = { check: 'library', ok: false, cause: 'plugin', said: 'mode 3: Error: Execution timed out after 65000ms: a font load or a library import hangs; reopen the plugin in this file' };
  const fell = chooseRoute({}, [{ check: 'service', ok: true, said: 'port 9300' }, unfit]);
  ok('a bridge unfit for a cause of its own falls back to the cloud, saying which check failed and that the cloud draws', fell.route === 'cloud' && !fell.refuse && fell.said === "the bridge is not fit to draw (library): mode 3: Error: Execution timed out after 65000ms: a font load or a library import hangs; reopen the plugin in this file; drawn through Figma's cloud instead, the backup (a reading the bridge drew is stale on this route, routeMoved, so it is drawn again)", fell.said);
  ok('…a bridge not connected or not running, likewise', ['service', 'connected', 'answers', 'instances'].every((check) => chooseRoute({}, [{ check, ok: false, cause: 'plugin', said: 'x' }]).route === 'cloud'));
  const shared = ['servers', 'library'].map((cause) => chooseRoute({}, [{ check: 'library', ok: false, cause, said: 'y' }]));
  ok('…a cause the cloud shares (Figma\'s servers, the library refusing an import) still refuses', shared.every((r) => r.refuse && /^the bridge is not fit to draw \(library\): y; the cloud would meet it too: nothing drawn$/.test(r.said)), JSON.stringify(shared));
  ok('…a failure with no cause said is no proof the cloud is spared: refused', chooseRoute({}, [{ check: 'library', ok: false, said: 'z' }]).refuse === true);
  ok('…the bridge asked for by name never falls back', chooseRoute({ TOOLKIT_DRAW_ROUTE: 'bridge' }, [unfit]).refuse === true && /TOOLKIT_DRAW_ROUTE=bridge asks for the bridge alone/.test(chooseRoute({ TOOLKIT_DRAW_ROUTE: 'bridge' }, [unfit]).said));
  ok('…a fit bridge draws, saying nothing; the cloud asked for draws with no probe', JSON.stringify(chooseRoute({}, [{ check: 'library', ok: true }])) === '{"route":"bridge"}' && JSON.stringify(chooseRoute({ TOOLKIT_DRAW_ROUTE: 'cloud' })) === '{"route":"cloud"}');
  // a lookup in a library's own file, where nothing is kept: its answer read in pages each inline, joined to the one answer
  const code = `return { styles: { 'Body/"quoted"': 'k"'.repeat(9000) }, at: ${JSON.stringify([...Array(900).keys()])} };`;
  const pages = []; let n = 1;
  for (let i = 0; i < n; i++) { const r = await new Guarded(lookupPaged(code, i))(); n = r.n; pages.push(r.page); if (JSON.stringify(r).length > 8000) n = -1; }
  ok('a lookup\'s answer read in pages, each inline under 8 000, joins to the one answer', n > 2 && JSON.stringify(JSON.parse(pages.join(''))) === JSON.stringify(await new Guarded(code)()), n);
}
{ // what a placed instance holds inside: the stand-in's instances take a clone of their main's layers (a `known` entry's
  // `layers`), so the drawing's overrides on them are asserted on what they came out as, never on the source that runs them
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const solid = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 1 }];
  const lib = { 'k-dot': { name: 'Dot', props: { Label: { type: 'TEXT', defaultValue: 'x' } } }, 'k-btn': { name: 'Btn', layers: [
    { type: 'FRAME', name: 'icon', clipsContent: false, opacity: 1, layers: [{ type: 'VECTOR', name: 'glyph' }] },
    { type: 'FRAME', name: 'box', fills: solid }, { type: 'INSTANCE', name: 'dot', of: 'k-dot' }, { type: 'FRAME', name: 'hint' }, { type: 'FRAME', name: 'tip' }] } };
  const row = (btn, inner, extra = {}) => ({ contract: 1, component: 'Row', props: { hint: { type: 'boolean', default: false, figma: 'Hint', shows: ['hint'] }, tip: { type: 'boolean', default: true, figma: 'Tip', shows: ['tip'] } }, variants: [],
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, btn: { kind: 'instance', parent: 'root', order: 0, component: 'Btn', key: 'k-btn', ...btn },
      ...Object.fromEntries(Object.entries(inner).map(([id, e]) => [id, { parent: 'btn', name: id, ...e }])) }, ...extra });
  const draw = async (c) => { const r = await runOffline(pluginCode(c, { variants: { Btn: { Btn: 'k-btn' }, Dot: { Dot: 'k-dot' } } }), fakeFigma({ known: lib })); if (r.error) throw new Error(r.error); return { ...r, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
  const glass = { icon: { kind: 'graphic', opacity: 0.4, blend: 'multiply', overflow: 'hidden' } };
  const walkedRow = await draw(row({}, glass)), codeRow = await draw(row({}, glass, { code: { from: 'code' } }));
  // covers to-figma: opacity blend-standard
  ok('a layer inside a placed instance takes the design\'s opacity, blend and clip over its component\'s, as a reading of a walk or of code', [walkedRow, codeRow].every((r) => r.at('icon').opacity === 0.4 && r.at('icon').blendMode === 'MULTIPLY' && r.at('icon').clipsContent === true));
  { // its shadow (a text's too), its stroke's join and its wrap's tracks, over the component's
    const main = { 'k-btn': { name: 'Btn', layers: [{ type: 'TEXT', name: 'words', characters: 'x' }, { type: 'FRAME', name: 'box', strokes: solid, strokeWeight: 1 }, { type: 'FRAME', name: 'tags', layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP' }] } };
    const blurred = { shadow: { layers: [{ type: 'LAYER_BLUR', blur: 4 }] } }, effects = [{ type: 'LAYER_BLUR', blurType: 'NORMAL', radius: 4, visible: true }];
    const r = await runOffline(pluginCode(row({}, { words: { kind: 'text', ...blurred }, box: { kind: 'container', ...blurred, border: { color: '#000000', width: 1, align: 'inside', join: 'round', strokeMiterLimit: 9 } }, tags: { kind: 'container', layout: { direction: 'row', gap: 0, wrap: true, counterAxisAlignContent: 'SPACE_BETWEEN' } } }), { variants: { Btn: { Btn: 'k-btn' } } }), fakeFigma({ known: main }));
    const at = (name) => Object.entries(r.shape || {}).find(([k]) => k.endsWith(`/${name}`))?.[1] || {};
    // covers to-figma: shadow-on-text layer-blur stroke-join stroke-miter align-content
    ok('…and its effects, a text\'s too, its stroke\'s join and miter limit, and how its wrap shares the room across', !r.error && isDeepStrictEqual(at('words').effects, effects) && isDeepStrictEqual(at('box').effects, effects) && at('box').strokeJoin === 'ROUND' && at('box').strokeMiterLimit === 9 && at('tags').counterAxisAlignContent === 'SPACE_BETWEEN', JSON.stringify([r.error, at('words'), at('box'), at('tags'), r.missing])); }
  { // what a part states under Figma's own name, on the layers of a placed instance
    const main = { 'k-btn': { name: 'Btn', layers: [{ type: 'TEXT', name: 'words', characters: 'x' }, { type: 'FRAME', name: 'box', strokes: solid, strokeWeight: 1 }] } };
    const guides = [{ pattern: 'GRID', sectionSize: 8, visible: true }], link = { type: 'URL', value: 'https://example.com' };
    const r = await runOffline(pluginCode(row({}, { words: { kind: 'text', leadingTrim: 'CAP_HEIGHT', hyperlink: link }, box: { kind: 'container', background: { type: 'SOLID', color: '#ff0000', blendMode: 'MULTIPLY' }, layoutGrids: guides, maskType: 'LUMINANCE', overflowDirection: 'VERTICAL', annotations: [{ text: 'Note' }], shadow: { layers: [{ type: 'TEXTURE', noiseSize: 2, blur: 3, clipToShape: true }] }, border: { color: '#000000', width: 1, align: 'inside', strokeStyle: 'Line/strong', variableWidthStrokeProperties: { widthProfile: 'TAPER' } } } }), { variants: { Btn: { Btn: 'k-btn' } }, fillStyles: { 'Line/strong': 'k-line' } }), fakeFigma({ known: main }));
    const at = (name) => Object.entries(r.shape || {}).find(([k]) => k.endsWith(`/${name}`))?.[1] || {}, box = at('box'), words = at('words');
    // covers to-figma: fill-blend layout-grids mask leading-trim hyperlink stroke-style stroke-variable-width texture annotations css-overflow-scroll
    ok('…and what it states under Figma\'s own name: its paint\'s blend, guides, mask type, scrolling, notes, texture, stroke style and width profile, a text\'s trim and link', !r.error && !r.missing.some((m) => /words|box|Line/.test(m)) && words.leadingTrim === 'CAP_HEIGHT' && isDeepStrictEqual(words.hyperlink, link) && box.fills[0].blendMode === 'MULTIPLY' && isDeepStrictEqual(box.layoutGrids, guides) && box.maskType === 'LUMINANCE' && box.overflowDirection === 'VERTICAL' && isDeepStrictEqual(box.annotations, [{ labelMarkdown: 'Note' }]) && isDeepStrictEqual(box.effects, [{ type: 'TEXTURE', noiseSize: 2, radius: 3, clipToShape: true, visible: true }]) && /k-line/.test(box.strokeStyleId) && isDeepStrictEqual(box.variableWidthStrokeProperties, { widthProfile: 'TAPER' }), JSON.stringify([r.error, r.missing, words, box]));
  }
  { // `none`: what a placed instance took off its component
    const main = { 'k-btn': { name: 'Btn', layers: [{ type: 'FRAME', name: 'box', width: 40, height: 20, targetAspectRatio: { x: 40, y: 20 }, overflowDirection: 'BOTH', blendMode: 'DARKEN', layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }] }] } };
    const draw = async (more) => { const r = await runOffline(pluginCode(row({}, { box: { kind: 'container', ...more } }), { variants: { Btn: { Btn: 'k-btn' } } }), fakeFigma({ known: main })), box = Object.entries(r.shape || {}).find(([k]) => k.endsWith('/box'))?.[1] || {}; return r.error || ['overflowDirection', 'layoutGrids', 'targetAspectRatio', 'blendMode'].map((k) => (k in box ? box[k] : 'unwritten')); };
    const [off, kept] = [await draw({ overflowDirection: 'none', layoutGrids: 'none', targetAspectRatio: 'none', blend: 'none' }), await draw({})];
    // covers to-figma: aspect-ratio blend-pass-through layout-grids css-overflow-scroll
    ok('…and what it cleared (`none`) is taken off: its scrolling, guides, locked ratio and blend, each kept where nothing is said', isDeepStrictEqual(off, ['NONE', [], null, 'PASS_THROUGH']) && isDeepStrictEqual(kept, ['unwritten', 'unwritten', 'unwritten', 'unwritten']), JSON.stringify([off, kept]));
  }
  { // every look a placed instance or a layer in one states is drawn over its component's, whoever read it; what its kind of layer holds none of is said
    const cast = { type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', offset: { x: 1, y: 2 }, radius: 6, spread: 0, color: { r: 1, g: 0, b: 0, a: 1 } };
    const main = { 'k-btn': { name: 'Btn', layers: [{ type: 'FRAME', name: 'box' }, { type: 'TEXT', name: 'words', characters: 'x' }, { type: 'VECTOR', name: 'mark' }, { type: 'RECTANGLE', name: 'slab' }] } };
    const look = { opacity: 0.4, blend: 'multiply', mask: true, smoothing: 0.6, radius: [1, 2, 3, 4], overflow: 'hidden', shadow: { layers: [{ type: 'DROP_SHADOW', blendMode: 'NORMAL', x: 1, y: 2, blur: 6, color: 'rgb(255 0 0)' }] }, border: { color: '#000000', width: [1, 2, 3, 4], align: 'outside', dash: [2, 3], join: 'round' } };
    const held = { opacity: 0.4, blendMode: 'MULTIPLY', isMask: true, cornerSmoothing: 0.6, topLeftRadius: 1, topRightRadius: 2, bottomRightRadius: 3, bottomLeftRadius: 4, clipsContent: true, effects: [cast], strokeTopWeight: 1, strokeRightWeight: 2, strokeBottomWeight: 3, strokeLeftWeight: 4, strokeAlign: 'OUTSIDE', dashPattern: [2, 3], strokeJoin: 'ROUND' };
    for (const extra of [{}, { code: { from: 'code' } }]) {
      const go = async (btn, inner) => { const r = await runOffline(pluginCode(row(btn, inner, extra), { variants: { Btn: { Btn: 'k-btn' } } }), fakeFigma({ known: main })); if (r.error) throw new Error(r.error); return { missing: r.missing, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
      const by = extra.code ? 'code' : 'a walk', off = (n) => Object.keys(held).filter((k) => !isDeepStrictEqual(n[k], held[k]));
      const [inst, box] = [await go(look, {}), await go({}, { box: { kind: 'container', ...look } })];
      ok(`every look a placed instance states, read from ${by}, is drawn over its component's`, !off(inst.at('Btn')).length, JSON.stringify([off(inst.at('Btn')), inst.missing]));
      ok(`…and a layer inside one's, but its mask, which Figma keeps the component's (figma-fact:mask-not-overridable-inside-instance), said`, off(box.at('box')).join() === 'isMask' && box.missing.some((m) => m.startsWith("box's mask (") && m.includes('cannot be overridden in an instance')), JSON.stringify([off(box.at('box')), box.missing]));
      const none = await go({}, { words: { kind: 'text', radius: 4, border: { color: '#000000', width: 2 } }, mark: { kind: 'graphic', radius: 3, overflow: 'hidden' }, slab: { kind: 'graphic', overflow: 'hidden' } }), edged = await go({}, { words: { kind: 'text', border: { color: '#000000', width: [0, 0, 2, 0] } } });
      ok(`…and a text's stroke on some sides alone, which it has one weight for, is said`, edged.missing.includes("words's stroke weight (0, 0, 2, 0: a text has one for every side, not written)"), JSON.stringify([edged.missing, edged.at('words')]));
      ok(`…a text's stroke at its weight and a vector's one radius drawn, and a look its kind of layer holds none of said, by layer and look`, none.at('words').strokeWeight === 2 && none.at('mark').cornerRadius === 3
        && ["words's corner radius (a text holds none)", "mark's clipping (a vector holds none)", "slab's clipping (a rectangle holds none)"].every((m) => none.missing.includes(m)), JSON.stringify([none.missing, none.at('words'), none.at('mark')]));
    }
    const filled = { 'k-btn': { name: 'Btn', own: { fills: solid, strokes: solid }, layers: [{ type: 'FRAME', name: 'box' }] } }, over = async (btn) => { const r = await runOffline(pluginCode(row(btn, {}, { code: { from: 'code' } }), { variants: { Btn: { Btn: 'k-btn' } } }), fakeFigma({ known: filled })); return Object.entries(r.shape).find(([k]) => k.endsWith('/Btn'))[1]; };
    const [painted, bare_] = [await over({ background: '#ff0000' }), await over({ background: 'none', border: 'none' })];
    ok('a placed instance\'s own fill read from code is painted over its component\'s, and a fill or stroke it clears is emptied', isDeepStrictEqual((painted.fills || []).map((f) => f.color), [{ r: 1, g: 0, b: 0 }]) && isDeepStrictEqual([bare_.fills, bare_.strokes], [[], []]), JSON.stringify([painted, bare_]));
  }
  const unstated = await draw(row({}, { icon: { kind: 'graphic' } }));
  ok('…and one the design says nothing of is left as its component has it', unstated.at('icon').opacity === undefined && unstated.at('icon').blendMode === undefined && unstated.at('icon').clipsContent === false);
  const dotOf = (extra, e = {}) => draw(row({}, { dot: { kind: 'instance', component: 'Dot', key: 'k-dot', ...e } }, extra));
  ok('a placed instance inside an instance of a reading from code takes the clip the design says', (await dotOf({ code: { from: 'code' } }, { overflow: 'visible' })).at('dot').clipsContent === false && (await dotOf({ code: { from: 'code' } }, { overflow: 'hidden' })).at('dot').clipsContent === true);
  const clipped = async (btn, extra) => (await draw(row(btn, {}, extra))).at('Btn').clipsContent;
  ok('a placed instance takes the clip the design says over its component\'s, in a reading of a walk, of code, and with none said', await clipped({ overflow: 'visible' }, { code: { from: 'code' } }) === false && await clipped({ overflow: 'visible' }) === false && await clipped({}, { code: { from: 'code' } }) === true);
  // (the shape lists only the properties the drawing wrote, so `closed.fills === undefined` below is the real assertion: it wrote none)
  const opened = await draw(row({ open: true }, { box: { kind: 'container' } })), closed = await draw(row({}, { box: { kind: 'container' } })), painted = await draw(row({ open: true }, { box: { kind: 'container', background: '#ff0000' } }));
  ok('a layer of an instance drawn open that states no fill has none; one drawn as the library has it keeps its component\'s; one that states a fill is painted', opened.at('box').fills.length === 0 && closed.at('box').fills === undefined && painted.at('box').fills.length === 1);
  const shown = await draw(row({}, { hint: { kind: 'container', shownBy: 'Hint', shownKey: 'hint' }, tip: { kind: 'container', shownBy: 'Tip', shownKey: 'tip' } }));
  ok('a layer a boolean shows, inside an instance, is visible or hidden as the boolean\'s default says (it cannot be linked there)', shown.at('hint').visible === false && shown.at('tip').visible !== false);
  const exposed = await draw(row({ exposed: true }, {}, { figma: { id: '1:1' } })), plain = await draw(row({}, {}, { figma: { id: '1:1' } }));
  ok('an instance a walk records as exposed is exposed, and one it does not is left unexposed', exposed.at('Btn').isExposedInstance === true && plain.at('Btn').isExposedInstance === undefined);
}
{ // report e8c8e429: Figma takes layoutSizing* only on an auto layout frame, its child or a text, and throws elsewhere (the
  // stand-in refuses as Figma does); a frame inside a placed instance, under a frame with no auto layout and with none of
  // its own, given a number, is drawn and said, never thrown. Its main's layer reads HUG, the read the live drawing met
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const lib = { 'k-btn': { name: 'Btn', layers: [{ type: 'FRAME', name: 'box', layers: [{ type: 'FRAME', name: 'inner', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }] }] } };
  const c = { contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, btn: { kind: 'instance', parent: 'root', order: 0, component: 'Btn', key: 'k-btn' },
    box: { kind: 'container', parent: 'btn', name: 'box' }, inner: { kind: 'container', parent: 'box', name: 'inner', width: 50 } } };
  const r = await runOffline(pluginCode(c, { variants: { Btn: { Btn: 'k-btn' } } }), fakeFigma({ known: lib }));
  const inner = r.shape && Object.entries(r.shape).find(([k]) => k.endsWith('/inner'));
  ok('a layer Figma takes no sizing on (no auto layout of its own or round it), given a width, is drawn at that width, its sizing said, never thrown',
    !r.error && inner && inner[1].width === 50 && (r.missing || []).includes("inner's width set fixed (it is neither an auto layout, nor in one, nor a text: Figma refuses any sizing there; drawn at its size)"), JSON.stringify([r.error, r.missing]));
  // (review of dd49230c: the whole file, not RUNTIME alone, so placeVariants, the screens' write and the patch's copy are
  // seen; a write over a list naming a sizing key (write(k), to[f] = …) counts as one, and is exempt only by name, its
  // reason beside it)
  const lines = toFigmaSource().split('\n');
  const writes = lines.filter((l) => /\.layoutSizing(Horizontal|Vertical)\s*=(?!=)|\[(axis|other)\]\s*=(?!=)/.test(l) || (/'layoutSizing(Horizontal|Vertical)'/.test(l) && /\bwrite\(\w+\)|\w\[\w+\]\s*=(?!=)/.test(l)));
  const EXEMPT = {
    // the setter itself: its one raw write, past its check of where Figma takes it
    sizeAs: /^\s*if \(!why\) \{ n\[axis\] = want; return true; \}$/,
    // the set an auto layout from the line above them, a FIXED or a HUG on its own, each variant its child, a FILL under
    // it: Figma takes each; outside RUNTIME, where sizeAs is not in scope
    'placeVariants, the set fixed': /^\s*set\.layoutSizingHorizontal = 'FIXED'; set\.layoutSizingVertical = 'FIXED';$/,
    'placeVariants, the set its own sizing': /^\s*set\.layoutSizingHorizontal = h === 'HUG' \? 'HUG' : 'FIXED'; set\.layoutSizingVertical = v === 'HUG' \? 'HUG' : 'FIXED';$/,
    'placeVariants, a variant filling': /^\s*for \(const c of comps\) \{ if \(c\.anatomy\.root\.width === 'fill'\) c\.node\.layoutSizingHorizontal = 'FILL';/,
    // the drawing's own value, which Figma took on the drawn node, written on the library's node in its place; a refusal
    // said (`refused`, into missing, with its value), never swallowed; sizeAs is RUNTIME's, out of the patch's scope
    "PATCH_AFTER's copy()": /for \(const f of \['layoutPositioning', 'layoutSizingHorizontal', 'layoutSizingVertical'.*catch \(e\) \{ refused\(to, f, from\[f\], e\); \}/,
  };
  const unnamed = writes.filter((l) => !Object.values(EXEMPT).some((r) => r.test(l)));
  ok('…every layoutSizing write in to-figma, the whole file, goes through the one setter, sizeAs, or is exempt by name, its reason beside it',
    !unnamed.length && writes.length === Object.keys(EXEMPT).length, JSON.stringify({ unnamed: unnamed.map((l) => l.trim().slice(0, 140)), writes: writes.length }));
}
{ // an instance's border stated none, against a walk that records none: the same; a border the walk lacks is still a row
  const inst = (border) => ({ contract: 1, component: 'Ring', props: {}, variants: [], anatomy: { root: { kind: 'container' }, r: { kind: 'instance', parent: 'root', component: 'Ring', key: 'k', order: 0, ...(border !== undefined && { border }) } } });
  // covers to-figma: instance-cleared
  ok('an instance\'s border said none and a walk with none there are the same, either way round; a border the other side lacks is a row', roundTrip(inst('none'), inst(undefined)).rows.length === 0 && roundTrip(inst(undefined), inst('none')).rows.length === 0 && roundTrip(inst({ color: 'C/x' }), inst(undefined)).rows.length > 0, JSON.stringify(roundTrip(inst('none'), inst(undefined)).rows));
}
{ // 2026-12-11, no-guess audit: a value the contract does not state is never drawn; the field or the part is left to
  // Figma and said in the drawing's missing list, counted
  const noLayout = await drawnOffline({ contract: 1, component: 'X', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40 }, mark: { kind: 'container', parent: 'root', name: 'Mark', width: 8, height: 8 } } });
  const rootOf = (r) => Object.entries(r.shape).find(([k]) => !k.includes('/'))[1];
  ok('row 30: a box with no auto layout whose parts carry no point is never laid out in a row and centred: its parts\' places said, its size its own',
    !('layoutMode' in rootOf(noLayout) && rootOf(noLayout).layoutMode !== 'NONE') && rootOf(noLayout).width === 100 && rootOf(noLayout).height === 40 && noLayout.missing.includes("Root's parts' places (a box with no auto layout whose parts carry no point: not placed)"), JSON.stringify([rootOf(noLayout), noLayout.missing]));
  const empty = await drawnOffline(bare({ e: { kind: 'container', parent: 'root', name: 'E', width: 30, layout: { direction: 'row' } } }));
  ok('row 42: an empty box with a width and no height keeps Figma\'s height, never its width, said', empty.at('E').width === 30 && empty.at('E').height !== 30 && empty.missing.includes("E's height (an empty box with none stated: left at Figma's own)"), JSON.stringify([empty.at('E'), empty.missing]));
  const gone = await drawnOffline(bare({ g: { kind: 'instance', parent: 'root', name: 'G', component: 'Gone', width: 30 } }));
  ok('row 65: a component not found stands in as a box at the sizes stated alone, never 24 or its width for its height, said', gone.at('G').width === 30 && gone.at('G').height !== 30 && gone.at('G').height !== 24 && gone.missing.includes("G's stand-in height (none stated: left at Figma's own)"), JSON.stringify([gone.at('G'), gone.missing]));
  const shadow = { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000040' }] };
  const walked = await drawnOffline(bare({ s: { kind: 'container', parent: 'root', name: 'S', width: 10, height: 10, shadow } }));
  const coded = await drawnOffline(bare({ s: { kind: 'container', parent: 'root', name: 'S', width: 10, height: 10, shadow } }, { code: { from: 'code' } }));
  const recorded = await drawnOffline(bare({ s: { kind: 'container', parent: 'root', name: 'S', width: 10, height: 10, shadow: { layers: [{ ...shadow.layers[0], blendMode: 'MULTIPLY', showShadowBehindNode: true }] } } }));
  ok('row 32: a walked shadow\'s blend mode not recorded refuses the shadow, said; read from code, NORMAL (CSS); recorded, as recorded; showShadowBehindNode only where recorded',
    !(walked.at('S').effects || []).length && walked.missing.includes("S's shadow (its blend mode is not recorded: the walk's effect layer blendMode)")
    && coded.at('S').effects[0].blendMode === 'NORMAL' && !('showShadowBehindNode' in coded.at('S').effects[0])
    && recorded.at('S').effects[0].blendMode === 'MULTIPLY' && recorded.at('S').effects[0].showShadowBehindNode === true, JSON.stringify([walked.at('S').effects, walked.missing, coded.at('S').effects, recorded.at('S').effects]));
  const W = (await import('node:module')).createRequire(import.meta.url)('../tokens/dtcg.js').WEIGHTS;
  ok('row 63: of two faces of one weight, neither named by the weight\'s word, none is taken', faceFor([{ fontName: { family: 'U', style: 'Normal' } }, { fontName: { family: 'U', style: 'Book' } }], 'U', 'regular', false, W) === null
    && faceFor([{ fontName: { family: 'U', style: 'Black' } }, { fontName: { family: 'U', style: 'Heavy' } }], 'U', 'heavy', false, W).style === 'Heavy' && faceFor([{ fontName: { family: 'U', style: 'Ultra Bold' } }], 'U', 'extrabold', false, W).style === 'Ultra Bold');
  const unworded = await drawnOffline(bare({ t: { kind: 'text', parent: 'root', name: 'T', typography: 'literal 14/20 bold Brand Sans', content: '{label}' } }, { props: { label: { type: 'string', figma: 'Label' } } }), {}, { families: ['Brand Sans'] });
  ok('row 91: a text prop with no default stated is not made, its words never its name or "Text", both said',
    !unworded.at('T').characters && unworded.missing.includes("T's words (none stated: not written)") && unworded.missing.some((m) => /^Label \(a text property with no default stated/.test(m)), JSON.stringify([unworded.at('T'), unworded.missing]));
  { // row 18, a set library: each variant's layer takes its own variant's picture, the default variant's too (listed once:
    // listed twice, every image of the default variant read as two and was refused, the review of 2026-12-11 found)
    const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const c = { contract: 1, component: 'Pic', props: { a: { type: 'enum', values: ['one', 'two'], default: 'one', figma: 'A', figmaValues: ['One', 'Two'] } }, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, photo: { kind: 'container', parent: 'root', name: 'Photo', width: 10, height: 10, background: 'IMAGE:FILL' } } };
    const f = fakeFigma({ known: { 'k-set': { name: 'Pic', key: 'k-set', variants: { 'A=One': 'k-v1', 'A=Two': 'k-v2' } } } }), imp = f.figma.importComponentSetByKeyAsync;
    let pics = false; f.figma.importComponentSetByKeyAsync = async (k) => { const m = await imp(k); if (k === 'k-set' && !pics) { pics = true; for (const [i, v] of m.children.entries()) { const r = f.figma.createRectangle(); r.name = 'Photo'; r.fills = [{ type: 'IMAGE', imageHash: `h-${i}`, scaleMode: 'FILL' }]; v.appendChild(r); } } return m; };
    const r = await runOffline(pluginCode(c, { image: 'k-set' }), f), hash = (v) => ((r.shape[`Pic/A=${v}/Photo`] || {}).fills || []).map((x) => x.imageHash).join();
    ok('row 18: a set library\'s picture is its own variant\'s, the default variant\'s too', !r.error && hash('One') === 'h-0' && hash('Two') === 'h-1' && !r.missing.some((m) => /image fill/.test(m)), JSON.stringify([r.error, hash('One'), hash('Two'), r.missing])); }
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const lib = { 'k-ic': { name: 'Ic', own: { width: 16, height: 16 }, layers: [{ type: 'VECTOR', name: 'Glyph', width: 16, height: 16, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }], strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] }] } };
    const c = { contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, i: { kind: 'instance', parent: 'root', order: 0, component: 'Ic', key: 'k-ic', name: 'I' }, 'i/glyph': { kind: 'graphic', parent: 'i', name: 'Glyph', background: '#ff0000' }, 'i/gone': { kind: 'graphic', parent: 'i', name: 'Gone', background: '#00ff00' } } };
    const r = await runOffline(pluginCode(c, { variants: { Ic: { Ic: 'k-ic' } } }), fakeFigma({ known: lib })), g = Object.entries(r.shape).find(([k]) => k.endsWith('/Glyph'))[1];
    ok('row 59: a vector with both a fill and a stroke is not told which the colour is: neither painted, said; a graphic not found recolours no vector of its instance, said',
      !r.error && !('fills' in g) && g.strokes[0].color.r === 0 && r.missing.includes("Glyph's colour (its vector has both a fill and a stroke: which one the colour is not stated)") && r.missing.includes('Gone inside I'), JSON.stringify([r.error, g, r.missing])); }
  const unaligned = await drawnOffline(bare({}, { anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'center' } } } }));
  ok('a layout\'s alignment the contract does not state is not written as MIN, said (the walk records one on every auto layout, the typings give none)',
    rootOf(unaligned).primaryAxisAlignItems === 'CENTER' && !('counterAxisAlignItems' in rootOf(unaligned)) && unaligned.missing.includes("Root's alignment (not stated: left at Figma's own)"), JSON.stringify([rootOf(unaligned), unaligned.missing]));
  const sided = await drawnOffline(bare({ b: { kind: 'container', parent: 'root', name: 'B', width: 10, height: 10, border: { color: '#000000', sides: { top: 2 } } } }));
  ok('row 91: a stroke side whose weight is not stated is not written as 1, said', sided.at('B').strokeTopWeight === 2 && ['strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].every((f) => !(f in sided.at('B'))) && sided.missing.includes("B's stroke weight (not stated on every side: those not written)"), JSON.stringify([sided.at('B'), sided.missing]));
  const dashed = await drawnOffline(bare({ b: { kind: 'container', parent: 'root', name: 'B', width: 10, height: 10, border: { color: '#000000', dash: true } } }));
  ok('row 91: a dashed border with no weight stated writes no dash, said', !('dashPattern' in dashed.at('B')) && dashed.missing.includes("B's dash (dashed, with no weight stated to draw it at: not written)"), JSON.stringify([dashed.at('B'), dashed.missing]));
  const unpainted = await drawnOffline(bare({ b: { kind: 'container', parent: 'root', name: 'B', width: 10, height: 10, background: 'Not/a-token' } }));
  ok('row 56 (reached by row 11\'s set stroke): a paint neither a colour nor a variable is not painted grey, said', !(unpainted.at('B').fills || []).some((f) => f.color && f.color.r === 0.5) && unpainted.missing.includes('Not/a-token (neither a colour nor a variable found: not painted)'), JSON.stringify([unpainted.at('B'), unpainted.missing]));
  { const made = [], m = new Set(), icon = { type: 'INSTANCE' };
    makeProps({ order: ['s'], booleans: [], text: [], swaps: [{ key: 's', figma: 'S', default: 'star' }] }, { addComponentProperty: (n) => { made.push(n); return n; } }, [{ anatomy: { i: { swapProps: ['s'] } }, nodes: { i: icon } }], new Map([[icon, { id: 'M:1', key: 'a'.repeat(40) }]]), {}, new Map(), m);
    ok('row 20: a swap default that names a glyph, not a component key, is not matched by name: not made, said', !made.length && [...m].includes('S (its default star is a name, not a component\'s key: not made)'), JSON.stringify([...m])); }
}
{ // a layer mirrored and turned, and an instance the library scaled (Scale tool), both drawn offline against the stand-in
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const lib = { 'k-tag': { name: 'Tag', own: { width: 14, height: 24 }, layers: [{ type: 'FRAME', name: 'flag', width: 14, height: 24 }, { type: 'TEXT', name: 'AI', width: 12, height: 13, fontSize: 10 }] } };
  const tag = (inner, e = {}) => ({ contract: 1, component: 'Row', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 60, height: 40 },
    t: { kind: 'instance', parent: 'root', order: 0, component: 'Tag', key: 'k-tag', width: 10.5, height: 14.31, absolute: { x: 0, y: 0 }, ...e }, ...Object.fromEntries(Object.entries(inner).map(([id, x]) => [id, { parent: 't', ...x }])) } });
  const drawTag = async (c) => { const r = await runOffline(pluginCode(c, { variants: { Tag: { Tag: 'k-tag' } } }), fakeFigma({ known: lib, families: ['Inter'] })); if (r.error) throw new Error(r.error); return { ...r, at: (name) => Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`))[1] }; };
  const kids = { flag: { kind: 'graphic', name: 'flag', width: 10.5, height: 18, order: 0 }, ai: { kind: 'text', name: 'AI', width: 9, height: 10, typography: 'literal 7.5/9.75 bold Inter', content: 'AI', order: 1 } };
  const scaled = await drawTag(tag(kids)), rescaled = (r) => (r.at('T').calls || []).some((c) => /^rescale\(0\.75\)$/.test(c));
  // covers to-figma: size-fixed
  // (2026-12-11, no-guess audit row 61: it was rescaled by the ratio its text's font says; the walk records no scale
  // (InstanceNode.scaleFactor), so it is resized to its stated size and the scale said, never inferred)
  const saidScale = (r) => (r.missing || []).some((m) => /^T's scale \(its texts read at 0\.75 of its main's, a scale not recorded: the walk's scaleFactor/.test(m));
  ok('an instance at one ratio of its main\'s whose literal text is its main\'s font at that ratio is not rescaled: resized to its size, the scale said', !rescaled(scaled) && saidScale(scaled) && scaled.at('T').width === 10.5 && scaled.at('T').height === 14.31, JSON.stringify([scaled.at('T'), scaled.missing]));
  const resized = await drawTag(tag({ ...kids, ai: { ...kids.ai, typography: 'literal 10/13 bold Inter' } }));
  ok('…a text at its main\'s own font says a resize, no scale said', !rescaled(resized) && !saidScale(resized) && resized.at('T').width === 10.5, JSON.stringify(resized.at('T')));
  const bare = await drawTag(tag({ flag: kids.flag }));
  ok('…and with no text to say the ratio is a scale\'s, a resize too', !rescaled(bare));
  // (the library's own: 14 by 24 main, 10.5 by 14.31 instance, its text 7.5 of 10: scaled by 0.75, then its height set by hand)
  const clipped = await drawTag(tag(kids, { width: 10.5, height: 14.31 }));
  ok('…one scaled, then sized on the other axis by hand, is resized, its scale said', !rescaled(clipped) && saidScale(clipped) && clipped.at('T').height === 14.31, JSON.stringify(clipped.at('T')));
  const skew = await drawTag(tag(kids, { width: 10.5, height: 19.08 }));
  ok('…and with the font at no axis\'s ratio it is a resize', !rescaled(await drawTag(tag({ ...kids, ai: { ...kids.ai, typography: 'literal 9/9.75 bold Inter' } }, { width: 10.5, height: 19.08 }))) && !!skew);
  // the mirror: Figma's matrix [[a, c, tx], [b, d, ty]], the flip in the layer's frame then the turn; the snapshot reads the turn back as atan2(b, -a)
  const turnedFlip = (more = {}, parent = null) => ({ contract: 1, component: 'Mark', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 120, height: 120 },
    ...(parent ? { g: { kind: 'container', parent: 'root', order: 0, name: 'Cluster', width: 80, height: 80, absolute: { x: 30.78, y: 46.98 } } } : {}),
    f: { kind: 'container', parent: parent ? 'g' : 'root', order: 0, name: 'Wing', width: 20.36, height: 26.84, rotation: 75, flip: 'x', absolute: { x: 8, y: parent ? 85.97 - 46.98 : 85.97 }, ...more } } });
  const drawFlip = async (c, groups) => { const r = await runOffline(pluginCode(c, groups ? { groups } : {}), fakeFigma()); if (r.error) throw new Error(r.error); return r; };
  const readBack = (m) => ({ det: m[0][0] * m[1][1] - m[0][1] * m[1][0], deg: Math.round(Math.atan2(m[1][0], -m[0][0]) * 18000 / Math.PI) / 100 });
  const wing = (await drawFlip(turnedFlip())).shape;
  const ww = wing[Object.keys(wing).find((k) => k.endsWith('/Wing'))], mw = ww.relativeTransform.map((r, i) => [r[0], r[1], i ? ww.y : ww.x]);
  // covers to-figma: position-xy
  // covers to-figma: flip rotation
  ok('a layer mirrored across x and turned is drawn with the matrix of both, read back as mirrored and turned by the snapshot\'s own reading', readBack(mw).det < 0 && Math.abs(readBack(mw).deg - 75) < 0.1, JSON.stringify(mw));
  ok('…its x the turned box\'s near edge less the matrix\'s reach left of its origin (8 + 5.27), its y the origin as stated', Math.abs(mw[0][2] - (8 + 20.36 * Math.cos(75 * Math.PI / 180))) < 0.01 && mw[1][2] === 85.97, JSON.stringify(mw));
  // a turn alone, the other way: the box's near edges again, both axes (x 10 less the turned box's reach left of the origin, y likewise)
  const cw = (await drawFlip(turnedFlip({ flip: undefined, rotation: -30, absolute: { x: 10, y: 20 } }))).shape;
  const mc = cw[Object.keys(cw).find((k) => k.endsWith('/Wing'))];
  ok('a layer turned alone is placed by its box too: the matrix origin is the box edge less the turned box\'s reach before it, on both axes', Math.abs(mc.x - (10 + 26.84 * 0.5)) < 0.01 && Math.abs(mc.y - 20) < 0.01 && mc.rotation === -30, JSON.stringify(mc));
  const gw = (await drawFlip(turnedFlip({}, true), { '': ['g'] })).shape;
  const wg = gw[Object.keys(gw).find((k) => k.endsWith('/Wing'))], mg = wg.relativeTransform.map((r, i) => [r[0], r[1], i ? wg.y : wg.x]);
  // (the matrix set where the layer is made, at its point in the group's box, moves with it: a stand-in that keeps the
  // matrix apart from x and y drew it 30.78 short, 2026-12-17)
  ok('…its mirror\'s matrix moved to the frame holding the group with its point', Math.abs(wg.relativeTransform[0][2] - 38.78) < 0.01 && Math.abs(wg.relativeTransform[1][2] - 85.97) < 0.01, JSON.stringify(wg.relativeTransform));
  ok('…in a group the same, its box stated in the group\'s (8) and drawn in the frame holding the group, by the group\'s point (30.78 + 8 + 5.27)', Math.abs(mg[0][2] - (38.78 + 20.36 * Math.cos(75 * Math.PI / 180))) < 0.01 && readBack(mg).det < 0, JSON.stringify(mg));
}
{ // DELIBERATE: wiring the drawing cannot show offline, each held as one named clause of the source (a result would need a live Figma)
  const src = toFigmaSource();
  ok('DELIBERATE (the own-file lookup runs in the library\'s file, ownFile off in the stand-in): the keys of what other libraries lent are taken from the copies its own component uses, never a drawing\'s',
    src.includes("await listing('what its own component takes from other libraries'") && src.includes("(n.name === P.name || P.name.endsWith('/' + n.name)) && !drawnPageOf(n)") && !src.includes('}, 30000);')
    && src.includes('ownKeys.set(x.key, x); want.delete(x.key);') && src.includes('for (const id of styleIdsOf(n)) styleIds.add(id);') && src.includes('if (++walked > LAYERS) throw') && !/until|Date\.now\(\) >/.test(src.slice(src.indexOf('if (K.ownFile) {'), src.indexOf('const lib = K.vars'))));
  ok('DELIBERATE (the command line\'s own walk of a drawing, no bridge offline): the walk\'s page-qualified name of a drawing on the round trip page is the component\'s own, that exact prefix only; the readback is derived under the library\'s options, never the file drawn into\'s',
    src.includes('if (comp && comp.name === `${pageName}/${p.name}`) comp.name = p.name;') && !/deriveOptions\(contractRouter\.auditContext\(where\.doc\), into/.test(src));
  ok('DELIBERATE (a command-line reader, no bridge offline): the look reader asks for the library\'s own page of a drawing by its drawing page',
    /DRAWN_SET\(spec\.name, drawingPage\(spec\.name, own\)\)/.test(fs.readFileSync(new URL('./looks.mjs', import.meta.url), 'utf8')));
  ok('DELIBERATE (a Figma busy answer the stand-in never gives): the drawing\'s own catch removes what it made before it records the page (FAILED)',
    src.includes("catch (e) { if (e && e.busy && typeof __drop !== 'undefined') await __drop(); ${failed}"));
}
{ // no font is named by the tool: the drawing's code (output) names none, and eval.mjs, which never draws, is read as source because no output of it is a font
  const code = pluginCode(chipContract, {});
  ok('no font is named in the code a drawing runs', !/['"(]Inter\b/.test(code));
  ok('DELIBERATE (eval.mjs\'s rows come from a live file, nothing of it runs offline here to show a font): no font is named in eval.mjs', !/['"(]Inter\b/.test(sourceOf('eval.mjs'))); }
{ // DELIBERATE (ownFile is off in the stand-in): a drawing made inside the library's own file, which is not published: every import by key is asked of the file's
  // own components, sets, styles and variables first, listed only when the runner says the file is the library's
  const code = pluginCode({ component: 'Chip', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, {});
  // (importVar and importStyle, the imports' own wrappers, counted at their calls: the import inside each is the one it wraps)
  const at = [...code.matchAll(/figma\.(?:variables\.)?import\w+ByKeyAsync\(|(?<![\w.])import(?:Var|Style)\(/g)].map((m) => m.index)
    .filter((i) => !/const import(?:Var|Style) = [^\n]*$/.test(code.slice(Math.max(0, i - 200), i)));
  const unowned = at.filter((i) => !/own\([^\n]*$/.test(code.slice(Math.max(0, i - 160), i)));
  const block = code.slice(code.indexOf('if (K.ownFile) {'), code.indexOf('const lib = K.vars'));
  ok('DELIBERATE (ownFile is off in the stand-in, the own-file block runs only in the library\'s file): a listing of the file that stalls or fails is never a token unbound (it is not under tried, so no patch is refused): it stops the drawing, naming itself, its silence the breaker\'s (a read of the file\'s own)', block.length > 0 && !block.includes('tried(') && block.includes("answer(what, f, 'local')"));
  ok('DELIBERATE (ownFile is off in the stand-in, the own-file block runs only in the library\'s file): every import by key is asked of the open file first, and the file is listed only when it is the library', at.length > 0 && !unowned.length && /if \(K\.ownFile\) \{/.test(code) && code.includes('getLocalVariablesAsync'));
}
{ // 2026-12-07: Figma minimised stalled the drawing's timers: a font given 30 s waited 543 s. A deadline the timer never
  // keeps is ended by the runner's HEARD beat once it is due, and not before
  const vm = await import('node:vm');
  let now = 1000;
  const ctx = vm.createContext({ setTimeout: () => 0, Date: { now: () => now }, Promise, figma: { root: { getSharedPluginData: () => '' } } });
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
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs'), real = globalThis.setTimeout, realClear = globalThis.clearTimeout, open = new Map();
  globalThis.setTimeout = (f, ms, ...a) => { const t = real(f, ms, ...a); open.set(t, ms); return t; }; globalThis.clearTimeout = (t) => { open.delete(t); realClear(t); };
  try { await runOffline(pluginCode({ component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', in: 'root', text: 'Hi' } }, variants: [] }, {}), fakeFigma()); } finally { globalThis.setTimeout = real; globalThis.clearTimeout = realClear; }
  ok('…so a whole drawing leaves no deadline running behind it', open.size === 0, JSON.stringify([...open.values()]));
  ok('…and every race inside the drawing is __bounded, none on a timer or a deadline of its own', ['to-figma.mjs', 'to-figma-tokens.mjs'].every((f) => !/setTimeout\(\(\) => res?\(|__after\([^)]*\)\.then/.test(fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'))));
}
{ // where the library recorded an instance's layers (the walk's WHOLE_AT): each tree's name → the places, by number among the recorded layers
  const inst = (name, children = [], extra = {}) => ({ name, type: 'INSTANCE', instanceOf: `${name} / A=1`, children, ...extra });
  const snap = { name: 'Form', variants: [
    { name: 'A=1', type: 'COMPONENT', children: [{ name: 'Title', type: 'FRAME', children: [] }, inst('Group', [inst('Item'), inst('Item')]), inst('Other')] },
    { name: 'A=2', type: 'COMPONENT', children: [{ name: 'Body', type: 'FRAME', children: [inst('Menu', [{ name: 'Row', type: 'FRAME', children: [] }])] }] },
    { name: 'A=3', type: 'COMPONENT', children: [inst('Bare')] },
  ] };
  const got = wholeAtOf(snap);
  ok('the library\'s instances that hold layers are named by their place in each tree, and no tree without one', JSON.stringify(got) === JSON.stringify({ 'A=1': '1', 'A=2': '0.0' }), JSON.stringify(got));
  ok('…none where nothing is stored', JSON.stringify(wholeAtOf(null)) === '{}');
  // a lone component is its own tree, named by its layer's name; the drawing names it Page/Name, so its trees are keyed so
  const lone = { name: 'Page/Layout', default: { name: 'Layout', type: 'COMPONENT', children: [inst('Nav', [inst('Button')])] },
    variants: [{ name: 'Layout, Nav=False', type: 'COMPONENT', children: [inst('Side', [inst('Item')])] }] };
  const keyed = wholeAtOf(lone, 'Page/Layout');
  ok('…a lone component\'s trees keyed by the drawn name, its flipped ones beside it', JSON.stringify(keyed) === JSON.stringify({ 'Page/Layout': '0', 'Page/Layout, Nav=False': '0' }), JSON.stringify(keyed));
  ok('…a set\'s variants keep their own names, whatever the drawing is named', JSON.stringify(wholeAtOf({ ...snap, set: {} }, 'Page/Form')) === JSON.stringify(got));
}
{ // the walk's MODE_COPIES: the collections the library's own component of the drawn name sets modes on, never a drawing's
  const node = (name, modes, kids = []) => ({ name, explicitVariableModes: modes, findAll: () => kids, children: kids });
  const page = (name, comps) => { const pg = { type: 'PAGE', name, getSharedPluginData: () => '', getPluginData: () => '' }; for (const c of comps) c.parent = pg; return pg; };
  const lib = { ...node('❖ Link', { 'C/18658:5': 'm1' }, [node('Icon', { 'C/18658:5': 'm2', 'D/1': 'x' })]), type: 'COMPONENT_SET' };
  const drawn = { ...node('Link/❖ Link', { 'C/13500:10': 'm1' }), type: 'COMPONENT_SET' };
  const other = { ...node('❖ Other', { 'E/1': 'y' }), type: 'COMPONENT' };
  page('Link', [lib, other]); page('Round trip · Link/❖ Link', [drawn]);
  const figma = { loadAllPagesAsync: async () => {}, root: { children: [], findAllWithCriteria: () => [lib, drawn, other] } };
  const run = new (Object.getPrototypeOf(async () => {}).constructor)('figma', `${modeCopiesCode('Link/❖ Link')}\nreturn MODE_COPIES;`);
  const ids = await run(figma);
  ok('the drawing\'s walk is handed the collections the library\'s own component sets modes on, its layers\' too, never the drawing\'s or another component\'s', JSON.stringify(ids.sort()) === JSON.stringify(['C/18658:5', 'D/1']), JSON.stringify(ids));
}
// report dab3a7cf: a text whose words carry two fills keeps each run's colour, from the walk's fillRanges through
// derive (colorRanges) to the drawing (one setRangeFills a run, after the words)
{
  const tree = { type: 'FRAME', name: 'Title', w: 200, h: 30, children: [{ type: 'TEXT', name: 'Count', text: '50 jobs of 586', w: 150, h: 26, textStyle: 'literal', fontSize: 20, fills: ['#161616'], fillRanges: [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'] }] }] };
  const c = createRequire(import.meta.url)('./derive.cjs').derive({ name: 'Title', id: '1:1', page: 'P', props: {}, key: null, default: tree, variants: [] });
  const t = Object.values(c.anatomy).find((e) => e.kind === 'text');
  ok('derive: a text of two fills carries each run\'s colour by where it starts and ends', JSON.stringify(t.colorRanges) === JSON.stringify([{ start: 0, end: 7, color: '#161616' }, { start: 7, end: 14, color: '#8f8f8f' }]), JSON.stringify(t.colorRanges));
  const r = await drawnOffline(c);
  const calls = (Object.entries(r.shape).find(([k]) => /Count$/.test(k)) || [, {}])[1].calls || [];
  // covers to-figma: mixed-ranges
  ok('drawing: each run painted with its own fill, after the words', calls.length === 2 && /^setRangeFills\(0, 7,/.test(calls[0]) && /^setRangeFills\(7, 14, .*0\.561/.test(calls[1]), JSON.stringify(calls));
}
// (review of dab3a7cf) a run of a colour style takes the style; runs are painted only on the words they were recorded on;
// a reading from code, which holds one colour, is never compared on them, and the texts are counted, never silent
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const runs = (words, ranges) => D.derive({ name: 'Title', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'Title', w: 200, h: 30, children: [{ type: 'TEXT', name: 'Count', text: words, w: 150, h: 26, textStyle: 'literal', fontSize: 20, fills: ['#161616'], fillRanges: ranges }] } });
  const styled = runs('50 jobs of 586', [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'], fillStyle: 'Text/muted' }]);
  const r = await drawnOffline(styled, { fillStyles: { 'Text/muted': 'k-muted' } });
  const calls = (Object.entries(r.shape).find(([k]) => /Count$/.test(k)) || [, {}])[1].calls || [];
  ok('a run of a colour style takes the style, the other run its paint', calls.some((c) => /^setRangeFillStyleIdAsync\(7, 14, "S:k-muted"\)/.test(c)) && calls.some((c) => /^setRangeFills\(0, 7,/.test(c)) && !calls.some((c) => /^setRangeFills\(7, 14/.test(c)), JSON.stringify(calls));
  const off = runs('50 jobs of 586', [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 20, fills: ['#8f8f8f'] }]);
  const r2 = await drawnOffline(off);
  const calls2 = (Object.entries(r2.shape).find(([k]) => /Count$/.test(k)) || [, {}])[1].calls || [];
  ok('runs recorded on other words than those drawn are not painted, and said', !calls2.some((c) => /^setRangeFills/.test(c)) && r2.missing.some((m) => /Count's colour runs \(its words are not the ones/.test(m)), JSON.stringify({ calls2, missing: r2.missing }));
  const plain = runs('50 jobs of 586', [{ start: 0, end: 14, fills: ['#161616'] }]);
  const two = runs('50 jobs of 586', [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'] }]);
  // (report b423ea43: code carries the runs as spans, from-code reads them back, so a reading from code is compared on them)
  const rt = roundTrip(two, plain, { layoutUnit: true });
  ok('a reading from code that lost a text\'s colour runs is a row on them, nothing excused', rt.rows.some((x) => /^[^.]+\.colorRanges$/.test(x.at)) && !(rt.notCompared || []).some((x) => /colour runs/.test(x)), JSON.stringify({ rows: rt.rows, notCompared: rt.notCompared }));
  const read = runs('50 jobs of 586', [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'] }]);
  for (const e of Object.values(read.anatomy)) if (e.colorRanges) e.colorRanges = e.colorRanges.map((r) => ({ ...r, color: r.color === '#161616' ? 'rgba(22, 22, 22, 1)' : 'rgba(143, 143, 143, 1)' }));
  ok('…one that reads them back, the browser\'s spelling of each colour and no colour style, is no row', !roundTrip(styled, read, { layoutUnit: true }).rows.some((x) => /colorRanges/.test(x.at)), JSON.stringify(roundTrip(styled, read, { layoutUnit: true }).rows));
  const moved = runs('50 jobs of 586', [{ start: 0, end: 3, fills: ['#161616'] }, { start: 3, end: 14, fills: ['#8f8f8f'] }]);
  ok('…one whose run ends elsewhere is a row at that run', roundTrip(two, moved, { layoutUnit: true }).rows.some((x) => /colorRanges\.0\.end$/.test(x.at)), JSON.stringify(roundTrip(two, moved, { layoutUnit: true }).rows));
  const bound = structuredClone(two); for (const e of Object.values(bound.anatomy)) if (e.colorRanges) e.content = '{count}';
  const rb = roundTrip(bound, plain, { layoutUnit: true });
  ok('…runs on a prop\'s words, the caller\'s, which code draws in one colour: counted in notCompared, no row', !rb.rows.some((x) => /colorRanges/.test(x.at)) && (rb.notCompared || []).includes('colour runs code draws in one colour (a prop\'s words, or words a variant or state changes): 1'), JSON.stringify({ rows: rb.rows, notCompared: rb.notCompared }));
  // (review: the texts excused are the ones the markup does not cut, one predicate: words a variant changes too)
  const said = structuredClone(two), [tid] = Object.entries(said.anatomy).find(([, e]) => e.colorRanges);
  said.props = { ...said.props, more: { type: 'boolean', default: false, figma: 'More' } }; said.variants = [...(said.variants || []), { when: { more: true }, set: { [`${tid}.content`]: '51 jobs of 586' } }];
  const rs = roundTrip(said, plain, { layoutUnit: true });
  ok('…as are runs on words a variant changes, which the markup does not cut either', !rs.rows.some((x) => /colorRanges/.test(x.at)) && (rs.notCompared || []).some((x) => /^colour runs code draws in one colour/.test(x)), JSON.stringify({ rows: rs.rows, notCompared: rs.notCompared }));
  const rd = roundTrip(two, plain);
  ok('…a drawing read back is compared on them', rd.rows.some((x) => /colorRanges/.test(x.at)), JSON.stringify(rd.rows));
}
// (second review of dab3a7cf) the base colour is the first run's where the layer records none; an empty run is painted
// empty, never left the first run's colour
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const c = D.derive({ name: 'Title', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'Title', w: 200, h: 30, children: [{ type: 'TEXT', name: 'Count', text: '50 jobs of 586', w: 150, h: 26, textStyle: 'literal', fontSize: 20, fillRanges: [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: [] }] }] } });
  const t = Object.values(c.anatomy).find((e) => e.kind === 'text');
  ok('derive: a text of runs and no fills of its own is coloured by its first run', t.color === '#161616', JSON.stringify(t));
  const r = await drawnOffline(c);
  const calls = (Object.entries(r.shape).find(([k]) => /Count$/.test(k)) || [, {}])[1].calls || [];
  ok('an empty run is painted empty, not left the first run\'s colour', calls.some((x) => /^setRangeFills\(7, 14, \[\]\)/.test(x)), JSON.stringify(calls));
}
// (third review of dab3a7cf) a text rebuilt since is said, never skipped in silence
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const c = D.derive({ name: 'Title', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'Title', w: 200, h: 30, children: [{ type: 'TEXT', name: 'Count', text: '50 jobs of 586', w: 150, h: 26, textStyle: 'literal', fontSize: 20, fillRanges: [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'] }] }] } });
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const f = fakeFigma({}); const was = f.figma.createText;
  let made = null; f.figma.createText = () => (made = was());
  const code = pluginCode(c, {}).replace('  for (const [n, e, runs] of toRanges) {', '  for (const [n] of toRanges) n.remove();\n  for (const [n, e, runs] of toRanges) {');
  const r = await runOffline(code, f);
  ok('runs on a text rebuilt since are said, not skipped in silence', (r.missing || []).some((m) => /Count's colour runs \(its layer was rebuilt since/.test(m)), JSON.stringify({ error: r.error, missing: r.missing }));
}
// report 99ac9c48: a grid's tracks and each layer's cell carried from the walk through derive to the drawing; never
// compared against a reading from code (no CSS grid of them yet), the layers counted
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const cell = (i) => ({ type: 'FRAME', name: 'Card', w: 338, h: 430, cell: { row: Math.floor(i / 4), column: i % 4, rowSpan: 1, columnSpan: 1 } });
  const g = { type: 'FRAME', name: 'Grid', w: 1400, h: 900, layout: 'GRID', pad: [0, 0, 0, 0], grid: { columns: 4, rows: 2, columnGap: 16, rowGap: 24, columnSizes: [0, 1, 2, 3].map(() => ({ type: 'FLEX', value: 1 })), rowSizes: [{ type: 'HUG' }, { type: 'HUG' }] }, children: [0, 1, 2, 3, 4].map(cell) };
  const c = D.derive({ name: 'People', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'People', w: 1400, h: 900, children: [g] } });
  const ge = c.anatomy.grid, last = c.anatomy[Object.keys(c.anatomy).filter((k) => /^grid\/card/.test(k)).pop()];
  ok('derive: a grid frame keeps its tracks and each layer its cell', ge.layout && ge.layout.direction === 'grid' && ge.layout.grid.columns === 4 && last.cell && last.cell.row === 1 && last.cell.column === 0, JSON.stringify({ layout: ge.layout, cell: last.cell }));
  const r = await drawnOffline(c);
  const gridAt = Object.entries(r.shape).find(([k]) => /\/Grid$/.test(k))[1], cards = Object.entries(r.shape).filter(([k]) => /\/Grid\/Card/.test(k)).map(([, v]) => v.calls || []);
  ok('drawing: the grid takes its tracks and each card its cell', gridAt.layoutMode === 'GRID' && gridAt.gridColumnCount === 4 && gridAt.gridRowCount === 2 && gridAt.gridColumnGap === 16 && cards.length === 5 && cards[4].some((x) => /^setGridChildPosition\(1, 0\)/.test(x)), JSON.stringify({ gridAt, cards: cards.map((x) => x.filter((y) => /Grid/.test(y))) }));
  const flat = D.derive({ name: 'People', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'People', w: 1400, h: 900, children: [{ ...g, layout: 'VERTICAL', grid: undefined, children: g.children.map((x) => ({ ...x, cell: undefined })) }] } });
  // (S2 F36, report cb43f2be: code writes a CSS grid and reads it back, so a reading from code is compared on the grid
  // as any layout is: one that lays it out as a column is a drift row on its direction, a cell moved one on the cell)
  const rt = roundTrip(c, flat, { layoutUnit: true });
  ok('a reading from code is compared on a grid\'s direction, tracks and cells, none left uncounted', rt.rows.some((x) => /grid\.layout\.direction$/.test(x.at)) && rt.rows.some((x) => /\.cell$/.test(x.at) || /\.cell\./.test(x.at)) && !(rt.notCompared || []).some((m) => /grid/.test(m)), JSON.stringify({ rows: rt.rows.filter((x) => /grid|cell/.test(x.at)).map((x) => x.at), notCompared: rt.notCompared }));
  const same = roundTrip(c, JSON.parse(JSON.stringify(c)), { layoutUnit: true });
  ok('…one that reads the same grid back has no row on it', !same.rows.some((x) => /grid|cell/.test(x.at)) && !(same.notCompared || []).some((m) => /grid/.test(m)), JSON.stringify({ rows: same.rows.map((x) => x.at), notCompared: same.notCompared }));
  const moved = JSON.parse(JSON.stringify(c)); moved.anatomy[Object.keys(moved.anatomy).filter((k) => /^grid\/card/.test(k)).pop()].cell.column = 2;
  ok('…and a layer read in another cell is a row on it', roundTrip(c, moved, { layoutUnit: true }).rows.some((x) => /\.cell/.test(x.at)), JSON.stringify(roundTrip(c, moved, { layoutUnit: true }).rows.map((x) => x.at)));
}
// (review of 99ac9c48) a grid gap bound to a token is carried and drawn bound, and a cell's alignment drawn
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const g = { type: 'FRAME', name: 'Grid', w: 800, h: 400, layout: 'GRID', pad: [0, 0, 0, 0], bindings: { gridRowGap: 'Spacing/24' }, grid: { columns: 2, rows: 1, columnGap: 16, rowGap: 24 }, children: [{ type: 'FRAME', name: 'Card', w: 300, h: 300, cell: { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER' } }] };
  const c = D.derive({ name: 'G', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'G', w: 800, h: 400, children: [g] } });
  ok('derive: a grid gap bound to a token is carried by its name', c.anatomy.grid.layout.grid.rowGap === 'Spacing/24' && c.anatomy.grid.layout.grid.columnGap === 16, JSON.stringify(c.anatomy.grid.layout));
  const r = await drawnOffline(c, byTable({ 'Spacing/24': 'k-24' }));
  const gridAt = Object.entries(r.shape).find(([k]) => /\/Grid$/.test(k))[1], card = Object.entries(r.shape).find(([k]) => /\/Grid\/Card$/.test(k))[1];
  ok('drawing: the gap is bound to its token, the other written as its px, and the card aligned in its cell', gridAt.bound && gridAt.bound.gridRowGap === 'var k-24' && gridAt.gridColumnGap === 16 && card.gridChildHorizontalAlign === 'CENTER', JSON.stringify({ gridAt, card }));
}
// (second review of 99ac9c48) a grid inside a placed instance stays a grid on the override path, its tracks written;
// a cell whose parent is no grid is said, never skipped in silence; a reading from code counts a grid's direction too
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  // (its layers by the ids a walk from 0.135.0 records, drawn in the library's own file: the main's layers the same ids)
  const tree = { type: 'FRAME', name: 'S', id: '1:1', w: 800, h: 600, children: [{ type: 'INSTANCE', name: 'Board', id: '1:2', instanceOf: 'Board', instanceOfKey: 'k-board', props: {}, w: 800, h: 600, children: [
    { type: 'FRAME', name: 'Grid', id: 'I1:2;9:1', w: 800, h: 600, layout: 'GRID', pad: [0, 0, 0, 0], grid: { columns: 3, rows: 2, columnGap: 8, rowGap: 8 }, children: [{ type: 'FRAME', name: 'Card', id: 'I1:2;9:2', w: 200, h: 200, cell: { row: 1, column: 2, rowSpan: 1, columnSpan: 1 } }] }] }] };
  const stored = { name: 'S', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: tree }, records = new Map();
  const c = D.derive(stored, [], {});
  D.derive(stored, [], { records });
  const kn = { 'k-board': { name: 'Board', layers: [{ name: 'Grid', id: '9:1', type: 'FRAME', layoutMode: 'GRID', layers: [{ name: 'Card', id: '9:2', type: 'FRAME' }] }] } };
  const f = fakeFigma({ known: kn });
  const r = await runOffline(pluginCode(c, { variants: { Board: { Board: 'k-board' } }, ownFile: true, idsRecorded: true, records: recordsByName(records) }), f);
  const inner = (Object.entries(r.shape || {}).find(([k]) => /\/Board\/Grid$/.test(k)) || [, null])[1];
  // (no-guess: a cell whose span the walk did not record is left as drawn and said, never set to 1)
  const tSpan = JSON.parse(JSON.stringify(tree)); delete tSpan.children[0].children[0].children[0].cell.rowSpan;
  const sSpan = { name: 'S', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: tSpan }, recSpan = new Map();
  const cSpan = D.derive(sSpan, [], {}); D.derive(sSpan, [], { records: recSpan });
  const rSpan = await runOffline(pluginCode(cSpan, { variants: { Board: { Board: 'k-board' } }, ownFile: true, idsRecorded: true, records: recordsByName(recSpan) }), fakeFigma({ known: kn }));
  ok('…a span the walk did not record is said as a gap, never set to 1', JSON.stringify(rSpan).includes('row span in its grid (not recorded'), JSON.stringify(rSpan).slice(0, 400));
  ok('a grid inside a placed instance stays a grid, its tracks written', !r.error && inner && inner.gridColumnCount === 3 && inner.gridRowCount === 2, JSON.stringify({ error: r.error, inner }));
  const flat = D.derive({ name: 'F', id: '1:2', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'F', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], children: [{ type: 'FRAME', name: 'Card', w: 100, h: 100, cell: { row: 0, column: 1, rowSpan: 1, columnSpan: 1 } }] } }, [], {});
  const r2 = await drawnOffline(flat);
  ok('a cell whose parent is no grid in the drawing is said, never skipped in silence', r2.missing.some((m) => /Card's cell in its grid \(its parent is not a grid/.test(m)), JSON.stringify(r2.missing));
  const g = D.derive({ name: 'G', id: '1:3', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'G', w: 400, h: 200, children: [{ type: 'FRAME', name: 'Grid', w: 400, h: 200, layout: 'GRID', pad: [0, 0, 0, 0], grid: { columns: 2, rows: 1, columnGap: 0, rowGap: 0 }, children: [] }] } }, [], {});
  const asRow = D.derive({ name: 'G', id: '1:3', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'G', w: 400, h: 200, children: [{ type: 'FRAME', name: 'Grid', w: 400, h: 200, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, children: [] }] } }, [], {});
  const rt = roundTrip(g, asRow, { layoutUnit: true });
  ok('…and a reading from code that lays a grid out as a row is a drift row on its direction', rt.rows.some((x) => /layout\.direction$/.test(x.at)) && !(rt.notCompared || []).some((m) => /grid/.test(m)), JSON.stringify({ rows: rt.rows.map((x) => x.at), notCompared: rt.notCompared }));
}
// (report 9ab420f0) a text's ranges take their library text styles back, by key, on every text that reads the words they
// were recorded on, then their decoration; each style imported once, one missing said and never stood in for
{
  const { rangeStyles, rangeStylesSource } = await import('./to-figma.mjs');
  const log = [];
  const text = (id, characters, fonts = [{ family: 'Inter', style: 'Regular' }]) => ({ id, type: 'TEXT', removed: false, characters,
    getRangeAllFontNames: () => fonts,
    async setRangeTextStyleIdAsync(s, e, sid) { log.push(`${id} style ${s}-${e} ${sid}`); },
    setRangeTextDecoration(s, e, d) { log.push(`${id} deco ${s}-${e} ${d}`); } });
  const words = 'Read the guide or run npm test.';
  const nodes = [text('a', words), text('b', words), text('c', 'Other words')];
  const imported = [];
  const styles = { 'k-link': { id: 'S:link', type: 'TEXT', fontName: { family: 'Inter', style: 'Medium' } }, 'k-code': { id: 'S:code', type: 'TEXT', fontName: { family: 'Mono', style: 'Regular' } } };
  const fake = { loaded: [], async loadFontAsync(f) { this.loaded.push(`${f.family} ${f.style}`); log.push(`load ${f.family} ${f.style}`); },
    async importStyleByKeyAsync(k) { imported.push(k); if (!styles[k]) throw new Error(`no style with key ${k}`); return styles[k]; },
    currentPage: { findAllWithCriteria: ({ types }) => nodes.filter((x) => types.includes(x.type)) } };
  const wants = [[words, [[9, 14, 'k-link', 'UNDERLINE'], [22, 30, 'k-code', null], [0, 4, 'k-gone', 'UNDERLINE']]], ['Words no text reads', [[0, 5, 'k-link', null], [3, 99, 'k-link', null]]]];
  const r = await rangeStyles(fake, wants);
  ok('range styles: each style imported once by key, however many ranges and texts use it', imported.length === 3 && new Set(imported).size === 3, JSON.stringify(imported));
  // covers to-figma: mixed-ranges
  ok('…every text reading the words takes each range\'s style, then its decoration', ['a', 'b'].every((id) => log.includes(`${id} style 9-14 S:link`) && log.includes(`${id} deco 9-14 UNDERLINE`) && log.includes(`${id} style 22-30 S:code`)) && log.indexOf('a style 9-14 S:link') < log.indexOf('a deco 9-14 UNDERLINE') && !log.some((l) => l.startsWith('c ')), JSON.stringify(log));
  ok('…a style the key does not import is said, its range left as drawn, never another style put in its place', r.missing.some((m) => /k-gone/.test(m) && /no style with key/.test(m)) && !log.some((l) => / 0-4 /.test(l)), JSON.stringify({ r, log }));
  ok('…words no text on the page reads are said, a range outside them too', r.missing.some((m) => /^no text on the page reads "Words no text reads/.test(m)) && r.missing.some((m) => /3-99/.test(m)), JSON.stringify(r));
  const before = (load, write) => log.indexOf(`load ${load}`) >= 0 && log.indexOf(`load ${load}`) < log.indexOf(write);
  ok('…the fonts each write needs are loaded before it', before('Inter Medium', 'a style 9-14 S:link') && before('Mono Regular', 'a style 22-30 S:code') && before('Inter Regular', 'a deco 9-14 UNDERLINE'), JSON.stringify(log));
  ok('…the ranges set are counted', r.applied === 4, JSON.stringify(r));
  ok('…a range outside the words is said, never clipped', (await rangeStyles(fake, [[words, [[20, 99, 'k-link', null]]]])).missing.some((m) => /20-99/.test(m)));
  ok('…and its plugin source names nothing outside itself', (await new Function('figma', `return (async () => { ${rangeStylesSource([[words, [[9, 14, 'k-link', null]]]])} })();`)(fake)).applied === 2);
}

// (2026-12-12, S2 NG-d, no-guess audit rows 4, 54, 55, 57, 58, 60 and the walk's 0.135.0 records: a walked contract is
// drawn by the ids and keys its walk recorded, never a name, a place or a first match; an older store refuses, said)
{
  const D = createRequire(import.meta.url)('./derive.cjs');
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const run = async (c, keys, fake = {}) => { const r = await runOffline(pluginCode(c, keys), fakeFigma(fake)); if (r.error) throw new Error(r.error); return { ...r, root: r.shape[Object.keys(r.shape).find((k) => !k.includes('/'))], at: (name) => (Object.entries(r.shape).find(([k]) => k.endsWith(`/${name}`)) || [])[1] }; };
  const card = (anatomy, extra = {}) => ({ contract: 1, component: 'Card', figma: { name: 'Card', id: '1:1' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' }, ...(anatomy.root || {}) }, ...Object.fromEntries(Object.entries(anatomy).filter(([k]) => k !== 'root')) }, ...extra });
  const theme = { id: 'C:t', key: 'k-theme', name: 'Theme', modes: [{ modeId: 'M:1', name: 'Light' }, { modeId: 'M:2', name: 'Dark' }], variables: ['k-bg'] };
  const moded = card({ root: { modes: { theme: 'dark' } } });
  const recs = (root, more = {}) => ({ '': { root: { id: '1:1', ...root }, ...more } });
  // row 4: the recorded collection and mode, by id
  const own = await run(moded, { ownFile: true, idsRecorded: true, records: recs({ modeIds: { 'C:t': 'M:2' } }) }, { collections: [theme] });
  ok('a walked layer\'s mode is set on the collection and mode its walk recorded by id, in the library\'s own file', own.root.modes && own.root.modes.Theme === 'M:2', JSON.stringify([own.root, own.missing]));
  const gone = await run(moded, { ownFile: true, idsRecorded: true, records: recs({ modeIds: { 'C:t': 'M:9' } }) }, { collections: [theme] });
  ok('…a recorded mode id the collection does not hold is refused, said, never one of its name', !gone.root.modes && gone.missing.some((m) => /Theme holds no mode of the recorded id M:9/.test(m)), JSON.stringify(gone.missing));
  const old = await run(moded, { ownFile: true, records: recs({}) }, { collections: [theme] });
  ok('…a store walked before ids sets no mode, and says retake at 0.135.0', !old.root.modes && old.missing.some((m) => /modes \(not recorded by collection and mode id: retake at 0\.135\.0\)/.test(m)), JSON.stringify(old.missing));
  const away = await run(moded, { idsRecorded: true, records: recs({ modeIds: { 'C:t': 'M:2' } }), collections: { 'C:t': { key: 'k-theme', via: 'k-bg' } } }, { collections: [theme] });
  const wrongKey = await run(moded, { idsRecorded: true, records: recs({ modeIds: { 'C:t': 'M:2' } }), collections: { 'C:t': { key: 'k-other', via: 'k-bg' } } }, { collections: [theme] });
  ok('…in another file, the collection a variable of it reaches by key, held to the collection\'s own key; another key refused', away.root.modes && away.root.modes.Theme === 'M:2' && !wrongKey.root.modes && wrongKey.missing.some((m) => /reached the collection of key k-theme, not k-other/.test(m)), JSON.stringify([away.missing, wrongKey.missing]));
  // row 55: a variable by the walk's table
  const bg = card({ root: { background: 'Color/bg' } });
  const one = await run(bg, { vars: { 'Color/bg': 'k-name' }, idsRecorded: true, varTable: { 'Color/bg': [{ id: 'V:k-bg', key: 'k-bg', collectionId: 'C:t', collection: 'Theme' }] } });
  ok('a walked part binds the variable its walk\'s table names by key, never the one the tokens give its name', JSON.stringify(one.root.fills).includes('k-bg') && !JSON.stringify(one.root.fills).includes('k-name'), JSON.stringify(one.root.fills));
  const two = await run(bg, { vars: { 'Color/bg': 'k-name' }, idsRecorded: true, varTable: { 'Color/bg': [{ id: 'V:a', key: 'k-a', collectionId: 'C:1', collection: 'A' }, { id: 'V:b', key: 'k-b', collectionId: 'C:2', collection: 'B' }] } });
  const named = await run(card({ root: { background: 'Color/bg', collections: { 'Color/bg': 'B' } } }), { vars: { 'Color/bg': 'k-name' }, idsRecorded: true, varTable: { 'Color/bg': [{ id: 'V:a', key: 'k-a', collectionId: 'C:1', collection: 'A' }, { id: 'V:b', key: 'k-b', collectionId: 'C:2', collection: 'B' }] } });
  ok('…two of the name, none bound, said; the part naming one\'s collection, that one', !JSON.stringify(two.root.fills || []).includes('var ') && two.missing.some((m) => /Color\/bg \(2 variables of that name in its walk's table: which one is not stated\)/.test(m)) && JSON.stringify(named.root.fills).includes('k-b'), JSON.stringify([two.missing, named.root.fills]));
  const before = await run(bg, { vars: { 'Color/bg': 'k-name' } });
  ok('…a store walked before ids binds none, and says retake at 0.135.0', !JSON.stringify(before.root.fills || []).includes('var ') && before.missing.some((m) => /Color\/bg \(not recorded by id and key: retake at 0\.135\.0\)/.test(m)), JSON.stringify(before.missing));
  // row 60: a layer inside a placed instance by its recorded id, never its name and number
  const kn = { 'k-row': { name: 'Row', layers: [{ name: 'Label', id: '9:1', type: 'TEXT' }, { name: 'Label', id: '9:2', type: 'TEXT' }] } };
  const placed = card({ row: { kind: 'instance', parent: 'root', order: 0, component: 'Row', key: 'k-row', with: {} }, 'row/label_2': { kind: 'container', parent: 'row', name: 'Label', opacity: 0.5 } });
  // (the part label_2, which the name and number would take as the second, recorded as the first: the record decides)
  const rr = { '': { root: { id: '1:1' }, row: { id: '1:5' }, 'row/label_2': { id: 'I1:5;9:1' } } };
  const inOwn = await run(placed, { variants: { Row: { Row: 'k-row' } }, ownFile: true, idsRecorded: true, records: rr }, { known: kn });
  const labels = Object.entries(inOwn.shape).filter(([k]) => /\/Row\/Label(#\d+)?$/.test(k)).map(([, x]) => x);
  ok('a layer inside a placed instance is the one of its recorded id, never the one its name and number give', labels.length === 2 && labels[0].opacity === 0.5 && labels[1].opacity === undefined, JSON.stringify(labels));
  // (nested: a layer inside an instance the placed one's main holds, `I<placed>;<nested>;<layer>`)
  const nest = { 'k-cell': { name: 'Cell', layers: [{ name: 'Dot', id: '8:1', type: 'FRAME' }, { name: 'Dot', id: '8:2', type: 'FRAME' }] }, 'k-grid': { name: 'Grid', layers: [{ name: 'Cell', id: '9:3', of: 'k-cell' }] } };
  const deep = card({ grid: { kind: 'instance', parent: 'root', order: 0, component: 'Grid', key: 'k-grid', with: {} }, 'grid/cell': { kind: 'instance', parent: 'grid', name: 'Cell', component: 'Cell', key: 'k-cell' }, 'grid/cell/dot': { kind: 'container', parent: 'grid/cell', name: 'Dot', opacity: 0.25 } });
  const nested = await run(deep, { variants: { Grid: { Grid: 'k-grid' } }, ownFile: true, idsRecorded: true, records: { '': { root: { id: '1:1' }, grid: { id: '1:6' }, 'grid/cell': { id: 'I1:6;9:3' }, 'grid/cell/dot': { id: 'I1:6;9:3;8:2' } } } }, { known: nest });
  const dots = Object.entries(nested.shape).filter(([k]) => /\/Cell\/Dot(#\d+)?$/.test(k)).map(([, x]) => x);
  const nestedAway = await run(deep, { variants: { Grid: { Grid: 'k-grid' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, grid: { id: '1:6' }, 'grid/cell': { id: 'I1:6;9:3' }, 'grid/cell/dot': { id: 'I1:6;9:3;8:2' } } } }, { known: nest });
  const dotsAway = Object.entries(nestedAway.shape).filter(([k]) => /\/Cell\/Dot(#\d+)?$/.test(k)).map(([, x]) => x);
  ok('…and inside a nested instance, by the full address its walk recorded, in the library\'s own file and in another', dots.length === 2 && dots[0].opacity === undefined && dots[1].opacity === 0.25 && dotsAway.length === 2 && dotsAway[1].opacity === 0.25 && dotsAway[0].opacity === undefined, JSON.stringify([dots, dotsAway, nested.missing]));
  const elsewhere = await run(placed, { variants: { Row: { Row: 'k-row' } }, idsRecorded: true, records: rr }, { known: kn });
  // (2026-12-14: a placed instance names its layers by the library's own ids in an importing file too,
  // figma-fact:library-ids-carry-across-files; one its walk recorded no id for is not found, said, never taken by its name)
  const elsewhereAt = Object.entries(elsewhere.shape).filter(([k]) => /\/Row\/Label(#\d+)?$/.test(k)).map(([, x]) => x);
  const noId = await run(placed, { variants: { Row: { Row: 'k-row' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, row: { id: '1:5' } } } }, { known: kn });
  ok('…drawn in another file, the same layer by its recorded id; one recorded with no id not found, said, never taken by its name', elsewhereAt.length === 2 && elsewhereAt[0].opacity === 0.5 && elsewhereAt[1].opacity === undefined
    && Object.entries(noId.shape).filter(([k]) => /\/Row\/Label(#\d+)?$/.test(k)).every(([, x]) => x.opacity === undefined) && noId.missing.some((m) => /Label inside Row \(no layer id recorded for it or its instance\)/.test(m)), JSON.stringify([elsewhereAt, noId.missing]));
  // row 57: a placed variant is the one its props state every value of
  const sizes = { 'k-ic': { name: 'Ic', variants: { 'Size=16': 'k-16', 'Size=20': 'k-20' }, defaultVariant: 'Size=16' } };
  const ic = (w) => card({ ic: { kind: 'instance', parent: 'root', order: 0, component: 'Ic', key: 'k-ic', with: w } });
  const at20 = await run(ic({ Size: '20' }), { variants: { Ic: { 'Size=20': 'k-ic', 'Size=16': 'k-ic' } }, idsRecorded: true }, { known: sizes });
  const unsaid = await run(ic({}), { variants: { Ic: { 'Size=20': 'k-ic', 'Size=16': 'k-ic' } }, idsRecorded: true }, { known: sizes });
  // (and one whose props state values no variant holds together is none, where the most matching would take one)
  const tones = { 'k-tn': { name: 'Tn', variants: { 'Size=16, Tone=A': 'k-t16', 'Size=20, Tone=B': 'k-t20' }, defaultVariant: 'Size=16, Tone=A' } };
  const mixed = await run(card({ tn: { kind: 'instance', parent: 'root', order: 0, component: 'Tn', key: 'k-tn', with: { Size: '20', Tone: 'A' } } }), { variants: { Tn: { 'Size=16, Tone=A': 'k-tn', 'Size=20, Tone=B': 'k-tn' } }, idsRecorded: true }, { known: tones });
  ok('a walked placed instance is the variant its props state, and with none stated none, said, never the first or the default', at20.missing.every((m) => !/^Ic /.test(m)) && (at20.at('Ic') || {}).main === 'Size=20' && unsaid.missing.some((m) => /^Ic \(no variant of the values its props state/.test(m))
    && mixed.missing.some((m) => /^Tn \(no variant of the values its props state/.test(m)), JSON.stringify([at20.at('Ic'), at20.missing, unsaid.missing, mixed.missing]));
  // row 57: a swap is the component its walk recorded, never the one of its value's name
  { const lib = { 'k-row2': { name: 'Row2', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } } }, 'k-star': { name: 'Star' }, 'k-other': { name: 'Other' } };
    const sw = card({ r: { kind: 'instance', parent: 'root', order: 0, component: 'Row2', key: 'k-row2', with: { Icon: 'x' } } });
    const got = await run(sw, { variants: { Row2: { Row2: 'k-row2' }, x: { x: 'k-other' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, r: { id: '1:7', swaps: { Icon: { id: '7:7', key: 'k-star' } } } } } }, { known: lib });
    const none = await run(sw, { variants: { Row2: { Row2: 'k-row2' }, x: { x: 'k-other' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, r: { id: '1:7' } } } }, { known: lib });
    ok('a walked swap is set to the component its walk recorded by key, never one of its value\'s name; none recorded, none set, said', JSON.stringify(got.at('R').props).includes('Star') && !JSON.stringify(got.at('R').props).includes('Other')
      && !JSON.stringify(none.at('R').props || {}).includes('Other') && none.missing.some((m) => /Row2 Icon=x \(no component recorded for its swap\)/.test(m)), JSON.stringify([got.at('R'), none.at('R'), none.missing])); }
  // the variant's records by its name; a variant drawn with a restyling boolean on takes its variant's
  { const sized = { contract: 1, component: 'Pill', figma: { name: 'Pill', id: '3:1' }, props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size', figmaValues: ['S', 'L'] } }, anatomy: { root: { kind: 'container', width: 10, height: 10, modes: { theme: 'dark' }, layout: { direction: 'row', align: 'start', crossAlign: 'start' } } }, variants: [] };
    const both = await run(sized, { ownFile: true, idsRecorded: true, records: { 'Size=S': { root: { id: '3:2', modeIds: { 'C:t': 'M:1' } } }, 'Size=L': { root: { id: '3:3', modeIds: { 'C:t': 'M:2' } } } } }, { collections: [theme] });
    const roots = Object.entries(both.shape).filter(([k]) => /^Pill\/Size=/.test(k) && k.split('/').length === 2).map(([k, x]) => [k, (x.modes || {}).Theme]);
    ok('each variant takes its own variant\'s records, by its name', JSON.stringify(roots.sort()) === JSON.stringify([['Pill/Size=L', 'M:2'], ['Pill/Size=S', 'M:1']]), JSON.stringify([roots, both.missing])); }
  // the set's own look as a walk from 0.135.0 records it
  { const vn = ['A=1', 'A=2'];
    const two = { contract: 1, component: 'Pair', figma: { name: 'Pair', id: '2:1' }, props: { a: { type: 'enum', values: ['1', '2'], default: '1', figma: 'A', figmaValues: ['1', '2'] } }, anatomy: { root: { kind: 'container', width: 10, height: 10, layout: { direction: 'row', align: 'start', crossAlign: 'start' } } }, variants: [] };
    const stored = { set: { w: 40, h: 20, strokes: ['#9747ff'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', fills: ['#ff0000'], dashed: [4, 2], radius: 8 }, variants: vn.map((name, i) => ({ name, w: 10, h: 10, place: { x: 20 * i, y: 0 } })) };
    const arr = arrangementOf(stored, vn);
    const fresh = fakeFigma(), r = await runOffline(pluginCode(two, { idsRecorded: true }, { arrangement: arr }), fresh), set = fresh.nodes.find((x) => x.type === 'COMPONENT_SET');
    const olds = fakeFigma(), r0 = await runOffline(pluginCode(two, {}, { arrangement: arr }), olds), set0 = olds.nodes.find((x) => x.type === 'COMPONENT_SET');
    ok('a set\'s own fills, dash and corners are drawn as its walk from 0.135.0 records them; an older walk\'s, said, left as Figma makes them',
      !r.error && set.fills.length === 1 && JSON.stringify(set.dashPattern) === '[4,2]' && set.topLeftRadius === 8 && !(r.missing || []).some((m) => /fills, dash and corner radius/.test(m))
      && (r0.missing || []).some((m) => /fills, dash and corner radius \(not recorded: .*retake at 0\.135\.0\)/.test(m)) && !(set0.fills || []).length, JSON.stringify([r.error, set && set.fills, r.missing, r0.missing])); }
  // row 20: a swap property's default is the component its walk recorded
  { const made = [], set = { addComponentProperty: (name, type, d) => { made.push([name, type, d]); return `${name}#1`; } }, missing = new Set(), refs = {}, defaults = new Map();
    const P = { order: ['icon'], text: [], booleans: [], swaps: [{ key: 'icon', figma: 'Icon' }] };
    makeProps(P, set, [], new Map(), refs, defaults, missing, new Map([['icon', { id: '7:7', key: 'k-7' }]]), true);
    const m2 = new Set(); makeProps(P, { addComponentProperty: () => { throw new Error('made'); } }, [], new Map(), {}, new Map(), m2, new Map(), false);
    ok('a swap property is made with the default its walk recorded; an older walk\'s, said with retake at 0.135.0, none made', JSON.stringify(made) === '[["Icon","INSTANCE_SWAP","7:7"]]' && defaults.get('icon') === '7:7' && [...m2].some((m) => /not recorded by key: retake at 0\.135\.0/.test(m)), JSON.stringify([made, [...m2]])); }
  // a recorded scale, drawn with Figma's Scale tool call
  { const scaled = await run(card({ b: { kind: 'instance', parent: 'root', order: 0, component: 'B', key: 'k-b2', with: {} } }), { variants: { B: { B: 'k-b2' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, b: { id: '1:9', scaleFactor: 2 } } } }, { known: { 'k-b2': { name: 'B' } } });
    // covers to-figma: instance-scale
    ok('an instance its walk records at a scale is rescaled to it', JSON.stringify(scaled.at('B')).includes('rescale(2)'), JSON.stringify(scaled.at('B'))); }
  // the Node side: what a stored spec says by id, and derive's records
  { const tokens = { collections: { Theme: { id: 'C:t', key: 'k-theme', keys: { 'Color/bg': 'k-bg', 'Color/fg': 'k-fg' }, hidden: [] } } };
    const spec = { name: 'Card', id: '1:1', props: {}, variants: [], default: { type: 'FRAME', name: 'Card', id: '1:1', modeIds: { 'C:t': 'M:2' }, children: [] }, variables: { 'Color/bg': { id: 'V:1', key: 'k-bg', collectionId: 'C:t' } }, swapDefaults: { Icon: { name: 'x', id: '7:7', key: 'k-7' } } };
    const got = byIds(spec, tokens, { vars: ['Color/bg'] });
    const older = byIds({ ...spec, default: { type: 'FRAME', name: 'Card', children: [] } }, tokens, { vars: ['Color/bg'] });
    ok('byIds: a spec walked with ids gives its table (each entry\'s collection named), swap defaults and each mode\'s collection by key; one walked before, none',
      got.idsRecorded === true && got.varTable['Color/bg'][0].collection === 'Theme' && got.collections['C:t'].key === 'k-theme' && got.collections['C:t'].via === 'k-bg' && got.swapDefaults.Icon.key === 'k-7' && isDeepStrictEqual(older, { idsRecorded: false }), JSON.stringify([got, older]));
    const records = new Map();
    D.derive({ name: 'Card', id: '1:1', page: 'P', props: {}, key: null, variants: [], default: { type: 'FRAME', name: 'Card', id: '1:1', children: [{ type: 'INSTANCE', name: 'B', id: '1:9', instanceOf: 'B', scaleFactor: 2, swaps: { Icon: { id: '7:7', key: 'k-7' } }, props: {}, w: 10, h: 10 }] } }, [], { records });
    const byName = recordsByName(records);
    ok('derive\'s records: each part\'s id, swaps and scale as its walk recorded them, by the variant\'s name', byName[''] && byName[''].b && byName[''].b.id === '1:9' && byName[''].b.scaleFactor === 2 && byName[''].b.swaps.Icon.key === 'k-7' && byName[''].root.id === '1:1', JSON.stringify(byName)); }
  // roundTrip on the second leg: a pointer state's prop matched by its Figma name exactly, never lowercased
  { const st = (figma) => ({ contract: 1, component: 'S', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma } }, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] });
    const reading = { ...st('State'), variants: [{ when: { state: 'focus' }, set: { 't.content': 'B' } }] };
    const at = (from) => roundTrip(reading, st('State'), { layoutUnit: true, pointerFrom: from }).rows[0];
    ok('a reading\'s pointer state is the design\'s prop of its Figma name exactly; one spelt in another case is not it', at(st('State')).pointer === true && at(st('state')).pointer === undefined, JSON.stringify([at(st('State')), at(st('state'))])); }
}
// (2026-12-15: a walked contract placing a component hidden from publishing drew a 100-high stand-in for it, where it had
// placed the copy drawn in the scratch file: NG-d's by-id path had dropped that copy's lookup by name, and put nothing in
// its place. The drawing now stamps itself with its library key, and that copy is found by the key alone)
{
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const label = { contract: 1, component: 'Card', figma: { name: 'Card', id: '1:1' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, l: { kind: 'instance', parent: 'root', order: 0, component: '_Label', key: 'k-label', with: { Size: 'md' } } } };
  const keys = { variants: { _Label: { _Label: 'k-label' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, l: { id: '1:2' } } } };
  // (the scratch file: a page of the component's name holding a drawing of it, Size=sm and Size=md, stamped or not)
  const scratch = (...stamps) => { const f = fakeFigma(), pg = f.figma.createPage(); pg.name = '_Label';
    for (const st of stamps) { const vs = ['Size=sm', 'Size=md'].map((nm) => { const c = f.figma.createComponent(); c.name = nm; return c; }); const set = f.figma.combineAsVariants(vs, pg); set.name = '_Label'; if (st) set.setSharedPluginData(DATA_NS, 'library-key', st); }
    return f; };
  const draw = async (f) => { const r = await runOffline(pluginCode(label, keys), f); if (r.error) throw new Error(r.error); const at = Object.entries(r.shape).find(([k]) => k === 'Card/L'); return { ...r, l: at && at[1] }; };
  const keyed = await draw(scratch('k-label'));
  ok('a walked contract places a component hidden from publishing from the drawing in this file stamped with its key, at the variant its props state',
    keyed.l && keyed.l.type === "INSTANCE" && keyed.l.main === 'Size=md' && !keyed.missing.some((m) => /^_Label /.test(m)), JSON.stringify([Object.keys(keyed.shape), keyed.l, keyed.missing]));
  const bare = await draw(scratch(''));
  ok('…a drawing of its name with no stamp is never taken: a stand-in, said', bare.l && bare.l.type === 'FRAME' && bare.missing.some((m) => m === '_Label (its key would not import)'), JSON.stringify([bare.l, bare.missing]));
  const other = await draw(scratch('k-other'));
  ok('…nor one of its name stamped with another key', other.l && other.l.type === 'FRAME' && other.missing.some((m) => m === '_Label (its key would not import)'), JSON.stringify([other.l, other.missing]));
  // (two pages of its name: the stamped drawing is found on whichever holds it, never only the first)
  const twoPages = scratch(''); { const pg = twoPages.figma.createPage(); pg.name = '_Label'; const vs = ['Size=sm', 'Size=md'].map((nm) => { const c = twoPages.figma.createComponent(); c.name = nm; return c; }); const set = twoPages.figma.combineAsVariants(vs, pg); set.name = '_Label'; set.setSharedPluginData(DATA_NS, 'library-key', 'k-label'); }
  const second = await draw(twoPages);
  ok('…on the second of two pages of its name', second.l && second.l.type === 'INSTANCE' && second.l.main === 'Size=md', JSON.stringify([second.l, second.missing]));
  // (the drawing itself carries the stamp: the library key its contract records)
  const priv = { contract: 1, component: '_Label', figma: { name: '_Label', id: '5:1', key: 'k-label' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 10, height: 10 } } };
  const f = fakeFigma(), r = await runOffline(pluginCode(priv, { idsRecorded: true }), f), made = f.byId.get(r.set) || f.nodes.find((x) => x.type === 'COMPONENT' || x.type === 'COMPONENT_SET');
  ok('a drawing is stamped with the library key its contract records', !r.error && made && made.getSharedPluginData(DATA_NS, 'library-key') === 'k-label', JSON.stringify([r.error, made && made.name]));
}
// (2026-12-15: a sidebar's switcher and a multiselect's chip, each hidden from publishing, placed from their drawings in
// the scratch file: the avatar inside the switcher kept its own icon, never swapped to the one its walk recorded, and the
// chip's words stayed its sample. A layer inside the placed drawing was looked for by the library's ids, its walk's, and
// the drawing's layers carry the drawing's own: the drawing now keeps the library's id of each part beside its own)
{
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const lib = { 'k-av': { name: 'Avatar', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } } }, 'k-star': { name: 'Star' } };
  // (the library's switcher: its own layers 5:2 (an avatar) and 5:3 (a text), as its walk recorded them)
  const sw = { contract: 1, component: '_Switch', figma: { name: '_Switch', id: '5:1', key: 'k-sw' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } },
    avatar: { kind: 'instance', parent: 'root', order: 0, component: 'Avatar', key: 'k-av', with: {} }, value: { kind: 'text', parent: 'root', order: 1, name: 'Value', content: 'Value' } } };
  const swKeys = { variants: { Avatar: { Avatar: 'k-av' } }, idsRecorded: true, records: { '': { root: { id: '5:1' }, avatar: { id: '5:2' }, value: { id: '5:3' } } } };
  // (a card placing it, its avatar swapped and its words set, each recorded under the placed instance 1:2 by the library's ids)
  const card = { contract: 1, component: 'Card', figma: { name: 'Card', id: '1:1' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 200, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } },
    s: { kind: 'instance', parent: 'root', order: 0, component: '_Switch', key: 'k-sw', with: {} },
    's/avatar': { kind: 'instance', parent: 's', order: 0, name: 'Avatar', component: 'Avatar', key: 'k-av', with: { Icon: 'star' }, withKeys: { Icon: 'k-star' } },
    's/value': { kind: 'text', parent: 's', order: 1, name: 'Value', content: '2 selected' } } };
  const cardKeys = { variants: { _Switch: { _Switch: 'k-sw' }, Avatar: { Avatar: 'k-av' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, s: { id: '1:2' }, 's/avatar': { id: 'I1:2;5:2', swaps: { Icon: { id: '7:7', key: 'k-star' } } }, 's/value': { id: 'I1:2;5:3' } } } };
  // (the scratch file: the switcher drawn there first, on the page of its name, then the card)
  const both = async (keepIds) => {
    const f = fakeFigma({ known: lib }), d = await runOffline(pluginCode(sw, swKeys), f);
    if (d.error) throw new Error(d.error);
    const set = f.nodes.find((x) => x.type === 'COMPONENT' && x.name === '_Switch');
    if (!keepIds) set.setSharedPluginData(DATA_NS, 'library-ids', '');
    const pg = f.figma.createPage(); pg.name = '_Switch'; pg.appendChild(set);
    const r = await runOffline(pluginCode(card, cardKeys), f);
    if (r.error) throw new Error(r.error);
    const at = (re) => Object.entries(r.shape).filter(([k]) => re.test(k)).map(([, x]) => x);
    return { r, avatar: at(/^Card\/S\/Avatar$/)[0], value: at(/^Card\/S\/Value$/)[0] };
  };
  const got = await both(true);
  ok('a nested instance inside a placed drawing is swapped to the component its walk recorded, by its key',
    got.avatar && JSON.stringify(got.avatar.props || {}).includes('Star') && !got.r.missing.some((m) => /^Avatar inside/.test(m)), JSON.stringify([got.avatar, got.r.missing]));
  ok('…and a text inside it takes the words the design gives it', got.value && got.value.characters === '2 selected', JSON.stringify([got.value, got.r.missing]));
  const old = await both(false);
  ok('…a drawing that keeps no library ids: neither set, each said with its remedy, never found by name',
    !JSON.stringify((old.avatar || {}).props || {}).includes('Star') && (old.value || {}).characters !== '2 selected'
    && old.r.missing.some((m) => /^Avatar inside S \(its instance is placed from the drawing of _Switch in this file, which keeps no library layer ids: draw _Switch again\)/.test(m)), JSON.stringify([old.avatar, old.value, old.r.missing]));
}
// (2026-12-15 review) lend's `since`, each lent key's own library's publish: the snapshot's _meta.version is its first
// library's alone, so a key of a second library published later was checked against the first's; none recorded is said
{
  const at = (d) => ({ at: `2026-12-${d}T00:00:00.000Z` }), ms = (d) => Date.parse(`2026-12-${d}T00:00:00.000Z`);
  const want = [{ key: 'k-var' }, { key: 'k-st' }, { key: 'k-btn' }, { key: 'k-ic' }, { key: 'k-mode' }, { key: 'k-what' }];
  const keys = { vars: { 'Space/1': 'k-var' }, styles: { Body: 'k-st' }, variants: { Button: { 'Size=md': 'k-btn' } }, icons: { star: 'k-ic' }, modes: { theme: [{ collection: 'Theme', key: 'k-mode' }] }, iconContainer: 'k-what' };
  const tokenFile = { _meta: { version: at('01'), sources: {
    FOUND: { file: 'Foundations', version: at('01'), owns: { collections: ['Space', 'Theme'], textStyles: ['Body'] } },
    COMPS: { file: 'Components', version: at('10'), owns: { collections: [] } },
    ICONS: { file: 'Icons', version: at('05'), owns: { icons: ['star'] } } } },
    collections: { Space: { keys: { 'Space/1': 'k-var' } } }, textStyles: [{ name: 'Body', key: 'k-st' }] };
  const index = { components: { button: { name: 'Button', file: 'COMPS' } } };
  const r = lentSince(want, keys, tokenFile, index), got = Object.fromEntries(want.map(({ key }) => [key, r.since(key)]));
  ok('lentSince: each key checked against its own library\'s publish (a variable and a mode by collection, a style by its list, a component by its index file, an icon by its owner)',
    got['k-var'] === ms('01') && got['k-st'] === ms('01') && got['k-mode'] === ms('01') && got['k-btn'] === ms('10') && got['k-ic'] === ms('05'), JSON.stringify(got));
  ok('…a key of no source the snapshot names against the newest publish, said', got['k-what'] === ms('10') && r.said.some((x) => /^1 lent id\(s\) of no source the snapshot names checked against its newest publish, 2026-12-10/.test(x)), JSON.stringify([got, r.said]));
  const one = lentSince(want, keys, { _meta: { version: null, sources: { FOUND: { version: null } } } }, index);
  ok('…no version recorded: none checked, said, never silently the old behaviour', one.since('k-var') === 0 && one.said.includes('library version unknown: lent ids not checked against a publish'), JSON.stringify(one.said));
  const none = lentSince(want, keys, {}, index);
  ok('…no _meta at all: the same', none.since('k-btn') === 0 && none.said.includes('library version unknown: lent ids not checked against a publish'), JSON.stringify(none.said));
  const part = lentSince(want, keys, { ...tokenFile, _meta: { ...tokenFile._meta, sources: { ...tokenFile._meta.sources, COMPS: { file: 'Components', version: null, owns: {} } } } }, index);
  ok('…one source of several unversioned: its keys said by its file, the rest checked', part.since('k-btn') === 0 && part.since('k-ic') === ms('05') && part.said.some((x) => /^library version unknown \(Components\): 1 lent id\(s\) not checked/.test(x)), JSON.stringify(part.said));
  ok('…one source, versioned: its stamp for every key, nothing said', (() => { const x = lentSince(want, keys, { _meta: { version: at('03'), sources: { A: {} } } }); return x.since('k-what') === ms('03') && !x.said.length; })());
}
// (2026-12-15 review) the drawing's library-ids: two parts of one recorded id keep neither, said where an instance placed
// from it looks one up, never the last silently; a map naming a layer the drawing no longer holds (one replaced, or a
// nested instance swapped, after the map was written) is said with its remedy
{
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const lib = { 'k-av': { name: 'Avatar', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } } }, 'k-star': { name: 'Star' } };
  const sw = { contract: 1, component: '_Switch', figma: { name: '_Switch', id: '5:1', key: 'k-sw' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 100, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } },
    avatar: { kind: 'instance', parent: 'root', order: 0, component: 'Avatar', key: 'k-av', with: {} }, value: { kind: 'text', parent: 'root', order: 1, name: 'Value', content: 'Value' } } };
  const card = { contract: 1, component: 'Card', figma: { name: 'Card', id: '1:1' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width: 200, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } },
    s: { kind: 'instance', parent: 'root', order: 0, component: '_Switch', key: 'k-sw', with: {} },
    's/value': { kind: 'text', parent: 's', order: 1, name: 'Value', content: '2 selected' } } };
  const cardKeys = { variants: { _Switch: { _Switch: 'k-sw' } }, idsRecorded: true, records: { '': { root: { id: '1:1' }, s: { id: '1:2' }, 's/value': { id: 'I1:2;5:3' } } } };
  const both = async (recs, after = () => {}) => {
    const f = fakeFigma({ known: lib }), d = await runOffline(pluginCode(sw, { variants: { Avatar: { Avatar: 'k-av' } }, idsRecorded: true, records: { '': recs } }), f);
    if (d.error) throw new Error(d.error);
    const set = f.nodes.find((x) => x.type === 'COMPONENT' && x.name === '_Switch');
    after(set, f);
    const pg = f.figma.createPage(); pg.name = '_Switch'; pg.appendChild(set);
    const r = await runOffline(pluginCode(card, cardKeys), f);
    if (r.error) throw new Error(r.error);
    return { set, r, value: Object.entries(r.shape).filter(([k]) => /^Card\/S\/Value$/.test(k)).map(([, x]) => x)[0] };
  };
  const twice = await both({ root: { id: '5:1' }, avatar: { id: '5:3' }, value: { id: '5:3' } });
  ok('library-ids: two parts of one recorded id keep null, never the last', JSON.parse(twice.set.getSharedPluginData(DATA_NS, 'library-ids'))['5:3'] === null, twice.set.getSharedPluginData(DATA_NS, 'library-ids'));
  ok('…and the text inside a placed instance looked up by it is not set, said as two, never the last silently',
    (twice.value || {}).characters !== '2 selected' && twice.r.missing.some((m) => /^Value inside S \(two layers of the drawing of _Switch in this file answer to the recorded id I1:2;5:3: which one is not stated\)/.test(m)), JSON.stringify([twice.value, twice.r.missing]));
  const swapped = await both({ root: { id: '5:1' }, avatar: { id: '5:2' }, value: { id: '5:3' } }, (set, f) => {
    // (the drawing's Value replaced after its map was written, as a swap replaces a nested instance's layers: a new id)
    const old = set.children.find((x) => x.name === 'Value'), t = f.figma.createText(); t.name = 'Value'; set.appendChild(t); old.remove();
  });
  ok('…a map naming a layer the drawing no longer holds: not found, said as changed since it was drawn, with its remedy',
    (swapped.value || {}).characters !== '2 selected' && swapped.r.missing.some((m) => /^Value inside S \(the drawing of _Switch in this file no longer holds the layer its library ids name for I1:2;5:3, changed since it was drawn: draw _Switch again\)/.test(m)), JSON.stringify([swapped.value, swapped.r.missing]));
}
{ // a name two collections hold with different values: the value drawn unbound is the one the drawn layers bind it in
  const { drawnValues } = await import('./to-figma.mjs');
  const T = { collections: { A: { modes: ['Light'], values: { Light: { edge: '#111', pad: 4 } } }, B: { modes: ['Light'], values: { Light: { edge: '#00f', pad: 4 } } } } };
  const at = (...layers) => drawnValues(T, ['edge', 'pad'], 'light', { variants: layers.map((from) => ({ anatomy: { root: { background: 'edge', ...(from && { collections: { edge: from } }) } } })) });
  ok("a token two collections hold is drawn at the value of the one its layers bind it in, never the first's", at('B').edge === '#00f' && at('A', 'A').edge === '#111', JSON.stringify(at('B')));
  ok('…two layers binding it in two, or one that records none, leave it out; one both agree on is kept', ['A,B', 'A,'].every((x) => { const v = at(...x.split(',')); return !('edge' in v) && v.pad === 4; }), JSON.stringify([at('A', 'B'), at('A', '')]));
  const withSet = drawnValues(T, ['edge', 'pad'], 'light', { variants: [{ anatomy: { root: { background: 'edge', collections: { edge: 'A' } } } }] }, { strokes: ['edge'] });
  ok("…nor is the set's own stroke given its variants' value: which collection it is bound in is not recorded", !('edge' in withSet) && withSet.pad === 4, JSON.stringify(withSet));
  const srcs = ['to-figma.mjs', 'offline-figma.mjs'].map((f) => fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'));
  ok('…and both the drawing and the offline one take their values from it', srcs.every((s) => /values(: T\.| = )drawnValues\(tokenFile, want\.vars, settings\.mode, .*arrangement && arrangement\.set\)/.test(s)));
}
// stage S3's battery, to-figma's leg: one row per capability, its part as the contract states it and what the node Figma
// holds after the drawing reads (against the stand-in, offline-figma.mjs). The property and its source are capabilities.json's,
// said in a failure; the values are Figma's own (its plugin API's words, a colour 0 to 1). Every row is a part of one drawing.
// A row: [ids, the part, the property of its node, the value], then the part it sits in where it needs one
{
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const caps = new Map(createRequire(import.meta.url)('./capabilities.json').map((c) => [c.id, c]));
  const at = [[0.5, 0, 0.25], [0, 1, 0]], stops = [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }];
  const red = { a: 1, b: 0, g: 0, r: 1 }, drawnStops = [{ color: red, position: 0 }, { color: { a: 0.5, b: 1, g: 0, r: 0 }, position: 0.4 }];
  const gradient = (type, more = {}) => ({ type, transform: at, stops, ...more }), drawnGradient = (type) => [{ gradientStops: drawnStops, gradientTransform: at, type }];
  const picture = { type: 'IMAGE', imageHash: 'h-1', scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.25]], filters: { contrast: 0.5, saturation: -0.25, exposure: 0.1, temperature: -0.2, tint: 0.3, highlights: -0.4, shadows: 0.5 } };
  const solid = (r, g, b, opacity = 1) => ({ color: { b, g, r }, opacity, type: 'SOLID' });
  const drop = (more = {}) => ({ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(255 0 0)', blendMode: 'NORMAL', ...more });
  const drawnDrop = (more = {}) => ({ blendMode: 'NORMAL', color: red, offset: { x: 1, y: 2 }, radius: 6, spread: 3, type: 'DROP_SHADOW', visible: true, ...more });
  const box = (more) => ({ kind: 'container', width: 40, height: 20, ...more }), fx = (...layers) => box({ background: 'rgb(0 0 255)', overflow: 'hidden', shadow: { layers } });
  const text = (more) => ({ kind: 'text', typography: 'literal 14/20 semibold Brand Sans', content: 'Words here', ...more });
  const row = (more) => box({ layout: { direction: 'row', align: 'start', crossAlign: 'start', ...more } }), line = (more) => box({ border: { color: 'rgb(255 0 0)', width: 2, ...more } });
  const grid = { columns: 2, rows: 1, columnGap: 16, rowGap: 24, columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] };
  const gridBox = box({ width: 300, height: 100, layout: { direction: 'grid', align: 'start', crossAlign: 'start', grid } }), cell = { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' };
  const guides = [{ pattern: 'COLUMNS', alignment: 'STRETCH', gutterSize: 16, count: 4, offset: 0, visible: true, color: red }];
  const autoGrid = { ...gridBox, layout: { ...gridBox.layout, grid: { ...grid, gridAutoTracks: 'ROWS', gridItemsPositioning: 'ROW_AUTO_FLOW' } } };
  const free = box({ width: 200, height: 100 }), pin = (horizontal, vertical) => box({ absolute: { x: 10, y: 5, end: 150, bottom: 75 }, constraints: { horizontal, vertical } });
  const rows = [
    ['auto-layout-frame', row({}), 'layoutMode', 'HORIZONTAL'], ['auto-layout-frame', row({ direction: 'column' }), 'layoutMode', 'VERTICAL'],
    ['layout-grid', gridBox, 'layoutMode', 'GRID'], ['layout-grid', gridBox, 'gridColumnCount', 2], ['layout-grid', gridBox, 'gridRowCount', 1],
    ['grid-track-sizes', gridBox, 'gridColumnSizes', [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }]], ['grid-track-sizes', gridBox, 'gridRowSizes', [{ type: 'HUG' }]],
    ['grid-gap', gridBox, 'gridRowGap', 24], ['grid-gap', gridBox, 'gridColumnGap', 16],
    ['grid-child-anchor', box({ cell }), 'calls', ['setGridChildPosition(0, 1)'], gridBox], ['grid-child-span', box({ cell: { ...cell, column: 0, columnSpan: 2 } }), 'gridColumnSpan', 2, gridBox],
    ['grid-child-align', box({ cell }), 'gridChildHorizontalAlign', 'CENTER', gridBox], ['grid-child-align', box({ cell }), 'gridChildVerticalAlign', 'MAX', gridBox],
    ['fill-in-grid', box({ cell, width: 'fill' }), 'layoutSizingHorizontal', 'FILL', gridBox],
    ['wrap', row({ wrap: true, crossGap: 6 }), 'layoutWrap', 'WRAP'], ['counter-axis-spacing', row({ wrap: true, crossGap: 6 }), 'counterAxisSpacing', 6],
    ['negative-gap', row({ gap: -8 }), 'itemSpacing', -8], ['item-spacing-auto', row({ align: 'space-between' }), 'primaryAxisAlignItems', 'SPACE_BETWEEN'],
    ...[['start', 'MIN'], ['center', 'CENTER'], ['end', 'MAX']].flatMap(([v, want]) => [['main-align-start-center-end', row({ align: v, crossAlign: 'baseline' }), 'primaryAxisAlignItems', want], ['cross-align', row({ align: 'space-between', crossAlign: v }), 'counterAxisAlignItems', want]]),
    ['cross-align-baseline', row({ crossAlign: 'baseline' }), 'counterAxisAlignItems', 'BASELINE'],
    ['main-align-space-evenly', row({ align: 'space-evenly' }), 'primaryAxisAlignItems', 'SPACE_EVENLY'], ['main-align-space-around', row({ align: 'space-around' }), 'primaryAxisAlignItems', 'SPACE_AROUND'],
    ...[['constraint-min', 'min', 'MIN'], ['constraint-max', 'max', 'MAX'], ['constraint-center', 'center', 'CENTER']].map(([id, v, want]) => [id, pin(v, v), 'constraints', { horizontal: want, vertical: want }, free]),
    ['rotation', box({ rotation: 30 }), 'rotation', 30], ['flip', { ...pin('min', 'min'), flip: 'x' }, 'relativeTransform', [[-1, 0, 50], [0, 1, 5]], free], ['flip', { ...pin('min', 'min'), flip: 'y' }, 'relativeTransform', [[1, 0, 10], [0, -1, 25]], free],
    ...[['height', 'HEIGHT'], ['width_and_height', 'WIDTH_AND_HEIGHT'], ['none', 'NONE']].map(([v, want]) => [`text-autoresize-${v.replace(/_(and_)?/g, '-')}`, text({ autoResize: v }), 'textAutoResize', want]),
    ['text-autoresize-truncate', text({ autoResize: 'none', truncate: true }), 'textTruncation', 'ENDING'], ['truncation-ending', text({ truncate: true }), 'textTruncation', 'ENDING'], ['max-lines', text({ truncate: true, maxLines: 3 }), 'maxLines', 3],
    ['font-family', text({}), 'fontName.family', 'Brand Sans'], ['font-style-name', text({}), 'fontName.style', 'semibold'], ['font-weight', text({}), 'fontName.style', 'semibold'], ['font-size', text({}), 'fontSize', 14],
    ['line-height-px', text({}), 'lineHeight', { unit: 'PIXELS', value: 20 }], ['line-height-percent', text({ lineHeight: '150%' }), 'lineHeight', { unit: 'PERCENT', value: 150 }], ['line-height-auto', text({ lineHeight: 'auto' }), 'lineHeight', { unit: 'AUTO' }],
    ['letter-spacing-px', text({ letterSpacing: 0.5 }), 'letterSpacing', { unit: 'PIXELS', value: 0.5 }], ['letter-spacing-percent', text({ letterSpacing: '-2%' }), 'letterSpacing', { unit: 'PERCENT', value: -2 }],
    ['paragraph-spacing', text({ paragraphSpacing: 8 }), 'paragraphSpacing', 8], ['list-spacing', text({ listSpacing: 6 }), 'listSpacing', 6],
    ...[['start', 'LEFT'], ['center', 'CENTER'], ['end', 'RIGHT']].map(([v, want]) => ['align-left-center-right', text({ textAlign: v }), 'textAlignHorizontal', want]), ['align-justified', text({ textAlign: 'justify' }), 'textAlignHorizontal', 'JUSTIFIED'],
    ...[['start', 'TOP'], ['center', 'CENTER'], ['end', 'BOTTOM']].map(([v, want]) => ['align-vertical', text({ verticalAlign: v }), 'textAlignVertical', want]),
    ...['upper', 'lower', 'title', 'small_caps', 'small_caps_forced'].map((v) => [`case-${v.replace(/_/g, '-')}`, text({ textCase: v }), 'textCase', v.toUpperCase()]),
    ['decoration-underline', text({ textDecoration: 'underline' }), 'textDecoration', 'UNDERLINE'], ['decoration-strikethrough', text({ textDecoration: 'strikethrough' }), 'textDecoration', 'STRIKETHROUGH'],
    ['text-fill', text({ color: 'rgb(255 0 0)' }), 'fills', [solid(1, 0, 0)]],
    ...[['fill-linear', 'GRADIENT_LINEAR'], ['fill-radial', 'GRADIENT_RADIAL'], ['fill-angular', 'GRADIENT_ANGULAR'], ['fill-diamond', 'GRADIENT_DIAMOND'], ['gradient-stops', 'GRADIENT_RADIAL']].map(([id, type]) => [id, box({ background: gradient(type) }), 'fills', drawnGradient(type)]),
    ['bound-gradient-stop', box({ background: gradient('GRADIENT_LINEAR', { stops: [{ position: 0, color: 'Color/start' }, stops[1]] }) }), 'fills.0.gradientStops.0.boundVariables.color', 'var Color/start'],
    ['fill-multiple', box({ background: ['rgb(255 0 0)', 'rgb(0 0 255)'] }), 'fills', [solid(1, 0, 0), solid(0, 0, 1)]], ['fill-opacity', box({ background: 'rgb(255 0 0 / 0.25)' }), 'fills', [solid(1, 0, 0, 0.25)]], ['fill-visible', box({}), 'fills', []],
    // an image: the picture the library's own layer holds, its crop and filters with it, at the scale the contract states
    ...['FILL', 'FIT', 'CROP'].map((m) => [`fill-image-${m.toLowerCase()}`, box({ background: `IMAGE:${m}` }), 'fills', [{ ...picture, scaleMode: m }]]), ['image-filters', box({ background: 'IMAGE:CROP' }), 'fills.0.filters', picture.filters], ...['exposure', 'temperature', 'tint', 'highlights', 'shadows'].map((k) => ['image-filters-no-css', box({ background: 'IMAGE:CROP' }), `fills.0.filters.${k}`, picture.filters[k]]),
    ['stroke-outside', line({ align: 'outside' }), 'strokeAlign', 'OUTSIDE'], ['stroke-center', line({ align: 'center' }), 'strokeAlign', 'CENTER'],
    ...[['strokeTopWeight', 1], ['strokeRightWeight', 2], ['strokeBottomWeight', 3], ['strokeLeftWeight', 4]].map(([k, want]) => ['stroke-per-side', line({ width: [1, 2, 3, 4] }), k, want]),
    ['stroke-gradient', line({ color: gradient('GRADIENT_ANGULAR') }), 'strokes', drawnGradient('GRADIENT_ANGULAR')], ['stroke-multiple', line({ color: ['rgb(255 0 0)', 'rgb(0 0 255)'] }), 'strokes', [solid(1, 0, 0), solid(0, 0, 1)]],
    ['drop-shadow', fx(drop()), 'effects', [drawnDrop()]], ['shadow-spread', fx(drop()), 'effects.0.spread', 3], ['shadow-multiple', fx(drop(), drop({ y: 9 })), 'effects', [drawnDrop(), drawnDrop({ offset: { x: 1, y: 9 } })]],
    ['inner-shadow', fx(drop({ type: 'INNER_SHADOW' })), 'effects', [drawnDrop({ type: 'INNER_SHADOW' })]], ['shadow-behind-node', fx(drop({ showShadowBehindNode: true })), 'effects.0.showShadowBehindNode', true], ['shadow-blend', fx(drop({ blendMode: 'MULTIPLY' })), 'effects.0.blendMode', 'MULTIPLY'],
    ['shadow-on-vector', { kind: 'graphic', width: 10, height: 10, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 L 0 10 Z' }], shadow: { layers: [drop({ spread: 0 })] } }, 'effects', [drawnDrop({ spread: 0 })]],
    ['blend-plus-lighter', box({ blend: 'linear_dodge' }), 'blendMode', 'LINEAR_DODGE'], ['blend-plus-darker', box({ blend: 'linear_burn' }), 'blendMode', 'LINEAR_BURN'], ['blend-standard', box({ blend: 'normal' }), 'blendMode', 'NORMAL'], ['blend-pass-through', box({}), 'blendMode', undefined],
    ...['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'].flatMap((k, i) => [['radius-uniform', box({ radius: 6 }), k, 6], ['radius-per-corner', box({ radius: [1, 2, 3, 4] }), k, i + 1], ['radius-full', box({ radius: 9999 }), k, 9999]]),
    // (a radius past half the shorter edge is kept as written and rounded less when drawn: the plugin docs clamp "the corner radius for each vertex", nodes-cornerradius,
    // and a walked 69 by 40 layer at that radius reads cornerRadius 9999 from Figma itself)
    ...[['DROP_SHADOW', drop({ spread: 0 })], ['INNER_SHADOW', drop({ type: 'INNER_SHADOW', spread: 0 })]].map(([type, l]) => ['shadow-on-text', text({ shadow: { layers: [l] } }), 'effects', [drawnDrop({ type, spread: 0 })]]),
    ['bound-effect', fx(drop({ color: 'Color/start' })), 'effects', [drawnDrop({ boundVariables: { color: 'var Color/start' } })]],
    ['bound-effect', fx(drop({ x: 'Space/fx', y: 'Space/fx', blur: 'Space/fx', spread: 'Space/fx' })), 'effects', [drawnDrop({ offset: { x: 5, y: 5 }, radius: 5, spread: 5, boundVariables: { offsetX: 'var Space/fx', offsetY: 'var Space/fx', radius: 'var Space/fx', spread: 'var Space/fx' } })]],
    ['bound-effect', fx({ type: 'LAYER_BLUR', blur: 'Space/fx' }), 'effects', [{ blurType: 'NORMAL', radius: 5, type: 'LAYER_BLUR', visible: true, boundVariables: { radius: 'var Space/fx' } }]],
    ['stroke-join', line({ join: 'round' }), 'strokeJoin', 'ROUND'], ['stroke-join', line({ join: 'bevel' }), 'strokeJoin', 'BEVEL'], ['stroke-miter', line({ strokeMiterLimit: 10 }), 'strokeMiterLimit', 10],
    ...[['layer-blur', 'LAYER_BLUR'], ['background-blur', 'BACKGROUND_BLUR']].map(([id, type]) => [id, fx(drop(), { type, blur: 12 }), 'effects', [drawnDrop(), { blurType: 'NORMAL', radius: 12, type, visible: true }]]),
    ['align-content', row({ wrap: true, counterAxisAlignContent: 'SPACE_BETWEEN' }), 'counterAxisAlignContent', 'SPACE_BETWEEN'],
    ['grid-auto-tracks', autoGrid, 'gridAutoTracks', 'ROWS'], ['grid-auto-flow', autoGrid, 'gridItemsPositioning', 'ROW_AUTO_FLOW'], ['grid-auto-flow', box({ cell: { ...cell, column: 0 } }), 'calls', undefined, autoGrid],
    ['aspect-ratio', box({ targetAspectRatio: { x: 2, y: 1 } }), 'targetAspectRatio', { x: 40, y: 20 }],
    ['var-boolean', box({ visible: 'Show/part' }), 'bound.visible', 'var Show/part'],
    ['fill-blend', box({ background: { type: 'SOLID', color: 'rgb(255 0 0)', blendMode: 'MULTIPLY' } }), 'fills', [{ ...solid(1, 0, 0), blendMode: 'MULTIPLY' }]], ['fill-blend', box({ background: { type: 'SOLID', color: 'Color/start', blendMode: 'SCREEN', opacity: 0.5 } }), 'fills', [{ ...solid(1, 0, 0, 0.5), blendMode: 'SCREEN', boundVariables: { color: 'var Color/start' } }]],
    ['fill-blend', box({ background: gradient('GRADIENT_LINEAR', { blendMode: 'OVERLAY' }) }), 'fills.0.blendMode', 'OVERLAY'], ['fill-blend', box({ background: { type: 'IMAGE', scaleMode: 'FIT', blendMode: 'DARKEN' } }), 'fills', [{ ...picture, scaleMode: 'FIT', blendMode: 'DARKEN' }]],
    ['color-space', box({ background: 'color(display-p3 1 0.5 0 / 0.5)' }), 'fills', [solid(1, 0.5, 0, 0.5)]],
    ['layout-grids', box({ layoutGrids: guides }), 'layoutGrids', guides], ['mask', box({ mask: true, maskType: 'LUMINANCE' }), 'maskType', 'LUMINANCE'], ['mask', box({ mask: true, maskType: 'VECTOR' }), 'isMask', true],
    ['leading-trim', text({ leadingTrim: 'CAP_HEIGHT' }), 'leadingTrim', 'CAP_HEIGHT'], ['hyperlink', text({ hyperlink: { type: 'URL', value: 'https://example.com' } }), 'hyperlink', { type: 'URL', value: 'https://example.com' }],
    ['stroke-style', line({ strokeStyle: 'Line/strong' }), 'strokeStyleId', 'S:k-line'], ['stroke-variable-width', line({ variableWidthStrokeProperties: { widthProfile: 'WEDGE' } }), 'variableWidthStrokeProperties', { widthProfile: 'WEDGE' }],
    ['css-overflow-scroll', box({ overflowDirection: 'BOTH' }), 'overflowDirection', 'BOTH'], ['annotations', box({ annotations: [{ text: 'Keep 8 apart', category: 'Spacing', properties: ['itemSpacing'] }] }), 'annotations', [{ labelMarkdown: 'Keep 8 apart', properties: [{ type: 'itemSpacing' }], categoryId: 'N:1' }]],
    ['progressive-blur', fx({ type: 'LAYER_BLUR', blur: 12, blurType: 'PROGRESSIVE', startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }), 'effects', [{ type: 'LAYER_BLUR', blurType: 'PROGRESSIVE', radius: 12, startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 }, visible: true }]],
    ...[['MONOTONE', {}, {}], ['DUOTONE', { secondaryColor: 'rgb(255 0 0)' }, { secondaryColor: red }], ['MULTITONE', { opacity: 0.4 }, { opacity: 0.4 }]].map(([noiseType, more, drawnMore]) => ['noise', fx({ type: 'NOISE', noiseType, noiseSize: 2, density: 0.5, color: 'rgb(255 0 0)', blendMode: 'NORMAL', ...more }), 'effects', [{ type: 'NOISE', noiseType, noiseSize: 2, density: 0.5, color: red, blendMode: 'NORMAL', visible: true, ...drawnMore }]]),
    ['texture', fx({ type: 'TEXTURE', noiseSize: { x: 2, y: 3 }, blur: 4, clipToShape: false }), 'effects', [{ type: 'TEXTURE', noiseSize: 2, noiseSizeVector: { x: 2, y: 3 }, radius: 4, clipToShape: false, visible: true }]],
    ['glass', fx({ type: 'GLASS', blur: 6, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 2, dispersion: 0.1 }), 'effects', [{ type: 'GLASS', radius: 6, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 2, dispersion: 0.1, visible: true }]],
  ];
  const drawRows = async () => { const anatomy = {};
    rows.forEach(([, part, , , parent], i) => { if (parent) anatomy[`in${i}`] = { ...parent, parent: 'root', order: i, name: `In${i}` }; anatomy[`p${i}`] = { ...part, parent: parent ? `in${i}` : 'root', order: parent ? 0 : i, name: `P${i}` }; });
    const f = fakeFigma({ families: ['Brand Sans'], noteCategories: [{ id: 'N:1', label: 'Spacing' }], names: { 'k-start': 'Color/start', 'k-show': 'Show/part', 'k-fx': 'Space/fx' }, types: { 'k-start': 'COLOR', 'k-show': 'BOOLEAN', 'k-fx': 'FLOAT' } }), library = f.figma.createComponent();
    rows.forEach(([, { background }], i) => { if (/^IMAGE:/.test(background) || (background && background.type === 'IMAGE')) { const p = f.figma.createRectangle(); p.name = `P${i}`; p.fills = [picture]; library.appendChild(p); } });
    f.figma.importComponentByKeyAsync = async () => library;
    const d = await runOffline(pluginCode(bare(anatomy), { image: 'k-pictures', fillStyles: { 'Line/strong': 'k-line' }, vars: { 'Color/start': 'k-start', 'Show/part': 'k-show', 'Space/fx': 'k-fx' }, values: { 'Color/start': 'rgb(255 0 0)', 'Space/fx': 5 } }), f); if (d.error) throw new Error(d.error); return d; };
  const [r, again] = [await drawRows(), await drawRows()];
  const off = rows.flatMap(([id, , field, want], i) => {
    const c = caps.get(id), got = field.split('.').reduce((v, k) => (v == null ? v : v[k]), Object.entries(r.shape).find(([k]) => k.endsWith(`/P${i}`))[1]);
    return c && c.source && isDeepStrictEqual(got, want) ? [] : [{ id, figma: c && c.figma, source: c && c.source, field, want, got: got === undefined ? 'none' : got, said: r.missing.filter((m) => new RegExp(`\\bp${i}\\b`, 'i').test(m)) }];
  });
  // covers to-figma: layout-grid grid-track-sizes grid-gap grid-child-span grid-child-anchor grid-child-align item-spacing-auto main-align-start-center-end main-align-space-evenly main-align-space-around cross-align cross-align-baseline wrap counter-axis-spacing
  // covers to-figma: negative-gap fill-in-grid text-autoresize-width-height text-autoresize-height text-autoresize-none text-autoresize-truncate constraint-min constraint-max constraint-center rotation flip fill-linear
  // covers to-figma: fill-radial fill-angular fill-diamond gradient-stops fill-image-fill fill-image-fit fill-image-crop image-filters image-filters-no-css fill-multiple fill-opacity fill-visible text-fill
  // covers to-figma: stroke-center stroke-outside stroke-per-side stroke-gradient stroke-multiple drop-shadow inner-shadow shadow-multiple shadow-spread shadow-behind-node shadow-blend shadow-on-vector
  // covers to-figma: blend-plus-lighter blend-plus-darker radius-uniform radius-per-corner radius-full font-family font-style-name font-weight font-size line-height-px line-height-percent line-height-auto
  // covers to-figma: letter-spacing-px letter-spacing-percent align-left-center-right align-justified align-vertical truncation-ending max-lines case-upper case-lower case-title case-small-caps case-small-caps-forced
  // covers to-figma: decoration-underline decoration-strikethrough paragraph-spacing auto-layout-frame var-boolean bound-gradient-stop
  // covers to-figma: shadow-on-text bound-effect stroke-join stroke-miter layer-blur background-blur align-content grid-auto-tracks grid-auto-flow aspect-ratio
  // covers to-figma: fill-blend color-space layout-grids mask leading-trim hyperlink stroke-style stroke-variable-width css-overflow-scroll annotations progressive-blur noise texture glass
  ok('each capability a contract states on a part is on the node the drawing makes, as Figma\'s plugin API holds it, the same twice', !off.length && !r.missing.length && isDeepStrictEqual(r.shape, again.shape), JSON.stringify([off, r.missing], null, 1));
  // a text whose parts differ: each part's style, face, spacing, case, line, link and colour on its own words
  const parts = await drawnOffline(bare({ t: { ...text({ content: 'Words here', styledTextSegments: [{ start: 0, end: 5, textDecoration: 'underline', color: 'rgb(255 0 0)' }, { start: 5, end: 10, typography: 'literal 18/24 semibold Brand Sans', letterSpacing: '10%', textCase: 'upper', hyperlink: { type: 'URL', value: 'https://example.com' } }] }), parent: 'root', order: 0, name: 'Parts' } }), {}, { families: ['Brand Sans'] });
  const calls = (parts.at('Parts').calls || []).join(' ');
  ok('…and a text\'s parts that differ are each written on their own words', !parts.missing.length && [/setRangeTextDecoration\(0, 5, .?UNDERLINE/, /setRangeFills\(0, 5/, /setRangeFontSize\(5, 10, 18/, /setRangeLineHeight\(5, 10/, /setRangeFontName\(5, 10/, /setRangeLetterSpacing\(5, 10/, /setRangeTextCase\(5, 10, .?UPPER/, /setRangeHyperlink\(5, 10/].every((re) => re.test(calls)) && !/setRangeFills\(5/.test(calls), JSON.stringify([parts.missing, calls]));
  // …and one of a library style, with its paragraphs' and its list's spacing
  const styled = await drawnOffline(bare({ t: { ...text({ content: 'Words here', styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: 'Body/strong', paragraphSpacing: 8, paragraphIndent: 4, listSpacing: 6 }] }), parent: 'root', order: 0, name: 'Parts' } }), { styles: { 'Body/strong': 'k-strong' } }, { families: ['Brand Sans'] });
  const own = styled.at('Parts').calls || [];
  // covers to-figma: paragraph-spacing list-spacing
  ok('…a part of a library style takes the style, and its paragraphs\' and list\'s spacing, on its own words alone', !styled.missing.length && [/^setRangeTextStyleIdAsync\(5, 10, "S:k-strong/, /^setRangeParagraphSpacing\(5, 10, 8\)/, /^setRangeParagraphIndent\(5, 10, 4\)/, /^setRangeListSpacing\(5, 10, 6\)/].every((re) => own.some((c) => re.test(c))) && !own.some((c) => /\(0, 5/.test(c)), JSON.stringify([styled.missing, own]));
  // a typography held by its fields (derive's textBindings): each drawn, and one a token names bound to its variable
  { const lib = { vars: { 'Font/heading': 'k-ff', 'Leading/m': 'k-lh', 'Size/m': 'k-fs' }, values: { 'Font/heading': 'Brand Sans', 'Leading/m': 24, 'Size/m': 18 } }, one = (typography, more = {}) => bare({ t: { ...text({ typography, ...more }), parent: 'root', order: 0, name: 'Fields' } });
    const draw = (typography, more, keys = lib) => drawnOffline(one(typography, more), keys, { families: ['Brand Sans'] }), of = (x) => x.at('Fields');
    const plain = await draw({ fontFamily: 'Brand Sans', fontSize: 16, fontWeight: 600, italic: true, lineHeight: '150%', variationSettings: { opsz: 14 } });
    // covers to-figma: css-font-variation
    ok('a typography held by its fields is drawn: its size, face, slant, line height and axes', !plain.missing.length && isDeepStrictEqual([of(plain).fontSize, of(plain).lineHeight, of(plain).fontName], [16, { unit: 'PERCENT', value: 150 }, { family: 'Brand Sans', style: 'semibold Italic', variationSettings: { opsz: 14 } }]), JSON.stringify([plain.missing, of(plain)]));
    const tokened = { fontFamily: { token: 'Font/heading' }, fontSize: 'Size/m', fontWeight: 700, lineHeight: { token: 'Leading/m' } };
    const bound = await draw(tokened), twice = await draw(tokened), t = of(bound), names = (x) => Object.keys(x.bound || {}).sort().join();
    ok('…a family, a size and a line height a token names are bound to their variables, over the face the token holds', !bound.missing.length && names(t) === 'fontFamily,fontSize,lineHeight' && /k-ff/.test(JSON.stringify(t.bound.fontFamily)) && isDeepStrictEqual([t.fontName, t.fontSize, t.lineHeight], [{ family: 'Brand Sans', style: 'bold' }, 18, { unit: 'PIXELS', value: 24 }]), JSON.stringify([bound.missing, t]));
    ok('…and drawn the same a second time', isDeepStrictEqual([bound.shape, bound.missing], [twice.shape, twice.missing]));
    const run = await draw('literal 14/20 semibold Brand Sans', { styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: tokened }] }), said = (of(run).calls || []);
    ok('…a run of a text too, on its own words alone', !run.missing.length && [/^setRangeFontName\(5, 10, .*Brand Sans.*bold/, /^setRangeFontSize\(5, 10, 18\)/, /^setRangeLineHeight\(5, 10, .*24/, /^setRangeBoundVariable\(5, 10, "fontFamily", .*k-ff/, /^setRangeBoundVariable\(5, 10, "lineHeight", .*k-lh/].every((re) => said.some((c) => re.test(c))) && !said.some((c) => /\(0, 5/.test(c)) && !of(run).bound, JSON.stringify([run.missing, said, of(run)]));
    const gone = await draw({ ...tokened, fontFamily: { token: 'Font/gone' }, fontSize: 16, lineHeight: 0 }, {}, { vars: {}, values: {} });
    ok('…a token the library lacks is named, no family guessed and the rest drawn', gone.missing.some((m) => /^Font\/gone\b/.test(m)) && !gone.missing.some((m) => /object Object/.test(m)) && !names(of(gone)) && of(gone).fontSize === 16 && isDeepStrictEqual(of(gone).lineHeight, { unit: 'AUTO' }) && !/Brand|gone/.test(JSON.stringify(of(gone).fontName || '')), JSON.stringify([gone.missing, of(gone)]));
    const goneRun = await draw('literal 14/20 semibold Brand Sans', { styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: { fontFamily: { token: 'Font/gone' }, fontSize: 16 } }] });
    ok('…nor on a run', goneRun.missing.some((m) => /^Font\/gone\b/.test(m)) && !goneRun.missing.some((m) => /object Object/.test(m)), JSON.stringify(goneRun.missing));
    const spaced = await draw({ ...tokened, fontSize: 16 }, { letterSpacing: 'Leading/m', paragraphSpacing: 'Leading/m' });
    ok('…and a spacing a token names is bound, never written as a number it is not', !spaced.missing.length && names(of(spaced)) === 'fontFamily,letterSpacing,lineHeight,paragraphSpacing' && of(spaced).letterSpacing === undefined, JSON.stringify([spaced.missing, of(spaced)]));
    // (an override inside an instance: its own values over a main of no text style, each set only where the instance holds otherwise: the shape lists what was written)
    const over = (typography, main = {}) => drawnOffline(bare({ i: { kind: 'instance', parent: 'root', order: 0, component: 'Dot', key: 'k-dot', name: 'Dot' }, 'i/w': { ...text({ typography }), parent: 'i', order: 0, name: 'Placed' } }), { ...lib, components: { Dot: 'k-dot' } },
      { families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot', layers: [{ type: 'TEXT', name: 'Placed', characters: 'Words here', fontName: { family: 'Brand Sans', style: 'regular' }, fontSize: 14, lineHeight: { unit: 'PIXELS', value: 20 }, ...main }] } } });
    const put = (x) => x.at('Placed'), face = (x) => [put(x).fontName, put(x).fontSize, put(x).lineHeight], sans = (style) => ({ family: 'Brand Sans', style }), px = (value) => ({ unit: 'PIXELS', value }), pct = { unit: 'PERCENT', value: 150 };
    const placed = [await over('literal 18/24 bold Brand Sans'), await over({ fontFamily: 'Brand Sans', fontSize: 14, fontWeight: 400, lineHeight: '150%' }), await over({ ...tokened, fontWeight: 600 }), await over('literal 14/21 regular Brand Sans', { lineHeight: pct })];
    ok('a placed text\'s own size, weight and line height are drawn over a main with no text style, a token\'s bound over them, and what its main holds already is left',
      isDeepStrictEqual(placed.map(face), [[sans('bold'), 18, px(24)], [undefined, undefined, pct], [sans('semibold'), 18, px(24)], [undefined, undefined, undefined]]) && names(put(placed[2])) === 'fontFamily,fontSize,lineHeight' && !placed.some((x) => x.missing.length), JSON.stringify(placed.map((x) => [x.missing, put(x)])));
    const unread = [await over('literal'), await over('literal 14/20 bold Gone Sans')];
    ok('…and values it cannot be drawn in are said, the text left as its main has it', unread[0].missing.some((m) => /^Placed \(literal: not drawn\)/.test(m)) && unread[1].missing.some((m) => /no face of Gone Sans/.test(m)) && unread.every((x) => face(x).every((v) => v === undefined)), JSON.stringify(unread.map((x) => [x.missing, face(x)])));
    // (a placed layer's shadow read from code: drawn where its component's is another)
    { const cast = { type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', offset: { x: 1, y: 2 }, radius: 6, spread: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, shade = { layers: [{ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, color: 'rgb(255 0 0)' }] };
      const worn = (kind, shadow, effects = []) => drawnOffline(bare({ i: { kind: 'instance', parent: 'root', order: 0, component: 'Dot', key: 'k-dot', name: 'Dot' }, 'i/w': { ...(kind === 'text' ? text({}) : { kind: 'container' }), ...(shadow && { shadow }), parent: 'i', order: 0, name: 'Placed' } }, { code: { from: 'code' } }), { ...lib, components: { Dot: 'k-dot' } },
        { families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot', layers: [{ type: kind === 'text' ? 'TEXT' : 'FRAME', name: 'Placed', effects, ...(kind === 'text' && { characters: 'Words here', fontName: { family: 'Brand Sans', style: 'semibold' }, fontSize: 14, lineHeight: { unit: 'PIXELS', value: 20 } }) }] } } });
      const drew = async (...x) => { const r = await worn(...x); return [r.at('Placed').effects, r.missing.filter((m) => /shadow/.test(m)).length]; }, all = [];
      for (const kind of ['text', 'box']) all.push(await drew(kind, shade), await drew(kind, shade, [{ ...cast, radius: 9 }]), await drew(kind, shade, [cast]), await drew(kind, null, [cast]));
      const put = [[cast], 0], left = [undefined, 0];
      ok('a placed layer\'s shadow read from code, a text\'s or a box\'s, that its component does not draw is drawn over it; one it draws already is not written again', isDeepStrictEqual(all, [put, put, left, left, put, put, left, left]), JSON.stringify(all)); }
    const p = plan(one(tokened)), w = needs(p, varNamer(['Font/heading', 'Size/m', 'Leading/m']));
    ok('…its variables are asked of the library, and no style is', isDeepStrictEqual([[...w.vars].sort(), w.styles], [['Font/heading', 'Leading/m', 'Size/m'], []]), JSON.stringify(w)); }
  // what the contract states and Figma cannot be given is said, never dropped
  const lacks = await drawnOffline(bare({
    p: { ...fx({ type: 'BACKGROUND_BLUR', blur: 4, blurType: 'PROGRESSIVE' }), parent: 'root', order: 0, name: 'Fades' }, j: { ...line({ join: 'mixed' }), parent: 'root', order: 1, name: 'Joins' },
    a: { ...box({ targetAspectRatio: { x: 1, y: 1 } }), parent: 'root', order: 2, name: 'Off' }, c: { ...row({ counterAxisAlignContent: 'SPACE_BETWEEN' }), parent: 'root', order: 3, name: 'Flat' },
    b: { ...fx({ type: 'LAYER_BLUR' }), parent: 'root', order: 4, name: 'Blurs' }, u: { ...fx(drop({ blur: 'Space/none' })), parent: 'root', order: 5, name: 'Unread' },
    t: { ...text({ openTypeFeatures: { SMCP: true, LIGA: false }, hyperlink: { type: 'NODE', value: '9:9' } }), parent: 'root', order: 6, name: 'Set' }, v: { ...box({ background: { type: 'VIDEO', scaleMode: 'FILL' }, annotations: [{ text: 'x', category: 'Nowhere' }] }), parent: 'root', order: 7, name: 'Plays' },
    g: { ...fx({ type: 'GLASS', blur: 6 }), parent: 'root', order: 8, name: 'Glazed' }, q: { ...fx({ type: 'NOISE', noiseType: 'DUOTONE', noiseSize: 1, density: 1, color: 'rgb(0 0 0)', blendMode: 'NORMAL' }), parent: 'root', order: 9, name: 'Grainy' },
    w: { ...autoGrid, parent: 'root', order: 10, name: 'Flows' }, z: { ...box({ cell }), parent: 'w', order: 0, name: 'First' }, m: { ...line({ strokeStyle: 'Line/none' }), parent: 'root', order: 11, name: 'Styled' },
    s: { ...fx({ type: 'SHADER' }), background: { type: 'SHADER' }, parent: 'root', order: 12, name: 'Shaded' } }), {}, { families: ['Brand Sans'] });
  // a shadow's spread, kept only on a rectangle, an ellipse or a filled frame that clips (figma-fact:inner-shadow-spread-contracts), is said on any other layer; so is clipping a text states
  { const at = (order, name, e, more = {}) => ({ ...e, ...more, parent: 'root', order, name }), wide = { shadow: { layers: [drop()] } }, fill = { background: '#ff0000' };
    const spreads = await drawnOffline(bare({ a: at(0, 'Unfilled', box({ ...wide, overflow: 'hidden' })), b: at(1, 'Unclipped', box({ ...wide, ...fill })), c: at(2, 'Holds', box({ ...wide, ...fill, overflow: 'hidden' })), d: at(3, 'Flat', box({ shadow: { layers: [drop({ spread: 0 })] } })), e: at(4, 'Words', text({ overflow: 'hidden' }), wide) }), {}, { families: ['Brand Sans'] });
    const said = spreads.missing.filter((m) => /spread|clipping/.test(m)).map((m) => m.split(' (')[0]).sort();
    ok('a shadow\'s spread Figma does not keep, on a layer with no fill, no clip or a text, is said, and a text\'s clipping; one it keeps is not', isDeepStrictEqual(said, ["Unclipped's shadow spread", "Unfilled's shadow spread", "Words's clipping", "Words's shadow spread"]), JSON.stringify(spreads.missing)); }
  // a screen drawn into its own frame: what Figma does not give of the frame's variables and modes is said, its binding and mode left
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs'), f = fakeFigma({ names: { 'k-new': 'Space/new', old: 'Space/old' }, types: { 'k-new': 'FLOAT', old: 'FLOAT' } }), into = f.figma.createFrame(), vars = f.figma.variables, byId = vars.getVariableByIdAsync, colById = vars.getVariableCollectionByIdAsync;
    into.layoutMode = 'HORIZONTAL'; into.itemSpacing = 8; into.setBoundVariable('itemSpacing', await byId('V:old')); into.explicitVariableModes = { 'C:gone': 'M:0' };
    vars.getVariableByIdAsync = async (id) => (id === 'V:k-new' ? null : byId(id)); vars.getVariableCollectionByIdAsync = async (id) => (id === 'C:gone' ? null : colById(id));
    const screen = bare({}); screen.anatomy.root.layout = { direction: 'row', gap: 'Space/new' };
    const r = await runOffline(pluginCode(screen, { vars: { 'Space/new': 'k-new' }, values: { 'Space/new': 12 } }, { screen: { into: into.id } }), f);
    ok('a screen\'s frame keeps the binding and the mode whose variable or collection Figma does not give, each said',
      !r.error && into.boundVariables.itemSpacing.id === 'V:old' && into.itemSpacing === 8 && !!(into.explicitVariableModes || {})['C:gone'] && ['the variable V:k-new', 'the collection C:gone'].every((x) => r.missing.some((y) => y.startsWith(x) && /Figma gave none/.test(y))), JSON.stringify([r.error, r.missing, into.boundVariables, into.itemSpacing, into.explicitVariableModes])); }
  // covers to-figma: opentype fill-video fill-shader shader-effect
  ok('…and one Figma cannot be given as stated is said by its layer', [/^Fades's .*progressive/, /^Joins's stroke join/, /^Off's aspect ratio/, /^Flat's .*does not wrap/, /^Blurs's .*not stated/, /^Unread's .*not known/, /^Set's OpenType features SMCP on, LIGA off/, /^Set's link/, /^Plays's video fill/, /^Plays's note category Nowhere/, /^Glazed's glass \(its lightIntensity/, /^Grainy's noise \(its secondaryColor/, /^First's cell in its grid \(its grid flows its layers: at 0, 0 for 0, 1\)/, /^colour style Line\/none/, /^Shaded's shader fill \(its shader is not stated: not painted\)/, /^Shaded's shader effect \(its shader is not stated: not drawn\)/].every((re) => lacks.missing.some((m) => re.test(m))), JSON.stringify(lacks.missing));
  // what no field of Figma holds is said with its part, field and value, never dropped: one a feature gives no Figma field
  // (capabilities.json), at any place in the part, one only CSS is written from, and one that is no field of the contract
  { const says = (e) => plan(bare({ a: { kind: 'container', parent: 'root', order: 0, ...e } })).unheld;
    const each = [[{ cursor: 'pointer' }, /^a's cursor \(pointer\): Figma has no field for it \(css-cursor\), not drawn$/], [{ kind: 'text', writingMode: 'vertical-rl' }, /^a's writingMode \(vertical-rl\): Figma has no field for it/], [{ flexShrink: 0 }, /^a's flexShrink \(0\): Figma has no field for it/],
      [{ margin: { start: 'auto' } }, /^a's margin \(\{"start":"auto"\}\): Figma has no field/], [{ filter: 'grayscale(1)' }, /^a's filter \(/], [{ transition: 'opacity 1s' }, /^a's transition \(/], [{ animation: 'x 1s' }, /^a's animation \(/], [{ cornerShape: 'bevel' }, /^a's cornerShape \(bevel\)/],
      [{ border: { color: { top: '#ff0000' }, width: 1, borderStyle: 'double' } }, /^a's border\.borderStyle \(double\)/, /^a's border\.color\.top \(#ff0000\)/], [{ layout: { direction: 'grid', grid: { gridTemplateAreas: '"x"' } } }, /^a's layout\.grid\.gridTemplateAreas \("x"\)/],
      [{ positionAnchor: '--menu' }, /^a's positionAnchor \(--menu\): only CSS/], [{ zIndex: 3 }, /^a's zIndex \(3\): .*firstOnTop/], [{ notAField: 'x' }, /^a's notAField \(x\): no field of the contract/]];
    for (const [e, ...res] of each) ok(`${Object.keys(e).pop()} on a part is said as Figma cannot hold it`, says(e).length === res.length && res.every((re) => says(e).some((x) => re.test(x))), JSON.stringify(says(e)));
    // (at any depth, and by a name the drawing's code reads off an error it caught, never off a part)
    const deep = [[{ kind: 'text', padding: { top: 4 } }, /^a's padding\.top \(4\): a Figma text has no padding, not drawn$/], [{ layout: { direction: 'row' }, padding: { top: 4 } }, /^a's padding\.top \(4\): its layout's padding is the one drawn/], [{ layout: { padding: { left: 2 } } }, /^a's layout\.padding\.left \(2\): no field of the contract/],
      [{ layout: { direction: 'grid', grid: { rowSizes: [{ type: 'FIXED', value: 3, least: 1 }] } } }, /^a's layout\.grid\.rowSizes\.least \(1\)/], [{ background: { type: 'GRADIENT_LINEAR', stops: [{ color: '#ff0000', position: 0, hint: 1 }] } }, /^a's background\.stops\.hint \(1\)/],
      [{ shadow: { layers: [{ type: 'DROP_SHADOW', hue: 3 }] } }, /^a's shadow\.layers\.hue \(3\)/], [{ typography: { fontSize: 12, stretch: 2 } }, /^a's typography\.stretch \(2\)/], [{ message: 'x' }, /^a's message \(x\): no field of the contract/], [{ busy: true }, /^a's busy \(true\)/], [{ refused: true }, /^a's refused \(true\)/]];
    for (const [e, re] of deep) ok(`${re.source.slice(5).split(' ')[0].replace(/\\/g, '')} is said as Figma cannot hold it`, says(e).length === 1 && re.test(says(e)[0]), JSON.stringify(says(e)));
    // (a run of a text, a reaction and the collection a mode is set on, each by the fields its own reading and Figma's typings name)
    const inside = [[{ styledTextSegments: [{ start: 0, end: 2, wobble: 3 }] }, 'styledTextSegments.wobble (3)'], [{ styledTextSegments: [{ start: 0, end: 2, typography: { fontSize: 2, stretch: 1 } }] }, 'styledTextSegments.typography.stretch (1)'], [{ reactions: [{ odd: 1, actions: [] }] }, 'reactions.odd (1)'], [{ reactions: [{ trigger: { type: 'ON_CLICK', zone: 1 }, actions: [] }] }, 'reactions.trigger.zone (1)'],
      [{ reactions: [{ actions: [{ type: 'NODE', wobble: 1 }] }] }, 'reactions.actions.wobble (1)'], [{ reactions: [{ actions: [{ type: 'NODE', destination: { layer: 'x', page: 1 } }] }] }, 'reactions.actions.destination.page (1)'], [{ reactions: [{ actions: [{ type: 'NODE', transition: { type: 'DISSOLVE', bounce: 1 } }] }] }, 'reactions.actions.transition.bounce (1)'], [{ modes: { mine: 'x' }, modeIn: { other: 'y' } }, 'modeIn.other (y)']];
    for (const [e, want] of inside) ok(`${want.split(' ')[0]} is said as Figma cannot hold it`, says(e).length === 1 && says(e)[0].startsWith(`a's ${want}: `), JSON.stringify(says(e)));
    ok('…and what a run and a reaction do hold says nothing', !says({ styledTextSegments: [{ start: 0, end: 2, paragraphSpacing: 3, listSpacing: 2, hyperlink: { type: 'URL', value: 'x' } }], reactions: [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 3 }, actions: [{ type: 'NODE', navigation: 'NAVIGATE', destination: { component: 'k', variant: 'A=b' }, transition: { type: 'DISSOLVE', duration: 1, easing: { type: 'EASE_OUT' } } }] }] }).length);
    const held = [{ padding: { top: 4 } }, { layout: { direction: 'grid', grid: { rowSizes: [{ type: 'FIXED', value: 3 }], columnSizes: [{ type: 'FIXED', value: 3 }] } } }, { typography: { fontSize: 12, variationSettings: { opsz: 20, GRAD: 1 } } }, { modes: { mine: 'x' }, modeIn: { mine: 'x' } }, { kind: 'text', color: { type: 'GRADIENT_LINEAR', opacity: 1, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ color: '#ff0000', position: 0 }] } }];
    ok('…and a frame\'s own padding, a row\'s size, any axis of a font, any mode and a text\'s gradient are held, nothing said', held.every((e) => !says(e).length), JSON.stringify(held.map(says)));
    ok('a part stating only what Figma holds says nothing', !says({ background: '#ff0000', opacity: 0.5, width: 10, asset: 'x', fallback: 'x', border: { color: '#ff0000', width: 1 } }).length, JSON.stringify(says({ asset: 'x', fallback: 'x' })));
    const by = bare({ a: { kind: 'container', parent: 'root', order: 0, cursor: 'pointer' } }, { props: { state: { type: 'enum', values: ['rest', 'off'], default: 'rest', figma: 'State' }, size: { type: 'enum', values: ['s', 'm'], default: 's', figma: 'Size' } }, variants: [{ when: { state: 'off' }, set: { 'a.cursor': 'default' } }] });
    ok('…each value once, however many variants state it', plan(by).unheld.length === 2 && ['pointer', 'default'].every((v) => plan(by).unheld.some((x) => x.includes(`(${v})`))), JSON.stringify(plan(by).unheld)); }
  // REST names no trim on a text, so its silence is Figma's NONE only where the drawing writes none
  ok('a drawing that trims a text is not read by REST with none', writesNoTextFace(plan(bare({ a: { ...text({ leadingTrim: 'CAP_HEIGHT' }), parent: 'root', order: 0 } }))) === false && writesNoTextFace(plan(bare({ a: { ...text({}), parent: 'root', order: 0 } }))) === true);
  // what names another layer: a pattern's source and a reaction's destination, by component key, by variant or by the names
  // of the layers above it, each written once every layer is drawn; what is not found is said and left out
  const tile = (source, more = {}) => ({ type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', ...(source && { source }), ...more });
  const part = (order, name, more, parent = 'root') => ({ ...box(more), parent, order, name });
  const node = (destination, more = {}) => ({ type: 'NODE', navigation: 'NAVIGATE', transition: { type: 'DISSOLVE', duration: 0.3, easing: { type: 'EASE_OUT' } }, resetVideoPosition: false, ...(destination !== undefined && { destination }), ...more });
  const click = (...actions) => ({ trigger: { type: 'ON_CLICK' }, actions });
  const linked = async (anatomy, { keys = {}, fake = {}, extra = {} } = {}) => { const { nodes, figma, ...f } = fakeFigma({ families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot' }, 'k-tiles': { name: 'Tiles', variants: { 'State=Off': 'k-off', 'State=On': 'k-on' } } }, ...fake });
    const d = await runOffline(pluginCode(bare(anatomy, extra), keys), { nodes, figma, ...f }); if (d.error) throw new Error(d.error);
    const all = figma.root.children.flatMap((p) => p.findAll()), at = (name) => all.find((x) => x.name === name && !x.removed), to = (id) => { const x = f.byId.get(id); return x && (x.key || x.name); };
    return { ...d, at, to, figma }; };
  const patterned = { a: part(0, 'ByKey', { background: tile({ component: 'k-dot' }, { opacity: 0.5 }) }), b: part(1, 'ByVariant', { background: ['rgb(255 0 0)', tile({ component: 'k-tiles', variant: 'State=On' })] }), c: part(2, 'ByLayer', { background: tile({ layer: 'Tiles > Dot#2' }) }),
    d: part(3, 'Edge', { border: { color: tile({ layer: 'Tiles' }), width: 1 } }), t: { ...text({ color: tile({ component: 'k-dot' }) }), parent: 'root', order: 4, name: 'Words' }, x: part(5, 'Tiles', { layout: { direction: 'row', align: 'start', crossAlign: 'start' } }), y: part(0, 'Dot', {}, 'x'), z: part(1, 'Dot', { radius: 3 }, 'x'),
    n: part(6, 'NoLayer', { background: tile({ layer: 'Tiles > Gone' }) }), o: part(7, 'NoVariant', { background: tile({ component: 'k-tiles', variant: 'State=Half' }) }), u: part(8, 'Unstated', { background: tile(null) }) };
  const pat = await linked(patterned), from = (name, field = 'fills', i = 0) => pat.to((pat.at(name)[field][i] || {}).sourceNodeId);
  // covers to-figma: fill-pattern
  ok('a pattern repeats the layer its source names, by key, by variant or by the layers above it, under its other paints; one not found or not stated is said',
    from('ByKey') === 'k-dot' && isDeepStrictEqual({ ...pat.at('ByKey').fills[0], sourceNodeId: 0 }, { ...tile(null), opacity: 0.5, sourceNodeId: 0 }) && from('ByVariant', 'fills', 1) === 'k-on' && isDeepStrictEqual(pat.at('ByVariant').fills[0], solid(1, 0, 0)) && pat.at('ByLayer').fills[0].sourceNodeId === pat.at('Tiles').children[1].id && from('Edge', 'strokes') === 'Tiles' && from('Words') === 'k-dot'
    && ['NoLayer', 'NoVariant', 'Unstated'].every((x) => !pat.at(x).fills.length) && isDeepStrictEqual(pat.missing.map((m) => m.split(' ')[0]), ["NoLayer's", "NoVariant's", "Unstated's"]), JSON.stringify([pat.missing, ['ByKey', 'ByVariant', 'ByLayer', 'Words'].map((x) => pat.at(x).fills), pat.at('Edge').strokes]));
  { const twin = await linked({ c: part(0, 'ByTwin', { background: tile({ layer: 'Row#2 > Dot' }) }), x: part(1, 'Row', {}), y: part(0, 'Dot', {}, 'x'), z: part(2, 'Row', {}), w: part(0, 'Dot', {}, 'z') });
    ok('a layer inside the second of two of one name is found by the path the walk gives it', (twin.at('ByTwin').fills[0] || {}).sourceNodeId === twin.figma.root.children.flatMap((p) => p.findAll((n) => n.name === 'Row'))[1].children[0].id, JSON.stringify([twin.missing, twin.at('ByTwin').fills])); }
  const reacting = { a: part(0, 'Goes', { reactions: [click(node({ component: 'k-tiles', variant: 'State=On' }), node({ layer: 'Panel' }, { navigation: 'SCROLL_TO' })), { trigger: { type: 'ON_HOVER' }, actions: [{ type: 'BACK' }, node(null)] }] }),
    b: part(1, 'Sets', { reactions: [click({ type: 'SET_VARIABLE', variable: 'Show/part', variableValue: { type: 'VARIABLE_ALIAS', resolvedType: 'BOOLEAN', value: { type: 'VARIABLE_ALIAS', variable: 'Show/part' } } }, { type: 'SET_VARIABLE_MODE', collection: 'Themes', mode: 'Dark' })] }), p: part(2, 'Panel', {}),
    c: part(3, 'Lost', { reactions: [click(node({ layer: 'Gone' })), click(node()), click({ type: 'BACK' })] }), d: part(4, 'Unset', { reactions: [click({ type: 'SET_VARIABLE', variable: 'Show/none', variableValue: { type: 'BOOLEAN', resolvedType: 'BOOLEAN', value: true } }), click({ type: 'SET_VARIABLE_MODE', collection: 'Themes', mode: 'Dim' })] }) };
  const re = await linked(reacting, { keys: byTable({ 'Show/part': 'k-show' }), fake: { names: { 'k-show': 'Show/part' }, collections: [{ id: 'C:7', name: 'Themes', modes: [{ modeId: '7:0', name: 'Light' }, { modeId: '7:1', name: 'Dark' }] }] } });
  const did = (name) => (re.at(name).reactions || []).map((x) => x.actions);
  // covers to-figma: reactions
  ok('a reaction goes to the layer, variable and mode it names, by its id; one that names what is not found, or nothing, is said and left out',
    isDeepStrictEqual((did('Goes')[0] || []).map((a) => [re.to(a.destinationId), a.navigation, a.destination]), [['k-on', 'NAVIGATE', undefined], ['Panel', 'SCROLL_TO', undefined]]) && isDeepStrictEqual(did('Goes')[1] || [], [{ type: 'BACK' }, (({ destination, ...r }) => ({ ...r, destinationId: null }))(node(null))])
    && isDeepStrictEqual(did('Sets'), [[{ type: 'SET_VARIABLE', variableId: 'V:k-show', variableValue: { type: 'VARIABLE_ALIAS', resolvedType: 'BOOLEAN', value: { type: 'VARIABLE_ALIAS', id: 'V:k-show' } } }, { type: 'SET_VARIABLE_MODE', variableCollectionId: 'C:7', variableModeId: '7:1' }]])
    && isDeepStrictEqual(did('Lost'), [[{ type: 'BACK' }]]) && !did('Unset').length && [/^Lost's on_click reaction \(no layer .*Gone/, /^Lost's on_click reaction \(where it goes is not stated/, /^Unset's .*Show\/none/, /^Unset's .*no one mode Dim/].every((x) => re.missing.some((m) => x.test(m))) && re.missing.length === 5, JSON.stringify([re.missing, did('Goes'), did('Sets'), did('Lost'), did('Unset')]));
  // the children that stay as a frame scrolls: the last ones, counted
  const spot = (y) => ({ absolute: { x: 0, y, end: 0, bottom: 0 }, constraints: { horizontal: 'min', vertical: 'min' } }), scrolls = (order, name, more) => part(order, name, { width: 100, height: 100, overflowDirection: 'VERTICAL', ...more });
  const stay = await linked({ a: scrolls(0, 'Last'), a0: part(0, 'A0', spot(0), 'a'), a1: part(1, 'A1', { ...spot(20), position: 'fixed' }, 'a'), a2: part(2, 'A2', { ...spot(40), position: 'fixed' }, 'a'),
    b: scrolls(1, 'First'), b0: part(0, 'B0', { ...spot(0), position: 'fixed' }, 'b'), b1: part(1, 'B1', spot(20), 'b'), c: scrolls(2, 'Flow', { layout: { direction: 'column', align: 'start', crossAlign: 'start' } }), c0: part(0, 'C0', {}, 'c'), c1: part(1, 'C1', { position: 'fixed' }, 'c'),
    d: scrolls(3, 'Stick'), d0: part(0, 'D0', { ...spot(0), position: 'sticky' }, 'd') });
  // covers to-figma: css-fixed css-sticky
  ok('the last children of a frame that are fixed are counted; ones not the last, in an auto layout, or sticky are said, their order kept',
    stay.at('Last').numberOfFixedChildren === 2 && ['First', 'Flow', 'Stick'].every((x) => stay.at(x).numberOfFixedChildren === 0) && isDeepStrictEqual(stay.at('First').children.map((x) => x.name), ['B0', 'B1']) && isDeepStrictEqual(stay.missing.map((m) => m.slice(0, 2)), ['B0', 'C1', 'D0']) && /^D0 \(it sticks as its parent scrolls: the plugin API writes no such behaviour\)$/.test(stay.missing[2]), JSON.stringify([stay.missing, ['Last', 'First', 'Flow', 'Stick'].map((x) => stay.at(x).numberOfFixedChildren)]));
  // a contract drawn onto the set it was drawn as writes nothing, and the set's layers are the ones they were; a pattern
  // repeats the library's layer, never the drawing's, which is removed (a source later in the tree, and a layer new to the set)
  { const { fakeFigma, runOffline, drawnShape } = await import('./offline-figma.mjs');
    const at = (x, y) => ({ absolute: { x, y } }), names = { Ink: 'k-ink', 'Size/s': 'k-s', 'Lead/s': 'k-l' };
    const c = bare({ words: { ...text({ ...at(10, 30), width: 80, height: 20 }), parent: 'root', order: 0, name: 'Placed' },
      styled: { ...text({ ...at(10, 60), styledTextSegments: [{ start: 0, end: 5, textDecoration: 'underline', color: 'rgb(255 0 0)' }, { start: 5, end: 10, typography: 'literal 18/24 semibold Brand Sans', letterSpacing: '10%' }] }), parent: 'root', order: 1, name: 'Styled' },
      bound: { ...text({ ...at(10, 90), color: 'Ink', typography: { fontFamily: 'Brand Sans', fontSize: 'Size/s', lineHeight: 'Lead/s', fontWeight: 600 } }), parent: 'root', order: 2, name: 'Bound' },
      tile: part(3, 'Tile', { ...at(100, 60), background: { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', source: { layer: 'Fx' } } }),
      fx: part(4, 'Fx', { ...at(100, 0), shadow: { layers: [{ type: 'DROP_SHADOW', blendMode: 'NORMAL', color: 'rgb(0 0 0 / 0.2)', x: 0, y: 2, blur: 4, spread: 0 }, { type: 'LAYER_BLUR', blur: 3 }] } }),
      grad: part(5, 'Grad', { ...at(100, 30), background: { type: 'GRADIENT_LINEAR', stops: [{ color: '#ff0000', position: 0 }, { color: 'Ink', position: 1 }], transform: [[1, 0, 0], [0, 1, 0]] } }),
      hid: part(6, 'Hid', { ...at(100, 90), background: '#ff0000', hiddenFills: [{ at: 0, paint: '#0000ff' }] }),
      pin: part(7, 'Pin', { ...at(0, 0), position: 'fixed', background: '#00ff00' }) },
      { props: { state: { type: 'enum', values: ['rest', 'on'], default: 'rest', figma: 'State' } }, variants: [{ when: { state: 'on' }, set: { 'grad.opacity': 0.5 } }] });
    delete c.anatomy.root.layout; Object.assign(c.anatomy.root, { overflow: 'hidden', overflowDirection: 'VERTICAL' });
    const keys = byTable(names, { textVars: true, values: { Ink: '#111111', 'Size/s': 14, 'Lead/s': 20 } }), fake = fakeFigma({ families: ['Brand Sans'] }), first = await runOffline(pluginCode(c, keys), fake), set = fake.byId.get(first.set);
    const all = (n) => [n, ...(n.children || []).flatMap(all)], by = (name) => all(set).filter((n) => n.name === name), sources = () => by('Tile').map((n) => n.fills[0] && n.fills[0].sourceNodeId), read = () => JSON.stringify([all(set).map((n) => n.id), drawnShape(set, fake.varNames)]);
    const update = async () => { const was = globalThis.figma; globalThis.figma = fake.figma; fake.figma.saveVersionHistoryAsync = async () => ({ id: '1' }); fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', '');
      try { return await new (async () => {}).constructor(pluginCode(c, keys, { before: PATCH_BEFORE(first.set), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
    const was = read(), res = await update(), pinned = by('Pin')[0].parent;
    ok('the same contract drawn onto its own set writes nothing, every layer and value the one it was', !first.error && by('Fx')[0].effects.length === 2 && by('Hid')[0].fills.length === 2 && pinned.numberOfFixedChildren === 1 && !!by('Bound')[0].boundVariables.fontSize && res.changed && res.changed.layers === 0 && res.changed.kept === 2 && !res.missing.length && read() === was, JSON.stringify([first, res, sources()]).slice(0, 1500));
    by('Tile')[0].remove(); const back = await update();
    ok('…a pattern\'s layer new to the set repeats the library\'s layer beside it, not the removed drawing\'s', back.changed && isDeepStrictEqual(sources(), by('Fx').map((n) => n.id)), JSON.stringify([back, sources(), by('Fx').map((n) => n.id)])); }
  // a changed contract drawn into the set that exists: field by field, what the patch leaves is what a fresh draw of the
  // second contract makes, and patching again writes nothing. The stand-in only notes a write to a part of a text, a cell,
  // a mode let go and a vector's points, so `kept` holds those as Figma does, over the stand-in's own figma
  { const { fakeFigma, drawnShape } = await import('./offline-figma.mjs'), NODES = createRequire(import.meta.url)('./figma-nodes.json');
    const setters = { TextStyleIdAsync: 'textStyleId', FontName: 'fontName', FontSize: 'fontSize', LineHeight: 'lineHeight', LetterSpacing: 'letterSpacing', TextCase: 'textCase', TextDecoration: 'textDecoration', ParagraphSpacing: 'paragraphSpacing', ParagraphIndent: 'paragraphIndent', ListSpacing: 'listSpacing', Hyperlink: 'hyperlink', Fills: 'fills', FillStyleIdAsync: 'fillStyleId' };
    const kept = (fake) => {
      const over = new WeakMap(), out = new WeakMap(), raw = new WeakMap(), isNode = (x) => !!x && typeof x === 'object' && typeof x.type === 'string' && typeof x.id === 'string' && !!x.__written;
      const own = (n) => { if (!over.has(n)) over.set(n, { runs: {}, bound: null, modes: {} }); return over.get(n); }, plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
      const give = (v) => (v && typeof v.then === 'function' ? v.then(give) : Array.isArray(v) ? v.map(give) : isNode(v) ? wrap(v) : v);
      const take = (v) => (raw.has(v) ? raw.get(v) : Array.isArray(v) ? v.map(take) : typeof v === 'function' ? (...a) => take(v(...a.map(give))) : v);
      const whole = (n, f) => plain(f === 'boundVariables' ? n.boundVariables || {} : n[f]);
      const cut = (n, fields) => { const o = own(n), chars = [...String(n.characters)].map((_, i) => Object.fromEntries(fields.map((f) => [f, f === 'boundVariables' ? { ...whole(n, f), ...((o.bound || [])[i] || {}) } : o.runs[f] ? o.runs[f][i] : whole(n, f)])));
        return chars.reduce((segs, c, i) => { const last = segs[segs.length - 1]; if (last && isDeepStrictEqual(last.c, c)) last.end = i + 1; else segs.push({ start: i, end: i + 1, c }); return segs; }, []).map(({ c, ...s }) => ({ ...s, ...c })); };
      const full = (grid, but) => (r, k) => grid.children.some((x) => x !== but && x.layoutPositioning !== 'ABSOLUTE' && x.gridRowAnchorIndex <= r && r < x.gridRowAnchorIndex + (x.gridRowSpan || 1) && x.gridColumnAnchorIndex <= k && k < x.gridColumnAnchorIndex + (x.gridColumnSpan || 1));
      const land = (n, c) => { if (n.layoutMode !== 'GRID' || n.gridItemsPositioning === 'ROW_AUTO_FLOW') return; const taken = full(n, c); for (let r = 0; r < n.gridRowCount; r++) for (let k = 0; k < n.gridColumnCount; k++) if (!taken(r, k)) { c.__set('gridRowAnchorIndex', r); c.__set('gridColumnAnchorIndex', k); return; } n.__set('gridRowCount', n.gridRowCount + 1); land(n, c); };
      // what Figma does with a grid and a text's decoration, each as its probe found it: a HUG track reads 1 and written with
      // it is FIXED (figma-fact:grid-hug-track-written-with-no-value); a cell takes one layer, a cut moves its layers to
      // free cells, a full grid adds a row (figma-fact:grid-cut-track-moves-its-layers); a decoration's details are there
      // only on a decorated text (figma-fact:decoration-details-need-a-decoration)
      const track = (x) => (x.type === 'HUG' ? ('value' in x ? { ...x, type: 'FIXED' } : { ...x, value: 1 }) : x.type === 'FLEX' ? { value: 1, ...x } : x);
      const fits = (g, n, r, c, h, w) => { const taken = full(g, n); return r + h <= g.gridRowCount && c + w <= g.gridColumnCount && [...Array(h)].every((_, i) => [...Array(w)].every((__, j) => !taken(r + i, c + j))); };
      const cutTo = (g, axis, v) => { const at = `grid${axis}AnchorIndex`, span = `grid${axis}Span`, out = g.children.filter((c) => c.layoutPositioning !== 'ABSOLUTE' && c[at] + (c[span] || 1) > v), was = out.map((c) => [c[at], c[span], c.gridRowAnchorIndex, c.gridColumnAnchorIndex]), rows = g.gridRowCount;
        g[`grid${axis}Count`] = v; for (const c of out) { c.__set(span, 1); if (c[at] >= v) { c.__set('gridRowAnchorIndex', -9); land(g, c); } }
        if (axis === 'Row' && g.gridRowCount > v) { g.gridRowCount = rows; out.forEach((c, i) => { c.__set(span, was[i][1]); c.__set('gridRowAnchorIndex', was[i][2]); c.__set('gridColumnAnchorIndex', was[i][3]); }); throw new Error('in set_gridRowCount: Cannot delete occupied row'); } };
      const DETAILS = { textDecorationStyle: 'SOLID', textDecorationOffset: { unit: 'AUTO' }, textDecorationThickness: { unit: 'AUTO' }, textDecorationColor: { value: 'AUTO' }, textDecorationSkipInk: true };
      const decorated = (n) => { const o = own(n); return (o.runs.textDecoration || [n.textDecoration]).some((x) => x && x !== 'NONE'); };
      const calls = (n, k) => { const o = own(n), run = /^setRange(\w+)$/.exec(k);
        if (run && setters[run[1]]) return (i, j, v) => { const f = setters[run[1]], len = n.characters.length; if (!(i >= 0 && i < j && j <= len)) throw new Error(`in ${k}: ${i}-${j} of ${len}`); o.runs[f] = [...Array(len)].map((_, c) => (c >= i && c < j ? plain(v) : o.runs[f] ? o.runs[f][c] : whole(n, f))); };
        if (k === 'setRangeBoundVariable') return (i, j, f, v) => { o.bound = [...String(n.characters)].map((_, c) => { const b = { ...((o.bound || [])[c] || {}) }; if (c >= i && c < j) { if (v) b[f] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete b[f]; } return b; }); };
        if (k === 'getStyledTextSegments') return (fields) => (fields.every((f) => f === 'listOptions') ? n[k](fields) : cut(n, fields));
        if (k === 'setGridChildPosition') return (r, c) => { const g = n.parent; if (g.gridItemsPositioning === 'ROW_AUTO_FLOW') throw new Error(`in ${k}: the grid flows`); if (r >= g.gridRowCount || c >= g.gridColumnCount || full(g, n)(r, c)) throw new Error(`in ${k}: no free cell ${r}, ${c}`); n.__set('gridRowAnchorIndex', r); n.__set('gridColumnAnchorIndex', c); };
        if (k === 'setReactionsAsync') return async (rs) => { for (const a of rs.flatMap((x) => x.actions || [])) { const to = a.type === 'NODE' && a.navigation === 'NAVIGATE' && fake.byId.get(a.destinationId); if (to && to.parent && to.parent.type !== 'PAGE') throw new Error(`in ${k}: a NAVIGATE goes to a top-level frame`); } return n[k](take(rs)); }; // (figma-fact:navigate-goes-to-top-level-only)
        if (k === 'setExplicitVariableModeForCollection') return (col, m) => { n[k](col, m); o.modes[col.id] = m; };
        if (k === 'clearExplicitVariableModeForCollection') return (col) => { delete o.modes[col.id]; };
        if (/^set(BoundVariable|FillsAsync)$/.test(k) && (n.__refuses || []).includes(k)) return () => { throw new Error(`in ${k}: refused`); };
        if (k === 'setVectorNetworkAsync') return async (v) => { if ((n.__refuses || []).includes('vectorNetwork')) throw new Error(`in ${k}: refused`); o.network = plain(v); };
        if (k === 'rescale') return (r) => { n[k](r); o.scale = (o.scale || 1) * r; };
        if (k === 'appendChild' || k === 'insertChild') return (...a) => { const c = take(a[a.length - 1]), was = c.parent; n[k](...a.map(take)); if (was !== n) land(n, c); };
        return null; };
      const wrap = (n) => { if (out.has(n)) return out.get(n);
        const p = new Proxy(n, { has: (t, k) => k in t, get(t, k) { const o = own(t);
          if (o.runs[k]) return o.runs[k].every((v) => isDeepStrictEqual(v, o.runs[k][0])) ? o.runs[k][0] : fake.figma.mixed;
          if (k === 'boundVariables' && o.bound) { const b = { ...t.boundVariables }; for (const c of o.bound) for (const [f, v] of Object.entries(c)) b[f] = [...(Array.isArray(b[f]) ? b[f] : []), v]; return b; }
          if (k === 'explicitVariableModes') return { ...o.modes };
          if (k === 'vectorNetwork' && o.network) return o.network; if (k === 'scaleFactor' && t.type === 'INSTANCE') return o.scale || 1;
          if (k in DETAILS && t.type === 'TEXT') return !decorated(t) ? null : t[k] === undefined || t[k] === null ? DETAILS[k] : t[k];
          const v = t[k]; if (typeof v === 'function') return calls(t, k) || ((...a) => give(v.apply(t, a.map(take)))); return give(v); },
        set(t, k, v) { const o = own(t); if (k === 'characters') { o.runs = {}; o.bound = null; } delete o.runs[k]; if (k === 'vectorPaths') delete o.network;
          if (k in DETAILS && k !== 'textDecorationSkipInk' && !decorated(t)) throw new Error(`in set_${k}: Cannot set it on a non-underlined text range`);
          if (/^grid(Row|Column)Sizes$/.test(k)) v = v.map(track);
          const span = /^grid(Row|Column)Span$/.exec(k), count = /^grid(Row|Column)Count$/.exec(k), g = t.parent;
          if (span && g && g.layoutMode === 'GRID' && g.gridItemsPositioning !== 'ROW_AUTO_FLOW' && !fits(g, t, t.gridRowAnchorIndex, t.gridColumnAnchorIndex, span[1] === 'Row' ? v : t.gridRowSpan || 1, span[1] === 'Row' ? t.gridColumnSpan || 1 : v)) throw new Error(`in set_${k}: the cells are taken, or not there`);
          if (count && t.gridAutoTracks === 'ROWS' && count[1] === 'Row') throw new Error(`in set_${k}: the grid adds its own rows`);
          if (count && v < t[k]) { cutTo(t, count[1], v); return true; }
          t[k] = take(v); return true; } });
        out.set(n, p); raw.set(p, n); return p; };
      const figma = new Proxy(fake.figma, { get(t, k) { const v = t[k]; return typeof v === 'function' ? (...a) => give(v.apply(t, a.map(take))) : give(v); }, set(t, k, v) { t[k] = take(v); return true; } });
      return { figma, own, cut, wrap };
    };
    const FACES = Object.values(setters), themes = [{ id: 'C:7', name: 'Themes', variables: ['k-themes'], modes: [{ modeId: '7:0', name: 'Light' }, { modeId: '7:1', name: 'Dark' }] }];
    const TYPE = { 'Size/s': 'k-s', 'Font/f': 'k-f', 'Weight/w': 'k-w', 'Line/l': 'k-l', 'Track/t': 'k-t', 'Para/p': 'k-p', 'Indent/i': 'k-i' };
    const keys = byTable({ Ink: 'k-ink', ...TYPE }, { textVars: true, variants: { Dot: { Dot: 'k-dot' } }, values: { Ink: '#111111', 'Size/s': 14, 'Font/f': 'Brand Sans', 'Weight/w': 600, 'Line/l': 20, 'Track/t': 1, 'Para/p': 6, 'Indent/i': 4 }, modes: { theme: [{ collection: 'Themes', key: 'k-themes', names: { light: 'Light', dark: 'Dark' } }] } });
    const file = () => { const fake = fakeFigma({ families: ['Brand Sans'], names: { 'k-ink': 'Ink', ...Object.fromEntries(Object.entries(TYPE).map(([n, k]) => [k, n])) }, collections: themes, known: { 'k-dot': { name: 'Dot' } } }), k = kept(fake); let set = null;
      const run = async (c, onto) => { const { scale, ...of } = c, held = scale ? { ...keys, records: { '': { root: { id: '1:1' }, i: { id: '1:9', scaleFactor: scale } } } } : keys; c = of; const was = globalThis.figma; globalThis.figma = k.figma; fake.figma.saveVersionHistoryAsync = async () => ({ id: '1' }); fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', onto ? '' : '1');
        try { const res = await new (async () => {}).constructor(onto ? pluginCode(c, held, { before: PATCH_BEFORE(set), after: PATCH_AFTER, failed: PATCH_FAILED }) : `const __token = 1;\n${pluginCode(c, held)}`)(); if (!onto) set = res.set; return res; }
        finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
      // the set as it stands: every property, and what `kept` holds, each layer named by its place, never its id
      const read = () => { const top = fake.byId.get(set), ids = new Map(), all = (n, at) => { ids.set(n.id, at); return [n, ...(n.children || []).flatMap((c, i) => all(c, `${at}/${i} ${c.name}`))]; }, nodes = all(top, 'set');
        const named = (v) => JSON.parse(JSON.stringify(v), (key, x) => (key === 'calls' || key === 'cornerRadius' && x === undefined || (key === 'targetAspectRatio' && x === null) ? undefined : typeof x === 'string' && ids.has(x) ? ids.get(x) : x));
        // (a text's own faces are read by run, where one never written and one written back to what it was read the same; its modes as `kept` holds them, the stand-in noting one set and never one let go; an instance's size as it stands, not whether it was written)
        const shape = Object.fromEntries(Object.entries(drawnShape(top, fake.varNames)).map(([at, x]) => [at, Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'modes' && !(x.type === 'TEXT' && FACES.includes(k)) && !(x.type === 'INSTANCE' && /^(width|height)$/.test(k))))]));
        return named({ shape, own: nodes.map((n) => { const o = k.own(n); return { at: ids.get(n.id), modes: o.modes, scale: o.scale || 1, size: n.type === 'INSTANCE' ? [n.width, n.height] : undefined, network: n.type === 'VECTOR' ? k.wrap(n).vectorNetwork : undefined, cell: n.parent && n.parent.layoutMode === 'GRID' ? [n.gridRowAnchorIndex, n.gridColumnAnchorIndex] : undefined, runs: n.type === 'TEXT' ? k.cut(n, [...FACES, 'boundVariables']) : undefined }; }) }); };
      return { run, read, layer: (name) => fake.byId.get(set).findOne((n) => n.name === name) }; };
    const at = { absolute: { x: 10, y: 10 } }, words = (...some) => { const styledTextSegments = some.flatMap((r) => [...(r.start ? [{ start: 0, end: r.start }] : []), r, { start: r.end, end: 10 }]); return { a: { ...text({ ...at, width: 80, height: 20, ...(styledTextSegments.length && { styledTextSegments }) }), parent: 'root', order: 0, name: 'Words' } }; }, whole = (more) => ({ a: { ...words().a, ...more } });
    const one = (more) => ({ a: part(0, 'One', { ...at, ...more }), b: part(1, 'Two', { absolute: { x: 60, y: 10 } }) }), cell = (row, column, more) => ({ row, column, rowSpan: 1, columnSpan: 1, ...more });
    const tracks = (g, ...cells) => ({ g: part(0, 'Grid', { ...at, width: 300, height: 100, layout: { direction: 'grid', align: 'start', crossAlign: 'start', grid: { columns: 2, rows: 2, columnGap: 8, rowGap: 8, ...g } } }), ...Object.fromEntries(cells.map((c, i) => [`c${i}`, part(i, `C${i}`, { cell: c }, 'g')])) });
    const scroll = (...fixed) => ({ s: part(0, 'Scroll', { ...at, width: 100, height: 100, overflowDirection: 'VERTICAL' }), ...Object.fromEntries([0, 1, 2].map((i) => [`k${i}`, part(i, `K${i}`, { absolute: { x: 0, y: i * 20 }, constraints: { horizontal: 'min', vertical: 'min' }, ...(fixed.includes(i) && { position: 'fixed' }) }, 's')])) });
    const vector = (more) => ({ v: { kind: 'graphic', parent: 'root', order: 0, name: 'Shape', ...at, width: 10, height: 10, background: '#ff0000', paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 L 0 10 Z' }], ...more } });
    const points = (...vertexRadii) => vector({ radius: 'mixed', vertexRadii }), scaled = (scale) => ({ i: { kind: 'instance', parent: 'root', order: 0, name: 'Dot', component: 'Dot', key: 'k-dot', with: {}, ...at }, scale });
    const goes = (layer, more) => ({ reactions: [click(node({ layer }, { navigation: 'SCROLL_TO', transition: { type: 'SCROLL_ANIMATE', duration: 0.3, easing: { type: 'EASE_OUT' } }, ...more }))] }), two = [cell(0, 0), cell(0, 1)];
    const cases = [
      ['reactions', one({}), one(goes('Two'))], ['a reaction\'s action', one(goes('Two')), one(goes('Two', { transition: null }))],
      ['a reaction to a layer new to the set', one({}), { ...one(goes('New')), n: part(2, 'New', { absolute: { x: 90, y: 10 } }) }], ['the reaction of a layer new to the set', one({}), { ...one({}), n: part(2, 'New', { absolute: { x: 90, y: 10 }, ...goes('Two') }) }],
      ['fixed children', scroll(), scroll(1, 2)], ['fewer fixed children', scroll(1, 2), scroll(2)],
      ...[['size', { typography: 'literal 18/24 semibold Brand Sans' }], ['spacing', { letterSpacing: '10%' }], ['decoration', { textDecoration: 'underline' }], ['colour', { color: 'rgb(255 0 0)' }], ['bound colour', { color: 'Ink' }], ['link', { hyperlink: { type: 'URL', value: 'https://example.com' } }]].flatMap(([name, r]) => [[`a run's ${name}`, words(), words({ start: 0, end: 5, ...r })], [`a run's ${name} let go`, words({ start: 0, end: 5, ...r }), words()], [`where a run's ${name} ends`, words({ start: 0, end: 5, ...r }), words({ start: 2, end: 8, ...r })]]),
      ['a run\'s bound size', words(), words({ start: 0, end: 5, typography: { fontFamily: 'Brand Sans', fontSize: 'Size/s', fontWeight: 600 } })],
      ...Object.entries({ textDecorationStyle: 'wavy', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false }).map(([k, v]) => [k, whole({ textDecoration: 'underline' }), whole({ textDecoration: 'underline', [k]: v })]),
      ...Object.entries({ paragraphIndent: 12, textWrapStyle: 'balance', hangingPunctuation: true, hangingList: true }).map(([k, v]) => [k, whole({}), whole({ [k]: v })]),
      ['grid gaps', tracks({}, ...two), tracks({ columnGap: 16, rowGap: 24 }, ...two)], ['more grid tracks', tracks({}, ...two), tracks({ columns: 3, rows: 3 }, ...two, cell(2, 2))], ['fewer grid tracks', tracks({}, cell(0, 0), cell(1, 1)), tracks({ columns: 1, rows: 2 }, cell(0, 0), cell(1, 0))],
      ['grid track sizes', tracks({}, ...two), tracks({ columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FIXED', value: 30 }, { type: 'HUG' }] }, ...two)], ['a hugging track recorded with the value Figma reads', tracks({}, ...two), tracks({ rowSizes: [{ type: 'FIXED', value: 30 }, { type: 'HUG', value: 1 }] }, ...two)], ['fewer grid columns under a layer', tracks({}, ...two, cell(1, 0), cell(1, 1)), tracks({ columns: 1, rows: 4 }, cell(0, 0), cell(1, 0), cell(2, 0), cell(3, 0))],
      ['two cells that change places', tracks({}, ...two), (({ g, c0, c1 }) => ({ g, c1: { ...c1, order: 0, cell: cell(0, 0) }, c0: { ...c0, order: 1, cell: cell(0, 1) } }))(tracks({}, ...two))], ['grid spans', tracks({}, cell(0, 0), cell(1, 0)), tracks({}, cell(0, 0, { columnSpan: 2 }), cell(1, 0))], ['grid spans let go', tracks({}, cell(0, 0, { columnSpan: 2 }), cell(1, 0)), tracks({}, cell(0, 0), cell(0, 1))], ['a cell\'s alignment', tracks({}, ...two), tracks({}, cell(0, 0, { alignX: 'CENTER', alignY: 'MAX' }), cell(0, 1))],
      ['a grid that adds its rows', tracks({}, ...two), tracks({ gridAutoTracks: 'ROWS', gridItemsPositioning: 'ROW_AUTO_FLOW' }, ...two)],
      ['modes', one({ modes: { theme: 'light' } }), one({ modes: { theme: 'dark' } })], ['a mode set', one({}), one({ modes: { theme: 'dark' } })], ['a mode let go', one({ modes: { theme: 'dark' } }), one({})],
      ['rotation', one({}), one({ rotation: 90 })], ['flip', one({}), one({ flip: 'x' })], ['aspect ratio', one({}), one({ targetAspectRatio: { x: 2, y: 1 } })], ['aspect ratio let go', one({ targetAspectRatio: { x: 2, y: 1 } }), one({})],
      ['a vector\'s radius', vector({}), vector({ radius: 3 })], ['a vector\'s points', vector({}), points([0, 0, 3])], ['a vector\'s points let go', points([0, 0, 3]), vector({})], ['which of a vector\'s points is rounded', points([0, 0, 3]), points([10, 10, 2])],
      ['an instance\'s scale', scaled(1), scaled(2)], ['an instance\'s scale let go', scaled(2), scaled(1)], ['reactions cleared', one(goes('Two')), one({ reactions: 'none' })],
      ...Object.entries({ family: { fontFamily: { token: 'Font/f' } }, weight: { fontWeight: 'Weight/w' }, 'line height': { lineHeight: 'Line/l' } }).map(([k, t]) => [`a run's bound ${k}`, { typography: { fontFamily: 'Brand Sans', fontSize: 14, fontWeight: 600, ...t } }]).concat([['a run\'s bound letter spacing', { letterSpacing: 'Track/t' }], ['a run\'s bound paragraph spacing', { paragraphSpacing: 'Para/p' }], ['a run\'s bound paragraph indent', { paragraphIndent: 'Indent/i' }]]).flatMap(([name, r]) => [[name, words(), words({ start: 0, end: 5, ...r })], [`${name} let go`, words({ start: 0, end: 5, ...r }), words()]]),
    ];
    const differ = (a, b, p = '') => (isDeepStrictEqual(a, b) ? [] : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differ(a[k], b[k], `${p}.${k}`)) : [`${p}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`]);
    const free = ({ scale, ...anatomy }) => { const c = bare(anatomy, scale ? { figma: { name: 'X', id: '1:1' }, scale } : {}); delete c.anatomy.root.layout; return c; };
    for (const [name, a, b] of cases) {
      const f = file(), g = file(); let res = null, again = null, off = null, same = false;
      try { await f.run(free(a)); const before = f.read(); await g.run(free(b)); same = isDeepStrictEqual(before, g.read()); res = await f.run(free(b), true); off = differ(f.read(), g.read()); again = await f.run(free(b), true); } catch (e) { off = [e.message]; }
      ok(`a changed contract writes ${name}: what a fresh draw makes, once`, !same && !off.length && res.changed.layers > 0 && !res.missing.length && again.changed.layers === 0 && !again.missing.length, JSON.stringify([name, { same }, off, res && [res.changed, res.missing], again && [again.changed, again.missing]]).slice(0, 1800));
    }
    { const f = file(); await f.run(free(one(goes('Two')))); const was = f.read(), res = await f.run(free(one({})), true);
      ok('…a contract that states no reaction leaves the library\'s, and says so', isDeepStrictEqual(f.read(), was) && res.missing.length === 1 && /^One's 1 prototype reaction\(s\) \(ON_CLICK: /.test(res.missing[0]), JSON.stringify(res.missing)); }
    // one Figma refuses is said by the layer and the value it did not take
    for (const [name, a, b, layer, refuses, said] of [['a turn', one({}), one({ rotation: 90 }), 'One', 'rotation', /^One rotation -?90 \(/], ['an opacity', one({}), one({ opacity: 0.5 }), 'One', 'opacity', /^One opacity 0\.5 \(/], ['a vector\'s points', vector({}), points([0, 0, 3]), 'Shape', 'vectorNetwork', /^Shape vector network .*3.* \(/]]) {
      const f = file(); await f.run(free(a)); f.layer(layer).__set('__refuses', [refuses]); const res = await f.run(free(b), true);
      ok(`${name} Figma refuses is said with its layer and the value`, res.missing.length === 1 && said.test(res.missing[0]), JSON.stringify(res.missing)); }
    // …and so is a variable or a pattern a whole layer did not take
    { const tiles = (scalingFactor) => ({ ...one({ background: { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', source: { layer: 'Two' } } }) });
      for (const [name, a, b, method, said] of [['a variable', one({}), one({ minWidth: 'Size/s' }), 'setBoundVariable', /^One minWidth bound to Size\/s \(/], ['a pattern', tiles(1), tiles(2), 'setFillsAsync', /^One fills .*"scalingFactor":2.* \(/]]) {
        const f = file(); await f.run(free(a)); f.layer('One').__set('__refuses', [method]); const res = await f.run(free(b), true);
        ok(`${name} Figma refuses a whole layer is said with its layer and the value`, res.missing.length === 1 && said.test(res.missing[0]), JSON.stringify(res.missing)); } }
    // every property the draw writes on a layer is one the patch can write, both read off their own code: a field the draw
    // comes to write and the patch does not is red here. Left out, each for its reason
    const src = fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8'), bareCode = (s) => s.replace(/(^|\s)\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), cutAt = (from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, `${from} … ${to}`); return src.slice(i, j); };
    const runtime = bareCode(cutAt('const RUNTIME = async', '\n};\n').split('\n').filter((l) => !/^\s*const (LEGACY_PROPS|SCREEN_KEEP) =/.test(l)).join('\n')), patch = bareCode(PATCH_AFTER);
    const writable = new Set(Object.values(NODES.types).flatMap((t) => t.props.filter((p) => !(t.readonly || []).includes(p)))), methods = new Set(Object.values(NODES.types).flatMap((t) => t.methods || []));
    const writes = (s) => new Set([...[...s.matchAll(/\.([a-zA-Z]\w*)\s*=(?![=>])/g)].map((m) => m[1]).filter((x) => writable.has(x)), ...[...s.matchAll(/(['"])([a-zA-Z]\w*)\1/g)].map((m) => m[2]).filter((x) => writable.has(x) || (methods.has(x) && /^set/.test(x))), ...[...s.matchAll(/\.((?:set|clear|lock|unlock|rescale|swap)\w*)\(/g)].map((m) => m[1]).filter((x) => methods.has(x))]);
    // (what the patch writes: a name assigned or a method called, and one in a list it writes from; a name it only reads is not)
    const patchWrites = (s) => writes(s.split('\n').map((l) => (/^\s*const (FIELDS|RUNS|COUNTS|PLACE|TRACKS) = |\b(to|c)\[f\] = /.test(l) ? l : l.replace(/(['"])\w+\1/g, "''"))).join('\n').replace(/\["\w+","(setRange\w+)"\]/g, "'$1'"));
    const bySetter = (x) => [`set${x[0].toUpperCase()}${x.slice(1)}Async`]; // (a property Figma writes by its own call)
    const elsewhere = { selection: 'the page\'s', setPluginData: 'the drawing\'s own mark', setSharedPluginData: 'the drawing\'s own mark', gridStyleId: 'a screen\'s own frame', setGridStyleIdAsync: 'a screen\'s own frame', explicitVariableModes: 'written by setExplicitVariableModeForCollection', documentationLinks: 'only cleared, on a set drawn over in place', description: 'as documentationLinks; a slot\'s goes with its property' };
    const lost = [...writes(runtime)].filter((x) => ![x, ...bySetter(x)].some((w) => patchWrites(patch).has(w)) && !elsewhere[x]);
    ok('every property the draw writes the patch writes too', writes(runtime).size > 80 && !lost.length, JSON.stringify([writes(runtime).size, lost]));
    // (its two lists, FIELDS and RUNS, are what the check reads: each entry the draw writes is missed once it is taken out)
    const lists = ['FIELDS', 'RUNS'].map((n) => new RegExp(`const ${n} = \\[.*\\];`).exec(patch)[0]), drawn = writes(runtime);
    const entries = lists.flatMap((l, i) => (i ? [...l.matchAll(/\["\w+","(\w+)"\]/g)] : [...l.matchAll(/"(\w+)"/g)]).map((m) => [l, m[1]])).filter(([, x]) => drawn.has(x));
    const unseen = entries.filter(([l, x]) => patchWrites(patch.replace(l, () => l.replace(new RegExp(`(['"])${x}\\1`), '$1$1'))).has(x)).map(([, x]) => x);
    // (the three sizing modes are written a second time, once the size is)
    ok('…and a field taken out of either list is missed', entries.length > 80 && isDeepStrictEqual(unseen.sort(), ['counterAxisSizingMode', 'primaryAxisSizingMode', 'textAutoResize']), JSON.stringify([entries.length, unseen])); }
  // the states Figma draws as variants, the boolean and text properties, and a layer one state renames
  const states = ['Hover', 'Focus', 'Pressed', 'Disabled'], reds = { Rest: 0, Hover: 0.2, Focus: 0.4, Pressed: 0.6, Disabled: 0.8 };
  const set = { ...bare({ i: box({ parent: 'root', order: 0, name: 'Icon' }), l: text({ parent: 'root', order: 1, name: 'Label', content: '{label}' }) }),
    props: { state: { type: 'enum', values: ['rest', ...states.map((x) => x.toLowerCase())], default: 'rest', figma: 'State' }, checked: { type: 'boolean', default: false, figma: 'Checked' }, icon: { type: 'boolean', default: true, figma: 'Show icon' }, label: { type: 'string', default: 'Save', figma: 'Label' } },
    variants: [...states.map((x) => ({ when: { state: x.toLowerCase() }, set: { 'root.background': `rgb(${reds[x] * 255} 0 0)`, ...(x === 'Hover' && { 'l.name': 'Label over' }) } })), { when: { checked: true }, set: { 'root.radius': 7 } }, { when: { icon: false }, remove: ['i'] }] };
  set.anatomy.root.background = 'rgb(0 0 0)';
  const [s, sAgain] = [await drawnOffline(set, {}, { families: ['Brand Sans'] }), await drawnOffline(set, {}, { families: ['Brand Sans'] })];
  const drawn = (state, checked, layer = '') => s.shape[`X/Checked=${checked}, State=${state}${layer}`] || {}, { defs = {} } = s.shape.X;
  // covers to-figma: variant state-hover state-focus state-pressed state-disabled state-checked
  ok('each state is the variant of its name with its own look, the variant properties saying every value, the same twice',
    isDeepStrictEqual(defs.State, { type: 'VARIANT', defaultValue: 'Rest', variantOptions: ['Rest', ...states] }) && isDeepStrictEqual(defs.Checked, { type: 'VARIANT', defaultValue: 'False', variantOptions: ['False', 'True'] })
    && Object.entries(reds).every(([x, red_]) => ['False', 'True'].every((on) => isDeepStrictEqual(drawn(x, on).fills, [solid(red_, 0, 0)]) && drawn(x, on).topLeftRadius === (on === 'True' ? 7 : undefined))) && isDeepStrictEqual(s.shape, sAgain.shape), JSON.stringify(s.shape));
  // covers to-figma: boolean-visibility text-prop
  ok('…a boolean property shows its layer and a text property is its layer\'s words',
    isDeepStrictEqual(defs['Show icon'], { type: 'BOOLEAN', defaultValue: true }) && /^Show icon#/.test((drawn('Rest', 'False', '/Icon').componentPropertyReferences || {}).visible) && isDeepStrictEqual(defs.Label, { type: 'TEXT', defaultValue: 'Save' })
    && /^Label#/.test((drawn('Rest', 'False', '/Label').componentPropertyReferences || {}).characters) && drawn('Rest', 'False', '/Label').characters === 'Save', JSON.stringify([defs, drawn('Rest', 'False', '/Icon'), drawn('Rest', 'False', '/Label')]));
  // covers to-figma: pointer-name
  ok('…a layer one pointer state renames has that name in its variant and its own in every other', ['False', 'True'].every((on) => ['Rest', ...states].every((x) => ['Label', 'Label over'].every((name) => (drawn(x, on, `/${name}`).type === 'TEXT') === (name === (x === 'Hover' ? 'Label over' : 'Label'))))), JSON.stringify(Object.keys(s.shape)));
  // a paint switched off is drawn unseen at its place, its token bound; `none` drops it, and a part that states none is as it was
  const blue = 'rgb(0 0 255)', green = { type: 'SOLID', color: 'rgb(0 255 0)', opacity: 0.5 }, unseen = (x) => ({ ...x, visible: false });
  const unlit = await linked({ a: part(0, 'Under', { background: blue, hiddenFills: [{ at: 0, paint: 'rgb(255 0 0)' }, { at: 2, paint: green }] }), b: part(1, 'Alone', { hiddenFills: [{ at: 0, paint: 'Fill/quiet' }] }), c: part(2, 'Cleared', { background: blue, hiddenFills: 'none' }), d: part(3, 'Plain', { background: blue }) }, { keys: byTable({ 'Fill/quiet': 'k-quiet' }), fake: { names: { 'k-quiet': 'Fill/quiet' } } });
  const quiet = unlit.at('Alone').fills || [];
  ok('a paint switched off is drawn unseen at its place in the list, bound to its token; none stated or `none` draws none',
    isDeepStrictEqual(unlit.at('Under').fills, [unseen(solid(1, 0, 0)), solid(0, 0, 1), unseen(solid(0, 1, 0, 0.5))]) && quiet.length === 1 && quiet[0].visible === false && quiet[0].boundVariables.color.id === 'V:k-quiet'
    && ['Cleared', 'Plain'].every((x) => isDeepStrictEqual(unlit.at(x).fills, [solid(0, 0, 1)])) && !unlit.missing.length, JSON.stringify([unlit.missing, ['Under', 'Alone', 'Cleared', 'Plain'].map((x) => unlit.at(x).fills)]));
  // the words and the link a component is documented by are its stored spec's
  const { describedBy } = await import('./to-figma.mjs'), { tokensCode } = await import('./to-figma-tokens.mjs');
  const documented = async (spec) => { const said = describedBy(spec), f = fakeFigma({}), r = await runOffline(pluginCode(bare({}), said ? { described: said } : {}), f); const c = f.nodes.find((x) => x.type === 'COMPONENT'); return [c.description, c.documentationLinks, r.missing]; };
  const [says, silent] = [await documented({ description: 'Shows a state.', documentationLinks: [{ uri: 'https://example.com/tag' }] }), await documented({ description: '' })];
  // covers to-figma: description
  ok('a component is drawn with its stored description and link, and one that stores neither says neither',
    isDeepStrictEqual(says, ['Shows a state.', [{ uri: 'https://example.com/tag' }], []]) && !silent[0] && !(silent[1] || []).length && describedBy(null) === null && describedBy({ description: '' }) === null, JSON.stringify([says, silent]));
  // a token file's variables: their types, a value per mode, aliases, scopes, code syntax, hidden
  const curve = { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.2, y1: 0, x2: 0, y2: 1 } };
  const tokenFile = { collections: {
    Roles: { modes: ['Dark', 'Light'], defaultMode: 'Light', values: { Light: { 'Text/main': '#ff0000', 'Text/own': '#0000ff80' }, Dark: { 'Text/main': '#00ff00', 'Text/own': '#ffffff' } }, alias: { Light: { 'Text/main': 'Red' }, Dark: { 'Text/main': 'Green' } },
      scopes: { 'Text/main': ['TEXT_FILL'], 'Text/own': ['ALL_FILLS'] }, types: { 'Text/main': 'COLOR', 'Text/own': 'COLOR' }, codeSyntax: { 'Text/main': { WEB: 'var(--text-main)', iOS: 'textMain' } }, descriptions: { 'Text/main': 'Body words.' } },
    Base: { modes: ['Value'], defaultMode: 'Value', values: { Value: { Red: '#ff0000', Green: '#00ff00', Family: 'Brand Sans', Word: '#ffffff', Gap: 8, Shown: true, Ease: curve, Fast: 0.15 } }, alias: {}, scopes: { Red: ['ALL_FILLS'], Green: ['ALL_FILLS'], Family: ['FONT_FAMILY'], Word: ['TEXT_CONTENT'] }, types: { Red: 'COLOR', Green: 'COLOR', Family: 'STRING', Word: 'STRING', Gap: 'FLOAT', Shown: 'BOOLEAN', Ease: 'EASING', Fast: 'TIMING' }, hidden: ['Red'] } } };
  const writes = async (file, fake = fakeFigma({})) => { const r = await new Function('figma', `return (async () => { ${tokensCode(file)} })()`)(fake.figma); const vars = await fake.figma.variables.getLocalVariablesAsync(), cols = await fake.figma.variables.getLocalVariableCollectionsAsync();
    const named = Object.fromEntries(vars.map((v) => [v.name, v])), modesOf = (v) => cols.find((c) => c.id === v.variableCollectionId).modes;
    return { ...r, gaps: r.unstated.gaps.map((g) => `${g.at} [${g.kind}] ${g.why}`), fake, cols, named, value: (name, mode) => { const v = named[name], x = v && v.valuesByMode[(modesOf(v).find((m) => m.name === mode) || {}).modeId]; return x && x.type === 'VARIABLE_ALIAS' ? `-> ${vars.find((y) => y.id === x.id).name}` : x; } }; };
  const wrote = await writes(tokenFile), typesOf = (...names) => names.map((x) => (wrote.named[x] || {}).resolvedType), shown = JSON.stringify([wrote.gaps, wrote.cols, wrote.named]);
  // covers to-figma: var-string
  ok('a string variable is a STRING with its words, one that looks like a colour too', isDeepStrictEqual(typesOf('Family', 'Word'), ['STRING', 'STRING']) && wrote.value('Family', 'Value') === 'Brand Sans' && wrote.value('Word', 'Value') === '#ffffff', shown);
  // covers to-figma: var-easing-timing
  ok('an easing keeps its curve and a duration its seconds, each its own type', isDeepStrictEqual(typesOf('Ease', 'Fast', 'Gap', 'Shown'), ['EASING', 'TIMING', 'FLOAT', 'BOOLEAN']) && isDeepStrictEqual(wrote.value('Ease', 'Value'), curve) && wrote.value('Fast', 'Value') === 0.15, shown);
  // covers to-figma: var-alias
  ok('an alias is drawn as an alias of the variable it names, one of a later collection too', wrote.value('Text/main', 'Light') === '-> Red' && wrote.value('Text/main', 'Dark') === '-> Green', shown);
  // covers to-figma: var-modes
  ok('each mode has its own value, the default mode the one Figma makes the collection with, and the reordering is said',
    isDeepStrictEqual(wrote.cols[0].modes.map((m) => m.name), ['Light', 'Dark']) && isDeepStrictEqual(wrote.value('Text/own', 'Light'), { r: 0, g: 0, b: 1, a: 128 / 255 }) && isDeepStrictEqual(wrote.value('Text/own', 'Dark'), { r: 1, g: 1, b: 1, a: 1 }) && wrote.gaps.length === 1 && /mode-order/.test(wrote.gaps[0]), shown);
  // covers to-figma: var-scopes
  ok('a variable has the scopes stated, and Figma\'s own where none are', isDeepStrictEqual(wrote.named['Text/main'].scopes, ['TEXT_FILL']) && isDeepStrictEqual(wrote.named.Gap.scopes, ['ALL_SCOPES']), shown);
  // covers to-figma: var-code-syntax
  ok('a variable has its code syntax on each platform stated, and its description', isDeepStrictEqual(wrote.named['Text/main'].codeSyntax, { WEB: 'var(--text-main)', iOS: 'textMain' }) && wrote.named['Text/main'].description === 'Body words.' && isDeepStrictEqual(wrote.named.Red.codeSyntax, {}), shown);
  // covers to-figma: var-hidden
  ok('a variable hidden from publishing is, and no other', wrote.named.Red.hiddenFromPublishing === true && Object.values(wrote.named).filter((v) => v.hiddenFromPublishing).length === 1, shown);
  {
    // a colour at an opacity, each part its value or the variable it names, by name and collection as the snapshot stores it (code.js composedOf)
    const { compareCode } = await import('./to-figma-tokens.mjs'), of = (variable, collection) => ({ variable, ...(collection && { collection }) });
    const mixes = () => fakeFigma({ types: { 'k-sea': 'COLOR' } });
    const blends = (values, more = {}) => ({ collections: { A: { modes: ['M'], defaultMode: 'M', values: { M: values }, types: Object.fromEntries(Object.keys(values).map((k) => [k, 'COLOR'])), ...more.A }, Base: { modes: ['V'], defaultMode: 'V', values: { V: { Ink: '#ff0000', Half: 50 } }, types: { Ink: 'COLOR', Half: 'FLOAT' } }, ...more.also } });
    const partsOf = (w, name) => { const x = w.value(name, 'M'), say = (p) => { const v = p && p.type === 'VARIABLE_ALIAS' && w.all.find((y) => y.id === p.id); return v ? `${w.cols.find((c) => c.id === v.variableCollectionId).name}/${v.name}` : p; }; return x && [say(x.color), say(x.opacity)]; };
    const blended = async (file, fake = mixes()) => { const w = await writes(file, fake); return { ...w, all: await fake.figma.variables.getLocalVariablesAsync() }; };
    const named = blends({ Tinted: { color: of('Ink', 'Base'), opacity: 40 }, Thinned: { color: 'rgb(0 0 255)', opacity: of('Half', 'Base') }, Both: { color: of('Ink', 'Base'), opacity: of('Half', 'Base') }, Through: { color: of('Ink', 'Base'), opacity: 40 } }, { A: { alias: { M: { Through: 'Tinted' } } } });
    const mix = await blended(named), mixSaid = JSON.stringify([mix.gaps, mix.all]);
    // covers to-figma: var-composed-color
    ok('a colour at an opacity is drawn with its colour the variable it names', isDeepStrictEqual(partsOf(mix, 'Tinted'), ['Base/Ink', 40]), mixSaid);
    ok('…with its opacity the variable it names', isDeepStrictEqual(partsOf(mix, 'Thinned'), [{ r: 0, g: 0, b: 1, a: 1 }, 'Base/Half']), mixSaid);
    ok('…with both, and one reached through an alias is that alias, nothing said', isDeepStrictEqual(partsOf(mix, 'Both'), ['Base/Ink', 'Base/Half']) && mix.value('Through', 'M') === '-> Tinted' && !mix.gaps.length, mixSaid);
    const flat = await blended(blends({ Flat: { color: '#ff0000', opacity: 40 } }));
    ok('a colour and an opacity that name no variable is no value Figma holds, said with where that is written', flat.gaps.length === 1 && /^A\/Flat in M \[value\] .*VariableComposedColor.*plugin-typings/.test(flat.gaps[0]) && flat.value('Flat', 'M') === undefined, JSON.stringify([flat.gaps, flat.named]));
    const lost = await blended(blends({ Gone: { color: of('Nope', 'Base'), opacity: 40 }, Far: { color: '#ff0000', opacity: of('Half', 'Elsewhere') }, Id: { color: of('VariableID:1:2'), opacity: 0.4 }, Old: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:1:3' }, opacity: 0.4 }, Odd: { color: 'tomato-ish', opacity: of('Half', 'Base') }, Swapped: { color: of('Half', 'Base'), opacity: 40 } }));
    ok('a part whose variable is not found, states no collection, is an older snapshot\'s id, reads as no colour or is of the wrong type is said, and nothing drawn for it',
      lost.gaps.length === 6 && [/^A\/Gone in M \[value\] .*Base\/Nope/, /^A\/Far in M \[value\] .*Elsewhere\/Half/, /^A\/Id in M \[value\] .*VariableID:1:2/, /^A\/Old in M \[value\] .*VariableID:1:3/, /^A\/Odd in M \[value\] .*tomato-ish/, /^A\/Swapped in M \[value\] Figma refuses it: .*Mismatched/].every((x) => lost.gaps.some((g) => x.test(g))) && ['Gone', 'Far', 'Id', 'Old', 'Odd', 'Swapped'].every((x) => lost.value(x, 'M') === undefined), JSON.stringify([lost.gaps, lost.named]));
    // (another library's collection of a local one's name is stored as `<name> (remote)`, code.js entryName, and a part names it so from 0.148.1, by its own name before)
    const twin = { modes: ['V'], defaultMode: 'V', values: { V: { Ink: '#00ff00' } }, types: { Ink: 'COLOR' } };
    const two = await blended(blends({ Tinted: { color: of('Ink', 'Other'), opacity: 40 } }, { also: { Other: twin } })), split = await blended(blends({ Tinted: { color: of('Ink', 'Base'), opacity: 40 } }, { also: { 'Base (remote)': { ...twin, remote: true, keys: { Ink: 'k-ink' } } } }));
    const stated = await Promise.all(['Base', 'Base (remote)'].map((c) => blended({ _meta: { plugin: '0.148.1' }, ...blends({ Tinted: { color: of('Ink', c), opacity: 40 } }, { also: { 'Base (remote)': { ...twin, remote: true, keys: { Ink: 'k-sea' } } } }) })));
    ok('…and a snapshot that names each apart is read by the name it states', stated.every((s) => !s.gaps.length) && isDeepStrictEqual(partsOf(stated[0], 'Tinted'), ['Base/Ink', 40]) && isDeepStrictEqual((stated[1].value('Tinted', 'M') || {}).color, { type: 'VARIABLE_ALIAS', id: 'V:k-sea' }), JSON.stringify(stated.map((s) => [s.gaps, s.all])));
    ok('a name two collections hold is the one of the collection stated; one that two collections of that name hold is said, never picked',
      isDeepStrictEqual(partsOf(two, 'Tinted'), ['Other/Ink', 40]) && !two.gaps.length && split.gaps.length === 1 && /^A\/Tinted in M \[value\] .*Base and Base \(remote\) both hold/.test(split.gaps[0]) && split.value('Tinted', 'M') === undefined, JSON.stringify([two.gaps, two.all, split.gaps]));
    const lib = { remote: true, modes: ['V'], values: { V: { Sea: '#0000ff' } }, types: { Sea: 'COLOR' } }, sea = (keys) => blended(blends({ Tinted: { color: of('Sea', 'Lib'), opacity: of('Half', 'Base') } }, { also: { Lib: { ...lib, keys } } }));
    const [reached, unreached] = [await sea({ Sea: 'k-sea' }), await sea({})];
    ok('a part that is a library\'s variable is imported by its key; one with none is said, and nothing drawn for it',
      isDeepStrictEqual((reached.value('Tinted', 'M') || {}).color, { type: 'VARIABLE_ALIAS', id: 'V:k-sea' }) && !reached.gaps.length && unreached.gaps.length === 1 && /^A\/Tinted in M \[value\] made of Lib\/Sea, not reached/.test(unreached.gaps[0]) && unreached.value('Tinted', 'M') === undefined, JSON.stringify([reached.gaps, reached.all, unreached.gaps]));
    const compared = async (file, f) => new Function('figma', `return (async () => { ${compareCode(file)} })()`)(f.figma), first = JSON.stringify(mix.all), again = await blended(named, mix.fake), agrees = await compared(named, mix.fake);
    const moved = await compared(blends({ Tinted: { color: of('Ink', 'Base'), opacity: 60 }, Thinned: { color: of('Ink', 'Base'), opacity: of('Half', 'Base') }, Both: { color: of('Ink', 'Base'), opacity: of('Half', 'Base') } }), mix.fake);
    ok('drawn twice, the second changes nothing and the comparison finds each the same; a part that differs is said, old and new',
      JSON.stringify(again.all) === first && !again.made.length && !agrees.added.length && !agrees.differs.length && agrees.same.length === 6
      && isDeepStrictEqual(moved.differs.map((d) => [d.at, d.has, d.states]), [['A/Tinted', '-> Base/Ink at 40', '-> Base/Ink at 60'], ['A/Thinned', '#0000ffff at -> Base/Half', '-> Base/Ink at -> Base/Half']]), JSON.stringify([again.gaps, agrees, moved]));
  }
  // a stroke's colour style, as a fill's: held to in Figma's own drawing, never on a browser's reading, whose stroke's colour is still held
  const edge = (more) => bare({ a: { ...line({ ...more }), parent: 'root', order: 0 } }), edged = edge({ strokeStyle: 'Line/strong' }), at_ = (x, opts) => roundTrip(edged, x, opts).rows.map((y) => y.at);
  ok('a stroke\'s colour style is no row against a browser\'s reading, one against a drawing, and its colour is held on both',
    isDeepStrictEqual([at_(edge({}), { layoutUnit: true }), at_(edge({})), at_(edge({ color: 'rgb(0 0 255)' }), { layoutUnit: true })], [[], ['a.border.strokeStyle'], ['a.border.color']]), JSON.stringify([at_(edge({}), { layoutUnit: true }), at_(edge({})), at_(edge({ color: 'rgb(0 0 255)' }), { layoutUnit: true })]));
  const before = JSON.stringify(wrote.named), rerun = await writes(tokenFile, wrote.fake), few = await writes(tokenFile, fakeFigma({ modeLimit: 1 }));
  const odd = await writes({ collections: { A: { modes: ['M'], defaultMode: 'M', values: { M: { Tint: '#ff0000', Mixed: 'tomato-ish', Lost: 4 } }, alias: { M: { Lost: 'Gone' } }, types: { Mixed: 'COLOR', Lost: 'FLOAT' } }, B: { modes: ['M'], extends: 'x', values: { M: { Q: 1 } } } } });
  ok('what is not stated or refused is said: a mode over the plan\'s limit, an alias not found, a type not stated, a colour that reads as none, an extended collection; a second run changes nothing',
    JSON.stringify(rerun.named) === before && !rerun.made.length && rerun.gaps.filter((m) => /left as it is/.test(m)).length === 2 && few.gaps.some((m) => /^Roles in Dark .*Limited to 1 modes/.test(m)) && few.value('Text/main', 'Light') === '-> Red'
    && odd.value('Lost', 'M') === 4 && [/^A\/Lost in M \[alias\] of Gone/, /^A\/Tint \[type\] /, /^A\/Mixed in M \[value\] /, /^B \[collection\] /].every((x) => odd.gaps.some((m) => x.test(m))) && odd.gaps.length === 4 && !odd.named.Tint, JSON.stringify([rerun.gaps, few.gaps, odd.gaps]));
  // figma-fact:import-variable-hangs-without-library
  const far = { collections: { Mine: { modes: ['M'], defaultMode: 'M', types: { Edge: 'FLOAT' }, values: { M: { Edge: 2 } }, alias: { M: { Edge: 'Line' } } }, Lib: { remote: true, modes: ['M'], values: { M: { Line: 2 } }, keys: { Line: 'k-line' } } } };
  const importing = async (load) => { const f = fakeFigma({ names: { 'k-line': 'Line' }, types: { 'k-line': 'FLOAT' } }); if (load) f.figma.variables.importVariableByKeyAsync = load; const r = await new Function('figma', `return (async () => { ${tokensCode(far, 20)} })()`)(f.figma); return [(await f.figma.variables.getLocalVariablesAsync()).map((v) => Object.values(v.valuesByMode)[0]), r.unstated.gaps]; };
  const [came, hung] = [await importing(), await importing(() => new Promise(() => {}))];
  ok('an alias of a library\'s variable is drawn as one; an import that never answers is said and the value written',
    isDeepStrictEqual(came, [[{ type: 'VARIABLE_ALIAS', id: 'V:k-line' }], []]) && isDeepStrictEqual(hung[0], [2]) && hung[1][0].at === 'Lib/Line' && /no answer/.test(hung[1][0].why), JSON.stringify([came, hung]));
}
console.log(`${n}/${n} passed`);
