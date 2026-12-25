#!/usr/bin/env node
// tools/parity/external.mjs: the code audit's pure parts.
import { ok, n } from '../shared/cases.mjs';
import { parseColour as rgba } from './values.mjs';
import { createRequire as __cr } from 'node:module';
import { gotTokenOf, wholeVars, judge, expected, combinations, argsFor, group, where, compareProps, frameworkProps, draftEntry, joinProp, suspectMappings, tokenWords, cssShadows, shadowKey, compareTokens, readApi, elementIn, tokenSides, winning, invisibleBorder, storyKey, componentKey, insideAudited, contractEntry, varChain, valueJoin, findStory, effectiveProps, exceptionsUnsaid, engineFiles, forcedStates } from './external.mjs';

import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fieldsFor } from './pair.mjs';
import { createRequire } from 'node:module';
// what a library on the framework these fixtures are written in is given (audit-defaults codeProps, then frameworks): no MUI fact lives in the code
const HOUSE = JSON.parse(readFileSync(new URL('../../standards/audit-settings.json', import.meta.url), 'utf8'))['audit-defaults'];
const FW = createRequire(import.meta.url)('../snapshot/projects.cjs').codeProfile(HOUSE, HOUSE.frameworks.mui);

ok('a colour reads from hex, rgb() and rgba() in either syntax',
  JSON.stringify(rgba('#c40d22')) === '[196,13,34,1]' && JSON.stringify(rgba('rgb(0 0 0 / 0.1)')) === '[0,0,0,0.1]'
  && JSON.stringify(rgba('rgba(22, 22, 22, 0.075)')) === '[22,22,22,0.075]' && rgba('nonsense') === null);

ok('a colour written differently that draws the same over what is behind it looks the same; one that draws differently differs',
  judge({ color: '#eeeeee' }, 'rgba(22, 22, 22, 0.075)') === 'looks-same'
  && judge({ color: 'rgb(22 22 22 / 0.644)' }, 'rgb(97, 97, 97)', 'rgb(238, 238, 238)') === 'looks-same'
  && judge({ color: 'rgb(22 22 22 / 0.644)' }, 'rgb(97, 97, 97)') === 'differs'
  && judge({ color: '#c40d22' }, 'rgba(0, 0, 0, 0.914)') === 'differs'
  && judge({ color: '#c40d22' }, 'rgb(196, 13, 34)') === 'same'
  // two opaque colours a few levels apart are two tokens, not one drawn twice
  && judge({ color: '#fffcfc' }, 'rgb(253, 253, 253)') === 'differs');

ok('numbers are the same within half a pixel', judge(18.4, 18) === 'same' && judge(18.4, 16) === 'differs');

const value = (t) => ({ 'S/12': 12, 'C/red': '#c40d22', 'Stroke/1': 1, 'C/soft': 'rgb(0 0 0 / 0.1)' }[t] ?? t);
const style = () => ({ size: 16, lineHeight: 1.15, weight: 'Medium', letterSpacing: -0.01 });
// (2026-12-22: read by name alone, a name two collections hold gave the first one's value)
ok('a name two collections hold is read in the one its element records', (() => {
  const { valueOf } = __cr(import.meta.url)('../snapshot/tokens.cjs');
  const snap = { collections: { A: { modes: ['V'], values: { V: { 'C/x': '#111111', 'S/x': 4 } } }, B: { modes: ['V'], values: { V: { 'C/x': '#222222', 'S/x': 8 } } } } };
  const r = expected({ kind: 'container', background: 'C/x', radius: 'S/x', minWidth: 'S/x', collections: { 'C/x': 'B', 'S/x': 'B' } }, ['background', 'radius', 'size'], (t, from) => valueOf(snap, t, 'V', from) ?? t, () => null);
  return r.background.want.color === '#222222' && r.radius.want === 8 && r['min-width'].want === 8;
})());

