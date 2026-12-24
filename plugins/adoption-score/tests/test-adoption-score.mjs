#!/usr/bin/env node
// Adoption score: the libraries a scan finds without a token, and the score following the boxes on the card.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, passed = 0;
const ok = (name, cond, detail) => { if (cond) passed++; else { failed++; console.log('FAIL ' + name + (detail ? '\n  ' + detail : '')); } };

// a stand-in Figma: two enabled libraries publishing variables, components binding them, one binding none, one local
const vars = { 'V:a': 'kA', 'V:b': 'kB' };
const widget = { register() {}, h() {}, useSyncedState: () => [], usePropertyMenu() {}, useWidgetNodeId() {} };
const figma = {
  widget,
  teamLibrary: {
    getAvailableLibraryVariableCollectionsAsync: async () => [{ key: 'cA', libraryName: 'Core' }, { key: 'cB', libraryName: 'Brand' }],
    getVariablesInLibraryCollectionAsync: async (k) => (k === 'cA' ? [{ key: 'kA' }] : [{ key: 'kB' }]),
  },
  variables: { getVariableByIdAsync: async (id) => (vars[id] ? { key: vars[id] } : null) },
};
const comp = (remote, binds, kids = []) => ({ remote, boundVariables: binds ? { paddingLeft: { id: binds } } : {}, fills: [], children: kids });
const child = (id) => ({ boundVariables: {}, fills: [{ boundVariables: { color: { id } } }] });
const mod = { exports: {} };
new Function('module', 'figma', '__html__', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))(mod, figma, '');
const { score, librariesOf, LOCAL, OTHER } = mod.exports;

const mains = new Map([
  ['button', comp(true, 'V:a', [child('V:a')])],
  ['hero', comp(true, null, [child('V:b'), child('V:b'), child('V:a')])],
  ['bare', comp(true, null)],
  ['mine', comp(false, 'V:a')],
]);
const libs = await librariesOf(mains, { button: 10, hero: 2, bare: 3, mine: 1, gone: 4 });
ok('each component goes under the library whose variables it binds most; named libraries first, most used first', JSON.stringify(libs) === JSON.stringify([
  { name: 'Core', instances: 10 }, { name: 'Brand', instances: 2 }, { name: OTHER, instances: 7 }, { name: LOCAL, instances: 1 }]), JSON.stringify(libs));

// a colour bound once counts once (boundVariables.fills and the paint's own binding are one alias); a tie goes by name
const painted = { boundVariables: { fills: [{ id: 'V:b' }] }, fills: [{ boundVariables: { color: { id: 'V:b' } } }] };
const tie = await librariesOf(new Map([['x', comp(true, 'V:a', [painted])]]), { x: 1 });
ok('a bound colour is one vote, so one padding and one colour tie, and a tie goes to the name first in order', tie[0].name === 'Brand', JSON.stringify(tie));
const props = await librariesOf(new Map([['p', { remote: true, boundVariables: { componentProperties: { 'Label#1': { id: 'V:b' } } }, fills: [], children: [] }]]), { p: 1 });
ok('a variable bound to a component property counts too', props[0].name === 'Brand', JSON.stringify(props));
const t = { instances: 20, orphans: 0, raw: 5, detached: 0, paints: 0, unboundPaints: 0, values: 0, unboundValues: 0, texts: 0, styledTexts: 0, system: false, libs };
const lib = (s) => s.rows.find((r) => r.key === 'library');
ok('with every box ticked, every placed instance counts, as before', lib(score(t)).pass === 20 && lib(score(t)).total === 25);
ok('unticking a library takes its instances out of the system at once, with no scan', lib(score(t, ['Core'])).pass === 10 && lib(score(t, ['Core'])).label === 'System components');
ok('unticking this file\'s own components counts them outside the system', lib(score(t, [LOCAL])).pass === 19);
ok('a run with libraries set by link keeps its own count', lib(score({ ...t, system: true, systemInstances: 7 }, ['Core'])).pass === 7);
ok('a scan that found no library components counts none in the system', lib(score({ ...t, libs: [] })).pass === 0 && lib(score({ ...t, libs: [] })).label === 'System components');
ok('a run kept from before this version, with no libraries listed, scores as before', lib(score({ ...t, libs: undefined })).pass === 20);

