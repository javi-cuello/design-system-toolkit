#!/usr/bin/env node
// What a token is in the collection a layer binds it in and the modes the layer is set to: as tokens.cjs reads it, as
// from-code.mjs's reader and its steps ask for it (rules.mjs valueOn, inModes, placedModes), and as the code audit judges it.
// Run: node tools/component-contract/test-modes.mjs
import { createRequire } from 'node:module';
import { sourceOf } from './source-of.mjs';
import { ok, passed } from './fixtures/cases.mjs';
import { saysNothing } from './fixtures/page-stand-ins.mjs';
import { expected, unreadFields, whyUnread } from '../parity/external.mjs';
import { modeSets } from './to-figma.mjs';

// (a layer set to a mode, or under one that is, is drawn in it; it was read in the page's)
{ const { inModes } = await import('./rules.mjs'), { readPinned } = createRequire(import.meta.url)('../snapshot/tokens.cjs');
  const look = { collections: { Look: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { ink: '#000000' }, Dark: { ink: '#ffffff' } } } } };
  const read = (t, from, modesIn) => readPinned(look, t, 'Light', modesIn, from).value ?? t, drawn = (theme, own) => inModes({ root: { modes: { theme } }, label: { parent: 'root', color: 'ink', ...(own && { modes: { theme: own } }) } }).label;
  const want = (e) => (expected(e, ['color'], read, () => null).color || {}).want;
  ok('a token is read in the mode its layer is set to, or the nearest above it, a cleared one setting none', JSON.stringify([want(drawn('dark')), want(drawn('dark', 'light')), want(drawn('dark', 'none')), want(inModes({ label: { color: 'ink' } }).label)].map((x) => x && x.color)) === '["#ffffff","#000000","#ffffff","#000000"]', JSON.stringify([want(drawn('dark')), want(drawn('dark', 'light'))]));
  // (two collections of one axis: a mode set on one, `modeIn`, moves that one alone, and one set above on the other stands)
  const both = { collections: { A: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { a: '#000000' }, Dark: { a: '#ffffff' } } }, B: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { b: '#000000' }, Dark: { b: '#ffffff' } } } } };
  const under = (...sets) => { let up; const d = Object.fromEntries(sets.map(([mode, on], i) => { const e = { modes: { theme: mode }, ...(on && { modeIn: { theme: on } }), ...(up && { parent: up }) }; up = `p${i}`; return [up, e]; })); return inModes(d)[up].modesIn; };
  const at = (pins) => ['a', 'b'].map((t) => readPinned(both, t, 'Light', pins).value).join(' ');
  ok('a mode set on one collection of an axis moves that one alone, one set above on its mate standing', JSON.stringify([at(under(['dark'])), at(under(['dark', 'A'])), at(under(['dark', 'A'], ['light', 'B'])), at(under(['dark', 'A'], ['dark', 'B'], ['light', 'A']))]) === '["#ffffff #ffffff","#ffffff #000000","#ffffff #000000","#000000 #ffffff"]', JSON.stringify([at(under(['dark'])), at(under(['dark', 'A']))]));
  // (a mode of a collection the snapshot does not hold: the value stored was read in the page's mode, so in another none is known)
  const far = { collections: { P: { modes: ['Light'], values: { Light: { x: '#000000' } }, alias: { Light: { x: 'y' } }, aliasTo: { Light: { x: { id: 'v', collection: 'Far Look', collectionId: 'C:F', modeId: '1:0', modes: 2, further: [] } } } } } }, gone = (mode) => readPinned(far, 'x', 'Light', mode && [{ key: 'far-look', mode }]);
  ok('…and one set on a collection the snapshot does not hold leaves what points there unknown', gone().value === '#000000' && gone('light').value === '#000000' && gone('dark').value === undefined, JSON.stringify([gone(), gone('light'), gone('dark')]));
  const held = { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { z: '#000000' }, Dark: { z: '#ffffff' } } }, twin = JSON.parse(JSON.stringify({ collections: { ...far.collections, Look: held } }).replaceAll('Far Look', 'Theme')), of = (at) => readPinned(twin, 'x', 'Light', [{ key: 'theme', mode: 'light', in: at }]);
  ok('…nor is one that may be of a collection it does hold, unless the layer says which', of().value === undefined && /whose collection \(Theme\)/.test(of().unread) && of('Look').value === '#000000' && of('Theme').value === '#000000', JSON.stringify([of(), of('Look'), of('Theme')]));
  const lost = unreadFields(drawn('sepia'), ['color'], read, () => null, () => null, (k, what, from, modesIn) => whyUnread(look, 'Light', k, what, from, modesIn));
  ok('…and one in a mode no name fits is not compared, with why', lost.length === 1 && /Look has no mode sepia/.test(lost[0].why), JSON.stringify(lost)); }