// (report d37aacb1, 2026-12-23: a gap bound to a name two collections hold was wanted at "gap/m", the name itself)
{
  const { valueOf } = __cr(import.meta.url)('../snapshot/tokens.cjs');
  const snap = { collections: { A: { modes: ['V'], values: { V: { 'gap/m': 8, 'C/x': '#111111', 'S/w': 'wide' } } }, B: { modes: ['V'], values: { V: { 'gap/m': 12, 'C/x': '#222222' } } } } };
  const v = (t, from) => (typeof t === 'string' ? valueOf(snap, t, 'V', from) ?? t : t);
  const read = (e, fields) => { const told = [], out = expected(e, fields, v, () => null, () => null, (k, what) => told.push([k, what])); return { told, want: Object.fromEntries(Object.entries(out).map(([k, x]) => [k, x.want])) }; };
  const is = (r, want, told) => JSON.stringify(r) === JSON.stringify({ told, want });
  const box = { kind: 'container', layout: { gap: 'gap/m', padding: { top: 'gap/m', end: 4, bottom: 4, start: 4 } }, background: 'C/x', radius: [2, 'gap/m', 2, 2], minWidth: 'gap/m', border: { color: 'C/x', width: 'gap/m' } }, all = ['gap', 'padding', 'background', 'radius', 'size', 'border'];
  const lost = read(box, all), known = read({ ...box, collections: { 'gap/m': 'B', 'C/x': 'B' } }, all);
  ok('a name two collections hold, its collection not recorded, is wanted nowhere and told, field by field', is(lost, { 'padding-end': 4, 'padding-bottom': 4, 'padding-start': 4 },
    [['gap', 'gap/m'], ['padding-top', 'gap/m'], ['background', 'C/x'], ['radius', 'gap/m'], ['min-width', 'gap/m'], ['border-width', 'gap/m'], ['border-color', 'C/x']]), JSON.stringify(lost));
  ok('…and recorded, it is read there, nothing told', known.told.length === 0 && known.want.gap === 12 && known.want['border-color'].color === '#222222' && known.want.radius[1] === 12, JSON.stringify(known));
  ok('a picture or a gradient is no colour to want; a paint the contract clears is none drawn', is(read({ kind: 'graphic', background: 'IMAGE:FILL' }, ['color']), {}, [['color', 'IMAGE:FILL']])
    && read({ kind: 'graphic', background: { type: 'GRADIENT_LINEAR' } }, ['color']).told.length === 1 && is(read({ kind: 'container', background: 'none', shadow: 'none' }, ['background', 'shadow']), { background: { color: 'rgb(0 0 0 / 0)' }, shadow: 'none' }, []));
  ok('a text or effect style the snapshot does not hold is told, not passed over', is(read({ kind: 'text', typography: 'Gone', shadow: 'Gone' }, ['typography', 'shadow']), {}, [['typography', 'Gone'], ['shadow', 'Gone']]));
  ok('a stroke said per side is wanted at the side that draws it, as code\'s is read; one with no weight said is told', read({ border: { color: '#000000', width: [0, 0, 3, 0] } }, ['border']).want['border-width'] === 3
    && read({ border: { color: '#000000', sides: { top: 0, end: 0, bottom: 2, start: 0 } } }, ['border']).want['border-width'] === 2 && JSON.stringify(read({ border: { color: '#000000' } }, ['border']).told) === '[["border-width",null]]');
  const cast = (color, type = 'DROP_SHADOW') => read({ shadow: { layers: [{ type, x: 0, y: 2, blur: 4, spread: 0, color }] } }, ['shadow']);
  ok('a shadow of its own layers is wanted as a style\'s is; a blur alone is no shadow; a layer whose colour is no value is told', cast('#000000').want.shadow === '0 2 4 0 0,0,0,1' && cast(undefined, 'LAYER_BLUR').want.shadow === 'none' && cast('C/x').told.length === 1, JSON.stringify(cast('#000000')));
  const { whyUnread, unreadFields } = await import('./external.mjs'), why = (k, what, from) => whyUnread(snap, 'V', k, what, from);
  ok('why it is not compared is said: both collections named, a style gone, a value of another kind', /A and B each hold/.test(why('gap', 'gap/m')) && /Gone, which no collection holds/.test(why('gap', 'Gone')) && /no text style it names: Gone/.test(why('typography', 'Gone')) && /holds "wide", which is no number/.test(why('gap', 'S/w')) && /not one colour/.test(why('color', 'IMAGE:FILL')));
  const two = { ...snap, textStyles: [{ name: 'Body', size: 16 }, { name: 'Body', size: 20 }], effects: [{ name: 'Raise' }, { name: 'Raise' }] };
  ok('a text or an effect style two hold is said so, never as gone', /2 text styles are named Body/.test(whyUnread(two, 'V', 'typography', 'Body')) && /2 effect styles are named Raise/.test(whyUnread(two, 'V', 'shadow', 'Raise')) && /no effect style named Gone/.test(whyUnread(two, 'V', 'shadow', 'Gone')));
  const { unpairedSaid } = await import('./external.mjs'), at = (...p) => p.map((x) => ({ path: x }));
  ok('why an element is paired with nothing is said by kind, with the elements it could be', /^2 elements .*: p1, p2$/.test(unpairedSaid({ kind: 'tied', candidates: at('p1', 'p2') })) && /another part beside it.*: p1$/.test(unpairedSaid({ kind: 'shared', candidates: at('p1') })) && /nothing in the markup names it, and no element/.test(unpairedSaid({ kind: 'no-match', candidates: [] })) && unpairedSaid(undefined) === unpairedSaid({ kind: 'no-match', candidates: [] }));
  // (a layer set to a mode, or under one that is, is drawn in it; it was read in the page's)
  { const { inModes } = await import('../component-contract/rules.mjs'), { readPinned } = createRequire(import.meta.url)('../snapshot/tokens.cjs');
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
  const some = unreadFields(box, all, v, () => null, () => null, why);
  ok('a field of which nothing is read is listed with why; one read in part is not', some.map((x) => x.field).join() === 'gap,background,radius,size,border' && /A and B/.test(some[0].why), JSON.stringify(some));
  const { fieldsFor } = await import('./pair.mjs'), zero = { collections: { A: { modes: ['V'], values: { V: { z: 0 } } }, B: { modes: ['V'], values: { V: { z: 4 } } } } }, pad = (c) => fieldsFor({ kind: 'container', layout: { padding: { top: 'z' } }, collections: { z: c } }, (t, from) => valueOf(zero, t, 'V', from) ?? t);
  ok('a padding is none by its value in the collection it is bound in', pad('A').length === 0 && pad('B').join() === 'padding');
}

{
  const dir = mkdtempSync(path.join(tmpdir(), 'sides-'));
  writeFileSync(path.join(dir, 't.mjs'), "export const tree = { light: { x: '#222222' } }; export const sizes = { s: 4 };");
  const snap = { collections: { Old: { modes: ['Light'], values: { Light: { 'C/x': '#111111' } } }, Semantic: { modes: ['Light'], values: { Light: { 'C/x': '#222222' } } },
    Prim: { modes: ['V'], values: { V: { 'Size/s': 4 } } }, Late: { modes: ['V'], values: { V: { 'Size/s': 9 } } } } };
  const spec = { colours: { collection: 'Semantic', file: 't.mjs', export: 'tree' }, sizes: { Size: { file: 't.mjs', export: 'sizes', as: 'size' } } };
  const { ours } = await tokenSides(snap, dir, spec);
  ok('the token comparison reads a colour two collections hold in the collection it is comparing', ours[0].value === '#222222');
  // (the map records no collection for a size: the first to hold the prefix was taken, the other's dropped in silence)
  const gaps = [], t = compareTokens(ours.slice(1), [{ group: 'size', name: 'sizes.s', words: ['size', 's'], value: 4 }], gaps);
  ok('…a size two collections hold with other values is a gap that names both, in no count', t.size.checked === 0 && t.size.rows.length === 0 && gaps.length === 1 && gaps[0].at === 'Size/s' && /Prim and Late each hold/.test(gaps[0].why), JSON.stringify([t, gaps]));
  const apart = { collections: { ...snap.collections, Late: { modes: ['V'], values: { V: { 'Size/l': 9 } } } } }, both = await tokenSides(apart, dir, { sizes: { Size: spec.sizes.Size, Gone: spec.sizes.Size } });
  ok('…a prefix two collections share is read in both; one no collection holds is a gap', JSON.stringify(both.ours.map((o) => [o.name, o.value])) === '[["Size/s",4],["Size/l",9]]' && both.unstated.gaps.map((g) => g.at).join() === 'Gone', JSON.stringify(both));

  // an opacity's unit: its scope on record, or a layer bound to it, says percent; a name alone is marked
  const dim = { 'Fade/off': 40, 'Fade/wait': 1, 'Fade/added': 30, 'Fade/two': 20, 'Dim/opacity': 60, 'Gap/s': 8 };
  const held = { collections: { Semantic: { modes: ['Light'], values: { Light: dim }, scopes: { 'Fade/off': ['OPACITY'], 'Fade/wait': ['ALL_SCOPES'], 'Gap/s': ['GAP'] } }, Other: { modes: ['V'], values: { V: { 'Fade/two': 5 } } } } };
  const contracts = [{ anatomy: { root: { opacity: 1 }, a: { opacity: 'Fade/two', collections: { 'Fade/two': 'Other' } } }, variants: [{ set: { 'root.opacity': 'Fade/wait' }, add: { b: { opacity: 'Fade/added' } } }] }];
  const unit = await tokenSides(held, dir, { colours: spec.colours }, contracts);
  ok('an opacity is a percent by its scope or a layer bound to it, whatever its name or size; by its name alone it is marked; a name another collection\'s layer binds is not', JSON.stringify(unit.ours.map((o) => o.value)) === '[0.4,0.01,0.3,20,0.6,8]' && JSON.stringify(unit.unstated.assisted) === '{"opacity-by-name":["Dim/opacity"],"size-at-default-mode":[],"mode-not-stated":[]}', JSON.stringify(unit));
  // (one known by its name alone was divided by 100 whatever it counts to; the token build tells by the values)
  const small = await tokenSides({ collections: { Semantic: { modes: ['Light'], values: { Light: { 'Dim/opacity': 0.6, 'Rest/opacity': 1 } } } } }, dir, { colours: spec.colours });
  ok('an opacity known by its name alone counts to 1 where none of them is over 1', JSON.stringify(small.ours.map((o) => o.value)) === '[0.6,1]', JSON.stringify(small.ours));
  const spelt = await tokenSides({ collections: { Semantic: { modes: ['LIGHT '], values: { 'LIGHT ': { 'C/x': '#222222' } } } } }, dir, { colours: spec.colours });
  ok('the code\'s tree of a mode is found by the mode\'s name as code writes it', spelt.theirs.map((o) => o.name).join() === 'light.x', JSON.stringify(spelt));
  // (a snapshot that keeps an alias with no word of the collection it leads to cannot vouch for the value in that mode)
  const doubted = await tokenSides({ collections: { Semantic: { modes: ['Light', 'Dark'], values: { Light: { 'C/x': '#111111' }, Dark: { 'C/x': '#111111' } }, alias: { Light: { 'C/x': 'P/x' }, Dark: { 'C/x': 'P/x' } } }, Prim: { modes: ['Light', 'Dark'], values: { Light: { 'P/x': '#111111' }, Dark: { 'P/x': '#eeeeee' } } } } }, dir, { colours: spec.colours });
  ok('a value whose mode the snapshot does not vouch for is named with the comparison, by its mode', doubted.unstated.assisted['mode-not-stated'].join() === 'C/x (Dark)', JSON.stringify(doubted.unstated));

  // effects: a blur, and a shadow whose colour is written elsewhere, were matched by what was left of them, or dropped
  writeFileSync(path.join(dir, 'e.mjs'), "export const shadows = { a: '0px 1px 2px 0px #000000', b: '0px 3px 4px 0px var(--ink)', c: 'none' }; export const type = { bodyMd: { fontSize: 14, fontWeight: 400, lineHeight: '21px' }, bodyLg: { fontSize: 18, fontWeight: 500, lineHeight: 1.4 } };");
  const layer = (o) => ({ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000', ...o });
  const drawn = await tokenSides({ collections: {}, effects: [{ name: 'Low', layers: [layer()] }, { name: 'Named', layers: [layer({ y: 3, color: 'Ink/soft' })] }, { name: 'Glass', layers: [{ type: 'BACKGROUND_BLUR', blur: 6 }] }],
    textStyles: [{ name: 'Body/md', size: 14, weight: 'Regular', lineHeight: 1.5 }, { name: 'Body/lg', size: 18, weight: 'Odd', lineHeight: 1.4 }] }, dir, { effects: { file: 'e.mjs', export: 'shadows' }, textStyles: { file: 'e.mjs', export: 'type' } });
  const seen = compareTokens(drawn.ours, drawn.theirs, drawn.unstated.gaps);
  ok('a blur, a shadow whose colour is no value and a code shadow with none written in it are gaps, never missing or only in code', seen.effect.same === 1 && seen.effect.missing === 0 && seen.effect.onlyInCode === 0 && drawn.unstated.gaps.filter((g) => g.kind === 'effect-unread').map((g) => g.at).join() === 'Named,Glass,b,c', JSON.stringify([seen, drawn.unstated]));
  ok('a line height the code writes as no ratio is a gap, and a weight whose word is not known is unmeasured, neither a difference', seen.type.differs === 0 && seen.type.same === 1 && seen.type.unmeasured.join() === 'Body/lg' && drawn.unstated.gaps.some((g) => g.at === 'Body/md' && /21px/.test(g.why)), JSON.stringify([seen, drawn.unstated]));
  const tie = [], two = (a, b) => compareTokens([{ group: 'colour', name: 'x', words: ['x'], value: '#111111' }], [{ group: 'colour', name: 'x', words: ['x'], value: a }, { group: 'colour', name: 'X', words: ['x'], value: b }], tie).colour;
  const [apartTwo, alike] = [two('#333333', '#111111'), two('#111111', '#111111')];
  ok('two code tokens of the same words and other values are a gap, never the last taken; alike, they are the one', apartTwo.checked === 0 && apartTwo.rows.length === 0 && alike.same === 1 && alike.onlyInCode === 0 && tie.length === 1 && /x and X/.test(tie[0].why), JSON.stringify([apartTwo, alike, tie]));
  const lone = drawn.unstated.gaps.find((g) => g.at === 'Body/md');
  ok('…and is said as the code\'s value unread, not as two tokens of one name', lone.kind === 'token-unread', JSON.stringify(lone));
  const behind = [], second = compareTokens([{ group: 'colour', name: 'x', words: ['x'], value: 1 }], [{ group: 'colour', name: 'x', words: ['x'], value: 1 }, { group: 'colour', name: 'X', words: ['x'], value: 1, unread: 'in ch' }], behind).colour;
  ok('…a second code token of the same words that could not be read is said with its own reason', second.checked === 0 && behind.length === 1 && behind[0].kind === 'token-unread' && behind[0].why === 'in ch', JSON.stringify([second, behind]));
  // a style that draws a blur beside its shadow is not compared, nor is the code's shadow said to be only there
  const mixed = await tokenSides({ collections: {}, effects: [{ name: 'Both', layers: [layer(), { type: 'LAYER_BLUR', blur: 6 }] }] }, dir, { effects: { file: 'e.mjs', export: 'shadows' } });
  const beside = compareTokens(mixed.ours, mixed.theirs, mixed.unstated.gaps).effect;
  ok('a shadow drawn with a blur is a gap, and the code shadow of its shape is not only in code', (!beside || beside.onlyInCode === 0) && mixed.unstated.gaps.some((g) => g.at === 'Both' && /LAYER_BLUR/.test(g.why)), JSON.stringify([beside, mixed.unstated]));
  // tracking: the code's px as a share of its size, another unit a gap; the design's unmeasured one no 0
  writeFileSync(path.join(dir, 'l.mjs'), "const s = (letterSpacing) => ({ fontSize: 20, fontWeight: 400, lineHeight: 1.5, letterSpacing }); export const type = { a: s('0.2px'), b: s('0.02em'), c: s('1ch'), d: s('0.3em'), e: s('normal'), f: { ...s('0.2px'), fontSize: '1.25rem' }, g: { ...s('0.2px'), fontSize: '20px' } };");
  const track = (name, letterSpacing) => ({ name, size: 20, weight: 'Regular', lineHeight: 1.5, letterSpacing });
  const set = await tokenSides({ collections: {}, textStyles: [track('a', 0.01), track('b', 0.02), track('c', 0.02), track('d', null), track('e', 0), track('f', 0.01), track('g', 0.01)] }, dir, { textStyles: { file: 'l.mjs', export: 'type' } });
  const spaced = compareTokens(set.ours, set.theirs, set.unstated.gaps).type;
  ok('a letter spacing in px is read against its size, one in another unit is a gap, and one the design leaves unmeasured is said', spaced.differs === 0 && spaced.same === 5 && spaced.unmeasured.join() === 'd' && set.unstated.gaps.map((g) => g.at).join() === 'c,f', JSON.stringify([spaced, set.unstated]));
  const modal = await tokenSides({ collections: { P: { modes: ['V', 'W'], defaultMode: 'V', values: { V: { 'Size/s': 4, 'Size/m': 7 }, W: { 'Size/s': 6, 'Size/m': 7 } } } } }, dir, { sizes: { Size: spec.sizes.Size } });
  ok('a size another mode holds with another value is marked as compared at its default mode', modal.ours[0].value === 4 && modal.unstated.assisted['size-at-default-mode'].join() === 'Size/s', JSON.stringify(modal));
  // (a size that points into another collection has that one's modes: led to 4 and 8, held or, its other modes not known, not)
  const led = (Far) => tokenSides({ collections: { P: { id: 'C:P', modes: ['V'], defaultMode: 'V', values: { V: { 'Size/s': 4 } }, alias: { V: { 'Size/s': 'Dim/s' } }, aliasTo: { V: { 'Size/s': { id: 'v', collection: 'Far', collectionId: 'C:Far', modeId: '1:0', modes: 2 } } } }, ...(Far && { Far: { id: 'C:Far', modes: ['V', 'W'], defaultMode: 'V', values: Far, alias: {}, aliasTo: {} } }) } }, dir, { sizes: { Size: spec.sizes.Size } });
  const ledTo = await led({ V: { 'Dim/s': 4 }, W: { 'Dim/s': 8 } }), half = await led({ V: { 'Dim/s': 4 }, W: {} }), flat = await led({ V: { 'Dim/s': 4 }, W: { 'Dim/s': 4 } });
  ok('…and so is one whose other value is in a mode of the collection it points into, or is not known there; one the same in both is not',
    [ledTo, half, flat].map((x) => `${x.ours[0].value} ${x.unstated.assisted['size-at-default-mode']}`).join('|') === '4 Size/s|4 Size/s|4 ', JSON.stringify([ledTo, half, flat]));
  const clash = await tokenSides({ collections: { P: { modes: ['V', 'W'], defaultMode: 'V', values: { V: { 'Size/s': 4 }, W: { 'Size/s': 6 } } }, Q: { modes: ['V'], values: { V: { 'Size/s': 9 } } } } }, dir, { sizes: { Size: spec.sizes.Size } });
  ok('…and one that could not be read is not marked as compared', !!clash.ours[0].unread && clash.unstated.assisted['size-at-default-mode'].length === 0, JSON.stringify(clash));
  rmSync(dir, { recursive: true });
}

const e = expected({ kind: 'container', background: 'C/red', layout: { padding: { top: 'S/12', end: 'S/12', bottom: 'S/12', start: 'S/12' } }, border: { color: 'C/soft', width: ['Stroke/1'] } }, ['background', 'padding', 'border'], value, style);
const t = expected({ kind: 'text', color: 'C/red', typography: 'Label/md' }, ['color', 'typography'], value, style);
ok('what the contract says an element should measure, each value with the token it came from',
  e.background.want.color === '#c40d22' && e.background.token === 'C/red' && e['padding-start'].want === 12 && e['border-width'].want === 1
  && t['line-height'].want === 18.4 && t['font-weight'].want === 500 && t['letter-spacing'].want === -0.16);
ok('no fill drawn is a transparent box; no border drawn is a width of 0',
  expected({ kind: 'container' }, ['background', 'border'], value, style).background.want.color === 'rgb(0 0 0 / 0)'
  && expected({ kind: 'container' }, ['border'], value, style)['border-width'].want === 0);
ok('a border the contract clears (`none`) is a width of 0, no colour asked',
  ((x) => x['border-width'].want === 0 && !('border-color' in x))(expected({ kind: 'instance', border: 'none' }, fieldsFor({ kind: 'instance', border: 'none' }), value, style)));

const contract = { props: { size: { type: 'enum', values: ['l', 's'], default: 'l' }, disabled: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'hover', 'loading'], default: 'rest' }, icon: { type: 'boolean', default: false } },
  invalid: [{ disabled: true, state: 'hover' }] };
const map = { props: { size: 'size', disabled: 'disabled', state: { pseudo: { hover: 'hover' }, skip: ['loading'] }, icon: { fixed: false } }, fixed: { children: 'Go' } };
const all = combinations(contract, map);
ok('every combination the map varies, without the contract\'s invalid ones or the map\'s skipped values, fixed props held',
  all.length === 6 && !all.some((w) => w.disabled && w.state === 'hover') && !all.some((w) => w.state === 'loading') && all.every((w) => w.icon === false));

ok('a combination becomes the story\'s args and the pointer state to force',
  JSON.stringify(argsFor({ size: 's', disabled: true, state: 'hover', icon: false }, map)) === JSON.stringify({ args: { children: 'Go', size: 's', disabled: true }, pseudo: 'hover' })
  && argsFor({ role: 'tertiary' }, { props: { role: { arg: 'variant', values: { tertiary: 'text' } } } }).args.variant === 'text');

// (2026-12-24, a review: focus a pointer gives was forced with the ring keyboard focus brings)
const twoFoci = { props: { state: { pseudo: { focus: ':focus', focusVisible: ':focus-visible' } } } }, heldFocus = (map, state) => { const { pseudo, plain } = argsFor({ state }, map); return [pseudo.replace(/^:/, ''), !!plain].join(); };
ok('pointer focus of a map that draws keyboard focus apart is forced by itself, and no other state',
  heldFocus(twoFoci, 'focus') === 'focus,true' && heldFocus(twoFoci, 'focusVisible') === 'focus-visible,false' && heldFocus({ props: { state: { pseudo: { focus: ':focus' } } } }, 'focus') === 'focus,false');

// (2026-12-24, a third review: a map made from the contract leaves keyboard focus out, so it never said it is drawn apart)
{ const pointed = (values) => { const c = { props: { state: { type: 'enum', role: 'interaction', figma: 'State', values: ['rest', ...values], default: 'rest', pointer: values } } };
    __cr(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, { pseudoClasses: { focused: ':focus', ringed: ':focus-visible' } });
    return heldFocus({ props: effectiveProps(c, {}, {}, {}) }, 'focused'); };
  // (2026-12-24, a fourth review: a person's states for the same prop hid that the design draws keyboard focus apart)
  { const c = { props: { state: { type: 'enum', role: 'interaction', figma: 'State', values: ['rest', 'focused', 'ringed'], default: 'rest', pointer: ['focused', 'ringed'] } } };
    __cr(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, { pseudoClasses: { focused: ':focus', ringed: ':focus-visible' } });
    const by = heldFocus({ props: effectiveProps(c, { state: { pseudo: { focused: 'focus' } } }, {}, {}) }, 'focused');
    ok('…and of a person\'s own states, the design\'s keyboard focus left out of them', by === 'focus,true', by); }
  // (the same review: a compared reading forced pointer focus with the ring too)
  { const f = forcedStates(twoFoci.props), one = forcedStates({ a: 'tone', state: { pseudo: { focus: ':focus', gone: ':hover' }, skip: ['gone'] } });
    ok('forcedStates: a map\'s states by the design\'s values, pointer focus said to be forced by itself, a skipped one left out, none for a map that forces none',
      f.focus.plain === true && !f.focusVisible.plain && Object.keys(one).join() === 'focus' && !one.focus.plain && forcedStates({ a: 'tone' }) === null, [f, one]); }
  ok('forcedStates: a boolean that narrows the state, listed before the state prop, is not taken for it',
    Object.keys(forcedStates({ ring: { pseudo: { true: ':focus-visible' }, narrows: ':focus' }, state: { pseudo: { focused: ':focus' } } })).join() === 'focused');
  ok('…and of a map made from a contract that draws both, which leaves keyboard focus out', pointed(['focused', 'ringed']) === 'focus,true' && pointed(['focused']) === 'focus,false', [pointed(['focused', 'ringed']), pointed(['focused'])]); }

const W = (feedback, state) => ({ feedback, state, icon: false });
const rows = [W('neutral', 'rest'), W('neutral', 'hover'), W('danger', 'rest'), W('danger', 'hover')].flatMap((when) => [
  { verdict: 'differs', element: 'root', field: 'border-width', when, want: 1, got: 0 },
  { verdict: when.feedback === 'danger' ? 'differs' : 'same', element: 'root', field: 'background', when, want: 'red', got: 'black' }]);
const g = group(rows);
ok('differences are grouped by element and field, with every combination they show in, real ones first',
  g.length === 2 && g[0].count === 4 && g[0].of === 4 && g[0].seen.length === 4 && g[1].count === 2);
ok('where a difference shows: every combination, or the prop values its combinations share, never a prop held fixed for all',
  g[0].where.every === true && JSON.stringify(g[1].where.shared) === '{"feedback":"danger"}'
  && JSON.stringify(where([W('danger', 'rest')], [W('danger', 'rest'), W('neutral', 'hover')], { state: 'rest' })) === '{"every":false,"shared":{"feedback":"danger"}}'
  && JSON.stringify(where([W('neutral', 'rest')], [W('neutral', 'rest'), W('danger', 'hover')], { feedback: 'neutral', state: 'rest' })) === '{"every":false,"shared":{"feedback":"neutral","state":"rest"}}');

const pc = { props: {
  size: { type: 'enum', values: ['large', 'small'], default: 'large', figma: 'Size' },
  role: { type: 'enum', values: ['primary', 'tertiary'], default: 'primary', figma: 'Role' },
  feedback: { type: 'enum', values: ['neutral', 'success', 'danger'], default: 'neutral', figma: 'Feedback' },
  state: { type: 'enum', values: ['rest', 'hover', 'loading'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' },
  leftIcon: { type: 'boolean', default: false, figma: 'Left icon' } } };
const pm = { props: { size: 'size', role: { arg: 'variant', values: { primary: 'contained', tertiary: 'text' } }, feedback: { arg: 'color', values: { neutral: 'primary', success: 'positive' } }, state: { pseudo: { hover: 'hover' } }, leftIcon: { fixed: false } } };
const pm2 = { props: { ...pm.props, leftIcon: { code: 'startIcon', fixed: false } } };
const args = { size: { options: ['small', 'large'], default: 'medium' }, startIcon: { options: null }, variant: { options: ['contained', 'text', 'ai'], default: 'contained' }, color: { options: ['primary', 'danger'], default: 'primary' }, loading: { options: null, default: false } };
const byProp = Object.fromEntries(compareProps(pc, pm, args).map((r) => [r.prop, r.findings.map((f) => `${f.kind}: ${f.detail}`)]));
ok('the design\'s props against the code\'s: a rename, a translated value, a value code lacks, extra code values, another default, an unjoined prop',
  JSON.stringify(byProp.size) === JSON.stringify(['default: large in design, medium in code'])
  && byProp.role.includes('renamed: role in design, variant in code') && byProp.role.includes('value-renamed: primary in design, contained in code') && byProp.role.includes('only-in-code: ai')
  && byProp.feedback.includes('value-renamed: success in design, positive in code') && byProp.feedback.includes('missing: code does not offer success')
  && JSON.stringify(byProp.state) === JSON.stringify(['ok: loading is a prop of its own in code'])
  && byProp.leftIcon[0].startsWith('not-mapped')
  && JSON.stringify(compareProps(pc, pm2, args).find((r) => r.prop === 'leftIcon').findings) === JSON.stringify([{ kind: 'renamed', detail: 'left icon in design, startIcon in code' }])
  && JSON.stringify(argsFor({ leftIcon: false }, pm2)) === JSON.stringify({ args: {}, pseudo: null }));

const dts = `export interface ButtonOwnProps {
  color?: OverridableStringUnion<'inherit' | 'primary' | 'secondary', ButtonPropsColorOverrides> | undefined;
  disabled?: boolean | undefined;
  size?: OverridableStringUnion<'small' | 'medium' | 'large', ButtonPropsSizeOverrides> | undefined;
  startIcon?: React.ReactNode;
  variant?: OverridableStringUnion<'text' | 'outlined' | 'contained', ButtonPropsVariantOverrides> | undefined;
}`;
const mp = frameworkProps(dts, FW);
ok('MUI\'s own props from its type definitions: a string union\'s values, else the type',
  mp.variant.values.join() === 'text,outlined,contained' && mp.color.values.join() === 'inherit,primary,secondary' && mp.disabled.type === 'boolean' && mp.startIcon.type === 'React.ReactNode');
{
  const plain = createRequire(import.meta.url)('../snapshot/projects.cjs').codeProfile(HOUSE, {});
  const only = compareProps({ component: 'X', props: {} }, { props: {} }, { onClick: {}, className: {}, density: { options: ['a'] } }, null, plain).map((r) => r.code.prop);
  ok('a library on no framework still knows a handler and a class are no design prop: the platform\'s facts are the house\'s, not a framework\'s', only.join() === 'density');
}
const withMui = compareProps(pc, pm, args, mp, FW);
ok('each joined prop says what MUI calls it and MUI\'s own values; a prop MUI does not have says so',
  withMui.find((r) => r.prop === 'role').framework.values.join() === 'text,outlined,contained'
  && withMui.find((r) => r.prop === 'feedback').framework.prop === 'color'
  && compareProps(pc, { props: { size: 'buttonSize' } }, { buttonSize: { options: ['l'] } }, mp, FW).find((r) => r.prop === 'size').framework.prop === null);

ok('past a cap, combinations are each prop moved alone from its default',
  combinations(contract, map, 3).length === 4 && combinations(contract, map, 3).every((w) => [w.size !== 'l', w.disabled, w.state !== 'rest'].filter(Boolean).length <= 1));

const dc = { props: { labelText: { type: 'string' }, size: { type: 'enum', values: ['small', 'large'], default: 'large' }, tone: { type: 'enum', values: ['info', 'error'], default: 'info' }, kind: { type: 'enum', values: ['x', 'y'], default: 'x' }, disabled: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'hover', 'loading'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
  anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', background: 'Bg' } } };
const de = draftEntry(dc, { children: {}, size: { options: ['small', 'medium', 'large'] }, severity: { options: ['info', 'error', 'success'] }, disabled: {} }, 'alert--playground');
// covers parity: state-hover
ok('a drafted entry joins props by name or by options that hold every value, leaves the rest at their default, and leaves its elements to the pairing rule',
  de.draft && de.props.size === 'size' && de.props.tone === 'severity' && de.props.disabled === 'disabled' && de.props.kind.fixed === 'x'
  && de.props.labelText.arg === 'children' && de.props.state.pseudo.hover === 'hover' && de.props.state.skip.join() === 'loading'
  && !de.elements);

{
  const own = { ...dc, props: { ...dc.props, state: { ...dc.props.state, pointer: ['hover', 'press'], values: ['rest', 'hover', 'press'] } } };
  // https://html.spec.whatwg.org/multipage/semantics-other.html#pseudo-classes, :active: an element being pressed
  // covers parity: state-pressed
  ok('a drafted entry forces a pressed state as :active where the settings name nothing else', draftEntry(own, {}, 's').props.state.pseudo.press === 'active');
  __cr(import.meta.url)('../snapshot/projects.cjs').recordSettings(own, { pseudoClasses: { hover: ':hover', press: ':focus-within' } });
  ok("a drafted entry names a pointer state's pseudo-class by the contract's own settings, not the house's", draftEntry(own, {}, 's').props.state.pseudo.press === 'focus-within');
}

ok('a token path is the same words in any separator or case, letters and digits apart',
  tokenWords('Color/Background/AI/hue-1').join() === tokenWords(['color', 'background', 'ai', 'hue1']).join()
  && tokenWords('Color/Background/Neutral/primary-translucent').join() === tokenWords(['color', 'background', 'neutral', 'primaryTranslucent']).join());

ok('a CSS shadow and a Figma effect drawing the same thing have one key; inset is part of it',
  shadowKey(cssShadows('0px 2px 4px 0px rgba(0, 0, 0, 0.1), 0px 2px 4px 0px rgba(255, 255, 255, 0.2) inset'))
    === shadowKey([{ x: 0, y: 2, blur: 4, spread: 0, color: 'rgb(0 0 0 / 0.1)' }, { inset: true, x: 0, y: 2, blur: 4, spread: 0, color: 'rgba(255,255,255,0.2)' }]));

ok('a shadow Chrome reports in color(srgb) or oklch keys as the Figma layer it draws, its colour\'s zeros not read as offsets',
  shadowKey(cssShadows('color(srgb 0 0 0 / 0.1) 0px 1px 0px 0px inset')) === shadowKey([{ inset: true, x: 0, y: 1, blur: 0, spread: 0, color: 'rgb(0 0 0 / 0.1)' }])
  && shadowKey(cssShadows('oklch(0 0 0 / 0.1) 0px 1px 0px 0px inset')) === shadowKey([{ inset: true, x: 0, y: 1, blur: 0, spread: 0, color: 'rgb(0 0 0 / 0.1)' }]));
// covers parity: color-space
ok('a colour is read in the space it names, each to the same sRGB one; one whose space is not read is none, never its bare channels', ['color(srgb 1 0 0)', 'oklab(0.62796 0.22486 0.12585)', 'oklch(0.62796 0.25768 29.234)'].every((c) => JSON.stringify(rgba(c)) === '[255,0,0,1]') && rgba('color(display-p3 1 0 0)') === null);
ok('oklch reads as the sRGB colour it names', JSON.stringify(rgba('oklch(1 0 0)')) === '[255,255,255,1]' && JSON.stringify(rgba('oklch(62.8% 0.2577 29.23)').slice(0, 3)) === '[255,0,0]');

const tg = compareTokens(
  [{ group: 'colour', name: 'a', words: ['a'], value: '#ffffff' }, { group: 'colour', name: 'b', words: ['b'], value: '#c40d22' }, { group: 'colour', name: 'c', words: ['c'], value: '#000000' },
   { group: 'type', name: 'Label/Emphasis/md', sorted: true, words: ['label', 'emphasis', 'md'], value: { fontSize: 16, fontWeight: 600 } }],
  [{ group: 'colour', name: 'a', words: ['a'], value: '#FFFFFF' }, { group: 'colour', name: 'b', words: ['b'], value: '#000000' }, { group: 'colour', name: 'z', words: ['z'], value: '#123456' },
   { group: 'type', name: 'labelMdEmphasis', sorted: true, words: ['label', 'md', 'emphasis'], value: { fontSize: 16, fontWeight: 600 } }]);
// (review 2026-11-24) an Auto line height the snapshot could not measure is no expectation: no row, said as unmeasured
const unmeasured = expected({ kind: 'text', typography: 'Body/md' }, ['typography'], value, () => ({ size: 16, lineHeight: null, lineHeightSource: 'unmeasured', weight: 'Regular' }));
// a text held by its fields (derive.cjs textBindings): each by its value, a token's looked up, a percent of the size, an Auto
// line height no expectation; a token with no value here is said by name, never expected as a word
{ const of = { 'Font/Size': 20, 'Font/Line': 28, 'Font/Weight': 700 }, look = (t) => of[t] ?? t, read = (typography, o) => expected({ kind: 'text', typography, ...o }, ['typography'], look, () => null), want = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.want]));
  const all = read({ fontFamily: { token: 'Font/Brand' }, fontSize: 'Font/Size', fontWeight: 'Font/Weight', lineHeight: { token: 'Font/Line' } });
  ok('a text held by its fields is expected at each field\'s value, with its token', JSON.stringify(want(all)) === '{"font-size":20,"font-weight":700,"line-height":28}' && all['line-height'].token === 'Font/Line' && all['font-size'].token === 'Font/Size', JSON.stringify(all));
  ok('…its percent line height of its size, its Auto one nothing', want(read({ fontSize: 'Font/Size', lineHeight: '150%' }))['line-height'] === 30 && !('line-height' in read({ fontSize: 16, lineHeight: 0 })), JSON.stringify(read({ fontSize: 'Font/Size', lineHeight: '150%' })));
  const told = [], none = expected({ kind: 'text', typography: { fontSize: 'Font/None', lineHeight: '150%', fontWeight: 400 } }, ['typography'], look, () => null, undefined, (...a) => told.push(a));
  ok('…and a token with no value is said by name, not expected as a word', JSON.stringify(want(none)) === '{"font-weight":400}' && JSON.stringify(told) === '[["font-size","Font/None"],["line-height","Font/None"]]', JSON.stringify([none, told])); }
ok('an unmeasured line height expects nothing of code', !('line-height' in unmeasured) && unmeasured['font-size'].want === 16, JSON.stringify(unmeasured));
// (2026-12-23: both were passed over with nothing said)
{ const { whyUnread } = await import('./external.mjs'), told = (typography, style) => { const out = []; expected({ kind: 'text', typography }, ['typography'], value, () => style, () => null, (k, what) => out.push([k, whyUnread({ collections: {} }, 'V', k, what)])); return out; };
  const styled = told('Body/md', { size: 16, lineHeight: null, lineHeightSource: 'unmeasured', weight: 'Regular' }), own = told({ fontSize: 16, lineHeight: 0 });
  ok('an Auto line height, a style\'s or the text\'s own, is said not compared, with why', [styled, own].every((t) => t.length === 1 && t[0][0] === 'line-height' && /Auto/.test(t[0][1])), JSON.stringify([styled, own]));
  ok('…one measured is compared, and one a text does not state is no Auto', told('Body/md', { size: 16, lineHeight: 1.5, weight: 'Regular' }).length === 0 && told({ fontSize: 16 }).length === 0); }
const tu = compareTokens([{ group: 'type', name: 'Body/md', sorted: true, words: ['body', 'md'], value: { fontSize: 16, lineHeight: null } }],
  [{ group: 'type', name: 'bodyMd', sorted: true, words: ['body', 'md'], value: { fontSize: 16, lineHeight: 1.5 } }]);
ok('…and a text style token with one is the same on what it says, its line height said unmeasured', tu.type.same === 1 && tu.type.differs === 0 && JSON.stringify(tu.type.unmeasured) === '["Body/md"]', JSON.stringify(tu.type));

ok('tokens matched by their words: the same value is the same in any case, another value differs, one side alone is missing or only in code; a type style\'s words in any order',
  tg.colour.same === 1 && tg.colour.differs === 1 && tg.colour.missing === 1 && tg.colour.onlyInCode === 1 && tg.type.same === 1);

// covers parity: css-color-mix
ok('an OKLab colour, as Chrome computes a colour-mix, reads as its sRGB value',
  (() => { const c = rgba('oklab(0.165029 0.0000075144 0.00000330796 / 0.11037)'); return c[0] === c[1] && c[0] === 14 && c[3] === 0.11; })()
  && JSON.stringify(rgba('oklab(1 0 0)')) === '[255,255,255,1]');

ok('MUI values named by a type alias are read; children and HTML attributes are inherited, not missing from MUI',
  frameworkProps("export type AlertColor = 'success' | 'info' | 'warning' | 'error';\nexport interface AlertProps {\n  severity?: OverridableStringUnion<AlertColor, AlertPropsColorOverrides> | undefined;\n}", FW).severity.values.join() === 'success,info,warning,error'
  && compareProps({ props: { t: { type: 'string', figma: 'Title text' } } }, { props: { t: { arg: 'title', fixed: 'T' } } }, { title: {} }, {}, FW).find((r) => r.prop === 't').framework.inherited === true);

const apiX = { error: { type: 'boolean' }, helperText: { type: 'ReactNode' }, label: { type: 'ReactNode' }, initials: { type: 'string' }, startIcon: { type: 'ReactNode' }, variant: { values: ['contained', 'text'] }, size: { values: ['small', 'large'] } };
ok('props join by rule: the same words, the same less "text", the words libraries use, an enum the code accepts; a text prop never joins a flag',
  joinProp('Error text', { type: 'string' }, apiX, FW).arg === 'helperText' && joinProp('Label text', { type: 'string' }, apiX, FW).arg === 'label'
  && joinProp('Initial text', { type: 'string' }, apiX, FW).arg === 'initials' && joinProp('Left icon', { type: 'boolean' }, apiX, FW).arg === 'startIcon'
  && joinProp('Size', { type: 'enum', values: ['small', 'large'] }, apiX, FW).arg === 'size' && joinProp('Counter', { type: 'boolean' }, apiX, FW).arg === null && !joinProp('Counter', { type: 'boolean' }, apiX, FW).ambiguous);

const R = (element, field, verdict) => ({ element, field, verdict });
ok('a mapping is suspect when a selector matches nothing or nothing visible, or an element differs on every field everywhere; one real difference is not',
  suspectMappings([], { box: { total: 3, missing: 3, invisible: 0 } })[0].includes('matches nothing in any')
  && suspectMappings([], { box: { total: 3, missing: 0, invisible: 3 } })[0].includes('no size')
  // the checkbox's touch area, as measured: radius and padding never match, the border sometimes does (none on either side)
  && suspectMappings([R('box', 'radius', 'differs'), R('box', 'padding-top', 'differs'), R('box', 'border-width', 'same'), R('box', 'radius', 'differs'), R('box', 'padding-top', 'differs'), R('box', 'border-width', 'differs')], { box: { total: 2, missing: 0, invisible: 0 } })[0].includes('likely the wrong element')
  && suspectMappings([R('box', 'radius', 'differs'), R('box', 'padding-top', 'same'), R('box', 'border-width', 'same')], { box: { total: 1, missing: 0, invisible: 0 } }).length === 0
  && suspectMappings([R('box', 'border-width', 'differs'), R('box', 'radius', 'same')], { box: { total: 1, missing: 0, invisible: 0 } }).length === 0
  && suspectMappings([R('box', 'border-width', 'differs')], { box: { total: 1, missing: 0, invisible: 0 } }).length === 0);

ok('small numbers compare precisely: a line height of 1.15 is not 1.6, an opacity of 0.04 is not 0.4; lengths keep half a pixel',
  judge(1.15, 1.6) === 'differs' && judge(1.6, 2.05) === 'differs' && judge(2.05, 1.6) === 'differs' && judge(2.4, 2) === 'differs' && judge(0.04, 0.4) === 'differs' && judge(-0.01, 0.4) === 'differs' && judge(1.15, 1.152) === 'same' && judge(18.4, 18) === 'same');
ok('a colour Chrome reports as color(srgb …) is read, and one that cannot be read is a difference, never "same on screen"',
  JSON.stringify(rgba('color(srgb 0.9 0.1 0.1)')) === '[230,26,26,1]' && judge({ color: 'rgb(255 255 255 / 0.03)' }, 'nonsense(1 2 3)') === 'differs');

// a library's props type built on MUI's, as Project B's Button and Checkbox are, read from files in memory
const files = {
  '/lib/Button.types': `import type { ButtonProps as MuiButtonProps } from '@mui/material/Button';
import type { Tone } from './tone';
export interface Labels { clearText: string; }
export type ButtonProps<R extends ElementType = 'button'> = Omit<MuiButtonProps<R>, 'color' | 'disableRipple'> & {
  /** own */
  tone?: Tone;
  labels?: Labels;
};`,
  '/lib/tone': `export type Tone = 'brand' | 'danger';`,
  '/node_modules/@mui/material/Button/Button': `export interface ButtonOwnProps { size?: OverridableStringUnion<'small' | 'large', ButtonPropsSizeOverrides>; color?: string; disableRipple?: boolean; }
export type ButtonTypeMap<A = {}, R extends React.ElementType = 'button'> = ExtendButtonBaseTypeMap<{
  props: A & ButtonOwnProps;
  defaultComponent: R;
}>;
export interface ExtendButtonBaseTypeMap<T> {
  props: T['props'] & ButtonBaseOwnProps;
}
export interface ButtonBaseOwnProps { disabled?: boolean; }
export interface ButtonSlotsAndSlotProps { root: string; }
export type ButtonProps<R extends React.ElementType = ButtonTypeMap['defaultComponent'], A = {}> = OverrideProps<ButtonTypeMap<A, R>, R> & ButtonSlotsAndSlotProps & { href?: string; };`,
};
const api = readApi('/lib/Button.types', 'ButtonProps', (f) => files[f] ?? null, (spec) => ({ '@mui/material/Button': '/node_modules/@mui/material/Button/Button' }[spec]), FW);
ok("a component's API is its props type: its own fields, what it is built from through imports and MUI's type maps, less what it omits; never a nested type's fields or a slot's",
  JSON.stringify(api.tone) === '{"values":["brand","danger"],"from":"own"}' && api.labels && !('clearText' in api)
  && JSON.stringify(api.size.values) === '["small","large"]' && api.size.from === 'framework' && api.disabled.type === 'boolean' && api.href
  && !('color' in api) && !('disableRipple' in api) && !('root' in api));

ok('a mapped element is followed when a swap renames its instance; an ambiguous or shallow one is not guessed',
  elementIn({ 'iconContainer/circleX/icon': {} }, 'iconContainer/circleAlert/icon') === 'iconContainer/circleX/icon'
  && elementIn({ 'iconContainer/a/icon': {}, 'iconContainer/b/icon': {} }, 'iconContainer/circleAlert/icon') === null
  && elementIn({ label2: {} }, 'label') === null && elementIn({ label: {} }, 'label') === 'label'
  // Button: the left icon off and loading on is not the left icon
  && elementIn({ 'main/content/iconContainer/loaderCircle/icon': {} }, 'main/content/leftIconIconContainer/icon/icon') === null);
// (a select's chevron: Chevron--down at rest, Chevron--up swapped in when open, both mapped; at rest the up one is not
// drawn, and the down one is compared under its own id, never a second time as the up one's stand-in)
ok('…never to an element mapped in its own right to another code element, which is compared under its own id; one sharing its code element stands in',
  elementIn({ 'icons/chevronDown/vector': {} }, 'icons/chevronUp/vector', { 'icons/chevronDown/vector': 'a', 'icons/chevronUp/vector': 'b' }) === null
  && elementIn({ 'icons/chevronDown/vector': {} }, 'icons/chevronUp/vector', { 'icons/chevronUp/vector': 'b' }) === 'icons/chevronDown/vector'
  && elementIn({ 'icons/chevronDown/vector': {} }, 'icons/chevronUp/vector', { 'icons/chevronDown/vector': 'svg', 'icons/chevronUp/vector': 'svg' }) === 'icons/chevronDown/vector'
  && elementIn({ 'icons/chevronDown/vector': {} }, 'icons/chevronDown/vector', { 'icons/chevronDown/vector': 'a' }) === 'icons/chevronDown/vector');

const nested = {
  '/lib/Dialog': `import type { ModalProps, StandardProps } from '../m/Modal';
export type DialogProps = Omit<StandardProps<ModalProps, 'children'>, 'open'> & { tone?: string };`,
  '/m/Modal': `export interface ModalProps { keepMounted?: boolean; open: boolean; children?: string; }
export type StandardProps<C, R extends keyof C = never> = DistributiveOmit<C, 'classes' | R> & { className?: string; style?: object };`,
};
const dialog = readApi('/lib/Dialog', 'DialogProps', (f) => nested[f] ?? null, () => null, FW);
ok('wrappers nest: the type inside Omit<StandardProps<…>> is read, less what each takes away, with what StandardProps adds',
  dialog.keepMounted && dialog.tone && dialog.className && !('open' in dialog) && !('children' in dialog));

const P = (value, important = false) => ({ cssProperties: [{ name: 'border-top-width', value, important }] });
ok("a border's width as the cascade chose it: the last rule Chrome lists, an !important over any later one, a non-length none",
  winning([P('1px'), P('1.5px')], 'border-top-width') === 1.5 && winning([P('1.5px', true), P('1px')], 'border-top-width') === 1.5
  && winning([P('1.5px !important'), P('1px')], 'border-top-width') === 1.5 && winning([P('0.1rem')], 'border-top-width') === null);

const D = (name, value) => ({ cssProperties: [{ name, value }] });
ok('the custom properties a value was written with, followed through the element and what it inherits, outermost first',
  varChain([[D('background-color', 'var(--button-bg)'), D('--button-bg', 'var(--color-primary, red)')], [D('--color-primary', '#00f')]], 'background-color').join() === '--button-bg,--color-primary'
  && varChain([[D('background-color', '#00f')]], 'background-color').length === 0
  && varChain([[D('color', 'var(--a)'), D('--a', 'var(--a)')]], 'color').join() === '--a');
// (a glyph's box painted currentColor, its icon's color the design's token: to-code writes an opened icon's colour so)
// covers parity: css-currentcolor
ok('a value that is currentColor is followed to the color the element takes, its own or an ancestor\'s, past one that is currentColor too',
  varChain([[D('background-color', 'currentcolor')], [D('color', 'var(--icon-strong)')], [D('color', 'var(--text)')]], 'background-color').join() === '--icon-strong'
  && varChain([[D('background-color', 'currentColor'), D('color', 'currentcolor')], [D('color', 'var(--icon-strong)')]], 'background-color').join() === '--icon-strong'
  && varChain([[D('background-color', 'currentColor')], [D('color', '#f00')]], 'background-color').length === 0);
// (review round 2: an ancestor's color is resolved where it is set, so a var the element redefines is not the one it
// names; `unset`, `revert` and `revert-layer` on color pass to the next level up, as inherit does)
ok('an ancestor\'s color is followed from that ancestor, past a var the element redefines; unset and revert pass up as inherit',
  varChain([[D('background-color', 'currentColor'), D('--icon', 'var(--wrong)')], [D('color', 'var(--icon)'), D('--icon', 'var(--right)')]], 'background-color').join() === '--icon,--right'
  && ['unset', 'revert', 'revert-layer'].every((k) => varChain([[D('background-color', 'currentColor'), D('color', k)], [D('color', 'var(--up)')]], 'background-color').join() === '--up'));
// (reports efe8d8da, 8a19b374: a text colour the element does not declare is its host's, which it inherits: the token named is the ancestor's)
ok('a colour the element declares nothing of is traced to the ancestor that declares it; its own declaration, and a property that does not inherit, are not followed up',
  varChain([[D('font-size', '14px')], [D('color', 'var(--text)')]], 'color').join() === '--text'
  && varChain([[D('font-size', '14px')], [D('font-size', '1px')], [D('color', 'var(--a)'), D('--a', 'var(--b)')], [D('color', 'var(--far)')]], 'color').join() === '--a,--b'
  && varChain([[D('color', 'var(--own)')], [D('color', 'var(--up)')]], 'color').join() === '--own'
  && varChain([[D('color', 'inherit')], [D('color', 'var(--up)')]], 'color').join() === '--up'
  && varChain([[D('font-size', '14px')], [D('background-color', 'var(--bg)')]], 'background-color').length === 0);
// (review round 3: a custom property holding currentColor names the color of the element that uses it, not of the one
// that set it; in a color value, currentColor is the parent's color)
ok('a custom property holding currentColor is followed from the element that uses it; in a color value, from its parent',
  varChain([[D('fill', 'var(--glyph)'), D('color', 'var(--mine)')], [D('--glyph', 'currentColor'), D('color', 'var(--setter)')]], 'fill').join() === '--glyph,--mine'
  && varChain([[D('color', 'currentColor')], [D('color', 'var(--up)')]], 'color').join() === '--up'
  && varChain([[D('fill', 'currentColor'), D('color', 'var(--x)')], [D('--x', 'currentColor'), D('color', 'var(--up)')]], 'fill').join() === '--x,--up');
// (review: a fallback's currentColor applies only where its var is unset; a var named --currentcolor-x is no keyword)
ok('currentColor in a var()\'s fallback is followed only where that var is unset, and a var named with it is not the keyword',
  varChain([[D('fill', 'var(--a, currentColor)'), D('--a', 'var(--set)'), D('color', 'var(--wrong)')]], 'fill').join() === '--a,--set'
  && varChain([[D('fill', 'var(--a, currentColor)'), D('color', 'var(--right)')]], 'fill').join() === '--a,--right'
  && varChain([[D('fill', 'var(--currentcolor-x)'), D('--currentcolor-x', '#000'), D('color', 'var(--wrong)')]], 'fill').join() === '--currentcolor-x');
// (review: a var set to initial is unset, so its fallback draws; VAR( is var( as CSS reads it)
ok('a var set to initial draws its fallback, and var() is read in any case',
  varChain([[D('fill', 'var(--x, currentColor)'), D('--x', 'initial')], [D('color', 'var(--c)')]], 'fill').join() === '--x,--c'
  && varChain([[D('fill', 'VAR(--x, currentColor)'), D('--x', 'blue'), D('color', 'var(--c)')]], 'fill').join() === '--x');
ok('a value given (one side of a shorthand) is followed as a property\'s is: through the vars it names, a set one\'s fallback never listed',
  varChain([[D('--btn-pad-y', 'var(--space-2)')], [D('--space-2', '8px')]], null, { value: 'var(--btn-pad-y)' }).join() === '--btn-pad-y,--space-2'
  && varChain([[D('--pad', '8px')]], null, { value: 'var(--pad, var(--space-4))' }).join() === '--pad'
  && varChain([[]], null, { value: 'var(--pad, var(--space-4))' }).join() === '--pad,--space-4' && varChain([[]], null, { value: '' }).length === 0);
// (a custom property set to inherit on the element takes its parent's value, a var followed on from there; one set empty,
// `--x: ;`, is a value of its own, never passed over to an ancestor's: winning skips an empty value only among a list)
ok('a var set to inherit is followed to the parent\'s var; one set empty stops there',
  varChain([[D('background-color', 'var(--bg)'), D('--bg', 'inherit')], [D('--bg', 'var(--tok)')]], 'background-color').join() === '--bg,--tok'
  && varChain([[D('background-color', 'var(--x)'), D('--x', ' ')], [D('--x', 'var(--tok)')]], 'background-color').join() === '--x'
  && winning([D('--x', '')], '--x', { raw: true }) === '');
// a field's stroke written through a custom property of its own (`inset 0 0 0 var(--field-w) var(--field-c)`, the
// property set to a token per state): each part followed to the token, as a property's own value is (2026-12-04)
{ const { strokeVarChain } = await import('./external.mjs');
  const levels = [[D('box-shadow', 'inset 0 0 0 var(--field-w) var(--field-c), var(--focus-shadow)'), D('--field-w', 'var(--stroke-1)'), D('--field-c', 'var(--stroke-neutral)'), D('--field-w', 'var(--stroke-2)')]];
  ok('an inset stroke\'s width and colour are followed through the custom properties they are written with to the tokens set there',
    strokeVarChain(levels, 'box-shadow', 'width').join() === '--field-w,--stroke-2' && strokeVarChain(levels, 'box-shadow', 'colour').join() === '--field-c,--stroke-neutral'
    && strokeVarChain([[D('box-shadow', 'inset 0 0 0 2px red')]], 'box-shadow', 'width').length === 0 && strokeVarChain([[D('color', 'red')]], 'box-shadow', 'width').length === 0); }
// one layer of a box-shadow followed alone: an inner shadow written raw beside a ring written var(--focus) names no var,
// so the reader never takes the ring's token for it (carbon slider's knob, 2026-12-18)
{ const { shadowLayerVarChain } = await import('./external.mjs');
  const levels = [[D('box-shadow', 'inset 0 0 0 2px var(--focus), inset 0 0 0 3px #ffffff'), D('--focus', '#0f62fe')]];
  const whole = [[D('box-shadow', 'inset 0 0 0 2px var(--focus), var(--inner)'), D('--inner', 'inset 0 0 0 3px var(--white)')]];
  ok('a box-shadow layer\'s vars are its own layer\'s alone, a whole-layer var followed into it; a count apart from the computed one tells none',
    shadowLayerVarChain(levels, 'box-shadow', 1, 2).length === 0 && shadowLayerVarChain(levels, 'box-shadow', 0, 2).join() === '--focus'
    && shadowLayerVarChain(whole, 'box-shadow', 1, 2).join() === '--inner,--white'
    && shadowLayerVarChain(levels, 'box-shadow', 1, 3).length === 0 && shadowLayerVarChain([[D('color', 'red')]], 'box-shadow', 0, 1).length === 0);
  // a comma inside a var() fallback or rgba() is no layer's end: a plain split(',') would count six layers and tell none
  const inner = [[D('box-shadow', 'inset 0 0 0 2px var(--focus, rgba(0, 0, 0, 1)), inset 0 0 0 3px var(--white)')]];
  ok('a comma inside brackets does not split a box-shadow layer: layer 1 of 2 is the second, layer 0 the first with its fallback',
    shadowLayerVarChain(inner, 'box-shadow', 1, 2).join() === '--white' && shadowLayerVarChain(inner, 'box-shadow', 0, 2).join() === '--focus'
    && shadowLayerVarChain([[D('box-shadow', 'inset 0 0 0 2px var(--focus, rgba(0, 0, 0, 1)), inset 0 0 0 3px #fff')]], 'box-shadow', 1, 2).length === 0); }
// covers parity: css-fallback
ok('an unset custom property draws its fallback: the vars the fallback writes are what the value came through (a focus ring a host may restyle)',
  varChain([[D('outline', 'var(--ds-ring, var(--focus-width) solid var(--focus-colour))'), D('--focus-colour', 'var(--grey-12)')]], 'outline').join() === '--ds-ring,--focus-width,--focus-colour,--grey-12'
  && varChain([[D('outline', 'var(--ds-ring, var(--focus-width))'), D('--ds-ring', '2px solid red')]], 'outline').join() === '--ds-ring'
  && varChain([[D('border-top', 'var(--stroke-1) solid var(--stroke-soft)')]], 'border-top').join() === '--stroke-1,--stroke-soft'
  && varChain([[D('box-shadow', '0 2px 4px var(--shadow-colour)')]], 'box-shadow', { leading: true }).length === 0
  && varChain([[D('box-shadow', 'var(--elevation-raised)'), D('--elevation-raised', '0 1px 2px var(--grey)')]], 'box-shadow', { leading: true }).join() === '--elevation-raised'
  && varChain([[D('box-shadow', 'var(--elev, var(--shadow-colour) 0 1px 2px)')]], 'box-shadow', { leading: true }).join() === '--elev');

ok('a border drawn in a colour that shows as the fill under it is not seen; one that shows is',
  invisibleBorder({ 'border-color': 'rgba(22, 22, 22, 0.43)', background: 'rgba(0, 0, 0, 0.914)', under: 'rgb(255, 255, 255)' })
  && !invisibleBorder({ 'border-color': 'rgba(22, 22, 22, 0.43)', background: 'rgb(238, 238, 238)', under: 'rgb(255, 255, 255)' })
  && !invisibleBorder({ 'border-color': 'rgba(22, 22, 22, 0.43)', background: 'rgba(0, 0, 0, 0)' }));

const pairC = { props: { value: { type: 'boolean', default: false, figma: 'Value', shows: ['field/value'] }, valueText: { type: 'string', figma: 'Value text', sets: ['field/value/text'] },
  prefix: { type: 'boolean', default: false, figma: 'Prefix', shows: ['field/prefix'] }, prefixText: { type: 'string', figma: 'Prefix text', sets: ['field/prefix'] } } };
const pairRows = compareProps(pairC, { props: { value: 'value', valueText: 'value', prefix: 'startAdornment', prefixText: 'startAdornment' } }, { value: {}, startAdornment: {} });
ok('a boolean that shows what a text prop fills, joined to one code prop, is one row: judged by the name the code shares',
  pairRows.length === 2 && pairRows[0].figma === 'Value + Value text' && !pairRows[0].findings.some((f) => f.kind === 'renamed')
  && pairRows[1].figma === 'Prefix + Prefix text' && pairRows[1].findings.some((f) => f.kind === 'renamed'));

// a prop the map holds fixed, whose other value the story draws beside it (Avatar's initials next to its photo), is varied
{
  const av = { props: { content: { type: 'enum', values: ['photo', 'initials'], default: 'photo' }, logo: { type: 'boolean', default: false } } };
  const held = combinations(av, { props: { content: { code: 'src', fixed: 'photo' }, logo: 'logo' } });
  const drawn = combinations(av, { props: { content: { code: 'src', fixed: 'photo', drawn: ['initials'] }, logo: 'logo' } });
  ok('a fixed prop stays one value; with values the story draws beside it, each is a combination of its own',
    held.length === 2 && held.every((w) => w.content === 'photo') && drawn.length === 4 && drawn.filter((w) => w.content === 'initials').length === 2);
}

// a library's own component is found by its own name, any case, its page path and 🚧 marker left out (20 Project B components were missed)
ok('a component name and its story title meet as one key, whatever their case, spaces or marks',
  storyKey('App header') === storyKey('AppHeader') && storyKey('Table - Toolbar') === storyKey('TableToolbar') && componentKey('Accordion/🚧 Accordion') === storyKey('Accordion'));
ok('a component name keeps every word but its folder: a set whose name holds " / " is not its last segment',
  componentKey('Stepper - Step item / Vertical') === storyKey('StepperStepItemVertical') && componentKey('Stepper/Stepper - Step item / Vertical') === componentKey('Stepper - Step item / Vertical'));

// four corners that differ are compared as four (a split button's halves, 12 4 4 12); four that agree as one
{
  const v = (t) => ({ 'Corner radius/12': 12, 'Corner radius/4': 4 })[t] ?? t;
  const four = expected({ radius: ['Corner radius/12', 'Corner radius/4', 'Corner radius/4', 'Corner radius/12'] }, ['radius'], v, () => null).radius;
  const one = expected({ radius: ['Corner radius/4', 'Corner radius/4', 'Corner radius/4', 'Corner radius/4'] }, ['radius'], v, () => null).radius;
  ok('per-corner radii are compared corner by corner, clockwise from top left',
    JSON.stringify(four.want) === '[12,4,4,12]' && judge(four.want, [12, 4, 4, 12]) === 'same' && judge(four.want, [4, 12, 12, 4]) === 'differs' && judge(four.want, 12) === 'differs' && one.want === 4);
}

// a part of another component is left to that component's audit only where it has one; a private part stays this one's
{
  const at = { section: { kind: 'instance', component: 'Search input' }, 'section/field': { kind: 'container' }, label: { kind: 'instance', component: '_Label' }, 'label/text': { kind: 'text' } };
  ok("parts of an audited component's instance are its own audit's; parts of an unaudited one are compared here",
    insideAudited('section/field', at, new Set(['Search input'])) && !insideAudited('label/text', at, new Set(['Search input'])) && !insideAudited('section', at, new Set(['Search input'])));
}

// the one mapping format, keyed by Figma's names, read into the contract's ids through the component's bridge
{
  const b = {
    props: { role: { figma: 'Role', values: { primary: 'Primary', secondary: 'Secondary' } }, state: { figma: 'State', values: { rest: 'Rest', hover: 'Hover', loading: 'Loading' } }, label: { figma: 'Label' }, selected: { figma: 'Selected' } },
    ids: { '$root': ['root'], 'Main container': ['mainContainer'], 'Main container > Label': ['mainContainer/label'], Twice: ['a', 'b'] },
  };
  const entry = {
    storyId: 'button--playground',
    axes: { Role: { Primary: { variant: 'contained' }, Secondary: { variant: 'outlined' } }, State: { Hover: { pseudo: 'hover' }, Loading: { skip: 'the story cannot draw it' } }, Selected: { True: { checked: true } } },
    props: { Label: { arg: 'children', fixed: 'Label' } },
    state: { layer: 'Main container' },
    layers: { 'Main container > Label': { selector: '.x', fields: ['color'], why: 'w' } },
    page: { click: 'button' },
  };
  ok('a mapping in Figma\'s names reads into the contract\'s ids: an option\'s arg, a forced state, a skipped option, a ruled layer',
    JSON.stringify(contractEntry(entry, b)) === JSON.stringify({ story: 'button--playground', props: { label: { arg: 'children', fixed: 'Label' }, role: { arg: 'variant', values: { primary: 'contained', secondary: 'outlined' } }, state: { pseudo: { hover: 'hover' }, skip: ['loading'] }, selected: { arg: 'checked', values: { true: true } } }, pseudoOn: 'mainContainer', elements: { 'mainContainer/label': { selector: '.x', fields: ['color'], why: 'w' } }, open: { click: 'button' } }));
  const refused = (e) => { try { contractEntry(e, b); return null; } catch (x) { return x.message; } };
  ok('a prop, an option or a layer the design does not have is refused, never dropped', /prop the design does not have: Size/.test(refused({ storyId: 's', props: { Size: { arg: 'size' } } }))
    && /Role has no option Tertiary/.test(refused({ storyId: 's', axes: { Role: { Tertiary: { variant: 'text' } } } }))
    && /no layer of the design/.test(refused({ storyId: 's', layers: { Gone: { skip: 'x' } } })));
  ok('a layer that is several elements of the design is refused: no ruling lands on a guess', /several elements of the design \(a, b\)/.test(refused({ storyId: 's', layers: { Twice: { skip: 'x' } } })));
  {
    const read = contractEntry({ storyId: 's', axes: { Role: { Primary: {}, Secondary: { variant: 'outlined' } } } }, b);
    ok('an option that sets no arg leaves the arg unset, so the story draws its own default and never the design\'s word',
      !('variant' in argsFor({ role: 'primary' }, read).args) && argsFor({ role: 'secondary' }, read).args.variant === 'outlined');
    const row = compareProps({ component: 'X', props: { role: { type: 'enum', values: ['primary', 'secondary'], default: 'primary' } } }, read, { variant: { options: ['contained', 'outlined'], default: 'contained' } }).find((r) => r.prop === 'role');
    ok('…and the property check reads that option as the code\'s own default: nothing missing, nothing only in code, the defaults agree',
      row.code.values.join() === 'contained,outlined' && !row.findings.some((f) => ['missing', 'only-in-code', 'default'].includes(f.kind)));
    const unknown = compareProps({ component: 'X', props: { role: { type: 'enum', values: ['primary', 'secondary'], default: 'primary' } } }, read, { variant: { options: ['contained', 'outlined'] } }).find((r) => r.prop === 'role');
    ok('…and where the code states no default, nothing is said of that option: no "undefined", nothing missing',
      !unknown.findings.some((f) => /undefined/.test(f.detail) || f.kind === 'missing'));
  }
  ok('an axis whose options set different args is refused, since the contract keeps one arg a prop', /sets one arg/.test(refused({ storyId: 's', axes: { Role: { Primary: { variant: 'contained' }, Secondary: { kind: 'outlined' } } } })));
}

ok('a box-shadow that adds a ring to an effect style lists that style as a whole layer; a var inside a layer is no layer',
  JSON.stringify(wholeVars('inset 0 0 0 var(--stroke-1) var(--c), var(--elevation-raised)')) === '["--elevation-raised"]' && JSON.stringify(wholeVars('var(--a)')) === '["--a"]' && wholeVars(null).length === 0);

// 2026-11-29: a combination whose read stopped on a wait that ran out is the component's error with its message,
// never every element missing; a refusal stays a refusal, and a story that cannot draw it stays every element missing
{ const { shownFailed } = await import('./external.mjs'), { ReadStopped } = await import('./hosts.mjs');
  const anatomy = { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } }, elements = { root: {}, label: {} };
  const held = () => ({ refused: {}, stopped: [], seen: {} });
  const a = held(), b = held(), c = held();
  const ka = shownFailed(new ReadStopped('Chip at hover', 'an animation still ran after 3 s'), anatomy, elements, a);
  ok('a read stopped is held as its message, nothing missing', ka === 'stopped' && JSON.stringify(a.stopped) === '["Chip at hover: an animation still ran after 3 s, so the read stopped"]' && !Object.keys(a.seen).length && !Object.keys(a.refused).length);
  const kb = shownFailed(Object.assign(new Error('arg size: no option lg\nmore'), { refused: true }), anatomy, elements, b);
  ok('…a refusal is counted by its first line', kb === 'refused' && b.refused['arg size: no option lg'] === 1 && !b.stopped.length);
  const kc = shownFailed(new Error('waited 15s for the first element'), anatomy, elements, c);
  ok('…any other is every element the design draws there missing', kc === 'missing' && c.seen.root.missing === 1 && c.seen.label.missing === 1 && !c.stopped.length); }
ok('a code value one token holds is that token; several, the tie listed whole, never the first taken', JSON.stringify(gotTokenOf(['A'])) === '{"gotToken":"A"}' && JSON.stringify(gotTokenOf(['A', 'B'])) === '{"gotTie":["A","B"]}' && JSON.stringify(gotTokenOf([])) === '{}');
// a derived mapping: a design enum's values joined to a story's options by their words, a size by its short form; what
// no option says, or two say, is listed, never guessed
{ const j = valueJoin(['muted', 'tone-bold', 'loud', 'extra-large', 'medium'], ['muted', 'tone--bold', 'quiet', 'xl', 'md']);
  ok('valueJoin: the same words in any punctuation, a size word to its short form, the rest unmatched',
    JSON.stringify(j.values) === '{"muted":"muted","tone-bold":"tone--bold","extra-large":"xl","medium":"md"}' && JSON.stringify(j.unmatched) === '["loud"]');
  ok('valueJoin: a value two options say, and two values claiming one option, are listed, never the first taken',
    JSON.stringify(valueJoin(['soft'], ['soft', 'SOFT']).unmatched) === '["soft"]' && JSON.stringify(valueJoin(['tone-a', 'tone a'], ['tone--a']).unmatched) === '["tone-a","tone a"]');
  ok('valueJoin: the ambiguous values are listed apart from the ones no option says',
    JSON.stringify(valueJoin(['soft', 'loud'], ['soft', 'SOFT']).ambiguous) === '["soft"]' && JSON.stringify(valueJoin(['tone-a', 'tone a', 'loud'], ['tone--a']).ambiguous) === '["tone-a","tone a"]'
    && JSON.stringify(j.ambiguous) === '[]'); }
{ const story = (title, name) => { const id = `${title.toLowerCase().replace(/\//g, '-').replace(/ /g, '')}--${name}`; return [id, { type: 'story', id, title }]; };
  const entries = Object.fromEntries([story('Kit/Panel', 'default'), story('Kit/Panel', 'compact'), story('Kit/Badge', 'default'), story('Kit/Badge', 'dot'), story('Kit/Card', 'wide'),
    story('Kit/Note', 'default'), story('Kit/NoteList', 'default'), story('Kit/Old/Chip', 'default'), story('Kit/New/Chip', 'default')]);
  const how = findStory('Panel - Compact', entries), def = findStory('Forms/Badge', entries);
  ok('findStory: the parts left over name the story, none left the default, a folder left out, and how it was found said',
    how.id === 'kit-panel--compact' && /Kit\/Panel, its story for compact/.test(how.how) && def.id === 'kit-badge--default' && /its default story/.test(def.how));
  const why = (n) => findStory(n, entries).refused || '';
  ok('findStory refuses rather than guess: no title; more than one candidate (Note, NoteList); one key under two titles; parts left over no story is named for; no default',
    /no story title/.test(why('Accordion item')) && /more than one title/.test(why('Note - List')) && /more than one title \(Kit\/Old\/Chip, Kit\/New\/Chip\)/.test(why('Chip'))
    && /no one story named for tall/.test(why('Badge - Tall')) && /Kit\/Card has no default story/.test(why('Card')) && !('id' in findStory('Card', entries))); }
{ const contract = { props: { tone: { type: 'enum', figma: 'Tone', values: ['muted', 'quiet', 'loud'], default: 'muted' }, size: { type: 'enum', figma: 'Size', values: ['large', 'medium', 'huge'], default: 'large' },
    open: { type: 'boolean', figma: 'Open', default: false }, showLabel: { type: 'boolean', figma: 'Show label', default: true }, shade: { type: 'enum', figma: 'Shade', values: ['a', 'b'], default: 'a' },
    width: { type: 'enum', figma: 'Width', values: ['x', 'y'], default: 'x' } } };
  const story = { variant: { options: ['muted', 'quiet', 'strong'] }, size: { options: ['md', 'lg'] }, isOpen: { control: 'boolean' }, hue: { options: ['a', 'b', 'c'] }, w1: { options: ['x', 'y'] }, w2: { options: ['x', 'y'] } };
  const api = Object.fromEntries(Object.keys(story).map((k) => [k, {}]));
  const derived = effectiveProps(contract, {}, api, story);
  ok('effectiveProps derives a join by name with its values by words, a flag asked as a question, an enum by its values alone; the unmatched listed as missing and skipped',
    JSON.stringify(derived.size) === '{"arg":"size","values":{"large":"lg","medium":"md"},"skip":["huge"],"unsaid":{"huge":"no-option"}}' && derived.open === 'isOpen' && derived.shade === 'hue'
    && derived.showLabel.missing === true && derived.tone.missing === true);
  ok('two args that each say every value are as unknown as none: the prop is listed ambiguous with both, never the first, and not as missing from the code', JSON.stringify(derived.width) === '{"fixed":"x","ambiguous":["w1","w2"]}');
  ok('joinProp: two code props of the design prop\'s name are as unknown as none, and listed', joinProp('Open', { type: 'boolean' }, { isOpen: {}, hasOpen: {} }).arg === null
    && JSON.stringify(joinProp('Open', { type: 'boolean' }, { isOpen: {}, hasOpen: {} }).ambiguous) === '["isOpen","hasOpen"]' && joinProp('Size', { type: 'enum', values: ['s'] }, { size: {} }).arg === 'size');
  ok('joinProp: two code props the framework says do the job are as unknown as none (its sameJob list goes through onlyOne)',
    JSON.stringify(joinProp('Left icon', { type: 'boolean' }, { startIcon: {}, leadingIcon: {} }, { sameJob: { 'left icon': ['startIcon', 'leadingIcon'] } }).ambiguous) === '["startIcon","leadingIcon"]'
    && joinProp('Left icon', { type: 'boolean' }, { leadingIcon: {} }, { sameJob: { 'left icon': ['startIcon', 'leadingIcon'] } }).arg === 'leadingIcon');
  // an instance swap named for the mechanism (Icon swap, which figma-standard rule 21 renames Icon) is the code's icon
  ok('joinProp: an instance swap named with a trailing "swap" joins the code prop of the words before it; any other kind keeps the word',
    joinProp('Icon swap', { type: 'instance' }, { icon: {}, label: {} }).arg === 'icon'
    && joinProp('Icon swap', { type: 'boolean' }, { icon: {} }).arg === null);
  // a State axis that holds no pointer state (Initial, Submitted) is an enum the code takes as one: joined to the code's
  // own state prop and compared by its values, never asked for a boolean prop per value
  { const st = { component: 'X', props: { state: { type: 'enum', figma: 'State', values: ['initial', 'submitted'], default: 'initial', role: 'interaction', pointer: [] } } };
    const api = { state: { options: ['initial', 'submitted'], default: 'initial' } };
    const eff = effectiveProps(st, {}, api, api), rows = compareProps(st, { props: eff }, api);
    ok('a State axis with no pointer value joins the code\'s enum of its name and compares as one: no finding, and the code\'s state is joined',
      eff.state === 'state' && JSON.stringify(rows.map((r) => [r.prop, r.findings.length])) === '[["state",0]]');
    const pt = { component: 'X', props: { state: { ...st.props.state, values: ['rest', 'hover', 'loading'], default: 'rest', pointer: ['hover'] } } };
    ok('a State axis with a pointer value stays the pointer states, its Loading still asked as a prop of its own',
      compareProps(pt, { props: effectiveProps(pt, {}, {}, {}) }, {}).find((r) => r.prop === 'state').findings.map((f) => f.kind).join() === 'missing'); }
  // the name meets two props by the same words (tone, Tone), where the values alone would pick a third (hue)
  const byNameTwice = effectiveProps({ props: { tone: { type: 'enum', figma: 'Tone', values: ['a', 'b'], default: 'a' } } }, {}, { tone: {}, Tone: {}, hue: {} }, { hue: { options: ['a', 'b'] } });
  ok('a name that meets two code props is listed ambiguous, and the join by values is not tried then', JSON.stringify(byNameTwice.tone) === '{"fixed":"a","ambiguous":["tone","Tone"]}');
  const compared = compareProps(contract, { props: { width: derived.width } }, story).find((r) => r.prop === 'width');
  ok('compareProps says an ambiguous prop is one more than one code prop could do, naming them, not one the code lacks', compared.findings[0].kind === 'not-mapped' && /more than one code prop could do its job \(w1, w2\)/.test(compared.findings[0].detail));
  const paired = effectiveProps({ props: { tone: { type: 'enum', figma: 'Tone', values: ['quiet', 'loud'], default: 'quiet' } } }, { tone: { code: 'variant' } }, api, story);
  ok('a pair same-as.mjs wrote ({ code }) is the arg an enum\'s values are joined against', JSON.stringify(paired.tone) === '{"arg":"variant","values":{"quiet":"quiet"},"skip":["loud"],"unsaid":{"loud":"no-option"}}');
  const flag = { props: { open: { type: 'boolean', figma: 'Open', default: false }, title: { type: 'string', figma: 'Title' } } };
  ok('a boolean pair same-as.mjs wrote ({ code }) drives that prop where the story has it as a flag; one the story lacks, or offers as a select, is compared, not driven; a text pair is held at its default',
    effectiveProps(flag, { open: { code: 'expanded' } }, { expanded: {} }, { expanded: { control: 'boolean' } }).open === 'expanded'
    && JSON.stringify(effectiveProps(flag, { open: { code: 'expanded' } }, { expanded: {} }, {}).open) === '{"code":"expanded","fixed":false}'
    && JSON.stringify(effectiveProps(flag, { open: { code: 'expanded' } }, { expanded: {} }, { expanded: { control: 'select', options: ['yes', 'no'] } }).open) === '{"code":"expanded","fixed":false}'
    && effectiveProps(flag, { open: { code: 'expanded' } }, { expanded: {} }, { expanded: { type: { name: 'boolean' }, control: { type: 'boolean' } } }).open === 'expanded'
    && JSON.stringify(effectiveProps(flag, { title: { code: 'heading' } }, { heading: {} }, { heading: {} }).title) === '{"code":"heading"}');
  const held = effectiveProps({ props: { size: { type: 'enum', figma: 'Size', values: ['huge', 'large'], default: 'huge' } } }, {}, api, story);
  ok('an enum whose default no option says is held at the story\'s own, and says so', held.size.code === 'size' && /no option says its default, huge/.test(held.size.held));
  const excepted = effectiveProps(contract, { tone: { arg: 'variant', values: { loud: 'strong' } } }, api, story);
  ok('a hand exception names only what differs (an arg, a value no word joins, a skip); every other value is still joined by its words; a flag drawing an enum is theirs as written',
    JSON.stringify(excepted.tone) === '{"arg":"variant","values":{"muted":"muted","quiet":"quiet","loud":"strong"}}'
    && JSON.stringify(effectiveProps(contract, { size: { skip: ['medium'] } }, api, story).size) === '{"arg":"size","values":{"large":"lg","medium":"md"},"skip":["medium","huge"],"unsaid":{"huge":"no-option"}}'
    && JSON.stringify(effectiveProps(contract, { shade: { arg: 'flag', values: { a: false, b: true } } }, { ...api, flag: {} }, { ...story, flag: { control: 'boolean' } }).shade) === '{"arg":"flag","values":{"a":false,"b":true}}'); }
ok('an exception owes its why: every key it holds with none is named (code, fixed, a note among them); an axis of skips with reasons and layers ruled with their own why say it',
  JSON.stringify(exceptionsUnsaid({ storyId: 's', axes: { Tone: { Loud: { variant: 'tone--strong' } }, Kind: { Icon: { skip: 'another story' } } }, layers: { a: '.a' }, code: 'Badge', fixed: { open: true }, note: 'see the docs', why: { storyId: 'its name meets no title' } })) === '["Tone","layers","code","fixed","note"]'
  && exceptionsUnsaid({ axes: { Tone: { A: { variant: 'a' } } }, layers: { root: { selector: '.r', why: 'the wrapper is no part' } }, why: { Tone: 'the code calls it variant' } }).length === 0
  && JSON.stringify(exceptionsUnsaid({ layers: { root: { selector: '.r', note: 'a note' } } })) === '["layers"]');
ok('the refusal a mapping earns with no browser (unsaidWhy) is the words the run says it in, or null: one source for the run and bin/check\'s pre-check', (await import('./external.mjs')).unsaidWhy('btn', { layers: { root: { selector: '.r', note: 'n' } } }) === 'btn: the mapping\'s exception(s) layers say no why: write one for each in its `why`' && (await import('./external.mjs')).unsaidWhy('btn', {}) === null);
// (2026-12-01: an entry's Placeholder was read in its ::placeholder colour but named by the input's own `color`, so the
// token the code wrote it with was never found and the self leg read a literal; Chrome lists no placeholder among the
// matched pseudo-elements, so its rules come from the page's sheets)
{ const { authoredVars } = await import('./external.mjs');
  const D = (name, value) => ({ name, value });
  const tab = { send: async (m, p) => {
    if (m === 'Runtime.evaluate' && /^document\.querySelector/.test(p.expression)) return { result: { objectId: 'o1' } };
    if (m === 'Runtime.evaluate' && /placeholder/.test(p.expression)) return { result: { value: [{ selector: '.f::placeholder', cssProperties: [D('color', 'var(--text-medium)')] }] } };
    if (m === 'DOM.requestNode') return { nodeId: 7 };
    if (m === 'CSS.getMatchedStylesForNode') return { matchedCSSRules: [{ rule: { style: { cssProperties: [D('color', 'var(--text-strong)')] }, selectorList: { text: '.f' } } }], inherited: [{ matchedCSSRules: [{ rule: { style: { cssProperties: [D('--text-medium', '#777'), D('--text-strong', '#111')] } } }] }], pseudoElements: [] };
    return {}; } };
  // covers parity: css-placeholder
  ok('an entry\'s ::placeholder colour is named by the var its own rule writes, not the input\'s color',
    (await authoredVars(tab, '.f', 'color::placeholder')).join() === '--text-medium' && (await authoredVars(tab, '.f', 'color')).join() === '--text-strong'); }
// prefetchLevels: every selector fetched at once into the cache, each answer the one a read alone gets; none already
// held asked again; never through a read cache, whose answers are keyed by the order they were asked
{ const { prefetchLevels, authoredVars } = await import('./external.mjs');
  const D = (name, value) => ({ name, value });
  let inFlight = 0, most = 0; const asked = [];
  const tab = { send: async (m, p) => {
    if (m === 'Runtime.evaluate' && /^document\.querySelector/.test(p.expression)) return { result: { objectId: JSON.parse(p.expression.slice(23, -1)) } };
    if (m === 'DOM.requestNode') return { nodeId: { '.a': 1, '.b': 2 }[p.objectId] };
    if (m === 'CSS.getMatchedStylesForNode') { asked.push(p.nodeId); inFlight++; most = Math.max(most, inFlight); await new Promise((r) => setTimeout(r, 5)); inFlight--;
      return { matchedCSSRules: [{ rule: { style: { cssProperties: [D('color', `var(--c${p.nodeId})`)] }, selectorList: { text: 'x' } } }] }; }
    return { result: {} }; } };
  const cache = new Map();
  await prefetchLevels(tab, ['.a', '.b', '.a'], cache);
  ok('prefetch asks each selector once, side by side', asked.length === 2 && most === 2);
  ok('a read after it is answered from the cache, as a read alone would be',
    (await authoredVars(tab, '.a', 'color', cache)).join() === '--c1' && (await authoredVars(tab, '.b', 'color', cache)).join() === '--c2' && asked.length === 2);
  await prefetchLevels(tab, ['.a', '.b'], cache);
  ok('a selector already held is not asked again', asked.length === 2);
  const through = Object.assign(new Map(), { through: () => { throw new Error('asked'); } });
  await prefetchLevels(tab, ['.a'], through);
  ok('a read cache is never prefetched into', through.size === 0 && asked.length === 2);
  let fail = true; const flaky = { send: async (m, p) => { if (m === 'CSS.getMatchedStylesForNode' && fail) throw new Error('gone'); return tab.send(m, p); } };
  const fresh = new Map();
  await prefetchLevels(flaky, ['.a'], fresh);
  const raised = await authoredVars(flaky, '.a', 'color', fresh).then(() => false, (e) => /gone/.test(e.message));
  fail = false;
  ok('a failed prefetch caches nothing: the read asks again, raising its own error, then answering once Chrome does',
    fresh.size === 0 && raised && (await authoredVars(flaky, '.a', 'color', fresh)).join() === '--c1'); }
// a hook set to inherit at the nearest level that sets it: the rule that set it is the parent's, further up
{ const { hooksThrough } = await import('./external.mjs');
  const levels = [[{ selector: '.part', cssProperties: [{ name: 'background', value: 'var(--x__part__bg, red)' }] }], [{ selector: '.mid', cssProperties: [{ name: '--x__part__bg', value: 'inherit' }] }], [{ selector: '.host', cssProperties: [{ name: '--x__part__bg', value: 'blue' }] }]];
  const p = hooksThrough({ levels }).levels[0][0].cssProperties[0];
  ok('a hook set to inherit is followed up: its value and the rule that set it are the parent\'s', p.value === 'blue' && p.hookFrom === '.host'); }
// the rule a declaration won from, with where it starts in its sheet; through a hook, the rule that set the hook
{ const { authoredRule, authoredSelector } = await import('./external.mjs');
  const set = new Map([['.a', [[{ selector: '.a', at: [3, 2], cssProperties: [{ name: 'opacity', value: '1' }] }, { selector: '.b .a', at: [9, 0], cssProperties: [{ name: 'opacity', value: '0.5' }] }, { cssProperties: [{ name: 'gap', value: '1px' }] }]]]]);
  const by = async (p) => JSON.stringify(await authoredRule(null, '.a', p, set));
  ok('authoredRule: the winning rule and its place in its sheet; none for an inline or unset value; authoredSelector its selector',
    await by('opacity') === '{"selector":".b .a","at":[9,0]}' && await by('gap') === 'null' && await by('color') === 'null' && await authoredSelector(null, '.a', 'opacity', set) === '.b .a', await by('opacity'));
  const { hooksThrough } = await import('./external.mjs');
  const levels = [[{ selector: '.part', at: [1, 0], cssProperties: [{ name: 'background', value: 'var(--x__part__bg, red)' }] }], [{ selector: '.host', at: [7, 4], cssProperties: [{ name: '--x__part__bg', value: 'blue' }] }]];
  ok('…through a hook, the rule that set the hook, and its place', JSON.stringify(await authoredRule(null, '.p', 'background', new Map([['.p', hooksThrough({ levels }).levels]]))) === '{"selector":".host","at":[7,4]}'); }
// unset and revert on an inherited property (a custom property, color) take the parent's, as inherit does; on one that
// does not inherit, unset is the word as written
{ const { hooksThrough, authoredValue } = await import('./external.mjs');
  const levels = [[{ selector: '.part', cssProperties: [{ name: 'background', value: 'var(--x__part__bg, red)' }] }], [{ selector: '.mid', cssProperties: [{ name: '--x__part__bg', value: 'unset' }] }], [{ selector: '.host', cssProperties: [{ name: '--x__part__bg', value: 'blue' }] }]];
  const p = hooksThrough({ levels }).levels[0][0].cssProperties[0];
  ok('a hook set to unset is followed up as inherit: its value and the rule that set it are the parent\'s', p.value === 'blue' && p.hookFrom === '.host', JSON.stringify(p));
  const got = await Promise.all(['unset', 'revert', 'revert-layer'].map((k) => authoredValue(null, '.a', 'color', new Map([['.a', [[D('color', k)], [D('color', 'var(--up)')]]]]))));
  ok('authoredValue of a color set to unset, revert or revert-layer is the parent\'s', got.every((v) => v === 'var(--up)'), JSON.stringify(got));
  ok('…and a width set to unset is the word, width not inheriting', await authoredValue(null, '.a', 'width', new Map([['.a', [[D('width', 'unset')], [D('width', '4px')]]]])) === 'unset');
  ok('varChain follows a custom property set to unset to the parent\'s', varChain([[D('color', 'var(--x)'), D('--x', 'unset')], [D('--x', 'var(--up)')]], 'color').join() === '--x,--up'); }
ok('a px length with a leading plus sign is read, as CSS writes a number', winning([P('+4px')], 'border-top-width') === 4);
// the token table the drift report names values from (external.mjs tokenTable): a row with no value at the mode, a copy
// another library holds only in a mode of its own (from-code tokenTable, b45c0812a), names nothing by value and moves no
// pick: the same as the table without it, for a single match, a tie and no match
{ const { tokenTable, designTokenFor } = await import('../component-contract/from-code.mjs');
  const snap = { collections: { Theme: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { Brand: '#ff0000', Edge: '#00ff00', Line: '#00ff00' }, Dark: { Brand: '#880000', Edge: '#003300', Line: '#003300', 'Brand copy': '#ff0000', 'Ink copy': '#0000ff' } } } } };
  const full = tokenTable(snap, 'Light'), valued = full.filter((r) => r[1] !== undefined);
  const same = (v) => JSON.stringify(designTokenFor('background', v, full)) === JSON.stringify(designTokenFor('background', v, valued));
  ok('a token row with no value at the mode leaves designTokenFor\'s pick by value as it was: one match, a tie, none',
    full.length > valued.length && same('#ff0000') && designTokenFor('background', '#ff0000', full).token === 'Brand' && same('#00ff00') && same('#0000ff') && !designTokenFor('background', '#0000ff', full).token); }