// A token a header cannot carry: fetch repeats it whole in its error, so it is refused before it is sent.
const realFetch = globalThis.fetch, sent = [];
globalThis.fetch = async (url, { headers }) => { sent.push(url); throw new TypeError(`Headers.append: "${headers['X-Figma-Token']}" is an invalid header value.`); };
// (read beside the exports, since only this test asks for it)
const keys = {};
new Function('module', 'figma', '__html__', 'keys', `${fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8')}\nkeys.of = libraryKeys;`)({ exports: {} }, figma, '', keys);
const said = await keys.of({ fileKey: 'K', name: 'Core' }, 'figd_secret\npart').then(() => '', (e) => e.message);
globalThis.fetch = realFetch;
ok('a token no header can carry is refused before it is sent, and never shown in the error', !/figd_secret|part/.test(said) && /copy it again/.test(said) && !sent.length, said);

// the settings window refuses one before it is kept: the box still shows, and what was stored and listed stands
const told = [], did = [], stored = new Map(), windowed = { ...figma, showUI() {}, on() {}, closePlugin: () => did.push('closed'), ui: { postMessage: told.push.bind(told) },
  clientStorage: { getAsync: async (key) => stored.get(key), setAsync: async (k, v) => did.push(`${k}=${v}`), deleteAsync: async () => {} } };
new Function('module', 'figma', '__html__', 'keys', `${fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8')}\nkeys.window = openLibraries;`)({ exports: {} }, windowed, '', keys);
keys.window([], () => did.push('libraries'), () => did.push('after'));
const save = (token) => windowed.ui.onmessage({ type: 'save', links: '', token });
await save('figd_secret\npart');
ok('the window refuses a token no header can carry, says so without showing it, and keeps nothing', !did.length && told.some((m) => m.type === 'error' && /copy it again/.test(m.message)) && !/figd_secret|part/.test(JSON.stringify(told)), JSON.stringify([did, told]));
await save(' figd_whole ');
ok('…and one it can carry is kept, and the window closes', did.join() === 'token=figd_whole,libraries,after,closed', did.join());

const nolib = { ...figma, widget, teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => { throw new Error('no access'); } } };
const mod2 = { exports: {} };
new Function('module', 'figma', '__html__', fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8'))(mod2, nolib, '');
const l2 = await mod2.exports.librariesOf(mains, { button: 1, mine: 1 });
ok('without library access, library components are Other libraries, never a guess', JSON.stringify(l2.map((l) => l.name)) === JSON.stringify([OTHER, LOCAL]));

const ui = fs.readFileSync(path.join(HERE, '..', 'code.js'), 'utf8');
ok('the card no longer warns that any library counts, and asks for no token to name the system', !/Any library counts as the system/.test(ui) && /Counts as the system/.test(ui) && /Add libraries by link…/.test(ui) && /Run again to list the libraries/.test(ui) && /setNotSystem\(notSystem\.filter/.test(ui) && !/System libraries/.test(ui));

// (2026-12-24, a review: a collection whose mode is `dark`, asked for in "Dark", gave its light value; the block is probes.js's, written by sync.mjs)
new Function('module', 'figma', '__html__', 'keys', `${ui}\nkeys.fca = FCA_FACTORY();`)({ exports: {} }, figma, '', keys);
const modeIn = async (modes, asked) => keys.fca.resolveInMode('v', asked, { variable: async () => ({ variableCollectionId: 'c', valuesByMode: { 1: 'first', 2: 'second' } }), collection: async () => ({ defaultModeId: '1', modes: modes.map((name, i) => ({ name, modeId: String(i + 1) })) }) });
ok('a variable is read in the mode asked for, whatever the case its collection writes it in', await modeIn(['light', 'dark'], 'Dark') === 'second', await modeIn(['light', 'dark'], 'Dark'));
ok('…and whatever stands between its words', await modeIn(['Light', 'High contrast'], 'high-contrast') === 'second', await modeIn(['Light', 'High contrast'], 'high-contrast'));

console.log(failed ? `${failed} failed, ${passed} passed` : `${passed} passed`);
process.exit(failed ? 1 : 0);