// a token's value asked by name alone (tokenReader): in the collection the contracts it may come from bind it in, and
// where a component and one it places bind one name in two, unread and said, never the first's
{ const { tokenReader } = await import('./from-code.mjs');
  const T = { collections: { A: { modes: ['Light', 'Dark'], values: { Light: { edge: '#111', pad: 4 }, Dark: { edge: '#eee', pad: 4 } } }, B: { modes: ['Light'], values: { Light: { edge: '#00f', pad: 4 } } } } };
  const by = (from) => ({ anatomy: { root: { background: 'edge', ...(from && { collections: { edge: from } }) } } });
  let asked = 0; const reader = (...cs) => tokenReader(T, () => { asked++; return cs; });
  const one = reader(by('B')), two = reader(by('A'), by('B')), none = reader(by());
  ok("a token two collections hold is read in the one the component binds it in, in each mode", one.read('edge', 'light') === '#00f' && reader(by('A')).read('edge', 'dark') === '#eee' && !one.unread.size, JSON.stringify([...one.unread]));
  ok('…bound in two, by it and by one it places, or in none recorded: not read, and why is kept for the notes',
    two.read('edge', 'light') === undefined && none.read('edge', 'light') === undefined && [two, none].every((r) => r.unread.size === 1 && /edge, which A and B each hold/.test([...r.unread][0])), JSON.stringify([[...two.unread], [...none.unread]]));
  asked = 0; const plain = reader(by('B'));
  ok('…a name they agree on, or none holds, asks for no contract and is no gap', plain.read('pad', 'light') === 4 && plain.read('hug', 'light') === undefined && asked === 0 && !plain.unread.size, String(asked));
  // (review of 27317700a)
  const gone = reader(by('C')), layer = reader(by('A')), modeless = tokenReader({ collections: { A: T.collections.A, B: { modes: ['One'], values: { One: { edge: '#00f' } } } } }, () => [by('B')]);
  ok('…a collection the snapshot no longer holds is said; one with no such mode is read as it is in every mode', gone.read('edge', 'light') === undefined && /edge, which C does not hold/.test([...gone.unread][0]) && modeless.read('edge', 'sepia') === '#00f' && !modeless.unread.size, JSON.stringify([[...gone.unread], [...modeless.unread]]));
  ok('…and a layer that says its own collection is read in it, whatever the others bind', layer.read('edge', 'light', 'B') === '#00f' && !layer.unread.size);
  const { zeroTokens } = await import('./from-code.mjs'), Z = { collections: { A: { modes: ['Light'], values: { Light: { 'R/none': 4 } } }, B: { modes: ['Light'], values: { Light: { 'R/none': 0 } } } } };
  const zr = tokenReader(Z, () => [{ anatomy: { root: { radius: 'R/none', collections: { 'R/none': 'A' } } } }]), e = { kind: 'container', background: 'F/x' };
  zeroTokens(e, { kind: 'container', background: 'F/x', radius: 'R/none', collections: { 'R/none': 'B' } }, (x, from) => zr.read(x, 'light', from) ?? x);
  ok("…so a zero token of the design's part is known by that part's collection", e.radius === 'R/none', JSON.stringify(e));
  const { inModes } = await import('./rules.mjs'), M = { collections: { S: { modes: ['Base', 'Tight'], values: { Base: { 'R/set': 4 }, Tight: { 'R/set': 0 } } } } }, mr = tokenReader(M, () => []);
  const zeroIn = (modes) => { const e = { kind: 'container', background: 'F/x' }; zeroTokens(e, inModes({ root: { kind: 'container', background: 'F/x', radius: 'R/set', modes } }).root, (x, from, pins) => mr.read(x, 'base', from, pins) ?? x); return e.radius; };
  ok('…and in the modes it is set to: a token zero there alone is its zero, and at rest it is not', zeroIn({ s: 'tight' }) === 'R/set' && zeroIn({}) === undefined, JSON.stringify([zeroIn({ s: 'tight' }), zeroIn({})]));
  const { readCleared } = await import('./from-code-looks.mjs'), { placedModes } = await import('./rules.mjs'), K = { collections: { T: { modes: ['Light', 'Dark'], values: { Light: { 'F/bg': '#ffffff' }, Dark: { 'F/bg': '#00000000' } } } } }, kr = tokenReader(K, () => []), ink = (x, from, pins) => kr.read(x, 'light', from, pins) ?? x;
  const box = { component: 'Box', anatomy: { root: { kind: 'container', background: 'F/bg' }, in: { kind: 'container', parent: 'root', background: 'F/bg' } } }, cleared = (root, own) => { const a = readCleared({ root: { kind: 'container', modes: root }, b: { kind: 'instance', parent: 'root', component: 'Box', modes: own, fillless: true }, 'b/in': { kind: 'container', parent: 'b', fillless: true } }, (n) => (n === 'Box' ? box : null), ink); return [a.b.background, a['b/in'].background]; };
  ok('…a placed component\'s fill is read cleared only where it paints in the mode it is placed in, the instance\'s own over what is above it', JSON.stringify([cleared(), cleared({ theme: 'dark' }), cleared(undefined, { theme: 'dark' }), cleared({ theme: 'dark' }, { theme: 'light' })]) === '[["none","none"],[null,null],[null,null],["none","none"]]', JSON.stringify([cleared(), cleared({ theme: 'dark' }), cleared(undefined, { theme: 'dark' }), cleared({ theme: 'dark' }, { theme: 'light' })]));
  const ghost = (pins) => zeroTokens({ kind: 'instance' }, { kind: 'instance', background: 'F/bg', modesIn: pins }, ink, { fill: true }).background;
  ok('…and a fill clear in one mode alone is its token there, and no fill at rest', ghost(placedModes({ root: { modes: { theme: 'dark' } }, b: { parent: 'root' } }, 'b', { root: {} })) === 'F/bg' && ghost([]) === undefined);
  const mates = placedModes({ b: { modes: { theme: 'dark' } } }, 'b', { root: { modes: { theme: 'light' }, modeIn: { theme: 'A' } } });
  ok('…and an instance set to a mode of a whole axis is in it, whatever one collection of it its component sets', JSON.stringify(mates) === '[{"key":"theme","mode":"light","in":"A"},{"key":"theme","mode":"dark"}]', JSON.stringify(mates));
  ok('…and one that clears a mode its component sets is in that of what is above it', JSON.stringify(placedModes({ root: { modes: { theme: 'dark' } }, b: { parent: 'root', modes: { theme: 'none' } } }, 'b', { root: { modes: { theme: 'light', size: 'big' } } }).map((p) => p.mode)) === '["dark","big"]');
  const lostAt = tokenReader(M, () => []);
  ok('…and a mode no name of the collection fits leaves it unread, noted with why, asked by its name alone too', lostAt.read('R/set', 'base', undefined, [{ key: 's', mode: 'wide' }]) === undefined && lostAt.unread.size === 1 && /R\/set, for which S has no mode wide/.test([...lostAt.unread][0]), JSON.stringify([...lostAt.unread]));
  const { heightRow } = await import('./from-code-paint.mjs'), P = { collections: { A: { modes: ['Light'], values: { Light: { gut: 4 } } }, B: { modes: ['Light'], values: { Light: { gut: 8 } } } } };
  const pr = tokenReader(P, () => []), at = (t, e) => (typeof t === 'string' ? pr.read(t, 'light', ((e && e.collections) || {})[t]) ?? t : t);
  const boxed = (v, more) => ({ minHeight: 40, layout: { padding: { top: v, bottom: v, start: 0, end: 0 } }, ...more });
  ok("…a row's padding is judged in the collection its own part binds: equal there is no row, another collection's is",
    heightRow('root', boxed('gut', { collections: { gut: 'B' } }), boxed(8), at) === null && /padding|set height/.test(heightRow('root', boxed('gut', { collections: { gut: 'A' } }), boxed(8), at) || ''));
  ok('…and one left unread keeps a row that names it, never dropped nor called the same', /^root: its padding is not compared, the value of gut not read$/.test(heightRow('root', boxed('gut'), boxed(8), at) || '') && pr.unread.size === 1);
  // (2026-12-23: a colour whose token is not read was judged by its bare name, which no colour matches: "differs", no reason)
  { const { compareWithDesign } = await import('./from-code-paint.mjs'), X = await import('../parity/external.mjs');
    const compared = async (design, code, drawn, contracts = [], built = null, snapshot = T) => {
      const r = tokenReader(snapshot, () => contracts), compare = [], props = {}, c = Object.assign({ root: { kind: 'container', ...code } }, { drawn: { root: drawn } });
      await compareWithDesign({ judge: X.judge, whyUnread: X.whyUnread, elementIn: X.elementIn, invisibleBorder: X.invisibleBorder, m: { elements: { root: {} } }, layered: new Set(), props, defaults: {}, read: async () => c, base: c, fromCode: { anatomy: {} }, compare,
        structure: built || [], whens: [{}], side: { map: {} }, figma: { props, anatomy: { root: { kind: 'container', ...design } }, variants: [] },
        L: { governed: true, mode: 'light', tokens: T, argsOf: saysNothing, tokenHome: r.homeOf, value: (t, from, pins) => (typeof t === 'string' ? r.read(t, 'light', from, pins) ?? t : t) } });
      return compare.filter((x) => x.field === 'background').map(({ verdict, why }) => [verdict, why]); };
    const blue = { background: 'rgb(0, 0, 255)' }, lost = await compared({ background: 'edge' }, { background: 'other' }, blue);
    ok('a colour whose token is not read is not compared, with why, never called another colour', lost.length === 1 && lost[0][0] === 'not compared' && /edge, which A and B each hold/.test(lost[0][1]), JSON.stringify(lost));
    const nothing = await compared({ background: 'edge' }, {}, { background: 'rgba(0, 0, 0, 0)' }), homed = await compared({ background: 'edge' }, { background: 'other' }, blue, [by('C')]);
    ok('…and why names the collection it was looked for in', /edge, which C does not hold/.test(homed[0][1]), JSON.stringify(homed));
    ok('…where code paints none, unset or cleared, something against nothing differs, its value read or not', JSON.stringify([nothing, await compared({ background: 'edge' }, { background: 'none' }, { background: 'rgba(0, 0, 0, 0)' })]) === '[[["differs",null]],[["differs",null]]]', JSON.stringify(nothing));
    const at = (from, d = blue) => compared({ background: 'edge', collections: { edge: from } }, { background: 'other' }, d);
    const roomy = { collections: { Density: { modes: ['Wide', 'Tight'], values: { Wide: { gut: 8 }, Tight: { gut: 4 } } } } }, high = (gut, modes) => ({ minHeight: 40, layout: { padding: { top: gut, bottom: gut, start: 0, end: 0 } }, ...(modes && { modes }) });
    const rows = async (...sides) => { const built = []; await compared(...sides, blue, [], built, roomy); return built.length; };
    ok('…and how a part comes to its height is judged in the mode it is set to, the design and the code alike', JSON.stringify([await rows(high('gut', { density: 'tight' }), high(4)), await rows(high(4), high('gut', { density: 'tight' })), await rows(high('gut'), high(4))]) === '[0,0,1]', JSON.stringify([await rows(high('gut', { density: 'tight' }), high(4)), await rows(high(4), high('gut', { density: 'tight' })), await rows(high('gut'), high(4))]));
    ok('…one read is judged as it was, by what it draws; the same token, a paint cleared and a picture too', JSON.stringify([await at('B'), await at('A'), await compared({ background: 'edge' }, { background: 'edge' }, blue), await compared({ background: 'none' }, { background: 'other' }, blue), await compared({ background: 'IMAGE:FILL' }, { background: 'other' }, blue)].map((x) => x[0][0])) === '["same on screen","differs","same token","differs","differs"]'); }
  const sources = sourceOf('from-code.mjs');
  ok('…every source, its forks and the notes use it', sources.split('value: (x, from, pins) => (typeof x === \'string\' ? tokenAt.read(x, tier, from, pins) ?? x : x), tokensUnread: tokenAt.unread').length === 3 && sources.includes('shared ? shared.tokenAt : tokenReader(') && sources.includes("for (const x of [...(L.tokensUnread || [])].sort()) notes.push(`a token's value not read: ${x}`)")); }