// 2026-12-22 (from-code.mjs split into parts): a kept result is keyed on the file that picks a drift's token, wherever it sits
{ const files = engineFiles(), text = files.map((f) => readFileSync(f, 'utf8'));
  ok('the engine a kept result is keyed on holds the code that picks and offers its tokens',
    ['designTokenFor', 'tokenTable', 'offerFor'].every((name) => text.some((s) => new RegExp(`^export (function ${name}\\(|const ${name} =)`, "m").test(s))), files.map((f) => f.split('/').pop()).join(' ')); }
// 2026-12-24: the readers of a component's folder and type stood outside the list, so a kept result outlived a change to them;
// then what a listed file reads in its turn did (rules-paint.mjs, the house settings)
{ const held = new Set(engineFiles().map((f) => path.basename(f))), asked = ['external.mjs', 'code-inventory.mjs', 'rules-paint.mjs', 'to-code.mjs', 'output.mjs', 'audit-settings.json', 'from-code-paint.mjs', 'tokens.cjs', 'from-snapshot.mjs', 'owns.cjs'];
  const left = asked.filter((f) => !held.has(f));
  ok('the engine a kept result is keyed on holds every file it runs through, at any depth', left.length === 0, left.join(' ')); }
// 2026-12-23: a project of code alone, no tokens file read from its sheets yet, is told the tool that reads them, before anything is built
{ const { mkdirSync } = await import('node:fs'), { openLibrary } = await import('./external.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'no-tokens-'));
  const home = path.join(root, 'acme', 'figma-design-system');
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  mkdirSync(path.join(home, 'parity'), { recursive: true }); writeFileSync(path.join(home, 'parity', 'mappings.json'), '{}');
  writeFileSync(path.join(home, 'design-system-context.md'), `# acme\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } })}\n\`\`\`\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { KEYA: { code: { repo: path.join(root, 'code'), components: 'src', parity: { host: { kind: 'storybook', dir: '../sb', tag: 'v1' }, tiers: ['Light'], mappings: { components: { json: 'parity/mappings.json' } } } } } } })}\n\`\`\`\n`);
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  let said = null; try { await openLibrary('acme'); } catch (e) { said = e; } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; rmSync(root, { recursive: true, force: true }); }
  ok('a project with no tokens file is told the tool that reads its custom properties into one', !!said && said.usage === true && /no tokens file at .*tokens\.json/.test(said.message) && /tools\/tokens\/from-css\.mjs/.test(said.message), said && said.message); }
