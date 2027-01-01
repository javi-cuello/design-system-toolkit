#!/usr/bin/env node
// eval.mjs: its field key, its counts, and the ratchet that holds them. Run: node tools/component-contract/test-eval.mjs
import { sourceOf } from './source-of.mjs';
import assert from 'node:assert';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { unsaidNote, holdsLock, shortRead, routeTaken, cloudFallBack, PROJECTS_USAGE, routeMoved, outputLines, readTimes, scoped, merged, pickPanel, figmaRoundLines, importClosure, fieldOf, counts, worse, diff, causesOf, measure, causes, hashOf, closureHashes, staleContracts, staleTokens, rewriteHint, runAll, projectsOptions, stepRunner, openLog, closureOf, drawingInputs, todayOf, mechanisms, isSame, draw, figmaInputs, isStrict, isSameApartFromForeign, isSameApartFromLibrary, gapOf as gapOf0, GAPS, unboundProps, leftToCode as leftToCode0, unaccepted, identifiedNote, skippedAsInvalid, readSelf, isSameApartFromSkipped, unofferedRows, INPUTS, COMPLEMENT, assistClass, classified, cacheLine, accountSpent, ACCOUNT_RC, failureLine, queueLongestFirst, legQueue, combinationCount } from './eval.mjs';
import { ACCOUNT_SPENT } from '../shared/cloud-draw.mjs';
import { drawSettings, ownerSilent, busyRead, UNANSWERED, PAGE_HOLDS, writeKept, writeReading } from './to-figma.mjs';
import { partsOf, HOUSE as HOUSE_FLAT, settingsOfContract } from './to-code.mjs';
import { spawnSync } from 'node:child_process';
import { chromeMajor, chromeVersion, installedChrome } from '../shared/cdp.mjs';
import { selfDrawn, siteFiles, drawnAll, GENERATOR } from './site.mjs';
import { withoutComments } from './faces.mjs';
import { isDeepStrictEqual } from 'node:util';
import { notBuilt } from '../shared/built.mjs';
import { ok, passed, noFacts } from './fixtures/drawn-offline.mjs';
import { face } from './fixtures/face.mjs';
import { put } from './fixtures/page-stand-ins.mjs';
import { gives } from '../shared/fixtures/answers.mjs';

// every excuse the fixtures below meet, by its gap id: each must be met once (checked at the end)
const HERE_W = path.dirname(new URL(import.meta.url).pathname);
// (what a store with no snapshot of its variables derives by: no walk release recorded, as projects.cjs deriveOptionsFor says it)
const NONE_RECORDED = { release: null };
const seenGaps = new Set();
// (a row these fixtures give with no `whens` is one found at the default combination alone, said here as roundTrip says
// it, `whens: [{}]`: gapOf excuses nothing for a row that names no combination, no-guess audit row 88, held below on gapOf0)
const atDefault = (row) => (row && typeof row === 'object' && !Array.isArray(row.whens) ? { ...row, whens: [{}] } : row);
const gapOf = (...a) => { const g = gapOf0(...a); return (at, row) => g(at, atDefault(row)); };
const leftToCode = (...a) => { const g = gapOf(...a), yes = leftToCode0(...a); return (at, row) => { const r = g(at, row); if (r) seenGaps.add(r); if (!!r !== yes(at, atDefault(row))) throw new Error(`gapOf and leftToCode disagree at ${at}`); return !!r; }; };
// a fixture's self and second readings fingerprinted as current (taken.json), so a reading is not stale for want of one:
// a stale reading is never the same (isSame)
const fresh = (home, c, folder = 'tag') => { fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true }); fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { [folder]: { hash: hashOf(c) } }, second: { [folder]: { hash: hashOf(c) } } })); };

{ // what a self reading takes of the tokens file (2026-12-03: a snapshot that added two icons no component places
  // moved every self and second reading's inputs): the icons and the dates of a snapshot left out, the tokens kept
  const { tokensRead, namesIn } = await import('./eval.mjs');
  const named = namesIn([{ description: 'grows to scale; a database', anatomy: { a: { kind: 'instance', component: 'Icon/arrow-left / Size=16', constraints: { horizontal: 'scale' } } } }, { props: { icon: { default: 'x' } } }]);
  const snap = (icons, extra = {}) => ({ _meta: { file: 'UI', fileKey: 'K', snapshotAt: extra.at || 't1', version: { id: extra.at || 't1' }, hash: extra.at || 'h1', pages: ['P'], icons,
    sources: { K: { at: extra.at || 't1', seq: 1, plugin: '0.1', owns: { icons, iconSizes: Object.fromEntries(icons.map((i) => [i, [16]])), iconColours: Object.fromEntries(icons.map((i) => [i, 'Icon/strong'])), iconVariables: Object.fromEntries(icons.map((i) => [i, [{ name: 'Icon/strong', id: 'V:1' }]])) } } } },
    collections: { Semantic: { values: { Light: extra.values || { 'A/one': '#000', 'A/two': '#fff' } } } } });
  const key = (s) => JSON.stringify(tokensRead(s, named));
  const base = key(snap(['arrow-left', 'x']));
  ok('a snapshot that adds an icon no contract names, and is taken at another time, moves no reading', key(snap(['arrow-left', 'database', 'x', 'scale'], { at: 't2' })) === base);
  ok('an icon a contract names changed or gone moves it; one whose name only begins with a named one is not named', key(snap(['arrow-left', 'x', 'arrow-left-long'])) === base && key({ ...snap(['arrow-left', 'x']), _meta: { ...snap(['arrow-left', 'x'])._meta, sources: { K: { ...snap(['arrow-left', 'x'])._meta.sources.K, owns: { ...snap(['arrow-left', 'x'])._meta.sources.K.owns, iconColours: { 'arrow-left': 'Icon/soft', x: 'Icon/strong' } } } } } }) !== base
    && key(snap(['arrow-left'])) !== base);
  ok('a token\'s value, or the tokens\' order, moves it (a reader takes the first token that holds a value)', key(snap(['arrow-left', 'x'], { values: { 'A/one': '#111', 'A/two': '#fff' } })) !== base && key(snap(['arrow-left', 'x'], { values: { 'A/two': '#fff', 'A/one': '#000' } })) !== base);
  { const kept = namesIn([{ anatomy: { a: { component: 'Icons/chevron_down' } } }, { props: { icon: { default: 'Arrow Left' } } }]);
    const icons = (l) => tokensRead({ _meta: { icons: l } }, kept)._meta.icons;
    ok('an icon whose name is a whole segment between slashes is named, though not one word (chevron_down, Arrow Left)', icons(['chevron_down', 'Arrow Left', 'scale']).join() === 'chevron_down,Arrow Left'); }
  ok('a tokens file with no _meta, or none, is itself', JSON.stringify(tokensRead({ collections: {} }, '')) === '{"collections":{}}' && tokensRead(null, '') === null);
}
ok('a field is said without its element, so one cause in many elements is one line', fieldOf('content/icon.border.width') === '*.border.width' && fieldOf('props') === 'props' && fieldOf('root.shadow.0.color') === '*.shadow.N.color');
{ // (review 2026-11-27) the icons a project's code draws open are read from its reading, never assumed none: another
  // library's instance the reading lists a layer inside; a closed one, or one the library holds, is not
  const { openedIn } = await import('./eval.mjs');
  const reading = { anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Ext' }, 'a/g': { kind: 'graphic', parent: 'a' }, b: { kind: 'instance', parent: 'root', component: 'Ext' }, c: { kind: 'instance', parent: 'root', component: 'Own' }, 'c/x': { kind: 'text', parent: 'c' } },
    variants: [{ when: { on: true }, add: { d: { kind: 'instance', parent: 'root', component: 'Ext' }, 'd/g': { kind: 'graphic', parent: 'd' } } }] };
  const got = [...openedIn(reading, { Own: { component: 'Own' } })].sort().join();
  if (got !== 'a,d') throw new Error(`openedIn: ${got}`); console.log('ok the icons a project\'s code draws open are read from its reading'); }
{ // 2026-12-03: a placing component's row inside a placed Button that the Button's own reading already has (its content
  // width, hug drawn fill) is counted there, once; one the Button's reading has not, or of other values, stays a row
  const { ownedRows } = await import('./eval.mjs');
  const Button = { component: 'Button', folder: 'button', props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const reading = { anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { Size: 'lg' } } }, variants: [{ when: { side: true }, add: { s: { kind: 'instance', parent: 'root', component: 'Button', with: { Size: 'lg' } } } }] };
  const own = [{ at: 'content.width', library: 'hug', drawn: 'fill', in: 216, whens: [{ size: 'sm' }, { size: 'lg' }] }];
  const rows = [{ at: 'b/content.width', library: 'hug', drawn: 'fill', in: 2 }, { at: 's/content.width', library: 'hug', drawn: 'fill', in: 1 }, { at: 'b/content.height', library: 'hug', drawn: 40, in: 2 }, { at: 's/content.width', library: 'hug', drawn: 120, in: 1 }, { at: 'root.width', library: 'fill', drawn: 300, in: 1 }];
  const got = ownedRows(rows, reading, { Button }, (f) => (f === 'button' ? own : null));
  ok('a row inside a placed component that its own reading already has is counted there; any other stays a row',
    JSON.stringify(got.owned.map((r) => [r.at, r.owner])) === '[["b/content.width","button"],["s/content.width","button"]]' && got.rows.length === 3, JSON.stringify(got));
  const none = ownedRows(rows, reading, { Button }, () => null);
  ok('…and with no reading of its own measured, every row stays', none.rows.length === 5 && !none.owned.length);
  // (review 2026-12-03: only where the own row was found at the props the instance is placed at: one the Button has at
  // Size=sm alone is the footer's own where it places a large Button)
  const smOnly = ownedRows(rows, reading, { Button }, () => [{ ...own[0], whens: [{ size: 'sm' }] }]);
  ok('…and one the component\'s own reading has only at other props than the instance is placed at stays a row', smOnly.rows.length === 5 && !smOnly.owned.length, JSON.stringify(smOnly)); }
const legs = { browser: { a: { rows: [1, 2] }, b: { rows: [] }, c: { skipped: 'no reading' } }, figma: { a: { rows: [1] } } };
ok('the counts are the rows per component, and a component not measured has none', JSON.stringify(counts(legs)) === '{"browser":{"a":2,"b":0},"figma":{"a":1}}');
const accepted = { browser: { a: 2, b: 0, c: 3 }, figma: { a: 2 } };
const bad = worse({ browser: { a: 3, b: 0 }, figma: { a: 1 } }, accepted);
ok('a count that rose is said, one that fell is not, and a reading that went is said', bad.length === 2 && bad.includes('browser a: 2 → 3') && bad.some((x) => /browser c: accepted at 3, now not measured/.test(x)));
{
  const d = diff({ self: { a: 3, b: 9, n: 4 } }, { self: { a: 5, b: 7, g: 1, s: 2 }, figma: {} }, { self: { a: { x: 1, y: 2 }, b: { x: 9 } } }, { self: { a: { x: 3, y: 2 }, b: { x: 6, z: 1 } } });
  ok('diff: the total over components measured both times, what fell and rose, new and gone apart', d[0] === 'self: 12 → 12 (0) over the 2 measured both times; 1 fell, 1 rose; 1 newly measured; 2 not measured now');
  ok('diff: largest move first, each with the causes it moved by', JSON.stringify(d.slice(1, 6)) === JSON.stringify(['  n: newly measured at 4', '  a: 5 → 3 (-2)', '    -2  x', '  b: 7 → 9 (+2)', '    +3  x']));
  ok('diff: a component that did not move is not listed, and an empty leg says nothing', !d.some((l) => /^  s: 2 → 2|^figma/.test(l)) && d.includes('  s: accepted at 2, not measured now'));
  ok('diff: a count that held while its causes moved is listed', diff({ s: { a: 3 } }, { s: { a: 3 } }, { s: { a: { y: 3 } } }, { s: { a: { x: 3 } } }).includes('  a: 3 → 3, its causes changed'));
  ok('causesOf: a component\'s causes per leg, an unmeasured one left out', JSON.stringify(causesOf({ self: { a: { rows: [{ at: 'x.width' }, { at: 'x.width' }], combinations: 1 }, b: { skipped: 'no' } } })) === '{"self":{"a":{"x.width":2}}}');
}
ok('a component measured since the accept is held until accepted; one that came back the same is not', worse({ browser: { z: 9 } }, { browser: {} }).length === 1 && worse({ browser: { z: 0 } }, { browser: {} }).length === 0);

// the self leg's fingerprint: a change to one component moves it and what places it (through a variant too), nothing else
{
  const lib = { A: { folder: 'a', anatomy: { root: {}, x: { kind: 'instance', component: 'B' } } }, B: { folder: 'b', anatomy: { root: {} }, variants: [{ add: { y: { kind: 'instance', component: 'C' } } }] }, C: { folder: 'c', anatomy: { root: {} } }, D: { folder: 'd', anatomy: { root: {}, z: { kind: 'instance', component: 'Icon/x' } } } };
  const before = closureHashes(lib, { a: '1', b: '1', c: '1', d: '1' }, 's'), after = closureHashes(lib, { a: '1', b: '1', c: '2', d: '1' }, 's');
  ok('a change to a placed component moves it and every component that places it, through a variant too, and nothing else', ['a', 'b', 'c'].every((f) => before[f] !== after[f]) && before.d === after.d);
  const part = closureHashes(lib, { a: '1', b: '1', c: '1' }, 's', ['a']);
  { ok('installedChrome: the major of the version Chrome says, null where it says none (asked again when late: test-cdp.mjs)', installedChrome(() => 'Google Chrome 158.0.1') === 158 && installedChrome(() => '') === null);
    // (a reading's cache key and its report's record ask it so too, never the one short ask)
    const reader = sourceOf('from-code.mjs');
    ok('the reader asks the Chrome\'s version only through installedChrome', (reader.match(/\.installedChrome\(\)/g) || []).length === 2 && !/chromeMajor|chromeVersion/.test(reader)); }
  ok('closureOf: a component and what it places, transitively; hashes asked for some are theirs, from their closure\'s own only', JSON.stringify([...closureOf(lib, ['a', 'gone'])].sort()) === '["a","b","c"]' && JSON.stringify(part) === JSON.stringify({ a: before.a }));
  // a variant that swaps an instance to another component names it in its set (`icon.component`): placed too
  { const swaps = { A: { folder: 'a', anatomy: { root: {}, icon: { kind: 'instance', component: 'Icon' } }, variants: [{ when: { loading: true }, set: { 'icon.component': 'S' } }] }, S: { folder: 's', anatomy: { root: {} } }, Icon: { folder: 'icon', anatomy: { root: {} } } };
    ok('closureOf: a component a variant swaps in is placed by it', JSON.stringify([...closureOf(swaps, ['a'])].sort()) === '["a","icon","s"]'); }
  // placed by its Figma key under another name, or by its name in another case, as the drawing resolves it
  { const keyed = { A: { folder: 'a', anatomy: { root: {}, g: { kind: 'instance', component: 'chevron-up', key: 'k1' } }, variants: [{ set: { 'g.component': 'other-name', 'g.key': 'k2' } }] }, 'Icons/chevron-up': { component: 'Icons/chevron-up', folder: 'chev', figma: { key: 'k1' }, anatomy: { root: {} } }, 'Icons/x': { component: 'Icons/x', folder: 'x', figma: { key: 'k2' }, anatomy: { root: {} } }, Lower: { component: 'Lower', folder: 'low', anatomy: { root: {} } }, B: { folder: 'b', anatomy: { root: {}, l: { kind: 'instance', component: 'lower' } } } };
    ok('closureOf: a component placed by its key, or by its name in another case, is placed', JSON.stringify([...closureOf(keyed, ['a'])].sort()) === '["a","chev","x"]' && JSON.stringify([...closureOf(keyed, ['b'])].sort()) === '["b","low"]'); }
  // a variant that places a part by its key alone, the part's name kept (a copy deleted from the file): that main placed too
  { const keyOnly = { A: { folder: 'a', anatomy: { root: {}, m: { kind: 'instance', component: 'Menu', key: 'k1' } }, variants: [{ when: { state: 'warning' }, set: { 'm.key': 'k-old' } }] }, Menu: { component: 'Menu', folder: 'menu', figma: { key: 'k1', name: 'Menu' }, anatomy: { root: {} } }, 'Menu (deleted k-old)': { component: 'Menu (deleted k-old)', folder: 'menu-deleted', figma: { key: 'k-old', name: 'Menu' }, anatomy: { root: {} } } };
    ok('closureOf: a main a variant places by its key alone is placed', JSON.stringify([...closureOf(keyOnly, ['a'])].sort()) === '["a","menu","menu-deleted"]', JSON.stringify([...closureOf(keyOnly, ['a'])])); }
  { const slow = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-')), 'chrome'); fs.writeFileSync(slow, '#!/bin/sh\nsleep 3; echo Chrome 99.0\n'); fs.chmodSync(slow, 0o755);
    const t0 = Date.now(), v = chromeVersion(slow, 300);
    ok('a Chrome that does not answer its version in time is none, never a hang', v === '' && Date.now() - t0 < 2500);
    fs.rmSync(path.dirname(slow), { recursive: true, force: true }); }
  { const said = [], t = await todayOf('no-such-project', { projectDir: os.tmpdir(), paths: {} }, [], (l) => said.push(l));
    ok('the installed Chrome and the browser leg\'s reader are read though the self leg\'s inputs cannot be: the browser leg stays checked, and why they could not be is kept for measure', Object.hasOwn(t, 'chrome') && /^[0-9a-f]{40}$/.test(t.browserReader) && !t.inputs && /inputs not checked/.test(said[0] || '') && typeof t.selfUnchecked === 'string' && t.selfUnchecked.length > 0); }
  // (2026-12-17: the Figma leg's inputs, every component's drawing hashed, were half of --stale-today's time on the self
  // and second legs, which never read them)
  { const t = await todayOf('no-such-project', { projectDir: os.tmpdir(), paths: {} }, [], () => {}, { figma: false }), all = await todayOf('no-such-project', { projectDir: os.tmpdir(), paths: {} }, [], () => {});
    const { staleToday } = await import('./eval.mjs');
    ok('todayOf { figma: false } leaves the Figma leg\'s inputs out, the rest kept; staleToday asks it so', !('figma' in t) && !('figmaUnchecked' in t) && ('figma' in all || 'figmaUnchecked' in all)
      && Object.hasOwn(t, 'chrome') && /^[0-9a-f]{40}$/.test(t.browserReader) && typeof t.selfUnchecked === 'string' && /todayOf\(label, where, names, \(\) => \{\}, \{ figma: false \}\)/.test(String(staleToday)), JSON.stringify([Object.keys(t), Object.keys(all)])); }
  ok('a Chrome major read from its version line, none from none', chromeMajor('Google Chrome 158.0.8127.37\n') === 158 && chromeMajor('') === null);
  ok('and a change all share moves every one', Object.keys(before).every((f) => closureHashes(lib, { a: '1', b: '1', c: '1', d: '1' }, 't')[f] !== before[f]));
}

// (review 2026-12-03) a row inside a placed Button is the Button's own only where the Button's reading is current: one
// whose own reading is stale or failed measures nothing of today's, so the placing component keeps the row
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-own-'));
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x)); };
  const btn = { contract: 1, component: 'Button', props: {}, anatomy: { root: { kind: 'container', width: 'hug' }, content: { kind: 'container', parent: 'root', width: 'hug' } }, variants: [] };
  const foot = { contract: 1, component: 'Footer', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  put(path.join(home, 'components', 'button', 'contract.json'), btn); put(path.join(home, 'components', 'footer', 'contract.json'), foot);
  const btnRead = { ...btn, anatomy: { ...btn.anatomy, content: { ...btn.anatomy.content, width: 'fill' } } };
  put(path.join(home, 'parity', 'from-code', 'footer.json'), { of: hashOf(foot), asFigma: { ...foot, anatomy: { ...foot.anatomy, 'b/content': { kind: 'container', parent: 'b', width: 'fill' } } } });
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  put(path.join(home, 'parity', 'from-code', 'button.json'), { of: hashOf(btn), asFigma: btnRead });
  const current = measure(where).legs.browser.footer;
  put(path.join(home, 'parity', 'from-code', 'button.json'), { asFigma: btnRead });
  const stale = measure(where).legs.browser.footer;
  ok('a row the placed component\'s current reading has is counted there; with that reading stale, the placing component keeps it',
    !current.rows.length && (current.owned || []).length === 1 && stale.rows.length === 1 && !stale.owned, JSON.stringify([current, stale]));
}
// rowKinds: a row's kind from what the stored figma.json records, never from how the row moved (round-trip's ruling,
// 2026-12-15: a held-out move passes the land's reading gate by mechanism, never by name)
{
  const { rowKinds, ROW_KINDS } = await import('./eval.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-kinds-'));
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x)); };
  const field = { contract: 1, component: 'Field', props: { value: { type: 'string', default: 'Label', figma: 'Value', sets: ['box/value'] }, more: { type: 'boolean', default: false, figma: 'More' } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, label: { kind: 'instance', parent: 'root', component: 'Label', with: { Text: 'Name' } }, list: { kind: 'slot', parent: 'root' } },
    variants: [{ when: { more: true }, add: { 'box/value': { kind: 'text', parent: 'box', content: '{value}' } } }] };
  put(path.join(home, 'components', 'field', 'contract.json'), field);
  put(path.join(home, 'components', 'field', 'figma.json'), { name: 'Field', props: { Value: 'TEXT', More: 'BOOLEAN', List: 'SLOT' }, slots: { List: { settings: {} } } });
  put(path.join(home, 'components', 'label', 'contract.json'), { contract: 1, component: 'Label', props: { text: { type: 'string', default: 'Label', figma: 'Text' } }, anatomy: { root: { kind: 'text', content: '{text}' } }, variants: [] });
  put(path.join(home, 'components', 'label', 'figma.json'), { name: 'Label', props: { Text: 'TEXT' } });
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const rows = [{ at: 'box/value.color', library: 'C/a', drawn: 'C/b' }, { at: 'box/value', library: null, drawn: { kind: 'text' } }, { at: 'label.with.Text', library: 'Name', drawn: null },
    { at: 'list.content', library: null, drawn: '{list}' }, { at: 'list/item', library: { kind: 'instance' }, drawn: null }, { at: 'props', library: JSON.stringify({ List: 'slot', More: 'boolean' }), drawn: JSON.stringify({ More: 'boolean' }) },
    { at: 'box.width', library: 'fill', drawn: 'hug' }, { at: 'props', library: { More: 'boolean' }, drawn: {} }];
  const k = rowKinds(where, 'field', rows);
  ok('rowKinds: a text a text property sets, and a placed instance whose component has a text property, with no default recorded, are text-default-unrecorded', k[0] === 'text-default-unrecorded' && k[1] === 'text-default-unrecorded' && k[2] === 'text-default-unrecorded', k);
  ok('…a slot layer, a part inside it and a props row differing in slot properties alone, with no slot layers recorded, are slot-layers-unrecorded', k[3] === 'slot-layers-unrecorded' && k[4] === 'slot-layers-unrecorded' && k[5] === 'slot-layers-unrecorded', k);
  ok('…and any other row has no kind: a field of a part no property sets, a props row differing in another property', k[6] === null && k[7] === null, k);
  // (the walk records the default and the slot's layers: the same rows are of no kind, so nothing in the rows decides it)
  put(path.join(home, 'components', 'field', 'figma.json'), { name: 'Field', props: { Value: 'TEXT', More: 'BOOLEAN', List: 'SLOT' }, textDefaults: { Value: 'Label' }, slots: { List: { settings: {}, layers: ['4:1'] } } });
  put(path.join(home, 'components', 'label', 'figma.json'), { name: 'Label', props: { Text: 'TEXT' }, textDefaults: { Text: 'Label' } });
  ok('…while the same rows of a component whose figma.json records its text defaults and its slots\' layers have no kind: the fact is the store\'s, never the row\'s', rowKinds(where, 'field', rows).every((x) => x === null), rowKinds(where, 'field', rows));
  // (2026-12-24: the reader lays a text out at Figma's whole px, so a room still off is a difference like any other)
  put(path.join(home, 'components', 'chip', 'contract.json'), { contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container', width: 360, layout: { direction: 'column' } }, box: { kind: 'container', parent: 'root', width: 'hug', absolute: { x: 165.5, end: 165.5 }, layout: { direction: 'column', gap: 4 } }, 'box/t': { kind: 'text', parent: 'box', width: 'hug', autoResize: 'width_and_height', content: 'slot' } }, variants: [] });
  put(path.join(home, 'components', 'chip', 'figma.json'), { name: 'Chip', props: {} });
  const room = [{ at: 'box.absolute.xRoom', library: 331, drawn: 331.18 }];
  ok('…a room beside auto-width texts that is off by less than 1 px has no kind on any leg: nothing takes it for rounding', ['self', 'second', undefined].every((leg) => rowKinds(where, 'chip', room, [], leg)[0] === null) && !('text-width-rounded' in ROW_KINDS), rowKinds(where, 'chip', room, [], 'self'));
  ok('…every kind it tags is one ROW_KINDS says, and a folder with no stored spec tags none', Object.keys(ROW_KINDS).length === 12 && k.filter(Boolean).every((x) => x in ROW_KINDS) && rowKinds(where, 'gone', rows).every((x) => x === null));
  // (2026-12-23: what a held-out move of the browser leg is made of, each kind from a list or the store, never from the row's size)
  { const { noFigmaField = () => null } = await import('./eval.mjs');
    ok('noFigmaField: a field every feature naming it gives no Figma field, the page\'s own cursor as a cursor; never one Figma has, nor one no feature names',
      ['flexShrink', 'cursor', 'elementCursor'].every((f) => noFigmaField(f) === true) && ['layout.gap', 'width', 'hyperlink', 'madeUp'].every((f) => noFigmaField(f) === false), ['flexShrink', 'cursor', 'elementCursor', 'layout.gap', 'width', 'hyperlink', 'madeUp'].map(noFigmaField));
    const css = (value, more = {}) => [{ from: 'css', value, computed: value, ...more }], said = { 'box.flexShrink': [{ from: 'initial', value: '1', computed: '1' }] };
    const shrink = { at: 'box.flexShrink', library: null, drawn: 1 }, kindOn = (r, leg, stated = said) => rowKinds(where, 'field', [r], [], leg, stated)[0];
    ok('…a row at such a field is no-figma-field on the browser leg, where the code alone states it', kindOn(shrink, 'browser') === 'no-figma-field', kindOn(shrink, 'browser'));
    ok('…and of no kind on another leg, where the design states a value, where the code states none, or at a field Figma has or no feature names',
      [[shrink, 'self'], [shrink, 'second'], [shrink, undefined], [{ ...shrink, library: 0 }, 'browser'], [{ ...shrink, library: 1, drawn: null }, 'browser'], [{ ...shrink, at: 'box.width' }, 'browser'], [{ ...shrink, at: 'box.madeUp' }, 'browser']].every(([r, leg]) => kindOn(r, leg) === null), null);
    // (report 1c0af3e0: a kind is a declaration the reading kept, never the field's name)
    const wait = { at: 'box.cursor', library: null, drawn: 'wait' };
    ok('…never one whose value the reading keeps no declaration of: a cursor no rule writes, a shrink that is not CSS\'s initial, a reading that keeps none',
      [[wait, said], [wait, { 'box.cursor': css('pointer') }], [{ ...shrink, drawn: 7 }, said], [shrink, null], [shrink, { 'root.flexShrink': said['box.flexShrink'] }]].every(([r, stated]) => kindOn(r, 'browser', stated) === null), null);
    ok('…and one it does: as the rule writes it, or as the page computed what the rule writes through a variable',
      [css('wait'), [{ from: 'css', value: 'var(--busy)', computed: 'wait' }]].every((x) => kindOn(wait, 'browser', { 'box.cursor': x }) === 'no-figma-field'), null);
    const link = { at: 'label.hyperlink', library: null, drawn: { type: 'URL', value: 'https://example.com/' } };
    ok('…a field a later walk began to read has no kind where the store records no release', kindOn(link, 'browser') === null, kindOn(link, 'browser'));
    // (stores no project registers: of one file its walk's release counts, of two neither's does; a registered one's is test-router.mjs's)
    { const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-walked-')), at = path.join(root, 'components'); fs.cpSync(path.join(home, 'components'), at, { recursive: true });
      const store = (meta, stated = said, row = link) => { put(path.join(root, 'tokens.json'), { _meta: meta }); return rowKinds({ projectDir: root, paths: { components: at } }, 'field', [row], [], 'browser', stated)[0]; };
      const walked = [{ sources: { A: { plugin: '0.100.0' } } }, { plugin: '0.100.0' }, { sources: { A: { plugin: '99.0.0' } } }, { plugin: '0.100.0', sources: { A: { plugin: '0.100.0' }, B: { plugin: '99.0.0' } } }].map((m) => store(m));
      ok('…it is field-unwalked where the file\'s own walk is recorded older than the field, never newer, nor by another file\'s walk', JSON.stringify(walked) === JSON.stringify(['field-unwalked', 'field-unwalked', null, null]) && store({ plugin: '0.100.0' }, null) === 'field-unwalked', walked);
      const wave = { at: 'label.textDecorationStyle', library: null, drawn: 'wavy' };
      ok('…one CSS has a property for only with the declaration it came from', store({ plugin: '0.100.0' }, said, wave) === null && store({ plugin: '0.100.0' }, { 'label.textDecorationStyle': css('wavy') }, wave) === 'field-unwalked', null);
      fs.rmSync(root, { recursive: true, force: true }); }
    // (report 1c0af3e0: an assist on a prop is its kind only with what proves it, kept at the prop: never by its mark alone)
    const proof = (from, at = 'props.more') => ({ [at]: [{ from, prop: 'more' }] }), RIGHT = [['joined-prop', 'code', 'joined-prop-assisted'], ['joined-prop', 'moves', 'joined-prop-assisted'], ['empty-shows', 'moves', 'empty-prop-assisted'], ['design-prop-for-words', 'words', 'worded-prop-assisted']];
    ok('…each assist a reading marks has its own kind, on any leg, a prop\'s with what proves it; one no kind names has none',
      [['design-zero-token', null, 'zero-token-assisted'], ...RIGHT, ['design-entry-text', null, 'entry-text-assisted'], ['made-up', 'code', null]].every(([assisted, from, kind]) => ['self', 'browser'].every((leg) => kindOn({ at: 'props.more', assisted }, leg, from && proof(from)) === kind))
      && kindOn({ at: 'props.more.default', assisted: 'empty-shows' }, 'browser', proof('moves')) === 'empty-prop-assisted', null);
    const wrong = RIGHT.flatMap(([assisted, from]) => [null, {}, { 'props.more': [] }, proof(from, 'props.other')].map((s) => [assisted, s])).concat([['empty-shows', proof('code')], ['design-prop-for-words', proof('code')], ['design-prop-for-words', proof('moves')], ['joined-prop', proof('words')]])
      .map(([assisted, s]) => [assisted, s, kindOn({ at: 'props.more', assisted }, 'browser', s), rowKinds(where, 'gone', [{ at: 'props.more', assisted }], [], 'browser', s)[0]]).filter(([, , a, b]) => a !== null || b !== null);
    ok('…never by its mark alone: none kept, none found, another prop\'s, or one that proves another assist', !wrong.length, JSON.stringify(wrong));
  }
  // (a part scaled with a box of three such texts, 50 in the design and 48.6 in code: the rounding and a true narrowing read
  // the same where no text of the code was measured, so the row is named and never a gap that is set aside)
  put(path.join(home, 'components', 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', width: 'hug', layout: { direction: 'row' } }, mark: { kind: 'graphic', parent: 'root', width: 50, position: 'absolute', absolute: { x: 0, end: 50 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, ...Object.fromEntries(['a', 'b', 'c'].map((n) => [n, { kind: 'text', parent: 'root', width: 'hug', autoResize: 'width_and_height', content: n }])) }, variants: [] });
  put(path.join(home, 'components', 'tag', 'figma.json'), { name: 'Tag', props: {} });
  const { isSameApartFromGaps: apart } = await import('./eval.mjs'), narrowed = [{ at: 'mark.width', library: 50, drawn: 48.6 }], nk = rowKinds(where, 'tag', narrowed, [], 'self');
  ok('text-width-unmeasured: a part scaled with auto-width texts and narrower in code is named, never set aside as the rounding: no text of the code was measured', nk[0] === 'text-width-unmeasured' && nk[0] in ROW_KINDS && !apart({ rows: narrowed, kinds: nk, assisted: {}, combinations: 1, unsaid: [] }), nk);
  // (S2 NG-b: a row at a place the generated file's gap list holds, as the reading's `unsaid` says (to-markup unsaidIn),
  // is generator-unsaid: a props row differing only in props the list leaves without a default, a row at or inside a part
  // the list names, a text such a prop sets, and the list's own entries; never a row the list does not reach)
  const unsaid = [{ at: 'props.more', kind: 'no-default' }, { at: 'label', kind: 'unread-library' }, { at: 'props.value', kind: 'no-default' }];
  const gen = [{ at: 'props', library: { More: 'boolean', Value: 'string' }, drawn: {} }, { at: 'label.width', library: 'fill', drawn: 'hug' }, { at: 'label/inner.color', library: 'C/a', drawn: null },
    { at: 'box/value.content', library: '{value}', drawn: '' }, { at: 'props.more', unsaid: 'no-default' }, { at: 'props', library: { More: 'boolean', Other: 'string' }, drawn: {} }, { at: 'box.width', library: 'fill', drawn: 'hug' }];
  const g = rowKinds(where, 'field', gen, unsaid);
  ok('…a row the generated file\'s gap list reaches (a props row of its unsaid props alone, a part it names and its insides, a text its unsaid prop sets, its own entry) is generator-unsaid', g.slice(0, 5).every((x) => x === 'generator-unsaid'), g);
  ok('…while a props row moved by another prop too, and a part it does not name, are not; and with no gap list given, none but the list\'s own entry is', g[5] === null && g[6] === null && rowKinds(where, 'field', gen).every((x, i) => (x === 'generator-unsaid') === (i === 4)), g);
  // (S2's tier, 2026-12-15: withKinds writes each self and second reading's row kinds, given its gap list, as rowKinds
  // tags them; a reading with no row, a stale one and the Figma leg's are given none)
  { const { withKinds } = await import('./eval.mjs');
    const m = withKinds(where, { legs: { self: { field: { rows: gen.slice(0, 4), unsaid } }, second: { field: { rows: [], unsaid }, gone: { rows: gen, stale: 'x' } }, figma: { field: { rows: gen } } } });
    ok('withKinds: a self or second reading\'s rows are given their kinds by its gap list; one with no row, a stale one and a Figma reading none',
      JSON.stringify(m.legs.self.field.kinds) === JSON.stringify(g.slice(0, 4)) && !m.legs.second.field.kinds && !m.legs.second.gone.kinds && !m.legs.figma.field.kinds, m.legs); }
  // (S2 NG-a: a reading keeps a value the code wrote raw, so a row of a token against a plain number or colour is
  // raw-against-token, and an entry assisted by design-zero-token is zero-token-assisted, each from the row alone, with
  // or without a stored spec; a token against a token, a var() or an assisted entry of another rule is neither)
  const shapes = [{ at: 'ring.radius', library: 'Corner radius/full', drawn: 995 }, { at: 'box.background', library: 'rgba(1, 2, 3, 1)', drawn: 'C/a' }, { at: 'variants.1.add.ring.radius', assisted: 'design-zero-token' },
    { at: 'box.color', library: 'C/a', drawn: 'C/b' }, { at: 'box.radius', library: 'R/4', drawn: 'var(--r-4)' }, { at: 'root.width', assisted: 'design-room' }, { at: 'box.width', library: 'fill', drawn: 4 }];
  const sk = rowKinds(where, 'field', shapes), skGone = rowKinds(where, 'gone', shapes);
  ok('…a token against a plain number or colour is raw-against-token and a design-zero-token entry is zero-token-assisted, with or without a stored spec',
    sk[0] === 'raw-against-token' && sk[1] === 'raw-against-token' && sk[2] === 'zero-token-assisted' && JSON.stringify(skGone.slice(0, 3)) === JSON.stringify(sk.slice(0, 3)), [sk, skGone]);
  ok('…while a token against a token, against a var(), another rule\'s assisted entry and a word against a number are neither', sk.slice(3).every((x) => x === null) && skGone.slice(3).every((x) => x === null), sk);
  fs.rmSync(home, { recursive: true, force: true });
}
// two properties of one name on a placed instance, whose values its contract says as a gap alone (derive's twin-props): no
// `with` holds them, so no generated file says them, and a reading that lost both counted strictly the same
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-twins-')), comps = path.join(home, 'components');
  const chip = { contract: 1, component: 'Chip', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 8, height: 8 } } };
  const read = (gaps) => {
    const c = { contract: 1, component: 'Host', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 8, height: 8 }, chip: { kind: 'instance', parent: 'root', component: 'Chip', order: 0 } }, ...(gaps && { unstated: { gaps, assisted: {} } }) };
    for (const [f, x] of [['host', c], ['chip', chip]]) { fs.mkdirSync(path.join(comps, f), { recursive: true }); fs.writeFileSync(path.join(comps, f, 'contract.json'), JSON.stringify(x)); }
    const reading = { ...c, asFigma: c };
    for (const leg of ['self', 'self2']) { const at = path.join(home, 'round-trip', leg, 'from-code'); fs.mkdirSync(at, { recursive: true }); fs.writeFileSync(path.join(at, 'host.json'), JSON.stringify(reading)); }
    fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { host: { hash: hashOf(c) } }, second: { host: { hash: hashOf(c) } } }));
    const { self, second } = measure({ projectDir: home, paths: { components: comps } }, ['host']).legs;
    return [self.host, second.host].map((x) => (x.unsaid || []).filter((u) => u.kind === 'twin-props').map((u) => u.at));
  };
  const at = 'chip #Title#1:1=a, Title#1:2=false', got = [read([{ at, kind: 'twin-props', why: 'w' }]), read(null)];
  ok('two properties of one name a contract says as its gap are counted unsaid on the self and second legs, so neither leg is strictly the same',
    JSON.stringify(got) === JSON.stringify([[[at], [at]], [[], []]]) && !isStrict({ rows: [], assisted: {}, unsaid: [{ at, kind: 'twin-props' }] }), got);
  fs.rmSync(home, { recursive: true, force: true });
}
// (2026-12-24: the count asked the stored contract, so a text the page drew at its served face's own line was counted as one
// whose line height nothing states, and a component read whole was no longer strict)
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-lined-')), comps = path.join(home, 'components'), sheet = path.join(home, 'faces.css');
  const c = { contract: 1, component: 'Host', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 20 }, label: { kind: 'text', parent: 'root', order: 0, content: 'AI', typography: 'literal 12/0 regular Synthetic Line' } } };
  put(path.join(comps, 'host', 'contract.json'), JSON.stringify(c)); put(path.join(home, 'face.ttf'), face('Synthetic Line', { ascender: 1100 }));
  put(sheet, "@font-face { font-family: 'Synthetic Line'; font-weight: 400; src: url('./face.ttf'); }");
  for (const leg of ['self', 'self2']) put(path.join(home, 'round-trip', leg, 'from-code', 'host.json'), JSON.stringify({ ...c, asFigma: c }));
  put(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { host: { hash: hashOf(c) } }, second: { host: { hash: hashOf(c) } } }));
  const lines = (stylesheets) => { const { self, second } = measure({ projectDir: home, paths: { components: comps, ...(stylesheets && { stylesheets }) } }, ['host']).legs;
    return [self.host, second.host].map((x) => (x.unsaid || []).filter((u) => u.kind === 'line-height').length).join(); };
  const got = [lines([sheet]), lines(null)];
  ok('a text at Auto line height the page draws at its served face\'s own line is not counted unsaid on either leg, and one whose face is not served is', got.join('|') === '0,0|1,1', got);
  fs.rmSync(home, { recursive: true, force: true });
}
// the project's own icon drawn in place (to-markup's svg data-own-icon, from-code ownIconsRead's `ownIcons`) is one mark
// on the self and second legs: its box, size and colour compared, its design's insides never walked (the person's ruling
// of 2026-12-15: two projects' icons read `icon/g (missing)` though drawn)
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-own-icon-'));
  const comps = path.join(home, 'components', 'button');
  fs.mkdirSync(comps, { recursive: true });
  const c = { contract: 1, component: 'Button', props: {}, variants: [], anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', width: 20, height: 20, order: 0 },
    'icon/g': { kind: 'graphic', parent: 'icon', order: 0, width: 13.33, height: 13.33, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'Icon/inverse' } } };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const selfAt = path.join(home, 'round-trip', 'self', 'from-code'), secondAt = path.join(home, 'round-trip', 'self2', 'from-code');
  fs.mkdirSync(selfAt, { recursive: true }); fs.mkdirSync(secondAt, { recursive: true });
  const mark = (background) => ({ ...c, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', width: 20, height: 20, order: 0, background } } });
  const legs = (reading) => {
    fs.writeFileSync(path.join(selfAt, 'button.json'), JSON.stringify(reading));
    fs.writeFileSync(path.join(secondAt, 'button.json'), JSON.stringify(reading));
    fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { button: { hash: hashOf(c) } }, second: { button: { hash: hashOf(reading.asFigma) } } }));
    const m = measure(where, ['button']);
    return { self: m.legs.self.button, second: m.legs.second.button };
  };
  const rowsAt = (x) => [...x.rows, ...(x.left || [])].map((r) => r.at);
  const open = legs({ asFigma: mark('Icon/inverse') });
  ok('an icon the markup draws open (no ownIcons) and the reading lacks the insides of is still read missing them', rowsAt(open.self).includes('icon/g'), rowsAt(open.self));
  const inPlace = legs({ asFigma: mark('Icon/inverse'), ownIcons: ['icon'] });
  ok('…the project\'s own icon drawn in place is one mark: its design\'s glyph is not walked, so no row there', inPlace.self.rows.length === 0 && !rowsAt(inPlace.self).length && inPlace.second.rows.length === 0, rowsAt(inPlace.self));
  const recoloured = legs({ asFigma: mark('Icon/other'), ownIcons: ['icon'] });
  ok('…and its colour is still compared, as a mark\'s', recoloured.self.rows.map((r) => r.at).join() === 'icon.background', recoloured.self.rows);
  // (the icon's own colour said two ways, ownColourRows: none on one side, the colour its component draws it in on the
  // other; another colour, another mark, or a reading of no icon in place, stays a row)
  const { ownColourRows } = await import('./eval.mjs');
  const placing = { ...c, glyphs: [{ component: 'Icon/plus', key: 'kp', glyph: 'Icon/strong' }], anatomy: { ...c.anatomy, icon: { ...c.anatomy.icon, key: 'kp' } } };
  const mainsOf = createRequire(import.meta.url)('./derive.cjs').byComponentName([placing]);
  const row = (library, drawn = null) => ({ at: 'icon.background', library, drawn, whens: [{}] });
  ok('ownColourRows: the own icon drawn in place, its own colour on one side and none on the other, either way round, is no row; another colour, another mark or a reading of no icon in place is',
    ownColourRows([row('Icon/strong'), row(null, 'Icon/strong')], placing, { ownIcons: ['icon'] }, mainsOf).length === 0 && ownColourRows([row('Icon/other'), row(null, 'Icon/other'), row('Icon/strong', 'Icon/other')], placing, { ownIcons: ['icon'] }, mainsOf).length === 3
    && ownColourRows([row('Icon/strong')], placing, { ownIcons: ['other'] }, mainsOf).length === 1 && ownColourRows([row('Icon/strong')], placing, {}, mainsOf).length === 1);
  fs.rmSync(home, { recursive: true, force: true });
}
// measure: a reading from code compared with the official contract by value; no reading, not measured and said
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const comps = path.join(home, 'components', 'tag');
  fs.mkdirSync(comps, { recursive: true }); fs.mkdirSync(path.join(home, 'parity', 'from-code'), { recursive: true });
  const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', background: 'C/a' } }, variants: [] };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  let m = measure(where);
  ok('no reading from code: not measured, and said why', /no reading from code/.test(m.legs.browser.tag.skipped) && /not drawn/.test(m.legs.figma.tag.skipped));
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ asFigma: { ...c, anatomy: { root: { kind: 'container', background: 'C/b' } } } }));
  m = measure(where);
  ok('a reading that differs is a row with both values', m.legs.browser.tag.rows.length === 1 && m.legs.browser.tag.rows[0].library === 'C/a' && m.legs.browser.tag.rows[0].drawn === 'C/b');
  ok('a reading from code with no fingerprint is stale', /before readings were fingerprinted/.test(m.legs.browser.tag.stale));
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), asFigma: c }));
  ok('a reading from code taken against today\'s contract is current', !measure(where).legs.browser.tag.stale);
  ok('a reading from code taken before its Chrome was recorded is stale once the installed one is known', /before its Chrome was recorded/.test(measure(where, [], { chrome: 158 }).legs.browser.tag.stale));
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), chrome: 158, asFigma: c }));
  ok('a reading from code under the installed Chrome is current; under another major, stale', !measure(where, [], { chrome: 158 }).legs.browser.tag.stale && /taken under Chrome 158, 159 installed now/.test(measure(where, [], { chrome: 159 }).legs.browser.tag.stale));
  // the reader's code is part of what a reading from code measures, as the self leg's: one read by other code is stale
  ok('a reading from code taken before its reader was recorded is stale once today\'s reader is known', /before its reader's code was recorded/.test(measure(where, [], { chrome: 158, browserReader: 'r1' }).legs.browser.tag.stale));
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), chrome: 158, reader: 'r1', asFigma: c }));
  ok('a reading from code when today\'s reader could not be hashed is stale, as the self leg\'s is', /its reader could not be checked today \(boom\)/.test(measure(where, [], { chrome: 158, browserUnchecked: 'boom' }).legs.browser.tag.stale));
  ok('a reading from code by today\'s reader is current; by other reader code, stale', !measure(where, [], { chrome: 158, browserReader: 'r1' }).legs.browser.tag.stale && measure(where, [], { chrome: 158, browserReader: 'r2' }).legs.browser.tag.stale === 'read by other reader code than today\'s');
  // report 1c0af3e0: a reading taken before one kept the declaration each value came from (`stated`), holding a row only the
  // code states, is refused as old, under a push's pin too: never excused, never the component's loss
  { const at = (more, extra, c0 = c) => { fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c0), chrome: 158, reader: 'r1', ...more, asFigma: { ...c, anatomy: { root: { ...c.anatomy.root, ...extra } } } })); return measure(where, [], { chrome: 158, browserReader: 'r2' }, { pinned: true }).legs.browser.tag; };
    for (const extra of [{ cursor: 'pointer' }, { flexShrink: 3 }]) { const [k, v] = Object.entries(extra)[0], old = at({}, extra), kept = at({ stated: { [`root.${k}`]: [{ from: 'css', value: String(v), computed: String(v) }] } }, extra), none = at({ stated: {} }, extra);
      ok(`a reading with no \`stated\` and a ${k} only the code states is refused as old under a pin; one that keeps it, or keeps none, is judged`, old.rows.length === 1 && /before a reading kept the declaration/.test(old.stale) && kept.rows.length === 1 && !kept.stale && !none.stale, JSON.stringify([old, kept, none])); }
    ok('…and an old reading with no such row stands', !at({}, {}).stale && !at({}, { background: 'C/b' }).stale);
    // (and one whose assist on a prop says nothing of what proves it: old; one that looked and found none is judged)
    const marked = ['joined-prop', 'empty-shows', 'design-prop-for-words'].map((rule) => [{ assisted: { [rule]: ['props.a'] } }, { stated: {}, assisted: { [rule]: ['props.a'] } }, { stated: { 'props.a': [] }, assisted: { [rule]: ['props.a.default'] } }].map((more) => /before a reading kept what proves an assist/.test(at(more, {}).stale || '')));
    ok('a reading that marks an assist on a prop and says nothing of its proof is refused as old under a pin; one that says it found none is judged', JSON.stringify(marked) === JSON.stringify(Array(3).fill([true, true, false])) && !at({ assisted: { 'design-swaps': ['props.a'] } }, {}).stale, JSON.stringify(marked));
    { const legs = (more) => { for (const l of ['self', 'self2']) { const d = path.join(home, 'round-trip', l, 'from-code'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'tag.json'), JSON.stringify({ of: hashOf(c), chrome: 158, ...more, contract: c, asFigma: c })); }
        const f = path.join(home, 'round-trip', 'taken.json'), was = fs.existsSync(f) ? fs.readFileSync(f) : null; fs.writeFileSync(f, JSON.stringify({ self: { tag: { hash: hashOf(c) } }, second: { tag: { hash: hashOf(c) } } }));
        const { self, second } = measure(where).legs; if (was) fs.writeFileSync(f, was); else fs.rmSync(f); for (const l of ['self', 'self2']) fs.rmSync(path.join(home, 'round-trip', l), { recursive: true }); return [self.tag.stale || null, second.tag.stale || null]; };
      const old = legs({ assisted: { 'joined-prop': ['props.a'] } }), kept = legs({ assisted: { 'joined-prop': ['props.a'] }, stated: { 'props.a': [] } });
      ok('…on the self and second legs too', /before a reading kept what proves an assist/.test(old[0]) && /before a reading kept what proves an assist|its first reading is stale/.test(old[1]) && !kept[0] && !kept[1], JSON.stringify([old, kept])); }
    fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), chrome: 158, reader: 'r1', asFigma: c })); }
  { const { readerCode } = await import('./from-code.mjs');
    ok('from-code\'s reader hash covers its import closure less the run gates, and skipping the generators gives the self leg\'s', /^[0-9a-f]{40}$/.test(readerCode()) && readerCode() === readerCode() && readerCode(['to-markup.mjs', 'to-code.mjs']) !== readerCode()); }
  // the files that only decide whether a run goes ahead are left out of the hash, and still exist where it names them
  { const { readerCode, NOT_READING } = await import('./from-code.mjs');
    const tools = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
    const { importClosure } = await import('../shared/import-closure.mjs'), entry = [path.join(tools, 'component-contract', 'from-code.mjs')];
    const whole = importClosure(entry), less = importClosure(entry, new Set(NOT_READING.map((x) => path.join(tools, x))));
    ok('the reader hash leaves out exactly the run gates, each one from-code reaches, and nothing reached only through them', JSON.stringify(whole.filter((f) => !less.includes(f)).map((f) => path.relative(tools, f)).sort()) === JSON.stringify([...NOT_READING].sort()));
    // (in a copy of the closure, never the live files: a suite beside this one loaded one as it was written, and died; the door went red on it twice, 2027-01-01)
    const copy = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reader-code-'))), inCopy = (f) => path.join(copy, 'tools', path.relative(tools, f)), touch = (x) => fs.appendFileSync(path.join(copy, 'tools', x), '\n// changed\n');
    try {
    for (const f of whole) { fs.mkdirSync(path.dirname(inCopy(f)), { recursive: true }); fs.copyFileSync(f, inCopy(f)); }
    const { readerCode } = await import(pathToFileURL(inCopy(entry[0])).href), before = readerCode();
    NOT_READING.forEach(touch); ok('a change to the lock, the write guard, its green tags, the run\'s base, the closure walk or what only they reach leaves the reader hash as it was', NOT_READING.length === 11 && readerCode() === before);
    touch('parity/values.mjs'); ok('a change to code a reading runs through still moves the reader hash', readerCode() !== before);
    } finally { fs.rmSync(copy, { recursive: true, force: true }); } }
  // a land that touches only the drawer (to-figma, the offline twin, the cloud drawing) moves no reading from code (report c7d05be0)
  { const { importClosure } = await import('../shared/import-closure.mjs');
    const here = path.dirname(new URL(import.meta.url).pathname), reads = importClosure([path.join(here, 'from-code.mjs')]).map((f) => path.basename(f));
    ok('from-code\'s reader closure holds no drawer file, so a drawer-only land leaves the browser, self and second readings current', ['to-figma.mjs', 'offline-figma.mjs', 'cloud-draw.mjs'].every((f) => !reads.includes(f)), reads.filter((f) => /figma|draw/.test(f)).join()); }
  // the self leg: a reading with no fingerprint, or of another contract, is measured and said stale; one of today's is not
  const selfDir = path.join(home, 'round-trip', 'self', 'from-code');
  fs.mkdirSync(selfDir, { recursive: true });
  fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ asFigma: c }));
  m = measure(where);
  ok('a reading taken before fingerprints is measured and stale', m.legs.self.tag.rows.length === 0 && /before readings were fingerprinted/.test(m.legs.self.tag.stale));
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } }, figma: { tag: { hash: hashOf(c), kept: true } } }));
  fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [], combinations: 1 }));
  m = measure(where);
  ok('a reading of today\'s contract is current; one kept from an earlier drawing is stale', !m.legs.self.tag.stale && /kept from an earlier drawing/.test(m.legs.figma.tag.stale));
  // a library walked 10 or more plugin releases before today's is no measure of the Figma leg: stale, said, never counted as defects (report b78c61e7)
  { const { behindRefusal } = await import('./eval.mjs');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'behind-')), f = path.join(dir, 'tokens.json');
    fs.writeFileSync(f, JSON.stringify({ _meta: { plugin: '0.86.0' } }));
    const d = behindRefusal(f, '0.107.0', true), w = behindRefusal(f, '0.107.0', false);
    fs.writeFileSync(f, JSON.stringify({ _meta: { plugin: '0.107.0' } }));
    ok('a draw of a library walked behind today\'s plugin is refused before it starts, another run warned, a current or storeless one let be',
      d && d.refuse && /retake the snapshot/.test(d.said) && w && !w.refuse && behindRefusal(f, '0.107.0', true) === null && behindRefusal(path.join(dir, 'none.json'), '0.107.0', true) === null);
  }
  { const { libraryBehind } = await import('./eval.mjs');
    const { ARRIVALS } = createRequire(import.meta.url)('../snapshot/store.cjs');
    ok('store.cjs names the arrival releases alignReleases steps at, the thirteen it carries', ARRIVALS.join() === '0.101.0,0.102.0,0.104.0,0.106.0,0.108.0,0.111.0,0.114.0,0.115.0,0.121.0,0.122.0,0.124.0,0.130.0,' + createRequire(import.meta.url)('../snapshot/spec.cjs').DEFAULTS_RELEASE);
    ok('a library walked before an arrival release the plugin has is behind, naming the release; one walked at or past every such release, or before releases the plugin lacks, is not',
      /^library walked by 0\.86\.0, plugin is 0\.107\.0 \(it records what 0\.101\.0, 0\.102\.0, 0\.104\.0, 0\.106\.0 began recording\): retake/.test(libraryBehind({ _meta: { plugin: '0.86.0' } }, '0.107.0'))
      && /what 0\.106\.0 began/.test(libraryBehind({ _meta: { plugin: '0.105.0' } }, '0.107.0')) && !/0\.111\.0/.test(libraryBehind({ _meta: { plugin: '0.105.0' } }, '0.107.0'))
      && libraryBehind({ _meta: { plugin: '0.106.0' } }, '0.107.0') === null && libraryBehind({ _meta: { plugin: '0.107.0' } }, '0.107.0') === null
      && libraryBehind({ _meta: { plugin: '0.114.0' } }, '0.114.0') === null && /0\.114\.0 began/.test(libraryBehind({ _meta: { plugin: '0.113.0' } }, '0.114.0'))
      && /by 0\.100\.0/.test(libraryBehind({ _meta: { plugin: '0.113.0', sources: { f: { plugin: '0.100.0' } } } }, '0.114.0'))
      && libraryBehind({ _meta: {} }, '0.107.0') === null && libraryBehind({ _meta: { plugin: '0.86.0' } }, undefined) === null);
    fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } }, figma: { tag: { hash: hashOf(c) } } }));
    ok('a Figma reading of a library walked far behind is stale with that said, though nothing else moved; a current library leaves it as it was',
      /retake the snapshot/.test(measure(where, [], { libraryBehind: libraryBehind({ _meta: { plugin: '0.86.0' } }, '0.107.0') }).legs.figma.tag.stale) && !/retake/.test(measure(where).legs.figma.tag.stale || ''));
    // under a push, the plugin moving past the walk is the toolkit's: a reading drawn by a walk the library was not behind is
    // pinned, said; one drawn while already behind, or recording no walk, stays stale; by hand it is stale as before
    { const lib = { _meta: { plugin: '0.118.1' } }, behind = { libraryBehind: libraryBehind(lib, '0.123.0'), libraryBehindAt: (p) => libraryBehind(lib, p) };
      const takenAt = (walk) => fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } }, figma: { tag: { hash: hashOf(c), toolkit: 'abcdef1234', ...(walk && { drawnFrom: { walk } }) } } }));
      takenAt('0.118.1'); const pushAt = measure(where, [], behind, { pinned: true }).legs.figma.tag, handAt = measure(where, [], behind).legs.figma.tag;
      takenAt('0.122.0'); const pushLate = measure(where, [], behind, { pinned: true }).legs.figma.tag;
      takenAt(null); const pushNone = measure(where, [], behind, { pinned: true }).legs.figma.tag;
      ok('under a push, a Figma reading drawn by a walk the library was not behind is pinned (said with the release), not stale; drawn while behind, or with no walk recorded, it stays stale; by hand it is stale',
        !pushAt.stale && /pinned to abcdef123, toolkit moved: library walked by 0\.118\.1, plugin is 0\.123\.0/.test(pushAt.pinned || '')
        && /retake the snapshot/.test(handAt.stale || '') && /retake the snapshot/.test(pushLate.stale || '') && /retake the snapshot/.test(pushNone.stale || ''));
      fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } }, figma: { tag: { hash: hashOf(c) } } })); } }
  // a stale reading measures other inputs than today's: never the same, not measured in the headline, said `stale N`
  // (2026-11-30: every Figma reading was stale and 31 counted the same)
  { const said = []; const log = console.log; console.log = (l) => said.push(l);
    try { (await import('./eval.mjs')).report('lib', { legs: { figma: m.legs.figma } }); } finally { console.log = log; }
    ok('a stale reading with no row is not the same: the headline counts it stale, not measured', !isSame(m.legs.figma.tag) && !isSame({ rows: [], stale: 'x' }) && isSame({ rows: [] })
      && said.some((l) => /^lib figma: (strictly \d+ of 1 the same; 0 counting guesses|not known strictly; 0 of 1 the same counting guesses);.*measured 0 of 1;.*; stale 1, not measured \(kept from an earlier drawing/.test(l)), said);
    const said2 = []; console.log = (l) => said2.push(l);
    try { (await import('./eval.mjs')).report('lib', { legs: { figma: { tag: { ...m.legs.figma.tag, rows: [{ at: 'name', library: 'a', drawn: 'b' }] } } } }); } finally { console.log = log; }
    ok('the headline\'s causes and rows count only the readings not stale', said2.some((l) => /; 0 causes, 0 differing rows/.test(l)), said2); }
  // (2026-12-01, review: roundTrip's notCompared, a field one side does not state, was kept by nothing and said nowhere)
  { fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [], combinations: 1, notCompared: ['props.Items.settings (the library states none)'] }));
    const nm = measure(where), said = [], log = console.log; console.log = (l) => said.push(l);
    try { (await import('./eval.mjs')).report('lib', { legs: { figma: nm.legs.figma } }); } finally { console.log = log; fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [], combinations: 1 })); }
    ok('a stored reading\'s notCompared is carried into the leg and said beside its rows as `not compared: …`',
      JSON.stringify(nm.legs.figma.tag.notCompared) === '["props.Items.settings (the library states none)"]' && said.includes('  tag: not compared: props.Items.settings (the library states none)'), said); }
  // the Figma leg's geometry rows are its rows too: a drawing the contract compare calls the same is not, with one
  const geo = { at: 'Size=md/Label.x', library: 36, drawn: 44 };
  fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [geo], combinations: 1 }));
  ok('a geometry row is a row of the Figma leg', JSON.stringify(measure(where).legs.figma.tag.rows) === JSON.stringify([geo]));
  // one whose geometry was not compared (read before it was kept, or no stored figma.json) is not measured, never 0
  fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], combinations: 1 }));
  // (as a reading taken before fingerprints is: measured with its rows, said stale, so --check holds it as before)
  const lacking = measure(where).legs.figma.tag;
  ok('a reading with no geometry is measured with its rows and stale, said why', Array.isArray(lacking.rows) && lacking.rows.length === 0 && /taken before geometry was compared, draw again/.test(lacking.stale), lacking);
  ok('a reading with no geometry is never the same, whatever its other rows', !isSame(lacking) && isSame({ rows: [] }) && !isSame({ rows: [geo] }) && !isSame({ skipped: 'x' }));
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), kept: true } } }));
  ok('a reading with no geometry keeps its other stale reason beside it', /taken before geometry was compared, draw again; kept from an earlier drawing/.test(measure(where).legs.figma.tag.stale), measure(where).legs.figma.tag.stale);
  // (stale, it has no count: a reading gone against its accept until it is drawn again; read fresh, its rows count)
  ok('a stale reading has no count; one not stale counts its rows', counts({ figma: { tag: lacking } }).figma.tag === undefined && counts({ figma: { tag: { ...lacking, stale: undefined } } }).figma.tag === 0
    && worse(counts({ figma: { tag: lacking } }), { figma: { tag: 0 } }).some((w) => /figma tag: accepted at 0, now not measured/.test(w)));
  { const { staleOf, keepingStale } = await import('./eval.mjs');
    const legs = { self: { a: { rows: [], stale: 'x' }, b: { rows: [] }, c: { skipped: 'y' } } };
    ok('--accept-stale: each stale reading keeps its accepted value, on its leg and the counts derived from it', JSON.stringify(staleOf(legs)) === '{"self":["a"]}'
      && JSON.stringify(keepingStale({ self: { a: 3, b: 9 }, 'self left': { a: 1 }, second: { a: 7 } }, counts(legs), staleOf(legs))) === JSON.stringify({ self: { b: 0, a: 3 }, 'self left': { a: 1 } })); }
  fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [], combinations: 1 }));
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf({ ...c, component: 'Old' }) } } }));
  ok('a reading of another contract is stale', /contract changed/.test(measure(where).legs.self.tag.stale));
  // the second trip is held to the first, not to the contract: a change there is the translation not settling
  ok('no second reading: the second leg is not measured, and said why', /not read a second time/.test(measure(where).legs.second.tag.skipped));
  fs.mkdirSync(path.join(home, 'round-trip', 'self2', 'from-code'), { recursive: true });
  fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ asFigma: { ...c, anatomy: { root: { kind: 'container', background: 'C/b' } } } }));
  fs.writeFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'), JSON.stringify({ asFigma: { ...c, anatomy: { root: { kind: 'container', background: 'C/b' } } } }));
  m = measure(where);
  ok('a second trip that comes back as the first is no row, however far both are from the contract', m.legs.second.tag.rows.length === 0 && m.legs.self.tag.rows.length === 1);
  const firstNow = { ...c, anatomy: { root: { kind: 'container', background: 'C/b' } } };
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } }, second: { tag: { hash: hashOf(firstNow) } } }));
  ok('a second trip of the first reading as it stands is current', !measure(where).legs.second.tag.stale);
  fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ asFigma: { ...c, anatomy: { root: { kind: 'container', background: 'C/c' } } } }));
  ok('a first reading taken again since makes the second trip stale', /first reading was taken again/.test(measure(where).legs.second.tag.stale));
  fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ asFigma: firstNow }));
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: 'old' } }, second: { tag: { hash: hashOf(firstNow) } } }));
  ok('a second trip on a first reading of another contract is stale too', /first reading is stale/.test(measure(where).legs.second.tag.stale));
  // a reading read from other inputs than today's, or under another Chrome major, is stale; one from today's is not
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1', reader: 'r1', chrome: 158 } } }));
  ok('a reading from today\'s inputs under the installed Chrome is current', !measure(where, [], { inputs: { tag: 'i1' }, reader: 'r1', chrome: 158 }).legs.self.tag.stale);
  ok('a reading whose inputs moved is stale', measure(where, [], { inputs: { tag: 'i2' }, reader: 'r1', chrome: 158 }).legs.self.tag.stale === 'its inputs changed since');
  // a reading taken by older reader code (a face check added since would refuse it) is never counted, nor one recorded
  // before the reader's code was
  ok('a reading stored under other reader code than today\'s is not counted, said why', measure(where, [], { inputs: { tag: 'i1' }, reader: 'r2', chrome: 158 }).legs.self.tag.skipped === 'read by other reader code than today\'s'
    && !measure(where, [], { inputs: { tag: 'i1' }, reader: 'r2', chrome: 158 }).legs.self.tag.rows);
  ok('a reading taken under another Chrome major is stale', /taken under Chrome 158, 159 installed now/.test(measure(where, [], { inputs: { tag: 'i1' }, reader: 'r1', chrome: 159 }).legs.self.tag.stale));
  // what status.mjs --meets S2 reads (eval.mjs --stale-today): each set's self and second readings as today's inputs judge
  // them, by measure's own rule; a reading by other reader code counted stale, never left out; one not read named; a self
  // reading not marked read twice the same (readTwice, markRepeated) named
  { const { staleToday, markRepeated } = await import('./eval.mjs');
    const cur = { inputs: { tag: 'i1' }, reader: 'r1', chrome: 158 }, at = (now, legs = ['self', 'second']) => staleToday(where, 'x', legs, { today: async () => now, figma: async () => ({ unchecked: null, sets: [{ set: null, stale: { tag: 'the walk changed since' } }] }) });
    let s = (await at(cur)).sets[0];
    ok('staleToday: a current self reading is not stale; a second trip never fingerprinted is, keyed by leg; not yet read twice the same, named',
      !s.stale['self tag'] && /fingerprinted/.test(s.stale['second tag'] || '') && JSON.stringify(s.unrepeated) === '["tag"]', JSON.stringify(s));
    s = (await at({ ...cur, reader: 'r2' })).sets[0];
    ok('staleToday: a reading by other reader code is counted stale with why, never left out of the count', s.stale['self tag'] === 'read by other reader code than today\'s' && !s.unread['self tag'], JSON.stringify(s));
    // what bin/train ready holds a front's S2 legs to main's by (eval.mjs --standing, regressedOf): the same measure, each
    // reading's rows, assisted rules, unsaid, predicted, cut, fields not compared, tiers and staleness; more of
    // any, or a tier lost, is worse; a stale or unread one named
    { const { standing, regressedOf } = await import('./eval.mjs');
      const now = await standing(where, 'x', ['self', 'second'], { today: async () => cur }), old = await standing(where, 'x', ['self', 'second'], { today: async () => ({ ...cur, reader: 'r2' }) });
      const t = now.legs.self.tag;
      ok('standing: each reading\'s rows, assisted rules, unsaid, predicted, cut, fields not compared, tiers and staleness, and where each row is, by measure\'s own rule', typeof t.rows === 'number' && (Array.isArray(t.assisted) || t.untagged === true) && t.stale === null
        && Array.isArray(t.unsaid) && Array.isArray(t.notCompared) && Array.isArray(t.tiers) && t.cut === 0 && Array.isArray(t.rowKeys) && t.rowKeys.length === t.rows && !('inputs' in t) && 'predicted' in t
        && old.legs.self.tag.stale === 'read by other reader code than today\'s', JSON.stringify([now, old]));
      // (main's side reads by the reader code it runs, never the fixture's 'r1': the stored reading is stale by reader code)
      const ro = await standing(where, 'x', ['self', 'second'], { readerOnly: true, today: async () => { throw new Error('made'); } });
      ok('standing: main\'s side, reader only, stale by its reader code and no input made', ro.legs.self.tag.stale === 'read by other reader code than today\'s', JSON.stringify(ro));
      // (what the project hands both sides, hashed: its own spec moving moves it, the tokens' dates alone do not)
      { const spec = path.join(where.paths.components, 'tag', 'figma.json'), was = fs.existsSync(spec) ? fs.readFileSync(spec) : null, tk = path.join(home, 'given-tokens.json');
        const at = async (tokens) => { fs.writeFileSync(tk, JSON.stringify(tokens)); return (await standing({ ...where, paths: { ...where.paths, tokens: tk } }, 'x', ['self'], { readerOnly: true })).given; };
        const a = await at({ _meta: { snapshotAt: '1' }, v: 1 }), dated = await at({ _meta: { snapshotAt: '2' }, v: 1 }), moved = await at({ _meta: { snapshotAt: '2' }, v: 2 });
        fs.writeFileSync(spec, '{"moved":true}'); const specd = await at({ _meta: { snapshotAt: '1' }, v: 1 }); if (was) fs.writeFileSync(spec, was); else fs.rmSync(spec); fs.rmSync(tk);
        ok('standing: given holds the project\'s specs, places and tokens, less when they were taken', a.places.tag[0] === 'tag' && a.tokens === dated.tokens && a.tokens !== moved.tokens && a.specs.tag !== specd.specs.tag && a.tokens === specd.tokens, JSON.stringify([a, dated, moved, specd])); }
      // (every component read, not only the ledger sets': one off the panel is judged still)
      fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['nobody'] }));
      const off = await standing(where, 'x', ['self', 'second'], { today: async () => cur }); fs.rmSync(path.join(home, 'round-trip', 'panel.json'));
      ok('standing: a component read off every ledger set is judged still', typeof (off.legs.self.tag || {}).rows === 'number', JSON.stringify(off));
      const one = (rows, assisted = [], stale = null, x = {}) => ({ rows, rowKeys: Array(rows).fill('root'), assisted, unsaid: [], predicted: 0, cut: 0, notCompared: [], tiers: [], stale, ...x });
      const base = { legs: { self: { a: one(2), b: one(0), c: one(1), d: one(1), f: one(0), g: one(0, [], 'read by other reader code than today\'s'), h: one(0), u: one(0), m: one(0, [], null, { tiers: ['strict', 'same'] }), p: one(0), q: { unread: 'not read' }, t: { ...one(0), assisted: undefined, untagged: true } }, second: { b: one(0, ['radius:x']) } } };
      const r = regressedOf(base, { legs: { self: { a: one(3), b: one(0), c: one(1, [], 'its inputs changed since'), d: { unread: 'not read' }, e: one(9), g: one(2), h: { rows: 0, untagged: true, stale: null }, u: one(0, ['gap:x']),
        m: one(0, [], null, { tiers: ['same'] }), p: one(0, [], null, { unsaid: ['root:fill'], predicted: 2, cut: 1, notCompared: ['radius'] }), q: one(1), t: one(0, ['gap:z']) }, second: { b: one(0, ['radius:x', 'radius:y']) } } });
      ok('regressedOf: more rows, a gained assisted rule:at, unsaid, field not compared, more predicted or cut, or a lost tier is worse; stale, untagged, unread or missing where main read it, named; main\'s stale reading no base for a front\'s not strict, compared to nothing; one main never read held to 0, one main has but did not read, or untagged, said and never held to its guesses',
        JSON.stringify(r) === JSON.stringify({ worse: [{ leg: 'self', component: 'a', was: 2, now: 3, gained: [], more: ['a row at root'] }, { leg: 'self', component: 'e', was: 0, now: 9, gained: [], more: Array(9).fill('a row at root'), unreadByMain: true },
          { leg: 'self', component: 'm', was: 0, now: 0, gained: [], more: ['loses the strict tier'] }, { leg: 'self', component: 'p', was: 0, now: 0, gained: [], more: ['unsaid root:fill', 'not compared radius', 'predicted 0 → 2', 'cut 0 → 1'] },
          { leg: 'self', component: 'u', was: 0, now: 0, gained: ['gap:x'] }, { leg: 'second', component: 'b', was: 0, now: 0, gained: ['radius:y'] }],
          stale: [{ leg: 'self', component: 'c', why: 'its inputs changed since' }, { leg: 'self', component: 'd', why: 'unread (not read)', unread: true }, { leg: 'self', component: 'f', why: 'not read by the front', unread: true }, { leg: 'self', component: 'h', why: 'its reading carries no assisted tags (taken before them)', unread: true }],
          based: [{ leg: 'self', component: 'q', why: 'unread (not read)' }, { leg: 'self', component: 't', why: 'untagged' }], unheld: [{ leg: 'self', component: 'g', why: 'read by other reader code than today\'s', by: 'main' }] }), JSON.stringify(r));
      { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const m = await import(${JSON.stringify(new URL('../shared/output.mjs', import.meta.url).href)}); await m.answer({ x: 'y'.repeat(1e6) }); process.exit(0);`], { encoding: 'utf8', maxBuffer: 1 << 24 });
        ok('answer: a line past what a pipe holds is whole before the exit', r.status === 0 && r.stdout.length === 1e6 + 9, `${r.status} ${r.stdout.length} ${r.stderr.slice(-300)}`); }
      // (rows held by where they are, each as often as main's: a row fixed and another lost elsewhere is worse at one count)
      { const s = (keys) => ({ legs: { self: { a: one(keys.length, [], null, { rowKeys: keys }) } } }), w = (a, b) => (regressedOf(s(a), s(b)).worse[0] || {}).more || null;
        ok('regressedOf: a row where main has none is worse at the same count, or at fewer; the same rows, or fewer of them, are not', JSON.stringify([w(['x', 'z'], ['x', 'y']), w(['x', 'z', 'w'], ['y']), w(['x', 'z'], ['x', 'x']), w(['x', 'z'], ['z', 'x']), w(['x', 'z'], ['z'])]) === JSON.stringify([['a row at y'], ['a row at y'], ['a row at x'], null, null])); }
      // (a front's reading held to main's only over the same project files: its own spec, one it places on either side, the tokens)
      { const given = (specs = {}, tokens = 't', places = { a: ['a', 'p'], b: ['b'] }) => ({ tokens, specs: { a: '1', b: '1', p: '1', q: '1', ...specs }, places }), s = (g, a) => ({ given: g, legs: { self: { a, b: one(1) } } });
        const of = (g, a = one(1)) => { const x = regressedOf(s(given(), one(1)), s(g, a)); return x.unheld.map((u) => `${u.by} ${u.component}: ${u.why}`).concat(x.worse.map((u) => `worse ${u.component}`)); };
        const strict = one(0, [], null, { tiers: ['strict'] });
        ok('regressedOf: other project files than main\'s, its own, a placed one\'s or the tokens, are no base, said and never compared; a front\'s strict reading needs none', JSON.stringify([of(given()), of(given({ a: '2' }), one(5)), of(given({ p: '2' })), of(given({ q: '2' })), of(given({ q: '2' }, 't', { a: ['a', 'q'], b: ['b'] })), of(given({}, 't2')), of(given({ a: '2' }), strict)])
          === JSON.stringify([[], ['copy a: the figma.json of a not the same on both sides'], ['copy a: the figma.json of p not the same on both sides'], [], ['copy a: the figma.json of q not the same on both sides'], ['copy a: the tokens not the same on both sides', 'copy b: the tokens not the same on both sides'], []]));
        const old = { legs: { self: { a: one(4, [], 'read by other reader code than today\'s') } } };
        // (0 rows over no combination says nothing; a key gained a second time is a gain; read by neither side is main's gap; one the copy lacks is copied again)
        { const w = (b, f) => { const x = regressedOf({ legs: { self: { a: b } } }, { legs: { self: { a: f } } }); return [x.worse.map((u) => [u.gained, u.more || []].flat().join()).join(), x.stale.length, x.based.length]; };
          const seen = [w(one(3), one(0, [], null, { nothingCompared: true })), w(one(0, ['r:x']), one(0, ['r:x', 'r:x'])), w(one(0, [], null, { unsaid: ['k'] }), one(0, [], null, { unsaid: ['k', 'k'] })), w({ unread: 'x' }, { unread: 'x' }), w(one(0, [], null, { nothingCompared: true }), one(2)), w(one(1, [], null, { nothingCompared: true }), one(2, [], null, { nothingCompared: true }))];
          const nil = one(0, [], 'old', { nothingCompared: true }), owed = regressedOf({ legs: { self: { a: nil } } }, { legs: { self: { a: one(9) } } }), empty = regressedOf({ given: null, legs: { self: {} } }, s(given(), one(2)));
          const lone = regressedOf(s(given(), one(1)), { given: { tokens: 't', specs: { b: '1' }, places: { b: ['b'] } }, legs: { self: { b: one(1) } } });
          ok('regressedOf: nothing compared, or a key gained a second time, is worse; read by neither side, or by main over no combination, is said; one either side lacks is copied again', JSON.stringify(seen) === JSON.stringify([['no combination compared', 0, 0], ['r:x', 0, 0], ['unsaid k', 0, 0], ['', 0, 1], ['', 0, 1], ['a row at root', 0, 1]]) && owed.unheld.length === 1 && empty.unheld.length === 2 && !empty.worse.length && JSON.stringify(regressedOf({ given: { tokens: 't', specs: { b: '1' }, places: { b: ['b'] } }, legs: { self: { b: one(1) } } }, s(given(), one(2))).unheld.map((u) => [u.component, u.by])) === '[["a","copy"]]' && JSON.stringify([lone.unheld.map((u) => [u.component, u.by]), lone.stale]) === '[[["a","copy"]],[]]', JSON.stringify([seen, lone])); }
        const off = (rows) => { const x = regressedOf({ legs: { self: { a: one(4, [], 'old code', { offSet: true }) } } }, { legs: { self: { a: one(rows) } } }); return [x.unheld.length, x.worse.length, x.based.map((u) => u.why)]; };
        ok('regressedOf: main\'s stale reading in no ledger set is held to as it stands, and said', JSON.stringify([off(3), off(5)]) === JSON.stringify([[0, 0, ['old code, held to as it stands']], [0, 1, ['old code, held to as it stands']]]), JSON.stringify([off(3), off(5)]));
        ok('regressedOf: main\'s stale reading holds no front, and a strict one is not asked for it', JSON.stringify([regressedOf(old, { legs: { self: { a: one(3) } } }).unheld.length, regressedOf(old, { legs: { self: { a: strict } } }).unheld.length]) === '[1,0]'); }
      ok('regressedOf: a front reading as main does, or fewer rows, is nothing', JSON.stringify(regressedOf(base, { legs: { self: { a: one(1), b: one(0), c: one(1), d: one(1), f: one(0), g: one(0, [], null, { tiers: ['strict'] }), h: one(0), u: one(0), m: one(0, [], null, { tiers: ['strict', 'same'] }), p: one(0), q: one(0), t: one(0) }, second: { b: one(0, ['radius:x']) } } })) === '{"worse":[],"stale":[],"based":[{"leg":"self","component":"q","why":"unread (not read)"},{"leg":"self","component":"t","why":"untagged"}],"unheld":[]}');
      // (main not held to at all: an unread or erring leg still refuses)
      ok('regressedOf: with no base, an unread reading is stale', JSON.stringify(regressedOf(null, { legs: { self: { A: { unread: 'x' }, B: one(1) } } })) === JSON.stringify({ worse: [], stale: [{ leg: 'self', component: 'A', why: 'unread (x)', unread: true }], based: [], unheld: [] })); }
    const { readingKey } = await import('./eval.mjs');
    markRepeated(home, ['tag', 'gone'], selfDir);
    s = (await at(cur)).sets[0];
    ok('staleToday: a self reading marked read twice the same is not named; a folder with no entry gets none; each reading\'s own key given',
      !s.unrepeated.length && !JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).self.gone
      && s.readings['self tag'] === readingKey(JSON.parse(fs.readFileSync(path.join(selfDir, 'tag.json'), 'utf8'))) && !!s.readings['second tag'], JSON.stringify(s));
    // (the mark is the reading's own key: one read again by any route, from-code by hand too, is no longer the one marked)
    const was = fs.readFileSync(path.join(selfDir, 'tag.json'), 'utf8');
    fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ ...JSON.parse(was), at: 'later', seconds: 9 }));
    ok('staleToday: a reading that differs only by its date and seconds keeps its mark', !(await at(cur)).sets[0].unrepeated.length);
    fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ ...JSON.parse(was), selfCheck: 'read again by hand' }));
    ok('staleToday: a reading read again since its mark (another content, its taken entry kept) is unrepeated', JSON.stringify((await at(cur)).sets[0].unrepeated) === '["tag"]');
    fs.writeFileSync(path.join(selfDir, 'tag.json'), was);
    const keep = fs.readFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'));
    fs.rmSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'));
    s = (await at(cur)).sets[0];
    ok('staleToday: a component with no second reading is unread on that leg, why said', /not read a second time/.test(s.unread['second tag'] || '') && !s.stale['second tag'], JSON.stringify(s));
    fs.writeFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'), keep);
    const un = await at({ selfUnchecked: 'no build' });
    ok('staleToday: inputs not computed today said, the legs named', un.unchecked === 'self, second: no build', JSON.stringify(un));
    const fg = await at(cur, ['figma']);
    ok('staleToday: the Figma leg by figmaStaleToday, keyed by leg, the self leg not asked', fg.sets[0].stale['figma tag'] === 'the walk changed since' && !fg.sets[0].unrepeated.length && Object.keys(fg.sets[0].stale).length === 1, JSON.stringify(fg));
    // (today's inputs keyed for the sets' components alone: a component no set names is reported by none, and keying every
    // one of a library's was most of the run, 2026-12-18)
    fs.mkdirSync(path.join(where.paths.components, 'other'), { recursive: true });
    fs.writeFileSync(path.join(where.paths.components, 'other', 'contract.json'), JSON.stringify({ ...c, component: 'Other' }));
    fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['tag'] }));
    const keyed = [], one = await staleToday(where, 'x', ['self', 'second'], { today: async (names) => { keyed.push(names); return cur; } });
    ok('staleToday: today\'s inputs keyed for the sets\' components alone, never a component no set names', JSON.stringify(keyed) === '[["tag"]]' && JSON.stringify(one.sets.map((s) => s.names)) === '[["tag"]]' && !one.sets[0].stale['self tag'], JSON.stringify([keyed, one]));
    fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['nobody'] }));
    const none = [], empty = await staleToday(where, 'x', ['self', 'second'], { today: async (names) => { none.push(names); return cur; } });
    ok('staleToday: no set naming a component, no inputs keyed and nothing measured (an empty list is never read as every one)', !none.length && !empty.sets.length && !empty.unchecked, JSON.stringify([none, empty]));
    fs.rmSync(path.join(where.paths.components, 'other'), { recursive: true }); fs.rmSync(path.join(home, 'round-trip', 'panel.json'));
    fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1', reader: 'r1', chrome: 158 } } })); }
  // --mechanisms ranks against today's inputs, as the report does (2026-12-04 audit: it ranked readings as stored, so one
  // whose inputs moved was ranked and counted the same)
  { const { rankReadings, todayBuilt } = await import('./eval.mjs');
    const asked = [];
    const r = await rankReadings('p', where, [], ['self'], async (...a) => { asked.push(a[0]); return { inputs: { tag: 'i2' }, reader: 'r1', chrome: 158 }; });
    const r0 = await rankReadings('p', where, [], ['self'], async () => ({ inputs: { tag: 'i1' }, reader: 'r1', chrome: 158 }));
    ok('--mechanisms: a reading whose inputs moved is left out of the ranking as stale, never counted the same; today is asked once a project',
      asked.join() === 'p' && r.stale.join() === 'p:tag' && !r.same.length && !Object.keys(r.by).length && r0.stale.length === 0 && 'p:tag' in r0.by);
    ok('--mechanisms: today is todayBuilt unless a test gives one', rankReadings.length === 4 && /todayBuilt/.test(String(rankReadings)) && typeof todayBuilt === 'function');
    // (review of report a2495206: the phase read the first leg named, and a stale reading, left out of the ranking, could
    // under-count the biggest cause: --mechanisms' phase lines, the project's readings through rankReadings as the CLI reads them)
    const { phaseLines } = await import('./eval.mjs');
    const fresh = async () => ({ inputs: { tag: 'i1' }, reader: 'r1', chrome: 158 }), moved = async () => ({ inputs: { tag: 'i2' }, reader: 'r1', chrome: 158 });
    const selfSecond = await rankReadings('p', where, [], ['second', 'self'], fresh);
    const lines = phaseLines({ p: selfSecond, q: await rankReadings('q', where, [], ['self'], moved), s: await rankReadings('s', where, [], ['second'], fresh) });
    ok('--mechanisms: the phase is read on the self leg by name, whatever leg comes first; a project with stale self readings says not computed, with how many; one read without the self leg says so',
      selfSecond.self && 'p:tag' in selfSecond.self.by && /^ {2}phase p: (none|detail|mechanics) — /.test(lines[0])
      && lines[1] === '  phase q: not computed — 1 stale reading(s)' && lines[2] === '  phase s: not computed — the self leg not read (--legs without self)'
      && /const results = \{\}|results = \{\};/.test(sourceOf('eval.mjs')) && /for \(const l of phaseLines\(results\)\) console\.log\(l\)/.test(sourceOf('eval.mjs')), lines); }
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c) } } }));
  ok('a reading with no inputs recorded is stale once today\'s are known', /before its inputs were recorded/.test(measure(where, [], { inputs: { tag: 'i1' } }).legs.self.tag.stale));
  const firstText = fs.readFileSync(path.join(selfDir, 'tag.json'), 'utf8'), key2 = (i) => createHash('sha1').update(`${i}\0${firstText}`).digest('hex');
  const second = (i) => { fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1' } }, second: { tag: { hash: hashOf(firstNow), inputs: key2(i) } } })); return measure(where, [], { inputs: { tag: 'i1' } }).legs; };
  // today's self inputs refused (a face the project's stylesheet cannot serve): every self and second reading is stale,
  // with why, never taken as current; a reading whose last read failed is stale with what it said
  { const legs = second('i1'), un = measure(where, [], { inputs: undefined, selfUnchecked: 'a.css: an @font-face with a local() source' }).legs;
    ok('when today\'s self inputs cannot be computed, every self and second reading is stale with the reason', !legs.second.tag.stale && /could not be checked today \(a\.css: an @font-face with a local\(\) source\)/.test(un.self.tag.stale) && /could not be checked today/.test(un.second.tag.stale)); }
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), failed: 'tag: text the project\'s faces do not draw' } } }));
  ok('a reading whose last read failed is not counted, the failure said', /its last read failed \(tag: text the project's faces do not draw\): the stored reading is an older one/.test(measure(where, [], { inputs: { tag: 'i1' } }).legs.self.tag.skipped));
  ok('a second trip read from other inputs is stale; from today\'s, current', /inputs changed since/.test(second('i0').second.tag.stale) && !second('i0').self.tag.stale && !second('i1').second.tag.stale);
  { // pinned (S0 F6b, 2026-12-04: a project's push blocked all afternoon, 118 readings re-read twice, each staled again by
    // other sessions' lands mid-run): a push holds each reading to the toolkit commit it was read on, so the toolkit moving
    // since is said and never stales it; only the project's own inputs do. Run by hand, unpinned, the same reading is stale.
    const { checkOutcome } = await import('./eval.mjs');
    const pin = 'abc1234567890abc1234567890abc1234567890a';
    const k2 = (i) => createHash('sha1').update(`${i}\0${fs.readFileSync(path.join(selfDir, 'tag.json'), 'utf8')}`).digest('hex');
    const stamp = (own2 = k2('o1')) => fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1', own: 'o1', reader: 'r1', chrome: 158, toolkit: pin } }, second: { tag: { hash: hashOf(firstNow), inputs: k2('i1'), own: own2, reader: 'r1', chrome: 158, toolkit: pin } } }));
    stamp();
    // (the toolkit moved: other reader code, and so other inputs; the project's own key as it was)
    const moved = { inputs: { tag: 'i2' }, own: { tag: 'o1' }, reader: 'r2', chrome: 158 };
    const hand = measure(where, [], moved).legs, push = measure(where, [], moved, { pinned: true }).legs;
    ok('pinned: a self reading read on an older toolkit, its own inputs unchanged, is current under a push, its pin said; unpinned, not counted',
      hand.self.tag.skipped === 'read by other reader code than today\'s' && !push.self.tag.stale && !push.self.tag.skipped && Array.isArray(push.self.tag.rows)
      && /^pinned to abc123456, toolkit moved: read by other reader code than today's; its inputs changed since$/.test(push.self.tag.pinned), JSON.stringify([hand.self.tag, push.self.tag]));
    ok('pinned: the second trip too, held by its own key with the first reading it went round from', !push.second.tag.stale && !push.second.tag.skipped && /^pinned to abc123456/.test(push.second.tag.pinned) && !!hand.second.tag.skipped, JSON.stringify(push.second.tag));
    { const r = measure(where, [], { ...moved, reader: 'r1' }, { pinned: true }).legs.self.tag;
      ok('pinned: inputs moved by the toolkit alone (its generated markup), the reader the same, is pinned too', !r.stale && /toolkit moved: its inputs changed since/.test(r.pinned), JSON.stringify(r)); }
    { const own = measure(where, [], { ...moved, own: { tag: 'o2' } }, { pinned: true }).legs;
      ok('pinned: the project\'s own inputs changed (its own key moved), the reading is stale under a push too, never pinned',
        own.self.tag.skipped === 'read by other reader code than today\'s' && !own.self.tag.pinned && !!own.second.tag.skipped, JSON.stringify(own.self.tag)); }
    { const ownIn = measure(where, [], { ...moved, reader: 'r1', own: { tag: 'o2' } }, { pinned: true }).legs.self.tag;
      ok('pinned: own inputs changed with the reader the same: stale, its inputs changed', ownIn.stale === 'its inputs changed since' && !ownIn.pinned, JSON.stringify(ownIn)); }
    fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1', reader: 'r1', chrome: 158 } } }));
    ok('pinned: a reading read before its own key was recorded stays stale once the toolkit moved (read it again once to pin it)',
      measure(where, [], moved, { pinned: true }).legs.self.tag.skipped === 'read by other reader code than today\'s');
    stamp();
    ok('pinned: another Chrome major stales it under a push too', /taken under Chrome 158, 159 installed now/.test(measure(where, [], { ...moved, reader: 'r1', chrome: 159 }, { pinned: true }).legs.self.tag.stale));
    // the browser leg: other reader code is the pin's; the contract, its build and Chrome are the project's
    { const b = (n, o) => measure(where, [], { chrome: 158, browserReader: 'r2', ...n }, { pinned: o }).legs.browser.tag;
      ok('pinned: a reading from code by other reader code is current under a push, stale by hand', !b({}, true).stale && /toolkit moved: read by other reader code/.test(b({}, true).pinned) && b({}, false).stale === 'read by other reader code than today\'s');
      ok('pinned: a reading from code under another Chrome is stale under a push too', /159 installed now/.test(b({ chrome: 159 }, true).stale) && !b({ chrome: 159 }, true).pinned); }
    // the Figma leg: the walk and the drawing's code are the toolkit's; the spec, store and settings the project's
    { const fi = { tag: { spec: 's1', store: 'st1', walk: 'w1', code: 'c1', settings: 'x1', contracts: 'k1', drawing: 'd1' } };
      fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), drawnFrom: fi.tag, toolkit: pin } } }));
      const f = (t, o) => measure(where, [], { figma: { tag: { ...fi.tag, ...t } } }, { pinned: o }).legs.figma.tag;
      ok('pinned: a Figma reading whose walk or drawing code moved is current under a push, stale by hand', !f({ code: 'c2', walk: 'w2' }, true).stale && /toolkit moved: the walk, the drawing's code changed since/.test(f({ code: 'c2', walk: 'w2' }, true).pinned) && /the drawing's code changed since/.test(f({ code: 'c2' }, false).stale));
      const nested = f({ code: 'c2', contracts: 'k2' }, true);
      fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), drawnFrom: { ...fi.tag, contracts: undefined }, toolkit: pin } } }));
      const unrecorded = f({ code: 'c2' }, true);
      fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), drawnFrom: fi.tag, toolkit: pin } } }));
      ok('pinned: a Figma reading whose drawing code moved with the contracts it places (a nested component edited), or before those were recorded, is stale under a push',
        /the drawing's code changed since, with the contracts it places/.test(nested.stale) && !nested.pinned && /taken before the contracts it places were recorded/.test(unrecorded.stale), JSON.stringify([nested, unrecorded]));
      ok('pinned: a Figma reading whose spec or store moved is stale under a push too', /its stored figma\.json changed since/.test(f({ spec: 's2', code: 'c2' }, true).stale) && /the stored snapshot changed since/.test(f({ store: 'st2' }, true).stale));
 }
    // the push gate's verdict (checkOutcome) over the same readings: the toolkit moved, nothing lost; the project's own moved, lost
    stamp();
    const acc = { self: { tag: hand.self.tag.rows ? hand.self.tag.rows.length : push.self.tag.rows.length }, 'self left': { tag: (push.self.tag.left || []).length } };
    const verdict = (n) => { const m = measure(where, [], n, { pinned: true }); return checkOutcome(acc, counts(m.legs), { self: m.legs.self }); };
    ok('pinned: a push with toolkit main moved and the project\'s inputs unchanged passes; with its own inputs changed it refuses',
      !verdict(moved).fail && verdict({ ...moved, own: { tag: 'o2' } }).fail, JSON.stringify([verdict(moved), verdict({ ...moved, own: { tag: 'o2' } })]));
    { const said = []; const log = console.log; console.log = (l) => said.push(l);
      try { (await import('./eval.mjs')).report('lib', { legs: { self: push.self } }); } finally { console.log = log; }
      ok('pinned: the report says each pinned reading apart, as info', said.some((l) => /^  1 pinned, the project's own inputs unchanged .*tag \(pinned to abc123456/.test(l)), said); }
  }
  { // --refresh (2026-12-03: a landing that touched the reader left 118 readings stale, an hour of reading by hand, though
    // nearly all came back the same): the stale ones read again, each said by whether its rows came back the same
    const { refresh } = await import('./eval.mjs');
    const stamp = (reader) => fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ self: { tag: { hash: hashOf(c), inputs: 'i1', reader, chrome: 158 } } }));
    const today = async () => ({ inputs: { tag: 'i1' }, reader: 'r2', chrome: 158 }), lines = [], reads = [], say = (l) => lines.push(l);
    stamp('r1');
    const older = measure(where, [], { inputs: { tag: 'i1' }, reader: 'r2', chrome: 158 }, { older: true }).legs.self.tag;
    ok('a reading by other reader code, asked for (older), is measured as stale with its rows, to hold a new reading to', older.stale === 'read by other reader code than today\'s' && Array.isArray(older.rows));
    await refresh(where, 'x', [], { legs: ['self'], read: async (w, l, due) => { reads.push(due.join()); stamp('r2'); }, today, say });
    ok('--refresh reads again the stale readings, and one whose rows come back the same is current again, said so', reads.join() === 'tag' && /^x self: 1 stale read again in 0m0\ds: 1 the same rows, current again; 0 other rows; 0 still not current$/.test(lines[0]), lines.join('\n'));
    stamp('r1'); lines.length = 0;
    const was = fs.readFileSync(path.join(selfDir, 'tag.json'), 'utf8');
    await refresh(where, 'x', [], { legs: ['self'], read: async () => { fs.writeFileSync(path.join(selfDir, 'tag.json'), JSON.stringify({ asFigma: { ...c, anatomy: { root: { kind: 'container', background: 'C/z' } } } })); stamp('r2'); }, today, say });
    ok('one whose rows come back other is said with them, current, for --check to weigh', /0 the same rows, current again; 1 other rows \(tag \(\d+ → \d+ rows\)\); 0 still not current/.test(lines[0]) && !measure(where, [], { inputs: { tag: 'i1' }, reader: 'r2', chrome: 158 }).legs.self.tag.stale, lines.join('\n'));
    fs.writeFileSync(path.join(selfDir, 'tag.json'), was);
    stamp('r1'); lines.length = 0;
    await refresh(where, 'x', [], { legs: ['self'], read: async () => {}, today, say });
    ok('one a read leaves stale is said still not current, with why', /1 still not current \(tag \(read by other reader code than today's\)\)/.test(lines[0]), lines.join('\n'));
    stamp('r2'); lines.length = 0; reads.length = 0;
    await refresh(where, 'x', [], { legs: ['self'], read: async (w, l, due) => { reads.push(due.join()); }, today, say });
    ok('a leg with nothing stale reads nothing', !reads.length && lines[0] === 'x self: nothing stale', lines.join('\n'));
    // (review of 0acd91168) the same only where every field the counts read is; a read leaving one still not current, or
    // a leg stopped by three failures in a row, ends the refresh failed, and no later leg is read on top of a stopped one
    const { refreshed } = await import('./eval.mjs');
    const r = refreshed({ a: { rows: [], left: [] }, b: { rows: [], predicted: 0 } }, { a: { rows: [], left: [{ at: 'x' }] }, b: { rows: [], predicted: 0 } }, ['a', 'b']);
    ok('--refresh: a reading whose rows hold but whose rows left to code (or any counted field) moved is other, not the same', r.changed.length === 1 && /^a /.test(r.changed[0]) && r.same.join() === 'b');
    stamp('r1'); lines.length = 0;
    const out = await refresh(where, 'x', [], { legs: ['self'], read: async () => {}, today, say });
    ok('--refresh: one still not current is counted, so the command fails', out.still === 1 && !out.stopped);
    stamp('r1'); lines.length = 0; reads.length = 0;
    const stopped = await refresh(where, 'x', [], { legs: ['self', 'second', 'browser'], read: async (w, l, due, second, o) => { reads.push(o.browser ? 'browser' : second ? 'second' : 'self'); return { stopped: true }; }, today, say });
    ok('--refresh: a leg stopped by three failures in a row stops the refresh, no later leg read', stopped.stopped && reads.join() === 'self' && lines.some((l) => /stopped after three failures in a row/.test(l)), lines.join('\n'));
  }
  fs.rmSync(home, { recursive: true, force: true });
}
// measure gives gapOf the snapshot's tokens and the release that took each spec, by the index's file; and counts the
// instances of components the library does not hold, drawn open or left closed
{
  // (a project a context document routes, so the settings say why the token build leaves a boolean out)
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-')), home = path.join(root, 'p', 'figma-design-system', 'snapshot'), rootWas = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  fs.mkdirSync(path.join(home, 'components', 'tip'), { recursive: true });
  fs.writeFileSync(path.join(root, 'p', 'figma-design-system', 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'A', roles: ['components'] } } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } } } }\n```\n');
  fs.writeFileSync(path.join(home, 'index.json'), JSON.stringify({ components: { tip: { file: 'A' } } }));
  fs.mkdirSync(path.join(home, 'round-trip', 'self', 'from-code'), { recursive: true });
  const c = { contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'container', parent: 'root', visible: 'Show/Mark', shadow: 'literal' }, glyph: { kind: 'instance', parent: 'root', component: 'Glyph' } }, variants: [] };
  fs.writeFileSync(path.join(home, 'components', 'tip', 'contract.json'), JSON.stringify(c));
  const { visible: _v, shadow: _s, ...bare } = c.anatomy.mark;
  fs.writeFileSync(path.join(home, 'round-trip', 'self', 'from-code', 'tip.json'), JSON.stringify({ asFigma: { ...c, anatomy: { ...c.anatomy, mark: bare } } }));
  // (the stored spec as a walk took it: with the effect's visible kinds, a walk from 0.33.0 before 0.94.0; with none and
  // no other field from 0.33.0 on, a walk before it, which could not tell a real effect from hidden ones)
  const mark = (kinds) => ({ name: 'Tip', id: '1:1', props: {}, variants: [{ name: 'Tip', type: 'COMPONENT', sizing: 'FIXED/FIXED', w: 20, h: 20, children: [{ name: 'Mark', type: 'FRAME', sizing: 'FIXED/FIXED', w: 4, h: 4, x: 0, y: 0, effect: 'literal', ...(kinds && { effects: ['DROP_SHADOW'] }) }] }] });
  const at = (value, kinds, modes = ['Light', 'Dark']) => {
    fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify({ collections: { Flags: { modes, defaultMode: modes[0], values: Object.fromEntries(modes.map((m) => [m, { 'Show/Mark': value }])) } } }));
    fs.writeFileSync(path.join(home, 'components', 'tip', 'figma.json'), JSON.stringify(mark(kinds)));
    const x = measure({ projectDir: home, paths: { components: path.join(home, 'components'), tokens: path.join(home, 'tokens.json'), index: path.join(home, 'index.json') } }).legs.self.tip;
    return { left: x.left.map((r) => `${r.at} ${r.gap}`).sort().join(', '), rows: x.rows.map((r) => r.at).sort().join(', '), foreign: x.foreign };
  };
  const old = at(true, true), now = at('yes', false), flat = at(true, true, ['Value']);
  ok('measure: a boolean visibility the token build gives a reason for is left to code; one it can write, a string visibility, and an effect whose values the walk did not record, are rows',
    old.left === 'mark.visible visibility-page-switch' && flat.left === '' && flat.rows === 'mark.shadow, mark.visible' && old.rows === 'mark.shadow' && now.left === '' && now.rows === 'mark.shadow, mark.visible', JSON.stringify([old, now, flat]));
  ok('measure: another library\'s instance the markup leaves closed is counted closed', JSON.stringify(old.foreign) === '{"open":0,"closed":1}', old.foreign);
  // (a layer whose effects are all hidden, as a 0.94.0 or later walk stored it, derived and held to a reading that draws
  // no shadow: the same, no row and nothing left to code)
  const glow = createRequire(import.meta.url)('./derive.cjs').derive({ name: 'Glow', id: '9:1', props: {}, variants: [{ name: 'Glow', type: 'COMPONENT', sizing: 'FIXED/FIXED', w: 20, h: 20, effect: 'literal', children: [{ name: 'Dot', type: 'RECTANGLE', sizing: 'FIXED/FIXED', w: 4, h: 4, x: 0, y: 0, index: 0 }] }] });
  fs.mkdirSync(path.join(home, 'components', 'glow'), { recursive: true });
  fs.writeFileSync(path.join(home, 'components', 'glow', 'contract.json'), JSON.stringify(glow));
  const { shadow: _drawn, ...unshaded } = glow.anatomy.root;
  fs.writeFileSync(path.join(home, 'round-trip', 'self', 'from-code', 'glow.json'), JSON.stringify({ asFigma: { ...glow, anatomy: { ...glow.anatomy, root: unshaded } } }));
  const g = measure({ projectDir: home, paths: { components: path.join(home, 'components'), tokens: path.join(home, 'tokens.json'), index: path.join(home, 'index.json') } }, ['glow']).legs.self.glow;
  ok('measure: a layer whose effects are all hidden comes back the same, no row and none left to code', g.rows.length === 0 && g.left.length === 0, g);
  if (rootWas === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = rootWas;
  fs.rmSync(root, { recursive: true, force: true });
}

// causes: a part missing on one side is one cause with everything inside it; other rows are their own
{
  const rows = [
    { at: 'menu', library: { kind: 'instance' }, drawn: null }, { at: 'menu/item', library: { kind: 'text' }, drawn: null }, { at: 'menu.width', library: 200, drawn: null },
    { at: 'ghost', library: null, drawn: { kind: 'frame' } }, { at: 'root.radius', library: 4, drawn: 0 }, { at: 'props', library: 1, drawn: null },
  ];
  const k = causes(rows);
  ok('a missing subtree is one cause at its root, an extra one too, the rest each their own', k['menu (missing)'] === 3 && k['ghost (extra)'] === 1 && k['root.radius'] === 1 && k.props === 1 && Object.keys(k).length === 4);
  const some = causes([{ at: 'cap', library: { kind: 'text' }, drawn: null, in: 2 }, { at: 'cap.kind', library: 'text', drawn: 'slot', in: 2 }], 4);
  ok('a part missing in only some combinations folds nothing: its field rows from the others are causes of their own', some['cap.kind'] === 1 && some.cap === 1 && causes([{ at: 'cap', library: { kind: 'text' }, drawn: null, in: 4 }, { at: 'cap/x', library: 1, drawn: null, in: 4 }], 4)['cap (missing)'] === 2);
  // (2026-12-04: a wrapper the code folds into its root, its children placed in the root: the children both sides draw
  // keep their own differences, and only what the wrapper's absence makes is folded into it)
  const folded = causes([
    { at: 'content', library: { kind: 'container' }, drawn: null, in: 4 }, { at: 'content/avatar.parent', library: 'content', drawn: 'root', in: 4 },
    { at: 'content/avatar.width', library: 48, drawn: 64, in: 2 }, { at: 'content/side.minWidth', library: 90, drawn: null, in: 4 },
    { at: 'content/check', library: { kind: 'instance' }, drawn: null, in: 2 }, { at: 'content/tags', library: null, drawn: { kind: 'container' }, in: 1 },
    { at: 'content/main/slot', library: { kind: 'slot' }, drawn: null, in: 4 },
  ], 4);
  ok('a part missing everywhere folds the parts gone with it and the parent rows naming it; a child both sides draw keeps its own rows, and one extra inside it, or gone under a child both draw, is its own', folded['content (missing)'] === 3 && folded['content/avatar.width'] === 1 && folded['content/side.minWidth'] === 1 && folded['content/tags'] === 1 && folded['content/main/slot (missing)'] === 1 && Object.keys(folded).length === 5, JSON.stringify(folded));
  // (after review: a part gone whole the other way is passed over, and one deeper on the row's side found)
  const M = { kind: 'container' };
  const deeper = causes([{ at: 'content', library: M, drawn: null, in: 4 }, { at: 'content/z', library: null, drawn: M, in: 4 }, { at: 'content/z/w', library: null, drawn: M, in: 4 }, { at: 'content/z.width', library: 1, drawn: 2, in: 4 }], 4);
  ok('an extra part inside a missing one is the root of its own subtree', isDeepStrictEqual(deeper, { 'content (missing)': 1, 'content/z (extra)': 3 }), JSON.stringify(deeper));
  // (and a part's side is read from all its rows, so the grouping never hangs on their order)
  const mixed = [{ at: 'a', library: M, drawn: null, in: 2 }, { at: 'a', library: null, drawn: M, in: 2 }, { at: 'a/b', library: null, drawn: M, in: 4 }];
  const one = causes(mixed, 4), other = causes([mixed[1], mixed[0], mixed[2]], 4);
  ok('a part missing in some combinations and extra in the others is no whole cause, in any row order', isDeepStrictEqual(one, other) && isDeepStrictEqual(one, { a: 2, 'a/b (extra)': 1 }), JSON.stringify([one, other]));
}
// what the markup leaves to its caller is counted apart: a menu drawn only at focus; a focus ring (an outline in code),
// a part every variant draws and a slot's sample (the markup draws it as the slot's fallback) stay differences
{ const c = { contract: 1, component: 'Pick', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } },
    anatomy: { root: { kind: 'container' }, field: { kind: 'container', parent: 'root' }, slot: { kind: 'slot', parent: 'root' }, 'slot/sample': { kind: 'text', parent: 'slot', content: 'x' } },
    variants: [{ when: { state: 'focus' }, add: { menu: { kind: 'container', parent: 'root' }, 'menu/item': { kind: 'text', parent: 'menu', content: 'A' } } }] };
  const left = leftToCode(c);
  ok('rows of a part drawn only at a pointer state are held by the markup, so differences; a slot\'s sample is drawn too, a difference, as the rest are',
    !left('menu') && !left('menu/item.content') && !left('slot/sample.content') && !left('field.layout') && !left('slot.width') && !left('menuish'));
  // (one only a pointer state draws inside a placed component is that component's, which no markup here holds)
  const inPlaced = { ...c, anatomy: { ...c.anatomy, picker: { kind: 'instance', parent: 'root', component: 'Menu' } }, variants: [{ when: { state: 'focus' }, add: { 'picker/hint': { kind: 'text', parent: 'picker', content: 'A' } } }] };
  ok('a part only a pointer state draws inside a placed component stays left to code', leftToCode(inPlaced)('picker/hint') && gapOf(inPlaced)('picker/hint') === 'pointer-only-part');
  // (another library's instance only a pointer state draws inside a placed component, its layers recorded: its insides
  // are that part's, never drawn, so pointer-only-part's, never inside-foreign (2026-12-11, S2 F24: a date picker's
  // caret at focus); read, they differ as any part does)
  const caret = { ...c, anatomy: { ...c.anatomy, picker: { kind: 'instance', parent: 'root', component: 'Menu' } }, variants: [{ when: { state: 'focus' }, add: { 'picker/caret': { kind: 'instance', parent: 'picker', component: 'Chevron' }, 'picker/caret/glyph': { kind: 'graphic', parent: 'picker/caret' } } }] };
  const mm = (nm) => (nm === 'Menu' ? { contract: 1, component: 'Menu', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] } : null);
  ok('the insides of another library\'s instance only a pointer state draws inside a placed component are pointer-only-part\'s where unread',
    gapOf(caret, mm)('picker/caret/glyph', { library: { kind: 'graphic' }, drawn: null }) === 'pointer-only-part' && gapOf(caret, mm)('picker/caret', { library: { kind: 'instance' }, drawn: null }) === 'pointer-only-part'
      && gapOf(caret, mm, undefined, { read: { anatomy: { 'picker/caret/glyph': { kind: 'graphic' } }, variants: [] } })('picker/caret/glyph.width', { library: 16, drawn: 12 }) !== 'pointer-only-part');
  // (but one the reading has, its placed component forced to that state too, differs as any part does)
  ok('a pointer-only part inside a placed component that the reading draws is a difference, missing it is left to code', gapOf(inPlaced)('picker/hint.content', { library: 'A', drawn: 'B' }) === null
    && gapOf(inPlaced)('picker/hint', { library: { kind: 'text' }, drawn: null }) === 'pointer-only-part');
  // (and a field of it the reading lacks, where the reading draws the part itself, is a difference too: a look missing)
  const read = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus' }, add: { 'picker/hint': { kind: 'text', parent: 'picker' } } }] };
  ok('a field of a pointer-only part the reading draws, missing from it, is a difference; the reading given none, left to code',
    gapOf(inPlaced, null, undefined, { read })('picker/hint.color', { library: 'red', drawn: null }) === null && gapOf(inPlaced)('picker/hint.color', { library: 'red', drawn: null }) === 'pointer-only-part'
    && gapOf(inPlaced, null, undefined, { read: { anatomy: {}, variants: [] } })('picker/hint.color', { library: 'red', drawn: null }) === 'pointer-only-part');
  // 2026-12-03: words only a pointer state gives a text inside a placed component the markup holds there (a multiselect's
  // chip at focus, "2 selected"): the markup holds no pointer state, so the reading draws the chip's own words ("Value",
  // its main's), never read as its own part: left to code; words other than the main's there stay a difference
  { const chip = { component: 'Chip', props: {}, anatomy: { root: { kind: 'container' }, value: { kind: 'text', parent: 'root', content: 'Value' } }, variants: [] };
    const mainOf = (n) => (n === 'Chip' ? chip : null);
    const atFocus = { ...c, variants: [{ when: { state: 'focus' }, add: { box: { kind: 'container', parent: 'root' }, 'box/chip': { kind: 'instance', parent: 'box', component: 'Chip' }, 'box/chip/value': { kind: 'text', parent: 'box/chip', content: '2 selected' } } }] };
    const read = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus' }, add: { box: { kind: 'container', parent: 'root' }, 'box/chip': { kind: 'instance', parent: 'box', component: 'Chip' } } }] };
    const g = gapOf(atFocus, mainOf, undefined, { read }), whens = [{ state: 'focus' }];
    ok('words only a pointer state gives a text inside a placed component, read as its main\'s own, are left to code; other words differ',
      g('box/chip/value.content', { library: '2 selected', drawn: 'Value', whens }) === 'pointer-only-part' && g('box/chip/value.content', { library: '2 selected', drawn: 'Other', whens }) === null,
      [g('box/chip/value.content', { library: '2 selected', drawn: 'Value', whens }), g('box/chip/value.content', { library: '2 selected', drawn: 'Other', whens })]);
    // (2026-12-11, no-guess audit rows 87 and 88) the combinations a row was found in, in the second leg's words, are
    // matched exactly: a prop by its key or Figma name, a value by its word or its own value, as spelt; one spelt in
    // another case is no combination of ours, and a row that names no combination excuses nothing
    const g0 = gapOf0(atFocus, mainOf, undefined, { read }), at = 'box/chip/value.content', row = (w) => ({ library: '2 selected', drawn: 'Value', ...(w && { whens: w }) });
    ok('gapOf: a combination is matched by its prop\'s Figma name and its value exactly; another case is no combination of ours, no excuse',
      g0(at, row([{ State: 'focus' }])) === 'pointer-only-part' && g0(at, row([{ state: 'focus' }])) === 'pointer-only-part' && g0(at, row([{ STATE: 'focus' }])) === null && g0(at, row([{ state: 'Focus' }])) === null,
      [g0(at, row([{ State: 'focus' }])), g0(at, row([{ STATE: 'focus' }])), g0(at, row([{ state: 'Focus' }]))]);
    ok('gapOf: a row that names no combination it was found in excuses nothing (never held at the default one)', g0(at, row(null)) === null && g0(at, row([])) === null, [g0(at, row(null)), g0(at, row([]))]);
  }
  const placed = { ...c, anatomy: { ...c.anatomy, picker: { kind: 'instance', parent: 'root', component: 'Menu' }, 'picker/items': { kind: 'slot', parent: 'picker' }, 'picker/items/one': { kind: 'text', parent: 'picker/items', content: 'One' } } };
  ok('what this component puts in a placed component\'s slot is drawn, so stays a difference', !leftToCode(placed)('picker/items/one.content'));
  const sw = { component: 'Switcher', props: { label: { type: 'string', figma: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Org' }, dot: { kind: 'graphic', parent: 'root', background: 'Icon/strong' } }, variants: [] };
  const holder = { ...c, anatomy: { root: { kind: 'container' }, org: { kind: 'instance', parent: 'root', component: 'Switcher' }, 'org/icon': { kind: 'instance', parent: 'org', component: 'Icon/case' }, 'org/label': { kind: 'text', parent: 'org', content: 'Acme' }, 'org/dot': { kind: 'graphic', parent: 'org', background: 'Icon/inverse' } } };
  const over = leftToCode(holder, (n) => (n === 'Switcher' ? sw : null));
  const swV = { ...sw, props: { ...sw.props, status: { type: 'enum', values: ['off', 'on'], default: 'off', figma: 'Status' } }, variants: [{ when: { status: 'on' }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon/case' } } }] };
  ok('a part the placed component draws in a variant is passed by that variant\'s prop, so stays a difference', !leftToCode(holder, (n) => (n === 'Switcher' ? swV : null))('org/icon'));
  const swW = { ...sw, anatomy: { ...sw.anatomy, icon: { kind: 'instance', parent: 'root', component: 'Icon/dot' }, 'icon/glyph': { kind: 'graphic', parent: 'icon' }, box: { kind: 'container', parent: 'root' }, 'box/t': { kind: 'text', parent: 'box', content: 'a' }, 'box/t/x': { kind: 'graphic', parent: 'box/t' } }, props: { ...sw.props, deep: { type: 'string', figma: 'Deep', sets: ['icon/glyph'] } } };
  const holderW = { ...holder, anatomy: { ...holder.anatomy, 'org/icon/glyph': { kind: 'graphic', parent: 'org/icon', background: 'x' }, 'org/box': { kind: 'container', parent: 'org' }, 'org/box/t': { kind: 'text', parent: 'org/box', content: 'b' }, 'org/box/t/x': { kind: 'graphic', parent: 'org/box/t', background: 'y' } } };
  const overW = leftToCode(holderW, (n) => (n === 'Switcher' ? swW : null));
  ok('a swap no prop passes is left, its insides with it, even where a deeper prop sets them; words no prop passes are left, the insides\' styles stay differences',
    overW('org/icon.component', { library: 'Icon/case', drawn: 'Icon/dot' }) && overW('org/icon/glyph.background') && overW('org/box/t.content', { library: 'b', drawn: 'a' }) && !overW('org/box/t/x.background') && !overW('org/box/t.width'));
  { const raw = gapOf0(holderW, (n) => (n === 'Switcher' ? swW : null)), row = { library: 'Icon/case', drawn: 'Icon/dot' };
    ok('gapOf: the same swap is excused only at a combination the row names; with none named, never held at the default one (no-guess audit row 88)',
      !!raw('org/icon.component', { ...row, whens: [{}] }) && raw('org/icon.component', row) === null, [raw('org/icon.component', { ...row, whens: [{}] }), raw('org/icon.component', row)]); }
  // (review of 2026-11-27: only where the reading drew the placed main's own there, the component's own words or glyph;
  // any other drawn there is code's, a difference)
  ok('an override no prop passes is left to code only where the reading drew the placed main\'s own; another value drawn there is a difference',
    !overW('org/icon.component', { library: 'Icon/case', drawn: 'Icon/star' }) && !overW('org/box/t.content', { library: 'b', drawn: 'c' }) && !overW('org/box/t.content'));
  ok('a part whose override is a field, not a swap, keeps its key a difference: two components of one name', !overW('org/box/t.key'));
  ok('an override a placed component has no prop for is left to code, its structure only; one a prop carries, a style the sheet reaches, and a name the reader gives stay differences',
    over('org/icon', { library: { kind: 'instance' }, drawn: null }) && over('org/icon.component', { library: 'Icon/case', drawn: null }) && !over('org/icon', { library: null, drawn: { kind: 'instance' } }) && !over('org/icon.width') && !over('org/icon.name') && !over('org/label.content') && !over('org/dot') && !over('org/dot.background'));
  // (a library's Column / Page: a cell's slot swapped to an icon tile the cell has no prop for, its key, corners, fill
  // and modes that tile's own)
  // (third review of 2026-11-27: a swapped-in component the library does not hold has no own to hold the reading to, so
  // its key, look and modes stay rows; only its insides are left, inside-foreign's)
  ok('a swap no prop passes, to a component the library does not hold, keeps its key, look and modes rows; its size stays a difference',
    !over('org/icon.key', { library: 'K', drawn: 'J' }) && !over('org/icon.radius', { library: 4, drawn: null }) && !over('org/icon.background', { library: 'x', drawn: null }) && !over('org/icon.modes.tile-colour', { library: 'a', drawn: null }) && !over('org/icon.height') && !over('org/icon.minWidth') && !over('org/dot.background'));
  const item = { component: 'Item', props: { label: { type: 'string', figma: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'A' } }, variants: [] };
  const menu = { component: 'Menu', props: {}, anatomy: { root: { kind: 'container' }, items: { kind: 'slot', parent: 'root' } }, variants: [] };
  const bar = { ...c, anatomy: { root: { kind: 'container' }, menu: { kind: 'instance', parent: 'root', component: 'Menu' }, 'menu/items': { kind: 'slot', parent: 'menu' }, 'menu/items/item': { kind: 'instance', parent: 'menu/items', component: 'Item' }, 'menu/items/item/label': { kind: 'text', parent: 'menu/items/item', content: 'B' }, 'menu/items/item/avatar': { kind: 'instance', parent: 'menu/items/item', component: 'Avatar' } } };
  const inFill = leftToCode(bar, (n) => ({ Item: item, Menu: menu })[n] || null);
  ok('in a slot this component fills, an override the placed item has no prop for is left to code; its words a prop passes, and the item itself, stay differences',
    inFill('menu/items/item/avatar', { library: { kind: 'instance' }, drawn: null }) && !inFill('menu/items/item/label.content') && !inFill('menu/items/item'));
  const deep = { ...bar, anatomy: { ...bar.anatomy, 'menu/items/item/box': { kind: 'container', parent: 'menu/items/item' }, 'menu/items/item/box/avatar': { kind: 'instance', parent: 'menu/items/item/box', component: 'Avatar' } } };
  const itemBox = { ...item, anatomy: { ...item.anatomy, box: { kind: 'container', parent: 'root' } } };
  const inDeep = leftToCode(deep, (n) => ({ Item: itemBox, Menu: menu })[n] || null);
  ok('an override deeper inside the item\'s own part is left to code; the part that holds it, and its fields, stay differences',
    inDeep('menu/items/item/box/avatar', { library: { kind: 'instance' }, drawn: null }) && !inDeep('menu/items/item/box') && !inDeep('menu/items/item/box.layout'));
  // (a pointer row as roundTrip gives it: found only where the pointer state decides it, `pointer`, with the design's
  // value at rest there, `rest`)
  const P = (library, drawn, rest = drawn) => ({ library, drawn, pointer: true, rest });
  // a placed instance's props only a pointer state gives: its own state at a pointer value where this one is at none, or
  // what a pointer state of this one's with no pseudo-class (`held`) alone sets on it, which no copy draws; a prop at rest
  // beside them, or one another state sets too, stays a difference. One a state with a pseudo-class sets is a copy the
  // markup holds and the sheet shows (to-code's pointerWithOf), and its own state at this one's pointer state is the
  // reader's forced pseudo-class (from-code forwardedAt): both read there, so a row is a difference
  // (2026-11-28: its own state at a value with a pseudo-class is drawn by this one's sheet where nothing forwards it,
  // to-code's drawnAsOf, and read back so: a row there is a difference; one with none, `Held`, stays left to code)
  { const link = { component: 'Link', props: { state: { type: 'enum', values: ['rest', 'hover', 'held'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Held'], role: 'interaction', pointer: ['hover', 'held'], figma: 'State' }, on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const held = { ...c, props: { state: { ...c.props.state, values: ['rest', 'focus', 'held'], pointer: ['focus', 'held'] } } };
    const card = (extra = [], at = 'held') => ({ ...held, anatomy: { ...c.anatomy, link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'False' } } }, variants: [{ when: { state: at }, set: { 'link.with': { On: 'True' } } }, ...extra] });
    const L = (k) => leftToCode(k, (n) => (n === 'Link' ? link : null));
    ok('a placed instance\'s props only a pointer state the markup cannot copy gives are left to code; a prop at rest beside them, or one another state sets too, stays a difference',
      L(card())('link.with', { library: { State: 'Held' }, drawn: null }) && L(card())('link.with.State', { library: 'Held', drawn: null })
      && !L(card())('link.with.State', { library: 'Hover', drawn: null })
      && !L(card())('link.with', { library: { State: 'Held', On: 'True' }, drawn: null })
      && L(card())('link.with.On', P('True', 'False')) && !L(card())('link.with.On', P('False', 'True'))
      && !L({ ...card(), anatomy: { ...card().anatomy, link: { ...card().anatomy.link, with: { On: 'True' } } } })('link.with.On', P('True', 'False'))
      && !L(card([{ when: { state: 'rest' }, set: { 'link.with': { On: 'True' } } }]))('link.with.On', { library: 'True', drawn: 'False' })
      && L(card([{ when: { state: 'rest' }, set: { 'link.with': { On: 'True' } } }]))('link.with', P({ On: 'True' }, null)));
    ok('…one a pointer state with a pseudo-class gives is a copy read there, and its own state at this one\'s is forced and read there: rows at those are differences',
      !L(card([], 'focus'))('link.with.On', P('True', 'False')) && !L(card())('link.with.State', { library: 'Hover', drawn: null, whens: [{ state: 'focus' }] })
      && L(card())('link.with.State', { library: 'Held', drawn: null, whens: [{ state: 'rest' }, { state: 'focus' }] })
      && !L(card())('link.with.State', { library: 'Hover', drawn: null, whens: [{ state: 'rest' }, { state: 'focus' }] }));
    // (third review of 2026-11-28: named by the placed component's own settings, never the holder's: Held at :hover in
    // Link's, which the holder's lack, is drawn by the holder's sheet, a difference)
    const { HOUSE } = await import('./to-code.mjs');
    const own = (f) => (f === 'link' ? { ...HOUSE, pseudoClasses: { ...(HOUSE.pseudoClasses || {}), held: ':hover' } } : HOUSE);
    const linkF = { ...link, folder: 'link' }, LO = (k, settingsOf) => leftToCode(k, (n) => (n === 'Link' ? linkF : null), HOUSE, { settingsOf });
    ok('…its own state is named by its own settings: a value the holder\'s lack and its own name is no gap',
      !LO(card(), own)('link.with.State', { library: 'Held', drawn: null }) && LO(card())('link.with.State', { library: 'Held', drawn: null })); }
  { // (review of 2026-11-27: at a pointer combination the code is entitled to the rest's props alone; a wrong prop drawn
    // there, or the instance's own state drawn other than at its rest, is code's, a difference)
    const link = { component: 'Link', props: { state: { type: 'enum', values: ['rest', 'hover', 'held'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Held'], role: 'interaction', pointer: ['hover', 'held'], figma: 'State' }, on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const card = { ...c, props: { state: { ...c.props.state, values: ['rest', 'focus', 'held'], pointer: ['focus', 'held'] } }, anatomy: { ...c.anatomy, link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'False' } } }, variants: [{ when: { state: 'held' }, set: { 'link.with': { On: 'True' } } }] };
    const G = gapOf(card, (n) => (n === 'Link' ? link : null));
    ok('pointer props are left to code only where the reading drew the rest\'s props there; a wrong prop drawn stays a difference',
      G('link.with.On', P('True', 'False')) === 'pointer-with' && G('link.with.On', P('True', 'Maybe', 'False')) === null && G('link.with', P({ On: 'True' }, { On: 'Maybe' }, { On: 'False' })) === null
      && G('link.with.State', { library: 'Held', drawn: null }) === 'pointer-with' && G('link.with.State', { library: 'Held', drawn: 'Rest' }) === 'pointer-with'
      && G('link.with.State', { library: 'Held', drawn: 'Pressed' }) === null && G('link.with', { library: { State: 'Held' }, drawn: { State: 'Pressed' } }) === null && G('link.with', { library: { State: 'Held' }, drawn: { On: 'True' } }) === null
      && G('link.with.State', { library: 'Hover', drawn: null }) === null); }
  { // (review: a variant at another state that adds the instance with the same props makes them no pointer state's alone)
    const link = { component: 'Link', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const card = { ...c, props: { ...c.props, size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, anatomy: { ...c.anatomy, link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'False' } } },
      variants: [{ when: { state: 'focus' }, set: { 'link.with': { On: 'True' } } }, { when: { size: 'lg' }, add: { link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'True' } } } }] };
    const L = leftToCode(card, (n) => (n === 'Link' ? link : null));
    ok('props another state adds the instance with are no pointer state\'s: a difference there stays one', !L('link.with.On', { library: 'True', drawn: null }) && !L('link.with', P({ On: 'True' }, null))); }
  ok('the rows left to code are counted, as a leg of their own, so a rise there is said', worse(counts({ self: { a: { rows: [], left: [{}, {}] } } }), { self: { a: 0 }, 'self left': { a: 1 } }).some((w) => /self left a: 1 → 2/.test(w))
    && !worse(counts({ self: { a: { rows: [], left: [] } } }), { self: { a: 0 }, 'self left': { a: 1 } }).length); }

{ const pill = { contract: 1, component: 'Pill', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', align: 'start' } } }, variants: [] };
  const c = { contract: 1, component: 'C', props: {}, anatomy: { root: { kind: 'container' }, p: { kind: 'instance', parent: 'root', component: 'Pill' } }, variants: [] };
  const left = leftToCode(c, (n) => (n === 'Pill' ? pill : null));
  ok('a placed component\'s own layout overridden on the instance is code\'s to say (its own sheet styles it); its size, its fill, and a look the design leaves to the component (its sheet drifting), are not',
    left('p.layout', { library: { align: 'center' } }) && left('p.layout.align', { library: 'center', drawn: 'start' }) && !left('p.width', { library: 'fill' }) && !left('p.background', { library: 'C/x' })
    && !left('p.layout', { library: null, drawn: { align: 'end' } })
    // (review of 2026-11-27: only where the reading drew the component's own look there; another drawn is code's)
    && !left('p.layout.align', { library: 'center', drawn: 'end' }) && !left('p.layout', { library: { align: 'center' }, drawn: { direction: 'row', align: 'end' } }) && left('p.layout', { library: { align: 'center' }, drawn: { direction: 'column', align: 'start' } })); }
{ // a swap of a drawing alone (a slot's placeholder: no props, nothing but boxes and shapes) is drawn by name, as an
  // icon's mark: its own layout is its drawing's, as a component the library does not hold; unswapped, it is placed
  const slot = { contract: 1, component: 'Slot', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', align: 'start' } }, bg: { kind: 'graphic', parent: 'root' } }, variants: [] };
  const c = { contract: 1, component: 'Bar', props: { middle: { type: 'instance', swaps: ['middle'] } }, anatomy: { root: { kind: 'container' }, middle: { kind: 'instance', parent: 'root', component: 'Slot', layout: { direction: 'row', align: 'center' } } }, variants: [] };
  const g = gapOf(c, (n) => (n === 'Slot' ? slot : null)), g2 = gapOf({ ...c, props: {} }, (n) => (n === 'Slot' ? slot : null));
  // (second review of 2026-11-27: a drawing the library holds has a main, so its look is held to that, placed-own-look's,
  // never foreign-own's: drawn as its main's own, left; drawn otherwise, a difference)
  ok('a swapped drawing the library holds is held to its main\'s own layout (placed-own-look), never foreign-own; its size stays a difference', g('middle.layout', { library: { align: 'center' } }) === 'placed-own-look' && !g('middle.width', { library: 'fill' })
    && g('middle.layout', { library: { align: 'center' }, drawn: { direction: 'column' } }) === null && g2('middle.layout', { library: { align: 'center' } }) !== 'foreign-own');
  // (review of 2026-11-27: its insides are its held main's, drawn by name from it, so compared; and no size or place of a
  // foreign component inside this one is its own, however the row is spelt)
  ok('the insides of a drawing the library holds, swapped by a prop, are compared; a foreign component\'s size and place are never foreign-own',
    g('middle/bg.background', { library: 'x', drawn: 'y' }) === null && g('middle.layout.width', { library: 10, drawn: 12 }) === null && g('middle.position', { library: 'absolute', drawn: null }) === null);
  // (and inside a placed component whose own prop swaps it: drawn as a mark there too)
  const page = { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container' }, bar: { kind: 'instance', parent: 'root', component: 'Bar' }, 'bar/middle': { kind: 'instance', parent: 'bar', component: 'Slot', layout: { direction: 'row', align: 'center' } } }, variants: [] };
  ok('a drawing swapped by the placed component\'s own prop is held to its main there too', gapOf(page, (n) => ({ Slot: slot, Bar: c })[n] || null)('bar/middle.layout', { library: { align: 'center' } }) === 'placed-own-look'); }
{ const item = { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const list = { contract: 1, component: 'List', props: { size: { type: 'enum', values: ['l', 's'], default: 'l' } }, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Size: 'L' } } },
    variants: [{ when: { size: 's' }, set: { 'item.with': { Size: 'S' } } }] };
  const holder = { contract: 1, component: 'Drop', props: {}, anatomy: { root: { kind: 'container' }, list: { kind: 'instance', parent: 'root', component: 'List' }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item', with: { Size: 'L', Type: 'Multi' } } }, variants: [] };
  const left = leftToCode(holder, (n) => ({ List: list, Item: item })[n] || null);
  ok('a prop given to an instance nested in a placed component that no variant of it ever sets so is code\'s to say, though another prop of that instance varies; one a variant sets is passed',
    left('list/item.with.Type', { library: 'Multi' }) && left('list/item.with', { library: { Size: 'L', Type: 'Multi' }, drawn: { Size: 'L' } })
    // (review of 2026-11-27: only where the reading drew the list's own props for it; another drawn is code's)
    && !left('list/item.with.Type', { library: 'Multi', drawn: 'Single' }) && !left('list/item.with', { library: { Size: 'L', Type: 'Multi' }, drawn: { Size: 'S' } })
    && !leftToCode({ ...holder, anatomy: { ...holder.anatomy, 'list/item': { ...holder.anatomy['list/item'], with: { Size: 'S' } } } }, (n) => ({ List: list, Item: item })[n] || null)('list/item.with.Size', { library: 'S' })); }
{ const c = { contract: 1, component: 'Tile', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Glyph', width: 'fill', with: { size: 'S' } }, 'icon/glyph': { kind: 'graphic', parent: 'icon' } }, variants: [] };
  const left = leftToCode(c, () => null), known = leftToCode(c, (n) => (n === 'Glyph' ? { contract: 1, component: n, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] } : null));
  // (2026-12-10: its props too are measured where its mark says them, data-with: placed by no prop and in no placed component)
  ok('a placed component the library does not hold (marked, data-icon) leaves its insides, layout and clipping to code; its size, place and the props its mark says stay measured, and a held one\'s are not left',
    left('icon/glyph', { library: {}, drawn: null }) && left('icon/glyph.width', { library: 12 }) && !left('icon.with', { library: { size: 'S' } }) && !left('icon.with.size', { library: 'S' }) && left('icon.layout', { library: {} })
    && !left('icon.with.Size', { library: '16' }) && !left('icon.width', { library: 'fill' }) && !left('icon.minWidth', { library: 24 }) && !left('root.layout', { library: {} })
    && !known('icon.with.size', { library: 'S' }));
  // (second review of 2026-11-27: only where the reading drew that component's own as the snapshot knows it, the
  // instance's own fields at the default combination, or no prop, as the markup passes none; a layout or a prop code
  // drew of its own is a difference)
  const tl = { ...c, anatomy: { ...c.anatomy, icon: { ...c.anatomy.icon, layout: { direction: 'row' } } } };
  const swappedC = { ...c, props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['icon'] } } }, lsw = leftToCode(swappedC, () => null);
  ok('a foreign component\'s own props (a prop\'s swap, no data-with), layout and clipping are left to code only where the reading drew its own as the snapshot holds it',
    lsw('icon.with.size', { library: 'S', drawn: null }) && !lsw('icon.with.size', { library: 'S', drawn: 'M' }) && !left('icon.with.size', { library: 'S', drawn: null }) && !left('icon.layout', { library: null, drawn: { direction: 'column' } })
    && leftToCode(tl, () => null)('icon.layout.direction', { library: 'column', drawn: 'row' }) && !leftToCode(tl, () => null)('icon.layout.direction', { library: 'column', drawn: 'wrap' }));
  // (third review of 2026-11-27: held at the row's own combinations, a size l giving it M; and where the instance is not
  // drawn, no own to hold it to, so no excuse. A part the design leaves out that the reading draws is readable: a row)
  const sized = { ...c, props: { size: { type: 'enum', values: ['s', 'l'], default: 's' }, glyph: { type: 'instance', figma: 'Glyph', swaps: ['icon'] } }, variants: [{ when: { size: 'l' }, set: { 'icon.with': { size: 'M' } } }] };
  const late = { ...c, props: { size: { type: 'enum', values: ['s', 'l'], default: 's' } }, anatomy: { root: c.anatomy.root }, variants: [{ when: { size: 'l' }, add: { icon: c.anatomy.icon } }] };
  ok('a foreign component\'s own is the one at the row\'s own combinations, none where it is not drawn; a part the design leaves out inside it that the reading draws is a row',
    leftToCode(sized, () => null)('icon.with.size', { library: 'M', drawn: 'M', whens: [{ size: 'l' }] }) && !leftToCode(sized, () => null)('icon.with.size', { library: 'M', drawn: 'S', whens: [{ size: 'l' }] })
    && !leftToCode(late, () => null)('icon.layout', { library: { direction: 'row' }, drawn: { direction: 'column' } })
    && !left('icon/glyph', { library: null, drawn: { kind: 'graphic' } }) && left('icon/glyph', { library: { kind: 'graphic' }, drawn: null })
    // (fourth review: a value the reading draws inside it, other than the design's, is read: a row; none drawn is left)
    && !left('icon/glyph.width', { library: 12, drawn: 16 }) && left('icon/glyph.width', { library: 12, drawn: null })); }

{ const c = { contract: 1, component: 'Pointer', props: {}, anatomy: { root: { kind: 'container' }, tip: { kind: 'graphic', parent: 'root', width: 15, height: 9, radius: 'mixed' }, card: { kind: 'container', parent: 'root', radius: 'mixed' }, bar: { kind: 'graphic', parent: 'root', shape: 'rectangle', radius: 'mixed' }, box: { kind: 'container', parent: 'root', radius: 4 } }, variants: [] };
  const left = leftToCode(c);
  ok('a radius the design holds only as mixed on a path (its corners, which no box\'s four say) is code\'s to say; mixed on a box (an older snapshot\'s), and a radius it holds, are not',
    left('tip.radius', { library: 'mixed', drawn: null }) && !leftToCode({ ...c, variants: [{ when: {}, set: { 'tip.shape': 'rectangle' } }] })('tip.radius', { library: 'mixed', drawn: null }) && !left('card.radius', { library: 'mixed', drawn: 8 }) && !left('bar.radius', { library: 'mixed', drawn: null }) && !left('box.radius', { library: 4, drawn: null })); }
{ const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-')), r = createRequire(import.meta.url);
  const { compact } = r('../snapshot/spec.cjs'), { derive } = r('./derive.cjs');
  const spec = compact({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi' }] }] });
  for (const [f, c] of [['fresh', derive(spec, ['T'], NONE_RECORDED)], ['old', { ...derive(spec, ['T'], NONE_RECORDED), anatomy: { root: { kind: 'container' } } }], ['gone', null]]) {
    fs.mkdirSync(path.join(d, f)); fs.writeFileSync(path.join(d, f, 'figma.json'), JSON.stringify(spec)); if (c) fs.writeFileSync(path.join(d, f, 'contract.json'), JSON.stringify(c)); }
  ok('the rewrite a stale store asks for carries the projects root the run read, so the store it writes is the one the run reads', rewriteHint('/x/components', '/r') === 'TOOLKIT_PROJECTS_ROOT=/r node tools/component-contract/write.cjs /x/components' && rewriteHint('/x/components', '') === 'node tools/component-contract/write.cjs /x/components');
  { // a store under another projects root than the run's: write.cjs refuses, naming the root, and writes nothing
    const other = fs.mkdtempSync(path.join(os.tmpdir(), 'root-')), comps = path.join(other, 'lib', 'figma-design-system', 'snapshot', 'components');
    fs.mkdirSync(path.join(comps, 'chip'), { recursive: true });
    fs.writeFileSync(path.join(comps, 'chip', 'figma.json'), JSON.stringify({ name: 'Chip', type: 'COMPONENT' }));
    const r = spawnSync(process.execPath, [path.join(HERE_W, 'write.cjs'), comps], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: fs.mkdtempSync(path.join(os.tmpdir(), 'run-')) } });
    ok('write.cjs: a store no project under the run\'s root registers is refused with the root to run under, nothing written', r.status === 2 && r.stderr.includes(`TOOLKIT_PROJECTS_ROOT=${other} `) && !fs.existsSync(path.join(comps, 'chip', 'contract.json')));
    fs.rmSync(other, { recursive: true, force: true });
  }
  ok('an official contract an older derive.cjs wrote is named, so a measure is never taken against yesterday\'s rules', JSON.stringify(staleContracts(d)) === '["gone","old"]' && staleContracts(path.join(d, 'none')).length === 0);
  { // the components asked for alone: derive runs on those, and each is refused as the whole store's check refuses it
    const { checkSpecs } = r('../snapshot/check-specs.cjs');
    const moved = compact({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'HORIZONTAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi' }] }] });
    fs.mkdirSync(path.join(d, 'moved')); fs.writeFileSync(path.join(d, 'moved', 'contract.json'), JSON.stringify(derive(spec, ['T'], NONE_RECORDED)));
    fs.writeFileSync(path.join(d, 'moved', 'figma.json'), JSON.stringify(moved)); // a re-snapshot that moved the spec, the contract not rewritten
    const whole = checkSpecs(d).bad.filter((b) => /contract\.json|no contract can be derived/.test(b)).map((b) => b.split(':')[0]);
    ok('a spec changed since its contract was written, and a contract an older derive wrote, are named when asked for alone; one not asked for is not derived',
      JSON.stringify(staleContracts(d, ['moved'])) === '["moved"]' && JSON.stringify(staleContracts(d, ['old', 'fresh'])) === '["old"]' && staleContracts(d, ['fresh']).length === 0
      && JSON.stringify(staleContracts(d)) === JSON.stringify(whole) && JSON.stringify(whole) === '["gone","moved","old"]');
  }
  { // a component asked for places another whose contract is stale: that one is named too, since the reading draws it (report f6851cc3)
    const e = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-nested-')), inner = compact({ name: 'Inner', props: {}, variants: [{ name: 'Inner', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi' }] }] });
    const put = (f, spec, c) => { fs.mkdirSync(path.join(e, f)); fs.writeFileSync(path.join(e, f, 'figma.json'), JSON.stringify(spec)); fs.writeFileSync(path.join(e, f, 'contract.json'), JSON.stringify(c)); };
    put('inner', inner, { ...derive(inner, ['Inner'], NONE_RECORDED), anatomy: { root: { kind: 'container' } } });
    const outer = compact({ name: 'Outer', props: {}, variants: [{ name: 'Outer', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi' }] }] }), oc = derive(outer, ['Outer'], NONE_RECORDED);
    put('outer', outer, { ...oc, anatomy: { ...oc.anatomy, slot: { kind: 'instance', component: 'Inner' } } });
    put('alone', inner, { ...derive(inner, ['Inner'], NONE_RECORDED), component: 'Alone', anatomy: { root: { kind: 'container' } } });
    // and two copies of one name (a web and a mobile Alone): the one a component asked for places by key is named, though the other copy is asked too
    put('alone-web', inner, { ...derive(inner, ['Inner'], NONE_RECORDED), component: 'Alone', figma: { key: 'web' } });
    put('alone-mobile', inner, { ...derive(inner, ['Inner'], NONE_RECORDED), component: 'Alone', figma: { key: 'mob' }, anatomy: { root: { kind: 'container' } } });
    put('card', outer, { ...oc, component: 'Card', anatomy: { ...oc.anatomy, slot: { kind: 'instance', component: 'Alone', key: 'mob' } } });
    const pair = staleContracts(e, ['card', 'alone-web']);
    ok('a stale copy of a name placed by its key is named, though the other copy of that name is asked for too', pair.includes('alone-mobile'));
    const got = staleContracts(e, ['outer']);
    ok('a stale contract nested in a component asked for is named with it; one nothing asked for places is not', got.includes('inner') && !got.includes('alone'));
    fs.rmSync(e, { recursive: true, force: true }); }
  fs.rmSync(d, { recursive: true, force: true }); }
{ // the project's built tokens against what its snapshot builds today, by the token build itself (Style Dictionary from tools/tokens)
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'tokens-')), snap = path.join(repo, 'design', 'figma.json');
  fs.mkdirSync(path.dirname(snap)); fs.symlinkSync(path.join(HERE_W, '..', 'tokens', 'node_modules'), path.join(repo, 'node_modules'));
  fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"fixture","private":true}');
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ project: 'fixture', paths: { tokens: 'design/figma.json', styles: 'styles' } }));
  const tokens = (border) => fs.writeFileSync(snap, JSON.stringify({ _meta: { file: 'UI library', fileId: 'x' }, collections: { Semantic: { modes: ['Light'], values: { Light: { 'Color/Border/default': border } }, alias: {} } }, textStyles: [], paintStyles: [], effects: [] }));
  tokens('rgb(11 18 14 / 0.14)');
  const { tokenBuild } = await import('../tokens/build.mjs');
  const built = await tokenBuild(repo, { quiet: true });
  const fresh = await staleTokens(repo);
  tokens('rgb(11 18 40 / 0.14)');
  const was = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = '/r';
  const moved = await staleTokens(repo);
  if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
  // a snapshot that builds nothing (a collision) is its own line, with no rebuild that would refuse again
  const good = fs.readFileSync(snap, 'utf8');
  fs.writeFileSync(snap, JSON.stringify({ ...JSON.parse(good), paintStyles: [{ name: 'Color/Border/$default', paints: [{ type: 'SOLID', color: '#ff0000' }] }] }));
  const clash = await staleTokens(repo);
  ok('a snapshot whose build refuses is said as that, the collision named, with no rebuild command', clash && clash.refuse && /^the project's snapshot builds no tokens \(tokens: "Color\/Border\/default" \(variable in Semantic\) and "Color\/Border\/\$default" \(colour style\) both become --color-border-default/.test(clash.said) && !/build\.mjs --repo/.test(clash.said), clash && clash.said);
  // and a build that throws is said, not refused
  fs.writeFileSync(snap, '{ not json');
  const thrown = await staleTokens(repo);
  ok('a build that cannot run (it throws) is said, never refused', thrown && !thrown.refuse && /could not run/.test(thrown.said), thrown && thrown.said);
  fs.writeFileSync(snap, good);
  fs.rmSync(path.join(repo, 'node_modules'));
  const unbuildable = await staleTokens(repo);
  fs.writeFileSync(path.join(repo, 'package.json'), '{"name":"fixture","private":true,"devDependencies":{"style-dictionary":"5.5.1"}}');
  const uninstalled = await staleTokens(repo);
  ok('style-dictionary declared but not installed is said as an install to run, never a dependency to add; undeclared, as the add',
    /add it as a dev dependency/.test(unbuildable.said) && /declares it: run the package manager's install there/.test(uninstalled.said) && !/add it as/.test(uninstalled.said), uninstalled && uninstalled.said);
  ok('tokens the snapshot builds today pass; a re-snapshot that moved one refuses the run, naming the file and the rebuild under the run\'s projects root; one that cannot be built here is said, not refused; no repo, nothing to check',
    built.code === 0 && fresh === null
    && moved && moved.refuse && moved.said.includes('styles/_tokens.scss differs') && moved.said.endsWith(`run TOOLKIT_PROJECTS_ROOT=/r node ${path.resolve(HERE_W, '..', 'tokens', 'build.mjs')} --repo ${repo}`)
    && unbuildable && !unbuildable.refuse && /style-dictionary is not installed/.test(unbuildable.said)
    && (await staleTokens(null)) === null);
  fs.rmSync(repo, { recursive: true, force: true }); }
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'closure-')), w = (f, s) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); };
  w('a.mjs', "const s = createRequire(import.meta.url)('./h.cjs');\nrequire(`./i`);\nimport { x } from './b.mjs';\nconst c = await import('./sub/c.mjs');\nconst req = createRequire(import.meta.url); req('./d.cjs');\nimport(path.join(HERE, 'e.mjs'));\nimport './skip.mjs';");
  w('b.mjs', "export const x = 1; import '../outside-missing.mjs';"); w('sub/c.mjs', "import y from '../b.mjs';"); w('d.cjs', "require('./f.json');"); w('f.json', '{}'); w('e.mjs', ''); w('skip.mjs', "import './g.mjs';"); w('g.mjs', ''); w('h.cjs', ''); w('i.js', '');
  const got = importClosure([path.join(d, 'a.mjs')], new Set([path.join(d, 'skip.mjs')])).map((f) => path.relative(d, f));
  ok('importClosure: static, literal dynamic and require()d files, transitively; a skipped file and what only it imports left out; a built path not followed', JSON.stringify(got) === JSON.stringify(['a.mjs', 'b.mjs', 'd.cjs', 'f.json', 'h.cjs', 'i.js', 'sub/c.mjs']));
  fs.rmSync(d, { recursive: true, force: true });
}
{
  const all = [['a1', 'A'], ['a2', 'A'], ['a3', 'A'], ['b1', 'B'], ['c1', 'C'], ['c2', 'C'], ['r', 'R']].map(([folder, page]) => ({ folder, page }));
  const p = pickPanel(all, ['r', 'gone'], 5);
  ok('pickPanel: the components already read first, then pages in turn, never twice, at most n', p[0] === 'r' && p.length === 5 && new Set(p).size === 5 && ['A', 'B', 'C'].every((pg) => p.some((f) => f[0] === pg.toLowerCase())));
  ok('pickPanel: the same library gives the same panel, whatever order it comes in', JSON.stringify(pickPanel([...all].reverse(), ['r'], 5)) === JSON.stringify(p));
  ok('pickPanel: every published component before any hidden one, a page of building blocks included', JSON.stringify(pickPanel([{ folder: 'x1', page: 'X', hidden: true }, { folder: 'x2', page: 'X' }, { folder: 'y1', page: 'Y', hidden: true }, { folder: 'z', page: 'Z' }], [], 3).slice(0, 2).sort()) === '["x2","z"]');
  ok('pickPanel: a library smaller than n is taken whole', pickPanel(all, [], 30).length === 7);
}
{ // a held-out set: a seeded draw from components off the panel, fixed in a file of its own, never naming a panel component
  const { readHeldOut, heldOutFile } = await import('./panel.mjs');
  const all = Array.from({ length: 40 }, (_, i) => ({ folder: `c${i}`, page: `P${i % 8}` }));
  const one = pickPanel(all, [], 10, '1'), again = pickPanel([...all].reverse(), [], 10, '1'), other = pickPanel(all, [], 10, '2');
  ok('pickPanel with a seed: the same seed the same set, another seed another, none the panel\'s own order', JSON.stringify(one) === JSON.stringify(again) && JSON.stringify(one) !== JSON.stringify(other) && JSON.stringify(pickPanel(all, [], 10)) !== JSON.stringify(one));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'held-'));
  fs.mkdirSync(path.join(home, 'round-trip'));
  fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['a', 'b'] }));
  const none = readHeldOut(home);
  fs.writeFileSync(heldOutFile(home), JSON.stringify({ components: ['c', 'd'] }));
  const kept = readHeldOut(home);
  fs.writeFileSync(heldOutFile(home), JSON.stringify({ components: ['c', 'b'] }));
  let refused = null; try { readHeldOut(home); } catch (e) { refused = e.message; }
  ok('readHeldOut: none where there is no file, its list where there is, refused where it names a panel component', none === null && JSON.stringify(kept) === '["c","d"]' && /names panel components \(b\)/.test(refused || ''), refused);
  fs.rmSync(home, { recursive: true, force: true });
  const m = { legs: { figma: { x: { rows: [] } } } }, line = figmaRoundLines('lib', m, { commit: 'c', date: 'd', at: 'draw', set: 'held-out' })[0], plain = figmaRoundLines('lib', m, { commit: 'c', date: 'd', at: 'draw' })[0];
  ok('figmaRoundLines: a line says the route it was drawn by', figmaRoundLines('lib', { legs: { figma: { x: { rows: [] } } } }, { commit: 'c', date: 'd', at: 'draw', route: 'cloud' })[0].route === 'cloud');
  ok('routeMoved: a reading drawn on another route than today\'s is stale; one before the route was recorded was the bridge\'s', /drawn through the Desktop Bridge, today's route Figma's cloud/.test(routeMoved({ spec: 'a' }, { route: 'cloud' }) || '')
    && /drawn through Figma's cloud, today's route the Desktop Bridge/.test(routeMoved({ route: 'cloud' }, { route: 'bridge' }) || '') && routeMoved({ route: 'cloud' }, { route: 'cloud' }) === null && routeMoved({}, { route: 'bridge' }) === null);
  { const T = await import('./eval-today.mjs'), taken = { a: { drawnFrom: { route: 'cloud' } }, b: { drawnFrom: {} } }, now = { a: { route: 'bridge', drawing: 'd' }, b: { route: 'cloud' }, never: { route: 'bridge' } }, own = T.onOwnRoute?.(now, taken), by = T.otherRoutes?.(now, taken);
    ok('…and a push holds each reading to the route it was drawn on, every other input as it is today', !!own && !!routeMoved(taken.a.drawnFrom, now.a) && routeMoved(taken.a.drawnFrom, own.a) === null && routeMoved(taken.b.drawnFrom, own.b) === null && own.a.drawing === 'd' && own.never.route === 'bridge' && T.onOwnRoute(undefined, taken) === undefined, JSON.stringify(own));
    ok('…and an accept refused over a reading of another route says how to keep that route, over any other nothing', JSON.stringify(by) === '{"cloud":["a"],"bridge":["b"]}' && /TOOLKIT_DRAW_ROUTE=cloud/.test(T.keepRoute(by, ['a'])) && !/=bridge/.test(T.keepRoute(by, ['a'])) && T.keepRoute(by, ['never']) === '', JSON.stringify(by)); }
  ok('figmaRoundLines: a held-out line says its set and names no component in its mechanisms, its sets kept; the panel\'s line is as before', line.set === 'held-out' && line.mechanisms.every((g) => !('components' in g)) && JSON.stringify(line.sameSet) === '["x"]' && !('set' in plain));
  const { reportScope, unknownNames } = await import('./eval.mjs');
  { const { checkOutcome, scoped } = await import('./eval.mjs');
    const was = { figma: { a: 0, h: 0 } }, legs = { figma: { a: { rows: [] } } };
    const only = reportScope(null, ['a', 'h'], ['h']);
    let out; try { out = checkOutcome(scoped(was, only), { figma: { a: 0 } }, legs); } catch (e) { out = { error: e.message }; }
    ok('a whole-library check with a held-out set reads what was accepted over the same scope: a held-out component accepted before is not lost', out && !out.fail && !JSON.stringify(out).includes('"h"'), out); }
  ok('reportScope: the panel where given; else the library less its held-out set; every component where there is none', JSON.stringify(reportScope(['a'], ['a', 'b', 'c'], ['c'])) === '["a"]' && JSON.stringify(reportScope(null, ['a', 'b', 'c'], ['c'])) === '["a","b"]' && JSON.stringify(reportScope(null, ['a', 'b'], [])) === '[]');
  const un = unknownNames(['a', 'gone', 'left', 'typo'], ['a'], ['gone'], ['left']);
  ok('unknownNames: a panel or held-out component gone from the library is said as such; any other name refused', JSON.stringify(un.said) === '["panel: gone is not in the library now","held-out: left is not in the library now"]' && JSON.stringify(un.refused) === '["typo"]', un);
}
{ // --panel with names reads those names alone (2026-12-10: eval --self --panel a b read the whole panel)
  const { panelNames } = await import('./eval.mjs');
  ok('panelNames: names given narrow the panel to them; none given, the panel and then the held-out set, each once', JSON.stringify(panelNames(['b'], ['a', 'b', 'c'], ['h'])) === '["b"]' && JSON.stringify(panelNames([], ['a', 'b'], ['b', 'h'])) === '["a","b","h"]' && JSON.stringify(panelNames([], ['a'], null)) === '["a"]');
}
ok('a panel\'s check and diff hold only its own components', JSON.stringify(scoped({ self: { a: 1, b: 2 }, figma: { b: 3 } }, ['a'])) === '{"self":{"a":1},"figma":{}}');
ok('a panel\'s accept replaces its own components and keeps every other\'s', JSON.stringify(merged({ self: { a: 1, b: 2 } }, { self: { a: 5 }, second: { a: 0 } }, ['a'])) === '{"self":{"b":2,"a":5},"second":{"a":0}}');
// 2026-11-30: a panel accepted with only the Figma leg read wrote `"self": {}` and dropped every accepted self count
{ const { accepting, keptUnmeasured } = await import('./eval.mjs');
  const was = { self: { a: 3, b: 4, z: 9 }, 'self left': { a: 1 }, figma: { a: 2 } };
  const legs = { self: { a: { skipped: 'not read' }, b: { skipped: 'not read' } }, figma: { a: { rows: [] }, b: { rows: [{ at: 'x' }] } } };
  ok('--accept: a component not measured on a leg keeps its accepted count there, and on the counts derived from it', JSON.stringify(accepting(was, counts(legs), legs, ['a', 'b'])) === JSON.stringify({ self: { z: 9, a: 3, b: 4 }, 'self left': { a: 1 }, figma: { a: 0, b: 1 } }), accepting(was, counts(legs), legs, ['a', 'b']));
  ok('--accept: its accepted causes are kept as its counts are', JSON.stringify(accepting({ self: { a: { x: 3 } } }, {}, { self: { a: { skipped: 'y' } } }, null)) === '{"self":{"a":{"x":3}}}');
  ok('--accept: a component gone from the store (no entry on any leg) is dropped', JSON.stringify(accepting({ self: { gone: 5, a: 1 } }, counts({ self: { a: { rows: [] } } }), { self: { a: { rows: [] } } }, null)) === '{"self":{"a":0}}');
  ok('--accept: what it kept unmeasured is counted by leg', JSON.stringify(keptUnmeasured(was, legs)) === '{"self":2}' && JSON.stringify(keptUnmeasured(null, legs)) === '{}'); }
// the read cache's hits and misses over a leg, summed from each reading's own line, so they reach the --log
{
  const { cacheSaid } = await import('./from-code.mjs');
  // (each reading's line as from-code writes it, a prune among them)
  const said = (h, m, k, l) => `x: 3 props\n${cacheSaid({ hits: h, misses: m, kept: k, launched: l, pruned: l && { background: 4242 } })}\n`;
  ok('cacheLine: one line for a leg, its readings\' hits, misses and launches summed', cacheLine([said(10, 0, 0, false), said(5, 2, 7, true), 'broke before the cache\n'], 'lib-a self') === 'lib-a self read cache: 15 hits, 2 misses (combinations asked of the page), 7 answers newly kept; Chrome launched by 1 of 2 readings');
  ok('cacheLine: none where no reading said one (the cache off, nothing read)', cacheLine(['x: 3 props\n'], 'lib-a self') === null && cacheLine([], 'lib-a self') === null);
}
// --projects: the steps as child runs, stubbed (a real one measures and takes the lock)
{
  { // a report's round with --held-out: each set its own lines, the held-out set's marked and without a Figma line
    const { reportRoundLines } = await import('./eval.mjs');
    const r = (same) => ({ rows: same ? [] : [{ at: 'x', library: 1, drawn: 2 }], combinations: 1 });
    const m = { legs: { self: { a: r(true), b: r(false), h: r(true) }, second: { a: r(true), h: r(false) }, figma: { a: r(true), h: r(true) } } };
    const at = { commit: 'c', date: 'd' };
    const plain = reportRoundLines('L', m, at);
    ok('reportRoundLines: without sets, one line per leg over every component, as before', plain.length === 3 && plain.every((l) => !l.set) && plain.find((l) => l.leg === 'self').of === 3, JSON.stringify(plain));
    const split = reportRoundLines('L', m, at, [{ set: null, names: ['a', 'b'], whole: true }, { set: 'held-out', names: ['h'], whole: false }]);
    const p = (leg, set) => split.find((l) => l.leg === leg && (l.set || null) === set);
    ok('reportRoundLines: the panel\'s lines count the panel alone; the held-out set\'s are its own, marked, partial where not whole, and carry no Figma line',
      p('self', null).of === 2 && p('self', null).same === 1 && p('self', 'held-out').of === 1 && p('self', 'held-out').same === 1 && p('second', 'held-out').same === 0
      && p('self', 'held-out').partial === true && !p('self', null).partial && !!p('figma', null) && !p('figma', 'held-out'), JSON.stringify(split)); }
  { // --held-out goes beside --panel, and only on a draw, a self or second read, or a round (--diff --round): a plain
    // report, a diff with no round, --browser, --refresh, --fields and --causes would fold it into the panel's headline
    const { heldOutRefused } = await import('./eval.mjs');
    const at = (o) => heldOutRefused({ heldOut: true, panel: true, ...o });
    ok('--held-out without --panel is refused, even on a self read', heldOutRefused({ heldOut: true, self: true }) && !heldOutRefused({ heldOut: false }));
    ok('--held-out is refused beside a plain report, --diff without --round, --browser, --refresh, --fields and --causes (none of those a read or a round)',
      at({}) && at({ showDiff: true }) && at({ round: true }));
    ok('--held-out is taken beside --panel by --self, --second, --diff --round and --draw', !at({ self: true }) && !at({ second: true }) && !at({ showDiff: true, round: true }) && !at({ into: 'K' })); }
  { // the main path's round: --held-out's set given, each set its lines by the library's own files; none given, as before
    const { reportRound } = await import('./eval.mjs');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-round-'));
    const comps = path.join(home, 'components');
    for (const f of ['a', 'h']) { fs.mkdirSync(path.join(comps, f), { recursive: true }); fs.writeFileSync(path.join(comps, f, 'contract.json'), JSON.stringify({ component: f.toUpperCase(), props: {}, anatomy: { root: { kind: 'container' } } })); }
    fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true }); fs.writeFileSync(path.join(home, 'round-trip', 'held-out.json'), JSON.stringify({ components: ['h'] }));
    const where = { projectDir: home, paths: { components: comps } };
    const { readingKey } = await import('./eval.mjs');
    const sd = path.join(home, 'round-trip', 'self', 'from-code');
    fs.mkdirSync(sd, { recursive: true });
    for (const f of ['a', 'h']) fs.writeFileSync(path.join(sd, `${f}.json`), JSON.stringify({ asFigma: { component: f }, at: 'now' }));
    const ka = readingKey({ asFigma: { component: 'a' } }), kh = readingKey({ asFigma: { component: 'h' } });
    const r = () => ({ rows: [], combinations: 1 });
    const m = { legs: { self: { a: r(), h: r() }, second: { a: r() }, figma: { a: r() } } };
    const split = reportRound(where, 'L', m, { commit: 'c', date: 'd' }, ['a', 'h'], ['h']);
    const plain = reportRound(where, 'L', m, { commit: 'c', date: 'd' }, ['a', 'h'], null);
    const sl = (set) => split.find((l) => l.leg === 'self' && (l.set || null) === set);
    ok('reportRound: with the held-out set given, the panel line counts a alone, the held-out line h, each naming the readings it counted; none given, one line over both',
      sl(null).of === 1 && JSON.stringify(sl(null).read) === JSON.stringify({ a: ka }) && sl('held-out').of === 1 && JSON.stringify(sl('held-out').read) === JSON.stringify({ h: kh })
      && JSON.stringify(split.find((l) => l.leg === 'second' && !l.set).read) === '{"a":null}'
      && plain.find((l) => l.leg === 'self').of === 2 && !plain.some((l) => l.set) && !plain.find((l) => l.leg === 'figma').read, JSON.stringify({ split, plain }));
    // (keyed at the measure: a reading that moved between the keys taken before it and the line binds none)
    const { readingKeysNow, reportView } = await import('./eval.mjs');
    const before = readingKeysNow(home);
    fs.writeFileSync(path.join(sd, 'h.json'), JSON.stringify({ asFigma: { component: 'h', read: 'again' } }));
    const moved = reportRound(where, 'L', { legs: { self: { a: r(), h: r() } } }, { commit: 'c', date: 'd' }, ['a', 'h'], ['h'], before);
    const ml = (set) => moved.find((l) => l.leg === 'self' && (l.set || null) === set);
    ok('reportRound: a reading read again after the keys taken before the measure binds none; one unmoved binds its key',
      JSON.stringify(ml('held-out').read) === '{"h":null}' && JSON.stringify(ml(null).read) === JSON.stringify({ a: ka }) && before.self.a === ka, JSON.stringify(moved));
    // (a report with --held-out shows and diffs the panel alone; the held-out set is the round's lines only)
    const v = reportView({ home, legs: { self: { a: r(), h: r() }, figma: { a: r() } } }, ['a', 'h'], ['a', 'h'], ['h']);
    const v0 = reportView({ home, legs: { self: { a: r(), h: r() } } }, ['a', 'h'], null, null);
    ok('reportView: with --held-out the report, its diff scope and its accessibility scope are the panel alone; without, unchanged',
      JSON.stringify(Object.keys(v.m.legs.self)) === '["a"]' && JSON.stringify(v.scope) === '["a"]' && JSON.stringify(v.only) === '["a"]' && v.m.home === home
      && JSON.stringify(Object.keys(v0.m.legs.self)) === '["a","h"]' && v0.only === null, JSON.stringify({ v, v0 }));
    const rs = { ...r(), restated: ['box.width: 40 → 200, by dot', 'box.height: 20 → 20.004, by dot'] }, vr = reportView({ home, legs: { self: { a: rs, h: rs, k: rs }, second: { a: r(), h: r() } } }, ['a', 'h', 'k'], null, ['h', 'k']);
    ok('reportView: a held-out unit restated is said by count per leg, never named', JSON.stringify(vr.said) === '["self held-out: 2 units restated at the library\'s size of a parent, by up to 160px (a held-out unit is never named)"]' && !(v.said || ['none']).length && !(v0.said || ['none']).length, JSON.stringify(vr.said));
    fs.rmSync(home, { recursive: true, force: true }); }
  const go = async (projects, legs, rcs = () => 0) => { const ran = [], log = []; const rc = await runAll(projects, legs, { run: (a) => { ran.push(a.join(' ')); return rcs(ran.length); }, say: (l) => log.push(l), now: () => new Date(2026, 10, 20, 9, 5) }); return { ran, log, rc }; };
  const a = await go(['lib-a', 'lib-c'], ['self', 'second']);
  ok('runAll: per project, self then second on the panel and the held-out set, each reading only what changed (--changed), then its diff, project by project', JSON.stringify(a.ran) === JSON.stringify(['--project lib-a --self --panel --held-out --changed --jobs 4', '--project lib-a --second --panel --held-out --changed --jobs 4', '--project lib-a --panel --held-out --diff --round', '--project lib-c --self --panel --held-out --changed --jobs 4', '--project lib-c --second --panel --held-out --changed --jobs 4', '--project lib-c --panel --held-out --diff --round']) && a.rc === 0);
  ok('runAll: each step logged before with its time and args, after with its rc, and the end with its time', a.log[0] === '== 09:05 --project lib-a --self --panel --held-out --changed --jobs 4' && a.log[1] === '== rc 0' && a.log.at(-1) === '== done 09:05' && a.log.length === 13);
  const b = await go(['lib-a', 'lib-b', 'lib-c'], ['self'], (i) => (i === 1 ? 2 : i === 2 ? 1 : 3));
  ok('runAll: three failures in a row (rc 2 or more) stop the run; rc 1 is not a failure and resets the count', b.rc === 1 && b.ran.length === 5 && b.log.at(-1) === '== three failures in a row: stopped' && !b.log.some((l) => /done/.test(l)));
  const c = await go(['lib-a', 'lib-b'], ['self'], (i) => (i === 1 ? 2 : 0));
  ok('runAll: a step that failed, short of three in a row, still fails the run, which goes on to the end', c.rc === 1 && c.ran.length === 4 && c.log.at(-1) === '== done 09:05');
  const opts = (o) => projectsOptions(o, { cwd: '/here', labelError: (p) => (p === 'nope' ? `no context document for ${p}` : null) });
  ok('--projects: a misspelled label is refused, named, before any step', opts({ projects: 'lib-a,nope' }).error === 'no context document for nope');
  ok('--projects: jobs that are not a whole number, or no project, are refused', /usage/.test(opts({ projects: 'lib-a', jobs: 'abc' }).error) && /usage/.test(opts({ projects: ',' }).error) && /usage/.test(opts({ projects: 'lib-a', jobs: '0' }).error));
  ok('--projects: an option it does not take is named before the usage, and the usage lists --adopt-legacy', /^--adopt-legac is not an option here\nusage: /.test(opts({ projects: 'lib-a', rest: ['--adopt-legac'] }).error) && /--projects <label,label…> --adopt-legacy/.test(PROJECTS_USAGE));
  { // (2026-12-11) a route chosen, taken: a refusal exits 1 with its line; a fallback says it, sets the route for the run and its
    // children, lets go only this process's own slot where no leg needs it, and queues behind other cloud draws
    const env = { TOOLKIT_LOCK_HELD: '41' };
    const fell = routeTaken({ route: 'cloud', said: 'L' }, { env, pid: 41 });
    ok('a fallback says its line, sets the cloud route for the run, lets go its own slot and queues', fell.say === 'L' && fell.route === 'cloud' && fell.release === true && fell.queue === true && !fell.exit && env.TOOLKIT_DRAW_ROUTE === 'cloud', JSON.stringify([fell, env]));
    ok('…a slot a parent run holds stays its own', routeTaken({ route: 'cloud', said: 'L' }, { env: { TOOLKIT_LOCK_HELD: '7' }, pid: 41 }).release === false);
    ok('…one a leg of the same run needs is kept', routeTaken({ route: 'cloud', said: 'L' }, { env: { TOOLKIT_LOCK_HELD: '41' }, pid: 41, legs: true }).release === false);
    const env2 = {}, no = routeTaken({ route: 'bridge', refuse: true, said: 'R' }, { env: env2 });
    ok('…a refusal says its line and exits 1, the route left as it was', no.say === 'R' && no.exit === 1 && !('TOOLKIT_DRAW_ROUTE' in env2));
    ok('…a fit bridge draws, saying nothing', JSON.stringify(routeTaken({ route: 'bridge' }, { env: {} })) === '{"route":"bridge"}');
  }
  ok('a draw through the cloud alone takes no measuring slot; through the bridge, or with a leg, it does', !holdsLock({ into: 'S', route: 'cloud' }) && holdsLock({ into: 'S', route: 'bridge' }) && holdsLock({ into: 'S', route: 'cloud', self: true }) && holdsLock({ browser: true }) && !holdsLock({}));
  ok('a self or second read of one component, no panel, held-out set, draw, browser or refresh, is short (the short slot); any other is not', shortRead({ self: true, names: ['button'] }) && shortRead({ second: true, names: ['button'] }) && !shortRead({ self: true, names: ['a', 'b'] }) && !shortRead({ self: true, names: [] }) && !shortRead({ self: true, panel: true, names: ['a'] }) && !shortRead({ self: true, heldOut: true, names: ['a'] }) && !shortRead({ self: true, into: 'S', names: ['a'] }) && !shortRead({ self: true, browser: true, names: ['a'] }) && !shortRead({ self: true, refreshing: true, names: ['a'] }) && !shortRead({ self: true, mutate: { sample: 10 }, names: ['a'] }) && !shortRead({ names: ['a'] }));
  const good = opts({ projects: 'lib-a,lib-b', log: 'l.txt' });
  ok('--projects: the log made absolute against the folder run in, the rest defaulted', good.log === '/here/l.txt' && good.jobs === 4 && good.legs.join() === 'self,second' && good.projects.join() === 'lib-a,lib-b' && opts({ projects: 'a', log: '/abs/l' }).log === '/abs/l');
  { const was = process.env.TOOLKIT_LOCK_HELD; process.env.TOOLKIT_LOCK_HELD = '1'; let seen;
    const rc = stepRunner(null, (cmd, args, o) => { seen = { args, o }; return { status: 3 }; })(['--project', 'p', '--panel', '--diff']);
    ok('--projects: a step keeps its caller\'s TOOLKIT_LOCK_HELD, so under a holder it never waits on that holder\'s lock', (seen.o.env === undefined || seen.o.env.TOOLKIT_LOCK_HELD === '1') && rc === 3 && /eval\.mjs$/.test(seen.args[0]) && seen.args.at(-1) === '--diff');
    if (was === undefined) delete process.env.TOOLKIT_LOCK_HELD; else process.env.TOOLKIT_LOCK_HELD = was; }
  ok('--projects: a log it cannot write is said, not thrown', /cannot write the log .*ENOENT/.test(openLog(path.join(os.tmpdir(), 'no-such-dir-eval', 'l.txt')).error || ''));
  const r = spawnSync(process.execPath, [new URL('./eval.mjs', import.meta.url).pathname, '--projects', 'x', '--legs', 'draw'], { encoding: 'utf8' });
  ok('--projects refuses a leg it does not run, before any step', r.status === 2 && /usage: eval.mjs --projects/.test(r.stderr));
}
// --projects … --draw: one service started for the run, every library's panel drawn through it, the service stopped at the
// end whatever happened (drawAll), the libraries checked before anything starts (drawTargets)
{
  const { drawAll, drawTargets } = await import('./eval.mjs');
  const T = [{ label: 'lib-a', scratch: 'KA' }, { label: 'lib-b', scratch: 'KB' }, { label: 'lib-c', scratch: 'KC' }];
  const go = async ({ rcs = () => 0, have = ['KA', 'KB', 'KC'], startFails = null, throwsAt = 0, jobs = 3 } = {}) => {
    const ran = [], log = []; let stopped = 0, started = 0;
    const start = async () => { started++; if (startFails) throw new Error(startFails); return { port: 9229, stop: async () => { stopped++; } }; };
    let rc, threw = null;
    try {
      rc = await drawAll(T, { start, files: async () => have, run: (a, env) => { ran.push({ args: a.join(' '), env }); if (throwsAt === ran.length) throw new Error('boom'); return rcs(ran.length); }, say: (l) => log.push(l), jobs, wait: 30, poll: 5, now: () => new Date(2026, 10, 30, 9, 5) });
    } catch (e) { threw = e.message; }
    return { ran, log, rc, stopped, started, threw };
  };
  const a = await go();
  ok('drawAll: one service for the run, each library\'s panel drawn into its scratch file through it, then the service stopped',
    a.started === 1 && a.stopped === 1 && a.rc === 0 && JSON.stringify(a.ran.map((x) => x.args)) === JSON.stringify(['--project lib-a --draw KA --panel --held-out', '--project lib-b --draw KB --panel --held-out', '--project lib-c --draw KC --panel --held-out'])
    && a.ran.every((x) => x.env.TOOLKIT_BRIDGE_PORT === '9229'), JSON.stringify(a));
  ok('drawAll: the run logged: the service\'s port, every file connected, each step and its rc, the stop, the end', a.log[0] === '== 09:05 a service for the run on port 9229' && a.log[1] === '== every file connected: KA, KB, KC' && a.log.includes('== 09:05 --project lib-b --draw KB --panel --held-out') && a.log.at(-2) === '== service on port 9229 stopped' && a.log.at(-1) === '== done 09:05', a.log.join('\n'));
  const b = await go({ have: ['KA'] });
  ok('drawAll: a file not connected when the wait is out is named with its one fix, and its draw\'s own probe refuses it', b.log[1] === "== not connected after 0.03 s: lib-b's KB, lib-c's KC: open it in Figma and run the Desktop Bridge plugin in it" && b.ran.length === 3 && b.stopped === 1, b.log.join('\n'));
  const c = await go({ startFails: 'no port of 9223–9232 is free' });
  ok('drawAll: no service, no draw: said, and the run fails', c.rc === 1 && !c.ran.length && c.stopped === 0 && c.log.join('\n') === '== no service for the run: no port of 9223–9232 is free');
  const d = await go({ rcs: (k) => (k === 2 ? 1 : 0) });
  ok('drawAll: a draw that fails fails the run, which goes on to the next library', d.rc === 1 && d.ran.length === 3 && d.stopped === 1);
  // (2026-12-06 live) the Claude account's usage limit stops a run of libraries at once: every one after would fail alike
  const lim = await go({ rcs: (k) => (k === 1 ? ACCOUNT_RC : 0), jobs: 1 });
  ok("drawAll: a library stopped by the Claude account's usage limit stops the run, the rest not drawn, the service stopped", lim.rc === 1 && lim.ran.length === 1 && lim.stopped === 1 && lim.log.some((l) => /usage limit is reached: stopped/.test(l)), JSON.stringify(lim));
  const e = await go({ rcs: () => 2 });
  ok('drawAll: three failures in a row stop the run, and the service is still stopped', e.rc === 1 && e.ran.length === 3 && e.stopped === 1 && e.log.includes('== three failures in a row: stopped'));
  const f = await go({ throwsAt: 1 });
  ok('drawAll: a step that throws still stops the service', f.threw === 'boom' && f.stopped === 1);
  // (2026-12-09) libraries drawn side by side, one per file, at most `jobs` at once; each draw's output apart while it runs
  { const side = async ({ jobs, n = 4, cloud = false, rcs = () => 0 }) => {
      const T4 = Array.from({ length: n }, (_, i) => ({ label: `lib-${i}`, scratch: `K${i}` })), ran = [], log = [], aparts = [];
      let now = 0, most = 0;
      const rc = await drawAll(T4, { start: async () => (cloud ? { cloud: true, stop: async () => {} } : { port: 9229, stop: async () => {} }), files: async () => T4.map((t) => t.scratch), jobs, apart: (l) => `/tmp/${l}.part.log`,
        run: async (a, env, apart) => { ran.push(a[1]); aparts.push(apart); most = Math.max(most, ++now); await new Promise((ok) => setTimeout(ok, 20)); now--; return rcs(ran.length); }, say: (l) => log.push(l), wait: 10, poll: 5 });
      return { rc, ran, log, aparts, most };
    };
    const p = await side({ jobs: 3 });
    ok('drawAll: libraries drawn side by side, at most jobs at once, every one drawn, each with its own output file',
      p.rc === 0 && p.most === 3 && p.ran.join() === 'lib-0,lib-1,lib-2,lib-3' && p.aparts.join() === '/tmp/lib-0.part.log,/tmp/lib-1.part.log,/tmp/lib-2.part.log,/tmp/lib-3.part.log'
      && p.log.includes('== rc 0 (lib-2)') && p.log.some((l) => / --project lib-1 --draw K1 .*\(its output in \/tmp\/lib-1\.part\.log until it ends\)$/.test(l)), JSON.stringify(p));
    const one = await side({ jobs: 1 });
    ok('drawAll: --jobs 1 draws one at a time, its output in the run\'s log as it comes', one.most === 1 && one.aparts.every((x) => x == null) && one.log.includes('== rc 0'), JSON.stringify(one));
    const cl = await side({ jobs: 3, cloud: true });
    ok('drawAll in the cloud: one at a time, whatever jobs says', cl.most === 1 && cl.ran.length === 4, JSON.stringify(cl));
    const st = await side({ jobs: 2, n: 5, rcs: () => 2 });
    ok('drawAll side by side: three failures in a row stop the run, no draw started after, those running ended on their own', st.rc === 1 && st.ran.length === 4 && st.most === 2 && st.log.filter((l) => l === '== three failures in a row: stopped').length === 1 && !st.log.some((l) => /done/.test(l)), JSON.stringify(st)); }
  { const { serviceForDraw } = await import('./eval.mjs');
    let started = 0, asked;
    const b = await serviceForDraw(['KA', 'KB'], { connected: async (k) => { asked = k; return { port: 9225, data: '/x/audit' }; }, start: async () => { started++; return { port: 9229, stop: async () => {} }; } });
    ok('serviceForDraw: a running service every scratch file is connected to is borrowed, nothing started', b.borrowed && b.port === 9225 && started === 0 && asked.join() === 'KA,KB');
    const n = await serviceForDraw(['KA'], { connected: async () => null, start: async () => { started++; return { port: 9229, stop: async () => {} }; } });
    ok('…none: one started for the run', !n.borrowed && n.port === 9229 && started === 1);
    const log = []; let stops = 0;
    await drawAll([{ label: 'a', scratch: 'KA' }], { start: async () => ({ port: 9225, borrowed: true, stop: async () => { stops++; } }), files: async () => ['KA'], run: () => 0, say: (l) => log.push(l), wait: 10, poll: 5 });
    ok('drawAll: a borrowed service is said as borrowed and left running, never said stopped', log.some((l) => /borrowed \(left running\)/.test(l)) && !log.some((l) => /stopped/.test(l)));
    // (2026-12-04) in Figma's cloud, the default route, no service and no file waited for: each draw runs with no port
    const clog = [], envs = []; let asked2 = 0;
    const crc = await drawAll([{ label: 'a', scratch: 'KA' }], { start: async () => ({ cloud: true, stop: async () => {} }), files: async () => { asked2++; return []; }, run: (a, env) => { envs.push(env); return 0; }, say: (l) => clog.push(l), wait: 10, poll: 5 });
    ok('drawAll in the cloud: no service said, no file waited for, no bridge port given its draws', crc === 0 && asked2 === 0 && clog.some((l) => /drawing through Figma's cloud/.test(l)) && !clog.some((l) => /not connected|stopped|port/.test(l)) && envs.every((e) => !e.TOOLKIT_BRIDGE_PORT), clog); }
  const at = { 'lib-a': { scratch: 'KA', panel: ['x'], audit: '/a/audit' }, 'lib-b': { scratch: 'KB', panel: ['y'], audit: '/b/audit' }, 'no-scratch': { panel: ['x'], audit: '/n/audit' }, 'no-panel': { scratch: 'KN', panel: null, audit: '/p/audit' }, 'same-a': { scratch: 'KA', panel: ['z'], audit: '/s/audit' }, nope: { error: 'no project nope' } };
  const tg = (ls) => drawTargets(ls, (l) => at[l]);
  ok('drawTargets: each library with its scratch file', JSON.stringify(tg(['lib-a', 'lib-b'])) === JSON.stringify({ targets: [{ label: 'lib-a', scratch: 'KA' }, { label: 'lib-b', scratch: 'KB' }] }));
  ok('drawTargets: no project, no draw.scratch, no panel and two libraries on one file are each refused with its fix, before anything starts',
    /no project nope/.test(tg(['nope']).error) && /no-scratch: no draw.scratch/.test(tg(['no-scratch']).error) && /no-panel: no panel to draw: make one with eval.mjs --project no-panel --make-panel 30/.test(tg(['no-panel']).error) && /same-a: its draw.scratch KA is another library's/.test(tg(['lib-a', 'same-a']).error) && /usage/.test(tg([]).error));
  { let seen; stepRunner(null, (cmd, args, o) => { seen = o; return { status: 0 }; })(['--project', 'p'], { TOOLKIT_BRIDGE_PORT: '9229' });
    ok('a step given env runs with the caller\'s environment and that added', seen.env.TOOLKIT_BRIDGE_PORT === '9229' && seen.env.PATH === process.env.PATH); }
  const r1 = spawnSync(process.execPath, [new URL('./eval.mjs', import.meta.url).pathname, '--projects', 'x', '--draw', 'SOMEKEY'], { encoding: 'utf8' });
  ok('--projects … --draw refuses a file key, before any service starts', r1.status === 2 && /takes no file key/.test(r1.stderr), r1.stderr);
  const r2 = spawnSync(process.execPath, [new URL('./eval.mjs', import.meta.url).pathname, '--projects', 'no-such-project-here', '--draw'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(os.tmpdir(), 'no-such-root-eval') } }); // projects-path: none
  ok('--projects … --draw refuses an unknown project, before any service starts', r2.status === 2 && /no-such-project-here/.test(r2.stderr) && !/service/.test(r2.stdout), r2.stderr);
  { // --adopt-legacy: each target's file adopted through one service, stopped after; a file not connected or refused fails the run
    const { adoptAll } = await import('./eval.mjs'), { ADOPT } = await import('./to-figma.mjs');
    const log = [], seen = []; let stops = 0;
    const go = (files, exec, targets = [{ label: 'a', scratch: 'KA' }, { label: 'b', scratch: 'KB' }]) => adoptAll(targets, { start: async () => ({ port: 9230, stop: async () => { stops++; } }), files: async () => files, exec, say: (l) => log.push(l), wait: 10, poll: 5 });
    const rc = await go(['KA', 'KB'], async (svc, key, code) => { seen.push([svc.port, key, code]); return key === 'KA' ? { owner: 1, pages: 2, nodes: 5 } : { owner: 0, pages: 0, nodes: 0 }; });
    ok('adoptAll: ADOPT is run in each target\'s file through the service, said per file with what was copied, the service stopped', rc === 0 && stops === 1 && seen.length === 2 && seen.every(([port, , code]) => port === 9230 && code === ADOPT)
      && log.includes('a: KA: 2 page record(s), 5 node mark(s) and the owner claim copied to shared plugin data') && log.includes('b: KB: 0 page record(s), 0 node mark(s) copied to shared plugin data (nothing left to copy)'), log);
    log.length = 0; seen.length = 0;
    const rc2 = await go(['KA'], async (svc, key) => { seen.push(key); return { owner: 0, pages: 0, nodes: 0 }; });
    ok('…a file not connected is said, not adopted, and fails the run; the others are', rc2 === 1 && seen.join() === 'KA' && log.some((l) => /not connected after .*b's KB/.test(l)), log);
    log.length = 0;
    const rc3 = await go(['KA', 'KB'], async (svc, key) => { if (key === 'KA') throw new Error('the bridge refused the code'); return { owner: 0, pages: 1, nodes: 0 }; });
    ok('…and one the bridge refused is said with why, the rest still adopted', rc3 === 1 && log.includes('a: KA: not adopted: the bridge refused the code') && log.some((l) => /^b: KB: 1 page record/.test(l)), log);
    const bad = spawnSync(process.execPath, [new URL('./eval.mjs', import.meta.url).pathname, '--project', 'x', '--adopt-legacy'], { encoding: 'utf8' });
    ok('--adopt-legacy with no file key (and no --projects) is a usage error, before any service starts', bad.status === 2 && /usage: eval\.mjs --project <label> --adopt-legacy <scratch fileKey>/.test(bad.stderr), bad.stderr);
  }
}
// the service a run starts, end to end: a real server.mjs on a port outside the bridge's range (the test seam), marked as
// a run's, found by its port for any project's draw, a fake bridge plugin's file routed through it, then stopped
{
  const { startService } = await import('./eval.mjs');
  const { running, drawServiceFor, statusOf, figmaExec } = await import('../figma-audit/services.mjs');
  const { freePort } = await import('../shared/free-port.mjs');
  const { decoder } = await import('../figma-audit/frames.mjs');
  const net = await import('node:net');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-service-'));
  fs.mkdirSync(path.join(dir, 'audit'));
  const was = { seam: process.env.FIGMA_AUDIT_TEST_PORT, key: process.env.ANTHROPIC_API_KEY, root: process.env.TOOLKIT_PROJECTS_ROOT };
  Object.assign(process.env, { FIGMA_AUDIT_TEST_PORT: '1', ANTHROPIC_API_KEY: '', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'none') }); // projects-path: none
  let svc = null, sock = null;
  try {
    svc = await startService({ ports: [await freePort()], log: path.join(dir, 'service.log') });
    const mine = running().find((x) => String(x.port) === String(svc.port));
    ok('startService: a server.mjs of this checkout, marked a run\'s so the dashboards check leaves it out', mine && mine.transient === true && fs.realpathSync(mine.data) === fs.realpathSync(svc.data));
    // (re-review of 4f2afd5d9) it serves an empty scratch folder of its own, never a project's records, refuses every route
    // but the drawing's, and no project's own lookup finds it
    ok('startService: the service serves an empty scratch folder of its own in the system temp folder', fs.realpathSync(svc.data).startsWith(fs.realpathSync(os.tmpdir())) && fs.readdirSync(svc.data).length === 0);
    const base = `http://127.0.0.1:${svc.port}`, asked = async (m, route, body) => (await fetch(base + route, { method: m, headers: { origin: base, 'content-type': 'application/json' }, ...(body && { body: JSON.stringify(body) }) })).status;
    ok('a transient service refuses every route that reads or writes a record (rows, data, ruling, patch, claude, audit-stored, context)', (await asked('POST', '/rows', { owner: 'x', findings: [] })) === 403 && (await asked('GET', '/data')) === 403 && (await asked('PUT', '/data', {})) === 403 && (await asked('POST', '/ruling', {})) === 403 && (await asked('POST', '/patch', {})) === 403 && (await asked('POST', '/claude', {})) === 403 && (await asked('POST', '/audit-stored', { fileKey: 'K' })) === 403 && (await asked('GET', '/context')) === 403 && (await asked('GET', '/status')) === 200);
    const { serviceFor } = await import('../figma-audit/services.mjs');
    ok('a project\'s own lookup (serviceFor) never finds a transient service, even on its folder', serviceFor(svc.data) === null);
    ok('drawServiceFor: with TOOLKIT_BRIDGE_PORT, any project\'s draw finds the run\'s service by its port; without, only its own', drawServiceFor('/another/project/audit', { env: { TOOLKIT_BRIDGE_PORT: String(svc.port) } })?.pid === mine.pid && drawServiceFor('/another/project/audit', { env: {} }) === null);
    const health = await (await fetch(`http://127.0.0.1:${svc.port}/health`, { headers: { origin: 'null' } })).json();
    ok('/health has the shape the plugin\'s discovery loop dials (status ok, a version string, clients), so a running plugin finds a service started after it', health.status === 'ok' && typeof health.version === 'string' && health.clients === 0);
    // a fake Desktop Bridge: a masked client socket that says its file and answers each call with 1
    const mask = Buffer.from([1, 2, 3, 4]);
    const frame = (o) => { const p = Buffer.from(JSON.stringify(o)); const head = p.length < 126 ? Buffer.from([0x81, 0x80 | p.length]) : Buffer.from([0x81, 0x80 | 126, p.length >> 8, p.length & 255]); return Buffer.concat([head, mask, Buffer.from(p.map((x, i) => x ^ mask[i % 4]))]); };
    sock = net.connect(svc.port, '127.0.0.1');
    const feed = decoder();
    let head = Buffer.alloc(0), up = false;
    sock.on('data', (d) => {
      if (!up) { head = Buffer.concat([head, d]); const end = head.indexOf('\r\n\r\n'); if (end < 0) return; up = true; d = head.subarray(end + 4); sock.write(frame({ type: 'FILE_INFO', data: { fileKey: 'SCRATCH', fileName: 'Scratch' } })); }
      for (const ev of feed(d)) { if (ev.type === 'ping') sock.write(Buffer.concat([Buffer.from([0x8a, 0x80]), mask])); if (ev.type === 'text') { const m = JSON.parse(ev.data.toString()); if (m.method === 'EXECUTE_CODE') sock.write(frame({ id: m.id, result: { success: true, result: 1 } })); } }
    });
    sock.on('error', () => {});
    sock.write(`GET / HTTP/1.1\r\nHost: localhost:${svc.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nOrigin: null\r\n\r\n`);
    let files = [];
    for (let i = 0; i < 60 && !files.includes('SCRATCH'); i++) { await new Promise((r) => setTimeout(r, 100)); files = ((await statusOf({ port: svc.port })).files || []).map((x) => x.fileKey); }
    ok('a bridge plugin connected to the run\'s service is listed by its file', files.includes('SCRATCH'));
    const via = drawServiceFor('/another/project/audit', { env: { TOOLKIT_BRIDGE_PORT: String(svc.port) } });
    ok('a draw\'s code reaches that file through the run\'s service, vouched as this checkout\'s', (await figmaExec(via, 'SCRATCH', 'return 1', 5000, { does: 'reads' })) === 1);
  } finally {
    if (sock) sock.destroy();
    if (svc) await svc.stop();
    for (const [k, v] of [['FIGMA_AUDIT_TEST_PORT', was.seam], ['ANTHROPIC_API_KEY', was.key], ['TOOLKIT_PROJECTS_ROOT', was.root]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
  ok('stop(): the run\'s service is gone, and its scratch folder removed', svc && !running().some((x) => String(x.port) === String(svc.port)) && !fs.existsSync(path.dirname(svc.data)));
  // (review of 2c0d45e65) the bridge only: no docs site built or published, no record filed, no code audit or Storybook
  // kept, nothing watched, from what may be a worktree's unlanded code
  const said = fs.readFileSync(path.join(dir, 'service.log'), 'utf8');
  ok('a transient service is the bridge only: it says so, and starts no docs site, filing, code audit or Storybook', /transient: the bridge only/.test(said) && !/docs site|code audit|storybook|breaking|consistency/i.test(said), said);
  fs.rmSync(dir, { recursive: true, force: true });
}
// (reviews of 2c0d45e65 and f754fe7fb) the run's service ends with the run however the run ends, and its scratch folder
// goes with it: killed outright (SIGKILL: the service sees its IPC channel close and removes the folder itself), or
// ended by a signal (SIGTERM: the --draw main's handlers exit, so the run's own exit handlers stop and tidy)
{
  const { running } = await import('../figma-audit/services.mjs');
  const { freePort } = await import('../shared/free-port.mjs');
  const { spawn } = await import('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-orphan-'));
  // (a TMPDIR of the test's own: the run's sweep there touches nothing of the machine's, review of 33815cfff)
  const ownTmp = path.join(dir, 'tmp'); fs.mkdirSync(ownTmp);
  const evalUrl = JSON.stringify(new URL('./eval.mjs', import.meta.url).href);
  for (const [sig, handlers] of [['SIGKILL', false], ['SIGTERM', true]]) {
    const script = path.join(dir, `run-${sig}.mjs`);
    fs.writeFileSync(script, `const { startService, exitOnSignals } = await import(${evalUrl});\n${handlers ? 'exitOnSignals();\n' : ''}const s = await startService({ ports: [${await freePort()}] });\nconsole.log('port ' + s.port + ' data ' + s.data);\nsetInterval(() => {}, 1000);\n`);
    const run = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, TMPDIR: ownTmp, FIGMA_AUDIT_TEST_PORT: '1', ANTHROPIC_API_KEY: '', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'none') } }); // projects-path: none
    let text = '';
    run.stdout.on('data', (d) => { text += d; });
    for (let i = 0; i < 300 && !/port \d+ data \S+/.test(text); i++) await new Promise((r) => setTimeout(r, 100));
    const [, port, data] = text.match(/port (\d+) data (\S+)/) || [];
    const up = !!port && running().some((x) => String(x.port) === port) && fs.existsSync(data);
    run.kill(sig);
    let gone = false;
    for (let i = 0; i < 100 && !gone; i++) { await new Promise((r) => setTimeout(r, 100)); gone = !running().some((x) => String(x.port) === port) && !fs.existsSync(path.dirname(data)); }
    ok(`the run ended by ${sig}: its service exits with it and its scratch folder is removed, no orphan holding the port or the folder`, up && gone, text);
    if (!gone) for (const x of running().filter((y) => String(y.port) === port)) try { process.kill(x.pid); } catch { /* gone */ }
  }
  // (a scratch folder left by a failed case is under ownTmp, inside dir: removed with it)
  fs.rmSync(dir, { recursive: true, force: true });
}
// (review of 33815cfff) a step of --projects … --draw: run without blocking, its environment the caller's and the run's,
// an exit with no code or a spawn error a failure (2), and a signal to the run stops the step's whole process group, so
// a child the step ran (to-figma, by execFileSync) is never left drawing
{
  const { asyncStepRunner, exitOnSignals } = await import('./eval.mjs');
  const { EventEmitter } = await import('node:events');
  let seen = null;
  const fake = (how) => (cmd, args, o) => { seen = o; const c = new EventEmitter(); c.pid = 999999; setImmediate(() => (how === 'error' ? c.emit('error', new Error('ENOENT')) : c.emit('exit', how, how == null ? 'SIGKILL' : null))); return c; };
  const rc0 = await asyncStepRunner(null, fake(0))(['--project', 'p'], { TOOLKIT_BRIDGE_PORT: '9229' });
  ok('asyncStepRunner: the step\'s environment is the caller\'s and the run\'s, in a process group of its own', rc0 === 0 && seen.env.TOOLKIT_BRIDGE_PORT === '9229' && seen.env.PATH === process.env.PATH && seen.detached === true);
  ok('asyncStepRunner: an exit with no code (a signal) is 2, and so is a step that could not start', (await asyncStepRunner(null, fake(null))(['x'])) === 2 && (await asyncStepRunner(null, fake('error'))(['x'])) === 2);
  const { spawn: real } = await import('node:child_process');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-step-group-'));
  const gpid = path.join(dir, 'grandchild.pid'), step = path.join(dir, 'step.mjs');
  // the step: a child of its own that runs on (as to-figma under execFileSync), its pid written down
  fs.writeFileSync(step, `import { spawn } from 'node:child_process'; import fs from 'node:fs';\nconst g = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });\nfs.writeFileSync(${JSON.stringify(gpid)}, String(g.pid));\nsetInterval(() => {}, 1000);\n`);
  const r = asyncStepRunner(null, (cmd, args, o) => real(process.execPath, [step], o));
  const done = r(['--project', 'p']);
  for (let i = 0; i < 100 && !fs.existsSync(gpid); i++) await new Promise((ok) => setTimeout(ok, 50));
  const g = Number(fs.readFileSync(gpid, 'utf8'));
  const proc = new EventEmitter(); let code = null; proc.exit = (c) => { code = c; };
  exitOnSignals(r, proc);
  proc.emit('SIGTERM');
  const rc = await done;
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  let gone = false;
  for (let i = 0; i < 100 && !gone; i++) { gone = !alive(g); if (!gone) await new Promise((ok) => setTimeout(ok, 50)); }
  ok('a signal to the run stops the step and the child it ran, the run exiting 143', code === 143 && rc === 2 && gone);
  // (2026-12-09) a step run beside others: its output in a file of its own while it runs, then whole in the run's log
  { const say = path.join(dir, 'say.mjs'), runLog = path.join(dir, 'run.log'), part = path.join(dir, 'lib.part.log');
    fs.writeFileSync(say, "console.log('one'); setTimeout(() => console.log('two'), 50);\n");
    const fd = fs.openSync(runLog, 'a');
    const rr = asyncStepRunner(fd, (cmd, args, o) => real(process.execPath, [say], o));
    const rc2 = await rr(['--project', 'p'], null, part);
    fs.closeSync(fd);
    ok("asyncStepRunner: a step's own output file, appended whole to the run's log when it ends and removed", rc2 === 0 && fs.readFileSync(runLog, 'utf8') === 'one\ntwo\n' && !fs.existsSync(part)); }
  if (!gone) try { process.kill(g); } catch { /* gone */ }
  fs.rmSync(dir, { recursive: true, force: true });
}
// (review of f754fe7fb) the scratch folders a killed run left are swept as the next starts, but never one a running
// service serves from; and a transient service removes only a folder that is plainly a run's scratch
{
  const { sweepScratch } = await import('./eval.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-sweep-'));
  for (const n of ['eval-draw-bridge-left', 'eval-draw-bridge-live', 'eval-draw-bridge-young', 'eval-draw-bridge-marked', 'other', 'target/keep']) fs.mkdirSync(path.join(tmp, n, 'audit'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'eval-draw-bridge-marked', 'run.pid'), String(process.pid));
  fs.writeFileSync(path.join(tmp, 'eval-draw-bridge-file'), 'not a folder');
  // (review of 33815cfff) a symlink named like a scratch folder: its target must never be reached
  fs.symlinkSync(path.join(tmp, 'target'), path.join(tmp, 'eval-draw-bridge-link'));
  const old = (Date.now() - 3600e3) / 1000;
  for (const n of ['eval-draw-bridge-left', 'eval-draw-bridge-live', 'eval-draw-bridge-marked']) fs.utimesSync(path.join(tmp, n), old, old);
  sweepScratch(tmp, () => [{ data: path.join(tmp, 'eval-draw-bridge-live', 'audit') }]);
  const has = (n) => fs.existsSync(path.join(tmp, n));
  ok('sweepScratch: a run\'s scratch folder no running service serves from is removed; one in use, and any other folder, kept', !has('eval-draw-bridge-left') && has('eval-draw-bridge-live') && has('other'));
  ok('sweepScratch: a symlink named like one is passed over and its target never touched; a file too', fs.lstatSync(path.join(tmp, 'eval-draw-bridge-link')).isSymbolicLink() && has('target/keep/audit') && has('eval-draw-bridge-file'));
  ok('sweepScratch: one made under a minute ago, or whose run\'s pid marker names a live process, is kept', has('eval-draw-bridge-young') && has('eval-draw-bridge-marked'));
  fs.mkdirSync(path.join(tmp, 'eval-draw-bridge-stuck')); fs.utimesSync(path.join(tmp, 'eval-draw-bridge-stuck'), old, old);
  let threw = null; try { sweepScratch(tmp, () => [], { rm: () => { throw new Error('EACCES'); } }); } catch (e) { threw = e.message; }
  ok('sweepScratch: a removal that fails is passed over, never failing the run', threw === null && has('eval-draw-bridge-stuck'));
  fs.rmSync(tmp, { recursive: true, force: true });
  const { freePort } = await import('../shared/free-port.mjs');
  const { spawn } = await import('node:child_process');
  const serverPath = new URL('../figma-audit/server.mjs', import.meta.url).pathname;
  const ends = async (data) => {
    const port = await freePort();
    const c = spawn(process.execPath, [serverPath, '--data', data, '--port', String(port), '--transient'], { stdio: 'ignore', env: { ...process.env, FIGMA_AUDIT_TEST_PORT: '1', ANTHROPIC_API_KEY: '', TOOLKIT_PROJECTS_ROOT: path.join(os.tmpdir(), 'eval-none') } }); // projects-path: none
    for (let i = 0; i < 100; i++) { try { await fetch(`http://127.0.0.1:${port}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    const exited = new Promise((r) => c.on('exit', r));
    c.kill('SIGTERM');
    await exited;
  };
  const ours = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-bridge-')), theirs = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-not-a-run-'));
  fs.mkdirSync(path.join(ours, 'audit')); fs.mkdirSync(path.join(theirs, 'audit'));
  await ends(path.join(ours, 'audit')); await ends(path.join(theirs, 'audit'));
  ok('a transient service ended by SIGTERM removes its run\'s scratch folder, and never a folder that is not one', !fs.existsSync(ours) && fs.existsSync(path.join(theirs, 'audit')));
  fs.rmSync(ours, { recursive: true, force: true }); fs.rmSync(theirs, { recursive: true, force: true });
}
// (review of 2c0d45e65) the port a run's service takes: never one a registered project claims, and one lost in a race
// (an exit before it answers, as EADDRINUSE does; [::1] held by a console MCP) let go and the next tried
{
  const { startService, claimedPorts } = await import('./eval.mjs');
  const { EventEmitter } = await import('node:events');
  const go = async (plan, o = {}) => {
    const spawned = [], killed = [], data = {};
    const spawn = (cmd, args, opt) => {
      const port = +args[args.indexOf('--port') + 1], c = new EventEmitter();
      data[port] = args[args.indexOf('--data') + 1];
      spawned.push({ port, stdio: opt.stdio, transient: args.includes('--transient') });
      c.kill = () => { killed.push(port); setImmediate(() => c.emit('exit', null, 'SIGTERM')); };
      if (plan[port] === 'exits') setImmediate(() => c.emit('exit', 1, null));
      return c;
    };
    const status = async (port) => (plan[port] === 'exits' ? Promise.reject(new Error('refused')) : { data: data[port], loopback6Clash: plan[port] === 'clash' ? '[::1] held by pid 9' : null, loopback6Off: plan[port] === 'no-ipv6' ? '[::1] is not served (EADDRNOTAVAIL)' : null });
    let r = null, err = null;
    try { r = await startService({ ports: [9223, 9224, 9225, 9226], free: gives(true), spawn, status, poll: 1, settle: 1, sleep: (ms) => new Promise((ok) => setTimeout(ok, Math.min(ms, 2))), ...o }); } catch (e) { err = e.message; }
    return { r, err, spawned, killed };
  };
  const a = await go({}, { claimed: new Set([9223, 9224]) });
  ok('startService: a port a registered project claims is never taken, though nothing listens on it', a.r && a.r.port === 9225 && a.spawned.map((x) => x.port).join() === '9225');
  ok('startService: the service is started --transient, over an IPC channel, so it ends with the run', a.spawned[0].transient && a.spawned[0].stdio[3] === 'ipc');
  const b = await go({ 9223: 'exits' });
  ok('startService: a service that exits before it answers (EADDRINUSE: a console MCP bound it first) is let go, and the next port tried', b.r && b.r.port === 9224 && b.spawned.map((x) => x.port).join() === '9223,9224');
  const c = await go({ 9223: 'clash' });
  ok('startService: a service answering with [::1] held by another is stopped, and the next port tried', c.r && c.r.port === 9224 && c.killed.includes(9223));
  const d = await go({ 9223: 'exits', 9224: 'clash', 9225: 'exits', 9226: 'exits' });
  ok('startService: at most three ports lost, each said, then refused', !d.r && d.spawned.length === 3 && /9223 exited.*\[::1\]:9224 is another's.*9225 exited.*no other port/.test(d.err), d.err);
  const root = (env) => (env === 'run' ? [{ name: 'a', port: 9229, publish: 'cloudflare' }, { name: 'b', port: null }, { name: 'd', port: 9230 }] : [{ name: 'c', port: 9231, publish: 'cloudflare' }]);
  const projects = { homes: () => root(process.env.TOOLKIT_PROJECTS_ROOT ? 'run' : 'default').map((x) => ({ name: x.name })), layout: (_, n) => { const x = [...root('run'), ...root('default')].find((y) => y.name === n); return { port: x.port, publish: x.publish }; } };
  const wasRoot = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = '/scratch-root'; // projects-path: none
  const cl = claimedPorts(projects, () => [{ port: '9227' }, { port: '9300', test: true }]);
  ok('claimedPorts: the always-on (publishing) projects\' ports under the run\'s root and the default one, not an on-demand one\'s, and every running service\'s but a test\'s; the root put back', [...cl].sort().join() === '9227,9229,9231' && process.env.TOOLKIT_PROJECTS_ROOT === '/scratch-root');
  if (wasRoot === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = wasRoot;
}
// (re-review of 4f2afd5d9) [::1] in another's hands is a clash, said the moment the bind fails; [::1] not served for any
// other reason (no IPv6 loopback) is loopback6Off, never a clash, so a run on such a machine loses no port to it
{
  const { startService } = await import('./eval.mjs');
  const { EventEmitter } = await import('node:events');
  let data = null;
  const spawn = (cmd, args) => { data = args[args.indexOf('--data') + 1]; const c = new EventEmitter(); c.kill = () => setImmediate(() => c.emit('exit', null, 'SIGTERM')); return c; };
  const r = await startService({ ports: [9223, 9224], free: async () => true, spawn, status: async () => ({ data, loopback6Clash: null, loopback6Off: '[::1]:9223 is not served (EADDRNOTAVAIL); 127.0.0.1 only' }), poll: 1, settle: 1 });
  ok('startService: no IPv6 loopback (loopback6Off) is no lost race: the first port is kept', r.port === 9223);
  await r.stop();
  const { freePort } = await import('../shared/free-port.mjs');
  const { spawn: run } = await import('node:child_process');
  const net = await import('node:net');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-loopback6-'));
  fs.mkdirSync(path.join(dir, 'audit'));
  const serve = (port, extra = {}) => run(process.execPath, [new URL('../figma-audit/server.mjs', import.meta.url).pathname, '--data', path.join(dir, 'audit'), '--port', String(port), '--transient'], { stdio: 'ignore', env: { ...process.env, FIGMA_AUDIT_TEST_PORT: '1', ANTHROPIC_API_KEY: '', TOOLKIT_PROJECTS_ROOT: path.join(dir, 'none'), ...extra } }); // projects-path: none
  const statuses = async (port, until, ms = 8000) => { const seen = []; for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((ok) => setTimeout(ok, 5))) { try { const st = await (await fetch(`http://127.0.0.1:${port}/status`)).json(); seen.push(st); if (until(st)) break; } catch { /* not up */ } } return seen; };
  const p1 = await freePort(), a = serve(p1, { FIGMA_AUDIT_TEST_HOST6: '100::1' });
  let off;
  try { off = (await statuses(p1, (st) => !!st.loopback6Off)).at(-1); } finally { a.kill(); }
  ok('server.mjs: [::1] not served for want of the address (EADDRNOTAVAIL) is loopback6Off, not a clash', off && /EADDRNOTAVAIL/.test(off.loopback6Off || '') && off.loopback6Clash === null, JSON.stringify(off));
  // (review of f754fe7fb) the seam takes that one address and no other: any other value binds [::1] as ever
  // (only where this machine has [::1]: elsewhere the service serves 127.0.0.1 alone whatever the seam says)
  const has6 = await new Promise((ok) => { const t = net.createServer(); t.once('error', () => ok(false)); t.listen(0, '::1', () => t.close(() => ok(true))); });
  if (!has6) console.log('skip: no IPv6 loopback here, so the seam\'s other values are not tried');
  else {
    const p3 = await freePort(), e = serve(p3, { FIGMA_AUDIT_TEST_HOST6: 'fe80::1' });
    let other;
    try { other = (await statuses(p3, (st) => !!st.data, 8000)); await new Promise((ok) => setTimeout(ok, 300)); other = (await statuses(p3, (st) => !!st.data, 2000)).at(-1); } finally { e.kill(); }
    ok('server.mjs: FIGMA_AUDIT_TEST_HOST6 other than 100::1 is ignored: [::1] is served as ever', other && other.loopback6Off == null, JSON.stringify(other));
  }
  const p2 = await freePort(), holder = net.createServer();
  await new Promise((ok, no) => holder.once('error', no).listen(p2, '::1', ok)).catch(() => null);
  if (!holder.listening) console.log('skip: no IPv6 loopback here, so a clash on [::1] is not tried');
  else {
    const b = serve(p2);
    let seen;
    try { seen = await statuses(p2, (st) => !!st.loopback6Clash && !/naming it/.test(st.loopback6Clash)); } finally { b.kill(); holder.close(); }
    const first = seen.find((st) => st.data);
    ok('server.mjs: [::1] held by another is a clash from the first answer, before lsof names the holder', first && !!first.loopback6Clash && seen.some((st) => /naming it/.test(st.loopback6Clash || '') || /is held by/.test(st.loopback6Clash || '')), JSON.stringify(seen.slice(0, 3)));
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
// a library whose focus state is two words: its ring is compared, not left, and the self leg's inputs are drawn as it writes them
{
  const own = { pseudoClasses: { 'Focus visible': ':focus-visible' } };
  const ring = { kind: 'graphic', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus/focus', width: 2 }, shape: 'rectangle' };
  const tile = { contract: 1, component: 'Tile', folder: 'tile', props: { state: { type: 'enum', values: ['rest', 'focus-visible'], default: 'rest', role: 'interaction', pointer: ['focus-visible'] } },
    anatomy: { root: { kind: 'container', background: 'Bg/x' } }, variants: [{ when: { state: 'focus-visible' }, add: { focusBorder: { ...ring, parent: 'root' } } }] };
  ok('under the library\'s settings its focus ring is compared as an outline; under the house\'s, which gives that state no pseudo-class, a part only that state draws, left to code',
    !leftToCode(tile, null, own)('focusBorder.border') && partsOf(tile, own).get('focusBorder').ring && !partsOf(tile).get('focusBorder').ring && !partsOf(tile).get('focusBorder').pointerHeld && partsOf(tile).get('focusBorder').pointerOnly);
  const d = selfDrawn(tile, { library: { Tile: tile }, mains: () => null, settings: own });
  ok('the self leg\'s inputs are drawn under the library\'s settings: the ring an outline at its focus, mapped to the box',
    /:focus-visible[^{]*\{\s*outline:/.test(d.sheet) && d.mapping.layers['Focus border'] === 'ds-tile');
  // (one source: the files the site writes are what the hash is taken of, and a change of settings moves both)
  const both = (settings) => { const library = { Tile: tile }, x = selfDrawn(tile, { library, mains: () => null, settings }), f = siteFiles(library, { settingsOf: () => settings });
    return { x, same: f['components/tile/tile.js'] === x.markup && f['all.css'].includes(x.sheet) }; };
  const [a, b] = [both(own), both(undefined)];
  ok('the site writes exactly what the inputs hash is taken of, under any settings, and a change of settings moves both',
    a.same && b.same && a.x.sheet !== b.x.sheet && a.x.markup !== b.x.markup);
  // the drawing kept between runs: what it gives back is what it draws; a change to a placed component draws its holder
  // again, a change elsewhere does not
  // (and beside each component that places one, the hooks it sets there, to-code's edgeDemandsOf, kept under its key:
  // three drawings and the card's hooks, then the tile, the card and its hooks again)
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-')), files = () => fs.readdirSync(dir).length;
    const card = { contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container' }, tile: { kind: 'instance', component: 'Tile', parent: 'root' } } };
    const lone = { contract: 1, component: 'Lone', folder: 'lone', props: {}, anatomy: { root: { kind: 'container', background: 'Bg/x' } } };
    const lib = (t) => ({ Tile: t, Card: card, Lone: lone }), settingsOf = () => own;
    const fresh = Object.fromEntries(Object.values(lib(tile)).map((c) => [c.folder, selfDrawn(c, { library: lib(tile), mains: () => null, settings: own })]));
    const first = drawnAll(lib(tile), { settingsOf, dir }), kept = files(), again = drawnAll(lib(tile), { settingsOf, dir });
    const tile2 = { ...tile, anatomy: { root: { kind: 'container', background: 'Bg/y' } } };
    drawnAll(lib(tile2), { settingsOf, dir });
    ok('drawnAll: a kept drawing is the one drawn; a placed component\'s change draws it and its holder again, not the rest',
      isDeepStrictEqual(first.card, again.card) && JSON.stringify(again) === JSON.stringify(first) && first.tile.sheet === fresh.tile.sheet && kept === 4 && files() === 7);
    ok('the inputs hash takes the parts\' selectors: one moved moves it',
      !isDeepStrictEqual(drawingInputs(again.tile), drawingInputs({ ...again.tile, parts: { ...again.tile.parts, root: 'elsewhere' } })));
    ok('drawnAll: a kept drawing keeps each part\'s selector by id, which the inputs hash is taken of and no mapping writes',
      Object.keys(again.tile.parts || {}).length > 0 && isDeepStrictEqual(again.tile.parts, fresh.tile.parts) && !JSON.stringify(again.tile.mapping).includes('byId'));
    fs.rmSync(dir, { recursive: true, force: true }); }
  ok('drawnAll: the generator\'s hash is taken as its code loads, never later, when the files may have moved on from the code running', /^[0-9a-f]{40}$/.test(GENERATOR));
}

{ // rows grouped by mechanism across components: one cause in two libraries is one group, ranked first by the
  // components it finishes (every row of theirs in it), then by components
  const g = mechanisms({
    'e:r': [{ at: 'name', library: 'a', drawn: 'b' }],
    'a:x': [{ at: 'icon.absolute.x', library: -2, drawn: 10 }, { at: 'label', library: { kind: 'text' }, drawn: null }],
    'b:y': [{ at: 'box/icon.absolute.x', library: 4, drawn: 5 }],
    'b:z': [],
    'c:p': [{ at: 'props', library: 'a', drawn: 'b' }, { at: 'box.fills.0.color', library: 'x/y', drawn: 'x/z' }] });
  assert.deepStrictEqual(g.map((x) => [x.key, x.finishes, x.components, x.rows]), [['absolute.x | num → num', 1, 2, 2], ['name | word → word', 1, 1, 1], ['element | el:text → none', 0, 1, 1], ['fills.N.color | token → token', 0, 1, 1], ['props | word → word', 0, 1, 1]]);
  ok('a gap group\'s example names its component, its row and both values', /^a:x: icon\.absolute\.x -2 \| 10$/.test(g[0].examples[0]), g[0].examples[0]);
}

{ // ties are broken by name, so the ranking and the nearest list never move with the order the readings were read in
  const { nearest } = await import('./eval.mjs');
  const by = { 'p:b': [{ at: 'name', library: 'a', drawn: 'b' }], 'p:a': [{ at: 'x.gap', library: 1, drawn: 2 }] };
  const swapped = Object.fromEntries(Object.entries(by).reverse());
  ok('mechanisms and nearest: ties in name order, whatever order the input came in', JSON.stringify(mechanisms(by)) === JSON.stringify(mechanisms(swapped)) && mechanisms(by)[0].key === 'gap | num → num'
    && JSON.stringify(nearest(by)) === JSON.stringify(nearest(swapped)) && nearest(by)[0][0] === 'p:a');
}

{ // the rounds ledger: one line per library and leg, the strict rule's version on each, which moves with its definition
  const { roundLines, roundsFile, DEFINITIONS, DEFINITION_VERSION, definitionSource, uncheckedLegs } = await import('./eval.mjs');
  const { createHash } = await import('node:crypto');
  const today = createHash('sha1').update(definitionSource()).digest('hex');
  ok('DEFINITIONS: today\'s hash is the highest version\'s; a change to the rule adds a version with its hash', DEFINITIONS[DEFINITION_VERSION] === today, `now ${today}: add version ${DEFINITION_VERSION + 1} with this hash`);
  ok('DEFINITIONS: …and what excuses an assist, its kinds, the proof each asks and how it is asked', ['"joined-prop","joined-prop-assisted"', '"joined-prop":["code","moves"]', '!PROOFS[r.assisted]', 'ASSIST_KINDS.has(r.assisted)'].every((x) => definitionSource().includes(x)));
  ok('DEFINITIONS: every version\'s hash distinct, so a change cannot reuse a version', new Set(Object.values(DEFINITIONS)).size === Object.keys(DEFINITIONS).length);
  ok('DEFINITIONS: the source holds the inputs, the complement, the guess rule, the gaps and the stale rules', ['design-room', 'design-shape', 'function assistClass', 'function gapOf', 'pointer-only-part', 'browserMoved', 'readerMoved', 'drawnMoved'].every((w) => definitionSource().includes(w)));
  const legs = { self: { a: { rows: [], assisted: {} }, b: { rows: [], assisted: { 'text-align': ['t'] } }, c: { rows: [{ at: 'name', library: 'x', drawn: 'y' }], assisted: {} }, d: { rows: [], assisted: {}, stale: 'its inputs changed since' }, e: { skipped: 'not read' } },
    figma: { a: { rows: [], untagged: true, combinations: 1 } }, browser: { a: { skipped: 'no reading' } } };
  const l = roundLines('lib', { legs }, { commit: 'c0', date: '2026-11-30T00:00:00.000Z' });
  const self = l.find((x) => x.leg === 'self'), fig = l.find((x) => x.leg === 'figma');
  ok('roundLines: one line per leg measured, none for a leg with no reading', l.length === 2 && !l.some((x) => x.leg === 'browser'));
  ok('roundLines: same, strictly, measured (not stale), stale, of, the definition and the commit', self.same === 2 && self.strictly === 1 && self.measured === 3 && self.stale === 1 && self.of === 5 && self.definition === DEFINITION_VERSION && self.commit === 'c0' && self.library === 'lib', self);
  ok('roundLines: the top mechanisms, rows and guesses alike, over the readings not stale; strictly null where no reading is tagged',
    self.mechanisms.map((g) => g.key).sort().join() === 'assisted: text-align,name | word → word' && self.mechanisms.find((g) => g.key === 'name | word → word').same === 1 && fig.strictly === null && fig.same === 1, l);
  // (and the library tier beside them: the same once what the library holds back is set aside, its rows by the gap)
  const lib = roundLines('lib', { legs: { figma: { a: { rows: [], assisted: {}, left: [{ at: 'x.h', gap: 'stored-text-measure' }, { at: 'y', gap: 'unexposed-override' }, { at: 'z', gap: 'unexposed-override' }] }, b: { rows: [], assisted: {}, left: [{ at: 'w', gap: 'exposed-unforwarded' }] }, c: { rows: [], assisted: {} }, d: { rows: [], assisted: {}, stale: 'its inputs changed since', left: [{ at: 'v', gap: 'stored-text-measure' }] } } } }, { commit: 'c0', date: 'd' })[0];
  ok('roundLines: the components the same with the library tier set aside, and its rows by gap, over the readings `same` counts (a stale one in none); a gap of ours never among them',
    lib.setAside === 2 && lib.same === 1 && lib.stale === 1 && JSON.stringify(lib.setAsideRows) === JSON.stringify({ 'stored-text-measure': 1, 'unexposed-override': 2 }), lib);
  ok('roundLines: the components counted the same and set aside are named by folder, sorted; a stale one in neither',
    JSON.stringify(lib.sameSet) === '["c"]' && JSON.stringify(lib.setAsideSet) === '["a","c"]' && JSON.stringify(self.sameSet) === '["a","b"]', lib);
  // (a later round names which component flipped: made-up rounds, base from origin/main only)
  const { roundFlips, figmaBase } = await import('./eval.mjs');
  const onMain = (c) => c !== 'branch';
  const rounds = [{ leg: 'figma', commit: 'old', sameSet: ['z'] }, { leg: 'figma', commit: 'main1', sameSet: ['a', 'b'], setAsideSet: ['a', 'b', 'c'] }, { leg: 'figma', commit: 'main2', set: 'held-out', sameSet: ['h'] }, { leg: 'self', commit: 'main3', sameSet: [] }, { leg: 'figma', commit: 'branch', sameSet: [] }];
  { const b = { library: 'lib', leg: 'figma', commit: 'main1', sameSet: ['a'], setAsideSet: ['a'] };
    const one = roundFlips({ library: 'lib', sameSet: [], setAsideSet: [] }, { ...b, sameSet: ['a', 'b'], setAsideSet: ['a', 'b'] }, { drawn: new Set(['a']) });
    const two = roundFlips({ library: 'lib', sameSet: ['a'], setAsideSet: ['a'] }, { ...b, owed: ['b', 'c'] }, { drawn: new Set(['a', 'b', 'c']), rowsOf: () => ({ rows: [{ at: 'root.width' }] }) });
    const three = roundFlips({ library: 'lib', sameSet: ['a', 'b', 'c'], setAsideSet: ['a', 'b', 'c'] }, { ...b, owed: ['b', 'c'] }, { drawn: new Set(['a', 'b', 'c']) });
    ok('roundFlips: a flip and a component not drawn are owed by the line; a base\'s owed one still not the same flips again; once the same, nothing owed',
      JSON.stringify(one.owed) === '["a","b"]' && two.flipped.length === 2 && JSON.stringify(two.owed) === '["b","c"]' && three.flipped.length === 0 && three.owed.length === 0, { one, two, three }); }
  ok('figmaBase: a draw of part of the set is never the base',
    figmaBase([...rounds, { leg: 'figma', commit: 'main9', partial: true, sameSet: [] }], null, onMain).commit === 'main1');
  ok('figmaBase: the last Figma round of the same set from origin/main; a branch\'s line and another set\'s never',
    figmaBase(rounds, null, onMain).commit === 'main1' && figmaBase(rounds, 'held-out', onMain).commit === 'main2' && figmaBase(rounds.slice(0, 0), null, onMain) === null);
  const now = { library: 'lib', leg: 'figma', sameSet: ['a'], setAsideSet: ['a'] }, base = figmaBase(rounds, null, onMain);
  const rowsOf = (c) => ({ b: { rows: [{ at: 'icon.width' }, { at: 'icon.width' }, { at: 'root.height' }] }, c: { rows: [], stale: 'its inputs changed since' } })[c];
  const f = roundFlips(now, base, { drawn: new Set(['a', 'b', 'c']), rowsOf });
  ok('roundFlips: a component the same (or set aside) at the base and neither now is a flip, named with its rows and their top place',
    f.flipped.length === 2 && f.flipped[0] === 'flipped: lib/b: the same at main1, now 3 rows (icon.width)' && /^flipped: lib\/c: .*\(stale: its inputs changed since\)$/.test(f.flipped[1]), f);
  const e = roundFlips(now, base, { drawn: new Set(['a', 'b', 'c']), rowsOf, excused: new Map([['lib/b', 'meant'], ['lib/c', 'meant']]) });
  ok('roundFlips: a component a Figma-shape trailer since the base names is no flip, and said', !e.flipped.length && e.said.some((x) => /moved on purpose: lib\/b/.test(x)), e);
  const d = roundFlips(now, base, { drawn: new Set(['a', 'c']), rowsOf });
  ok('roundFlips: a component not drawn this round is said not drawn, never a flip', d.flipped.length === 1 && /lib\/c/.test(d.flipped[0]) && JSON.stringify(d.notDrawn) === '["b"]' && d.said.some((x) => /^not drawn: lib\/b/.test(x)), d);
  const o = roundFlips(now, rounds[0].sameSet && { leg: 'figma', commit: 'oldline', same: 3 }, { rowsOf });
  ok('roundFlips: a base with no sets (written before them) says it cannot name a flip, once, and fails nothing',
    !o.flipped.length && o.said.length === 1 && /recorded no sets, so it cannot name a flip/.test(o.said[0]) && !roundFlips(now, null).flipped.length, o);
  // (a report's line in which every reading was stale names nothing the same: held to it, a draw named none of a panel's
  // five flips, 2026-12-11)
  ok('figmaBase: a line that measured nothing (every reading stale) is never the base, so no flip is hidden behind it',
    figmaBase([...rounds, { leg: 'figma', commit: 'main9', measured: 0, stale: 30, sameSet: [] }], null, onMain).commit === 'main1');
  ok('figmaBase: a line whose own flips were not judged (`unjudged`) is never the base, so no flip is forgotten through it',
    figmaBase([...rounds, { leg: 'figma', commit: 'main9', unjudged: 'boom', sameSet: [] }], null, onMain).commit === 'main1');
  // the ledger sets: by the library's own files, never the flags; the draw's lines and the accept's both
  { const { ledgerSets, setLines, drawLedger, librarySets } = await import('./eval.mjs');
    const lib = { panel: ['a', 'b', 'c'], held: ['h1', 'h2'] };
    const names = (ss) => JSON.stringify(ss.map(({ set, names: n, whole }) => [set, n, whole]));
    ok('ledgerSets: a component to the set its library\'s files put it in, one in neither in none; a set measured whole is whole',
      names(ledgerSets(['a', 'b', 'c', 'h1', 'h2', 'x'], lib)) === '[[null,["a","b","c"],true],["held-out",["h1","h2"],true]]', ledgerSets(['a', 'b', 'c', 'h1', 'h2', 'x'], lib));
    ok('ledgerSets: a set measured in part is not whole; a held-out component drawn by name is never a panel line\'s',
      names(ledgerSets(['a', 'h1'], lib)) === '[[null,["a"],false],["held-out",["h1"],false]]' && names(ledgerSets(['h2'], lib)) === '[["held-out",["h2"],false]]');
    // (an accept of the whole library: its components off the panel and the held-out set are in no line, so the line
    // is the panel's reading, never the whole library's taken for it)
    const lineOf = (n, set) => [{ library: 'lib', leg: 'figma', set, of: n.length, sameSet: n }];
    const acc = setLines(ledgerSets(['a', 'b', 'c', 'x', 'y'], lib), lineOf);
    ok('setLines: an accept of the whole library writes the panel\'s line over the panel alone, whole; a part is partial',
      acc.length === 1 && acc[0].of === 3 && !acc[0].partial && !acc[0].set && setLines(ledgerSets(['a'], lib), lineOf)[0].partial === true, acc);
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-sets-'));
    fs.mkdirSync(path.join(home, 'round-trip'));
    ok('librarySets: a library with no panel or held-out file is measured whole', JSON.stringify(librarySets(home, ['a', 'b', 'h'], ['h'])) === '{"panel":["a","b","h"],"held":[]}');
    fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['a'] })); fs.writeFileSync(path.join(home, 'round-trip', 'held-out.json'), JSON.stringify({ components: ['b'] }));
    ok('librarySets: the panel and held-out files where there are', JSON.stringify(librarySets(home, ['a', 'b', 'c'])) === '{"panel":["a"],"held":["b"]}');
    fs.rmSync(path.join(home, 'round-trip', 'panel.json'));
    ok('librarySets: a held-out file and no panel: the panel is every component off the held-out set', JSON.stringify(librarySets(home, ['a', 'b', 'c'])) === '{"panel":["a","c"],"held":["b"]}');
    fs.rmSync(home, { recursive: true, force: true });
    // a draw's ledger: owed set before the append, the append once, in a finally
    const appended = [], append = (ls) => appended.push(...ls.map((l) => JSON.parse(JSON.stringify(l))));
    const base = { library: 'lib', leg: 'figma', commit: 'main1', sameSet: ['a', 'b', 'c'], setAsideSet: [] };
    const sameNow = (n, set) => [{ library: 'lib', leg: 'figma', set, of: n.length, sameSet: n.filter((c) => c !== 'b'), setAsideSet: [] }];
    const r = await drawLedger(ledgerSets(['a', 'b', 'c'], lib), { lineOf: sameNow, baseOf: () => base, drawn: new Set(['a', 'b', 'c']), rowsOf: () => ({ rows: [{ at: 'root.width' }] }), append });
    ok('drawLedger: a flip is owed on the line before it is appended, once, and said', r.flipped === 1 && appended.length === 1 && JSON.stringify(appended[0].owed) === '["b"]' && r.said.some((x) => /^flipped: lib\/b/.test(x)), [r, appended]);
    appended.length = 0;
    let threw = null;
    try { await drawLedger(ledgerSets(['a', 'b', 'c', 'h1', 'h2'], lib), { lineOf: sameNow, baseOf: (set) => { if (set) throw new Error('the ancestry check failed'); return base; }, drawn: new Set(['a', 'b', 'c', 'h1', 'h2']), rowsOf: () => ({ rows: [{ at: 'root.width' }] }), append }); } catch (e) { threw = e; }
    ok('drawLedger: a throw in the flip check still appends the draw\'s lines, those judged with what they owe, the rest unjudged, and is thrown on',
      threw && /ancestry/.test(threw.message) && appended.length === 2 && JSON.stringify(appended[0].owed) === '["b"]' && !appended[0].unjudged && appended[1].set === 'held-out' && /ancestry check failed/.test(appended[1].unjudged) && threw.ledger.flipped === 1, [appended, threw && threw.message]);
    appended.length = 0;
    try { await drawLedger(ledgerSets(['a'], lib), { lineOf: () => { throw new Error('no measure'); }, baseOf: () => base, append }); } catch { /* said by the caller */ }
    ok('drawLedger: no line measured, nothing appended', appended.length === 0); }
  ok('roundsFile: beside accepted.json in the project\'s home, a nested home included', roundsFile('/r/lib/figma-design-system') === '/r/lib/figma-design-system/round-trip/rounds.jsonl' && roundsFile('/r/repo/figma-design-system/sys') === '/r/repo/figma-design-system/sys/round-trip/rounds.jsonl');
  const u = roundLines('lib', { legs }, { commit: 'c0', date: 'd', unchecked: uncheckedLegs({ selfUnchecked: 'no Chrome', browserUnchecked: 'x' }) });
  ok('roundLines: a leg whose inputs could not be checked today says so; one checked says nothing', JSON.stringify(u.find((x) => x.leg === 'self').unchecked) === '["no Chrome"]' && !u.find((x) => x.leg === 'figma').unchecked
    && JSON.stringify(uncheckedLegs({ figmaUnchecked: 'f' })) === '{"figma":"f"}' && JSON.stringify(uncheckedLegs({})) === '{}');
}

{ // a row left to code and a field guessed are mechanisms too (2026-11-30: gaps held 15 components out of the same and
  // guesses 37 out of strictly, and the ranking saw neither): a gap finishes a component to the same and strictly, a
  // guess only strictly
  const { mechanismEntries } = await import('./eval.mjs');
  const e = mechanismEntries({ rows: [{ at: 'name', library: 'a', drawn: 'b' }], left: [{ at: 'x.y', gap: 'placed-own-look' }], assisted: { 'text-align': ['anatomy.l.textAlign', 'anatomy.m.textAlign'] } });
  ok('mechanismEntries: every other blocker is an entry too, so finishes is exact: predicted, cut, skipped, missing geometry; untagged blocks strictly only',
    mechanismEntries({ rows: [], predicted: 3, cut: 1, skippedCombinations: 2, lacks: 'geometry', untagged: true }).map((r) => `${r.mechanism}${r.assist ? ' (strict)' : ''}`).join() === 'combinations predicted, not read,combinations cut,combinations the mapping skips,lacks geometry,untagged, not known strictly (strict)'
    && mechanisms({ a: mechanismEntries({ rows: [{ at: 'name', library: 'a', drawn: 'b' }], predicted: 3 }) }).every((g) => g.finishes === 0 && g.finishesSame === 0));
  { const r = spawnSync(process.execPath, [path.join(HERE_W, 'eval.mjs'), '--project', 'x', '--round'], { encoding: 'utf8' });
    ok('--round without --diff is refused', r.status === 2 && /--round is the diff step/.test(r.stderr), r.stderr); }
  ok('mechanismEntries: rows, each row left to code by its gap, each field guessed by its rule', e.length === 4 && e[1].mechanism === 'left to code: placed-own-look' && !e[1].assist && e[2].mechanism === 'assisted: text-align' && e[2].assist);
  const g = mechanisms({
    'p:gap': mechanismEntries({ rows: [], left: [{ at: 'a', gap: 'placed-own-look' }] }),
    'p:gap+guess': mechanismEntries({ rows: [], left: [{ at: 'a', gap: 'placed-own-look' }], assisted: { 'text-align': ['t'] } }),
    'p:guess': mechanismEntries({ rows: [], assisted: { 'text-align': ['t'] } }),
    'p:row': mechanismEntries({ rows: [{ at: 'name', library: 'a', drawn: 'b' }] }) });
  const at = (k) => g.find((x) => x.key === k);
  ok('mechanisms: a gap is ranked by the components it finishes strictly and to the same; a guess finishes strictly only',
    at('left to code: placed-own-look').finishes === 1 && at('left to code: placed-own-look').finishesSame === 2 && at('left to code: placed-own-look').components === 2
    && at('assisted: text-align').finishes === 1 && at('assisted: text-align').finishesSame === 0 && at('name | word → word').finishesSame === 1
    && g[0].key === 'left to code: placed-own-look', g.map((x) => [x.key, x.finishes, x.finishesSame]));
}
// a stage's causes and phases (toolkit-standard §D 28): one shape, the unit and the project removed, is one cause
{ const { stageCauses, stagePhases, shapeKey } = await import('./eval.mjs');
  const row = (at, library, drawn) => ({ at, library, drawn });
  const by = {
    a: { 'a:x': [row('skel/bar.width', 124, null)], 'a:y': [row('box/line.width', 8, null), row('box.with', { s: 1 }, null)] },
    b: { 'b:z': [row('frame/rule.width', 3, null)], 'b:w': [row('icon/glyph.absolute.xRoom', -4, 12)] },
    c: { 'c:v': [row('content/slot/text.absolute.xRoom', 331, 331.18)], 'c:t': [row('body/slot/label.absolute.xRoom', 20, 20.5)] } };
  const sc = stageCauses(by), at = (k) => sc.find((x) => x.key === k);
  ok('causes: a shape failing in two units or two projects is a mechanism, one in one unit a detail',
    shapeKey(row('skel/bar.width', 1, null)) === '*/* width | num → none' && shapeKey({ at: '(reading)', mechanism: 'combinations cut' }) === 'combinations cut' && shapeKey(row('name', 'a', 'b')) === 'name | word → word'
    && at('*/* width | num → none').kind === 'mechanism' && at('*/* width | num → none').units === 3 && at('*/* width | num → none').completes === 2 && JSON.stringify(at('*/* width | num → none').projects) === '["a","b"]'
    && at('* with | obj → none').kind === 'detail' && at('*/* absolute.xRoom | num → num').kind === 'detail' && at('*/*/* absolute.xRoom | num → num').kind === 'mechanism' && at('*/*/* absolute.xRoom | num → num').units === 2 && sc[0].key === '*/* width | num → none', sc);
  const ph = Object.fromEntries(stagePhases(['a', 'b', 'c', 'd'], sc).map((x) => [x.project, x.phase]));
  ok('phases: a project is in detail once its biggest cause covers two units or fewer and none spans projects',
    ph.a === 'mechanics' && ph.b === 'mechanics' && ph.c === 'detail' && ph.d === 'none'
    && stagePhases(['a'], stageCauses({ a: by.a }))[0].phase === 'detail'
    && stagePhases(['a'], stageCauses({ a: { ...by.a, 'a:u': [row('q/r.width', 1, null)] } }))[0].phase === 'mechanics', ph);
  // (report a2495206: the phase computed, each branch with its reason; detail says the untouched-unit condition is judged at review)
  { const one = (by) => stagePhases(Object.keys(by), stageCauses(by))[0];
    const two = { 'a:x': [row('k/l.width', 1, null)], 'a:y': [row('k/l.width', 1, null)] };
    const d = one({ a: two });
    ok('phase: the biggest cause over two units or fewer, none spanning projects: detail, the untouched-unit condition said as judged at review', d.phase === 'detail' && /biggest cause covers 2 unit\(s\) and none spans projects; untouched-unit moves: not computed, judged at review/.test(d.reason), d);
    const s = one({ a: two, b: { 'b:x': [row('k/l.width', 1, null)] } });
    ok('phase: a cause spanning projects: mechanics, with its reason', s.phase === 'mechanics' && /1 cause\(s\) span projects/.test(s.reason), s);
    const b = one({ a: { ...two, 'a:z': [row('k/l.width', 1, null)] } });
    ok('phase: a cause over three units or more: mechanics, with its reason', b.phase === 'mechanics' && /covers 3 of its units/.test(b.reason), b); }
  // (review: a component read on two legs counted as two units, and a prop merged with a part's field of its name)
  const legs = stageCauses({ a: { 'a:x (self)': [row('k/l.width', 1, null)], 'a:x (second)': [row('k/l.width', 2, null), row('k.with', {}, null)] } });
  ok('causes: one component on two legs is one unit, complete only when every leg\'s entry is the cause\'s',
    legs.find((c) => c.key === '*/* width | num → none').units === 1 && legs.find((c) => c.key === '*/* width | num → none').kind === 'detail' && legs.every((c) => c.completes === 0)
    && shapeKey(row('props.size', 'm', 'l')) === 'props size | word → word' && shapeKey(row('size.size', 'm', 'l')) === '* size | word → word', legs);
}


// a name the library lacks refuses the run, unless the panel lists it; thirty names passed as one word drew nothing and ended 0
{ const { unknownNames } = await import('./eval.mjs');
  const one = unknownNames(['button checkbox'], ['button', 'checkbox']);
  ok('names run together as one word refuse the run', one.refused.length === 1 && one.said.length === 0);
  const gone = unknownNames(['button', 'old'], ['button'], ['button', 'old']);
  ok('a panel name the library dropped is said, not refused', gone.refused.length === 0 && gone.said.length === 1);
  ok('names the library has pass', unknownNames(['button'], ['button']).refused.length === 0); }

// one strict 'the same' on every leg: nothing left to code, nothing predicted instead of read, nothing cut
ok('a reading with rows left to code, combinations predicted or combinations cut is never the same',
  isSame({ rows: [] }) && isSame({ rows: [], left: [] }) && !isSame({ rows: [], left: [{ at: 'x' }] }) && !isSame({ rows: [], predicted: 3 }) && !isSame({ rows: [], cut: 2 }));
// (2026-12-04 audit: a reading that compared no combination, or left a field uncompared, counted the same: unmeasured)
{ const { isSameApartFromForeign, isSameApartFromLibrary, mechanismEntries } = await import('./eval.mjs');
  const nc = { rows: [], combinations: 3, notCompared: ['props.Items.settings (the library states none)'] }, none = { rows: [], combinations: 0 };
  ok('a reading with a field not compared, or with no combination compared, is never the same, on any tier',
    [isSame, isStrict, isSameApartFromForeign, isSameApartFromLibrary].every((f) => !f({ ...nc, assisted: {} }) && !f({ ...none, assisted: {} }))
    && isSame({ rows: [], combinations: 3, notCompared: [] }) && isSame({ rows: [], combinations: 3 }));
  ok('…and each is a mechanism entry, so finishes stays exact',
    mechanismEntries(nc).some((r) => r.mechanism === 'fields not compared') && mechanismEntries(none).some((r) => r.mechanism === 'no combination compared')); }
// a pick by place the compare makes is a guess beside the reading's own, each place once: the same, never strictly
{ const evals = await import('./eval.mjs'), give = evals.withGuesses || ((t) => t), r = { assisted: { 'by-place': ['anatomy.b/dot', 'anatomy.b/icon'] } };
  const x = { rows: [], combinations: 1, ...give({ assisted: { 'by-place': ['anatomy.b/dot'] }, complement: {}, input: {} }, r) }, none = { rows: [], combinations: 1, ...give({ assisted: {} }, {}) }, untagged = give({ untagged: true }, r);
  ok('a layer the compare takes by its place is counted as a guess, once with the reading\'s own: the same, never strictly; an untagged leg says it apart; none taken, strictly the same',
    isSame(x) && !isStrict(x) && x.assisted['by-place'].join() === 'anatomy.b/dot,anatomy.b/icon' && isStrict(none) && untagged.untagged && !untagged.assisted && JSON.stringify(untagged.guessed) === JSON.stringify(r.assisted), JSON.stringify([x, none, untagged])); }
// (S2 F45) an outline a code reading says no part of the design keys (from-code UNKEYED_RING, among its notes) is a field
// not compared, beside roundTrip's: counted, so its component is never the same by leaving it out; other notes are not
{ const { notComparedOf } = await import('./eval.mjs'), { UNKEYED_RING } = await import('./from-code.mjs');
  const said = `root: ${UNKEYED_RING} (focusRing)`;
  ok('a code reading\'s unkeyed outline is a field not compared, beside roundTrip\'s; another note is none',
    JSON.stringify(notComparedOf({ notCompared: ['a'] }, { notes: [said, 'other'] })) === JSON.stringify({ notCompared: ['a', said] })
    && JSON.stringify(notComparedOf({}, { notes: ['other'] })) === '{}' && JSON.stringify(notComparedOf({}, null)) === '{}' && !isSame({ rows: [], combinations: 1, ...notComparedOf({}, { notes: [said] }) }));
  // (what the reading says it could not tell from the page, by the field it carries, never by its note's words)
  const told = 'in: whose rule writes its gap cannot be told';
  ok('what a code reading could not tell is a field not compared, so its component is never strict; the same words as a note alone are none',
    JSON.stringify(notComparedOf({}, { notes: [told], untold: [told] })) === JSON.stringify({ notCompared: [told] }) && !isStrict({ rows: [], combinations: 1, ...notComparedOf({}, { notes: [told], untold: [told] }) })
    && JSON.stringify(notComparedOf({}, { notes: [told] })) === '{}'); }

// combinations of five props or more left unread are predicted, never measured: the reading says how many (`unread`;
// one taken before it said so, its self-check's words), and the leg holds them apart and counts them
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const comps = path.join(home, 'components', 'tag');
  fs.mkdirSync(comps, { recursive: true });
  const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  for (const d of [path.join(home, 'parity', 'from-code'), path.join(home, 'round-trip', 'self', 'from-code'), path.join(home, 'round-trip', 'self2', 'from-code')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), unread: 4, asFigma: c }));
  fs.writeFileSync(path.join(home, 'round-trip', 'self', 'from-code', 'tag.json'), JSON.stringify({ selfCheck: 'every render rebuilt, 9 combination(s) of four props or more among them: 7 predicted by the layers, 2 kept as layers of their own, each from one read; 713 of five props or more left unread, no three or more of their props building a layer together', asFigma: c }));
  fs.writeFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'), JSON.stringify({ unread: 0, asFigma: c }));
  fresh(home, c);
  const m = measure(where);
  ok('a reading that left combinations unread is predicted, not the same; one that read them all is the same',
    m.legs.browser.tag.predicted === 4 && !isSame(m.legs.browser.tag) && m.legs.self.tag.predicted === 713 && !isSame(m.legs.self.tag) && !m.legs.second.tag.predicted && isSame(m.legs.second.tag));
  const k = counts(m.legs);
  ok('the combinations predicted are counted as a leg of their own, so a rise there is said', k['self predicted'].tag === 713 && k['browser predicted'].tag === 4
    && worse(k, { ...k, 'self predicted': { tag: 700 } }).some((w) => /self predicted tag: 700 → 713/.test(w)));
  ok('a leg whose every reading reads all its combinations still counts them, 0 each: one read in full since its accept is no reading gone',
    k['second predicted'].tag === 0 && !worse(k, { ...k, 'second predicted': { tag: 713 } }).length && !diff(k, { ...k, 'second predicted': { tag: 713 } }).some((l) => /not measured/.test(l)));
  // a reading that does not say what it left unread (a self-check that failed, or none): unknown, never the same
  fs.writeFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'), JSON.stringify({ selfCheck: { notRebuilt: ['{}'] }, asFigma: c }));
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), asFigma: c }));
  const u = measure(where);
  ok('a reading that does not say what it left unread is predicted: unknown, and not the same', u.legs.second.tag.predicted === 'unknown' && !isSame(u.legs.second.tag) && u.legs.browser.tag.predicted === 'unknown' && !isSame(u.legs.browser.tag)
    && counts(u.legs)['second predicted'] === undefined);
  { const said2 = []; const log2 = console.log; console.log = (l) => said2.push(l);
    try { (await import('./eval.mjs')).report('lib', u); } finally { console.log = log2; }
    ok('the verdict says how many readings do not say what they predicted', said2.some((l) => /^lib second: (strictly \d+ of 1 the same; 0 counting guesses|not known strictly; 0 of 1 the same counting guesses);.*1 not saying what was predicted/.test(l)), said2); }
  const said = []; const log = console.log; console.log = (l) => said.push(l);
  try { (await import('./eval.mjs')).report('lib', m); } finally { console.log = log; }
  ok('the leg\'s verdict says how many were predicted, not read', said.some((l) => /^lib self: (strictly \d+ of 1 the same; 0 counting guesses|not known strictly; 0 of 1 the same counting guesses);.*713 combinations predicted, not read/.test(l)), said);
  fs.rmSync(home, { recursive: true, force: true }); }

// a swap's glyph on a component the library does not hold is never excused: which glyph it draws is measured
{ const c = { contract: 1, component: 'Note', props: { tone: { type: 'enum', values: ['warn', 'error'], default: 'warn' } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon', with: { '<icon>': 'Status warning', size: 'medium' } }, 'icon/statusWarning': { kind: 'instance', parent: 'icon', component: 'Status warning' } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.with': { '<icon>': 'Status error', size: 'medium' }, 'icon/statusWarning.component': 'Status error' } }] };
  const left = leftToCode(c, () => null);
  // (2026-12-10: its other props too are measured now, its mark saying them, data-with; under a prop's swap, still left)
  const sw = leftToCode({ ...c, props: { ...c.props, glyph: { type: 'instance', figma: 'Glyph', swaps: ['icon'] } } }, () => null);
  ok('a foreign instance\'s swap key (its value a component placed in it) stays a difference; its other props are measured where its mark says them, left under a prop\'s swap',
    !left('icon.with.<icon>', { library: 'Status warning', drawn: null }) && !left('icon.with.<icon>', { library: 'Status error', drawn: null }) && !left('icon.with.size', { library: 'medium', drawn: null })
    && !left('icon.with', { library: { '<icon>': 'Status warning', size: 'medium' }, drawn: null }) && !left('icon.with', { library: { size: 'medium' }, drawn: null })
    && sw('icon.with.size', { library: 'medium', drawn: null }) && sw('icon.with', { library: { '<icon>': 'Status warning', size: 'medium' }, drawn: { '<icon>': 'Status warning' } })); }

// a Figma reading is held to what it was drawn from: the stored figma.json, the walk's version, and the drawing's code
// every measure of the Figma leg reads its inputs as the report does, each drawing keyed into the file it was drawn into
// (figmaToday): the draw's ledger line, keyed without it, read every reading stale on every draw of 2026-12-01. Only
// figmaToday and draw's own check of what it drew call figmaInputs
{ const src = sourceOf('eval.mjs');
  const calls = [...src.matchAll(/(?<!function )figmaInputs\(where/g)].length;
  ok('every Figma-leg measure goes through figmaToday: figmaInputs is called only there and in draw', calls === 2 && /export const figmaToday = [^\n]*figmaInputs\(where/.test(src) && /const from = figmaInputs\(where, only, settings, undefined, \{ into \}\)/.test(src), calls); }
{ const { figmaInputs } = await import('./eval.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const comps = path.join(home, 'components', 'tag');
  fs.mkdirSync(comps, { recursive: true }); fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  fs.writeFileSync(path.join(comps, 'figma.json'), JSON.stringify({ name: 'Tag', w: 10 }));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const a = figmaInputs(where);
  fs.writeFileSync(path.join(comps, 'figma.json'), JSON.stringify({ name: 'Tag', w: 12 }));
  const b = figmaInputs(where);
  // (a token build whose names per collection changed moves the settings' hash: what a read-back keeps of a placed
  // instance's binding from another collection hangs on them; a library with none hashes as before)
  { const at = (prefixedTokens) => figmaInputs(where, [], undefined, () => ({ ...(prefixedTokens && { prefixedTokens }) })).tag.settings;
    ok('figmaInputs: the names the token build writes per collection move the settings\' hash; none, as before',
      at(['color\0a.b']) !== at(['color\0a.c']) && at(null) === at(undefined) && at(null) === figmaInputs(where, [], undefined, () => ({})).tag.settings); }
  ok('figmaInputs: the spec, the walk\'s version and the code, each its own hash; a spec that moved moves only its own',
    /^[0-9a-f]{40}$/.test(a.tag.spec) && /^[0-9a-f]{40}$/.test(a.tag.code) && typeof a.tag.walk === 'string' && a.tag.walk.length > 0 && a.tag.spec !== b.tag.spec && a.tag.code === b.tag.code && a.tag.walk === b.tag.walk);
  // the drawing and its geometry read the whole store (the tokens, every component's figma.json, the index): `store`
  { const other = path.join(home, 'components', 'pill'); fs.mkdirSync(other); fs.writeFileSync(path.join(other, 'contract.json'), JSON.stringify({ ...c, component: 'Pill' })); fs.writeFileSync(path.join(other, 'figma.json'), JSON.stringify({ name: 'Pill' }));
    const tokens = path.join(home, 'tokens.json'); fs.writeFileSync(tokens, '{"collections":{}}');
    const w2 = { ...where, paths: { ...where.paths, tokens } };
    const s0 = figmaInputs(w2).tag;
    fs.writeFileSync(path.join(other, 'figma.json'), JSON.stringify({ name: 'Pill', w: 3 }));
    const s1 = figmaInputs(w2).tag;
    fs.writeFileSync(tokens, '{"collections":{"c":{}}}');
    const s2 = figmaInputs(w2).tag;
    ok('figmaInputs: another component\'s figma.json or the tokens moves the store\'s hash, not the spec\'s', /^[0-9a-f]{40}$/.test(s0.store) && s0.store !== s1.store && s1.store !== s2.store && s0.spec === s1.spec && s1.spec === s2.spec);
    fs.rmSync(other, { recursive: true, force: true }); fs.rmSync(tokens); }
  fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], geometry: [], combinations: 1 }));
  const taken = (t) => fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), ...t } } }));
  taken({ drawnFrom: b.tag });
  ok('a Figma reading drawn from today\'s spec, walk and code is current', !measure(where, [], { figma: b }).legs.figma.tag.stale);
  { const { store, ...old } = b.tag; taken({ drawnFrom: old });
    const said = measure(where, [], { figma: b }).legs.figma.tag.stale;
    ok('one drawn before the store was recorded says so, not that the store changed', said === 'taken before the stored snapshot was recorded', said);
    taken({ drawnFrom: { ...old, walk: 'other' } });
    const both = measure(where, [], { figma: b }).legs.figma.tag.stale;
    ok('one drawn before the store was recorded, whose walk also moved, says both', /^taken before the stored snapshot was recorded; the walk changed since/.test(both), both);
    taken({ drawnFrom: b.tag }); }
  { const { settings, ...old } = b.tag; taken({ drawnFrom: old });
    ok('one drawn before the drawing settings were recorded says so, with what else changed', measure(where, [], { figma: b }).legs.figma.tag.stale === 'taken before the drawing settings were recorded'
      && measure(where, [], { figma: { tag: { ...b.tag, walk: 'other' } } }).legs.figma.tag.stale === 'taken before the drawing settings were recorded; the walk changed since', measure(where, [], { figma: b }).legs.figma.tag.stale);
    taken({ drawnFrom: b.tag }); }
  ok('one drawn from another spec, walk or code is stale, said which', /^its stored figma\.json, the stored snapshot changed since$/.test(measure(where, [], { figma: a }).legs.figma.tag.stale)
    && /the walk changed since/.test(measure(where, [], { figma: { tag: { ...b.tag, walk: 'other' } } }).legs.figma.tag.stale)
    && /the drawing's code changed since/.test(measure(where, [], { figma: { tag: { ...b.tag, code: 'other' } } }).legs.figma.tag.stale)
    && /the stored snapshot changed since/.test(measure(where, [], { figma: { tag: { ...b.tag, store: 'other' } } }).legs.figma.tag.stale));
  taken({});
  ok('one drawn before what it was drawn from was recorded is stale once today\'s is known', /before its spec, walk and code were recorded/.test(measure(where, [], { figma: b }).legs.figma.tag.stale) && !measure(where).legs.figma.tag.stale);
  fs.rmSync(home, { recursive: true, force: true }); }

// a Figma reading that kept its walked drawing (to-figma --verify's `walked`) is compared at report time, as the self leg
// is: its rows are the compare run now against the store as it stands, and it is stale only when what it would draw or
// the walk moved; a re-snapshot or a change to the compare is measured again, never stale. One stored before keeps its
// stored rows and its old staleness
{ const req = createRequire(import.meta.url);
  const { derive, byComponentName } = req('./derive.cjs'), { compact } = req('../snapshot/spec.cjs');
  const { packWalked, storeContext, heldInStore } = await import('./to-figma.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-walked-'));
  // (the machine's measuring state, where a walked drawing's compare is kept, in a folder of its own: TOOLKIT_LOCK_DIR)
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-walked-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  const dir = path.join(home, 'components', 'tag'), other = path.join(home, 'components', 'pill');
  for (const d of [dir, other, path.join(home, 'round-trip')]) fs.mkdirSync(d, { recursive: true });
  const spec = (name, w) => ({ name, key: `K-${name}`, props: {}, variants: [{ name, type: 'COMPONENT', layout: 'VERTICAL', w, h: 20, sizing: 'FIXED/FIXED', children: [{ name: 'L', type: 'TEXT', text: 'Hi', textStyle: 'literal', lineHeight: '20', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular' }] }] });
  const c = derive(compact(spec('Tag', 40)), ['Tag', 'Pill']), pill = derive(compact(spec('Pill', 30)), ['Tag', 'Pill']);
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec('Tag', 40))); fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify(c));
  fs.writeFileSync(path.join(other, 'figma.json'), JSON.stringify(spec('Pill', 30))); fs.writeFileSync(path.join(other, 'contract.json'), JSON.stringify(pill));
  fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify({ collections: {} }));
  fs.writeFileSync(path.join(home, 'index.json'), JSON.stringify({ components: { tag: { name: 'Tag' }, pill: { name: 'Pill' } } }));
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: path.join(home, 'tokens.json'), index: path.join(home, 'index.json') } };
  const S = drawSettings({ libKey: 'L', lib: {} }), today = () => figmaInputs(where, [], S);
  // the drawing as the walk read it: the library's own, so the same; its stored rows a stand-in the report must not use
  const back = (x) => fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [{ at: 'stored.row', library: 1, drawn: 2, in: 1 }], geometry: [], combinations: 9, ...x }));
  const taken = (t) => fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { hash: hashOf(c), into: 'F', ...t } } }));
  const fig = (now = { figma: today() }) => measure(where, [], now).legs.figma.tag;
  back({ walked: packWalked(spec('Tag', 40)) }); taken({ drawnFrom: today().tag });
  const said = (f) => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
  const want = () => said(() => { const r = heldInStore(storeContext(where, { mains: byComponentName([c, pill]), walkVersion: today().tag.walk }), 'tag', c, spec('Tag', 40)); return [...r.rt.rows, ...r.geo]; });
  const a = said(fig);
  ok('figma, walked: its rows are the compare run at report time (heldInStore, --verify\'s), never the rows stored beside it',
    !a.stale && JSON.stringify(a.rows) === JSON.stringify(want()) && a.rows.length === 0 && a.combinations === 1, a);
  // the compare kept between reports, in the machine's measuring state: used while its key holds (here a stand-in row
  // put in its place shows it was not compared again); a store that moved compares it again (below)
  { const d = path.join(lockTmp, 'round-trip-figma'), f = fs.existsSync(d) && fs.readdirSync(d).length === 1 && path.join(d, fs.readdirSync(d)[0], 'tag.json');
    const kept = f && fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8'));
    if (kept) fs.writeFileSync(f, JSON.stringify({ ...kept, rt: { ...kept.rt, rows: [{ at: 'kept.row', library: 1, drawn: 2, in: 1 }] } }));
    const k = said(fig);
    ok('figma, walked: its compare is kept between reports in the measuring state, and used while its key holds', !!kept && k.rows.length === 1 && k.rows[0].at === 'kept.row', k);
    ok('figma, walked: none is kept with no inputs of today\'s to key it by: compared every time', said(() => measure(where, [], {})).legs.figma.tag.rows.length === 0);
    ok('figma, walked: a run that does not ask for the Figma leg does not compare it', said(() => measure(where, [], { figma: today() }, { legs: ['self'] })).legs.figma.tag.skipped === 'the Figma leg was not asked'); }
  ok('figmaInputs: what a drawing would be today is one hash per component, the same twice', /^[0-9a-f]{40}$/.test(today().tag.drawing) && today().tag.drawing === today().tag.drawing && today().tag.drawing !== today().pill.drawing);
  // a re-snapshot that moves the component's own figma.json: measured again, not stale (stale by the old rule)
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec('Tag', 44)));
  const b = said(fig);
  ok('figma, walked: a figma.json that moved since is measured again against it, not stale', !b.stale && b.rows.length > 0 && b.rows.some((r) => r.at === 'Tag.w' && r.library === 44 && r.drawn === 40) && JSON.stringify(b.rows) === JSON.stringify(want()), b);
  fs.writeFileSync(path.join(other, 'figma.json'), JSON.stringify(spec('Pill', 33)));
  ok('figma, walked: another component\'s figma.json moved (the store\'s hash) is not stale either', !said(fig).stale);
  { const before = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).figma.tag.drawnFrom;
    ok('figmaInputs: a store moved where the drawing takes nothing from it keeps what it would draw; the old fingerprint moved', today().tag.drawing === before.drawing && today().tag.store !== before.store && today().tag.spec !== before.spec); }
  // the drawing and the walk: stale, said which
  const now = today();
  ok('figma, walked: one whose drawing would be another today is stale, said so', said(() => fig({ figma: { tag: { ...now.tag, drawing: 'other' } } })).stale === 'what it would draw changed since');
  ok('figma, walked: one read by another walk is stale, said so', said(() => fig({ figma: { tag: { ...now.tag, walk: 'other' } } })).stale === 'the walk changed since');
  { const tk = path.join(home, 'round-trip', 'taken.json'), kept = fs.readFileSync(tk, 'utf8'); taken({ drawnFrom: now.tag });
    const pushed = (t) => said(() => measure(where, [], { figma: { tag: { ...now.tag, ...t } } }, { pinned: true }).legs.figma.tag);
    ok('figma, walked, pinned: what it would draw and the walk moved by the toolkit\'s code alone are the pin\'s under a push; with its spec moved too, or its code the same, stale',
      !pushed({ drawing: 'other', walk: 'other', code: 'other' }).stale && /toolkit moved: what it would draw, the walk changed since/.test(pushed({ drawing: 'other', walk: 'other', code: 'other' }).pinned)
      && pushed({ drawing: 'other', code: 'other', spec: 'other' }).stale === 'what it would draw changed since' && pushed({ drawing: 'other' }).stale === 'what it would draw changed since'
      && !pushed({ spec: 'other' }).stale && pushed({ drawing: 'other', code: 'other', contracts: 'other' }).stale === 'what it would draw changed since', pushed({ drawing: 'other', walk: 'other', code: 'other' }));
    fs.writeFileSync(tk, kept); }
  ok('figma, walked: one whose drawing could not be computed today is stale with why', /^what it would draw today could not be computed \(no tokens\)$/.test(said(() => fig({ figma: { tag: { ...now.tag, drawing: undefined, drawingUnchecked: 'no tokens' } } })).stale || ''));
  { const { drawing, ...was } = now.tag; taken({ drawnFrom: was });
    ok('figma, walked: one drawn before its drawing was recorded is stale, said so', said(fig).stale === 'taken before its drawing was recorded');
    taken({ drawnFrom: { ...was, drawingUnchecked: 'no tokens' } });
    ok('figma, walked: one drawn when what it drew could not be computed is stale, said so', said(fig).stale === 'what it drew could not be computed when it was drawn (no tokens)', said(fig).stale);
    taken({ drawnFrom: now.tag }); }
  // a drawing whose lookup in the library file went unanswered drew only what the snapshot keys: stale, said why
  taken({ drawnFrom: { ...now.tag, lookup: 'the library file did not answer' } });
  ok('figma, walked: one whose lookup went unanswered is stale, said so', said(fig).stale === 'its lookup in the library file went unanswered (the library file did not answer)', said(fig).stale);
  taken({ drawnFrom: now.tag });
  // the contract it was drawn from
  fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify({ ...c, anatomy: { ...c.anatomy, root: { ...c.anatomy.root, width: 41 } } }));
  ok('figma, walked: a contract changed since is stale, and moves what it would draw', said(fig).stale === 'its contract changed since' && today().tag.drawing !== now.tag.drawing);
  fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify(c));
  // (a style that binds a hidden variable is drawn from its values by the bridge alone, so what it would draw is keyed by today's route)
  { const at = path.join(home, 'tokens.json'), was = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : null, route = process.env.TOOLKIT_DRAW_ROUTE;
    const drawn = (by, size) => { process.env.TOOLKIT_DRAW_ROUTE = by; fs.writeFileSync(at, JSON.stringify({ ...JSON.parse(was || '{}'), collections: { ...JSON.parse(was || '{}').collections, R: { keys: { 'Label/size': 'v-h' }, hidden: ['Label/size'] } }, textStyles: [{ key: 's-h', name: 'Label', family: 'Inter', weight: 'Regular', size, bound: { fontSize: { key: 'v-h' } } }] })); return today().tag.drawing; };
    fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify({ ...c, anatomy: { ...c.anatomy, words: { kind: 'text', parent: 'root', order: 9, content: 'Hi', typography: 'Label' } } }));
    try { ok('figma, walked: the recorded size of a style that binds a hidden variable moves what the bridge would draw, and not what the cloud would', !!drawn('bridge', 14) && drawn('bridge', 14) !== drawn('bridge', 18) && !!drawn('cloud', 14) && drawn('cloud', 14) === drawn('cloud', 18)); }
    finally { if (route === undefined) delete process.env.TOOLKIT_DRAW_ROUTE; else process.env.TOOLKIT_DRAW_ROUTE = route; if (was === null) fs.rmSync(at); else fs.writeFileSync(at, was); fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify(c)); } }
  // status.mjs --meets holds a ledger's sets to today's inputs by the rule the report reads (figmaStale), never the
  // stale count the line froze at its draw: a library drawn under walk 0.130.1 is stale once the walk moved
  { const { figmaStaleToday, figmaToday, figmaStale } = await import('./eval.mjs');
    const t0 = figmaToday(where, 'no-such-label').tag;
    taken({ drawnFrom: t0 });
    const cur = await figmaStaleToday(where, 'no-such-label');
    taken({ drawnFrom: { ...t0, walk: '0.130.1' } });
    const moved = await figmaStaleToday(where, 'no-such-label'), viaMeasure = said(() => measure(where, [], { figma: figmaToday(where, 'no-such-label') })).legs.figma.tag.stale;
    ok('figmaStaleToday: a reading drawn by another walk than today\'s is stale in its ledger set, said as the report says it; one of today\'s inputs is not; a component never drawn back is not counted',
      !cur.unchecked && cur.sets.length === 1 && cur.sets[0].set === null && cur.sets[0].names.join() === 'pill,tag' && !Object.keys(cur.sets[0].stale).length
      && moved.sets[0].stale.tag === 'the walk changed since' && viaMeasure === moved.sets[0].stale.tag && !('pill' in moved.sets[0].stale), JSON.stringify([cur, moved, viaMeasure]));
    const tk = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).figma.tag, rt = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), 'utf8'));
    ok('figmaStale: a library walked behind today\'s plugin comes first, as measure says it', figmaStale(tk, 'tag', c, rt, { libraryBehind: 'library walked by 0.86.0', figma: { tag: t0 } }) === 'library walked by 0.86.0'
      && said(() => measure(where, [], { libraryBehind: 'library walked by 0.86.0', figma: { tag: t0 } })).legs.figma.tag.stale === 'library walked by 0.86.0');
    taken({ drawnFrom: now.tag }); }
  ok('figmaInputs: the draw settings move what it would draw', figmaInputs(where, [], drawSettings({ libKey: 'L', lib: { tokens: { axisOrder: ['Size'] } } })).tag.drawing !== now.tag.drawing);
  ok('figmaInputs: with no stored tokens, what it would draw is not computed, said', /no stored tokens/.test(figmaInputs({ ...where, paths: { ...where.paths, tokens: path.join(home, 'none.json') } }, [], S).tag.drawingUnchecked || ''));
  // a walked drawing that cannot be read is not measured, said why
  back({ walked: 'not gzip' });
  ok('figma, walked: one whose walked drawing cannot be read is not measured, said why', /^its walked drawing could not be measured/.test(said(fig).skipped || ''));
  // one stored before the walked drawing was kept: its stored rows, its old staleness
  back({}); taken({ drawnFrom: now.tag });
  const old = said(fig);
  ok('figma, stored before: its stored rows and its old staleness, as before', old.rows.length === 1 && old.rows[0].at === 'stored.row' && !old.stale);
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec('Tag', 46)));
  ok('figma, stored before: a figma.json moved since is stale', /its stored figma\.json, the stored snapshot changed since/.test(said(fig).stale || ''));
  taken({ drawnFrom: { ...today().tag, lookup: 'no answer' } });
  ok('figma, stored before: one whose lookup went unanswered is stale too', said(fig).stale === 'its lookup in the library file went unanswered (no answer)', said(fig).stale);
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// the report's own hashing of every drawing says none of the generators' guesses (a reading says its own)
{ const { quietGuesses } = await import('./eval.mjs');
  const heard = [], warn = console.warn; console.warn = (l) => heard.push(l);
  try { await quietGuesses(async () => { console.warn('guess: Tag is drawn in a <button>'); console.warn('settings: other'); }); } finally { console.warn = warn; }
  ok('quietGuesses: a guess: line is left unsaid, any other said, and console.warn put back', JSON.stringify(heard) === '["settings: other"]' && console.warn === warn, heard); }

// (a drawing is kept only where its reading names its set and the file drawn into still holds it: a stored walk of a set
// with this id, and a file that holds every one)
const { packWalked: packSet } = await import('./to-figma.mjs');
const walkOf = (id) => ({ walked: packSet({ id, variants: [{ id: `${id}/v` }] }) }), HOLDS = { stands: new Proxy({}, { get: () => true }), version: 'v1' };
const noTokens = (home) => { const f = path.join(home, 'tokens.json'); fs.writeFileSync(f, JSON.stringify({ collections: {} })); return f; };

// draw: a reading that kept its walked drawing is kept while what it would draw and the walk are its
// last drawing's, whatever else of the store moved (it is measured again at report time)
{ const req = createRequire(import.meta.url);
  const { derive } = req('./derive.cjs'), { compact } = req('../snapshot/spec.cjs');
  const { packWalked } = await import('./to-figma.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-walked-'));
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-walked-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  const spec = (w) => ({ name: 'Tag', key: 'K-tag', props: {}, variants: [{ name: 'Tag', type: 'COMPONENT', layout: 'VERTICAL', w, h: 20, sizing: 'FIXED/FIXED', children: [] }] });
  const dir = path.join(home, 'components', 'tag'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec(40))); fs.writeFileSync(path.join(dir, 'contract.json'), JSON.stringify(derive(compact(spec(40)), ['Tag'], NONE_RECORDED)));
  fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify({ collections: {} }));
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: path.join(home, 'tokens.json') } };
  let walked = true, lookup = '';
  const calls = [];
  const fake = (args) => {
    calls.push(args);
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 1 component(s) in 1.0s\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) return { ok: true, out: `${lookup}${folder}: 1 variants into F; keys looked up: 0 variable(s), 0 style(s), 0 icon(s) in 0.1s; drawn in 1.0s\n` };
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [], ...(walked && { walked: packWalked({ id: '1:1', ...spec(40) }) }) }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const go = (o = {}) => { const log = console.log; console.log = () => {}; try { calls.length = 0; draw(where, 'x', 'F', [], { run: fake, redraw: true, scratch: HOLDS, settings: drawSettings({ libKey: 'L', lib: {} }), published: { L: { id: 'p1' } }, ...o }); } finally { console.log = log; } return calls.filter((a) => a.includes('--run')).length; };
  go();
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec(44)));
  ok('draw: keeps a reading that kept its walked drawing when only the store moved', go({ redraw: false }) === 0, calls);
  ok('draw: …and draws it again under other draw settings', go({ redraw: false, settings: drawSettings({ libKey: 'L', lib: { tokens: { axisOrder: ['Size'] } } }) }) === 1, calls);
  // to-figma's lines: a lookup unanswered goes in what it was drawn from, what it did not find beside it
  lookup = 'lookup unanswered: the library file did not answer\nlookup unfound: components Chip, swaps star\n'; go(); lookup = '';
  { const t = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).figma.tag;
    ok('draw: a drawing whose lookup went unanswered records it in what it was drawn from, and what was not found beside it', t.drawnFrom.lookup === 'the library file did not answer' && t.unfound === 'components Chip, swaps star', t); }
  ok('draw: …and draws it again; once answered, kept', go({ redraw: false }) === 1 && go({ redraw: false }) === 0, calls);
  walked = false; go(); fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(spec(40)));
  ok('draw: one stored before the walked drawing was kept is drawn again when the store moved, as before', go({ redraw: false }) === 1, calls);
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

{ const { publishedMoved } = await import('./eval-today.mjs'), now = { L: { id: '2026-12-09 abc' } };
  ok('a drawing recorded by its publish date alone is drawn again for that reason, never as published since', /date alone/.test(publishedMoved({ L: '2026-12-09' }, now)) && /published since/.test(publishedMoved({ L: '2026-12-01' }, now)) && /published since/.test(publishedMoved({ L: '2026-12-09 abd' }, now)) && publishedMoved({ L: '2026-12-09 abc' }, now) === null); }
// draw: a drawing is kept only while each library it takes from is at the publish it was drawn from
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-published-')), lockWas = process.env.TOOLKIT_LOCK_DIR, lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-published-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  for (const [f, component] of [['tag', 'Tag'], ['chip', 'Chip']]) { fs.mkdirSync(path.join(home, 'components', f), { recursive: true }); fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] })); }
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: noTokens(home) } }, S = drawSettings({ libKey: 'L', lib: {} });
  let runs = [], unanswered = null;
  const fake = (args) => {
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) { runs.push(folder); if (unanswered === folder) { unanswered = null; return { ok: false, out: `${folder}: refused\n${UNANSWERED}["an icon"]\n` }; } return { ok: true, out: `${folder}: drawn in 1.0s\n` }; }
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [], ...walkOf(`1:${folder}`) }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const go = (published, o = {}) => { const said = [], log = console.log; console.log = (l) => said.push(String(l)); runs = []; try { draw(where, 'x', 'F', [], { run: fake, settings: S, published, scratch: HOLDS, ...o }); } finally { console.log = log; } return said.join('\n'); };
  const file = path.join(home, 'round-trip', 'taken.json'), taken = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const P = (id, more = {}) => ({ L: { id }, ...more });
  go(P('p1'));
  let said = go(P('p1'));
  ok('draw: keeps a drawing whose library is at the publish it was drawn from, and says which publish it cannot see', !runs.length && /tag: unchanged since/.test(said) && /a publish of variables alone/.test(said), { runs, said });
  said = go(P('p2'));
  ok('draw: …and draws it again once the library was published since, said with both', runs.length === 2 && /published since \(p1, now p2\): .*tag/.test(said) && !/unchanged since|variables alone/.test(said), { runs, said });
  ok('draw: …after which it is kept again', (go(P('p2')), !runs.length), runs);
  said = go({ L: { why: 'no Figma token' } });
  ok('draw: …a version this run could not read draws it again, said why', runs.length === 2 && /unknown \(no Figma token\)/.test(said), { runs, said });
  said = go(P('p2'));
  ok('draw: …and a drawing made then holds none, so it is drawn again, said so', runs.length === 2 && /no published version of library file L was recorded/.test(said), { runs, said });
  said = go(null);
  ok('draw: …a run that read no version at all draws again, said so', runs.length === 2 && /not read in this run/.test(said), { runs, said });
  go(P('p2'));
  { const t = taken(); delete t.figma.tag.published; fs.writeFileSync(file, JSON.stringify(t)); go(P('p2'));
    ok('draw: …a reading from before the version was recorded is drawn again, alone', JSON.stringify(runs) === '["tag"]', runs); }
  go(P('p2', { ICONS: { id: 'i1' } })); go(P('p2', { ICONS: { id: 'i1' } }));
  ok('draw: …with two libraries, each at its publish, kept', !runs.length, runs);
  said = go(P('p2', { ICONS: { id: 'i2' } }));
  ok('draw: …and the second one published alone draws it again', runs.length === 2 && /library file ICONS was published since/.test(said), { runs, said });
  unanswered = 'tag'; go(P('p3')); go(P('p3'));
  ok('draw: …a drawing made on the retry pass records the version too', !runs.length, runs);
  // (kept only on a check that answered it stands: one it was not asked about is no answer, but one this run drew needs none)
  said = go(P('p3'), { scratch: { stands: {}, version: null } });
  ok('draw: a drawing whether it still stands was not asked of is drawn again, said so, never kept on trust', runs.length === 2 && /whether it is still in F was not checked: .*tag/.test(said), { runs, said });
  said = go(P('p3'), { scratch: { stands: {}, version: null }, redrawn: new Set(['tag']) });
  ok('draw: …one this run\'s own first pass drew is kept', JSON.stringify(runs) === '["chip"]', { runs, said });
  said = go(P('p3'), { scratch: { why: 'Figma answered 403' }, redrawn: new Set(['tag']) }); process.exitCode = 0;
  ok('draw: …and a file that could not be read stops the pass the run fell back to too, unless this run drew all it would keep', !runs.length && /stopped, nothing more drawn: 1 drawing\(s\)/.test(said) && (go(P('p3'), { scratch: { why: 'Figma answered 403' }, redrawn: new Set(['tag', 'chip']) }), !runs.length && process.exitCode !== 1), { runs, said });
  // the version is the keep's alone: a stored reading that holds none, or another, is no more stale than before it was recorded
  const stale = () => measure(where, [], { figma: figmaInputs(where, [], S) }).legs.figma.tag.stale;
  { const with_ = stale(), t = taken(); t.figma.tag.published = { L: 'other' }; fs.writeFileSync(file, JSON.stringify(t)); const other = stale(); delete t.figma.tag.published; fs.writeFileSync(file, JSON.stringify(t));
    ok('measure: a reading\'s library version never makes it stale: none, the same or another reads alike', !with_ && !other && !stale() && !('published' in t.figma.tag.drawnFrom), { with_, other, none: stale() }); }
  // the libraries a drawing takes from, as the settings and the store name them, each read once
  { const { publishedNow } = await import('./eval-today.mjs'), tokens = where.paths.tokens, asked = [];
    fs.writeFileSync(tokens, JSON.stringify({ _meta: { sources: { L: {}, ICONS: {} }, unreadKeys: { k1: { status: 200, file: 'OTHER' }, k2: { status: 404 }, k3: { status: 200, file: 'ICONS' } } } }));
    const at = { projectDir: home, paths: { ...where.paths, tokens } }, read = async (f) => { asked.push(f); if (f === 'OTHER') throw new Error('Not found\nmore'); return f === 'L' ? { id: 'p1' } : null; };
    const got = await publishedNow(at, 'x', { settings: S, token: 't', read });
    ok('publishedNow: the settings\' library, each file the store is read from and each its unread keys name, asked once; a failed read is its reason', JSON.stringify(got) === '{"L":{"id":"p1"},"ICONS":{"why":"Figma lists no published component or style in it, and a publish of variables alone would not show"},"OTHER":{"why":"Not found"}}' && JSON.stringify(asked) === '["L","ICONS","OTHER"]', { got, asked });
    // (a library that publishes only variables lists nothing: never the same as last time, its publish unseen)
    const vars = { L: { id: 'p1' }, ICONS: got.ICONS }; go(vars); said = go(vars);
    ok('draw: …a library that lists nothing published is an unknown version, never one that has not moved: drawn again, said why', runs.length === 2 && /library file ICONS is unknown \(Figma lists no published component or style/.test(said), { runs, said });
    asked.length = 0; const none = await publishedNow(at, 'x', { settings: S, token: null, read });
    ok('publishedNow: with no token nothing is asked, and each says so', !asked.length && Object.values(none).every((v) => /no Figma token/.test(v.why)), none); }
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// eval.mjs --draw itself: the published versions are read once for the run and handed to both of its draws, the bridge's and
// the cloud's it falls back to. The run is the real one over a made-up project, with what would reach Figma stood in for:
// the draw (says what it was given), the bridge's probe, the cloud's session and Figma's REST answers
{ const R = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-wired-')), home = path.join(R, 'projects', 'good', 'figma-design-system'), at = path.join(home, 'snapshot', 'components', 'tag'), req = createRequire(import.meta.url);
  const spec = { name: 'Tag', key: 'K-tag', props: {}, variants: [{ name: 'Tag', type: 'COMPONENT', layout: 'VERTICAL', w: 40, h: 20, sizing: 'FIXED/FIXED', children: [] }] };
  fs.mkdirSync(at, { recursive: true });
  fs.writeFileSync(path.join(at, 'figma.json'), JSON.stringify(spec)); fs.writeFileSync(path.join(at, 'contract.json'), JSON.stringify(req('./derive.cjs').derive(req('../snapshot/spec.cjs').compact(spec), ['Tag'], NONE_RECORDED)));
  fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ collections: {}, textStyles: [], effects: [] })); fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { tag: { name: 'Tag', page: 'Tags' } } }));
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `# good\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { GOODLIB: { name: 'good', draw: { scratch: 'GOODSCRATCH' } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'GOODLIB', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  // (a drawing recorded there, so whether it stands is asked; Figma refuses that read)
  fs.mkdirSync(path.join(home, 'round-trip')); fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { into: 'GOODSCRATCH' } } })); fs.writeFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), JSON.stringify({ rows: [], ...walkOf('9:1') }));
  const stand = path.join(R, 'stand.mjs');
  fs.writeFileSync(stand, `import { registerHooks } from 'node:module'; import fs from 'node:fs';
const say = (l) => fs.writeSync(1, l + '\\n'), as = (src) => 'data:text/javascript,' + encodeURIComponent(src);
globalThis.said = say; globalThis.draws = 0;
globalThis.fetch = async (u) => { u = String(u); if (/\\/nodes\\?|plugin_data/.test(u)) return new Response('{}', { status: 403 }); if (/\\?depth=1&/.test(u)) return new Response('{"document":{}}'); say('ASKED ' + u.replace(/^.*\\/v1\\/files\\//, '')); return new Response(JSON.stringify(/\\/versions/.test(u) ? { versions: [{ id: 'v1', created_at: '2026-01-01' }] } : { meta: { components: /GOODSCRATCH/.test(u) ? [] : [{ updated_at: 'p1' }], styles: [] } }), { status: 200 }); };
const stands = {
  './eval-draw.mjs': as("export * from '${new URL('./eval-draw.mjs', import.meta.url)}'; export const draw = (w, l, into, only, o) => { said('DRAW ' + JSON.stringify(o.published || null)); said('SCRATCH ' + JSON.stringify(o.scratch) + ' ' + (o.redrawn instanceof Set)); if (++draws === 2) process.exit(0); return 'cloud'; };"),
  '../figma-audit/probe.mjs': as("export const world = () => ({}); export const probe = async () => [{ check: 'library', ok: true, warn: true, said: 'an import never answered' }];"),
  '../shared/cloud-draw.mjs': as("export const startBroker = async () => ({ port: 1, stop() {}, spent: async () => null }); export const brokered = () => null; export const cloudExec = () => async () => 1; export const productionFile = () => false;"),
};
registerHooks({ resolve: (s, c, next) => (/\\/eval\\.mjs$/.test(c.parentURL || '') && stands[s] ? { url: stands[s], shortCircuit: true } : next(s, c)) });
`);
  const r = spawnSync(process.execPath, ['--import', stand, path.join(path.dirname(fileURLToPath(import.meta.url)), 'eval.mjs'), '--project', 'good', '--draw', 'GOODSCRATCH', 'tag'],
    { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'none'), TOOLKIT_LOCK_DIR: path.join(R, 'lock'), TOOLKIT_BRIDGE_PORT: '1', TOOLKIT_DRAW_ROUTE: '', FIGMA_TOKEN: 't' } });
  const lines = r.stdout.split('\n'), draws = lines.filter((l) => l.startsWith('DRAW ')), asked = lines.filter((l) => /^ASKED GOODLIB\/components/.test(l));
  ok('eval --draw: both of its draws, the bridge\'s and the cloud\'s it falls back to, are given the libraries\' published versions, read once for the run', r.status === 0 && draws.length === 2 && draws[0] === draws[1] && /^DRAW \{"GOODLIB":\{"id":"p1 [0-9a-f]{16}","saves":\{"newest":"v1","named":null\}\}\}$/.test(draws[0]) && asked.length === 1, r.stdout + r.stderr);
  const given = lines.filter((l) => l.startsWith('SCRATCH '));
  ok('eval --draw: the cloud\'s draw is told, as the bridge\'s is, that the file could not be read and what this run drew', given.length === 2 && given[0] === given[1] && /"why":"Figma answered 403.*true$/.test(given[1]), r.stdout + r.stderr);
  fs.rmSync(R, { recursive: true, force: true }); }

// eval.mjs --draw itself, keeping what stands: a drawing is kept only while the file drawn into still holds its set, read once
// per run over REST. The run is the real one, the real draw() in it, over a made-up project; stood in for: to-figma.mjs (its
// answers), the bridge's probe and Figma's REST answers, which the case sets in state.json
{ const R = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-stands-')), home = path.join(R, 'projects', 'good', 'figma-design-system'), req = createRequire(import.meta.url), state = path.join(R, 'state.json');
  const { derive } = req('./derive.cjs'), { compact } = req('../snapshot/spec.cjs');
  const spec = (name) => ({ name, key: `K-${name}`, props: {}, variants: [{ name, type: 'COMPONENT', layout: 'VERTICAL', w: 40, h: 20, sizing: 'FIXED/FIXED', children: [] }] });
  for (const [f, name] of [['chip', 'Chip'], ['tag', 'Tag']]) { const at = path.join(home, 'snapshot', 'components', f); fs.mkdirSync(at, { recursive: true });
    fs.writeFileSync(path.join(at, 'figma.json'), JSON.stringify(spec(name))); fs.writeFileSync(path.join(at, 'contract.json'), JSON.stringify(derive(compact(spec(name)), [name], NONE_RECORDED))); }
  fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ collections: {}, textStyles: [], effects: [] })); fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { tag: { name: 'Tag', page: 'Tags' }, chip: { name: 'Chip', page: 'Tags' } } }));
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `# good\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { GOODLIB: { name: 'good', draw: { scratch: 'GOODSCRATCH' } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'GOODLIB', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  const stand = path.join(R, 'stand.mjs');
  fs.writeFileSync(stand, `import { registerHooks } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { gzipSync } from 'node:zlib';
const say = (l) => fs.writeSync(1, l + '\\n'), as = (src) => 'data:text/javascript,' + encodeURIComponent(src), state = () => JSON.parse(fs.readFileSync(${JSON.stringify(state)}, 'utf8'));
globalThis.fetch = async (u) => { u = String(u); const s = state(), json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  if (/\\/versions/.test(u)) return json({ versions: [{ id: 'v1', created_at: '2026-01-01' }] });
  if (/plugin_data=shared/.test(u)) return s.status ? (say('ASKED ' + u.replace(/^.*\\/v1\\/files\\//, '')), json({}, s.status)) : json({ version: s.version, document: { children: ['chip', 'tag'].map((f) => ({ name: f, sharedPluginData: { 'toolkit.roundtrip': { drawings: JSON.stringify({ by: { [f]: (s.superseded || []).includes('9:' + f) && !globalThis.redrew?.has('9:' + f) ? '8:' + f : '9:' + f }, all: [] }) } } })) } });
  if (/\\?depth=1&/.test(u)) { say('TARGET ' + u); return json({ document: {} }); }
  if (!/\\/nodes\\?/.test(u)) return json({ meta: { components: /GOODSCRATCH/.test(u) ? [] : [{ updated_at: 'p1' }], styles: [] } });
  say('ASKED ' + u.replace(/^.*\\/v1\\/files\\//, ''));
  if (s.status) return json({}, s.status);
  return json({ version: s.version, nodes: Object.fromEntries(new URL(u).searchParams.get('ids').split(',').filter((id) => id !== s.omits).map((id) => [id, (s.gone || []).includes(id) && !globalThis.redrew?.has(id) ? null : { document: { id, type: 'COMPONENT_SET', children: (s.moved || []).includes(id) && !globalThis.redrew?.has(id) ? [] : [{ id: id + '/v' }] } }])) }); };
globalThis.toFigma = (args) => { const at = (k) => args[args.indexOf(k) + 1], f = at('--folder');
  if (args.includes('--lookup')) { fs.writeFileSync(at('--lookup'), '{}'); return { ok: true, out: 'keys looked up once\\n' }; }
  if (args.includes('--run')) { say('DREW ' + f); say('PASSED ON ' + process.env.TOOLKIT_TARGET_READ); (globalThis.redrew ||= new Set()).add('9:' + f); return { ok: true, out: 'drawn set 9:' + f + '\\n' }; }
  fs.writeFileSync(path.join(${JSON.stringify(path.join(home, 'round-trip'))}, f + '.roundtrip.json'), JSON.stringify({ rows: [], combinations: 1, geometry: [], walked: gzipSync(JSON.stringify({ id: '9:' + f, variants: [{ id: '9:' + f + '/v' }] })).toString('base64') }));
  return { ok: true, out: f + " as drawn, against the library's own: the same\\n" }; };
const stands = {
  './eval-draw.mjs': as("export * from '${new URL('./eval-draw.mjs', import.meta.url)}'; import { draw as real } from '${new URL('./eval-draw.mjs', import.meta.url)}'; export const draw = (w, l, into, only, o) => real(w, l, into, only, { ...o, run: toFigma });"),
  '../figma-audit/probe.mjs': as("export const world = () => ({}); export const probe = async () => [{ check: 'library', ok: true, said: 'fine' }];"),
};
registerHooks({ resolve: (s, c, next) => (/\\/eval\\.mjs$/.test(c.parentURL || '') && stands[s] ? { url: stands[s], shortCircuit: true } : next(s, c)) });
`);
  const go = (s, ...more) => { fs.writeFileSync(state, JSON.stringify(s));
    const r = spawnSync(process.execPath, ['--import', stand, path.join(path.dirname(fileURLToPath(import.meta.url)), 'eval.mjs'), '--project', 'good', '--draw', 'GOODSCRATCH', ...more],
      { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'none'), TOOLKIT_LOCK_DIR: path.join(R, 'lock'), TOOLKIT_BRIDGE_PORT: '1', TOOLKIT_DRAW_ROUTE: '', FIGMA_TOKEN: 't' } });
    const lines = r.stdout.split('\n'); return { rc: r.status, drew: lines.filter((l) => l.startsWith('DREW ')).map((l) => l.slice(5)).join(), asked: lines.filter((l) => l.startsWith('ASKED ')), out: r.stdout + r.stderr }; };
  const ledger = () => { try { return fs.readFileSync(path.join(home, 'round-trip', 'rounds.jsonl'), 'utf8').trim().split('\n').length; } catch { return 0; } };
  let r = go({ version: 'v1' });
  ok('eval --draw: a first run draws each, and asks the file only for what it drew, to note its version', r.rc === 0 && r.drew === 'chip,tag' && r.asked.length === 1 && /^2 drawn, no drawing of it recorded: chip, tag$/m.test(r.out) && /^this run: 2 drawn, 0 kept, 0 not drawn$/m.test(r.out), r.out);
  ok('eval --draw: the file drawn into is read once for the run, and nothing of it handed on by the environment', r.out.match(/^TARGET /gm)?.length === 1 && r.out.match(/^PASSED ON undefined$/gm)?.length === 2, r.out);
  r = go({ version: 'v1' });
  ok('eval --draw: drawings the file still holds are kept, the file asked once for all of them, nothing said of its version', r.rc === 0 && r.drew === '' && JSON.stringify(r.asked) === '["ASKED GOODSCRATCH/nodes?ids=9%3Achip,9%3Atag&depth=1"]' && !/was changed since/.test(r.out) && /^this run: 0 drawn, 2 kept, 0 not drawn$/m.test(r.out), r.out);
  r = go({ version: 'v2' });
  ok('eval --draw: the file at another version than after the last draw is said once, claiming no more than that hand edits are not checked', r.drew === '' && r.out.match(/was changed since/g)?.length === 1 && /\(v1, now v2\): hand edits to the kept drawings are not checked/.test(r.out), r.out);
  r = go({ version: 'v2', status: 403 });
  { const lines = ledger(); r = go({ version: 'v2', status: 403 });
    ok('eval --draw: a file that cannot be read keeps nothing on trust: the run stops with why, nothing drawn, no round recorded', r.rc === 1 && r.drew === '' && /stopped, nothing drawn: 2 drawing\(s\) would be kept.*Figma answered 403/.test(r.out) && !/unchanged since/.test(r.out) && ledger() === lines, r.out); }
  r = go({ version: 'v2', omits: '9:tag' });
  ok('eval --draw: …nor does an answer that leaves a drawing out, neither there nor gone', r.rc === 1 && r.drew === '' && /leaves out 9:tag/.test(r.out), r.out);
  r = go({ version: 'v3', gone: ['9:tag'] }, 'tag');
  ok('eval --draw: a drawing deleted from the file is drawn again, said why, and its version noted once it stands', r.rc === 0 && r.drew === 'tag' && r.asked.length === 2 && /drawn again, deleted from the scratch file: tag/.test(r.out) && !/tag: unchanged since/.test(r.out), r.out);
  r = go({ version: 'v3', moved: ['9:tag'] }, 'tag');
  ok('eval --draw: a set one of whose variants was deleted or moved out by hand is drawn again, said why', r.rc === 0 && r.drew === 'tag' && /drawn again, its variants in the scratch file are not those drawn: tag/.test(r.out), r.out);
  r = go({ version: 'v3', superseded: ['9:tag'] }, 'tag');
  ok('eval --draw: a set still in the file that its page no longer records as current, a redraw stopped before its reading was kept, is drawn again', r.rc === 0 && r.drew === 'tag' && /drawn again, no longer the drawing its page in the scratch file records: tag/.test(r.out), r.out);
  r = go({ version: 'v3', status: 403 }, '--redraw');
  ok('eval --draw: --redraw draws every one again, the file unread before it', r.rc === 0 && r.drew === 'chip,tag' && /^2 drawn again, --redraw: chip, tag$/m.test(r.out) && r.asked.length === 1, r.out);
  r = go({ version: 'v3' }, '--keep-unchanged');
  ok('eval --draw: --keep-unchanged is gone, refused as any flag not taken, nothing drawn', r.rc !== 0 && r.drew === '' && /--keep-unchanged/.test(r.out), r.out);
  r = go({ version: 'v3' }, '--screens', '--redraw');
  ok('eval --draw: --redraw is refused with --screens, which keeps none', r.rc === 2 && r.asked.length === 0 && /--redraw is a component draw's/.test(r.out), r.out);
  fs.rmSync(R, { recursive: true, force: true }); }

// noteScratch, scratchNow and the REST read under them (rest-read.mjs nodesStand)
{ const { noteScratch, scratchNow } = await import('./eval-today.mjs'), { nodesStand } = await import('./rest-read.mjs');
  const asked = [], sets = Array.from({ length: 45 }, (_, i) => ({ id: `1:${i}`, variants: [`2:${i}`, `3:${i}`] })), RECORD = { 'toolkit.roundtrip': { drawings: JSON.stringify({ by: Object.fromEntries(sets.filter((x) => x.id !== '1:9').map((x) => [`S${x.id}`, x.id])), all: ['kept:1:9'] }) } };
  const doc = (id) => { const i = id.split(':')[1]; return id === '1:7' ? null : { document: { id, type: 'COMPONENT_SET', children: [`2:${i}`, ...(id === '1:8' ? [] : [`3:${i}`]), ...(id === '1:10' ? ['4:1'] : [])].map((v) => ({ id: v })) } }; };
  const fetch = async (u) => { u = String(u); if (/plugin_data=shared/.test(u)) return new Response(JSON.stringify({ version: 'v', document: { children: [{ name: 'P' }, { name: 'Q', sharedPluginData: RECORD }] } })); const ids = new URL(u).searchParams.get('ids').split(','); asked.push(ids.length); return new Response(JSON.stringify({ version: 'v', nodes: Object.fromEntries(ids.map((id) => [id, doc(id)])) })); };
  const got = await nodesStand({ fileKey: 'F', token: 't', sets, fetch });
  ok('nodesStand: asked twenty at a time; a set stands only as its page\'s current drawing, there, with the variants drawn and no other', JSON.stringify(asked) === '[20,20,4]' && got.version === 'v' && JSON.stringify(Object.entries(got.stands).filter(([, v]) => v !== true)) === JSON.stringify([['1:9', 'no longer the drawing its page in the scratch file records'], ['1:7', 'deleted from the scratch file'], ['1:8', 'its variants in the scratch file are not those drawn'], ['1:10', 'its variants in the scratch file are not those drawn']]), { asked, got });
  const one = await nodesStand({ fileKey: 'F', token: 't', sets: [{ id: '1:1', variants: ['1:1'] }], fetch: async (u) => new Response(JSON.stringify(/plugin_data/.test(String(u)) ? { document: { children: [{ sharedPluginData: RECORD }] } } : { nodes: { '1:1': { document: { id: '1:1', type: 'COMPONENT', children: [{ id: '5:5' }] } } } })) });
  ok('nodesStand: a component alone is its own one variant, its layers never taken for variants', one.stands['1:1'] === true, one);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-noted-')), lockWas = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = path.join(home, 'lock');
  const where = { projectDir: home }; fs.mkdirSync(path.join(home, 'round-trip'));
  fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify({ figma: { tag: { into: 'F' }, chip: { into: 'G' }, old: { into: 'F' } } }));
  for (const [f, w] of [['tag', walkOf('1:1')], ['chip', walkOf('1:2')], ['old', {}]]) fs.writeFileSync(path.join(home, 'round-trip', `${f}.roundtrip.json`), JSON.stringify({ rows: [], ...w }));
  const ids = []; await scratchNow(where, 'F', [], { token: 't', read: async (o) => { ids.push(...o.sets.map((x) => `${x.id} ${x.variants}`)); return HOLDS; } });
  ok('scratchNow: asks for the sets recorded in this file alone, one with no stored walk not asked', ids.join() === '1:1 1:1/v', ids);
  const answers = [{ stands: { '1:1': 'deleted from the scratch file' }, version: 'v8' }, { stands: { '1:1': true }, version: 'v9' }], opt = { token: 't', sleep: async () => {}, read: async () => answers.shift() };
  ok('noteScratch: the version is noted once the saved copy holds what was drawn, not before', await noteScratch(where, 'F', ['tag'], opt) === null && readTimes(home).files.F.version === 'v9', readTimes(home));
  ok('noteScratch: a copy that never holds it, or cannot be read, notes nothing and says why', /did not hold every drawing/.test(await noteScratch(where, 'F', ['tag'], { ...opt, within: 0, read: async () => ({ stands: { '1:1': 'deleted from the scratch file' }, version: 'v10' }) })) && await noteScratch(where, 'F', ['tag'], { ...opt, read: async () => ({ why: 'Figma answered 500' }) }) === 'Figma answered 500' && readTimes(home).files.F.version === 'v9');
  if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// the Figma leg is accepted, diffed and checked as every other leg is
{ const legsNow = { figma: { a: { rows: [{ at: 'x' }], combinations: 1 }, b: { rows: [], combinations: 1 } }, self: { a: { rows: [], combinations: 1 } } };
  const acc = merged({ self: { z: 1 } }, counts(legsNow), ['a', 'b']);
  ok('--accept keeps the Figma leg\'s counts beside the others', acc.figma.a === 1 && acc.figma.b === 0 && acc.self.z === 1);
  ok('--check: a Figma count that rose against its accepted one is said', worse({ figma: { a: 3, b: 0 } }, acc).some((w) => /figma a: 1 → 3/.test(w)));
  ok('--diff: the Figma leg\'s moves are listed', diff({ figma: { a: 3, b: 0 } }, acc).some((l) => /^figma: 1 → 3/.test(l))); }

// draw: a component hidden from publishing by a folder of its name (`.Building Blocks/…`), not only its own first
// character, is drawn before the components that place it (layers.mjs hiddenFromPublishing)
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-hidden-'));
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-hidden-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  for (const [f, name] of [['a-card', 'Card'], ['b-part', 'Cards/.Building Blocks/Part'], ['c-dot', '_Dot']]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true });
    fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
  }
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const order = [];
  const fake = (args) => {
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 3 component(s) in 1.0s\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) { order.push(folder); return { ok: true, out: `${folder}: 1 variants into F; keys looked up: 0 variable(s), 0 style(s), 0 icon(s) in 0.1s; drawn in 1.0s\n` }; }
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [] }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const log = console.log; console.log = () => {};
  try { draw(where, 'x', 'F', [], { run: fake, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
  ok('draw: a component in a hidden folder, like one of a hidden name, is drawn before the components that place it', order.indexOf('b-part') < order.indexOf('a-card') && order.indexOf('c-dot') < order.indexOf('a-card'), order);
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// draw: a run of some components (--panel, --held-out) draws first the hidden ones they place, transitively, and no other:
// a hidden component is placed from its own drawing in the scratch file (to-figma localOf), and a panel run that drew
// none placed a 24 px frame where a library's _Label stood (2026-12-11)
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-placed-hidden-'));
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-placed-hidden-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  const inst = (component) => ({ root: { kind: 'container' }, part: { kind: 'instance', parent: 'root', component } });
  for (const [f, name, anatomy] of [['a-card', 'Card', { ...inst('_Dot'), more: { kind: 'instance', parent: 'root', component: 'Other' } }], ['b-part', '_Part', { root: { kind: 'container' } }], ['c-dot', '_Dot', inst('_Pip')], ['d-pip', '_Pip', { root: { kind: 'container' } }], ['e-other', 'Other', inst('_Part')]]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true });
    fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: name, props: {}, anatomy, variants: [] }));
  }
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const order = [];
  const fake = (args) => {
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 1 component(s) in 1.0s\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) { order.push(folder); return { ok: true, out: `${folder}: 1 variants into F; keys looked up: 0 variable(s), 0 style(s), 0 icon(s) in 0.1s; drawn in 1.0s\n` }; }
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [] }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const log = console.log; console.log = () => {};
  try { draw(where, 'x', 'F', ['a-card'], { run: fake, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
  ok('draw: a run of some components draws first the hidden ones they place, transitively, each after those it places, and no other (none through a published one, placed from the library with its insides)', order.join() === 'd-pip,c-dot,a-card', order);
  // (review: the retry pass of what went unanswered adds none again)
  order.length = 0; console.log = () => {};
  try { draw(where, 'x', 'F', ['a-card'], { run: fake, retry: false, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
  ok('…not on the retry pass, which draws only what went unanswered', order.join() === 'a-card', order);
  order.length = 0; console.log = () => {};
  try { draw(where, 'x', 'F', ['a-card'], { run: fake, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
  ok('…and one added is drawn again where its reading kept no walked drawing to look for in the file, as one asked for is', order.includes('c-dot') && order.includes('d-pip'), order);
  // (report a8508840: a scoped run names the parts it adds, in the log)
  { const lines = []; order.length = 0; console.log = (l) => lines.push(String(l));
    try { draw(where, 'x', 'F', ['a-card'], { run: fake, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
    ok('…and the parts it adds are said in the log, by folder', lines.some((l) => /^added to the run, before what places them: (c-dot, d-pip|d-pip, c-dot), the private part/.test(l)), lines); }
  // (report a8508840: a private part whose drawing went unanswered is drawn again after the rest, and the component that
  // places it after it, never before it from an unstamped drawing; unanswered again, the component is not drawn at all)
  { const silentDot = (n) => { let left = n; return (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'c-dot' && left-- > 0 ? (order.push('c-dot'), { ok: false, out: 'refused: an import went unanswered\nunanswered: ["Spacing/24 (no answer)"]\n' }) : fake(args)); };
    const lines = []; order.length = 0; console.log = (l) => lines.push(String(l));
    try { draw(where, 'x', 'F', ['a-card'], { run: silentDot(1), settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
    ok('draw: a component placing a private part whose drawing went unanswered is drawn after that part\'s retry, never before it', order.join() === 'd-pip,c-dot,c-dot,a-card' && lines.some((l) => /^a-card: drawn after the rest, after c-dot/.test(l)), { order, lines });
    order.length = 0; lines.length = 0; console.log = (l) => lines.push(String(l));
    const was = process.exitCode;
    try { draw(where, 'x', 'F', ['a-card'], { run: silentDot(2), settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
    ok('…and, the part unanswered again, the component is not drawn (a stand-in where the part stood), said', order.join() === 'd-pip,c-dot,c-dot' && lines.some((l) => /^a-card: not drawn: c-dot, which it places, went unanswered again/.test(l)), { order, lines });
    process.exitCode = was;
    // (report 5977a55f, review: the probe passed the bridge with a warning; a drawing's import unanswered on its retry too
    // stops the bridge's run and hands it to the cloud where the cloud reaches the file, as chooseRoute did before the
    // probe passed it; where it cannot, the bridge goes on and says why the cloud was not tried, once)
    order.length = 0; lines.length = 0; console.log = (l) => lines.push(String(l));
    let fell;
    try { fell = draw(where, 'x', 'F', ['a-card'], { run: silentDot(1), settings: drawSettings({ libKey: 'L', lib: {} }), fallBack: { cloud: true } }); } finally { console.log = log; }
    ok('draw: an import unanswered on its retry too, the cloud reaching the file, stops the bridge and falls to the cloud', fell === 'cloud' && order.join() === 'd-pip,c-dot' && lines.some((l) => /^c-dot: an import went unanswered on its retry too.*drawn through Figma's cloud/.test(l)), { fell, order, lines });
    order.length = 0; lines.length = 0; console.log = (l) => lines.push(String(l));
    try { fell = draw(where, 'x', 'F', ['a-card'], { run: silentDot(2), settings: drawSettings({ libKey: 'L', lib: {} }), fallBack: { why: 'no token' } }); } finally { console.log = log; }
    ok('…and, the cloud unable to, the bridge goes on, saying "cloud not tried" and why, once', fell === undefined && order.join() === 'd-pip,c-dot,c-dot' && lines.filter((l) => /cloud not tried: no token/.test(l)).length === 1, { fell, order, lines });
    process.exitCode = was; }
  { const asked = [];
    const reach = await cloudFallBack({ env: {}, token: 't', trial: async () => { asked.push('trial'); } });
    ok('cloudFallBack: the cloud whose first call answers can take the run', reach.cloud === true && asked.length === 1, reach);
    const down = await cloudFallBack({ env: {}, token: 't', trial: async () => { throw new Error('file not found\nmore'); } });
    ok('…one whose first call fails cannot, said why', !down.cloud && /first call in the file failed \(file not found\)/.test(down.why), down);
    const bare = await cloudFallBack({ env: {}, token: null, trial: async () => { asked.push('untokened'); } });
    ok('…nor with no Figma token, never tried', !bare.cloud && /no Figma token/.test(bare.why) && !asked.includes('untokened'), bare);
    const named = await cloudFallBack({ env: { TOOLKIT_DRAW_ROUTE: 'bridge' }, token: 't', trial: async () => { asked.push('named'); } });
    ok('…nor with the bridge asked for by name (chooseRoute\'s rule), never tried', !named.cloud && /asked for by name/.test(named.why) && !asked.includes('named'), named); }
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// draw: a drawing that cannot be measured where it was drawn (a font Figma's cloud lacks) keeps its reason as its
// reading, is never read back, and is no failure of the run's
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-unmeasured-'));
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-unmeasured-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  for (const [f, name] of [['a-tag', 'Tag'], ['b-chip', 'Chip'], ['c-pill', 'Pill'], ['d-dot', 'Dot']]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true });
    fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
  }
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const verified = [];
  const fake = (args) => {
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 4 component(s) in 1.0s\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) return folder === 'd-dot' ? { ok: true, out: `${folder}: 1 variants into F; keys looked up: 0 variable(s), 0 style(s), 0 icon(s) in 0.1s; drawn in 1.0s\n` } : { ok: false, out: 'unmeasured: font not in the cloud: Inter Display Semi Bold; upload it to the Figma account\n' };
    verified.push(folder);
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [] }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const said = [], log = console.log; console.log = (l) => said.push(String(l));
  const rc = process.exitCode;
  try { draw(where, 'x', 'F', [], { run: fake, settings: drawSettings({ libKey: 'L', lib: {} }) }); } finally { console.log = log; }
  const back = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'a-tag.roundtrip.json'), 'utf8'));
  ok('draw: a component drawn where a font is missing keeps that reason as its reading, unread back, and three in a row stop nothing',
    back.unmeasured === 'font not in the cloud: Inter Display Semi Bold; upload it to the Figma account' && !back.rows && JSON.stringify(verified) === '["d-dot"]' && said.includes('a-tag: not measured: font not in the cloud: Inter Display Semi Bold; upload it to the Figma account') && process.exitCode === rc, { back, verified, said });
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true }); }

// draw: a run stopped partway keeps each reading it finished, a re-run draws only the rest, and a kill during a write
// leaves the old file whole (2026-12-04: a 40-minute run stopped at 45 of 63 and 62 readings stayed stale)
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-keep-'));
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-keep-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  for (const [f, name] of [['aa', 'Aa'], ['bb', 'Bb'], ['cc', 'Cc']]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true });
    fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
  }
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: noTokens(home) } };
  const calls = [], runs = () => calls.filter((a) => a.includes('--run')).map((a) => a[a.indexOf('--folder') + 1]);
  let boom = 'cc';
  const fake = (args) => {
    calls.push(args);
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 3 component(s) in 1.0s\n' }; }
    if (args.includes('--run')) { if (folder === boom) throw new Error('killed'); return { ok: true, out: `${folder}: drawn in 1.0s\n` }; }
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [], ...walkOf(`1:${folder}`) }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const S = drawSettings({ libKey: 'L', lib: {} });
  const go = (o = {}) => { const log = console.log; console.log = () => {}; try { calls.length = 0; draw(where, 'x', 'F', [], { run: fake, settings: S, published: { L: { id: 'p1' } }, scratch: HOLDS, ...o }); } finally { console.log = log; } };
  const reading = (f) => path.join(home, 'round-trip', `${f}.roundtrip.json`);
  let threw = null; try { go(); } catch (e) { threw = e; }
  const t = JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).figma || {};
  ok('draw: a run stopped at the third component keeps the first two readings, each noted in taken.json', threw && fs.existsSync(reading('aa')) && fs.existsSync(reading('bb')) && !fs.existsSync(reading('cc')) && t.aa && t.bb && !t.cc, { threw: String(threw), t: Object.keys(t) });
  { // a throw mid-drawing leaves that component's last reading whole
    fs.writeFileSync(reading('cc'), '{"old":1}\n'); boom = 'cc'; let again = null; try { go({ redraw: true }); } catch (e) { again = e; }
    ok('draw: a throw while a component is drawn puts its last reading back', again && fs.readFileSync(reading('cc'), 'utf8') === '{"old":1}\n'); fs.rmSync(reading('cc')); }
  boom = null; go();
  ok('draw: a re-run draws only the component the stopped run did not finish', JSON.stringify(runs()) === '["cc"]', runs());
  // a write interrupted between the temp file and the rename leaves the old reading whole
  const before = fs.readFileSync(reading('aa'), 'utf8');
  const rename = fs.renameSync; let killed = false;
  fs.renameSync = (a, b) => { if (String(b).endsWith('aa.roundtrip.json')) { killed = true; throw new Error('killed mid-write'); } return rename(a, b); };
  try { writeKept(reading('aa'), JSON.stringify({ rows: [{ at: 'x' }], combinations: 9 }) + '\n'); } catch { /* the kill */ } finally { fs.renameSync = rename; }
  ok('writeKept: a kill during a write leaves the old reading whole and parseable', killed && fs.readFileSync(reading('aa'), 'utf8') === before && JSON.parse(before).combinations === 1);
  { // to-figma's own reading write (its --verify path calls writeReading, never writeFileSync on the reading)
    const rt = path.join(home, 'round-trip', 'dd.roundtrip.json'); fs.writeFileSync(rt, '{"old":1}\n');
    fs.renameSync = (a, b) => { if (String(b).endsWith('dd.roundtrip.json')) throw new Error('killed mid-write'); return rename(a, b); };
    try { writeReading(rt, '{"new":2}\n'); } catch { /* the kill */ } finally { fs.renameSync = rename; }
    ok('to-figma --verify: a kill while the reading is written leaves the old one whole', fs.readFileSync(rt, 'utf8') === '{"old":1}\n');
    ok('to-figma: the reading is written only through writeReading', /writeReading\(rtOut, body\)/.test(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'to-figma.mjs'), 'utf8')));
    fs.rmSync(rt); }
  ok('writeKept: a killed write leaves no .tmp behind', !fs.readdirSync(path.join(home, 'round-trip')).some((f) => f.endsWith('.tmp')), fs.readdirSync(path.join(home, 'round-trip')));
  { // a .tmp a SIGKILL left in the round-trip folder is swept as a draw starts
    const stray = path.join(home, 'round-trip', 'aa.roundtrip.json.99999.tmp'); fs.writeFileSync(stray, '{"half');
    go({ redraw: false });
    ok('draw: a *.tmp left by a killed write is swept as a draw starts', !fs.existsSync(stray)); }
  { // a plain failure draws nothing, so its reading stays (report d4c0f1e1), and a later throw in the retry pass leaves it so
    fs.mkdirSync(path.join(home, 'components', 'ee'), { recursive: true }); fs.mkdirSync(path.join(home, 'components', 'ff'), { recursive: true });
    for (const [f, n] of [['ee', 'Ee'], ['ff', 'Ff']]) fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: n, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
    fs.writeFileSync(reading('ff'), '{"old":1}\n');
    const was = fake, seen = {};
    const run = (args) => { const f = args[args.indexOf('--folder') + 1]; if (args.includes('--run') && f === 'ff') return { ok: false, out: 'ff: not drawn\n' }; if (args.includes('--run') && f === 'ee') { if (seen.ee) throw new Error('killed in the retry'); seen.ee = 1; return { ok: false, out: `ee: refused\n${UNANSWERED}["an icon"]\n` }; } return was(args); };
    let again = null; try { go({ redraw: true, run }); } catch (e) { again = e; }
    const tf = (JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8')).figma || {}).ff;
    ok('draw: a plain failure keeps its last reading, marked kept, and a throw in the retry pass leaves it as it was', again && /retry/.test(again.message) && fs.existsSync(reading('ff')) && fs.readFileSync(reading('ff'), 'utf8') === '{"old":1}\n', { again: String(again), there: fs.existsSync(reading('ff')), tf }); }
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true });
}

// draw: the Figma leg's runner, to-figma faked: its keys looked up once for the run, each step timed, an unchanged
// drawing kept
{
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-'));
  // (the machine's measuring state, where times.json goes, in a folder of its own: TOOLKIT_LOCK_DIR, for tests)
  const lockWas = process.env.TOOLKIT_LOCK_DIR; const lockTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-draw-lock-')); process.env.TOOLKIT_LOCK_DIR = lockTmp;
  for (const [f, name] of [['tag', 'Tag'], ['chip', 'Chip']]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true });
    fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
  }
  const where = { projectDir: home, paths: { components: path.join(home, 'components'), tokens: noTokens(home) } };
  let walks = true;
  const calls = [], runs = () => calls.filter((a) => a.includes('--run')).map((a) => a[a.indexOf('--folder') + 1]);
  const fake = (args) => {
    calls.push(args);
    const folder = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once for 2 component(s) in 4.5s\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) return { ok: true, out: `${folder}: 1 variants into F, laid out row, props ; every value bound; keys looked up: 0 variable(s), 0 style(s), 0 icon(s) in 0.1s (once for the run); drawn in 3.2s\n` };
    fs.writeFileSync(path.join(home, 'round-trip', `${folder}.roundtrip.json`), JSON.stringify({ rows: [], combinations: 1, geometry: [], ...(walks && walkOf(`1:${folder}`)) }));
    return { ok: true, out: `${folder} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n${folder} timed: readback 2.5s, geometry 0.3s\n` };
  };
  const quiet = (f) => { const said = [], log = console.log; console.log = (l) => said.push(String(l)); try { f(); } finally { console.log = log; } return said; };
  const taken = () => JSON.parse(fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8'));
  const retake = (f) => { const t = taken(); f(t); fs.writeFileSync(path.join(home, 'round-trip', 'taken.json'), JSON.stringify(t)); };
  const S = drawSettings({ libKey: 'L', lib: {} });
  const go = (o = {}) => quiet(() => { calls.length = 0; draw(where, 'x', o.into || 'F', [], { run: fake, settings: S, redraw: true, published: { L: { id: 'p1' } }, scratch: HOLDS, ...o }); });
  let said = go();
  ok('draw: the keys are looked up once for every component, and each drawing is given them', calls.filter((a) => a.includes('--lookup')).length === 1 && runs().length === 2 && calls.filter((a) => a.includes('--run')).every((a) => a.includes('--looked')), calls);
  { const l = calls.find((a) => a.includes('--lookup')); ok('draw: the run\'s lookup is told the file drawn into, so a library that is not it is read over REST, never opened (libraryLookup)', l[l.indexOf('--into') + 1] === 'F', l); }
  ok('draw: to-figma\'s own timing line is kept in the log, beside each step\'s time', said.some((l) => /keys looked up: .* drawn in 3\.2s/.test(l)) && said.includes('tag: lookup 0.1s, draw 3.2s, readback 2.5s, geometry 0.3s') && said.includes('keys looked up once for 2 component(s) in 4.5s'), said);
  const first = taken().figma.tag, clock = readTimes(home).figma.tag;
  ok('draw: each step\'s time and when it was drawn are in times.json, the run\'s one lookup too; taken.json says into which file, and holds no clock',
    JSON.stringify(clock.times) === '{"lookup":0.1,"draw":3.2,"readback":2.5,"geometry":0.3,"runLookup":4.5}' && /^\d{4}-\d\d-\d\dT/.test(clock.at) && first.into === 'F' && !('at' in first) && !('times' in first), { first, clock });
  { const was = fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8'); go();
    ok('draw: a second drawing of the same inputs leaves taken.json as it was; only times.json moves', fs.readFileSync(path.join(home, 'round-trip', 'taken.json'), 'utf8') === was); }
  ok('draw: times.json is the machine\'s, never in the project\'s folder', !fs.readdirSync(path.join(home, 'round-trip')).some((f) => /times/.test(f)) && fs.readdirSync(path.join(process.env.TOOLKIT_LOCK_DIR, 'round-trip-times')).length === 1);
  said = go();
  ok('draw: --redraw draws every component again, said why', runs().length === 2 && said.includes('2 drawn again, --redraw: tag, chip'.replace('tag, chip', runs().join(', '))), said);
  said = go({ redraw: undefined });
  const at = readTimes(home).figma.tag.at;
  ok('draw: with nothing asked, a component is kept whose contract and inputs are its last drawing\'s, said with when', !calls.length && said.includes(`tag: unchanged since ${at}`) && said.some((l) => /^2 kept: /.test(l)), { calls, said });
  said = go({ redraw: false, into: 'G' });
  ok('draw: a drawing into another file is drawn again', runs().length === 2 && said.some((l) => /^2 drawn again, last drawn into another file \(F\): /.test(l)), said);
  go();
  said = go({ redraw: false, settings: drawSettings({ libKey: 'L', lib: { tokens: { axisOrder: ['Size'] } } }) });
  ok('draw: one drawn under other project settings (its axis order) is drawn again', runs().length === 2 && said.some((l) => /^2 drawn again, what it would draw changed since: /.test(l)), said);
  walks = false; go();
  for (const [lib, what] of [[{ draw: { iconContainer: 'Icons' } }, 'icon container'], [{ code: { parity: { tiers: ['dark'] } } }, 'mode'], [{ tokens: { sizeAxis: 'Size' } }, 'size axis']]) {
    const m = measure(where, [], { figma: figmaInputs(where, [], drawSettings({ libKey: 'L', lib })) });
    ok(`measure: a Figma reading drawn under another ${what} is stale, said why`, /the project's drawing settings changed since/.test(m.legs.figma.tag.stale || ''), m.legs.figma.tag);
  }
  { // the state axis and pointer states each component's read-back is derived under: its own library's (deriveOptionsFor)
    const of = (axis) => (f) => (f === 'chip' ? { stateAxis: axis, pointerStates: ['Hover'], mains: { big: 1 } } : {});
    const a = figmaInputs(where, [], S, of('State')), b = figmaInputs(where, [], S, of('Interaction'));
    ok('figmaInputs: a component\'s read-back settings, from its own library, move its key and no other\'s', a.chip.settings !== b.chip.settings && a.tag.settings === b.tag.settings
      && a.chip.settings === figmaInputs(where, [], S, (f) => ({ ...of('State')(f), mains: { other: 2 } })).chip.settings); }
  ok('measure: and one under the same settings is not',!measure(where, [], { figma: figmaInputs(where, [], S) }).legs.figma.tag.stale);
  ok('measure: nor under another library file', /drawing settings/.test(measure(where, [], { figma: figmaInputs(where, [], drawSettings({ libKey: 'M', lib: {} })) }).legs.figma.tag.stale || ''));
  walks = true; go();
  retake((t) => { t.figma.chip.kept = true; });
  said = go({ redraw: false });
  ok('draw: a reading kept from an unanswered drawing is drawn again; the rest are not', JSON.stringify(runs()) === '["chip"]' && said.some((l) => /^1 drawn again, its last drawing was not finished or not read back: chip$/.test(l)) && said.some((l) => /^1 kept: /.test(l)), said);
  fs.writeFileSync(path.join(home, 'components', 'tag', 'contract.json'), JSON.stringify({ contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, c: { kind: 'instance', component: 'Chip', parent: 'root' } }, variants: [] }));
  said = go({ redraw: false });
  ok('draw: a changed contract is drawn again', JSON.stringify(runs()) === '["tag"]' && said.includes('1 drawn again, its contract changed since: tag'), said);
  retake((t) => { t.figma.chip.kept = true; });
  go({ redraw: false });
  ok('draw: one that places a component drawn again in this run is drawn again too', JSON.stringify(runs().sort()) === '["chip","tag"]', calls);
  // the one placing sorts before the one it places: decided before any is drawn, whatever the order
  for (const [f, c] of [['apple', { contract: 1, component: 'Apple', props: {}, anatomy: { root: { kind: 'container' }, z: { kind: 'instance', component: 'Zebra', parent: 'root' } }, variants: [] }], ['zebra', { contract: 1, component: 'Zebra', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }]]) {
    fs.mkdirSync(path.join(home, 'components', f), { recursive: true }); fs.writeFileSync(path.join(home, 'components', f, 'contract.json'), JSON.stringify(c));
  }
  go();
  retake((t) => { t.figma.zebra.kept = true; });
  said = go({ redraw: false });
  ok('draw: one placing a component drawn again is drawn again though it comes first', JSON.stringify(runs().sort()) === '["apple","zebra"]' && said.includes('1 drawn again, it places zebra, drawn in this run: apple'), said);
  { // the drawn set's id, said by --run (`drawn set <id>`), is handed to --verify as --drew, for it to wait for in Figma's saved copy
    const named = (args) => { const r = fake(args); return args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? { ...r, out: `${r.out}drawn set 9:41\n` } : r; };
    retake((t) => { t.figma.tag.kept = true; });
    go({ redraw: false, run: named });
    const verify = (f) => calls.find((a) => a.includes('--verify') && a[a.indexOf('--folder') + 1] === f);
    ok('draw: the set id --run printed is passed to --verify as --drew', verify('tag') && verify('tag')[verify('tag').indexOf('--drew') + 1] === '9:41', calls);
    retake((t) => { t.figma.tag.kept = true; });
    go({ redraw: false });
    ok('…and a run that printed none passes no --drew (control)', verify('tag') && !verify('tag').includes('--drew'), calls);
  }
  walks = false; go(); // (the readings below are measured, and a set of an id alone is no spec to derive)
  { // a drawing to-figma refused for an import left unanswered (it exits 1): its last reading kept, drawn once more, never a failure counted
    const before = fs.readFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), 'utf8');
    const silent = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: 'refused: an import went unanswered, so the drawing was removed rather than kept with it unbound: Space/150 (no answer)\nunanswered: ["Space/150 (no answer)"]\n' }) : fake(args));
    said = go({ run: silent });
    ok('draw: a drawing refused for an unanswered import keeps its last reading, marked kept, and is drawn again after the rest',
      said.some((l) => /^tag: an import went unanswered, its last reading kept; drawn again/.test(l)) && runs().filter((f) => f === 'tag').length === 2 && !said.some((l) => /not drawn/.test(l))
      && fs.readFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), 'utf8') === before && taken().figma.tag.kept === true, said);
    // (unanswered again when drawn again, the run fails: its exit code said, then put back for this file's own)
    ok('…and unanswered the second time too, the run exits failed', process.exitCode === 1); process.exitCode = 0;
    ok('…each time naming what went unanswered, so a run says which import to look at', said.filter((l) => /^tag: an import went unanswered.*: Space\/150 \(no answer\)$/.test(l)).length === 2, said);
    // Figma's own "unexpected error": said as that, never as an import, and drawn again after the rest
    const fault = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: 'use_figma answered with no result: An unexpected error occurred.\nunanswered: ["the drawing (no answer: Figma\'s own error, \\"An unexpected error occurred\\", debug id 1)"]\n' }) : fake(args));
    said = go({ run: fault }); process.exitCode = 0;
    ok('…Figma\'s own error said as that, never as an import, and drawn again after the rest', said.some((l) => /^tag: Figma's own error \("An unexpected error occurred"\), its last reading kept; drawn again/.test(l)) && !said.some((l) => /^tag: an import went unanswered/.test(l)), said);
    // a read of the file's own Figma, busy, left unanswered: said as Figma busy, never as an import, with the step it was refused at
    const busy = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: 'refused: Figma busy: refused at Size=Large › label › its text style\nunanswered: ["its text style (no answer: Figma busy)"]\n' }) : fake(args));
    said = go({ run: busy }); process.exitCode = 0;
    ok('draw: a drawing refused as Figma busy is said as that, never as an import, with the step it was refused at',
      said.some((l) => /^tag: Figma busy \(a read of the file's own went unanswered\), its last reading kept.*: its text style \(no answer: Figma busy\)$/.test(l)) && !said.some((l) => /^tag: an import went unanswered/.test(l))
      && said.includes('tag: refused at Size=Large › label › its text style'), said);
    // the drawing's first read, the file's owner, left unanswered (to-figma's ownerSilent, as its runner prints it: the
    // unanswered line on stdout, the refusal on stderr): Figma busy, drawn again after the rest, where it stopped said,
    // never a bare plugin_timeout counted as a failure (2026-12-01: a component drawn after an 840-variant one)
    const e = ownerSilent(null), owner = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: `${UNANSWERED}${JSON.stringify(e.unanswered)}\n${e.message}\n` }) : fake(args));
    said = go({ run: owner }); process.exitCode = 0;
    ok("draw: a drawing whose first read, the file's owner, went unanswered is Figma busy, drawn again after the rest, where it stopped said",
      said.some((l) => /^tag: Figma busy \(a read of the file's own went unanswered\), its last reading kept; drawn again after the rest: the scratch file's owner, before the drawing \(no answer: Figma busy\)$/.test(l))
      && said.some((l) => /^tag: refused at the scratch file's owner, before the drawing; nothing was changed\. Where it stopped: at its first read of the file, before any step of its own; Figma not answering: the read/.test(l))
      && runs().filter((f) => f === 'tag').length === 2 && !said.some((l) => /not drawn|plugin_timeout/.test(l)), said);
    // a read of --verify's left unanswered (to-figma's busyRead, as its runner prints it): the last reading kept, drawn
    // again after the rest, which read said; never counted as not read back
    const kept = fs.readFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), 'utf8');
    let walkSilent = null; await busyRead(async () => { throw new Error('plugin_timeout'); }, "the snapshot's walk of the drawn set")('w', 120000).catch((x) => { walkSilent = x; });
    const unread = (args) => (args.includes('--verify') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: `${UNANSWERED}${JSON.stringify(walkSilent.unanswered)}\n${walkSilent.message}\n` }) : fake(args));
    said = go({ run: unread }); process.exitCode = 0;
    ok("draw: a drawing whose --verify read went unanswered keeps its last reading, is drawn again after the rest, the read said, never 'not read back'",
      said.some((l) => /^tag: Figma busy \(a read of the file's own went unanswered\), its last reading kept; drawn again after the rest: the snapshot's walk of the drawn set \(no answer: Figma busy\)$/.test(l))
      && said.some((l) => /^tag: refused at the snapshot's walk of the drawn set, reading the drawing back/.test(l))
      && runs().filter((f) => f === 'tag').length === 2 && !said.some((l) => /not read back|plugin_timeout/.test(l))
      && fs.readFileSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), 'utf8') === kept && taken().figma.tag.kept === true, said);
    ok('…and says the new drawing stays on its page, unread, its last reading kept, marked stale',
      said.includes('tag: the new drawing stays on its page, unread; its last reading kept, marked stale') && /^kept from an earlier drawing/.test(measure(where, [], { figma: figmaInputs(where, [], S) }).legs.figma.tag.stale || ''), said);
    // the nth drawing of a pass answered as `outs` says (a --run's output, or null for the fake's own)
    const nth = (outs) => { let i = 0; return (args) => { if (!args.includes('--run')) return fake(args); const o = outs[i++]; return o == null ? fake(args) : (calls.push(args), o); }; };
    const deaf = ownerSilent(null), deafOut = { ok: false, out: `${UNANSWERED}${JSON.stringify(deaf.unanswered)}\n${deaf.message}\n` };
    const busyOut = { ok: false, out: 'refused: Figma busy: refused at x\nunanswered: ["x (no answer: Figma busy)"]\n' }, failOut = { ok: false, out: 'it broke\n' };
    // Figma not answering (neither the read nor the read of where the file stood): three in a row stop the run, no retry
    // pass after (a frozen Figma cost some 140 s a component, unstopped)
    said = go({ run: nth([deafOut, deafOut, deafOut, deafOut]) }); const stopped = process.exitCode; process.exitCode = 0;
    ok('draw: three refusals in a row where Figma was not answering stop the run, with no retry pass',
      said.includes('Figma not answering three times in a row: stopped') && runs().length === 3 && stopped === 1, { said, runs: runs() });
    said = go({ run: nth([deafOut, deafOut, busyOut, deafOut, null, null, null, null]) }); process.exitCode = 0;
    ok('…a refusal with Figma answering ends the run of them', !said.some((l) => /three times in a row/.test(l)), said);
    // the retry pass stops at its first: Figma not answering then is not answering still
    said = go({ run: nth([deafOut, deafOut, null, null, deafOut, null]) }); process.exitCode = 0;
    ok("draw: the retry pass stops at its first refusal where Figma was not answering, the rest not drawn again",
      said.includes('Figma not answering: the retry pass stopped') && runs().length === 5, { said, runs: runs() });
    // a refusal is no failure of the component's: it ends a run of failures, so failure, refusal, two failures go on
    said = go({ run: nth([failOut, busyOut, failOut, failOut]) }); process.exitCode = 0;
    ok('draw: a refusal for silence ends a run of failures, so three failures with one between are not three in a row',
      !said.includes('three failures in a row: stopped') && runs().length >= 4, said);
    // a read that outran its time with Figma answering at once (busyRead's `outran`): not read back, a failure, never busy
    const slow = await busyRead(async (code) => { if (code.includes('to-figma-step')) return ['', 0, '']; throw new Error('plugin_timeout'); }, "the snapshot's walk of the drawn set")('w', 120000).then(() => null, (x) => x);
    const slowRun = (args) => (args.includes('--verify') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: `${slow.message}\n` }) : fake(args));
    said = go({ run: slowRun }); process.exitCode = 0;
    ok('draw: a --verify read that outran its time is not read back, its cause said, drawn once, never Figma busy',
      said.includes(`tag: not read back — ${slow.message}`) && runs().filter((f) => f === 'tag').length === 1 && !said.some((l) => /^tag: Figma busy/.test(l)), said); }
  { // (report 5977a55f) a component drawn again after the rest is read back and held to the round like the rest; one
    // whose retry is refused too is not drawn, with why, and one drawn with no reading measured is never "0 rows"
    const { drawLedger, roundFlips } = await import('./eval.mjs');
    const folders = ['apple', 'chip', 'tag', 'zebra'], base = { library: 'x', leg: 'figma', commit: 'base0001', sameSet: folders, setAsideSet: folders };
    const round = (now, undrawn) => { const figmaOf = {}, lines = [];
      return drawLedger([{ set: null, names: folders, whole: true }], { lineOf: (names) => { const m = measure(where, names, { figma: figmaInputs(where, names, S) }); Object.assign(figmaOf, m.legs.figma); return figmaRoundLines('x', m, { commit: 'c', date: 'd', at: 'draw' }); },
        baseOf: () => base, drawn: now, undrawn, rowsOf: (c) => figmaOf[c], append: (l) => lines.push(...l) }); };
    go(); process.exitCode = 0;
    let n = 0; const once = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' && !n++ ? (calls.push(args), { ok: false, out: 'refused: an import went unanswered\nunanswered: ["Icon/alert (no answer)"]\n' }) : fake(args));
    let now = new Set(), undrawn = new Map();
    quiet(() => { calls.length = 0; draw(where, 'x', 'F', [], { run: once, settings: S, drawnNow: now, undrawn }); }); process.exitCode = 0;
    let r = await round(now, undrawn);
    ok('draw: a component refused for an unanswered import and drawn again after the rest is read back and held to the round, the same as the rest, nothing owed',
      runs().filter((f) => f === 'tag').length === 2 && now.has('tag') && !undrawn.has('tag') && r.lines[0].sameSet.includes('tag') && !r.flipped && !r.said.some((l) => /tag/.test(l)), { r, undrawn: [...undrawn], runs: runs() });
    const never = (args) => (args.includes('--run') && args[args.indexOf('--folder') + 1] === 'tag' ? (calls.push(args), { ok: false, out: 'refused: an import went unanswered\nunanswered: ["Icon/alert (no answer)"]\n' }) : fake(args));
    now = new Set(); undrawn = new Map();
    quiet(() => { calls.length = 0; draw(where, 'x', 'F', [], { run: never, settings: S, drawnNow: now, undrawn }); }); process.exitCode = 0;
    r = await round(now, undrawn);
    ok('draw: one whose retry is refused too is not drawn, said with why, never a flip of 0 rows',
      !now.has('tag') && r.said.includes('not drawn: x/tag: the same at base0001, not drawn this round (an import went unanswered: Icon/alert (no answer))') && !r.said.some((l) => /0 rows|no rows read/.test(l)) && r.lines[0].owed.includes('tag'), { r, undrawn: [...undrawn] });
    // (with no reading to keep: none measured, still not drawn with why)
    fs.rmSync(path.join(home, 'round-trip', 'tag.roundtrip.json'), { force: true });
    now = new Set(); undrawn = new Map();
    quiet(() => { calls.length = 0; draw(where, 'x', 'F', [], { run: never, settings: S, drawnNow: now, undrawn }); }); process.exitCode = 0;
    r = await round(now, undrawn);
    ok('…and with no last reading to keep, the same', r.said.some((l) => /^not drawn: x\/tag: .*\(an import went unanswered: Icon\/alert \(no answer\)\)$/.test(l)) && !r.said.some((l) => /0 rows|no rows read/.test(l)), r);
    go(); process.exitCode = 0;
    // a component counted drawn whose reading the round did not measure, or measured with nothing compared, says why
    const f = roundFlips({ library: 'x', sameSet: [], setAsideSet: [] }, { ...base, sameSet: ['a', 'b', 'c'], setAsideSet: ['a', 'b', 'c'] },
      { drawn: new Set(['a', 'b', 'c']), rowsOf: (c) => ({ b: { skipped: 'not drawn and read back (eval.mjs --draw)' }, c: { rows: [], left: [], combinations: 1, lacks: 'geometry' } })[c] });
    ok('roundFlips: one drawn with no reading measured is not drawn and read, with why; one read with nothing compared names what it lacks; neither "no rows read"',
      JSON.stringify(f.notDrawn) === '["a","b"]' && f.said.includes('not drawn: x/a: the same at base0001, drawn this round but not read back (no reading of it measured)')
      && f.said.includes('not drawn: x/b: the same at base0001, drawn this round but not read back (not drawn and read back (eval.mjs --draw))')
      && JSON.stringify(f.flipped) === '["flipped: x/c: the same at base0001, now 0 rows (lacks geometry)"]' && !f.said.concat(f.flipped).some((l) => /no rows read/.test(l)) && JSON.stringify(f.owed) === '["a","b","c"]', f);
  }
  { // (2026-12-06 live, review) a draw refused for the Claude account's usage limit, as the to-figma child prints it, stops
    // the run at its first, exit ACCOUNT_RC, no retry pass; an ordinary failure line still needs three
    const spentOut = { ok: false, out: `refused: ${ACCOUNT_SPENT}: You've hit your 5-hour limit · resets 7:30pm (Europe/Amsterdam)\n` };
    const spent = (args) => (args.includes('--run') ? (calls.push(args), spentOut) : fake(args));
    process.exitCode = 0;
    said = go({ run: spent }); const code = process.exitCode; process.exitCode = 0;
    ok("draw: the Claude account's usage limit stops the run at its first component, exit ACCOUNT_RC, no retry pass", runs().length === 1 && code === ACCOUNT_RC && said.some((l) => l === `${ACCOUNT_SPENT}: stopped (run again after its reset)`) && !said.some((l) => /retry pass|three failures/.test(l)), { said, runs: runs(), code });
    ok('…and only our own refusal is taken for it, never a component whose output quotes the words', accountSpent(spentOut.out.trim()) && !accountSpent("tag: not drawn — the agent said: You've hit your 5-hour limit") && !accountSpent('')); }
  { // (report 59780263, rule 63: a refusal says why) the child's stderr follows its stdout in what it answers, so a lend's
    // cloud cost line, said on stderr, came last and a refusal said on stdout was dropped: "not drawn — cloud: 1 call(s), …"
    const refusal = 'refused: Tag: 1 key(s) the cloud imported into F are not yet in the Figma app\'s copy of it after half a minute (k1): draw again once it has caught up';
    const costOut = { ok: false, out: `${refusal}\ncloud: 1 call(s), 8926 ms, $0.0126, tokens in 59876, cached 56733, out 108\n` };
    process.exitCode = 0;
    said = go({ run: (args) => (args.includes('--run') ? (calls.push(args), costOut) : fake(args)) }); process.exitCode = 0;
    ok('draw: a refusal followed by the cloud\'s cost line is the reason said, never the cost line', said.some((l) => l.endsWith(`not drawn — ${refusal}`)) && !said.some((l) => /not drawn — cloud: /.test(l)), said); }
  { // (2026-12-25, a review's find) the door says which act a write was, on stderr, so it came after a refusal on stdout too
    const { readNotice } = await import('../shared/draw-target.mjs'), { whyOf } = await import('./eval-draw.mjs'), refusal = 'refused: Tag: no component "Tag" in F', at = (say) => { const told = readNotice(say); return told && whyOf(`${refusal}\nK1: ${told}\n`); };
    ok("draw: …nor the door's own line of what it sent, a write a person asked for or a read that leaves something", at({ does: 'writes', asked: 'the fix the person ran' }) === refusal
      && at({ does: 'reads', leaves: 'forget', code: "figma.root.setSharedPluginData('n', 'k', '')" }) === refusal && whyOf(`${refusal}\nK1: sent as a surprise`) === 'K1: sent as a surprise'); }
  { // a page holding what the tool did not record is that page's state: every page tried, exit 1, one closing line, never the three-in-a-row stop
    const holdOut = { ok: false, out: `refused: the Tag ${PAGE_HOLDS}: Frame 1, Notes\n` };
    const holds = (names) => (args) => (args.includes('--run') && names.includes(args[args.indexOf('--folder') + 1]) ? (calls.push(args), holdOut) : fake(args));
    process.exitCode = 0;
    said = go({ run: holds(['apple', 'chip', 'tag', 'zebra']) }); const code = process.exitCode; process.exitCode = 0;
    ok('draw: four pages refused for holding what the tool did not record are all tried, exit 1, no stop', runs().length === 4 && code === 1 && !said.some((l) => /three failures in a row/.test(l)), { said, runs: runs() });
    ok('…and one closing line counts them', said.filter((l) => /pages hold drawings/.test(l)).join() === '4 of 4 pages hold drawings this tool did not record here: run eval.mjs --adopt-legacy through the Bridge', said);
    said = go({ run: holds(['apple']) }); const some = process.exitCode; process.exitCode = 0;
    ok('…one of four says 1 of 4, and the rest are drawn', said.includes('1 of 4 pages hold drawings this tool did not record here: run eval.mjs --adopt-legacy through the Bridge') && some === 1, said);
    // control: any other refusal still counts, three in a row stop the run
    const other = { ok: false, out: 'refused: the Tag page is locked\n' };
    said = go({ run: (args) => (args.includes('--run') ? (calls.push(args), other) : fake(args)) }); process.exitCode = 0;
    ok('control: another refusal still counts three in a row and stops, with no page-holds line', said.includes('three failures in a row: stopped') && runs().length === 3 && !said.some((l) => /pages hold drawings/.test(l)), said);
  }
  { // a run that draws nothing removes no recorded drawing (report d4c0f1e1): to-figma crashing before it draws (a
    // ReferenceError, three in a row stopping the run) or a page refused left every component's reading as it was
    const rt = (f) => path.join(home, 'round-trip', `${f}.roundtrip.json`);
    const folders = ['apple', 'chip', 'tag', 'zebra'];
    for (const f of folders) fs.writeFileSync(rt(f), JSON.stringify({ old: f }) + '\n');
    const crash = { ok: false, out: 'ReferenceError: drawRoute is not defined\n    at main (to-figma.mjs:1:1)\n' };
    said = go({ run: (args) => (args.includes('--run') ? (calls.push(args), crash) : fake(args)) }); process.exitCode = 0;
    const kept = folders.filter((f) => fs.existsSync(rt(f)) && fs.readFileSync(rt(f), 'utf8') === JSON.stringify({ old: f }) + '\n');
    ok('draw: a run whose every drawing crashed before drawing leaves every recorded drawing in place', said.includes('three failures in a row: stopped') && kept.length === folders.length, { kept, said });
    said = go({ run: (args) => (args.includes('--run') ? (calls.push(args), { ok: false, out: `refused: the Tag ${PAGE_HOLDS}: Frame 1\n` }) : fake(args)) }); process.exitCode = 0;
    ok('…and so does a run whose every page was refused', folders.every((f) => fs.readFileSync(rt(f), 'utf8') === JSON.stringify({ old: f }) + '\n'), said);
  }
  fs.rmSync(lockTmp, { recursive: true, force: true }); if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas;
  fs.rmSync(home, { recursive: true, force: true });
}
// (2026-12-11, S2 NG-b: what the generated code left unwritten as no source states it, to-markup's unsaidOf, is counted:
// a reading with any is the same, never strictly, its count and causes carry each, and the headline says them by kind)
{ const x = { rows: [], assisted: {}, unsaid: [{ at: 'root', kind: 'element' }, { at: 'icon', kind: 'unread-library' }] };
  ok('strict: anything the generated code left unwritten as no source states it holds a component out of strict, counted by kind',
    isSame(x) && !isStrict(x) && isStrict({ ...x, unsaid: [] }) && counts({ self: { a: x } })['self strict'].a === 2
    && causesOf({ self: { a: x } })['self strict'].a['unsaid: element'] === 1 && causesOf({ self: { a: x } })['self strict'].a['unsaid: unread-library'] === 1
    && unsaidNote([['a', x], ['b', { ...x, unsaid: [{ at: 'p', kind: 'element' }] }], ['c', { rows: [] }]]) === '; 2 with something no source states, left unwritten (element 2, unread-library 1)' && unsaidNote([['c', { rows: [] }]]) === '',
    JSON.stringify([counts({ self: { a: x } }), causesOf({ self: { a: x } })])); }
// (2026-12-17, H1, report e6110015: a name the generated type requires from the caller, to-markup requiredIn, is not
// unsaid, never holding a reading out of strict; listed apart, "required from the caller", so it stays visible)
{ const x = { rows: [], assisted: {}, unsaid: [], required: [{ at: 'root', name: 'label' }] };
  ok('required: a name the generated type requires from the caller keeps no reading out of strict, and the headline says it apart',
    isStrict(x) && unsaidNote([['a', x], ['b', { ...x, required: [{ at: 'close', name: 'closeLabel' }, { at: 'more', name: 'moreLabel' }] }], ['c', { rows: [] }]]) === '; 3 names required from the caller (2 components)'
    && unsaidNote([['a', { ...x, unsaid: [{ at: 'p', kind: 'element' }] }]]) === '; 1 with something no source states, left unwritten (element 1); 1 name required from the caller (1 component)', unsaidNote([['a', x]])); }
// (2026-12-19: the strict count said how many fell short, never which nor why; each one short is said under it and kept
// on the round's line, notStrict, so a later read names it without reading again; one not tagged is not known strictly,
// so in neither)
{ const { report, roundLines, notStrictOf } = await import('./eval.mjs');
  const legs = { self: { a: { rows: [], assisted: {} }, b: { rows: [{ at: 'x' }, { at: 'y' }], assisted: { 'text-align': ['t'] }, left: [{ at: 'z', gap: 'inside-foreign' }], unsaid: [{ at: 'p', kind: 'element' }, { at: 'q', kind: 'element' }, { at: 'r', kind: 'unread-library' }] }, c: { rows: [], assisted: {}, unsaid: [{ at: 'p', kind: 'element' }] }, d: { rows: [], untagged: true }, e: { skipped: 'no code' } } };
  const said = [], log = console.log; console.log = (...a) => said.push(a.join(' '));
  try { report('lib', { legs }, null, false); } finally { console.log = log; }
  const line = roundLines('lib', { legs }, { commit: 'c0', date: 'd' })[0];
  ok('notStrict: each component short of strict is said under the strict count with its rows, rows left, fields guessed and unsaid kinds, and kept on the round line; a strict, an untagged and an unread one in neither',
    typeof notStrictOf === 'function' && JSON.stringify(notStrictOf(Object.entries(legs.self))) === JSON.stringify([{ name: 'b', rows: 2, left: 1, assisted: 1, unsaid: ['element', 'element', 'unread-library'] }, { name: 'c', rows: 0, left: 0, assisted: 0, unsaid: ['element'] }])
    && said.includes('  not strict: b · rows 2 · left 1 · assisted 1 · unsaid element 2, unread-library 1') && said.includes('  not strict: c · rows 0 · left 0 · assisted 0 · unsaid element 1')
    && said.filter((l) => l.startsWith('  not strict:')).length === 2 && said.findIndex((l) => /^lib self: strictly 1 of 5/.test(l)) === said.findIndex((l) => l.startsWith('  not strict:')) - 1
    && JSON.stringify(line.notStrict) === JSON.stringify(notStrictOf(Object.entries(legs.self))), { said, line }); }
// (round 1 review of the above: a reading held out of strict by what it was not compared on said all zeros; each line
// names at least one cause, the reading's own: stale, predicted, and the rest compared() and isSame check)
{ const { report, notStrictOf, roundLines, reportRoundLines } = await import('./eval.mjs');
  const legs = { self: { s: { rows: [], assisted: {}, stale: 'its inputs changed since' }, u: { rows: [], assisted: {}, predicted: 'unknown' }, p: { rows: [], assisted: {}, predicted: 3, cut: 2, combinations: 0, lacks: 'geometry', notCompared: ['x.h'], skippedCombinations: 1 }, n: { rows: [] } } };
  const said = [], log = console.log; console.log = (...a) => said.push(a.join(' '));
  try { report('lib', { legs }, null, false); } finally { console.log = log; }
  const e = Object.fromEntries(notStrictOf(Object.entries(legs.self)).map((x) => [x.name, x.held]));
  const ns = said.filter((l) => l.startsWith('  not strict: '));
  ok('notStrict: a reading held out of strict by what it was not compared on names that, never all zeros: stale, predicted (a number or unknown), cut, none compared, lacks, fields not compared, combinations skipped, no tags',
    JSON.stringify(e.s) === '["stale: its inputs changed since"]' && JSON.stringify(e.u) === '["predicted unknown"]'
    && JSON.stringify(e.p) === '["predicted 3","cut 2","no combination compared","lacks geometry","1 field not compared","1 combination skipped"]' && JSON.stringify(e.n) === '["not tagged"]'
    && ns.length === 4 && ns.includes('  not strict: s · rows 0 · left 0 · assisted 0 · unsaid none · stale: its inputs changed since') && ns.includes('  not strict: u · rows 0 · left 0 · assisted 0 · unsaid none · predicted unknown'), { e, ns });
  { const { notComparedOf } = await import('./eval.mjs'), x = { rows: [], assisted: {}, ...notComparedOf({ restated: ['box.width: 40 → 200, by dot'] }) }, out = [], was = console.log; console.log = (...a) => out.push(a.join(' '));
    try { report('lib', { legs: { self: { s: x } } }, null, false); } finally { console.log = was; }
    ok('restated: a parent whose parts were compared by their share of it is said under the count with both sizes, and keeps nothing out of strict', isStrict(x) && out.some((l) => l === '  s: restated: box.width: 40 → 200, by dot'), JSON.stringify(out)); }
  const lines2 = reportRoundLines('lib', { legs: { self: { ...legs.self, un: { skipped: 'its read failed' } } } }, { commit: 'c', date: 'd' }, [{ set: 'held-out', names: ['s', 'u', 'p', 'n', 'un'], whole: true }]);
  ok('strictSet: a line, a held-out one too, keeps which units were strict beside sameSet, so a later one is held to it by set', lines2.length === 1 && Array.isArray(lines2[0].strictSet) && lines2[0].strictSet.length === lines2[0].strictly && !lines2[0].strictSet.includes('un'), JSON.stringify(lines2));
  { const s = { rows: [], assisted: {} }, at = { commit: 'c', date: 'd', unchecked: { self: 'no build' } }, set = (cs) => reportRoundLines('l', { legs: { self: cs } }, at, [{ set: 'held-out', names: ['h1', 'h2', 'h3'], whole: true }])[0];
    const x = set({ h1: s, h2: { ...s, stale: 'its inputs changed' }, h3: { ...s, predicted: 3 } });
    ok('staleSet: a line, a held-out one too, keeps which readings were stale, so none is taken for one known not strict', JSON.stringify([x.set, x.strictSet, x.staleSet, x.stale]) === '["held-out",["h1"],["h2"],1]', JSON.stringify(x)); }
  ok('notStrict: a held-out line names no component, so keeps none; the panel\'s line keeps it',
    !('notStrict' in reportRoundLines('lib', { legs }, { commit: 'c', date: 'd' }, [{ set: 'held-out', names: ['s', 'u', 'p', 'n'], whole: true }])[0]) && roundLines('lib', { legs }, { commit: 'c', date: 'd' })[0].notStrict.length === 4); }
// S2's tier (the person's ruling, 2026-12-15, the round trip's plan, Rulings "S2's tier"): the same apart from named
// gaps counts a component whose only differing rows are generator-unsaid, its gap list of NAMED_GAPS' kinds, and no guess;
// strict is unchanged beside it, and any other row, a row left to code or a guess keeps it out of both
{ const { isSameApartFromGaps, NAMED_GAPS, roundLines } = await import('./eval.mjs');
  // (kinds of the gap list allowed as a test would allow them: none is proven today, of the gap list or of the rows)
  const proven = { 'unread-library': 'x', 'no-default': 'x', element: 'x' };
  const gap = { rows: [{ at: 'icon.width', library: 24, drawn: null }], kinds: ['generator-unsaid'], assisted: {}, combinations: 2, unsaid: [{ at: 'icon', kind: 'unread-library' }] };
  const listOnly = { rows: [], assisted: {}, combinations: 2, unsaid: [{ at: 'props.label', kind: 'no-default' }, { at: 'root', kind: 'element' }] };
  ok('S2 tier: a component whose only rows are generator-unsaid, or whose gap list alone holds it back, all of proven kinds, is the same apart from named gaps, never strictly',
    isSameApartFromGaps(gap, proven) && !isStrict(gap) && isSameApartFromGaps(listOnly, proven) && !isStrict(listOnly) && isSame(listOnly), { gap, listOnly });
  ok('S2 tier: a gap of a kind not proven counts: no kind of the gap list is proven, so those components are out of the tier, and a gap of a kind not proven keeps one out',
    !['unread-library', 'no-default', 'element'].some((k) => Object.hasOwn(NAMED_GAPS, k)) && !isSameApartFromGaps(gap) && !isSameApartFromGaps(listOnly) && !isSameApartFromGaps(listOnly, { element: 'x' }), NAMED_GAPS);
  // (a part scaled with a box that auto-width texts alone make as wide: the same rounding, through the part's share)
  { const { scaledTextWidthRounded: sw } = await import('./eval.mjs');
    const at = (kids = [{ kind: 'text', parent: 'p', width: 'hug', autoResize: 'width_and_height' }], p = {}, s = {}) => new Map([
      ['p', { kind: 'container', width: 'hug', layout: { direction: 'row' }, ...p }],
      ['p/s', { kind: 'graphic', parent: 'p', width: 20, position: 'absolute', absolute: { x: 10, end: 10 }, constraints: { horizontal: 'scale', vertical: 'scale' }, ...s }],
      ...kids.map((k, i) => ['p/k' + i, { parent: 'p', ...k }])]);
    const row = (where, library, drawn) => ({ at: 'p/s.' + where, library, drawn });
    const text = { kind: 'text', parent: 'p', width: 'hug', autoResize: 'width_and_height' }, badge = { kind: 'instance', component: 'B', width: 'hug' };
    const fixed = () => new Map([['root', { kind: 'container', width: 'hug', layout: { direction: 'row' } }], ['root/d', { kind: 'container', parent: 'root', width: 6 }]]);
    const worded = () => new Map([['root', { kind: 'container', width: 'hug', layout: { direction: 'row' } }], ['root/t', { ...text, parent: 'root' }]]);
    ok('text-width-unmeasured: a part scaled with a box whose width is its auto-width texts\' alone, narrower in code by that share of less than 1 px a text (figma-fact:auto-width-text-rounds-up); never past it, wider, the same, a fixed or filled-free box, a text that wraps, a part not scaled, nor an instance whose own width rests on words',
      !!sw([at()], row('width', 20, 19.9)) && !!sw([at()], row('absolute.x', 10, 9.95)) && !!sw([at()], row('absolute.end', 10, 9.95))
      && !!sw([at([text, text])], row('width', 20, 19.1)) && !sw([at([text, text], { layout: { direction: 'column' } })], row('width', 20, 19.1))
      && !sw([at()], row('width', 20, 19.4)) && !sw([at()], row('width', 20, 20.1)) && !sw([at()], row('width', 20, 20)) && !sw([at()], row('width', 20, 19.999))
      && !sw([at(undefined, { width: 40 })], row('width', 20, 19.9)) && !sw([at([{ ...text, autoResize: 'height' }])], row('width', 20, 19.9))
      && !sw([at(undefined, { minWidth: 30 })], row('width', 20, 19.9)) && !sw([at(undefined, {}, { constraints: { horizontal: 'min' } })], row('width', 20, 19.9))
      && !!sw([at([text, badge])], row('width', 20, 19.9), fixed) && !sw([at([text, badge])], row('width', 20, 19.9), worded) && !sw([at([text, badge])], row('width', 20, 19.9))
      && !!sw([at(), at([text, text])], row('width', 20, 19.9)) && !sw([at(), at(undefined, { width: 40 })], row('width', 20, 19.9)) && !sw([], row('width', 20, 19.9)));
    // (report faab8db3: the row the share was built for, 56 in the design and 56.25 in code, is wider in code, so no rounding of
    // the design's box up explains it; its mirror is the rounding)
    { const wide = [at(undefined, {}, { width: 56, absolute: { x: 0, end: 0 } })];
      ok('text-width-unmeasured: 56 in the design and 56.25 in code is not the rounding, its mirror 55.75 is', !sw(wide, row('width', 56, 56.25)) && !!sw(wide, row('width', 56, 55.75))); }
    // (a box filling a parent that hugs it alone is as wide as its own flow; one sharing that parent's flow is not)
    const filled = (sib) => { const m = at(undefined, { parent: 'r', width: 'fill' }); m.set('r', { kind: 'container', width: 'hug', layout: { direction: 'column' } }); if (sib) m.set('q', { kind: 'container', parent: 'r', width: 30 }); return m; };
    ok('text-width-unmeasured: …a box that fills a hugging parent alone counts as its own flow; one with a sibling does not',
      !!sw([filled(false)], row('width', 20, 19.9)) && !sw([filled(true)], row('width', 20, 19.9)));
    // (review of a775ec7e: a combination where the part has the row's value but is not scaled is one the row may stand for, so it is no gap)
    ok('text-width-unmeasured: …never where another combination holds the part at that value unscaled',
      !sw([at(), at(undefined, { width: 40 }, { constraints: { horizontal: 'min', vertical: 'min' } })], row('width', 20, 19.9))
      && !sw([at(), new Map([['p', { kind: 'container', width: 'hug' }], ['p/s', { kind: 'graphic', parent: 'p', width: 20 }]])], row('width', 20, 19.9)));
    ok('text-width-unmeasured: …never where a text or the hugging parent a box fills has a min or max width',
      !sw([at([{ ...text, minWidth: 12 }])], row('width', 20, 19.9)) && !sw([(() => { const m = filled(false); m.set('r', { ...m.get('r'), maxWidth: 300 }); return m; })()], row('width', 20, 19.9))); }
  // (review of bb3af663: a gap list's own entry kept as a row is tagged generator-unsaid whatever the list allows; its own kind must be allowed)
  const entryRow = { rows: [{ at: 'a', unsaid: true }], kinds: ['generator-unsaid'], unsaid: [], assisted: {}, combinations: 2 };
  const entryRowKind = { ...entryRow, rows: [{ at: 'a', unsaid: true, kind: 'element' }] };
  ok('S2 tier: a gap list entry kept as a row counts only when its own kind is proven: with no kind proven, the tier is strict',
    !isSameApartFromGaps(entryRow) && !isSameApartFromGaps(entryRow, proven) && !isSameApartFromGaps(entryRowKind) && isSameApartFromGaps(entryRowKind, proven), { entryRow });
  const src = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  ok('S2 tier: each kind set aside names the test in this file that proves no source states it', Object.values(NAMED_GAPS).every((t) => typeof t === 'string' && src.includes(`ok('${t}'`)), NAMED_GAPS);
  const other = { ...gap, rows: [...gap.rows, { at: 'box.width', library: 'fill', drawn: 'hug' }], kinds: ['generator-unsaid', null] };
  const otherKind = { ...gap, kinds: ['text-default-unrecorded'] }, unkinded = { ...gap, kinds: undefined };
  const foreign = { ...listOnly, left: [{ at: 'badge/x.color', gap: 'inside-foreign' }] }, guess = { ...listOnly, assisted: { 'text-align': ['label.textAlign'] } };
  const refused = { ...listOnly, unsaid: [{ at: 'root', kind: 'refused' }] }, untagged = { rows: [], untagged: true, combinations: 2 }, stale = { ...listOnly, stale: 'inputs moved' };
  ok('S2 tier: a row of another kind or of none, one given no kinds, a row left to code (another library\'s insides), a guess, a markup refused, an untagged or stale reading: neither the tier nor strict',
    [other, otherKind, unkinded, foreign, guess, refused, untagged, stale].every((x) => !isSameApartFromGaps(x, proven) && !isStrict(x)), { other, foreign, guess });
  const legs = { self: { a: gap, b: listOnly, c: { rows: [], assisted: {}, combinations: 1 }, d: other, e: { ...gap, stale: 'x' } }, figma: { a: { rows: [], untagged: true, combinations: 1 } } };
  const [self, fig] = roundLines('lib', { legs }, { commit: 'c0', date: 'd' });
  ok('roundLines: the tier\'s count beside strictly, never replacing it, with its gaps by kind over the components it counts (none proven: strict\'s); none on an untagged leg',
    self.strictly === 1 && self.apartFromGaps === 1 && JSON.stringify(self.gapsByKind) === '{}' && fig.apartFromGaps === null && !('gapsByKind' in fig), [self, fig]); }
// strict beside assisted: a field from-code took from the design (the reading's `assisted`, rule → fields) was not
// compared, so a component holding one is the same only as assisted; a reading taken before the tags is not known strictly
{ ok('strict: the same with no field taken from the design; one with a taken field, or untagged, is the same only assisted',
    isStrict({ rows: [], assisted: {} }) && !isStrict({ rows: [], assisted: { 'text-align': ['anatomy.label.textAlign'] } }) && isSame({ rows: [], assisted: { 'text-align': ['x'] } })
    && !isStrict({ rows: [], untagged: true }) && !isStrict({ rows: [{ at: 'x' }], assisted: {} }) && !isStrict({ rows: [], left: [{ at: 'x' }], assisted: {} }));
  const legsS = { self: { a: { rows: [{ at: 'x.width' }], left: [{ at: 'm', gap: 'pointer-only-part' }], assisted: { 'text-align': ['anatomy.t.textAlign'], 'component-name': ['component'] } }, b: { rows: [], left: [], untagged: true }, c: { rows: [], left: [], assisted: {} } } };
  const k = counts(legsS);
  ok('--accept/--check: the strict count is the rows, those left to code and the fields assisted; an untagged reading has none',
    k['self strict'].a === 4 && k['self strict'].c === 0 && !('b' in k['self strict']) && k.self.a === 1);
  ok('--check: a strict count that rose is said', worse(counts(legsS), { ...k, 'self strict': { a: 3, c: 0 } }).some((w) => /self strict a: 3 → 4/.test(w)));
  const cz = causesOf(legsS)['self strict'].a;
  ok('--diff: the strict causes name each gap and each assisting rule', cz['x.width'] === 1 && cz['left to code: pointer-only-part'] === 1 && cz['assisted: text-align'] === 1 && cz['assisted: component-name'] === 1);
  const said = []; const log = console.log; console.log = (l) => said.push(l);
  try { (await import('./eval.mjs')).report('lib', { legs: { self: { ...legsS.self, d: { rows: [], left: [], assisted: { 'text-align': ['y'] } } } } }); } finally { console.log = log; }
  ok('the verdict says strict beside assisted, the gap named by rule, and the readings not tagged', said.some((l) => /^lib self: strictly 1 of 4 the same; 3 counting guesses \(1 assisted by text-align\); 1 untagged, not known strictly/.test(l)), said);
  ok('the verdict lists the rows left to code by gap id', said.some((l) => /1 rows left to code \(pointer-only-part 1\)/.test(l)), said);
  const allUntagged = []; console.log = (l) => allUntagged.push(l);
  try { (await import('./eval.mjs')).report('lib', { legs: { self: { b: legsS.self.b, e: { rows: [], left: [], untagged: true } } } }); } finally { console.log = log; }
  ok('…and, every reading untagged, says the strict count is not known in plain words, the same counted with guesses',
    allUntagged.some((l) => /^lib self: not known strictly; 2 of 2 the same counting guesses;/.test(l)) && !allUntagged.some((l) => /strictly not known of/.test(l)), allUntagged); }
// strictly the same counts only guesses (REFERENCE.md eval.mjs, the maintainer's ruling 2026-11-29): an input echo (a
// harness parameter given the page and the reader alike) and a complement (a field the code provably cannot carry, with a
// witness) are not scored; every other field taken from the design is a guess
{ const bar = (shape) => ({ contract: 1, component: 'Meter', folder: 'meter', props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'horizontal', gap: 4 }, background: 'Bg/x' }, bar: { kind: 'graphic', parent: 'root', width: 40, height: 4, background: 'Bg/y', radius: 2, ...(shape && { shape }) } },
    variants: [{ when: { tone: 'b' }, add: { mark: { kind: 'graphic', parent: 'root', width: 8, height: 8, background: 'Bg/z', ...(shape && { shape }) } } }] });
  const rect = bar('rectangle'), vec = bar(null);
  const withSet = (c, set) => ({ ...c, variants: [...c.variants, { when: { tone: 'b' }, set }] });
  ok('classes: only the canvas width of the root, by the reading\'s own contract, is an input; the root\'s width from the same room, a part\'s canvas, or one read with no contract, are guesses',
    assistClass('design-room', 'anatomy.root.canvas.width', vec) === 'input' && assistClass('design-room', 'anatomy.root.width', vec) === 'guess' && assistClass('text-align', 'anatomy.root.canvas.width', vec) === 'guess'
    && assistClass('design-room', 'anatomy.bar.canvas.width', vec) === 'guess' && assistClass('design-room', 'anatomy.root.canvas.width') === 'guess');
  // 2026-12-11 (S2 NG-b, no-guess row 15): a root laid out at a drawn number is written at it, the design's, unless its
  // library rules such roots fill their container (components.rootWidth "fill"): there it is written 100% of its room,
  // so its width taken from that room is the complement on the self and second legs; anywhere else, or with no layout
  // in some form, no width stated, or on the browser leg, a guess
  { const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
    const root = (r, set = null) => ({ props: { size: { type: 'enum', values: ['s', 'l'], default: 's' } }, anatomy: { root: { kind: 'container', ...r } }, variants: set ? [{ when: { size: 'l' }, set }] : [] });
    const laid = { layout: { direction: 'column', gap: 0 } };
    const fill = P.recordSettings({ component: 'D' }, { ...HOUSE_FLAT, rootWidth: 'fill' }), stated = P.recordSettings({ component: 'D' }, HOUSE_FLAT);
    const at = (c, leg, design = fill) => assistClass('design-room', 'anatomy.root.width', c, leg, { design });
    ok('classes: design-room\'s width of a root laid out at a drawn number is the complement on the self and second legs only where its library rules roots fill; elsewhere, with no layout in any form, no width, a fill, or the browser leg, a guess',
      at(root({ ...laid, width: 48 }), 'self') === 'complement' && at(root({ ...laid, width: 'hug' }, { 'root.width': 109 }), 'second', [{}, fill]) === 'complement'
      && at(root({ ...laid, width: 48 }), 'self', stated) === 'guess' && at(root({ ...laid, width: 48 }), 'self', null) === 'guess'
      && at(root({ ...laid, width: 48 }), 'browser') === 'guess' && at(root({ width: 48 }), 'self') === 'guess'
      && at(root({ ...laid, width: 48 }, { 'root.layout': null }), 'self') === 'guess' && at(root(laid), 'self') === 'guess' && at(root({ ...laid, width: 'fill' }, { 'root.width': 48 }), 'self') === 'guess');
    // (and by component name, 2026-12-15: the design's component stated "fill" is the complement; stated null, or left out, a guess)
    const named = (component) => P.recordSettings({ component }, { ...HOUSE_FLAT, rootWidth: { D: 'fill', E: null } });
    ok('classes: …and where the library rules it by component name, only for a design whose component it says fills',
      at(root({ ...laid, width: 48 }), 'self', named('D')) === 'complement' && at(root({ ...laid, width: 48 }), 'self', named('E')) === 'guess' && at(root({ ...laid, width: 48 }), 'self', named('F')) === 'guess'); }
  // 2026-12-03: a placed Label's words, which a date input's own label passes down, are the story's words echoed
  { const placed = { component: 'Field', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'instance', parent: 'root', component: '_Label' }, 'label/label': { kind: 'text', parent: 'label', content: 'Label' } }, variants: [] };
    ok('classes: the words a placed instance\'s text draws through a code prop no design prop joins are an input echo',
      assistClass('placed-words-echo', 'anatomy.label/label.content', placed) === 'input' && assistClass('placed-words-echo', 'anatomy.label/label.color', placed) === 'guess'); }
  ok('classes: design-shape\'s shape name taken back for a pathless vector, beside the rectangle the code named itself, is the complement on the self and second legs; its kind and full, a rectangle borrowed with the kind (design-kind), an ellipse, one with a path or a glyph, one read with no contract, or on the browser leg, are guesses',
    assistClass('design-shape', 'anatomy.bar.shape', vec, 'self') === 'complement' && assistClass('design-shape', 'anatomy.mark.shape', vec, 'second') === 'complement'
    && assistClass('design-shape', 'anatomy.bar.shape', vec, 'browser') === 'guess' && assistClass('design-shape', 'anatomy.bar.shape', vec) === 'guess'
    && assistClass('design-shape', 'anatomy.bar.kind', vec, 'self') === 'guess' && assistClass('design-shape', 'anatomy.bar.full', vec, 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', rect, 'self') === 'complement' && assistClass('design-kind', 'anatomy.bar.shape', rect, 'self') === 'guess' && assistClass('design-shape', 'anatomy.bar.shape', bar('ellipse'), 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', { ...vec, anatomy: { ...vec.anatomy, bar: { ...vec.anatomy.bar, paths: [{ d: 'M0 0' }] } } }, 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', { ...vec, anatomy: { ...vec.anatomy, bar: { ...vec.anatomy.bar, icon: 'Check' } } }, 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', null, 'self') === 'guess' && assistClass('joined-names', 'props.x.figma', vec, 'self') === 'guess');
  ok('classes: the part is held in every variant that sets its fields (a set shape, path or glyph is no pathless vector), and found by the contract\'s exact key, never a dotted guess',
    assistClass('design-shape', 'anatomy.bar.shape', withSet(vec, { 'bar.shape': 'ellipse' }), 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', withSet(vec, { 'bar.paths': [{ d: 'M0 0' }] }), 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', withSet(vec, { 'bar.icon': 'Check' }), 'self') === 'guess'
    && assistClass('design-shape', 'anatomy.bar.shape', withSet(vec, { 'bar.background': 'Bg/z', 'root.background': 'Bg/y' }), 'self') === 'complement'
    && assistClass('design-shape', 'anatomy.mark.shape', withSet(vec, { 'mark.shape': 'ellipse' }), 'self') === 'guess' && assistClass('design-shape', 'anatomy.mark.shape', withSet(vec, { 'mark.shape': 'rectangle' }), 'self') === 'complement'
    && assistClass('design-shape', 'anatomy.ba.shape', vec, 'self') === 'guess' && assistClass('design-shape', 'anatomy.root/bar.shape', vec, 'self') === 'guess');
  // the stacking alone taken for a box (the reading takes it only where the box draws one child or none, from-code
  // stackLikeDesign, 2026-12-10), at the base or a variant layer, is the complement on the self and second legs; a layout
  // taken whole, a placed instance's, none read, or the browser leg's, are guesses
  { const box = { props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, firstOnTop: true } }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' },
      tip: { kind: 'instance', parent: 'a', component: 'Tip', layout: { direction: 'row', firstOnTop: true } } }, variants: [{ when: { on: true }, remove: ['b'], set: { 'root.layout': { direction: 'row', gap: 2, firstOnTop: true } } }] };
    const r = 'stack-like-design', f = 'anatomy.root.layout.firstOnTop', v = 'variants.0.set.root.layout.firstOnTop', D = { design: box };
    ok('classes: stack-like-design\'s stacking alone is the complement on the self and second legs, at the base and at a variant layer; a layout taken whole, a placed instance\'s, none read, or the browser leg\'s, a guess',
      assistClass(r, f, box, 'self', D) === 'complement' && assistClass(r, v, box, 'second', D) === 'complement' && assistClass(r, f, box, 'browser', D) === 'guess' && assistClass(r, f, null, 'self', D) === 'guess'
      && assistClass(r, 'variants.0.set.root.layout', box, 'self', D) === 'guess' && assistClass(r, 'anatomy.tip.layout.firstOnTop', box, 'self', D) === 'guess'); }
  const cl = classified({ 'design-room': ['anatomy.root.canvas.width', 'anatomy.root.width'], 'design-shape': ['anatomy.bar.kind', 'anatomy.bar.shape'] }, vec, 'self');
  ok('classified: the guesses stay assisted, the complement and input echoes set apart by rule',
    isDeepStrictEqual(cl, { assisted: { 'design-room': ['anatomy.root.width'], 'design-shape': ['anatomy.bar.kind'] }, complement: { 'design-shape': ['anatomy.bar.shape'] }, input: { 'design-room': ['anatomy.root.canvas.width'] } }));
  const onlyUnscored = { rows: [], left: [], ...classified({ 'design-room': ['anatomy.root.canvas.width'], 'design-shape': ['anatomy.bar.shape'] }, vec, 'self') };
  ok('strict: a reading holding only an input echo and a complement is strictly the same, its strict count 0',
    isStrict(onlyUnscored) && counts({ self: { a: onlyUnscored } })['self strict'].a === 0 && !Object.keys(causesOf({ self: { a: onlyUnscored } })['self strict'].a).length);
  const said = []; const log = console.log; console.log = (l) => said.push(l);
  try { (await import('./eval.mjs')).report('lib', { legs: { self: { a: onlyUnscored, b: { rows: [], left: [], ...classified({ 'design-room': ['anatomy.root.canvas.width'], 'joined-names': ['props.x.figma'] }, vec, 'self') } } } }); } finally { console.log = log; }
  ok('the verdict says strictly N, and beside it the complement fields and input echoes not scored, as counts',
    said.some((l) => /^lib self: strictly 1 of 2 the same; 2 counting guesses \(1 assisted by joined-names\); not scored: 1 complement field, 2 input echoes;/.test(l)), said);
  // each complement entry's witness, by its rule and field: two contracts differing only in that field (checked here,
  // so a witness cannot vary another), drawn by the self page's renderer, give identical markup, sheet and mapping
  const words = (x) => ({ contract: 1, component: 'Words', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } } }, label: { kind: 'text', parent: 'root', typography: 'literal 12/16 regular Inter', content: 'Label', ...x } }, variants: [] });
  ok('classes: a one-paragraph text\'s spacing taken from the design is the complement on the self and second legs, a guess on the browser leg; on words of two paragraphs, a placeholder\'s words, or another field, a guess',
    assistClass('one-paragraph-spacing', 'anatomy.label.paragraphSpacing', words({ paragraphSpacing: 8 }), 'browser') === 'guess'
    && ['self', 'second'].every((leg) => assistClass('one-paragraph-spacing', 'anatomy.label.paragraphSpacing', words({ paragraphSpacing: 8 }), leg) === 'complement' && assistClass('one-paragraph-spacing', 'anatomy.label.listSpacing', words({ listSpacing: 8 }), leg) === 'complement')
    && assistClass('one-paragraph-spacing', 'anatomy.label.paragraphSpacing', words({ content: 'a\nb' }), 'self') === 'guess' && assistClass('one-paragraph-spacing', 'anatomy.label.paragraphSpacing', words({ content: '{label}' }), 'self') === 'guess'
    && assistClass('one-paragraph-spacing', 'variants.0.set.label.paragraphSpacing', withSet(words({}), { 'label.paragraphSpacing': 8 }), 'self') === 'complement'
    && assistClass('one-paragraph-spacing', 'variants.0.add.label.listSpacing', { ...words({}), variants: [{ when: { tone: 'b' }, add: { label: { kind: 'text', parent: 'root', content: 'Hi', listSpacing: 8 } } }] }, 'second') === 'complement'
    && assistClass('one-paragraph-spacing', 'anatomy.label.paragraphSpacing', withSet(words({}), { 'label.content': 'a\nb' }), 'self') === 'guess' && assistClass('one-paragraph-spacing', 'anatomy.label.letterSpacing', words({}), 'self') === 'guess');
  // (the sheet as the browser takes it: a comment draws nothing, css.mjs's note of what CSS cannot say included; taken out
  // by faces.mjs withoutComments, which steps over strings)
  const css = (x) => withoutComments(x).split('\n').filter((l) => l.trim()).join('\n');
  // (under the settings a contract carries where it carries any, recorded as a library's: a ruling a witness needs, S2 NG-b)
  const own = (c) => (Object.getOwnPropertySymbols(c).length ? settingsOfContract(c) : {});
  const draw = (c) => { const d = selfDrawn(c, { library: { [c.component]: c }, mains: () => null, settings: own(c) }); return [d.markup, css(d.sheet), JSON.stringify(d.mapping)]; };
  // (the sheet whole, its comments too, for a control a page draws only as a note: css.mjs's word on what CSS cannot say)
  const raw = (c) => selfDrawn(c, { library: { [c.component]: c }, mains: () => null, settings: {} }).sheet;
  const { changedPaths } = await import('./from-code.mjs');
  const WITNESSES = {
    // (2026-12-10; S2 NG-b) a root laid out at a drawn width, 48 or 52, under a library that rules roots fill: one page, as
    // to-code writes it 100% of its room (and the controls: a root with no layout, or the same roots under no ruling, are
    // written at their own lengths, so the two differ)
    'design-room width': () => {
      const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
      const box = (width, layout = true, rule = { rootWidth: 'fill' }) => P.recordSettings({ contract: 1, component: 'Box', folder: 'box', props: {}, anatomy: { root: { kind: 'container', ...(layout && { layout: { direction: 'row', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } } }), width, height: 40, background: 'Bg/x' },
        dot: { kind: 'container', parent: 'root', width: 8, height: 8, background: 'Bg/y' } }, variants: [] }, { ...HOUSE_FLAT, ...rule });
      return isDeepStrictEqual(draw(box(48)), draw(box(52))) && draw(box(48, false))[1] !== draw(box(52, false))[1] && draw(box(48, true, {}))[1] !== draw(box(52, true, {}))[1] ? [[box(48), box(52)]] : null;
    },
    // a rectangle and a pathless vector draw the same page (and the control: an ellipse would not)
    'design-shape shape': () => (isDeepStrictEqual(draw(rect), draw(vec)) && draw(rect)[1] !== draw(bar('ellipse'))[1] ? [[rect, vec]] : null),
    // (2026-11-30) a one-paragraph text drawn with and without its spacing between paragraphs, the same page
    ...Object.fromEntries(['paragraphSpacing', 'listSpacing'].map((f) => [`one-paragraph-spacing ${f}`, () => { const [a, b] = [words({ [f]: 8 }), words({})]; return isDeepStrictEqual(draw(a), draw(b)) && raw(words({ [f]: 8, content: 'a\nb' })) !== raw(words({ content: 'a\nb' })) ? [[a, b]] : null; }])),
    // a box of one child, stacked first on top or not, draws the same page, and so where only a variant layer stacks it
    // (and the control: the same box with two children apart restacks, 2026-12-10, as does one with a gap below 0)
    'stack-like-design layout.firstOnTop': () => {
      const lay = (top, gap) => ({ direction: 'column', gap, ...(top && { firstOnTop: true }) });
      const pile = (top, gap = 4, two = false, inLayer = null) => ({ contract: 1, component: 'Pile', folder: 'pile', props: { dense: { type: 'boolean', default: false } },
        anatomy: { root: { kind: 'container', layout: lay(inLayer == null && top, gap) }, ...(two && { a: { kind: 'container', parent: 'root', order: 0, width: 8, height: 8, background: 'Bg/x' } }),
          b: { kind: 'container', parent: 'root', order: 1, width: 8, height: 8, background: 'Bg/y' } },
        variants: inLayer != null ? [{ when: { dense: true }, set: { 'root.layout': lay(inLayer, 2) } }] : [] });
      // (and a box of two whose one-child combination alone a layer stacks: a variant that takes a child away, 2026-12-10)
      const some = (top) => ({ ...pile(true, 4, true), props: { dense: { type: 'boolean', default: false }, label: { type: 'boolean', default: true } },
        variants: [{ when: { label: false }, remove: ['a'] }, { when: { label: false }, set: { 'root.layout': lay(top, 4) } }] });
      const pairs = [[pile(true), pile(false)], [pile(false, 4, false, true), pile(false, 4, false, false)], [some(true), some(false)]];
      return pairs.every(([x, y]) => isDeepStrictEqual(draw(x), draw(y))) && draw(pile(true, 4, true))[1] !== draw(pile(false, 4, true))[1] && draw(pile(true, -4, true))[1] !== draw(pile(false, -4, true))[1] ? pairs : null;
    },
  };
  // (a line, Figma's LINE, draws the same sheet, element and React markup as the box with no shape: the line's own
  // witness, under the same entry, as asShape names a rectangle a line where the design draws one)
  { const { toReact } = await import('./to-markup.mjs');
    const rule = (shape) => ({ ...vec, anatomy: { ...vec.anatomy, bar: { kind: 'graphic', parent: 'root', width: 20, height: 0, border: { color: 'C/edge', align: 'center' }, ...(shape && { shape }) } }, variants: [] });
    const react = (c) => toReact(c, c.folder, { library: { [c.component]: c } });
    const [line, none] = [rule('line'), rule(null)], moved = changedPaths(none, line);
    ok('complement design-shape shape, a line: sheetAndGaps, toElement and toReact draw a line and a box with no shape the same, and the holds admits it',
      moved.length > 0 && moved.every((p) => p.split('.').at(-1) === 'shape') && isDeepStrictEqual(draw(line), draw(none)) && react(line) === react(none)
      && assistClass('design-shape', 'anatomy.bar.shape', line, 'self') === 'complement' && assistClass('design-shape', 'anatomy.bar.shape', rule('rectangle'), 'self') === 'complement' && assistClass('design-shape', 'anatomy.bar.shape', rule('ellipse'), 'self') === 'guess'); }
  for (const e of COMPLEMENT) {
    // (each of its pairs)
    const w = WITNESSES[`${e.rule} ${e.field}`], pairs = (typeof w === 'function' ? w() : null) || [];
    ok(`complement ${e.rule} ${e.field}: its witness exists, passes, and each pair varies only that field`, pairs.length > 0 && pairs.every((pair) => { const moved = changedPaths(pair[0], pair[1]); return moved.length > 0 && moved.every((p) => p === e.field || p.endsWith(`.${e.field}`)) && isDeepStrictEqual(draw(pair[0]), draw(pair[1])); }));
  }
  // (and why an empty frame with no layout and no clip is no complement: the toolkit's markup carries it, a div where a
  // drawing is an aria-hidden span, so the self leg reads it from the page; its sheet and mapping are the rectangle's)
  { const lone = (bar) => ({ ...rect, anatomy: { ...rect.anatomy, bar: { parent: 'root', width: 40, height: 4, background: 'Bg/y', radius: 2, ...bar } }, variants: [] });
    const [r, f] = [draw(lone({ kind: 'graphic', shape: 'rectangle' })), draw(lone({ kind: 'container' }))];
    ok('an empty no-layout, no-clip frame and a rectangle draw the same sheet and mapping but not the same markup: no complement, read from the page', r[1] === f[1] && r[2] === f[2] && r[0] !== f[0]); }
  ok('the class lists are one constant each, every entry naming its rule and its field; a complement its legs', [...INPUTS, ...COMPLEMENT].every((e) => typeof e.rule === 'string' && typeof e.field === 'string') && COMPLEMENT.every((e) => Array.isArray(e.legs) && e.legs.length)); }
// a weaker tier said beside the same, never instead: the same but for rows another library's component leaves to code
{ const f = (gap) => ({ at: 'x/y', gap });
  ok('apart from foreign: the same, or blocked only by inside-foreign and foreign-own rows; isSame unchanged',
    isSameApartFromForeign({ rows: [] }) && isSameApartFromForeign({ rows: [], left: [f('inside-foreign'), f('foreign-own')] }) && !isSame({ rows: [], left: [f('inside-foreign')] })
    && !isSameApartFromForeign({ rows: [], left: [f('inside-foreign'), f('pointer-only-part')] }) && !isSameApartFromForeign({ rows: [{ at: 'x' }], left: [f('inside-foreign')] })
    && !isSameApartFromForeign({ rows: [], left: [f('foreign-own')], predicted: 2 }) && !isSameApartFromForeign({ rows: [], left: [f('foreign-own')], cut: 1 }) && !isSameApartFromForeign({ rows: [], lacks: true }) && !isSameApartFromForeign({ skipped: 'x' }));
  ok('apart from what the library holds back: foreign rows and overrides no prop carries; one on an exposed instance is ours',
    isSameApartFromLibrary({ rows: [], left: [f('inside-foreign'), f('unexposed-override')] }) && !isSameApartFromForeign({ rows: [], left: [f('unexposed-override')] })
    && !isSameApartFromLibrary({ rows: [], left: [f('exposed-unforwarded')] }) && !isSameApartFromLibrary({ rows: [{ at: 'x' }], left: [f('unexposed-override')] }));
  // (a Figma-leg geometry row on a field the drawing does not draw, or its drawn side cannot state, geometry.mjs UNDRAWN:
  // set aside by its name, never the same and never a flip; a redraw went from 30 the same to 11 on such fields, 2026-12-12)
  { const { mechanismEntries, roundLines: lines, figmaGap } = await import('./eval.mjs');
    const undrawn = ['undrawn-set-look', 'undrawn-scale', 'undrawn-exports', 'undrawn-notes', 'undrawn-twin-props', 'unstored-glyph'];
    // (each name met where geometry gives it: a row's `undrawn` before the stored file's own gap, any other row the stored one's)
    const gap = figmaGap((at) => (at === 'stored' ? 'stored-text-measure' : null));
    const met = undrawn.map((g) => gap('x.y', { at: 'x.y', undrawn: g }));
    for (const g of met) if (g) seenGaps.add(g);
    ok('figmaGap: a row geometry sets aside is its own name; any other the stored file\'s gap, or none; an unknown name is no gap of its own',
      JSON.stringify(met) === JSON.stringify(undrawn) && gap('stored', {}) === 'stored-text-measure' && gap('x', { undrawn: 'made-up' }) === null && gap('x', {}) === null);
    const r = { rows: [], left: undrawn.map(f), assisted: {} }, l = lines('lib', { legs: { figma: { a: r } } }, { commit: 'c', date: 'd' })[0];
    ok('apart from what the library holds back: a field the drawing does not draw, by its name, said apart from left to code; never the same',
      undrawn.every((g) => g in GAPS) && isSameApartFromLibrary(r) && !isSame(r) && mechanismEntries(r).every((e) => /^not drawn by the Figma leg: /.test(e.mechanism))
      && JSON.stringify(l.setAsideSet) === '["a"]' && l.sameSet.length === 0 && undrawn.every((g) => l.setAsideRows[g] === 1), { r, l }); }
  // (combinations the mapping skips were not compared: the same apart from them is its own line, never a tier's)
  ok('apart from what the library holds back, or from foreign insides: never with combinations the mapping skips, as isSame',
    !isSameApartFromLibrary({ rows: [], left: [f('unexposed-override')], skippedCombinations: 3 }) && !isSameApartFromLibrary({ rows: [], skippedCombinations: 1 })
    && !isSameApartFromForeign({ rows: [], left: [f('foreign-own')], skippedCombinations: 3 }) && isSameApartFromLibrary({ rows: [], left: [f('unexposed-override')], skippedCombinations: 0 }) && !isSame({ rows: [], skippedCombinations: 1 }));
  const said = []; const log = console.log; console.log = (l) => said.push(l);
  try { (await import('./eval.mjs')).report('lib', { legs: { self: { a: { rows: [], left: [f('inside-foreign')], assisted: {}, foreign: { open: 1, closed: 2 } }, b: { rows: [], assisted: {}, foreign: { open: 0, closed: 1 } }, c: { rows: [], left: [f('pointer-only-part')], assisted: {} } } } }); } finally { console.log = log; }
  ok('the headline says the weaker tier beside the same and the strict', said.some((l) => /^lib self: strictly 1 of 3 the same; 1 counting guesses; 2 the same apart from another library's insides; 2 the same apart from what the library holds back; measured/.test(l)), said);
  const said2 = []; console.log = (l) => said2.push(l);
  try { (await import('./eval.mjs')).report('bare', { legs: { self: { a: { rows: [], assisted: {}, foreign: { none: 'no library' } } } } }); } finally { console.log = log; }
  ok('with no library, another library\'s instances are said not counted, never counted', /another library's instances not counted \(no library\)/.test(said2[0]) && !/drawn open/.test(said2[0]), said2);
  ok('the headline says each gap\'s rows and another library\'s instances drawn open and left closed, on its one line (each component short of strict said under it)', said.filter((l) => !l.startsWith('  not strict: ')).length === 1 && /2 rows left to code \(inside-foreign 1, pointer-only-part 1\); another library's instances 1 drawn open, 3 left closed/.test(said[0]), said); }
// each excuse of leftToCode is a named gap with an id
{ const c = { contract: 1, component: 'Pick', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } },
    anatomy: { root: { kind: 'container' }, slot: { kind: 'slot', parent: 'root' }, 'slot/sample': { kind: 'text', parent: 'slot', content: 'x' }, tip: { kind: 'graphic', parent: 'root', width: 15, height: 9, radius: 'mixed' } },
    variants: [{ when: { state: 'focus' }, add: { menu: { kind: 'container', parent: 'root' }, 'picker/hint': { kind: 'text', parent: 'picker' } } }] };
  c.anatomy.picker = { kind: 'instance', parent: 'root', component: 'Menu' };
  const g = gapOf(c);
  ok('gapOf names the branch that excuses a row, and none for a difference (a slot\'s sample among them: the markup draws it)', g('picker/hint') === 'pointer-only-part' && g('menu') === null && g('slot/sample.content') === null && g('tip.radius', { library: 'mixed', drawn: null }) === 'path-radius' && g('tip.radius', { library: 'mixed', drawn: 0 }) === 'path-radius' && g('tip.radius', { library: 'mixed', drawn: 4 }) === null && g('root.width') === null
    // (an effect with no style is a difference; a visibility or a token name hangs on the snapshot's tokens: with none given, no gap)
    && g('tip.shadow', { library: 'literal', drawn: null }) === null
    && g('tip.visible', { library: 'Show/Tip', drawn: null }) === null && g('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === null
    && g('slot/sample.content', { library: 'Label', drawn: 'label' }) === null && g('tip.content', { library: 'Label', drawn: 'label' }) === null);
  // (a path's corners rounded vertex by vertex, snapshot 0.107.0: path-radius too, only where the reading drew none; and
  // (strokes in layout on a part painting no stroke draws nothing in Figma, so no contract says it and no gap excuses it)
  const radii = [[7.5, 0, 2]], bar = { kind: 'container', parent: 'root', strokesInLayout: true };
  ok('a path\'s vertex radii are path-radius where the reading drew none; strokes in layout on a part painting no stroke is no gap', gapOf({ ...c, anatomy: { ...c.anatomy, bar } })('bar.strokesInLayout', { library: true, drawn: null }) === null
    && g('tip.vertexRadii', { library: radii, drawn: null }) === 'path-radius' && g('tip.vertexRadii', { library: radii, drawn: [[7.5, 0, 4]] }) === null && g('root.vertexRadii', { library: radii, drawn: null }) === null);
  // the gaps that hang on what the snapshot recorded, held to it: tokens as the snapshot's tokens.json holds them
  const tokens = (second) => ({ collections: {
    Space: { modes: ['Compact', 'Roomy'], values: { Compact: { Space025: 2, '⚠️ Space025': 2, Space050: 4 }, Roomy: { Space025: 4, '⚠️ Space025': second, Space050: 8 } } },
    Flags: { modes: ['On', 'Off'], values: { On: { 'Show/Tip': true, 'Show/Word': 'yes', 'Show/Count': 1 }, Off: { 'Show/Tip': false, 'Show/Word': 'no', 'Show/Count': 0 } } } } });
  const same = tokens(4), apart = tokens(6), gt = (t, settings) => gapOf(c, null, settings, { tokens: t });
  const leftOut = (why) => ({ booleansLeftOut: { 'Show/Tip': why, 'Show/Word': why, 'Show/Count': why } }), paged = leftOut('page-switch');
  ok('a visibility none read back is the gap only where the snapshot holds its variable as a boolean; a string, a number or a name it lacks stays a difference',
    gt(same, paged)('tip.visible', { library: 'Show/Tip', drawn: null }) === 'visibility-page-switch' && leftToCode(c, null, paged, { tokens: same })('tip.visible', { library: 'Show/Tip', drawn: null })
    && gt(same, paged)('tip.visible', { library: 'Show/Tip', drawn: 'Show/Other' }) === null && gt(same, paged)('tip.visible', { library: 'Show/Word', drawn: null }) === null
    && gt(same, paged)('tip.visible', { library: 'Show/Count', drawn: null }) === null && gt(same, paged)('tip.visible', { library: 'Show/Gone', drawn: null }) === null);
  // (report 926f1da4: a boolean the token build gives no reason for leaving out is a difference, never excused)
  ok('…and only by the reason the token build gives (settings `booleansLeftOut`), each its own gap; with no reason, or one nobody described, it is a difference',
    ['page-switch', 'two-collections', 'mode-without-value'].every((w) => gt(same, leftOut(w))('tip.visible', { library: 'Show/Tip', drawn: null }) === `visibility-${w}`
      && leftToCode(c, null, leftOut(w), { tokens: same })('tip.visible', { library: 'Show/Tip', drawn: null }))
    && gt(same)('tip.visible', { library: 'Show/Tip', drawn: null }) === null && gt(same, leftOut('new-reason'))('tip.visible', { library: 'Show/Tip', drawn: null }) === null
     && gt(same, leftOut('not-known: Show/Tip, which aliases a variable the snapshot does not hold'))('tip.visible', { library: 'Show/Tip', drawn: null }) === null);
  // 2026-12-11 (S2 F26): a boolean a mode axis the sheet sets holds (settings `booleanModes`) is written (to-code
  // booleanDecls), so a reading with none is a difference there; the gap stays where the sheet cannot write it
  ok('…and only where the sheet cannot write it: a boolean the settings give modes for, on a part not placed, is a difference',
    gapOf(c, null, { booleanModes: { 'Show/Tip': { key: 'flags', base: 'on', modes: { on: true, off: false } } } }, { tokens: same })('tip.visible', { library: 'Show/Tip', drawn: null }) === null
    && gapOf(c, null, { booleanModes: { 'Show/Other': {} } }, { tokens: same })('tip.visible', { library: 'Show/Tip', drawn: null }) === null);
  // (and through the settings a store is read under: a one-mode boolean is written, a theme's left out with its reason)
  { const { librarySettingsFor } = createRequire(import.meta.url)('../snapshot/projects.cjs'), root = fs.mkdtempSync(path.join(os.tmpdir(), 'left-out-')), home = path.join(root, 'p'), dir = path.join(home, 'snapshot', 'components');
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'A', roles: ['components'] } } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } } } }\n```\n');
      fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' } } }));
      const at = (collections) => { fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ collections })); return librarySettingsFor(dir, root)('chip'); };
      const flat = { modes: ['Value'], defaultMode: 'Value', values: { Value: { 'Show/Tip': true } } }, theme = { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Show/Glow': false }, Dark: { 'Show/Glow': true } } };
      const both = { Flat: flat, Theme: theme }, s = at(both), gap = (n) => gapOf(c, null, s, { tokens: { collections: both } })('tip.visible', { library: n, drawn: null });
      ok('the settings a store is read under carry why each boolean is left out: a one-mode one is a difference, a theme\'s excused by its page switch; none left out, the settings say nothing',
        gap('Show/Tip') === null && gap('Show/Glow') === 'visibility-page-switch' && JSON.stringify(s.booleansLeftOut) === '{"Show/Glow":"page-switch"}' && !('booleansLeftOut' in at({ Flat: flat })), JSON.stringify([gap('Show/Tip'), gap('Show/Glow'), s.booleansLeftOut]));
    } finally { fs.rmSync(root, { recursive: true, force: true }); } }
  ok('two names of one custom property are the gap only where they are one token, the same in every mode (the token build\'s dedupe); at other values, a difference',
    gt(same)('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === 'one-css-name' && leftToCode(c, null, undefined, { tokens: same })('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' })
    && gt(apart)('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === null && gt(same)('tip.layout.padding.start', { library: 'Space050', drawn: 'Space025' }) === null);
  // (a layer that says which collection it bound a name from is held to that holding: another library's copy the same in
  // every mode is one token with the local one; a name the layer says it took from a collection that does not hold it, none)
  const two = { collections: { Local: { modes: ['M'], values: { M: { Space025: 2 } } }, Remote: { remote: true, modes: ['M'], values: { M: { '⚠️ Space025': 2, Space025: 2 } } } } };
  const sayAt = (col) => gapOf({ ...c, anatomy: { ...c.anatomy, tip: { ...c.anatomy.tip, collections: { '⚠️ Space025': col } } } }, null, undefined, { tokens: two });
  ok('two names of one custom property, the layer saying the collection: held to that collection\'s holding',
    sayAt('Remote')('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === 'one-css-name' && sayAt('Elsewhere')('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === null);
  // (a collection a variant sets on the layer, `tip.collections`, which carries one the base leaves to its component, is
  // the layer's holding as much as one its base says)
  const setAt = (col) => gapOf({ ...c, variants: [...(c.variants || []), { when: { state: 'focus' }, set: { 'tip.collections': { '⚠️ Space025': col } } }] }, null, undefined, { tokens: two });
  ok('…a collection a variant sets on the layer is its holding too',
    setAt('Remote')('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === 'one-css-name' && setAt('Elsewhere')('tip.layout.padding.start', { library: '⚠️ Space025', drawn: 'Space025' }) === null);
  // (modes only pointer states set where the row was found, roundTrip's `pointer`: the gap; modes found apart from them stay a difference)
  const cm = { ...c, variants: [...c.variants, { when: { state: 'focus' }, set: { 'root.modes': { theme: 'a' } } }] }, gm = gapOf(cm);
  ok('variable modes only a pointer state sets are left to code; any other mode row is a difference', gm('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) === 'pointer-modes'
    && leftToCode(cm)('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) && gm('root.modes', { library: { theme: 'a' }, drawn: null }) === null && gm('root.width', { library: 1, drawn: 2, pointer: true }) === null
    // (and only at a value a pointer state's variant sets on that layer: another value, or none set, stays a difference)
    && gm('root.modes', { library: { theme: 'b' }, drawn: null, pointer: true, rest: null }) === null && g('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) === null
    && gm('root.modes.theme', { library: 'a', drawn: null, pointer: true, rest: null }) === 'pointer-modes'
    // (modes of several keys match in any key order)
    && gapOf({ ...c, variants: [{ when: { state: 'focus' }, set: { 'root.modes': { theme: 'a', density: 'b' } } }] })('root.modes', { library: { density: 'b', theme: 'a' }, drawn: null, pointer: true, rest: null }) === 'pointer-modes'
    // (review of 2026-11-27: code holds modes as attributes, so at a pointer combination it is entitled to the rest's
    // alone; other modes drawn there are code's, a difference, and a row with no rest to hold them to stays one too)
    && gm('root.modes', { library: { theme: 'a' }, drawn: { theme: 'z' }, pointer: true, rest: null }) === null && gm('root.modes.theme', { library: 'a', drawn: 'z', pointer: true, rest: 'r' }) === null
    && gm('root.modes.theme', { library: 'a', drawn: 'r', pointer: true, rest: 'r' }) === 'pointer-modes' && gm('root.modes', { library: { theme: 'a' }, drawn: { theme: 'r' }, pointer: true, rest: { theme: 'r' } }) === 'pointer-modes'
    && gm('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true }) === null);
  // (a layer's name only a pointer state gives, the design renaming a part at hover: the markup names a part by its
  // attributes, which no pointer state changes, so code is entitled to the rest's name there where the sheet cannot state
  // it (a state with no pseudo-class); one found at rest, or drawn otherwise than the rest's, stays a difference)
  // (2026-12-12, S2 F43: where the sheet states it at the state, to-code pointerNamesOf, it is read there: a row is a
  // difference; the root stays the gap, its hooks maybe on a host its rule does not reach)
  { const cn = { ...c, anatomy: { ...c.anatomy, box: { kind: 'container', parent: 'root', name: 'Box' } }, variants: [...c.variants, { when: { state: 'focus' }, set: { 'box.name': 'Box (Beta)' } }] }, none = { ...(await import('./to-code.mjs')).HOUSE, pseudoClasses: {} }, gn = gapOf(cn, null, none);
    ok('a name only a pointer state gives is left to code where the reading drew the rest\'s there and the sheet cannot state it; any other name row is a difference',
      gn('box.name', { library: 'Box (Beta)', drawn: 'Box', pointer: true, rest: 'Box' }) === 'pointer-name' && leftToCode(cn, null, none)('box.name', { library: 'Box (Beta)', drawn: 'Box', pointer: true, rest: 'Box' })
      && gn('box.name', { library: 'Box (Beta)', drawn: 'Box' }) === null && gn('box.name', { library: 'Box (Beta)', drawn: 'Other', pointer: true, rest: 'Box' }) === null
      && gn('box.name', { library: 'Box (Beta)', drawn: 'Box', pointer: true }) === null);
    ok('…and where the sheet states it at that state, a row there is a difference; the root\'s stays the gap', gapOf(cn)('box.name', { library: 'Box (Beta)', drawn: 'Box', pointer: true, rest: 'Box' }) === null && gapOf({ ...cn, variants: [...c.variants, { when: { state: 'focus' }, set: { 'root.name': 'R' } }] })('root.name', { library: 'R', drawn: 'Root', pointer: true, rest: 'Root' }) === 'pointer-name'); }
  // (2026-11-26, a link's press: a pointer state's variant that adds a part again carries only the modes it says, none
  // where it says none; the part's modes another variant set are not drawn there)
  { const ca = { ...c, anatomy: { ...c.anatomy, icon: { kind: 'instance', parent: 'root', component: 'Icon', modes: { theme: 'link' } } }, variants: [...c.variants, { when: { state: 'focus' }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' } } }] };
    ok('modes a pointer state\'s variant drops by adding the part again are left to code; modes it adds with are, at that value',
      gapOf(ca)('icon.modes', { library: null, drawn: { theme: 'link' }, pointer: true, rest: { theme: 'link' } }) === 'pointer-modes' && ((cb) => gapOf(cb)('icon.modes.theme', { library: null, drawn: 'link', pointer: true, rest: 'link' }) === 'pointer-modes')({ ...ca, variants: [...c.variants, { when: { state: 'focus' }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon', modes: { d: 'a' } } } }] }) && gapOf(ca)('icon.modes', { library: null, drawn: { theme: 'link' } }) === null); }
  // (modes of a collection the token build declares nothing under, at any mode (a boolean collection's): the sheet states
  // them at the state as the part's own custom property (to-code pointerModesOf `stated`), read there, so a row there is
  // a difference; with no build to ask, and at a state with no pseudo-class, it stays pointer-modes)
  { const { HOUSE } = await import('./to-code.mjs'), built = { ...HOUSE, modeTokens: { density: { b: [['--gap', '4px', null]] } } };
    const gb = gapOf(cm, null, built), gd = gapOf({ ...c, variants: [{ when: { state: 'focus' }, set: { 'root.modes': { theme: 'a', density: 'b' } } }] }, null, built);
    ok('variable modes a pointer state sets, of a collection the token build writes nothing for, are stated by the sheet, so a row is a difference',
      gb('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) === null && gb('root.modes.theme', { library: 'a', drawn: null, pointer: true, rest: null }) === null
      && gd('root.modes', { library: { theme: 'a', density: 'b' }, drawn: null, pointer: true, rest: null }) === null
      && gm('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) === 'pointer-modes'
      && gapOf(cm, null, { ...built, pseudoClasses: {} })('root.modes', { library: { theme: 'a' }, drawn: null, pointer: true, rest: null }) === 'pointer-modes'); }
  ok('every gap id is described', ['pointer-only-part', 'path-radius', 'one-css-name', 'unexposed-override', 'exposed-unforwarded', 'pointer-with', 'pointer-modes', 'visibility-page-switch', 'visibility-two-collections', 'visibility-mode-without-value', 'placed-own-look', 'inside-foreign', 'foreign-own', 'unbound-prop'].every((id) => typeof GAPS[id] === 'string'));
  ok('leftToCode is gapOf said as yes or no', leftToCode(c)('picker/hint') === true && leftToCode(c)('root.width') === false); }

// a count derived from an accepted leg (`self strict`) that accepted.json does not hold yet is said, never failed on: it
// is new bookkeeping, not a rise; a base leg absent still fails, as a Figma leg drawn since its accept does
{ const now = { self: { a: 1 }, 'self strict': { a: 4 }, figma: { a: 2 } }, acc = { self: { a: 1 } };
  const w = worse(now, acc);
  ok('--check: a derived count absent from accepted.json is not a failure; a base leg absent still is', !w.some((x) => /self strict/.test(x)) && w.some((x) => /figma a: newly measured/.test(x)));
  ok('--check: the derived count not yet accepted is said', unaccepted(now, acc).some((x) => /self strict: not yet accepted \(1 component/.test(x)) && !unaccepted(now, { ...acc, 'self strict': { a: 4 } }).length); }
// a stored reading with no `assisted` is untagged; one with tags carries them
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const comps = path.join(home, 'components', 'tag');
  fs.mkdirSync(comps, { recursive: true });
  const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  for (const d of [path.join(home, 'parity', 'from-code'), path.join(home, 'round-trip', 'self', 'from-code'), path.join(home, 'round-trip', 'self2', 'from-code')]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(home, 'parity', 'from-code', 'tag.json'), JSON.stringify({ of: hashOf(c), unread: 0, asFigma: c }));
  fs.writeFileSync(path.join(home, 'round-trip', 'self', 'from-code', 'tag.json'), JSON.stringify({ unread: 0, assisted: { 'component-name': ['component'] }, asFigma: c }));
  fs.writeFileSync(path.join(home, 'round-trip', 'self2', 'from-code', 'tag.json'), JSON.stringify({ unread: 0, assisted: {}, asFigma: c }));
  fresh(home, c);
  const m = measure(where);
  ok('measure: a stored reading without `assisted` is untagged, one with it carries its tags',
    m.legs.browser.tag.untagged === true && !isStrict(m.legs.browser.tag) && isSame(m.legs.browser.tag)
    && m.legs.self.tag.assisted['component-name'][0] === 'component' && !isStrict(m.legs.self.tag) && isSame(m.legs.self.tag) && isStrict(m.legs.second.tag));
  fs.rmSync(home, { recursive: true, force: true }); }
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-'));
  const comps = path.join(home, 'components', 'tag');
  fs.mkdirSync(comps, { recursive: true });
  const c = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  fs.writeFileSync(path.join(comps, 'contract.json'), JSON.stringify(c));
  fs.mkdirSync(path.join(home, 'round-trip', 'self', 'from-code'), { recursive: true });
  fs.writeFileSync(path.join(home, 'round-trip', 'self', 'from-code', 'tag.json'), JSON.stringify({ unread: 0, assisted: {}, declared: ['component-name'], asFigma: c }));
  fresh(home, c);
  const m = measure({ projectDir: home, paths: { components: path.join(home, 'components') } });
  ok('measure: what the code declares (its module\'s label) is carried as declared, kept out of assisted; the verdict counts it as identified',
    JSON.stringify(m.legs.self.tag.declared) === JSON.stringify(['component-name']) && isStrict(m.legs.self.tag)
    && identifiedNote(Object.entries(m.legs.self)) === '; 1 identified by the code\'s own label' && identifiedNote([['x', { rows: [] }]]) === '');
  fs.rmSync(home, { recursive: true, force: true }); }
// a prop a placed component declares and drives no layer with (no layer references it, the spec's links) is the library's
// defect, unbound-prop: counted apart with what the library holds back, never among the differences. Only where the spec
// shows its plugin read links (some recorded, or a walked layer's `index`): an older spec says nothing of them
{ const tree = (index) => ({ name: 'Indicator', type: 'COMPONENT', children: [{ name: 'Label', type: 'TEXT', text: '50', ...(index ? { index: 0 } : {}) }] });
  ok('unboundProps: a text, boolean or swap prop no link names, only where the spec shows links were read',
    [...unboundProps({ props: { Label: 'TEXT', Size: ['S', 'L'] }, default: tree(true) })].join() === 'Label'
    && [...unboundProps({ props: { Label: 'TEXT', Show: 'BOOLEAN' }, links: { Show: { kind: 'visible', layers: [['Label']] } }, variants: [tree(false)] })].join() === 'Label'
    && !unboundProps({ props: { Label: 'TEXT' }, links: { Label: { kind: 'characters', layers: [['Label']] } }, default: tree(true) }).size
    && !unboundProps({ props: { Label: 'TEXT' }, default: tree(false) }).size && !unboundProps(null).size);
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-unbound-'));
  const ind = { contract: 1, component: 'Indicator', props: { label: { type: 'string', figma: 'Label' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '50' } }, variants: [] };
  const bar = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, ind: { kind: 'instance', parent: 'root', component: 'Indicator', with: { Label: '0' } } }, variants: [] };
  const write = (f, x) => { fs.mkdirSync(path.dirname(path.join(home, f)), { recursive: true }); fs.writeFileSync(path.join(home, f), JSON.stringify(x)); };
  write('components/indicator/contract.json', ind); write('components/bar/contract.json', bar);
  write('round-trip/self/from-code/bar.json', { unread: 0, assisted: {}, asFigma: { ...bar, anatomy: { ...bar.anatomy, ind: { kind: 'instance', parent: 'root', component: 'Indicator' } } } });
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  write('components/indicator/figma.json', { name: 'Indicator', props: { Label: 'TEXT' }, default: tree(true), variants: [] });
  fresh(home, bar, 'bar');
  const m = measure(where, ['bar']).legs.self.bar;
  write('components/indicator/figma.json', { name: 'Indicator', props: { Label: 'TEXT' }, default: tree(false), variants: [] });
  const old = measure(where, ['bar']).legs.self.bar;
  ok('measure: a placed instance given a prop its component binds to nothing is unbound-prop, the library\'s; with an older spec it stays a difference',
    !m.rows.length && m.left.length === 1 && m.left[0].gap === 'unbound-prop' && m.left[0].at === 'ind.with' && isSameApartFromLibrary(m) && !isSame(m)
    && old.rows.length === 1 && old.rows[0].at === 'ind.with' && !old.left.length);
  const g = gapOf(bar, (n) => (n === 'Indicator' ? ind : null), undefined, { specOf: () => ({ props: { Label: 'TEXT', Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Icon']] } } }) });
  ok('gapOf: only props each unbound, given otherwise than the reading has them; a bound one beside them stays a difference',
    g('ind.with', { library: { Label: '0' }, drawn: null }) === 'unbound-prop' && leftToCode(bar, (n) => (n === 'Indicator' ? ind : null), undefined, { specOf: () => ({ props: { Label: 'TEXT' }, default: tree(true) }) })('ind.with.Label', { library: '0', drawn: null })
    && g('ind.with', { library: { Label: '0', Icon: 'Star' }, drawn: null }) === null && g('ind.with', { library: { Label: '0', Icon: 'Star' }, drawn: { Icon: 'Star' } }) === 'unbound-prop'
    && g('ind.with.Icon', { library: 'Star', drawn: null }) === null && gapOf(bar, (n) => (n === 'Indicator' ? ind : null))('ind.with', { library: { Label: '0' }, drawn: null }) === null);
  fs.rmSync(home, { recursive: true, force: true }); }
// S2 I9 review: a swap an instance gives a layer its own boolean hides there (a list item's divider type, its divider shown
// by "Show divider", given false) is no gap: the code carries it on the element (to-markup hiddenSwap) and a reading takes
// it back, so one read as none is the toolkit's to fix, a difference, never set aside
{ const item = { component: 'Item', props: { showDivider: { type: 'boolean', default: false, figma: 'Show divider', shows: ['divider'] }, swapDivider: { type: 'instance', figma: 'Swap divider', swaps: ['divider'] } },
    anatomy: { root: { kind: 'container' }, divider: { kind: 'instance', parent: 'root', component: 'Rule' } }, variants: [] };
  const list = { contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container' },
    a: { kind: 'instance', parent: 'root', component: 'Item', with: { 'Show divider': false, 'Swap divider': 'Rule/Inset' } } }, variants: [] };
  const row = { library: 'Rule/Inset', drawn: null, whens: [{}] };
  ok('gapOf: a swap given to a layer the instance\'s own boolean hides is no gap, a difference the code carries',
    gapOf(list, (n) => (n === 'Item' ? item : null))('a.with.Swap divider', row) === null && !('hidden-swap' in GAPS)
    && !leftToCode(list, (n) => (n === 'Item' ? item : null))('a.with.Swap divider', row)); }
// 2026-11-26: an override of a nested instance the placed component exposes is the toolkit's (exposed-unforwarded); the
// same on one it does not expose is the library's (unexposed-override)
{ const main = (exposed) => ({ component: 'Item', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', with: { Toggled: 'False' }, ...(exposed && { exposed: true }) } }, variants: [] });
  const c = { contract: 1, component: 'Toggle', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item' }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Switch', with: { Toggled: 'True' } } }, variants: [] };
  const sw = { component: 'Switch', props: { toggled: { type: 'enum', values: ['false', 'true'], default: 'false', figma: 'Toggled', figmaValues: ['False', 'True'] } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const M = (e) => (n) => ({ Item: main(e), Switch: sw })[n] || null;
  ok('an exposed instance\'s overridden prop is left to code as exposed-unforwarded, an unexposed one\'s as unexposed-override',
    leftToCode(c, M(true))('item/sw.with.Toggled', { library: 'True', drawn: 'False' }) && gapOf(c, M(true))('item/sw.with.Toggled', { library: 'True', drawn: 'False' }) === 'exposed-unforwarded'
    && gapOf(c, M(false))('item/sw.with.Toggled', { library: 'True', drawn: 'False' }) === 'unexposed-override'
    // (review of 2026-11-27: only where the reading drew the item's own prop there; another drawn is code's, a difference)
    && gapOf(c, M(true))('item/sw.with.Toggled', { library: 'True', drawn: 'Maybe' }) === null && gapOf(c, M(false))('item/sw.with', { library: { Toggled: 'True' }, drawn: { Toggled: 'Maybe' } }) === null);
  // (2026-12-11, review of the no-guess change: a flag, derive's boolean axis with no figmaValues, is at its rest by Figma's
  // own False, which the walk states by omission; matched exactly, never by case, and one prop's key another's Figma name
  // is no combination of ours)
  const flagSw = { ...sw, props: { toggled: { type: 'boolean', default: false, axis: true, figma: 'Toggled' } } }, F = (n) => ({ Item: { ...main(false), anatomy: { ...main(false).anatomy, sw: { kind: 'instance', parent: 'root', component: 'Switch' } } }, Switch: flagSw })[n] || null;
  ok('gapOf: a placed flag drawn at its rest, False, is unstated as its default false; true or another case is not',
    gapOf(c, F)('item/sw.with', { library: { Toggled: 'True' }, drawn: { Toggled: 'False' } }) === 'unexposed-override' && gapOf(c, F)('item/sw.with', { library: { Toggled: 'True' }, drawn: { Toggled: 'false' } }) === null,
    [gapOf(c, F)('item/sw.with', { library: { Toggled: 'True' }, drawn: { Toggled: 'False' } }), gapOf(c, F)('item/sw.with', { library: { Toggled: 'True' }, drawn: { Toggled: 'false' } })]); }
// (and a component swapped into an exposed instance: its insides left to code, as on an unexposed one; review of 2026-11-26)
{ const main = (exposed) => ({ component: 'Item', props: {}, anatomy: { root: { kind: 'container' }, sw: { kind: 'instance', parent: 'root', component: 'Switch', ...(exposed && { exposed: true }) } }, variants: [] });
  const c = { contract: 1, component: 'Toggle', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item' }, 'item/sw': { kind: 'instance', parent: 'item', component: 'Checkbox', key: 'K' }, 'item/sw/box': { kind: 'container', parent: 'item/sw', width: 16 } }, variants: [] };
  const g = (e) => gapOf(c, (n) => (n === 'Item' ? main(e) : null));
  ok('a swap into an exposed instance leaves its insides as a swap into an unexposed one does; to a component the library does not hold, its key and modes stay rows',
    g(true)('item/sw/box.width') === 'inside-foreign' && g(false)('item/sw/box.width') === 'inside-foreign' && ['item/sw.key', 'item/sw.modes'].every((at) => g(true)(at, { library: 'K', drawn: 'J' }) === null && g(false)(at, { library: 'K', drawn: 'J' }) === null));
  // (review of 2026-11-27: the swap into an exposed instance is the toolkit's to forward, exposed-unforwarded, only where
  // the reading drew the swapped-in component's own look; into an unexposed one, its look is a difference)
  const box = { component: 'Checkbox', props: {}, anatomy: { root: { kind: 'container', radius: 2 } }, variants: [] };
  const h = (e) => gapOf(c, (n) => ({ Item: main(e), Checkbox: box })[n] || null);
  ok('a swap into an exposed instance is exposed-unforwarded only where the reading drew the swapped-in component\'s own look; into an unexposed one, a difference',
    h(true)('item/sw.modes', { library: { a: 'b' }, drawn: null }) === 'exposed-unforwarded' && h(false)('item/sw.modes', { library: { a: 'b' }, drawn: null }) === null
    && h(true)('item/sw.radius', { library: 8, drawn: 2 }) === 'exposed-unforwarded' && h(false)('item/sw.radius', { library: 8, drawn: 2 }) === null
    && h(true)('item/sw.radius', { library: 8, drawn: 5 }) === null && h(false)('item/sw.key', { library: 'K', drawn: 'J' }) === null
    // (second review: inside it, none read is a row; and a swapped-in component the library does not hold keeps its layout a row)
    && gapOf(c, (n) => ({ Item: main(false), Checkbox: { ...box, anatomy: { ...box.anatomy, box: { kind: 'container', parent: 'root', width: 16 } } } })[n] || null)('item/sw/box.width', { library: 16, drawn: null }) === null
    && ((c2) => gapOf(c2, (n) => (n === 'Item' ? main(false) : null))('item/sw.layout', { library: { direction: 'row' }, drawn: null }) === null && gapOf(c2, (n) => (n === 'Item' ? main(false) : null))('item/sw.layout.gap', { library: 4, drawn: 8 }) === null)({ ...c, anatomy: { ...c.anatomy, 'item/sw': { ...c.anatomy['item/sw'], layout: { direction: 'row', gap: 4 } } } })); }
// (review of 2026-11-27: the placed main's own is the one at each combination's props, as rows merge combinations: a
// list placed Small at size s draws its item Small, which code may draw there; a size no combination places is code's)
{ const item = { contract: 1, component: 'Item', props: { size: { type: 'enum', values: ['l', 's'], default: 'l', figma: 'Size', figmaValues: ['L', 'S'] } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const list = { contract: 1, component: 'List', props: { size: { type: 'enum', values: ['l', 's'], default: 'l', figma: 'Size', figmaValues: ['L', 'S'] } }, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', with: { Size: 'L' } } },
    variants: [{ when: { size: 's' }, set: { 'item.with': { Size: 'S' } } }] };
  const drop = { contract: 1, component: 'Drop', props: { size: { type: 'enum', values: ['l', 's'], default: 'l' } }, anatomy: { root: { kind: 'container' }, list: { kind: 'instance', parent: 'root', component: 'List', with: { Size: 'L' } }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item', with: { Size: 'L', Type: 'Multi' } } },
    variants: [{ when: { size: 's' }, set: { 'list.with': { Size: 'S' } } }] };
  const g = gapOf(drop, (n) => ({ List: list, Item: item })[n] || null);
  ok('an override no prop passes is held to the placed main\'s own at every combination\'s props: the item Small where the list is placed Small; a value no combination places stays a difference',
    g('list/item.with.Size', { library: 'L', drawn: 'S', whens: [{ size: 's' }] }) === 'unexposed-override' && g('list/item.with.Size', { library: 'L', drawn: 'M', whens: [{ size: 's' }] }) === null
    // (second review: at the row's own combinations only: Small drawn where the list is placed Large is code's; a row with
    // no combinations is held at the default one)
    && g('list/item.with.Size', { library: 'L', drawn: 'S', whens: [{ size: 'l' }] }) === null && g('list/item.with.Size', { library: 'L', drawn: 'S', whens: [{ size: 's' }, { size: 'l' }] }) === null && g('list/item.with.Size', { library: 'L', drawn: 'S' }) === null
    // (third review: a combination whose value none of ours matches is no combination of ours: no excuse)
    && g('list/item.with.Size', { library: 'S', drawn: 'L', whens: [{ size: 'l' }] }) === 'unexposed-override' && g('list/item.with.Size', { library: 'S', drawn: 'L', whens: [{ size: 'xl' }] }) === null); }
// (and a part a swap the placed component's prop passes put there, kept under the swapped-out part's name where the
// library holds no main for the target: held to that part, so code drawing the swapped icon where the main does is excused)
{ const button = { contract: 1, component: 'Button', props: { icon: { type: 'instance', figma: 'Swap icon', swaps: ['icon/add'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root' }, 'icon/add': { kind: 'instance', parent: 'icon', component: 'Add', width: 16 } }, variants: [] };
  const note = { contract: 1, component: 'Note', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Swap icon': 'Close' } }, 'b/icon': { kind: 'container', parent: 'b' }, 'b/icon/close': { kind: 'instance', parent: 'b/icon', component: 'Close', exposed: true, width: 20 } }, variants: [] };
  const g = gapOf(note, (n) => (n === 'Button' ? button : null));
  ok('a part a passed swap put there is held to the swapped-out part the placed main draws: drawn where the main draws it, left to code',
    g('b/icon/close', { library: null, drawn: { kind: 'instance', component: 'Close' } }) === 'unexposed-override'
    && gapOf({ ...note, anatomy: { ...note.anatomy, b: { kind: 'instance', parent: 'root', component: 'Button' } } }, (n) => (n === 'Button' ? button : null))('b/icon/close', { library: null, drawn: { kind: 'instance', component: 'Close' } }) === null);
  // (the swapped-in part is the one by its whole name, never its last segment: another set's glyph of the same name is
  // another component; and by key where both carry one. 2026-12-20: the swap names its target by the key stated beside
  // its value, never by a name built from the main's own icon's folder)
  const filled = { ...button, anatomy: { ...button.anatomy, 'icon/add': { ...button.anatomy['icon/add'], component: 'Filled/Add' } } };
  const { 'b/icon/close': _close, ...rest } = note.anatomy;
  const placedWith = (component, key) => ({ ...note, anatomy: { ...rest, b: { ...note.anatomy.b, with: { 'Swap icon': 'Check' }, withKeys: { 'Swap icon': 'kc' } }, 'b/icon/check': { kind: 'instance', parent: 'b/icon', component, exposed: true, ...(key && { key }) } } });
  const G = (n, main) => gapOf(n, (x) => (x === 'Button' ? main : null));
  const row = { library: null, drawn: { kind: 'instance', component: 'Check' } };
  const keyed = { ...button, anatomy: { ...button.anatomy, 'icon/plus': { kind: 'instance', parent: 'icon', component: 'Plus', key: 'k1' } } };
  const plus = (key) => ({ ...note, anatomy: { ...rest, b: { kind: 'instance', parent: 'root', component: 'Button' }, 'b/icon/more': { kind: 'instance', parent: 'b/icon', component: 'Plus', key } } });
  ok('a part a passed swap put there is matched by its whole name, and by key where both carry one',
    G(placedWith('Filled/Check', 'kc'), filled)('b/icon/check', row) === 'unexposed-override' && G(placedWith('Outlined/Check', 'ko'), filled)('b/icon/check', row) === null
    && G(plus('k1'), keyed)('b/icon/more', { library: null, drawn: { kind: 'instance', component: 'Plus' } }) === 'unexposed-override' && G(plus('k2'), keyed)('b/icon/more', { library: null, drawn: { kind: 'instance', component: 'Plus' } }) === null
    // (one-sided: the main's part carries a key, the instance none; a name is no proof: no match)
    && G(plus(undefined), keyed)('b/icon/more', { library: null, drawn: { kind: 'instance', component: 'Plus' } }) === null); }
// the library tier's stored state (stored-state.mjs): each predicate excuses only the row Figma gives in place of the
// library's stored value, and never a near miss
{ const { storedGap: sg0, textWidths, boundValues } = await import('./stored-state.mjs');
  const storedGap = (...a) => { const f = sg0(...a); return (at, row) => { const r = f(at, row); if (r) seenGaps.add(r); return r; }; };
  const empty = { name: 'Label', type: 'FRAME', w: 40, h: 8, layout: 'HORIZONTAL', pad: [10, 10, 10, 10], sizing: 'FIXED/FIXED', children: [] };
  const spec = (kids, top = {}) => ({ name: 'C', props: {}, variants: [{ name: 'State=A', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 320, h: 1, ...top, children: kids }] });
  // (a frame stored below its padding, centring a lone layer it spaces between, or giving its centre-stroked lines room, is on Figma's legacy auto layout, which
  // the drawing reproduces from a clone of the library's own frame (to-figma's legacy seed): no tier excuses its rows, the
  // clamp's size, its knock-ons or the contract's own row, wherever no legacy frame could be found to draw it from)
  { const g = storedGap(spec([empty]), { anatomy: {} });
    const c = { anatomy: { root: { kind: 'container' }, label: { kind: 'container', parent: 'root', layout: { direction: 'row', padding: { top: 10, end: 10, bottom: 10, start: 10 } }, width: 40, height: 8 } }, hugHeld: { 'label.height': [{}] } };
    const bar = storedGap(spec([{ name: 'Trail', type: 'FRAME', w: 48, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], align: 'SPACE_BETWEEN/CENTER', sizing: 'FIXED/FIXED', children: [{ name: 'Avatar', type: 'INSTANCE', w: 32, h: 32, x: 8 }] }]), { anatomy: {} });
    ok('a legacy auto layout frame\'s rows are no stored gap: below its padding, the clamp\'s knock-ons, the contract\'s own row, a lone layer stored centred',
      g('State=A/Label.h', { library: 8, drawn: 20 }) === null && storedGap(spec([{ ...empty, sizing: 'FIXED/HUG' }]), { anatomy: {} })('State=A/Label.h', { library: 8, drawn: 20 }) === null
      && storedGap(spec([]), c)('label.height', { library: 8, drawn: 20 }) === null && storedGap(spec([]), c)('label.height', { library: 8, drawn: 'hug' }) === null
      && bar('State=A/Trail/Avatar.x', { library: 8, drawn: 0 }) === null); }
  const line = { name: 'Divider', type: 'LINE', w: 320, h: 0, strokeAlign: 'CENTER' };
  const hug = { strokesInLayout: true, sizing: 'FIXED/HUG' }, ls = storedGap(spec([{ ...line, y: 1 }], hug), { anatomy: {} });
  ok('a frame whose centre-stroked lines the library stores with room is on the legacy auto layout, which the drawing reproduces: no stored gap',
    ls('State=A.h', { library: 1, drawn: 0 }) === null && ls('State=A/Divider.y', { library: 1, drawn: 0 }) === null);
  const slot = { props: { title: { type: 'string', default: 'Title' }, content: { type: 'slot', figma: 'S' } }, anatomy: { root: { kind: 'container' }, s: { kind: 'slot', parent: 'root', content: '{content}' }, 's/t': { kind: 'text', parent: 's', content: '{title}' }, u: { kind: 'text', parent: 'root', content: '{title}' } } };
  const sg = storedGap(spec([]), slot);
  // (a slot no slot property names is drawn as a frame, where a link is the drawing's to make: never excused)
  ok('stored-slot-link: a slot drawn as a frame (no slot property names it) excuses nothing',
    storedGap(spec([]), { ...slot, props: { title: slot.props.title } })('s/t.content', { library: '{title}', drawn: 'Title' }) === null);
  ok('stored-slot-link: a text a property sets, inside a slot, drawn with its default words, is the library\'s; outside a slot, or with other words, ours',
    sg('s/t.content', { library: '{title}', drawn: 'Title' }) === 'stored-slot-link' && sg('u.content', { library: '{title}', drawn: 'Title' }) === null && sg('s/t.content', { library: 'Title', drawn: 'Other' }) === null
    && sg('s/t.content', { library: '{title}', drawn: 'Other words' }) === null);
  // a part inside a slot a boolean shows (2026-12-08: a menu item's supporting text, stored shown, drawn hidden, and its
  // slot's hug and place with it): Figma refuses the visibility link on a slot's sublayer, so the drawing keeps the default
  { const c = { props: { show: { type: 'boolean', default: false, figma: 'Show', shows: ['s/sub'] }, on: { type: 'boolean', default: true, shows: ['u'] }, content: { type: 'slot', figma: 'S' } },
      anatomy: { root: { kind: 'container' }, s: { kind: 'slot', parent: 'root', content: '{content}' }, 's/sub': { kind: 'text', parent: 's' }, u: { kind: 'text', parent: 'root' } } };
    const kids = [{ name: 'Label', type: 'TEXT', h: 24 }, { name: 'Sub', type: 'TEXT', h: 20 }];
    const st = { name: 'Item', links: { Show: { kind: 'visible', layers: [['Row', 'Content', 'Sub']] } }, variants: [{ name: 'Show=True', type: 'COMPONENT', children: [{ name: 'Row', type: 'FRAME', layout: 'HORIZONTAL', align: 'MIN/CENTER', h: 40, children: [{ name: 'Content', type: 'SLOT', layout: 'VERTICAL', sizing: 'FILL/HUG', gap: 0, h: 44, children: kids }] }] }] };
    const g = storedGap(st, c), shown = { kind: 'text' };
    ok('stored-slot-link: a part inside a slot a boolean shows, drawn at the default, is the library\'s: the part, the stored layer, the slot\'s hug and its centred place',
      g('s/sub', { library: shown, drawn: null }) === 'stored-slot-link' && g('Show=True/Row/Content/Sub', { library: { kind: 'TEXT' }, drawn: null }) === 'stored-slot-link'
      && g('Show=True/Row/Content.h', { library: 44, drawn: 24 }) === 'stored-slot-link' && g('Show=True/Row/Content.y', { library: -2, drawn: 8 }) === 'stored-slot-link', [g('s/sub', { library: shown, drawn: null })]);
    ok('…and nothing else: outside a slot, drawn otherwise than the default, a slot moved by another amount, a layer no boolean shows, ours',
      g('u', { library: null, drawn: shown }) === null && g('s/sub', { library: null, drawn: shown }) === null
      && g('Show=True/Row/Content.h', { library: 44, drawn: 30 }) === null && g('Show=True/Row/Content.y', { library: -2, drawn: 5 }) === null
      && g('Show=True/Row/Content/Label', { library: { kind: 'TEXT' }, drawn: null }) === null && g('Show=True/Row/Content/Sub.w', { library: 40, drawn: 30 }) === null);
    // (review: the stored layer and the slot's hug only where the boolean's default hides the layer: one shown by default,
    // drawn absent, is a real miss; and only in a variant that shows it)
    const on = storedGap(st, { ...c, props: { ...c.props, show: { ...c.props.show, default: true } } });
    ok('…never where the boolean\'s default shows the layer: a missing one there is ours, its slot\'s hug with it',
      on('Show=True/Row/Content/Sub', { library: { kind: 'TEXT' }, drawn: null }) === null && on('Show=True/Row/Content.h', { library: 44, drawn: 24 }) === null
      && storedGap({ ...st, variants: [{ ...st.variants[0], name: 'Show=False' }] }, c)('Show=False/Row/Content/Sub', { library: { kind: 'TEXT' }, drawn: null }) === null); }
  // (a dash on a layer painting no stroke is no tier: geometry never compares it, spec.cjs strokeEffect)
  const dash = storedGap(spec([{ name: 'Bg', type: 'RECTANGLE', dashed: [1, 2], fills: ['c'] }]), { anatomy: {} });
  ok('a dash or a stroke weight on a layer with no stroke is no stored gap: what draws nothing is no row at all', dash('State=A/Bg.dashed', { library: [1, 2], drawn: null }) === null && dash('State=A/Bg.bindings.strokeWeight', { library: ['Stroke/1', 'Stroke/1', 'Stroke/1', 'Stroke/1'], drawn: null }) === null);
  { const words = { type: 'TEXT', textAutoResize: 'WIDTH_AND_HEIGHT', textStyle: 'literal', text: '● ●', fontFamily: 'F', fontStyle: 'R', fontSize: 6, letterSpacing: '0.16' };
    const tw = textWidths([{ name: 'Base', variants: [{ name: 'Base', type: 'COMPONENT', children: [{ ...words, name: 'Hidden', w: 112 }] }] }]);
    const inst = (kids, sizing = 'HUG/FIXED') => storedGap(spec([{ name: 'Base', type: 'INSTANCE', w: 72, sizing, layout: 'HORIZONTAL', children: kids }]), { anatomy: {} }, { textWidth: tw });
    const g = inst([{ ...words, name: 'Hidden', w: 72 }]);
    ok('stored-text-measure: an instance\'s auto-width text stored at another width than the library\'s own, drawn at the own, is the library\'s, and its hugging frame by the same change; elsewhere ours',
      g('State=A/Base/Hidden.w', { library: 72, drawn: 112 }) === 'stored-text-measure' && g('State=A/Base.w', { library: 72, drawn: 112 }) === 'stored-text-measure'
      && g('State=A/Base/Hidden.w', { library: 72, drawn: 100 }) === null && g('State=A/Base.w', { library: 72, drawn: 120 }) === null
      && inst([{ ...words, name: 'Hidden', w: 72 }], 'FIXED/FIXED')('State=A/Base.w', { library: 72, drawn: 112 }) === null
      && inst([{ ...words, name: 'Hidden', w: 72, textAutoResize: 'HEIGHT' }])('State=A/Base/Hidden.w', { library: 72, drawn: 112 }) === null
      && inst([{ ...words, text: 'other', name: 'Hidden', w: 72 }])('State=A/Base/Hidden.w', { library: 72, drawn: 112 }) === null
      && storedGap(spec([{ ...words, name: 'Hidden', w: 72 }]), { anatomy: {} }, { textWidth: tw })('State=A/Hidden.w', { library: 72, drawn: 112 }) === null
      && inst([{ ...words, textStyle: 'Body', name: 'Hidden', w: 72 }])('State=A/Base/Hidden.w', { library: 72, drawn: 112 }) === null
      && inst([{ ...words, textCase: 'UPPER', name: 'Hidden', w: 72 }])('State=A/Base/Hidden.w', { library: 72, drawn: 112 }) === null
      && inst([{ name: 'Box', type: 'FRAME', sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', children: [{ ...words, name: 'Hidden', w: 72 }] }])('State=A/Base.w', { library: 72, drawn: 112 }) === null
      && inst([{ ...words, name: 'Hidden', w: 72, absolute: true }])('State=A/Base.w', { library: 72, drawn: 112 }) === null); }
  // (the measure's knock-ons, the swipe's shape: a hugging text stored stale by 5, a filling sibling that takes 5 less, a later sibling and its child that move by 5)
  { const t = { type: 'TEXT', textAutoResize: 'WIDTH_AND_HEIGHT', textStyle: 'literal', text: '12', fontFamily: 'F', fontStyle: 'R', fontSize: 6, letterSpacing: '0.16' };
    const tw = textWidths([{ name: 'Base', variants: [{ name: 'Base', type: 'COMPONENT', children: [{ ...t, name: 'Own', w: 21 }] }] }]);
    const row = (kid = {}) => storedGap(spec([{ name: 'Item', type: 'INSTANCE', w: 280, layout: 'HORIZONTAL', sizing: 'FILL/HUG', align: 'MIN/CENTER', children: [
      { name: 'Lead', type: 'FRAME', w: 20, x: 0, sizing: 'FIXED/FIXED' },
      { name: 'Content', type: 'FRAME', w: 160, x: 20, sizing: 'FILL/HUG', layout: 'VERTICAL', align: 'MIN/MIN', children: [{ name: 'Label', type: 'TEXT', w: 160, x: 0, sizing: 'FILL/HUG' }] },
      { name: 'Trail', type: 'INSTANCE', w: 44, x: 180, layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MAX/CENTER', children: [{ ...t, name: 'Num', w: 16, x: 0, ...kid }, { name: 'Icon', type: 'INSTANCE', w: 20, x: 24, sizing: 'FIXED/FIXED' }] }] }]), { anatomy: {} }, { textWidth: tw });
    const sw = row(), at = 'State=A/Item';
    ok('stored-text-measure knock-ons: a filling sibling takes the stale text\'s change away, a later sibling and its child move by it; any other delta is ours',
      sw(`${at}/Trail/Num.w`, { library: 16, drawn: 21 }) === 'stored-text-measure' && sw(`${at}/Trail.w`, { library: 44, drawn: 49 }) === 'stored-text-measure'
      && sw(`${at}/Content.w`, { library: 160, drawn: 155 }) === 'stored-text-measure' && sw(`${at}/Content/Label.w`, { library: 160, drawn: 155 }) === 'stored-text-measure'
      && sw(`${at}/Trail.x`, { library: 180, drawn: 175 }) === 'stored-text-measure' && sw(`${at}/Trail/Icon.x`, { library: 24, drawn: 29 }) === 'stored-text-measure'
      && sw(`${at}/Content.w`, { library: 160, drawn: 154 }) === null && sw(`${at}/Content/Label.w`, { library: 160, drawn: 156 }) === null
      && sw(`${at}/Trail.x`, { library: 180, drawn: 174 }) === null && sw(`${at}/Trail/Icon.x`, { library: 24, drawn: 30 }) === null
      && sw(`${at}/Lead.x`, { library: 0, drawn: -5 }) === null && sw(`${at}/Trail.w`, { library: 44, drawn: 48 }) === null
      && row({ textAutoResize: 'HEIGHT' })(`${at}/Content.w`, { library: 160, drawn: 155 }) === null); }
  // (a slider's disabled track: its left corners bound to a variable the library's own layers store at 16, stored 0 inside an instance)
  { const bv = boundValues([{ name: 'Track', variants: [{ name: 'Track', type: 'COMPONENT', children: [{ name: 'T', type: 'RECTANGLE', radius: [16, 2, 2, 16], bindings: { radius: ['Large', null, null, 'Large'] } }] }] }]);
    const trk = (t) => storedGap(spec([{ name: 'Active', type: 'INSTANCE', sizing: 'FILL/FIXED', children: [{ name: 'T', type: 'RECTANGLE', bindings: { radius: ['Large', null, null, 'Large'] }, ...t }] }]), { anatomy: {} }, { boundValue: bv });
    const at = 'State=A/Active/T.radius';
    ok('stored-bound-value: a bound corner an instance stores at another value than its variable\'s, drawn at the variable\'s and the others as stored, is the library\'s; elsewhere ours',
      bv('Large') === 16 && trk({})(at, { library: null, drawn: [16, 0, 0, 16] }) === 'stored-bound-value'
      && trk({})(at, { library: null, drawn: [16, 2, 2, 16] }) === null && trk({})(at, { library: null, drawn: [12, 0, 0, 12] }) === null
      && trk({ radius: [16, 0, 0, 16] })(at, { library: [16, 0, 0, 16], drawn: [16, 0, 0, 16] }) === null
      && trk({ bindings: {} })(at, { library: null, drawn: [16, 0, 0, 16] }) === null
      && storedGap(spec([{ name: 'T', type: 'RECTANGLE', bindings: { radius: ['Large', null, null, 'Large'] } }]), { anatomy: {} }, { boundValue: bv })('State=A/T.radius', { library: null, drawn: [16, 0, 0, 16] }) === null
      && boundValues([{ name: 'X', variants: [{ name: 'X', type: 'COMPONENT', children: [{ name: 'A', type: 'RECTANGLE', radius: 16, bindings: { radius: 'Large' } }, { name: 'B', type: 'RECTANGLE', radius: 8, bindings: { radius: 'Large' } }] }] }])('Large') === null); }
  ok('a reading with no stored spec excuses nothing', storedGap(null, { anatomy: {} })('label.height', { library: 8, drawn: 20 }) === null);
}
ok('every gap id is met by a fixture', Object.keys(GAPS).every((g) => seenGaps.has(g)), [...Object.keys(GAPS)].filter((g) => !seenGaps.has(g)));

ok('--check: only a strict count absent from accepted.json is spared; a `left` or `predicted` count absent still fails',
  worse({ self: { a: 0 }, 'self left': { a: 2 }, 'self predicted': { a: 3 } }, { self: { a: 0 } }).length === 2
  && !unaccepted({ 'self left': { a: 2 } }, { self: { a: 0 } }).length);
{ // another library's instance the markup draws open (layers.mjs openForeign): its insides, props and layout are held
  // to the design as any part's, never inside-foreign or foreign-own; one it leaves closed (a prop swaps it, or it sits in
  // a held component) keeps them; a glyph inside scaled is said as a share of its frame
  // (2026-11-27: 341 rows of a library's icons left to code)
  const tag = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Glyph' } }, variants: [] };
  const c = { contract: 1, component: 'Chip', props: { glyph: { type: 'instance', figma: 'Glyph', swaps: ['swapped'] } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Status', with: { Size: 'small' }, layout: { direction: 'row' } },
      'icon/glyph': { kind: 'graphic', parent: 'icon', width: 10, height: 6, background: 'Fill/info', constraints: { horizontal: 'scale', vertical: 'scale' } },
      swapped: { kind: 'instance', parent: 'root', component: 'Other', with: { Size: 'small' } }, 'swapped/vector': { kind: 'graphic', parent: 'swapped', background: 'Fill/info' },
      tag: { kind: 'instance', parent: 'root', component: 'Tag' }, 'tag/mark': { kind: 'instance', parent: 'tag', component: 'Glyph', with: { Size: 'small' } }, 'tag/mark/vector': { kind: 'graphic', parent: 'tag/mark' } }, variants: [] };
  const mains = (nm) => (nm === 'Tag' ? tag : null), library = { Tag: tag, Chip: c };
  const open = gapOf(c, mains, undefined, { library }), closed = gapOf(c, mains);
  ok('another library\'s instance drawn open: its insides and props are held to the design; without the library its insides stay excused, its props said on its mark (data-with) measured',
    open('icon/glyph', { library: { kind: 'graphic' }, drawn: null }) === null && open('icon.with', { library: { Size: 'small' }, drawn: null }) === null && open('icon.layout', { library: { direction: 'row' }, drawn: null }) === null
      && closed('icon/glyph', { library: { kind: 'graphic' }, drawn: null }) === 'inside-foreign' && closed('icon.with', { library: { Size: 'small' }, drawn: null }) === null);
  // (2026-12-11, S2 F24: a prop's swap, its default's layers recorded, is drawn open as that swap's fallback: measured)
  ok('…one the markup leaves closed, inside a held component, keeps its excuse; a prop\'s swap, drawn open as its fallback, is measured',
    open('swapped/vector', { library: { kind: 'graphic' }, drawn: null }) === null && open('swapped.with', { library: { Size: 'small' }, drawn: null }) === null && open('tag/mark/vector', { library: { kind: 'graphic' }, drawn: null }) === 'inside-foreign'
      && closed('swapped/vector', { library: { kind: 'graphic' }, drawn: null }) === 'inside-foreign');
  ok('…a glyph inside scaled, its point kept (a share writes it), read with none, is a difference',
    open('icon/glyph.constraints', { library: { horizontal: 'scale', vertical: 'scale' }, drawn: null }) === null
      && closed('icon/glyph.constraints', { library: { horizontal: 'scale', vertical: 'scale' }, drawn: null }) === 'inside-foreign');
  // (second review: another library's component swapped into a held cell's part, where the cell has no prop for it, is
  // drawn open there (insideOf, as openForeign lists it): its layers are measured, by name or by place (a layer renamed
  // in the instance, as layers.mjs placedMatch takes it); one that is what the cell draws there keeps its excuse)
  const tile = { contract: 1, component: 'Tile', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const cell = { contract: 1, component: 'Cell', props: {}, anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', order: 0, component: 'Tile' } }, variants: [] };
  const host = (name, component) => ({ contract: 1, component: 'Host', props: {}, variants: [], anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' },
    [`cell/${name}`]: { kind: 'instance', parent: 'cell', order: 0, component, layout: { direction: 'row' } }, [`cell/${name}/glyph`]: { kind: 'graphic', parent: `cell/${name}`, background: 'C/x' } } });
  const hmains = (nm) => ({ Cell: cell, Tile: tile })[nm] || null;
  const gap = (h) => gapOf(h, hmains, undefined, { library: { Cell: cell, Tile: tile, Host: h } });
  const byName = host('slot', 'Foreign'), byPlace = host('renamed', 'Foreign'), same = host('renamed', 'Tile');
  ok('a part swapped inside a held one for another library\'s is measured, by name or by place; one the held one draws there keeps its excuse',
    gap(byName)('cell/slot/glyph', { library: { kind: 'graphic' }, drawn: null }) === null && gap(byName)('cell/slot.layout', { library: { direction: 'row' }, drawn: null }) === null
      && gap(byPlace)('cell/renamed/glyph', { library: { kind: 'graphic' }, drawn: null }) === null
      && gap(same)('cell/renamed/glyph', { library: { kind: 'graphic' }, drawn: null }) === 'unexposed-override');
  // (2026-11-27: a held one opened in one variant alone, swapped there for another library's, is held elsewhere: an
  // override inside it at the other variants keeps its excuse, a notification's status glyph at high contrast)
  const status = { contract: 1, component: 'Status', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Dot', with: { Size: 's' } } }, variants: [] };
  const note = { contract: 1, component: 'Note', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info' } }, anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Status' }, 'st/mark': { kind: 'instance', parent: 'st', component: 'Dot', with: { Size: 'l' } } },
    variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Err' }, add: { 'st/err': { kind: 'instance', parent: 'st', component: 'Err' }, 'st/err/v': { kind: 'graphic', parent: 'st/err', background: 'C' } } }] };
  const ng = gapOf(note, (nm) => ({ Status: status })[nm] || null, undefined, { library: { Status: status, Note: note } });
  ok('…and an override inside a held one opened in one variant alone keeps its excuse at the others', ng('st/mark.with.Size', { library: 'l', drawn: 's' }) === 'unexposed-override');
}
// the browser leg: a value the code was never driven to is a difference, one row each; only the person's skip, with its
// why, leaves a combination uncounted, and the component is then the same only apart from it; a read that failed is said
{ const home = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-skip-'));
  fs.mkdirSync(path.join(home, 'components', 'badge'), { recursive: true }); fs.mkdirSync(path.join(home, 'parity', 'from-code'), { recursive: true });
  const c = { contract: 1, component: 'Badge', props: { size: { type: 'enum', figma: 'Size', values: ['lg', 'sm'], default: 'lg' } }, anatomy: { root: { kind: 'container', background: 'C/a' } }, variants: [{ when: { size: 'sm' }, set: { 'root.background': 'C/b' } }] };
  fs.writeFileSync(path.join(home, 'components', 'badge', 'contract.json'), JSON.stringify(c));
  const where = { projectDir: home, paths: { components: path.join(home, 'components') } };
  const lgOnly = { ...c, variants: [] };
  const leg = (extra, now = {}) => { fs.writeFileSync(path.join(home, 'parity', 'from-code', 'badge.json'), JSON.stringify({ of: hashOf(c), unread: 0, asFigma: lgOnly, ...extra })); return measure(where, [], now).legs.browser.badge; };
  const counted = leg({}), unoffered = leg({ unoffered: { size: [{ value: 'sm', cause: 'axis-held' }] }, unmatched: ['Tone'] }), skipped = leg({ skipped: { size: ['sm'] } });
  ok('a value the code was never driven to is a row of its own carrying its cause, its combinations not compared, the axes no join reached kept',
    counted.rows.length === 1 && unoffered.rows.length === 1 && unoffered.rows[0].at === 'props.size' && unoffered.rows[0].library === 'sm' && unoffered.rows[0].cause === 'axis-held' && !isSame(unoffered) && JSON.stringify(unoffered.unmatched) === '["Tone"]'
    && JSON.stringify(unofferedRows(c, {})) === '[]' && skippedAsInvalid(c, {}) === c);
  ok('the causes list a value not driven to by its cause, so an axis held reads apart from one the code lacks', JSON.stringify(causes(unoffered.rows, unoffered.combinations)) === '{"props.size (axis-held)":1}');
  const bare = leg({ unoffered: { size: ['sm'] } });
  ok('a reading from before each value carried its cause is stale, its bare values given no cause and counted as no row', /carried its cause/.test(bare.stale) && bare.rows.every((r) => !r.unoffered));
  ok('a value the person skips with why is no row, its combinations counted apart: never the same, the same apart from them',
    skipped.rows.length === 0 && skipped.skippedCombinations === 1 && !isSame(skipped) && isSameApartFromSkipped(skipped));
  const built = { tag: 'v1', index: 'aaa' };
  ok('a reading of another pinned build, or of none recorded, is stale; of today\'s, current',
    /taken before its build was recorded/.test(leg({}, { built }).stale) && /read from the build of v0, v1 pinned now/.test(leg({ built: { tag: 'v0', index: 'aaa' } }, { built }).stale)
    && /its build changed since \(its stories, or the code it serves\)/.test(leg({ built: { tag: 'v1', index: 'bbb' } }, { built }).stale) && !leg({ built }, { built }).stale);
  // --browser reads through from-code itself: a read that fails is said; one the project cannot be opened for counts toward
  // three that stop the run, one refused as a finding about that component (exit 3) never does
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-browser-')), ph = path.join(root, 'acme', 'figma-design-system');
  for (const f of ['badge', 'panel', 'note', 'card']) { fs.mkdirSync(path.join(ph, 'snapshot', 'components', f), { recursive: true }); fs.writeFileSync(path.join(ph, 'snapshot', 'components', f, 'contract.json'), JSON.stringify({ ...c, component: f })); }
  const doc = (settings) => fs.writeFileSync(path.join(ph, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  doc({ libraries: {} });
  const was = { root: process.env.TOOLKIT_PROJECTS_ROOT, lock: process.env.TOOLKIT_LOCK_DIR, chrome: process.env.CHROME }, log = console.log, said = [];
  const lockDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-browser-lock-'));
  process.env.TOOLKIT_PROJECTS_ROOT = root; process.env.TOOLKIT_LOCK_DIR = lockDir;
  try {
    const at = createRequire(import.meta.url)('../snapshot/projects.cjs').layout(null, 'acme');
    console.log = (l) => said.push(l); await readSelf(at, 'acme', ['badge', 'panel', 'note', 'card'], false, { browser: true }); console.log = log;
    ok('--browser runs from-code on the project\'s code; a project that cannot be opened is a failure, three in a row stop the run, and measure says the leg was not read, with why',
      said.some((l) => /^badge: not read — /.test(l)) && said.some((l) => /three failures in a row: stopped/.test(l)) && /its read failed \(/.test(measure(at).legs.browser.badge.skipped || ''), said.join('\n'));
    // a pinned build that is not the library's is the run broken (exit 2, three in a row stop it): an index with no
    // stories, or titles that meet no component's name
    const sb = path.join(root, 'sb'); fs.mkdirSync(sb); fs.writeFileSync(path.join(sb, '.parity-tag'), 'v1\n'); fs.writeFileSync(path.join(sb, 'iframe.html'), '<script src="main.1a.js">');
    const index = (entries) => fs.writeFileSync(path.join(sb, 'index.json'), JSON.stringify({ v: 5, entries: Object.fromEntries(entries.map(([id, title]) => [id, { type: 'story', id, title }])) }));
    fs.mkdirSync(path.join(ph, 'parity'), { recursive: true }); fs.writeFileSync(path.join(ph, 'parity', 'mappings.json'), '{}');
    fs.writeFileSync(path.join(ph, 'snapshot', 'tokens.json'), JSON.stringify({ _meta: {} })); // (a project with none is refused before its index is read)
    doc({ libraries: { KEYA: { code: { repo: root, components: 'src', parity: { host: { kind: 'storybook', dir: '../../sb', tag: 'v1' }, tiers: ['Light'], mappings: { components: { json: 'parity/mappings.json' } } } } } } });
    const run = async () => { said.length = 0; console.log = (l) => said.push(l); await readSelf(at, 'acme', ['badge', 'panel', 'note', 'card'], false, { browser: true }); console.log = log; return said; };
    // (judged before a browser is opened: with no Chrome to start, the verdict is still the index's; a loaded machine
    // once said a browser's failure here instead, 2026-11-30)
    process.env.CHROME = path.join(root, 'no-chrome');
    index([]);
    ok('an index with no stories is the run broken: exit 2, three in a row stop it, no refusal counted',
      (await run()).filter((l) => /not read — .*holds no stories/.test(l)).length === 3 && said.some((l) => /three failures in a row: stopped/.test(l)) && !said.some((l) => /refused as findings/.test(l)), said.join('\n'));
    index([['kit-other--default', 'Kit/Other']]);
    ok('an index whose titles meet no component\'s name is the run broken, never four findings',
      (await run()).filter((l) => /not read — .*no component's name meets any story title/.test(l)).length === 3 && said.some((l) => /three failures in a row: stopped/.test(l)), said.join('\n'));
    // (a build of another tag is said as that, never judged by its index: the stamp is checked first)
    index([]); fs.writeFileSync(path.join(sb, '.parity-tag'), 'v0\n');
    ok('a build stamped with another tag is said as that, before its index is judged',
      (await run()).filter((l) => /not read — .*stamped "v0", not the tag v1/.test(l)).length === 3 && !said.some((l) => /holds no stories/.test(l)), said.join('\n'));
    fs.writeFileSync(path.join(sb, '.parity-tag'), 'v1\n');
    if (was.chrome === undefined) delete process.env.CHROME; else process.env.CHROME = was.chrome;
    // one title met (Panel, under two titles), the rest not: each a finding, refused with its kind; every one read, none stops
    index([['kit-other--default', 'Kit/Other'], ['kit-panel--default', 'Kit/Panel'], ['kit-old-panel--default', 'Kit/Old/Panel']]);
    ok('components refused as findings (from-code exit 3) are said with why and kind and never stop the run, however many share a kind; the refusals counted on their own line',
      (await run()).filter((l) => /not read — .*\[refused: story-not-found\]/.test(l)).length === 4 && said.filter((l) => /no story title is named for/.test(l)).length === 3
      && said.some((l) => /^panel: not read — .*more than one title/.test(l)) && !said.some((l) => /stopped/.test(l)) && said.at(-1) === '4 of 4 refused as findings (exit 3): story-not-found 4', said.join('\n'));
    {
      // (--outcomes: each refused component's kind and message as JSON, the format the land's gate reads, never the console text)
      const file = path.join(os.tmpdir(), `outcomes-${process.pid}.json`);
      console.log = () => {}; await readSelf(at, 'acme', ['badge', 'panel', 'note', 'card'], false, { browser: true, outcomes: file }); console.log = log;
      const o = JSON.parse(fs.readFileSync(file, 'utf8')); fs.rmSync(file);
      ok('--outcomes writes each refused component as { kind, message }, one record of the run', Object.keys(o).length === 4 && Object.values(o).every((r) => r.kind === 'story-not-found' && /not found|no story title|more than one title/.test(r.message)), JSON.stringify(o));
    }
    // the second leg alone, from-code stubbed (a `node` first on PATH, which readSelf runs it by): one refused for a first
    // reading its own refusal left unwritten is a finding (exit 3), however many; a usage error (exit 2) still stops the leg
    { const bin = path.join(root, 'bin'), PATH = process.env.PATH; fs.mkdirSync(bin);
      const stub = async (kind, rc) => { fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\necho "$4: no first self reading, its first was refused${kind}" >&2\nexit ${rc}\n`, { mode: 0o755 });
        said.length = 0; console.log = (l) => said.push(l); process.env.PATH = `${bin}${path.delimiter}${PATH}`;
        try { return { ...(await readSelf(at, 'acme', ['badge', 'panel', 'note', 'card'], true)), un: unreadOf(said.join('\n')), said: [...said] }; } finally { console.log = log; process.env.PATH = PATH; } };
      const { unreadOf } = await import('./measure.mjs'), three = await stub(' [refused: no-first-reading]', 3), two = await stub('', 2);
      ok('--second alone: units refused for want of a first reading (exit 3) are refusals, never failures that stop the leg, and measure counts them so; exit 2 stops it',
        three.stopped === false && three.un.refused.length === 4 && !three.un.broken.length && three.said.at(-1) === '4 of 4 refused as findings (exit 3): no-first-reading 4' && two.stopped === true && two.un.broken.length === 3, JSON.stringify({ three, two })); }
    // Report: a6e56424 — a read that never ended held its leg with nothing said: each child is timed whole, spawn to exit, and
    // stopped past its own last whole time (from-code stubbed as above; `badge` hears no signal, `panel` says where it was)
    { const bin = path.join(root, 'bin2'), PATH = process.env.PATH; fs.mkdirSync(bin);
      const { noteTimes } = await import('./eval-causes.mjs'), whole = () => readTimes(at.projectDir).browser || {}, hash = (f) => hashOf({ ...c, component: f });
      const stub = async (body, only) => { fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
        said.length = 0; process.exitCode = 0; console.log = (l) => said.push(l); process.env.PATH = `${bin}${path.delimiter}${PATH}`; const t = Date.now();
        try { const r = await readSelf(at, 'acme', only, false, { browser: true, jobs: 2 }); return { ...r, said: [...said], rc: process.exitCode, ms: Date.now() - t }; } finally { console.log = log; process.env.PATH = PATH; } };
      const quick = await stub('echo "$4: read"', ['note']);
      ok('a read\'s whole time, spawn to exit, is kept for its leg by the contract it was read from', quick.rc === 0 && whole().note.whole > 0 && whole().note.hash === hash('note'), JSON.stringify(whole()));
      for (const f of ['badge', 'panel', 'card']) noteTimes(at.projectDir, 'browser', f, { hash: f === 'card' ? 'another contract' : hash(f), whole: 0.1 });
      noteTimes(at.projectDir, 'browser', 'note', { hash: hash('note'), whole: 50 });
      const held = await stub('case "$4" in badge) trap "" TERM; sleep 12;; panel) trap \'echo "panel: stopped while reading size=sm" >&2; exit 143\' TERM; sleep 12 & wait;; card) sleep 1;; esac\necho "$4: read"', ['badge', 'panel', 'card', 'note']);
      const line = (r, f) => r.said.find((l) => l.startsWith(`${f}: `)) || '';
      ok('a read past its ceiling is stopped, one that hears no signal too, and said not read by its name, the ceiling and where it was; the next is still read',
        /not read — stopped after .* its last whole read/.test(line(held, 'badge')) && /not read — stopped after .*stopped while reading size=sm/.test(line(held, 'panel')) && line(held, 'note') === 'note: note: read' && held.rc === 1 && held.ms < 11000
          && /its read failed \(stopped after/.test(measure(at).legs.browser.badge.skipped || ''), JSON.stringify(held));
      ok('a time kept of another contract, or none, is no ceiling, and that is said', line(held, 'card') === 'card: card: read' && held.said.some((l) => /^read with no ceiling, no whole read of its contract timed: card$/.test(l)), JSON.stringify(held.said));
      ok('a stopped read took at least that long: its kept time rises to it, never a pass at the old one', whole().badge.whole >= 0.3, JSON.stringify(whole().badge));
      noteTimes(at.projectDir, 'browser', 'note', { hash: hash('note'), whole: 50 });
      await stub('echo "$4: read"\necho "read cache: 5 answers kept, 1 combination(s) asked of the page, 1 answer(s) newly kept; Chrome launched"', ['note']);
      ok('a read the cache answered in part times no whole read: the longer time kept stands', whole().note.whole === 50, JSON.stringify(whole().note)); }
  } finally {
    console.log = log; process.exitCode = 0; for (const [k, v] of [['TOOLKIT_PROJECTS_ROOT', was.root], ['TOOLKIT_LOCK_DIR', was.lock], ['CHROME', was.chrome]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    // (what this block made in the temp folder, removed: each run left three folders behind)
    for (const d of [home, root, lockDir]) fs.rmSync(d, { recursive: true, force: true });
  }
}
{ const { accepting: acc } = await import('./eval.mjs');
  ok('accepting: a leg measure did not build keeps its accepted counts', JSON.stringify(acc({ self: { a: 5 }, figma: { a: 2 }, 'figma left': { a: 1 } }, { self: { a: 0 } }, { self: { a: { rows: [] } } }, null)) === JSON.stringify({ self: { a: 0 }, figma: { a: 2 }, 'figma left': { a: 1 } })); }
{ // a failed read is named by its own last line, never Node's warning printed after it
  const out = 'card: drawing\nError: no story for card\n    at x (y.mjs:1:1)\n(node:42) [DEP0190] DeprecationWarning: something\n(Use `node --trace-deprecation ...` to show where the warning was created)\n';
  const last = outputLines(out).find((l) => !/^\s+at /.test(l) && /\w{3}/.test(l));
  ok('a Node warning never names a failed read', last === 'Error: no story for card', last);
  // Report: a0ad7e06 — a thrown error's own fields print after its stack; the message names the failure, not the last field
  const dump = "button: drawing\nfile:///x/from-code.mjs:9\n    throw e;\n    ^\n\nReadStopped: components-split-button--playground: an animation still ran after 3 s, so the read stopped\n    at read (hosts.mjs:1:1)\n    at async main (from-code.mjs:2:2) {\n  what: 'components-split-button--playground',\n  refused: true\n}\n\nNode.js v26.14.0\n";
  const why = failureLine(outputLines(dump), 'split-button');
  ok('a failed read is named by the error\'s message, never a field printed after its stack', /^ReadStopped: components-split-button--playground: an animation still ran/.test(why), why);
  ok('a failure with no error line still falls back to its last line', failureLine(outputLines('drawing\nsomething broke here\n'), 'x') === 'something broke here');
  ok('its own summary line comes first', failureLine(outputLines('Error: deep\ncard: not drawn, no story\n'), 'card') === 'card: not drawn, no story');
}
// pinned, on real keys (review of eb38e4351): selfKeys' `own` and figmaInputs' `contracts` on a registered project move
// with each of the project's own inputs (a placed component's contract, one placed by nothing (every contract is in what all share),
// its library's settings, which library holds it), and `own` stays where only the reader's code moved
if (installedChrome() != null) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-own-')), home = path.join(root, 'acme', 'figma-design-system');
  const was = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = root; // projects-path: a temp root
  try {
    const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(x)); };
    const ctx = (tokens) => fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { KEYA: { tokens, code: { parity: { tiers: ['Light'] } } } } }) + '\n```\n');
    fs.mkdirSync(home, { recursive: true }); ctx({});
    const where = createRequire(import.meta.url)('../snapshot/projects.cjs').layout(null, 'acme');
    const btn = { contract: 1, component: 'Button', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
    const foot = { contract: 1, component: 'Footer', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
    const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
    for (const [f, x] of [['button', btn], ['footer', foot], ['card', card]]) { put(path.join(where.paths.components, f, 'contract.json'), x); put(path.join(where.paths.components, f, 'figma.json'), { name: x.component, variants: [] }); }
    put(where.paths.tokens, { collections: {} });
    const index = (file) => put(where.paths.index, { components: { button: { file }, footer: { file: 'KEYA' }, card: { file: 'KEYA' } } });
    index('KEYA');
    const { selfKeys } = await import('./eval.mjs');
    const quiet = async (f) => { const w = console.warn; console.warn = () => {}; try { return await f(); } finally { console.warn = w; } };
    const own = async () => (await quiet(() => selfKeys('acme', where))).own, fig = () => figmaInputs(where).footer.contracts;
    const o0 = await own(), f0 = fig();
    // (report 0db2680f: a read of one component drew its whole library first, each for up to a minute of processor time)
    { const tmp = process.env.TMPDIR, fresh = path.join(root, 'fresh'), kept = path.join(fresh, 'toolkit-self-drawn'); fs.mkdirSync(fresh); process.env.TMPDIR = fresh;
      try { const one = (await quiet(() => selfKeys('acme', where, ['footer']))).own, drew = fs.readdirSync(kept).map((f) => fs.readFileSync(path.join(kept, f), 'utf8')).filter((x) => x.includes('"drawn"'));
        ok('keys asked for one component draw it and what it places alone, the same keys the whole library gives', drew.length === 2 && one.footer === o0.footer && (await quiet(() => selfKeys('acme', where, ['footer']))).inputs.footer === (await quiet(() => selfKeys('acme', where))).inputs.footer && !('card' in one), JSON.stringify([drew.length, one, o0]));
      } finally { if (tmp === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = tmp; } }
    put(path.join(where.paths.components, 'button', 'contract.json'), { ...btn, anatomy: { root: { kind: 'container', gap: 4 } } });
    const o1 = await own(), f1 = fig();
    ok('pinned, real keys: a placed component\'s contract edited moves the placing one\'s own key and the contracts its drawing places', o1.footer !== o0.footer && f1 !== f0, JSON.stringify([o0, o1]));
    put(path.join(where.paths.components, 'card', 'contract.json'), { ...card, anatomy: { root: { kind: 'container', gap: 8 } } });
    const o2 = await own();
    ok('pinned, real keys: a component placed by nothing edited (a token field offers the groups every contract uses) moves every own key', o2.footer !== o1.footer && o2.button !== o1.button);
    // (report 8425823b: the push gate's command itself, over a reading drawn through the cloud while today's route is the bridge)
    { const env = { ...process.env, TOOLKIT_DRAW_ROUTE: 'bridge' }; put(path.join(where.projectDir, 'round-trip', 'taken.json'), { figma: { button: { hash: hashOf(JSON.parse(fs.readFileSync(path.join(where.paths.components, 'button', 'contract.json'), 'utf8'))), drawnFrom: { ...figmaInputs(where).button, route: 'cloud' } } } });
      put(path.join(where.projectDir, 'round-trip', 'button.roundtrip.json'), { rows: [], geometry: [], combinations: 1 });
      const said = (...more) => { const r = spawnSync(process.execPath, [fileURLToPath(new URL('./eval.mjs', import.meta.url)), '--project', 'acme', '--check', ...more], { encoding: 'utf8', env }); return r.stdout + r.stderr; };
      const push = said('--pinned'), hand = said();
      ok('pinned, the command: a cloud reading is held to its route and said, stale by its other inputs alone; a check by hand calls it stale by its route', /1 drawn by the cloud route, not today's, held to it .*: button/.test(push) && !/held to it/.test(hand)
        && /today's route the Desktop Bridge/.test(hand) && /acme figma: .*stale 1/.test(push) && !/today's route/.test(push), [push.slice(-900), hand.slice(-600)].join('\n--\n')); }
    ctx({ belowZeroGap: true });
    const o3 = await own();
    ok('pinned, real keys: the library\'s settings in the context document move the own keys', o3.button !== o2.button, JSON.stringify([o2, o3]));
    index('KEYB');
    const o4 = await own();
    ok('pinned, real keys: which library holds a component moves its own key', o4.button !== o3.button);
    // (report c3b2290a: an input that is not there is empty, one there that cannot be read stops the key, its path said)
    { const styles = path.join(root, 'styles'), tokens = path.join(styles, '_tokens.scss'), spec = path.join(where.paths.components, 'button', 'figma.json'), keyed = () => quiet(() => selfKeys('acme', { ...where, paths: { ...where.paths, styles } }).then((k) => JSON.stringify(k), (e) => e.message));
      const none = await keyed(); fs.mkdirSync(tokens, { recursive: true }); const unread = await keyed(); fs.rmSync(styles, { recursive: true });
      const was = fs.readFileSync(spec, 'utf8'); fs.writeFileSync(spec, '{ half'); const half = await keyed(); fs.rmSync(spec); const gone = await keyed(); fs.writeFileSync(spec, was);
      ok('selfKeys: a file that is not there keys as empty; one that is there and cannot be read, a stylesheet or a spec, throws naming it, never a key of its own', none.startsWith('{') && gone.startsWith('{') && gone !== none && unread.includes(tokens) && half.includes(spec) && await keyed() === none, JSON.stringify([none, unread, half, gone])); }
    // (the reader's code moved: a copy of the toolkit whose from-code.mjs differs by a comment, the same project read)
    const tk = fs.mkdtempSync(path.join(os.tmpdir(), 'pin-tk-'));
    for (const d of ['tools', 'standards']) fs.cpSync(path.join(HERE_W, '..', '..', d), path.join(tk, d), { recursive: true, filter: notBuilt });
    fs.appendFileSync(path.join(tk, 'tools', 'component-contract', 'from-code.mjs'), '\n// the reader moved\n');
    const other = await import(path.join(tk, 'tools', 'component-contract', 'eval.mjs'));
    const here = await quiet(() => selfKeys('acme', where)), there = await quiet(() => other.selfKeys('acme', where));
    ok('pinned, real keys: the reader\'s code moved changes every inputs key and no own key', JSON.stringify(here.own) === JSON.stringify(there.own) && Object.keys(here.inputs).every((f) => here.inputs[f] !== there.inputs[f]), JSON.stringify([here, there]));
    fs.rmSync(tk, { recursive: true, force: true });
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs.rmSync(root, { recursive: true, force: true }); }
} else console.log('skip pinned, real keys: no Chrome installed (selfKeys reads its major)');

// the accessibility leg beside the headline: each reading's combinations judged against the knowledge base's kind
{
  const { accessibilityOf, accessibilityLine } = await import('./eval.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eval-a11y-'));
  const node = (o) => ({ path: 'button:nth-of-type(1)', role: 'button', name: 'Save', text: 'Save', states: {}, focusable: true, ...o });
  const stop = [{ path: 'button:nth-of-type(1)', dom: 4, hidden: false }];
  fs.writeFileSync(path.join(dir, 'button.json'), JSON.stringify({ a11y: [{ when: {}, nodes: [node()], tab: stop }, { when: { State: 'Disabled' }, nodes: [node({ states: { disabled: true }, focusable: false })], tab: [] }] }));
  fs.writeFileSync(path.join(dir, 'icon-button.json'), JSON.stringify({ a11y: [{ when: {}, nodes: [node({ name: '', text: '' })], tab: stop, axe: [{ id: 'button-name', paths: ['button:nth-of-type(1)'] }] }] }));
  fs.writeFileSync(path.join(dir, 'switch.json'), JSON.stringify({ compare: [] }));
  fs.writeFileSync(path.join(dir, 'gizmo.json'), JSON.stringify({ a11y: [{ when: {}, nodes: [node({ role: 'link' })], tab: stop, axe: [], incomplete: [{ id: 'color-contrast', paths: ['a:nth-of-type(1)'] }] }] }));
  const r = (await accessibilityOf({ self: dir }, ['button', 'icon-button', 'switch', 'gizmo', 'missing'], (f) => (f === 'icon-button' ? { component: 'Button' } : null))).self;
  ok('accessibility: what axe could not decide needs a look, counted apart, and makes no component failing (the person\'s ruling 2026-12-08)', r.look === 1 && !r.failing.includes('gizmo') && !r.rows.unmeasured && / 1 need a look/.test(accessibilityLine('acme', 'self', r)), JSON.stringify(r));
  ok('accessibility: a reading that breaks no rule is met; a nameless one is axe\'s row; with no kind the spec\'s rules still judge it and the kind is unmeasured; no a11y is unmeasured', r.met === 2 && r.judged === 3 && r.rows['axe:button-name'] === 1 && r.failing.join() === 'icon-button' && r.noKind === 1 && r.unread === 1, JSON.stringify(r));
  // report 24f8c245: the mapping's a11y: waiver excuses its rule at its combinations, as the run does
  const w = (await accessibilityOf({ self: dir }, ['icon-button'], () => null, (f) => (f === 'icon-button' ? { 'State=Rest :: a11y:axe:button-name': { reason: 'r', decision: true } } : null))).self;
  const wn = (await accessibilityOf({ self: dir }, ['icon-button'], () => null, () => ({ 'State=Press :: a11y:axe:button-name': { reason: 'r', decision: true } }))).self;
  fs.writeFileSync(path.join(dir, 'icon-button.json'), JSON.stringify({ a11y: [{ when: { state: 'rest' }, nodes: [node({ name: '', text: '' })], tab: stop, axe: [{ id: 'button-name', paths: ['button:nth-of-type(1)'] }] }] }));
  const wr = (await accessibilityOf({ self: dir }, ['icon-button'], () => null, () => ({ 'State=Rest :: a11y:axe:button-name': { reason: 'r', decision: true } }))).self;
  ok('accessibility: a row the mapping\'s a11y: waiver names at its combination is waived and said; at another combination it stays', wr.waived === 1 && wr.met === 1 && !wr.failing.length && / 1 waived/.test(accessibilityLine('acme', 'self', wr))
    && w.waived === 0 && w.failing.join() === 'icon-button' && wn.waived === 0, JSON.stringify([wr, w, wn]));
  // (S3's first gate: each reading's findings by component and rule, and its line per set in the rounds ledger)
  {
    const { qualityLines } = await import('./eval-report.mjs');
    fs.writeFileSync(path.join(dir, 'half.json'), JSON.stringify({ a11y: [{ when: {}, unread: 'no tree' }, { when: { State: 'Hover' }, nodes: [node({ name: '', text: '' })], tab: stop, axe: [{ id: 'button-name', paths: ['button:nth-of-type(1)'] }] }] }));
    const all = ['button', 'icon-button', 'switch', 'gizmo', 'half', 'missing'], o = (await accessibilityOf({ self: dir }, all)).self;
    ok('accessibility: its findings are kept by component and rule, none for one that breaks nothing; one with no accessibility read, or not at every combination, is left out, never clean', JSON.stringify(o.quality) === JSON.stringify({ button: {}, 'icon-button': { 'axe:button-name': 1 }, gizmo: {} }) && Object.keys(wr.quality['icon-button']).length === 0, JSON.stringify([o.quality, wr.quality]));
    const at = { commit: 'c1', date: 'd1' }, sets = [{ set: null, names: ['button', 'icon-button', 'switch', 'half'], whole: true }, { set: 'held-out', names: ['gizmo'], whole: false }];
    const [panel, held, ...more] = qualityLines('acme', o, at, sets);
    ok('qualityLines: one a11y line per set, in the self line\'s shape, each component in its own set, a part of a set marked', !more.length && JSON.stringify(panel) === JSON.stringify({ commit: 'c1', date: 'd1', library: 'acme', leg: 'a11y', sameSet: ['button'], quality: { button: {}, 'icon-button': { 'axe:button-name': 1 } }, measured: 2, stale: 0, of: 4, staleSet: [] })
      && held.set === 'held-out' && held.partial === true && held.sameSet.join() === 'gizmo', JSON.stringify([panel, held]));
    const [old] = qualityLines('acme', o, at, sets.slice(0, 1), ['icon-button']);
    ok('qualityLines: a stale reading is counted stale and says nothing of its component; a set with nothing read has no line', old.stale === 1 && old.measured === 1 && old.staleSet.join() === 'icon-button' && !old.quality['icon-button'] && qualityLines('acme', o, at, [{ set: null, names: ['switch'], whole: true }]).length === 0, JSON.stringify(old));
    fs.rmSync(path.join(dir, 'half.json'));
  }
  ok('accessibility: the line says met of judged, the rows by rule and each unmeasured count', /2 of 3 judged break no rule .*1 axe:button-name \(icon-button\).*kind unmeasured for 1, no KB fact for gizmo.*unmeasured 1 read before/.test(accessibilityLine('acme', 'self', r)), accessibilityLine('acme', 'self', r));
  fs.rmSync(dir, { recursive: true, force: true });
}

// a leg's queue, longest first (I5, 2026-12-17): its last reading's seconds lead, one never read first, then the
// combination count, then as listed; the same list in any order gives the same queue
{
  const c = (n) => ({ props: { a: { type: 'enum', values: Array.from({ length: n }, (_, i) => `v${i}`) }, b: { type: 'boolean' }, s: { type: 'swap' } } });
  ok('combinationCount: enum values times two per boolean, other props not counted', combinationCount(c(3)) === 6 && combinationCount({}) === 1);
  const items = [
    { folder: 'small', contract: c(1), seconds: 100 },
    { folder: 'big', contract: c(86), seconds: 544 },
    { folder: 'new-few', contract: c(1), seconds: null },
    { folder: 'many-fast', contract: c(320), seconds: 103 },
    { folder: 'tie-a', contract: c(2), seconds: 150 },
    { folder: 'tie-b', contract: c(5), seconds: 150 },
    { folder: 'tie-c', contract: c(2), seconds: 150 },
    { folder: 'new-many', contract: c(9), seconds: null },
  ];
  const want = 'new-many new-few big tie-b tie-a tie-c many-fast small';
  const got = queueLongestFirst([...items]).map((x) => x.folder).join(' ');
  ok('queueLongestFirst: never read first, then by last seconds, then combinations, then as listed', got === want, got);
  // (deterministic: every rotation of the list gives the same queue, ties kept as listed among themselves)
  const rot = [1, 3, 5].map((k) => queueLongestFirst([...items.slice(k), ...items.slice(0, k)]).map((x) => x.folder).filter((f) => !f.startsWith('tie')).join(' '));
  ok('queueLongestFirst: the queue apart from exact ties does not depend on the order listed', rot.every((r) => r === want.split(' ').filter((f) => !f.startsWith('tie')).join(' ')), JSON.stringify(rot));
  // the schedule it buys: 4 lanes, the longest listed last ends with every lane busy, not alone after the rest
  const finish = (q, lanes) => { const free = Array(lanes).fill(0); for (const x of q) { free.sort((a, b) => a - b); free[0] += x.seconds; } return Math.max(...free); };
  const leg = [...Array.from({ length: 12 }, (_, i) => ({ folder: `c${i}`, contract: c(1), seconds: 120 })), { folder: 'nav', contract: c(86), seconds: 544 }];
  ok('queueLongestFirst: four lanes, twelve of 120s and one of 544s listed last end at 544s, not 904s', finish(leg, 4) === 904 && finish(queueLongestFirst([...leg]), 4) === 544, `${finish(leg, 4)} ${finish(queueLongestFirst([...leg]), 4)}`);
  // (report 08cc3b82: written and tested, the order was called by no leg; the seconds are the last reading's own file's)
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leg-queue-')), at = (folder, seconds) => { const file = path.join(dir, `${folder}.json`); if (seconds != null) fs.writeFileSync(file, JSON.stringify({ seconds })); return { folder, contract: c(1), file }; };
    const q = legQueue([at('quick', 5), at('slow', 500), at('never', null)]).map((x) => x.folder).join(' ');
    ok('a leg reads its components by their last readings\' own time, longest first, and readSelf takes its queue so', q === 'never slow quick' && /const queue = legQueue\(todo, took\)/.test(readSelf.toString()), q);
    const gone = legQueue([at('fast', null), at('long', null), at('now', 50)], { fast: 5, long: 500, now: 900 }).map((x) => x.folder).join(' ');
    ok('…a reading cleared before it is read again (readTwice) is ordered by the seconds taken first, a file still there by its own', gone === 'long now fast', gone);
    fs.rmSync(dir, { recursive: true, force: true }); }
}

{ // what a call into the screens file says it does (draw-target.mjs sendRefusal): a call that says nothing is judged by its code, on either route
  const { sendRefusal } = await import('../shared/draw-target.mjs'), src = fs.readFileSync(new URL('./eval.mjs', import.meta.url), 'utf8'), facts = noFacts;
  const routes = src.split('\n').filter((l) => /^ +exec = \(code, ms/.test(l)), door = (code, says) => sendRefusal('S', { ...says, code, facts });
  const sent = routes.map((l) => new Function('runner', 'figmaExec', 'svc', 'into', `let exec; ${l}; return exec;`)((code, ms, says) => door(code, says), (svc, into, code, ms, says) => door(code, says), {}, 'S'));
  ok('a call into the screens file that says nothing is judged by its code, through the cloud and the bridge: a write is never sent as a read with a notice', sent.length === 2 && sent.every((x) => /its code may write: figma\.createFrame/.test(x('figma.createFrame(); return 1;', 1) || '') && x('return 1', 1) === null && /no statement of that kind's own scripts/.test(x('figma.createFrame(); return 1;', 1, undefined, { does: 'reads', leaves: 'snapshot' }) || '') && /one named kind/.test(x('figma.createFrame(); return 1;', 1, undefined, { does: 'reads', leaves: 'a frame it removes' }) || '')), routes);
}

passed();