// (a colour's least alpha: read through the collection its alias names, over that one's modes, and not known where the store
// cannot say it)
{ const { tokenAlphaOf } = createRequire(import.meta.url)('../snapshot/projects.cjs'), to = (more) => ({ id: 'v', collection: 'Far', collectionId: 'C:F', modeId: '1:0', ...more });
  const led = (Dark, aliasTo = to()) => ({ P: { id: 'C:P', modes: ['V'], values: { V: { x: '#ffffff' } }, alias: { V: { x: 'y' } }, ...(aliasTo && { aliasTo: { V: { x: aliasTo } } }) }, ...(Dark && { Far: { id: 'C:F', modes: ['Light', 'Dark'], values: { Light: { y: '#ffffff' }, Dark: { y: Dark } } } }) });
  const x = (collections) => tokenAlphaOf({ collections }).x, mixed = (o) => ({ P: { id: 'C:P', modes: ['V'], values: { V: { x: { color: '#ffffff', opacity: { variable: 'o', collection: 'Far' } } } } }, Far: { id: 'C:F', modes: ['Light', 'Dark'], values: { Light: { o: 100 }, Dark: { o } } } });
  const got = [x(led('#000000')), x(led('#00000080')), x(led(null, to({ modes: 2, further: [] }))), x(led('#00000080', null)), x(mixed(100)), x(mixed(50))];
  ok('a colour a token points to in another collection is as see-through as that one\'s most see-through mode, and not known where the store cannot say it or a part of it is several', JSON.stringify(got.map((a) => a ?? null)) === '[1,0.5019607843137255,null,null,1,null]', JSON.stringify(got)); }