// report 9b7a98a7: a folder was looked for under a name made up from the design's, so one spelled otherwise was never found
{ const { mkdirSync } = await import('node:fs'), { propsSide } = await import('./external.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'folder-names-'));
  for (const [dir, prop] of [['QrCode', 'level'], ['BúsquedaRápida', 'lugar'], ['Tag', 'tone'], ['tag', 'other']]) { try { mkdirSync(path.join(root, 'src', dir), { recursive: true }); writeFileSync(path.join(root, 'src', dir, `${dir}.tsx`), `export type ${dir}Props = { ${prop}?: string };\n`); } catch { /* a disk that ignores case holds one of the two */ } }
  const side = (component) => { const r = propsSide(root, { code: { components: 'src' }, codeProfile: {} }, { component, props: {} }, { props: {} }, {}); return `${r.own}`; };
  let got; try { got = ['QR code', 'Búsqueda rápida', 'Forms/Tag', 'Banner'].map(side); } finally { rmSync(root, { recursive: true, force: true }); }
  ok('a component is found in its folder however the two spell its name, and one with no folder in none', got.join(' ') === 'QrCode BúsquedaRápida Tag undefined', got.join(' ')); }
// the folder was looked for by a rule of propsSide's own: a nested one was missed, and a hidden one taken for the component's
{ const { mkdirSync } = await import('node:fs'), { propsSide } = await import('./external.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'folder-rule-'));
  const files = { 'Forms/DatePicker/DatePicker.tsx': 'export type DatePickerProps = { month?: string };', 'Chip/Chip.tsx': 'export type ChipProps = { tone?: string };', '.tabs/.tabs.tsx': '',
    'Legacy/Legacy.types.ts': 'export type LegacyProps = { old?: string };', 'Old/Tag/Tag.tsx': 'export type TagProps = { was?: string };', 'Tag/Tag.tsx': 'export type TagProps = { is?: string };',
    'C++/C++.tsx': 'export type CProps = { std?: string };', 'C#/C#.tsx': 'type CProps = { net?: string };', 'text-input/text-input.tsx': 'export interface TextInputProps {\n  size?: string;\n}', 'Art/Art.tsx': 'type ArtProps = { frame?: string };\nexport type CartProps = { total?: string };', 'DataGrid/DataGrid.tsx': 'export type ArcDataGridProps = { rows?: string };' };
  for (const [f, text] of Object.entries(files)) { mkdirSync(path.join(root, 'src', path.dirname(f)), { recursive: true }); writeFileSync(path.join(root, 'src', f), `${text}\n`); }
  const side = (component, map = {}) => { try { const r = propsSide(root, { code: { components: 'src' }, codeProfile: {} }, { component, props: {} }, { props: {}, ...map }, {}); return `${r.own}(${Object.keys(r.api)})`; } catch (e) { return `threw ${e.message}`; } };
  let found, typed; try { found = [side('Date picker'), side('Picker', { code: 'Forms/DatePicker' }), side('1 Chip'), side('Tabs'), side('Legacy'), side('Tag')]; typed = ['C++', 'C#', 'Text input', 'Art', 'Data grid'].map((c) => side(c)); } finally { rmSync(root, { recursive: true, force: true }); }
  ok('a component is found where the docs site finds it, at any depth, less a leading number, and never in a hidden folder', found.join(' ') === 'Forms/DatePicker(month) Forms/DatePicker(month) Chip(tone) undefined() Legacy(old) Tag(is)', found.join(' '));
  ok('a props type is found however the folder spells its name, and another word ending so is not it', typed.join(' ') === 'C++(std) C#(net) text-input(size) Art(frame) DataGrid(rows)', typed.join(' ')); }
// 2026-12-24: four folders the rule above lost: an index alone, a name with marks, two of one key, a leading digit; and one with an index alone, taken before
// the component of its name that stands deeper
{ const { mkdirSync } = await import('node:fs'), { propsSide } = await import('./external.mjs');
  const root = mkdtempSync(path.join(tmpdir(), 'folder-lost-'));
  const files = { 'Tabs/index.ts': '', 'Navigation/Tabs/Tabs.tsx': 'export type TabsProps = { value?: string };', 'Forms/Select/index.tsx': '', 'हिन्दी/हिन्दी.tsx': 'export type हिन्दीProps = { shabd?: string };', 'text-input/text-input.tsx': 'export type TextInputProps = { old?: string };', 'TextInput/TextInput.tsx': 'export type TextInputProps = { size?: string };', '1Chip/1Chip.tsx': 'export type ChipProps = { tone?: string };' };
  for (const [f, text] of Object.entries(files)) { mkdirSync(path.join(root, 'src', path.dirname(f)), { recursive: true }); writeFileSync(path.join(root, 'src', f), `${text}\n`); }
  const side = (component, map = {}) => { const r = propsSide(root, { code: { components: 'src' }, codeProfile: {} }, { component, props: {} }, { props: {}, ...map }, {}); return `${r.own}(${Object.keys(r.api)})`; };
  let got; try { got = [side('Picker', { code: 'Forms/Select' }), side('हिन्दी'), side('Text input'), side('1 Chip'), side('Tabs')]; } finally { rmSync(root, { recursive: true, force: true }); }
  ok('a folder is found with an index alone, with marks in its name, by the docs site pick of two, and led by a digit', got.join(' ') === 'Forms/Select() हिन्दी(shabd) TextInput(size) 1Chip(tone) Navigation/Tabs(value)', got.join(' ')); }
console.log(`${n}/${n} passed`);