{ // a mode is set on every collection of its axis, each reached by one of its variables, its mode by the name Figma gives it
  const m = modeSets({ collections: { '2. Primitives - Colour': { modes: ['Light', 'Dark'], keys: { 'Blue/1': 'k1' } }, '3. Semantic': { modes: ['Light', 'Dark'], keys: { 'Text/strong': 'k2' } },
    '5. Responsive type': { modes: ['Desktop', 'Mobile'], hidden: ['Heading/size'], keys: { 'Heading/size': 'k5', 'Body/size': 'k3' } }, '1. Global': { modes: ['Mode 1'], keys: { 'S/1': 'k4' } } } });
  ok('each axis names its collections, a published variable of each, and its modes by the contract\'s spelling',
    m.theme.map((x) => x.key).join() === 'k1,k2' && m.theme[0].names.dark === 'Dark' && m['5-responsive-type'][0].names.mobile === 'Mobile' && m['5-responsive-type'][0].key === 'k3' && Object.keys(m).length === 2);
  const hid = { collections: { '5. Responsive type': { modes: ['Desktop', 'Mobile'], hidden: ['Heading/size', 'Body/size'], keys: { 'Heading/size': 'k5', 'Body/size': 'k3' } } } };
  ok('…a collection all hidden from publishing has no key another file could import; in the library\'s own file it has one, with its name',
    modeSets(hid)['5-responsive-type'][0].key === undefined && modeSets(hid, { ownFile: true })['5-responsive-type'][0].key === 'k5' && modeSets(hid, { ownFile: true })['5-responsive-type'][0].name === 'Heading/size');
  // (the last of two modes of one name in code was kept, with nothing said)
  const twins = modeSets({ collections: { Theme: { modes: ['Light', 'Dark', 'dark '], keys: { a: 'k' } } } }).theme[0];
  ok('…two modes the contract spells alike are neither one\'s, and both are named', JSON.stringify([twins.names, twins.two]) === JSON.stringify([{ light: 'Light' }, { dark: ['Dark', 'dark '] }]), JSON.stringify(twins));
  const remote = { collections: { 'Icon helper': { remote: true, modes: ['Default', 'Link'], hidden: ['color/icon'], keys: { 'color/icon': 'k9' } } } };
  ok('…another library\'s collection, all hidden, has none even in the library\'s own file: the desktop app never answers its import', modeSets(remote, { ownFile: true })['icon-helper'][0].key === undefined, JSON.stringify(modeSets(remote, { ownFile: true })));
}

passed();
