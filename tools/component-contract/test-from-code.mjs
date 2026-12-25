#!/usr/bin/env node
// tools/component-contract/from-code.mjs: the pure parts of reading a contract from code.
import { isDeepStrictEqual } from 'node:util';
import { sourceOf } from './source-of.mjs';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { thrown, twoOptions, within } from './fixtures/cases.mjs';
import { pxOf, boxed, saysNothing, styleOf, laidOut, put, styledAt, attrsOf, inputOf, walkOf } from './fixtures/page-stand-ins.mjs';
import { onPage } from './fixtures/on-page.mjs';
import { stackBox as box, stacksAt as z, fixedTrack as track } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { sameAsRead } from './rules.mjs';
import { slotState, flagsTakenBy, flagsInside, wordsDrawn, swapsRead, markGlyph, markColourInside, modesInside, wordNodes, heldBy, heldRead, heldOn, MARK_FIELDS, flowOf, paddingOf, lengthAt, snappedOffset, wordsAsDrawn, runsAsDrawn, designSetsColour, designTokenFor, boxSelector, tokenTable, writtenAs, styleFor, delta, asFigma, readFrom, offerFor, governedReading, argsAtDefaults, controlsApi, cornerOf, cornersOf, isSlot, slotMark, isSlotMark, looseSelector, wordsOf, zeroTokens, carries, axisValueOf, attrsByArg, placedAxes, asDesignSwaps, asShape, rootSaysWidth, varWidthOn, wholeShadowStyle, joinedNames, boundText, dropOwnGlyph, propSwapped, sameWhen, selectorParts, writtenByHolder, INSTANCE_CSS, designKeyOf, swapKeyOf, stackLikeDesign, textTypeSource, typedText, changedPaths, assistsOf, nameInside, roomTaken, nameBorrowed, colourKept, codeFigma, axisNames, paddingSaid, paddingWritten, paddingRead, childrenMeet, codeKeys, codeName, keyInstances, swapReading, readCleared, inheritedDisabled, lineEdge, lineCap, centreRing, shadowLayers, borderGradient, stateProp, passedSwaps, namedAt, layerNamesOf, alignedOf, swappedMark, markupNames, renamedJoins, foreignAsInstance, figmaNamesOf, standIn, stateModes, joinedValues, joinsOf, joinedPropKeys, propNames, propSwaps, labelGlyphs, declaredKeys, shareOf, unreadParts, unreadWhere, partsReader, sourceParts, opacityRead, squareCorner, ownGlyphColour, boxFillKept, ownColourIds, codeStyled, labelSlots, slotSaid, zeroKin, combosFor, ownImage, undrawnLayer, blurLayers, glyphKnown, dropAround, placedWith, namedBy, windingOf, stretchedLength, unplacedLength, huggedRoom, designHugsOn, insetsStretch, swapLayerOf, ownPaddingRead, saidGlyph, glyphKeywordByDesign, boxPadding, designedNames } from './from-code.mjs';
import { CSS_WIDE } from '../shared/web-names.mjs';
import { cssName, tokenProperty, slugsOf } from '../tokens/names.mjs';
import { argId, propIds } from './layers.mjs';
import { writeDtcg } from '../tokens/from-snapshot.mjs';
import { sharedNames, discover } from '../tokens/build-tokens.mjs';
import { createRequire } from 'node:module';
const { expand, byComponentName } = createRequire(import.meta.url)('./derive.cjs');
import { drawn as toCodeDrawn, toCss } from './to-code.mjs';
// (this suite runs from-code.mjs's CLI, which holds the measuring lock: a lock of its own, so its children never queue on
// the real one, where each waiter's want note kept the land's short reads off the measuring slots, report 48ec009a)
{ const os = await import('node:os'), fs = await import('node:fs'), path = await import('node:path');
  if (!process.env.TOOLKIT_LOCK_DIR) process.env.TOOLKIT_LOCK_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'from-code-lock-'));
  const { lockDir } = await import('../shared/lock.mjs'), { execFileSync } = await import('node:child_process');
  const real = execFileSync('git', ['-C', path.dirname(new URL(import.meta.url).pathname), 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  assert.notEqual(fs.realpathSync(lockDir()), fs.realpathSync(real), 'the suite\'s from-code runs take a lock of their own, never the real measuring lock'); }
import { propsOf } from './to-markup-props.mjs';
import { judge } from '../parity/external.mjs';

// a video and a coded list as the walk finds them on a page of a project's own, which to-code writes neither of (written
// with no browser to run it, 2026-12-23: what each comes to is held by the cases on videoPaint and listSpacingSaid above)
{ const { navigate, call } = await import('../shared/cdp.mjs'), { walkPage } = await import('./from-code-page.mjs'), { isDeepStrictEqual } = await import('node:util');
  await onPage('walk a page with a video and a list in', async (tab) => {
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>body { margin: 0 } .hero { display: flex; flex-direction: column; width: 400px } video { width: 320px; height: 180px; object-fit: cover; background: #102030 } ul { margin: 0; padding: 0; list-style: none } li + li { margin-top: 8px }</style><div id="stage"><div class="hero"><video><source src="none.mp4"><p>No video here</p></video><ul><li>One</li><li>Two</li></ul><a href="https://example.com/">More</a><a>Here</a></div></div>' });
    const raw = await walkPage(walkOf(call, tab, '.hero'));
    const video = (raw || []).find((e) => e.video), list = (raw || []).find((e) => (e.unsaid || []).some((w) => /stand 8px apart/.test(w)));
    ok('a video is walked as a layer of its own, its fit and its box\'s colour with it and none of its fallback words a part; a list says the space its items\' margins make',
      !!video && video.kind === 'container' && JSON.stringify(video.video) === '{"objectFit":"cover","objectPosition":"50% 50%"}' && /16, 32, 48/.test(video.background) && !raw.some((e) => e.parent === video.id) && !!list, JSON.stringify(raw));
    const words = (w) => (raw || []).find((e) => e.kind === 'text' && e.content === w) || {};
    // covers from-code: hyperlink
    ok('a text that is itself a link says where it goes, as a run of one does; an <a> with no href is no link (HTML §4.5.1)', isDeepStrictEqual(words('More').hyperlink, { type: 'URL', value: 'https://example.com/' }) && words('Here').content === 'Here' && !('hyperlink' in words('Here')), JSON.stringify(raw));
  });
}
// a list's li the design does not draw goes, though the page says it may shrink (2026-12-23: read since then, it kept it)
{ const { dropWrappers = always([]) } = await import('./from-code-paint.mjs'), design = { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root' } };
  const at = (li, item = {}) => ({ root: { kind: 'container' }, li: { kind: 'container', parent: 'root', order: 2, width: 'hug', ...li }, item: { kind: 'instance', parent: 'li', order: 0, flexShrink: 0, ...item } });
  const run = (a, said = always(false)) => [dropWrappers(a, design, said), a], [gone, left] = run(at({ flexShrink: 1 })), [, plain] = run(at({}));
  ok('a wrapper the design does not draw is dropped though it may shrink, its layer in its place giving way as it did', gone.join() === 'li' && !left.li && left.item.parent === 'root' && left.item.order === 2 && left.item.flexShrink === 1 && !('flexShrink' in plain.item), JSON.stringify([gone, left, plain]));
  ok('…never one that styles anything, a variant speaks of, or whose size is not its layer\'s', [run(at({ background: 'C/a' })), run(at({ flexShrink: 1 }), () => true), run(at({ width: 90 }, { width: 40 }))].every(([g, a]) => !g.length && a.li));
}
// a textarea scrolls by the browser's own sheet: the scroll is the component's where a rule of its author's says how either
// axis overflows; and a text entry the design draws as a box is that box, its words a text in it (2026-12-23)
{ const { navigate, call } = await import('../shared/cdp.mjs'), PAGE = await import('./from-code-page.mjs'), { ownClips } = await import('./from-code-places.mjs'), X = await import('../parity/external.mjs');
  await onPage('read whose a scroll is in', async (tab) => {
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>.bar > * { width: 60px; height: 40px; background: #eee } .asked { overflow: auto } .axis { overflow-y: scroll } .logical { overflow-block: auto } .box { overflow: auto }</style><div id="stage"><div class="bar"><textarea class="bare">A</textarea><textarea class="asked">B</textarea><textarea class="axis">C</textarea><textarea class="logical">D</textarea><div class="box"><p style="height: 90px">E</p></div></div></div>` });
    const walked = (more = {}) => PAGE.walkPage(walkOf(call, tab, '.bar', more));
    const raw = await walked();
    await ownClips(raw, { ...X, call, tab, styles: new Map(), styledAt });
    const ids = await call(tab, () => Object.fromEntries([...document.querySelectorAll('.bar > *')].map((n) => [n.className, n.getAttribute('data-contract-id')])));
    const of = (c) => raw.find((e) => e.id === ids[c]) || { missing: c };
    ok("a textarea's scroll is the browser's where no rule of its author's says how it overflows", !of('bare').missing && !('overflowDirection' in of('bare')) && !('overflow' in of('bare')), JSON.stringify(of('bare')));
    ok('…and the component\'s where one does, on both axes, on one or by a logical word, as a box\'s is', ['asked', 'axis', 'logical', 'box'].every((c) => !of(c).missing && of(c).overflowDirection), JSON.stringify(['asked', 'axis', 'logical', 'box'].map(of)));
    ok('…with no mark of the asking left on a part', !raw.some((e) => 'scrollAsked' in e), JSON.stringify(raw));
    // (the page as each design draws the entry: a box holding one text, two, none, and a text itself)
    const page = '<!doctype html><style>.f { display: flex } .f input { width: 90px; height: 24px; color: rgb(1, 2, 3) }</style><div id="stage"><div class="f"><input value="Ada"></div></div>';
    const entry = async (held, kind = 'container') => { await navigate(tab, 'http://round-trip.test/', { html: page });
      return walked({ named: [['.f input', 'field', kind]], drawnHere: () => ({ root: { kind: 'container' }, field: { kind, parent: 'root' }, ...Object.fromEntries(held.map((id) => [id, { kind: 'text', parent: 'field' }])) }), L: { tab, container: '#stage', instancePattern: null, root: '.f' }, rootAt: '.f' }); };
    const one = await entry(['field/value']), two = await entry(['field/value', 'field/hint']), none = await entry([]), plain = await entry([], 'text');
    const words = (r) => r.filter((e) => e.content === 'Ada'), box = (r) => r.find((e) => e.id === 'field') || {};
    ok('a text entry the design draws as a box is that box, its words the one text the design holds in it, by its id', box(one).kind === 'container' && words(one).length === 1 && words(one)[0].id === 'field/value' && words(one)[0].parent === 'field' && words(one)[0].entryNamed === true && words(one)[0].entryOf === 'field' && /1, 2, 3/.test(words(one)[0].color), JSON.stringify(one));
    ok('…under a name of its own where the design holds several texts in the box, or none: which one they are is not said', [two, none].every((r) => box(r).kind === 'container' && words(r).length === 1 && words(r)[0].id === 'field/text' && !('entryNamed' in words(r)[0])), JSON.stringify([two, none]));
    ok('…and one the design draws as a text is that text, with nothing in it', box(plain).kind === 'text' && words(plain).length === 1 && words(plain)[0].id === 'field', JSON.stringify(plain));
  });
}
// which of two parts out of the flow paints on top is read from all that stacks each, a wrapper that is no part included
{ const { navigate, call } = await import('../shared/cdp.mjs'), { walkPage } = await import('./from-code-page.mjs');
  await onPage('read what paints over what', async (tab) => {
    const orders = async (inside, said = false) => { await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>.bar { position: relative; width: 90px; height: 90px } .bar__a, .bar__b { position: absolute; inset: 0; background: #eee } dialog { padding: 0; border: 0 }</style><div id="stage"><div class="bar">${inside}</div></div>` });
      await call(tab, () => { const d = document.querySelector('dialog'); if (d) d.showModal(); return true; });
      const raw = await walkPage(walkOf(call, tab, '.bar', { partClass: '^bar__(.+)$' }));
      const parts = raw.filter((e) => e.parent === 'root').sort((x, y) => x.order - y.order); return said ? parts.flatMap((e) => e.unsaid || []).join() : parts.map((e) => e.id).join(); };
    const A = '<div class="bar__a"></div>', B = '<div class="bar__b" style="z-index: 1"></div>';
    const got = [await orders(`<div style="display: contents">${A}</div>${B}`), await orders(`<div style="position: relative; z-index: 2">${A}</div>${B}`), await orders(`<dialog>${A}</dialog><div class="bar__b" style="z-index: 5"></div>`)];
    // covers from-code: css-z-index
    ok('in Chrome a part in a wrapper of z-index 2 is read over a sibling of z-index 1, one in a wrapper that stacks nothing under it, and a modal dialog over a z-index 5 beside it', got.join(' ') === 'div,b b,div b,dialog', JSON.stringify(got));
    // covers from-code: css-z-index
    const lost = [await orders(`<div class="bar__a" style="display: ruby; position: relative">a</div>${B}`, true), await orders(`${A}${B}`, true)];
    ok('…and where the page does not say what stacks one of two parts, that is said, never left out', /^which of .* paints on top: what stacks one of them is not recorded/.test(lost[0]) && lost[1] === '', JSON.stringify(lost));
    // covers from-code: css-z-index
    const rest = '<div class="bar__b" style="position: relative">b</div><div class="bar__c" style="display: ruby">c</div>', up = '<div class="bar__a" style="position: relative; z-index: 3">a</div>';
    const beside = [await orders(`${up}${rest}`, true), await orders(`<div style="position: relative; z-index: 3"><div class="bar__a" style="position: relative">a</div></div>${rest}`, true), await orders(`${up}<div class="bar__c" style="display: ruby">c</div>`, true)];
    ok('…and a part that paints out of its place is said beside one whose stacking is not told, by its own z-index or its wrapper\'s', beside.every((w) => /`z-index: 3`: it stacks out of its place/.test(w)), JSON.stringify(beside));
  });
}
// a field, a select and a picture are cut by the browser's own sheet, an input's by !important: what each computes to is
// no word of the component's, and its author's hidden computes to clip there too (2026-12-23)
{ const { navigate, call } = await import('../shared/cdp.mjs'), PAGE = await import('./from-code-page.mjs'), { ownClips } = await import('./from-code-places.mjs'), X = await import('../parity/external.mjs');
  await onPage('read whose a cut is in', async (tab) => {
    const PICTURE = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%2210%22/%3E';
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>.bar > * { width: 60px; height: 20px; background: #eee } .cut { overflow: hidden } .one { overflow-x: hidden } .logical { overflow-inline: hidden; overflow-block: clip } .token { --o: hidden; overflow: var(--o) } .shown { --o: visible; overflow: var(--o) } .past { overflow: clip; overflow-clip-margin: 4px }</style><div id="stage"><div class="bar"><input class="bare"><input class="cut"><input class="one"><input class="logical"><input class="token"><input class="shown"><select class="pick"><option>A</option></select><img class="pic" alt="" src="${PICTURE}"><div class="cut box">B</div><div class="past">C</div></div></div>` });
    const raw = await PAGE.walkPage(walkOf(call, tab, '.bar'));
    // (as the run asks it, once the walk is done)
    await ownClips(raw, { ...X, call, tab, styles: new Map(), styledAt });
    const ids = await call(tab, () => Object.fromEntries([...document.querySelectorAll('.bar > *')].map((n) => [n.className, n.getAttribute('data-contract-id')])));
    const of = (c) => raw.find((e) => e.id === ids[c]) || { missing: c }, cut = (c) => of(c).missing || of(c).overflow || null, margin = (c) => (of(c).unsaid || []).some((w) => /overflow-clip-margin/.test(w));
    ok('a cut the browser forces on an input or a select is not the component\'s: none is read where no rule of its own cuts both axes', isDeepStrictEqual(['bare', 'one', 'shown', 'pick'].map(cut), [null, null, null, null]), JSON.stringify(raw));
    ok('…an input its author cuts, computing to clip, is still read cut, through a token too, as a box is by either word', isDeepStrictEqual(['cut', 'token', 'cut box', 'past'].map(cut), Array(4).fill('hidden')), JSON.stringify(raw));
    ok('…and so is one cut by the two logical words alone', cut('logical') === 'hidden', JSON.stringify(of('logical')));
    ok('…the margin the browser cuts a select or a picture at is no line of the component\'s', !of('pick').missing && !of('pic').missing && !margin('pick') && !margin('pic'), JSON.stringify([of('pick'), of('pic')]));
    ok('…and one its author writes is still said', margin('past'), JSON.stringify(of('past')));
    ok('…with nothing the asking needed left on a part or the page', !raw.some((e) => 'clipAsked' in e) && await call(tab, () => !document.querySelector('.bar [style]')), JSON.stringify(raw));
  });
}
// what a page of a project's own says that no order holds, or against the window: each said with its value (2026-12-23)
{ const { navigate, call } = await import('../shared/cdp.mjs'), { walkPage, readSizes } = await import('./from-code-page.mjs'), { authoredWidth } = await import('../parity/external.mjs');
  await onPage('walk a page with a stacked and a fixed box in', async (tab) => {
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>body { margin: 0 } .bar { position: fixed; inset: auto 0 0 0; z-index: 9; display: flex; cursor: pointer } .bar > * { width: 40px; height: 20px } .up { position: relative; z-index: 3 } .pin { position: fixed; top: 8px } .alone { position: relative; z-index: 4 } .bar > .grow { width: auto; flex: 1 1 200px } .tiles { display: grid; grid-template-columns: 16px 16px; gap: 8px 4px }</style><div id="stage"><div class="bar"><div class="up">A</div><div class="plain"><b class="alone">B</b></div><div class="pin">C</div><div class="grow">D</div><div class="tiles"><i>E</i><i>F</i></div></div></div>' });
    const walked = (more = {}) => walkPage(walkOf(call, tab, '.bar', {}, more));
    const raw = await walked(), again = await walked();
    const root = (raw || []).find((e) => e.parent == null) || {}, by = (w) => (raw || []).find((e) => e.content === w) || {}, says = (e, re) => (e.unsaid || []).some((w) => re.test(w));
    // covers from-code: css-z-index css-cursor
    ok('a child whose z-index paints it out of its order says so, one its order holds does not, and a root says its own', says(by('A'), /`z-index: 3`/) && !says(raw.find((e) => e.id === 'div_2') || {}, /z-index/) && says(root, /`z-index: 9`/), JSON.stringify(raw));
    ok('an only child\'s z-index is said: no order can hold it', says(by('B'), /`z-index: 4`/), JSON.stringify(raw));
    // (what a walk leaves on the page, a mark or a class, would show in the next one)
    ok('one page walked twice gives the same bytes', !!raw && JSON.stringify(again) === JSON.stringify(raw), JSON.stringify([raw, again]));
    // (and its sizes from the sheet, the walk before them each time)
    const sized = async () => { const parts = await walked(), notes = [], shown = await call(tab, () => Object.fromEntries([...document.querySelectorAll('[data-contract-id]')].map((n) => [n.getAttribute('data-contract-id'), [getComputedStyle(n).display, getComputedStyle(n.parentElement).display]])));
      await readSizes({ authoredWidth, call, L: { tab }, notes, A: { add() {} }, raw: parts, styles: new Map(), readCut: async () => {}, lengthOf: pxOf, mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown, insets: {} }); return { parts, notes }; };
    const once = await sized(), twice = await sized(), grid = ((once.parts.find((e) => (e.layout || {}).direction === 'grid') || {}).layout || {}).grid || {}, grown = once.parts.find((e) => e.content === 'D') || {};
    ok('a page with a grid and a part that grows from a basis, walked and sized twice, gives the same bytes: the grid\'s gaps read, the part a fill and its basis said', JSON.stringify(once) === JSON.stringify(twice) && grid.rowGap === 8 && grid.columnGap === 4 && grown.width === 'fill' && once.notes.some((w) => w.startsWith(`${grown.id}: width`) && /`flex-basis: 200px`/.test(w)), JSON.stringify([once, twice]));
    ok('a cursor is the part\'s that sets it, never what it holds', root.cursor === 'pointer' && !raw.some((e) => e !== root && e.cursor), JSON.stringify(raw));
    ok('a root and a part fixed against the window say so', /position: fixed/.test(root.unfixed || '') && /position: fixed/.test(by('C').unfixed || ''), JSON.stringify(raw));
    // a cursor the page gives every element of the part's kind is the element's, no statement of the component's
    // (from-code bareCursor): apart from one its own class sets, by what the page gives and no list of tags
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>button { cursor: pointer } button:disabled { cursor: not-allowed } .grab { cursor: grab } output { cursor: help } .bar > * { width: 40px; height: 20px }</style><div id="stage"><div class="bar"><button class="go" data-x="1">Go</button><button disabled>Off</button><button class="grab">Drag</button><output>Kind</output><input type="radio" name="one" checked></div></div>' });
    const page = () => call(tab, () => [document.documentElement.outerHTML.replace(/ data-contract-[a-z]+="[^"]*"/g, ''), document.querySelector('input').checked]);
    const was = await page(), kinds = await walked(), left = await page(), bare = await walked({ codeOnly: true });
    const cursors = (parts) => ['Go', 'Off', 'Drag', 'Kind'].map((w) => { const e = (parts || []).find((x) => x.content === w) || {}; return [e.cursor, e.elementCursor]; });
    ok('a button\'s cursor from the page\'s own button rule is the element\'s, not the component\'s', isDeepStrictEqual(cursors(kinds)[0], [undefined, 'pointer']), JSON.stringify(kinds));
    ok('a disabled button\'s cursor from the page\'s own rule is the element\'s too', isDeepStrictEqual(cursors(kinds)[1], [undefined, 'not-allowed']), JSON.stringify(kinds));
    ok('a cursor a part\'s own class sets on a button stays the component\'s', isDeepStrictEqual(cursors(kinds)[2], ['grab', undefined]), JSON.stringify(kinds));
    ok('any element\'s own cursor is told by what the page gives it, whatever its tag', isDeepStrictEqual(cursors(kinds)[3], [undefined, 'help']), JSON.stringify(kinds));
    ok('a contract from code alone takes the cursor a class sets, never the element\'s nor its mark', isDeepStrictEqual(cursors(bare), [[undefined, undefined], [undefined, undefined], ['grab', undefined], [undefined, undefined]]), JSON.stringify(bare));
    ok('asking for an element\'s own cursor leaves the page as it was, a radio\'s choice with it', isDeepStrictEqual(was, left) && left[1] === true, JSON.stringify([was, left]));
    // (inherited through an element that is no part, a list's wrapper here: the cursor is that element's, the page's or its class's)
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>ul { margin: 0; padding: 0 } li { display: block; cursor: help } .hold { cursor: grab } b { display: block; height: 20px }</style><div id="stage"><ul class="bar"><li><b>Page</b></li><li class="hold"><b>Class</b></li></ul></div>' });
    const inside = await walked(), through = ['Page', 'Class'].map((w) => { const e = (inside || []).find((x) => x.content === w) || {}; return [e.parent, e.cursor, e.elementCursor]; });
    ok('a cursor a part inherits from an element that is no part is told by what sets it: the page\'s own rule is the element\'s, a class\'s is said', isDeepStrictEqual(through, [['root', undefined, 'help'], ['root', 'grab', undefined]]), JSON.stringify(inside));
    // (the page's body has a cursor of its own: an element's rule is told from what it would inherit where it stands)
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>body { cursor: default } button { cursor: pointer } .handle { cursor: grab } .close { cursor: default } .press { cursor: pointer } .bar * { height: 20px }</style><div id="stage"><div class="bar"><div class="handle"><b class="close">Close</b><b>Held</b><button>Plain</button><button class="press">Press</button></div></div></div>' });
    const wasIn = await call(tab, () => document.documentElement.outerHTML.replace(/ data-contract-[a-z]+="[^"]*"/g, '')), nested = await walked(), nestedLeft = await call(tab, () => document.documentElement.outerHTML.replace(/ data-contract-[a-z]+="[^"]*"/g, '')), nestedBare = await walked({ codeOnly: true }), one = (parts, w) => (parts || []).find((x) => x.content === w) || {}, saidOn = (parts, w) => (one(parts, w).unsaid || []).filter((x) => /^`cursor: /.test(x));
    ok('a cursor a class sets back to the page\'s own, inside a part with another, stays the component\'s', [nested, nestedBare].every((l) => one(l, 'Close').cursor === 'default' && !('elementCursor' in one(l, 'Close'))) && !('cursor' in one(nested, 'Held')) && one(nested, 'Plain').elementCursor === 'pointer', JSON.stringify(nested));
    ok('a class\'s cursor equal to the one the page gives the element is said, once; the element\'s alone is not', [nested, nestedBare].every((l) => saidOn(l, 'Press').length === 1 && !saidOn(l, 'Plain').length && !saidOn(l, 'Close').length) && one(nested, 'Press').elementCursor === 'pointer', JSON.stringify([nested, nestedBare]));
    // (a cursor the page gives everything, `*`, is no class's: none is said on a part that names no class of its own)
    await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>* { cursor: default } button { cursor: help } .card { cursor: pointer } .press { cursor: help } .bar * { height: 20px }</style><div id="stage"><div class="bar"><div class="card"><b>Bare</b><b class="other">Other</b><button class="press">Press</button></div></div></div>' });
    const every = await walked();
    ok('a cursor only the page\'s rule for everything sets is not said to be a class\'s; one a class sets apart from it is', ['Bare', 'Other'].every((w) => one(every, w).elementCursor === 'default' && !saidOn(every, w).length) && saidOn(every, 'Press').length === 1, JSON.stringify(every));
    ok('asking what an element inherits leaves the page as it was', wasIn === nestedLeft, JSON.stringify([wasIn, nestedLeft]));
  });
}
// a value the reader has no field for is read as the browser takes it or said, never taken as another: a basis its content
// gives (css-flexbox-1 §7.2.1: `content` is the item's content, its width not asked), a basis written before the growth
// (§7.1: either order), a keyword a var() gives (css-variables-1 §3), the prefixed name of `stretch` (css-sizing-4,
// stretch-fit sizing) and a text's declarations (css-text-4, css-writing-modes-4 §5.1, SVG 2 text-rendering)
{ const fs = await import('node:fs'), { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read declarations in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const { readSizes } = await import('./from-code-page.mjs'), { authoredWidth } = await import('../parity/external.mjs'), { textTypeSource, TEXT_READ } = await import('./from-code-type.mjs');
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint)), row = 'display: flex', width = 'width: 120px';
      const sizesOf = async (cells, css = '') => {
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>* { box-sizing: border-box } ${css}</style>${cells.map(([up, own], k) => `<div data-contract-up="v${k}" style="${up}"><b data-contract-id="v${k}" style="${own}"><i style="display: block; width: 30px; height: 10px"></i></b></div>`).join('')}` });
        const seen = await call(tab, () => [...document.querySelectorAll('b')].map((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return { box: [r.width, r.height], shown: [s.display, getComputedStyle(b.parentElement).display] }; }));
        const notes = [], raw = seen.map(({ box }, k) => ({ id: `v${k}`, kind: 'container', parent: 'box', order: k, layout: { direction: 'row' }, box }));
        await readSizes({ authoredWidth, call, L: { tab }, notes, A: { add() {} }, raw, styles: new Map(), lengthOf: (v) => (/^\d+px$/.test(v) ? parseFloat(v) : null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: Object.fromEntries(seen.map((x, k) => [`v${k}`, x.shown])), insets: {} });
        return { drawn: seen.map((x) => x.box), raw, notes };
      };
      const based = await sizesOf([[row, `flex-basis: content; ${width}`], [row, `flex: 0 0 content; ${width}`], [row, `flex: 0 0 max-content; ${width}`], [row, `flex: 0 0 auto; ${width}`], [`${row}; flex-direction: column`, `flex: 0 0 content; ${width}; height: 50px`]]);
      ok('in Chrome, a basis its content gives leaves the size along the flow unasked, the size across it kept, and one of auto takes it; each reads so',
        JSON.stringify(based.drawn.map((b) => b[0])) === '[30,30,30,120,120]' && based.drawn[4][1] === 10 && JSON.stringify(based.raw.map((e) => [e.width, e.height]).map(([w, h], k) => (k === 4 ? [w, h] : w))) === '["hug","hug","hug",120,[120,"hug"]]', JSON.stringify(based));
      const first = await sizesOf([[row, 'flex: 24px 0 0'], [row, 'flex: 0 0 24px'], [row, 'flex: 24px 1 0']]);
      ok('…a basis written before the growth and the shrink is the basis: 24px 0 0 is 24 and does not grow', JSON.stringify(first.raw.map((e) => e.width)) === '[24,24,"fill"]' && first.drawn[0][0] === first.drawn[1][0], JSON.stringify(first));
      const filled = await sizesOf([['width: 200px', 'display: block; width: -webkit-fill-available'], ['height: 90px', 'display: block; height: -webkit-fill-available'], ['width: 200px', `display: block; ${width}; width: -moz-available`]]);
      ok('…the prefixed stretch fills, nothing said of it, and a prefix Chrome does not know is dropped for the width before it, as it draws',
        filled.drawn[0][0] === 200 && filled.drawn[1][1] === 90 && filled.drawn[2][0] === 120 && filled.raw[0].width === 'fill' && filled.raw[1].height === 'fill' && filled.raw[2].width === 120 && !filled.notes.length, JSON.stringify(filled));
      const named = await sizesOf([['display: var(--none, flex)', 'flex: 1'], ['display: var(--d)', 'flex: 1'], [`${row}; flex-direction: var(--c)`, `flex: 0 0 40px; ${width}`], [row, 'display: var(--none, flex); flex-direction: var(--c)'], ['display: var(--d); align-items: var(--s)', 'display: block'], ['display: var(--b, flex)', 'display: block; flex: 1']], ':root { --d: flex; --c: column; --s: start; --b: block }');
      ok('…a keyword a var() gives, set or fallen back to, is the one the page computes: the flow, its direction and its alignment',
        JSON.stringify(named.raw.map((e) => [e.width, e.height])) === '[["fill","fill"],["fill","fill"],[120,40],["hug","fill"],["hug","hug"],["fill","hug"]]' && named.raw[3].layout.direction === 'column', JSON.stringify(named));
      // (the type of each text as the page gives it: textTypeOf, handed in as the walk hands it)
      const typesOf = (html) => navigate(tab, 'http://round-trip.test/', { html: `<!doctype html>${html}` }).then(() => call(tab, `() => [...document.querySelectorAll('[data-t]')].map((n) => (${textTypeSource()})(n, getComputedStyle(n), {}))`));
      const all = [['text-orientation', 'upright'], ['text-rendering', 'geometricprecision'], ['text-align-last', 'center'], ['text-justify', 'none'], ['text-autospace', 'normal']];
      const said = await typesOf(`<p data-t>a</p><button data-t>a</button>${all.map(([p, v]) => `<p data-t style="${p}: ${v}">a</p>`).join('')}`);
      ok('…a text\'s declarations the contract has no field for are each said, and a text with none says nothing',
        said.slice(0, 2).every((t) => !t.unsaid) && all.every(([p, v], k) => (said[k + 2].unsaid || []).join() === `\`${p}: ${v}\`: the contract has no word for it`), JSON.stringify(said.map((t) => t.unsaid)));
      // covers from-code: line-height-percent
      const lines = await typesOf('<div data-t style="font-size: 20px; line-height: 150%">a<p data-t style="font-size: 10px">b</p><p data-t style="font-size: 10px; line-height: 150%">c</p></div><div style="font-size: 20px; line-height: 1.5"><p data-t style="font-size: 10px">d</p></div>');
      ok('a line height in per cent is that share of the element\'s own font size, and what inherits it takes the length it came to, where a bare number is taken again of its own size (CSS 2.2 §10.8.1)',
        JSON.stringify(lines.map((t) => [t.size, t.lineHeight])) === '[[20,30],[10,30],[10,15],[10,15]]', JSON.stringify(lines));
      const { sharesStated } = await import('./from-code-type.mjs'), { leadingOf } = await import('./rules.mjs'), { authoredStated } = await import('../parity/external.mjs'), stated = async (html, of = leadingOf) => { const types = await typesOf(html); const out = []; for (const [k, t] of types.entries()) out.push(of(await sharesStated(t, authoredStated, tab, `[data-t="${k}"]`))); return out.join(); };
      const own = ['line-height: 1.5', 'line-height: 150%', 'line-height: 1.5em', 'line-height: var(--a)', 'line-height: var(--none, 1.5)', 'font: 10px/1.5 serif', 'line-height: 15px', 'line-height: normal', ''];
      const up = ['line-height: 1.5', 'line-height: 150%', 'line-height: var(--a)', 'line-height: 15px'];
      const got = await stated(`<style>body { --a: var(--b); --b: 1.5; font-size: 10px }</style>${own.map((css, k) => `<p data-t="${k}" style="${css}">a</p>`).join('')}${up.map((css, k) => `<div style="${css}"><p data-t="${own.length + k}">a</p></div>`).join('')}`);
      ok('…and is told by the rule that states it: a number, own or inherited, through its custom properties or the font shorthand, a percentage or an em of the text\'s own size, inherited too where nothing between sets another; px stay px', got === '150%,150%,150%,150%,15,150%,15,0,0,150%,150%,150%,15', got);
      const resized = ['line-height: 1.5', 'line-height: 150%'].map((css, k) => `<div style="font-size: 20px; ${css}"><p data-t="${k}" style="font-size: 10px">a</p></div>`).join('');
      const sized = await stated(resized);
      ok('…what inherits a percentage at another size has the length it came to, a number still its share', sized === '150%,30', sized);
      // covers from-code: letter-spacing-percent letter-spacing-px
      const track = (t) => t.tracking ?? (parseFloat(t.own['letter-spacing']) || 0), set2 = ['letter-spacing: 0.02em', 'letter-spacing: -0.05em', 'letter-spacing: var(--a)', 'letter-spacing: 0.4px', 'letter-spacing: 0.02rem', 'letter-spacing: normal', ''];
      const spaced = await stated(`<style>body { --a: var(--b); --b: 0.02em; font-size: 20px } p { margin: 0 }</style>${set2.map((css, k) => `<p data-t="${k}" style="${css}">a</p>`).join('')}<div style="letter-spacing: 0.02em"><p data-t="7">a</p><p data-t="8" style="font-size: 40px">a</p></div>`, track);
      ok('a letter spacing in em is told by the rule that states it, of the text\'s own size, wherever no other size is set between; px, and an em taken of another size, stay px', spaced === '2%,-5%,2%,0.4,0.32,0,0,2%,0.4', spaced);
      // (one value of each text- property the type reads, none its default; the words' own line cap, alignment and shadow are read by linesFromCss and the walk)
      const set = { 'text-decoration-line': 'line-through', 'text-decoration-style': 'wavy', 'text-decoration-color': 'red', 'text-decoration-thickness': '3px', 'text-decoration-skip-ink': 'none', 'text-underline-offset': '4px', 'text-indent': '9px', 'text-wrap-style': 'balance', 'text-transform': 'uppercase' };
      const asked = TEXT_READ.filter((p) => p.startsWith('text-')), read = await typesOf(['', ...asked.map((p) => `${p}: ${set[p]}`)].map((css) => `<p data-t style="text-decoration-line: underline; ${css}">a</p>`).join(''));
      const silent = asked.filter((p, k) => JSON.stringify(read[k + 1]) === JSON.stringify(read[0]));
      ok('every text property left out of what is said changes the type that is read, but the three read beside it', silent.sort().join() === 'text-align,text-overflow,text-shadow', silent.join());
    } finally { await browser.close(); }
  }
}

// browser-fact:percent-height-resolves: the heights Chrome draws are what sizeFromCss says of the same declarations: hug at the
// content's 10, a share at that share of the parent, a fill at the whole of it
{ const { navigate, call } = await import('../shared/cdp.mjs'), { sizeFromCss } = await import('./rules.mjs');
  await onPage('draw a height in per cent in', async (tab) => {
    const row = { display: 'flex' }, grid = { display: 'grid', 'grid-template-columns': 'auto auto' }, css = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join('; ');
    const ups = [row, { ...row, 'align-items': 'center' }, { display: 'block' }, grid, { ...grid, 'align-items': 'start' }], heights = ['50%', 'calc(50% - 4px)', '100%'];
    const under = [['', '50%'], ['height: 160px', '50%'], ['', 'calc(50% + 10px)'], ['height: 160px', 'calc(50% + 10px)']].flatMap(([outer, height]) => [row, { display: 'block' }].map((up) => [outer, { ...up, height }]));
    const cells = [...ups.map((up) => ['', up]), ...under].flatMap(([outer, up]) => heights.map((height) => ({ outer, up, height })));
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>* { box-sizing: border-box } i { display: block; width: 10px }</style>${cells.map((c) => `<div style="${c.outer}"><div style="${css(c.up)}"><b style="display: block; width: 20px; height: ${c.height}"><i style="height: 10px"></i></b><i style="height: 60px"></i></div></div>`).join('')}` });
    const drawn = await call(tab, () => [...document.querySelectorAll('b')].map((b) => [b.getBoundingClientRect().height, b.parentElement.getBoundingClientRect().height]));
    const read = cells.map((c, i) => ({ ...c, own: drawn[i][0], of: drawn[i][1], ...sizeFromCss('height', { display: 'block', height: c.height }, c.up) }));
    const share = (c) => (c.height === '100%' ? c.of : c.of / 2 - (/calc/.test(c.height) ? 4 : 0));
    const plain = read.slice(0, ups.length * heights.length), pct = read.slice(plain.length);
    ok('in Chrome, a height in per cent of a parent its content sizes leaves the box at its own content, in a row that stretches as in any other, and in a grid cell it is a share of the row; sizeFromCss says each',
      plain.every((c) => (c.up.display === 'grid' ? c.own === share(c) && (c.lossy ? /calc/.test(c.height) : c.value === (c.height === '100%' ? 'fill' : c.height)) : c.own === 10 && c.value === 'hug' && !c.lossy)), JSON.stringify(plain));
    ok('…and of a parent itself sized in per cent it is a share, or its own content, by what holds that parent, which sizeFromCss says it cannot tell',
      pct.every((c) => c.own === (c.outer ? share(c) : 10) && c.value === 'hug' && c.lossy.includes(`\`${c.height}\``)), JSON.stringify(pct));
    // a parent with no height of its own that what holds it stretches has one: read whole, as readSizes does
    const { readSizes } = await import('./from-code-page.mjs'), { authoredWidth } = await import('../parity/external.mjs');
    const holds = [row, { ...row, 'flex-wrap': 'wrap' }, grid, { ...row, 'align-items': 'start' }, { ...grid, 'align-items': 'start' }, { ...row, 'flex-direction': 'column' }, { display: 'block' }].flatMap((o) => ['', 'margin-block: auto', 'align-self: start'].map((own) => [css(o), own]));
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>* { box-sizing: border-box } i { display: block; width: 10px } b { display: block; width: 20px; height: 50% }</style>${holds.map(([o, own], k) => `<div style="${o}"><div data-contract-up="p${k}" style="${own}"><b data-contract-id="p${k}"><i style="height: 10px"></i></b></div><i style="height: 80px"></i></div>`).join('')}` });
    const tall = await call(tab, () => [...document.querySelectorAll('b')].map((b) => b.getBoundingClientRect().height)), raw = holds.map((_, k) => ({ id: `p${k}`, kind: 'container', parent: 'box', order: k, layout: { direction: 'column' }, box: [20, tall[k]] }));
    await readSizes({ authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw, styles: new Map(), lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: Object.fromEntries(raw.map((e) => [e.id, ['block', 'block']])), insets: {} });
    ok('in Chrome, a height in per cent of a parent that a row or a grid stretches is that share, and its own content where the parent is not stretched; it reads so',
      tall.filter((h) => h === 40).length === 3 && raw.every((e, k) => e.height === (tall[k] === 40 ? '50%' : 'hug')), JSON.stringify(raw.map((e, k) => [holds[k], tall[k], e.height])));
    // …and one that has its height any other way: Chrome is asked whether the share resolves, never a list of layouts
    const col = 'display: flex; flex-direction: column', given = { grown: [`${col}; height: 160px`, 'flex: 1 1 0'], 'grown in a column its content sizes': [col, 'flex: 1 1 0'], 'pinned top and bottom': ['position: relative; height: 160px', 'position: absolute; top: 0; bottom: 0'], 'pinned at the top alone': ['position: relative; height: 160px', 'position: absolute; top: 0'], 'a share of a stated height': ['height: 160px', 'height: 50%'], 'a share of no height': ['', 'height: 50%'], 'by a ratio': ['', 'aspect-ratio: 1; width: 80px'], 'a least height alone': ['', 'min-height: 80px'], 'its content': ['', ''] };
    const names = Object.keys(given), at = Object.fromEntries(names.map((k, i) => [k, i]));
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>* { box-sizing: border-box } i { display: block; width: 10px } b { display: block; width: 20px; height: 50%; padding: 3px; min-height: 4px; max-height: 300px; transition: height 1s }</style>${Object.values(given).map(([o, own], k) => `<div style="${o}"><div data-contract-up="g${k}" style="${own}"><b data-contract-id="g${k}"${k % 2 ? ' style="color: red"' : ''}><i style="height: 10px"></i></b></div><i style="height: 20px"></i></div>`).join('')}` });
    const page = () => call(tab, () => [...document.querySelectorAll('b')].map((b) => [b.getBoundingClientRect().height, b.parentElement.getBoundingClientRect().height, b.getAttribute('style'), b.getAnimations().length]));
    const before = await page(), parts = names.map((_, k) => ({ id: `g${k}`, kind: 'container', parent: 'box', order: k, layout: { direction: 'column' }, box: [20, before[k][0]] }));
    await readSizes({ authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw: parts, styles: new Map(), lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: Object.fromEntries(parts.map((e) => [e.id, ['block', 'block']])), insets: {} });
    const is = (k) => parts[at[k]].height, whole = ['grown', 'grown in a column its content sizes', 'pinned top and bottom', 'a share of a stated height', 'by a ratio'], none = ['pinned at the top alone', 'a share of no height', 'a least height alone', 'its content'];
    ok('in Chrome, a height in per cent of a parent grown in a column of stated height, pinned top and bottom, sized by a share that resolves or by a ratio is that share, and its own content under one pinned at the top alone, given only a least height or sized by its content; it reads so, and the page is left as it was',
      whole.every((k) => before[at[k]][0] === before[at[k]][1] / 2 && is(k) === '50%') && none.every((k) => before[at[k]][0] === 16 && is(k) === 'hug') && JSON.stringify(await page()) === JSON.stringify(before), JSON.stringify([names.map((k) => [k, ...before[at[k]], is(k)]), await page()]));
    // a part that fills the height of its row up to a cap, as css.mjs writes it by what the row says of itself: as tall as
    // the row or its cap, where Figma stands it, but that a row hugging its content holds a capped one at its start
    const { declarations } = await import('./css.mjs'), aligns = { start: 'flex-start', center: 'center', end: 'flex-end' };
    const caps = ['hug', 60].flatMap((height) => Object.keys(aligns).flatMap((crossAlign) => [40, 200].flatMap((cap) => ['container', 'instance'].map((kind) => ({ height, crossAlign, cap, kind }))))).map((c) => {
      const { decls, unread } = declarations({ kind: c.kind, width: 20, height: 'fill', maxHeight: c.cap, layout: { direction: 'column' } }, { holds: true, row: true, flow: true, up: { height: c.height, layout: { direction: 'row', crossAlign: c.crossAlign } } }, { token: itself });
      return { ...c, own: Object.fromEntries(decls), unread, row: { display: 'flex', 'align-items': aligns[c.crossAlign], ...(c.height === 60 && { height: '60px' }) } }; });
    await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>* { box-sizing: border-box } i { display: block; width: 10px }</style>${caps.map((c) => `<div style="${css(c.row)}"><b style="${css(c.own)}"><i style="height: 10px"></i></b><i style="height: 60px"></i></div>`).join('')}` });
    const stood = await call(tab, () => [...document.querySelectorAll('b')].map((b) => { const r = b.getBoundingClientRect(), u = b.parentElement.getBoundingClientRect(); return [r.height, r.top - u.top]; }));
    const moved = (c) => c.height === 'hug' && c.crossAlign !== 'start';
    ok('in Chrome, a part that fills its row\'s height up to a cap is as tall as the row or the cap, in a row that hugs as in one of stated height, and reads back a fill; where a hugging row centres it or ends it the cap holds it at the start, said',
      caps.every((c, i) => stood[i][0] === Math.min(60, c.cap) && stood[i][1] === (moved(c) ? 0 : (60 - stood[i][0]) * { start: 0, center: 0.5, end: 1 }[c.crossAlign]) && (sizeFromCss('height', c.own, c.row).value === 'fill')
        && c.unread.some((u) => /^maxHeight /.test(u)) === moved(c)), JSON.stringify(caps.map((c, i) => [c.height, c.crossAlign, c.cap, c.kind, ...stood[i], c.own, c.unread])));
  });
}
// the fields only a page shows, read whole from one component the toolkit writes: grid-gap strokes-in-layout max-width
// align-left-center-right align-justified css-color-mix shadow-on-text mixed-ranges; and a text's link, which its sheet
// says is the markup's to hold (css.mjs), so none is read here and a project's own page above reads one
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process'), { isDeepStrictEqual } = await import('node:util');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'page-fields-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', 'fonts.css'), [400, 700].map((w) => `@font-face { font-family: "Inter"; font-weight: ${w}; src: url(inter-${w}.ttf); }\n`).join(''));
    for (const weight of [400, 700]) put(path.join(repo, 'styles', `inter-${weight}.ttf`), face('Inter', { advance: 500, weight }));
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --ink-shade: #102030; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), { collections: { Ink: { modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Ink/Shade': '#102030' } } } } });
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const box = (order, more) => ({ kind: 'container', parent: 'root', order, layout: { direction: 'row' }, width: 100, height: 20, ...more });
    const text = (order, content, more) => ({ kind: 'text', parent: 'root', order, content, type: 'literal 16/24 regular Inter', typography: 'literal 16/24 regular Inter', color: '#000000', width: 200, height: 24, ...more });
    const cast = { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#ff0000' }] }, link = { type: 'URL', value: 'https://example.com/' };
    const track = { type: 'FIXED', value: 40 }, runs = [{ start: 0, end: 3, typography: 'literal 16/24 regular Inter' }, { start: 3, end: 9, typography: 'literal 16/24 bold Inter' }];
    const anatomy = { root: { kind: 'container', layout: { direction: 'column' }, width: 400 },
      cells: box(0, { layout: { direction: 'grid', grid: { rows: 1, columns: 2, rowSizes: [{ type: 'FIXED', value: 20 }], columnSizes: [track, track], rowGap: 12, columnGap: 8 } } }),
      ringed: box(1, { border: { color: '#ff0000', width: 2, inLayout: true } }),
      capped: box(2, { width: 'fill', maxWidth: 320 }),
      mixed: box(3, { background: { type: 'SOLID', color: 'Ink/Shade', opacity: 0.4 } }),
      two: box(4, { background: 'color-mix(in oklab, #ff0000 50%, #0000ff)' }),
      left: text(5, 'Left', { textAlign: 'start' }), middle: text(6, 'Middle', { textAlign: 'center' }), right: text(7, 'Right', { textAlign: 'end' }), even: text(8, 'Even', { textAlign: 'justify' }),
      points: box(12, { cursor: 'pointer' }), tall: text(13, 'Tall', { writingMode: 'vertical-rl', width: 'hug', height: 'hug' }),
      line: box(14, { width: 400 }), mark: { kind: 'graphic', parent: 'line', order: 4, icon: '#ff0000', width: 16, height: 16, flexShrink: 1 }, gives: box(0, { parent: 'line', width: 60, flexShrink: 1 }), keeps: box(1, { parent: 'line', width: 60 }), stays: box(2, { parent: 'line', width: 'fill', flexShrink: 0 }), quarter: box(3, { parent: 'line', width: '25%' }), spun: box(5, { parent: 'line', width: 20, height: 30, rotation: 90, flexShrink: 1 }), held: box(6, { parent: 'line', width: 20, height: 30, rotation: 90 }),
      cast: text(9, 'Cast', { shadow: cast }), link: text(10, 'Link', { hyperlink: link }), runs: text(11, 'One words', { styledTextSegments: runs }) };
    // (a state of its own too, so what a forced pointer leaves behind would show in a second reading)
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', axis: true, role: 'interaction', pointer: ['hover'], figma: 'State', figmaValues: ['Rest', 'Hover'] } }, anatomy, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }, { when: { state: 'hover' }, set: { 'root.background': '#dddddd' } }] });
    const kidsOf = (up) => Object.entries(anatomy).filter(([, p]) => p.parent === up).map(([id, p]) => ({ name: id[0].toUpperCase() + id.slice(1), type: p.kind === 'text' ? 'TEXT' : p.kind === 'graphic' ? 'VECTOR' : 'FRAME', w: p.width === 'fill' ? 320 : p.width, h: p.height, ...(p.kind === 'text' ? { text: p.content } : kidsOf(id).length && { children: kidsOf(id) }) }));
    put(path.join(comps, 'card', 'figma.json'), { name: 'Card', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' }, State: { type: 'VARIANT', values: ['Rest', 'Hover'], default: 'Rest' } }, key: 'k1', default: { name: 'On=False, State=Rest', type: 'COMPONENT', w: 400, h: 300, sizing: 'FIXED/HUG', children: kidsOf('root') }, variants: ['Rest', 'Hover'].flatMap((x) => ['False', 'True'].map((on) => ({ name: `On=${on}, State=${x}` }))) });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a page\'s fields in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const read = () => spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'card', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const r = read();
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'card.json'), j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {}, of = (id) => a[id] || {};
      const wrong = [['grid-gap', [((of('cells').layout || {}).grid || {}).rowGap, ((of('cells').layout || {}).grid || {}).columnGap], [12, 8]],
        ['strokes-in-layout', of('ringed').border, { color: 'rgba(255, 0, 0, 1)', width: 2, inLayout: true }],
        ['max-width', of('capped').maxWidth, 320],
        ['align-left-center-right', ['left', 'middle', 'right'].map((id) => of(id).textAlign), ['start', 'center', 'end']],
        ['align-justified', of('even').textAlign, 'justify'],
        ['css-color-mix, a token at an opacity', of('mixed').background, { type: 'SOLID', color: 'Ink/Shade', opacity: 0.4 }],
        ['css-color-mix, two colours', [typeof of('two').background, /two: background `color-mix\((in oklab, )?rgb\(255, 0, 0\).*two colours mixed/.test(JSON.stringify(j && j.notes))], ['string', true]],
        ['shadow-on-text', of('cast').shadow, { layers: [{ ...cast.layers[0], color: 'rgba(255, 0, 0, 1)' }] }],
        ['hyperlink, the markup\'s', [of('link').content, of('link').hyperlink], ['Link', undefined]],
        ['css-cursor', [of('points').cursor, of('left').cursor], ['pointer', undefined]],
        ['css-logical-direction', [of('tall').writingMode, of('left').writingMode], ['vertical-rl', undefined]],
        ['css-flex-basis-shrink', ['line/gives', 'line/keeps', 'line/stays', 'line/quarter', 'line', 'line/mark'].map((id) => of(id).flexShrink), [1, undefined, 0, undefined, undefined, 1]],
        ['css-flex-basis-shrink, a part turned a quarter', ['line/spun', 'line/held'].map((id) => [of(id).rotation, of(id).flexShrink]), [[90, 1], [90, undefined]]],
        ['a share along the flow', of('line/quarter').width, '25%'],
        ['mixed-ranges', of('runs').styledTextSegments, runs]].filter(([, got, want]) => !isDeepStrictEqual(got, want));
      // (when it was read and how long that took, `at` and `seconds`, are the run's and not the page's)
      const bytes = (x) => JSON.stringify({ ...x, at: null, seconds: null }); fs.rmSync(out, { force: true }); const twice = read();
      ok('one page read twice by the whole reader, its hover forced each time, gives the same contract and the same notes, byte for byte', !!j && ((j.contract.props.state || {}).pointer || []).join() === 'hover' && JSON.stringify(j.contract.variants).includes('221, 221, 221') && twice.status === 0 && fs.existsSync(out) && bytes(JSON.parse(fs.readFileSync(out, 'utf8'))) === bytes(j), JSON.stringify([twice.status, twice.stderr.slice(-400), j && fs.existsSync(out) && Object.entries(JSON.parse(fs.readFileSync(out, 'utf8'))).filter(([k, v]) => !['at', 'seconds'].includes(k) && JSON.stringify(v) !== JSON.stringify(j[k])).map(([k, v]) => [k, v, j[k]])]).slice(0, 1200));
      // covers from-code: grid-gap strokes-in-layout max-width align-left-center-right align-justified shadow-on-text mixed-ranges
      ok('a page\'s grid gaps, laid out stroke, maximum, alignments, mixed colours, text shadow and mixed parts read back as the contract states them', r.status === 0 && !wrong.length, JSON.stringify([r.status, wrong, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}

// a centred stroke read back as css.mjs draws one of a width not whole: an inset and an outer ring of one colour and one
// spread, the stroke twice that spread (a spinner's 1.4933 arc read 1 off a snapped outline, 2026-11-28)
{ const C = 'rgb(23, 43, 77)';
  const r = centreRing(['rgb(0, 0, 0) 0px 2px 4px 0px', `${C} 0px 0px 0px 0.74665px inset`, `${C} 0px 0px 0px 0.74665px`]);
  // covers from-code: stroke-center
  ok('an inset and an outer ring of one colour and spread are a centred stroke of twice the spread', JSON.stringify(r) === `{"colour":"${C}","width":1.4933,"used":[1,2]}`, JSON.stringify(r));
  ok('…and an inset ring alone, two spreads or two colours are none', !centreRing([`${C} 0px 0px 0px 1px inset`]) && !centreRing([`${C} 0px 0px 0px 1px inset`, `${C} 0px 0px 0px 2px`]) && !centreRing([`${C} 0px 0px 0px 1px inset`, 'rgb(0, 0, 0) 0px 0px 0px 1px']));
  ok('…and a whole inside stroke beside an effect of its colour and spread is none: that stroke and that effect', !centreRing([`${C} 0px 0px 0px 1px inset`, `${C} 0px 0px 0px 1px`]) && !centreRing([`${C} 0px 0px 0px 2px inset`, `${C} 0px 0px 0px 2px`])); }
// a value a control takes as `inherit` is read as its parent's as written, none where the parent writes none: to-code's
// box-less host passes its holder's place to its control so (a notification's close button, pinned top and end, read
// stretched on both axes off its `inset: inherit`, 2026-12-20)
{ const { authoredWidth } = await import('../parity/external.mjs');
  const sel = '[data-contract-id="close"] > :first-child';
  const cache = new Map([[sel, [[{ cssProperties: [{ name: 'position', value: 'inherit' }, { name: 'left', value: 'inherit' }, { name: 'right', value: 'inherit' }, { name: 'inline-size', value: 'inherit' }] }],
    [{ cssProperties: [{ name: 'position', value: 'absolute' }, { name: 'right', value: '0px' }] }], [{ cssProperties: [{ name: 'left', value: '9px' }] }]]]]);
  const got = await Promise.all(['position', 'left', 'right', 'inline-size'].map((p) => authoredWidth(null, sel, p, { raw: true, cache })));
  const px = await authoredWidth(null, sel, 'right', { cache });
  ok('a value taken as inherit is read as the parent\'s as written', got[0] === 'absolute' && got[2] === '0px', JSON.stringify(got));
  ok('…none where the parent writes none', got[1] === null && got[3] === null, JSON.stringify(got));
  ok('…and in px where it is a px length', px === 0, JSON.stringify(px));
}
// …by any name the parent writes it under: a holder writes its place logically (inset-inline-end), its control takes
// `inset: inherit` (right); an inherited property past a parent that writes none; the word in any case; and every reader
// of a written value follows it alike (review of 64195a16c, 2026-12-20)
{ const { authoredWidth, authoredValue, authoredSide, varChain } = await import('../parity/external.mjs');
  const L = (o) => [{ cssProperties: Object.entries(o).map(([name, value]) => ({ name, value })) }];
  const sel = '[data-contract-id="close"] > :first-child';
  const cache = new Map([[sel, [L({ right: 'inherit', top: 'INHERIT', 'margin-left': 'inherit', color: 'inherit', 'padding-left': 'Inherit', width: 'inherit', 'inline-size': 'inherit' }),
    L({ 'inset-inline-end': '0px', 'inset-block-start': '2px', 'margin-inline-start': '4px', 'padding-inline-start': '3px', 'inline-size': 'var(--w)' }), L({ color: 'red', '--w': 'inherit' }), L({ '--w': 'var(--t)' })]]]);
  const got = await Promise.all(['right', 'top', 'margin-left', 'color', 'width'].map((p) => authoredWidth(null, sel, p, { raw: true, cache })));
  const side = await authoredSide(null, sel, 'padding-left', false, cache), value = await authoredValue(null, sel, 'margin-left', cache), px = await authoredWidth(null, sel, 'right', { cache });
  const chain = varChain(cache.get(sel), 'inline-size');
  ok('an inherit is followed by the logical name the parent writes it under', got[0] === '0px' && got[1] === '2px' && got[2] === '4px', JSON.stringify(got));
  ok('…past a parent that writes none of an inherited property', got[3] === 'red', JSON.stringify(got));
  ok('…by a size\'s other name', got[4] === 'var(--w)', JSON.stringify(got));
  ok('…the word in any case', got[1] === '2px' && side === '3px', JSON.stringify([got, side]));
  ok('…by authoredSide and authoredValue alike', side === '3px' && value === '4px', JSON.stringify([side, value]));
  ok('…by authoredWidth in px', px === 0, JSON.stringify(px));
  ok('…and by varChain through a custom property set to inherit', JSON.stringify(chain) === '["--w","--t"]', JSON.stringify(chain));
}
// an ancestor's logical sides by its own direction, not the element's: a left-to-right holder's inset-inline-end is its
// right, though the control inside runs right to left; a right-to-left holder's is its left
{ const { authoredWidth, authoredSide } = await import('../parity/external.mjs');
  const L = (o) => [{ cssProperties: Object.entries(o).map(([name, value]) => ({ name, value })) }];
  const sel = '.c';
  const ltr = new Map([[sel, [L({ direction: 'rtl', right: 'inherit', left: 'inherit', 'padding-right': 'inherit' }), L({ direction: 'ltr', 'inset-inline-end': '5px', 'padding-inline-end': '6px' })]]]);
  const rtl = new Map([[sel, [L({ direction: 'ltr', right: 'inherit', left: 'inherit', 'padding-left': 'inherit' }), L({ 'inset-inline-end': '5px', 'padding-inline-end': '6px' }), L({ direction: 'rtl' })]]]);
  const a = await Promise.all(['right', 'left'].map((p) => authoredWidth(null, sel, p, { raw: true, cache: ltr })));
  const b = await Promise.all(['right', 'left'].map((p) => authoredWidth(null, sel, p, { raw: true, cache: rtl })));
  ok('an inherit of a side reads a left-to-right parent\'s inline end as its right, though the element runs right to left', JSON.stringify(a) === '["5px",null]', JSON.stringify(a));
  ok('…and a right-to-left parent\'s as its left, its direction inherited from further up', JSON.stringify(b) === '[null,"5px"]', JSON.stringify(b));
  ok('…by authoredSide alike', await authoredSide(null, sel, 'padding-right', true, ltr) === '6px' && await authoredSide(null, sel, 'padding-left', false, rtl) === '6px');
  // (a logical name inherited, too: the right-to-left element's inset-inline-end takes its left-to-right parent's, its right)
  const logical = new Map([[sel, [L({ direction: 'rtl', 'inset-inline-end': 'inherit' }), L({ direction: 'ltr', right: '7px' })]]]);
  ok('…and an inherited logical side by the parent\'s direction, not the element\'s', await authoredWidth(null, sel, 'inset-inline-end', { raw: true, cache: logical }) === '7px'); }
// the logical side's physical name by direction, through values.mjs shorthandOf's one map; any other name as it is
{ const { physicalSide, INHERITED_CSS } = await import('../parity/external.mjs');
  ok('a logical side is its physical longhand by direction', physicalSide('inset-inline-end') === 'right' && physicalSide('inset-inline-end', true) === 'left' && physicalSide('margin-block-start') === 'margin-top'
    && physicalSide('padding-inline-start', true) === 'padding-right' && physicalSide('border-inline-start-width') === 'border-left-width');
  ok('…and any other name is itself', physicalSide('border-inline-start') === 'border-inline-start' && physicalSide('width') === 'width' && physicalSide('inset-inline') === 'inset-inline');
  ok('inherited properties include pointer-events, text-orientation, border-spacing and the rest; others do not',
    ['pointer-events', 'text-orientation', 'border-spacing', 'border-collapse', 'color-scheme', 'paint-order', 'text-underline-offset', 'widows'].every((x) => INHERITED_CSS.test(x))
    && !['width', 'border-color', 'text-decoration-color', 'text-overflow', 'opacity'].some((x) => INHERITED_CSS.test(x))); }
// the props a mark says the component it marks is given (to-markup's data-with), read as that instance's, each
// variant's as its set; a mark that stayed a graphic keeps none (a search's base at Large and Expanded, 2026-12-10)
{ const { markWithRead } = await import('./from-code.mjs');
  const r = { anatomy: { root: { kind: 'container' }, base: { kind: 'instance', component: '_Base', with: { Size: 'L' }, markWith: { Size: 'L', Expanded: 'True' } }, g: { kind: 'graphic', markWith: { A: '1' } } },
    variants: [{ when: { size: 'medium' }, set: { 'base.markWith': { Size: 'M', Expanded: 'True' }, 'g.markWith': { A: '2' } } }] };
  markWithRead(r);
  ok('a mark\'s said props are its instance\'s with, a variant\'s its set of them; a graphic\'s go',
    JSON.stringify(r.anatomy.base.with) === '{"Size":"L","Expanded":"True"}' && !('markWith' in r.anatomy.base) && !('markWith' in r.anatomy.g) && !('with' in r.anatomy.g)
    && JSON.stringify(r.variants[0].set) === '{"base.with":{"Size":"M","Expanded":"True"}}', JSON.stringify(r));
  // (a variant's with an earlier step set, a wrapper's glyph, keeps it beside the props the mark says, and one setting
  // only the glyph keeps the said ones: a set replaces with whole; review of 2026-12-10)
  const w = { anatomy: { root: { kind: 'container' }, base: { kind: 'instance', component: '_W', with: { Icon: 'Info', Size: 'L' }, markWith: { Size: 'L' } } },
    variants: [{ when: { a: 1 }, set: { 'base.markWith': { Size: 'S' }, 'base.with': { Icon: 'Warning' } } }, { when: { a: 2 }, set: { 'base.markWith': null, 'base.with': { Icon: 'Error' } } }, { when: { a: 3 }, set: { 'base.with': { Icon: 'Ok' } } }] };
  markWithRead(w);
  ok('…merged under what an earlier step set there, never over it',
    JSON.stringify(w.variants.map((v) => v.set['base.with'])) === '[{"Size":"S","Icon":"Warning"},{"Icon":"Error"},{"Size":"L","Icon":"Ok"}]', JSON.stringify(w.variants));
  const z = { anatomy: { root: { kind: 'container' }, base: { kind: 'instance', component: '_W', with: { Icon: 'Info', Size: 'L' }, markWith: { Tone: 'A' } } }, variants: [{ when: { a: 1 }, set: { 'base.markWith': null } }] };
  markWithRead(z);
  ok('…and a variant whose mark says none keeps the part\'s other said props, its glyph and Size', JSON.stringify(z.variants[0].set) === '{"base.with":{"Icon":"Info","Size":"L"}}', JSON.stringify(z.variants));
  // (2026-12-15: the project's own icon drawn in place says its key too, data-key: the instance's where nothing else
  // keyed it, a variant's beside the component it swaps in; a graphic's goes)
  const k = { anatomy: { root: { kind: 'container' }, i: { kind: 'instance', component: 'Icon/x', markKey: 'kx' }, j: { kind: 'instance', component: 'Icon/y', key: 'ky', markKey: 'other' }, g: { kind: 'graphic', markKey: 'kg' } },
    variants: [{ when: { a: 1 }, set: { 'i.component': 'Icon/z', 'i.markKey': 'kz', 'g.markKey': 'kh' } }] };
  markWithRead(k);
  ok('…and the key a mark says is its instance\'s where none is, a variant\'s beside its swap; a graphic\'s goes',
    k.anatomy.i.key === 'kx' && k.anatomy.j.key === 'ky' && !JSON.stringify(k).includes('markKey') && JSON.stringify(k.variants[0].set) === '{"i.component":"Icon/z","i.key":"kz"}', JSON.stringify(k));
  // (and the marks it is drawn in place in, to-markup's data-own-icon: listed by id, from the base, a variant's add or set,
  // the field gone from every layer, so eval.mjs compares each as one mark and no drawing carries it)
  const { ownIconsRead } = await import('./from-code.mjs');
  const o = { anatomy: { root: { kind: 'container' }, i: { kind: 'instance', ownIcon: true }, g: { kind: 'graphic' } },
    variants: [{ when: { a: 1 }, add: { j: { kind: 'instance', ownIcon: true } } }, { when: { b: 1 }, set: { 'h.ownIcon': true, 'i.ownIcon': null } }] };
  ok('ownIconsRead: the marks the project\'s own icon is drawn in place in, by id, sorted; the field gone from the reading',
    JSON.stringify(ownIconsRead(o)) === '["h","i","j"]' && !JSON.stringify(o).includes('ownIcon') && ownIconsRead({ anatomy: {} }).length === 0, JSON.stringify(o)); }
// an outside stroke beside an effect, as css.mjs draws one: box-shadow's first layer, an outer ring of the stroke's
// width, beside a clear outline of that width at offset 0 (for forced colours) — read back as the stroke, never as one
// more shadow (a library's toggle item at focus read its clear outside stroke as a second ring, 2026-12-10)
{ const { outsideRing } = await import('./from-code.mjs');
  const C = 'rgb(15, 98, 254)', T = 'rgba(0, 0, 0, 0)', forced = { style: 'solid', width: '1px', colour: T, offset: '0px' };
  const r = outsideRing([`${T} 0px 0px 0px 1px`, `${C} 0px 0px 0px 2px`], forced);
  ok('an outer ring first beside a clear outline of its width at offset 0 is an outside stroke', JSON.stringify(r) === `{"colour":"${T}","width":1,"used":[0]}`, JSON.stringify(r));
  ok('…at a width not whole too, the outline snapped to whole px (review of 2026-12-10)', (outsideRing([`${T} 0px 0px 0px 1.5px`], { ...forced, width: '1px' }) || {}).width === 1.5);
  ok('…and not without that outline, at another offset or width, nor an inset or blurred first layer',
    !outsideRing([`${T} 0px 0px 0px 1px`, `${C} 0px 0px 0px 2px`], null) && !outsideRing([`${T} 0px 0px 0px 1px`], { ...forced, offset: '-1px' }) && !outsideRing([`${T} 0px 0px 0px 2px`], forced)
    && !outsideRing([`${T} 0px 0px 0px 1px inset`], forced) && !outsideRing([`${T} 0px 0px 4px 1px`], forced) && !outsideRing([`${T} 0px 0px 0px 1px`], { ...forced, colour: C })); }
// a box-shadow no style draws, read back as the layers css.mjs drew it from (2026-11-28)
{ const { cssShadows } = await import('../parity/external.mjs');
  const s = await shadowLayers(cssShadows('rgba(0, 0, 0, 0.25) 0px 1px 3px 2px inset, rgb(1, 2, 3) 0px 2.5px 6px 0px'), async (c) => (c.startsWith('rgba') ? 'Shadow/inner' : c));
  // covers from-code: drop-shadow inner-shadow shadow-spread
  ok('a box-shadow no style draws is its layers, each its type, offset, blur, spread and named colour',
    JSON.stringify(s) === JSON.stringify({ layers: [{ type: 'DROP_SHADOW', x: 0, y: 2.5, blur: 6, spread: 0, color: 'rgb(1, 2, 3)' }, { type: 'INNER_SHADOW', x: 0, y: 1, blur: 3, spread: 2, color: 'Shadow/inner' }] }), JSON.stringify(s)); }
// each layer's colour named by that layer alone: a layer carries where it stands in the computed box-shadow (`at`), so
// a ring's token beside it (the knob's focus stroke, var(--focus), white in a dark mode) never names an inner shadow
// written #ffffff (carbon slider, 2026-12-18)
{ const { cssShadows } = await import('../parity/external.mjs');
  const asked = [];
  const s = await shadowLayers(cssShadows('rgb(255, 255, 255) 0px 0px 0px 3px inset').map((l) => ({ ...l, at: 1 })), async (c, l) => { asked.push(l && l.at); return c; });
  ok('a shadow layer\'s colour is asked with the layer, where it stands among the box-shadow\'s layers',
    asked.join() === '1' && s.layers[0].color === 'rgb(255, 255, 255)' && !('at' in s.layers[0]), JSON.stringify([asked, s])); }
// …and the page keeps that place when it takes ring 0 as the border: the knob's two layers leave the inner shadow at 1 of 2
{ const { shadowDrops } = await import('./from-code.mjs');
  const knob = ['rgb(255, 255, 255) 0px 0px 0px 2px inset', 'rgb(255, 255, 255) 0px 0px 0px 3px inset'];
  const d = shadowDrops(knob, (p, i) => i === 0);
  ok('the layers left once a ring is taken as the border keep where each stood among the computed ones, and none left is null',
    JSON.stringify(d) === JSON.stringify({ shadow: knob[1], shadowAt: { at: [1], of: 2 } }) && shadowDrops(knob, () => true) === null
    && JSON.stringify(shadowDrops(['a', 'b', 'c'], (p, i) => i === 1).shadowAt) === '{"at":[0,2],"of":3}', JSON.stringify(d)); }
// …and main keeps each layer's token in its place: `at` (where a layer stands, top first) is put on the layers as
// box-shadow lists them, before shadowLayers reverses them into Figma's order, so each Figma layer asks for its own token
{ const { shadowsWithPlaces } = await import('./from-code.mjs');
  const css = 'rgb(255, 0, 0) 0px 0px 0px 2px inset, rgb(0, 0, 255) 0px 0px 0px 3px inset', tokens = ['--ring', '--inner'];
  const placed = await shadowsWithPlaces(css, { at: [0, 1], of: 2 }), s = await shadowLayers(placed, async (c, l) => tokens[l.at]);
  ok('each Figma shadow layer gets the token of its own box-shadow layer: the places attach top first, before the reverse into Figma\'s order; none known, none attached',
    placed.map((l) => l.at).join() === '0,1' && s.layers.map((l) => l.color).join() === '--inner,--ring' && s.layers.map((l) => l.spread).join() === '3,2'
    && (await shadowsWithPlaces(css, null)).every((l) => l.at == null), JSON.stringify([placed, s])); }
// a border-image as css.mjs paints a gradient stroke, read back as that gradient paint (2026-11-28)
{ const g = await borderGradient({ image: 'linear-gradient(90deg, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', w: 40, h: 20 }, async (c) => (c === 'rgb(255, 0, 0)' ? 'Brand/start' : c));
  // covers from-code: stroke-gradient bound-gradient-stop
  ok('a border-image gradient is the stroke\'s gradient paint, each stop named', g && g.type === 'GRADIENT_LINEAR' && g.stops[0].color === 'Brand/start' && g.stops[1].color === 'rgb(0, 0, 255)' && (await borderGradient({ image: 'url(x.png)', w: 1, h: 1 }, async (c) => c)) === null, JSON.stringify(g)); }
// box-shadow's top-first list read back in Figma's order, bottom first; a style matched the same way round (2026-11-28)
{ const { cssShadows, shadowKey } = await import('../parity/external.mjs');
  const css = 'rgb(0, 0, 255) 0px 2px 0px 2px, rgb(255, 0, 0) 0px 2px 0px 2px';
  const s = await shadowLayers(cssShadows(css), async (c) => c);
  const style = { name: 'Stack', layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(255 0 0)' }, { type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(0 0 255)' }] };
  // covers from-code: shadow-multiple
  ok('overlapping box-shadows read back bottom first, as Figma lists them, and match the style that stacks them so',
    s.layers[0].color === 'rgb(255, 0, 0)' && s.layers[1].color === 'rgb(0, 0, 255)' && wholeShadowStyle(cssShadows(css), style, [style], shadowKey) === style
    && wholeShadowStyle(cssShadows('rgb(255, 0, 0) 0px 2px 0px 2px, rgb(0, 0, 255) 0px 2px 0px 2px'), style, [style], shadowKey) !== style, JSON.stringify(s)); }
// a line's square cap read back as css.mjs draws it: its edge's box shadowed half the edge's width along the line each
// way in the edge's colour (a caret 16 tall inked 17, 2026-11-28); a lone shadow, one across the line, another colour's
// or an inset one is no cap
{ const C = 'rgb(103, 80, 164)';
  const v = lineCap([0, 0, 0, 1], C, [`${C} 0px -0.5px 0px 0px`, ` ${C} 0px 0.5px 0px 0px`]);
  const h = lineCap([2, 0, 0, 0], C, ['rgb(0, 0, 0) 0px 2px 4px 0px', `${C} -1px 0px 0px 0px`, `${C} 1px 0px 0px 0px`]);
  ok('a line\'s edge shadowed half its width along it each way is its square cap, those layers taken', JSON.stringify(v) === '{"cap":"square","used":[0,1]}' && JSON.stringify(h) === '{"cap":"square","used":[1,2]}', JSON.stringify([v, h]));
  ok('…and one shadow, one across the line, another colour or an inset pair is none', !lineCap([0, 0, 0, 1], C, [`${C} 0px -0.5px 0px 0px`])
    && !lineCap([0, 0, 0, 1], C, [`${C} -0.5px 0px 0px 0px`, `${C} 0.5px 0px 0px 0px`]) && !lineCap([0, 0, 0, 1], C, ['rgb(1, 2, 3) 0px -0.5px 0px 0px', 'rgb(1, 2, 3) 0px 0.5px 0px 0px'])
    && !lineCap([0, 0, 0, 1], C, [`${C} 0px -0.5px 0px 0px inset`, `${C} 0px 0.5px 0px 0px inset`]) && !lineCap([1, 0, 0, 1], C, [`${C} 0px -0.5px 0px 0px`, `${C} 0px 0.5px 0px 0px`]));
  const kept = lineEdge({ kind: 'graphic', width: 0, height: 16, border: { color: 'c', width: [0, 0, 0, 1], cap: 'square' } }, [0, 0, 0, 1], [0, 0, 0, 1]);
  ok('…and a line keeps the cap read', JSON.stringify(kept.border) === '{"color":"c","width":1,"cap":"square"}', JSON.stringify(kept.border)); }
// a line's stroke is its one leading edge, and its size across that edge 0 even where the box counts the edge in (a
// line scaled with its parent, sized 0%, read off a box one edge tall)
{ const scaled = lineEdge({ kind: 'graphic', width: 80, height: 1, border: { color: 'c', width: [1, 0, 0, 0], dash: 'dashed' } }, [1, 0, 0, 0], [1, 0, 0, 0]);
  ok('a line read off a box its edge makes tall is no tall: its stroke the edge, its height 0', scaled.height === 0 && scaled.width === 80 && JSON.stringify(scaled.border) === JSON.stringify({ color: 'c', width: 1, dash: 'dashed' }));
  const box = lineEdge({ kind: 'graphic', width: 80, height: 3, border: { color: 'c', width: [1, 0, 0, 0] } }, [1, 0, 0, 0], [1, 0, 0, 0]);
  ok('a box taller than its one edge is no line: its height and stroke stay as read', box.height === 3 && Array.isArray(box.border.width));
  const upright = lineEdge({ kind: 'graphic', width: 1, height: 80, border: { color: 'c', width: [0, 0, 0, 1] } }, [0, 0, 0, 1], [0, 0, 0, 1]);
  ok('…and an upright line read off a box its left edge makes wide is no wide: its stroke the edge, its width 0', upright.width === 0 && upright.height === 80 && upright.border.width === 1); }
// a placed icon's colour the code only inherits (currentColor, no rule of the sheet's) is dropped unless the design sets
// one for it: a library's EpicObject places Epic, an icon the library holds no contract for, whose glyph inside is purple
// in its own drawing; that is Epic's own, not this design's, so the inherited black is no override to compare
{ const epic = { anatomy: { root: { kind: 'container' }, sVG: { kind: 'container', parent: 'root' }, 'sVG/icon': { kind: 'instance', parent: 'sVG', component: 'Epic', key: 'k1' },
    'sVG/icon/icon': { kind: 'container', parent: 'sVG/icon' }, 'sVG/icon/icon/glyph': { kind: 'graphic', parent: 'sVG/icon/icon', background: 'color/icon/accent/purple' } }, variants: [] };
  const held = byComponentName([{ component: 'Epic', figma: { key: 'k1' }, anatomy: { root: { kind: 'container' } } }]);
  ok('a colour inside an icon the library holds no contract for is its own: the design sets none for the placed icon',
    designSetsColour(epic, 'sVG/icon', byComponentName([])) === false);
  ok('inside an icon the library holds, a colour the snapshot kept is the design\'s override; on the instance, or set by a variant, always the design\'s',
    designSetsColour(epic, 'sVG/icon', held) === true
    && designSetsColour({ ...epic, anatomy: { ...epic.anatomy, 'sVG/icon': { ...epic.anatomy['sVG/icon'], background: 'color/icon/x' } } }, 'sVG/icon', byComponentName([])) === true
    && designSetsColour({ anatomy: { i: { kind: 'instance', component: 'Epic' } }, variants: [{ when: {}, set: { 'i.background': 'c' } }] }, 'i', byComponentName([])) === true
    && designSetsColour({ anatomy: { i: { kind: 'instance', component: 'Epic' } }, variants: [] }, 'i', held) === false);
  // at one combination: a placed icon the library holds no contract for, listed with no colour of its own there (a status
  // icon swapped in at a contrast its notification leaves it its own colour), is unstated there; coloured on it or on its
  // lone glyph, held, or not listed, it is not
  { const { unstatedHere } = await import('./from-code.mjs'), none = byComponentName([]);
    const at = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Alert--solid' } };
    ok('a placed icon of another library listed with no colour at a combination is unstated there; coloured, held or unlisted, it is not',
      unstatedHere(at, 'i', none) === true && unstatedHere({ ...at, 'i/vector': { kind: 'graphic', parent: 'i', background: 'Tone/alert' } }, 'i', none) === false
      && unstatedHere({ ...at, i: { ...at.i, background: 'c' } }, 'i', none) === false && unstatedHere(at, 'i', byComponentName([{ component: 'Alert--solid', anatomy: { root: { kind: 'container' } } }])) === false
      && unstatedHere(at, 'gone', none) === false); }
  // the walk's own decisions, each the function it calls: a box inside a placed component painted clear is marked; the
  // colour around a placed icon is kept unless the design leaves the icon its own there and the code sets none; a fill
  // reads as currentColor only where the design names it so and the page paints it the colour the box inherits
  { const { paintedClear, iconHere, keywordFill, markInherits, setsColour, markDesignFill } = await import('./from-code.mjs'), { saysCurrentColor } = await import('../parity/external.mjs'), clear = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
    const cs = (bg, img = 'none') => ({ backgroundColor: bg, backgroundImage: img });
    ok('the walk marks a box inside a placed component painted clear; outside one, painted, layered or a text, it does not',
      paintedClear('it', 'container', false, undefined, cs('rgba(0, 0, 0, 0)'), clear) && paintedClear('it', 'graphic', true, undefined, cs('rgba(0, 0, 0, 0)'), clear)
      && !paintedClear(false, 'container', false, undefined, cs('rgba(0, 0, 0, 0)'), clear) && !paintedClear('it', 'container', false, undefined, cs('rgb(1, 2, 3)'), clear)
      && !paintedClear('it', 'container', false, undefined, cs('rgba(0, 0, 0, 0)', 'linear-gradient(red, blue)'), clear) && !paintedClear('it', 'graphic', false, undefined, cs('rgba(0, 0, 0, 0)'), clear) && !paintedClear('it', 'text', false, undefined, cs('rgba(0, 0, 0, 0)'), clear));
    const here = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Alert--solid' } }, none = byComponentName([]);
    ok('the colour around a placed icon is kept where the code sets one or the design states one there; dropped where neither does',
      iconHere(true, here, 'i', none) && !iconHere(false, here, 'i', none) && iconHere(false, { ...here, 'i/v': { kind: 'graphic', parent: 'i', background: 'Tone/alert' } }, 'i', none) && iconHere(false, null, 'i', none));
    ok('the colour around a placed icon that only the rule keyed to its mark sets is no override, even where the design states one; the component\'s own rule, or no rule, keeps the old answer',
      !iconHere(false, { ...here, 'i/v': { kind: 'graphic', parent: 'i', background: 'Tone/alert' } }, 'i', none, { color: true }) && !iconHere(false, null, 'i', none, { fill: true })
      && iconHere(true, here, 'i', none, { color: true }) && iconHere(false, { ...here, 'i/v': { kind: 'graphic', parent: 'i', background: 'Tone/alert' } }, 'i', none, {}));
    // (review of 993cf8cd3, toolkit-standard §D 15: the keyword is the code's statement, read whatever the design names
    // there, never turned into a token by the colour it measures)
    // covers from-code: css-currentcolor
    ok('a fill the code writes as currentColor reads the keyword where the page paints the colour the box inherits, whatever the design names; else the colour measured',
      keywordFill('rgb(12, 102, 228)', 'rgb(12, 102, 228)', true) && !keywordFill('rgb(12, 102, 228)', 'rgb(0, 0, 0)', true)
      && !keywordFill('rgb(12, 102, 228)', 'rgb(12, 102, 228)', false) && !keywordFill('rgb(12, 102, 228)', null, true));
    // (review of c9d58bf18: a fill the code writes as a token whose colour happens to be the box's own is that token, never
    // currentColor: the keyword only where the code's fill, followed up its var chain, says it)
    const D = (name, value) => ({ cssProperties: [{ name, value }] });
    ok('a fill whose var chain ends in a token reads that token though it paints the colour the box inherits; one ending in currentColor reads the keyword',
      !keywordFill('rgb(12, 102, 228)', 'rgb(12, 102, 228)', saysCurrentColor([[D('background-color', 'var(--bg)')], [D('--bg', 'var(--color-brand)')], [D('--color-brand', '#0c66e4')]], 'background-color'))
      && keywordFill('rgb(12, 102, 228)', 'rgb(12, 102, 228)', saysCurrentColor([[D('background-color', 'var(--bg)')], [D('--bg', 'currentColor')]], 'background-color')));
    // (and the chain itself: a hook set to currentColor, forwarded through a wrapper's var, says the keyword; a token on the
    // wrapper's or placer's color, a colour written raw, or none declared anywhere, does not; an unset var falls to its
    // fallback; inherit passes to the next level up)
    ok('a fill followed up its var chain says currentColor only where the code writes the keyword, never a token set above',
      saysCurrentColor([[D('fill', 'var(--glyph)')], [D('--glyph', 'var(--hook)')], [D('--hook', 'currentColor')]], 'fill')
      && saysCurrentColor([[], [D('fill', 'currentColor')]], 'fill') && !saysCurrentColor([[D('fill', 'inherit')], [D('fill', 'var(--ds-icon)')], [D('--ds-icon', '#44546f')]], 'fill')
      && !saysCurrentColor([[], []], 'fill') && !saysCurrentColor([[D('background-color', '#fff')]], 'background-color')
      && !saysCurrentColor([[], [D('background-color', 'currentColor')]], 'background-color'));
    // (review of 993cf8cd3: on color the keyword is inherit itself, however reached, a var()'s fallback included (CSS
    // Color 4 §6.4): the walk goes on to the parent, so a token on the placer is that token, never the keyword)
    ok('on color the keyword, written or reached through a var fallback, hands on to the parent: a token there is no keyword',
      !saysCurrentColor([[D('color', 'var(--x, currentColor)')], [D('color', 'var(--ds-icon)')], [D('--ds-icon', '#44546f')]], 'color')
      && !saysCurrentColor([[D('color', 'var(--glyph)')], [D('--glyph', 'currentColor'), D('color', 'var(--ds-text)')]], 'color')
      && !saysCurrentColor([[D('color', 'currentColor')], [D('color', 'inherit')], []], 'color'));
    // (a mark drawn as a box, its glyph painted in its own color, whose own color is the keyword (to-markup's markSays,
    // style="color: currentColor") paints in the colour around it, a token on its placer whatever: the code's own statement;
    // an svg mark's paint is its fill, and a mark naming a token or declaring none says no keyword: paintsCurrentColor)
    { const { paintsCurrentColor } = await import('../parity/external.mjs');
      ok('a box mark whose own color is currentColor, reached through a var too, paints the keyword; an svg, a token or none does not',
        paintsCurrentColor([[D('color', 'currentColor')], [D('color', 'var(--ds-icon)')], [D('--ds-icon', '#44546f')]], true)
        && paintsCurrentColor([[D('color', 'var(--glyph)')], [D('--glyph', 'currentColor'), D('color', 'var(--ds-icon)')]], true)
        && !paintsCurrentColor([[D('color', 'currentColor')], [D('color', 'var(--ds-icon)')]], false)
        && !paintsCurrentColor([[D('color', 'var(--ds-icon)')], [D('--ds-icon', '#44546f')]], true)
        && !paintsCurrentColor([[], [D('color', 'currentColor')]], true)
        && paintsCurrentColor([[D('fill', 'currentColor')]], false));
      // (review of 375b054d4: a box mark's paint is its own background, never a fill an ancestor sets; its own color says
      // the keyword only where its background does not name a token)
      ok('a box mark painted a token on its background says no keyword, whatever fill an ancestor or its own color says',
        !paintsCurrentColor([[D('background-color', 'var(--ds-icon)')], [D('fill', 'currentColor'), D('--ds-icon', '#44546f')]], true)
        && !paintsCurrentColor([[D('background-color', 'var(--ds-icon)'), D('color', 'currentColor')], [D('--ds-icon', '#44546f')]], true)
        && !paintsCurrentColor([[D('background-color', 'currentColor'), D('color', 'var(--ds-icon)')], [D('--ds-icon', '#44546f')]], true));
      // (a box that wraps an svg, glyphBox's span around its inlined glyph, is painted by that svg's fill, never read as a
      // masked box: paintsAsBox decides by what paints, not the tag)
      const { paintsAsBox } = await import('./from-code.mjs');
      ok('a span wrapping an svg, painted fill: currentColor with no background or color of its own, paints the keyword',
        paintsCurrentColor([[D('fill', 'currentColor')]], paintsAsBox(true, true)) === true
        && paintsAsBox(true, false) === true && paintsAsBox(false, false) === false); }
    // (and a custom property set to inherit, unset or revert takes its parent's: the chain goes on there)
    ok('a var set to inherit on the element is followed to the parent\'s value',
      saysCurrentColor([[D('background-color', 'var(--bg)'), D('--bg', 'inherit')], [D('--bg', 'currentColor')]], 'background')
      && !saysCurrentColor([[D('background-color', 'var(--bg)'), D('--bg', 'unset')], [D('--bg', '#0c66e4')]], 'background'));
    // (review of 993cf8cd3: background-color and the background shorthand set one value; only the one the cascade lets
    // win is walked, a longhand Chrome lists empty beside a var() shorthand being that shorthand's piece)
    const DS = (...ps) => ({ cssProperties: ps.map(([name, value]) => ({ name, value })) });
    ok('of background-color and background, only the winning declaration says the keyword',
      !saysCurrentColor([[DS(['background-color', 'currentColor'], ['background', 'var(--t)'])], [D('--t', '#fff')]], 'background')
      && saysCurrentColor([[DS(['background', 'var(--t)'], ['background-color', 'currentColor'])], [D('--t', '#fff')]], 'background')
      && saysCurrentColor([[DS(['background', 'var(--h)'], ['background-color', ''])], [D('--h', 'currentColor')]], 'background')
      && !saysCurrentColor([[DS(['background-color', 'currentColor']), DS(['background', '#fff'])]], 'background'));
    ok('a mark\'s authored color: initial is a colour of its own (CanvasText); currentColor, inherit, unset, revert and none hand it on',
      setsColour('initial') && setsColour('var(--c)') && !['currentColor', 'inherit', 'unset', 'revert', 'none', 'transparent', null].some(setsColour));
    // (a held icon drawn as a mark whose one glyph the design paints currentColor, the code setting no colour on the mark of
    // its own (it takes the colour around it): currentColor, never the token the inherited colour resolves to; a glyph
    // the design binds to a token, or a mark the code colours itself, keeps the token read)
    const cur = { ...here, 'i/f': { kind: 'container', parent: 'i' }, 'i/f/g': { kind: 'graphic', parent: 'i/f', background: 'currentColor' } };
    ok('a mark the code leaves the colour around, whose one glyph the design paints currentColor, reads currentColor; a token glyph, a colour of its own or no design keeps the token',
      markInherits(true, false, cur, 'i', true) && !markInherits(true, true, cur, 'i', true) && !markInherits(true, false, { ...cur, 'i/f/g': { ...cur['i/f/g'], background: 'Color/icon' } }, 'i', true) && !markInherits(true, false, null, 'i', true)
      && !markInherits(true, false, { ...cur, 'i/f/h': { kind: 'graphic', parent: 'i/f', background: 'Color/icon' } }, 'i', true));
    // (review of c9d58bf18: where the inherited colour comes from is checked, a token on the wrapper's or placer's color
    // stays that token; a plain svg glyph that is no mark keeps its read; an instance the design binds a token of its own
    // keeps it too)
    ok('a mark whose colour, followed up its var chain, is a token set above, a part that is no mark, or an instance the design binds a token keeps the token',
      !markInherits(true, false, cur, 'i', false) && !markInherits(false, false, cur, 'i', true)
      && !markInherits(true, false, { ...cur, i: { ...cur.i, background: 'Color/icon' } }, 'i', true) && markInherits(true, false, { ...cur, i: { ...cur.i, background: 'currentColor' } }, 'i', true));
    ok('markInherits: a mark the code paints with the keyword is no match for a design bound to the library\'s own variable of that name (report 205c4d61)',
      markInherits(true, false, cur, 'i', true, null) && !markInherits(true, false, cur, 'i', true, 'currentColor'));
    // (the real page: a swapped icon drawn as a masked box, its colour on the box's background through the hooks, the
    // design's currentColor on the one glyph under it: the fill the box is compared with is that glyph's, for a mark only)
    ok('a mark\'s design fill is its own, else the one its glyphs share; a part that is no mark, or a mark over graphics of different fills, has none',
      markDesignFill(true, cur, 'i') === 'currentColor' && markDesignFill(false, cur, 'i') === undefined
      && markDesignFill(true, { ...cur, 'i/f/h': { kind: 'graphic', parent: 'i/f', background: 'Color/icon' } }, 'i') === undefined
      && markDesignFill(true, { ...cur, 'i/f/h': { kind: 'graphic', parent: 'i/f', background: 'currentColor' } }, 'i') === 'currentColor'
      && markDesignFill(false, { ...cur, i: { ...cur.i, background: 'Tone/x' } }, 'i') === 'Tone/x' && markDesignFill(true, null, 'i') === undefined); }
  // a foreign icon's lone glyph straight under it: roundTrip compares its colour as the instance's (to-figma glyph), so
  // a colour there, or a variant's set of it (an error state's red), is the design's (review of the first cut)
  const lone = { anatomy: { icon: { kind: 'instance', component: 'Icons/x' }, 'icon/icon': { kind: 'graphic', parent: 'icon', background: 'C/medium' } }, variants: [{ when: { error: true }, set: { 'icon/icon.background': 'C/red' } }] };
  ok('a foreign icon\'s lone glyph straight under it keeps its colour, and a variant\'s set of it, as the design\'s',
    designSetsColour(lone, 'icon', byComponentName([])) === true
    && designSetsColour({ anatomy: { ...lone.anatomy, 'icon/icon': { kind: 'graphic', parent: 'icon' } }, variants: lone.variants }, 'icon', byComponentName([])) === true
    && designSetsColour({ anatomy: { ...lone.anatomy, 'icon/icon': { ...lone.anatomy['icon/icon'], width: 12 } }, variants: [] }, 'icon', byComponentName([])) === false);
  // 2026-11-23 (review): a glyph painted with a colour style is still a lone glyph (rules.mjs GLYPH_WORDS, one source)
  ok('…and one painted with a colour style, as to-figma folds it', designSetsColour({ anatomy: { ...lone.anatomy, 'icon/icon': { ...lone.anatomy['icon/icon'], fillStyle: 'Sys/medium' } }, variants: [] }, 'icon', byComponentName([])) === true); }

const table = [['Color/Background/Neutral/secondary', '#eeeeee'], ['Color/Background/Neutral/secondary-translucent', 'rgb(22 22 22 / 0.073)'],
  ['Color/Icon/Feedback/Danger/primary', '#5e0007'], ['Color/Icon/Supportive/Red/primary', '#5e0007'], ['Color/Text/Feedback/Danger/primary', '#5e0007'],
  ['Spacing/8', 8], ['Corner radius/8', 8], ['Stroke/1', 1]];
// the groups a library's own contracts use for each field (no token path is assumed: these are the library's)
const offered = offerFor([{ anatomy: { box: { kind: 'container', background: 'Color/Background/Neutral/secondary', radius: 'Corner radius/8', layout: { gap: 'Spacing/8' }, border: { color: 'Color/Stroke/x', width: 'Stroke/1' } },
  label: { kind: 'text', color: 'Color/Text/Feedback/Danger/primary' }, glyph: { kind: 'graphic', background: 'Color/Icon/Feedback/Danger/primary' } } }]);
// covers from-code: var-color var-float
ok('a value takes the token its field offers that holds it: a background among the library\'s backgrounds, a gap among its spacings, never a radius of the same number',
  designTokenFor('background', 'rgb(238, 238, 238)', table, null, null, offered).token === 'Color/Background/Neutral/secondary'
  && designTokenFor('space', 8, table, null, null, offered).token === 'Spacing/8' && designTokenFor('radius', 8, table, null, null, offered).token === 'Corner radius/8'
  && designTokenFor('text', '#5e0007', table, null, null, offered).token === 'Color/Text/Feedback/Danger/primary' && designTokenFor('space', 7, table, null, null, offered).value === 7);
// 2026-12-03: a stroke drawn as an inset shadow takes its token from the shadow alone, never from a border that draws
// nothing (a disabled row's native <button>, its reset's border colour a text token of the stroke's value in another mode)
{ const { strokeProps } = await import('./from-code.mjs');
  ok('a stroke\'s token is asked of the properties that draw it: a CSS border\'s own, else the inset shadow\'s alone',
    JSON.stringify(strokeProps({ color: 'x', width: [0, 0, 0, 3], sides: {} }, 'colour')) === '["box-shadow:colour"]'
    && JSON.stringify(strokeProps({ color: 'x', width: 3, align: 'outside' }, 'width')) === '["box-shadow:width-out"]'
    && strokeProps({ color: 'x', width: 1, inLayout: true }, 'colour')[0] === 'border-top-color' && strokeProps({ color: 'x', width: 1, inLayout: true }, 'colour').at(-1) === 'box-shadow:colour'
    // (a stroke on its start or end side alone is written there as css.mjs writes it, border-inline-start or -end: its colour read there)
    && ['border-inline-start', 'border-inline-end'].every((p) => strokeProps({ color: 'x', width: [0, 1, 0, 1], inLayout: true }, 'colour').includes(p))
    && JSON.stringify(strokeProps({ color: 'x', width: [0, 1, 0, 0], inLayout: true }, 'width', 'right')) === '["border-right-width","box-shadow:width"]'); }
{ const gap = [['Link/gap', 4.800000190734863, null, 'Link', [4.199999809265137, 4.800000190734863]], ['Link/gapWide', 4.809999942779541, null, 'Link']];
  const both = [cssName('Link', 'Link/gapWide'), cssName('Link', 'Link/gap')];
  // covers from-code: var-float
  ok('the token the code wrote holds the value read to two decimals: Figma\'s 4.800000190734863 is the 4.8 read back, 4.9 is not; of two the code wrote, 4.8 is the one that holds it, never the 4.81 beside it',
    designTokenFor('space', 4.8, gap, null, null, null, [cssName('Link', 'Link/gap')]).token === 'Link/gap'
    && designTokenFor('space', 4.9, gap, null, null, () => null, [cssName('Link', 'Link/gap')]).token === undefined
    && designTokenFor('space', 4.8, gap, null, null, null, both).token === 'Link/gap' && designTokenFor('space', 4.81, gap, null, null, null, both).token === 'Link/gapWide'); }
ok('the token the code wrote wins over the field\'s guess, where it holds the value: a dot painted with an icon token is not given the palette colour the background field offers',
  (() => { const t = [['Palette/Red/10', '#c00', ['ALL_SCOPES'], 'Primitives'], ['Colour/Icon/Feedback/Danger/strong', '#c00', ['SHAPE_FILL'], 'Semantic']];
    const off = offerFor([['Palette/Red/10', '#c00', ['FRAME_FILL']]]);
    return designTokenFor('background', '#c00', t, null, null, null, ['--colour-icon-feedback-danger-strong']).token === 'Colour/Icon/Feedback/Danger/strong'
      && designTokenFor('background', '#c00', t, null, null, null, ['--some-other-thing']).tie.length === 2
      && designTokenFor('background', '#0c0', t, null, null, null, ['--colour-icon-feedback-danger-strong']).token === undefined; })());
// 2026-11-28: two libraries' collections holding one name at other values are written with their collection (the token
// build's sharedNames, from a real build of this snapshot): the property the sheet writes for each names the token, at the
// value of the collection it was written from, and not at the other's
{ const t = { collections: {
    Theme: { remote: true, modes: ['Light'], values: { Light: { 'border/default': 'rgb(11 18 40 / 0.14)' } }, alias: {} },
    Legacy: { remote: true, modes: ['Light'], values: { Light: { 'border/default': 'rgb(9 30 66 / 0.14)' } }, alias: {} } } };
  const { mkdtempSync } = await import('node:fs'), { join } = await import('node:path'), { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'reader-kept-'));
  writeDtcg(t, dir);
  const { kept } = sharedNames(discover(dir)), prop = (c) => tokenProperty('border/default', c, kept, slugsOf(t)).css, tt = tokenTable(t, 'Light');
  ok('a property the build writes with its collection reads back as its token, at its own collection\'s value',
    prop('Theme') === '--theme-border-default' && designTokenFor('stroke', 'rgba(11, 18, 40, 0.14)', tt, null, null, null, [prop('Theme')]).token === 'border/default'
    && designTokenFor('stroke', 'rgba(9, 30, 66, 0.14)', tt, null, null, null, [prop('Legacy')]).token === 'border/default'
    && designTokenFor('stroke', 'rgba(11, 18, 14, 0.14)', tt, null, null, () => null, [prop('Theme')]).token === undefined);
  // (and the reading says which collection it read the token from, as the walk records a binding's `collections`: the
  // collection whose property the code wrote; none where the build writes the name once, or the var names neither)
  const keyed = tokenTable({ collections: { Theme: { ...t.collections.Theme }, Legacy: { ...t.collections.Legacy } } }, 'Light');
  ok('…and it reads back the collection it was written from, as the walk records it; a name the build writes once says none',
    heldBy('border/default', [prop('Legacy')], tt, kept, slugsOf(t)) === 'Legacy' && heldBy('border/default', [prop('Theme')], keyed, kept, slugsOf(t)) === 'Theme'
    && heldBy('border/default', ['--border-default'], tt, kept, slugsOf(t)) === null && heldBy('border/default', [prop('Theme')], tt, new Set(), slugsOf(t)) === null
    && keyed.every((r) => typeof r[3] === 'string'));
  // (end to end, as the reading runs it: tok's record for a part's field, `<id>.<field>`, given to the part, then held to
  // its component as derive holds the design, under the library's build that the mains carry: the override kept)
  { const fs = await import('node:fs'), src = sourceOf('from-code.mjs');
    const { ownStyling, byComponentName, writtenOf } = createRequire(import.meta.url)('./derive.cjs');
    const main = { component: 'Dialog', anatomy: { root: { kind: 'container', background: 'border/default', collections: { 'border/default': 'Theme' } } }, variants: [], props: {} };
    const read = (heldAt, written) => { const x = heldOn('dlg', { kind: 'instance', component: 'Dialog', background: 'border/default' }, heldAt); return ownStyling({ dlg: x }, byComponentName([main], { written })).dlg; };
    const rec = heldRead('dlg.background', 'border/default', [prop('Legacy')], tt, kept, slugsOf(t)), build = writtenOf([...kept]);
    ok('a reading gives a part the collection its token was read from, and holds it to its component under the library\'s build: another collection\'s fill is kept, as derive keeps it',
      read([rec], build).background === 'border/default' && read([rec], build).collections['border/default'] === 'Legacy'
      && read([heldRead('dlg.background', 'border/default', [prop('Theme')], tt, kept, slugsOf(t))], build).background === undefined
      && read([rec], null).background === undefined);
    ok('…recorded by the part\'s field it was read for, never the selector the css was read at',
      read([['[data-contract-id="dlg"]', 'border/default', 'Legacy']], build).collections === undefined
      && /const field = at;/.test(src) && /heldRead\(field, said,/.test(src)); } }
ok('a placed component\'s arg is read under the attribute markup spells it (isChecked as is-checked or data-is-checked)',
  axisValueOf({ False: {}, True: { isChecked: true } }, { 'is-checked': 'true' }) === 'True' && axisValueOf({ False: {}, True: { isChecked: true } }, { 'data-is-checked': 'false' }) === 'False');
// covers from-code: var-modes
ok('the token the code wrote holds its value in any of its modes: a contextual field token drawn on a layer, not the base mode, is still the one written',
  (() => { const t = tokenTable({ collections: { Layer: { name: 'Layer', modes: ['Background', 'Layer 01'], values: { Background: { 'field (contextual)': '#f4f4f4' }, 'Layer 01': { 'field (contextual)': '#ffffff' } } },
    Base: { name: 'Base', modes: ['Value'], values: { Value: { 'Default/Neutral/White': '#ffffff' } } } } }, 'Background');
    return designTokenFor('background', '#ffffff', t, null, null, null, ['--field-contextual']).token === 'field (contextual)'; })());
// covers from-code: var-modes
ok('a collection lists a name it holds only in a mode other than the one read, with no value at that mode and its values in every mode',
  (() => { const t = tokenTable({ collections: { Space: { name: 'Space', modes: ['Value', 'Copy'], defaultMode: 'Value', values: { Value: { 'Gap 1': 2 }, Copy: { 'Gap 1': 2, 'Copied gap': 2 } } } } }, 'Value');
    const r = t.find((x) => x[0] === 'Copied gap'); return t.length === 2 && t[0][0] === 'Gap 1' && !!r && r[1] === undefined && r[4].length === 1 && r[4][0] === 2; })());
// (review: tokenTable's rows with no value at the read mode change no colour a style layer is held to: shadeIn gives such a
// row's values in the modes it has, as for a valued row, never an undefined, and a layer bound to no row keeps its own)
{ const { shadeIn } = await import('./from-code.mjs');
  const table = [['Ink', '#111111', null, 'Palette', ['#111111', '#eeeeee']], ['Copy ink', undefined, null, 'Remote', ['#111111']]];
  const l = (name) => ({ color: '#111111', ...(name && { bound: { color: { name } } }) });
  ok('shadeIn: a valued row its every mode, an unvalued one the modes it has, no undefined; bound to no row or none, its own',
    JSON.stringify(shadeIn(table, l('Ink'))) === '["#111111","#111111","#eeeeee"]' && JSON.stringify(shadeIn(table, l('Copy ink'))) === '["#111111","#111111"]'
    && JSON.stringify(shadeIn(table, l('Gone'))) === '["#111111"]' && JSON.stringify(shadeIn(table, l(null))) === '["#111111"]'); }
// 2026-12-11 (no guesses): a property that merely ends in a token's words is a name the code chose, never that token's;
// only the build's own property names it, and the value is kept for the compare to hold to the design's token by value
ok('a property that ends in two tokens\' words names neither; only a token\'s own property, exactly, names it',
  namedBy('background', '#fff', [['Primary', '#fff', null, 'A'], ['Colour/Background/Primary', '#fff', null, 'B']], ['--ds-colour-background-primary']) === null
  && namedBy('background', '#fff', [['Primary', '#fff', null, 'A'], ['Colour/Background/Primary', '#fff', null, 'B']], ['--colour-background-primary']) === 'Colour/Background/Primary'
  && namedBy('background', 'rgb(255, 255, 255)', [['Colour/Background/Primary', '#000', null, 'B']], ['--colour-background-primary']) === null);
// 2026-12-21: another library's copy under a name of its own, equal in every mode, is left out by the build and written as
// its holder's property; that property names both, and the design's own name at the part is the one read, never another
// token of the same value
{
  const slugs = { Base: 'base', 'Copy (remote)': 'copy-remote', 'Copy (remote)\0⚠️ Space/1': { slug: 'base', name: 'Space/1' } };
  const t = [['Space/1', 2, null, 'Base'], ['Space/2', 2, null, 'Base'], ['⚠️ Space/1', 2, null, 'Copy (remote)']];
  const at = (m) => namedBy('space', 2, t, ['--space-1'], { slugs }, m);
  ok('a var two names share is read as the one the design binds at the part (in the collection it records), else the first',
    at(designedNames({ kind: 'container', layout: { gap: '⚠️ Space/1' }, collections: { '⚠️ Space/1': 'Copy (remote)' } }, 'gap')) === '⚠️ Space/1'
    && at(designedNames({ kind: 'container', layout: { gap: '⚠️ Space/1' } }, 'gap')) === '⚠️ Space/1'
    && at(designedNames({ kind: 'container', layout: { gap: '⚠️ Space/1' }, collections: { '⚠️ Space/1': 'Elsewhere' } }, 'gap')) === 'Space/1'
    && at(designedNames({ kind: 'container', layout: { gap: 'Space/2' } }, 'gap')) === 'Space/1' && at(null) === 'Space/1'
    && namedBy('space', 2, t, ['--space-2'], { slugs }, designedNames({ kind: 'container', layout: { gap: '⚠️ Space/1' } }, 'gap')) === 'Space/2');
  // (review: only the field's own binding chooses, never a name the part binds at another field)
  const both = { kind: 'container', layout: { gap: 'Space/1', padding: { top: '⚠️ Space/1', end: '⚠️ Space/1', bottom: '⚠️ Space/1', start: '⚠️ Space/1' } } };
  ok('…by the field read alone: a gap bound to Space/1 reads Space/1, the padding beside it bound to the copy reads the copy',
    at(designedNames(both, 'gap')) === 'Space/1' && at(designedNames(both, 'padding')) === '⚠️ Space/1');
  // (review: only the pair the build writes as one, linked by slugs or equal in every mode; two unrelated tokens one var
  // names, equal in one mode alone, are two, the first taken)
  const apart = [['Space/1', 2, null, 'Base', [2, 4]], ['Space 1', 2, null, 'Other', [2, 6]]], alike = [['Space/1', 2, null, 'Base', [2, 2]], ['Space 1', 2, null, 'Other', [2]]];
  const gapAt = designedNames({ kind: 'container', layout: { gap: 'Space 1' } }, 'gap');
  ok('…two unrelated tokens equal in one mode alone take no tie-break; equal in every mode, the design\'s',
    namedBy('space', 2, apart, ['--space-1'], {}, gapAt) === 'Space/1' && namedBy('space', 2, alike, ['--space-1'], {}, gapAt) === 'Space 1', JSON.stringify([namedBy('space', 2, apart, ['--space-1'], {}, gapAt), namedBy('space', 2, alike, ['--space-1'], {}, gapAt)]));
  // (review: a copy's slugs link names its holder's collection by slug: a same-named row in another collection is no link)
  const linkS = { 'Other\0Space 1': { slug: 'base', name: 'Space/1' } }; // (as a library's settings keep it: slugsOf(…, true), no plain collection)
  const inBase = [['Space/1', 2, null, 'Base', [2, 4]], ['Space 1', 2, null, 'Other', [2, 6]]], inThird = [['Space/1', 2, null, 'Third', [2, 4]], ['Space 1', 2, null, 'Other', [2, 6]]];
  ok('…a copy linked to its holder in the holder\'s collection takes the design\'s name; a same-named row elsewhere is no link',
    namedBy('space', 2, inBase, ['--space-1'], { slugs: linkS }, gapAt) === 'Space 1' && namedBy('space', 2, inThird, ['--space-1'], { slugs: linkS }, gapAt) === 'Space/1');
}
ok('a part\'s box in the flow is its host\'s control where the host draws none (display: contents), else the host', boxSelector('end', 'contents') === '[data-contract-id="end"] > :first-child' && boxSelector('end', 'flex') === '[data-contract-id="end"]');
ok('a field nothing is known of (no scopes, never set by the library) names no token rather than guess among every token of that number',
  designTokenFor('fontSize', 14, [['Spacing/14', 14], ['Font/Size/14', 14]], null, null, offerFor([])).value === 14);
ok('Figma\'s own scopes, where the snapshot recorded them, decide before the library\'s groups',
  designTokenFor('radius', 8, [['Spacing/8', 8, ['GAP']], ['Corner radius/8', 8, ['CORNER_RADIUS']]], null, null, offerFor([])).token === 'Corner radius/8');
{ const r = designTokenFor('icon', 'rgb(94, 0, 7)', table, null, null, offered);
  ok('several tokens holding it, the code naming none: a tie, every token in it reported and the value kept, never one picked',
    r.token === undefined && r.value === 'rgb(94, 0, 7)' && r.tie.length === 2 && r.tie.includes('Color/Icon/Supportive/Red/primary') && r.more === true); }
ok('a translucent token is found by what it draws over the element\'s backdrop, only when none matches exactly',
  designTokenFor('background', 'rgb(238, 238, 238)', table.slice(1), 'rgb(255, 255, 255)', judge, offered).token === 'Color/Background/Neutral/secondary-translucent'
  && designTokenFor('background', 'rgb(238, 238, 238)', table.slice(1), null, null, offered).value === 'rgb(238, 238, 238)');
const styles = [{ name: 'Web app/Label/Default/sm', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium' }, { name: 'Web app/Label/Quiet/sm', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium' }, { name: 'Mobile app/Label/sm', family: 'Brand Sans', size: 14, lineHeight: 1.15, weight: 'Medium' }, { name: 'Web app/Body/sm', family: 'Inter', size: 14, lineHeight: 1.5, weight: 'Regular' }];
{ // every field a style records: letter spacing, case and decoration
  const full = (x) => ({ letterSpacing: 0, textCase: 'ORIGINAL', textDecoration: 'NONE', ...x });
  const known = styles.map(full);
  ok('a tie the design settles: the style it names at that spot, every field of it known; one it does not hold, a tie as before',
    styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, known, 'Web app/Label/Quiet/sm').token === 'Web app/Label/Quiet/sm'
    && JSON.stringify(styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, known, 'Mobile app/Label/sm').tie) === '["Web app/Label/Default/sm","Web app/Label/Quiet/sm"]'
    && styleFor({ size: 14, lineHeight: 21, weight: 'regular', family: 'Inter' }, known, 'Mobile app/Label/sm').token === 'Web app/Body/sm');
  ok('a field a style does not record is unknown: the tie stays, and the design\'s style is not taken on it',
    JSON.stringify(styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, styles, 'Web app/Label/Quiet/sm').tie) === '["Web app/Label/Default/sm","Web app/Label/Quiet/sm"]'
    && !styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, [full(styles[0]), { ...styles[1], letterSpacing: 0 }], 'Web app/Label/Quiet/sm').token);
  const spaced = [full({ name: 'Label/Tight', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium', letterSpacing: -0.02 }), full({ name: 'Label/Open', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium' }), full({ name: 'Label/Slanted', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium Italic' }), full({ name: 'Label/Caps', family: 'Inter', size: 14, lineHeight: 1.15, weight: 'Medium', textCase: 'UPPER' })];
  const read = (ls, italic = false, own = {}) => ({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter', italic, own: { 'letter-spacing': ls, ...own } });
  // the styles the code names (two that spell one property, a remote library's `🌮 Body/M` beside `Body/M`) told apart by
  // the values the page draws, before every style of those values (an `_Internal` one the code never named); a name
  // whose values none of them draws, or one style named, is left to the whole list (S2 F20, a flag's button label)
  { const two = [full({ name: '🌮 Body/M', family: 'Sans', size: 14, lineHeight: 1.4286, weight: 'Regular' }), full({ name: 'Body/M', family: 'SF Pro', size: 14, lineHeight: 1.4286, weight: 'Regular' }), full({ name: '_Internal/Cell', family: 'Sans', size: 14, lineHeight: 1.4286, weight: 'Regular' })];
    const t = { size: 14, lineHeight: 20, weight: 'regular', family: 'Sans', own: { 'letter-spacing': 'normal' } };
    ok('codeStyled: of the styles the code names, the one whose values the page draws; else the whole list as before',
      codeStyled(t, ['🌮 Body/M', 'Body/M'], two).pick.token === '🌮 Body/M' && JSON.stringify(typedText(t, { styles: two }).pick.tie) === '["_Internal/Cell","🌮 Body/M"]'
      && JSON.stringify(codeStyled(t, [], two).pick.tie) === '["_Internal/Cell","🌮 Body/M"]'
      && JSON.stringify(codeStyled({ ...t, family: 'Mono' }, ['🌮 Body/M', 'Body/M'], two).pick) === JSON.stringify(typedText({ ...t, family: 'Mono' }, { styles: two }).pick)); }
  ok('tied styles narrowed by what code shows first: letter spacing, italic and case; a design style the reading rules out is never taken',
    styleFor(read('-0.28px'), spaced).token === 'Label/Tight' && styleFor(read('normal'), spaced, 'Label/Tight').token === 'Label/Open'
    && styleFor(read('normal', true), spaced).token === 'Label/Slanted' && styleFor(read('normal', false, { 'text-transform': 'uppercase' }), spaced).token === 'Label/Caps');
  // (2026-12-10: css.mjs writes text-decoration-skip-ink: none for a design's skip ink off, said beside any style, and the
  // reader read nothing of it: a row on every such text)
  ok('a text\'s ink skipping turned off is read beside its style as beside its values; on, as CSS\'s auto, nothing said',
    typedText({ ...read('normal'), face: { textDecorationSkipInk: false } }, { styles: [spaced[1]] }).fields.textDecorationSkipInk === false
    && typedText({ ...read('normal'), face: { textDecorationSkipInk: false } }, { styles: [spaced[1]] }).fields.typography === 'Label/Open'
    && typedText({ ...read('normal'), face: { textDecorationSkipInk: false } }, { raw: true }).fields.textDecorationSkipInk === false
    && !('textDecorationSkipInk' in typedText(read('normal'), { styles: [spaced[1]] }).fields));
  { const one = typedText(read('normal', false, { 'text-transform': 'uppercase' }), { styles: [spaced[1]] }), plain = typedText(read('normal'), { styles: [{ ...spaced[1], textCase: undefined }] });
    // covers from-code: text-style case-upper
    ok('one style alone that a field it records rules out is not taken: the values, the case kept; one field unrecorded rules out nothing',
      !one.pick.token && one.fields.textCase === 'upper' && plain.pick.token === 'Label/Open'); }
  const out = styleFor(read('1px'), spaced, 'Label/Open');
  ok('every tied style ruled out: the values kept with the tie of all, never the design\'s style', !out.token && out.value && JSON.stringify(out.tie) === '["Label/Caps","Label/Open","Label/Slanted","Label/Tight"]'); }
// covers from-code: text-style
ok('a text style by family, size, line height and weight; two that match are a tie, both reported and the values kept, never one picked',
  JSON.stringify(styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, styles).tie) === '["Web app/Label/Default/sm","Web app/Label/Quiet/sm"]'
  && styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: 'Inter' }, styles).token === undefined
  && styleFor({ size: 14, lineHeight: 16.1, weight: 'medium', family: '"Brand Sans"' }, styles).token === 'Mobile app/Label/sm'
  && styleFor({ size: 14, lineHeight: 21, weight: 'regular', family: 'Inter' }, styles).token === 'Web app/Body/sm' && styleFor({ size: 13, lineHeight: 20, weight: 'regular' }, styles).value && !styleFor({ size: 13, lineHeight: 20, weight: 'regular' }, styles).tie);
// covers from-code: variant
ok('what a render changes against the default, as a variant layer: fields set, elements added and removed',
  JSON.stringify(delta({ root: { background: 'A' }, icon: { kind: 'graphic' } }, { root: { background: 'B' }, close: { kind: 'graphic' } }))
    === '{"set":{"root.background":"B"},"add":{"close":{"kind":"graphic"}},"remove":["icon"]}'
  && JSON.stringify(delta({ root: { a: 1 } }, { root: { a: 1 } })) === '{}');
ok('a field the default has and a render lacks is set to null, so it survives JSON and the drawing drops it',
  JSON.stringify(delta({ content: { background: 'A', shadow: 'S' } }, { content: {} })) === '{"set":{"content.background":null,"content.shadow":null}}');
const ringsRead = (a) => Object.defineProperty(a, 'rings', { value: ['focusRing'] });
// covers from-code: state-focus
ok('a focus outline is the design\'s focus ring layer, and the corner rounded only to shape it stays the box\'s own; a part merely named a ring is none',
  JSON.stringify(delta({ root: { radius: 'R0', background: 'A' } }, ringsRead({ root: { radius: 'R12', background: 'B' }, focusRing: { kind: 'graphic', parent: 'root', radius: 'R16' } })))
    === '{"set":{"root.background":"B"},"add":{"focusRing":{"kind":"graphic","parent":"root","radius":"R16"}}}'
  && JSON.stringify(delta({ root: { radius: 'R0' }, focusRing: { parent: 'root' } }, ringsRead({ root: { radius: 'R12', width: 9 }, focusRing: { parent: 'root' } }), { root: { radius: 'R0' } })) === '{"set":{"root.width":9}}'
  && JSON.stringify(delta({ root: { radius: 'R0' }, focusRing: { parent: 'root' } }, { root: { radius: 'R12' }, focusRing: { parent: 'root' } }, { root: { radius: 'R0' } })) === '{"set":{"root.radius":"R12"}}'
  // an outline the default render has too is the box's own: its corners change as the box's do
  && JSON.stringify(delta({ root: { radius: 'R0' }, focusRing: { parent: 'root' } }, { root: { radius: 'R12' }, focusRing: { parent: 'root' } })) === '{"set":{"root.radius":"R12"}}');

// a chip as read from code: an MUI `variant` in its own words, an icon picked by name
const code = { contract: 1, component: 'chip',
  props: { label: { type: 'string', code: 'label' }, variant: { type: 'enum', values: ['danger', 'positive', 'neutral'], default: 'danger', code: 'variant' }, iconName: { type: 'swap', default: 'circle-x', code: 'iconName', shows: ['icon'], empty: ['none'] }, showAvatar: { type: 'boolean', default: false, code: 'showAvatar' } },
  anatomy: { root: { kind: 'container', background: 'Color/Background/Feedback/Danger/primary' }, icon: { kind: 'graphic', parent: 'root', order: 0 }, label: { kind: 'text', parent: 'root', order: 1, color: 'Color/Text/Feedback/Danger/primary' } },
  variants: [{ when: { variant: 'positive' }, set: { 'root.background': 'Color/Background/Feedback/Success/primary', 'label.color': 'Color/Text/Feedback/Success/primary' } },
    { when: { variant: 'neutral' }, set: { 'root.background': 'Color/Background/Neutral/secondary', 'label.color': 'Color/Text/Neutral/primary' } },
    { when: { iconName: 'none' }, remove: ['icon'], set: { 'label.order': 0 } }] };
const ORDER = { axisOrder: ['Size', 'Role', 'Feedback', 'Disabled', 'State'] };
const shaped = asFigma(code, ORDER);
// covers from-code: variant instance-swap
ok("in the house's conventions, in code's words: an enum keeps its name and values whatever its tokens say, a swap that can show nothing a boolean beside its swap, sentence case, props before axes",
  JSON.stringify(shaped.contract.props.variant) === '{"type":"enum","values":["danger","positive","neutral"],"default":"danger","code":"variant","figma":"Variant"}'
  && shaped.contract.props.iconName.type === 'boolean' && shaped.contract.props.iconName.default === true && shaped.contract.props.iconName.figma === 'Icon name' && shaped.contract.props.iconNameSwap.figma === 'Icon name swap'
  && shaped.contract.props.showAvatar.figma === 'Show avatar' && Object.keys(shaped.contract.props).at(-1) === 'variant'
  && !shaped.renamed.some((r) => /^variant/.test(r)), JSON.stringify(shaped.contract.props));
// a name from code comes back as code has it (toolkit-standard §D 27): Figma's spelling is of the same words, the link is `code`
{ const named = { isDisabled: { type: 'boolean', default: false }, URLText: { type: 'string', default: 'a' }, level2: { type: 'string', default: 'a' }, title: { type: 'enum', values: ['a', 'b'], default: 'a' } };
  const props = Object.fromEntries(Object.entries(named).map(([k, p]) => [k, { ...p, code: k }]));
  const made = (from, more = {}) => asFigma({ contract: 1, component: 'Go', code: { from }, props: { ...props, ...more }, anatomy: { root: { kind: 'container' } }, variants: [] }).contract;
  const back = propsOf(made('code'));
  ok('a name from code is the same after Figma: Is disabled, an acronym, a digit, and one every element has too', made('code').props.isDisabled.figma === 'Is disabled' && back.map((x) => x.name).sort().join() === Object.keys(named).sort().join(), JSON.stringify(back.map((x) => [x.key, x.name])));
  const keyed = made('code'); keyed.props = { urlText: keyed.props.URLText };
  ok('a contract keyed by another spelling of it still gives code\'s name, by the recorded one', propsOf(keyed)[0].name === 'URLText');
  ok('and one Figma or the contract names is still moved off what every element keeps', propsOf({ ...made('figma'), props: { title: { type: 'string', default: 'a', figma: 'Title' } } })[0].name === 'titleOption');
  // code is the source where it is the library's own; code built from the design has its names from Figma or the contract
  const tone = { tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone', code: 'toneOption' }, title: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Title', code: 'title' } };
  const from = (L) => propsOf({ ...made('code'), code: readFrom(L, 'go--default'), props: tone }).map((x) => x.name).join();
  ok('the library\'s own code is the source: its names are kept, an Option of its own too', from({}) === 'toneOption,title', from({}));
  ok('code built from the design is not: read back, it takes the source\'s names under the one clash rule', from({ governed: true }) === 'tone,titleOption', from({ governed: true }));
  // a contract read before `governed` was recorded: its library's source setting decides, as every loader records it
  ok('a reading says which it is, either way', readFrom({}, 's').governed === false && readFrom({ governed: true }, 's').governed === true);
  { const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), P = createRequire(import.meta.url)('../snapshot/projects.cjs'), { HOUSE } = await import('./to-code.mjs');
    const older = (settings) => propsOf(P.recordSettings({ ...made('code'), code: { from: 'code', story: 's' }, props: tone }, settings)).map((x) => x.name).join();
    const doc = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'source-')), 'design-system-context.md');
    const settingsFor = (source) => { fs.writeFileSync(doc, ['```json snapshot-routing', JSON.stringify({ files: { library: [{ key: 'K1', name: 'Lib', roles: ['tokens', 'components'] }] } }), '```', '```json audit-settings', JSON.stringify({ libraries: { K1: { ...(source && { source }) } } }), '```'].join('\n')); return P.auditContext(doc).libraries.K1; };
    const figmas = settingsFor('figma'), own = settingsFor(null);
    ok('read before that was recorded, a library ruled Figma\'s has Figma\'s names, and any other code\'s', !!figmas && older(figmas.tokens) === 'tone,titleOption' && older(own.tokens) === 'toneOption,title' && older(HOUSE) === 'toneOption,title', JSON.stringify([figmas && older(figmas.tokens), own && older(own.tokens)]));
    fs.rmSync(path.dirname(doc), { recursive: true, force: true }); }
  const state = { state: { type: 'enum', role: 'interaction', values: ['Rest', 'Hover', 'Loading'], default: 'Rest', figma: 'State', code: '__state' } };
  const stated = propsOf({ ...made('code'), props: state }).map((x) => x.name).join();
  ok('a pointer state read from code is named by its id, never by the reading\'s marker for it', stated === 'state', stated); }
{ const read = (empty, def) => asFigma({ ...code, props: { ...code.props, iconName: { ...code.props.iconName, default: def, empty } }, variants: [{ when: { iconName: 'blank' }, remove: ['icon'] }, { when: { iconName: 'none' }, set: { 'label.order': 0 } }] }, ORDER).contract;
  const warn = console.warn, heard = []; console.warn = (l) => heard.push(String(l));
  const r = read(['blank'], 'none');
  // covers from-code: boolean-visibility
  ok('a swap\'s boolean shows where the reading found the value shows something, whatever it is called: a none it draws in full shows, a blank it empties hides',
    r.props.iconName.default === true && r.variants.find((v) => v.remove).when.iconName === false && r.variants.find((v) => v.set && v.set['label.order'] === 0).when.iconName === true
    && read(['none'], 'none').props.iconName.default === false);
  // a design read that draws its None in full: the reading's empty list is there, empty, and None shows; with no drawing
  // read the name decides nothing (its gap: test-from-code-props.mjs)
  const drawn = read([], 'None'), unread = read(undefined, 'None');
  console.warn = warn;
  ok('a design that draws its None value shows it; with no drawing read, its boolean has no default, and nothing is guessed',
    drawn.props.iconName.default === true && !('default' in unread.props.iconName) && !heard.some((l) => /^guess: /.test(l))); }
ok('a swap the design does not name stays a swap prop, not an instance one', shaped.contract.props.iconNameSwap.type === 'swap');
const both = asFigma({ ...code, props: { ...code.props, iconName: { ...code.props.iconName, showName: 'Icon', swapName: 'Icon' } } }, ORDER);
ok('a design swap name that equals the boolean\'s key is not taken: the two props stay apart', both.contract.props.icon.type === 'boolean' && both.contract.props.iconSwap && both.contract.props.iconSwap.type === 'swap');
const twinNames = asFigma({ ...code, props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' }, iconSize: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, variants: [] }, ORDER);
// a placed component the store holds under a name apart (another library's, `<name> (remote <key>)`) is said by its
// Figma name beside its key, as derive names an instance; one with no key keeps the stored name it is found by
{ const placing = { contract: 1, component: 'Holder', props: { on: { type: 'boolean', default: false, code: 'on' } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Checkbox (remote de4880)', key: 'de4880ab' }, bare: { kind: 'instance', parent: 'root', component: 'Checkbox (remote de4880)' } },
    variants: [{ when: { on: true }, add: { more: { kind: 'instance', parent: 'root', component: 'Checkbox (remote de4880)', key: 'de4880ab' } }, set: { 'box.component': 'Checkbox (remote de4880)', 'box.key': 'de4880ab', 'bare.component': 'Checkbox (remote de4880)' } }] };
  const r = asFigma(placing, { ...ORDER, figmaNames: { 'Checkbox (remote de4880)': 'Checkbox' } }).contract, v = r.variants[0];
  ok('a placed component held apart in the store is said by its Figma name where its key says which it is',
    r.anatomy.box.component === 'Checkbox' && r.anatomy.box.key === 'de4880ab' && v.add.more.component === 'Checkbox' && v.set['box.component'] === 'Checkbox'
    && r.anatomy.bare.component === 'Checkbox (remote de4880)' && v.set['bare.component'] === 'Checkbox (remote de4880)', JSON.stringify(r)); }
// (a variant that changes only the component, its key held by the base, reads that key: a set or a partial add alike)
{ const placing = { contract: 1, component: 'Holder', props: { on: { type: 'boolean', default: false, code: 'on' }, big: { type: 'boolean', default: false, code: 'big' } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Checkbox (remote de4880)', key: 'de4880ab' } },
    variants: [{ when: { on: true }, set: { 'box.component': 'Checkbox (remote de4880)' } }, { when: { big: true }, add: { box: { component: 'Checkbox (remote de4880)' } } }] };
  const r = asFigma(placing, { ...ORDER, figmaNames: { 'Checkbox (remote de4880)': 'Checkbox' } }).contract;
  ok('a variant changing a placed component whose key the base holds says its Figma name, set or added',
    r.variants[0].set['box.component'] === 'Checkbox' && r.variants[1].add.box.component === 'Checkbox', JSON.stringify(r.variants)); }
// (only a name the store gave apart, `<Figma name> (remote <key's first 6>)`, maps back: a local component stored under a
// longer name than its Figma one (`Art/cloud`, Figma `cloud`) is named by derive as stored, so it keeps it. 2026-12-17:
// the reading gate's self strict 0 → 2 at a placed graphic in two libraries)
{ const m = figmaNamesOf([{ component: 'Checkbox (remote de4880)', figma: { name: 'Checkbox', key: 'de4880ab' } }, { component: 'Art/cloud', figma: { name: 'cloud', key: 'ab12cd34' } }, { component: 'Plain', figma: { name: 'Plain' } }, { component: 'Resizer (deleted k0ldre)', figma: { name: 'Resizer', key: 'k0ldresize' } }]);
  ok('only a placed component the store named apart as another library\'s, or as a deleted main, maps back to its Figma name', JSON.stringify(m) === JSON.stringify({ 'Checkbox (remote de4880)': 'Checkbox', 'Resizer (deleted k0ldre)': 'Resizer' }), JSON.stringify(m)); }
ok('two enums under one design name do not overwrite each other',Object.values(twinNames.contract.props).filter((p) => p.type === 'enum').length === 2);
ok('…and it still rebuilds what the code drew, in Figma\'s shape',
  expand(shaped.contract, { variant: 'positive' }).root.background === 'Color/Background/Feedback/Success/primary'
  && !expand(shaped.contract, { iconName: false }).icon && expand(shaped.contract, {}).icon);
ok('an enum whose tokens share no word keeps the code\'s words',
  asFigma({ ...code, props: { size: { type: 'enum', values: ['large', 'small'], default: 'large', code: 'size' } }, variants: [{ when: { size: 'small' }, set: { 'label.color': 'Color/Text/Feedback/Danger/primary' } }] }).contract.props.size.values.join() === 'large,small');

ok('an emphasis is not a category: values whose own word is the token\'s leaf keep the code\'s names',
  asFigma({ ...code, props: { color: { type: 'enum', values: ['primary', 'secondary'], default: 'primary', code: 'color' } }, anatomy: { root: { background: 'Color/Background/Brand/primary' } },
    variants: [{ when: { color: 'secondary' }, set: { 'root.background': 'Color/Background/Brand/secondary' } }] }).contract.props.color.figma === 'Color');

{
  // a prop the mapping pairs with a design prop of its kind carries that prop's Figma name as the design spells it, never
  // the code's name in the house convention (a reading named the design's isBold "Is bold", so the round trip saw a prop change)
  const props = { label: { type: 'string', code: 'label' }, isBold: { type: 'boolean', default: false, code: 'isBold' }, extra: { type: 'boolean', default: false, code: 'extra' }, twin: { type: 'string', code: 'twin' } };
  const design = { label: { type: 'string', figma: 'Label text' }, bold: { type: 'boolean', figma: 'isBold' }, tw: { type: 'boolean', figma: 'Twin flag' } };
  const named = asFigma({ ...code, props: joinedNames(props, design, { label: 'label', bold: { arg: 'isBold' }, tw: 'twin' }), variants: [] }).contract.props;
  ok('a prop the mapping pairs with a design prop takes the design\'s own Figma name; an unpaired one, or one paired with another kind, the convention',
    named.label.figma === 'Label text' && named.isBold.figma === 'isBold' && named.extra.figma === 'Extra' && named.twin.figma === 'Twin');
  // never a name another prop is drawn under: an unpaired prop's convention name, or a swap's boolean (review)
  const clash = joinedNames({ children: { type: 'string', code: 'children' }, label: { type: 'string', code: 'label' }, hasIcon: { type: 'boolean', default: false, code: 'hasIcon' }, icon: { type: 'swap', code: 'icon', shows: ['icon'], showName: 'Show icon' } },
    { label: { type: 'string', figma: 'Label' }, show: { type: 'boolean', figma: 'Show icon' } }, { label: 'children', show: 'hasIcon' });
  ok('a design name another prop is drawn under is not taken: an unpaired prop\'s convention, a swap\'s boolean', !clash.children.figma && !clash.hasIcon.figma);
  // and whatever the held names miss, asFigma never draws two props under one name: a joined name another prop is drawn
  // under after all (a swap's own layer name, Icon) goes back to the convention
  const late = joinedNames({ glyph: { type: 'string', code: 'glyph' }, icon: { type: 'swap', code: 'icon', shows: ['icon'], default: 'x' } }, { g: { type: 'string', figma: 'Icon' } }, { g: 'glyph' });
  const lp = asFigma({ ...code, props: late, variants: [] }).contract.props, names = Object.values(lp).map((q) => q.figma);
  ok('asFigma never draws two props under one Figma name', new Set(names).size === names.length && lp.glyph.figma === 'Glyph');
  // a design name the code's own name gives by convention is the code's: joinedNames takes nothing, and asFigma names it
  // the same (a reading counted "Label text" on labelText as borrowed, 2026-11-29)
  const own = joinedNames({ labelText: { type: 'string', code: 'labelText' } }, { labelText: { type: 'string', figma: 'Label text' } }, { labelText: 'labelText' });
  const A = assistsOf(), tk = { props: { labelText: { type: 'string', code: 'labelText' } } };
  A.take('joined-names', tk, () => joinedNames(tk.props, { labelText: { type: 'string', figma: 'Label text' } }, { labelText: 'labelText' }));
  ok('joinedNames takes nothing where the design\'s name is the code\'s by convention; asFigma names it so',
    !own.labelText.figma && !Object.keys(A.out()).length && asFigma({ ...code, props: own, variants: [] }).contract.props.labelText.figma === 'Label text');
}

{
  // the toolkit's module says each argument's design prop (to-markup's `export const figma` props): read from the code,
  // declared, so joinedNames has nothing left to take
  const props = { label: { type: 'string', code: 'label' }, isBold: { type: 'boolean', default: false, code: 'isBold' }, size: { type: 'enum', values: ['s', 'm'], default: 's', code: 'size' }, icon: { type: 'swap', code: 'icon', shows: ['icon'], showName: 'Show icon' }, hasIcon: { type: 'boolean', default: false, code: 'hasIcon' }, extra: { type: 'boolean', default: false, code: 'extra' } };
  const said = codeFigma('export const figma = {"component":"Lozenge","props":{"label":"✏️ label","isBold":"isBold","size":"Size","icon":"Icon","hasIcon":"Show icon"}};').props;
  const named = propNames(props, said);
  ok('propNames: a text and a yes-or-no take the names the code\'s module says, one another prop also holds among them; an enum, a swap and an unsaid prop are left',
    named && props.label.figma === '✏️ label' && props.isBold.figma === 'isBold' && !props.size.figma && !props.icon.figma && props.hasIcon.figma === 'Show icon' && !props.extra.figma);
  const A = assistsOf();
  A.take('joined-names', { props }, () => joinedNames(props, { label: { type: 'string', figma: '✏️ label' }, bold: { type: 'boolean', figma: 'isBold' } }, { label: 'label', bold: 'isBold' }));
  ok('propNames: what the module said leaves joinedNames nothing to take from the design', !Object.keys(A.out()).length);
  // a name another prop is drawn under by convention is held, as joinedNames holds it: an unnamed `label` is Label
  const clash = { label: { type: 'string', code: 'label' }, caption: { type: 'string', code: 'caption' } };
  ok('propNames: a name another prop takes by convention is taken all the same: the label says it, and Figma tells two of one name apart by id', propNames(clash, { caption: 'Label' }) === true && clash.caption.figma === 'Label');
  // and kept by asFigma, as no join: a second Title (title_2) beside title, both drawn Title
  const twin = { title: { type: 'boolean', default: true, code: 'title' }, title_2: { type: 'boolean', default: true, code: 'title_2' } };
  propNames(twin, { title: 'Title', title_2: 'Title' });
  const drawn = asFigma({ component: 'X', props: twin, anatomy: { root: { kind: 'container' } }, variants: [] }).contract.props;
  ok('propNames: two props the label names alike both keep the name through asFigma', drawn.title.figma === 'Title' && drawn.title_2.figma === 'Title', JSON.stringify(drawn));
  // a name holding U+2028 or U+2029, which JSON.stringify leaves raw, is still read: the label's line ends at a newline only
  const odd = codeFigma(`export function renderX() {}\nexport const figma = ${JSON.stringify({ component: 'X', props: { a: 'A b c' } })};\n`);
  ok('codeFigma: a name holding a line or paragraph separator is read whole; a label on a line ending CRLF too',
    !!odd && odd.props.a === 'A b c' && (codeFigma('export const figma = {"component":"Y"};\r\nx') || {}).component === 'Y', JSON.stringify(odd));
  ok('propNames: a module that says no props names none', propNames({ x: { type: 'string', code: 'x' } }, undefined) === false && propNames({ x: { type: 'string', code: 'toString' } }, {}) === false);
}

{
  // 2026-11-30: the toolkit's markup renames an argument off an HTML attribute's name or a reserved word (typeOption for
  // type, titleOption for title) and its label says the contract key each stands for (`renamed`): the reading is keyed
  // by it (declaredKeys), a text's words too, and joinedPropKeys has nothing left to take
  const read = () => ({ props: { typeOption: { type: 'enum', values: ['a', 'b'], default: 'a', code: 'typeOption', figma: 'Type' }, titleOption: { type: 'string', code: 'titleOption' },
    showTitle: { type: 'boolean', default: true, code: 'showTitle' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', code: '__state' } },
    anatomy: { head: { kind: 'text', content: '{titleOption}' } }, variants: [{ when: { typeOption: 'b', showTitle: false }, set: { 'head.content': '{titleOption}' } }] });
  const renamed = codeFigma('export const figma = {"component":"X","props":{"titleOption":"↳ ✏️ title","showTitle":"title"},"renamed":{"typeOption":"type","titleOption":"title"}};').renamed;
  const r = read(), keyed = declaredKeys(r, renamed);
  ok('declaredKeys: each argument the label says was renamed takes its contract key, in props, every variant\'s when and the words a layer is given by key; a key derive gave (showTitle) is never moved',
    keyed === true && Object.keys(r.props).join() === 'type,title,showTitle,state' && r.props.type.code === 'typeOption' && r.props.title.code === 'titleOption'
    && JSON.stringify(r.variants[0].when) === '{"type":"b","showTitle":false}' && r.anatomy.head.content === '{title}' && r.variants[0].set['head.content'] === '{title}', JSON.stringify(r));
  const design = { type: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Type' }, showTitle: { type: 'boolean', default: true, figma: 'title' } };
  const added = new Set();
  joinedPropKeys(r, design, { type: 'typeOption', showTitle: { arg: 'showTitle' } }, added);
  ok('declaredKeys: what the label said leaves joinedPropKeys nothing to take from the design', !added.size, JSON.stringify([...added]));
  const unsaid = read();
  ok('declaredKeys: a label that says no rename keys nothing, though a name would camel-case to another key', declaredKeys(unsaid, undefined) === false && declaredKeys(unsaid, {}) === false && Object.keys(unsaid.props).join() === 'typeOption,titleOption,showTitle,state');
  const derived = read();
  ok('declaredKeys: a prop whose argument the label does not list is never rekeyed (a derive key, title_2, stays)', declaredKeys(derived, { other: 'x' }) === false && 'showTitle' in derived.props);
  const held = read(); held.props.title = { type: 'boolean', default: false, code: 'title' };
  ok('declaredKeys: a key another prop already holds is left', declaredKeys(held, { titleOption: 'title' }) === false && 'titleOption' in held.props, JSON.stringify(held.props));
  const both = read();
  ok('declaredKeys: a key two arguments say keys neither', declaredKeys(both, { typeOption: 'kind', titleOption: 'kind' }) === false && 'typeOption' in both.props && 'titleOption' in both.props, JSON.stringify(both.props));
}

{
  // 2026-11-30: an argument is keyed by the prop id it names (argId), the one transform to-markup names arguments by: an
  // id propIds numbers (a second Title's title_2) comes back as itself, never title2, which joinedPropKeys then took
  // from the design
  const ids = propIds([{ name: 'Title', flag: false }, { name: 'Title', flag: false }, { name: 'Label', flag: true }, { name: '↳ ✏️ label', flag: false }]);
  ok('argId: every id propIds gives is its own argument\'s key (title, title_2, showLabel, label)',
    JSON.stringify(ids) === '["title","title_2","showLabel","label"]' && ids.every((x) => argId(x) === x), JSON.stringify(ids));
  ok('argId: an argument not yet an id is camel-cased, as before (is-open, Is open, aria_label)',
    argId('is-open') === 'isOpen' && argId('Is open') === 'isOpen' && argId('aria_label') === 'ariaLabel' && argId('_x') === 'x');
}

{
  // 2026-11-30: a part the sheet writes as a share of its parent (a scale constraint's 35.625% of a 1rem icon) renders
  // at the engine's 1/64 px, 5.6875, read 5.69: its length is the share of the parent's (shareOf), where the box confirms it
  // covers from-code: css-percent-size
  ok('shareOf: a percentage of a positioned parent with no border, its box within 1/64 px, is that share of the parent\'s length, to two decimals',
    shareOf('35.625%', 16, { positioned: true, box: 5.69 }) === 5.7 && shareOf(' 62.5% ', 16, { positioned: true, box: 10 }) === 10 && shareOf('87.6875%', 16, { positioned: true, box: 14.02 }) === 14.03);
  ok('shareOf: a length, a parent not positioned, one with a border, one with no length of its own, or no box says nothing',
    [shareOf('5.7px', 16, { positioned: true, box: 5.7 }), shareOf('35.625%', 16, { box: 5.69 }), shareOf('35.625%', 16, { positioned: true, border: true, box: 5.69 }), shareOf('35.625%', 'hug', { positioned: true, box: 5.69 }), shareOf('calc(50% - 1px)', 16, { positioned: true, box: 7 }), shareOf('35.625%', 16, { positioned: true })].every((x) => x === null));
  { const c = { anatomy: { a: { width: 'hug' }, b: { width: 120 }, c: { width: 120 } }, variants: [{ when: { size: 'sm' }, add: { d: { height: 'hug' } } }, { when: { size: 'lg' }, set: { 'b.width': 'hug', 'c.height': 40 } }] };
    ok('designHugsOn: a contract hugs a layer on an axis where its anatomy, a variant\'s add or a variant\'s set says hug there; a set to a number, another axis, another layer or no contract is no hug',
      designHugsOn(c, 'a', 'width') && designHugsOn(c, 'd', 'height') && designHugsOn(c, 'b', 'width')
      && !designHugsOn(c, 'c', 'width') && !designHugsOn(c, 'c', 'height') && !designHugsOn(c, 'a', 'height') && !designHugsOn(c, 'z', 'width') && !designHugsOn(null, 'a', 'width')); }
  // (a mark or placed instance with no auto layout keeps its own padding apart from a layout's since a-tag: a box padded so
  // still sizes round what it holds, so the hug read and the room readers take either; a p-e812d57e dropdown menu, an
  // atlassian search icon, read assisted design-hug without it)
  ok('boxPadding: a layout\'s padding, else a box\'s own with no layout; neither, or no box, is null',
    JSON.stringify(boxPadding({ layout: { padding: { top: 4 } } })) === '{"top":4}' && JSON.stringify(boxPadding({ padding: { start: 'space/025' } })) === '{"start":"space/025"}'
    && JSON.stringify(boxPadding({ layout: { padding: { top: 4 } }, padding: { top: 8 } })) === '{"top":4}'
    && boxPadding({ layout: { direction: 'row' } }) === null && boxPadding({}) === null && boxPadding(null) === null && boxPadding(undefined) === null);
  ok('unplacedLength: a part stretched where it sits unplaced in a placed component keeps a length, as derive does: the written one, else its share, else the box it renders at; hug only where its size is auto and the design hugs there (derive keeps Figma\'s word); none where nothing says one',
    unplacedLength(124, null, 120) === 124 && unplacedLength(null, 62, 61.99) === 62 && unplacedLength(null, null, 124) === 124 && unplacedLength(null, null, null) === null
    && unplacedLength(null, null, 124, { auto: true, hugs: true }) === 'hug' && unplacedLength(null, null, 124, { auto: true, hugs: false }) === 124 && unplacedLength(124, null, 120, { auto: false, hugs: true }) === 124);
  // 2026-12-17 (S2 B1): a part turned a quarter and stretched between both insets, its size auto, is its positioned
  // parent's written length less both (CSS 2.2 §10.6.4), where its box confirms it: a slider's row of stops, 4 of 354
  ok('stretchedLength: a positioned parent\'s length less both insets, its box within the layout\'s rounding, is the length; anything not known so says nothing',
    stretchedLength(354, 0, 350, { positioned: true, box: 4 }) === 4 && stretchedLength(354, 0, 350, { positioned: true, box: 4.04 }) === 4 && stretchedLength(40, 2.5, 2.5, { positioned: true, box: 35.0156 }) === 35
    && [stretchedLength(354, 0, 350, { box: 4 }), stretchedLength(354, 0, 350, { positioned: true, border: true, box: 4 }), stretchedLength(null, 0, 350, { positioned: true, box: 4 }),
      stretchedLength(354, null, 350, { positioned: true, box: 4 }), stretchedLength(354, 0, 350, { positioned: true }), stretchedLength(354, 0, 350, { positioned: true, box: 4.06 }), stretchedLength(10, 8, 8, { positioned: true, box: 0 })].every((v) => v === null));
  // 2026-12-18: a notification's accent line, turned a quarter and stretched top to bottom in a root that writes no
  // height (it hugs, at 48 or at 68 with a long message): Figma states its 48 and 68, the reading said none
  ok('huggedRoom: a parent that writes no length on the axis (auto) is as long as its box; one written, or written as anything else, says none here',
    huggedRoom([null, ''], 48) === 48 && huggedRoom(['auto', undefined], 68) === 68
    && [huggedRoom(['50%', null], 48), huggedRoom([null, 'calc(100% - 2px)'], 48), huggedRoom([null, null], null), huggedRoom([null, null], undefined)].every((v) => v === null));
  ok('…and insets stretch only a box placed absolute: a fixed one is placed against the viewport, never its parent',
    insetsStretch('absolute') && insetsStretch(' absolute ') && !insetsStretch('fixed') && !insetsStretch('relative') && !insetsStretch(null));
  // a box the share does not explain: held at a min size (min-block-size: 8px), or resolved against a padded parent's
  // padding box where the reading holds its content length only (16 of content plus 4 of padding: 7.13 rendered), keeps the box
  // 2026-12-11 (S2 F21): the parent is laid out in 1/64 px too, so the box is off the share by its own 1/64 and the
  // share's part of the parent's (98.4429% of 39.231953, against a block laid out at 39.21875, lays out at 38.59375)
  ok('shareOf: a box off the share by its own 1/64 px and the share\'s part of its parent\'s is that share; one further is not',
    shareOf('98.4429%', 39.231953, { positioned: true, box: 38.59 }) === 38.62 && shareOf('98.4429%', 39.231953, { positioned: true, box: 38.58 }) === null);
  // (report 35a3674b: to-code writes no variant override whose shares differ from the base's by float noise alone, rules.mjs
  // sameDecl; the base's share then stands at the variant's room, and the reading is the one the override gave)
  ok('shareOf: the base\'s share standing where a float-noise override is no longer written reads as that override did',
    [['8.333331%', '8.333334%', 2.67], ['83.333333%', '83.333331%', 26.67]].every(([base, own, box]) => shareOf(base, 32, { positioned: true, box }) === shareOf(own, 32, { positioned: true, box }) && shareOf(base, 32, { positioned: true, box }) !== null));
  ok('shareOf: a box held by a min or max size, or laid out against a padded parent, disagrees with the share: the box stands',
    shareOf('35.625%', 16, { positioned: true, box: 8 }) === null && shareOf('35.625%', 16, { positioned: true, box: 7.13 }) === null);
}

{
  // the toolkit's module says the swap each argument answers to (to-markup's `{ instance, swaps }`, Code Connect's
  // figma.instance): read from the code where the reading bears it out, declared, so asDesignSwaps has nothing left to take
  const design = { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, slot: { type: 'instance', figma: 'Slot', swaps: ['holder'] }, gone: { type: 'instance', figma: 'Gone', swaps: ['nowhere'] } };
  const read = { anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/star' }, holder: { kind: 'instance', parent: 'root', component: 'Card' }, box: { kind: 'container', parent: 'root' } }, variants: [] };
  const args = { icon: 'Icon/star' }, argTypes = { slot: { control: 'slot', placed: 'Card' }, gone: { control: 'slot', placed: 'Card' } };
  const props = () => ({ icon: { type: 'string', code: 'icon' }, slot: { type: 'slot', code: 'slot', placed: true }, gone: { type: 'slot', code: 'gone', placed: true }, size: { type: 'enum', values: ['s'], default: 's', code: 'size' } });
  const label = (extra = {}) => ({ icon: { instance: 'Icon', swaps: ['icon'] }, slot: { instance: 'Slot', swaps: ['holder'] }, gone: { instance: 'Gone', swaps: ['nowhere'] }, size: { instance: 'Size', swaps: ['sizeLayer'] }, ...extra });
  const said = codeFigma(`export const figma = ${JSON.stringify({ component: 'Row', props: label() })};`).props;
  const p = props(), named = propSwaps(p, said, read, args, argTypes);
  ok('propSwaps: a text naming the glyph drawn at its layer and content read placed at its layer are the swaps the module says; a slot whose layer the reading lacks, and an enum, are left',
    named && JSON.stringify(p.icon) === JSON.stringify({ type: 'instance', figma: 'Icon', swaps: ['icon'], code: 'icon' }) && JSON.stringify(p.slot) === JSON.stringify({ type: 'instance', figma: 'Slot', swaps: ['holder'], code: 'slot' })
    && p.gone.type === 'slot' && p.size.type === 'enum', JSON.stringify(p));
  const A = assistsOf(), c = { props: p };
  A.take('design-swaps', c, () => asDesignSwaps(c.props, design, read));
  const B = assistsOf(), d = { props: props() };
  B.take('design-swaps', d, () => asDesignSwaps(d.props, design, read));
  ok('propSwaps: what the module said leaves asDesignSwaps nothing to take but the slot it left; unsaid, it takes them all',
    JSON.stringify(A.out()) === JSON.stringify({ 'design-swaps': ['props.gone.placed'] }) && B.out()['design-swaps'].includes('props.icon.type') && B.out()['design-swaps'].includes('props.slot.swaps'), JSON.stringify([A.out(), B.out()]));
  ok('propSwaps: a name alone, no layers, or no label says no swap',
    propSwaps(props(), { icon: 'Icon' }, read, args, argTypes) === false && propSwaps(props(), { icon: { instance: 'Icon', swaps: [] } }, read, args, argTypes) === false && propSwaps(props(), undefined, read, args, argTypes) === false);
  // (review of 2026-11-30: a label the reading does not bear out is left to the assist, never taken on its word)
  const one = (lab, a = args, r = read) => { const q = props(); propSwaps(q, lab, r, a, argTypes); return q.icon.type; };
  ok('propSwaps: a text is no swap where a layer it lists is not in the reading, is drawn as no instance, or never holds the glyph the argument gives',
    one({ icon: { instance: 'Icon', swaps: ['missing'] } }) === 'string' && one({ icon: { instance: 'Icon', swaps: ['box'] } }) === 'string' && one({ icon: { instance: 'Icon', swaps: ['icon'] } }, { icon: 'Icon/moon' }) === 'string'
    && one({ icon: { instance: 'Icon', swaps: ['icon'] } }, {}) === 'string'
    && one({ icon: { instance: 'Icon', swaps: ['icon'] } }, args, { ...read, variants: [{ when: { x: true }, add: { icon: { kind: 'graphic', parent: 'root', asset: 'Icon/star' } } }] }) === 'string'
    && one({ icon: { instance: 'Icon', swaps: ['icon'] } }) === 'instance');
  ok('propSwaps: two arguments the label gives one name, or layers one lists only in part, are both left; so is a name another prop already holds',
    one(label({ slot: { instance: 'Icon', swaps: ['holder'] } })) === 'string' && one(label({ size: { instance: 'Size', swaps: ['icon', 'holder'] } })) === 'string'
    && (() => { const q = { ...props(), shown: { type: 'boolean', code: 'shown', figma: 'Icon' } }; propSwaps(q, said, read, args, argTypes); return q.icon.type === 'string'; })());
  // an icon and its selected icon each swapping both of a toggle's layers, each said by its own name: each is that swap,
  // its glyph held at one of them (review: material3's togglable buttons, 2026-12-10)
  { const tread = { anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/star' }, b: { kind: 'instance', parent: 'root', component: 'Icon/star_filled' } }, variants: [] };
    const tp = () => ({ icon: { type: 'string', code: 'icon' }, iconSelected: { type: 'string', code: 'iconSelected' } });
    const tl = { icon: { instance: 'Icon', swaps: ['a', 'b'] }, iconSelected: { instance: 'Icon (selected)', swaps: ['a', 'b'] } }, ta = { icon: 'Icon/star', iconSelected: 'Icon/star_filled' };
    const q = tp(), took = propSwaps(q, tl, tread, ta, {});
    const r = tp(); propSwaps(r, tl, tread, { icon: 'Icon/moon', iconSelected: 'Icon/star_filled' }, {});
    ok('propSwaps: two arguments naming the same layers whole are each their own swap, where one of the layers holds its glyph; one whose glyph none holds is left',
      took && q.icon.type === 'instance' && q.icon.figma === 'Icon' && JSON.stringify(q.iconSelected) === JSON.stringify({ type: 'instance', figma: 'Icon (selected)', swaps: ['a', 'b'], code: 'iconSelected' })
      && r.icon.type === 'string' && r.iconSelected.type === 'instance', JSON.stringify([q, r]));
    const same = tp(); propSwaps(same, tl, tread, { icon: 'Icon/star', iconSelected: 'Icon/star' }, {});
    const lone = tp(); propSwaps(lone, { icon: { instance: 'Icon', swaps: ['a', 'b'] } }, tread, ta, {});
    ok('propSwaps (review): two arguments sharing a list at one glyph are left; a list one argument alone says is held at every layer, or left',
      same.icon.type === 'string' && same.iconSelected.type === 'string' && lone.icon.type === 'string', JSON.stringify([same, lone]));
    // which of the two drives each layer, base and variant, by the glyph it holds there: the layer's swappedBy, so the
    // markup drawn from the reading hands the layer to the other at the variant (the second leg's toggles drew the
    // unselected glyph at selected, 2026-12-17)
    const vread = { ...structuredClone(tread), variants: [{ when: { selected: true }, set: { 'a.component': 'Icon/star_filled', 'a.key': 'k2', 'b.component': 'Icon/star', 'b.key': 'k1' } }, { when: { state: 'hovered' }, set: { 'a.opacity': 0.5 } }] };
    propSwaps(tp(), tl, vread, ta, {});
    ok('propSwaps: two arguments sharing layers say which drives each layer where it holds one\'s glyph alone, in the base and at a variant that swaps it',
      vread.anatomy.a.swappedBy === 'icon' && vread.anatomy.b.swappedBy === 'iconSelected' && vread.variants[0].set['a.swappedBy'] === 'iconSelected' && vread.variants[0].set['b.swappedBy'] === 'icon' && !('a.swappedBy' in vread.variants[1].set),
      JSON.stringify(vread));
    const lread = { anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon/star' }, b: { kind: 'instance', parent: 'root', component: 'Icon/star_filled' } }, variants: [] };
    propSwaps(tp(), { icon: { instance: 'Icon', swaps: ['a'] }, iconSelected: { instance: 'Icon (selected)', swaps: ['b'] } }, lread, ta, {});
    ok('propSwaps: a layer one argument alone swaps is given no swappedBy', !('swappedBy' in lread.anatomy.a) && !('swappedBy' in lread.anatomy.b), JSON.stringify(lread));
    // (review) a variant fixing a shared layer at a glyph neither gives hands it back (swappedBy none), or the base's
    // driver carries in; a slot's placed glyph drives as a string's does; a layer a variant adds is given its driver
    const fread = { ...structuredClone(tread), variants: [{ when: { selected: true }, set: { 'a.component': 'Icon/moon', 'a.key': 'k3' } }] };
    propSwaps(tp(), tl, fread, ta, {});
    ok('propSwaps (review): a variant setting a shared layer to a glyph neither argument gives hands it back from both (swappedBy null)',
      fread.anatomy.a.swappedBy === 'icon' && fread.variants[0].set['a.swappedBy'] === null, JSON.stringify(fread));
    const sread = structuredClone(tread);
    propSwaps({ icon: { type: 'string', code: 'icon' }, iconSelected: { type: 'slot', code: 'iconSelected', placed: true } }, tl, sread, { icon: 'Icon/star' }, { iconSelected: { placed: 'Icon/star_filled' } });
    ok('propSwaps (review): a slot whose placed glyph a shared layer holds drives it as a string argument does',
      sread.anatomy.a.swappedBy === 'icon' && sread.anatomy.b.swappedBy === 'iconSelected', JSON.stringify(sread));
    const aread = { ...structuredClone(tread), variants: [{ when: { selected: true }, add: { c: { kind: 'instance', parent: 'root', component: 'Icon/star_filled' } } }] };
    propSwaps(tp(), { icon: { instance: 'Icon', swaps: ['a', 'b', 'c'] }, iconSelected: { instance: 'Icon (selected)', swaps: ['a', 'b', 'c'] } }, aread, ta, {});
    ok('propSwaps (review): a shared layer a variant adds is given the driver whose glyph it holds',
      aread.variants[0].add.c.swappedBy === 'iconSelected' && aread.anatomy.a.swappedBy === 'icon', JSON.stringify(aread)); }
  // an icon merged from a swap per size says each, by contract key (to-markup's merged icon): each swap under its key
  { const mq = () => ({ icon: { type: 'string', code: 'icon' } });
    const ml = { icon: [{ instance: 'Icon (16)', key: 'icon16', swaps: ['icon'] }, { instance: 'Icon (20)', key: 'icon20', swaps: ['icon'] }] };
    const q = mq(), took = propSwaps(q, ml, read, args, argTypes);
    const keyless = mq(); propSwaps(keyless, { icon: [{ instance: 'Icon (16)', swaps: ['icon'] }, { instance: 'Icon (20)', key: 'icon20', swaps: ['icon'] }] }, read, args, argTypes);
    const held = { ...mq(), icon16: { type: 'boolean', code: 'other' } }; propSwaps(held, ml, read, args, argTypes);
    ok('propSwaps: a merged icon is each swap it says, under its contract key, the code prop gone; a list missing a key, or a key another prop holds, is left',
      took && !('icon' in q) && JSON.stringify(q.icon16) === JSON.stringify({ type: 'instance', figma: 'Icon (16)', swaps: ['icon'], code: 'icon' }) && q.icon20.figma === 'Icon (20)' && q.icon20.code === 'icon'
      && keyless.icon.type === 'string' && held.icon.type === 'string' && held.icon16.type === 'boolean', JSON.stringify([q, keyless, held])); }
  ok('propSwaps: content read placed is a swap only where its layer draws the component its control says', (() => { const q = props(); propSwaps(q, said, read, args, { slot: { placed: 'Other' } }); return q.slot.type === 'slot'; })());
  // and propNames names no argument the module says is a swap: propSwaps names it, where the reading bears it out
  const q = { slot: { type: 'slot', code: 'slot' }, icon: { type: 'string', code: 'icon' } };
  ok('propNames: an argument the module says is a swap is left to propSwaps, a slot or a text', propNames(q, said) === false && !q.slot.figma && !q.icon.figma);
}

{
  // each mark the module names as a design component, with its key (to-markup's `glyphs`): that component's instance, read
  // from the code, as a variant changing its glyph to another the module names; a glyph the module does not name is left
  const read = { anatomy: { root: { kind: 'container' }, icon: { kind: 'graphic', parent: 'root', asset: 'Icon/plus', background: 'Ink' }, logo: { kind: 'graphic', parent: 'root', asset: 'Logo' } },
    variants: [{ when: { alert: true }, set: { 'icon.asset': 'Icon/warn' } }, { when: { big: true }, add: { mark: { kind: 'graphic', parent: 'root', asset: 'Icon/plus' } } }, { when: { odd: true }, set: { 'icon.asset': 'Icon/other' } }] };
  const out = labelGlyphs(read, { 'Icon/plus': 'kp', 'Icon/warn': 'kw' });
  const icon = read.anatomy.icon;
  ok('labelGlyphs: a mark the module names is that component\'s instance with its key, its colour kept for the reading to judge; a variant\'s glyph it names, that component; one it does not, left',
    out.size === 2 && out.has(icon) && icon.kind === 'instance' && icon.component === 'Icon/plus' && icon.key === 'kp' && !('asset' in icon) && icon.background === 'Ink'
    && read.anatomy.logo.kind === 'graphic' && read.variants[0].set['icon.component'] === 'Icon/warn' && read.variants[0].set['icon.key'] === 'kw' && !('icon.asset' in read.variants[0].set)
    && read.variants[1].add.mark.kind === 'instance' && read.variants[2].set['icon.asset'] === 'Icon/other', JSON.stringify(read));
  // a holder passes a placed component its glyph by the design's spelling of a swap's value (menu): the one glyph the
  // module names whole that ends so (Icons/menu); one two end so, none
  const bare = { anatomy: { root: { kind: 'container' }, a: { kind: 'graphic', parent: 'root', asset: 'menu' }, b: { kind: 'graphic', parent: 'root', asset: 'star' } }, variants: [] };
  labelGlyphs(bare, { 'Icons/menu': 'km', 'Icons/star': 'k1', 'Other/star': 'k2' });
  ok('labelGlyphs: a mark by its bare name is the one glyph the module names whole that ends so; one two end so is left',
    bare.anatomy.a.kind === 'instance' && bare.anatomy.a.component === 'Icons/menu' && bare.anatomy.a.key === 'km' && bare.anatomy.b.kind === 'graphic', JSON.stringify(bare));
  // a variant drawing as a mark the very component the base places there (a read-only field's chevron): the instance still
  const ro = { anatomy: { root: { kind: 'container' }, chev: { kind: 'instance', parent: 'root', component: 'Chevron', key: 'kc' } },
    variants: [{ when: { state: 'read-only' }, set: { 'chev.kind': 'graphic', 'chev.asset': 'Chevron', 'chev.key': null, 'chev.background': 'Grey' } }, { when: { state: 'x' }, set: { 'chev.kind': 'graphic', 'chev.asset': 'Other' } }] };
  labelGlyphs(ro, { Chevron: 'kc', Other: 'ko' });
  // (and the same where a variant adds the instance: the set at a when that agrees with the add's)
  const roAdd = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { menu: true }, add: { chev: { kind: 'instance', parent: 'root', component: 'Chevron', key: 'kc' } } },
    { when: { menu: true, state: 'read-only' }, set: { 'chev.kind': 'graphic', 'chev.asset': 'Chevron', 'chev.key': null } }] };
  labelGlyphs(roAdd, { Chevron: 'kc' });
  ok('labelGlyphs: a variant drawing as a mark the component a variant adds there keeps that instance',
    JSON.stringify(roAdd.variants[1].set) === '{}', JSON.stringify(roAdd.variants));
  // (but not where another add the set lands on places another component there: left as read)
  const roTwo = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { menu: true }, add: { chev: { kind: 'instance', parent: 'root', component: 'Chevron', key: 'kc' } } },
    { when: { tall: true }, add: { chev: { kind: 'instance', parent: 'root', component: 'Arrow', key: 'ka' } } },
    { when: { state: 'read-only' }, set: { 'chev.kind': 'graphic', 'chev.asset': 'Chevron', 'chev.key': null } }] };
  labelGlyphs(roTwo, { Chevron: 'kc' });
  ok('labelGlyphs: a variant drawing as a mark one component where another add it lands on places another is left as read',
    roTwo.variants[2].set['chev.kind'] === 'graphic' && roTwo.variants[2].set['chev.asset'] === 'Chevron', JSON.stringify(roTwo.variants));
  ok('labelGlyphs: a variant that draws the base\'s own component as a mark keeps the instance, its colour as read; a mark of another is left',
    JSON.stringify(ro.variants[0].set) === JSON.stringify({ 'chev.background': 'Grey' }) && ro.variants[1].set['chev.kind'] === 'graphic', JSON.stringify(ro.variants));
  // a mark a variant adds (icon: true) whose glyph another variant changes (selected: false, icon: true): that variant's
  // glyph the module names is that component with its key, as a base mark's; at a when no add of it holds, left; where
  // one add the set lands on is a mark the module does not name, left, so the difference shows
  const added = { anatomy: { root: { kind: 'container' } },
    variants: [{ when: { icon: true }, add: { m: { kind: 'graphic', parent: 'root', asset: 'Icons/check' } } },
      { when: { selected: false, icon: true }, set: { 'm.asset': 'Icons/close' } }, { when: { icon: false }, set: { 'm.asset': 'Icons/close' } },
      { when: { big: true }, add: { n: { kind: 'graphic', parent: 'root', asset: 'Icons/check' } } }, { when: { wide: true }, add: { n: { kind: 'graphic', parent: 'root', asset: 'Logo' } } },
      { when: { big: true, wide: true }, set: { 'n.asset': 'Icons/close' } }] };
  labelGlyphs(added, { 'Icons/check': 'kc', 'Icons/close': 'kx' });
  ok('labelGlyphs: a variant changing the glyph of a mark a variant adds, at a when the add holds, is that component with its key; elsewhere, or over a mark not named, left',
    added.variants[0].add.m.kind === 'instance' && added.variants[1].set['m.component'] === 'Icons/close' && added.variants[1].set['m.key'] === 'kx' && !('m.asset' in added.variants[1].set)
    && added.variants[2].set['m.asset'] === 'Icons/close' && added.variants[5].set['n.asset'] === 'Icons/close' && !('n.component' in added.variants[5].set), JSON.stringify(added.variants));
  // (a set whose when leaves the add's prop open (selected: false, the add at icon: true) may meet the add: read so)
  const open = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { icon: true }, add: { m: { kind: 'graphic', parent: 'root', asset: 'Icons/check' } } }, { when: { selected: false }, set: { 'm.asset': 'Icons/close' } }] };
  labelGlyphs(open, { 'Icons/check': 'kc', 'Icons/close': 'kx' });
  ok('labelGlyphs: a set whose when leaves the add\'s prop open lands on that add: the component with its key',
    open.variants[1].set['m.component'] === 'Icons/close' && open.variants[1].set['m.key'] === 'kx' && !('m.asset' in open.variants[1].set), JSON.stringify(open.variants));
  // (an instance given a glyph by a swap, the glyph drawn inside it as that component: the swap's key beside it, so a
  // markup written from the reading passes it on; a value no child draws, or a words prop, keyed none)
  const swapKeyed = { anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon', with: { '<icon>': 'Cross', label: 'Plus' } }, 'icon/cross': { kind: 'graphic', parent: 'icon', asset: 'Cross' } },
    variants: [{ when: { open: true }, add: { more: { kind: 'instance', parent: 'root', component: 'Icon', with: { '<icon>': 'Plus' } }, 'more/plus': { kind: 'graphic', parent: 'more', asset: 'Plus' }, 'icon/plus': { kind: 'graphic', parent: 'icon', asset: 'Plus' } } },
      { when: { open: false }, set: { 'icon.with': { '<icon>': 'Plus' } } },
      { when: { open: false, big: true }, set: { 'icon.with': { '<icon>': 'Plus' }, 'icon/cross.asset': 'Plus' } }] };
  labelGlyphs(swapKeyed, { Cross: 'kx', Plus: 'kp' });
  ok('labelGlyphs: a swap whose glyph is drawn inside the instance as that component records its key (withKeys), in the base, an add and a set; a value nothing inside draws keyed none, never the base\'s key (review: nor by a child only a variant that cannot hold with it adds)',
    JSON.stringify(swapKeyed.anatomy.icon.withKeys) === '{"<icon>":"kx"}' && JSON.stringify(swapKeyed.variants[0].add.more.withKeys) === '{"<icon>":"kp"}'
    && JSON.stringify(swapKeyed.variants[1].set['icon.withKeys']) === '{}' && JSON.stringify(swapKeyed.variants[2].set['icon.withKeys']) === '{"<icon>":"kp"}', JSON.stringify(swapKeyed));
  // (2026-12-21: a slot given a component that is no glyph, a navigation's header, content and footer: its key beside the
  // swap, or a markup written from the reading draws the slot empty; to-markup swappedIn matches by key alone)
  const slots = () => { const it = (component, key, parent = 'nav') => ({ kind: 'instance', parent, component, key }); return { anatomy: { root: { kind: 'container' },
    nav: { ...it('Nav', 'kn', 'root'), with: { 'slot <Header>': 'Head', 'slot <Content>': 'List', 'slot <Footer>': 'Foot', 'slot <Aside>': 'Twin', 'slot <Deep>': 'Badge', title: 'Head' } },
    'nav/a': it('Parts/Head', 'kh'), 'nav/box': { kind: 'container', parent: 'nav' }, 'nav/box/b': it('List', 'kl', 'nav/box'), 'nav/c': it('Foot (remote ab12cd)', 'kf'),
    'nav/d': it('Twin', 'k1'), 'nav/e': it('Twin', 'k2'), 'nav/a/f': it('Badge', 'kb', 'nav/a') },
  variants: [{ when: { alt: true }, set: { 'nav.with': { 'slot <Header>': 'Other' }, 'nav/a.component': 'Other', 'nav/a.key': 'ko' } }] }; };
  const asSwaps = { swapsAt: (e, f) => (e.component === 'Nav' && f.startsWith('slot ') ? ['', 'box'] : null), nameOf: (e) => (e.component === 'Foot (remote ab12cd)' ? 'Foot' : e.component) };
  const slotted = slots(), unsaid = slots(); labelGlyphs(slotted, {}, asSwaps); labelGlyphs(unsaid, {});
  ok('labelGlyphs: a slot given a component drawn inside the instance, in a box of its own or by its Figma name, records its key, a variant\'s too; two of the name with two keys, one inside an instance placed there, and words that are no swap, none',
    JSON.stringify(slotted.anatomy.nav.withKeys) === '{"slot <Header>":"kh","slot <Content>":"kl","slot <Footer>":"kf"}' && JSON.stringify(slotted.variants[0].set['nav.withKeys']) === '{"slot <Header>":"ko"}'
    && !unsaid.anatomy.nav.withKeys, JSON.stringify([slotted.anatomy.nav.withKeys, slotted.variants, unsaid.anatomy.nav]));
  // (2026-12-21, two reviews: a swap's key told by what one combination draws is stated at others too, where a variant's
  // keys stand beside the values another gives: told by the instance, the prop and the value alone, it is right at each)
  { const part = (component, key, parent = 'nav') => ({ kind: 'instance', parent, component, key }), K = (o) => JSON.stringify(o);
    const nav = (variants, more = {}) => ({ anatomy: { root: { kind: 'container' }, nav: { ...part('Nav', 'kn', 'root'), with: { slot: 'Card' } }, 'nav/a': part('A/Card', 'k1'), ...more }, variants });
    const at = { swapsAt: (e, f) => (e.component === 'Nav' && f === 'slot' ? [''] : e.component === 'Nav2' && f === 'alt' ? [''] : null) };
    const read = (r, o = at, g = {}) => { labelGlyphs(r, g, o); return r; }, said = (r, i = 0) => K((r.variants[i].set || {})['nav.withKeys']);
    const at2 = (r) => [{}, { a: true }, { b: true }, { a: true, b: true }].map((w) => { const e = expand(r, w); return [e.nav.with, e.nav.withKeys || {}, Object.entries(e).filter(([, x]) => x.parent === 'nav').map(([, x]) => x.key)]; });
    const two = [[{ when: { v: 1 }, remove: ['nav/a'], add: { 'nav/b': part('B/Card', 'k2') }, set: { 'nav.with': { slot: 'Card' } } }], [{ when: { v: 1 }, remove: ['nav/a'], add: { 'nav/b': part('B/Card', 'k2') } }],
      [{ when: { v: 1 }, set: { 'nav/a.component': 'B/Card', 'nav/a.key': 'k2' } }], [{ when: { a: true }, set: { 'nav/a.component': 'B/Card', 'nav/a.key': 'k2' } }, { when: { b: true }, set: { 'nav.with': { slot: 'Card', title: 'x' } } }]].map((v) => read(nav(v)));
    ok('labelGlyphs: a name two components drawn in the swap\'s place answer to, whichever variant draws the other, is keyed at no combination', two.every((r) => !K(r).includes('withKeys')), K(two));
    const moves = [[{ when: { a: true }, set: { 'nav.with': { slot: 'Row' }, 'nav/a.component': 'Row', 'nav/a.key': 'k3' } }, { when: { b: true }, set: { 'root.width': 10 } }], [{ when: { a: true }, set: { 'nav.with': { slot: 'Row' }, 'nav/a.component': 'Row', 'nav/a.key': 'k3' } }, { when: { b: true }, remove: ['nav/a'] }]].map((v) => read(nav(v)));
    ok('labelGlyphs: a variant that swaps the part and its value states that one\'s key, wherever it holds with another', moves.every((r) => at2(r).every(([w, k]) => k.slot === { Card: 'k1', Row: 'k3' }[w.slot])), K(moves.map(at2)));
    // (a value two keys answer to, given back by a variant that holds over one whose value is keyed)
    const back = read(nav([{ when: { a: true }, set: { 'nav.with': { slot: 'Row' }, 'nav/a.component': 'Row', 'nav/a.key': 'k3' } }, { when: { a: true, b: true }, set: { 'nav.with': { slot: 'Card' }, 'nav/a.component': 'A/Card', 'nav/a.key': 'k1' } }, { when: { b: true }, set: { 'nav/a.component': 'B/Card', 'nav/a.key': 'k2' } }]));
    ok('labelGlyphs: a value no key can be told for is stated keyed none where another variant that holds with it states a key', K(at2(back).map(([, k]) => k)) === '[{},{"slot":"k3"},{},{}]', K(at2(back)));
    // (two swaps in one place, one part hidden by a variant that changes no prop)
    const g = (asset) => ({ kind: 'graphic', parent: 'nav', asset }), pair = { anatomy: { root: { kind: 'container' }, nav: { ...part('Nav', 'kn', 'root'), with: { lead: 'Plus', trail: 'Cross' } }, 'nav/l': g('Plus'), 'nav/t': g('Cross') },
      variants: [{ when: { a: true }, set: { 'nav.with': { lead: 'Plus', trail: 'Check' }, 'nav/t.asset': 'Check' } }, { when: { b: true }, remove: ['nav/l'] }] };
    read(pair, { swapsAt: () => [''] }, { Plus: 'kp', Cross: 'kx', Check: 'kc' });
    ok('labelGlyphs: two glyphs swapped in one place, one hidden by a variant that changes no prop: each value keeps its own key at every combination', at2(pair).every(([w, k]) => k.lead === 'kp' && k.trail === { Cross: 'kx', Check: 'kc' }[w.trail]), K(at2(pair)));
    const host = read(nav([{ when: { v: 1 }, set: { 'nav.component': 'Nav2', 'nav.key': 'kn2', 'nav.with': { alt: 'Card' } } }]));
    ok('labelGlyphs: a variant that swaps the instance itself has its props judged by the component it leaves there', said(host) === '{"alt":"k1"}', K(host.variants));
    const hidden = read(nav([{ when: { v: 1 }, remove: ['nav/a'], set: { 'nav.with': { slot: 'Card', title: 'x' } } }]));
    ok('labelGlyphs: a value a variant keeps, with nothing drawn in its place there, keeps its key', said(hidden) === '{"slot":"k1"}', K(hidden.variants));
    const box = { 'nav/box': { kind: 'container', parent: 'nav' }, 'nav/box/f': part('Fixed/Card', 'k9', 'nav/box') };
    const fixed = nav([], box); delete fixed.anatomy['nav/a']; read(fixed);
    const beside = read(nav([], box));
    ok('labelGlyphs: a part of the name outside the swap\'s own places keys nothing, and hides no key', !fixed.anatomy.nav.withKeys && K(beside.anatomy.nav.withKeys) === '{"slot":"k1"}', K([fixed.anatomy, beside.anatomy]));
    const deep = () => ({ anatomy: { nav: { ...part('Nav', 'kn', 'root'), with: { slot: 'Plus' } }, 'nav/box': { kind: 'container', parent: 'nav' }, 'nav/box/g': { kind: 'graphic', parent: 'nav/box', asset: 'Plus' } }, variants: [] });
    ok('labelGlyphs: a glyph in a box of the instance\'s keys the swap only where its component says it swaps there', !read(deep(), {}, { Plus: 'kp' }).anatomy.nav.withKeys && K(read(deep(), { swapsAt: () => ['box'] }, { Plus: 'kp' }).anatomy.nav.withKeys) === '{"slot":"kp"}');
    const round = read(nav([], { x: { kind: 'container', parent: 'y' }, y: { kind: 'container', parent: 'x' }, 'x/c': part('Card', 'k5', 'x') }));
    ok('labelGlyphs: parts whose parents go round hold nothing up', K(round.anatomy.nav.withKeys) === '{"slot":"k1"}');
    // (what main() passes: the placed component's own contract says the places, and a copied key is tagged as its part's is)
    const Nav = { props: { a: { type: 'instance', figma: 'slot', swaps: ['a', 'box/deep/b'] }, t: { type: 'text', figma: 'title' } } }, lib = { 'A/Card (remote ab12cd)': 'k1' };
    const asked = (fromCode, A) => swapReading((n, k) => (n === 'Nav' && k === 'kn' ? Nav : null), { 'A/Card (remote ab12cd)': 'A/Card' }, fromCode, lib, A), { swapsAt } = asked({}, assistsOf());
    ok('swapReading: the boxes a placed component\'s contract swaps a component in, a prop spelt with its id too; no swap, or no contract, null',
      K(swapsAt(part('Nav', 'kn'), 'slot#1:2')) === '["","box/deep"]' && swapsAt(part('Nav', 'kn'), 'title') === null && swapsAt(part('Nav', 'other'), 'slot') === null);
    const tags = (fromCode) => { const A = assistsOf(), r = nav([]); r.anatomy['nav/a'] = { kind: 'instance', parent: 'nav', component: 'A/Card (remote ab12cd)' };
      keyInstances(r.anatomy, fromCode, lib, A); labelGlyphs(r, {}, asked(fromCode, A)); return [r.anatomy.nav.withKeys, A.out()]; };
    ok('swapReading: a key copied from a part whose key the library gave is a placed-key borrowing too; one the placed module declares is not',
      K(tags({})) === '[{"slot":"k1"},{"placed-key":["anatomy.nav.withKeys.slot","anatomy.nav/a.key"]}]' && K(tags(lib)) === '[{"slot":"k1"},{}]', K([tags({}), tags(lib)])); }
  // (2026-12-22, a review's probes: the forms the variants give a part together, never one variant's alone)
  { const it = (component, key, parent = 'nav') => ({ kind: 'instance', parent, component, key }), K = (o) => JSON.stringify(o), box = { 'nav/box': { kind: 'container', parent: 'nav' } };
    const nav = (parts, variants, w = { slot: 'Card' }) => ({ anatomy: { root: { kind: 'container' }, nav: { ...it('Nav', 'kn', 'root'), with: w }, ...parts }, variants }), at = { swapsAt: (e, f) => (e.component === 'Nav' && f === 'slot' ? [''] : null) };
    const keys = (r, o = at, g = {}) => { labelGlyphs(r, g, o); return [{}, { a: true }, { b: true }, { a: true, b: true }].map((w) => (expand(r, w).nav.withKeys || {}).slot || null); };
    const turned = { when: { a: true }, set: { 'nav/x.component': 'B/Card', 'nav/x.key': 'k2' } }, moved = { when: { b: true }, set: { 'nav/x.parent': 'nav' } };
    const other = () => ({ ...structuredClone(box), 'nav/x': it('Z/Other', 'kz', 'nav/box') });
    const split = [keys(nav(other(), structuredClone([turned, moved]))), keys(nav(other(), structuredClone([moved, turned]))), keys(nav({ 'nav/a': it('A/Card', 'k1'), ...other() }, [structuredClone(turned), { ...structuredClone(moved), remove: ['nav/a'] }]))];
    ok('labelGlyphs: a part one variant turns into the component and another moves into the slot is the slot\'s where both hold, its key told; with another of the name drawn there at the default, none told',
      split[0][3] === 'k2' && split[1][3] === 'k2' && split[2].every((k) => k === null), K(split));
    const alone = keys(nav({ ...structuredClone(box), 'nav/x': it('A/Card', 'k1') }, [{ when: { a: true }, set: { 'nav/x.component': 'B/Card', 'nav/x.key': 'k2', 'nav/x.parent': 'nav/box' } }]));
    ok('labelGlyphs: a part one variant both turns into another of the name and moves out of the slot hides no key', alone[0] === 'k1', K(alone));
    // (a slot hidden beside a part its component draws itself, of the slot's name; the slot drawn too; and no slot there)
    const Nav = { props: { s: { type: 'instance', figma: 'slot', swaps: ['a'] } }, anatomy: { a: it('D/Blank', 'k0', 'root'), f: it('F/Card', 'k9', 'root') } }, asks = swapReading((n) => (n === 'Nav' ? Nav : null), {}, {}, {}, assistsOf());
    const twin = [keys(nav({ 'nav/f': it('F/Card', 'k9') }, []), asks), keys(nav({ 'nav/f': it('F/Card', 'k9'), 'nav/a': it('A/Card', 'k1') }, []), asks)];
    ok('labelGlyphs: a part the placed component draws itself keys no slot of its name, hidden or drawn beside it', twin[0].every((k) => k === null) && twin[1].every((k) => k === 'k1'), K(twin));
    // (a glyph and another of its name: a component, a mark the module does not name; and a words prop of the glyph's name)
    const mark = () => ({ 'nav/g': { kind: 'graphic', parent: 'nav', asset: 'Icons/menu' } }), icons = { 'Icons/menu': 'km' }, to = (e) => [{ when: { a: true }, remove: ['nav/g'], add: { 'nav/m': e } }];
    const menu = [keys(nav(mark(), [], { slot: 'menu' }), at, icons), keys(nav(mark(), to(it('Other/menu', 'ko')), { slot: 'menu' }), at, icons), keys(nav(mark(), to({ kind: 'graphic', parent: 'nav', asset: 'Other/menu' }), { slot: 'menu' }), at, icons), keys(nav(mark(), to(it('Other/menu', 'ko')), { slot: 'menu' }), {}, icons)];
    ok('labelGlyphs: a glyph\'s key is told where every variant draws that glyph; one that draws another of the name there, a component or a mark, none', menu[0].every((k) => k === 'km') && menu.slice(1).every((m) => m.every((k) => k === null)), K(menu));
    const unplaced = [keys(nav(mark(), [], { slot: 'menu' }), { swapsAt: () => [] }, icons), keys(nav({ 'nav/a': it('A/Card', 'k1') }, []), { swapsAt: () => [] }, icons)];
    ok('labelGlyphs: a swap whose component says no layer of it is keyed by a glyph drawn as the instance\'s own child, by no other part', unplaced[0].every((k) => k === 'km') && unplaced[1].every((k) => k === null), K(unplaced));
    const words = nav(mark(), [], { slot: 'menu', title: 'menu' }); labelGlyphs(words, icons, at);
    ok('labelGlyphs: a words prop of a glyph\'s name is keyed none', K(words.anatomy.nav.withKeys) === '{"slot":"km"}', K(words.anatomy.nav)); }
  // (the placed component is asked of a prop once for each component the part is, however many variants give it a value:
  // asked again at each, 300 variants of 100 parts took seconds)
  { let asked = 0; const it = (component, key, parent) => ({ kind: 'instance', parent, component, key }), many = { anatomy: { root: { kind: 'container' }, nav: { ...it('Nav', 'kn', 'root'), with: { slot: 'T0' } }, 'nav/a': it('X/T0', 'x0', 'nav') },
      variants: Array.from({ length: 60 }, (_, i) => ({ when: { n: i + 1 }, set: { 'nav.with': { slot: `T${i + 1}` }, 'nav/a.component': `X/T${i + 1}`, 'nav/a.key': `x${i + 1}` } })) };
    labelGlyphs(many, {}, { swapsAt: () => { asked++; return ['']; } });
    ok('labelGlyphs: many variants giving one slot its values ask its component of the slot once, each value its own key', asked === 1 && many.variants.every((v, i) => v.set['nav.withKeys'].slot === `x${i + 1}`), String(asked)); }
  // (2026-12-22: hand-chosen cases let a wrong key reach review twice. Small contracts drawn at random from one seed, each
  // combination of their variants drawn with expand(): every key told is the key of what the swap's place draws there)
  { let seed = 20261222; const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; }, one = (l) => l[rnd(l.length)];
    const LIB = [['X/Card', 'k1'], ['Y/Card', 'k2'], ['X/Row', 'k3'], ['X/Tile', 'k4']], glyphs = Object.fromEntries(LIB), P = ['a', 'b', 'c'], places = { slot: [''], slot2: ['box'], both: ['', 'box'] };
    const Nav = { props: Object.fromEntries(Object.keys(places).map((f) => [f, { type: 'instance', figma: f, swaps: places[f].map((d) => (d ? `${d}/s` : 's')) }])), anatomy: { f: it0('X/Card', 'k9') } };
    function it0(component, key, parent = 'root') { return { kind: 'instance', parent, component, key }; }
    const bare = (n) => n.split('/')[1], wrong = []; let told = 0, mixed = 0;
    const inside = (glyph) => { const [n, k] = one(LIB), parent = one(['nav', 'nav/box']); return glyph ? { kind: 'graphic', parent, asset: n } : it0(n, k, parent); };
    for (let i = 0; i < 1500; i++) {
      const glyph = rnd(3) === 0, ids = ['nav/p', 'nav/q'], given = () => ({ ...Object.fromEntries(Object.keys(places).filter(() => rnd(2)).map((f) => [f, bare(one(LIB)[0])])), title: bare(one(LIB)[0]) });
      const r = { props: Object.fromEntries(P.map((p) => [p, { type: 'boolean', default: false }])), variants: [], anatomy: { root: { kind: 'container' }, nav: { ...it0('Nav', 'kn'), with: given() }, 'nav/box': { kind: 'container', parent: 'nav' }, ...(rnd(4) === 0 && { 'nav/f': it0('X/Card', 'k9', 'nav') }) } };
      for (const id of ids) if (rnd(4)) r.anatomy[id] = inside(glyph);
      for (let j = 1 + rnd(4); j > 0; j--) {
        const v = { when: Object.fromEntries(P.filter(() => rnd(2)).map((p) => [p, rnd(4) > 0])), set: {} };
        if (rnd(4) === 0) v.combination = true;
        if (rnd(2)) v.set['nav.with'] = given();
        for (const id of ids) { const what = rnd(7), [n, k] = one(LIB);
          if (what === 0) (v.remove ||= []).push(id); else if (what === 1) (v.add ||= {})[id] = inside(glyph); else if (what === 2) v.set[`${id}.parent`] = one(['nav', 'nav/box']);
          else if (what < 5) { if (glyph) v.set[`${id}.asset`] = n; else { v.set[`${id}.component`] = n; v.set[`${id}.key`] = k; } } }
        if (Object.keys(v.when).length) r.variants.push(v);
      }
      const src = JSON.stringify(r); labelGlyphs(r, glyph ? glyphs : {}, swapReading((n) => (n === 'Nav' ? Nav : null), {}, {}, {}, { add() {} }));
      for (let m = 0; m < 8; m++) { const w = { a: !!(m & 1), b: !!(m & 2), c: !!(m & 4) }, x = expand(r, w);
        for (const [f, key] of Object.entries(x.nav.withKeys || {})) {
          const there = Object.entries(x).filter(([id, e]) => id !== 'nav/f' && (places[f] || []).some((d) => e.parent === (d ? `nav/${d}` : 'nav')) && bare(e.component || e.asset || '/') === x.nav.with[f]);
          told++; if (there.length) mixed++;
          // (nothing of the name drawn there: the key is still the value's own, one the contract draws)
          if (!places[f] || (there.length ? there.some(([, e]) => e.key !== key) : key === 'k9' || bare((LIB.find(([, k]) => k === key) || ['/'])[0]) !== x.nav.with[f])) wrong.push({ w, f, key, there, src });
        } }
    }
    wrong.sort((x, y) => x.src.length - y.src.length);
    ok('labelGlyphs: over random contracts, each key told is the key of what the swap\'s place draws at every combination of the variants', !wrong.length && mixed > 2000, `${wrong.length} wrong of ${told} told, ${mixed} drawn; the smallest: ${JSON.stringify(wrong[0])}`); }
  ok('labelGlyphs: a module that names no glyph reads none', labelGlyphs({ anatomy: { a: { kind: 'graphic', asset: 'toString' } }, variants: [] }, undefined).size === 0);
  // a said mark the code sets no colour on of its own takes the colour around it: taken off, everywhere; one it colours kept
  const col = { anatomy: { root: { kind: 'container' }, a: { kind: 'graphic', parent: 'root', asset: 'Icon/plus', background: 'Ink' }, b: { kind: 'graphic', parent: 'root', asset: 'Icon/warn', background: 'Red' } },
    variants: [{ when: { x: true }, set: { 'a.background': 'Grey', 'b.background': 'Pink' }, add: { c: { kind: 'graphic', parent: 'root', asset: 'Icon/plus', background: 'Ink' } } }] };
  const saidCol = labelGlyphs(col, { 'Icon/plus': 'kp', 'Icon/warn': 'kw' });
  const tookCol = ownGlyphColour(col, saidCol, new Set(['b']));
  const kinds = { anatomy: { root: { kind: 'container' }, a: { kind: 'graphic', parent: 'root', asset: 'Icon/plus', background: 'Ink' } },
    variants: [{ when: { y: true }, set: { 'a.kind': 'graphic', 'a.asset': 'Logo', 'a.background': 'Brand' } }] };
  ownGlyphColour(kinds, labelGlyphs(kinds, { 'Icon/plus': 'kp' }));
  ok('ownGlyphColour (review): a variant that draws another mark there keeps its colour', kinds.variants[0].set['a.background'] === 'Brand' && !('background' in kinds.anatomy.a), JSON.stringify(kinds));
  ok('ownGlyphColour: a said mark the code colours none of its own loses the colour read around it, in the base, a variant\'s set and its added layers; one it colours keeps its own',
    tookCol && !('background' in col.anatomy.a) && !('a.background' in col.variants[0].set) && !('background' in col.variants[0].add.c) && col.anatomy.b.background === 'Red' && col.variants[0].set['b.background'] === 'Pink'
    && ownGlyphColour(col, saidCol, new Set(['b'])) === false, JSON.stringify(col));
  // the real page's shape (a project's button, 2026-12-20): a chevron mark a variant adds (iconAfter), said, no colour of the
  // code's own, read currentColor (markInherits: its paint the keyword, the design's glyph currentColor): kept, else the
  // drawing's main colour (color/icon) came back on its glyph (markColourInside, modesInside)
  { const chev = { kind: 'instance', parent: 'container/after', order: 0, width: 12, height: 12, background: 'currentColor', component: 'Chevron down', key: 'kc' };
    const kw = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { iconAfter: true }, add: { 'container/after/chevronDown': chev } },
      { when: { iconAfter: true, appearance: 'primary' }, set: { 'container/after/chevronDown.background': 'currentColor', 'container/after/chevronDown.modes': { h: 'primary' } } }] };
    ownGlyphColour(kw, new Set([chev]), new Set(), new Set(['container/after/chevronDown']));
    ok('ownGlyphColour: a said mark read as the keyword currentColor (the code\'s own paint, markInherits) keeps it, in an added layer and a variant\'s set',
      chev.background === 'currentColor' && kw.variants[1].set['container/after/chevronDown.background'] === 'currentColor', JSON.stringify(kw));
    // (review: kept by where the keyword came from, markInherits' ids, never by its value: a keyword keywordFill wrote on
    // a mark's box, with no look at the design, is the colour around it and goes)
    const kf = { ...chev }, other = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { iconAfter: true }, add: { 'container/after/chevronDown': kf } },
      { when: { iconAfter: true, appearance: 'primary' }, set: { 'container/after/chevronDown.background': 'currentColor' } }] };
    ownGlyphColour(other, new Set([kf]));
    ok('ownGlyphColour (review): a said mark\'s keyword markInherits did not read is the colour around it, taken off in an added layer and a variant\'s set',
      !('background' in kf) && !('container/after/chevronDown.background' in other.variants[1].set), JSON.stringify(other)); }
  // (review: the three steps in the order the reader runs them: ownGlyphColour keeps markInherits' keyword, markColourInside
  // puts it on the drawing's glyph, and modesInside lays no main colour (color/icon) over it)
  { const main = { component: 'Chev', props: {}, anatomy: { root: { kind: 'container', width: 16 }, box: { kind: 'container', parent: 'root', width: 16 }, 'box/glyph': { kind: 'graphic', parent: 'box', background: 'C/icon', collections: { 'C/icon': 'Col' }, width: 16 } }, variants: [] };
    const mains = (n) => (n === 'Chev' ? main : null), atP = (m) => m.anatomy;
    const run = (inh) => { const mark = { kind: 'instance', parent: 'root', component: 'Chev', width: 12, background: 'currentColor', key: 'kc' };
      const r = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { i: true }, add: { 'root/mark': mark } }] };
      ownGlyphColour(r, new Set([mark]), new Set(), inh); markColourInside(r, mains, atP); modesInside(r, mains, atP); return r; };
    const kept = run(new Set(['root/mark'])), gone = run(new Set()), g = kept.variants[0].add['root/mark/box/glyph'];
    ok('ownGlyphColour → markColourInside → modesInside: markInherits\' keyword ends on the drawing\'s glyph, never the main\'s colour; one it did not read leaves none',
      g && g.background === 'currentColor' && !('collections' in g) && !('background' in kept.variants[0].add['root/mark'])
      && !JSON.stringify(gone).includes('currentColor') && !JSON.stringify(gone).includes('C/icon'), JSON.stringify([kept, gone])); }
  // (review of 8fd55c58a: whether a box's keyword is markInherits' alone is decided per render, on the one set ownGlyphColour
  // runs over, and on the self leg only: another leg runs no ownGlyphColour, so keywordFill reads a mark's box there, and
  // a mark the module names no glyph for keeps keywordFill's keyword on the self leg too, as ownGlyphColour never sees it)
  { const glyphs = { 'Icons/chevron-down': 'kc' }, said = { kind: 'graphic', asset: 'chevron-down' }, unsaid = { kind: 'graphic', asset: 'Logo' };
    ok('glyphKeywordByDesign: a said glyph on the self leg is markInherits\' to decide; on the second leg, or a mark no glyph the module names, keywordFill reads its box',
      glyphKeywordByDesign(true, glyphs, said) && !glyphKeywordByDesign(false, glyphs, said) && !glyphKeywordByDesign(true, glyphs, unsaid) && !glyphKeywordByDesign(true, null, said)
      && !glyphKeywordByDesign(true, glyphs, { kind: 'instance', asset: 'chevron-down' }));
    const r = { anatomy: { a: { ...said }, b: { ...unsaid } }, variants: [] }, labelled = labelGlyphs(r, glyphs);
    ok('saidGlyph: the parts it names are the ones labelGlyphs reads as instances', saidGlyph(glyphs, said) && !saidGlyph(glyphs, unsaid) && labelled.size === 1 && labelled.has(r.anatomy.a)); }
  // a mark's box fill (markFill: a placed button the library does not hold, its surface painted) is the code's own fill,
  // never the colour around a glyph: kept where it is still what the reading says there, not where the glyph's colour
  // replaced it (iconHere) nor where no box was filled (S2 F20, a page layout's create button lost its brand fill)
  ok('boxFillKept: a mark whose box the code fills keeps it as its own colour; a glyph colour put over it, a part no mark, or no fill, does not',
    boxFillKept(true, 'Brand', 'Brand') && !boxFillKept(true, 'Brand', 'Ink') && !boxFillKept(false, 'Brand', 'Brand') && !boxFillKept(true, undefined, undefined)
    && boxFillKept(true, ['Brand', 'IMAGE:x'], ['Brand', 'IMAGE:x']));
  ok('boxFillKept: a box filled with the library\'s own variable named currentColor is a surface of its own (report 205c4d61)', boxFillKept(true, 'currentColor', 'currentColor', 'currentColor'));
  ok('boxFillKept (review): a mark\'s box the code paints currentColor is the colour around it, no surface fill of its own', !boxFillKept(true, 'currentColor', 'currentColor'));
  // (review: one id holds every render, so a box fill kept at one combination and replaced by the glyph's colour at
  // another is no colour of its own; a colour the code authors stays its own)
  ok('ownColourIds: the authored, and each box fill kept at no render where the glyph replaced it',
    JSON.stringify([...ownColourIds(new Set(['a']), new Set(['b', 'c']), new Set(['c']))].sort()) === '["a","b"]');
}

{
  // a slot the module says by name with Figma's settings and preferred instances (to-markup's `{ slot, settings,
  // preferred }`): read from the code, so the design's slot has nothing left to give
  const props = { contentSlot: { type: 'slot', code: 'contentSlot' }, body: { type: 'string', code: 'body' }, other: { type: 'slot', code: 'other' } };
  const said = { contentSlot: { slot: 'Content slot', settings: { minChildren: null }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }, body: { slot: 'Body' }, other: 'Other' };
  ok('labelSlots: a slot the module says is that slot, its name, settings, preferred instances and their kinds; a text, and a slot said by name alone, are left',
    labelSlots(props, said) && JSON.stringify(props.contentSlot) === JSON.stringify({ type: 'slot', code: 'contentSlot', figma: 'Content slot', settings: { minChildren: null }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }) && !props.body.figma && !props.other.figma
    && labelSlots({ x: { type: 'slot', code: 'x' } }, undefined) === false, JSON.stringify(props));
  ok('slotSaid: a read slot holding every field of the design\'s but its code is said; one missing a setting is not',
    slotSaid(props.contentSlot, { type: 'slot', figma: 'Content slot', settings: { minChildren: null }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }) && !slotSaid(props.contentSlot, { type: 'slot', figma: 'Content slot', settings: { minChildren: 1 }, preferred: ['k9'], preferredTypes: { k9: 'COMPONENT_SET' } }));
}

// covers from-code: radius-full css-percent-radius
ok('a percentage radius is of the box, not pixels: 50% on a 120px avatar is a full round of 60, 10% a corner of 12',
  JSON.stringify(cornerOf('50%', 120, 120)) === '{"radius":60,"full":true}' && JSON.stringify(cornerOf('10%', 120, 120)) === '{"radius":12}'
  && cornerOf('999px', 32, 32).full === true && !cornerOf('8px', 32, 32).full);
// (2026-12-15, NG-a at its land: a full ring's corner the code wrote raw is the box's grown by the ring's clearance, the
// inverse of to-code's ringOf, never the box's own, which lost 4 px a round, 999 to 995 to 991; a token named stays)
{ const { ringCorner } = await import('./from-code.mjs');
  ok('a full ring\'s raw corner is the box\'s grown by its clearance; a token the code names there stays the token', ringCorner(995, 995, 4) === 999 && ringCorner('Corner radius/full', 995, 4) === 'Corner radius/full' && ringCorner(7.5, 7.5, 0.25) === 7.75); }
// (2026-12-17, S2: nine focus rings on two products, the box written `calc(var(--corner-radius-16) - 4px)` at focus as
// to-code's ringBox writes it under a 4px clear, read the ring raw at 16 with no css asked, so design-zero-token filled the
// design's token and held each out of strictly the same. The outline's outer corner is the box's grown by the clear (CSS UI
// 4 §3.1): the box's own var names it where it holds that number. `tok` stands in for from-code's: a var the box's corner
// css writes, named where it holds the value asked, else the value)
{ const { ringRadius } = await import('./from-code.mjs');
  const table = { '--corner-radius-4': ['Corner radius/4', 4], '--corner-radius-12': ['Corner radius/12', 12], '--corner-radius-16': ['Corner radius/16', 16], '--corner-radius-full': ['Corner radius/full', 999] };
  const tokOf = (vars, asked = []) => async (v, css) => { asked.push(css); const hit = css.length && vars.map((n) => table[n]).find((t) => t && t[1] === v); return hit ? hit[0] : v; };
  const asked = [];
  ok('a ring\'s corner is the box\'s grown by its clear, named by the box\'s own var where it holds that number (calc(var(--corner-radius-16) - 4px) at 12 under a 4px clear: Corner radius/16)',
    await ringRadius({ radius: 12 }, 4, tokOf(['--corner-radius-16'], asked)) === 'Corner radius/16' && asked[0].join() === 'border-top-left-radius,border-radius');
  ok('a box written with a token of its own grows to a number no var holds: the number, never the box\'s token (var(--corner-radius-12) under a 4px clear: 16)',
    await ringRadius({ radius: 12 }, 4, tokOf(['--corner-radius-12'])) === 16);
  ok('at no clear the ring\'s corner is the box\'s, and its var names it', await ringRadius({ radius: 16 }, 0, tokOf(['--corner-radius-16'])) === 'Corner radius/16');
  ok('a full ring whose box is the full token less the clear is that token; one whose box is the full token itself keeps it; one raw grows by the clear',
    await ringRadius({ radius: 995, full: true }, 4, tokOf(['--corner-radius-full'])) === 'Corner radius/full'
    && await ringRadius({ radius: 999, full: true }, 4, tokOf(['--corner-radius-full'])) === 'Corner radius/full'
    && await ringRadius({ radius: 995, full: true }, 4, tokOf([])) === 999);
  { const a = []; await ringRadius({ radius: 8, after: true }, 2, tokOf([], a));
    ok('a ring drawn by the box\'s ::after reads that box\'s own corner css', a[0].join() === 'border-top-left-radius::after,border-radius::after'); }
  ok('a square box\'s ring is square: a zero radius does not grow by the clear', await ringRadius({ radius: 0 }, 4, tokOf([])) === 0 && await ringRadius({}, 4, tokOf(['--corner-radius-4'])) === 0);
  // (report 6b692eed, 2026-12-17: to-code draws a ring whose corner is no more than its clearance on a box at the ring's
  // own edge, its outline inside it: that box's corner grows by how far its outline stands past its own edge, 0, never by
  // the ring's clearance from the ringed box, which read a ring of 4 back as 8)
  ok('a ring drawn by an ::after at its own edge is that box\'s corner grown by its own outline\'s reach, not the ring\'s clearance',
    await ringRadius({ radius: 4, after: true, grow: 0 }, 4, tokOf([])) === 4 && await ringRadius({ radius: 4, after: true, grow: 1 }, 5, tokOf([])) === 5
    && await ringRadius({ radius: 12, after: true, grow: 4 }, 4, tokOf(['--corner-radius-16'])) === 'Corner radius/16'
    && await ringRadius({ radius: 999, full: true, after: true, grow: 0 }, 4, tokOf(['--corner-radius-full'])) === 'Corner radius/full' && await ringRadius({ radius: 995, full: true, after: true, grow: 0 }, 4, tokOf([])) === 995);
  // and in Chrome: the sheet to-code writes for such a ring, focused, read by the walk's own ::after rule (afterRing), gives
  // the ring back as the contract states it: its clearance, width and corner
  { const fs = await import('node:fs');
    const { findChrome, launch, pageTarget, attach, navigate, viewport, forceState, call } = await import('../shared/cdp.mjs');
    const { toCss } = await import('./to-code.mjs'), { afterRing, outlineDrawn, cornerOf } = await import('./from-code.mjs');
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read the ring in (none found: install Chrome, the one browser these tests use)', false);
    else {
      const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
      const browser = await launch({});
      try {
        const tab = await attach(await pageTarget(browser.endpoint));
        await viewport(tab, 160, 120);
        const got = [];
        // [box, ring, its clearance]
        // (a stroke across the layer's edge or outside it reads back as one inside at its outer edge, its corner the layer's
        // grown by the stroke's reach, as Figma draws it: figma-fact:ring-stroke-corner-grows)
        const centre = { color: 'Focus', width: 2, align: 'center' }, outside = { color: 'Focus', width: 2, align: 'outside' };
        for (const [root, ring, clear, corner = ring.radius] of [[{}, { radius: 4 }, 4], [{}, { radius: 2 }, 4], [{ background: 'Bg', radius: 8 }, {}, 4], [{ background: 'Bg', radius: 8 }, { radius: 8 }, 4], [{}, { radius: 4, border: centre }, 5, 5], [{ border: { color: 'Line', width: 1, inLayout: true } }, { radius: 3 }, 4], [{}, { radius: 'Corner radius/4' }, 4],
          [{}, { radius: 4, border: outside }, 6, 6], [{}, { radius: 1, border: centre }, 5, 2], [{}, { radius: 1, border: outside }, 6, 3]]) {
          const at = clear - (ring.border ? { center: 1, outside: 2 }[ring.border.align] : 0);
          const css = toCss({ component: 'Sq', props: { state }, anatomy: { root: { kind: 'container', width: 80, height: 40, ...root } },
            variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -at, y: -at, end: -at, bottom: -at }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', ...ring } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
          await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>:root{--focus:#000;--bg:#ccc;--line:#888;--corner-radius-4:4px}body{margin:0}.ds-sq{position:absolute;left:40px;top:40px}${css}</style><div class="ds-sq" tabindex="0"></div>`)}`);
          await forceState(tab, [{ selector: '.ds-sq', pseudo: 'focus-visible' }]);
          const o = await call(tab, ([a, d, k]) => { const n = document.querySelector('.ds-sq'); return new Function(`return ${a}`)()(getComputedStyle(n), getComputedStyle(n, '::after'), n.getBoundingClientRect(), new Function(`return ${k}`)(), new Function(`return ${d}`)()); }, [afterRing.toString(), outlineDrawn.toString(), cornerOf.toString()]);
          const c = o && +(o.offset + o.width).toFixed(2), r = o && (o.radius > 0 ? await ringRadius(o, c, tokOf(typeof ring.radius === 'string' ? ['--corner-radius-4'] : [])) : undefined);
          got.push([c, o && o.width, r, clear, corner]);
        }
        // covers from-code: css-outline-focus
        ok('in Chrome, a ring the sheet draws on a box at its own edge, or rounder than its clearance, reads back at its clearance, width and corner: 4, 2, 0 (none), 8; centred or outside, at its outer edge, its corner grown by its reach (5, 6; 1 to 2 and 3); over a border too; a corner token\'s by its token',
          got.every(([c, w, r, clear, corner]) => c === clear && w === 2 && r === corner), JSON.stringify(got));
      } finally { await browser.close(); }
    } }
  // (a guard, not this change's test: zeroTokens is unchanged, and this held before ringRadius too)
  ok('a ring read at a number the design\'s zero token does not hold is not filled with it (design-zero-token)',
    zeroTokens({ kind: 'graphic', radius: 16 }, { kind: 'graphic', radius: 'Corner radius/0' }, (t) => ({ 'Corner radius/0': 0 })[t]).radius === 16); }
{
  // the corners to-code writes one per corner (top-left, top-right, bottom-right, bottom-left: Figma's order and CSS's)
  // read back in that order, a square corner 0, a full one marked; four alike are one radius, as the design says them
  const sheet = toCss({ contract: 1, component: 'split', props: {}, anatomy: { root: { kind: 'container', radius: [0, 'Radius/M', 'Radius/M', 0] } }, variants: [] }, 'split');
  // (each corner by its side of the line, so it turns with the direction: css-logical-1 §4.4; read left to right here)
  const written = ['start-start', 'start-end', 'end-end', 'end-start'].map((c) => (sheet.match(new RegExp(`border-${c}-radius: ([^;]+);`)) || [])[1] || '?').join(' ');
  const px = { 'var(--radius-m)': '8px' }, cs = written.split(' ').map((v) => px[v] || (v === '0' ? '0px' : v));
  // covers from-code: radius-per-corner
  ok('a radius per corner is read per corner, in the order to-code writes it; four alike stay one radius',
    written === '0 var(--radius-m) var(--radius-m) 0' && JSON.stringify(cornersOf(cs, 32, 32, cornerOf)) === '{"radius":[0,8,8,0]}'
    && JSON.stringify(cornersOf(['0px', '999px', '999px', '0px'], 32, 32, cornerOf)) === '{"radius":[0,{"radius":999,"full":true},{"radius":999,"full":true},0]}'
    && JSON.stringify(cornersOf(['8px', '8px', '8px', '8px'], 32, 32, cornerOf)) === '{"radius":8}' && JSON.stringify(cornersOf(['0px', '0px', '0px', '0px'], 32, 32, cornerOf)) === '{}');
}

// 2026-12-11 (no guesses): the reader's own walk names a token only through the var the code wrote (namedBy); it never
// asks for one by value (designTokenFor, the parity engine's drift report's), nor takes the design's own at the spot (the
// design's name only parts two names the var itself names, namedBy's `designed`)
{ const src = sourceOf('from-code.mjs'), asked = src.replace('function designTokenFor(', '');
  ok('the reading names a token only where a var the code wrote names it: no by-value pick, no design token taken at the spot',
    asked !== src && !/designTokenFor\(/.test(asked) && !/designed(Token|Read|At)\(/.test(src) && /namedBy\(kind, v, table, vars, tokenNames[,)]/.test(src)); }
// 2026-12-14 (no guesses, F36): a root font size the page does not give is never taken as 16: no rem is read, and it is said
{ const src = sourceOf('from-code.mjs');
  ok('the root font size is read from the page, never defaulted: none readable, no rem length is read and the reading says so',
    !/fontSize\)\s*(\|\||\?\?)\s*16\b/.test(src) && /the root font size could not be read/.test(src)); }
// 2026-12-11 (no guesses): a path no fill-rule is written for is SVG's initial nonzero on a project's code; NONE only on the
// toolkit's own page, whose css.mjs writes Figma's NONE as no fill-rule
ok('a path\'s winding rule is the fill-rule written; none written, nonzero (SVG 2\'s initial), NONE only on the toolkit\'s own page',
  windingOf('EVENODD', false) === 'EVENODD' && windingOf('', false) === 'NONZERO' && windingOf('', true) === 'NONE' && windingOf('NONZERO', true) === 'NONZERO');

// a governed mapping, read with nothing opened: the engine's expanded target and the component's bridge
{
  const variants = new Map([
    ['Selected=False, State=Rest', { args: {} }], ['Selected=True, State=Rest', { args: { selected: true } }],
    ['Selected=False, State=Hover', { args: {}, pseudo: 'hover' }], ['Selected=False, State=Focus', { args: {}, pseudo: 'focus-visible', on: '.chip__action' }],
  ]);
  const t = { variants, mapping: { root: '.chip', state: '.chip', sample: { children: 'Label' }, layers: { Content: '.chip__content', 'Content > Label': '.chip__label', Gone: null } } };
  const b = { props: { selected: { figma: 'Selected' }, state: { figma: 'State', values: { rest: 'Rest', hover: 'Hover', focus: 'Focus' } } },
    ids: { Content: ['content'], 'Content > Label': ['content/label'], Twice: ['a', 'b'] } };
  const G = governedReading(t, b, { stateAxis: 'State', container: '#root' });
  const figma = { props: { selected: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'hover', 'focus'], default: 'rest', role: 'interaction' } }, anatomy: {}, variants: [] };
  ok('a Figma combination draws the variant the mapping expands for it, its sample copy beside', JSON.stringify(G.argsOf({ selected: true, state: 'rest' })) === '{"children":"Label","selected":true}' && G.argsOf({ selected: true, state: 'press' }) === null);
  { const sp = governedReading({ ...t, mapping: { ...t.mapping, layers: { 'Frame > 96': '.frame' } } }, { ...b, ids: { 'Frame  > 96': ['frame/96'] } }, { container: '#root' }).elements();
    ok('a layer whose name ends in a space (the store\'s "Frame  > 96") is the mapping\'s trimmed path', !!sp['frame/96']); }
  ok('a Figma prop\'s code prop is the arg that moves when it alone moves', JSON.stringify(G.joins(figma, { selected: false, state: 'rest' }).props) === '{"selected":{"arg":"selected","values":{"true":true}}}');
  {
    const unset = governedReading({ ...t, variants: new Map([['Selected=False, State=Rest', { args: { tone: 'plain' } }], ['Selected=True, State=Rest', { args: {} }]]) }, b, {});
    const j = unset.joins(figma, { selected: false, state: 'rest' }).props.selected;
    ok('an option that leaves its arg unset is joined as unset, so it draws at the code\'s own default', j.arg === 'tone' && 'true' in j.values && j.values.true === undefined);
    const two = governedReading({ ...t, variants: new Map([['Selected=False, State=Rest', { args: {} }], ['Selected=True, State=Rest', { args: { selected: true, tone: 'bold' } }]]) }, b, {}).joins(figma, { selected: false, state: 'rest' });
    ok('a prop whose variants move two args is joined to the first and the second is said, never dropped in silence', two.props.selected.arg === 'selected' && two.twice.selected.join() === 'selected,tone');
  }
  {
    // 2026-12-03: an avatar's Content, whose Icon sets no arg and whose Graphic sets graphic: gold-cup, against a code
    // graphic of eight names: the mapping's per-value join wins, whole, through the re-join by words (effectiveProps,
    // which held it at the story's own where Icon went unsaid) and the rename (joinedPropKeys): Content=Graphic draws the
    // gold cup, never the icon, and the code's other graphics are its alone
    const { effectiveProps } = await import('../parity/external.mjs');
    const av = governedReading({ variants: new Map([['Content=Icon', { args: {} }], ['Content=Graphic', { args: { graphic: 'gold-cup' } }]]), mapping: { root: '.avatar', axes: { Content: { Icon: {}, Graphic: { graphic: 'gold-cup' } } } } },
      { props: { content: { figma: 'Content', values: { icon: 'Icon', graphic: 'Graphic' } } }, ids: {} }, {});
    const design = { content: { type: 'enum', values: ['icon', 'graphic'], default: 'icon', figmaValues: ['Icon', 'Graphic'], figma: 'Content' } };
    const g = av.joins({ props: design }, { content: 'icon' });
    const story = { graphic: { options: [undefined, 'bubble', 'gold-cup', 'rocket'] } };
    const joined = effectiveProps({ props: design }, g.props, { graphic: {} }, story);
    const reading = { props: { graphic: { type: 'enum', values: ['null', 'bubble', 'gold-cup', 'rocket'], default: 'null', code: 'graphic' } }, variants: [{ when: { graphic: 'gold-cup' } }, { when: { graphic: 'rocket' } }] };
    joinedPropKeys(reading, design, joined);
    ok('a mapping\'s per-value args join wins over a re-join by words and a rename: Content=Graphic is the gold cup, Icon the code\'s default',
      joined.content.arg === 'graphic' && !joined.content.held && Object.hasOwn(joined.content.values, 'icon') && joined.content.values.graphic === 'gold-cup'
      && JSON.stringify(reading.props.content && reading.props.content.values) === '["icon","graphic"]' && !reading.props.graphic && JSON.stringify(reading.variants.map((v) => v.when)) === '[{"content":"graphic"}]',
      JSON.stringify({ g, joined, reading }));
  }
  {
    // 2026-12-21: no variant drawn at the defaults (a field whose default combination is a boolean property's, no axis of
    // the set), each variant carrying its enum's default arg as toParity now writes it: the base is the mapping's args at
    // the defaults, so the boolean is joined to its own arg, never to the first default arg every variant carries
    // (a library's text input read Show helper as styleOption, 2026-12-21)
    const axes = { 'Show helper': { False: { showHelper: false }, True: {} }, Style: { Default: { styleOption: 'default' }, Inline: { styleOption: 'inline' } } };
    const design = { props: { showHelper: { type: 'boolean', default: true, figma: 'Show helper' }, style: { type: 'enum', values: ['default', 'inline'], default: 'default', figmaValues: ['Default', 'Inline'], figma: 'Style' } } };
    const fv = governedReading({ variants: new Map([['Show helper=False, Style=Default', { args: { showHelper: false, styleOption: 'default' } }], ['Show helper=False, Style=Inline', { args: { showHelper: false, styleOption: 'inline' } }]]), mapping: { root: '.field', axes } },
      { props: { showHelper: { figma: 'Show helper' }, style: { figma: 'Style', values: { default: 'Default', inline: 'Inline' } } }, ids: {} }, {});
    const j = fv.joins(design, { showHelper: true, style: 'default' }).props;
    ok('no variant drawn at the defaults: a prop is joined against the mapping\'s args there, never to a default arg every variant carries',
      j.showHelper && j.showHelper.arg === 'showHelper' && j.style && j.style.arg === 'styleOption' && JSON.stringify(argsAtDefaults(axes, design)) === '{"styleOption":"default"}', JSON.stringify(j));
  }
  {
    // a boolean property no variant name carries: the mapping's own table joins it
    const prop = { ...figma, props: { ...figma.props, showChevron: { type: 'boolean', default: false, figma: 'Show chevron' } } };
    const j = governedReading({ ...t, mapping: { ...t.mapping, axes: { 'Show chevron': { True: { chevron: true } } } } }, b, {}).joins(prop, { selected: false, state: 'rest' }).props.showChevron;
    ok('a boolean property no variant\'s name carries is joined by the mapping\'s own table for it', j && j.arg === 'chevron' && j.values.true === true);
  }
  ok('each pointer state is forced where its option says, else where the mapping\'s state says, inside the host\'s container',
    G.pseudoOf.hover.on === '#root .chip' && G.pseudoOf.focus.on === '#root .chip__action' && G.pseudoOf.focus.pseudo === 'focus-visible');
  // (2026-12-24, a review: the mapping's read said pointer focus is forced by itself, and this leg forced it with the ring)
  { const at = (more) => governedReading({ ...t, variants: new Map([['Selected=False, State=Focus', { args: {}, pseudo: 'focus', ...more }]]) }, b, { stateAxis: 'State', container: '#root' }).pseudoOf.focus.plain;
    ok('pointer focus the mapping\'s own read says is forced by itself is forced so here, and no other', at({ plain: true }) === true && at({}) === undefined, [at({ plain: true }), at({})]); }
  ok('each mapped layer is the contract element its stored path is, with the root; a layer mapped to nothing is left out',
    JSON.stringify(G.elements()) === '{"content":{"selector":"#root .chip__content"},"content/label":{"selector":"#root .chip__label"},"root":{"selector":"#root .chip"}}');
  const refused = (layers, ids = b.ids) => { try { governedReading({ ...t, mapping: { ...t.mapping, layers } }, { ...b, ids }, {}).elements(); return null; } catch (e) { return e.message; } };
  ok('a ruling, or a layer that is not exactly one element, is refused, never dropped', /carries a ruling/.test(refused({ Content: { selector: '.x', why: 'w' } })) && /several elements/.test(refused({ Twice: '.x' })) && /no layer of the design/.test(refused({ Elsewhere: '.x' })));
  {
    const read = (layers) => governedReading({ ...t, mapping: { ...t.mapping, layers } }, b, {}).elements();
    const two = governedReading({ ...t, mapping: { ...t.mapping, layers: { Rep: '.x > :nth-child(1)', 'Rep#2': '.x > :nth-child(2)' } } }, { ...b, ids: { ...b.ids, Rep: ['r_2', 'r'] } }, {}).elements();
    ok('a repeated layer and its #2 each take their own element, in the order their ids number', two.r.selector.endsWith('.x > :nth-child(1)') && two.r_2.selector.endsWith('.x > :nth-child(2)'));
    // (2026-12-02, review: ids no number tells apart were put in the alphabet's order, and a Button and the one a boolean
    // adds came out swapped with no error)
    ok('…ids no number orders are refused, never put in the alphabet\'s order', /say no order/.test(refused({ Twice: '.x > :nth-child(1)', 'Twice#2': '.x > :nth-child(2)' })));
    const kept = governedReading({ ...t, mapping: { ...t.mapping, layers: { Pair: '.p1', 'Pair#2': '.p2' } } }, { ...b, ids: { ...b.ids, Pair: ['p'], 'Pair#2': ['p_2'] } }, {}).elements();
    ok('a #2 the store keeps under its own path is that element, not the first one again', kept.p.selector.endsWith('.p1') && kept.p_2.selector.endsWith('.p2'));
    // (a part one variant draws first and another second: the plain path is both, its #2 the one alone, so the plain is the other)
    const swapped = { ...b, ids: { ...b.ids, Btn: ['btn', 'extra'], 'Btn#2': ['btn'] } }, at = (layers) => governedReading({ ...t, mapping: { ...t.mapping, layers } }, swapped, {}).elements();
    const both = at({ Btn: '.extra', 'Btn#2': '.btn' });
    ok('a path two elements share is the one another mapped path does not already name alone', both.extra.selector.endsWith('.extra') && both.btn.selector.endsWith('.btn'));
    ok('…and with no other path naming one of them, still refused', /several elements/.test(refused({ Twice: '.x', Other: '.y' })));
    // (2026-12-02, review: any mapped path naming one alone narrowed it, so an Icon a variant renames a Glyph read the
    // other Icon by .icon, where the store says nothing of which is which)
    const renamed = (() => { try { return governedReading({ ...t, mapping: { ...t.mapping, layers: { Icon: '.icon', Glyph: '.glyph' } } }, { ...b, ids: { Icon: ['p', 'p_2'], Glyph: ['p'] } }, {}).elements(); } catch (e) { return e.message; } })();
    ok('…narrowed only by its namesakes: a path another name holds alone (a part a variant renames) leaves it refused', /several elements of the design \(p, p_2\)/.test(renamed), JSON.stringify(renamed));
    // (ids out of the alphabet's order: the plain path is z only once Btn#3 takes c and so Btn#2 takes b; a single pass
    // left it b and z and read b twice)
    const three = (() => { try { return governedReading({ ...t, mapping: { ...t.mapping, layers: { Btn: '.a', 'Btn#2': '.b', 'Btn#3': '.c' } } }, { ...b, ids: { Btn: ['b', 'z'], 'Btn#2': ['b', 'c'], 'Btn#3': ['c'] } }, {}).elements(); } catch (e) { return e.message; } })();
    ok('…narrowed until none narrows further: three namesakes each their own', three.z?.selector.endsWith('.a') && three.b?.selector.endsWith('.b') && three.c?.selector.endsWith('.c'), JSON.stringify(three));
    // (2026-12-02, review: the plain path took its place among the ids left after narrowing, its #N among all of them, so
    // with #2 mapped to nothing the plain path was read as the first of a and b_2 where a, b_2 and c say no order)
    ok('…a plain path and its #N take their places in one pool: where it says no order, the plain path is refused too',
      /the layer X is one of a, b_2, c, whose ids say no order/.test(refused({ X: '.1', 'X#2': null, 'X#3': '.3' }, { X: ['a', 'b_2', 'c'], 'X#3': ['c'] })));
    // (2026-12-02, review) another component's parts a refusal leaves unread are said, once in each project and leg
    const said = [], err = console.error;
    console.error = (m) => said.push(m);
    const gave = [unreadParts('the self leg of /p', 'toolbar', new Error('why')), unreadParts('the self leg of /p', 'toolbar', new Error('why')), unreadParts('the governed leg of /p', 'toolbar', new Error('why')), unreadParts('the self leg of /q', 'toolbar', new Error('why'))];
    console.error = err;
    ok('another component\'s parts its reading refuses are none, said with why, once in each project and leg',
      gave.every((x) => x === null) && said.length === 3 && said.every((m) => /^toolbar: its parts are not read where it is placed \(.+\): why$/.test(m)), JSON.stringify(said));
    // (2026-12-02, round-3 and round-4 reviews) each source reads another component's parts through partsReader, under
    // its own leg: a reading that refuses is none, said from that leg of that project; one that reads, its selectors
    { const heard = [], err2 = console.error;
      console.error = (m) => heard.push(m);
      const project = { paths: { components: '/r/components' } }, refuse = () => { throw new Error('two at one path'); };
      const got = [partsReader(project, 'governed', refuse)('menu'), partsReader(project, 'self', refuse)('menu'), partsReader(project, 'second', refuse)('menu'), partsReader(project, 'self', () => null)('none'),
        partsReader(project, 'self', () => ({ a: { selector: '.a' } }))('fine')];
      console.error = err2;
      ok('…said from where it is read: the governed, self or second leg of the project\'s components; none for no such component; selectors where it reads',
        got.slice(0, 4).every((x) => x === null) && JSON.stringify(got[4]) === '{"a":".a"}' && unreadWhere('governed', project) === 'the governed leg of /r/components'
        && JSON.stringify(heard) === JSON.stringify(['governed', 'self', 'second'].map((l) => `menu: its parts are not read where it is placed (the ${l} leg of /r/components): two at one path`)), JSON.stringify(heard));
      // (2026-12-02, round-5 review) the leg each source reads under, as governedSource and selfSource build their partsOf
      heard.length = 0;
      console.error = (m) => heard.push(m);
      const legs = [sourceParts(project, 'governed', false, refuse)('tabs'), sourceParts(project, 'self', false, refuse)('tabs'), sourceParts(project, 'self', true, refuse)('tabs'), sourceParts(project, 'self', false, () => null)('none')];
      console.error = err2;
      ok('…the governed source reads under the governed leg, the self source under the self leg, or the second where it reads its first reading',
        legs.every((x) => x === null) && JSON.stringify(heard.map((m) => /\(the (\w+) leg/.exec(m)[1])) === '["governed","self","second"]', JSON.stringify(heard));
      // (2026-12-02, round-6 review) and one that reads: the stored spec of the component found, read by its mapping
      const fsx = await import('node:fs'), pathx = await import('node:path'), osx = await import('node:os');
      const dir = fsx.mkdtempSync(pathx.join(osx.tmpdir(), 'parts-'));
      let chip, none;
      try {
        fsx.mkdirSync(pathx.join(dir, 'chip'));
        fsx.writeFileSync(pathx.join(dir, 'chip', 'figma.json'), JSON.stringify({ name: 'Chip', id: '1:1', key: 'k', props: { Size: ['md'] }, variants: [{ name: 'Size=md', type: 'COMPONENT', w: 80, h: 24, layout: 'HORIZONTAL', children: [{ name: 'Label', type: 'TEXT', text: 'Hi', w: 40, h: 16 }] }] }));
        const read = sourceParts({ paths: { components: dir } }, 'governed', false, (slug) => (slug === 'chip' ? { mapping: { root: '.chip', layers: { Label: '.chip__label' } }, variants: new Map() } : null));
        chip = read('chip'); none = read('none');
      } finally { fsx.rmSync(dir, { recursive: true, force: true }); }
      ok('…and a component it reads is each element\'s selector, from its stored spec by its mapping; one it does not find, none',
        (await import('node:util')).isDeepStrictEqual(chip, { label: '.chip__label', root: '.chip' }) && none === null, JSON.stringify(chip)); }
    // (2026-12-02, round-3 review) namesakes found as idsAt finds them, each segment trimmed
    const spaced = governedReading({ ...t, mapping: { ...t.mapping, layers: { 'Box  > Btn': '.extra', 'Box > Btn#2': '.btn' } } }, { ...b, ids: { 'Box  > Btn': ['btn', 'extra'], 'Box  > Btn#2': ['btn'] } }, {}).elements();
    ok('…namesakes are found with each segment trimmed, as the paths themselves are', spaced.extra?.selector.endsWith('.extra') && spaced.btn?.selector.endsWith('.btn'), JSON.stringify(spaced));
    // (2026-12-02, round-4 review: trimmed before its number was stripped, so the store's own "Box #2" beside "Box " was
    // no namesake of it)
    const stored = (() => { try { return governedReading({ ...t, mapping: { ...t.mapping, layers: { 'Box ': '.extra', 'Box #2': '.box' } } }, { ...b, ids: { 'Box ': ['box', 'extra'], 'Box #2': ['box'] } }, {}).elements(); } catch (e) { return e.message; } })();
    ok('…the store\'s own spelling of a name with a space at its end, "Box " beside "Box #2", is one name\'s namesakes', stored.extra?.selector.endsWith('.extra') && stored.box?.selector.endsWith('.box'), JSON.stringify(stored));
    // (2026-12-02, round-5 review) a mapping's "Box#2" is the store's "Box #2", found as its plain "Box" finds "Box "
    const numberedSpace = (() => { try { return governedReading({ ...t, mapping: { ...t.mapping, layers: { Box: '.a', 'Box#2': '.b' } } }, { ...b, ids: { 'Box ': ['a'], 'Box #2': ['b'] } }, {}).elements(); } catch (e) { return e.message; } })();
    ok('…a numbered path is found trimmed too: the mapping\'s "Box#2" is the store\'s "Box #2"', numberedSpace.a?.selector.endsWith('.a') && numberedSpace.b?.selector.endsWith('.b'), JSON.stringify(numberedSpace));
    const twice = (() => { try { return governedReading({ ...t, mapping: { ...t.mapping, layers: { A: '.a1', B: '.a2' } } }, { ...b, ids: { A: ['a'], B: ['a'] } }, {}).elements(); } catch (e) { return e.message; } })();
    ok('two mapped paths that come to one element by two selectors are refused, never one read over the other', /another mapped layer already is/.test(twice), JSON.stringify(twice));
    const inside = read({ Content: '.c', 'Content > Icon': '.c .i' });
    ok('a layer inside a layer that is one element (another component\'s instance) is passed over and said, not refused', !Object.values(inside).some((e) => e.selector.endsWith('.c .i')) && inside.skipped.length === 1 && inside.skipped[0].path === 'Content > Icon' && inside.skipped[0].up === 'content');
  }
  ok('a host that declares no props reads the mapping\'s controls, said as declared; none, nothing to read', controlsApi({ label: { type: 'text', default: 'Hi' }, size: { options: ['sm', 'md'], default: 'md' } }).argTypes.size.control === 'select'
    && controlsApi({ label: { type: 'text', default: 'Hi' } }).declared === true && controlsApi({}) === null);
  ok('…and with none listed, a component whose spec records no props has the empty API, said as none; one with props, or a spec without the field (not known), gets none (null), which the caller refuses',
    JSON.stringify(controlsApi(undefined, {})) === JSON.stringify({ declared: 'none', args: {}, argTypes: {} }) && controlsApi({}, { Size: ['sm', 'md'] }) === null
    && controlsApi(undefined, undefined) === null && controlsApi(undefined, null) === null);
  ok('…and one whose Figma props are slots alone (a menu its code fills from a list of items) reads each slot as the host draws it at its own content, said as slots; a slot beside another prop is still refused',
    JSON.stringify(controlsApi([], { 'Content slot': 'SLOT' })) === JSON.stringify({ declared: 'slots', args: {}, argTypes: { contentSlot: { control: 'slot', placed: true } } })
    && controlsApi([], { 'Content slot': 'SLOT', Size: { type: 'VARIANT' } }) === null);
}

{
  const two = [['Color/Background/Brand', '#0057ff', null, 'Semantic'], ['Color/Border/Focus', '#0057ff', null, 'Semantic']];
  // covers from-code: var-alias
  ok('two tokens of one value: the one the code wrote it with (its outermost custom property, not the primitive it aliases); the code naming neither, a tie',
    designTokenFor('background', '#0057ff', two, null, null, null, ['--component-bg', '--color-border-focus']).token === 'Color/Border/Focus'
    && designTokenFor('background', '#0057ff', two).token === undefined
    && designTokenFor('background', '#0057ff', two).more === true
    && designTokenFor('background', '#0057ff', [['Palette/Blue/9', '#0057ff', null, 'Primitive'], ...two], null, null, null, ['--color-background-brand', '--palette-blue-9']).token === 'Color/Background/Brand');
  ok('a custom property is a token\'s by the name the token build writes for it alone: never by ending in its words, never by a fragment',
    !writtenAs('--ds-color-background-brand', 'Color/Background/Brand') && writtenAs('--color-background-brand', 'Color/Background/Brand') && !writtenAs('--brand', 'Color/Background/Brand') && !writtenAs('--size-8', 'Spacing/8')
    && !writtenAs('--theme-brandPrimary', 'brand primary') && writtenAs(cssName('Semantic', 'Color/Border/Focus'), 'Color/Border/Focus', 'Semantic'));
}
// a token's property worked out once per reading's names (kept, slugs), not once per var at every field: namedBy asked
// tokenProperty of every row for every var, 10.8 s of a 36 s warm reading (a slider's second trip, 2026-12-18); the
// answer is the build's name still, and another reading's names are asked again
{ const table = Array.from({ length: 3000 }, (_, i) => [`Colour/Group ${i % 40}/Tone ${i}`, '#123456', null, 'Theme']), vars = ['--a', '--b', '--c', '--d'];
  // (tokenProperty is counted by the one lookup of `slugs` it makes per call, `<collection>\0<name>`: never by time)
  let asked = 0;
  const names = { kept: new Set(['theme\0colour.group-1.tone-1']), slugs: new Proxy({ Theme: 'theme' }, { get: (t, k) => { if (typeof k === 'string' && k.includes('\0')) asked++; return t[k]; } }) };
  namedBy('background', '#123456', table, vars, names);
  const first = asked;
  for (let i = 0; i < 5; i++) namedBy('background', '#123456', table, vars, names);
  ok('namedBy asked again under the same names answers from the properties it worked out, not the build\'s naming again', first > 0 && asked === first, { first, asked });
  const css = tokenProperty('Colour/Group 1/Tone 1', 'Theme', names.kept, names.slugs).css;
  ok('…naming the build\'s property still, and under other names the property those names give',
    namedBy('background', '#123456', table, [css], names) === 'Colour/Group 1/Tone 1'
    && namedBy('background', '#123456', table, [css], { kept: new Set(), slugs: null }) === null
    && namedBy('background', '#123456', table, ['--colour-group-1-tone-1'], { kept: new Set(), slugs: null }) === 'Colour/Group 1/Tone 1', css); }

// content a caller passes is a slot: a docgen's node type, an element the story starts it with, or a host's stated slot
{ const P = createRequire(import.meta.url)('../snapshot/projects.cjs'), H = createRequire(import.meta.url)('../../standards/audit-settings.json')['audit-defaults'];
  const house = P.codeProfile(H, {}).slotTypes, react = P.codeProfile(H, { slotTypes: '\\b(ReactNode|ReactElement)\\b' }).slotTypes;
  // covers from-code: slot
  ok('a prop that takes content is a slot, by a type its framework\'s profile names (the house\'s every framework\'s), its starting element or a stated slot',
    isSlot({ summary: 'ReactNode' }, house) && isSlot({ summary: 'Snippet' }, house) && isSlot({ summary: 'ReactNode' }, react) && !isSlot({ summary: 'Snippet' }, react)
    && isSlot({ element: true, control: 'object' }) && isSlot({ control: 'slot' }) && !isSlot({ summary: 'ReactNode' })
    && !isSlot({ control: 'object', summary: null }, house) && !isSlot({ control: 'text', summary: 'string' }, house)); }
{ const { showsNothing } = await import('./from-code.mjs'), drawn = { None: { root: {} }, Leading: { root: {}, icon: {} }, none: { root: {}, icon: {} } };
  ok('a value shows nothing where it is named so and the design draws a layer fewer there; a none the design draws in full shows something; no drawing, never by the name alone',
    showsNothing('None', ['Leading'], (v) => drawn[v]) && !showsNothing('none', ['Leading'], (v) => drawn[v]) && !showsNothing('Leading', ['None'], (v) => drawn[v])
    && !showsNothing('none', ['Leading'], null) && !showsNothing('Leading', ['none'], null)); }
// report 40323c22: a label wrapped in a stack where info is set, lost by its one-render path
ok('a paired path without its positions keeps its anchor and its own tag, any depth apart', looseSelector('body .MuiFormControl-root > div > div:nth-of-type(1) > label') === 'body .MuiFormControl-root label');
ok('…and a path of one step has none to drop', looseSelector('#storybook-root .MuiButton-root') === null);
ok('a slot\'s stand-in is one word per prop, which no component draws', slotMark('children') !== slotMark('footer') && !/\s/.test(slotMark('children')));
ok('a slot\'s stand-in is known for the reader\'s own words (its faces never asked of the project), and no other text is', isSlotMark(slotMark('content')) && !isSlotMark('slot content here') && !isSlotMark(`${slotMark('a')} b`));

// another component's instance: its words are the props that put words in its texts, a word one for one
{
  const badge = { props: { label: { type: 'string', figma: 'Label' }, tone: { type: 'enum', figma: 'Tone' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', content: '{label}' }, dot: { kind: 'graphic' } } };
  // covers from-code: text-prop instance-overrides
  ok('an instance\'s word is the prop its text shows', JSON.stringify(wordsOf(badge, ['New'])) === '{"Label":"New"}');
  ok('a word this component passes down from its own prop is that prop', JSON.stringify(wordsOf(badge, [slotMark('status')], { badge: { code: 'status' } })) === '{"Label":"{badge}"}');
  { const cb = { props: { labelText: { type: 'string', default: 'Label', figma: 'Heading' }, valueText: { type: 'string', default: 'Value', figma: 'Detail' }, value: { type: 'boolean', default: true, figma: 'Value', shows: ['box/value'] } },
      anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{labelText}' }, box: { kind: 'container', parent: 'root' }, 'box/value': { kind: 'text', parent: 'box', content: '{valueText}' } } };
    ok('a text under a layer the instance is read not to draw shows no word: the words left count out one for one', JSON.stringify(wordsOf(cb, ['Group'], {}, { Value: null })) === '{"Heading":"Group"}'
      && JSON.stringify(wordsOf(cb, ['Group'], {}, { Value: false })) === '{"Heading":"Group"}' && JSON.stringify(wordsOf(cb, ['Group'], {}, { Value: true })) === '{}'); }
  { // (the texts it draws at the props read: a select at hydrate shows its held value, its placeholder's text taken away)
    const sel = { props: { ph: { type: 'string', default: 'Value', figma: 'Placeholder' }, held: { type: 'string', default: 'Picked', figma: 'Held' }, state: { type: 'enum', values: ['rest', 'hydrate'], figmaValues: ['rest', 'hydrate'], default: 'rest', figma: 'state' } },
      anatomy: { root: { kind: 'container' }, ph: { kind: 'text', parent: 'root', content: '{ph}' } }, variants: [{ when: { state: 'hydrate' }, remove: ['ph'], add: { held: { kind: 'text', parent: 'root', content: '{held}' } } }] };
    ok('an instance\'s words are the texts it draws at the props read: at hydrate its held value, never its placeholder',
      JSON.stringify(wordsOf(sel, ['12/18'], {}, {}, { state: 'hydrate' })) === '{"Held":"12/18"}' && JSON.stringify(wordsOf(sel, ['Pick one'], {}, {}, {})) === '{"Placeholder":"Pick one"}' && JSON.stringify(wordsOf(sel, ['12/18'])) === '{"Placeholder":"12/18"}');
    // (a variant that sets the text's content to another prop's binding, a field filled: that binding there, the base's elsewhere)
    const filled = { ...sel, variants: [{ when: { state: 'hydrate' }, set: { 'ph.content': '{held}' } }] };
    ok('…and a variant that binds the text to another prop at those props binds it to that one', JSON.stringify(wordsOf(filled, ['12/18'], {}, {}, { state: 'hydrate' })) === '{"Held":"12/18"}' && JSON.stringify(wordsOf(filled, ['Pick'], {}, {}, { state: 'rest' })) === '{"Placeholder":"Pick"}'); }
  ok('words that do not count out one for one are not guessed', JSON.stringify(wordsOf(badge, ['New', 'Extra'])) === '{}' && JSON.stringify(wordsOf(badge, [])) === '{}');
  // 2026-12-15: a label's own "*" beside its Label text, drawn with no words (no default stated): the "*" was read as
  // the Label text, its words counted against the bound texts alone. The texts its main draws in words of its own count too
  { const lab = { props: { labelText: { type: 'string', figma: 'Label text' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{labelText}' }, mark: { kind: 'text', parent: 'root', content: '*' } } };
    ok('a text of its main\'s own words counts among the words: a bound text drawn with none is no other text\'s, and beside it the bound one is read',
      JSON.stringify(wordsOf(lab, ['*'])) === '{}' && JSON.stringify(wordsOf(lab, ['Name', '*'])) === '{"Label text":"Name"}' && JSON.stringify(wordsOf(lab, ['Name', 'Other'])) === '{}', JSON.stringify([wordsOf(lab, ['*']), wordsOf(lab, ['Name', '*'])])); }
}

{
  const value = (t) => ({ 'S/0': 0, 'S/4': 4 })[t];
  const e = zeroTokens({ layout: { direction: 'row' } }, { layout: { padding: { top: 'S/0', end: 'S/0', bottom: 'S/0', start: 'S/4' } } }, value);
  // covers from-code: padding
  ok('a padding the code leaves unset takes the design\'s zero tokens; a side the design pads stays the code\'s 0', JSON.stringify(e.layout.padding) === '{"top":"S/0","end":"S/0","bottom":"S/0","start":0}');
}
{
  // a picture the code draws inside a placed instance is its component's own where that component draws a picture itself
  // at the instance's props (an image fill on its root or a part): no design reading says it, so it is left out as
  // ownStyling leaves a field equal to the root's (2026-12-02: an illustration placed in an empty state and a newsletter
  // block read `image: true`, a row on 2 components); where the component draws none (an avatar's photo passed in), kept
  const art = { component: 'Art', props: {}, anatomy: { root: { kind: 'container', background: 'IMAGE:FIT' } }, variants: [] };
  const face = { component: 'Face', props: { photo: { type: 'boolean', figma: 'Photo', default: false } }, anatomy: { root: { kind: 'container', background: 'C/soft' } }, variants: [{ when: { photo: true }, add: { pic: { kind: 'graphic', parent: 'root', background: ['C/x', 'IMAGE:FILL'] } } }] };
  const plain = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container', background: 'C/soft' } }, variants: [] };
  const card = { component: 'Card', props: {}, anatomy: { root: { kind: 'container' }, art: { kind: 'instance', parent: 'root', component: 'Art' } }, variants: [] };
  const byName = (n) => ({ Art: art, Face: face, Plain: plain, Card: card })[n] || null;
  const faced = { ...face, props: { photo: { ...face.props.photo, default: true } } };
  ok('an instance\'s picture is its component\'s own where the component draws one at its props, or a component it places does; not where it draws none',
    ownImage(art, {}) && ownImage(face, { Photo: true }) && !ownImage(face, {}) && !ownImage(plain, {}) && !ownImage(null, {}) && ownImage(card, {}, byName) && !ownImage(card, {}));
  ok('…nor where a prop the instance leaves unsaid chooses whether it draws one (its default an image: to-figma picks the image variant by the reading)',
    !ownImage(faced, {}) && ownImage(faced, { Photo: true }));
  const src = sourceOf('from-code.mjs');
  ok('…and the reading leaves it out on an instance there', /if \(x\.kind === 'instance' && x\.image && ownImage\(mainOf\(x\.component, x\.key\), x\.with, mainOf\)\) delete x\.image;/.test(src));
}
{
  // a mapping that names whole combinations, in either spelling the project loader reads (parity/project.mjs: the list
  // `[{ figma, props }]` and the object `{ 'Size=lg': args }`), is read as { name: { args } } from the loader's expanded
  // variants (2026-12-02: the list was read by index, so no instance's props were ever found by it: rows on 5 components)
  const { expand } = await import('../parity/project.mjs');
  const spec = [{ name: 'Size=sm' }, { name: 'Size=lg' }];
  const list = { mapping: { sample: { label: 'Label', size: 'md' }, variants: [{ props: { size: 'sm' }, figma: 'Size=sm' }, { props: { size: 'lg' }, figma: 'Size=lg' }] } };
  const obj = { mapping: { variants: { 'Size=sm': { size: 'sm' }, 'Size=lg': { size: 'lg' } } } };
  for (const t of [list, obj]) t.variants = expand(t.mapping, spec);
  const want = '{"Size=sm":{"args":{"size":"sm"}},"Size=lg":{"args":{"size":"lg"}}}';
  const one = (c) => JSON.stringify(Object.fromEntries(Object.entries(c).map(([n, v]) => [n, { args: v.args }])));
  ok('a mapping\'s whole combinations are read by name and its own args (never the story\'s sample content), in the list spelling as in the object one', one(combosFor(list)) === want && one(combosFor(obj)) === want, combosFor(list));
  ok('…and none where the mapping names axes or nothing', combosFor({ mapping: { axes: {} }, variants: list.variants }) === null && combosFor({ mapping: {} }) === null && combosFor(null) === null);
}
{
  // a slot and a container are one box to the design's zero tokens: a slot the code draws as a plain box (no slot mark)
  // takes the design's zero padding and corner as a container does, so the kind is its one row (2026-12-01: a slot read
  // as a container kept a padding of 0 and no corner, two rows more on 3 components); a text or an instance is never a box
  const src = sourceOf('from-code.mjs');
  ok('a slot against a container is one kind for the design\'s zero tokens; a text against a container, or an instance, is not',
    zeroKin('slot', 'container') && zeroKin('container', 'slot') && zeroKin('text', 'text') && !zeroKin('text', 'container') && !zeroKin('instance', 'slot'));
  ok('…and both design-zero-token passes hold parts to it, never to kinds equal', (src.match(/zeroKin\(fe\.kind, e\.kind\)/g) || []).length === 2 && !/fe\.kind === e\.kind\) zeroFill/.test(src));
}
{
  // a token at the top of its collection has no group, so no slash in its name: still a token, by its value
  const value = (t) => ({ None: 0, 'S/0': 0 })[t] ?? t;
  const e = zeroTokens({ kind: 'graphic' }, { kind: 'graphic', radius: 'None' }, value);
  const w = zeroTokens({ kind: 'graphic' }, { kind: 'graphic', radius: 'mixed' }, value);
  ok('a zero corner the code leaves unset takes the design\'s token though its name has no group; a word that is no token is not taken', e.radius === 'None' && w.radius === undefined);
  // (2026-12-10: a tile's 0 by 0 layer, drawn where the design adds none, took another variant's corner token)
  const none = zeroTokens({ kind: 'graphic', width: 0, height: 0 }, { kind: 'graphic', radius: 'None' }, value);
  const edged = zeroTokens({ kind: 'graphic', width: 0, height: 0, border: { color: 'C/x', width: 1 } }, { kind: 'graphic', radius: 'None' }, value);
  ok('…but a part whose corners draw nothing (0 by 0, no stroke, no shadow) takes no corner: the code says none, and normalForm drops one either side', none.radius === undefined && edged.radius === 'None');
}
{
  // a layer the reading holds at combinations the design draws none of (its invalid ones, which the round trip leaves out,
  // eval roundTrip) has no design value to take: designOf fell back to the base and a tooltip's side layer took its gap
  // (2026-12-10: Icon button at Left and Start, a combination the library leaves out)
  const design = { props: { type: { type: 'enum', values: ['standard', 'icon'] }, side: { type: 'enum', values: ['top', 'left'] }, align: { type: 'enum', values: ['center', 'start'] }, on: { type: 'boolean' } },
    invalid: [{ side: 'left', align: 'start' }, { type: 'standard', side: 'top', align: 'start' }] };
  ok('a layer wholly inside the design\'s invalid combinations is undrawn; one reaching a drawn combination is not, nor any where none is invalid',
    undrawnLayer({ type: 'icon', side: 'left', align: 'start' }, design) && undrawnLayer({ side: 'left', align: 'start', on: true }, design)
    && !undrawnLayer({ side: 'left' }, design) && !undrawnLayer({ align: 'start' }, design) && undrawnLayer({ type: 'standard', align: 'start' }, design)
    && !undrawnLayer({ side: 'left', align: 'start' }, { ...design, invalid: [] })
    // (an axis with no values listed reaches no combination: never said undrawn on nothing)
    && !undrawnLayer({}, { props: { side: { type: 'enum' } }, invalid: [{ side: 'left' }] }));
  const src = sourceOf('from-code.mjs');
  ok('…and design-zero-token takes nothing for such a layer', src.includes("for (const v of fromCode.variants || []) {\n        if (undrawnLayer(v.when, figmaContract)) continue;"));
}
{
  // one test of what a token is, for every reader of one: a see-through fill and a gap named with no group
  const value = (t) => ({ Clear: 'rgba(0, 0, 0, 0)', Roomy: '8px' })[t] ?? t;
  const e = zeroTokens({ kind: 'instance' }, { kind: 'instance', background: 'Clear' }, value, { fill: true });
  const two = { a: { kind: 'text', parent: 'root' }, b: { kind: 'text', parent: 'root' } };
  const design = { props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, ...two }, variants: [] };
  const code = { props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 'Roomy' } }, ...structuredClone(two) }, variants: [] };
  stackLikeDesign(code, design, value);
  ok('a see-through fill and a gap bound to tokens with no group are tokens as a slashed one is', e.background === 'Clear' && code.anatomy.root.layout.firstOnTop === true);
}
{
  // the focus ring the reading makes of an outline is absolute but stacks with nothing: at the focus combination the
  // box still draws one child, so its stacking is the design's there too, no layer of its own (2026-12-03: 17
  // accepted readings rose 0 -> 1 when the ring alone made every focus combination keep the code's order)
  const props = { state: { type: 'enum', role: 'interaction', values: ['rest', 'focus'], default: 'rest' } };
  const kids = { label: { kind: 'text', parent: 'root' } };
  const design = { props, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, ...kids }, variants: [] };
  const ring = { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Ring', width: 2, align: 'inside' } };
  const code = { props, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, ...JSON.parse(JSON.stringify(kids)) }, variants: [{ when: { state: 'focus' }, add: { focusRing: ring } }] };
  stackLikeDesign(code, design, (t) => t);
  ok('a focus ring read off an outline leaves the box\'s stacking the design\'s at focus: no layer of its own', code.anatomy.root.layout.firstOnTop === true && !code.variants.some((v) => Object.keys(v.set || {}).some((k) => k.endsWith('.layout'))));
}
{
  // …under the library's settings, as the reading made the ring: a library whose focus state is another value
  // (2026-12-03 review: the house's pseudo-classes read it as no ring, so the box kept the code's order there)
  // (the design stacks the box first on top at that state alone: under the library's settings the ring is no child, so
  // the box draws one child there and takes the design's; under the house's the ring counts as a child, so the box
  // draws two there and keeps the stacking read, none; review of 2026-12-10: the settings must move the outcome)
  const props = { state: { type: 'enum', role: 'interaction', values: ['rest', 'keyboard'], default: 'rest' } };
  const kids = { label: { kind: 'text', parent: 'root' } };
  const design = { props, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, ...kids }, variants: [{ when: { state: 'keyboard' }, set: { 'root.layout': { direction: 'row', gap: 0, firstOnTop: true } } }] };
  const ring = { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Ring', width: 2, align: 'inside' } };
  const read = (settings) => { const c = { props, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, ...JSON.parse(JSON.stringify(kids)) }, variants: [{ when: { state: 'keyboard' }, add: { focusRing: ring } }] }; stackLikeDesign(c, design, (t) => t, null, settings, { ownPage: true }); return c; };
  const topAt = (c, state) => !!(expand(c, { state }).root.layout || {}).firstOnTop;
  const lib = read({ pseudoClasses: { keyboard: ':focus-visible' } }), house = read();
  // (at rest the box draws one child on both sides: its stacking orders nothing there, no value of either side,
  // to-figma unstacked, so it follows whatever the layout says; 2026-12-10)
  ok('a ring stacks with nothing under the library\'s settings: the box of one child takes the design\'s stacking at that state; under the house\'s, the ring a child, the stacking read is kept',
    topAt(lib, 'keyboard') && !topAt(house, 'keyboard') && !topAt(house, 'rest'), JSON.stringify([lib, house].map((c) => [c.anatomy.root.layout, c.variants])));
  // (land refused, 2026-12-11, a project's button: which layer code draws as an outline is the design's to say. Here the
  // design's ring is an outline (its box surely restacked, a placed icon beside the words at rest), while the reading's
  // own contract, its box stacked by nothing it read and holding that placed icon, would judge the ring covered and count
  // it a child, keeping the stacking read at the one-child focus state)
  const S = { pseudoClasses: { keyboard: ':focus-visible' } }, R = { ...ring, absolute: { x: 0, y: 0, end: 0, bottom: 0 } };
  const own = (top, withRing) => ({ props, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, ...(top && { firstOnTop: true }) } }, label: { kind: 'text', parent: 'root', order: 0 } },
    variants: [{ when: { state: 'rest' }, add: { icon: { kind: 'instance', component: 'Icon', parent: 'root', width: 8, height: 8, order: 1 } } }, ...(withRing ? [{ when: { state: 'keyboard' }, add: { focusRing: { ...R, order: 2 } } }] : [])] });
  const D = own(true, true), C = own(false, true);
  stackLikeDesign(C, D, (t) => t, null, S, { ownPage: true });
  ok('…a ring the design draws as an outline stacks with nothing, whatever the reading\'s own contract would judge of it: the box of one child there takes the design\'s stacking',
    topAt(C, 'keyboard'), JSON.stringify([C.anatomy.root.layout, C.variants]));
}
// a placed component's flag, as markup that writes every flag as a string carries it
ok('a flag written "false" is off, and one written "true", bare or empty is on', !carries({ selected: 'false' }, 'selected', true) && carries({ selected: 'false' }, 'selected', false) && carries({ selected: 'true' }, 'selected', true) && carries({ selected: '' }, 'selected', true) && carries({ 'data-selected': 'true' }, 'selected', true) && carries({}, 'selected', false) && !carries({}, 'selected', true));
ok('an absent flag is off only where it is HTML\'s own boolean attribute; a data- or aria- flag absent says nothing', carries({}, 'disabled', false) && !carries({}, 'isChecked', false) && !carries({}, 'loading', false) && carries({ 'aria-pressed': 'false' }, 'pressed', false));
// the four pairs: an element that takes the attribute or not, carrying it or not. A <label> takes no `required`, so one
// absent there says nothing, and its words are read as its main draws them by default (2026-12-22, report e6571c5a)
{ const on = { required: true }, flags = ['hidden', 'required', 'readonly'], combos = { 'Required=True': {}, 'Required=False': { required: false } }, label = ['hidden', 'inert', 'autofocus'];
  ok('an absent HTML boolean attribute is off only on an element that takes it: a <label> without required states nothing', carries({}, 'required', false) && !carries({}, 'required', false, null, label)
    && carries({}, 'hidden', false, null, label) && carries({ required: '' }, 'required', true, null, label) && carries({ 'data-required': 'false' }, 'required', false, null, label));
  ok('a placed component whose element takes no such attribute reads that axis from what is written alone, axes and combinations alike', placedAxes(null, combos, {}, { takes: label }).w.Required === undefined
    && placedAxes(null, combos, { 'data-required': 'false' }, { takes: label }).w.Required === 'False' && placedAxes(null, combos, {}).w.Required === 'False'
    && placedAxes({ Required: { True: {}, False: { required: false } } }, null, {}, { takes: label }).w.Required === undefined
    && placedAxes({ Required: { False: {}, True: on } }, null, {}, { takes: label }).w.Required === undefined && placedAxes({ Required: { False: {}, True: on } }, null, {}).w.Required === 'False');
  ok('an element\'s own boolean properties, and those of the controls inside it, are the flags it takes; a custom element names its own', flagsTakenBy({ tagName: 'LABEL', hidden: false, htmlFor: '' }, [], flags).join() === 'hidden'
    && flagsTakenBy({ tagName: 'DIV', hidden: false }, [{ tagName: 'INPUT', required: false, readOnly: true, value: '' }], flags).join() === 'hidden,required,readonly' && flagsTakenBy({ tagName: 'X-LABEL', hidden: false }, [], flags) === null);
  { const text = (content) => ({ kind: 'text', parent: 'root', content }), fc = { props: { label: { type: 'string', figma: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'box' }, label: text('{label}'), mark: text('*') }, variants: [] };
    ok('a placed instance\'s words are read beside a mark of its main\'s own drawn aria-hidden; an aria-hidden text its main does not draw is passed over; counted alike neither way, none is guessed', wordsDrawn(fc, [['Email', false], ['*', true]], {}, {}, {}).Label === 'Email'
      && wordsDrawn(fc, [['Email', false], ['*', false], ['x', true]], {}, {}, {}).Label === 'Email' && Object.keys(wordsDrawn(fc, [['Email', false]], {}, {}, {})).length === 0 && Object.keys(wordsDrawn(fc, [['Email', false], ['x', true]], {}, {}, {})).length === 0); }
  { const text = (content) => ({ kind: 'text', parent: 'root', content }), str = (f) => ({ type: 'string', figma: f, sets: ['x'] }), fc = { props: { label: str('Label'), more: str('Supporting') }, anatomy: { root: { kind: 'box' }, label: text('{label}'), more: text('{more}') }, variants: [] };
    const words = (...t) => JSON.stringify(wordsDrawn(fc, t, {}, {}, {})), got = [words(['Home', false], ['chevron_right', true]), words(['home_icon', true], ['Home', false]), words(['Home', false], ['Start here', false], ['chevron_right', true])];
    ok('an aria-hidden text is never a prop\'s words: an icon font\'s name beside a label is not its supporting text, before or after it; the texts told are read past it', got.join() === '{},{},{"Label":"Home","Supporting":"Start here"}', got.join()); }
  // (report ae471d87: what an inner control states for a host with no such attribute; each pair of host and control)
  { const host = { tagName: 'LABEL', hidden: false }, input = (...on) => ({ tagName: 'INPUT', hidden: false, required: false, checked: false, readOnly: false, disabled: false, hasAttribute: (f) => on.includes(f), getAttribute: () => null }), all = [...flags, 'checked', 'disabled'].filter((f, i, l) => l.indexOf(f) === i), inside = (...c) => flagsInside(host, c, all).join();
    ok('a host with no such attribute takes the flag its own controls all state, never one of several, never hidden or disabled', inside(input('required')) === 'required' && inside(input('checked')) === 'checked' && inside(input()) === '' && inside() === '' && inside(input('checked'), input()) === '' && inside(input('checked'), input('checked')) === 'checked'
      && inside(input('hidden', 'disabled')) === '' && flagsInside({ tagName: 'X-LABEL' }, [input('required')], all).join() === '', [inside(input('required')), inside(input('checked'), input()), inside(input('hidden', 'disabled'))].join('|'));
    const ax = { Required: { False: {}, True: { required: true } } }, read = (attrs, inner) => placedAxes(ax, null, attrs, { takes: ['required'], inner }).w.Required;
    ok('…and reads that axis by it, the host\'s own words first', read({}, ['required']) === 'True' && read({}, []) === 'False' && read({ 'data-required': 'false' }, ['required']) === 'False' && placedAxes(null, { 'Required=False': {}, 'Required=True': { required: true } }, {}, { takes: ['required'], inner: ['required'] }).w.Required === 'True', JSON.stringify([read({}, ['required']), read({ 'data-required': 'false' }, ['required'])])); }
  // (the review of 654849a50: one axis whose values a control's flags name together; each pair of who states what)
  { const ax = { State: { Rest: {}, Checked: { checked: true }, Disabled: { disabled: true }, Hover: { pseudo: 'hover' } } }, takes = ['checked', 'disabled'];
    const at = (host, o) => placedAxes(ax, null, host, { takes, ...o }), got = [at({}, { inner: ['checked'], innerDisabled: true }), at({}, { inner: ['checked'] }), at({ checked: '' }, { innerDisabled: true }), at({ disabled: '' }, { inner: ['checked'] }), at({}, { innerDisabled: true }), at({}, {})].map((x) => x.w.State).join();
    // covers from-code: state-checked
    ok('a checked control that is disabled reads disabled where one axis holds both, and checked were it not', got === 'Disabled,Checked,Checked,Disabled,Disabled,Rest' && at({}, { inner: ['checked'], innerDisabled: true }).enabledAs.State === 'Checked', got);
    // (report 7dd946d9: the same who-states-what, the mapping naming whole combinations)
    const whole = { 'Size=M, State=Rest': {}, 'Size=M, State=Checked': { checked: true }, 'Size=M, State=Disabled': { disabled: true }, 'Size=M, State=Busy': { loading: true }, 'Size=S, State=Rest': { size: 's' }, 'Size=S, State=Disabled': { size: 's', disabled: true }, 'Size=S, State=Busy': { size: 's', loading: true } };
    const by = (host, o) => placedAxes(null, whole, host, { takes, defaults: { size: 'm' }, ...o }), say = (x) => `${x.w.Size}/${x.w.State}`;
    const read = [by({}, { innerDisabled: true }), by({ size: 's' }, { innerDisabled: true }), by({}, { inner: ['checked'], innerDisabled: true }), by({}, { inner: ['checked'] }), by({ checked: '' }, { innerDisabled: true }), by({ size: 's', loading: '' }, { innerDisabled: true }), by({ size: 's', disabled: '' }), by({ size: 's' })].map(say).join();
    ok('a mapping of whole combinations reads an inner disabled as an axis does: after what the host states, before the other inner flags', read === 'M/Disabled,S/Disabled,M/Disabled,M/Checked,M/Checked,S/Busy,S/Disabled,S/Rest', read);
    const were = [by({ size: 's' }, { innerDisabled: true }), by({}, { inner: ['checked'], innerDisabled: true }), by({ size: 's', disabled: '' }), by({ size: 's' })].map((x) => JSON.stringify(x.enabledAs)).join();
    ok('…and says what it would be were it not disabled, on the axes that differ', were === '{"State":"Rest"},{"State":"Checked"},{"State":"Rest"},{}', were);
    // (each axis's own value in one combination: what the inner input states together is asked together, and its mirror, on both mappings)
    const both = { 'State=Rest, On=False': {}, 'State=Rest, On=True': { checked: true }, 'State=Disabled, On=False': { disabled: true }, 'State=Disabled, On=True': { disabled: true, checked: true } };
    const flat = { State: { Rest: {}, Checked: { checked: true }, Disabled: { disabled: true }, 'Checked disabled': { checked: true, disabled: true } } };
    const pair = (o) => { const x = placedAxes(null, both, {}, { takes, ...o }); return `${x.w.State}/${x.w.On}/${x.enabledAs.State}/${placedAxes(flat, null, {}, { takes, ...o }).w.State}`; };
    const pairs = [pair({ inner: ['checked'], innerDisabled: true }), pair({ innerDisabled: true }), pair({ inner: ['checked'] }), pair({})].join();
    ok('an inner input checked and disabled reads the combination that asks both, never one that leaves either out; an unchecked disabled one reads its mirror', pairs === 'Disabled/True/Rest/Checked disabled,Disabled/False/Rest/Disabled,Rest/True/undefined/Checked,Rest/False/undefined/Rest', pairs);
    // (what the host states is never given up for what an inner control does: added to where one value holds both, kept where none does)
    { const busy = { State: { Rest: {}, Selected: { selected: true }, 'Selected disabled': { selected: true, disabled: true }, Loading: { loading: true }, Disabled: { disabled: true } } }, on = (host, o) => placedAxes(busy, null, host, { takes: ['selected', 'disabled'], innerDisabled: true, ...o }).w.State;
      const combos = { 'State=Rest, On=False': {}, 'State=Loading, On=False': { loading: true }, 'State=Rest, On=True': { selected: true }, 'State=Disabled, On=True': { selected: true, disabled: true } }, c = placedAxes(null, combos, { loading: '', selected: '' }, { takes: ['selected', 'disabled'], innerDisabled: true }).w;
      const got = [on({ selected: '' }), on({}, { inner: ['selected'] }), on({ loading: '' }), on({ loading: '', selected: '' }), on({ loading: '' }, { inner: ['selected'] }), on({}), `${c.State}/${c.On}`].join();
      ok('a busy host stays what it states, selected or not, whatever its inner button\'s disabled would add; a selected one disabled inside reads both', /^Selected disabled,Selected disabled,Loading,(Selected|Loading),Loading,Disabled,(Loading\/False|Rest\/True)$/.test(got), got); }
    // (a flag the host merely does not write is no statement of it off; one it writes off is)
    { const off = { State: { Enabled: { disabled: false }, Disabled: { disabled: true }, Checked: { checked: true }, 'Checked disabled': { checked: true, disabled: true } } }, on = (host, inner = []) => placedAxes(off, null, host, { takes: ['checked', 'disabled'], inner, innerDisabled: true }).w.State;
      const got = [on({ checked: '' }), on({}, ['checked']), on({ 'data-disabled': 'false' })].join();
      ok('a value that asks a flag off gives way to an inner control\'s flag where the host writes nothing of it, and stands where the host writes it off', got === 'Checked disabled,Checked disabled,Enabled', got); }
    // covers report 9635421a: a disabled control inside a host that writes no `disabled` was read as Enabled
    { const how = { takes: ['disabled'], innerDisabled: true }, ax = { Enabled: { disabled: false }, Disabled: { disabled: true } }, one = (host, o = how) => placedAxes({ State: ax }, null, host, o).w.State;
      const whole = { 'State=Enabled, On=False': { disabled: false, checked: false }, 'State=Disabled, On=False': { disabled: true } }, w = placedAxes(null, whole, {}, { ...how, takes: ['disabled', 'checked'] }).w.State;
      const busy = placedAxes({ State: { Rest: { loading: false, disabled: false }, Loading: { loading: true, disabled: false }, Off: { disabled: true } } }, null, { loading: '' }, how).w.State;
      const got = [one({}), one({ 'data-disabled': 'false' }), one({}, { takes: ['disabled'] }), w, busy].join();
      ok('a host that writes no disabled is the disabled its control states, on an axis or a whole combination; one that writes it off, or states it is busy, stays so', got === 'Disabled,Enabled,Enabled,Disabled,Loading', got); }
    const two = (inner) => placedAxes({ Required: { No: { required: false }, Yes: { required: true } } }, null, {}, { takes: ['required'], inner }).w.Required;
    ok('…and a value asking a flag off is never read where an inner control states it', two(['required']) === 'Yes' && two([]) === 'No', `${two(['required'])} ${two([])}`);
    const ro = (host) => placedAxes({ RO: { No: {}, Yes: { readonly: true } } }, null, host, { takes: ['readonly'], inner: ['readonly'] }).w.RO;
    ok('…nor an inner flag where the host writes that flag in another spelling', ro({}) === 'Yes' && ro({ 'data-readonly': 'false' }) === 'No' && ro({ 'data-read-only': 'false' }) !== 'Yes', `${ro({})} ${ro({ 'data-read-only': 'false' })}`);
    const el = inputOf, inside = (...c) => flagsInside({ tagName: 'DIV' }, c, ['required', 'readonly']).join();
    ok('…a picker\'s readonly text box is not read-only, and a hidden input beside a required one is passed over', inside(el({ readonly: '', role: 'combobox' })) === '' && inside(el({ readonly: '', 'aria-haspopup': 'dialog' })) === '' && inside(el({ readonly: '' })) === 'readonly' && inside(el({}, 'hidden'), el({ required: '' })) === 'required', inside(el({}, 'hidden'), el({ required: '' })));
    // (WAI-ARIA 1.2, aria-haspopup: "false", the default, and an empty value are no popup; report d1e14a60)
    { const pops = ['false', '', 'true', 'menu', 'listbox', 'tree', 'grid', 'dialog'].map((v) => inside(el({ readonly: '', 'aria-haspopup': v })) || '-').join(); ok('…while one stating aria-haspopup false or empty opens nothing: it is read-only', pops === 'readonly,readonly,-,-,-,-,-,-', pops); } }
  ok('what a placed instance would be were it not disabled is read whatever its element takes', placedAxes({ State: { Rest: {}, Disabled: { disabled: true } } }, null, { 'data-disabled': 'true' }, { takes: label }).enabledAs.State === 'Rest'); }
ok('an arg by its own attribute, else by a data attribute holding its value, never the walk\'s own marks', carries({ size: 'sm' }, 'size', 'sm') && !carries({ size: 'md' }, 'size', 'sm') && carries({ 'data-hierarchy': 'primary' }, 'variant', 'primary') && !carries({ 'data-figma-id': 'primary' }, 'variant', 'primary'));
ok('an arg is read by its own name alone: one that only ends in Option is no other attribute\'s (a rename is what the writer says, attrsByArg)', !carries({ type: 'revealed' }, 'typeOption', 'revealed') && carries({ 'type-option': 'x' }, 'typeOption', 'x'));
// a box that only wraps one svg and names its glyph (data-icon, or data-name as the parity probe reads a library icon's) is
// that glyph: a mark named so, never a container with a graphic inside
{
  const { glyphBox } = await import('./from-code.mjs');
  const el = (tag, attrs = {}, kids = [], text = '') => ({ tagName: tag.toUpperCase(), attrs, children: kids, childNodes: [...kids, ...(text ? [{ nodeType: 3, textContent: text }] : [])], getAttribute(k) { return this.attrs[k] ?? null; } });
  const svg = el('svg');
  ok('glyphBox: a box holding one svg and naming its glyph is that glyph, by name; one naming none, holding words or more than the svg, or an svg itself is none',
    glyphBox(el('ds-icon', { 'data-name': 'house' }, [svg])) === 'house' && glyphBox(el('span', { 'data-icon': 'x' }, [svg])) === 'x'
    && glyphBox(el('ds-icon', {}, [svg])) === null && glyphBox(el('ds-icon', { 'data-name': 'house' }, [svg], 'Home')) === null
    && glyphBox(el('ds-icon', { 'data-name': 'house' }, [svg, el('span')])) === null && glyphBox(el('div', { 'data-name': 'card' }, [el('span')])) === null
    && glyphBox(el('svg', { 'data-name': 'house' }, [])) === null);
  const { fillsBox } = await import('./from-code.mjs');
  const r = (left, top, width, height) => ({ left, top, width, height });
  ok('fillsBox: a glyph drawn over its whole box leaves its layout no room to say (dropped); one inset or smaller keeps it',
    fillsBox(r(10, 10, 20, 20), r(10.2, 10, 20, 19.8)) && !fillsBox(r(10, 10, 24, 24), r(12, 12, 20, 20)) && !fillsBox(r(0, 0, 20, 20), null));
}
// a list's item there for the list alone is read through to its one child; one that paints, is named, or holds more is a part
{
  const { listWrapper } = await import('./from-code.mjs');
  const clear = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
  const kid = { tagName: 'DS-NAVIGATION-ITEM', getBoundingClientRect: () => ({ left: 0, top: 0, width: 80, height: 40 }) };
  const li = (attrs = {}, kids = [kid], text = '') => ({ tagName: 'LI', attrs, children: kids, childNodes: [...kids, ...(text ? [{ nodeType: 3, textContent: text }] : [])], hasAttribute(k) { return k in this.attrs; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 80, height: 40 }) });
  const S = (o = {}) => ({ opacity: '1', transform: 'none', display: 'list-item', listStyleType: 'none', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', outlineStyle: 'none', outlineWidth: '0px', ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((k) => [[`padding${k}`, '0px'], [`border${k}Width`, '0px']])), ...o });
  ok('listWrapper: a bare <li> around one element is read through; one painted, padded, named, with words or two children, or no <li>, is not',
    listWrapper(li(), S(), clear) && !listWrapper(li(), S({ backgroundColor: 'rgb(1, 2, 3)' }), clear) && !listWrapper(li(), S({ paddingTop: '4px' }), clear)
    && !listWrapper(li({ 'data-figma-id': 'x' }), S(), clear) && !listWrapper(li({}, [kid], 'Home'), S(), clear) && !listWrapper(li({}, [kid, kid]), S(), clear)
    && !listWrapper({ ...li(), tagName: 'DIV' }, S(), clear));
}
// a part the code repeats among its siblings is numbered as derive numbers a repeated layer (Item, Item#2: item, item_2),
// never as a layer whose name ends in a number (Item 2: item2)
{
  const { repeatId } = await import('./from-code.mjs');
  ok('repeatId: the first keeps its id, the second and on take _N, as derive spells a repeat', repeatId('list/navigationItem', 1) === 'list/navigationItem' && repeatId('list/navigationItem', 2) === 'list/navigationItem_2' && repeatId('li', 4) === 'li_4');
}
// review of 2026-12-04: each of the four rules above holds only where it should
{
  const { listWrapper, glyphBox, repeatId, namedAt } = await import('./from-code.mjs');
  const clear = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
  const rect = (l, t, w, h) => ({ left: l, top: t, width: w, height: h });
  const kid = { tagName: 'DS-NAVIGATION-ITEM', getBoundingClientRect: () => rect(0, 0, 80, 40) };
  const li = (r = rect(0, 0, 80, 40)) => ({ tagName: 'LI', attrs: {}, children: [kid], childNodes: [kid], hasAttribute(k) { return k in this.attrs; }, getBoundingClientRect: always(r) });
  const S = (o = {}) => ({ display: 'list-item', listStyleType: 'none', opacity: '1', transform: 'none', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', outlineStyle: 'none', outlineWidth: '0px',
    ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((k) => [[`padding${k}`, '0px'], [`border${k}Width`, '0px'], [`margin${k}`, '0px']])), ...o });
  ok('listWrapper: an <li> see-through, moved, with a margin, a marker or a box past its child\'s (a min size) is a part of its own',
    listWrapper(li(), S(), clear) && !listWrapper(li(), S({ opacity: '0.5' }), clear) && !listWrapper(li(), S({ transform: 'matrix(1, 0, 0, 1, 4, 0)' }), clear)
    && !listWrapper(li(), S({ marginTop: '8px' }), clear) && !listWrapper(li(), S({ listStyleType: 'disc' }), clear) && !listWrapper(li(rect(0, 0, 80, 48)), S(), clear));
  const svg = { tagName: 'SVG' };
  const host = { tagName: 'SPAN', attrs: { 'data-name': 'house' }, children: [svg], childNodes: [svg], getAttribute(k) { return this.attrs[k] ?? null; } };
  ok('glyphBox: a host the design draws as a frame (its mapped layer a container: a padded icon container) stays a box', glyphBox(host, 'instance') === 'house' && glyphBox(host, null) === 'house' && glyphBox(host, 'container') === null);
  const taken = new Set(['item_2']);
  ok('repeatId: a number a mapped part already holds is skipped (item_2 mapped, the code\'s second item item_3)', repeatId('item', 2, (x) => taken.has(x)) === 'item_3' && repeatId('item', 2) === 'item_2');
  const named = [['a', 'label', 'text'], ['a', 'root', 'container']];
  ok('namedAt: the root before a layer it shares an element with, whatever the combination draws (root at depth 0, and never dropped)',
    namedAt(named, { label: {}, root: {} }).map((x) => x[1]).join() === 'root,label' && namedAt(named, { label: {} }).map((x) => x[1]).join() === 'root,label');
}
// the layers a mapping names, shallowest first, the root before all: a label mapped to the root's own element is its words
{
  const { namedLayers } = await import('./from-code.mjs');
  const n = namedLayers({ label: { selector: 'ds-x > a' }, 'icon/icon': { selector: 'ds-x svg' }, icon: { selector: 'ds-x ds-icon' }, root: { selector: 'ds-x > a' } }, (id) => (id === 'label' ? 'text' : null));
  ok('namedLayers: the root first, then by depth, each with its selector and kind (a label the mapping lists before the root it shares an element with is that root\'s words, never its name)',
    JSON.stringify(n) === JSON.stringify([['ds-x > a', 'root', null], ['ds-x > a', 'label', 'text'], ['ds-x ds-icon', 'icon', null], ['ds-x svg', 'icon/icon', null]]), JSON.stringify(n));
}
// a placed component's layer mapped to its root inside its host: the host takes the id; a layer inside it stays
{
  const { elementOfLayer } = await import('./from-code.mjs');
  const el = (tag, cls = [], attrs = {}) => ({ tagName: tag.toUpperCase(), classList: cls, attrs, parentElement: null, firstElementChild: null, getAttribute(k) { return this.attrs[k] ?? null; } });
  const host = el('ds-button'), inner = el('button'); inner.parentElement = host; host.firstElementChild = inner;
  const box = el('div'), first = el('span'); first.parentElement = box; box.firstElementChild = first;
  const others = { button: true };
  const R = '^ds-(.+)$';
  ok('a placed component\'s layer mapped to its root names the host that places it', elementOfLayer(inner, 'footer/buttons/button_2', 'instance', R, others)[0] === host);
  ok('an element that is no other component\'s root names itself', elementOfLayer(first, 'footer/x', 'instance', R, others)[0] === first);
  ok('a layer inside a placed component the mapping names alone (not the instance) stays on that root', elementOfLayer(inner, 'footer/chip/label', 'text', R, others)[0] === inner && !elementOfLayer(inner, 'footer/chip/label', 'text', R, others)[1]);
  host.attrs['data-figma-id'] = 'footer/button';
  ok('a layer inside a placed component, mapped to its root, stays on that root', elementOfLayer(inner, 'footer/button/container', 'container', R, others)[0] === inner);
  ok('a text inside a placed component, mapped to its root, is that root\'s words', elementOfLayer(inner, 'footer/button/label', 'text', R, others)[1] === true);
  const day = el('ds-button', [], { 'data-figma-id': 'footer/day' }), words = el('span', [], { 'data-part': 'value' }); words.parentElement = day; day.firstElementChild = words;
  ok('a part first in a placed component that draws no root of its own is that part, never the component\'s words', elementOfLayer(words, 'footer/day/value', 'text', R, others)[0] === words && elementOfLayer(words, 'footer/day/value', 'text', R, others)[1] === false);
}
// a placed instance the mapping names is opened at any depth of placing: an override two deep (a slider's stop's dot,
// inside its Stops) is read, not left to the inner component's own value (a library's standard slider)
{
  const { opensPlaced } = await import('./from-code.mjs');
  const inPage = new Function(`return ${opensPlaced.toString()}`)();
  ok('a placed instance the mapping names is opened at the top, and inside another the mapping names it under',
    inPage(false, 'showStopsStops', true) && inPage('showStopsStops', 'showStopsStops/trackStop1', true));
  ok('one the mapping does not name, or named under another instance, is not opened',
    !inPage(false, 'stops', false) && !inPage('showStopsStops', 'showStopsStops/trackStop1', false) && !inPage('other', 'showStopsStops/trackStop1', true));
}

// a placed component's place is written on the control its host wraps (to-code's `ds-icon-button > button`): its CSS
// order is read there, as the browser lays it out (a library's text field: a trailing icon after the input's box)
{
  const { cssOrderOf, laidOutOf } = await import('./from-code.mjs');
  const order = new Function(`return ${cssOrderOf.toString()}`)(), laid = new Function(`return ${laidOutOf.toString()}`)();
  const inPage = (n, parent, style) => order(n, parent, style, laid);
  const row = { display: 'flex', getAttribute: () => 'layer' };
  const button = { style: { display: 'inline-flex', order: '2' }, ...laidOut };
  const host = { style: { display: 'contents', order: '0' }, firstElementChild: button, children: [button], childElementCount: 1, parentElement: { ...row, style: row } };
  const style = styleOf;
  // covers from-code: css-order
  ok('a host that draws no box takes its control\'s CSS order; a box its own, and none outside a flex or grid parent',
    inPage(host, 'layer', style) === 2 && inPage({ style: { display: 'block', order: '3' }, parentElement: host.parentElement }, 'layer', style) === 3
    && inPage({ style: { display: 'block', order: '3' }, parentElement: { display: 'block', getAttribute: () => 'layer' } }, 'layer', style) === null
    && ((c) => inPage({ ...host, firstElementChild: c, children: [c] }, 'layer', style) === null)({ style: { order: '0' }, ...laidOut }));
  // (review of 2026-11-30: a host with two children laid out at different orders sits at the least; one with none laid out has none, never its own)
  const kid = (o, position = 'static') => ({ style: { display: 'block', order: o, position }, getClientRects: laidOut.getClientRects });
  // (third review: a child out of the flow takes no place in the order, so the least is of those in it; all, where every one is out)
  ok('a contents host with an absolute child at order -5 and a static one at 3 takes 3; with both absolute, -5',
    inPage({ ...host, children: [kid('-5', 'absolute'), kid('3')] }, 'layer', style) === 3 && inPage({ ...host, children: [kid('-5', 'absolute'), kid('3', 'fixed')] }, 'layer', style) === -5);
  ok('a contents host with two children at orders 3 and 1 takes 1, whichever comes first; one with none laid out has no order',
    inPage({ ...host, children: [kid('3'), kid('1')] }, 'layer', style) === 1 && inPage({ ...host, style: { display: 'contents', order: '5' }, children: [] }, 'layer', style) === null);
}

// a placed instance's own styling is read off the box it draws: a host that draws none (display: contents) draws it
// through its control, where to-code writes this component's override on it (`> [data-part="icon-button"] > button`:
// a split button's corners, padding and sides read nothing off the host)
{
  const { ownBoxOf, rootBelowHost, hostIn } = await import('./from-code.mjs');
  ok('hostIn: the bare host is self, a child path below, any other shape other, a longer tag none',
    hostIn('ds-toggle', 'ds-toggle').self && hostIn('a > ds-toggle > fieldset', 'ds-toggle').below === '> fieldset' && hostIn('ds-toggle[data-on] > fieldset', 'ds-toggle').other
    && hostIn('ds-toggle fieldset', 'ds-toggle').other && hostIn('ds-toggle-group > b', 'ds-toggle') === null && hostIn('x-ds-toggle', 'ds-toggle') === null);
  // a placed component drawing on an inner element (a fieldset in a custom element) is read there, as its own mapping
  // names its root under its host; any other shape of root is the host itself (2026-12-01: a toggle read border-less)
  ok('rootBelowHost: a root reached from the bare host by child combinators, as the path under it; any other shape none',
    rootBelowHost('[data-parity="c"] ds-toggle > fieldset', 'ds-toggle') === '> fieldset' && rootBelowHost('ds-nav > [data-side] > ds-toggle > fieldset', 'ds-toggle') === '> fieldset'
    && rootBelowHost('ds-x>div > span', 'ds-x') === '> div > span' && rootBelowHost('ds-toggle', 'ds-toggle') === null && rootBelowHost('ds-toggle fieldset', 'ds-toggle') === null
    && rootBelowHost('ds-toggle[data-on] > fieldset', 'ds-toggle') === null && rootBelowHost('x-ds-toggle > fieldset', 'ds-toggle') === null && rootBelowHost(null, 'ds-toggle') === null && rootBelowHost('ds-toggle > fieldset', null) === null);
  const inPage = new Function(`return ${ownBoxOf.toString()}`)();
  const el = (st, attrs = []) => ({ style: st, hasAttribute: (k) => attrs.includes(k) }), style = (n) => n.style;
  const button = el({ display: 'inline-flex' });
  const host = { style: { display: 'contents' }, firstElementChild: button, childElementCount: 1 };
  ok('a contents host whose child is not its one control (another child beside it, or a layer read as its own part) is read off itself',
    inPage({ ...host, childElementCount: 2 }, style) !== button && inPage({ ...host, firstElementChild: el({ display: 'block' }, ['data-contract-id']) }, style).style.display === 'contents');
  ok('a placed instance\'s styling is read off its control where its host draws no box, else off itself',
    inPage(host, style) === button && inPage({ ...host, style: { display: 'flex' } }, style).style.display === 'flex' && inPage({ style: { display: 'contents' }, firstElementChild: null }, style).style.display === 'contents');
  // (its opacity too: a text field's disabled icon buttons, 0.38 on the control, read 1 off their contents host, 2026-11-29)
  const { boxOpacity } = await import('./from-code.mjs');
  const opacityIn = new Function(`return ${boxOpacity.toString()}`)();
  const dim = el({ display: 'inline-flex', opacity: '0.38' });
  // covers from-code: opacity
  ok('a placed instance\'s opacity is read off its control where its host draws no box, else off itself',
    opacityIn({ ...host, style: { display: 'contents', opacity: '1' }, firstElementChild: dim }, style, inPage) === 0.38 && opacityIn({ ...host, style: { display: 'flex', opacity: '0.5' }, firstElementChild: dim }, style, inPage) === 0.5);
}

// a placed instance's box is chosen once: the root its own mapping names under its host, unless that is a layer the
// placing component reads as its part or no browser parses the path; opacity compounded through a host that draws a box
{
  const { placedBoxOf, ownBoxOf, boxOpacity } = await import('./from-code.mjs');
  const pick = new Function(`return ${placedBoxOf.toString()}`)(), own = new Function(`return ${ownBoxOf.toString()}`)(), opa = new Function(`return ${boxOpacity.toString()}`)();
  const style = (n) => n.style, fs = (attrs = [], op = '1') => ({ style: { display: 'flex', opacity: op }, hasAttribute: (k) => attrs.includes(k) });
  const host = (child, st = { display: 'flex', opacity: '1' }, bad = false) => ({ style: st, firstElementChild: child, childElementCount: 1, querySelector: (q) => { if (bad) throw new SyntaxError(q); return q === ':scope > fieldset' ? child : null; } });
  const inner = fs([], '0.5'), h = host(inner, { display: 'flex', opacity: '0.5' });
  const ch = host(fs(), { display: 'contents', opacity: '1' }), e = pick(ch, style, '> fieldset', own, opa);
  const a = pick(h, style, '> fieldset', own, opa), b = pick(host(fs(['data-contract-id'])), style, '> fieldset', own, opa), c = pick(host(inner, undefined, true), style, '> fieldset', own, opa), d = pick(host(inner), style, null, own, opa);
  ok('placedBoxOf: the named root, at its path, opacity compounded through a host that draws a box; a part, a bad path or none is the host',
    a.box === inner && a.at === '> fieldset' && a.opacity === 0.25 && b.at === null && b.box.firstElementChild && c.at === null && c.unread === '> fieldset' && d.at === null && d.box.style.display === 'flex'
    && a.flow === null && e.at === '> fieldset' && e.flow === '> :first-child');
}

// where a part is and how big is read off the boxes laid out in its place, never a contents host's own 0-by-0 rect:
// one child's, several children's union, none where it holds none; its styling stays ownBoxOf's (review of 2026-11-30:
// a contents host with two children, or with a part for a child, read its own empty rect for its box and insets)
{
  const { laidOutOf, laidOutRect } = await import('./from-code.mjs');
  const laid = new Function(`return ${laidOutOf.toString()}`)(), rect = new Function(`return ${laidOutRect.toString()}`)();
  const box = (l, t, r, b, extra = {}) => ({ style: { display: 'block' }, children: [], getClientRects: laidOut.getClientRects, getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b }), ...extra });
  const host = (kids) => ({ style: { display: 'contents' }, children: kids, getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0 }) });
  const style = (n) => n.style, at = (n) => JSON.stringify(rect(n, style, laid));
  ok('a contents host with two children is where both are laid out, their union; with a part for its one child, that child\'s; with none, no rect',
    at(host([box(10, 4, 30, 20), box(40, 0, 60, 16)])) === '{"left":10,"top":0,"right":60,"bottom":20,"width":50,"height":20}'
    && at(host([box(10, 4, 30, 20, { hasAttribute: (k) => k === 'data-contract-id' })])) === '{"left":10,"top":4,"right":30,"bottom":20,"width":20,"height":16}'
    && rect(host([]), style, laid) === null && rect(host([{ ...box(1, 1, 2, 2), style: { display: 'none' }, getClientRects: () => [] }]), style, laid) === null
    // (a child that is a contents host itself is its children's; one that draws no box, no client rects, is left out)
    && at(host([host([box(0, 0, 10, 10), box(20, 0, 30, 10)]), box(40, 0, 50, 10, { getClientRects: () => [] })])) === '{"left":0,"top":0,"right":30,"bottom":10,"width":30,"height":10}'
    && at(box(1, 2, 5, 9)) === '{"left":1,"top":2,"right":5,"bottom":9,"width":4,"height":7}');
}

// a child out of the flow paints where the browser paints it, never where a CSS order would put it: order moves only a
// flex or grid item (CSS Flexbox 4.1, 4.3), and an absolute child paints over the box's unpositioned children, in markup
// order among the positioned, a z-index over all (CSS 2 Appendix E); the children in the flow keep their laid-out order
{
  const { stackOf, laidOutOf } = await import('./from-code.mjs'), { siblingOrderSource, liftsAloneSource } = await import('./rules.mjs');
  const stackIn = new Function(`return ${stackOf.toString()}`)(), laid = new Function(`return ${laidOutOf.toString()}`)(), stack = (n, style, lifts) => stackIn(n, style, lifts, laid), order = new Function(`return ${siblingOrderSource()}`)(), lifts = new Function(`return ${liftsAloneSource()}`)();
  const style = styleOf;
  const kid = (st) => ({ style: { display: 'block', position: 'static', zIndex: 'auto', ...st }, parentElement: { style: { display: 'flex' } } });
  const said = (n) => JSON.stringify(stack(n, style, lifts));
  // (an unpositioned child that makes a stacking context of its own paints with the positioned, in markup order: CSS 2
  // Appendix E, css-color's note on opacity, css-transforms)
  ok('a child in the flow that stacks alone (see-through, transformed, filtered, isolated, blended) is lifted; one at its defaults is not',
    ['opacity: 0.5', 'transform: matrix(1, 0, 0, 1, 2, 0)', 'rotate: 45deg', 'translate: 2px', 'scale: -1 1', 'filter: blur(2px)', 'isolation: isolate', 'mixBlendMode: multiply', 'willChange: transform', 'contain: paint', 'clipPath: circle(50%)', 'perspective: 100px', 'maskImage: linear-gradient(red, red)', 'viewTransitionName: bar', 'contentVisibility: auto', 'transformStyle: preserve-3d', 'willChange: clip-path']
      .every((d) => { const [k, v] = d.split(': '); return said(kid({ [k]: v })) === '{"lifted":true}'; })
    && said(kid({ opacity: '1', transform: 'none', rotate: 'none', filter: 'none', isolation: 'auto', mixBlendMode: 'normal', willChange: 'auto', contain: 'size', clipPath: 'none', perspective: 'none', maskImage: 'none', viewTransitionName: 'none', contentVisibility: 'visible', transformStyle: 'flat' })) === '{}');
  // covers from-code: css-z-index
  ok('what stacks a child: out of the flow, positioned in it, a z-index where it applies (positioned, or a flex item), none on a block\'s child',
    said(kid({ position: 'absolute' })) === '{"out":true}' && said(kid({ position: 'relative' })) === '{"lifted":true}' && said(kid({})) === '{}'
    && said(kid({ zIndex: '2' })) === '{"z":2}' && said(kid({ position: 'absolute', zIndex: '-1' })) === '{"out":true,"z":-1}'
    && said({ ...kid({ zIndex: '2' }), parentElement: { style: { display: 'block' } } }) === '{}');
  // (a turned part drawn in a wrapper that is a box: the wrapper is what its parent lays out and stacks, to-code turnedParts)
  const turnedKid = (wrap) => ({ style: { display: 'block', position: 'absolute', zIndex: 'auto', rotate: '90deg' }, parentElement: { hasAttribute: (a) => a === 'data-turn', style: { display: 'block', position: 'relative', zIndex: '2', ...wrap }, parentElement: { style: { display: 'flex' } } } });
  ok('a part turned in a wrapper stacks as its wrapper does, in the flow; one whose wrapper draws no box as itself',
    said(turnedKid({})) === '{"lifted":true,"z":2}' && said(turnedKid({ display: 'contents', position: 'static', zIndex: 'auto' })) === '{"out":true}');
  ok('a host that draws no box stacks as its control does',
    ((c) => said({ style: { display: 'contents', position: 'static', zIndex: 'auto' }, firstElementChild: c, children: [c], childElementCount: 1, parentElement: { style: { display: 'flex' } } }))({ style: { display: 'block', position: 'absolute', zIndex: '3' }, ...laidOut }) === '{"out":true,"z":3}');
  // (review of 2026-11-30: two children that differ: out only where both are, lifted where either is, the greater z; none laid out, nothing)
  const two = (a, b) => said({ style: { display: 'contents', position: 'static', zIndex: 'auto' }, children: [a, b].map((st) => ({ style: { display: 'block', position: 'static', zIndex: 'auto', ...st }, getClientRects: laidOut.getClientRects })), parentElement: { style: { display: 'flex' } } });
  ok('a host with two children stacks out only where both are out, lifted where one is lifted or out, at the greater z; with none laid out, it says nothing',
    two({ position: 'absolute', zIndex: '1' }, { zIndex: '4' }) === '{"lifted":true,"z":4}' && two({ position: 'absolute' }, { position: 'fixed' }) === '{"out":true}' && two({ position: 'relative' }, {}) === '{"lifted":true}'
    && said({ style: { display: 'contents', position: 'absolute', zIndex: '9' }, children: [], parentElement: { style: { display: 'flex' } } }) === '{}');
  // (third review: an absolute box beside one in the flow lifts the part, as the positioned paint; a box with no z is
  // at level 0, so a negative z beside it says nothing and lifts nothing, and stands where both are negative)
  ok('a host with an absolute child and a static one is lifted; a z of -1 beside a box at level 0 says nothing and is not lifted, -1 and -3 say -1',
    two({ position: 'absolute' }, {}) === '{"lifted":true}' && two({ position: 'absolute', zIndex: '-1' }, {}) === '{}'
    && two({ position: 'absolute', zIndex: '-1' }, { position: 'relative', zIndex: '-3' }) === '{"lifted":true,"z":-1}', JSON.stringify([two({ position: 'absolute' }, {}), two({ position: 'absolute', zIndex: '-1' }, {})]));
  const ids = (xs) => order(xs).map((e) => e.id).join();
  ok('an absolute child written between two others with a CSS order paints over both, its order read from no declaration',
    ids([{ id: 'a' }, { id: 'abs', cssOrder: 1, stack: { out: true } }, { id: 'b', cssOrder: 2 }]) === 'a,b,abs');
  ok('two absolute children paint in markup order; the flow keeps its CSS order',
    ids([{ id: 'x', stack: { out: true } }, { id: 'a', cssOrder: 1 }, { id: 'y', stack: { out: true } }, { id: 'b', cssOrder: 0 }]) === 'b,a,x,y');
  // covers from-code: children-order css-z-index
  ok('a z-index puts an absolute child between the children it paints over and under, and absolute children in z order',
    ids([{ id: 'a', stack: { z: 1 } }, { id: 'abs', stack: { out: true, z: 2 } }, { id: 'b', stack: { z: 3 } }]) === 'a,abs,b'
    && ids([{ id: 'abs', stack: { out: true, z: 2 } }, { id: 'abs2', stack: { out: true, z: 1 } }, { id: 'a', stack: { z: 3 } }]) === 'abs2,abs,a');
  // covers from-code: css-z-index
  { const root = { at: [0], context: true, z: 0, level: 0 };
    const part = (id, stack, ...chain) => ({ id, stack: { ...stack, chain: [root, ...chain] } });
    ok('a part inside a wrapper of z-index 2 paints over a sibling of z-index 1, whatever its own z-index, and one in a modal dialog over a higher z-index outside it',
      ids([part('a', { out: true }, box(0, z(2)), box(0, { lifted: true })), part('b', { out: true, z: 1 }, box(1, z(1)))]) === 'b,a'
      && ids([part('bar', { out: true, z: 1 }, box(0, { ...z(0), top: true }), box(0, z(1))), part('high', { out: true, z: 5 }, box(1, z(5)))]) === 'high,bar'); }
  // browser-fact:flex-order-sorts-layout-and-paint
  ok('a CSS order moves what a positioned child in the flow paints over; one out of the flow counts as order 0',
    ids([{ id: 'a', cssOrder: 1, stack: { lifted: true } }, { id: 'abs', cssOrder: 2, stack: { out: true } }]) === 'abs,a' && ids([{ id: 'a', stack: { lifted: true } }, { id: 'abs', cssOrder: -1, stack: { out: true } }]) === 'a,abs');
  ok('below 0 it paints under the flow; a child in the flow positioned after it in the markup paints over it',
    ids([{ id: 'a' }, { id: 'abs', stack: { out: true, z: -1 } }]) === 'abs,a'
    && ids([{ id: 'abs', stack: { out: true } }, { id: 'a', stack: { lifted: true } }]) === 'abs,a' && ids([{ id: 'a', stack: { lifted: true } }, { id: 'abs', stack: { out: true } }]) === 'a,abs');
}
// a part turned a quarter sits in a wrapper (to-code turnedParts, [data-turn]): its parent is the wrapper's, and where the
// wrapper is a box (the part turned) the wrapper is what the parent lays out, its order the wrapper's; where it is none
// (display: contents) the part is laid out as if the wrapper were not there
{
  const { cssOrderOf, turnOf, laidOutOf } = await import('./from-code.mjs');
  const orderIn = new Function(`return ${cssOrderOf.toString()}`)(), laid = new Function(`return ${laidOutOf.toString()}`)(), order = (n, parent, style) => orderIn(n, parent, style, laid), turn = new Function(`return ${turnOf.toString()}`)();
  const style = styleOf;
  const row = { display: 'flex', getAttribute: () => 'layer', hasAttribute: () => false };
  const box = (display, o) => ({ style: { display, order: o }, parentElement: row, hasAttribute: (a) => a === 'data-turn', getAttribute: () => null });
  const part = (w, o = '0') => { const n = { style: { display: 'block', order: o }, parentElement: w, hasAttribute: () => false }; w.firstElementChild = n; return n; };
  const shown = box('block', '4'), gone = box('contents', '0'), on = part(shown), off = part(gone, '5');
  ok('a turned part is laid out by its wrapper, and an unturned one as if the wrapper were not there: its parent and its order read so',
    turn(on, style).up === row && turn(on, style).flow === shown && turn(on, style).turned === true && turn(off, style).up === row && turn(off, style).flow === off && turn(off, style).turned === false
    && turn({ style: {}, parentElement: row, hasAttribute: () => false }, style).up === row && order(on, 'layer', style) === 4 && order(off, 'layer', style) === 5);
}

// a frame whose content scrolls beside a part fixed to it: to-code draws the content in a box of its own, [data-scroll],
// beside the fixed part in a frame that says contain: layout (to-code scrollBoxes). The box is no part: what it holds has
// the frame for its parent. A fixed part is the frame's only where the frame is what holds it (css-position-3 §2.1)
{
  const M = await import('./from-code-boxes.mjs'), { gridCell } = await import('../shared/page-place.mjs');
  const [boxOf, held, turn, orderOf, cell, stack, laid, kept] = ['scrollBoxOf', 'fixedIn', 'turnOf', 'cssOrderOf', 'cellOf', 'stackOf', 'laidOutOf', 'keptPlace'].map((k) => M[k] && new Function(`return ${M[k].toString()}`)());
  const style = (n) => n.style, at = { 'data-contract-id': 'root' };
  const el = (st, attrs = {}, kids = []) => { const n = { nodeType: 1, style: { display: 'block', position: 'static', visibility: 'visible', order: '0', contain: 'none', overflowX: 'visible', overflowY: 'visible', ...st }, children: kids, childNodes: kids, childElementCount: kids.length, ...attrsOf(attrs), getClientRects: laidOut.getClientRects }; kids.forEach((c) => { c.parentElement = n; }); n.firstElementChild = kids[0] || null; return n; };
  const drawn = (display, frame = { contain: 'layout' }) => { const a = el({ order: '2' }), b = el({}), head = el({ position: 'fixed' }), box = el({ display, position: 'relative', overflowY: 'auto', overflowX: 'hidden' }, { 'data-scroll': '', 'data-contract-scroll': 'root' }, [a, b]); return { a, b, head, box, root: el({ display: 'flex', ...frame }, at, [box, head]) }; };
  const on = drawn('flex'), off = drawn('contents'), foreign = drawn('flex', { contain: 'none' });
  ok('the box to-code draws for what scrolls is found by its mark in a frame that contains; the same name on foreign code, its frame containing nothing, is a part like any other',
    !!boxOf && boxOf(on.root, style) === on.box && boxOf(off.root, style) === off.box && boxOf(foreign.root, style) === null && boxOf(on.box, style) === null);
  const t = (x) => turn(x, style);
  ok('…what it holds is laid out by it where it is a box, by the frame where it is none, and is the frame\'s part either way',
    t(on.a).up === on.box && t(on.a).frame === on.root && t(off.a).up === off.root && t(off.a).frame === off.root && t(on.head).up === on.root && t(on.head).frame === on.root);
  ok('…its order read in either, and its place among the frame\'s children',
    orderOf(on.a, 'root', style, laid) === 2 && orderOf(off.a, 'root', style, laid) === 2 && kept(on.a, 'root', 0, style, laid, orderOf) === 1 && kept(on.b, 'root', 1, style, laid, orderOf) === 0 && kept(on.head, 'root', 2, style, laid, orderOf) === 2, JSON.stringify([orderOf(on.a, 'root', style, laid), kept && kept(on.a, 'root', 0, style, laid, orderOf)]));
  { const row = el({ order: '2' }), next = el({}), rows = el({ display: 'contents' }, { 'data-rows': '', 'data-contract-scroll': 'root' }, [row, next]), sb = el({ display: 'flex' }, { 'data-scroll': '', 'data-contract-scroll': 'root' }, [rows]), whole = el({ display: 'flex', contain: 'layout' }, at, [sb]);
    ok('…and through a row group standing in that box, both seen past', t(row).up === sb && t(row).frame === whole && orderOf(row, 'root', style, laid) === 2 && kept(row, 'root', 0, style, laid, orderOf) === 1, JSON.stringify([orderOf(row, 'root', style, laid), kept(row, 'root', 0, style, laid, orderOf)])); }
  const g = (display) => { const c = el({ gridColumnStart: '2', gridColumnEnd: 'auto', gridRowStart: '1', gridRowEnd: 'auto', zIndex: '3' }), box = el({ display }, { 'data-scroll': '', 'data-contract-scroll': 'root' }, [c]); el({ display: 'grid', contain: 'layout' }, at, [box]); return c; };
  ok('…and its cell and its z-index', [g('grid'), g('contents')].every((c) => cell(c, 'root', style, laid, gridCell).column === 1 && stack(c, style, () => false, laid).z === 3), JSON.stringify(cell(g('grid'), 'root', style, laid, gridCell)));
  const why = (frame, up = {}) => { const h = el({ position: 'fixed' }), f = el(frame, at, [h]); el(up, {}, [f]); return held(h, f, style); };
  ok('a part fixed to the frame it is in is the frame\'s (contain, or a transform), and one fixed to the viewport, to a box further out, or in a frame that scrolls it is said, never read as the frame\'s',
    !!held && why({ contain: 'layout' }) === null && why({ transform: 'matrix(1, 0, 0, 1, 0, 0)' }) === null && why({ willChange: 'transform' }) === null && /viewport/.test(why({})) && /viewport/.test(why({ contain: 'size' })) && /further out/.test(why({}, { contain: 'paint' })) && /scrolls with/.test(why({ contain: 'layout', overflowY: 'auto' })) && /viewport/.test(why({ contain: 'layout', display: 'contents' })));
}

// …and the walk itself over that markup, the page a stand-in that computes what each element is given here (no browser)
{
  const { walkPage } = await import('./from-code-page.mjs'), { kebab } = await import('./oracle-dom.mjs');
  const BASE = { display: 'block', position: 'static', visibility: 'visible', opacity: '1', order: '0', zIndex: 'auto', contain: 'none', overflowX: 'visible', overflowY: 'visible', transform: 'none', translate: 'none', rotate: 'none', scale: 'none', perspective: 'none', filter: 'none', backdropFilter: 'none', willChange: 'auto', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', outlineStyle: 'none', outlineWidth: '0px', content: 'normal', mixBlendMode: 'normal', maskImage: 'none', clipPath: 'none', direction: 'ltr', flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'normal', alignItems: 'normal', alignContent: 'normal', columnGap: 'normal', rowGap: 'normal', cursor: 'auto', width: 'auto', height: 'auto', transitionDuration: '0s', animationName: 'none', backgroundBlendMode: 'normal', aspectRatio: 'auto', isolation: 'auto', color: 'rgb(0, 0, 0)', float: 'none', cssFloat: 'none',
    ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((k) => [[`border${k}Width`, '0px'], [`border${k}Style`, 'none'], [`border${k}Color`, 'rgb(0, 0, 0)'], [`padding${k}`, '0px'], [`margin${k}`, '0px']])), ...Object.fromEntries(['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => [`border${k}Radius`, '0px'])) };
  const styleOf = (n, pseudo) => { const st = { ...BASE, ...(pseudo ? {} : n.css) }; st.overflow = st.overflowX === st.overflowY ? st.overflowX : `${st.overflowX} ${st.overflowY}`; return new Proxy(st, { get: (o, p) => (p === 'getPropertyValue' ? (k) => Object.entries(o).find(([q]) => kebab(q) === k)?.[1] ?? '' : p === 'length' ? 0 : o[p] ?? '') }); };
  const el = (cls, css, rect, attrs = {}, kids = []) => {
    const at = { ...(cls && { class: cls }), ...attrs }, n = { nodeType: 1, tagName: 'DIV', localName: 'div', css, childNodes: kids, children: kids, childElementCount: kids.length, firstElementChild: kids[0] || null, firstChild: kids[0] || null, classList: cls ? [cls] : [], className: cls, textContent: '', hidden: false, style: {}, isConnected: true, parentElement: null, ownerDocument: { styleSheets: [], getAnimations: () => [] }, getAnimations: () => [], attributes: [],
      hasAttribute: (a) => a in at, getAttribute: (a) => at[a] ?? null, setAttribute: (a, v) => { at[a] = String(v); }, removeAttribute: (a) => { delete at[a]; }, get attributes() { return Object.entries(at).map(([name, value]) => ({ name, value })); }, getBoundingClientRect: () => { const [x, y, w, h] = rect; return { left: x, top: y, right: x + w, bottom: y + h, x, y, width: w, height: h }; }, getClientRects: () => [rect],
      contains: (m) => { for (let q = m; q; q = q.parentElement) if (q === n) return true; return false; }, matches: () => false, getRootNode: saysNothing, closest: () => null, querySelector: () => null, querySelectorAll: () => [], scrollWidth: rect[2], clientWidth: rect[2], scrollHeight: rect[3], clientHeight: rect[3] };
    kids.forEach((c) => { c.parentElement = n; }); return n;
  };
  const walkAll = (call, tab) => walkPage(walkOf(call, tab, '.held', { partClass: '^held__(.+)$' }));
  const read = async (root) => {
    const stage = el('stage', {}, [0, 0, 400, 400], {}, [root]), had = ['document', 'getComputedStyle', 'CSS', 'Node'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
    const put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
    put('document', { querySelector: (q) => (q === '.held' ? root : q === '#stage' ? stage : null), querySelectorAll: () => [], body: stage, documentElement: stage, activeElement: null, styleSheets: [], createRange: () => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ width: 0, height: 0 }) }) });
    put('getComputedStyle', styleOf); put('CSS', { escape: String, supports: always(true) }); put('Node', { ELEMENT_NODE: 1 });
    try { return await walkAll((tab, fn, args) => fn(args), null); }
    finally { for (const [k, d] of had) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  };
  const lays = { display: 'flex', flexDirection: 'column', rowGap: '4px', columnGap: '4px', paddingTop: '8px', paddingRight: '8px', paddingBottom: '8px', paddingLeft: '8px', justifyContent: 'flex-start', alignItems: 'flex-start' };
  const parts = () => [el('held__a', {}, [9, 9, 80, 40]), el('held__b', {}, [9, 53, 80, 40])], head = () => el('held__head', { position: 'fixed' }, [1, 1, 98, 20]);
  const cut = { overflowX: 'hidden', overflowY: 'hidden', contain: 'layout', position: 'relative', borderTopWidth: '1px', borderRightWidth: '1px', borderBottomWidth: '1px', borderLeftWidth: '1px', borderTopStyle: 'solid', borderRightStyle: 'solid', borderBottomStyle: 'solid', borderLeftStyle: 'solid' };
  const scrolls = await read(el('held', { ...cut, display: 'flex', flexDirection: 'row' }, [0, 0, 100, 100], {}, [el('', { ...lays, position: 'relative', overflowX: 'hidden', overflowY: 'auto' }, [1, 1, 98, 98], { 'data-scroll': '' }, parts()), head()]));
  const still = await read(el('held', { ...cut, ...lays }, [0, 0, 100, 100], {}, [el('', { display: 'contents' }, [0, 0, 0, 0], { 'data-scroll': '' }, parts()), head()]));
  const own = await read(el('held', { ...lays, overflowX: 'hidden', overflowY: 'auto' }, [0, 0, 100, 100], {}, [...parts(), head()]));
  const other = await read(el('held', { display: 'flex' }, [0, 0, 100, 100], {}, [el('held__list', { ...lays, overflowX: 'auto', overflowY: 'hidden' }, [0, 0, 100, 100], { 'data-scroll': '' }, parts())]));
  const of = (raw) => (raw || []).map((e) => [e.id, e.parent ?? null, e.order ?? null, e.position ?? null, e.absolute ?? null, e.overflowDirection ?? null, e.overflow ?? null, e.layout ? [e.layout.direction, e.layout.gap, e.layout.padding && e.layout.padding.top] : null]);
  const same = (raw, want) => JSON.stringify(of(raw)) === JSON.stringify(want), kids = [['a', 'root', 0, null, null, null, null, null], ['b', 'root', 1, null, null, null, null, null]];
  const fixed = ['head', 'root', 2, 'fixed', { x: 1, y: 1 }, null, null, null];
  ok('walked, a frame drawn with its box for what scrolls gives back its scrolling, its layout and padding, its children in order and its fixed part at its place from the frame\'s edge, and no layer for the box',
    same(scrolls, [['root', null, null, null, null, 'VERTICAL', 'hidden', ['column', 4, 8]], ...kids, fixed]), JSON.stringify(of(scrolls)));
  ok('…and where nothing scrolls there, the same with no scrolling', same(still, [['root', null, null, null, null, null, 'hidden', ['column', 4, 8]], ...kids, fixed]), JSON.stringify(of(still)));
  ok('…code of a project\'s own that scrolls on the frame reads by what it computes, its part fixed to the viewport not fixed to it and said why',
    same(own, [['root', null, null, null, null, 'VERTICAL', 'hidden', ['column', 4, 8]], ...kids, ['head', 'root', 2, null, null, null, null, null]]) && /viewport/.test((own.find((e) => e.id === 'head') || {}).unfixed || ''), JSON.stringify(own));
  // the props a mark says its component is given are a JSON object (to-markup's data-with); any other text there is said, never passed over
  const given = await read(el('held', { ...lays }, [0, 0, 100, 100], {}, [['a', '{Size: small'], ['b', '["small"]'], ['c', '{"Size":"small"}'], ['d', null]].map(([k, w], i) => el(`held__${k}`, {}, [9, 9 + 20 * i, 80, 16], { 'data-component': 'Status', ...(w && { 'data-with': w }) }))));
  ok('a data-with that is no JSON object is said on its part, with its text; one that is, and none, say nothing',
    JSON.stringify((given || []).filter((e) => e.id !== 'root').map((e) => [e.id, e.foreignWith ?? null, (e.unsaid || []).filter((w) => w.startsWith('`data-with')).map((w) => w.split('`')[1])])) === JSON.stringify([['a', null, ['data-with: {Size: small']], ['b', null, ['data-with: ["small"]']], ['c', { Size: 'small' }, []], ['d', null, []]]), JSON.stringify(given));
  ok('…and the mark on a box in a frame that contains nothing is a layer that scrolls, by what it computes',
    same(other, [['root', null, null, null, null, null, null, ['row', 0, null]], ['list', 'root', 0, null, null, 'HORIZONTAL', 'hidden', ['column', 4, 8]], ['list/a', 'list', 0, null, null, null, null, null], ['list/b', 'list', 1, null, null, null, null, null]]), JSON.stringify(of(other)));
  // in Chrome: the same markup as to-code writes it, laid out by the browser
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!(await import('node:fs')).existsSync(findChrome())) ok('Chrome is here to scroll a frame beside its fixed part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const lay = 'display:flex;flex-direction:column;gap:4px;padding:8px;justify-content:flex-start;align-items:flex-start;', frame = 'box-sizing:border-box;width:100px;height:100px;border:1px solid;overflow:hidden;contain:layout;position:relative;';
    const page = (own, box) => `<!doctype html><body style="margin:0"><div id="stage"><div class="held" style="${frame}${own}"><div data-scroll style="${box}"><div class="held__a" style="flex:none;width:80px;height:60px"></div><div class="held__b" style="flex:none;width:80px;height:60px"></div></div><div class="held__head" style="position:fixed;top:0;left:0;width:98px;height:20px"></div></div></div>`;
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint)), got = [];
      for (const [own, box] of [['display:flex;', `${lay}box-sizing:border-box;flex:1 1 0;min-width:0;overflow:hidden auto;`], [lay, 'display:contents']]) { await navigate(tab, 'http://held.test/', { html: page(own, box) }); got.push(await walkAll(call, tab)); }
      ok('in Chrome, a frame with its box for what scrolls reads the same: its scrolling where it scrolls, none where the box is not drawn, its fixed part at its place in it',
        same(got[0], [['root', null, null, null, null, 'VERTICAL', 'hidden', ['column', 4, 8]], ...kids, fixed]) && same(got[1], [['root', null, null, null, null, null, 'hidden', ['column', 4, 8]], ...kids, fixed]), JSON.stringify(got.map(of)));
    } finally { await browser.close(); }
  }
}

// a part inside a placed component keeps its place among the component's own children as laid out: by their CSS order,
// seen through a turn's wrapper drawn as no box, one out of the flow keeping its markup place (2026-12-19: a popover placed
// at its bottom, whose sheet orders the caret a turn wraps before the content, read caret and content both first)
{
  const { cssOrderOf, keptPlace, laidOutOf } = await import('./from-code.mjs');
  const [orderOf, kept, laid] = [cssOrderOf, keptPlace, laidOutOf].map((f) => new Function(`return ${f.toString()}`)());
  const style = (n) => n.style;
  const el = (st, attrs = {}, kids = []) => { const n = { style: { display: 'block', position: 'static', visibility: 'visible', ...st }, children: kids, ...attrsOf(attrs), getClientRects: laidOut.getClientRects }; kids.forEach((c) => { c.parentElement = n; }); n.firstElementChild = kids[0] || null; return n; };
  const content = el({ order: '2' }), caret = el({ order: '1' }), wrap = el({ display: 'contents' }, { 'data-turn': '' }, [caret]), shade = el({ position: 'absolute' });
  el({ display: 'flex' }, { 'data-contract-id': 'pop' }, [content, wrap, shade]);
  const at = (n, o) => kept(n, 'pop', o, style, laid, orderOf);
  ok('a placed component\'s own children keep their places by CSS order, through a turn\'s wrapper; one out of the flow keeps its markup place',
    at(content, 0) === 1 && at(caret, 1) === 0 && at(shade, 2) === 2, JSON.stringify([at(content, 0), at(caret, 1), at(shade, 2)]));
  const a = el({}), b = el({ order: '3' }); el({ display: 'block' }, { 'data-contract-id': 'box' }, [a, b]);
  ok('…as written where the component lays them out by no order, and none where the parent is not the component', kept(a, 'box', 0, style, laid, orderOf) === 0 && kept(b, 'box', 1, style, laid, orderOf) === 1 && kept(content, 'other', 0, style, laid, orderOf) === null);
  // (a cell its row's markup writes round a placed component, and a turn whose wrapper is a box)
  for (const [mark, st] of [['data-cell', {}], ['data-cell', { display: 'contents' }], ['data-turn', {}]]) {
    const p = el({}), q = el({}); el({ display: 'flex' }, { 'data-contract-id': 'row' }, [el(st, { [mark]: '' }, [p]), el(st, { [mark]: '' }, [q])]);
    ok(`…and one in a wrapper marked ${mark}, ${st.display || 'a box'}, keeps the place its wrapper has`, kept(p, 'row', 0, style, laid, orderOf) === 0 && kept(q, 'row', 1, style, laid, orderOf) === 1); }
}

// the box a gap below 0 is pulled back on is the one the parent lays out: a turned part's wrapper, where to-code writes it
{ const { flowSelector } = await import('./from-code.mjs');
  ok('the second child\'s pull back is read on its wrapper where it is turned, else on its own box',
    flowSelector('track', new Set(['track']), 'block') === '[data-contract-turn="track"]' && flowSelector('icon', new Set(['track']), 'block') === '[data-contract-id="icon"]'
    && flowSelector('end', new Set(), 'contents') === '[data-contract-id="end"] > :first-child'); }

// a padding below 0 is read back from the margins to-code writes on the children in the flow (css.mjs `inset`)
{ const { insetPadding } = await import('./from-code.mjs');
  const m = (top, end, bottom, start) => ({ top, end, bottom, start });
  const row = insetPadding(null, 'row', [m(-2, 0, 0, 0), m(-2, -4, 0, 0)]);
  ok('a row: the last child\'s end margin below 0 is the end padding, every child\'s top alike the top, read on the child it is on',
    JSON.stringify(row) === JSON.stringify({ padding: { top: -2, end: -4, bottom: 0, start: 0 }, from: { top: 0, end: 1 } }), JSON.stringify(row));
  ok('…a column takes the first\'s top and the last\'s bottom; a side read above 0, a margin at or above 0, or children apart across it, nothing',
    JSON.stringify(insetPadding(null, 'column', [m(-3, 0, 0, 0), m(0, 0, -1, 0)]).padding) === JSON.stringify({ top: -3, end: 0, bottom: -1, start: 0 })
    && insetPadding({ top: 0, end: 4, bottom: 0, start: 0 }, 'row', [m(0, -4, 0, 0)]) === null && insetPadding(null, 'row', [m(-2, 0, 0, 0), m(0, 0, 0, 0)]) === null && insetPadding(null, 'row', []) === null); }

// …only in the shape to-code writes (insetOf), so a child's own margin is never taken for a padding: the end on the last
// alone, the start on the first with the others alike (0, or a gap's pull back), across alike on every child
{ const { insetPadding } = await import('./from-code.mjs');
  const m = (top, end, bottom, start) => ({ top, end, bottom, start });
  ok('a margin below 0 on the last\'s end that another child has too, or on the first\'s start with the others apart, is no padding',
    insetPadding(null, 'row', [m(0, -4, 0, 0), m(0, -4, 0, 0)]) === null && insetPadding(null, 'row', [m(0, 0, 0, -8), m(0, 0, 0, -2), m(0, 0, 0, 0)]) === null
    && insetPadding(null, 'column', [m(0, 0, -4, 0), m(0, 0, -4, 0)]) === null);
  ok('…and the writer\'s own, the others\' starts a pull back alike, still is',
    JSON.stringify(insetPadding(null, 'row', [m(0, 0, 0, -8), m(0, 0, 0, -2), m(0, -4, 0, -2)]).padding) === JSON.stringify({ top: 0, end: -4, bottom: 0, start: -8 }));
  // (a child sized below its own padding gives the excess back on its far margin, css.mjs: its own, a column's last
  // 0.001 tall in 8 of padding at bottom -7.999, a row's last 0.001 wide in 4 at end -3.999)
  const own = (mm, size, pad) => ({ ...mm, size, pad });
  ok('a child\'s own far margin giving back its size below its padding is no padding; a child at or above its padding\'s still is',
    insetPadding(null, 'column', [m(0, 0, 0, 0), own(m(0, 0, -7.999, 0), { width: null, height: 0.001 }, { width: 0, height: 8 })]) === null
    && insetPadding(null, 'row', [own(m(0, -3.999, 0, 0), { width: 0.001, height: null }, { width: 4, height: 0 })]) === null
    && JSON.stringify(insetPadding(null, 'row', [own(m(0, -4, 0, 0), { width: 16, height: 16 }, { width: 4, height: 0 })]).padding) === JSON.stringify({ top: 0, end: -4, bottom: 0, start: 0 }));
  // (the box's inset on that same margin adds to it, css.mjs calc(-(over) + inset): the excess taken off, the rest the box's;
  // a child whose padding is a token's gives nothing back, `pad` null there, so its margin is the box's whole)
  const P = (o) => JSON.stringify((insetPadding(null, o.dir, o.ms) || {}).padding);
  ok('…with the box\'s inset on it too, the excess taken off: a row\'s last 0.001 wide in 8 at -11.999 reads end -4; a column\'s child clamped across reads end -4 on each; a row\'s child clamped across reads bottom -4; a token\'s padding, the margin whole',
    P({ dir: 'row', ms: [own(m(0, -11.999, 0, 0), { width: 0.001, height: null }, { width: 8, height: 0 })] }) === JSON.stringify({ top: 0, end: -4, bottom: 0, start: 0 })
    && P({ dir: 'column', ms: [own(m(0, -11.999, 0, 0), { width: 0.001, height: null }, { width: 8, height: 0 }), m(0, -4, 0, 0)] }) === JSON.stringify({ top: 0, end: -4, bottom: 0, start: 0 })
    && P({ dir: 'row', ms: [m(0, 0, -4, 0), own(m(0, 0, -11.999, 0), { width: null, height: 0.001 }, { width: 0, height: 8 })] }) === JSON.stringify({ top: 0, end: 0, bottom: -4, start: 0 })
    && P({ dir: 'row', ms: [own(m(0, -4, 0, 0), { width: 0.001, height: null }, { width: null, height: 0 })] }) === JSON.stringify({ top: 0, end: -4, bottom: 0, start: 0 })); }

// a layer the mapping places inside a placed component takes the design's name there, never the placed component's own
// name for the element it lands on (a library's date picker: Select's chevron, <ChevronDownIcon>, carries the design's
// <SelectClearIcon>; read under Select's name, the second trip's mapping named a layer the design has not)
{
  const { nameInside } = await import('./from-code.mjs');
  const inPage = new Function(`return ${nameInside.toString()}`)();
  const names = { 'select/textField': null, 'select/textField/selectClearIcon': '<SelectClearIcon>' };
  ok('inside a placed component: the design\'s name, not the markup\'s', inPage('select', 'select/textField/selectClearIcon', '<ChevronDownIcon>', names) === '<SelectClearIcon>');
  ok('inside a placed component, a layer whose id spells its name: none', inPage('select', 'select/textField', 'Text field', names) === null);
  ok('outside one, or with no design to name it, the markup\'s', inPage(false, 'select', '<Select>', names) === '<Select>' && inPage('select', 'select/textField/selectClearIcon', '<ChevronDownIcon>', null) === '<ChevronDownIcon>');
}
// an outline on a part inside a placed component's insides is that part's own stroke, even in a focused render: no
// focus ring of this component's (a library's loading button: the spinner's ellipse read a focusRing at state focus)
{
  const { insidePlaced } = await import('./from-code.mjs');
  const raw = [{ id: 'root', kind: 'container' }, { id: 'spinner', kind: 'instance', parent: 'root' }, { id: 'spinner/anim', kind: 'instance', parent: 'spinner' }, { id: 'spinner/anim/ellipse1', kind: 'graphic', parent: 'spinner/anim' }, { id: 'label', kind: 'text', parent: 'root' }];
  ok('a part under a placed instance is inside it, at any depth', insidePlaced(raw, 'spinner/anim/ellipse1') && insidePlaced(raw, 'spinner/anim'));
  ok('the component\'s own boxes are not', !insidePlaced(raw, 'root') && !insidePlaced(raw, 'label') && !insidePlaced(raw, 'spinner'));
  // a placed component drawn as an icon mark (a library's checkbox icon, one the store does not hold) is its own box: its
  // outline at focus is the stroke to-code wrote on the instance, never a focus ring of this component's
  const marked = [...raw, { id: 'check', kind: 'graphic', parent: 'root' }];
  ok('a placed component drawn as an icon mark holds its own outline; a graphic that is no mark does not',
    insidePlaced(marked, 'check', new Set(['check'])) && !insidePlaced(marked, 'check') && !insidePlaced(marked, 'label', new Set(['check'])));
  // so is one drawn open (another library's, the markup's data-component: the walk's `foreign`), and its insides are inside
  // it: the checkbox icon drawn open read its focus stroke as a ring (2026-11-27)
  const opened = [...raw, { id: 'box', kind: 'container', parent: 'root', foreign: 'Check' }, { id: 'box/v', kind: 'graphic', parent: 'box' }];
  ok('an instance drawn open holds its own outline, and its insides are inside it', insidePlaced(opened, 'box') && insidePlaced(opened, 'box/v'));
}

// the names nameInside takes come from the contract the markup was drawn from: on --second the first reading, so a
// name the first trip changed is not put back to the design's, and a layer only that reading has is named
{
  const { layerNames } = await import('./from-code.mjs');
  const design = { anatomy: { a: { name: '<A>' } }, variants: [{ add: { b: { name: '<B>' } } }] };
  const first = { anatomy: { a: { name: '<Renamed>' }, c: { name: '<Only first>' } } };
  ok('names from the design, its variants\' layers included; none where it keeps none', JSON.stringify(layerNames(['a', 'b', 'x'], design)) === '{"a":"<A>","b":"<B>","x":null}');
  ok('on --second, the first reading\'s names, not the design\'s', JSON.stringify(layerNames(['a', 'c'], design, first)) === '{"a":"<Renamed>","c":"<Only first>"}');
  ok('no contract: no names', layerNames(['a'], null) === null);
}
// a ring read from a focused outline is the design's own ring layer where it draws one (a library's focusBorder)
{
  const { ringKeyOf } = await import('./from-code.mjs');
  const ring = { kind: 'graphic', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus/focus', width: 2 }, shape: 'rectangle' };
  const props = { state: { type: 'enum', values: ['enabled', 'focus'], default: 'enabled', role: 'interaction' } };
  // (each ring listed after its box's other children, so nothing is painted over it: to-code ringCovered)
  const ringed = { props, anatomy: { root: { kind: 'container' }, input: { kind: 'container', parent: 'root', order: 0 } },
    variants: [{ when: { state: 'focus' }, add: { focusBorder: { ...ring, parent: 'root', order: 1 }, 'input/focusBorder': { ...ring, parent: 'input' } } }] };
  ok('the design\'s ring layer is the ring\'s key, at the root and under a part', ringKeyOf(ringed, 'root').key === 'focusBorder' && ringKeyOf(ringed, 'input').key === 'input/focusBorder');
  ok('a design layer the reading already holds is not taken twice: a ring of its own then', ringKeyOf(ringed, 'root', { focusBorder: {} }).key === 'focusRing');
  ok('no ring in the design, or no design: a synthesised focusRing', ringKeyOf({ props, anatomy: ringed.anatomy, variants: [] }, 'input').key === 'input/focusRing' && ringKeyOf(null, 'root').key === 'focusRing');
  ok('a stroke drawn at rest is no ring', ringKeyOf({ props, anatomy: ringed.anatomy, variants: [{ when: { state: 'enabled' }, add: { line: { ...ring, parent: 'root' } } }] }, 'root').key === 'focusRing');
  ok('the corner rounded to shape a ring under the design\'s name stays the box\'s own',
    (() => { const got = { root: { radius: 'R12' }, focusBorder: { ...ring, parent: 'root' } }; Object.defineProperty(got, 'rings', { value: ['focusBorder'] });
      return JSON.stringify(delta({ root: { radius: 'R0' } }, got)) === JSON.stringify({ add: { focusBorder: { ...ring, parent: 'root' } } })
        // (a stroke box the code draws of its own, an error border, is no ring: the box's corners change as it does)
        && JSON.stringify(delta({ root: { radius: 'R0' } }, { root: { radius: 'R12' }, errorBorder: { ...ring, parent: 'root' } })) === JSON.stringify({ set: { 'root.radius': 'R12' }, add: { errorBorder: { ...ring, parent: 'root' } } }); })());
}
// a render's ring is the layer whose outline to-code draws at its combination (the last ringOf takes in expand's
// anatomy); with no combination, the one most focus variants add, then the broadest variant's
{
  const { ringKeyOf, keepsRing, placeRings } = await import('./from-code.mjs');
  const ring = { kind: 'graphic', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus/focus', width: 2 }, shape: 'rectangle' };
  const props = { state: { type: 'enum', values: ['enabled', 'focus'], default: 'enabled', role: 'interaction' }, invalid: { type: 'boolean', default: false }, type: { type: 'enum', values: ['a', 'b'], default: 'a' } };
  const anatomy = { root: { kind: 'container' }, input: { kind: 'container', parent: 'root' } };
  // (the focus error variant first: a first-found pick takes its error stroke for the ring)
  const errored = { props, anatomy, variants: [{ when: { state: 'focus', invalid: true }, add: { 'input/errorBorder': { ...ring, parent: 'input', border: { color: 'Support/error', width: 2 } } } },
    { when: { state: 'focus' }, add: { 'input/focusBorder': { ...ring, parent: 'input' } } }, { when: { state: 'focus', type: 'b' }, add: { 'input/focusBorder': { ...ring, parent: 'input' } } }] };
  ok('a focus error stroke is not the ring in a plain focus render, nor with no render named',
    ringKeyOf(errored, 'input', {}, { state: 'focus', invalid: false }).key === 'input/focusBorder'
    && ringKeyOf(errored, 'input').key === 'input/focusBorder');
  // (two variants only, the error one first: a tie on how many focus variants add each)
  const pair = { props, anatomy, variants: errored.variants.slice(0, 2) };
  ok('of a ring and an error stroke added as often, the broadest variant\'s is the ring where no render says otherwise',
    ringKeyOf(pair, 'input', {}, { state: 'focus', invalid: false, type: 'a' }).key === 'input/focusBorder' && ringKeyOf(pair, 'input').key === 'input/focusBorder');
  // (the outline to-code draws: of the rings expand's anatomy holds for a box, the last, its outline written over the
  // others'. expand applies variants in the contract's order, so the order decides: to-code's drawing is asked)
  const err = { 'input/errorBorder': { ...ring, parent: 'input', border: { color: 'Support/error', width: 2 } } }, foc = { 'input/focusBorder': { ...ring, parent: 'input' } };
  // (to-code's own drawing says which: the outline's colour is the error stroke's or the ring's)
  const drawsLast = (c, when) => (/support-error/.test(toCodeDrawn(c, when).input.decls.get('outline').v) ? 'input/errorBorder' : 'input/focusBorder');
  const focusFirst = { props, anatomy, variants: [{ when: { state: 'focus' }, add: foc }, { when: { state: 'focus', invalid: true }, add: err }] };
  const errorFirst = { props, anatomy, variants: [{ when: { state: 'focus', invalid: true }, add: err }, { when: { state: 'focus' }, add: foc }] };
  ok('a render\'s ring is the layer whose outline to-code draws there, in either order: the error stroke where it is written last, the ring in a plain focus render',
    [focusFirst, errorFirst].every((c) => [{ state: 'focus', invalid: true }, { state: 'focus' }].every((w) => ringKeyOf(c, 'input', {}, w).key === drawsLast(c, w)))
    && ringKeyOf(focusFirst, 'input', {}, { state: 'focus', invalid: true }).key === 'input/errorBorder' && ringKeyOf(focusFirst, 'input', {}, { state: 'focus' }).key === 'input/focusBorder');
  const twoRings = { props, anatomy, variants: [{ when: { type: 'a', state: 'focus' }, add: { focusBorder: { ...ring, parent: 'root' } } }, { when: { type: 'b', state: 'focus' }, add: { outerRing: { ...ring, parent: 'root', name: 'Outer ring' } } }] };
  ok('a prop the render leaves unset is at its default, never a match for another value\'s variant',
    (() => { const d = { props, anatomy, variants: [{ when: { state: 'focus', type: 'b', invalid: false }, add: { bRing: { ...ring, parent: 'root' } } }, { when: { state: 'focus', type: 'b', invalid: true }, add: { bRing: { ...ring, parent: 'root' } } }, { when: { state: 'focus', type: 'a' }, add: { aRing: { ...ring, parent: 'root' } } }] };
      return placeRings({ root: {} }, [['root', { ...ring, parent: 'root' }]], d, { state: 'focus' }).rings.join() === 'aRing'; })());
  ok('two candidate rings in one box, each in only some variants: each render takes its own variant\'s',
    ringKeyOf(twoRings, 'root', {}, { type: 'a', state: 'focus' }).key === 'focusBorder' && JSON.stringify(ringKeyOf(twoRings, 'root', {}, { type: 'b', state: 'focus' })) === '{"key":"outerRing","name":"Outer ring"}');
  ok('a ring kept in the base anatomy and shown by a set is not found (as ringOf finds none): a focusRing',
    ringKeyOf({ props, anatomy: { ...anatomy, focusBorder: { ...ring, parent: 'root', visible: false } }, variants: [{ when: { state: 'focus' }, set: { 'focusBorder.visible': true } }] }, 'root', {}, { state: 'focus' }).key === 'focusRing');
  // (a box padded clear of the ring's band, so the icon painted over the ring cannot reach it: to-code ringCovered)
  const padded = { root: { kind: 'container', layout: { direction: 'row', padding: { top: 8, end: 8, bottom: 8, start: 8 } } } };
  // (S2 F10, land refused 2026-12-11: the design's place was a guess on the browser leg, three of a project's ring order
  // fields taken; where it paints nothing different the normal form holds it unstated, and where it does it is a row)
  ok('a ring read from an outline takes the place Chrome paints it, never the design\'s, though the design keys and names it',
    (() => { const d = { props, anatomy: { ...anatomy, ...padded, icon: { kind: 'graphic', parent: 'root', order: 1 } }, variants: [{ when: { state: 'focus' }, add: { focusBorder: { ...ring, parent: 'root', order: 1 } }, set: { 'icon.order': 2 } }] };
      const got = placeRings({ root: {}, input: { kind: 'container', parent: 'root', order: 0 }, icon: { kind: 'graphic', parent: 'root', order: 1 } }, [['root', { ...ring, parent: 'root' }]], d, { state: 'focus' });
      return got.rings.join() === 'focusBorder' && got.input.order === 0 && got.icon.order === 1 && got.focusBorder.order === 2; })());
  // (2026-12-10, S2 F8: a library's dropdown, tile and text input took their ring's key, name and place from the design)
  ok('a ring the module\'s label names (to-markup ringKeys) takes that key and name from the code, last among the box\'s children where code paints an outline, with no design or against one; a label key the reading already holds, or another box\'s, is not taken',
    (() => { const d = { props, anatomy: { ...anatomy, ...padded, icon: { kind: 'graphic', parent: 'root', order: 1 } }, variants: [{ when: { state: 'focus' }, add: { focusBorder: { ...ring, parent: 'root', order: 1 } }, set: { 'icon.order': 2 } }] };
      const read = () => ({ root: {}, input: { kind: 'container', parent: 'root', order: 0 }, icon: { kind: 'graphic', parent: 'root', order: 1 } });
      const said = { root: { key: 'focusBorder', name: 'Focus border' } };
      const a = placeRings(read(), [['root', { ...ring, parent: 'root' }]], d, { state: 'focus' }, undefined, said), b = placeRings(read(), [['root', { ...ring, parent: 'root' }]], null, null, undefined, said);
      const held = placeRings({ ...read(), focusBorder: { kind: 'graphic', parent: 'root', order: 2 } }, [['root', { ...ring, parent: 'root' }]], null, null, undefined, said);
      const other = placeRings(read(), [['root', { ...ring, parent: 'root' }]], null, null, undefined, { input: { key: 'focusBorder' } });
      return JSON.stringify(a) === JSON.stringify(b) && a.rings.join() === 'focusBorder' && a.focusBorder.name === 'Focus border' && a.focusBorder.order === 2 && a.icon.order === 1
        && held.rings.join() === 'focusRing' && other.rings.join() === 'focusRing'; })());
  // (S2 F45, 2026-12-12: a tag whose focus ring is a placed component at `focusRing`: ringOf finds no instance, so the
  // outline the button draws was keyed `focusRing` and written over the instance the walk had read there, its radius lost)
  { const { UNKEYED_RING } = await import('./from-code.mjs');
    ok('a ring read from an outline never overwrites a part the reading holds at its key: the placed ring instance stays, the outline keyed by nothing and said',
      (() => { const d = { props, anatomy, variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'instance', parent: 'root', component: 'Focus ring', radius: 3 } } }] };
        const got = placeRings({ root: {}, focusRing: { kind: 'instance', parent: 'root', component: 'Focus ring', radius: 3, order: 0 } }, [['root', { ...ring, parent: 'root' }]], d, { state: 'focus' });
        return got.focusRing.kind === 'instance' && got.focusRing.radius === 3 && got.focusRing.order === 0 && !got.rings.length && Object.keys(got).length === 2
          && got.unkeyed.length === 1 && got.unkeyed[0] === `root: ${UNKEYED_RING} (focusRing)`; })()); }
  // (S2 F10, 2026-12-10: Chrome paints a box's outline over its children in the flow and under those it positions or
  // stacks by z-index; the review's probe)
  ok('…placed where Chrome paints the outline: before the first part out of the flow, and in a box the code restacks (read first on top) under all, last',
    (() => { const read = (top) => ({ root: { layout: { direction: 'row', ...(top && { firstOnTop: true }) } }, input: { kind: 'container', parent: 'root', order: 0 }, fill: { kind: 'graphic', parent: 'root', position: 'absolute', order: 1 } });
      const plain = placeRings(read(false), [['root', { ...ring, parent: 'root' }]], null, null, undefined, { root: { key: 'focusBorder' } });
      const top = placeRings(read(true), [['root', { ...ring, parent: 'root' }]], null, null, undefined, { root: { key: 'focusBorder' } });
      // (second review, 2026-12-11: an ::after ring over all of a plain box; one child read first on top is no restacking)
      const after = placeRings(read(false), [['root', { ...ring, parent: 'root' }, { after: true }]], null, null, undefined, { root: { key: 'focusBorder' } });
      const lone = placeRings({ root: { layout: { direction: 'row', firstOnTop: true } }, input: { kind: 'container', parent: 'root', order: 0 } }, [['root', { ...ring, parent: 'root' }]], null, null, undefined, { root: { key: 'focusBorder' } });
      return plain.input.order === 0 && plain.focusBorder.order === 1 && plain.fill.order === 2 && top.input.order === 0 && top.fill.order === 1 && top.focusBorder.order === 2
        && after.focusBorder.order === 2 && lone.focusBorder.order === 0 && lone.input.order === 1; })());
  ok('a design keeps a ring on a box by its focusRing or a ring layer of its own name, and on no other box',
    keepsRing(errored, 'input') && keepsRing({ props, anatomy, variants: [{ when: { state: 'focus' }, add: { 'input/focusRing': { parent: 'input' } } }] }, 'input') && !keepsRing(errored, 'root') && !keepsRing(null, 'input'));
  ok('the rings a render reads reach delta by the design\'s name: the corner shaped for the ring stays the box\'s own',
    (() => { const got = placeRings({ root: { radius: 'R12' } }, [['root', { ...ring, parent: 'root' }]], twoRings, { type: 'a', state: 'focus' });
      return got.rings.join() === 'focusBorder' && JSON.stringify(Object.keys(got)) === '["root","focusBorder"]' && got.focusBorder.order === 0
        && JSON.stringify(delta({ root: { radius: 'R0' } }, got)) === JSON.stringify({ add: { focusBorder: { ...ring, parent: 'root', order: 0 } } }); })());
}
// a render's args as the design's props: its state as the design's interaction prop, whatever it is called
{
  const { designCombo, placeRings, openSource, keepsRing } = await import('./from-code.mjs');
  const code = { state: { type: 'enum', values: ['rest', 'focus'], role: 'interaction', code: '__state' }, invalid: { type: 'boolean', code: 'invalid' } };
  const design = { props: { interaction: { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction' }, invalid: { type: 'boolean', default: false } } };
  ok('the render\'s state is the design\'s interaction prop, by its word or by the pseudo-class both force',
    JSON.stringify(designCombo(design, code, {}, { __state: 'Focus', invalid: true })) === '{"interaction":"focus","invalid":true}'
    && JSON.stringify(designCombo(design, code, {}, { __state: 'keyboard' }, { keyboard: { pseudo: 'focus-visible' } })) === '{"interaction":"focus"}'
    && JSON.stringify(designCombo(design, code, {}, { __state: 'keyboard' }, {})) === '{}');
  // (a design boolean joined to a code prop naming the glyph it shows: Show icon from button's icon; read as the glyph's
  // name, 'house', the design drew no icon at any glyph and every glyph was read as a value of its own, 2026-12-01)
  ok('a design boolean joined to a code prop that names a glyph is true at a glyph and false at one named none',
    JSON.stringify(designCombo({ props: { showIcon: { type: 'boolean', default: false } } }, { showIcon: { type: 'enum', code: 'icon', values: ['null', 'house'] } }, {}, { icon: 'house' })) === '{"showIcon":true}'
    && JSON.stringify(designCombo({ props: { showIcon: { type: 'boolean', default: false } } }, { showIcon: { type: 'enum', code: 'icon', values: ['null', 'house'] } }, {}, { icon: 'null' })) === '{"showIcon":false}'
    && JSON.stringify(designCombo({ props: { on: { type: 'boolean', default: false } } }, { on: { type: 'boolean', code: 'on' } }, {}, { on: true })) === '{"on":true}');
  // (review: the join's own table says which code value is false (Hidden, 0), and true and false said as words are those)
  { const D = { props: { show: { type: 'boolean', default: false } } }, J = (values) => ({ show: { arg: 'x', values } }), C = { show: { type: 'enum', code: 'x' } };
    const at = (v, j = {}) => designCombo(D, C, j, { x: v }).show;
    ok('a design boolean joined to a non-boolean code prop reads the join\'s table first, then true and false as words, then 0 as none',
      at('Hidden', J({ false: 'Hidden', true: 'Shown' })) === false && at('Shown', J({ false: 'Hidden', true: 'Shown' })) === true
      && at(0, J({ false: 0, true: 3 })) === false && at(0) === false && at('false') === false && at('true') === true && at('house') === true && at('None') === false); }
  // (review: the governed join holds only the side off the default; a two-valued code prop's other value is the other side,
  // an icon's other glyph still shows it; one value on both sides says nothing)
  { const D = { props: { show: { type: 'boolean', default: false } } }, J = { show: { arg: 'x', values: { true: 'Shown' } } };
    const two = { show: { type: 'enum', code: 'x', values: ['Hidden', 'Shown'] } }, many = { show: { type: 'enum', code: 'x', values: ['house', 'plus', 'x'] } };
    const at = (C, v, j = J) => designCombo(D, C, j, { x: v }).show;
    ok('a one-sided join: a two-valued code prop\'s other value is false, another glyph still true; both sides alike say nothing',
      at(two, 'Hidden') === false && at(two, 'Shown') === true && at(many, 'plus', { show: { arg: 'x', values: { true: 'house' } } }) === true
      && at(two, 'a', { show: { arg: 'x', values: { true: 'a', false: 'a' } } }) === true); }
  // a component no library holds is an icon on the second trip (glyphsDown's ownIcon) where it is one of the project's own
  // icons, a variant's swap to one counted, or the design draws one lone graphic in it; two children or a non-graphic, no
  { const { mainlessIcon } = await import('./from-code.mjs');
    const { ICONS } = await import('./to-markup.mjs');
    const library = {}; Object.defineProperty(library, ICONS, { value: { named: new Map([['Star', 'Star']]), names: new Map([['Star', 'Star']]), keyed: new Map() } });
    const inst = (component) => ({ kind: 'instance', parent: 'root', component });
    const c = (anatomy, variants = []) => ({ props: {}, anatomy: { root: { kind: 'container' }, ...anatomy }, variants });
    const g = { kind: 'graphic', parent: 'i' }, f = { kind: 'container', parent: 'i' };
    ok('mainlessIcon: the project\'s own icon yes, one lone graphic yes (a variant\'s add too); two children, or one not a graphic, no',
      mainlessIcon(c({ i: inst('Star') }), 'i', inst('Star'), library)
      && mainlessIcon(c({ i: inst('Mark'), 'i/v': g }), 'i', inst('Mark'), library)
      && mainlessIcon(c({ i: inst('Mark') }, [{ when: { a: 1 }, add: { 'i/v': g } }]), 'i', inst('Mark'), library)
      && !mainlessIcon(c({ i: inst('Mark'), 'i/v': g, 'i/w': { ...g } }), 'i', inst('Mark'), library)
      && !mainlessIcon(c({ i: inst('Mark'), 'i/v': f }), 'i', inst('Mark'), library)
      && !mainlessIcon(c({ i: inst('Mark') }), 'i', inst('Mark'), library)); }
  // the second trip's glyph for an icon the library holds (its main one drawing glyph): a variant that adds the icon with
  // no colour, where another adds it coloured, leaves the glyph uncoloured there too, never the main's own colour, which
  // to-code drew on the part's own rule and the reading took back from the design (2026-12-19, a tag's moon at small gray)
  { const { glyphsDown } = await import('./from-code.mjs');
    const moon = { anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', background: 'Own', collections: { Own: 'Palette' } } } };
    const mainOf = (n) => (n === 'Moon' ? moon : null);
    const variants = [{ when: { icon: true }, add: { 'w/moon': { kind: 'instance', parent: 'w', component: 'Moon', background: 'Tag' } } },
      { when: { icon: true, size: 's' }, add: { 'w/moon': { kind: 'instance', parent: 'w', component: 'Moon' } } }];
    const fixed = JSON.parse(JSON.stringify(variants));
    glyphsDown({}, variants, mainOf, { icon: { type: 'instance', swaps: ['w/moon'] } });
    const [on, off] = variants.map((v) => v.add['w/moon/vector']);
    ok('…a variant adding a held icon with no colour gives its glyph none, the main\'s own colour left to its own sheet',
      !!on && on.background === 'Tag' && !!off && off.background === undefined && off.collections === undefined && off.kind === 'graphic', JSON.stringify(variants));
    // (review: only a drawing an instance swap takes, which to-code draws on its mark's rule; a fixed icon keeps the
    // main's own colour, else nothing would write any)
    glyphsDown({}, fixed, mainOf, {});
    ok('…a fixed icon (no swap takes it) keeps the main\'s own colour on its glyph', fixed[1].add['w/moon/vector'].background === 'Own', JSON.stringify(fixed)); }
  // (a main whose root states a fill of its own at the instance's props, an avatar's surface behind its image: the colour
  // read on the instance is that fill's override, never the glyph's; moved down, the second trip read the image coloured
  // and boxed and the instance bare, and to-figma dropped the image's box: 2026-12-20, a page layout's avatar)
  { const { glyphsDown } = await import('./from-code.mjs');
    const avatar = { props: {}, variants: [], anatomy: { root: { kind: 'container', background: 'Surface' }, image: { kind: 'graphic', parent: 'root', width: 24, height: 24 } } };
    const icon = { props: {}, variants: [], anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root' } } };
    const mainOf = (n) => ({ Avatar: avatar, Icon: icon })[n] || null;
    const anatomy = { av: { kind: 'instance', parent: 'root', component: 'Avatar', background: 'Overlay' }, ic: { kind: 'instance', parent: 'root', component: 'Icon', background: 'Ink' } };
    glyphsDown(anatomy, [], mainOf, {});
    ok('…a main whose root states its own fill keeps the colour on the instance; a bare root still moves it to the glyph',
      anatomy.av.background === 'Overlay' && !('av/image' in anatomy) && anatomy.ic.background === undefined && !!anatomy['ic/vector'] && anatomy['ic/vector'].background === 'Ink', JSON.stringify(anatomy)); }
  // (a component no library holds is an icon only where the caller says so (ownIcon): any other is drawn closed, a mark of
  // its name, and its colour stays on the instance; moved down, the second trip drew it in currentColor on an empty glyph
  // and read the fill so: 2026-12-21, a page layout's button, search field and selection indicator)
  { const { glyphsDown } = await import('./from-code.mjs');
    const anatomy = () => ({ btn: { kind: 'instance', parent: 'root', component: 'Unheld Button', background: 'Brand' }, ic: { kind: 'instance', parent: 'root', component: 'Unheld Icon', background: 'Ink' } });
    const none = anatomy(); glyphsDown(none, [], () => null, {});
    ok('…a component no library holds keeps its colour on the instance unless named an icon',
      none.btn.background === 'Brand' && none.ic.background === 'Ink' && !('btn/icon' in none) && !('ic/icon' in none), JSON.stringify(none));
    const some = anatomy(); glyphsDown(some, [], () => null, {}, undefined, (id) => id === 'ic');
    ok('…one the caller names an icon has its colour moved to its glyph, the rest left as read',
      some.btn.background === 'Brand' && some.ic.background === undefined && (some['ic/icon'] || {}).background === 'Ink', JSON.stringify(some)); }
  // (a box filled behind its one shape, whose main's root paints nothing: the colour the design states on the instance is
  // its fill, never the shape's; moved down, the second trip drew the shape in it, and its size, colour and shape were
  // rows: 2026-12-22, a page's gesture bar. Each pair of where the design states the colour, the instance and the part)
  { const { glyphsDown } = await import('./from-code.mjs');
    const bar = { props: {}, variants: [], anatomy: { root: { kind: 'container', width: 412, height: 24 }, handle: { kind: 'graphic', parent: 'root', width: 108, height: 4, shape: 'rectangle', background: 'Ink' } } };
    const mainOf = (n) => (n === 'Bar' ? bar : null), valueOf = (x) => ({ Fill: '#eeeeee', FillAlias: '#eeeeee', Ink: '#111111', Other: '#222222' })[x];
    const inst = (background) => ({ kind: 'instance', parent: 'root', component: 'Bar', ...(background && { background }) });
    const part = (background) => ({ kind: 'graphic', parent: 'b', background });
    const run = (design, read = 'Fill', variants = []) => { const a = { b: inst(read) }; glyphsDown(a, variants, mainOf, {}, valueOf, undefined, design); return a; };
    const stays = (a, x = 'Fill') => a.b.background === x && !('b/handle' in a), moved = (a) => a.b.background === undefined && (a['b/handle'] || {}).background === 'Fill';
    const of = (i, p, variants = []) => ({ anatomy: { b: inst(i), ...(p && { 'b/handle': part(p) }) }, variants });
    const pairs = { on: run(of('Fill')), alias: run(of('FillAlias')), onBesidePart: run(of('Fill', 'Other')), both: run(of('Fill', 'Fill')), partOnly: run(of(null, 'Fill')), neither: run(of(null)), another: run(of('Other')), none: run(null) };
    ok('…a colour the design states on the instance alone is its fill, kept there, its part left to its component; on the part, on both or on neither, it moves to the glyph',
      stays(pairs.on) && stays(pairs.alias) && stays(pairs.onBesidePart) && ['both', 'partOnly', 'neither', 'another', 'none'].every((k) => moved(pairs[k])), JSON.stringify(pairs));
    const vs = [{ when: { on: true }, set: { 'b.background': 'Fill' } }], inSet = { b: inst() };
    glyphsDown(inSet, vs, mainOf, {}, valueOf, undefined, of(null, null, [{ when: { on: true }, set: { 'b.background': 'Fill' } }]));
    const adds = [{ when: { on: true }, add: { b: inst('Fill') } }];
    glyphsDown({}, adds, mainOf, {}, valueOf, undefined, { anatomy: {}, variants: [{ when: { on: true }, add: { b: inst('Fill') } }] });
    ok('…and so where a variant sets it or adds the instance with it', !('b/handle' in inSet) && vs[0].set['b.background'] === 'Fill' && stays(adds[0].add), JSON.stringify([inSet, vs, adds]));
    // (a part the holder itself changes inside the instance is open: read whole, as it is)
    const over = { b: inst('Fill'), 'b/handle': { ...part('Other'), width: 60, height: 4, shape: 'rectangle' } }, was = JSON.stringify(over);
    glyphsDown(over, [], mainOf, {}, valueOf, undefined, of('Fill', 'Other'));
    ok('…a part the holder overrides inside the instance stays read, whole', JSON.stringify(over) === was, JSON.stringify(over)); }
  // (review of 6757ed675: a root fill that paints nothing, transparent or a token valued clear, is no fill; a root that
  // paints and a glyph coloured of its own: the colour moves only where it is the glyph's own there and not the root's,
  // any other left as read; decided at each variant's own props where it sets them)
  { const { glyphsDown } = await import('./from-code.mjs');
    const main = (root, glyph, extra = {}) => ({ props: {}, variants: [], ...extra, anatomy: { root: { kind: 'container', ...(root && { background: root }) }, glyph: { kind: 'graphic', parent: 'root', ...(glyph && { background: glyph }) } } });
    const mains = { Clear: main('transparent'), Ghost: main('Ghost'), Tile: main('Surface', 'Ink'),
      Toggle: main(null, 'Ink', { props: { filled: { type: 'boolean', default: false, figma: 'Filled' } }, variants: [{ when: { filled: true }, set: { 'root.background': 'Surface' } }] }) };
    const mainOf = (n) => mains[n] || null, valueOf = (x) => (x === 'Ghost' ? 'rgba(0, 0, 0, 0)' : undefined);
    const inst = (component, background) => ({ kind: 'instance', parent: 'root', component, background });
    const anatomy = { a: inst('Clear', 'X'), b: inst('Ghost', 'X'), c: inst('Tile', 'Ink'), d: inst('Tile', 'Surface'), e: inst('Tile', 'Other') };
    glyphsDown(anatomy, [], mainOf, {}, valueOf);
    ok('…a root painting nothing (transparent, a token valued clear) is no fill: the colour moves to the glyph',
      (anatomy['a/glyph'] || {}).background === 'X' && (anatomy['b/glyph'] || {}).background === 'X' && anatomy.a.background === undefined && anatomy.b.background === undefined, JSON.stringify(anatomy));
    ok('…a painted root and a coloured glyph: the glyph\'s own colour moves, the root\'s or another stays on the instance',
      (anatomy['c/glyph'] || {}).background === 'Ink' && anatomy.c.background === undefined && anatomy.d.background === 'Surface' && !('d/glyph' in anatomy) && anatomy.e.background === 'Other' && !('e/glyph' in anatomy), JSON.stringify(anatomy));
    const t = { t: inst('Toggle', 'Ink') }, vs = [{ when: { on: true }, set: { 't.with': { Filled: true }, 't.background': 'Surface' } }, { when: { hot: true }, set: { 't.background': 'Hot' } }];
    glyphsDown(t, vs, mainOf, {}, valueOf);
    ok('…a variant\'s colour is decided at the props it sets: filled there, the root\'s colour stays on the instance; elsewhere it moves',
      (t['t/glyph'] || {}).background === 'Ink' && vs[0].set['t.background'] === 'Surface' && !('t/glyph.background' in vs[0].set) && vs[1].set['t/glyph.background'] === 'Hot', JSON.stringify([t, vs]));
    // (second review: the per-scope decision also starts a move, never only stops one: a base whose colour is the
    // root's, or that has none, and a variant whose colour is the glyph's at its own props still gets the glyph)
    const r = { r: { ...inst('Toggle', 'Surface'), with: { Filled: true } } }, rv = [{ when: { off: true }, set: { 'r.with': { Filled: false }, 'r.background': 'Ink' } }];
    glyphsDown(r, rv, mainOf, {}, valueOf);
    ok('…a base whose colour is the root\'s keeps it on the instance; a variant\'s glyph colour at its own props still moves to the glyph',
      !!r['r/glyph'] && r.r.background === 'Surface' && rv[0].set['r/glyph.background'] === 'Ink', JSON.stringify([r, rv]));
    // (review of a0ff91ecf: the instance keeps the base's Surface, so the variant's own colour there is replaced by the
    // root's own fill at its props, none at Filled:false, never deleted, or the variant inherits Surface under the Ink)
    const { CLEARED } = await import('./rules.mjs');
    ok('…a variant whose colour moves to the glyph, where the instance keeps the base\'s, says the root\'s own fill there (none), never inherits the base\'s',
      rv[0].set['r.background'] === CLEARED, JSON.stringify(rv));
    const f = { f: { ...inst('Toggle', 'Surface'), with: { Filled: true } } }, fv = [{ when: { off: true }, set: { 'f.with': { Filled: false }, 'f.background': 'Ink' } }, { when: { hot: true }, set: { 'f.background': 'Ink' } }, { when: { alt: true }, add: { f: { ...inst('Toggle'), with: { Filled: false } } } }];
    glyphsDown(f, fv, mainOf, {}, valueOf);
    ok('…base `with` fix: a variant that sets no props is decided at the anatomy\'s props, never an add\'s (filled: the root\'s Surface, so Ink, the glyph\'s own, moves and the root keeps Surface)',
      fv[1].set['f/glyph.background'] === 'Ink' && fv[1].set['f.background'] === 'Surface' && fv[0].set['f.background'] === CLEARED, JSON.stringify(fv));
    const u = { u: inst('Tile') }, uv = [{ when: { hot: true }, set: { 'u.background': 'Ink' } }];
    glyphsDown(u, uv, mainOf, {}, valueOf);
    ok('…a base with no colour over a painted root and a variant colouring the glyph its own: the glyph is made and the colour moves',
      !!u['u/glyph'] && u.u.background === undefined && uv[0].set['u/glyph.background'] === 'Ink' && !('u.background' in uv[0].set), JSON.stringify([u, uv]));
    // (second review: an alias of the glyph's token, the same value through the snapshot, is the glyph's colour)
    const al = { p: inst('Tile', 'InkAlias'), q: inst('Tile', 'SurfaceAlias') }, alOf = (x) => ({ Ink: '#111111', InkAlias: '#111111', Surface: '#ffffff', SurfaceAlias: '#ffffff' })[x];
    glyphsDown(al, [], mainOf, {}, alOf);
    ok('…an alias of the glyph\'s token moves to the glyph; an alias of the root\'s stays on the instance',
      (al['p/glyph'] || {}).background === 'InkAlias' && al.p.background === undefined && al.q.background === 'SurfaceAlias' && !('q/glyph' in al), JSON.stringify(al));
    // (review of a0ff91ecf: values are compared in every mode; two tokens alike in light and apart in dark are two colours)
    const md = { p: inst('Tile', 'LightTwin'), q: inst('Tile', 'InkTwin') }, mdOf = (x) => ({ Ink: ['#111111', '#eeeeee'], LightTwin: ['#111111', '#222222'], InkTwin: ['#111111', '#eeeeee'], Surface: ['#ffffff', '#000000'] })[x];
    glyphsDown(md, [], mainOf, {}, mdOf);
    ok('…a token equal to the glyph\'s in light only, apart in dark, stays on the instance; one equal in every mode moves',
      md.p.background === 'LightTwin' && !('p/glyph' in md) && (md['q/glyph'] || {}).background === 'InkTwin' && md.q.background === undefined, JSON.stringify(md));
    // (review of 644e435b7: with no instance in the anatomy, adds that place it at different props give a set-only
    // variant no base: it is decided at the main's defaults whatever the adds' order, and an add's own variant at its own)
    const order = (flip) => { const adds = [{ when: { a: true }, add: { f: { ...inst('Toggle', 'Ink'), with: { Filled: false } } } }, { when: { b: true }, add: { f: { ...inst('Toggle', 'Ink'), with: { Filled: true } } } }];
      const ov = [{ when: { d: true }, add: { f: { ...inst('Toggle'), with: { Filled: true } } }, set: { 'f.background': 'Surface' } }, ...(flip ? adds.reverse() : adds), { when: { c: true }, set: { 'f.background': 'Surface' } }];
      glyphsDown({}, ov, mainOf, {}, valueOf); return [ov[3], ov[0]]; };
    const [o1, o2] = [order(false), order(true)];
    ok('…base `with` with only adds: a set-only variant is decided the same in either add order (the main\'s defaults), an add\'s variant at its own props',
      JSON.stringify(o1) === JSON.stringify(o2) && o1[0].set['f/glyph.background'] === 'Surface' && !('f/glyph.background' in o1[1].set) && o1[1].set['f.background'] === 'Surface', JSON.stringify([o1, o2]));
    // (review of 644e435b7: another variant's set that keeps a colour on the instance, applying together with this one,
    // keeps it as a scope does: this one's is replaced by the root's fill at its props, never deleted; one that cannot
    // apply with it (a when apart) leaves it deleted)
    const k = { k: { ...inst('Toggle'), with: { Filled: true } } }, kv = [{ when: { hot: true }, set: { 'k.background': 'Surface' } },
      { when: { off: true }, set: { 'k.with': { Filled: false }, 'k.background': 'Ink' } }, { when: { hot: false, cold: true }, set: { 'k.with': { Filled: false }, 'k.background': 'Ink' } }];
    glyphsDown(k, kv, mainOf, {}, valueOf);
    ok('…a variant whose colour moves, beside another\'s set keeping a colour on the instance where both apply, says the root\'s fill there; apart, it is deleted',
      kv[0].set['k.background'] === 'Surface' && kv[1].set['k/glyph.background'] === 'Ink' && kv[1].set['k.background'] === CLEARED && kv[2].set['k/glyph.background'] === 'Ink' && !('k.background' in kv[2].set), JSON.stringify(kv));
    // (a root fill clear in some modes only paints: the colour read as the root's stays on the instance, and a variant's
    // colour moved to the glyph says that fill's token there, never none)
    const half = { Half: main('HalfClear', 'Ink') }, halfOf = (n) => half[n] || mainOf(n), hOf = (x) => ({ HalfClear: ['rgba(0, 0, 0, 0)', '#ffffff'], Ink: ['#111111', '#eeeeee'] })[x];
    const h = { h: inst('Half', 'HalfClear') }, hv = [{ when: { x: true }, set: { 'h.background': 'Ink' } }];
    glyphsDown(h, hv, halfOf, {}, hOf);
    ok('…a root fill clear in some modes only paints: the root\'s colour stays on the instance, a variant\'s moved colour states the fill\'s token there',
      h.h.background === 'HalfClear' && !!h['h/glyph'] && hv[0].set['h/glyph.background'] === 'Ink' && hv[0].set['h.background'] === 'HalfClear', JSON.stringify([h, hv])); }
  // the second trip draws the first reading's layers against the design's props: a combination layer's rest (a library's
  // Select, a toggletip at no label, inline, small) held nowhere under the design's `enabled`, and the part a hover also
  // adds was hidden at rest by the sheet (log14, second leg +1)
  { const { inDesignStates } = await import('./from-code.mjs');
    const reading = { props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], code: '__state' }, small: { type: 'boolean', default: false } } };
    const select = { props: { state: { type: 'enum', values: ['enabled', 'hover'], default: 'enabled', role: 'interaction', pointer: ['hover'] }, small: { type: 'boolean', default: false } },
      anatomy: { root: { kind: 'container' } } };
    const tip = { tip: { kind: 'container', parent: 'root' } };
    const layers = [{ when: { small: true, state: 'rest' }, combination: true, add: tip }, { when: { small: true, state: 'hover' }, combination: true, add: tip }, { when: { small: true }, set: {} }];
    const got = inDesignStates(layers, reading, select);
    ok('the second trip says the first reading\'s render state in the design\'s words: its rest the design\'s default, a hover a hover',
      JSON.stringify(got.map((v) => v.when)) === '[{"small":true,"state":"enabled"},{"small":true,"state":"hover"},{"small":true}]'
      && !!expand({ ...select, variants: got }, { small: true, state: 'enabled' }).tip
      && layers[0].when.state === 'rest' && inDesignStates(layers, { props: {} }, select) === layers);
    // (S2 I9: a prop the reading keys in Figma's convention, '#OfLines' for "# of lines", is the design's ofLines: its
    // layers held at no combination the second trip drew, every two-line snackbar drawn at one line)
    const lines = { props: { '#OfLines': { type: 'enum', values: ['one', 'two'], default: 'one', code: 'ofLines', figma: '# of lines' }, small: { type: 'boolean', default: false } } };
    const design = { props: { ofLines: { type: 'enum', values: ['one', 'two'], default: 'one', figma: '# of lines' }, small: { type: 'boolean', default: false } } };
    const two = [{ when: { '#OfLines': 'two', small: true }, set: {} }, { when: { small: true }, set: {} }];
    ok('the second trip says the first reading\'s props by the design\'s keys, a key Figma\'s convention spells otherwise matched by its code or Figma name',
      JSON.stringify(inDesignStates(two, lines, design).map((v) => v.when)) === '[{"ofLines":"two","small":true},{"small":true}]' && inDesignStates([two[1]], lines, design)[0] === two[1]); }
  // S2 I11: the first reading leaves a nested instance's look unsaid where it is the placed component's own (an app bar's
  // text content laid out with its own padding); the second trip draws a contract in derive's convention, where unsaid is
  // the nested one's component's, so it says it: drawn as said, the headline sat in the text component's own layout
  { const { placedLooks } = await import('./from-code.mjs');
    const text = { component: 'Text', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', align: 'center', padding: { top: 0, end: 0, bottom: 0, start: 0 } } }, h: { kind: 'text', parent: 'root' } }, variants: [] };
    const bar = { component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, tc: { kind: 'instance', parent: 'root', component: 'Text', key: 't1', layout: { direction: 'column', align: 'start', padding: { top: 0, end: 16, bottom: 0, start: 16 } } } }, variants: [] };
    const mainOf = (n) => ({ Bar: bar, Text: text })[n] || null;
    const a = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Bar', key: 'b1' }, 'b/tc': { kind: 'instance', parent: 'b', component: 'Text', key: 't1', radius: 4 } };
    const got = placedLooks(a, mainOf);
    ok('the second trip says a nested instance\'s look the first reading left as the placed component\'s own, never over one it said',
      JSON.stringify(got['b/tc'].layout) === JSON.stringify(bar.anatomy.tc.layout) && got['b/tc'].radius === 4 && got.b === a.b && placedLooks({ root: a.root, b: a.b }, mainOf).b === a.b);
    // (a variant's add is said as its host places it in that variant: at the props the variant sets on it, and as the
    // component it swaps in, never the base's)
    const pad = (n) => ({ direction: 'column', align: 'start', padding: { top: 0, end: n, bottom: 0, start: n } });
    const sized = { ...bar, props: { size: { type: 'enum', values: ['small', 'large'], default: 'small', figma: 'Size' } }, variants: [{ when: { size: 'large' }, set: { 'tc.layout': pad(24) } }] };
    const other = { ...bar, component: 'Bar2', anatomy: { ...bar.anatomy, tc: { ...bar.anatomy.tc, layout: pad(40) } } };
    const mainOf2 = (n) => ({ Bar: sized, Bar2: other, Text: text })[n] || null;
    const base = { root: a.root, b: { ...a.b, with: { Size: 'small' } } }, add = { 'b/tc': { kind: 'instance', parent: 'b', component: 'Text', key: 't1' } };
    const inV = (set) => placedLooks(add, mainOf2, { ...base, ...add }, set)['b/tc'];
    ok('a variant\'s nested instance is said as its host places it at the props that variant sets on it',
      JSON.stringify(inV({ 'b.with': { Size: 'large' } }).layout) === JSON.stringify(pad(24)) && JSON.stringify(inV({}).layout) === JSON.stringify(pad(16)), [inV({ 'b.with': { Size: 'large' } }), inV({})]);
    ok('a variant\'s nested instance is said as the component that variant swaps its host to places it',
      JSON.stringify(inV({ 'b.component': 'Bar2', 'b.key': 'b2' }).layout) === JSON.stringify(pad(40)), inV({ 'b.component': 'Bar2', 'b.key': 'b2' }));
    // (a field the host places the nested one with that its own component gives at the props the reading places it at is
    // that component's own: no word to say. A text dimmed by its Tone, placed regular and dimmed by hand in the bar, read
    // at Tone dim)
    const toned = { ...text, props: { tone: { type: 'enum', values: ['regular', 'dim'], default: 'regular', figma: 'Tone' } }, variants: [{ when: { tone: 'dim' }, set: { 'root.opacity': 0.5 } }] };
    const handDimmed = { ...bar, anatomy: { ...bar.anatomy, tc: { ...bar.anatomy.tc, with: { Tone: 'regular' }, opacity: 0.5 } } };
    const dimmed = placedLooks({ ...a, 'b/tc': { kind: 'instance', parent: 'b', component: 'Text', key: 't1', with: { Tone: 'dim' } } }, (n) => ({ Bar: handDimmed, Text: toned })[n] || null)['b/tc'];
    ok('a nested instance\'s look its own component gives at its props is left unsaid', dimmed.opacity === undefined && JSON.stringify(dimmed.layout) === JSON.stringify(pad(16)), dimmed); }
  ok('a design value of several words is matched to the pseudo-class its kebab-cased key forces',
    JSON.stringify(designCombo({ props: { interaction: { type: 'enum', values: ['Default', 'Focus visible'], default: 'Default', role: 'interaction' } } }, code, {}, { __state: 'keyboard' }, { keyboard: { pseudo: ':focus-visible' } }, { pseudoClasses: { 'Focus visible': ':focus-visible' } }))
      === '{"interaction":"Focus visible"}');
  ok('--code-only beside --self or --second is refused as a usage error: those legs read against a design',
    await Promise.all([{ codeOnly: true, self: true }, { codeOnly: true, second: true, self: true }].map((o) => openSource('any', 'x', o).then(() => false, (e) => !!e.usage && /--code-only/.test(e.message)))).then((r) => r.every(Boolean)));
  // (a design whose ring prop is not `state`: a focus error render takes the error stroke to-code draws last)
  const ring = { kind: 'graphic', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'F', width: 2 }, shape: 'rectangle' };
  const d2 = { props: { interaction: { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction' }, invalid: design.props.invalid }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { interaction: 'focus' }, add: { focusBorder: { ...ring, parent: 'root' } } }, { when: { interaction: 'focus', invalid: true }, add: { errorBorder: { ...ring, parent: 'root' } } }] };
  // (a library whose focus state is two words: its own settings say which pseudo-class draws it, the house's do not)
  { const own = { pseudoClasses: { Rest: ':not(:hover)', 'Focus visible': ':focus-visible' } };
    const d3 = { props: { interaction: { type: 'enum', values: ['rest', 'focus-visible'], default: 'rest', role: 'interaction' } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { interaction: 'focus-visible' }, add: { focusBorder: { ...ring, parent: 'root' } } }] };
    const combo = designCombo(d3, code, {}, { __state: 'keyboard' }, { keyboard: { pseudo: ':focus-visible' } }, own);
    ok('under the library\'s own settings a two-word focus state is the render\'s, and its ring the design\'s layer',
      JSON.stringify(combo) === '{"interaction":"focus-visible"}' && placeRings({ root: {} }, [['root', { ...ring, parent: 'root' }]], d3, combo, own).rings.join() === 'focusBorder'
      && keepsRing(d3, 'root', own) && !keepsRing(d3, 'root')); }
  // (the self leg end to end in its functions: site.mjs writes the sheet, markup and mapping (selfDrawn), the reading
  // reads them back, all under the library's own settings, where its focus state is two words)
  { const { siteFiles, selfDrawn } = await import('./site.mjs');
    const own = { pseudoClasses: { 'Focus visible': ':focus-visible' } };
    const tile = { contract: 1, component: 'Tile', folder: 'tile', props: { state: { type: 'enum', values: ['rest', 'focus-visible'], default: 'rest', role: 'interaction', pointer: ['focus-visible'] } },
      anatomy: { root: { kind: 'container', background: 'Bg/x' } }, variants: [{ when: { state: 'focus-visible' }, add: { focusBorder: { ...ring, parent: 'root' } } }] };
    const css = siteFiles({ Tile: tile }, { settingsOf: () => own })['all.css'];
    const m = selfDrawn(tile, { library: { Tile: tile }, mains: () => null, settings: own }).mapping;
    const pseudo = m.axes.state['Focus-visible'].pseudo;
    const combo = designCombo(tile, { state: { code: '__state' } }, {}, { __state: 'focus-visible' }, { 'focus-visible': { pseudo } }, own);
    ok('a library with a two-word focus state: the self leg writes its ring as the outline the reading reads back as the design\'s layer',
      /:focus-visible[^{]*\{\s*outline:[^;]*solid/.test(css) && m.layers['Focus border'] === 'ds-tile' && pseudo === 'focus-visible'
      && placeRings({ root: {} }, [['root', { ...ring, parent: 'root' }]], tile, combo, own).rings.join() === 'focusBorder'); }
  ok('so a focus error render\'s ring is the error stroke there, read from the first reading with no design beside it',
    placeRings({ root: {} }, [['root', { ...ring, parent: 'root' }]], d2, designCombo(d2, code, {}, { __state: 'focus', invalid: true })).rings.join() === 'errorBorder');
}
// 2026-12-03: a text field rang on a wrapper turned its input's ring off with `outline-width: 0` (the KB's advice then),
// and Chrome drew its own `auto` ring inside the design's: the reader skipped style auto, so no leg saw it. An auto
// outline is painted whatever its width (CSS UI 4 §3.3); only style none is off
{ const fs = await import('node:fs');
  const { outlineDrawn } = await import('./from-code.mjs');
  const cs = (o) => ({ outlineStyle: 'solid', outlineWidth: '0px', outlineOffset: '0px', borderTopStyle: 'none', borderRightStyle: 'none', borderBottomStyle: 'none', borderLeftStyle: 'none', borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px', ...o });
  // covers from-code: stroke-outside stroke-dash
  ok('an auto outline is a painted ring at any width: Chrome\'s 2px stroke, its outer edge 1px past a borderless box, at the box\'s edge on a bordered one; none and a zero solid are none',
    JSON.stringify(outlineDrawn(cs({ outlineStyle: 'auto' }))) === '{"width":2,"offset":-1,"auto":1}' && JSON.stringify(outlineDrawn(cs({ outlineStyle: 'auto', outlineWidth: '4px', outlineOffset: '3px' }))) === '{"width":2,"offset":2,"auto":1}'
    && JSON.stringify(outlineDrawn(cs({ outlineStyle: 'auto', borderTopStyle: 'solid', borderTopWidth: '1px' }))) === '{"width":2,"offset":-2,"auto":2}'
    && outlineDrawn(cs({ outlineStyle: 'none', outlineWidth: '3px' })) === null && outlineDrawn(cs({})) === null
    && JSON.stringify(outlineDrawn(cs({ outlineStyle: 'dashed', outlineWidth: '1px', outlineOffset: '-1px' }))) === '{"width":1,"offset":-1,"dashed":true}');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to focus a field in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://outline.test/', { html: '<!doctype html><input id="w" style="outline-width: 0"><input id="o" style="outline: 0"><div id="d" style="outline-width: 0"></div><button id="x" disabled style="outline-style: auto"></button>' });
      const got = await call(tab, (src) => { const at = new Function(`return ${src}`)(); const out = ['w', 'o'].map((id) => { const n = document.getElementById(id); n.focus({ focusVisible: true }); return at(getComputedStyle(n), n); });
        // (a wrapper that takes no focus, given auto as a forced :focus-visible would give it: never painted by real focus)
        const d = document.getElementById('d'); d.style.outlineStyle = 'auto'; const x = document.getElementById('x'); return [...out, at(getComputedStyle(d), d), at(getComputedStyle(d)), at(getComputedStyle(x), x)]; }, outlineDrawn.toString());
      ok('a focused input with `outline-width: 0` reads the browser\'s ring; with `outline: 0`, none; an auto ring on an element that takes no focus (a wrapper, a disabled button), none',
        JSON.stringify(got[0]) === '{"width":2,"offset":-2,"auto":2}' && got[1] === null && got[2] === null && JSON.stringify(got[3]) === '{"width":2,"offset":-1,"auto":1}' && got[4] === null, JSON.stringify(got));
      // (S3, 2026-12-23) whose sheet the ring's style and colour come from, as Chrome says it: a page's `outline` is seen in both
      const { outlineRules } = await import('./from-code-looks.mjs'), { browserRing } = await import('./from-code.mjs');
      await navigate(tab, 'http://outline.test/', { html: '<!doctype html><style>:root { --r: 2px auto red } #s:focus-visible { outline: 2px auto red } #v:focus-visible { outline: var(--r) } #c:focus-visible { outline-color: red } #f:focus-visible { outline-offset: 4px } #w:focus-visible { outline-width: 4px }</style><button id="b"></button><button id="f"></button><button id="w"></button><button id="p" style="outline-offset: 4px"></button><input id="n"><button id="s"></button><button id="v"></button><button id="c"></button><button id="i" style="outline: auto"></button>' });
      const theirs = {};
      for (const id of ['b', 'n', 's', 'v', 'c', 'i', 'f', 'w', 'p']) {
        const o = await call(tab, (src, at) => { const n = document.getElementById(at); n.focus({ focusVisible: true }); return new Function(`return ${src}`)()(getComputedStyle(n), n); }, outlineDrawn.toString(), id);
        theirs[id] = [!!(o && o.auto), browserRing(o, { props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction' } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus' }, set: { 'root.background': 'Tint' } }] }, 'root', undefined, await outlineRules(tab, `#${id}`), { state: 'focus' })];
      }
      ok('in Chrome, a focused button\'s ring is the browser\'s where the page writes none, the page\'s where it writes an outline (plain, through a var or inline) or its colour, offset or width alone',
        JSON.stringify(theirs) === '{"b":[true,true],"n":[true,true],"s":[true,false],"v":[true,false],"c":[true,false],"i":[true,false],"f":[true,false],"w":[true,false],"p":[true,false]}', JSON.stringify(theirs));
      ok('…and a selector no element answers names nobody\'s rule, never the browser\'s', (await outlineRules(tab, '#gone')).every((r) => r === null) && (await outlineRules(tab, '#b')).every((r) => r && r.ua));
    } finally { await browser.close(); }
  }
}
// (S3, 2026-12-23: the browser's own focus outline, read as a ring layer the design never drew, wherever the design draws
// no ring at a focus: said and kept, no layer; only where the browser's own sheet alone writes it)
{ const { browserRing } = await import('./from-code.mjs'), ua = { selector: ':focus-visible', at: null, ua: true }, page = { selector: '.btn:focus-visible', at: [1, 0] };
  const auto = { width: 2, offset: -1, auto: 1 }, state = { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction' } }, tint = { when: { state: 'focus' }, set: { 'root.background': 'Tint' } }, none = { props: state, anatomy: { root: { kind: 'container' } }, variants: [tint] }, keeps = { ...none, variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'graphic', parent: 'root' } } }] };
  const at = (o, design, rules, when = { state: 'focus' }) => browserRing(o, design, 'root', undefined, rules, when);
  ok('an auto outline the browser\'s own sheet alone writes, on a box whose design keeps no ring, is the browser\'s', at(auto, none, [ua, ua]));
  ok('…never one a rule of the page writes, wholly, by its style or by its colour, or one whose rule has no name (an inline style)',
    !at(auto, none, [page, page]) && !at(auto, none, [page, ua]) && !at(auto, none, [ua, page]) && !at(auto, none, [null, null]) && !at(auto, none, [ua, null]));
  ok('…nor a solid outline, one on an ::after, one on a box whose design keeps a ring, or code with no design at all',
    !at({ width: 2, offset: 0 }, none, [ua, ua]) && !at({ ...auto, after: true }, none, [ua, ua]) && !at(auto, keeps, [ua, ua]) && !at(auto, null, [ua, ua])); 
  // (2026-12-24, an independent reader: "the design draws no ring" was said of designs that draw one no ring layer's shape has)
  const halo = (o) => ({ kind: 'graphic', shape: 'rectangle', parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, ...o });
  const drawing = (v, anatomy = none.anatomy) => ({ props: state, anatomy, variants: [tint, { when: { state: 'focus' }, ...v }] });
  const rings = { 'a ring with uneven edges': drawing({ add: { halo: halo({ absolute: { x: -2, y: 2, end: -2, bottom: 2 } }) } }), 'a placed ring of any name': drawing({ add: { ind: halo({ kind: 'instance', component: 'Indicator', border: undefined }) } }),
    'a ring held hidden at rest': drawing({ set: { 'halo.visible': true } }, { ...none.anatomy, halo: halo({ visible: false }) }), 'a stroke of the box': drawing({ set: { 'root.border': { color: 'Focus', width: 2 } } }), 'a shadow of the box': drawing({ set: { 'root.shadow': 'Focus/ring' } }),
    // (2026-12-24, a review: the box alone was asked)
    'a stroke of a part inside': drawing({ set: { 'track.border': { color: 'Focus', width: 2 } } }, { ...none.anatomy, track: { kind: 'container', parent: 'root' } }), 'a shadow of a part inside': drawing({ set: { 'track.shadow': 'Focus/ring' } }, { ...none.anatomy, track: { kind: 'container', parent: 'root' } }),
    'a placed part given its own focus': drawing({ set: { 'inp.with': { State: 'Focused' } } }, { ...none.anatomy, inp: { kind: 'instance', component: 'Input', parent: 'root', with: { State: 'Rest' } } }),
    // (2026-12-24, a second review: what may draw a ring was listed, so whatever the list lacked was a tint)
    'a ring faded in': drawing({ set: { 'halo.opacity': 1 } }, { ...none.anatomy, halo: halo({ opacity: 0 }) }), 'a placed part swapped for another': drawing({ set: { 'inp.component': 'Input focused', 'inp.key': 'k2' } }, { ...none.anatomy, inp: { kind: 'instance', component: 'Input', key: 'k1', parent: 'root' } }),
    'a ring moved out from under the box': drawing({ set: { 'halo.absolute': { x: -4, y: -4, end: -4, bottom: -4 } } }, { ...none.anatomy, halo: halo({ absolute: { x: 0, y: 0, end: 0, bottom: 0 } }) }), 'a plate behind the box painted': drawing({ set: { 'halo.background': 'Focus/ring' } }, { ...none.anatomy, halo: halo({ border: undefined }) }),
    // (2026-12-24, a third review: a frame with no layout gives its parts a point and no position)
    'a plate placed in a frame with no layout painted': drawing({ set: { 'halo.background': 'Focus/ring' } }, { ...none.anatomy, halo: halo({ border: undefined, position: undefined }) }),
    'a part inside such a plate painted': drawing({ set: { 'glow.background': 'Focus/ring' } }, { ...none.anatomy, halo: halo({ border: undefined }), glow: { kind: 'container', parent: 'halo' } }) };
  const missed = Object.entries(rings).filter(([, d]) => at(auto, d, [ua, ua])).map(([n]) => n);
  ok(`a focus the design draws by a ring of any shape is never said to have none (${missed.join(', ') || 'none missed'})`, !missed.length);
  ok('…while the paint of a part in the flow is a tint, as a state layer\'s is', at(auto, drawing({ set: { 'layer.background': 'State/focus', 'layer.fillStyle': 'State/focus' } }, { ...none.anatomy, layer: { kind: 'container', parent: 'root' } }), [ua, ua]));
  ok('…nor a focus drawn as rest is, a combination that is no focus, or a design with no state', !at(auto, { ...none, variants: [] }, [ua, ua]) && !at(auto, none, [ua, ua], { state: 'rest' }) && !at(auto, { ...none, props: {} }, [ua, ua]));
  const both = { props: { ...state, ring: { type: 'boolean', default: false } }, anatomy: none.anatomy, variants: [tint, { when: { state: 'focus', ring: true }, add: { ind: halo({ kind: 'instance', component: 'Indicator', border: undefined }) } }] };
  ok('…and a design that draws its ring at one combination alone is asked of the one read', at(auto, both, [ua, ua]) && !at(auto, both, [ua, ua], { state: 'focus', ring: true })); }
{ // an icon coloured with nothing (to-code's transparent, for a glyph Figma paints with nothing) reads with no colour;
  // one drawn in a colour reads that colour's token
  const { iconColour } = await import('./from-code.mjs');
  const tokOf = async (v) => (v === 'rgb(10, 20, 30)' ? 'Icon/strong' : v);
  ok('a transparent icon reads no colour; a coloured one its token', (await iconColour('rgba(0, 0, 0, 0)', tokOf)) === undefined && (await iconColour('transparent', tokOf)) === undefined && (await iconColour('rgb(10, 20, 30)', tokOf)) === 'Icon/strong'); }
{ // a placed component's slot this one fills keeps no binding: the slot prop is that component's own, which derive states
  // only on a component's own slots (a list item's content slot, filled by the component placing it)
  const c = { component: 'S', props: { body: { type: 'slot' } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Item' }, 'i/content': { kind: 'slot', parent: 'i', content: '{content}' }, body: { kind: 'slot', parent: 'root', content: '{body}' } },
    variants: [{ when: {}, set: { 'i/content.content': '{content}', 'body.content': '{body}' } }] };
  const { anatomy: a, variants: [v] } = asFigma(c).contract;
  // covers from-code: slot
  ok('a placed component\'s slot keeps no binding; the component\'s own slot keeps its', a['i/content'].content === undefined && a['i/content'].kind === 'slot' && a.body.content === '{body}' && !('i/content.content' in v.set) && v.set['body.content'] === '{body}'); }
{ // (a library's navigation: a search icon centred in the placed search's frame; the design keeps no constraints there)
  const c = { component: 'N', props: {}, anatomy: { root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'Search' }, 's/i': { kind: 'container', parent: 's', constraints: { horizontal: 'center', vertical: 'center' } }, 's/g': { kind: 'graphic', parent: 's', constraints: { horizontal: 'scale', vertical: 'scale' } }, 's/a': { kind: 'graphic', parent: 's', position: 'absolute', absolute: { x: 1, y: 1 }, constraints: { horizontal: 'max', vertical: 'min' } }, 's/d': { kind: 'graphic', parent: 's', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, f: { kind: 'container', parent: 'root', constraints: { horizontal: 'center', vertical: 'min' } } }, variants: [{ when: {}, set: { 's/i.constraints': { horizontal: 'max', vertical: 'max' } } }] };
  const a = asFigma(c).contract.anatomy, v = asFigma(c).contract.variants[0].set;
  ok('a layer inside a placed component keeps no constraints, nor a place in its frame; but a glyph\'s scale, one placed absolutely in an auto layout and one outside it keep theirs', !a['s/i'].constraints && a['s/g'].constraints && a['s/a'].constraints && a.f.constraints && !('s/i.constraints' in v) && !a['s/d'].absolute && a['s/d'].constraints && a['s/a'].absolute);
  const w = { component: 'W', props: {}, anatomy: { root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'S' }, 's/box': { kind: 'container', parent: 's' }, f: { kind: 'container', parent: 'root' } },
    variants: [{ when: {}, add: { 's/box/x': { kind: 'graphic', parent: 's/box', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'center', vertical: 'min' } } }, set: { 's/box.constraints.horizontal': 'max', 'f.constraints': { horizontal: 'max', vertical: 'min' }, 'f/y.parent': 's', 'f/y.position': 'absolute', 'f/y.absolute': { x: 2, y: 2 }, 'f/y.constraints': { horizontal: 'max', vertical: 'min' } } }] };
  const wv = asFigma(w).contract.variants[0];
  ok('a variant\'s own layer under a placed component, and a dotted key, are judged as the design judges them; a layer a variant moves out of the flow keeps its constraints, one outside keeps them',
    !wv.add['s/box/x'].absolute && !wv.add['s/box/x'].constraints && !('s/box.constraints.horizontal' in wv.set) && 'f.constraints' in wv.set && 'f/y.constraints' in wv.set);
}
{ // an icon named as a component of the library (a library's Checkbox glyph inside the Checkbox set) keeps the design's key,
  // so a second trip resolves it to the icon, never to the set that holds it (which would place itself without end)
  const set = { component: 'Checkbox', figma: { key: 'set' }, anatomy: { root: { kind: 'container' }, glyph: { kind: 'instance', parent: 'root', component: 'Checkbox', key: 'icon' } },
    variants: [{ when: { checked: true }, add: { tick: { kind: 'instance', parent: 'root', component: 'Checkbox checked', key: 'tick' } } }] };
  const mains = byComponentName([set]);
  const k = designKeyOf(set, set.anatomy.glyph, 'Checkbox');
  ok('a read icon takes the design\'s key for its layer, or the one key the design places that glyph under; and with it is never the same-named component',
    k === 'icon' && mains('Checkbox', k) === null && mains('Checkbox', null) === set
    && designKeyOf(set, set.anatomy.glyph, 'Checkbox checked') === 'tick' && designKeyOf(set, null, 'Close') === null);
  // a glyph the design places only by a variant's swap takes that swap's key
  const swapped = { ...set, variants: [{ when: { error: true }, set: { 'glyph.component': 'Warning', 'glyph.key': 'warn' } }] };
  ok('a glyph a variant swaps to takes the key the design swaps it under', designKeyOf(swapped, null, 'Warning') === 'warn');
  ok('a swap to a glyph the design keys nowhere says no key, as null where the base icon has one (else it keeps the base\'s)', swapKeyOf(swapped, 'icon', 'Info') === null && swapKeyOf(swapped, undefined, 'Info') === undefined && swapKeyOf(swapped, 'icon', 'Warning') === 'warn');
}
{ // report c1c8926b: an icon the library holds no contract for (an icon page's), whose glyph colour the contracts placing it
  // record (derive's glyphs): read back in that colour, no override; in another, one; and the colour read there is held to
  // it, never left unstated as another library's icon's is
  const { unstatedHere } = await import('./from-code.mjs');
  const sel = { component: 'Select', props: {}, variants: [], anatomy: { root: { kind: 'container' }, chevron: { kind: 'instance', parent: 'root', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' } } },
    glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/strong' }] };
  const mains = byComponentName([sel]);
  const read = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, background: 'Icon/strong' }, vs = [{ when: { x: true }, set: { 'chevron.background': 'Icon/strong' } }];
  dropOwnGlyph('chevron', read, vs, mains);
  ok('a bare icon read back in the glyph colour its placing contracts record is no override, in the base or a variant', read.background === undefined && !('chevron.background' in vs[0].set));
  const other = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, background: 'Text/body' };
  dropOwnGlyph('chevron', other, [], mains);
  ok('…another colour stays the override it is', other.background === 'Text/body');
  ok('…and a colour read there is held to it, not left unstated', unstatedHere(sel.anatomy, 'chevron', mains) === false && unstatedHere(sel.anatomy, 'chevron', byComponentName([{ ...sel, glyphs: undefined }])) === true);
  { const base = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, background: 'Text/body' };
    const vs = [{ when: { s: true }, set: { 'chevron.with': { Size: '16' }, 'chevron.background': 'Text/body' } }, { when: { t: true }, set: { 'chevron.background': 'Text/soft' } }];
    dropAround('chevron', base, vs, mains);
    ok('the colour around it is decided at each variant by the icon placed there: kept where its colour is known, dropped where no record holds those props',
      base.background === 'Text/body' && !('chevron.background' in vs[0].set) && vs[1].set['chevron.background'] === 'Text/soft');
    const none = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', with: { Size: '16' }, background: 'Text/body' }, nv = [{ when: { s: true }, set: { 'chevron.with': { Size: '20' }, 'chevron.background': 'Text/body' } }];
    dropAround('chevron', none, nv, mains);
    ok('…and the other way round: a base at props none records drops it, a variant at recorded props keeps it', none.background === undefined && nv[0].set['chevron.background'] === 'Text/body'); }
  { // report 222df2f3: the reading still holds the props its mark says as `markWith` (markWithRead moves them after): the
    // icon's own colour read back at those props is no override, in the base and a variant, and the colour around it kept
    const marked = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', markWith: { Size: '20' }, background: 'Icon/strong' }, mv = [{ when: { x: true }, set: { 'chevron.background': 'Icon/strong' } }, { when: { y: true }, set: { 'chevron.markWith': { Size: '16' }, 'chevron.background': 'Icon/strong' } }];
    dropOwnGlyph('chevron', marked, mv, mains);
    ok('a bare icon whose props its mark still says is read back in its own colour with no override, a variant at other props kept',
      marked.background === undefined && !('chevron.background' in mv[0].set) && mv[1].set['chevron.background'] === 'Icon/strong');
    // (a mark that states no props draws the icon at its set's own defaults, a fact of the code: held to the colour
    // recorded there (atDefault), never to the props the design places it with, which differ: then a row)
    const defs = byComponentName([{ ...sel, glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '16' }, glyph: 'Icon/soft', atDefault: true }, { component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/strong' }] }]);
    const atDefault = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/soft' };
    dropOwnGlyph('chevron', atDefault, [], defs);
    const designsProps = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' };
    dropOwnGlyph('chevron', designsProps, [], defs);
    const noDefault = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' };
    dropOwnGlyph('chevron', noDefault, [], mains);
    ok('a mark that states no props is held to its set\'s defaults: that colour no override; the design\'s non-default props\' colour a row; no default recorded, a row',
      atDefault.background === undefined && designsProps.background === 'Icon/strong' && noDefault.background === 'Icon/strong');
    // report 946f171c: a mark a design's instance prop swaps states no props by to-markup's rule (the caller's), and
    // to-code colours it at the design's own placement there (ownGlyphOf at its `with`): the design's own glyph read
    // back in that colour is no override, in the base and a variant, so the second leg draws no glyph back under it;
    // another glyph (a caller's), another colour, or no swap driving it, held as before
    const placed = sel;
    const swapRead = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' }, sv = [{ when: { x: true }, set: { 'chevron.background': 'Icon/strong' } }];
    dropOwnGlyph('chevron', swapRead, sv, defs, placed);
    const callers = { kind: 'instance', component: 'Icon/x', key: 'kx', background: 'Icon/strong' };
    dropOwnGlyph('chevron', callers, [], defs, placed);
    const otherColour = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Text/body' };
    dropOwnGlyph('chevron', otherColour, [], defs, placed);
    ok('a mark a prop swaps, at the design\'s own glyph, is held to the colour of the design\'s placement: no override there; a caller\'s glyph or another colour a row',
      swapRead.background === undefined && !('chevron.background' in sv[0].set) && callers.background === 'Icon/strong' && otherColour.background === 'Text/body');
    // (each variant at the design's `with` in its own combination, as to-code colours it there: a design variant of the
    // same props that sets its own `with` (a smaller Size) holds that variant to its colour, never the base's; a
    // combination no single design variant matches, while design variants say other props, holds none: the row stays)
    const ownWith = { ...sel, variants: [{ when: { size: 'small' }, set: { 'chevron.with': { Size: '16' } } }] };
    const ow = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' };
    const owv = [{ when: { size: 'small' }, set: { 'chevron.background': 'Icon/soft' } }, { when: { size: 'small' }, set: { 'chevron.background': 'Icon/strong' } }, { when: { tone: 'x' }, set: { 'chevron.background': 'Icon/strong' } }];
    dropOwnGlyph('chevron', ow, owv, defs, ownWith);
    ok('a prop-swapped mark is held, at each variant, to the design\'s `with` there: a variant\'s own Size its colour, the base\'s colour there a row; no single design variant matching, a row',
      ow.background === undefined && !('chevron.background' in owv[0].set) && owv[1].set['chevron.background'] === 'Icon/strong' && owv[2].set['chevron.background'] === 'Icon/strong');
    // (a layer only the design's variants add: each reading variant at the add of the same props, never the first one's;
    // the base, and a combination no design variant adds it at, held to none; a variant back to its own colour says
    // null where the base keeps one)
    const added = (Size) => ({ kind: 'instance', parent: 'root', component: 'Icon/chevron-down', key: 'kc', with: { Size } });
    const addOnly = { ...sel, anatomy: { root: { kind: 'container' } }, variants: [{ when: { open: true }, add: { chevron: added('16') } }, { when: { big: true }, add: { chevron: added('20') } }] };
    const ao = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/soft' };
    const aov = [{ when: { big: true }, set: { 'chevron.background': 'Icon/strong' } }, { when: { open: true }, set: { 'chevron.background': 'Icon/soft' } }, { when: { other: true }, set: { 'chevron.background': 'Icon/soft' } }];
    dropOwnGlyph('chevron', ao, aov, defs, addOnly);
    ok('a prop-swapped layer only variants add is held, at each variant, to the add of its props; the base and an unmatched combination a row',
      ao.background === 'Icon/soft' && aov[0].set['chevron.background'] === null && aov[1].set['chevron.background'] === null && aov[2].set['chevron.background'] === 'Icon/soft');
    // (a mark nested two instances deep (a section's header > pagination > icon button > its arrow), which a prop of
    // the design swaps: held the same, by its whole path, at each variant's own `with`)
    const deep = 'header/pagination/iconButton_2/content/arrowRight';
    const nested = { component: 'Section', props: { arrow: { type: 'instance', swaps: [deep] } }, anatomy: { root: { kind: 'container' }, header: { kind: 'container', parent: 'root' },
      'header/pagination': { kind: 'instance', parent: 'header', component: 'Pagination' }, 'header/pagination/iconButton_2': { kind: 'instance', parent: 'header/pagination', component: 'Icon button' },
      'header/pagination/iconButton_2/content': { kind: 'container', parent: 'header/pagination/iconButton_2' }, [deep]: { kind: 'instance', parent: 'header/pagination/iconButton_2/content', component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' } } },
    variants: [{ when: { dense: true }, set: { [`${deep}.with`]: { Size: '16' } } }] };
    const nb = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' };
    const nbv = [{ when: { dense: true }, set: { [`${deep}.background`]: 'Icon/soft' } }, { when: { dense: true }, set: { [`${deep}.background`]: 'Icon/strong' } }];
    dropOwnGlyph(deep, nb, nbv, defs, nested);
    ok('…and a prop-swapped mark nested two instances deep, by its whole path: no override at each variant\'s own `with`, the base\'s colour in a smaller variant a row',
      nb.background === undefined && !(`${deep}.background` in nbv[0].set) && nbv[1].set[`${deep}.background`] === 'Icon/strong');
    // (review of 57c051a6, 1: a mark an instance prop of a component the design places swaps, never the design's own prop:
    // a section's header > pagination > icon button, given Icon (16) arrow-right, whose own icon16 swaps content/icon;
    // the swapped-in icon is walked under its own name, content/arrowRight, told by the key the instance records for
    // that prop (withKeys): held to the design's `with` there, at the variant that adds it)
    const ib = 'header/pagination/iconButton_2', arrow = `${ib}/content/arrowRight`;
    const iconButton = { component: 'Icon button', props: { icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['content/icon'] }, size: { type: 'enum', values: ['lg', 'xs'], default: 'lg', figma: 'Size' } },
      anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/plus', key: 'kp', with: { Size: '20' } } } };
    const section = (withKeys, key = 'ka') => ({ component: 'Side panel section', props: { type: { type: 'enum', values: ['default', 'media'], default: 'default', figma: 'Type' } }, anatomy: { root: { kind: 'container' }, header: { kind: 'container', parent: 'root' }, 'header/pagination': { kind: 'container', parent: 'header' } },
      variants: [{ when: { type: 'media' }, add: { [ib]: { kind: 'instance', parent: 'header/pagination', component: 'Icon button', key: 'kib', with: { 'Icon (16)': 'arrow-right', Size: 'xs' }, ...(withKeys && { withKeys }) },
        [`${ib}/content`]: { kind: 'container', parent: ib }, [arrow]: { kind: 'instance', parent: `${ib}/content`, component: 'Icon/arrow-right', key, with: { Size: '16' }, name: 'arrow-right' } } }] });
    const ibOf = (c) => (c === 'Icon button' ? iconButton : null);
    const arrows = byComponentName([{ component: 'X', anatomy: {}, glyphs: [{ component: 'Icon/arrow-right', key: 'ka', with: { Size: '16' }, glyph: 'Colour/Icon/Neutral/strong' }, { component: 'Icon/arrow-right', key: 'ka', with: { Size: '20' }, glyph: 'Colour/Icon/Neutral/soft', atDefault: true }] }]);
    const real = section({ 'Icon (16)': 'ka' });
    const ar = { kind: 'instance', component: 'Icon/arrow-right', key: 'ka', background: 'Colour/Icon/Neutral/strong' };
    dropOwnGlyph(arrow, ar, [], arrows, propSwapped(real, arrow, ibOf) ? real : null, { type: 'media' });
    ok('a mark an instance prop of a placed component swaps (an icon button\'s icon16, its icon walked as content/arrowRight) is found by the key the instance records, and held to the design\'s `with` there: no override',
      propSwapped(real, arrow, ibOf) && ar.background === undefined);
    ok('…but no key recorded for that prop, another key, or a component the library holds no contract of: not found, nothing guessed',
      !propSwapped(section(null), arrow, ibOf) && !propSwapped(section({ 'Icon (16)': 'kz' }), arrow, ibOf) && !propSwapped(section({ 'Icon (16)': 'kz' }, 'kz'), `${ib}/content/elsewhere`, ibOf) && !propSwapped(real, arrow, () => null));
    // (review of a3b74106, 1: the variant placing the mark decides, never the first placement found: two variants each
    // add the icon button with their own Icon (16), or a variant sets its withKeys over the base's)
    const left = `${ib}/content/arrowLeft`, ibAdd = (withKeys) => ({ kind: 'instance', parent: 'header/pagination', component: 'Icon button', key: 'kib', withKeys });
    const markAt = (k, name) => ({ kind: 'instance', parent: `${ib}/content`, component: `Icon/${name}`, key: k, with: { Size: '16' } });
    const twoAdds = { component: 'S', props: {}, anatomy: { root: { kind: 'container' }, header: { kind: 'container', parent: 'root' }, 'header/pagination': { kind: 'container', parent: 'header' } },
      variants: [{ when: { type: 'media' }, add: { [ib]: ibAdd({ 'Icon (16)': 'ka' }), [`${ib}/content`]: { kind: 'container', parent: ib }, [arrow]: markAt('ka', 'arrow-right') } },
        { when: { type: 'gallery' }, add: { [ib]: ibAdd({ 'Icon (16)': 'kl' }), [`${ib}/content`]: { kind: 'container', parent: ib }, [left]: markAt('kl', 'arrow-left') } }] };
    const setOver = { component: 'S', props: {}, anatomy: { root: { kind: 'container' }, header: { kind: 'container', parent: 'root' }, 'header/pagination': { kind: 'container', parent: 'header' }, [ib]: ibAdd({ 'Icon (16)': 'ka' }), [`${ib}/content`]: { kind: 'container', parent: ib }, [arrow]: markAt('ka', 'arrow-right') },
      variants: [{ when: { type: 'gallery' }, set: { [`${ib}.withKeys`]: { 'Icon (16)': 'kl' } }, add: { [left]: markAt('kl', 'arrow-left') } }] };
    ok('…the variant placing the mark decides: each variant\'s own placement of the instance, added or its withKeys set, finds its own swapped-in icon',
      propSwapped(twoAdds, arrow, ibOf) && propSwapped(twoAdds, left, ibOf) && propSwapped(setOver, arrow, ibOf) && propSwapped(setOver, left, ibOf));
    // (review of 57c051a6, 2: a mark a code variant adds is held at that variant's props, never the base's: (a) design
    // and code both add it only at open, Size 16, read in its colour there, no override; (b) the design's base at Size 20
    // and its open variant at 16, code adding it at open in the base's colour: a row, never deleted)
    const swapChev = { type: 'instance', figma: 'Chevron', swaps: ['chevron'] };
    const addsAtOpen = { ...sel, props: { chev: swapChev }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { open: true }, add: { chevron: added('16') } }] };
    const a2 = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/soft' };
    dropOwnGlyph('chevron', a2, [], defs, addsAtOpen, { open: true });
    const smallAtOpen = { ...sel, props: { chev: swapChev }, variants: [{ when: { open: true }, set: { 'chevron.with': { Size: '16' } } }] };
    const b2 = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' };
    dropOwnGlyph('chevron', b2, [], defs, smallAtOpen, { open: true });
    ok('a prop-swapped mark a code variant adds is held at that variant\'s props: its colour there no override, the base\'s colour there a row',
      a2.background === undefined && b2.background === 'Icon/strong');
    // (review of 57c051a6, 3: design variants of one `when` are not merged upstream (derive's untaken places push their
    // own entry beside a layer's): each is read, in the order expand applies them, the last saying the `with` winning)
    const twoSame = { ...sel, props: { chev: swapChev }, variants: [{ when: { size: 'small' }, set: { 'chevron.width': 16 } }, { when: { size: 'small' }, set: { 'chevron.with': { Size: '16' } } }] };
    const ts = [{ when: { size: 'small' }, set: { 'chevron.background': 'Icon/soft' } }];
    dropOwnGlyph('chevron', { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' }, ts, defs, twoSame);
    const lastWins = { ...sel, props: { chev: swapChev }, variants: [{ when: { size: 'small' }, set: { 'chevron.with': { Size: '20' } } }, { when: { size: 'small' }, set: { 'chevron.with': { Size: '16' } } }] };
    const lw = [{ when: { size: 'small' }, set: { 'chevron.background': 'Icon/soft' } }];
    dropOwnGlyph('chevron', { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', background: 'Icon/strong' }, lw, defs, lastWins);
    ok('a prop-swapped mark is held to every design variant of its variant\'s props, not the first: one saying the `with` after one that does not, and the last of two',
      !('chevron.background' in ts[0].set) && !('chevron.background' in lw[0].set) && sameWhen({ a: 1, b: 2 }, { b: 2, a: 1 }) && !sameWhen({ a: 1 }, { a: 2 }));
    // (report 2be94cd8: a design that sets its glyph's colour itself at a combination (a selected row's icon/icon to
    // Icon/strong) says that colour there as its own override, compared as one: the colour read there is kept, never
    // dropped to the icon's own because another contract placing that icon records the same colour)
    const navItem = { component: 'Nav item', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } },
      anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/house', key: 'kh', with: { Size: '20' } }, 'icon/icon': { kind: 'graphic', parent: 'icon', background: 'Icon/medium' } },
      variants: [{ when: { selected: true }, set: { 'icon/icon.background': 'Icon/strong' } }] };
    const houses = byComponentName([{ component: 'Bar', anatomy: {}, glyphs: [{ component: 'Icon/house', key: 'kh', with: { Size: '20' }, glyph: 'Icon/strong' }] }]);
    const hv = [{ when: { selected: true }, set: { 'icon.background': 'Icon/strong' } }, { when: { open: true }, set: { 'icon.background': 'Icon/strong' } }];
    dropOwnGlyph('icon', { kind: 'instance', component: 'Icon/house', key: 'kh', background: 'Icon/medium' }, hv, houses, navItem);
    ok('a prop-swapped mark where the design sets its glyph\'s colour at that combination keeps the colour read there; a combination the design does not set it at is held as before',
      hv[0].set['icon.background'] === 'Icon/strong' && hv[1].set['icon.background'] === null);
    const around = { kind: 'instance', component: 'Icon/chevron-down', key: 'kc', markWith: { Size: '20' }, background: 'Text/body' };
    dropAround('chevron', around, [], mains);
    ok('…and the colour around it is held to it there, never dropped for want of props', around.background === 'Text/body');
    ok('placedWith: the mark\'s props under the part\'s own, a variant\'s own over its mark\'s, else the base\'s', JSON.stringify(placedWith('c', { markWith: { Size: '20', A: '1' }, with: { A: '2' } })) === '{"Size":"20","A":"2"}'
      && JSON.stringify(placedWith('c', { markWith: { Size: '20' } }, { 'c.markWith': { Size: '16' } })) === '{"Size":"16"}' && JSON.stringify(placedWith('c', { with: { Size: '20' } }, { 'c.background': 'x' })) === '{"Size":"20"}' && placedWith('c', {}) === undefined); }
  ok('…kept where code sets none on it, the colour around it held to the icon\'s own (glyphKnown); never for an icon with a contract or none recorded',
    glyphKnown(read, mains) && !glyphKnown(read, byComponentName([{ ...sel, glyphs: undefined }])) && !glyphKnown({ ...read, component: 'Icon/chevron-down' }, byComponentName([sel, { component: 'Icon/chevron-down', figma: { key: 'kc' }, props: {}, variants: [], anatomy: { root: { kind: 'container' } } }])) && !glyphKnown(read, () => null));
}
{ // a colour the placed component draws its glyph in itself is no override (a library's Slot: its magenta placeholder,
  // a full-bleed rectangle, which to-code writes as the slot instance's color and the reader read back as an override)
  const slot = { component: 'Slot', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 204, height: 40 },
    background: { kind: 'graphic', parent: 'root', position: 'absolute', shape: 'rectangle', background: 'color/magenta' } } };
  const host = { component: 'Banner', props: {}, variants: [], anatomy: { root: { kind: 'container' }, slotChildren: { kind: 'instance', parent: 'root', component: 'Slot', width: 'fill' } } };
  const mains = byComponentName([slot]);
  ok('to-code writes the colour the placed component draws its glyph in on the instance', /magenta/.test(toCodeDrawn(host, {}, mains).slotChildren.decls.get('color').v));
  const read = { kind: 'instance', parent: 'root', component: 'Slot', width: 'fill', background: 'color/magenta' }, vs = [{ when: { x: true }, set: { 'slotChildren.background': 'color/magenta' } }];
  dropOwnGlyph('slotChildren', read, vs, mains);
  // covers from-code: instance-overrides
  ok('read back, that colour is the component\'s own: no override, in the base or a variant', read.background === undefined && !('slotChildren.background' in vs[0].set));
  const other = { kind: 'instance', component: 'Slot', background: 'color/blue' };
  dropOwnGlyph('slotChildren', other, [], mains);
  ok('a colour the component does not draw stays an override', other.background === 'color/blue');
  // a variant back at the component's own colour, over a base that overrides it, says so (null), else it keeps the base's;
  // and a variant that swaps the component is held to the one it swaps to (review)
  const back = { kind: 'instance', component: 'Slot', background: 'color/blue' }, bv = [{ when: { hover: true }, set: { 'slotChildren.background': 'color/magenta' } }];
  dropOwnGlyph('slotChildren', back, bv, mains);
  const warn = { component: 'Warn', props: {}, variants: [], anatomy: { root: { kind: 'container' }, g: { kind: 'graphic', parent: 'root', background: 'color/red' } } };
  const sw = { kind: 'instance', component: 'Slot' }, sv = [{ when: { error: true }, set: { 'slotChildren.component': 'Warn', 'slotChildren.background': 'color/magenta' } }, { when: { error: true, x: true }, set: { 'slotChildren.component': 'Warn', 'slotChildren.background': 'color/red' } }];
  dropOwnGlyph('slotChildren', sw, sv, byComponentName([slot, warn]));
  ok('a variant back at the component\'s own colour says null over an overriding base; a swap is held to the component it swaps to',
    back.background === 'color/blue' && bv[0].set['slotChildren.background'] === null
    && sv[0].set['slotChildren.background'] === 'color/magenta' && !('slotChildren.background' in sv[1].set));
}
// a placed instance's own styling is what the component read writes on it: a rule that reaches the instance through the
// component's root (to-code's `.toggle > … > .toggle__item`), never one of the instance's own sheet (`.toggle-item`,
// `.toggle-item:where([data-state="read only"])`), which is that component's drawing (a library's dropdown read a menu
// list's firstOnTop, a tag's pull-back gap, as overrides on every holder)
{
  const parts = selectorParts('.toggle:where([data-state="read only"]) > .a  .b, .c:is(.d, .e)~.f');
  ok('a selector list splits at the top level into selectors and their compounds, never inside brackets or quotes',
    parts.length === 2 && parts[0].compounds.join('|') === '.toggle:where([data-state="read only"])|.a|.b' && parts[1].text === '.c:is(.d, .e)~.f' && parts[1].compounds.length === 2);
  // a stand-in page: the root matches `.toggle` and its state; the instance `.toggle-item` and its part class
  const el = { matches: (q) => ['.toggle-item', '.toggle__item', '.toggle > .toggle__item', '.toggle-item:where([data-state="read only"])', '.toggle:where([data-on]) > .toggle__item'].includes(q) };
  const root = { matches: (q) => ['.toggle', '.toggle:where([data-on])'].includes(q) };
  const was = globalThis.document; globalThis.document = { querySelector: (q) => (q === 'el' ? el : q === 'root' ? root : null) };
  const by = (sel) => writtenByHolder(selectorParts(sel), 'el', 'root');
  ok('a rule reaching the instance through the component read is its override; the instance\'s own sheet\'s is not',
    by('.toggle > .toggle__item') && by('.toggle:where([data-on]) > .toggle__item') && !by('.toggle-item') && !by('.toggle-item:where([data-state="read only"])') && !by('.other > .toggle__item'));
  // (S2 F31: a value set through a placed component's hook was written by the rule that set the hook, on an element the
  // instance sits in, hooksThrough's hookFrom: that rule's reach is read from there)
  el.parentElement = { matches: (q) => q === '.toggle > .toggle__group', parentElement: null };
  ok('…and a rule that set a placed component\'s hook on an element the instance sits in is its override too', by('.toggle > .toggle__group') && !by('.group > .group__x'));
  // (a host placed in the component read, its own part the instance: the host's sheet places it, `.host > .host__tip`, its
  // overrides kept through a swap to another component, so the reading says them as the design does; the instance itself
  // is never its own holder)
  { const host = { matches: (q) => q === '.host', parentElement: root };
    const tip = { matches: (q) => ['.host > .host__tip', '.tip', '.tip > .tip'].includes(q), parentElement: host };
    const was3 = globalThis.document; globalThis.document = { querySelector: (q) => (q === 'tip' ? tip : q === 'root' ? root : null) };
    const at = (sel) => writtenByHolder(selectorParts(sel), 'tip', 'root');
    ok('a host\'s rule on its own part, a placed instance nested in the component read, is that placement\'s override; the instance\'s own sheet is not', at('.host > .host__tip') && !at('.tip') && !at('.tip > .tip'));
    globalThis.document = was3; }
  // (an instance whose host draws no box is read off the control inside it, styledAt's `[data-contract-id="card/btn"] > button`:
  // its own host is no holder, so its own sheet's `ds-btn > button` is its own; the rule of the component read, or of a
  // host around it, on that control is an override, and so is one that set its hook on its host)
  { const node = (parentElement, ...qs) => ({ parentElement, matches: (q) => qs.includes(q) });
    const top = node(null, '.page', '[data-contract-id="root"]'), card = node(top, '.card', '.page > .card', '[data-contract-id="card"]');
    const inst = node(card, 'ds-btn', '.card__btn', '.card > .card__btn', '[data-contract-id="card/btn"]'), control = node(inst, 'button', 'ds-btn > button', 'ds-btn:where([data-size="s"]) > button', '.card > .card__btn > button', '.page .card__btn > button');
    const at = '[data-contract-id="card/btn"] > button', was4 = globalThis.document; globalThis.document = { querySelector: (q) => (q === at ? control : q === '[data-contract-id="root"]' ? top : null) };
    const by2 = (sel) => writtenByHolder(selectorParts(sel), at, '[data-contract-id="root"]', '[data-contract-id="card/btn"]');
    ok('a placed instance read off the control inside it: its own host\'s rule on that control is its own sheet\'s, a holder\'s around it an override',
      !by2('ds-btn > button') && !by2('ds-btn:where([data-size="s"]) > button') && by2('.card > .card__btn > button') && by2('.page .card__btn > button') && by2('.card > .card__btn'));
    globalThis.document = was4; }
  // (a component nested in an instance of itself: its own sheet's rule matches the outer one too, and is its own still,
  // on its control as on its root; the outer one's rule on its own part, which the outer is not, is the override)
  { const node = (parentElement, ...qs) => ({ parentElement, matches: (q) => qs.includes(q) });
    const top = node(null, '.page', '[data-contract-id="root"]'), outer = node(top, '.menu'), inner = node(outer, '.menu', '.menu__sub', '.menu .menu', '.menu .menu:where([data-open])', '.menu > .menu__sub', '.page .menu');
    const deep = node(inner, '.menu', '.menu__sub', '.menu .menu', '.menu > .menu__sub'), control = node(inner, 'button', '.menu > button', '.menu > label ~ button', '.menu > .menu__sub > button', '.page .menu > button');
    const was5 = globalThis.document; globalThis.document = { querySelector: (q) => ({ inner, deep, '[data-contract-id="menu"] > button': control, root: top })[q] || null };
    inner.matches = ((m) => (q) => q === '[data-contract-id="menu"]' || m(q))(inner.matches);
    const on = (el, sel) => writtenByHolder(selectorParts(sel), el, 'root', el, '.menu__sub'), ctl = (sel) => writtenByHolder(selectorParts(sel), '[data-contract-id="menu"] > button', 'root', '[data-contract-id="menu"]', '.menu__sub');
    ok('a component nested in an instance of itself: its own sheet\'s rule, which both match, is no override; the outer one\'s on its part is',
      !ctl('.menu > button') && !ctl('.menu > label ~ button') && ctl('.menu > .menu__sub > button') && ctl('.page .menu > button')
      && !on('inner', '.menu .menu') && !on('inner', '.menu .menu:where([data-open])') && on('inner', '.menu > .menu__sub') && on('inner', '.page .menu')
      && !on('deep', '.menu .menu') && on('deep', '.menu > .menu__sub'));
    globalThis.document = was5; }
  globalThis.document = was;
  // (a colour keyed to the mark it colours, to-code's rule of a swapped drawing's own colour, is that drawing's: one on
  // the part's own rule, or keyed to another mark, is this component's)
  { const { markOwn } = await import('./from-code.mjs');
    const mark = { getAttribute: (k) => (k === 'data-icon' ? 'Slot' : null), matches: (q) => ['.b > .b__slot', '.b > .b__slot[data-icon="Slot"]'].includes(q) };
    const plain = { getAttribute: () => null, matches: always(true) };
    const was2 = globalThis.document; globalThis.document = { querySelector: (q) => (q === 'mark' ? mark : q === 'plain' ? plain : null) };
    const own = (sel, at = 'mark') => markOwn(selectorParts(sel), at);
    ok('a colour keyed to the mark it colours (data-icon, its own component) is that drawing\'s; on the part\'s rule, another mark\'s or an element no mark, it is not',
      own('.b > .b__slot[data-icon="Slot"]') && !own('.b > .b__slot') && !own('.b > .b__slot[data-icon="Other"]') && !own('[data-icon="Slot"] > .x[data-icon="Slot"]') && !own('.b > .b__slot[data-icon="Slot"]', 'plain'));
    globalThis.document = was2; }
  // (a render whose glyph colour only the mark's own rule sets reads no override there, from the code alone; one the
  // component's own rule sets, or none sets, is left to iconHere)
  { const { markOwnOnly } = await import('./from-code.mjs');
    ok('a placed icon coloured only by the rule keyed to its mark reads its drawing\'s own colour, no override; the component\'s own rule, or no rule, is not that',
      markOwnOnly(false, { color: true, fill: false }) && markOwnOnly(false, { color: false, fill: true }) && !markOwnOnly(true, { color: true, fill: false }) && !markOwnOnly(false, { color: false, fill: false }) && !markOwnOnly(false, null)); }
  ok('every field a placed instance\'s styling is read into names the CSS it is read from', ['background', 'layout', 'radius', 'border', 'shadow', 'overflow'].every((f) => INSTANCE_CSS[f] && INSTANCE_CSS[f].length));
  // a padding that differs between start and end is written logically (to-code), so whose rule wrote it is asked of those too
  ok('a placed instance\'s layout names the logical padding to-code writes, block, inline and each start and end', ['padding-block', 'padding-inline', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end'].every((p) => INSTANCE_CSS.layout.includes(p)));
  // (its opacity too: one this component writes on it is read, one the placed component's own sheet gives it is not)
  ok('a placed instance\'s opacity is read from its opacity, asked whose rule wrote it like the rest', JSON.stringify(INSTANCE_CSS.opacity) === '["opacity"]');
  // (and its outline: css.mjs draws an outside or centred stroke as one, so this component's outline on it is its stroke;
  // one through the ring knob is to-code's focus ring, never a stroke)
  const { ringKnobbed, outlineIsRing } = await import('./from-code.mjs');
  ok('a placed instance\'s outline is read as its own stroke where this component writes it, never through the ring knob',
    INSTANCE_CSS.ownOutline.includes('outline') && ringKnobbed('var(--ds-ring, 2px solid var(--focus))') && ringKnobbed('var( --ring ,2px)') && !ringKnobbed('1px solid var(--transparent)') && !ringKnobbed('1px solid var(--ring-colour)') && !ringKnobbed(null));
  ok('…the ring knob being the toolkit\'s own name, read on its own page alone; a project\'s outline is a ring by its focused render, whatever its custom property',
    outlineIsRing(true, false, ['var(--ds-ring, 2px solid blue)']) && !outlineIsRing(true, true, ['2px solid blue'])
    && outlineIsRing(false, true, ['var(--focus-outline, 2px solid blue)']) && !outlineIsRing(false, false, ['var(--ds-ring, 2px solid blue)']));
}
// whose rule a declaration won from, where the selector cannot say: `.card .card` matches a Card inside a Card and may be
// a holder's or Card's own, whatever its states are written as; the sheet its rule stands in says it. The generated page
// is one sheet, so by the place in it the rule starts at
{ const { sheetOwner, sheetsOf, holderOf } = await import('./from-code.mjs'), { authoredRule } = await import('../parity/external.mjs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), fs = await import('node:fs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a rule\'s sheet in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await tab.send('DOM.enable'); await tab.send('CSS.enable');
      const card = '/* one banner */\n@layer components {\n  .card { opacity: 1; }\n  .card .card { overflow: clip; }\n  .card .card.is-open { opacity: 0.9; }\n  [data-card] [data-card][data-open] { box-shadow: 0 0 1px red; }\n}\n';
      const deck = '/* one banner */\n@layer components {\n  .deck > .card { gap: 3px; }\n  .card .card { border-top-width: 2px; }\n  .card > .card__sub { padding-top: 5px; }\n  @media all { .card .card.is-open,\n  .none { padding-left: 4px; } }\n}\n';
      const css = `:root { --z: 1px }\n${card}${deck}.card .card { padding-right: 6px; }\n`, owner = sheetOwner(css, { card, deck });
      const div = (id, cls, inner = '', more = '') => `<div data-contract-id="${id}" class="${cls}" ${more}>${inner}</div>`;
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css}</style>${div('root', 'deck', div('outer', 'card', div('in', 'card card__sub is-open', '', 'data-card data-open'), 'data-card'))}` });
      const at = '[data-contract-id="in"]', whose = async (prop, o = owner, hook = null, more = {}) => holderOf(tab, call, await authoredRule(tab, at, prop), at, at, { slug: 'card', owner: o, hook, holders: ['deck'], ...more });
      const got = {}; for (const p of ['overflow', 'opacity', 'box-shadow', 'border-top-width', 'padding-left', 'padding-right']) got[p] = await whose(p);
      ok('a rule a placed component and its holder both match is the component\'s own where it stands in its sheet, a class or attribute state on it or not, and the holder\'s where it stands in another\'s',
        got.overflow === false && got.opacity === false && got['box-shadow'] === false && got['border-top-width'] === true && got['padding-left'] === true, JSON.stringify(got));
      ok('…and where no component\'s sheet holds it, or the sheets are not known, whose it is is untold, never one of them',
        got['padding-right'] === null && await whose('border-top-width', null) === null && await whose('overflow', null) === null, JSON.stringify(got));
      ok('…and one naming the part the holder places it as is the holder\'s, its sheet asked or not', await whose('padding-top', null, '.card > .card__sub') === true && await whose('padding-top') === true);
      // the sheet is asked before the selector: a holder's rule that names no holder, the component's own under another's
      // word, a sheet that holds nothing here; and a component in itself, one sheet for both, only as its selector proves
      { const own2 = '/* b */\n.deck .card { gap: 1px; }\n.card { opacity: 1; }\n.card > .card__sub { padding-top: 5px; }\n.card__sub { padding-left: 5px; }\n.card .card { overflow: clip; }\n.card.is-open { box-shadow: 0 0 1px red; }\n';
        const deck2 = '/* b */\n.deck__card { border-top-width: 2px; }\n.deck { & > .card { padding-bottom: 3px; } }\n', third = '/* b */\n.card.deck__card { padding-right: 3px; }\n', base = 'div { margin-top: 1px; }\n';
        const css2 = `${base}${own2}${deck2}${third}`, know = sheetOwner(css2, { '': base, card: own2, deck: deck2, third });
        const page = (mid) => navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css2}</style>${div('root', 'deck', mid(div('in', 'card card__sub deck__card is-open')))}` });
        await page((x) => x); const a = {}; for (const p of ['border-top-width', 'padding-bottom', 'gap', 'padding-right', 'margin-top', 'display']) a[p] = await whose(p, know);
        ok('a known sheet alone says whose a rule is: the holder\'s with no holder named or nested, the component\'s own under a holder\'s word, no component\'s for the page\'s text and the browser\'s, untold for a sheet that holds nothing here',
          a['border-top-width'] === true && a['padding-bottom'] === true && a.gap === false && a['padding-right'] === null && a['margin-top'] === false && a.display === false, JSON.stringify(a));
        await page((x) => div('outer', 'card', x)); const nest = { holders: ['deck', 'card'], outer: ['[data-contract-id="outer"]'] }, n = {}; for (const p of ['opacity', 'padding-top', 'padding-left', 'overflow', 'box-shadow']) n[p] = await whose(p, know, '.card > .card__sub', nest);
        ok('a component placed in itself, one sheet for both: its own rule on any of it, the outer\'s naming the part it places, and what the selector does not prove untold',
          n.opacity === false && n['padding-top'] === true && n['padding-left'] === true && n.overflow === null && n['box-shadow'] === null, JSON.stringify(n)); }
      // (a rule names the instance by its last compound: the part it is placed as, named before that, is what holds it)
      { const own3 = '.card__sub > .card { gap: 1px; }\n.card > .card__sub { padding-top: 5px; }\n.card { opacity: 1; }\n', know = sheetOwner(own3, { card: own3 });
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${own3}</style>${div('root', 'deck', div('outer', 'card', div('sub', 'card card__sub', div('in', 'card card__sub'))))}` });
        const nest = { holders: ['deck', 'card'], outer: ['[data-contract-id="outer"]', '[data-contract-id="sub"]'] }, n = {}; for (const p of ['gap', 'padding-top', 'opacity']) n[p] = await whose(p, know, '.card > .card__sub', nest);
        ok('a rule whose last compound is the component\'s own class is never the outer\'s for the part named before it; one ending in that part is', n.gap === null && n['padding-top'] === true && n.opacity === false, JSON.stringify(n)); }
      // a real generated page: every component rule on a placed part is found in the sheet of the component that wrote it
      const { siteFiles, drawnAll } = await import('./site.mjs');
      const btn = { component: 'Btn', folder: 'btn', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' }, opacity: 0.5 }, label: { kind: 'text', parent: 'root', content: 'Go', order: 0 } } };
      const page = { component: 'Page', folder: 'page', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, go: { kind: 'instance', parent: 'root', component: 'Btn', order: 0, opacity: 0.9 } } };
      const lib = { Btn: btn, Page: page }, files = siteFiles(lib, {}), sheets = sheetsOf(files['all.css'], drawnAll(lib, {})), real = sheetOwner(files['all.css'], sheets);
      const { serveSite } = await import('./served.mjs'), site = await serveSite(files);
      try {
        await navigate(tab, site.url);
        await tab.send('Runtime.evaluate', { awaitPromise: true, expression: `new Promise((d) => { const t = () => (window.ready ? d() : setTimeout(t, 10)); t(); }).then(() => { const r = window.R.page({}), at = document.getElementById('stage'); if (typeof r === 'string') at.innerHTML = r; else at.append(r); })` });
        const { nodeId: doc } = (await tab.send('DOM.getDocument', { depth: 0 })).root, { nodeId } = await tab.send('DOM.querySelector', { nodeId: doc, selector: 'ds-btn' });
        const rules = nodeId ? (await tab.send('CSS.getMatchedStylesForNode', { nodeId })).matchedCSSRules.map((x) => x.rule).filter((r) => r.origin === 'regular') : [];
        const ids = new Set(rules.map((r) => r.styleSheetId)), owners = rules.map((r) => { const s = r.selectorList.selectors[0].range; return `${r.selectorList.text} ${real({ selector: r.selectorList.text, at: s && [s.startLine, s.startColumn] })}`; });
        ok('the generated page serves every component\'s rules in one sheet, and each rule is found in its component\'s by its place there',
          ids.size === 1 && owners.some((x) => x.endsWith(' btn')) && owners.some((x) => x.endsWith(' page')) && owners.every((x) => !/ds-page.* btn$/.test(x) && !/ null$/.test(x)) && owners.includes('*, ::before, ::after '), JSON.stringify([ids.size, owners]));
      } finally { await site.close(); }
    } finally { await browser.close(); }
  }
}
// a field asked by several properties: one that cannot be told is unknown only where no other settles the field
{ const { anyWrites } = await import('./from-code.mjs'), ask = (writes, why) => async (say) => { if (why) say(why); return writes; };
  const run = async (...asks) => { const said = []; return JSON.stringify([await anyWrites(asks, (w) => said.push(w)), said]); };
  const got = [await run(ask(false, 'a'), ask(true)), await run(ask(true), ask(false, 'a')), await run(ask(false, 'a'), ask(false), ask(false, 'b')), await run(ask(false), ask(false))].join(' ');
  ok('anyWrites: a property nobody can tell is said only where no later one settles the field', got === '[true,[]] [true,[]] [false,["a","b"]] [false,[]]', got); }
// a second leg whose first reading was refused is refused for that, a finding about its component; one with none taken is
// a wrong call
{ const { noFirstReading } = await import('./from-code.mjs');
  const refused = noFirstReading('badge', { self: { badge: { hash: 'x', failed: 'badge: text the faces do not draw, said at a length its entry cuts before the ki', refused: 'fonts' } } }), broke = noFirstReading('badge', { self: { badge: { failed: 'Error: no browser' } } }), none = noFirstReading('badge', {});
  ok('no first reading: a refusal of its own kind where the first was refused, said with why; a usage error where it broke or was never taken',
    refused.refusal === true && refused.kind === 'first-refused' && !refused.usage && /do not draw/.test(refused.message) && broke.usage === true && !broke.refusal && none.usage === true && !none.refusal, refused.message);
}
// a part placed in a parent whose stroke is a border (inside, in the layout): the sheet writes its insets from inside that
// border (CSS 2.2 §10.1) less the border, so read back each far edge as the inset and the border, Figma's from the outer
// edge; a border no whole px, which Chrome snaps, or no number: the edge as measured (report 90c0015b)
{
  const { farEdge, statedCentre } = await import('./from-code.mjs');
  const sides = { color: 'x', width: [1, 2, 3, 1], sides: { top: 1, end: 2, bottom: 3, start: 1 }, inLayout: true };
  // covers from-code: constraint-stretch
  ok('a far inset written inside a parent\'s border reads as the inset and that side\'s border; in a parent drawing none, the inset',
    farEdge(-2, sides, 'end') === 0 && farEdge(-3, sides, 'bottom') === 0 && farEdge(-1, { color: 'x', width: 1, inLayout: true }, 'end') === 0
    && farEdge(4, { color: 'x', width: 1 }, 'end') === 4 && farEdge(4, null, 'bottom') === 4
    && farEdge(0, { color: 'x', width: 1.5, inLayout: true }, 'end') === null && farEdge(null, sides, 'end') === null);
  ok('a part centred between uneven borders reads as centred, as written and as Chrome serializes it',
    statedCentre({ 'inset-inline-start': 'calc(round(50% + 0.09375rem, 1px) + 0.1875rem)', translate: '-50% 0' }, 'horizontal')
    && statedCentre({ 'inset-inline-start': 'calc(0.1875rem + round(50% + 0.09375rem, 1px))', translate: '-50% 0' }, 'horizontal')
    && statedCentre({ 'inset-inline-start': 'round(50% + 0.09375rem, 1px)', translate: '-50% 0' }, 'horizontal')
    && !statedCentre({ 'inset-inline-start': 'round(50% + 10%, 1px)', translate: '-50% 0' }, 'horizontal'));
  // in Chrome: the parts css.mjs writes, in a parent of uneven borders drawn at the design's width and at another, stand
  // where Figma puts them, measured from the outer edge (a centred part off the outer box's rounded middle), and read back
  const { declarations, borderBox } = await import('./css.mjs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!(await import('node:fs')).existsSync(findChrome())) ok('Chrome is here to place parts in a bordered parent (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const P = { kind: 'container', width: 81, height: 40, border: sides };
    const parts = { head: { kind: 'container', height: 8, position: 'absolute', absolute: { x: 0, y: 0, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } },
      foot: { kind: 'container', height: 8, position: 'absolute', absolute: { x: 0, y: 32, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'max' } },
      dot: { kind: 'graphic', width: 10, height: 10, position: 'absolute', absolute: { x: 40, y: 15, end: 31, bottom: 15 }, constraints: { horizontal: 'center', vertical: 'center' } } };
    const names = { token: (t) => `var(--${t})`, textStyle: () => [] };
    const style = (d) => d.map(([p, v]) => `${p}:${v}`).join(';');
    const html = [81, 100].map((w) => `<div id="p${w}" style="position:relative;box-sizing:border-box;width:${w}px;height:40px;border-style:solid;border-width:1px 2px 3px 1px">${Object.entries(parts).map(([id, e]) => `<div id="${id}${w}" style="${style(declarations(e, { box: { width: 81, height: 40, border: borderBox(P) } }, names).decls)}"></div>`).join('')}</div>`).join('');
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://border.test/', { html: `<!doctype html><body style="margin:0">${html}` });
      const got = await call(tab, () => Object.fromEntries([81, 100].flatMap((w) => ['head', 'foot', 'dot'].map((id) => { const p = document.getElementById(`p${w}`).getBoundingClientRect(), r = document.getElementById(`${id}${w}`).getBoundingClientRect(), s = document.getElementById(`${id}${w}`).style;
        return [`${id}${w}`, { x: r.left - p.left, y: r.top - p.top, end: p.right - r.right, bottom: p.bottom - r.bottom, near: s.getPropertyValue('inset-inline-start'), translate: s.translate }]; }))));
      // (Figma moves a centred part keeping its centre off the frame's half rounded: its centre 4 past the half at 81, 40 + 5 - round(40.5); at 100, round(50) + 4 - 5 = 49)
      ok('in Chrome, parts written in a parent of uneven borders stand where Figma puts them from its outer edge, at the design\'s width and another',
        [81, 100].every((w) => got[`head${w}`].x === 0 && got[`head${w}`].y === 0 && got[`head${w}`].end === 0 && got[`foot${w}`].bottom === 0 && got[`foot${w}`].x === 0)
        && got.dot81.x === 40 && got.dot100.x === 49 && got.dot81.y === 15 && got.dot100.y === 15
        && statedCentre({ 'inset-inline-start': got.dot100.near, translate: got.dot100.translate }, 'horizontal'), JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// right to left (report 511854bd): the insets are logical, so the parent's start and end borders are written logically too
// (css.mjs, border-inline-start and -end) and each inset takes off the border on its own side, whichever that is; left to
// right the sheet's borders compute as before, so markup written by hand under it is drawn the same. A gradient stroke the
// sheet says unread draws no border, so nothing is taken off (report 6bf3810f). Read back by the box's direction: borderSides
{
  const { borderSides, farEdge } = await import('./from-code.mjs');
  const { declarations, borderBox } = await import('./css.mjs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  ok('a border read right to left takes the right as its start and the left as its end; left to right as they are; one width where all four are one',
    JSON.stringify(borderSides([1, 2, 3, 4], true)) === JSON.stringify({ width: [1, 4, 3, 2], sides: { top: 1, end: 4, bottom: 3, start: 2 } })
    && JSON.stringify(borderSides([1, 2, 3, 4])) === JSON.stringify({ width: [1, 2, 3, 4], sides: { top: 1, end: 2, bottom: 3, start: 4 } })
    && JSON.stringify(borderSides([2, 2, 2, 2], true)) === JSON.stringify({ width: 2 })
    && farEdge(-1, { inLayout: true, ...borderSides([0, 1, 0, 3], true) }, 'end') === 2);
  // (the walk runs in the page, so borderSides goes in as source, as paddingOf does; and the width tokens ask each side
  // by the box's direction: right to left, Figma's end is the left)
  const src = sourceOf('from-code.mjs');
  ok('the page\'s walk is handed borderSides and reads a border with it; each width\'s token is asked of its side by direction',
    src.includes('[paddingOf, borderSides] = new Function(`return ${paddingSrc}`)()') && src.includes('`[${paddingOf.toString()}, ${borderSides.toString()}]`')
    && /e\.border = \{ color, \.\.\.borderSides\(bw, s\.direction === 'rtl'\)/.test(src) && src.includes("(boxRtl ? ['top', 'left', 'bottom', 'right'] : ['top', 'right', 'bottom', 'left'])[i]")
    && /if \(s\.direction === 'rtl'\) e\.rtl = true;/.test(src));
  const { INLINE_SIGNS } = await import('./rules.mjs');
  if (!(await import('node:fs')).existsSync(findChrome())) ok('Chrome is here to place parts in a right-to-left bordered parent (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const names = { token: (t) => `var(--${t})`, textStyle: () => [] };
    const style = (d) => d.map(([p, v]) => `${p}:${v}`).join(';');
    const grad = { type: 'GRADIENT_LINEAR', angle: 90, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: 'rgb(255 0 0)' }, { position: 1, color: 'rgb(0 0 255)' }] };
    // Figma's start 1, end 4: a parent and a rounded one whose gradient stroke the sheet does not draw
    const parents = { uneven: { kind: 'container', width: 81, height: 40, border: { color: 'rgb(0 0 0)', width: [1, 4, 3, 1], sides: { top: 1, end: 4, bottom: 3, start: 1 }, inLayout: true } },
      graded: { kind: 'container', width: 81, height: 40, radius: 4, border: { color: grad, width: 2, inLayout: true } } };
    const parts = { head: { kind: 'container', height: 8, position: 'absolute', absolute: { x: 0, y: 0, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } },
      pin: { kind: 'container', width: 10, height: 8, position: 'absolute', absolute: { x: 5, y: 10 }, constraints: { horizontal: 'min', vertical: 'min' } },
      tail: { kind: 'container', width: 10, height: 8, position: 'absolute', absolute: { x: 60, y: 20, end: 11 }, constraints: { horizontal: 'max', vertical: 'min' } },
      dot: { kind: 'graphic', width: 10, height: 10, position: 'absolute', absolute: { x: 40, y: 15, end: 31, bottom: 15 }, constraints: { horizontal: 'center', vertical: 'center' } } };
    const box = (P, dir, key) => `<div id="${key}" dir="${dir}" style="position:relative;box-sizing:border-box;width:81px;height:40px;${style(declarations(P, { anchors: true, holds: true }, names).decls)}">${Object.entries(parts).map(([id, e]) => `<div id="${key}-${id}" style="${style(declarations(e, { box: { width: 81, height: 40, border: borderBox(P) } }, names).decls)}"></div>`).join('')}</div>`;
    const html = [['uneven', 'rtl'], ['uneven', 'ltr'], ['graded', 'rtl'], ['graded', 'ltr']].map(([k, d]) => box(parents[k], d, `${k}-${d}`)).join('')
      // (markup written by hand: its own border-left and border-right, left to right, as the sheet's computed before)
      + `<div id="hand" style="box-sizing:border-box;width:81px;border-style:solid;border-width:1px 4px 3px 1px"></div>`;
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      // (the inline axis's sign, as the component's sheet sets it where it centres a layer across: to-code sheetOf)
      await navigate(tab, 'http://border-rtl.test/', { html: `<!doctype html><style>${INLINE_SIGNS}</style><body style="margin:0">${html}` });
      const got = await call(tab, () => Object.fromEntries([...document.querySelectorAll('[id]')].filter((n) => n.id.split('-').length === 3).map((n) => { const p = n.parentElement.getBoundingClientRect(), r = n.getBoundingClientRect(), rtl = n.parentElement.dir === 'rtl';
        // (Figma's x from the start edge, its end from the end edge: right to left, mirrored)
        return [n.id, { x: rtl ? p.right - r.right : r.left - p.left, end: rtl ? r.left - p.left : p.right - r.right, y: r.top - p.top }]; }).concat(['uneven-ltr', 'hand'].map((id) => { const s = getComputedStyle(document.getElementById(id)); return [id, [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].join(' ')]; }))));
      const at = (k, x, end) => got[k].x === x && (end == null || got[k].end === end);
      // (the dot's centre 4 past the frame's rounded middle, 40 + 5 - round(40.5), from the start edge either way: right to
      // left its shift back follows the direction's sign the base sets, report a2920d15)
      ok('in Chrome, right to left, parts in a parent of uneven start and end borders stand where Figma puts them from the start and end edges: each inset takes off its own side\'s border',
        ['rtl', 'ltr'].every((d) => at(`uneven-${d}-head`, 0, 0) && at(`uneven-${d}-pin`, 5) && got[`uneven-${d}-tail`].end === 11 && at(`uneven-${d}-dot`, 40, 31)), JSON.stringify(got));
      ok('…left to right, the sheet\'s border computes as markup written with border-left and border-right does', got['uneven-ltr'] === got.hand && got.hand === '1px 4px 3px 1px', JSON.stringify([got['uneven-ltr'], got.hand]));
      ok('…and in a parent whose gradient stroke the sheet does not draw (round corners), nothing is taken off: its parts stand at Figma\'s places',
        ['rtl', 'ltr'].every((d) => at(`graded-${d}-head`, 0, 0) && at(`graded-${d}-pin`, 5) && got[`graded-${d}-tail`].end === 11 && at(`graded-${d}-dot`, 40, 31)), JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
{ // a part code centres reads back both edges as measured, as derive.cjs writes a centred part's: (x - end) / 2 its centre's offset
  const { centredEdges } = await import('./from-code.mjs');
  const at = centredEdges({ x: 8.3, y: 9.75 }, { horizontal: 'center', vertical: 'center' }, { x: 8.3, y: 9.75, end: 7.7, bottom: 10.25 });
  // (a text laid out at Figma's whole px says both edges: one kept from another measure would put it off the middle)
  assert.deepEqual(centredEdges({ x: 165.59, y: 3 }, { horizontal: 'center', vertical: 'min' }, { x: 165.5, y: 4, end: 165.5, bottom: 8 }), { x: 165.5, y: 3, end: 165.5 });
  const pinnedEnd = centredEdges({ x: 2, y: 0, end: 4 }, { horizontal: 'center', vertical: 'min' }, { x: 2, y: 0, end: 6, bottom: 3 });
  // covers from-code: constraint-center
  ok('a centred part keeps its far edges as measured; a far edge the CSS says stays; a part pinned to an edge gains none', at.end === 7.7 && at.bottom === 10.25 && pinnedEnd.end === 4 && pinnedEnd.bottom === undefined);
  // and a part scaled with its parent, whose far edges derive.cjs writes where that parent states no number: as measured,
  // never followed from a size (a ripple 56 wide at 18.66 in a 56 state layer, its end -18.66)
  const scaled = centredEdges({ x: 18.66, y: -36 }, { horizontal: 'scale', vertical: 'scale' }, { x: 18.66, y: -36, end: -18.66, bottom: -36 });
  // covers from-code: constraint-scale
  ok('a scaled part keeps its far edges as measured', scaled.end === -18.66 && scaled.bottom === -36, scaled);
  // 2026-12-24: its point and size are shares of the parent as the page draws it (55.34), so its far edge is that page's too:
  // one off the page laid out at Figma's whole px (56) made its parent 0.22 narrower than drawn, and every number of it off
  const drawnEdge = centredEdges({ x: 18.44, y: -36 }, { horizontal: 'scale', vertical: 'center' }, { x: 18.66, y: -36, end: -18.66, bottom: -36, drawn: { x: 18.44, y: -36, end: -18.44, bottom: -36 } });
  ok('a scaled part takes its far edge off the page its point and size are read from', drawnEdge.end === -18.44 && drawnEdge.x === 18.44 && drawnEdge.bottom === -36, JSON.stringify(drawnEdge));
}
// the reading reads every combination of five props or more the design draws, as the round trip compares them all: a library's
// square extra-small icon button needs five props off default, and was only predicted from the layers, wrongly
{ const { combinationsToRead } = await import('./from-code.mjs');
  const keys = ['a', 'b', 'c', 'd', 'e', 'f'], vals = () => [true];
  const all = combinationsToRead(keys, vals, () => true), none = combinationsToRead(keys, vals, () => false), code = combinationsToRead(keys, vals);
  const sizes = (l) => l.map((x) => x.length).sort().join();
  ok('after the pairs and triples: every four-prop combination, and every larger one the design draws; a reading only in code stops at four',
    sizes(all) === [...Array(15).fill(4), ...Array(6).fill(5), 6].join() && sizes(none) === Array(15).fill(4).join() && sizes(code) === sizes(none)
    && combinationsToRead(keys, vals, (l) => !l.some(([k]) => k === 'f')).filter((x) => x.length > 4).map((x) => x.map(([k]) => k).join('')).join() === 'abcde'); }
// every combination of five props or more the design draws is read, none predicted: the round trip counts a predicted
// one as not the same (eval.mjs isSame), and one whose props build no layer together was still a guess (a library's
// checkbox left 1,360 unread)
{ const { readCombinations } = await import('./from-code.mjs');
  const L = (s) => s.split('').map((k) => [k, true]);
  const seen = [];
  const got = await readCombinations([L('cdefg'), L('abdef'), L('abde'), L('abcde')], async (l) => ({ got: l }), (l) => { seen.push(l.map(([x]) => x).join('')); });
  ok('every combination is read, fewest props first, whether or not three of its props build a layer; none is left unread',
    seen.join() === 'abde,cdefg,abdef,abcde' && got.read === 4 && got.skipped === undefined); }
// reads on several tabs at once (S0b F5b): each read's effects on the run are kept apart and taken in the items' order,
// so the notes, ties and assists a run holds are what reading them one by one left, whichever read ended first
{ const { readInOrder, readCombinations, scratchOf, assistsOf: assists } = await import('./from-code.mjs');
  const run = () => ({ L: null, notes: [], ties: [], A: assists(), declared: new Set(), layered: new Set(), ownIcon: new Set(), a11y: new Map(), undrawn: new Set(), remPx: null });
  // what a read does: a note it says once (guarded by includes), one it says every time, a tie, an assist, a declared, a tree for its combination
  const effects = (C, i) => {
    const once = `shared ${i % 2}`;
    if (!C.notes.includes(once)) C.notes.push(once);
    C.notes.push(`own ${i}`); C.ties.push({ at: `t${i}`, token: 'x', tie: 'y' });
    C.A.add('rule', `anatomy.p${i % 3}`); C.declared.add(`d${i % 2}`);
    const at = `args${i % 4}`; if (!C.a11y.has(at)) C.a11y.set(at, { i });
    C.undrawn.add(`slot${i % 2}`);
  };
  { const { sayUntold } = await import('./from-code.mjs'), whole = { ...run(), untold: new Set() }, C = scratchOf(whole, null);
    sayUntold(C, 'a: untold'); sayUntold(C, 'a: untold'); C.merge(); const D = scratchOf(whole, null); sayUntold(D, 'a: untold'); D.merge();
    ok('what a read could not tell is a note and carried by the run, once however many reads say it', whole.notes.join() === 'a: untold' && [...whole.untold].join() === 'a: untold', whole.notes.join()); }
  const items = [...Array(9).keys()], serial = run();
  for (const i of items) effects(serial, i);
  const wide = run(), applied = [];
  // (the first reads end last)
  await readInOrder(items, [1, 2, 3], async (i) => { const C = scratchOf(wide, null); await new Promise((r) => setTimeout(r, (9 - i) * 3)); effects(C, i); return { got: i, merge: C.merge }; }, (got) => applied.push(got));
  const same = (k) => JSON.stringify(wide[k]) === JSON.stringify(serial[k]);
  ok('reads taken in order whichever ends first: applied in the items\' order, and the notes (each once where it guarded itself), ties, assists, declared and a11y are a serial read\'s',
    applied.join() === items.join() && same('notes') && same('ties') && JSON.stringify(wide.A.out()) === JSON.stringify(serial.A.out()) && [...wide.declared].join() === [...serial.declared].join() && JSON.stringify([...wide.a11y]) === JSON.stringify([...serial.a11y]) && [...wide.undrawn].join() === [...serial.undrawn].join());
  // a failure stops the rest being started, and is thrown after every item before it was taken
  const took = []; let started = 0;
  const failed = await readInOrder(items, [1, 2], async (i) => { started++; await new Promise((r) => setTimeout(r, i === 2 ? 20 : 1)); if (i === 4) throw new Error('read 4'); return { got: i }; }, (got) => took.push(got)).then(() => null, (e) => e.message);
  ok('a read that fails is thrown once those under way end, every one before it taken and none after, the rest not started', failed === 'read 4' && took.join() === '0,1,2,3' && started < items.length);
  // an apply that throws at 3 while later reads are done: those before it were applied, none after, its error thrown
  const got2 = []; const thrown = await readInOrder(items, [1, 2, 3], async (i) => ({ got: i }), (got) => { if (got === 3) throw new Error('apply 3'); got2.push(got); }).then(() => null, (e) => e.message);
  ok('an apply that throws is thrown with every item before it applied and none after', thrown === 'apply 3' && got2.join() === '0,1,2');
  // item i on lane i % lanes, whichever lane is free
  const onLane = {}; await readInOrder(items, ['a', 'b', 'c'], async (i, lane) => { await new Promise((r) => setTimeout(r, (9 - i) * 2)); (onLane[lane] = onLane[lane] || []).push(i); return { got: i }; }, () => {});
  ok('each item is read on its own lane, i % lanes, so a tab\'s history repeats', ['a', 'b', 'c'].map((l) => (onLane[l] || []).join()).join(';') === '0,3,6;1,4,7;2,5,8');
  // a slot an earlier read of the wave found undrawn is one a serial read does not wait for: the later read, begun without it, is read again
  const run2 = run(), tab = [], again = []; const slotted = [];
  await readInOrder([0, 1, 2], [1, 2, 3], async (i) => {
    const C = scratchOf(run2, null); await new Promise((r) => setTimeout(r, (3 - i) * 5));
    const waited = !C.undrawn.has('s'); tab.push(`${i}${waited ? 'w' : 's'}`);
    if (i === 0) C.undrawn.add('s');
    return { got: `${i}${waited ? 'w' : 's'}`, merge: C.merge, stale: C.stale };
  }, (got) => slotted.push(got));
  ok('a read begun without a slot an earlier read of the wave found undrawn is read again, and equals the serial read (waits only for the first)',
    slotted.join() === '0w,1s,2s' && tab.length === 5);
  // the same through readCombinations on several lanes
  const sc = []; await readCombinations([[1, 2, 3], [1], [1, 2], [2]], async (l, lane) => ({ got: l.length }), (l, got) => sc.push(`${l.length}:${got}`), [1, 2]);
  ok('readCombinations on several lanes applies fewest props first, each with its own read', sc.join() === '1:1,1:1,2:2,3:3'); }
{ // an instance the design keeps whole, its glyph's place and constraints unstated as derive keeps none inside an instance
  // (a library's Status notification in a slider's error state), is kept whole by the reading: the reading's cut drops that
  // glyph as its component's, so it is one that cut drops something from; one the design keeps a different glyph in is not
  const { wholeHosts } = createRequire(import.meta.url)('./derive.cjs');
  const { wholeHosts: viaRoundTrip } = await import('./placed-parts.mjs');
  const mains = byComponentName([{ component: 'Status', figma: { key: 'k' }, props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 },
    fill: { kind: 'graphic', parent: 'root', width: 8, height: 10, absolute: { x: 4, y: 3 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/w' } }, variants: [] }]);
  const design = (bg) => ({ props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Status', key: 'k', width: 16, height: 16 },
    'i/fill': { kind: 'graphic', parent: 'i', width: 8, height: 10, background: bg } }, variants: [] });
  ok('an instance whose kept glyph is its component\'s but for place and constraints is kept whole; one with a glyph of its own is not',
    wholeHosts(design('C/w'), mains).has('i') && !wholeHosts(design('C/x'), mains).has('i') && !wholeHosts(null, mains).size);
  ok('roundTrip fills by the same instances kept whole as the reading keeps (one source)', viaRoundTrip(design('C/w'), mains).has('i'));
}
{ // the layers a design states a colour for: a background in its base or a variant's add, or a variant's set of one
  const { colouredIn } = await import('./from-code.mjs');
  const c = colouredIn({ anatomy: { a: { background: 'C/1' }, b: {} }, variants: [{ when: {}, add: { c: { background: 'C/2' } }, set: { 'd.background': 'C/3', 'e.background': null, 'b.radius': 4 } }] });
  ok('a design\'s coloured layers: base, add and set, never a set to none', [...c].sort().join() === 'a,c,d' && !colouredIn(null).size);
}
// the reading's set of parts whose background lays a layer over the colour (`layered`) is one name in the reading: a
// second declared later in the same scope (the five-prop pruning's combination keys) threw before its line wherever a
// render lost a layer (a library's horizontal card and mobile gallery, log14) and was asked in place of the first
{
  // a placed component drawing no stroke where its component's root has one reads back as the stroke cleared, `none`
  // (rules.mjs CLEARED, as to-code writes it); one whose component draws none, or one drawing a stroke, reads nothing
  const B = { component: 'Box', props: {}, anatomy: { root: { kind: 'container', border: { color: 'Line/strong', width: 1 } } }, variants: [] };
  const P = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const mains = (n) => (n === 'Box' ? B : n === 'Plain' ? P : null);
  const a = readCleared({ root: { kind: 'container' }, b: { kind: 'instance', component: 'Box', strokeless: true }, p: { kind: 'instance', component: 'Plain', strokeless: true }, s: { kind: 'instance', component: 'Box', border: { color: 'x', width: 1 } }, g: { kind: 'graphic', strokeless: true } }, mains);
  // covers from-code: instance-overrides instance-cleared
  ok('a placed component drawing no stroke its component draws reads as the stroke cleared; nothing else does, and the mark is gone',
    a.b.border === 'none' && a.p.border === undefined && a.s.border.color === 'x' && !Object.values(a).some((x) => 'strokeless' in x));
  const src = sourceOf('from-code.mjs');
  ok('…its stroke read as drawn, before its outline is left to its component (the browser\'s own auto ring no stroke of it)', src.includes("boxStyling(ie, bx); if (!ie.border && !(ie.outline && !ie.outline.auto) && !(ie.ownOutline && !ie.ownOutline.auto)) ie.strokeless = true;")
    && src.includes('readCleared(anatomy, mainOf, L.value, { squared: !!L.self }); normalForm(anatomy); colourKept('));
  ok('…and a part Figma says cleared that code draws nothing for is the same: both draw nothing',
    src.includes("if (verdict === 'differs' && f[fid][k] === CLEARED && noPaintEither(f[fid][k], cv) && (k === 'background' || k === 'border')) verdict = 'same token';"));
  // its fill likewise, only where the page paints it clear (fillless): a fill merely unread says nothing
  const F = { component: 'Card', props: {}, anatomy: { root: { kind: 'container', background: 'Bg/card' } }, variants: [] };
  const f = readCleared({ root: { kind: 'container' }, c: { kind: 'instance', component: 'Card', fillless: true }, u: { kind: 'instance', component: 'Card', strokeless: true }, k: { kind: 'instance', component: 'Card', fillless: true, background: 'Bg/other' } }, (n) => (n === 'Card' ? F : null));
  const S = { component: 'Pop', props: {}, anatomy: { root: { kind: 'container', shadow: 'Shadows/Menu' } }, variants: [] };
  const sh = readCleared({ root: { kind: 'container' }, a: { kind: 'instance', component: 'Pop', shadowless: true }, b: { kind: 'instance', component: 'Pop' } }, (n) => (n === 'Pop' ? S : null));
  // (an effect with no style, its values never recorded, no sheet draws: the page drawing none of it clears nothing, a
  // menu's chrome read `none` where its component's own shadow is unrecorded, 2026-11-28)
  const L = { component: 'Chrome', props: {}, anatomy: { root: { kind: 'container', shadow: 'literal' } }, variants: [] };
  ok('a placed component whose own shadow is unrecorded, drawn with none, is not read cleared', readCleared({ root: { kind: 'container' }, a: { kind: 'instance', component: 'Chrome', shadowless: true } }, (n) => (n === 'Chrome' ? L : null)).a.shadow === undefined);
  { const { shadowOnlyRings, blurLayers, shareOf, centreRing } = await import('./from-code.mjs');
    // (Chrome hands a length below 1e-4 back in exponent form, 6.25e-05px; CSS Syntax 3 §4.3.13 lets a number carry one:
    // read whole, never as 6.25 and -05)
    ok('a length in exponent form is one number in a shadow, a blur and a share, never two',
      JSON.stringify(centreRing(['rgb(1, 2, 3) 0px 0px 0px 6.25e-05px inset', 'rgb(1, 2, 3) 0px 0px 0px 6.25e-05px'])) === '{"colour":"rgb(1, 2, 3)","width":0.0001,"used":[0,1]}'
      && !shadowOnlyRings('rgb(0, 0, 0) 0px 0px 6.25e-05px 0px')
      && JSON.stringify(blurLayers('blur(6.25e-05px)', 'none')) === JSON.stringify([{ type: 'LAYER_BLUR', blur: 0.0001 }])
      && shareOf('3.5625e1%', 16, { positioned: true, box: 5.69 }) === 5.7); }
  { const { shadowOnlyRings, clearValue } = await import('./from-code.mjs');
    ok('a box-shadow of stroke rings alone is no shadow; a blurred one is',
      shadowOnlyRings('none') && shadowOnlyRings('rgb(0, 0, 0) 0px 0px 0px 1px inset') && shadowOnlyRings('rgb(1, 2, 3) 0px -1px 0px 0px inset, rgb(1, 2, 3) 0px 1px 0px 0px inset')
      && !shadowOnlyRings('rgba(0, 0, 0, 0.3) 0px 2px 6px 0px') && !shadowOnlyRings('rgb(0, 0, 0) 4px 4px 0px 0px') && !shadowOnlyRings('rgb(0, 0, 0) 0px 0px 0px 1px inset, rgba(0, 0, 0, 0.3) 0px 2px 6px 0px'));
    ok('a colour value is clear by its alpha only: an opaque rgb with a 0 channel is not',
      ['transparent', '#0000', '#00000000', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.0)', 'rgb(0 0 0 / 0)', 'rgba(0,0,0,0%)', 'oklch(0 0 0 / 0)', 'color(srgb 0 0 0 / 0)'].every(clearValue)
      && !['rgb(255, 0, 0)', 'rgb(10, 20, 0)', '#ff0000', 'rgba(0,0,0,0.5)', 'rgb(0 0 0 / 50%)'].some(clearValue)); }
  ok('a placed component drawing no shadow its component draws reads as the shadow cleared; one unread says nothing',
    sh.a.shadow === 'none' && sh.b.shadow === undefined && !('shadowless' in sh.a) && src.includes('if (shadowOnlyRings(cs.boxShadow)) ie.shadowless = true;'));
  ok('a placed component painting clear where its component has a fill reads as the fill cleared; one unread, or painted, says nothing',
    f.c.background === 'none' && f.u.background === undefined && f.k.background === 'Bg/other' && !Object.values(f).some((x) => 'fillless' in x)
    && readCleared({ c: { kind: 'instance', component: 'Card', fillless: true } }, () => F, (t) => (t === 'Bg/card' ? 'rgba(0, 0, 0, 0)' : undefined)).c.background === undefined
    && src.includes("if (clear(cs.backgroundColor) && cs.backgroundImage === 'none') ie.fillless = true;"));
  // a layer inside a placed component painted clear where that component's part has a fill reads as the fill cleared
  // (a read-only time picker's field background, which to-code writes `background: none`); one whose part draws none,
  // one painted, or one with no component held, says nothing
  { const I = { component: 'Item', props: {}, anatomy: { root: { kind: 'container' }, bg: { kind: 'graphic', parent: 'root', background: 'Field/bg' }, bare: { kind: 'graphic', parent: 'root' }, own: { kind: 'graphic', parent: 'root', background: 'Field/bg' } }, variants: [] };
    const r = readCleared({ root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Item' }, 'it/bg': { kind: 'graphic', parent: 'it', fillless: true }, 'it/bare': { kind: 'graphic', parent: 'it', fillless: true }, 'it/own': { kind: 'graphic', parent: 'it', background: 'Field/x' }, lone: { kind: 'graphic', parent: 'root', fillless: true } }, (n) => (n === 'Item' ? I : null));
    ok('a layer inside a placed component painted clear where its component\'s part has a fill reads as the fill cleared; nothing else does, and the mark is gone',
      r['it/bg'].background === 'none' && r['it/bare'].background === undefined && r['it/own'].background === 'Field/x' && r.lone.background === undefined && !Object.values(r).some((x) => 'fillless' in x)); }
}
{
  // a placed component computing no clip where its component's root clips reads back as the clip stopped, `visible`
  // (rules.mjs UNCLIPPED, as css.mjs writes it); one whose component does not clip, or one that clips, reads nothing of it
  const C = { component: 'Card', props: {}, anatomy: { root: { kind: 'container', overflow: 'hidden' } }, variants: [] };
  const P = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const a = readCleared({ root: { kind: 'container' }, c: { kind: 'instance', component: 'Card', clipless: true }, p: { kind: 'instance', component: 'Plain', clipless: true }, h: { kind: 'instance', component: 'Card', overflow: 'hidden' } }, (n) => (n === 'Card' ? C : n === 'Plain' ? P : null));
  const src = sourceOf('from-code.mjs');
  ok('a placed component computing no clip its component draws reads as the clip stopped; nothing else does, and the mark is gone',
    a.c.overflow === 'visible' && a.p.overflow === undefined && a.h.overflow === 'hidden' && !Object.values(a).some((x) => 'clipless' in x)
    && src.includes("if (cs.overflow === 'visible' && drawsPast(bx, getComputedStyle, clipsOverflow)) ie.clipless = true;"));
}
{
  // a placed component computing no blend where its component's root blends reads back as the blend set back, `none`
  // (rules.mjs CLEARED): `normal` is Figma's NORMAL, a group its children blend within (isolatedBlend); one whose component does not blend, or is
  // only such a group, which computes the same mode set back or not, reads nothing of it, and a blend already read stays
  const G = { component: 'Group', props: {}, anatomy: { root: { kind: 'container', blend: 'normal' } }, variants: [] };
  const g = readCleared({ root: { kind: 'container' }, g: { kind: 'instance', component: 'Group', blendless: true }, i: { kind: 'instance', component: 'Item', blend: 'normal', blendless: true } }, (n) => (n === 'Group' ? G : { component: 'Item', props: {}, anatomy: { root: { kind: 'container', blend: 'darken' } }, variants: [] }));
  const C = { component: 'Item', props: {}, anatomy: { root: { kind: 'container', blend: 'darken' } }, variants: [] };
  const P = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const a = readCleared({ root: { kind: 'container' }, c: { kind: 'instance', component: 'Item', blendless: true }, p: { kind: 'instance', component: 'Plain', blendless: true }, d: { kind: 'instance', component: 'Item' } }, (n) => (n === 'Item' ? C : n === 'Plain' ? P : null));
  const src = sourceOf('from-code.mjs');
  ok('a placed component computing no blend its component draws reads as the blend set back; nothing else does, and the mark is gone',
    a.c.blend === 'none' && g.g.blend === undefined && g.i.blend === 'normal' && a.p.blend === undefined && a.d.blend === undefined && !Object.values(a).some((x) => 'blendless' in x)
    && src.includes("if (cs.mixBlendMode === 'normal') ie.blendless = true;"));
  // (a group blend read on a placed component, its `isolation: isolate`: its component's own fact where that component's root
  // says it, cut as any look equal to its root's; the holder's where its root says none, and kept where the component is unknown)
  const held = (m) => colourKept({ add() {} }, readCleared({ root: { kind: 'container', blend: 'normal' }, g: { kind: 'instance', parent: 'root', component: 'Group', blend: 'normal', blendless: true } }, m), m, { partial: true, reading: true });
  const own = held((n) => (n === 'Group' ? G : null)), holder = held((n) => (n === 'Group' ? { ...P, component: 'Group' } : null)), unknown = held(() => null);
  ok('a placed component isolated by its own component states nothing, by its holder states normal, and so does one of no known component',
    own.g.blend === undefined && holder.g.blend === 'normal' && unknown.g.blend === 'normal', JSON.stringify([own.g, holder.g, unknown.g]));
  ok('a contract read from code alone keeps the group blend its sheet states', own.root.blend === 'normal' && unknown.root.blend === 'normal');
}
{
  // a placed component computing opacity 1 where its component's root is dimmed reads back as set back, 1, as to-code
  // writes the contract's; and a layer inside a placed component read at 1 where that component's part is dimmed (code
  // records every opacity below 1, so none read is 1 drawn), as derive says either of Figma's reading
  const C = { component: 'Item', props: {}, anatomy: { root: { kind: 'container', opacity: 0.38 }, dot: { kind: 'graphic', parent: 'root', background: 'Dot/on', opacity: 0.38 } }, variants: [] };
  const P = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const mains = (n) => (n === 'Item' ? C : n === 'Plain' ? P : null);
  const a = readCleared({ root: { kind: 'container' }, c: { kind: 'instance', component: 'Item', opaque: true }, p: { kind: 'instance', component: 'Plain', opaque: true }, d: { kind: 'instance', component: 'Item', opacity: 0.38 } }, mains);
  const src = sourceOf('from-code.mjs');
  ok('a placed component computing opacity 1 where its component\'s root is dimmed reads as set back to 1; nothing else does, and the mark is gone',
    a.c.opacity === 1 && a.p.opacity === undefined && a.d.opacity === 0.38 && !Object.values(a).some((x) => 'opaque' in x)
    && src.includes('if (op < 1) ie.opacity = +op.toFixed(3); else ie.opaque = true;'));
  const { ownInsides } = createRequire(import.meta.url)('./derive.cjs');
  const read = (dot) => { const A = { root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Item', opacity: 0.38 }, 'it/dot': { kind: 'graphic', parent: 'it', ...dot } }; ownInsides(A, mains, { partial: true, reading: true }); return A; };
  // covers from-code: opacity instance-overrides
  ok('…and a layer inside it read at 1 where its component\'s part is dimmed says 1; one read dimmed as its part is left to it',
    read({ background: 'Dot/off' })['it/dot'].opacity === 1 && !('it/dot' in read({ background: 'Dot/on', opacity: 0.38 })));
}
{
  // a placed component computing four square corners where its component's root rounds them reads back as squared off,
  // radius 0, as derive's cleared() says Figma's and css.mjs writes it (border-radius: 0); one whose component rounds
  // none, or that rounds its own, reads nothing of it (a slider's track placed square inside its rounded holder)
  const C = { component: 'Track', props: {}, anatomy: { root: { kind: 'container', radius: [16, 2, 2, 16] } }, variants: [] };
  const P = { component: 'Plain', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const read = (squared) => readCleared({ root: { kind: 'container' }, c: { kind: 'instance', component: 'Track', squared: true }, p: { kind: 'instance', component: 'Plain', squared: true }, d: { kind: 'instance', component: 'Track', radius: 4 } }, (n) => (n === 'Track' ? C : n === 'Plain' ? P : null), undefined, { squared });
  const a = read(true), project = read(false);
  const src = sourceOf('from-code.mjs');
  ok('a placed component computing square corners its component rounds reads as squared off, 0; nothing else does, and the mark is gone',
    a.c.radius === 0 && a.p.radius === undefined && a.d.radius === 4 && !Object.values(a).some((x) => 'squared' in x)
    && src.includes("if (ie.radius === undefined && !ie.radiusUnread && !pb.unread && getComputedStyle(bx).display !== 'contents') ie.squared = true;"));
  // (a project's own sheet may square a root the design rounds: no override by the placement, so only the self leg's page)
  ok('…on the toolkit\'s own page only: a project\'s reading takes no squared corner as an override', project.c.radius === undefined && !('squared' in project.c));
}
{
  // a control a disabled host places, passed `disabled` in code and drawn with no dim of its own (the host's one dim,
  // code-standard rule 62), is the enabled control the design places there: no Disabled state, no opacity set back to 1.
  // Each other case keeps its disabled state (and its rows): one under a host that does not dim, or dims only deeper, or
  // for another reason (a hover's 0.9), or twice; one dimmed again or inside; one whose disabled state draws more than
  // the dim, or dims by a token at 100%; one the design does not place enabled, or whose host the design does not dim
  const values = { 'State/Disabled/opacity': 50, 'State/Full/opacity': 100 }, valueOf = (t) => values[t];
  const box = (component, set = {}) => ({ component, props: { disabled: { type: 'boolean', default: false, axis: true, figma: 'Disabled' } }, anatomy: { root: { kind: 'container', background: 'Box/bg' } }, variants: [{ when: { disabled: true }, set: { 'root.opacity': 'State/Disabled/opacity', ...set } }] });
  const M = { Box: box('Box'), Loud: box('Loud', { 'root.background': 'Box/bg-disabled' }), Full: box('Full', { 'root.opacity': 'State/Full/opacity' }) };
  const mains = (n) => M[n] || null;
  const design = (op = 'State/Disabled/opacity', placed = 'False') => ({ root: { kind: 'container', ...(op && { opacity: op }) }, row: { kind: 'container', parent: 'root' }, 'row/box': { kind: 'instance', parent: 'row', component: 'Box', with: { Disabled: placed } } });
  const reading = ({ root = 0.5, row, comp = 'Box', inner, ...x } = {}) => ({ root: { kind: 'container', ...(root != null && { opacity: root }) }, row: { kind: 'container', parent: 'root', ...(row != null && { opacity: row }) },
    'row/box': { kind: 'instance', parent: 'row', component: comp, with: { Disabled: 'True' }, enabledAs: { Disabled: 'False' }, opaque: true, ...x }, ...(inner && { 'row/box/mark': { kind: 'graphic', parent: 'row/box', opacity: inner } }) });
  const read = (r, d = design()) => readCleared(inheritedDisabled(r, mains, d, valueOf), mains)['row/box'];
  const on = read(reading());
  const kept = {
    alone: read(reading({ root: null }), design(null)), deeper: read(reading({ root: null, row: 0.5 })), hover: read(reading({ root: 0.9 }), design(0.9)),
    between: read(reading({ row: 0.9 })), twice: read(reading({ opaque: undefined, opacity: 0.25 })), inside: read(reading({ inner: 0.5 })),
    loud: read(reading({ comp: 'Loud' })), full: read(reading({ comp: 'Full' })), placedOff: read(reading(), design('State/Disabled/opacity', 'True')), hostOn: read(reading(), design(null)),
    full100: read(reading(), design('State/Full/opacity')),
  };
  const src = sourceOf('from-code.mjs');
  ok('a control a disabled host places, disabled in code with no dim of its own, reads at its enabled state; the mark is gone',
    on.with.Disabled === 'False' && on.opacity === undefined && !('enabledAs' in on) && src.includes('inheritedDisabled(anatomy, mainOf, figmaContract ? expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf(args) }) : null, L.value);\n'));
  const wrong = Object.entries(kept).filter(([, x]) => x.with.Disabled !== 'True' || 'enabledAs' in x).map(([k]) => k);
  // covers from-code: state-disabled
  ok(`…any other keeps its disabled state: under no dim, a deeper one, a hover's, one between; dimmed again or inside; more than the dim, a 100% token; not placed enabled, a host the design does not dim${wrong.length ? ` (flipped: ${wrong})` : ''}`, !wrong.length);
}
{
  // a reading of a page whose Box, placed in a Holder that stops its clip, clips again: said hidden, as derive says it of a
  // drawing; unsaid, it would read as the Holder's visible. One still unclipped is the Holder's own
  const { colourKept } = await import('./from-code.mjs');
  const B = { contract: 1, component: 'Box', props: {}, anatomy: { root: { kind: 'container', overflow: 'hidden' } }, variants: [] };
  const H = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Box', overflow: 'visible' } }, variants: [] };
  const mains = byComponentName([B, H]);
  const read = (box) => colourKept({ add() {} }, { root: { kind: 'container' }, holder: { kind: 'instance', parent: 'root', component: 'Holder' }, 'holder/box': { kind: 'instance', parent: 'holder', component: 'Box', ...box } }, mains, { reading: true });
  // covers from-code: clips-content
  ok('a reading of a Box its holder stops clipping, clipping again, says hidden; one still unclipped is left to the holder',
    read({ overflow: 'hidden' })['holder/box'].overflow === 'hidden' && !('holder/box' in read({ overflow: 'visible' })));
}
{
  // an icon from outside the library (asWalked) whose clip the holder's derive folded in (clipFolded): unsaid there, it
  // clips as its own component's root does, never a clip the holder stops. A page drawing it clipped reads no override;
  // one the holder leaves unclipped (no clipFolded) still says hidden (2026-12-17: a library's toggletip icon, its
  // clip read back as hidden on every holder that places the toggletip)
  const { colourKept } = await import('./from-code.mjs');
  const I = { contract: 1, component: 'Info', props: {}, anatomy: { root: { kind: 'container', overflow: 'hidden' }, vector: { kind: 'graphic', parent: 'root', constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const tip = (folded) => ({ contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', component: 'Info' }, 'info/vector': { kind: 'graphic', parent: 'info', constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [], asWalked: { info: ['Info'] }, ...(folded && { clipFolded: { info: [{}] } }) });
  const read = (folded) => colourKept({ add() {} }, { root: { kind: 'container' }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', overflow: 'hidden' } }, byComponentName([I, tip(folded)]), { reading: true });
  // covers from-code: clips-content
  ok('a reading of an outside icon whose clip its holder folded in, drawn clipped, says no override; one the holder leaves unclipped says hidden',
    (read(true)['tip/info'] || {}).overflow === undefined && (read(false)['tip/info'] || {}).overflow === 'hidden', JSON.stringify([read(true), read(false)]));
  // (an instance that swaps the folded icon for another component draws that one's clip, never the folded one's: the
  // walk's record was the swapped-out icon's, so the target's own root says it. One whose root does not clip, drawn
  // clipped, says hidden; one whose root clips, drawn clipped, says nothing. 2026-12-20: the case had a target that clips
  // say hidden, the folded icon's walked record read as the target's)
  const swapTip = { ...tip(true), props: { icon: { type: 'instance', figma: 'Icon', swaps: ['info'] } } };
  const swappedRead = (O) => colourKept({ add() {} }, { root: { kind: 'container' }, tip: { kind: 'instance', parent: 'root', component: 'Tip', with: { Icon: 'Other' } }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Other', overflow: 'hidden' } }, byComponentName([I, O, swapTip]), { reading: true });
  const open = swappedRead({ ...I, component: 'Other', anatomy: { ...I.anatomy, root: { kind: 'container' } } }), shut = swappedRead({ ...I, component: 'Other' });
  ok('a reading of a folded icon its holder swaps for another component, drawn clipped, says hidden where that one does not clip, nothing where it does', (open['tip/info'] || {}).overflow === 'hidden' && (shut['tip/info'] || {}).overflow === undefined, JSON.stringify([open, shut]));
}
{ const src = sourceOf('from-code.mjs');
  ok('the reading declares its layered set once', (src.match(/\b(const|let|var)\s+layered\b/g) || []).length === 1); }
// the self page (site.mjs selfSiteFiles, from-code's render): what it serves and when it loads again
{ const { pageReusable } = await import('./from-code.mjs');
  const at = (w, count) => { globalThis.window = w; globalThis.document = { body: { childElementCount: count } }; try { return pageReusable(); } finally { delete globalThis.window; delete globalThis.document; } };
  ok('the self page takes the next render after a forced pointer state without loading again (each reload cost about 1.5 s), and loads again where a read left anything outside its stage or it is not ready',
    at({ ready: true, bodyAt: 1, forced: true }, 1) && !at({ ready: true, bodyAt: 1 }, 2) && !at({ bodyAt: 1 }, 1)); }
// the read cache keeps a self render by what reaches the page (selfPlan, planLabel), never by the combination asked: a
// contract change that alters the args or the states forced, at the same combination, misses
{ const { selfPlan, planLabel } = await import('./from-code.mjs');
  const c = { props: { label: { type: 'string', default: 'Save' }, state: { type: 'enum', role: 'interaction', values: ['rest', 'hover', 'loading'], default: 'rest', pointer: ['hover'] } } };
  const own = (d) => [{ name: 'label', key: 'label', type: 'string', default: d }];
  const pseudoOf = { hover: { on: '.x', pseudo: 'hover' } };
  const plan = (all, o = {}) => selfPlan(all, { c, own: own('Save'), pseudoOf, stateArg: 'state', ...o });
  // (the label the cache keyed a render by before: the combination asked, its pointer state and the state arg)
  const before = (all, stateArg = 'state') => JSON.stringify([all, pseudoOf[all.__state] || null, stateArg]);
  const all = { __state: 'rest' };
  ok('a contract whose string default changed renders other words at the same combination, and its label moves (the combination\'s did not)',
    plan(all).args.label === 'Save' && plan(all).words.label === 'evaS' && planLabel(plan(all)) !== planLabel(plan(all, { own: own('Send') })) && before(all) === before({ ...all }));
  // (a pointer state over a value the product holds, from the mapping's axis to the story's args: both reach the page)
  { const { governedReading } = await import('./from-code.mjs'), held = { pseudo: 'focus-visible', state: 'chosen' };
    const G = governedReading({ variants: new Map([['State=Focus', { args: {}, pseudo: 'focus-visible' }], ['State=Focus chosen', { args: { state: 'chosen' }, pseudo: 'focus-visible' }]]), mapping: { root: '.x', axes: { State: { Focus: { pseudo: 'focus-visible' }, 'Focus chosen': held } } } },
      { props: { state: { figma: 'State', values: { focus: 'Focus', 'focus-chosen': 'Focus chosen' } } }, ids: {} }, { stateAxis: 'State', container: '#root' });
    const both = plan({ __state: 'focus-chosen' }, { pseudoOf: G.pseudoOf }), one = plan({ __state: 'focus' }, { pseudoOf: G.pseudoOf });
    ok('a pointer state over a value the product holds is drawn as both: the pseudo-class forced and the value passed; the plain one passes none',
      both.at && both.at.pseudo === 'focus-visible' && both.args.state === 'chosen' && one.at.pseudo === 'focus-visible' && !('state' in one.args) && planLabel(both) !== planLabel(one), JSON.stringify([both, one])); }
  const hover = { __state: 'hover' }, a = plan(hover, { forwarded: () => [{ selector: '.icon', pseudo: 'hover' }] }), b = plan(hover, { forwarded: () => [] });
  ok('a placed component forced with the state (forwarded) is in the label: a design that stops forwarding it misses', a.at === pseudoOf.hover && a.also.length === 1 && planLabel(a) !== planLabel(b));
  ok('a state no pointer reaches is the markup\'s own prop, and the label says it; at rest it is not given', plan({ __state: 'loading' }).args.state === 'loading' && plan({ __state: 'loading' }).at === null && !('state' in plan(all).args));
  const flag = { name: 'hasValue', on: true, value: 'value', sample: 'Value' };
  const f = selfPlan({ hasValue: true, value: '' }, { c, own: own('Save'), flag, entry: { flag: 'Has value' } });
  ok('the has-value flag is folded into its input\'s value, its sample where none is given, and the design\'s combination keeps it', f.args.value === 'Value' && !('hasValue' in f.args) && f.combo['Has value'] === true);
  // 2026-12-15: a text entry's value with no default stated (derive no longer guesses one): the story's control gave it
  // no words, so the sample the has-value state fills it with read back as a literal, never its prop
  { const { selfControl } = await import('./from-code.mjs');
    ok('a text entry\'s value control has the has-value sample as its words, its default where one is stated; another text its own default',
      selfControl({ name: 'value', type: 'value', default: '' }, flag).default === 'Value' && selfControl({ name: 'label', type: 'string' }, flag).default === '' && selfControl({ name: 'value', type: 'value', default: 'Ada' }, { ...flag, sample: 'Ada' }).default === 'Ada'); }
  // (report 75ea7e06: the words measured are the default's own, the stand-in only what a bound text reads back as)
  const words = (all, d) => { const p = plan(all, { own: own(d) }); return JSON.stringify([p.args.label, p.words]); };
  ok('a text left unsaid, or sent as its stand-in, is drawn in its default\'s own words, its stand-in beside them; one given other words has none, nor an empty default',
    words(all, 'Save') === '["Save",{"label":"evaS"}]' && words({ label: 'evaS' }, 'Save') === '["Save",{"label":"evaS"}]' && words({ label: 'Go' }, 'Save') === '["Go",{}]'
    && words({ label: '' }, 'Save') === '["",{}]' && words(all, '') === '["",{}]' && words(all, 'abba') === '["abba",{"label":"bbaa"}]' && words(all, '*') === '["*",{"label":"**"}]', words(all, 'Save'));
  ok('the stand-ins are in the label: a render that reads back as other words misses', planLabel({ ...plan(all), words: {} }) !== planLabel(plan(all)));
  ok('an arg left undefined is told from one not given', planLabel(plan({ x: undefined })) !== planLabel(plan({})));
  // the render through the cache: kept by its plan's label (never the combination asked), drawn from that same plan
  const { cachedRender } = await import('./from-code.mjs');
  const reset = [], drawn = [];
  const rec = { reset: async (label, renderIt) => { reset.push(label); await renderIt(); } };
  const planOf = (x) => plan(x, { own: own('Send') });
  await cachedRender(rec, planOf, async (p) => { drawn.push(p); })(all);
  ok('a cached render is kept by planLabel(planOf(all)), not by the combination asked, and draws that plan', reset.length === 1 && reset[0] === planLabel(planOf(all)) && reset[0] !== before(all) && drawn.length === 1 && JSON.stringify(drawn[0]) === JSON.stringify(planOf(all))); }
// the node code the self reading's page key holds beside read-cache's pageCode (selfPageCode): a function the page's answers
// depend on and the key leaves out is a stale answer kept as current (report 23c3d2bb: isSlotMark decides which text the
// faces check passes over, and a change to it kept every reading's faces answer)
{ const { selfPageCode, isSlotMark, markStandIns } = await import('./from-code.mjs');
  const parts = { draw: async function draw() { return 1; }, live: async function live() { return 2; }, faces: { css: '', files: { 'fonts/a.woff2': Buffer.from([1, 2, 3]) } }, name: 'n', tier: 'Light', container: '#stage' };
  const code = selfPageCode(parts);
  ok('the self page key holds what draws a render and launches the page, and the reader\'s own-text test the faces check is given (isSlotMark)', code.includes(markStandIns.toString()) && code.includes(parts.draw.toString()) && code.includes(parts.live.toString()) && code.includes(isSlotMark.toString()));
  ok('and the faces the check reads, by their bytes: another face moves it, the same holds', selfPageCode({ ...parts, faces: { css: '', files: { 'fonts/a.woff2': Buffer.from([1, 2, 4]) } } }) !== code && selfPageCode({ ...parts, faces: { css: '', files: { 'fonts/a.woff2': Buffer.from([1, 2, 3]) } } }) === code);
  ok('and the component, its tier and its container', ['name', 'tier', 'container'].every((k) => selfPageCode({ ...parts, [k]: 'x' }) !== code));
  ok('and the colour scheme the tab is pinned to (the project\'s modes map a tier to dark: every light answer kept before misses)', selfPageCode({ ...parts, scheme: 'dark' }) !== selfPageCode({ ...parts, scheme: 'light' }));
  // (and the self reading keys its page by it, given the scheme live pins: an inline list beside it would pass the cases above)
  const text = sourceOf('from-code.mjs');
  ok('the self reading\'s page key is selfPageCode\'s, with the scheme live pins the tab to', /code: selfPageCode\(\{ draw: src\.draw, live, faces, scheme: schemeOf\(tier, project\.schemes\)/.test(text) && (text.match(/pageCode\(\)/g) || []).length === 1 && /const scheme = schemeOf\(tier, project\.schemes\);/.test(text));
  // (another component's parts drawn only for those the page serves: every other one's mapping drawn was 106 of a badge's
  // 114 s with every answer kept, and none of them can be met on the page, which serves selfSiteFiles' closureOf alone)
  ok('the self source answers partsOf and swapPartsOf for the components its page serves alone (closureOf, as selfSiteFiles serves)', /const served = closureOf\(library, \[name\]\)/.test(text) && /partsOf: sourceParts\(project, 'self', second, \(slug\) => \{ const x = servedAt\(slug\)/.test(text) && /swapPartsOf: \(slug\) => \{ const x = servedAt\(slug\)/.test(text));
  { const { selfSiteFiles, closureOf } = await import('./site.mjs'), part = (component, of) => ({ contract: 1, component, folder: component.toLowerCase(), props: {}, variants: [], anatomy: { root: { kind: 'container' }, ...(of ? { p: { kind: 'instance', parent: 'root', component: of, width: 20, height: 20 } } : {}) } });
    const library = { Leaf: part('Leaf'), Card: part('Card', 'Leaf'), Far: part('Far', 'Leaf') }, folders = Object.keys(selfSiteFiles(library, 'card')).flatMap((p) => (/^components\/([^/]+)\//.exec(p) || []).slice(1));
    ok('and that page serves closureOf alone: the component and what it places, never another that places the same', JSON.stringify([...new Set(folders)].sort()) === '["card","leaf"]' && JSON.stringify([...closureOf(library, ['card'])].sort()) === '["card","leaf"]', JSON.stringify(folders)); }
  // (and the note that a placed component's mapping root is read off its host is said for those served alone: one never
  // served has no parts to read its root from, so no note, an expected change in such a reading)
  ok('the host-root note loops over the served components alone (partsOf answered), never every one placed', /for \(const \[slug, ps\] of partsBySlug\) \{ if \(!ps\) continue; const h = hostIn\(ps\.root/.test(text) && !/for \(const slug of Object\.keys\(others\)\) \{ const ps = partsBySlug\.get\(slug\)/.test(text));
}
// a reading's stored seconds rewritten only when far off (from-code writes a file otherwise the same as it was)
{ const { secondsStale } = await import('./from-code.mjs');
  ok('secondsStale: none stored, or off by more than 5 s and by more than half, is stale; jitter is not', secondsStale(undefined, 3) && secondsStale(null, 3) && secondsStale(118, 2) && secondsStale(2, 118) && !secondsStale(4, 1) && !secondsStale(100, 90) && !secondsStale(20, 12) && secondsStale(30, 12));
  // (a run every answer of which the read cache kept times no reading: 4–22 s warm against 114–918 s cold, written over the
  // cold one, ordered eval's next cache-missing queue by warm times and flipped the files as the cache did)
  ok('secondsStale: a run that never went to Chrome is never stale, whatever is stored', !secondsStale(118, 4, false) && !secondsStale(null, 4, false) && secondsStale(118, 4, true) && secondsStale(118, 4));
  const text = sourceOf('from-code.mjs');
  ok('from-code writes a reading\'s seconds only from a run that went to Chrome (no read cache, or it launched one); a fully cached run keeps the stored ones', /const cold = !L\.cache \|\| L\.cache\.stats\.launched;/.test(text) && /writeReport\(out, cold \|\| typeof was !== 'number' \? report : \{ \.\.\.report, seconds: was \}, secondsStale\(was, report\.seconds, cold\)/.test(text));
}
{ const { customProperties, reachedTokens } = await import('./site.mjs');
  // several on a line, a string holding `;`, a comment holding `}` and a var(), brackets holding `;`, the last with no `;`
  const css = ':root { --a: 1px; --s: "x;y"; /* } var(--gone) */ --f: fn(a;b) ; color: red; --last: var(--a) }\n@media screen { [data-t="d"] { --a: 2px;--b:var( --c , var(--d));} }';
  const got = customProperties(css).map((d) => `${d.name}=${d.value}`);
  ok('a sheet\'s custom properties are read by a scanner: several on one line, a `;` in a string or brackets, a comment, no `;` before the `}`',
    JSON.stringify(got) === JSON.stringify(['--a=1px', '--s="x;y"', '--f=fn(a;b)', '--last=var(--a)', '--a=2px', '--b=var( --c , var(--d))']));
  const cut = reachedTokens(css, '.x { color: var(--last) } .y { gap: var(--b) }');
  ok('only the tokens the served sheets reach are kept, followed through each kept value\'s own var()s at any depth and in every block that sets them; every other statement as written',
    JSON.stringify(customProperties(cut).map((d) => d.name)) === JSON.stringify(['--a', '--last', '--a', '--b']) && cut.includes('color: red') && cut.includes('/* } var(--gone) */') && cut.includes('@media screen { [data-t="d"] {') && !cut.includes('--s') && !cut.includes('--f'));
  const odd = ':root { --c /* note */ : var(--e); --é: 1px; --q: "open\n--r: 2px; body { font: var(--t) } --t: 3px; --u: 4px; }';
  ok('a comment before the colon, a name past ASCII and a string left open at the line\'s end (it ends there, its declaration running on to the next `;`) are read as CSS reads them',
    JSON.stringify(customProperties(odd).map((d) => d.name)) === JSON.stringify(['--c', '--é', '--q', '--t', '--u']) && customProperties(odd)[2].value.endsWith('--r: 2px'));
  ok('a token the sheet itself names outside a custom property (`font: var(--t)`) is kept, as is one a var() names past ASCII',
    JSON.stringify(customProperties(reachedTokens(odd, 'var(--é)')).map((d) => d.name)) === JSON.stringify(['--é', '--t']));
  ok('a sheet reaching nothing keeps no token, and one reaching all keeps the sheet as it was', customProperties(reachedTokens(css, '')).length === 0 && reachedTokens(css, 'var(--s) var(--f) var(--last) var(--b) var(--c) var(--d)') === css); }
{ const fs = await import('node:fs'), path = await import('node:path');
  const { selfSiteFiles, siteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  // (a browser's spare connection, opened and never asked anything: Node 22 waits on it forever, and CI timed out at 30 min)
  { const site = await serveSite({}), net = await import('node:net'), spare = net.connect(+new URL(site.url).port, '127.0.0.1').on('error', () => {});
    await new Promise((r) => spare.on('connect', r)); await new Promise((r) => setTimeout(r, 100));
    const shut = await Promise.race([site.close().then(() => true), new Promise((r) => setTimeout(r, 3000, false))]);
    spare.destroy();
    ok('the self page\'s server closes with a connection still open that sent no request', shut); }
  const { cssName: nameOf } = await import('../tokens/names.mjs');
  const SAMPLE = new URL('../contract-editor/sample/', import.meta.url).pathname, DIR = path.join(SAMPLE, 'components');
  const library = Object.fromEntries(fs.readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map(({ name: f }) => { const c = JSON.parse(fs.readFileSync(path.join(DIR, f, 'contract.json'), 'utf8')); return [c.component, { ...c, folder: f }]; }));
  const files = selfSiteFiles(library, 'contact-card', { tokensCss: ':root { --x: 1px }' });
  ok('the self page serves the component and the components it places, and no other', Object.keys(files).filter((f) => f.startsWith('components/') && f !== 'components/dom.js').sort().join() === 'components/avatar/avatar.js,components/contact-card/contact-card.js' && !/ds-button/.test(files['all.css']));
  // the sample's tokens, every one set through an alias of its own (a var() chain), several declarations on each line, with
  // tokens nothing reads: the reading must be the same on the whole page and on the cut one
  const tokens = JSON.parse(fs.readFileSync(path.join(SAMPLE, 'tokens.json'), 'utf8'));
  const vars = [];
  for (const col of Object.values(tokens.collections)) for (const [name, v] of Object.entries(col.values[col.modes[0]])) { const c = nameOf('', name); vars.push(`${c}: var(${c}-raw);`, `${c}-raw: ${typeof v === 'number' ? (/opacity/i.test(name) ? v : `${v}px`) : v};`, `${c}-unread: var(${c}-raw);`); }
  for (const t of tokens.textStyles) { const b = nameOf('', t.name); vars.push(`${b}-font-family: ${t.family};`, `${b}-font-size: ${t.size}px;`, `${b}-font-weight: ${t.weight};`, `${b}-line-height: ${t.lineHeight}px;`, `${b}-letter-spacing: ${t.letterSpacing}px;`); }
  const lines = []; for (let i = 0; i < vars.length; i += 4) lines.push(vars.slice(i, i + 4).join(' '));
  // (and a rule on an ancestor's pointer state, so a forced state that outlived its render would show in the next)
  const tokensCss = `:root {\n${lines.join('\n')}\n}\n#stage:hover section * { color: rgb(1, 2, 3) }`;
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState, releaseStates } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read the self page in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const { authoredVars, authoredValue, authoredSelector, layerVars } = await import('../parity/external.mjs');
    const { propsOf } = await import('./to-markup.mjs');
    const browser = await launch({});
    // what a reading takes of each element: its computed style whole (but the custom properties, which the cut page sets
    // fewer of and no reading enumerates), and for every property its authored value, the custom properties it was
    // written with, its rule's selector and its ::after's, from Chrome's matched styles
    const readNow = async (tab) => {
      const count = await call(tab, () => document.querySelectorAll('#stage *').length);
      const out = [];
      for (let i = 0; i < count; i++) {
        const props = await call(tab, (k) => { document.querySelectorAll('[data-r]').forEach((x) => x.removeAttribute('data-r')); const el = document.querySelectorAll('#stage *')[k]; el.setAttribute('data-r', ''); const s = getComputedStyle(el); return [...s].filter((p) => !p.startsWith('--')).map((p) => [p, s.getPropertyValue(p)]); }, i);
        const styles = new Map(), authored = [];
        for (const [p] of props) authored.push(await authoredValue(tab, '[data-r]', p, styles), await authoredVars(tab, '[data-r]', p, styles), await authoredSelector(tab, '[data-r]', p, styles));
        authored.push(await authoredVars(tab, '[data-r]', 'outline::after', styles), await layerVars(tab, '[data-r]', 'box-shadow', styles));
        out.push([props, authored]);
      }
      return JSON.stringify(out);
    };
    const render = (tab, folder, args) => call(tab, ([f, a]) => { const s = document.createElement('section'); s.append(window.R[f](a)); document.getElementById('stage').replaceChildren(s); return document.fonts.ready.then(() => true); }, [folder, args]);
    const open = async (served) => { const site = await serveSite(served), tab = await attach(await newPage(browser.endpoint)); await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 }); return { tab, close: async () => { tab.close(); await site.close(); } }; };
    // each component at its defaults and at every other value of each of its props, one at a time
    const rendersOf = (c) => [{}, ...propsOf(c, library).flatMap((x) => (x.type === 'enum' ? (x.values || []).filter((v) => v !== x.default).map((v) => ({ [x.name]: v })) : x.type === 'boolean' ? [{ [x.name]: !x.default }] : []))];
    try {
      // a placed select as the walker meets it, its layers found as a reading finds them (the writer's selectors by id): its
      // caret first; then a nested copy's layers; then its own, another swap's among them, its two texts under one stored path
      { const { glyphsDrawn, glyphSwaps, ownLayer, partsById, swappedLayers } = await import('./from-code.mjs');
        const pick = { contract: 1, component: 'Pick', folder: 'pick', props: { o: { type: 'instance', figma: 'Options', swaps: ['late', 'early', 'shared'] }, b: { type: 'instance', figma: 'Badge', swaps: ['shared'] } },
          anatomy: { root: { kind: 'container' }, value: { kind: 'text', parent: 'root', name: 'Value' }, valueTyped: { kind: 'text', parent: 'root', name: 'Value' },
            shared: { kind: 'instance', parent: 'root', swappedBy: 'b' }, early: { kind: 'instance', parent: 'root', swappedBy: 'o' }, late: { kind: 'instance', parent: 'root', swappedBy: 'o' } }, variants: [] };
        const { selfMapping } = await import('./site.mjs'), stored = selfMapping(pick, { library: { ...library, Pick: pick } });
        const parts = partsById(() => stored, '#stage'), sels = swappedLayers(pick, { partsOf: () => null, swapPartsOf: always(parts) }, 'pick');
        ok('a placed component\'s swapped layers are found by id where two parts share a stored path, and none for a contract that cannot be drawn', Object.keys(stored.layers).filter((k) => /Value/.test(k)).length === 1 && parts.value !== parts.valueTyped && ['late', 'early', 'shared'].every((l) => sels[l]) && partsById(() => selfMapping(null, { library }), '#stage') === null);
        ok('a governed reading, which has no writer\'s ids, takes no swapped layers: the first glyph drawn stands there',
          Object.keys(swappedLayers(pick, { partsOf: () => parts }, 'pick')).length === 0);
        const p = await open(selfSiteFiles(library, 'contact-card', { tokensCss }));
        try {
          const got = await call(p.tab, ([drawnSrc, ownSrc, sels]) => {
            const el = (id, icon) => { const m = sels[id].match(/\[data-part="?([^"\]]+)"?\]/g).pop(); return `<i ${m.slice(1, -1)} data-icon="${icon}"></i>`; };
            document.getElementById('stage').innerHTML = `<ds-pick><i data-icon="Caret"></i><i><ds-pick>${el('late', 'Dot')}</ds-pick></i>${el('shared', 'Flag')}${el('early', 'Home')}${el('late', 'Away')}</ds-pick>`;
            return new Function(`return ${drawnSrc}`)()(document.querySelector('ds-pick'), { ...sels, absent: '#stage ds-pick > [data-part="none"]' }, null, (n) => n.localName === 'ds-pick', new Function(`return ${ownSrc}`)());
          }, [glyphsDrawn.toString(), ownLayer.toString(), sels]);
          ok('a swap takes the first glyph drawn in the layers it drives: no nested copy\'s, no other swap\'s, not the caret; a layer not found says nothing',
            JSON.stringify(glyphSwaps(pick, {}, got.glyphs, got.layerGlyphs, (n) => n)) === '[["Options","Home"],["Badge","Flag"]]' && got.layerGlyphs.map(([l]) => l).join() === 'shared,early,late');
        } finally { await p.close(); } }
      const differ = [], bled = [];
      let cut = 0, whole = 0, renders = 0;
      for (const c of Object.values(library)) {
        const self = selfSiteFiles(library, c.folder, { tokensCss }), all = siteFiles(library, { tokensCss });
        cut += self['all.css'].length; whole += all['all.css'].length;
        const a = await open(self), b = await open(all);
        try {
          for (const args of rendersOf(c)) {
            renders++;
            await render(a.tab, c.folder, args); await render(b.tab, c.folder, args);
            if ((await readNow(a.tab)) !== (await readNow(b.tab))) differ.push(`${c.folder} ${JSON.stringify(args)}`);
          }
          // a render after one that forced hover and focus on the root and every ancestor, let go as from-code's render
          // lets it go (shared/cdp.mjs releaseStates) with no reload, reads as the same render on a page just loaded
          await render(a.tab, c.folder, {});
          await forceState(a.tab, [{ selector: '#stage section > *', pseudo: 'hover' }, { selector: '#stage section > *', pseudo: 'focus-visible' }]);
          await releaseStates(a.tab);
          const last = rendersOf(c).at(-1);
          await render(a.tab, c.folder, last);
          const fresh = await open(self);
          try { await render(fresh.tab, c.folder, last); if ((await readNow(a.tab)) !== (await readNow(fresh.tab))) bled.push(c.folder); } finally { await fresh.close(); }
        } finally { await a.close(); await b.close(); }
      }
      if (differ.length) console.error('differ:', differ.join('; '));
      ok(`every sample component reads the same on the cut self page as on the whole library's (cache off), at its defaults and every other value of each prop (${renders} renders), aliased tokens several to a line; ${Math.round(100 * cut / whole)}% of the sheet served`, differ.length === 0 && renders > Object.keys(library).length && cut < whole / 2);
      ok('a render after one that forced hover and focus, let go with no reload, reads as the same render on a page just loaded', bled.length === 0);
      if (bled.length) console.error('bled:', bled.join());
    } finally { await browser.close(); }
  }
}

// 2026-11-22: a same component stays same, and the reading says what code draws: a text in its style says the style
// alone, one in none its spacing, case and decoration, whatever a design says of that layer (held to the design, the
// reading lost what code drew)
{ const t = { size: 12, lineHeight: 16, weight: 'regular', italic: false, family: 'Inter', own: { 'letter-spacing': '1px', 'text-transform': 'uppercase', 'font-variant-caps': 'normal', 'text-decoration-line': 'underline' } };
  const at = (...o) => Object.keys(typedText(t, ...o).fields).join();
  // covers from-code: text-style
  ok('a text drawn in its style stays that style alone; one in none says the spacing, case and decoration code draws, a styled design\'s too',
    at({ styles: [{ name: 'Body/sm', size: 12, lineHeight: 16 / 12, weight: 'Regular', family: 'Inter' }] }) === 'typography'
    && at({ design: { w: { kind: 'text', typography: 'Body/sm' } }, id: 'w' }) === 'typography,letterSpacing,textCase,textDecoration');
}

// 2026-11-28: a pointer state that sets a part's mode and changes its words, on a real page: the sheet re-declares the
// mode's tokens under :active over the attribute's (the tokens layered first), the span of words the state draws
// shows and the rest's hides, and the reader works out both back from what the page computes
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { wordsAsDrawn, wordNodes, stateModesSource } = await import('./from-code.mjs');
  const { createRequire } = await import('node:module');
  const sheet = createRequire(import.meta.url)('../tokens/sheet.cjs');
  const tokensCss = ':root {\n  --ink: rgb(255, 0, 0);\n}\n[data-ink="a"] {\n  --ink: rgb(0, 0, 255);\n}\n[data-ink="p"] {\n  --ink: rgb(0, 128, 0);\n}\n#stage { color: var(--ink) }\n';
  const settings = { ...HOUSE, modeTokens: sheet.blocksOf(tokensCss) };
  const lnk = { contract: 1, component: 'Lnk', folder: 'lnk', props: { state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, modes: { ink: 'a' } }, label: { kind: 'text', parent: 'root', content: 'Open' } },
    variants: [{ when: { state: 'press' }, set: { 'root.modes': { ink: 'p' }, 'label.content': 'Opening' } }] };
  const files = selfSiteFiles({ Lnk: lnk }, 'lnk', { tokensCss, settingsOf: always(settings) });
  ok('the self page declares its layers tokens, base, components, in that order, before any rule', /^@layer tokens, base, components;/.test(files['all.css'].replace(/^\/\*[\s\S]*?\*\/\s*/, '')), files['all.css'].slice(0, 80));
  if (!fs.existsSync(findChrome())) ok('Chrome is here to force a pointer state in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.lnk({})); document.getElementById('stage').replaceChildren(s); });
      const read = () => call(tab, ([wSrc, nSrc, mSrc]) => {
        const n = document.querySelector('#stage section > *'), label = n.querySelector('[data-part="label"]') || n.querySelector('[data-words]').parentElement;
        const words = new Function(`return ${wSrc}`)(), nodes = new Function(`return ${nSrc}`)(), at = new Function(`return ${mSrc}`)()({ ink: ['a', 'p'] });
        return { ink: getComputedStyle(n).getPropertyValue('--ink').trim(), words: words(label, getComputedStyle(label), nodes), hidden: [...n.querySelectorAll('[data-words][hidden]')].map((x) => x.getAttribute('data-words')), modes: at(n, { ink: n.getAttribute('data-ink') }, { ink: 'p' }) };
      }, [wordsAsDrawn.toString(), wordNodes.toString(), stateModesSource()]);
      const rest = await read();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'active' }]);
      const pressed = await read();
      ok('at rest, the attribute\'s mode and the rest\'s words; every other state\'s span hidden in the markup', rest.ink === 'rgb(0, 0, 255)' && rest.words === 'Open' && rest.hidden.join() === 'press' && JSON.stringify(rest.modes) === '{"ink":"a"}', JSON.stringify(rest));
      // covers from-code: state-pressed explicit-mode
      ok('forced :active, the mode\'s tokens re-declared over the attribute\'s, and its words shown: read back as that mode and those words', pressed.ink === 'rgb(0, 128, 0)' && pressed.words === 'Opening' && JSON.stringify(pressed.modes) === '{"ink":"p"}', JSON.stringify(pressed));
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-17 (review): a group's child round-trips at Figma's place. derive states it in the group's box (inGroup), the
// sheet draws it there, and the reader takes a part's point off its own declarations against its parent's box, so the
// point read is the contract's, and the page draws the glyph where Figma has it (1,1 in the frame, not 2,2)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { placeFromCss } = await import('./rules.mjs'), { BASE } = await import('./to-code.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const c = derive({ name: 'Image', id: '9:7', props: {}, variants: [{ name: 'Image', type: 'COMPONENT', w: 16, h: 16, sizing: 'FIXED/FIXED', children: [
    { name: 'Icon', type: 'GROUP', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', children: [
      { name: 'Glyph', type: 'RECTANGLE', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', constraints: 'MIN/MIN', fills: ['C/icon'] }] }] }] });
  const css = toCss(c, 'image', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a group\'s child in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const html = `<!doctype html><style>${BASE || ''}\n${css}</style><div class="ds-image"><div class="ds-image__icon"><div class="ds-image__glyph"></div></div></div>`;
      await navigate(tab, `data:text/html;base64,${Buffer.from(html).toString('base64')}`);
      const got = await call(tab, () => {
        const root = document.querySelector('.ds-image').getBoundingClientRect(), g = document.querySelector('.ds-image__glyph'), r = g.getBoundingClientRect(), s = getComputedStyle(g);
        return { at: [r.left - root.left, r.top - root.top], own: Object.fromEntries(['position', 'inset-inline-start', 'inset-block-start', 'inline-size', 'block-size'].map((k) => [k, s.getPropertyValue(k)])) };
      });
      const read = placeFromCss(got.own);
      // covers from-code: group position-xy
      ok('a group\'s child is drawn at Figma\'s place in the frame, and its point read back off its own declarations is the contract\'s, in the group\'s box',
        got.at[0] === 1 && got.at[1] === 1 && read && parseFloat(read.offsets.x) === 0 && parseFloat(read.offsets.y) === 0 && JSON.stringify(c.anatomy['icon/glyph'].absolute) === '{"x":0,"y":0}', JSON.stringify([got, read, c.anatomy['icon/glyph'].absolute]));
    } finally { await browser.close(); }
  }
}
// 2026-12-17 (S2 B2): a part centred out of the flow sits, in a parent of another size, where Figma moves it: its
// centre kept off the parent's middle rounded to whole px (figma-fact:centre-follows-rounded-middle, the probe's numbers:
// a 40 by 112 frame at 160, 134 in a 360 by 379 main). Drawn in Chrome from the sheet, over the base a project includes
// (to-code BASE), on hand-written markup (the
// guard: at the design's size it is where the sheet drew it before, 134), read back as centred
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { placeFromCss, INLINE_SIGNS } = await import('./rules.mjs'), { statedCentre } = await import('./from-code.mjs'), { BASE } = await import('./to-code.mjs');
  const c = { contract: 1, component: 'Ctr', props: {}, anatomy: { root: { kind: 'container', width: 360, height: 379, layout: { direction: 'column', gap: 0, align: 'center', crossAlign: 'center', padding: { top: 16, end: 16, bottom: 16, start: 16 } } },
    text: { kind: 'container', parent: 'root', width: 40, height: 112, position: 'absolute', absolute: { x: 160, y: 134, end: 160, bottom: 133 }, constraints: { horizontal: 'center', vertical: 'center' } } }, variants: [] };
  const css = toCss(c, 'ctr', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // (the probe's: the main's height or width → the frame's y or x in the instance)
  const ys = [[379, 134], [80, -16], [81, -15], [80.5, -16], [380, 134], [382, 135], [378.4, 133], [379.6, 134]], xs = [[360, 160], [301, 131], [300.5, 130], [361, 161]];
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a centred part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      // (`dir`: the page's direction; right to left, x from the start edge, the right, as the design's start is the reading edge)
      const draw = async (sheet, dir = 'ltr') => { await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><html dir="${dir}"><style>body{margin:0}${BASE}${sheet}</style><div class="ds-ctr"><div class="ds-ctr__text"></div></div>`)}`);
        return call(tab, ([ys, xs]) => { const p = document.querySelector('.ds-ctr'), t = document.querySelector('.ds-ctr__text'), rtl = document.documentElement.dir === 'rtl', P = () => p.getBoundingClientRect(), T = () => t.getBoundingClientRect(), at = () => [rtl ? P().right - T().right : T().left - P().left, T().top - P().top];
          const out = { y: [], x: [] };
          for (const [H] of ys) { p.style.blockSize = `${H}px`; out.y.push(at()[1]); }
          p.style.blockSize = '';
          for (const [W] of xs) { p.style.inlineSize = `${W}px`; out.x.push(at()[0]); }
          const r = [...document.styleSheets[0].cssRules].flatMap((x) => (x.cssRules ? [...x.cssRules] : [x])).find((x) => /\.ds-ctr__text$/.test(x.selectorText || ''));
          return { ...out, decl: Object.fromEntries(['position', 'inset-block-start', 'inset-inline-start', 'translate'].map((k) => [k, r.style.getPropertyValue(k)])) };
        }, [ys, xs]); };
      const now = await draw(css);
      // covers to-code: constraint-center
      ok('a centred part in a parent of another size is where Figma moves it, both axes: its centre off the middle rounded to whole px',
        ys.every(([, y], i) => Math.abs(now.y[i] - y) < 0.02) && xs.every(([, x], i) => Math.abs(now.x[i] - x) < 0.02), JSON.stringify(now));
      // (the control: the exact middle, as the sheet wrote it before, is half a pixel off at 80 and at 380)
      const before = await draw(css.replace(/round\(50%, 1px\)/g, '50%').replace(/inset-block-start: 50%/, 'inset-block-start: calc(50% + 0.5px)'));
      ok('…the hand-written markup at the design\'s size is where the exact middle drew it, 160 by 134; off it, the exact middle is half a pixel from Figma\'s',
        now.y[0] === before.y[0] && now.y[0] === 134 && now.x[0] === before.x[0] && before.y[1] === -15.5 && before.y[4] === 134.5, JSON.stringify(before));
      const back = placeFromCss(now.decl);
      // covers from-code: constraint-center
      ok('…and its declarations, as Chrome serializes them, read back as centred on both axes', back.constraints.horizontal === 'center' && back.constraints.vertical === 'center' && statedCentre(now.decl, 'vertical') && statedCentre(now.decl, 'horizontal'), JSON.stringify(now.decl));
      // right to left (report a2920d15): the inline inset runs from the right and the shift back follows the direction's
      // sign the component's own sheet sets (the base sets none), so the part is where it is left to right, mirrored, at every width; without the sign (a plain
      // -50%, as written before) it stood its own width off
      const rtl = await draw(css, 'rtl'), plain = await draw(css.replace(/calc\(-50% \* var\(--inline-sign, 1\)\)/, '-50%'), 'rtl');
      // covers to-code: constraint-center
      ok('…right to left, the part stands where Figma puts it from the start edge, mirrored, at the design\'s width and others; a plain -50% stood its own width off',
        JSON.stringify(rtl) === JSON.stringify(now) && xs.every(([, x], i) => Math.abs(plain.x[i] - (x + 40)) < 0.02), JSON.stringify([rtl, plain.x]));
      // a part wider than its parent (60 in 40, x -10) stays centred both ways, as the translate keeps it at any size; and
      // a part inside a box set left to right in a right-to-left page takes that box's sign, not the page's
      const wide = toCss({ ...c, anatomy: { root: { ...c.anatomy.root, width: 40, height: 20 }, text: { ...c.anatomy.text, width: 60, height: 10, absolute: { x: -10, y: 5, end: -10, bottom: 5 } } } }, 'ctr', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
      const placed = async (dir, inner = '') => { await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><html dir="${dir}"><style>body{margin:0}${BASE}${wide}</style><div class="ds-ctr"${inner}><div class="ds-ctr__text"></div></div>`)}`);
        return call(tab, () => { const p = document.querySelector('.ds-ctr').getBoundingClientRect(), t = document.querySelector('.ds-ctr__text').getBoundingClientRect(); return [t.left - p.left, p.right - t.right]; }); };
      const wl = await placed('ltr'), wr = await placed('rtl'), nested = await placed('rtl', ' dir="ltr"');
      ok('…a part wider than its parent stays centred left to right and right to left; one in a box set left to right inside a right-to-left page is placed left to right',
        wl[0] === -10 && wr[1] === -10 && nested[0] === -10, JSON.stringify([wl, wr, nested]));
      // the hand-written markup guard: the sheet's sign is a custom property no hand-written rule reads, so markup centred
      // by hand (left 50% and a physical -50%; a logical inset and a physical -50%) stands where it stood without it, both ways
      const hand = async (sheet, dir) => { await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><html dir="${dir}"><style>body{margin:0}${BASE}${sheet}.p{position:relative;width:81px;height:20px}.a{position:absolute;left:50%;top:0;width:10px;height:4px;transform:translateX(-50%)}.b{position:absolute;inset-inline-start:50%;top:8px;width:10px;height:4px;translate:-50%}</style><div class="p"><div class="a"></div><div class="b"></div></div>`)}`);
        return call(tab, () => ['.a', '.b'].map((q) => document.querySelector(q).getBoundingClientRect().left)); };
      const unsigned = css.replace(INLINE_SIGNS, '');
      const guard = [];
      for (const d of ['ltr', 'rtl']) for (const b of [css, unsigned]) guard.push(await hand(b, d));
      ok('…markup written by hand is drawn as it was without the sheet\'s sign, left to right and right to left', css.includes(INLINE_SIGNS) && unsigned !== css && JSON.stringify(guard[0]) === JSON.stringify(guard[1]) && JSON.stringify(guard[2]) === JSON.stringify(guard[3]), JSON.stringify(guard));
    } finally { await browser.close(); }
  }
}
// 2026-12-12 (S2 F43): a part's design name a pointer state gives, per another prop (a placed icon renamed at hover by
// type): the sheet states it under the state as the part's own custom property (to-code pointerNamesOf), read at the
// forced state over the attribute, which says the rest's; a string's escapes undone; none set, the attribute's; anything
// else refused, never read as the attribute (review: a silent fallback would be a guess)
{ const { statedName } = await import('./from-code.mjs');
  const refused = (v) => { try { statedName(v); return false; } catch { return true; } };
  ok('a stated name is one CSS string, its escapes undone; an empty one names nothing; none set states none; anything else is refused',
    statedName(' "Icon \\"Beta\\""') === 'Icon "Beta"' && statedName('\'a\\2014 b\'') === 'a—b' && statedName('"x\\0 y"') === 'x�y' && statedName('""') === ''
    && statedName('') === null && statedName(' ') === null && statedName(null) === null && refused('"a" "b"') && refused('Icon'));
  const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, figmaNameProperty } = await import('./to-code.mjs');
  const lnk = { contract: 1, component: 'Lnk', folder: 'lnk', props: { state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'] }, tone: { type: 'enum', values: ['a', 'b'], default: 'a' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', name: 'Box', layout: { direction: 'row' } }, 'box/icon': { kind: 'container', parent: 'box', name: 'Icon', width: 4, height: 4, background: '#ff0000' } },
    variants: [{ when: { state: 'press' }, set: { 'box/icon.name': 'Icon "Beta"' } }, { when: { state: 'press', tone: 'b' }, set: { 'box/icon.name': 'Icon – Core \\ \u{1F600}\u0007' } }] };
  const files = selfSiteFiles({ Lnk: lnk }, 'lnk', { settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to force a pointer state in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      // (both tones drawn at once, so the state forced on each holds while both are read)
      await call(tab, () => { const ss = ['a', 'b'].map((t) => { const s = document.createElement('section'); s.append(window.R.lnk({ tone: t })); return s; }); document.getElementById('stage').replaceChildren(...ss); });
      const read = () => call(tab, ([kSrc, sSrc]) => {
        const key = new Function(`return ${kSrc}`)(), stated = new Function(`return ${sSrc}`)();
        return [...document.querySelectorAll('#stage section')].map((sec) => {
          const n = [...sec.querySelectorAll('[data-figma-name]')].find((x) => x.getAttribute('data-figma-name') === 'Icon');
          return n ? stated(getComputedStyle(n).getPropertyValue(key('box/icon'))) ?? n.getAttribute('data-figma-name') : 'no part';
        });
      }, [figmaNameProperty.toString(), statedName.toString()]);
      const rest = await read();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'active' }]);
      const pressed = await read();
      // covers from-code: pointer-name
      ok('at rest, the attribute\'s name; forced :active, the name the sheet states there, per the other prop, a backslash, a code point past the BMP and a control character as written', rest.join('|') === 'Icon|Icon' && pressed.join('|') === 'Icon "Beta"|Icon – Core \\ \u{1F600}\u0007', JSON.stringify({ rest, pressed }));
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-19: a placed component a pointer state gives other props that holds what takes focus (a tag's dismiss button
// in a dropdown at focus) is drawn once (to-code pointerRestyledOf): on a real page, forced to the state, it draws the
// look of the props the state gives over its own sheet's rules for its rest props, and the props the sheet states
// there are read into the instance's props over the markup's (withStated); at rest, nothing stated, the markup's stand
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, figmaNameProperty, figmaWithProperty } = await import('./to-code.mjs'), { statedName, withStated } = await import('./from-code.mjs');
  const own = { ...HOUSE, elements: { Button: 'button' } };
  const button = { contract: 1, component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container', width: 8, height: 8 } }, variants: [] };
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figmaValues: ['Medium', 'Small'], axis: true, figma: 'Size' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, height: 32, padding: { top: 8, bottom: 8 } }, close: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [{ when: { size: 'sm' }, set: { 'root.height': 24, 'root.padding': { top: 4, bottom: 4 } } }] };
  const box = { contract: 1, component: 'Box', folder: 'box', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: { Size: 'Medium' } } }, variants: [{ when: { state: 'focus' }, set: { 'tag.with': { Size: 'Small' } } }] };
  for (const c of [button, tag, box]) (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, own);
  const files = selfSiteFiles({ Box: box, Tag: tag, Button: button }, 'box', { settingsOf: () => own });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to force a pointer state in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.box({})); document.getElementById('stage').replaceChildren(s); });
      const read = () => call(tab, ([nSrc, kSrc, sSrc]) => {
        const key = new Function('figmaNameProperty', `return ${kSrc}`)(new Function(`return ${nSrc}`)()), stated = new Function(`return ${sSrc}`)();
        const n = document.querySelectorAll('[data-part="tag"]');
        return { tags: n.length, height: n[0] ? n[0].getBoundingClientRect().height : null, size: n[0] ? n[0].getAttribute('data-size') : null, stated: n[0] ? stated(getComputedStyle(n[0]).getPropertyValue(key('tag'))) : null };
      }, [figmaNameProperty.toString(), figmaWithProperty.toString(), statedName.toString()]);
      const rest = await read();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'focus-visible' }, { selector: '#stage section > *', pseudo: 'focus' }]);
      const focused = await read();
      ok('a placed component holding what takes focus, drawn once: forced to the state, the look of the props it gives wins over its own sheet\'s rest props, and those props are stated', rest.tags === 1 && focused.tags === 1 && rest.height === 32 && focused.height === 24 && rest.stated === null && focused.stated === 'Size=Small', JSON.stringify({ rest, focused }));
      ok('…read into the instance\'s props over the markup\'s, by Figma\'s names; none stated, the markup\'s stand',
        JSON.stringify(withStated({ Size: 'Medium', On: 'True' }, focused.stated)) === '{"Size":"Small","On":"True"}' && JSON.stringify(withStated({ Size: 'Medium' }, rest.stated)) === '{"Size":"Medium"}');
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-11-28: props a pointer state gives a placed component (a card's link On at hover), on a real page: the markup
// holds a copy per state (data-pointer), the sheet shows the one the forced state draws at the placed root's own display,
// and the mapping's selector finds that one, its attributes the props the reading takes (axisValueOf); a placed
// component's own pointer state at the holder's is read as the pseudo-class the reader forces on it
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } } }, variants: [] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'False' } } },
    variants: [{ when: { state: 'hover' }, set: { 'link.with': { On: 'True', State: 'Hover' } } }] };
  const library = { Card: card, Link: link }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to force a pointer state in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({})); document.getElementById('stage').replaceChildren(s); });
      const read = () => call(tab, (q) => { const n = document.querySelector(q); return { pointer: n.getAttribute('data-pointer'), on: n.getAttribute('on'), display: getComputedStyle(n).display, shown: [...document.querySelectorAll('[data-part="link"]')].filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.getAttribute('data-pointer')) }; }, sel);
      const rest = await read();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'hover' }]);
      const hovered = await read();
      ok('a placed component\'s copy per pointer state: at rest the rest\'s shown and found, forced :hover the hover one\'s, each at the placed root\'s own display, its props on its attributes',
        rest.pointer === 'rest' && rest.on === 'false' && rest.shown.join() === 'rest' && hovered.pointer === 'hover' && hovered.on === 'true' && hovered.shown.join() === 'hover' && hovered.display === rest.display && rest.display !== 'inline', JSON.stringify([rest, hovered]));
      ok('…and the placed component\'s own pointer state there is the reader\'s forced pseudo-class, read as that state', axisValueOf({ Rest: {}, Hover: { pseudo: 'hover' } }, { on: hovered.on }, false, 'hover') === 'Hover');
    } finally { await browser.close(); await site.close(); }
  }
}
// (review of 2026-11-28: a placed component that takes focus itself, a button, is never copied per pointer state: one
// element, which stays drawn while it holds focus; the props its state gives stay the markup's gap)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { toElement } = await import('./to-markup.mjs');
  const btn = { contract: 1, component: 'Button', folder: 'button', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10 } }, variants: [] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, btn: { kind: 'instance', parent: 'root', component: 'Button', with: { On: 'False' } } },
    variants: [{ when: { state: 'focus' }, set: { 'btn.with': { On: 'True' } } }] };
  // (its library says its Button is a <button>: never taken from the name, S2 NG-b)
  const own = { ...HOUSE, elements: { Button: 'button' } };
  for (const c of [btn, card]) (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, own);
  const library = { Card: card, Button: btn }, files = selfSiteFiles(library, 'card', { settingsOf: () => own });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to focus a placed button in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const got = await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({})); document.getElementById('stage').replaceChildren(s);
        const b = s.querySelectorAll('button'); b[0].focus(); return { buttons: b.length, kept: document.activeElement === b[0] && getComputedStyle(b[0]).display !== 'none' }; });
      ok('a placed button a pointer state gives props is one element, never a copy per state: focused, it stays drawn; its props the markup\'s gap',
        got.buttons === 1 && got.kept && /Btn is given props only a pointer state draws/.test(toElement(card, 'card', { naming: { kind: 'element', prefix: 'ds-' }, library })), JSON.stringify(got));
    } finally { await browser.close(); await site.close(); }
  }
}
// (review of 2026-11-28: the first of a placed component's numbered copies, turned a quarter: copies are never drawn in a
// turn's wrapper (to-code turnedParts), so each is counted among its siblings, the first alone found by the first's selector)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const day = { contract: 1, component: 'Day', folder: 'day', props: {}, anatomy: { root: { kind: 'container', width: 10, height: 4 } }, variants: [] };
  const week = { contract: 1, component: 'Week', folder: 'week', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, day: { kind: 'instance', parent: 'root', order: 0, component: 'Day', rotation: 90 }, day_2: { kind: 'instance', parent: 'root', order: 1, component: 'Day', rotation: 90 } }, variants: [] };
  const cal = { contract: 1, component: 'Cal', folder: 'cal', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, week: { kind: 'instance', parent: 'root', component: 'Week' }, 'week/day': { kind: 'instance', parent: 'week', order: 0, component: 'Day', rotation: 90 }, 'week/day_2': { kind: 'instance', parent: 'week', order: 1, component: 'Day', rotation: 90 } }, variants: [] };
  const library = { Cal: cal, Week: week, Day: day }, files = selfSiteFiles(library, 'cal', { settingsOf: always(HOUSE) });
  const sel = selfMapping(cal, { library, settings: HOUSE }).byId['week/day'];
  if (!fs.existsSync(findChrome())) ok('Chrome is here to count turned copies in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const got = await call(tab, (q) => { const s = document.createElement('section'); s.append(window.R.cal({})); document.getElementById('stage').replaceChildren(s);
        const all = [...s.querySelectorAll('[data-part="day"]')], hit = [...s.querySelectorAll(q)]; return { days: all.length, hit: hit.length, first: hit[0] === all[0], turns: s.querySelectorAll('[data-turn]').length }; }, sel || 'none');
      ok('the first of a placed component\'s numbered copies turned a quarter: drawn unwrapped and found alone by the first\'s selector', got.days === 2 && got.hit === 1 && got.first && got.turns === 0, JSON.stringify([sel, got]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: at any depth: a placed row whose wrap a variant gives a button is never copied either)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  // (its library says its Button is a <button>: never taken from the name, S2 NG-b)
  const btn = (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings({ contract: 1, component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10 } }, variants: [] }, { ...(await import('./to-code.mjs')).HOUSE, elements: { Button: 'button' } });
  const wrap = { contract: 1, component: 'Wrap', folder: 'wrap', props: { full: { type: 'boolean', default: true, axis: true, figma: 'Full' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } } },
    variants: [{ when: { full: true }, add: { b: { kind: 'instance', parent: 'root', component: 'Button' } } }] };
  const row = { contract: 1, component: 'Row', folder: 'row', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, w: { kind: 'instance', parent: 'root', component: 'Wrap' } },
    variants: [{ when: { on: true }, set: { 'root.opacity': 0.5 } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, row: { kind: 'instance', parent: 'root', component: 'Row', with: { On: 'False' } } },
    variants: [{ when: { state: 'focus' }, set: { 'row.with': { On: 'True' } } }] };
  const library = { Card: card, Row: row, Wrap: wrap, Button: btn }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to focus a button deep in a placed row in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const got = await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({})); document.getElementById('stage').replaceChildren(s);
        const b = s.querySelectorAll('button'); if (b[0]) b[0].focus(); return { buttons: b.length, kept: !!b[0] && document.activeElement === b[0] && b[0].checkVisibility() }; });
      ok('a placed component holding a button at any depth, a variant\'s added one too, is one element, never a copy per state: focused, the button stays drawn', got.buttons === 1 && got.kept, JSON.stringify(got));
    } finally { await browser.close(); await site.close(); }
  }
}
// (third review of 2026-11-28: and through a variant's swap: a placed row whose wrap a variant swaps a dot for a button)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  // (its library says its Button is a <button>: never taken from the name, S2 NG-b)
  const btn = (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings({ contract: 1, component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10 } }, variants: [] }, { ...(await import('./to-code.mjs')).HOUSE, elements: { Button: 'button' } });
  const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container', width: 4, height: 4 } }, variants: [] };
  const wrap = { contract: 1, component: 'Wrap', folder: 'wrap', props: { full: { type: 'boolean', default: true, axis: true, figma: 'Full' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, b: { kind: 'instance', parent: 'root', component: 'Dot' } },
    variants: [{ when: { full: true }, set: { 'b.component': 'Button' } }] };
  const row = { contract: 1, component: 'Row', folder: 'row', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, w: { kind: 'instance', parent: 'root', component: 'Wrap' } },
    variants: [{ when: { on: true }, set: { 'root.opacity': 0.5 } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, row: { kind: 'instance', parent: 'root', component: 'Row', with: { On: 'False' } } },
    variants: [{ when: { state: 'focus' }, set: { 'row.with': { On: 'True' } } }] };
  const library = { Card: card, Row: row, Wrap: wrap, Button: btn, Dot: dot }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to focus a swapped-in button deep in a placed row in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const got = await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({})); document.getElementById('stage').replaceChildren(s);
        const b = s.querySelectorAll('button'); if (b[0]) b[0].focus(); return { buttons: b.length, kept: !!b[0] && document.activeElement === b[0] && b[0].checkVisibility() }; });
      ok('a placed component holding a button a variant swaps in, at any depth, is one element, never a copy per state: focused, the button stays drawn', got.buttons === 1 && got.kept, JSON.stringify(got));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: a pointer state's copy turned a quarter: the copies hidden take no room, their turn's
// wrapper with them, and the one shown keeps its wrapper's box)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', rotation: 90, width: 40, height: 10, with: { On: 'False' } } },
    variants: [{ when: { state: 'hover' }, set: { 'tag.with': { On: 'True' } } }] };
  const library = { Tag: tag, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to turn a copied placed component in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({})); document.getElementById('stage').replaceChildren(s); });
      const boxes = () => call(tab, () => { const r = document.querySelector('#stage section > *'); return { root: Math.round(r.getBoundingClientRect().width), shown: [...r.querySelectorAll('[data-part="tag"]')].filter((x) => x.checkVisibility()).map((x) => x.getAttribute('data-pointer')), wrappers: [...r.querySelectorAll('[data-turn]')].filter((x) => x.getBoundingClientRect().width > 0).length }; });
      const rest = await boxes();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'hover' }]);
      const hovered = await boxes();
      ok('a pointer state\'s copy turned a quarter: one copy shown, one wrapper with a box, the root as wide as one turned copy',
        rest.shown.join() === 'rest' && hovered.shown.join() === 'hover' && rest.wrappers === 1 && hovered.wrappers === 1 && rest.root === 10 && hovered.root === 10, JSON.stringify([rest, hovered]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (third review of 2026-11-28: the self leg reads that copy once: a wrapper the sheet hides holds nothing drawn)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-copy-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', rotation: 90, width: 40, height: 10, with: { On: 'False' } } }, variants: [{ when: { state: 'hover' }, set: { 'tag.with': { On: 'True' } } }] });
    put(path.join(comps, 'card', 'figma.json'), { name: 'Card', id: '1:1', page: 'P', description: '', props: { State: { type: 'VARIANT', values: ['Rest', 'Hover'], default: 'Rest' } }, key: 'k1', default: { name: 'State=Rest', type: 'COMPONENT', w: 10, h: 40, sizing: 'HUG/HUG', children: [{ name: 'Tag', type: 'INSTANCE', w: 10, h: 40, rotation: 90, component: 'Tag' }] }, variants: [{ name: 'State=Rest' }, { name: 'State=Hover' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned copy in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'card', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'card.json');
      const ids = fs.existsSync(out) ? Object.keys(JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy) : null;
      ok('the self leg reads a pointer state\'s copy turned a quarter once: the copy hidden at its wrapper is not drawn', r.status === 0 && JSON.stringify(ids) === '["root","tag"]', JSON.stringify([r.status, ids, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17, S2 B1: a placed component turned a quarter and stretched between its parent's insets keeps its own size on
// that axis, as derive keeps it (QUARTER): a vertical slider's row of stops, 354 by 4 turned 90 and stretched top to
// bottom, was read with no height. Its sheet states it as CSS does: both insets and an auto size in a parent of a written
// length (CSS 2.2 §10.6.4), so the reader reads that room less both insets, confirmed by the box it renders (stretchedLength);
// one unturned and stretched still says no size on that axis, as derive drops it.
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-stretch-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'dots', 'contract.json'), { contract: 1, component: 'Dots', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 100, height: 4, background: '#000000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'dots', 'figma.json'), { name: 'Dots', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', w: 100, h: 4, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    put(path.join(comps, 'bare', 'contract.json'), { contract: 1, component: 'Bare', props: {}, anatomy: { root: { kind: 'container', width: 100, height: 6, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'bare', 'figma.json'), { name: 'Bare', id: '1:3', page: 'P', description: '', props: {}, key: 'k3', default: { name: 'Bare', type: 'COMPONENT', w: 100, h: 6, sizing: 'FIXED/FIXED', children: [] } });
    const turned = { kind: 'instance', parent: 'root', order: 0, component: 'Dots', with: { On: 'False' }, position: 'absolute', rotation: 90, width: 354, height: 4, absolute: { x: 20, y: 0, end: -330, bottom: 350 }, constraints: { horizontal: 'center', vertical: 'stretch' } };
    const flat = { kind: 'instance', parent: 'root', order: 1, component: 'Dots', with: { On: 'False' }, position: 'absolute', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 330 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    // (and one turned the other way, stretched across: its own width the insets leave, 30 between 10 and 4 in 44)
    const across = { kind: 'instance', parent: 'root', order: 2, component: 'Dots', with: { On: 'False' }, position: 'absolute', rotation: -90, width: 30, height: 4, absolute: { x: 10, y: 100, end: 4 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    // (and one as high as what it holds, pinned across: its sheet says fit-content, a menu under its field)
    const holds = { kind: 'instance', parent: 'root', order: 3, component: 'Bare', position: 'absolute', height: 'hug', absolute: { x: 0, y: 40, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 354, background: '#ffffff' }, turned, flat, across, holds }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 354, sizing: 'FIXED/FIXED', children: [{ name: 'Turned', type: 'INSTANCE', w: 354, h: 4, rotation: 90, component: 'Dots' }, { name: 'Flat', type: 'INSTANCE', w: 44, h: 4, component: 'Dots' }, { name: 'Across', type: 'INSTANCE', w: 30, h: 4, rotation: -90, component: 'Dots' }, { name: 'Holds', type: 'INSTANCE', w: 44, h: 6, component: 'Bare' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned, stretched part in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {};
      ok('a placed component turned a quarter and stretched by its insets keeps its own size on that axis, read from the sheet; one unturned and stretched says none there',
        r.status === 0 && a.turned && a.turned.height === 4 && a.turned.width === 354 && a.turned.constraints && a.turned.constraints.vertical === 'stretch' && a.flat && a.flat.width === undefined && a.flat.height === 4 && a.across && a.across.width === 30 && a.across.height === 4 && a.across.constraints && a.across.constraints.horizontal === 'stretch'
        && !(j.assisted || {})['design-hug'] && !(j.assisted || {})['design-size'],
        JSON.stringify([r.status, a.turned, a.flat, a.across, j && j.assisted, r.stderr.slice(-400)]));
      // (a menu under its field was read hugging on the design's word though its sheet wrote fit-content, 2026-12-23)
      ok('a placed component out of the flow whose sheet writes fit-content hugs by the code\'s own word, the design not asked',
        r.status === 0 && a.holds && a.holds.height === 'hug' && !JSON.stringify((j.assisted || {})['design-hug'] || []).includes('holds'), JSON.stringify([a.holds, j && j.assisted]));
      // 2026-12-17 (report 143b6516): drawn in a placed wrapper now (to-code placedTurn), its point and far edges read
      // back as derive writes them, by its own sizes (turnedBack), and its sizes from the wrapper's, swapped
      ok('…a placed part turned in its wrapper reads back its point and far edges as the contract states them, by its own sizes',
        r.status === 0 && (await import('node:util')).isDeepStrictEqual(a.turned.absolute, turned.absolute) && (await import('node:util')).isDeepStrictEqual(a.across.absolute, across.absolute),
        JSON.stringify([a.turned.absolute, a.across.absolute, a.across.constraints]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-18 (review of ca5a9a57): a frame placed absolute and pinned top and bottom writes no length; a part scaled
// inside it (50% of it, 25% down) resolves against the room its insets leave, 100.123 less 3.3 and 4.4, never the box
// Chrome rounds it to: its point read off that room, 23.11 of the contract's 23.106, not 23.09 off the box (writtenRoom)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'stretch-room-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const room = 100.123 - 3.3 - 4.4;
    const frame = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 10, height: room, absolute: { x: 4, y: 3.3, end: 30, bottom: 4.4 }, constraints: { horizontal: 'min', vertical: 'stretch' }, background: '#00ff00' };
    const line = { kind: 'container', parent: 'frame', order: 0, position: 'absolute', width: 2, height: room / 2, absolute: { x: 4, y: room / 4, end: 4, bottom: room / 4 }, constraints: { horizontal: 'min', vertical: 'scale' }, background: '#ff0000' };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 100.123, background: '#ffffff' }, frame, 'frame/line': line }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 100.123, sizing: 'FIXED/FIXED', children: [{ name: 'Frame', type: 'FRAME', w: 10, h: room, children: [{ name: 'Line', type: 'RECTANGLE', w: 2, h: room / 2 }] }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a part inside a stretched frame in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {}, l = a['frame/line'] || {};
      ok('a part scaled inside a frame stretched between two insets, in a positioned parent, resolves its share against the room the insets leave, not the frame\'s rounded box',
        r.status === 0 && a.frame && Math.abs(a.frame.height - room) < 0.005 && (a.frame.constraints || {}).vertical === 'stretch' && l.absolute && l.absolute.y === +(room / 4).toFixed(2) && Math.abs(l.height - room / 2) < 0.005,
        JSON.stringify([r.status, a.frame, l, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17 (report c0995e3f): a placed part turned a quarter and scaled is drawn in its placed wrapper, the wrapper's
// insets and size shares of the parent: read back, its own sizes from the wrapper's, swapped (its length the share of
// the parent's written length, shareOf), its point and far edge as the contract states them (and the far edge a scaled
// part's reading adds, centredEdges, by its own height as derive writes one: 354 - 27 - 4). And one turned in every
// combination but scaled only in one (On=True), whose wrapper is no box elsewhere (display: contents): there it places
// itself and reads back as the contract states it, its constraints in each
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process'), { isDeepStrictEqual } = await import('node:util');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'turned-scale-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const scaled = { kind: 'container', parent: 'root', order: 0, position: 'absolute', rotation: 90, width: 300, height: 4, absolute: { x: 20, y: 27, end: -276 }, constraints: { horizontal: 'center', vertical: 'scale' }, background: '#ff0000' };
    const late = { kind: 'container', parent: 'root', order: 1, position: 'absolute', rotation: 90, width: 100, height: 4, absolute: { x: 4, y: 20, end: -60 }, constraints: { horizontal: 'max', vertical: 'min' }, background: '#0000ff' };
    put(path.join(comps, 'rail', 'contract.json'), { contract: 1, component: 'Rail', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 44, height: 354, background: '#ffffff' }, scaled, late }, variants: [{ when: { on: true }, set: { 'late.constraints': { horizontal: 'max', vertical: 'scale' } } }] });
    put(path.join(comps, 'rail', 'figma.json'), { name: 'Rail', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 44, h: 354, sizing: 'FIXED/FIXED', children: [{ name: 'Scaled', type: 'RECTANGLE', w: 300, h: 4, rotation: 90 }, { name: 'Late', type: 'RECTANGLE', w: 100, h: 4, rotation: 90 }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a turned, scaled part in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'rail', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'rail.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {}, vs = j ? j.contract.variants || [] : [];
      ok('a placed part turned a quarter and scaled reads back from its wrapper its own sizes, its point and far edge, and its constraints, as the contract states them',
        r.status === 0 && a.scaled && a.scaled.width === 300 && a.scaled.height === 4 && isDeepStrictEqual(a.scaled.absolute, { ...scaled.absolute, bottom: 323 }) && isDeepStrictEqual(a.scaled.constraints, scaled.constraints),
        JSON.stringify([r.status, a.scaled, r.stderr.slice(-400)]));
      ok('…one whose wrapper this combination does not draw places itself and is read so; scaled in the other, its constraints read there',
        a.late && isDeepStrictEqual(a.late.absolute, late.absolute) && a.late.width === 100 && a.late.height === 4 && isDeepStrictEqual(a.late.constraints, late.constraints)
        && vs.some((v) => v.when && v.when.on === true && isDeepStrictEqual((v.set || {})['late.constraints'], { horizontal: 'max', vertical: 'scale' })),
        JSON.stringify([a.late, vs]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-17 (report 143b6516): a part placed out of the flow, turned a quarter and stretched top to bottom (a vertical
// slider's row of stops, 354 by 4 turned 90 in a 44 by 354 box) is stretched by Figma on its parent's axes: made 100
// taller, its length grows to 454 and its thickness stays 4 (figma-fact:turned-stretch-grows-length). Drawn in Chrome
// from the sheet and the markup to-code and to-markup write, made taller and wider, it stands where Figma's box does: 4
// wide at 20, from the top to the bottom, its length the parent's. Insets on the unturned box (the sheet before) grew
// its thickness instead, as a transform lays out nothing (css-transforms-1 §3, https://www.w3.org/TR/css-transforms-1/).
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { BASE } = await import('./to-code.mjs');
  const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', rotation: 90, width: 354, height: 4, absolute: { x: 20, y: 0, end: -330, bottom: 350 }, constraints: { horizontal: 'center', vertical: 'stretch' }, background: '#ff0000' };
  // (and one turned the other way, stretched across: its thickness then the wrapper's width, 4 between 10 and 30 in 44)
  const across = { kind: 'container', parent: 'root', order: 1, position: 'absolute', rotation: -90, width: 30, height: 4, absolute: { x: 10, y: 100, end: 4 }, constraints: { horizontal: 'stretch', vertical: 'min' }, background: '#0000ff' };
  const c = { contract: 1, component: 'Rail', props: {}, anatomy: { root: { kind: 'container', width: 44, height: 354, layout: { direction: 'column', gap: 0 } }, stops, across }, variants: [] };
  const naming = { kind: 'class', prefix: 'ds-', part: '__' }, css = toCss(c, 'rail', { naming });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a turned, stretched part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      // (the markup as to-markup draws it, each turned part in its wrapper: the self-read case above reads it so)
      await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>body{margin:0}${BASE}${css}</style><div class="ds-rail"><div data-turn="stops"><div class="ds-rail__stops"></div></div><div data-turn="across"><div class="ds-rail__across"></div></div></div>`)}`);
      const got = await call(tab, () => { const p = document.querySelector('.ds-rail'), box = (q) => { const r = document.querySelector(q).getBoundingClientRect(), o = p.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height].map((v) => Math.round(v * 100) / 100); };
        const out = { design: [box('.ds-rail__stops'), box('.ds-rail__across')] };
        p.style.blockSize = '454px'; p.style.inlineSize = '64px'; out.resized = [box('.ds-rail__stops'), box('.ds-rail__across')];
        return out; });
      // covers to-code: constraint-stretch
      ok('a placed part turned a quarter and stretched stands where Figma\'s box does, and grows its length with the parent, never its thickness',
        JSON.stringify(got.design) === JSON.stringify([[20, 0, 4, 354], [10, 100, 4, 30]]) && JSON.stringify(got.resized) === JSON.stringify([[30, 0, 4, 454], [10, 100, 24, 30]]), JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// 2026-12-17 (report c0995e3f): every constraint of a layer turned a quarter acts on its turned box on its parent's axes
// (figma-fact:turned-constraints-on-parent-axes): a row of stops 300 by 4 turned 90 at 20, 27 in a 44 by 354 box, centred
// across and scaled top to bottom, in an instance made 64 by 454 stands at 30, 34.63, 4 by 384.75 (27 and 300 scaled by
// 454/354); stretched instead, 4 by 400 at 30, 27. Turned by one variant (an orientation) and scaled or stretched by
// another (a fit), Chrome draws the combination's sheet so, within the 1/64 px it lays out in
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { BASE } = await import('./to-code.mjs');
  const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 'fill', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 20 }, constraints: { horizontal: 'stretch', vertical: 'center' }, background: '#ff0000' };
  const props = { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' }, fit: { type: 'enum', values: ['hug', 'fill'], default: 'hug', figma: 'Fit' } };
  const rail = (vertical) => ({ contract: 1, component: 'Rail', props, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 354, height: 44 }, stops },
    variants: [{ when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'root.width': 44, 'root.height': 354, 'stops.rotation': 90, 'stops.width': 300, 'stops.height': 4, 'stops.absolute': { x: 20, y: 27, end: -276, bottom: 323 }, 'stops.constraints': { horizontal: 'center', vertical: 'min' } } },
      { when: { fit: 'fill' }, set: { 'stops.constraints': { horizontal: 'center', vertical } } }] });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a turned, scaled part in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const drawnAt = async (vertical) => {
        const css = toCss(rail(vertical), 'rail', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
        await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>body{margin:0}${BASE}${css}</style><div class="ds-rail" data-orientation="vertical" data-fit="fill"><div data-turn="stops"><div class="ds-rail__stops"></div></div></div>`)}`);
        return call(tab, () => { const p = document.querySelector('.ds-rail'), box = () => { const r = document.querySelector('.ds-rail__stops').getBoundingClientRect(), o = p.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.width, r.height]; };
          const design = box(); p.style.blockSize = '454px'; p.style.inlineSize = '64px'; return { design, resized: box() }; });
      };
      const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1 / 64 + 0.005);
      const sc = await drawnAt('scale'), st = await drawnAt('stretch'), f = 454 / 354;
      // covers to-code: constraint-scale
      ok('a placed part turned by one variant and scaled by another stands where Figma\'s turned box does, and scales its length with the parent, never its thickness',
        near(sc.design, [20, 27, 4, 300]) && near(sc.resized, [30, 27 * f, 4, 300 * f]), JSON.stringify(sc));
      ok('…stretched by the other, it grows its length by the parent\'s growth', near(st.design, [20, 27, 4, 300]) && near(st.resized, [30, 27, 4, 400]), JSON.stringify(st));
    } finally { await browser.close(); }
  }
}
// 2026-11-29: on the self leg a drawing is read from the page's own markup (drawnShape): an ellipse and a rectangle drawn
// as empty aria-hidden boxes come back graphics with no assist, the rectangle named by its structure; a fixed root, which to-code
// writes at 100% of its host, fills the room, so its canvas is the room's, still borrowed
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-shape-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'marks', 'contract.json'), { contract: 1, component: 'Marks', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 }, width: 40, height: 10, background: '#ffffff' }, dot: { kind: 'graphic', shape: 'ellipse', parent: 'root', order: 0, width: 8, height: 8, background: '#000000' }, bar: { kind: 'graphic', shape: 'rectangle', parent: 'root', order: 1, width: 10, height: 4, background: '#ff0000' } }, variants: [{ when: { on: true }, set: { 'root.background': '#eeeeee' } }] });
    put(path.join(comps, 'marks', 'figma.json'), { name: 'Marks', id: '1:1', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'On=False', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'ELLIPSE', w: 8, h: 8 }, { name: 'Bar', type: 'RECTANGLE', w: 10, h: 4 }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read drawn shapes in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'marks', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'marks.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = j ? j.contract.anatomy : {};
      // covers from-code: vector-shape
      // (2026-12-11, S2 NG-b: a root laid out at a drawn width is written at it, so its width is its own sheet's and nothing
      // is taken from the room it is read in)
      ok('the self leg reads an empty aria-hidden ellipse and rectangle as graphics from the page, the rectangle by its structure, borrowing nothing of either; a root at its drawn width takes nothing from the room',
        r.status === 0 && a.dot && a.dot.kind === 'graphic' && a.dot.shape === 'ellipse' && a.bar && a.bar.kind === 'graphic' && a.bar.shape === 'rectangle'
        && !(j.assisted || {})['design-shape'] && !(j.assisted || {})['design-kind'] && !(j.assisted || {})['design-room'] && a.root.width === 40,
        JSON.stringify([r.status, a.dot, a.bar, a.root && a.root.width, j && j.assisted, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (review of 2026-11-29: on the self leg a prop's design name, isBold where the convention says Is bold, is read from the
// module's label end to end: declared as prop-names, never in assisted)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-names-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'pill', 'contract.json'), { contract: 1, component: 'Pill', props: { isBold: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'isBold' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' } }, variants: [{ when: { isBold: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'pill', 'figma.json'), { name: 'Pill', id: '1:1', page: 'P', description: '', props: { isBold: { type: 'VARIANT', values: ['false', 'true'], default: 'false' } }, key: 'k1', default: { name: 'isBold=false', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [] }, variants: [{ name: 'isBold=false' }, { name: 'isBold=true' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a prop\'s name from the module in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pill', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pill.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      ok('the self leg names a prop from the module\'s label: declared prop-names, nothing assisted by joined-names',
        r.status === 0 && j && j.asFigma.props.isBold && j.asFigma.props.isBold.figma === 'isBold' && (j.declared || []).includes('prop-names') && !(j.assisted || {})['joined-names']
        && !Object.values(j.assisted || {}).flat().some((f) => /^props\.isBold\.figma$/.test(f)),
        JSON.stringify([r.status, j && j.asFigma.props, j && j.declared, j && j.assisted, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-19: a text whose fills stack (an opaque one under a translucent token) is written by css.mjs as background
// layers clipped to its glyphs (browser-fact:background-clip-text-unprefixed) and read back as that fill list, bottom
// up, each named by its token: no row on its colour
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const { roundTrip } = await import('./to-figma.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const spec = { name: 'Hint', id: '9:9', props: {}, variants: [{ name: 'Hint', type: 'COMPONENT', w: 200, h: 30, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ type: 'TEXT', name: 'Label', text: 'Helper text', w: 150, h: 26, x: 0, y: 0, textStyle: 'literal', fontSize: 20, fills: ['#d9d9d9', '#16161640'] }] }] };
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a text whose fills stack (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'text-fills-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
      put(path.join(repo, 'styles', '_tokens.scss'), ':root { --text-disabled: #16161640; }\n');
      put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n'); put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
      put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), { collections: { Text: { modes: ['Light'], values: { Light: { 'Text/disabled': '#16161640' } } } }, textStyles: [] });
      put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const contract = derive(spec);
      const [, t] = Object.entries(contract.anatomy).find(([, e]) => e.kind === 'text');
      t.typography = 'literal 20/26 regular Kit Sans'; t.color = ['#d9d9d9', 'Text/disabled'];
      put(path.join(comps, 'hint', 'contract.json'), contract); put(path.join(comps, 'hint', 'figma.json'), spec);
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'hint', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'hint.json');
      const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null;
      const label = got && Object.values(got.anatomy).find((e) => e.kind === 'text'), rows = got ? roundTrip(contract, got, { layoutUnit: true }).rows : null;
      // covers from-code: text-fill
      ok('the self leg reads a text whose fills stack, written as background layers clipped to its glyphs, back as the fill list in its token: no row on its colour',
        r.status === 0 && !!label && Array.isArray(label.color) && label.color.length === 2 && label.color[1] === 'Text/disabled' && /^(#d9d9d9|rgba?\(217, 217, 217(, 1)?\))$/i.test(label.color[0]) && !rows.some((x) => /^label\.(color|background)$/.test(x.at)),
        JSON.stringify([r.status, label, rows, r.stderr.slice(-600)]));
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  }
}
// 2026-11-30: on the self leg a prop the markup renames off an HTML attribute's name (title as titleOption; type, no
// attribute of a <div>, keeps its own) is keyed by the contract key the module's label says (declaredKeys), a derive key beside it (showType, named type) left,
// and a graphic the sheet sizes as a share of its icon (5.7 of 16, which Chrome renders 5.6875) is read at that share
// (shareOf): declared prop-keys, nothing assisted by joined-prop or design-size, end to end
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-keys-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'fold', 'contract.json'), { contract: 1, component: 'Fold', props: { title: { type: 'boolean', default: true, figma: 'Title', shows: ['bar'] }, showType: { type: 'boolean', default: true, figma: 'type', shows: ['chevron'] }, title_2: { type: 'boolean', default: true, figma: 'Title', shows: ['chevron'] }, type: { type: 'enum', values: ['plain', 'loud'], default: 'plain', axis: true, figmaValues: ['Plain', 'Loud'], figma: 'Type' }, bare: { type: 'boolean', figma: 'Bare' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 16, background: '#000000' }, bar: { kind: 'container', parent: 'root', order: 0, width: 8, height: 16, background: '#00ff00' },
        chevron: { kind: 'container', parent: 'root', order: 1, width: 16, height: 16 }, dot: { kind: 'container', parent: 'root', order: 2, width: 14.666667, height: 13.333333, background: '#0000ff' }, speck: { kind: 'container', parent: 'root', order: 3, width: 0.001, height: 16 }, 'chevron/vector': { kind: 'graphic', parent: 'chevron', order: 0, width: 10, height: 5.7, absolute: { x: 3, y: 5.3 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' } },
      variants: [{ when: { type: 'loud' }, set: { 'root.background': '#ff0000' } }, { when: { bare: true }, set: { 'root.background': '#00ff00' } }] });
    put(path.join(comps, 'fold', 'figma.json'), { name: 'Fold', id: '1:1', page: 'P', description: '', props: { 'Title#1:0': { type: 'BOOLEAN', default: true }, 'type#2:0': { type: 'BOOLEAN', default: true }, 'Title#3:0': { type: 'BOOLEAN', default: true }, Type: { type: 'VARIANT', values: ['Plain', 'Loud'], default: 'Plain' } }, key: 'k1', default: { name: 'Type=Plain', type: 'COMPONENT', w: 40, h: 16, sizing: 'FIXED/FIXED', children: [{ name: 'Bar', type: 'FRAME', w: 8, h: 16 }, { name: 'Chevron', type: 'FRAME', w: 16, h: 16, children: [{ name: 'Vector', type: 'VECTOR', w: 10, h: 5.7 }] }, { name: 'Dot', type: 'FRAME', w: 14.666667, h: 13.333333 }, { name: 'Speck', type: 'FRAME', w: 0.001, h: 16 }] }, variants: [{ name: 'Type=Plain' }, { name: 'Type=Loud' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to key a renamed prop and size a shared graphic in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'fold', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'fold.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      const v = j && j.asFigma.anatomy['chevron/vector'];
      ok('the self leg keys a prop renamed off an HTML attribute\'s name by the contract key its label says: declared prop-keys, nothing assisted by joined-prop; a derive key beside it whose name camel-cases to another\'s (showType, named type) stays, and one derive numbered (a second Title\'s title_2) is read under its own key',
        r.status === 0 && j && j.asFigma.props.type && j.asFigma.props.type.code === 'type' && j.asFigma.props.title && j.asFigma.props.title.code === 'titleOption' && j.asFigma.props.showType && j.asFigma.props.showType.code === 'showType' && j.asFigma.props.title_2 && j.asFigma.props.title_2.code === 'title_2' && j.asFigma.props.title_2.figma === 'Title'
        && (j.declared || []).includes('prop-keys') && !(j.assisted || {})['joined-prop'],
        JSON.stringify([r.status, j && j.asFigma.props, j && j.declared, j && j.assisted, r.stderr.slice(-400)]));
      // (a boolean the contract states no default for: a render starts it at off, which is no default of its)
      const bare = j && j.asFigma.props.bare;
      ok('the self leg reads a boolean its contract gives no default with none, in the shaped contract and the reading, and says so; one with a default keeps it',
        !!bare && bare.type === 'boolean' && !('default' in bare) && !('undefaulted' in bare) && (j.notes || []).filter((x) => /^bare: the contract states no default for it/.test(x)).length === 1
        && j.asFigma.props.title.default === true && !(j.notes || []).some((x) => /^title.*states no default/.test(x))
        && j.asFigma.variants.some((v) => v.when.bare === true && v.set['root.background'] === 'rgba(0, 255, 0, 1)') && !j.asFigma.variants.some((v) => v.when.bare === false),
        JSON.stringify([r.status, bare, j && j.notes, j && Object.keys(j), j && j.asFigma.variants, r.stderr.slice(-300)]));
      // covers from-code: css-percent-size
      ok('the self leg reads a graphic the sheet sizes as a share of its icon at that share (5.7 of 16, not the 5.69 Chrome lays it out at): nothing assisted by design-size',
        !!v && v.height === 5.7 && v.width === 10 && !(j.assisted || {})['design-size'], JSON.stringify([v, j && j.assisted]));
      // 2026-12-10: a library retaken at six decimals; its sheet writes 14.666667 as 0.9166666688rem, which Chrome serves at
      // six significant digits, 0.916667rem (probed 2026-12-11)
      const dot = j && j.asFigma.anatomy.dot;
      ok('the self leg keeps a written size as Chrome serves it (14.666672 of 0.916667rem), never the design\'s 14.666667 in its place: nothing assisted by design-size',
        !!dot && dot.width === 14.666672 && dot.height === 13.333328 && !(j.assisted || {})['design-size'], JSON.stringify([dot, j && j.assisted]));
      // 2026-12-11: a Figma frame 0.001 wide, written 0.0000625rem, which Chrome serialises 6.25e-05rem
      const speck = j && j.asFigma.anatomy.speck;
      ok('the self leg reads a frame 0.001 wide, its length serialised in scientific notation (6.25e-05rem), as that width: nothing assisted by design-size',
        !!speck && speck.width === 0.001 && speck.height === 16 && !(j.assisted || {})['design-size'], JSON.stringify([speck, j && j.assisted]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-11 (S2 F21): a vector's corners rounded vertex by vertex are drawn as arcs in its clip and read back as its
// vertices and radii (rules.mjs roundPaths, unroundPaths); and a part placed and sized as a share of a parent of a
// six-decimal size is read at that share of the parent as its sheet writes it, never of the parent's two-decimal reading
// nor the box Chrome lays out in 1/64 px against a block laid out so too (a spotlight's lightning, 31.304611 read 31.28,
// 38.621063 read 38.59, design-size taking the design's)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-geometry-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const tri = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }];
    put(path.join(comps, 'bolt', 'contract.json'), { contract: 1, component: 'Bolt', props: {},
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 64, height: 48, background: '#000000' }, frame: { kind: 'container', parent: 'root', order: 0, width: 37.338863, height: 39.231953 },
        'frame/speck': { kind: 'graphic', parent: 'frame', order: 0, width: 0.286924, height: 0.491484, absolute: { x: 0, y: 31.304611 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        'frame/mid': { kind: 'graphic', parent: 'frame', order: 2, width: 0.792776, height: 1.655045, absolute: { x: 0.850063, y: 37.576912 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        'frame/tall': { kind: 'graphic', parent: 'frame', order: 1, width: 23.667158, height: 38.621063, absolute: { x: 13.671704, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ffffff' },
        carat: { kind: 'graphic', parent: 'root', order: 1, width: 15, height: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tri, background: '#ffffff' } }, variants: [] });
    put(path.join(comps, 'bolt', 'figma.json'), { name: 'Bolt', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Bolt', type: 'COMPONENT', w: 64, h: 48, sizing: 'FIXED/FIXED', children: [{ name: 'Frame', type: 'FRAME', w: 37.338863, h: 39.231953, children: [{ name: 'Speck', type: 'VECTOR', w: 0.286924, h: 0.491484 }, { name: 'Tall', type: 'VECTOR', w: 23.667158, h: 38.621063 }, { name: 'Mid', type: 'VECTOR', w: 0.792776, h: 1.655045 }] }, { name: 'Carat', type: 'VECTOR', w: 15, h: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tri }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a vector\'s rounded corners and a share of a six-decimal parent in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'bolt', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'bolt.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = (j && j.asFigma.anatomy) || {};
      // (a clip's numbers come back as Chrome keeps them, single precision: the vertex to a ten-thousandth)
      const at4 = (ps) => (ps || []).map((p) => ({ ...p, data: p.data.replace(/-?\d*\.?\d+/g, (x) => String(+(+x).toFixed(4) + 0)) }));
      // covers to-code,from-code: vector-shape
      ok('the self leg reads a vector\'s corners rounded vertex by vertex back off the arcs its clip draws: its vertices and radii, its radius mixed, its paths the design\'s',
        r.status === 0 && !!a.carat && JSON.stringify(a.carat.vertexRadii) === '[[7.5,0,1]]' && a.carat.radius === 'mixed' && JSON.stringify(at4(a.carat.paths)) === JSON.stringify(tri), JSON.stringify([r.status, a.carat, r.stderr.slice(-400)]));
      // covers from-code: css-percent-size
      ok('the self leg reads a part placed and sized as a share of a six-decimal parent at that share of the parent as written: its point and size kept as read, the design\'s to the compare (sameAsRead), never written in their place, nothing assisted by design-size',
        !!a['frame/speck'] && !!a['frame/tall'] && sameAsRead(a['frame/speck'].absolute.y, 31.304611) && a['frame/tall'].height === 38.62 && a['frame/speck'].height === 0.49 && !!a['frame/mid'] && a['frame/mid'].height === 1.66
        && [[a['frame/tall'].height, 38.621063], [a['frame/speck'].height, 0.491484], [a['frame/mid'].height, 1.655045]].every(([x, y]) => sameAsRead(x, y)) && !(j.assisted || {})['design-size'],
        JSON.stringify([a['frame/speck'], a['frame/tall'], a['frame/mid'], j && j.assisted]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-20 (S2 a-spot round 6): a placed component's own vector mask stretched over an instance scaled from it (a 14 by
// 24 flag at 10.5 by 18) reads as the walk records that part: its corners in the instance's pixels and no paths, so the
// pair draws through the placed component; before, the main's paths beside radii in box pixels, a pair that draws wrong
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mask-placed-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
  put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
  put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
  put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  const flag = [{ windingRule: 'NONZERO', data: 'M 0 24 L 0 0 L 14 0 L 14 13 L 1.5 13 L 1.5 24 L 0 24 Z' }], fr = [[14, 0, 2], [14, 13, 2]];
  put(path.join(comps, 'tele', 'contract.json'), { contract: 1, component: 'Tele', props: {}, anatomy: { root: { kind: 'container', width: 14, height: 24 },
    flag: { kind: 'graphic', parent: 'root', order: 0, width: 14, height: 24, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, radius: 'mixed', vertexRadii: fr, paths: flag, background: '#ff0000' } }, variants: [] });
  put(path.join(comps, 'tele', 'figma.json'), { name: 'Tele', id: '1:2', page: 'P', description: '', props: {}, key: 'k2', default: { name: 'Tele', type: 'COMPONENT', w: 14, h: 24, sizing: 'FIXED/FIXED', children: [{ name: 'Flag', type: 'VECTOR', w: 14, h: 24, radius: 'mixed', vertexRadii: fr, paths: flag }] }, variants: [] });
  put(path.join(comps, 'host', 'contract.json'), { contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 40, background: '#000000' },
    tele: { kind: 'instance', parent: 'root', order: 0, component: 'Tele', key: 'k2', width: 10.5, height: 18 },
    'tele/flag': { kind: 'graphic', parent: 'tele', order: 0, width: 10.5, height: 18, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, radius: 'mixed', vertexRadii: [[10.5, 0, 1.5], [10.5, 9.75, 1.5]], background: '#ff0000' } }, variants: [] });
  put(path.join(comps, 'host', 'figma.json'), { name: 'Host', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Host', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', children: [{ name: 'Tele', type: 'INSTANCE', w: 10.5, h: 18, children: [{ name: 'Flag', type: 'VECTOR', w: 10.5, h: 18 }] }] }, variants: [] });
  try {
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed component\'s stretched mask in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'host', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'host.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, f = ((j && j.asFigma.anatomy) || {})['tele/flag'];
      // covers to-code,from-code: vector-shape
      ok('the self leg reads a placed component\'s mask stretched over a smaller instance as the walk records it: its radii in the instance\'s pixels, no paths, nothing assisted',
        r.status === 0 && !!f && JSON.stringify(f.vertexRadii) === '[[10.5,0,1.5],[10.5,9.75,1.5]]' && f.radius === 'mixed' && f.paths === undefined && !Object.keys(j.assisted || {}).length, JSON.stringify([r.status, f, j && j.assisted, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-12-11 (S2 F25): a vector no clip or mask can draw, an open path or a stroke along it, is drawn as an inline SVG
// of its own paths (to-markup's svg data-vector, css.mjs's fill and stroke on it) and read back off it: its paths, its
// corners rounded vertex by vertex, its fill and its stroke, centred as Figma strokes an open path whatever it records
// (figma-fact:open-path-stroke-centred); before, its paths, radii and the stroke's line were said unread
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vector-svg-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const wave = [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], tip = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }], hair = [{ windingRule: 'NONE', data: 'M 0 0 L 12 6' }];
    put(path.join(comps, 'pin', 'contract.json'), { contract: 1, component: 'Pin', props: {},
      anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 }, width: 80, height: 20, background: '#000000' },
        wave: { kind: 'graphic', parent: 'root', order: 0, width: 20, height: 4, paths: wave, border: { color: '#ff0000', width: 2, cap: 'round' } },
        tip: { kind: 'graphic', parent: 'root', order: 1, width: 15, height: 9, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], paths: tip, background: '#ffffff', border: { color: '#00ff00', width: 1, align: 'center' } },
        hair: { kind: 'graphic', parent: 'root', order: 2, width: 12, height: 6, paths: hair },
        dots: { kind: 'graphic', parent: 'root', order: 3, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, dash: [4, 2.5] } },
        bend: { kind: 'graphic', parent: 'root', order: 4, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, join: 'bevel' } }, spike: { kind: 'graphic', parent: 'root', order: 5, width: 12, height: 6, paths: hair, border: { color: '#0000ff', width: 1, strokeMiterLimit: 10 } } }, variants: [] });
    put(path.join(comps, 'pin', 'figma.json'), { name: 'Pin', id: '1:1', page: 'P', description: '', props: {}, key: 'k1', default: { name: 'Pin', type: 'COMPONENT', w: 80, h: 20, sizing: 'FIXED/FIXED', children: [{ name: 'Wave', type: 'VECTOR', w: 20, h: 4 }, { name: 'Tip', type: 'VECTOR', w: 15, h: 9 }, { name: 'Hair', type: 'VECTOR', w: 12, h: 6 }, { name: 'Dots', type: 'VECTOR', w: 12, h: 6 }, { name: 'Bend', type: 'VECTOR', w: 12, h: 6 }, { name: 'Spike', type: 'VECTOR', w: 12, h: 6 }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a vector drawn as an SVG in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pin', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pin.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, a = (j && j.asFigma.anatomy) || {};
      const at4 = (ps) => (ps || []).map((p) => ({ ...p, data: p.data.replace(/-?\d*\.?\d+/g, (x) => String(+(+x).toFixed(4) + 0)) }));
      // covers to-code,from-code: vector-shape stroke-cap
      ok('the self leg reads an open stroked vector drawn as an SVG back: its paths, its stroke\'s colour, width and round ends, centred, and no fill',
        r.status === 0 && !!a.wave && JSON.stringify(at4(a.wave.paths)) === JSON.stringify(wave) && !!a.wave.border && a.wave.border.width === 2 && a.wave.border.cap === 'round' && a.wave.border.align === 'center' && /^(#ff0000|rgba?\(255, 0, 0(, 1)?\))$/i.test(a.wave.border.color) && a.wave.background === undefined && a.wave.icon === undefined && !a.wave.asset,
        JSON.stringify([r.status, a.wave, r.stderr.slice(-600)]));
      ok('the self leg reads a closed vector with a centred stroke drawn as an SVG back: its corners rounded vertex by vertex, radius mixed, its fill and stroke',
        !!a.tip && JSON.stringify(a.tip.vertexRadii) === '[[7.5,0,1]]' && a.tip.radius === 'mixed' && JSON.stringify(at4(a.tip.paths)) === JSON.stringify(tip) && /^(#ffffff|rgba?\(255, 255, 255(, 1)?\))$/i.test(a.tip.background) && !!a.tip.border && a.tip.border.align === 'center' && a.tip.border.width === 1,
        JSON.stringify(a.tip));
      ok('the self leg reads an open vector that paints nothing back as its paths alone', !!a.hair && JSON.stringify(at4(a.hair.paths)) === JSON.stringify(hair) && a.hair.border === undefined && a.hair.background === undefined, JSON.stringify(a.hair));
      // (its dash read threw: no case held one, and no stored contract does, 2026-12-22)
      ok('the self leg reads an open vector with a dashed stroke back, its dashes in px as the design gives them', !!a.dots && !!a.dots.border && JSON.stringify(a.dots.border.dash) === '[4,2.5]' && a.dots.border.width === 1, JSON.stringify(a.dots));
      // (written with no browser to run it, 2026-12-23: what each comes to is held by the cases on svgStroke above)
      ok('the self leg reads an open vector\'s bevel join and its miter limit back, and neither on one that states none', !!a.bend && !!a.bend.border && a.bend.border.join === 'bevel' && !('strokeMiterLimit' in a.bend.border) && !!a.spike && !!a.spike.border && a.spike.border.strokeMiterLimit === 10 && !('join' in a.spike.border) && !!a.dots && !!a.dots.border && !('join' in a.dots.border) && !('strokeMiterLimit' in a.dots.border), JSON.stringify([a.bend, a.spike]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (review of 2026-11-30: on the self leg a swap and the icon it places are read from the module's label end to end: declared
// as prop-swaps and glyph-instances, no field of either assisted; a component with no text, so no face is asked for)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-swaps-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'chip', 'contract.json'), { contract: 1, component: 'Chip', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] }, isOn: { type: 'boolean', default: false, axis: true, figmaValues: ['false', 'true'], figma: 'isOn' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' }, icon: { kind: 'instance', parent: 'root', order: 0, component: 'Icons/star', key: 'ks', width: 10, height: 10 } }, variants: [{ when: { isOn: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'chip', 'figma.json'), { name: 'Chip', id: '1:1', page: 'P', description: '', props: { isOn: { type: 'VARIANT', values: ['false', 'true'], default: 'false' }, 'Icon#1:0': { type: 'INSTANCE_SWAP', default: '9:9' } }, key: 'k1',
      default: { name: 'isOn=false', type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Icon', type: 'INSTANCE', w: 10, h: 10, component: 'Icons/star', key: 'ks' }] }, variants: [{ name: 'isOn=false' }, { name: 'isOn=true' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a swap from the module in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'chip', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'chip.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      const icon = j && j.asFigma.anatomy.icon, swap = j && Object.values(j.asFigma.props).find((q) => q.code === 'icon');
      // covers from-code: instance-swap nested-instance
      ok('the self leg reads a swap and its icon from the module\'s label: declared prop-swaps and glyph-instances, nothing assisted by design-swaps or icon-as-instance',
        r.status === 0 && !!swap && swap.type === 'instance' && swap.figma === 'Icon' && JSON.stringify(swap.swaps) === '["icon"]' && icon && icon.kind === 'instance' && icon.component === 'Icons/star' && icon.key === 'ks'
        && (j.declared || []).includes('prop-swaps') && (j.declared || []).includes('glyph-instances') && !(j.assisted || {})['design-swaps'] && !(j.assisted || {})['icon-as-instance'],
        JSON.stringify([r.status, j && j.asFigma.props, icon, j && j.declared, j && j.assisted, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (second review of 2026-11-29: text drawn in a face the project does not serve is a finding about the project, exit 3
// with its kind, never a broken run: eval's three-failures stop then depended on which components ran first)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-refused-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: '#000000' }, label: { kind: 'text', parent: 'root', content: 'Tag', fontFamily: 'Kit Sans', fontSize: 12 } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', children: [{ name: 'Label', type: 'TEXT', characters: 'Tag' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read text in an unserved face in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'tag', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      ok('the self leg refuses text the project\'s faces do not draw as a finding: exit 3, its kind last (faces-unserved)', r.status === 3 && /faces do not draw.*\[refused: faces-unserved\]\s*$/.test(r.stderr), JSON.stringify([r.status, r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (2026-12-10: a glyph the project's served face lacks, a password field's "●" in carbon's IBM Plex Sans, refused the whole
// component as faces-unserved, so the self leg read twice came back 39 of 40: the project's fact is read and said on the
// reading, the same whether the page drew it or the read cache answered)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'faces-lack-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n');
    put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: '#000000' }, label: { kind: 'text', parent: 'root', content: 'Tag ●', typography: 'literal 12/16 regular Kit Sans' } }, variants: [{ when: { on: true }, set: { 'root.background': '#ff0000' } }] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: { On: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k2', default: { name: 'On=False', type: 'COMPONENT', children: [{ name: 'Label', type: 'TEXT', characters: 'Tag ●' }] }, variants: [{ name: 'On=False' }, { name: 'On=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a glyph the project\'s face lacks in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'tag.json');
      const read = (cache) => { const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'tag', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: cache } }); const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null; fs.rmSync(out, { force: true }); return { r, notes: ((j && j.notes) || []).filter((x) => /glyph the project's faces lack/.test(x)) }; };
      const live = read('off'), first = read('on'), kept = read('on');
      ok('a glyph the project\'s served face lacks is read, not refused, and said on the reading by the character it lacks', live.r.status === 0 && live.notes.length === 1 && /no face the project serves of .*Kit Sans.* has a glyph for "●" \(U\+25CF\)/.test(live.notes[0]), JSON.stringify([live.r.status, live.notes, live.r.stderr.slice(-400)]));
      ok('…said the same where the read cache answered the render and the page never drew it', first.r.status === 0 && kept.r.status === 0 && /0 combination\(s\) asked of the page/.test(kept.r.stdout) && JSON.stringify(kept.notes) === JSON.stringify(live.notes) && JSON.stringify(first.notes) === JSON.stringify(live.notes), JSON.stringify([first.notes, kept.notes, kept.r.stdout.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (report 75ea7e06, 2026-12-22: a default's stand-in words were measured too: "baT" loses the T-a kerning pair, so a tab
// 55.34 wide read 56.25; here a "*", said twice by its stand-in, read twice as wide)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs'), { serveSite } = await import('./served.mjs');
  const { markStandIns, standInAttrs, wordsAsDrawn, wordNodes } = await import('./from-code.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'own-words-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n');
    put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    // a ripple laid out by the root's width, so its own is the words' (12px a character); and a text prop bound to no
    // layer, which the markup carries as an attribute only where it is given otherwise than its default: so in the
    // stand-in's build alone, where the read stopped (11 of carbon's components, 2026-12-22)
    put(path.join(comps, 'mark', 'contract.json'), { contract: 1, component: 'Mark', props: { label: { type: 'string', default: '*', figma: 'Label', sets: ['label'] }, note: { type: 'string', default: 'Note', figma: 'Note' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 'hug', height: 16, background: '#000000' },
      label: { kind: 'text', parent: 'root', order: 0, content: '{label}', typography: 'literal 12/16 regular Kit Sans' },
      ripple: { kind: 'graphic', parent: 'root', order: 1, shape: 'ellipse', width: 12, height: 16, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#ff0000' } }, variants: [] });
    put(path.join(comps, 'mark', 'figma.json'), { name: 'Mark', id: '1:2', page: 'P', description: '', props: { Label: { type: 'TEXT', default: '*' }, Note: { type: 'TEXT', default: 'Note' } }, key: 'k2', default: { name: 'Mark', type: 'COMPONENT', w: 12, h: 16, children: [{ name: 'Label', type: 'TEXT', characters: '*' }, { name: 'Ripple', type: 'ELLIPSE', w: 12, h: 16 }] }, variants: [] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to measure a text\'s own words in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'mark', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'mark.json'), j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, A = (j && j.asFigma.anatomy) || {};
      ok('the self leg measures a text\'s default in its own words, never its stand-in\'s, and still reads it bound to its prop', r.status === 0 && A.ripple && A.ripple.width === 12 && A.label && A.label.content === '{label}', JSON.stringify([r.status, A.ripple, A.label, r.stderr.slice(-400)]));
      // the stand-in's words marked on the drawn tree, beside words laid out as they are
      const browser = await launch({}), site = await serveSite({ 'index.html': '<!doctype html><body></body>' });
      try {
        const tab = await attach(await newPage(browser.endpoint)); await navigate(tab, `${site.url}index.html`);
        const got = await call(tab, ([mark, attrsOf, words, nodes]) => {
          const [markStandIns, attrs, wordsOf, wordNodes] = [mark, attrsOf, words, nodes].map((x) => new Function(`return ${x}`)());
          const tree = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
          const both = (a, b, given) => { const d = tree(a); markStandIns(d, tree(b), given); return d; }, read = (e) => wordsOf(e, getComputedStyle(e), wordNodes);
          const d = both('<p>Tab<i></i>Save</p><p>Save</p><input placeholder="Name" aria-labelledby="ds-id-1"><b><span data-paragraph>ab</span><span data-paragraph></span></b>', '<p>baT<i></i>Save</p><p>Save</p><input placeholder="emaN" aria-labelledby="ds-id-2"><b><span data-paragraph></span><span data-paragraph>ba</span></b>');
          let odd = null; try { both('<p>a</p>', '<p>a<i></i></p>'); } catch (e) { odd = e.message; }
          const alone = attrs(both('<p id="x">a</p>', '<p id="x" note="etoN">a</p>', ['etoN']).firstChild); let other = null; try { both('<p>a</p>', '<p aria-invalid="true">a</p>', ['etoN']); } catch (e) { other = e.message; }
          return { alone, other, read: [...d.children].map(read), shown: d.textContent, attrs: attrs(d.querySelector('input')), marked: d.querySelectorAll('[data-stand-in]').length, odd };
        }, [markStandIns, standInAttrs, wordsAsDrawn, wordNodes].map(String));
        ok('a bound text reads back as its stand-in where it stands, a literal beside it as itself, paragraph by paragraph, with the drawn words left in place', JSON.stringify(got.read) === JSON.stringify(['baTSave', 'Save', '', '\nba']) && got.shown === 'TabSaveSaveab', JSON.stringify(got));
        ok('…an attribute that carries a text prop too, an id made for each drawing never, and the mark itself is no attribute read', JSON.stringify(got.attrs) === '{"placeholder":"emaN","aria-labelledby":"ds-id-1"}' && got.marked === 4, JSON.stringify(got));
        ok('…an attribute only the stand-in\'s build writes reads back where its value is a stand-in given, whole; any other stops the read', JSON.stringify(got.alone) === '{"id":"x","note":"etoN"}' && /stand-in/.test(got.other || ''), JSON.stringify([got.alone, got.other]));
        ok('…and where the two are not drawn alike, the read stops, never pairs them by guess', /stand-in/.test(got.odd || ''), String(got.odd));
      } finally { await browser.close(); await site.close(); }
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (2026-12-18: a self reading's pairs, threes and fours went on one tab, a library's button 390 s; they go on up to
// four tabs of the reading's one Chrome, read cache on or off, each taken in serial order, so the reading is the same)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'self-tabs-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const axes = ['a', 'b', 'c'], cap = (k) => k.toUpperCase();
    put(path.join(comps, 'pill', 'contract.json'), { contract: 1, component: 'Pill', props: Object.fromEntries(axes.map((k) => [k, { type: 'boolean', default: false, axis: true, figma: cap(k) }])),
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 10, background: '#000000' }, dot: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } },
      variants: [{ when: { a: true }, set: { 'root.background': '#ff0000' } }, { when: { b: true }, set: { 'dot.background': '#00ff00' } }, { when: { c: true }, set: { 'root.width': 60 } }, { when: { a: true, b: true }, set: { 'dot.background': '#ffff00' } }] });
    const names = (i) => axes.map((k, j) => `${cap(k)}=${(i >> j) & 1 ? 'True' : 'False'}`).join(', ');
    put(path.join(comps, 'pill', 'figma.json'), { name: 'Pill', id: '1:3', page: 'P', description: '', props: Object.fromEntries(axes.map((k) => [cap(k), { type: 'VARIANT', values: ['False', 'True'], default: 'False' }])), key: 'k3',
      default: { name: names(0), type: 'COMPONENT', w: 40, h: 10, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'FRAME', w: 10, h: 10 }] }, variants: [...Array(8).keys()].map((i) => ({ name: names(i) })) });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a component on several tabs in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'pill.json');
      const read = (cache) => { const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'pill', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_LOCK_DIR: path.join(home, 'lock'), TOOLKIT_READ_CACHE: cache } }); const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null; fs.rmSync(out, { force: true }); return { r, j: j && JSON.stringify({ ...j, seconds: 0, at: 0 }) }; };
      const live = read('off'), first = read('on'), kept = read('on');
      ok('a self reading reads its pairs and threes on several tabs of its one Chrome', live.r.status === 0 && / on 3 tabs$/m.test(live.r.stdout) && !!live.j, JSON.stringify([live.r.status, live.r.stdout.slice(-300), live.r.stderr.slice(-400)]));
      ok('…the read cache on too where it asks the page, keeping every tab\'s answers; one it answers whole on one tab; the reading the same', first.r.status === 0 && kept.r.status === 0 && / on 3 tabs$/m.test(first.r.stdout) && /[1-9]\d* answer\(s\) newly kept/.test(first.r.stdout)
        && /0 combination\(s\) asked of the page, 0 answer\(s\) newly kept; Chrome not launched/.test(kept.r.stdout) && !/ tabs$/m.test(kept.r.stdout) && first.j === live.j && kept.j === live.j, JSON.stringify([first.r.stdout.slice(-400), kept.r.stdout.slice(-400), first.r.stderr.slice(-300), kept.r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (2026-12-01: a contract the project keeps with no parity mapping, a library's graphics, stopped the browser leg as three
// broken runs in a row; it is a finding about that component, refused with its kind, which eval never counts as broken)
{ const { governedSource } = await import('./from-code.mjs');
  const e = await governedSource({ targets: [], config: { project: 'p' } }, 'graphic').then(() => null, (x) => x);
  ok('a component with no parity mapping is refused as a finding (no-mapping), never a usage error', !!e && e.refusal === true && e.kind === 'no-mapping' && !e.usage, String(e && e.message)); }
// (2026-12-23, principle J: a project that starts from a contract stores no figma.json, and each of its readings by --self
// died of a TypeError) the design's view from the contract alone: the drawing's own variants, every layer of the markup found
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { governedSource } = await import('./from-code.mjs');
  const { storedView, contractView, sourceParts: parts } = await import('./from-code-boxes.mjs'), { plan } = await import('./to-figma.mjs'), { selfMapping } = await import('./site.mjs');
  const { contractLibrary } = await import('./layers.mjs'), { governedReading: reading } = await import('./from-code-sources.mjs'), { expand: grown } = await import('../parity/project.mjs');
  const at = new URL('../contract-editor/sample/components/', import.meta.url).pathname;
  const lib = contractLibrary(fs.readdirSync(at).map((f) => [f, JSON.parse(fs.readFileSync(path.join(at, f, 'contract.json'), 'utf8'))]));
  const names = (xs) => xs.map((n) => n.split(', ').sort().join()).sort().join('\n'), off = [];
  for (const c of Object.values(lib)) {
    const v = contractView(c, lib), m = selfMapping(c, { library: lib });
    const mapping = { ...m, layers: Object.fromEntries(Object.entries(m.layers).filter(([, s]) => typeof s === 'string')) }, variants = grown(mapping, v.variants);
    const els = reading({ mapping, variants }, v.bridge, {}).elements(), missing = Object.keys(v.bridge.paths).filter((id) => !els[id]);
    if (names(v.variants.map((x) => x.name)) !== names(plan(c).variants.map((x) => x.name || c.component)) || variants.size !== v.variants.length || els.skipped.length || missing.length) off.push([c.folder, els.skipped, missing]);
  }
  ok('a contract with no stored design gives the reading the drawing\'s own variants and every layer its markup draws', Object.keys(lib).length > 5 && off.length === 0, JSON.stringify(off));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-design-'));
  try {
    for (const f of ['alone', 'broken']) fs.mkdirSync(path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'broken', 'figma.json'), '{ "name": ');
    ok('…only where none is stored: a figma.json that does not parse is refused, never read from the contract', storedView(dir, 'alone') === null && /does not parse/.test(thrown(() => storedView(dir, 'broken'))), thrown(() => storedView(dir, 'broken')));
    const project = { targets: [], config: { project: 'p' }, paths: { components: dir } };
    const e = await governedSource(project, 'alone').then(() => null, (x) => x);
    ok('…and the browser leg, which reads code against its design, says none is stored and the way on', e?.refusal === true && e.kind === 'no-design' && /no Figma design is stored .*take a snapshot, or .*--self/.test(e.message), String(e && e.message));
    const heard = [], err = console.error; console.error = (m) => heard.push(m);
    let none, seen;
    try { none = parts(project, 'governed', false, () => ({ mapping: { root: '.a', layers: {} }, variants: new Map() }))('alone');
      seen = parts(project, 'self', false, () => ({ mapping: { root: '.a', layers: { Label: '.b' } }, variants: new Map(), view: { bridge: { paths: { label: ['Label'] }, ids: { Label: ['label'] }, props: {}, clashes: [] } } }))('alone'); } finally { console.error = err; }
    ok('…a placed component\'s parts by the view its target carries, and with none stored said by name, never a TypeError', none === null && seen?.label === '.b' && heard.length === 1 && /no stored design at .*alone\/figma\.json: take a snapshot/.test(heard[0]), JSON.stringify([none, seen, heard]));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// S2 F31 (code-standard rule 5): an override inside a placed component is set through that component's hooks, so the
// reader takes every written value through them (external.mjs hooksThrough): the value the part draws, the hook's
// where an ancestor sets it, a middle one's forward first, else its own; one with revert-layer and no hook, none; and the
// token followed from there (varChain) is the placer's, as the crossing rule's was
{ const { hooksThrough, varChain, winning } = await import('../parity/external.mjs');
  const st = (props) => ({ cssProperties: Object.entries(props).map(([name, value]) => ({ name, value })) });
  const levels = [[st({ background: 'var(--ds-tag__box__background, var(--c-own))', color: 'var(--ds-tag__box__color, revert-layer)', opacity: 'var(--ds-tag__box__opacity, 0.5)' })],
    [st({ '--ds-tag__box__background': 'var(--ds-row__tag-tag-box__background, var(--c-mid))' })],
    [st({ '--ds-row__tag-tag-box__background': 'var(--c-over)', '--ds-tag__box__opacity': 'var(--ds-row__tag-tag-box__opacity,)' })]];
  const got = hooksThrough({ levels }).levels;
  ok('the reader takes a part\'s hooks through: the outer\'s value over a middle one\'s by its forward, an empty one unset, revert-layer with no hook no declaration; its token followed from there',
    winning(got[0], 'background', { raw: true }) === 'var(--c-over)' && winning(got[0], 'opacity', { raw: true }) === 'unset' && winning(got[0], 'color', { raw: true }) == null
    && JSON.stringify(varChain(got, 'background')) === '["--c-over"]' && winning(hooksThrough({ levels: [levels[0]] }).levels[0], 'background', { raw: true }) === 'var(--c-own)', JSON.stringify(got[0])); }
// …and end to end on the self leg (to-markup's page in Chrome, from-code's reading): a card's override inside the tag
// it places, at its defaults and at a variant, read back as written, through the tag's hooks: a fill its written size
// says (read through the hook, or it read 0)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-hooks-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'tag', 'contract.json'), { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: { top: 2, end: 4, bottom: 2, start: 4 } }, background: '#000000' }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'tag', 'figma.json'), { name: 'Tag', id: '1:2', page: 'P', description: '', props: {}, key: 'k2', default: { name: 'Tag', type: 'COMPONENT', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }, variants: [] });
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: { loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tag: { kind: 'instance', parent: 'root', component: 'Tag', order: 0, with: {} }, 'tag/box': { kind: 'container', parent: 'tag', order: 0, width: 'fill', height: 10, background: '#22aa22' } }, variants: [{ when: { loud: true }, set: { 'tag/box.background': '#ff0000' } }] });
    put(path.join(comps, 'card', 'figma.json'), { name: 'Card', id: '1:1', page: 'P', description: '', props: { Loud: { type: 'VARIANT', values: ['False', 'True'], default: 'False' } }, key: 'k1', default: { name: 'Loud=False', type: 'COMPONENT', children: [{ name: 'Tag', type: 'INSTANCE', component: 'Tag', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }] }, variants: [{ name: 'Loud=False' }, { name: 'Loud=True' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read an override through a placed component\'s hooks in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'card', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'card.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract : null;
      ok('the self leg reads an override set through a placed component\'s hooks as written: a fill, a fill colour at the defaults and at the variant that changes it',
        r.status === 0 && !!j && j.anatomy['tag/box'].background === 'rgba(34, 170, 34, 1)' && j.anatomy['tag/box'].width === 'fill' && JSON.stringify(j.variants) === JSON.stringify([{ when: { loud: true }, set: { 'tag/box.background': 'rgba(255, 0, 0, 1)' } }]), JSON.stringify([r.status, j && j.anatomy['tag/box'], j && j.variants, r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (S2 F45) end to end on the self leg: a placed component's own look the design overrides on the instance, read back as
// the code writes it. A clip the instance stops where nothing inside draws past it (its box looks as a clip would) is
// read from the rule that wins its overflow, this component's own (a swipe row's list item read as its component's clip,
// 2026-12-12); one this component writes nothing of reads nothing. And a stroke set on a placeholder drawing a placed
// component's swap takes (a page's dashed border on a banner's slot) is that component's own part's hook, read back
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'own-look-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  const spec = (name, id, key, kids = []) => ({ name, id, page: 'P', description: '', props: {}, key, default: { name, type: 'COMPONENT', children: kids }, variants: [] });
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'card', 'contract.json'), { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 40, height: 20, overflow: 'hidden', background: '#000000' }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [] });
    put(path.join(comps, 'card', 'figma.json'), spec('Card', '1:2', 'kc', [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }]));
    for (const [folder, name, over] of [['row', 'Row', { overflow: 'visible' }], ['still', 'Still', {}]]) {
      put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, card: { kind: 'instance', parent: 'root', component: 'Card', order: 0, with: {}, ...over } }, variants: [] });
      put(path.join(comps, folder, 'figma.json'), spec(name, `2:${folder.length}`, `k${folder}`, [{ name: 'Card', type: 'INSTANCE', component: 'Card', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }]));
    }
    put(path.join(comps, 'slot', 'contract.json'), { contract: 1, component: 'Slot', props: {}, anatomy: { root: { kind: 'container', width: 60, height: 20 } }, variants: [] });
    put(path.join(comps, 'slot', 'figma.json'), spec('Slot', '3:1', 'ks'));
    put(path.join(comps, 'banner', 'contract.json'), { contract: 1, component: 'Banner', props: { slot: { type: 'instance', swaps: ['slot'], figma: 'slot' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 100, height: 40 }, slot: { kind: 'instance', parent: 'root', component: 'Slot', order: 0, width: 60, height: 20 } }, variants: [] });
    put(path.join(comps, 'banner', 'figma.json'), spec('Banner', '3:2', 'kb', [{ name: 'Slot', type: 'INSTANCE', component: 'Slot' }]));
    put(path.join(comps, 'page', 'contract.json'), { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, banner: { kind: 'instance', parent: 'root', component: 'Banner', order: 0, with: { slot: 'Slot' } },
      'banner/slot': { kind: 'instance', parent: 'banner', component: 'Slot', order: 0, width: 60, height: 20, border: { color: '#ff00ff', dash: [1, 2], width: 1 } } }, variants: [] });
    put(path.join(comps, 'page', 'figma.json'), spec('Page', '3:3', 'kp', [{ name: 'Banner', type: 'INSTANCE', component: 'Banner', children: [{ name: 'Slot', type: 'INSTANCE', component: 'Slot' }] }]));
    const slotAt = (order) => ({ kind: 'instance', parent: 'root', component: 'Slot', order, width: 60, height: 20 });
    put(path.join(comps, 'pane', 'contract.json'), { contract: 1, component: 'Pane', props: { showHead: { type: 'boolean', default: false, figma: 'Show head', shows: ['head'] }, showFoot: { type: 'boolean', default: false, figma: 'Show foot', shows: ['foot'] }, headSlot: { type: 'instance', swaps: ['head'], figma: 'Head' }, footSlot: { type: 'instance', swaps: ['foot'], figma: 'Foot' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 200, height: 40 } }, variants: [{ when: { showHead: true }, add: { head: slotAt(0) } }, { when: { showFoot: true }, add: { foot: slotAt(1) } }] });
    put(path.join(comps, 'pane', 'figma.json'), spec('Pane', '3:4', 'kn', [{ name: 'Head', type: 'INSTANCE', component: 'Slot' }, { name: 'Foot', type: 'INSTANCE', component: 'Slot' }]));
    put(path.join(comps, 'shelf', 'contract.json'), { contract: 1, component: 'Shelf', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, pane: { kind: 'instance', parent: 'root', component: 'Pane', order: 0, with: {} },
      'pane/ind': { kind: 'instance', parent: 'pane', component: 'Ind', order: 0, with: {} } }, variants: [] });
    put(path.join(comps, 'shelf', 'figma.json'), spec('Shelf', '3:5', 'kf', [{ name: 'Pane', type: 'INSTANCE', component: 'Pane', children: [{ name: 'Ind', type: 'INSTANCE', component: 'Ind', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }] }]));
    // (a text prop the placed component binds to no layer: carried on its element, read back from there)
    // (and a drawing's swap its own boolean shows, given where that boolean hides it: carried on its element, read back
    // from there, S2 I9's divider type)
    put(path.join(comps, 'ind', 'contract.json'), { contract: 1, component: 'Ind', props: { labelText: { type: 'string', figma: 'Label text' }, note: { type: 'string', figma: 'Note', default: '50' }, showMark: { type: 'boolean', default: false, figma: 'Show mark', shows: ['mark'] }, swapMark: { type: 'instance', figma: 'Swap mark', swaps: ['mark'] } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10, background: '#0000ff' } }, variants: [{ when: { showMark: true }, add: { mark: { kind: 'instance', parent: 'root', component: 'Mark/Full', order: 1 } } }] });
    put(path.join(comps, 'ind', 'figma.json'), { ...spec('Ind', '4:1', 'ki', [{ name: 'Box', type: 'FRAME', index: 0, w: 10, h: 10 }]), props: { 'Label text': 'TEXT', Note: 'TEXT', 'Show mark': 'BOOLEAN', 'Swap mark': 'INSTANCE_SWAP' } });
    for (const [folder, name, w] of [['bar', 'Bar', { 'Label text': '0', Note: '50', 'Show mark': false, 'Swap mark': 'Mark/Inset' }], ['bare', 'Bare', {}]]) {
      put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ind: { kind: 'instance', parent: 'root', component: 'Ind', order: 0, with: w } }, variants: [] });
      put(path.join(comps, folder, 'figma.json'), spec(name, `4:${folder.length}`, `k${folder}`, [{ name: 'Ind', type: 'INSTANCE', component: 'Ind', children: [{ name: 'Box', type: 'FRAME', w: 10, h: 10 }] }]));
    }
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed component\'s own look in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const read = (folder) => {
        const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', folder, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
        const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${folder}.json`);
        const whole = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
        return { r, whole, j: whole && whole.contract };
      };
      const row = read('row'), still = read('still'), page = read('page');
      ok('the self leg reads a clip the instance stops where nothing draws past it from the rule that wins its overflow, this component\'s own; one it writes nothing of reads nothing',
        row.r.status === 0 && row.j.anatomy.card.overflow === 'visible' && still.r.status === 0 && still.j.anatomy.card.overflow === undefined, JSON.stringify([row.j && row.j.anatomy.card, still.j && still.j.anatomy.card, row.r.stderr.slice(-300)]));
      // (whose rule each is, told by the sheet it stands in: on a generated page nothing is left untold)
      ok('…and the owner of every rule read there is told by its sheet, so neither reading carries anything untold',
        [row, still, page].every((x) => x.whole && !('untold' in x.whole) && !(x.whole.notes || []).some((n) => /cannot be told/.test(n))), JSON.stringify([row, still, page].map((x) => x.whole && [x.whole.untold, x.whole.notes])));
      // (one component in a pane of two slots, both of whose booleans read off: which holds it is untold, and carried)
      const shelf = read('shelf'), lost = (shelf.whole || {}).untold || [];
      ok('…and what a slot holds that the page cannot tell is carried by the reading as untold, beside its note',
        shelf.r.status === 0 && lost.length === 2 && lost.every((u) => shelf.whole.notes.includes(u)), JSON.stringify([shelf.whole && [shelf.whole.untold, shelf.whole.notes, shelf.j.anatomy], shelf.r.stderr.slice(-300)]));
      const sb = page.j && page.j.anatomy['banner/slot'];
      ok('…and a stroke on a swapped placeholder drawing inside a placed component, set through that component\'s own part\'s hook, reads back',
        page.r.status === 0 && !!sb && !!sb.border && sb.border.dash === 'dashed' && sb.border.width === 1, JSON.stringify([sb, page.r.stderr.slice(-400)]));
      const bar = read('bar'), bare = read('bare');
      ok('…and a text prop the placed component binds to no layer reads back as given, from the attribute its element carries; one at its default, or not given, reads none',
        bar.r.status === 0 && (bar.j.anatomy.ind.with || {})['Label text'] === '0' && !('Note' in (bar.j.anatomy.ind.with || {})) && bare.r.status === 0 && !('Label text' in (bare.j.anatomy.ind.with || {})), JSON.stringify([bar.j && bar.j.anatomy.ind, bare.j && bare.j.anatomy.ind, bar.r.stderr.slice(-300)]));
      ok('…and a drawing\'s swap its own boolean hides there reads back as given, from the attribute its element carries; not given, none',
        bar.r.status === 0 && (bar.j.anatomy.ind.with || {})['Swap mark'] === 'Mark/Inset' && bare.r.status === 0 && !('Swap mark' in (bare.j.anatomy.ind.with || {})), JSON.stringify([bar.j && bar.j.anatomy.ind, bare.j && bare.j.anatomy.ind, bar.r.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (S2, 2026-12-20) end to end on the self leg: an icon a placed component swaps in two levels down, drawn as one box
// (a mark), whose clip this component stops (the design says overflow visible on the instance): read as UNCLIPPED from
// the rule that wins its overflow, this component's own through the hooks; unsaid it read as its component's own
// clipped icon and the part dropped as that component's own (a swipe row's list item's trailing more_vert, drawn none)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
      const spec = (name, id, key, kids = [], props = {}) => ({ name, id, page: 'P', description: '', props, key, default: { name, type: 'COMPONENT', children: kids }, variants: [] });
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const glyph = (folder, name, key, id) => { put(path.join(comps, folder, 'contract.json'), { contract: 1, component: name, figma: { name, key, id }, props: {}, anatomy: { root: { kind: 'container', width: 24, height: 24, overflow: 'hidden' }, icon: { kind: 'graphic', parent: 'root', width: 4, height: 16, background: '#000000' } }, variants: [] }); put(path.join(comps, folder, 'figma.json'), spec(name, id, key, [{ name: 'icon', type: 'VECTOR', w: 4, h: 16 }])); };
    glyph('arrow', 'Icons/arrow', 'ka', '5:1'); glyph('more', 'more', 'km', '5:2');
    put(path.join(comps, 'trail', 'contract.json'), { contract: 1, component: 'Trail', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 'hug', height: 'hug' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/arrow', key: 'ka', width: 20, height: 20, order: 0, swappedBy: 'icon' } }, variants: [] });
    put(path.join(comps, 'trail', 'figma.json'), spec('Trail', '6:1', 'kt', [{ name: 'Icon', type: 'INSTANCE', component: 'Icons/arrow', w: 20, h: 20 }], { Icon: 'INSTANCE_SWAP' }));
    put(path.join(comps, 'item', 'contract.json'), { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, stateLayer: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', firstOnTop: true }, width: 'fill', height: 'hug' }, 'stateLayer/trail': { kind: 'instance', parent: 'stateLayer', component: 'Trail', key: 'kt', with: { Icon: 'arrow' }, withKeys: { Icon: 'ka' }, exposed: true, width: 'hug', height: 'hug', order: 0 } }, variants: [] });
    put(path.join(comps, 'item', 'figma.json'), spec('Item', '6:2', 'ki', [{ name: 'State layer', type: 'FRAME', children: [{ name: 'Trail', type: 'INSTANCE', component: 'Trail', children: [{ name: 'Icon', type: 'INSTANCE', component: 'Icons/arrow' }] }] }]));
    put(path.join(comps, 'swipe', 'contract.json'), { contract: 1, component: 'Swipe', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, item: { kind: 'instance', parent: 'root', component: 'Item', key: 'ki', order: 0 },
      'item/stateLayer': { kind: 'container', parent: 'item', order: 0, layout: { direction: 'row', firstOnTop: true }, width: 'fill', height: 'hug' }, 'item/stateLayer/trail': { kind: 'instance', parent: 'item/stateLayer', component: 'Trail', key: 'kt', with: { Icon: 'more' }, withKeys: { Icon: 'km' }, exposed: true, width: 'hug', height: 'hug', order: 0 },
      'item/stateLayer/trail/icon': { kind: 'instance', parent: 'item/stateLayer/trail', component: 'more', key: 'km', width: 20, height: 20, order: 0, overflow: 'visible' } }, variants: [] });
    put(path.join(comps, 'swipe', 'figma.json'), spec('Swipe', '6:3', 'ks', [{ name: 'Item', type: 'INSTANCE', component: 'Item', children: [{ name: 'State layer', type: 'FRAME', children: [{ name: 'Trail', type: 'INSTANCE', component: 'Trail', children: [{ name: 'Icon', type: 'INSTANCE', component: 'more' }] }] }] }]));
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a swapped icon mark\'s stopped clip in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'swipe', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'swipe.json');
      const icon = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy['item/stateLayer/trail/icon'] : null;
      ok('the self leg reads an icon mark whose clip this component stops two placed levels down as UNCLIPPED, and keeps the part',
        r.status === 0 && !!icon && icon.component === 'more' && icon.overflow === 'visible', JSON.stringify([icon, r.stderr.slice(-300)]));
      // (and one whose component's root does not clip, the same visible written on it: no clip stopped, nothing said.
      // 2026-12-20 review: the mark's read asked no clip of its component, so it said visible where the design says nothing)
      const c = JSON.parse(fs.readFileSync(path.join(comps, 'more', 'contract.json'), 'utf8')); delete c.anatomy.root.overflow; put(path.join(comps, 'more', 'contract.json'), c);
      const r2 = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'swipe', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const icon2 = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy['item/stateLayer/trail/icon'] : null;
      ok('the self leg reads an icon mark whose component does not clip, written visible, as no stopped clip',
        r2.status === 0 && (!icon2 || icon2.overflow === undefined), JSON.stringify([icon2, r2.stderr.slice(-300)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-11-28: a glyph inside a placed icon that a variant adds, read back by the self leg end to end (to-markup's page
// in Chrome, from-code's reading): where the variant swaps the held icon holder for another library's, the icon it adds
// there is drawn open, its glyph a layer of its own (it was drawn as a mark, no glyph in it); and where the variant
// renames the icon's wrapper (`❖ Icon` for `<Icon>`), the glyph is mapped by the path the store spells it at (it was
// mapped under the base's name, no layer of the design, and so not read)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'placed-glyph-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  const glyph = { kind: 'graphic', width: 14, height: 14, background: '#ff0000', order: 0 };
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    // the held holder: a status mark of this library's
    put(path.join(comps, 'status', 'contract.json'), { contract: 1, component: 'Status', figma: { key: 'ks' }, props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, dot: { ...glyph, parent: 'root', background: '#000000' } }, variants: [] });
    put(path.join(comps, 'status', 'figma.json'), { name: 'Status', id: '1:1', key: 'ks', props: { Size: ['16'] }, variants: [{ name: 'Size=16', type: 'COMPONENT', w: 16, h: 16, children: [{ name: 'Dot', type: 'VECTOR', w: 14, h: 14 }] }] });
    // a note whose error state swaps the held status for another library's, and adds that one's icon with its glyph
    put(path.join(comps, 'note', 'contract.json'), { contract: 1, component: 'Note', figma: { key: 'kn' }, props: { tone: { type: 'enum', values: ['info', 'error'], figmaValues: ['Info', 'Error'], default: 'info', axis: true, figma: 'Tone' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, st: { kind: 'instance', parent: 'root', component: 'Status', key: 'ks', width: 16, height: 16, order: 0 } },
      variants: [{ when: { tone: 'error' }, set: { 'st.component': 'Err', 'st.key': 'ke' }, add: { 'st/glyph': { kind: 'instance', parent: 'st', component: 'Glyph', key: 'kg', width: 16, height: 16, order: 0 }, 'st/glyph/vector': { ...glyph, parent: 'st/glyph' } } }] });
    put(path.join(comps, 'note', 'figma.json'), { name: 'Note', id: '2:1', key: 'kn', props: { Tone: ['Info', 'Error'] }, variants: [
      { name: 'Tone=Info', type: 'COMPONENT', children: [{ name: 'St', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Status', instanceOfKey: 'ks' }] },
      { name: 'Tone=Error', type: 'COMPONENT', children: [{ name: 'St', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Err', instanceOfKey: 'ke', children: [{ name: 'Glyph', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Glyph', instanceOfKey: 'kg', children: [{ name: 'Vector', type: 'VECTOR', w: 14, h: 14 }] }] }] }] });
    // a badge whose info state renames another library's icon wrapper and draws another glyph in it
    put(path.join(comps, 'badge', 'contract.json'), { contract: 1, component: 'Badge', figma: { key: 'kb' }, props: { kind: { type: 'enum', values: ['plain', 'info'], figmaValues: ['Plain', 'Info'], default: 'plain', axis: true, figma: 'Kind' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, icon: { kind: 'instance', parent: 'root', component: 'Wrap', key: 'kw', name: '<Icon>', width: 16, height: 16, order: 0 }, 'icon/warn': { ...glyph, parent: 'icon' } },
      variants: [{ when: { kind: 'info' }, set: { 'icon.name': '❖ Icon' }, add: { 'icon/glyph': { ...glyph, parent: 'icon', background: '#0000ff' } }, remove: ['icon/warn'] }] });
    put(path.join(comps, 'badge', 'figma.json'), { name: 'Badge', id: '3:1', key: 'kb', props: { Kind: ['Plain', 'Info'] }, variants: [
      { name: 'Kind=Plain', type: 'COMPONENT', children: [{ name: '<Icon>', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Wrap', instanceOfKey: 'kw', children: [{ name: 'Warn', type: 'VECTOR', w: 14, h: 14 }] }] },
      { name: 'Kind=Info', type: 'COMPONENT', children: [{ name: '❖ Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Wrap', instanceOfKey: 'kw', children: [{ name: 'Glyph', type: 'VECTOR', w: 14, h: 14 }] }] }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a placed icon\'s glyph in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const read = (folder) => {
        const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', folder, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
        const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${folder}.json`);
        return { r, got: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null };
      };
      const addAt = (got, k, v) => (((got && got.variants) || []).find((x) => (x.when || {})[k] === v) || {}).add || {};
      const note = read('note'), na = addAt(note.got, 'tone', 'error');
      // covers from-code: nested-instance
      ok('the self leg reads the glyph of an icon a variant adds where it swaps the held holder for another library\'s: the icon an instance, its glyph a graphic inside it',
        note.r.status === 0 && (na['st/glyph'] || {}).kind === 'instance' && (na['st/glyph/vector'] || {}).kind === 'graphic' && na['st/glyph/vector'].parent === 'st/glyph', JSON.stringify([note.r.status, na, note.r.stderr.slice(-400)]));
      const badge = read('badge'), ba = addAt(badge.got, 'kind', 'info');
      ok('…and the glyph a variant adds in an icon wrapper it renames, by the path the store spells it at, its colour read',
        badge.r.status === 0 && (ba['icon/glyph'] || {}).kind === 'graphic' && ba['icon/glyph'].background === 'rgba(0, 0, 255, 1)' && !/inside another component's instance/.test(badge.r.stdout), JSON.stringify([badge.r.status, ba, badge.r.stdout.slice(-400), badge.r.stderr.slice(-400)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// 2026-11-28: a placed component the design gives a pointer value of its own where nothing forwards one (a definition
// tooltip's item at Hover while shown): with nothing forced, the holder's sheet draws it at that value's look under the
// holder's attribute, its rest's elsewhere (to-code's drawnAsOf), and the reading takes it at that value
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, drawnAsOf, heldOf } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }] };
  const library = { Card: card, Link: link }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed component\'s pointer look in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); return getComputedStyle(document.querySelector(q)).backgroundColor; }, [sel, shown]);
      const hint = drawnAsOf(card, { shown: true }, heldOf(library)).find((x) => x.id === 'link'), asked = [{ id: 'link', selector: sel, pseudo: hint && hint.pseudo }];
      const off = await at(false), offSeen = await drawnAsSeen(tab, asked), on = await at(true), onSeen = await drawnAsSeen(tab, asked);
      ok('a placed component\'s own pointer value nothing forwards: its look drawn by the holder\'s sheet under the holder\'s attribute, nothing forced, its rest\'s elsewhere',
        off === 'rgb(0, 0, 0)' && on === 'rgb(255, 0, 0)', JSON.stringify([off, on]));
      // (review of 2026-11-28: read at that value only where the page shows it so, the same unforced as forced, never
      // from the sheet's own word for it)
      ok('…and read at that value only where the page draws it as that pseudo-class draws it, never where it does not',
        onSeen.length === 1 && axisValueOf({ Rest: {}, Hover: { pseudo: 'hover' } }, {}, false, onSeen[0].pseudo) === 'Hover' && offSeen.length === 0
        && await call(tab, (q) => !document.querySelector(`${q}:hover`), sel), JSON.stringify([onSeen, offSeen]));
      // (asked of the rendered page as one question the read cache keeps, never worked out inside a render a kept reading
      // never runs: a second reading from the cache takes it at that value too, the page never asked)
      const { recorder } = await import('./read-cache.mjs'), os = await import('node:os'), path = await import('node:path');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seen-')), drawIt = (t) => call(t, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      let launched = 0;
      const ask = async () => { const rec = recorder({ key: 'seen', dir, live: async () => { launched++; return tab; } }); await rec.reset('shown', drawIt); const r = await rec.step('drawn-as', JSON.stringify(asked), (t) => drawnAsSeen(t, asked)); await rec.close(); return r; };
      const first = await ask(), kept = await ask();
      fs.rmSync(dir, { recursive: true, force: true });
      ok('…asked as one question the read cache keeps: a reading from the cache takes it at that value, the page never asked', first.length === 1 && JSON.stringify(kept) === JSON.stringify(first) && launched === 1, JSON.stringify([first, kept, launched]));
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-18: the same where the placed component is a native control drawn inside its host (its library's Button a
// <button>), its own sheet keying its pointer look on the host (`ds-button:hover > button`): forced on the inner element
// alone, its look fell to its rest's, and every such reading lost its State (a tile's button at Hover, 16 combinations)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE, drawnAsOf, heldOf } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const btn = { contract: 1, component: 'Button', folder: 'button', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, btn: { kind: 'instance', parent: 'root', component: 'Button', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'btn.with': { State: 'Hover' } } }] };
  const own = { ...HOUSE, elements: { Button: 'button' } };
  for (const c of [btn, card]) (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, own);
  const library = { Card: card, Button: btn }, files = selfSiteFiles(library, 'card', { settingsOf: () => own });
  const sel = selfMapping(card, { library, settings: own }).byId.btn;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed button\'s pointer look in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); const n = document.querySelector(q); return [n.localName, getComputedStyle(n).backgroundColor]; }, [sel, shown]);
      const hint = drawnAsOf(card, { shown: true }, heldOf(library), own).find((x) => x.id === 'btn'), asked = [{ id: 'btn', selector: sel, pseudo: hint && hint.pseudo }];
      const off = await at(false), offSeen = await drawnAsSeen(tab, asked), on = await at(true);
      // (each element forced while it is read, by its tag: the button and its host, never the card holding them)
      const named = [], send = tab.send.bind(tab);
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState' && (params.forcedPseudoClasses || []).length) named.push(send('DOM.describeNode', { nodeId: params.nodeId }).then((r) => r.node.localName)); return send(method, params); };
      const onSeen = await drawnAsSeen(tab, asked);
      tab.send = send;
      const forced = [...new Set(await Promise.all(named))].sort();
      ok('a placed native control\'s own pointer value nothing forwards, its sheet keyed on its host: read at that value where the page draws it so, forced on it and its host, never its holder',
        off[0] === 'button' && on[1] === 'rgb(255, 0, 0)' && onSeen.length === 1 && offSeen.length === 0 && JSON.stringify(forced) === '["button","ds-button"]', JSON.stringify([off, on, sel, onSeen, offSeen, forced]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (review of 2026-11-28: that look holds only while the holder is at none of its pointer states: pressed, the placed
// component's own :active stands, never the hover look outranking it)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }, { when: { shown: true, state: 'press' }, set: { 'link.with': { State: 'Press' } } }] };
  const library = { Card: card, Link: link }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to press a holder in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      const bg = () => call(tab, (q) => getComputedStyle(document.querySelector(q)).backgroundColor, sel);
      const at = await bg();
      await forceState(tab, [{ selector: '#stage section > *', pseudo: 'active' }, { selector: sel, pseudo: 'active' }]);
      const pressed = await bg();
      ok('the holder\'s look for a placed component\'s own pointer value holds at its rest alone: pressed, the placed component\'s own :active stands',
        at === 'rgb(255, 0, 0)' && pressed === 'rgb(0, 0, 255)', JSON.stringify([at, pressed]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (and the sheet names it by the placed component's own settings, the reader's pseudoFor, never the holder's: two
// components of one library with pointer states of their own, the placed one's Glow at :hover, which the holder's lack)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const GLOW = { ...HOUSE, pseudoClasses: { ...(HOUSE.pseudoClasses || {}), glow: ':hover' } };
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'glow'], default: 'rest', figmaValues: ['Rest', 'Glow'], role: 'interaction', pointer: ['glow'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'glow' }, set: { 'root.background': '#ff0000' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Glow' } } }] };
  const library = { Link: link, Card: card }, settingsOf = (f) => (f === 'link' ? GLOW : HOUSE), files = selfSiteFiles(library, 'card', { settingsOf });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw a placed component under its own settings in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, ([q, v]) => { const s = document.createElement('section'); s.append(window.R.card({ shown: v })); document.getElementById('stage').replaceChildren(s); return getComputedStyle(document.querySelector(q)).backgroundColor; }, [sel, shown]);
      const [off, on] = [await at(false), await at(true)];
      ok('a placed component\'s own pointer value is drawn by the holder\'s sheet as the placed component\'s own settings name it, the holder\'s lacking it',
        off === 'rgb(0, 0, 0)' && on === 'rgb(255, 0, 0)' && /\[data-part="link"\]:where\(:not\(:hover\)\)/.test(files['all.css']), JSON.stringify([off, on]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: the reader names a placed component's pointer value by one pseudo-class whether forced
// beside the holder's (forwardedAt) or drawn by the holder's sheet (drawnAsOf): the one its own settings give)
{ const { drawnAsOf, heldOf } = await import('./to-code.mjs');
  const { forwardedAt } = await import('./from-code.mjs');
  const link = { component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const card = { component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container' }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } }, variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }, { when: { state: 'hover' }, set: { 'link.with': { State: 'Hover' } } }] };
  const mains = heldOf({ Card: card, Link: link }), own = (m, v) => (v === 'hover' ? ':focus-visible' : null);
  ok('a placed component\'s pointer value is named by the same pseudo-class forced or drawn by the holder',
    JSON.stringify(forwardedAt(card, { state: 'hover' }, mains, own)) === '[{"id":"link","pseudo":"focus-visible"}]'
    && JSON.stringify(drawnAsOf(card, { shown: true, state: 'rest' }, mains, undefined, undefined, own).map((x) => x.pseudo)) === '["focus-visible"]');
  // (2026-12-24, a third review: its pointer focus was forced with keyboard focus, which it draws apart)
  const field = { ...link, props: { state: { ...link.props.state, values: ['rest', 'focused', 'ringed'], figmaValues: ['Rest', 'Focused', 'Ringed'], pointer: ['focused', 'ringed'] } } }, foci = { focused: ':focus', ringed: ':focus-visible' };
  const at = (value, main) => { const holder = { ...card, variants: [{ when: { shown: true }, set: { 'link.with': { State: value } } }, { when: { state: 'hover' }, set: { 'link.with': { State: value } } }] }, on = heldOf({ Card: holder, Link: main }), is = (m, v) => foci[v] || null;
    return [forwardedAt(holder, { state: 'hover' }, on, is), drawnAsOf(holder, { shown: true, state: 'rest' }, on, undefined, undefined, is)].map((xs) => xs.map((x) => `${x.pseudo}:${!!x.plain}`).join()).join(' '); };
  const one = { ...field, props: { state: { ...field.props.state, pointer: ['focused'] } } }, says = [at('Focused', field), at('Ringed', field), at('Focused', one)];
  ok('…and its pointer focus is said to be forced by itself where it draws keyboard focus apart, only there', JSON.stringify(says) === JSON.stringify(['focus:true focus:true', 'focus-visible:false focus-visible:false', 'focus:false focus:false']), says); }
// (second review of 2026-11-28: and while the placed one is at none of its own pointer states, whatever the holder's: a
// holder with no pointer state of its own, the placed component's sheet loaded first, its own :active stands)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }] };
  const library = { Link: link, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to press a placed component in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      const bg = () => call(tab, (q) => getComputedStyle(document.querySelector(q)).backgroundColor, sel);
      const at = await bg();
      await forceState(tab, [{ selector: sel, pseudo: 'active', within: '#stage section > *' }]);
      const pressed = await bg();
      ok('the holder\'s look for a placed component\'s own pointer value gives way to that one\'s own state, a holder with none of its own, its sheet after the placed one\'s',
        at === 'rgb(255, 0, 0)' && pressed === 'rgb(0, 0, 255)', JSON.stringify([at, pressed]));
    } finally { await browser.close(); await site.close(); }
  }
}
// (second review of 2026-11-28: the page asked with the placed element forced alone: a holder forced along with it would
// draw it at the holder's own state, here a fade its hover gives it, and the look the page shows go unclaimed)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const link = { contract: 1, component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', figmaValues: ['Rest', 'Hover', 'Press'], role: 'interaction', pointer: ['hover', 'press'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 10, height: 10, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': '#ff0000' } }, { when: { state: 'press' }, set: { 'root.background': '#0000ff' } }] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }, { when: { state: 'hover' }, set: { 'link.opacity': 0.5 } }] };
  const library = { Link: link, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  const sel = selfMapping(card, { library, settings: HOUSE }).byId.link;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to ask a drawn pointer value of (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      await call(tab, () => { const s = document.createElement('section'); s.append(window.R.card({ shown: true })); document.getElementById('stage').replaceChildren(s); });
      // (each element the page is asked to force, recorded by its backend id, which outlives a refetch of the document:
      // the placed element's alone, which releasing forces once more before it clears it, shared/cdp.mjs releaseStates)
      const asked = [], send = tab.send.bind(tab);
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState' && (params.forcedPseudoClasses || []).length) asked.push(send('DOM.describeNode', { nodeId: params.nodeId }).then((r) => r.node.backendNodeId)); return send(method, params); };
      const seen = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]);
      // (2026-12-24, a third review: a placed component's pointer focus was asked with keyboard focus beside it)
      const classes = new Set(), sent = tab.send;
      tab.send = (method, params) => { if (method === 'CSS.forcePseudoState') for (const p of params.forcedPseudoClasses || []) classes.add(p); return sent(method, params); };
      await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'focus', plain: true }]);
      tab.send = sent;
      ok('a placed component\'s pointer focus is asked by itself, where it draws keyboard focus apart', [...classes].join() === 'focus', [...classes]);
      tab.send = send;
      const forced = new Set(await Promise.all(asked));
      ok('a placed component\'s drawn pointer value is asked with it forced alone, never its holder with it', seen.length === 1 && forced.size === 1, JSON.stringify([seen, forced.size]));
      // 2026-11-29: a finite animation still running 3 s after the state is forced fails the read, never measured mid-way
      // (the error was swallowed and the look read as it stood); an endless one is no wait
      const spin = (iterations) => call(tab, (n) => { document.getAnimations().forEach((a) => a.cancel()); document.querySelector('section').animate([{ opacity: 1 }, { opacity: 0.5 }], { duration: 10000, iterations: n === 'endless' ? Infinity : n }); }, iterations);
      await spin(1);
      const slow = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]).then(() => null, (e) => e);
      await spin('endless');
      const endless = await drawnAsSeen(tab, [{ id: 'link', selector: sel, pseudo: 'hover' }]).then(() => null, (e) => e);
      ok('…an animation still running 3 s after the state is forced fails the read, naming the state', slow && /hover on .*an animation still ran after 3 s/.test(slow.message), slow && slow.message);
      ok('…an endless one does not', endless === null || !/animation still ran/.test(endless.message), endless && endless.message);
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-12-18, a definition tooltip's item at Hover while shown: the holder draws a part of it at that look through the
// placed component's own custom property, which its :hover rule reads with the look as its fallback, so forced the
// property goes and the look stays; only the computed look is compared, a custom property alone drawing nothing
// (css-variables-1 §2)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles, selfMapping } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { drawnAsSeen } = await import('./from-code.mjs');
  const term = { contract: 1, component: 'Term', folder: 'term', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, mark: { kind: 'graphic', parent: 'root', width: 10, height: 2, background: '#000000' } }, variants: [{ when: { state: 'hover' }, set: { 'mark.background': '#ff0000' } }] };
  const tip = { contract: 1, component: 'Tip', folder: 'tip', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, term: { kind: 'instance', parent: 'root', component: 'Term', with: { State: 'Rest' } } },
    variants: [{ when: { shown: true }, set: { 'term.with': { State: 'Hover' } } }] };
  const library = { Term: term, Tip: tip }, files = selfSiteFiles(library, 'tip', { settingsOf: always(HOUSE) });
  const sel = selfMapping(tip, { library, settings: HOUSE }).byId.term;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to ask a drawn pointer value of (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      const at = (shown) => call(tab, (s0) => { const s = document.createElement('section'); s.append(window.R.tip({ shown: s0 })); document.getElementById('stage').replaceChildren(s); }, shown);
      await at(true);
      const viaProp = /:not\(:hover\)[^{]*\{\s*--ds-term__mark__/.test(files['all.css']);
      const on = await drawnAsSeen(tab, [{ id: 'term', selector: sel, pseudo: 'hover' }]);
      await at(false);
      const off = await drawnAsSeen(tab, [{ id: 'term', selector: sel, pseudo: 'hover' }]);
      ok('a part of a placed component drawn at its pointer look through its own custom property reads as that value; at rest it does not', viaProp && on.length === 1 && off.length === 0, JSON.stringify([viaProp, on, off]));
    } finally { await browser.close(); await site.close(); }
  }
}
// 2026-11-26: a stroke across the edge goes round at 1px: Chrome computes its outline offset snapped as a border width
// (calc(1px / -2) reads -1px, as an inside one would), so the reader takes the offset as written, resolved where it is
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  ok('an outline offset snaps as a border width: under 1px up to 1px, larger down to whole px, the sign kept', snappedOffset(-0.5) === -1 && snappedOffset(-1.5) === -1 && snappedOffset(-2) === -2 && snappedOffset(0) === 0 && snappedOffset(0.4) === 1);
  if (!fs.existsSync(findChrome())) ok('Chrome is here to resolve a written length in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>i { font-size: 40px }</style><div id="s" style="--w: 1px; font-size: 10px; outline: var(--w) solid red; outline-offset: calc(var(--w) / -2)"></div>' });
      const computed = await call(tab, () => getComputedStyle(document.getElementById('s')).outlineOffset);
      const said = await call(tab, lengthAt, ['#s', 'calc(var(--w) / -2)', CSS_WIDE]), none = await call(tab, lengthAt, ['#s', 'auto', CSS_WIDE]), kw = await call(tab, lengthAt, ['#s', 'inherit', CSS_WIDE]);
      const em = await call(tab, lengthAt, ['#s', '-0.05em', CSS_WIDE]);
      // covers from-code: css-calc-tokens
      ok('a 1px stroke across the edge computes a snapped offset, and its written one resolves to the half pixel it says', computed === '-1px' && said === -0.5 && snappedOffset(said) === -1 && none === null && kw === null && em === -0.5, `${computed} ${said} ${none} ${kw} ${em}`);
    } finally { await browser.close(); }
  }
}
// 2026-11-28: a layer inside a mirrored frame (turned too, or not) is measured in the frame's own axes, as Figma states
// its x: from the frame's left, never the mirror's (a glyph 11.14 in read 0.03, its far gap); which way each part was
// mirrored is kept while the mirror is set aside
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { unturn } = await import('./from-code.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to measure a mirrored frame in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const frame = (css) => `<div class="f" style="position: absolute; left: 40px; top: 40px; width: 20px; height: 26px; ${css}"><i style="position: absolute; left: 55%; top: 10px; width: 45%; height: 8px"></i></div>`;
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html>${frame('scale: -1 1; rotate: -75deg')}${frame('transform: scaleX(-1)')}${frame('scale: 1 -1')}` });
      const got = await call(tab, (src) => { const { mirrors, restore } = new Function(`return ${src}`)()(document.documentElement); try { return [...document.querySelectorAll('.f')].map((f) => { const r = f.firstChild.getBoundingClientRect(), p = f.getBoundingClientRect(); return [+(r.left - p.left).toFixed(2), +(r.top - p.top).toFixed(2), mirrors.get(f) || null]; }); } finally { restore(); } }, unturn.toString());
      const after = await call(tab, () => getComputedStyle(document.querySelector('.f')).scale);
      // covers from-code: flip
      ok('a layer in a mirrored frame is measured from the frame\'s own left, its mirror\'s way kept, and the mirror put back', JSON.stringify(got) === '[[11,10,"x"],[11,10,"x"],[11,10,"y"]]' && after === '-1 1', `${JSON.stringify(got)} ${after}`);
      // (mirrors composed per axis: two on one axis are none, one on each a half turn; one about an origin off the box's
      // middle set aside where it drew the box, at its left of 20, never back at 40)
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html>${frame('scale: -1 1; transform: scaleX(-1)')}${frame('scale: -1 -1')}${frame('scale: -1 1; transform-origin: 0 0')}${frame('scale: -1 1; width: 20.3px')}` });
      const composed = await call(tab, (src) => { const { mirrors, turned, restore } = new Function(`return ${src}`)()(document.documentElement); try { return [...document.querySelectorAll('.f')].map((f) => [mirrors.get(f) || null, turned.get(f) || 0, +f.getBoundingClientRect().left.toFixed(2)]); } finally { restore(); } }, unturn.toString());
      // covers from-code: flip rotation
      ok('mirrors compose per axis (two on one axis none, one on each a half turn), and one about an off-middle origin is set aside where it drew the box', JSON.stringify(composed) === '[[null,0,40],[null,180,40],["x",0,20],["x",0,40]]', JSON.stringify(composed));
      // (one moved by a share of its box and in z too: the shift goes on top of that move, its share and its z kept)
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html>${frame('scale: -1 1; transform-origin: 0 0; translate: -50% 0 3px')}` });
      const moved = await call(tab, (src) => { const f = document.querySelector('.f'), was = f.getBoundingClientRect().left; const { restore } = new Function(`return ${src}`)()(document.documentElement); try { return [+was.toFixed(2), +f.getBoundingClientRect().left.toFixed(2), /3px/.test(getComputedStyle(f).translate)]; } finally { restore(); } }, unturn.toString());
      ok('…a mirror set aside on a box moved by a share of it keeps the box where it drew it, its z move kept', moved[0] === moved[1] && moved[2], JSON.stringify(moved));
      // 2026-12-03: a spinner's endless turn, left running, read another angle at each read, each a row: paused at its
      // start before the turns are read, so every read says the same
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }</style>${frame('animation: spin 0.7s linear infinite')}` });
      const spinAt = () => call(tab, (src) => new Promise((done) => setTimeout(() => { const { turned, restore } = new Function(`return ${src}`)()(document.documentElement); try { done(turned.get(document.querySelector('.f')) || 0); } finally { restore(); } }, 130)), unturn.toString());
      const spins = [await spinAt(), await spinAt()];
      ok('an endless animation is paused at its start before turns are read: each read the same, no turn', JSON.stringify(spins) === '[0,0]', JSON.stringify(spins));
      // (review 2026-12-03: set aside, never paused at its first keyframe: a shimmer's fade read at 0% says its keyframe's
      // opacity, not the element's own; the element read as its own style, and the animation put back running)
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>@keyframes fade { from { opacity: 0.2 } to { opacity: 1 } }</style>${frame('opacity: 0.9; animation: fade 0.7s linear infinite')}` });
      const fade = await call(tab, (src) => { const { restore } = new Function(`return ${src}`)()(document.documentElement); const f = document.querySelector('.f'), during = getComputedStyle(f).opacity; restore(); return [during, document.getAnimations().map((a) => a.playState).join()]; }, unturn.toString());
      ok('an endless animation is set aside while read, its element at its own style, and put back running', JSON.stringify(fade) === '["0.9","running"]', JSON.stringify(fade));
      // a placed button whose host draws no box (display: contents) sits where its <button> does, pinned to its parent's
      // end: measured by that box, never the host's, which has none (a notification's close button read unplaced)
      const { insetsIn, turnOf, laidOutOf, laidOutRect } = await import('./from-code.mjs');
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><div data-contract-id="box" style="position: relative; width: 120px; height: 48px; display: flex"><x-b data-contract-id="b" style="display: contents"><button style="position: absolute; right: 0; top: 0; width: 48px; height: 48px; padding: 0; border: 0"></button></x-b></div>' });
      const laidSrc = `[${laidOutOf.toString()}, ${laidOutRect.toString()}]`, insetsAt = () => call(tab, ([src, usrc, tsrc, osrc]) => new Function(`return ${src}`)()(document, usrc, tsrc, osrc), [insetsIn.toString(), unturn.toString(), turnOf.toString(), laidSrc]);
      const at = await insetsAt();
      // covers from-code: position-xy absolute-in-auto-layout
      ok('a host that draws no box is measured where its control sits in the parent', JSON.stringify(at.b) === '{"x":72,"y":0,"end":0,"bottom":0}', JSON.stringify(at));
      // (review of 2026-11-30: one with two children, or whose one child is a part, by where its children are laid out)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><div data-contract-id="box" style="width: 120px; height: 48px; display: flex"><x-b data-contract-id="two" style="display: contents"><i style="width: 10px; height: 8px; margin-left: 20px"></i><i style="width: 10px; height: 8px"></i></x-b><x-b data-contract-id="host" style="display: contents"><i data-contract-id="host/part" style="width: 16px; height: 16px"></i></x-b></div>' });
      const two = await insetsAt();
      ok('a contents host with two children is measured by their union; one whose one child is a part, by that child', JSON.stringify(two.two) === '{"x":20,"y":0,"end":80,"bottom":40}' && JSON.stringify(two.host) === '{"x":40,"y":0,"end":64,"bottom":32}', JSON.stringify(two));
      // 2026-12-24: a box of auto-width texts centred in a parent: its room is the parent's width less the texts' whole px,
      // as Figma stores each (figma-fact:auto-width-text-rounds-up), and what is no rounding still moves it
      const roomOf = async (inner, { box = 'display: flex', words = '' } = {}) => {
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>p { margin: 0; font: 12px Helvetica, Arial, sans-serif; ${words} }</style><div data-contract-id="card" style="position: relative; width: 360px; height: 80px"><div data-contract-id="box" style="position: absolute; left: 50%; translate: -50% 0; ${box}">${inner}</div></div>` });
        const raw = await call(tab, () => [...document.querySelectorAll('p')].map((n) => n.getBoundingClientRect().width)), html = () => call(tab, () => document.body.innerHTML);
        const was = await html(), at = await insetsAt();
        return { raw, room: +(at.box.x + at.box.end).toFixed(2), kept: was === await html() };
      };
      const up = (r) => r.raw.reduce((t, w) => t + Math.ceil(w), 0), one = '<p data-contract-id="t">slot</p>';
      const single = await roomOf(one), five = await roomOf('<p>slot</p><p>Label</p><p>Typography</p><p>il</p><p>Headline</p>'), column = await roomOf('<p>slot</p><p>Typography</p>', { box: 'display: flex; flex-direction: column' });
      ok('the room beside auto-width texts is read with each as wide as Figma stores it, its advance rounded up: one, a row, a column\'s widest; the page is left as it was',
        single.raw[0] % 1 !== 0 && single.room === 360 - up(single) && five.room === 360 - up(five) && column.room === 360 - Math.ceil(Math.max(...column.raw)) && single.kept && five.kept, JSON.stringify([single, five, column]));
      const gap = await roomOf('<p>slot</p><p>Label</p><p>Typography</p><p>il</p><p>Headline</p>', { box: 'display: flex; gap: 1px' }), less = await roomOf('<p>slo</p>'), spaced = await roomOf(one, { words: 'letter-spacing: 0.5px;' });
      ok('…a gap 4 px off in a row of five and a missing letter still move the room; a last letter\'s spacing, which Figma leaves out, does not',
        gap.room === five.room - 4 && less.room > single.room && spaced.room === 360 - Math.ceil(spaced.raw[0] - 0.5), JSON.stringify([gap, less, spaced]));
      const wrapped = await roomOf('<p>Typography Headline</p>', { box: 'width: 70.5px' }), given = await roomOf('<p style="width: 40.4px">slot</p>'), cut = await roomOf('<p style="max-width: 20.4px; overflow: hidden; white-space: nowrap">Typography</p>');
      ok('…and a text that wraps, one given a width and one cut short keep the width they have', wrapped.room === 289.5 && Math.abs(given.room - 319.6) < 0.05 && Math.abs(cut.room - 339.6) < 0.05, JSON.stringify([wrapped, given, cut]));
      // (2026-12-24, a review: the text's style put back between the two measures let its own transitions run)
      const moving = await roomOf('<p style="min-width: 100.5px; transition: all 1s linear">slot</p>'), left = await call(tab, () => document.getAnimations().length);
      ok('…a text with a transition is measured at rest, and nothing is left moving on the page', Math.abs(moving.room - 259.5) < 0.05 && left === 0 && moving.kept, JSON.stringify([moving, left]));
      // (a layer scaled with a box its words size: both layouts are said, each whole in itself)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>p { margin: 0; font: 12px Helvetica, Arial, sans-serif }</style><div data-contract-id="hug" style="position: relative; display: inline-flex; padding: 0 16px"><p>slot</p><i data-contract-id="hug/rip" style="position: absolute; left: 25%; top: 0; width: 100%; height: 10px"></i></div>' });
      const hugW = await call(tab, () => document.querySelector('[data-contract-id=hug]').getBoundingClientRect().width), rip = (await insetsAt())['hug/rip'];
      ok('…and a part scaled with a box its words size says where it sits on the page as drawn beside the one at whole px', hugW % 1 !== 0 && rip.x === Math.ceil(hugW) / 4 && rip.end === -rip.x && !!rip.drawn && Math.abs(rip.drawn.x - hugW / 4) < 0.02 && Math.abs(rip.drawn.x + rip.drawn.end) < 0.02, JSON.stringify([hugW, rip]));
      // (2026-12-24, a review: where its share cannot be worked out, a parent with a border here, its near edge is the walk's own, off the same page as its far one)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>[data-contract-id="hug/rip"] { position: absolute; left: 25%; width: 100%; top: 0; height: 10px }</style><div data-contract-id="hug" style="position: relative; width: 55.34px; height: 20px"><i data-contract-id="hug/rip"></i></div>' });
      const near = [{ id: 'hug', kind: 'container', width: 55.34, height: 20, border: { width: 1, inLayout: true } }, { id: 'hug/rip', parent: 'hug', kind: 'container', width: 55.34, height: 10 }];
      await (await import('./from-code-page.mjs')).readSizes({ authoredWidth: (await import('../parity/external.mjs')).authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw: near, rawWith: near, styles: new Map(), readCut: async () => {}, lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: { 'hug/rip': ['block', 'block'] }, layoutOf: () => null, mainOf: () => null, writtenRoom: async () => 55.34, positionedUp: async () => true,
        insets: { 'hug/rip': { x: 14, y: 0, end: -14, bottom: 10, drawn: { x: 13.84, y: 0, end: -13.84, bottom: 10 } } } });
      ok('…and a scaled part whose share is not worked out takes both its edges off the page as drawn', near[1].constraints.horizontal === 'scale' && near[1].absolute.x === 13.84 && near[1].absolute.end === -13.84, JSON.stringify(near[1]));
      // (2026-12-24, a review: a far edge written as a share, its point the walk's own: both off the page as drawn, never the far one off the whole px)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>[data-contract-id="hug/pin"] { position: absolute; right: 10%; width: 10px; top: 0; height: 10px }</style><div data-contract-id="hug" style="position: relative; width: 55.34px; height: 20px"><i data-contract-id="hug/pin"></i></div>' });
      const pin = [{ id: 'hug', kind: 'container', width: 55.34, height: 20 }, { id: 'hug/pin', parent: 'hug', kind: 'container', width: 10, height: 10, absolute: { x: 39.81, y: 0 } }];
      await (await import('./from-code-page.mjs')).readSizes({ authoredWidth: (await import('../parity/external.mjs')).authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw: pin, rawWith: pin, styles: new Map(), readCut: async () => {}, lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: { 'hug/pin': ['block', 'block'] }, layoutOf: () => null, mainOf: () => null, writtenRoom: async () => 55.34, positionedUp: async () => true,
        insets: { 'hug/pin': { x: 40.4, y: 0, end: 5.6, bottom: 10, drawn: { x: 39.81, y: 0, end: 5.53, bottom: 10 } } } });
      ok('…and a part whose far edge is written as a share takes both its edges off the page as drawn', pin[1].constraints.horizontal === 'max' && pin[1].absolute.x === 39.81 && pin[1].absolute.end === 5.53, JSON.stringify(pin[1]));
      const whole = await roomOf('<p>———</p>');
      ok('…and one already a whole px wide gains none', whole.raw[0] === 36 && whole.room === 324, JSON.stringify(whole));
    } finally { await browser.close(); }
  }
}
// 2026-11-28: a hugging group every layer of which a boolean shows, centred in a root of fixed size, derived from its
// spec, drawn on the self page and read by the reader: with every boolean off it holds nothing and keeps the size it was
// drawn at, as Figma keeps it (derive's whileEmpty, to-code's EMPTY_ONLY), so its room is the design's 56; with a layer
// shown it hugs that layer
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call } = await import('../shared/cdp.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const { emptyRuleSource, BOUND_CSS, EMPTY_FORMS } = await import('./from-code.mjs');
  const { centredGroupSpec } = await import('./fixtures/centred-group-spec.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const panel = { ...derive(centredGroupSpec()), folder: 'panel' };
  const files = selfSiteFiles({ Panel: panel }, 'panel', { tokensCss: ':root {}\n', settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw an emptied group in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      // (in a room as wide as the design draws the root, as from-code reads it: a fixed root fills its room; the group
      // found by the page's own attribute, data-part, and its insets measured off the room)
      const at = async (args) => call(tab, (a) => {
        const s = document.createElement('section'); s.style.cssText = 'display: block; width: 120px'; s.append(window.R.panel(a)); document.getElementById('stage').replaceChildren(s);
        const g = s.querySelector('[data-part="group"]').getBoundingClientRect(), r = s.firstElementChild.getBoundingClientRect();
        return { x: +(g.left - r.left).toFixed(2), end: +(r.right - g.right).toFixed(2), room: +(r.width - g.width).toFixed(2) };
      }, args);
      const none = await at({ showLead: false, showTrail: false }), lead = await at({ showLead: true, showTrail: false }), both = await at({});
      ok('a group every layer of which a boolean shows, all off, keeps the size it was drawn at: its room the design\'s 56', none.x === 28 && none.end === 28 && none.room === 56, JSON.stringify(none));
      ok('…with a layer shown it hugs that layer (the 24 lead, room 96), and with both, the wider (room 56)', lead.room === 96 && both.room === 56, JSON.stringify([lead, both]));
      // the size a box keeps while empty is read off the stylesheet, nothing on the page moved (no child taken out, so no
      // observer fires and focus stays); where every child the box holds is drawn as none, the rule cannot apply, and the
      // reader is told so rather than read a size the box does not keep
      const MIN = Object.fromEntries(['minWidth', 'minHeight'].map((f) => [f, BOUND_CSS.filter(([, side]) => side === f).map(([css]) => css)]));
      const read = (hide) => call(tab, ([src, sel, min, hide]) => {
        const s = document.createElement('section'); s.style.cssText = 'display: block; width: 120px'; s.append(window.R.panel({})); document.getElementById('stage').replaceChildren(s);
        const g = s.querySelector('[data-part="group"]'), lead = g.querySelector('[data-part="lead"]');
        // (hidden as code hides a part: display none; the hidden attribute alone loses to the sheet's own display)
        if (hide) for (const k of g.children) k.style.display = 'none';
        lead.tabIndex = 0; lead.focus();
        const kids = [...g.childNodes], seen = []; const mo = new MutationObserver((m) => seen.push(...m)); mo.observe(s, { childList: true, subtree: true, attributes: true });
        const got = new Function(`return ${src}`)()(g, sel, min);
        seen.push(...mo.takeRecords()); mo.disconnect();
        return { got, moved: seen.length, same: kids.every((k, i) => g.childNodes[i] === k), focused: document.activeElement === lead, width: g.getBoundingClientRect().width };
      }, [emptyRuleSource(), EMPTY_FORMS, MIN, hide]);
      const shown = await read(false), hidden = await read(true);
      // covers from-code: min-width
      ok('the size a box keeps while empty is read off the stylesheet, nothing on the page moved',
        shown.got.sides.minWidth?.raw === '4rem' && shown.got.sides.minHeight?.raw === '5.75rem' && !shown.got.hiddenAll && shown.moved === 0 && shown.same && shown.focused, JSON.stringify(shown));
      ok('…and a box whose every child is drawn as none, which the rule does not size (it still holds them), is said so',
        hidden.got.hiddenAll === true && hidden.width === 0, JSON.stringify(hidden));
    } finally { await browser.close(); await site.close(); }
  }
}
// the empty-only rules a sheet may write, read as the cascade would give them to the box emptied: nested with `&`, the
// child-only spelling and :empty taken; one below another box (a space before it) not this box's; a var() from the
// rule's own custom property, or its fallback, and a calc() summed; what it cannot weigh said (a container query, two
// rules giving one size different values)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { emptyRuleSource, BOUND_CSS, EMPTY_FORMS } = await import('./from-code.mjs');
  const MIN = Object.fromEntries(['minWidth', 'minHeight'].map((f) => [f, BOUND_CSS.filter(([, side]) => side === f).map(([css]) => css)]));
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read empty-only rules in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const css = `.a { & :not(:has(*)) { min-width: 99px; } &:not(:has(> *)) { --w: 2rem; min-width: var(--w); min-height: var(--none, calc(1rem + 4px)); } }
        .b:empty { min-width: 12px; } .b:not(:has(*)) { min-width: 14px; }
        @container (min-width: 1px) { .c:not(:has(*)) { min-width: 5px; } } .d:empty { min-width: 7px; }
        .e > .f:not(:has(*)) { min-height: 36px; } .e:where([data-x]) > .f:not(:has(*)) { min-height: 28px; } .e:where([data-x]):where([data-y]) > .f:not(:has(*)) { min-height: unset; }
        @layer one { .g:not(:has(*)) { min-width: 3px; } } .g:not(:has(*)) { min-width: 4px; } .h:not(:has(*)) { min-width: 6px !important; } .h:not(:has(*)) { min-width: 8px; }
        .i:empty, #i:empty { min-width: 12px; } .i.i2:empty { min-width: 14px; } .j:empty { min-width: revert-layer; min-height: revert; } .k:not(:has(*)), .k:empty { min-width: 16px; }`;
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css}</style><div class="a" id="a"><i></i></div><div class="b" id="b"><i></i></div><div class="c" id="c"><i></i></div><div class="d" id="d">words<i></i></div><div class="e" data-x><div class="f" id="f"><i></i></div></div><div class="e" data-x data-y><div class="f" id="f2"><i></i></div></div><div class="g" id="g"><i></i></div><div class="h" id="h"><i></i></div><div class="i i2" id="i"><i></i></div><div class="j" id="j"><i></i></div><div class="k" id="k">words<i></i></div>` });
      const read = (id) => call(tab, ([src, id, forms, min]) => new Function(`return ${src}`)()(document.getElementById(id), forms, min), [emptyRuleSource(), id, EMPTY_FORMS, MIN]);
      const a = await read('a'), b = await read('b'), c = await read('c');
      const all = await call(tab, ([src, forms]) => new Function(`return ${src}`)()(null, forms, {}), [emptyRuleSource(), EMPTY_FORMS]);
      // covers from-code: css-fallback css-has
      ok('a nested empty-only rule is read with & resolved, its var() from its own custom property and a fallback calc() summed; one below another box is not this box\'s',
        JSON.stringify(a.sides) === '{"minWidth":{"raw":"var(--w)","resolved":"32px"},"minHeight":{"raw":"var(--none, calc(1rem + 4px))","resolved":"20px"}}', JSON.stringify(a));
      // two values, the cascade's taken: the last in sheet order (14px) is not the one it picks (.b:empty is 0,2,0,
      // .b:not(:has(*)) 0,1,0, as :has(*) counts its argument, *: 12px)
      // covers from-code: min-width
      ok('…:empty and the house spelling both seen, and of two values the more specific read',
        b.sides.minWidth?.raw === '12px' && b.sides.minWidth.resolved === '12px', JSON.stringify(b));
      const i = await read('i'), j = await read('j'), k = await read('k');
      ok('…a rule another of its selectors gives the box is not also said unread for its :empty one', k.sides.minWidth?.raw === '16px' && !k.said.some((t) => t.startsWith('.k')), JSON.stringify(k));
      ok('…a rule weighs what the most specific of its selectors that hold does, whatever their order in its list', i.sides.minWidth?.raw === '12px' && i.matched.join() === '#i:empty,.i.i2:empty', JSON.stringify(i));
      ok('…and a size rolled back by revert or revert-layer is said, never taken for none', !Object.keys(j.sides).length && j.said.filter((t) => /written revert(-layer)? while empty/.test(t)).length === 2, JSON.stringify(j));
      // 2026-12-21 (S2): a sheet that states a combination's empty size in :where() rules, each as specific as the
      // last, gives the last one the box matches; and one unset there gives none
      const f = await read('f'), f2 = await read('f2'), g = await read('g'), h = await read('h');
      ok('…rules :where() leaves equally specific: the last the box matches read, and one unset there leaves none',
        f.sides.minHeight?.resolved === '28px' && !f2.sides.minHeight && !f2.said.some((x) => /^minHeight/.test(x)), JSON.stringify([f, f2]));
      ok('…and values across layers or with !important not weighed, said, none read',
        !g.sides.minWidth && g.said.some((x) => /^minWidth: 2 rules .*across layers/.test(x)) && !h.sides.minWidth && h.said.some((x) => /^minWidth: 2 rules .*across layers/.test(x)), JSON.stringify([g, h]));
      ok('…and a rule inside a container query is not read, and said', !c.sides.minWidth && all.said.some((x) => /^@container/.test(x)), JSON.stringify([c, all.said]));
      // :empty on a box holding text beside its elements never holds once they go: seen, said, not read
      const d = await read('d');
      ok('…an :empty on a box holding text beside its elements is not read, and said', !d.sides.minWidth && d.seen.includes('.d:empty') && d.said.some((x) => /^\.d:empty: :empty never holds/.test(x)), JSON.stringify(d));
      // and asked within the component, a rule naming a box outside it is not its own (present only inside)
      const inA = await call(tab, ([src, forms]) => new Function(`return ${src}`)()(null, forms, {}, '#a'), [emptyRuleSource(), EMPTY_FORMS]);
      ok('…a rule is the component\'s only where its box is the component or inside it', inA.rules.filter((x) => x.present).every((x) => x.sel.startsWith(':is(.a)')) && inA.rules.some((x) => x.sel === '.b:empty' && !x.present), JSON.stringify(inA.rules));
    } finally { await browser.close(); }
  }
}
// …and end to end, the self leg's reading (from-code --self) held to the contract by roundTrip: the size the group keeps
// while empty is read at every combination, those where a layer fills it too (the sheet's rule is the code's whatever
// the box holds), and its room is the design's at each, emptied or hugging; a part whose point no tree records in its
// variant's frame (placeUnrecorded) is a row, the code's place there unchecked rather than a guess passed
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const { roundTrip } = await import('./to-figma.mjs');
  const { centredGroupSpec } = await import('./fixtures/centred-group-spec.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const selfRead = (spec, tokens = ':root { --x: 0; }\n', { patch = null, snapTokens = {}, faces = false, elements = null } = {}) => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'emptied-group-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', ...(faces && { stylesheets: ['styles/fonts.css'] }), graphics: false } });
      // (a face the project serves, for a text that draws words: Kit Sans, the fixture's)
      if (faces) { put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n'); put(path.join(repo, 'styles', 'kit.ttf'), faces); }
      put(path.join(repo, 'styles', '_tokens.scss'), tokens);
      put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), snapTokens);
      put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', ...(elements && { components: { elements } }), code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const contract = derive(spec);
      if (patch) patch(contract);
      put(path.join(comps, 'panel', 'contract.json'), contract);
      put(path.join(comps, 'panel', 'figma.json'), spec);
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'panel', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'panel.json');
      const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null;
      const report = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
      return { r, got, notes: (report && report.notes) || [], rows: got ? roundTrip(contract, got, { layoutUnit: true }).rows : null };
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  };
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read an emptied group in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    // a line height the design states as a share, beside one in px that comes to the same: each back as it was stated, on a
    // text, on a part of one, and where a mode moves the size alone
    { const { face } = await import('./fixtures/face.mjs'), words = (name, more) => ({ type: 'TEXT', name, text: 'Helper text', w: 150, h: 30, x: 0, y: 0, textStyle: 'literal', fontSize: 20, fontFamily: 'Kit Sans', fontStyle: 'Regular', fills: ['#161616'], ...more });
      const spec = { name: 'Panel', id: '9:9', props: {}, variants: [{ name: 'Panel', type: 'COMPONENT', w: 200, h: 270, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [words('Share', { lineHeight: '150%' }), words('Fixed', { lineHeight: '30' }), words('Moved', { lineHeight: '150%', bindings: { fontSize: 'Font/size' } }), words('Spaced', { lineHeight: '30', letterSpacing: '-5%' }), words('Fixed spacing', { lineHeight: '30', letterSpacing: '1' }), words('Moved spacing', { lineHeight: '30', letterSpacing: '5%', bindings: { fontSize: 'Font/size' } }), words('Parts', { textStyle: 'mixed', fontSize: undefined, letterSpacing: undefined, styledTextSegments: ['150%', '30'].map((lineHeight, k) => ({ start: k * 7, end: k ? 11 : 7, letterSpacing: k ? '1' : '5%', textStyle: 'literal', fontSize: 20, fontFamily: 'Kit Sans', fontStyle: 'Regular', lineHeight })) }),
        ...[['Shared', '5%'], ['Shared px', '1']].map(([name, letterSpacing]) => words(name, { fontSize: undefined, lineHeight: '30', letterSpacing, styledTextSegments: [10, 20].map((fontSize, k) => ({ start: k * 7, end: k ? 11 : 7, fontSize })) }))] }] };
      const x = selfRead(spec, ':root { --font-size: 20px; }\n[data-size="small"] { --font-size: 10px; }\n', { faces: face('Kit Sans'), snapTokens: { collections: { Font: { modes: ['Large', 'Small'], values: { Large: { 'Font/size': 20 }, Small: { 'Font/size': 10 } } } }, textStyles: [] } });
      const said = x.got && Object.values(x.got.anatomy).filter((e) => e.kind === 'text').flatMap((e) => (e.styledTextSegments || [e]).map((p) => p.typography)), type = said && said.map((t) => (typeof t === 'string' ? t : `${t.fontSize} ${t.lineHeight}`));
      const spacing = x.got && Object.values(x.got.anatomy).filter((e) => e.kind === 'text').flatMap((e) => (e.styledTextSegments || [e]).map((p) => p.letterSpacing ?? 0));
      ok('the self leg reads a share of the size back as that share, on a part of a text and beside a size a mode moves too, and px that come to the same back as px', !!type && type.join() === 'literal 20/150% regular Kit Sans,literal 20/30 regular Kit Sans,Font/size 150%,literal 20/30 regular Kit Sans,literal 20/30 regular Kit Sans,Font/size 30,literal 20/150% regular Kit Sans,literal 20/30 regular Kit Sans,literal 10/30 regular Kit Sans,literal 20/30 regular Kit Sans,literal 10/30 regular Kit Sans,literal 20/30 regular Kit Sans' && !x.rows.some((r) => /typography|Segments/.test(r.at) && !['mixed', 'literal'].includes(r.library)), JSON.stringify([type, x.rows, x.r.stderr.slice(-400)]));
      ok('…and a letter spacing the same way: a share as that share, tightening, on a part and beside a size a mode moves too, px as px', !!spacing && spacing.join() === '0,0,0,-5%,1,5%,5%,1,0,0,0,0' && !x.rows.some((r) => /letterSpacing/.test(r.at)), JSON.stringify([spacing, x.rows]));
      ok('…and one spacing over parts of several sizes, a share or px, said once, on the text', !!x.got && ['shared', 'sharedPx'].map((k) => x.got.anatomy[k].letterSpacing).join() === '5%,1' && !x.rows.some((r) => /^shared.*(letterSpacing|Segments)/.test(r.at)), JSON.stringify([x.got && [x.got.anatomy.shared, x.got.anatomy.sharedPx], x.rows])); }
    const { r, got, rows } = selfRead(centredGroupSpec());
    // covers from-code: min-width
    ok('the self leg reads a group every layer of which a boolean shows as the design keeps it: its empty size at every combination, its room the design\'s, no row',
      r.status === 0 && !!rows && !rows.length && got.anatomy.group.minWidth === 64 && JSON.stringify(got.anatomy.group.whileEmpty) === '["minWidth","minHeight"]', JSON.stringify([r.status, rows, got && got.anatomy.group, r.stderr.slice(-400)]));
    // (at two sizes, md 120 wide and lg 160, so the code's point there differs: one row, merged over both, never a row
    // per point drawn)
    const lost = selfRead(centredGroupSpec({ wideFlip: true, unconstrained: true, lg: { rootW: 160, flips: ['lead', 'trail'] } }));
    const unplaced = (lost.rows || []).filter((x) => x.at === 'group.placeUnrecorded'), drawnAt = (lost.rows || []).filter((x) => /^group\.absolute/.test(x.at));
    ok('…and a part whose point no tree records there is one row on placeUnrecorded at every such combination, its drawn point not compared, never passed',
      lost.r.status === 0 && unplaced.length === 1 && unplaced[0].library && unplaced[0].library.placeUnrecorded === true && unplaced[0].in === 2 && !drawnAt.length, JSON.stringify([lost.r.status, lost.rows, lost.r.stderr.slice(-400)]));
    // and code whose own sheet hides every part the group holds (display: none, over the component's own display): the
    // rule sized while empty never applies, so no size is read, the reading says why, and the design's minimum is a row
    const hid = selfRead(centredGroupSpec(), ':root { --x: 0; }\nds-panel [data-part="lead"], ds-panel [data-part="trail"] { display: none !important; }\n');
    ok('…and a group whose code hides every part it holds reads no size while empty: a row on its minimum, and a note',
      hid.r.status === 0 && !!hid.rows && hid.rows.some((x) => x.at === 'group.minWidth') && hid.notes.some((x) => /^group: every element it holds drawn as none/.test(x)), JSON.stringify([hid.r.status, hid.rows, hid.notes, hid.r.stderr.slice(-400)]));
    // a stroke drawn as an inset box-shadow, a transparent outline of its width beside it for forced colours (to-code,
    // css.mjs; 2026-12-03): read back as the stroke alone, never as a second, outline stroke or a ring
    const stroked = centredGroupSpec();
    const lead = (n) => { if (n.name === 'Lead') Object.assign(n, { strokes: ['#0000ff'], strokeAlign: 'INSIDE', strokeSides: [2, 2, 2, 2] }); (n.children || []).forEach(lead); };
    stroked.variants.forEach(lead);
    const st = selfRead(stroked);
    // covers from-code: stroke-inside stroke-solid
    ok('…and a stroke drawn as an inset ring beside its transparent outline reads back as that stroke alone: no row',
      st.r.status === 0 && !!st.rows && !st.rows.length && /0, 0, 255/.test((st.got.anatomy['group/lead'].border || {}).color) && !st.got.anatomy['group/lead'].border.align, JSON.stringify([st.r.status, st.rows, st.got && st.got.anatomy['group/lead'], st.r.stderr.slice(-400)]));
    // (reports 90c0015b, 511854bd: a root and a part whose strokes take room, uneven on start and end, written as
    // border-inline-start and -end; the group centred in the root between them; read back through the page's walk,
    // borderSides, and each side's width token by direction)
    const bordered = centredGroupSpec();
    const edge = (n) => { if (n.type === 'COMPONENT' || n.name === 'Lead') Object.assign(n, { strokes: ['#0000ff'], strokeAlign: 'INSIDE', strokeSides: [1, 3, 1, 2], strokesInLayout: true }); (n.children || []).forEach(edge); };
    bordered.variants.forEach(edge);
    const bd = selfRead(bordered);
    ok('…and uneven borders that take room, on the root and a part, read back side by side through the page\'s walk, the part centred between them in place: no row',
      bd.r.status === 0 && !!bd.rows && !bd.rows.length && JSON.stringify((bd.got.anatomy['group/lead'].border || {}).sides) === '{"top":1,"end":3,"bottom":1,"start":2}' && (bd.got.anatomy.root.border || {}).inLayout === true,
      JSON.stringify([bd.r.status, bd.rows, bd.got && bd.got.anatomy['group/lead'], bd.got && bd.got.anatomy.root && bd.got.anatomy.root.border, bd.r.stderr.slice(-600)]));
    // (S2 F28, 2026-12-11: and beside it an inner shadow with no offset or blur, a ring of its own (a slider's thumb at
    // focus, its stroke and a white ring inside it): the stroke is its own rings alone, read before the effect's (css.mjs
    // lists a stroke's first), the ring after them the effect, never dropped as a second stroke; inside, outside, on one
    // side and taking room alike. (A centred stroke beside one is read wrong before and after: an open gap)
    const ringShapes = { inside: { strokeAlign: 'INSIDE', strokeSides: [2, 2, 2, 2] }, outside: { strokeAlign: 'OUTSIDE', strokeSides: [2, 2, 2, 2] }, side: { strokeAlign: 'INSIDE', strokeSides: [0, 0, 2, 0] }, layout: { strokeAlign: 'INSIDE', strokeSides: [2, 2, 2, 2], strokesInLayout: true } };
    const ringRead = Object.entries(ringShapes).map(([k, extra]) => {
      const sp = centredGroupSpec(), put2 = (n) => { if (n.name === 'Lead') Object.assign(n, { strokes: ['#0000ff'], ...extra, effect: 'literal', effects: ['INNER_SHADOW:spread'], effectLayers: [{ type: 'INNER_SHADOW', x: 0, y: 0, blur: 0, spread: 3, color: '#ffffff' }] }); (n.children || []).forEach(put2); };
      sp.variants.forEach(put2);
      const rg = selfRead(sp), rl = rg.got && rg.got.anatomy['group/lead'];
      return [k, rg.r.status === 0 && !!rg.rows && !rg.rows.length && /0, 0, 255/.test(((rl || {}).border || {}).color) && (((rl || {}).shadow || {}).layers || []).length === 1 && ((l) => l.type === 'INNER_SHADOW' && !l.x && !l.y && !l.blur && l.spread === 3 && /255, 255, 255/.test(l.color))(rl.shadow.layers[0]), [rg.rows, rl]];
    });
    // covers from-code: stroke-inside stroke-outside stroke-per-side inner-shadow
    ok('…and an inner shadow ring beside a stroke, inside, outside, on one side or taking room, reads back as the stroke and that shadow: no row',
      ringRead.every(([, good]) => good), JSON.stringify(ringRead.filter(([, good]) => !good)));
    // 2026-12-20, review of e0245c162: and end to end, the walk takes the ring back from the page: two paints draw two mask
    // layers, which Chrome computes as `exclude, exclude` (a self read gave the ring no reading, drawn: null); its
    // stops short of 0 and 1, each seam stop the writer added dropped
    { const ang = { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0.12, color: '#82b536' }, { position: 0.93, color: '#ffa900' }] };
      const rg = selfRead(centredGroupSpec(), undefined, { patch: (k) => { for (const e of [k.anatomy['group/lead'], ...(k.variants || []).map((v) => (v.anatomy || {})['group/lead']).filter(Boolean)]) Object.assign(e, { border: { color: [ang, ang], align: 'outside', width: 2 } }); } });
      const rl = rg.got && rg.got.anatomy['group/lead'];
      ok('…and an angular gradient stroke, two paints, drawn as a conic ring reads back through the page\'s walk as its paints: no row',
        rg.r.status === 0 && !!rg.rows && !rg.rows.length && JSON.stringify(((rl || {}).border || {}).color) === JSON.stringify([ang, ang]), JSON.stringify([rg.rows, rl && rl.border, rg.r.stderr && rg.r.stderr.slice(-800)])); }
    // 2026-12-20: an angular gradient stroke drawn as a conic ring on the part's ::after (rules.mjs angularRingCss), read
    // in Chrome as the walk reads it and taken back by angularRingRead to the same paints, the seam's stops dropped
    // (review of aefbb87b1: the writer's seam stops in degrees, Chrome keeping the unit, browser-fact:conic-stop-unit-kept,
    // so a paint's own stops at 0 and 1 in one colour stay, [A 0, B .5, A 1] and [R .1, G .5, O 1] read back whole)
    { const { angularRingRead } = await import('./rules.mjs'), { declarations } = await import('./css.mjs'), { launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
      const paint = { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0.12, color: '#82b536' }, { position: 0.325, color: '#0469ff' }, { position: 0.93, color: '#ffa900' }] };
      const both = { ...paint, stops: [{ position: 0, color: '#ff0000' }, { position: 0.5, color: '#0000ff' }, { position: 1, color: '#ff0000' }] };
      const last = { ...paint, stops: [{ position: 0.1, color: '#ff0000' }, { position: 0.5, color: '#00ff00' }, { position: 1, color: '#ffa500' }] };
      const css = (l) => l.map(([p, v]) => `${p}:${v}`).join(';');
      const browser = await launch({});
      try {
        const tab = await attach(await newPage(browser.endpoint));
        const own = [];
        for (const q of [both, last]) {
          const Q = { kind: 'graphic', width: 100, height: 50, radius: 4, absolute: { x: 0, y: 0 }, border: { color: q, align: 'outside', width: 2 } }, dq = declarations(Q, { pseudo: true }, { token: (t) => `var(--${t})`, textStyle: () => [] });
          await navigate(tab, 'http://conic-ring.test/', { html: `<!doctype html><style>#r{position:absolute;box-sizing:border-box;width:${Q.width}px;height:${Q.height}px;${css(dq.decls)}} #r::after{${css(dq.after || [])}}</style><body style="margin:0"><div id="r"></div>` });
          const oq = await call(tab, () => { const n = document.getElementById('r'), s = getComputedStyle(n), f = getComputedStyle(n, '::after');
            return { image: f.backgroundImage, left: parseFloat(f.left), padLeft: parseFloat(f.paddingLeft), padTop: parseFloat(f.paddingTop), transform: f.transform, w: parseFloat(s.width), h: parseFloat(s.height) }; });
          own.push([q, oq, angularRingRead(oq, oq.w, oq.h)]);
        }
        ok('…and the stops a paint has at 0 and 1 in one colour read back whole in Chrome, never taken for the seam the writer adds',
          own.every(([q, , b]) => !!b && JSON.stringify(b.color.stops) === JSON.stringify(q.stops)) && !/\) [\d.]+deg/.test(own[0][1].image) && /\) 0deg,/.test(own[1][1].image) && !/ 360deg/.test(own[1][1].image), JSON.stringify(own));
      const P = { kind: 'graphic', width: 173.294464, height: 88.403587, radius: 7.8, absolute: { x: 0, y: 0 }, border: { color: [paint, paint], align: 'outside', width: 2 } };
      const d = declarations(P, { pseudo: true }, { token: (t) => `var(--${t})`, textStyle: () => [] });
        await navigate(tab, 'http://conic-ring.test/', { html: `<!doctype html><style>#r{position:absolute;box-sizing:border-box;width:${P.width}px;height:${P.height}px;${css(d.decls)}} #r::after{${css(d.after || [])}}</style><body style="margin:0"><div id="r"></div>` });
        const o = await call(tab, () => { const n = document.getElementById('r'), s = getComputedStyle(n), f = getComputedStyle(n, '::after');
          return { image: f.backgroundImage, left: parseFloat(f.left), padLeft: parseFloat(f.paddingLeft), padTop: parseFloat(f.paddingTop), transform: f.transform, w: parseFloat(s.width), h: parseFloat(s.height), composite: f.maskComposite }; });
        const back = angularRingRead(o, o.w, o.h);
        ok('…and an angular gradient stroke drawn as a conic ring on the ::after reads back in Chrome as its paints, outside, at its width',
          /^exclude(, exclude)*$/.test(o.composite) && / 0deg,.* 360deg\)/.test(o.image) && !!back && back.align === 'outside' && back.width === 2 && JSON.stringify(back.color) === JSON.stringify([paint, paint]), JSON.stringify([o, back]));
      } finally { await browser.close(); } }
    // 2026-12-20: a shadow layer blended MULTIPLY on top of a plain one: css.mjs draws it on the part's ::before under
    // mix-blend-mode, and the walk reads it back off that ::before as the top layer in that blend: no row
    { const sp = centredGroupSpec(), put3 = (n) => { if (n.name === 'Lead') Object.assign(n, { effect: 'literal', effects: ['DROP_SHADOW', 'INNER_SHADOW'], effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#ff0000' }, { type: 'INNER_SHADOW', x: 0, y: 0, blur: 6, spread: 0, color: '#000000', blendMode: 'MULTIPLY' }] }); (n.children || []).forEach(put3); };
      sp.variants.forEach(put3);
      const rg = selfRead(sp), ls = ((rg.got && rg.got.anatomy['group/lead'] || {}).shadow || {}).layers || [];
      // covers from-code: shadow-blend
      ok('…and a shadow layer blended MULTIPLY reads back off the ::before that draws it, in its blend, on top: no row',
        rg.r.status === 0 && !!rg.rows && !rg.rows.length && ls.length === 2 && ls[0].type === 'DROP_SHADOW' && !ls[0].blendMode && ls[1].type === 'INNER_SHADOW' && ls[1].blendMode === 'MULTIPLY', JSON.stringify([rg.rows, ls, rg.r.stderr && rg.r.stderr.slice(-400)])); }
    // 2026-12-11 (S2 F26): end to end, a part a boolean variable shows per mode (its name marked with an emoji, as a
    // remote library's are) and blurs of both kinds, a layer blur listed before a shadow: the sheet writes them, the
    // reader reads the variable back from the part's display under each mode's attribute and each blur from its filter,
    // and roundTrip finds no row
    const flag = '🌮 Breakpoint/XL+L+M', snap = { collections: { '🌮 Responsive': { modes: ['XL - 1768+', 'S - 768'], defaultMode: 'XL - 1768+', values: { 'XL - 1768+': { [flag]: true }, 'S - 768': { [flag]: false } } } } };
    const vb = selfRead(centredGroupSpec(), ':root { --x: 0; }\n', { snapTokens: snap, patch: (c) => {
      c.anatomy['group/trail'].visible = flag;
      c.anatomy['group/lead'].shadow = { layers: [{ type: 'LAYER_BLUR', blur: 6 }, { type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: 'rgb(0 0 0 / 0.25)' }] };
      c.anatomy.root.shadow = { layers: [{ type: 'BACKGROUND_BLUR', blur: 20 }] };
    } });
    // covers from-code: var-boolean layer-blur background-blur
    ok('…and a visibility bound to a boolean per mode and blurs of both kinds are written and read back: no row',
      vb.r.status === 0 && !!vb.rows && !vb.rows.length && vb.got.anatomy['group/trail'].visible === flag && JSON.stringify(vb.got.anatomy.root.shadow) === JSON.stringify({ layers: [{ type: 'BACKGROUND_BLUR', blur: 20 }] }),
      JSON.stringify([vb.r.status, vb.rows, vb.got && [vb.got.anatomy['group/trail'], vb.got.anatomy['group/lead'].shadow, vb.got.anatomy.root.shadow], vb.r.stderr.slice(-600)]));
    // and code whose modes do not hide it where the variable is false (a hand-written rule showing it there): the variable
    // is not held, a row
    const wrong = selfRead(centredGroupSpec(), ':root { --x: 0; }\n[data-responsive="s-768"] { --breakpoint-xl-l-m--display: initial !important; }\n', { snapTokens: snap, patch: (c) => { c.anatomy['group/trail'].visible = flag; } });
    ok('…and one whose code shows it in a mode the variable hides it in is not read as bound: a row on visible',
      wrong.r.status === 0 && !!wrong.rows && wrong.rows.some((x) => x.at === 'group/trail.visible') && !wrong.got.anatomy['group/trail'].visible, JSON.stringify([wrong.r.status, wrong.rows, wrong.r.stderr.slice(-400)]));
    // 2026-12-15: a text bound to a text property the walk records no default for (derive leaves its words unsaid, a
    // text-default gap): the self markup draws its element empty, styled and sized as the design states, and the reader
    // reads it as the text it is, its colour, alignment and sizing read off the empty element, never a container
    const worded = centredGroupSpec({ textLead: true });
    worded.props.Label = 'TEXT'; worded.links.Label = { kind: 'characters', layers: [['Group', 'Lead']] };
    const paint = (n) => { if (n.name === 'Lead') Object.assign(n, { fills: ['#ff0000'], textAlign: 'CENTER', textAutoResize: 'WIDTH_AND_HEIGHT', sizing: 'HUG/HUG' }); (n.children || []).forEach(paint); };
    worded.variants.forEach(paint);
    const wl = selfRead(worded), wlLead = wl.got && wl.got.anatomy['group/lead'];
    ok('…and a text whose property has no default is read as that text with no words: its kind, colour, alignment and sizing the design\'s, no row on them',
      wl.r.status === 0 && !!wl.rows && !!wlLead && wlLead.kind === 'text' && /255, 0, 0/.test(wlLead.color) && wlLead.textAlign === 'center' && wlLead.autoResize === 'width_and_height'
      && !wl.rows.some((x) => /^group\/lead\.(kind|color|textAlign|autoResize|width|height)$/.test(x.at)), JSON.stringify([wl.r.status, wl.rows, wlLead, wl.r.stderr.slice(-400)]));
    // (2026-12-15: and one whose words a pointer state changes, a multiselect's "Search" at focus: the markup holds each
    // state's words in a span of its own, the rest's empty; read as that text, never a container holding a span)
    const focused = JSON.parse(JSON.stringify(worded));
    focused.links.Label.variants = ['Size=md, State=Rest']; focused.props.State = ['Rest', 'Focus'];
    const words = (n, t) => { if (n.name === 'Lead') n.text = t; (n.children || []).forEach((k) => words(k, t)); };
    const atFocus = JSON.parse(JSON.stringify(focused.variants.filter((v) => !/Show lead/.test(v.name))));
    focused.variants.forEach((v) => { v.name += ', State=Rest'; });
    atFocus.forEach((v) => { v.name += ', State=Focus'; words(v, 'Search'); });
    focused.variants.push(...atFocus);
    const { face } = await import('./fixtures/face.mjs');
    const fl = selfRead(focused, undefined, { faces: face('Kit Sans'), patch: (c) => { c.anatomy['group/lead'].typography = 'literal 20/26 regular Kit Sans'; } }), flLead = fl.got && fl.got.anatomy['group/lead'];
    ok('…and so is one whose words a pointer state changes, its rest\'s words none: a text, no part inside it, no row on its kind',
      fl.r.status === 0 && !!fl.rows && !!flLead && flLead.kind === 'text' && !fl.got.anatomy['group/lead/span'] && !fl.rows.some((x) => /^group\/lead(\.kind|\/)/.test(x.at)), JSON.stringify([fl.r.status, fl.rows, flLead, fl.r.stderr.slice(-400)]));
    // 2026-12-18: a minimum bound to a size token worth 0 (derive keeps the binding where the walk drops the 0): the sheet
    // writes it as that token, and the reader reads it back by its token, never dropped as no minimum (a 0 is a length)
    const zero = { collections: { Space: { modes: ['Value'], defaultMode: 'Value', values: { Value: { 'Space/00': 0, 'Space/01': 2 } } } } };
    const z = selfRead(centredGroupSpec(), ':root { --x: 0; }\n', { snapTokens: zero, patch: (c) => { c.anatomy.root.minWidth = 'Space/00'; } });
    // covers from-code: min-width
    ok('…and a minimum bound to a token worth 0 is read back as that token: no row on it',
      z.r.status === 0 && !!z.rows && !z.rows.some((x) => /minWidth/.test(x.at)) && z.got.anatomy.root.minWidth === 'Space/00', JSON.stringify([z.r.status, z.rows, z.got && z.got.anatomy.root, z.r.stderr.slice(-400)]));
    // a component drawn in a <button>: the base sheet's `button { cursor: pointer }` is the element's, so a contract that
    // states no cursor gets no row, one that states it reads back, and one the component's own rule sets is a row
    const pressed = (state, sheet = '') => selfRead(centredGroupSpec(), `:root { --x: 0; }\n${sheet}`, { elements: { Panel: 'button' }, patch: (c) => { if (state) c.anatomy.root.cursor = state; } });
    const onCursor = (x) => (x.rows || [{ at: 'no reading' }]).filter((y) => /cursor|no reading/i.test(y.at)).map((y) => [y.at, y.library, y.drawn]);
    const plainB = pressed(null), statedB = pressed('pointer'), grabB = pressed(null, '[data-contract-id="root"], ds-panel button { cursor: grab !important; }\n');
    ok('a button whose contract states no cursor reads back with no cursor row', plainB.r.status === 0 && !onCursor(plainB).length && plainB.got.anatomy.root.elementCursor === 'pointer', JSON.stringify([plainB.r.status, plainB.rows, plainB.got && plainB.got.anatomy.root, plainB.r.stderr.slice(-400)]));
    ok('…a stated `cursor: pointer` on it reads back equal, though every button has it', statedB.r.status === 0 && !onCursor(statedB).length, JSON.stringify([statedB.r.status, statedB.rows, statedB.r.stderr.slice(-400)]));
    ok('…and one its own rule sets, `cursor: grab`, is a row', isDeepStrictEqual(onCursor(grabB).map((y) => y[2]), ['grab']), JSON.stringify([grabB.r.status, grabB.rows, grabB.got && grabB.got.anatomy.root, grabB.r.stderr.slice(-400)]));
    // roundTrip holds a blur beside the shadows in any order: code keeps none between the two properties
    const { blursLast } = await import('./to-figma.mjs');
    ok('…a blur listed before a shadow is held to the same layers listed shadows first', JSON.stringify(blursLast([{ type: 'BACKGROUND_BLUR' }, { type: 'LAYER_BLUR' }, { type: 'DROP_SHADOW' }]).map((l) => l.type)) === '["DROP_SHADOW","LAYER_BLUR","BACKGROUND_BLUR"]');
  }
}
// review of 2026-11-30: a placed instance its code draws as a contents host with two children, read by the whole walk
// on the self page: it is ranked among its siblings by where its children are laid out (the least of their CSS orders,
// 1, before a sibling at 2), never by its first child's alone (3, after it), nor its own box, which it has none of
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const { derive, mainsFrom } = createRequire(import.meta.url)('./derive.cjs');
  const box = (name, w, h, x, y) => ({ name, type: 'FRAME', w, h, x, y, sizing: 'FIXED/FIXED', fills: ['#888888'] });
  const chip = { name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Chip', type: 'COMPONENT', w: 48, h: 24, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [box('A', 24, 24, 0, 0), box('B', 24, 24, 24, 0)] }] };
  // (`held`: the width the panel holds the chip at, fixed; none, it hugs)
  const panelOf = (held) => ({ name: 'Panel', id: '2:1', props: {}, variants: [{ name: 'Panel', type: 'COMPONENT', w: 120, h: 40, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [
    { name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', x: 0, y: 0, w: held || 48, h: 24, sizing: held ? 'FIXED/HUG' : 'HUG/HUG' }, box('Tail', 16, 16, held || 48, 0)] }] });
  const contentsRead = (css, held = null) => {
    const panel = panelOf(held);
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'contents-host-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
      put(path.join(repo, 'styles', '_tokens.scss'), `:root { --x: 0; }\n${css}`);
      put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
      put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const cc = derive(chip), pc = derive(panel, ['Chip'], { mains: mainsFrom({ Chip: cc }) });
      put(path.join(comps, 'chip', 'contract.json'), cc); put(path.join(comps, 'chip', 'figma.json'), chip);
      put(path.join(comps, 'panel', 'contract.json'), pc); put(path.join(comps, 'panel', 'figma.json'), panel);
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'panel', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'panel.json');
      return { r, got: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null };
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  };
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a contents host in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const { r, got } = contentsRead('[data-part="chip"] { display: contents !important; } [data-part="chip"] [data-part="a"] { order: 3; } [data-part="chip"] [data-part="b"] { order: 1; } [data-part="tail"] { order: 2; }');
    // covers from-code: children-order css-order
    ok('a placed instance drawn as a contents host with two children is ranked by the least order its children are laid out at: before a sibling at 2',
      r.status === 0 && !!got && got.anatomy.chip.order === 0 && got.anatomy.tail.order === 1, JSON.stringify([r.status, got && got.anatomy, r.stderr.slice(-400)]));
    // a control that takes its size from that host, `inherit`, reads the host's: 24 where its holder's rule sizes the host
    // over the host's own hug (to-code's placed root, c9d74f9c4), a hug where none does (browser-fact:display-contents-passes-inheritance)
    const inherits = '[data-part="chip"] { display: contents !important; } [data-part="chip"] > :first-child { inline-size: inherit !important; }';
    const [held, hugs] = [contentsRead(inherits, 24), contentsRead(inherits)];
    // covers from-code: size-fixed size-hug
    ok('a control inside a contents host that takes its size by inherit reads the size its holder sets on the host: 24',
      held.r.status === 0 && !!held.got && held.got.anatomy.chip.width === 24, JSON.stringify([held.r.status, held.got && held.got.anatomy.chip, held.r.stderr.slice(-400)]));
    ok('…and with no holder size on the host, the host\'s own hug',
      hugs.r.status === 0 && !!hugs.got && hugs.got.anatomy.chip.width === 'hug', JSON.stringify([hugs.r.status, hugs.got && hugs.got.anatomy.chip, hugs.r.stderr.slice(-400)]));
  }
}
// 2026-11-22: a text with no style goes round as itself: css.mjs writes its values, spacing, case and decoration, and
// the reader's own two halves (textTypeOf in the page, typedText after it) read them back as the contract said them
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { declarations } = await import('./css.mjs');
  const { weightName } = await import('../parity/values.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a literal text in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const WEIGHT = Object.fromEntries([100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((w) => [w, weightName(w)]));
      const cssOf = (c) => declarations({ kind: 'text', ...c }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map(([p, v]) => `${p}: ${v}`).join('; ');
      const cases = [{ typography: 'literal 12/18 semibold italic Inter', letterSpacing: 0.16, textCase: 'upper', textDecoration: 'underline', textDecorationSkipInk: false }, { typography: 'literal 14/0 regular Brand Sans Pro', letterSpacing: 0.28, textCase: 'small_caps' },
        { typography: 'literal 14/20 regular sans-serif' }, { typography: 'literal 16/24 bold "serif"' }];
      // (the second's spacing a share, which css.mjs writes in em: the type read says its px, the rule that states it the share, sharesStated)
      const written = cases.map((c, i) => (i === 1 ? { ...c, letterSpacing: '2%' } : c));
      const host = 'font-style: italic; letter-spacing: 2px; text-transform: uppercase; font-variant-caps: small-caps';
      const read = async (body) => {
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html>${body}` });
        const types = await call(tab, ([src, W]) => { const typeOf = new Function(`return ${src}`)(); return [...document.querySelectorAll('[data-t]')].map((n) => typeOf(n, getComputedStyle(n), W)); }, [textTypeSource(), WEIGHT]);
        return types.map((t) => typedText(t).fields);
      };
      const got = await read(`<style>${written.map((c, i) => `#t${i} { ${cssOf(c)} }`).join(' ')}</style><div style="${host}">${cases.map((_, i) => `<span id="t${i}" data-t>Hi</span>`).join('')}</div>`);
      const deco = await read('<div style="text-decoration: underline">'
        + ['', 'display: block', 'display: inline-block', 'position: absolute', 'float: left', 'display: block; text-decoration: line-through'].map((css) => `<span style="${css}" data-t>Hi</span>`).join('') + '</div>'
        + '<div style="display: flex; text-decoration: underline"><span style="display: inline-block" data-t>Hi</span></div>'
        + ['flex', 'inline-grid'].map((d) => `<div style="display: ${d}; text-decoration: underline"><span style="float: left" data-t>Hi</span><div style="display: contents"><span style="float: left" data-t>Hi</span></div><span style="position: absolute; float: left" data-t>Hi</span></div>`).join(''));
      const lines = deco.map((f) => f.textDecoration || '-').join();
      // covers from-code: decoration-underline
      ok('an ancestor\'s underline is read where CSS draws it on the text (CSS Text Decoration 3 §2): in the flow, a flex item too, never out of it or inside an inline block',
        lines.startsWith('underline,underline,-,-,-,underline,underline'), lines);
      ok('…and on a flex or grid item that says float, which does not float it (css-flexbox-1 §3, css-grid-1 §5.1), its parent the box around a display: contents; one out of the flow still takes none',
        lines.split(',').slice(7).join() === 'underline,underline,-,underline,underline,-', lines);
      // covers from-code: font-family font-size font-weight font-style-name line-height-px letter-spacing-px letter-spacing-percent case-upper case-small-caps decoration-underline decoration-skip-ink line-height-auto
      ok('a text with no style reads back from Chrome, by the reader itself, as css.mjs wrote it, whatever its host is: its values, spacing, case, decoration and ink skipping', JSON.stringify(got) === JSON.stringify(cases), JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// 2026-12-11 (S2 F19): hanging punctuation goes round though Chrome lacks it: to-code writes it behind @supports (code-
// standard rule 68), and the reader (textTypeOf, in the page) reads it from the feature test whose rule selects the text;
// a text no such rule selects, or one a later rule sets back, reads none
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { toCss } = await import('./to-code.mjs');
  const { weightName } = await import('../parity/values.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read hanging punctuation in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const WEIGHT = Object.fromEntries([100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((w) => [w, weightName(w)]));
      const css = toCss({ contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: 'Hi', typography: 'literal 12/18 regular Glyphic Sans', hangingPunctuation: true }, plain: { kind: 'text', parent: 'root', content: 'Hi', typography: 'literal 12/18 regular Glyphic Sans' } }, variants: [] }, 'tag', { naming: { kind: 'class', prefix: '', part: '__' } });
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css} .off > .tag__label { hanging-punctuation: none; } @supports (hanging-punctuation: none) { .tag.off > .tag__label { hanging-punctuation: none; } }</style><span class="tag"><span class="tag__label" data-t>Hi</span><span class="tag__plain" data-t>Hi</span></span><span class="tag off"><span class="tag__label" data-t>Hi</span></span>` });
      const types = await call(tab, ([src, W]) => { const typeOf = new Function(`return ${src}`)(); return [...document.querySelectorAll('[data-t]')].map((n) => typeOf(n, getComputedStyle(n), W)); }, [textTypeSource(), WEIGHT]);
      const hung = types.map((t) => typedText(t).fields.hangingPunctuation === true);
      // covers from-code: hanging-punctuation
      ok('hanging punctuation reads back from Chrome by the sheet\'s feature test of it: on the text it selects, not on one it does not, nor where a later one sets it back', JSON.stringify(hung) === '[true,false,false]', JSON.stringify(types));
      // (a rule the sheet's order alone does not weigh: under a layer, a container or another feature test, or on an ancestor)
      const on = (v, q = '.t') => `@supports (hanging-punctuation: ${v}) { ${q} { hanging-punctuation: ${v}; } }`;
      const said = async (sheet) => {
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${sheet}</style><div class="up"><span class="t" data-t>Hi</span></div>` });
        const [t] = await call(tab, ([src, W]) => { const typeOf = new Function(`return ${src}`)(); return [...document.querySelectorAll('[data-t]')].map((n) => typeOf(n, getComputedStyle(n), W)); }, [textTypeSource(), WEIGHT]);
        return [!!(t.face && t.face.hangingPunctuation), (t.unsaid || []).filter((x) => /hanging-punctuation/.test(x)).map((x) => (/@\w+|ancestor|not told/.exec(x) || [x])[0]).join()].join(' ').trim();
      };
      const sheets = { 'a layer over it': `${on('none')} @layer a { ${on('first')} }`, 'a layer inside the test': `${on('none')} @supports (hanging-punctuation: first) { @layer a { .t { hanging-punctuation: first; } } }`, 'a layer alone': `@layer a { ${on('first')} }`,
        'a container': `@container (width > 1px) { ${on('first')} }`, 'another test': `@supports (display: grid) { ${on('first')} }`, 'an ancestor': on('first', '.up'), 'an ancestor, set back': `${on('first', '.up')} ${on('none')}`, 'an ancestor of none': on('none', '.up') };
      const got = {}; for (const [k, v] of Object.entries(sheets)) got[k] = await said(v);
      ok('…and where the sheet\'s order does not settle it (a layer against another rule, a container, another feature test, an ancestor\'s inherited) it is said, never read or passed over',
        JSON.stringify(got) === JSON.stringify({ 'a layer over it': 'false @layer', 'a layer inside the test': 'false @layer', 'a layer alone': 'true', 'a container': 'false @container', 'another test': 'false @supports', 'an ancestor': 'false ancestor', 'an ancestor, set back': 'false', 'an ancestor of none': 'false' }), JSON.stringify(got));
      // (the cascade's order, css-cascade-5 §6.1: importance, then specificity, Selectors 4 §17, then sheet order; Chrome drops the declaration, so
      // !important is read from the sheet's text, a linked sheet's too)
      const bang = (v, q) => on(v, q).replace('; }', ' !important; }'), won = {};
      for (const [k, v] of Object.entries({ 'a heavier selector earlier': `${on('first', '.up .t')} ${on('none')}`, 'a heavier one that sets it back': `${on('none', '.up .t')} ${on('first')}`, 'the heaviest of a list that holds': `${on('none', '#no, .t')} ${on('first', 'span.t')} ${on('none', ':where(.up) .t')}`,
        '!important earlier': `${bang('first', '.t')} ${on('none', '.up .t')}`, '!important that sets it back': `${bang('none', '.t')} ${on('first', '.up .t')}`, 'a tie by order': `${on('none', '.up > .t')} ${on('first', '.up .t')}`, 'a tie set back': `${on('first', '.up > .t')} ${on('none', '.up .t')}`,
        'an ancestor\'s heavier': `${on('none', '.up')} ${on('first', 'div.up')} ${on('none', '.up')}`, 'a scope': `@scope (.up) { ${on('first')} }` })) won[k] = await said(v);
      ok('…and of several rules that select the text the one the cascade picks is read: the heavier selector, then !important over it, the later where they tie', JSON.stringify(won) === JSON.stringify({ 'a heavier selector earlier': 'true', 'a heavier one that sets it back': 'false', 'the heaviest of a list that holds': 'true',
        '!important earlier': 'true', '!important that sets it back': 'false', 'a tie by order': 'true', 'a tie set back': 'false', 'an ancestor\'s heavier': 'false ancestor', 'a scope': 'false @scope' }), JSON.stringify(won));
      // (the value is the rule's own, never its test's; a sheet turned off or under media that does not match gives none)
      const own = {}, test = (body) => `@supports (hanging-punctuation: first) { ${body} }`;
      for (const [k, v] of Object.entries({ 'a rule that sets none': test('.t { hanging-punctuation: none; }'), 'a rule that sets something else': test('.t { color: red; }'), 'a rule that sets it under a test of none': '@supports (hanging-punctuation: none) { .t { hanging-punctuation: first; } }', 'one of something else after it': `${on('first')} ${test('.t { color: red; }')}`,
        'media that does not match': `@media print { ${on('first')} }`, 'media inside the test': test('@media print { .t { hanging-punctuation: first; } }'), 'the test inside a rule': `.t { ${test('hanging-punctuation: first;')} }`, 'the test inside a rule, of none': `.t { ${test('hanging-punctuation: none;')} }`, 'the test inside a rule, by &': `.up { ${test('& .t { hanging-punctuation: first; }')} }`, 'the test inside another\'s rule': `.no { ${test('& .t { hanging-punctuation: first; }')} }`,
        'a nested rule in the test': test('.up { .t { hanging-punctuation: first; } }'), 'a value given back': `${on('first', '.up')} ${test('.t { hanging-punctuation: inherit; }')}`, 'a value of a var()': test('.t { hanging-punctuation: var(--h); }'), 'a sheet for print': `</style><style media="print">${on('first')}` })) own[k] = await said(v);
      ok('…at the value the rule itself gives, not its test\'s, a test nested in a rule read as one around it, and nothing where the browser does not apply it', JSON.stringify(own) === JSON.stringify({ 'a rule that sets none': 'false', 'a rule that sets something else': 'false', 'a rule that sets it under a test of none': 'true', 'one of something else after it': 'true',
        'media that does not match': 'false', 'media inside the test': 'false', 'the test inside a rule': 'true', 'the test inside a rule, of none': 'false', 'the test inside a rule, by &': 'true', 'the test inside another\'s rule': 'false', 'a nested rule in the test': 'true', 'a value given back': 'false ancestor', 'a value of a var()': 'false not told', 'a sheet for print': 'false' }), JSON.stringify(own));
      // (every rule of the page that applies, eachRule's and the empty-rule reader's)
      const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code.mjs'), { eachRuleSource } = await import('./from-code-type.mjs');
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>.on:empty { width: 1px } @media print { .group:empty { width: 1px } } @supports (no-such: thing) { .test:empty { width: 1px } }</style><style media="print">.print:empty { width: 1px }</style><style id="shut">.shut:empty { width: 1px }</style>' });
      const applied = await call(tab, ([each, src, forms]) => { document.getElementById('shut').sheet.disabled = true; const got = []; new Function(`return ${each}`)()(document.styleSheets, (r) => { if (r.selectorText) got.push(r.selectorText); });
        return [got, new Function(`return ${src}`)()(null, forms, {}).rules.map((r) => r.sel)]; }, [eachRuleSource(), emptyRuleSource(), EMPTY_FORMS]);
      ok('a rule in a sheet turned off, or under media or a feature test that does not hold, is handed to no reader', JSON.stringify(applied) === '[[".on:empty"],[".on:empty"]]', JSON.stringify(applied));
      const linked = {}, { createServer } = await import('node:http');
      const sheetText = `${bang('first', '.t')} ${on('none', '.up .t')}`, server = createServer((q, r) => { const page = q.url === '/'; r.writeHead(200, { 'content-type': page ? 'text/html' : 'text/css' }); r.end(page ? '<!doctype html><link rel="stylesheet" href="/a.css"><div class="up"><span class="t" data-t>Hi</span></div>' : q.url === '/a.css' ? '@import "/b.css";' : sheetText); });
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      try {
        await navigate(tab, `http://127.0.0.1:${server.address().port}/`);
        const read = () => call(tab, ([src, W]) => { const typeOf = new Function(`return ${src}`)(), n = document.querySelector('[data-t]'), t = typeOf(n, getComputedStyle(n), W); return [!!(t.face && t.face.hangingPunctuation), (t.unsaid || []).filter((x) => /is not told: /.test(x)).length]; }, [textTypeSource(), WEIGHT]);
        linked.read = await read();
        await call(tab, () => { document.styleSheets[0].cssRules[0].styleSheet.insertRule('.new { top: 0 }', 0); }, []);
        linked.changed = await read();
      } finally { server.close(); }
      ok('…a linked sheet\'s and an imported one\'s read from its text; one the page has changed since is said, never guessed', JSON.stringify(linked) === JSON.stringify({ read: [true, 0], changed: [false, 1] }), JSON.stringify(linked));
    } finally { await browser.close(); }
  }
}
// 2026-12-11 (S2 F19): words drawn one block per paragraph go round: their words are the paragraphs joined by a newline
// (wordsAsDrawn), and the spacing between them is read off the grid's row gap (textTypeOf), even where one paragraph is
// drawn; a text of one run, or a grid of no gap, reads none
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { toCss } = await import('./to-code.mjs');
  const { weightName } = await import('../parity/values.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read paragraphs in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const WEIGHT = Object.fromEntries([100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((w) => [w, weightName(w)]));
      const css = toCss({ contract: 1, component: 'Para tag', props: { label: { type: 'string', default: 'Label', figma: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: '{label}', width: 'hug', height: 'hug', autoResize: 'width_and_height', typography: 'literal 11/16 bold Glyphic Sans', paragraphSpacing: 8 } }, variants: [] }, 'para-tag', { naming: { kind: 'class', prefix: '', part: '__' } });
      const p = (w) => `<span data-paragraph>${w}</span>`;
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css}</style><span class="para-tag"><span class="para-tag__label" data-t>${p('a  b')}${p('c')}</span></span><span class="para-tag"><span class="para-tag__label" data-t>${p('one')}</span></span><span data-t>a b</span><span style="display: grid" data-t>${p('x')}</span>` });
      const got = await call(tab, ([src, wsrc, W]) => { const typeOf = new Function(`return ${src}`)(), [wordsOf, nodes] = new Function(`return ${wsrc}`)(); return [...document.querySelectorAll('[data-t]')].map((n) => [wordsOf(n, getComputedStyle(n), nodes), typeOf(n, getComputedStyle(n), W)]); }, [textTypeSource(), `[${wordsAsDrawn.toString()}, ${wordNodes.toString()}]`, WEIGHT]);
      const read = got.map(([w, t]) => [w, typedText(t).fields.paragraphSpacing ?? null]);
      // covers from-code: paragraph-spacing
      ok('words drawn one block per paragraph read back as paragraphs joined by a newline, each collapsed as drawn, and their spacing off the row gap, one paragraph or two; one run, or no gap, none',
        JSON.stringify(read) === JSON.stringify([['a b\nc', 8], ['one', 8], ['a b', null], ['x', null]]), JSON.stringify(read));
      // (and markup written by hand, its words one run, renders under the sheet as under one with no paragraph spacing:
      // every computed property of the text and its box alike)
      const handSheet = (spacing) => toCss({ contract: 1, component: 'Para tag', props: { label: { type: 'string', default: 'Label', figma: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: '{label}', width: 'hug', height: 'hug', autoResize: 'width_and_height', typography: 'literal 11/16 bold Glyphic Sans', ...(spacing && { paragraphSpacing: 8, listSpacing: 8 }) } }, variants: [] }, 'para-tag', { naming: { kind: 'class', prefix: '', part: '__' } });
      const hand = async (sheet) => { await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${sheet}</style><span class="para-tag"><span class="para-tag__label">Two words</span></span>` }); return call(tab, () => { const n = document.querySelector('.para-tag__label'), s = getComputedStyle(n), r = n.getBoundingClientRect(); return JSON.stringify([[...s].map((p) => [p, s.getPropertyValue(p)]), [r.width, r.height]]); }, []); };
      const [spaced, unspaced] = [await hand(handSheet(true)), await hand(handSheet(false))];
      // covers from-code: paragraph-spacing
      ok('markup written by hand, its words one run, renders under a sheet that spaces paragraphs exactly as under one that does not', spaced === unspaced && spaced.length > 100, handSheet(true));
      // (and at a combination only a variant spaces, a message's title at hover, the same)
      const msgSheet = (spacing) => toCss({ contract: 1, component: 'Para message', props: { title: { type: 'string', default: 'Title', figma: 'Title', sets: ['title'] }, state: { type: 'enum', values: ['default', 'hover'], default: 'default', figma: 'State' } }, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, title: { kind: 'text', parent: 'root', content: '{title}', width: 'hug', height: 'hug', typography: 'literal 14/20 medium Glyphic Sans' } }, variants: spacing ? [{ when: { state: 'hover' }, set: { 'title.paragraphSpacing': 12 } }] : [] }, 'para-message', { naming: { kind: 'class', prefix: '', part: '__' } });
      const handMsg = async (sheet) => { await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${sheet}</style><span class="para-message" data-state="hover"><span class="para-message__title">Two words</span></span>` }); return call(tab, () => { const n = document.querySelector('.para-message__title'), s = getComputedStyle(n), r = n.getBoundingClientRect(); return JSON.stringify([[...s].map((p) => [p, s.getPropertyValue(p)]), [r.width, r.height]]); }, []); };
      ok('…and at a combination only a variant spaces', (await handMsg(msgSheet(true))) === (await handMsg(msgSheet(false))), msgSheet(true));
    } finally { await browser.close(); }
  }
}
// 2026-11-27: a text set in a taller box goes round with its vertical alignment: css.mjs writes it (align-content on
// the text's block box), Chrome draws the words there, and the reader (alignedOf, in the page) reads it back; a text cut
// to lines, a box CSS cannot align its words in, stays said as unread; one at the top writes and reads nothing
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { declarations } = await import('./css.mjs');
  const dec = (c) => declarations({ kind: 'text', typography: 'literal 10/10 regular sans-serif', autoResize: 'none', height: 40, ...c }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] });
  const cssOf = (c) => dec(c).decls.map(([p, v]) => `${p}: ${v}`).join('; ');
  ok('a text in a taller box: its vertical alignment written, never said unread; one cut to lines said unread',
    /align-content: center/.test(cssOf({ verticalAlign: 'center' })) && /align-content: end/.test(cssOf({ verticalAlign: 'end' })) && !/align-content/.test(cssOf({ verticalAlign: 'start' }))
    && !dec({ verticalAlign: 'center' }).unread.length && dec({ verticalAlign: 'center', maxLines: 2 }).unread.some((u) => /verticalAlign/.test(u)));
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a text\'s vertical alignment in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const cases = ['center', 'end', 'start'];
      // (then boxes the reader must measure, not echo: align-content said where no spare height shows it, where a flex
      // box ignores it, on an inline box that has no height; and words padded to the middle with nothing said)
      const odd = ['height: 10px; align-content: center', 'display: flex; height: 40px; align-content: center', 'display: inline; height: 40px; align-content: end', 'height: 20px; padding: 10px 0 10px; align-content: end; line-height: 10px; font-size: 10px', 'height: 40px; padding-top: 15px; box-sizing: border-box; line-height: 10px; font-size: 10px'];
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><div style="display: flex; flex-direction: column">${cases.map((v) => `<span data-t style="height: 40px; ${cssOf({ verticalAlign: v })}">Hi</span>`).join('')}${odd.slice(0, 2).map((css) => `<span data-t style="${css}">Hi</span>`).join('')}</div><span data-t style="${odd[2]}">Hi</span><div data-t style="${odd[3]}">Hi</div><div data-t style="${odd[4]}">Hi</div>` });
      const read = () => call(tab, (src) => { const of = new Function(`return ${src}`)(); return [...document.querySelectorAll('[data-t]')].map((n) => of(n, getComputedStyle(n)) ?? null); }, alignedOf.toString());
      const got = await read();
      // covers from-code: align-vertical
      ok('a text\'s vertical alignment is read where its words are drawn in its content box, never from the property: centre, bottom, top; none where no spare height, a flex box or an inline one shows nothing; within the content box, so padding is not alignment',
        JSON.stringify(got) === '["center","end",null,null,null,null,"end",null]', JSON.stringify(got));
      // (lines a tall line height spaces far past their glyphs, three at 40px over 12px words: counted by the lines drawn,
      // so a box that holds them exactly has no room, and one taller centres them; a box given its height by min-height,
      // and a flex item stretched to its row's height, are measured as any box)
      const three = 'display: block; width: 16px; font-size: 12px; line-height: 40px; align-content: center';
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><div data-t style="${three}; height: 120px">aa bb cc</div><div data-t style="${three}; height: 200px">aa bb cc</div>`
        + '<div data-t style="min-height: 60px; line-height: 10px; font-size: 10px; align-content: center">Hi</div>'
        + '<div style="display: flex; height: 40px"><span data-t style="line-height: 10px; font-size: 10px; align-content: center">Hi</span><span data-t style="line-height: 10px; font-size: 10px">Hi</span></div>' });
      const more = await read();
      // (and lines whose words sit at different tops, a bigger word, a smaller one and a raised one in the first: still two
      // lines, so a box of their height has no room and a taller one centres them)
      const mixed = 'display: block; width: 60px; font-size: 12px; line-height: 40px; align-content: center';
      await navigate(tab, 'http://round-trip.test/', { html: ['80px', '160px'].map((h) => `<div data-t style="${mixed}; height: ${h}">a<strong style="font-size: 16px">b</strong><span style="font-size: 9px">c</span><sup>d</sup> eeeeeeeeeee</div>`).join('') });
      const tops = await read();
      ok('words at different tops on one line are one line: a box of two lines\' height has no room, a taller one centres them',
        JSON.stringify(tops) === '[null,"center"]', JSON.stringify(tops));
      ok('three lines spaced past their glyphs fill a box of their height (no room) and centre in a taller one; min-height and a stretched flex item measured as any box',
        JSON.stringify(more) === '[null,"center","center","center",null]', JSON.stringify(more));
    } finally { await browser.close(); }
  }
}
// a blend an instance sets back goes round: css.mjs (through to-code's held instance) writes mix-blend-mode normal over
// its component's darken, Chrome computes it so, and the reader's mark and readCleared read back `none` (rules.mjs
// CLEARED); the same instance with nothing said computes its component's darken and reads nothing
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a blend in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const naming = { kind: 'class', prefix: 'ds-', part: '__' };
      const item = { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container', blend: 'darken' } }, variants: [] };
      const input = (said) => ({ contract: 1, component: 'Input', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', order: 0, component: 'Item', key: 'i1', ...said } }, variants: [] });
      const mains = (n) => (n === 'Item' ? { ...item, folder: 'item' } : null);
      const back = async (said) => {
        const css = toCss(item, 'item', { naming }) + toCss(input(said), 'input', { naming, mains });
        await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${css}</style><div class="ds-input"><div class="ds-item ds-input__item">x</div></div>` });
        const mode = await call(tab, () => getComputedStyle(document.querySelector('.ds-input__item')).mixBlendMode);
        // (the reader's own mark, as from-code's page walk sets it on a placed component)
        const ie = { kind: 'instance', component: 'Item' }; if (mode === 'normal') ie.blendless = true;
        return [mode, readCleared({ root: { kind: 'container' }, item: ie }, (n) => (n === 'Item' ? item : null)).item.blend];
      };
      const [setBack, unsaid] = [await back({ blend: 'normal' }), await back({})];
      // covers from-code: blend-standard instance-overrides
      ok('a blend an instance sets back reads back from Chrome as set back, none; one left unsaid computes its component\'s and reads nothing',
        setBack[0] === 'normal' && setBack[1] === 'none' && unsaid[0] === 'darken' && unsaid[1] === undefined, JSON.stringify([setBack, unsaid]));
    } finally { await browser.close(); }
  }
}
{ // a boolean the code declares no default for and the story does not start is sent unset at its default, never false: a
  // controlled twin sent false (checked={false}) holds the input unchecked, so the mapping's defaultChecked drew nothing
  const { booleanProp, startArgs } = await import('./from-code.mjs');
  const types = { checked: { control: 'boolean' }, defaultChecked: { control: 'boolean' }, disabled: { control: 'boolean', default: false }, open: { control: 'boolean' }, shown: { control: 'boolean' }, showIcon: { control: 'boolean' } };
  const props = { checked: booleanProp('checked', types.checked, undefined, types), defaultChecked: booleanProp('defaultChecked', types.defaultChecked, undefined, types),
    disabled: booleanProp('disabled', types.disabled, undefined, types), open: booleanProp('open', types.open, false, types), shown: booleanProp('shown', types.shown, true, types), showIcon: booleanProp('showIcon', types.showIcon, undefined, types) };
  const s = startArgs(props);
  ok('a controlled boolean with an uncontrolled twin (default…), no declared default and no starting value, is sent unset; any other is sent as it is',
    'checked' in s && s.checked === undefined && s.defaultChecked === false && s.disabled === false && s.open === false && s.shown === true && s.showIcon === false && props.checked.default === false && !props.showIcon.unsent, JSON.stringify(s));
}
{ // a mapped layer the store keeps inside another component's instance (a button's Spinner > Spinner) is that component's
  const { instanceInsides } = await import('./from-code.mjs');
  const contract = { anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/icon': { kind: 'instance', parent: 'content' } },
    variants: [{ when: { state: 'loading' }, add: { spinner: { kind: 'instance', parent: 'root' } } }] };
  contract.anatomy['content/icon'].component = 'Icon'; contract.variants[0].add.spinner.component = 'Spinner';
  const owners = { Spinner: { anatomy: { root: {}, spinner: {} }, variants: [] }, Icon: { anatomy: { root: {}, glyph: {} }, variants: [] } };
  const els = { root: {}, content: {}, 'content/icon': {}, spinner: {}, 'spinner/spinner': {}, 'content/icon/path': {}, 'content/label': {} };
  Object.defineProperty(els, 'skipped', { value: [{ path: 'X', up: 'y' }] });
  const got = instanceInsides(els, contract, (n) => owners[n] || null);
  ok('a layer the contract does not hold, under an instance it holds, is skipped only where that instance\'s component holds it; the elements given are left as they were',
    JSON.stringify(got.skipped) === '[{"path":"X","up":"y"},{"path":"spinner/spinner","up":"spinner"}]' && !('spinner/spinner' in got.elements) && 'content/icon/path' in got.elements
    && 'spinner/spinner' in els && els.skipped.length === 1 && JSON.stringify(got.unowned) === '[{"id":"content/icon/path","up":"content/icon"}]', JSON.stringify(got));
}
{ // a code boolean the mapping sets as one option of a design enum (State Focus: { defaultOpen: true }) is that value
  const { booleansAsEnumValues } = await import('./from-code.mjs');
  const design = { state: { type: 'enum', values: ['rest', 'focus', 'hover', 'press'], default: 'rest', role: 'interaction', figma: 'State' } };
  const reading = () => ({ props: { defaultOpen: { type: 'boolean', default: false, code: 'defaultOpen', figma: 'Default open' }, state: { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', role: 'interaction', code: '__state', figma: 'State' } },
    variants: [{ when: { defaultOpen: true }, add: { menu: {} } }, { when: { defaultOpen: true, state: 'hover' }, set: { a: 1 } }, { when: { size: 'md', defaultOpen: true }, set: { b: 1 } }] });
  const axes = { State: { Rest: {}, Hover: { pseudo: 'hover' }, Focus: { defaultOpen: true }, Press: { pseudo: 'active' } } };
  const said = [], r = booleansAsEnumValues(reading(), design, axes, (k) => said.push(k));
  ok('a boolean the mapping sets as a state option is that state: the prop goes, the state takes the value, a combination at another state goes',
    !r.props.defaultOpen && r.props.state.values.join() === 'rest,focus,hover,press' && JSON.stringify(r.variants.map((v) => v.when)) === '[{"state":"focus"},{"size":"md","state":"focus"}]' && said.join() === 'props.state.values', JSON.stringify(r));
  const two = booleansAsEnumValues(reading(), design, { State: { Focus: { defaultOpen: true, size: 'md' } } }), none = booleansAsEnumValues(reading(), design, null);
  ok('…and an option that sets more than the boolean, or no mapping, leaves it a prop of its own', !!two.props.defaultOpen && !!none.props.defaultOpen && none.variants.length === 3);
}
{ // a combination of five props or more is read where the design draws it, a code boolean the mapping sets as a design
  // state's option (State Loading: { args: { loading: true } }) moving that state (report c937c452: a loading button's
  // five-prop combinations never read, predicted from the layers, read back without the minimum height its code writes)
  const { designDraws, axisOptionOf } = await import('./from-code.mjs');
  const design = { props: { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg', figma: 'Size' }, state: { type: 'enum', values: ['rest', 'focus', 'loading'], default: 'rest', role: 'interaction', figma: 'State' }, showIcon: { type: 'boolean', default: false, figma: 'Show icon' } },
    invalid: [{ size: 'sm', state: 'focus', showIcon: true }] };
  const props = { size: { type: 'enum', code: 'size' }, loading: { type: 'boolean', code: 'loading' }, state: { type: 'enum', code: '__state', role: 'interaction' }, icon: { type: 'swap', code: 'icon' } };
  const axes = { State: { Rest: {}, Focus: { pseudo: 'focus-visible' }, Loading: { args: { loading: true } } } };
  // (the design's words for each arg, as designCombo gives them, the boolean's none)
  const comboOf = (a) => Object.fromEntries(Object.entries(a).flatMap(([k, v]) => (k === 'size' ? [['size', v]] : k === '__state' ? [['state', v]] : k === 'icon' ? [['showIcon', v !== 'null']] : [])));
  const draws = (list, m = axes) => designDraws(design, props, {}, list, comboOf, m);
  ok('a code boolean the mapping sets as one state option names that option, and nothing else does',
    JSON.stringify(axisOptionOf(design.props, axes, 'loading')) === '["state","loading"]' && axisOptionOf(design.props, axes, 'size') === null && axisOptionOf(design.props, null, 'loading') === null
    && axisOptionOf(design.props, { State: { Loading: { args: { loading: true, size: 'sm' } } } }, 'loading') === null);
  ok('…so a combination that sets it is one the design draws, at that state',
    draws([['size', 'sm'], ['loading', true], ['icon', 'house']]) === true, String(draws([['size', 'sm'], ['loading', true], ['icon', 'house']])));
  ok('…one that sets it beside another value of the same state is not (loading while focused), nor one the design marks invalid',
    draws([['size', 'sm'], ['loading', true], ['state', 'focus']]) === false && draws([['size', 'sm'], ['state', 'focus'], ['icon', 'house']]) === false && draws([['size', 'sm'], ['icon', 'house']]) === true);
  ok('…and with no mapping that states it, a boolean the design has no prop for is not read beyond four props, as before',
    draws([['size', 'sm'], ['loading', true], ['icon', 'house']], null) === false);
}
{ // a design boolean the mapping draws false by a text left empty (a card's status line, False: { status: '' }) is read as that boolean
  const { emptyShows, emptiedArgs, onlyInCode, stateHidden, designCombo, subjectOf, forcedFocus } = await import('./from-code.mjs');
  const design = { showStatus: { type: 'boolean', default: true, figma: 'Show status', shows: ['status'] } };
  const code = () => ({ status: { type: 'string', code: 'status', sample: 'Label' }, title: { type: 'string', code: 'title', sample: 'Title' } });
  const joins = { showStatus: { arg: 'status', values: { false: '' } } };
  const p = emptyShows(code(), design, joins, { status: 'Label' });
  ok('a boolean the mapping draws false by an empty text is that boolean, over the same code prop', p.showStatus?.type === 'boolean' && p.showStatus.default === true && p.showStatus.code === 'status' && p.showStatus.figma === 'Show status' && p.status.type === 'string');
  ok('shown it sends nothing, so the story\'s own words draw; hidden, the empty text, every other arg as asked', JSON.stringify(emptiedArgs({ status: true, title: 'T' }, p)) === '{"title":"T"}' && emptiedArgs({ status: false }, p).status === '' && emptiedArgs({ status: 'Sent' }, p).status === 'Sent');
  const none = (d, j, c = code(), start = { status: 'Label' }, twice = {}) => !('showStatus' in emptyShows(c, d, j, start, twice));
  ok('none where false is words, true states its own value, the design hides it by default, it shows no layer, or the story starts it empty',
    none(design, { showStatus: { arg: 'status', values: { false: 'None' } } }) && none(design, { showStatus: { arg: 'status', values: { false: '', true: 'Sent' } } })
    && none({ showStatus: { ...design.showStatus, default: false } }, joins) && none({ showStatus: { ...design.showStatus, shows: undefined } }, joins)
    && none(design, joins, code(), { status: '' }) && none(design, joins, code(), {}) && none(design, {})
    && none(design, joins, code(), { status: 'Label' }, { showStatus: ['status', 'icon'] }));
  {
    const both = { ...design, status: { type: 'string', figma: 'Status' } }, at = (v) => designCombo({ props: both }, p, {}, { status: v });
    ok('a text and its boolean over one code prop are each their own kind in the design\'s combination',
      JSON.stringify(at(false)) === '{"showStatus":false}' && at('').showStatus === false && at('Sent').showStatus === true && at('Sent').status === 'Sent');
    ok('a design text the mapping joins to that code prop, or of its Figma name, stays the design\'s', !onlyInCode(p, { ...design, message: { type: 'string', figma: 'Message' } }, { message: { arg: 'status' } }).has('status')
      && !onlyInCode({ ...p, status: { ...p.status, figma: 'Message' } }, { ...design, message: { type: 'string', figma: 'Message' } }).has('status'));
    ok('brackets, quotes and parentheses are inside a compound', subjectOf('#r .a button[aria-label="Add card"]') === 'button[aria-label="Add card"]' && subjectOf('.a :not(.b .c)') === ':not(.b .c)' && subjectOf('.a li:nth-child(2n + 1)') === 'li:nth-child(2n + 1)');
    ok('a host that draws no words of its own (fragments) is sent the words', emptiedArgs({ status: true }, p, { words: true }).status === 'Label' && emptiedArgs({ status: false }, p, { words: true }).status === '');
    ok('a text no such boolean shares takes a boolean as before', designCombo({ props: { showHelp: { type: 'boolean' } } }, { helper: { type: 'string', code: 'helper' } }, { showHelp: { arg: 'helper' } }, { helper: false }).showHelp === false);
    ok('the element that takes a state is the selector\'s last compound', subjectOf('#root .card__status ~ .card__action') === '.card__action' && subjectOf('#root .card__action') === '.card__action' && subjectOf('.card>button:first-child') === 'button:first-child');
  }
  const gone = new Error('state selector matched no element: #root .card__action');
  ok('only focus has nothing to take it: a card with its button hidden is still hovered',
    !stateHidden(gone, { status: false, __state: 'hover' }, p, { hover: { pseudo: ':hover' } }) && stateHidden(gone, { status: false, __state: 'ring' }, p, { ring: { pseudo: ':focus-visible' } }));
  ok('a render is focused by the pseudo-class its state is forced with, and only that: not the state\'s name, an arg\'s value or the element it is forced on',
    forcedFocus({ ring: { pseudo: ':focus-visible' } }, 'ring') && forcedFocus({ f: { pseudo: 'focus' } }, 'f') && !forcedFocus({}, 'focus') && !forcedFocus({ hover: { pseudo: ':hover', on: '.focus-ring' } }, 'hover') && !forcedFocus({ w: { pseudo: ':focus-within' } }, 'w') && !forcedFocus({ w: { pseudo: 'focus-within' } }, 'w') && forcedFocus({ v: { pseudo: 'focus-visible' } }, 'v')
    && !stateHidden(gone, { status: false, __state: 'focus' }, p, {}));
  const F = { focus: { pseudo: ':focus-visible' } };
  ok('a state whose target that boolean hid reads at rest; any other missing target still fails',
    stateHidden(gone, { status: false, __state: 'focus' }, p, F) && !stateHidden(gone, { status: true, __state: 'focus' }, p, F) && !stateHidden(gone, { status: false, __state: 'rest' }, p, F) && !stateHidden(new Error('drew nothing'), { status: false, __state: 'focus' }, p, F) && !stateHidden(gone, { status: false, __state: 'focus' }, {}, F));
  ok('a text only that boolean speaks for is the code\'s alone; one the design has as a text stays the design\'s', onlyInCode(p, design).has('status') && !onlyInCode(p, { ...design, status: { type: 'string', figma: 'Status' } }).has('status') && !onlyInCode(p, design).has('title'));
}
{ // the mirror (report 5b153e97): a design boolean off by default the mapping draws true by a text's words (a field's Value, value: 'Value')
  const { emptyShows, emptiedArgs, designCombo, onlyInCode, startArgs, governedReading } = await import('./from-code.mjs');
  const design = { valueText: { type: 'string', default: 'Value', figma: 'Value text', sets: ['input/value'] }, value: { type: 'boolean', default: false, figma: 'Value', shows: ['input/value'] } };
  // the join as the reader makes it: the mapping's variants, one drawn at the defaults, one with Value=True
  const at = (args) => governedReading({ mapping: { root: '.f' }, variants: new Map([['Value=False', { args: {} }], ['Value=True', { args }]]) },
    { props: { value: { figma: 'Value', values: { true: 'True', false: 'False' } } }, layers: {} }).joins({ props: design }, { value: false });
  const join = at({ value: 'Value' }), joins = { ...join.props, valueText: { code: 'value', fixed: undefined } };
  ok('the join states the words that draw it on, and lists no false, which draws at the defaults', join.props.value.arg === 'value' && join.props.value.values.true === 'Value' && !('false' in join.props.value.values), JSON.stringify(join));
  const code = (key = 'value') => ({ [key]: { type: 'string', code: 'value', sample: '' } });
  const p = emptyShows(code(), design, joins, { value: '' });
  ok('a boolean off by default the mapping draws on by a text\'s words is that boolean, and the text the design\'s text joined to it',
    p.value?.type === 'boolean' && p.value.default === false && p.value.code === 'value' && p.value.emptied === 'Value' && p.valueText?.type === 'string' && p.valueText.code === 'value', JSON.stringify(p));
  ok('on, every host is sent the mapping\'s words, as its story starts empty; off, the empty text',
    [false, true].every((words) => emptiedArgs({ value: true }, p, { words }).value === 'Value' && emptiedArgs({ value: false }, p, { words }).value === ''));
  ok('a render starts with it off, the design\'s combination takes its value, and the text stays the design\'s', startArgs(p).value === false
    && designCombo({ props: design }, p, joins, { value: true }).value === true && designCombo({ props: design }, p, joins, { value: '' }).value === false && !onlyInCode(p, design, joins).has('value'));
  ok('false said empty by the mapping, or a text of another key, is read the same', emptyShows(code(), design, { ...joins, value: { arg: 'value', values: { true: 'Full', false: '' } } }, { value: '' }).value.emptied === 'Full'
    && emptyShows(code('text'), design, joins, { value: '' }).value?.type === 'boolean');
  const left = (j, { start = '', twice = {}, base = {}, d = design } = {}) => { const said = [], q = emptyShows(code(), d, j, { value: start }, twice, base, (x) => said.push(x)); return q.value.type === 'string' && Object.keys(q).length === 1 && said.length === 1 ? said[0] : JSON.stringify([q, said]); };
  ok('a mapping no words for it are read from leaves the text a text, though the two share a name, and it is said', /no words that draw it on were read/.test(left({ valueText: joins.valueText })) && /no words that draw it on were read/.test(left({ ...joins, value: { code: 'value', fixed: false } })), left({ valueText: joins.valueText }));
  ok('…so is one drawn off by words, moved with another prop, started with words, or with no design text joined to it',
    /leaving that text empty/.test(left({ ...joins, value: { arg: 'value', values: { true: 'A', false: 'B' } } })) && /leaving that text empty/.test(left(joins, { base: { value: 'B' } }))
    && /more than that text/.test(left(joins, { twice: { value: ['value', 'icon'] } })) && /start that text empty/.test(left(joins, { start: 'Label' })) && /share a name/.test(left({ value: joins.value }, { d: { value: design.value } })));
}
{ // a mapping that lists a plain variant first and one naming Value=True later (report 5b153e97): the one naming the most of what is asked
  const { emptyShows, governedReading } = await import('./from-code.mjs');
  const props = { size: { figma: 'Size', values: { md: 'md', sm: 'sm' } }, value: { figma: 'Value', values: { true: 'True', false: 'False' } }, icon: { figma: 'Icon', values: { true: 'True', false: 'False' } } };
  const at = (list) => governedReading({ mapping: { root: '.f' }, variants: new Map(list.map(([n, args]) => [n, { args }])) }, { props, layers: {} });
  const plain = ['Size=md', { size: 'md' }], valued = ['Size=md, Value=True', { size: 'md', value: 'Value' }], iconed = ['Size=md, Icon=True', { size: 'md', icon: 'x' }];
  const all = { size: 'md', value: true, icon: false }, off = { size: 'md', value: false, icon: false };
  ok('the variant naming the most of the asked props is drawn, wherever the mapping lists it, and the plain one where its value is not asked',
    [[plain, valued], [valued, plain]].every((l) => at(l).argsOf(all).value === 'Value' && !('value' in at(l).argsOf(off))), JSON.stringify(at([plain, valued]).argsOf(all)));
  const design = { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Size' }, valueText: { type: 'string', default: 'Value', figma: 'Value text', sets: ['input/value'] }, value: { type: 'boolean', default: false, figma: 'Value', shows: ['input/value'] } };
  const join = at([plain, valued]).joins({ props: design }, off), q = emptyShows({ value: { type: 'string', code: 'value', sample: '' } }, design, { ...join.props, valueText: { code: 'value', fixed: undefined } }, { value: '' }, join.twice, { size: 'md' });
  ok('…so its join states the words that draw it on, and the text is read as that boolean', q.value.type === 'boolean' && q.value.emptied === 'Value' && q.valueText?.type === 'string', JSON.stringify([join, q]));
  const both = { size: 'md', value: true, icon: true }, tie = (l) => { const G = at(l), got = G.argsOf(both); return [got, [...(G.tied || [])]]; };
  const [first, said] = tie([plain, valued, iconed]), [second] = tie([plain, iconed, valued]);
  ok('two naming equally many keep the mapping\'s order, and it is said once where they send the code different things', first.value === 'Value' && second.icon === 'x' && said.length === 1 && /Size=md, Value=True and Size=md, Icon=True .*first listed/.test(said[0]), JSON.stringify([first, second, said]));
  ok('…and nothing is said where they send the same, or one names more', tie([plain, valued, ['Size=md, Icon=True', valued[1]]])[1].length === 0 && tie([valued, iconed, ['Size=md, Value=True, Icon=True', { size: 'md', value: 'V', icon: 'x' }]])[1].length === 0);
}
{ // a design axis the mapping draws at its default by leaving a slot unset (a field's Validation, None: {}, Error: { error: 'Label' })
  // is read as that axis: the base with the slot unset, the other value with its stand-in, never the slot filled everywhere
  const { unsetSlots, emptiedArgs, designCombo, slotMark } = await import('./from-code.mjs');
  const design = { validation: { type: 'enum', values: ['none', 'error'], default: 'none', figma: 'Validation' }, disabled: { type: 'boolean', default: false, figma: 'Disabled' } };
  const code = () => ({ error: { type: 'slot', code: 'error' }, disabled: { type: 'boolean', default: false, code: 'disabled' } });
  const joins = { validation: { arg: 'error', values: { error: 'Label', none: undefined } } };
  const p = unsetSlots(code(), design, joins);
  ok('an axis the mapping says by whether a slot is given is that axis, over the slot\'s code prop, its default the slot unset',
    p.validation?.type === 'enum' && p.validation.default === 'none' && p.validation.code === 'error' && p.validation.figma === 'Validation' && p.validation.unsetAt === 'none' && p.error.type === 'slot', JSON.stringify(p));
  ok('at its default the slot is sent nothing, at its other value the slot\'s stand-in; every other arg as asked',
    JSON.stringify(emptiedArgs({ error: 'none', disabled: true }, p)) === '{"disabled":true}' && emptiedArgs({ error: 'error' }, p).error === slotMark('error') && emptiedArgs(emptiedArgs({ error: 'error' }, p), p).error === slotMark('error'));
  ok('the design\'s combination takes the axis\'s value, asked in its words or sent as the stand-in, and not the slot\'s',
    JSON.stringify(designCombo({ props: design }, p, joins, { error: 'none', disabled: false })) === '{"disabled":false,"validation":"none"}'
    && designCombo({ props: design }, p, joins, { error: slotMark('error') }).validation === 'error');
  const b = unsetSlots(code(), { hasError: { type: 'boolean', default: false, figma: 'Has error' } }, { hasError: { arg: 'error', values: { true: 'Label', false: undefined } } });
  ok('a slot sent unset, as a render driving its arg first unsets it, stays unset, never the stand-in',
    !('error' in emptiedArgs({ error: undefined, disabled: false }, p)) && emptiedArgs({ error: undefined, disabled: false }, p).disabled === false);
  ok('the mapping\'s own words for the slot are the axis\'s other value, never a value the design lacks',
    designCombo({ props: design }, p, joins, { error: 'Label' }).validation === 'error' && designCombo({ props: design }, p, joins, { error: 'none' }).validation === 'none');
  const two = unsetSlots(code(), { ...design, hasError: { type: 'boolean', default: false, figma: 'Has error' } }, { ...joins, hasError: { arg: 'error', values: { true: 'Label', false: undefined } } });
  ok('one axis to a slot: a second claiming the same slot is left as it was', !!two.validation && !('hasError' in two));
  ok('a boolean so said is read the same way', b.hasError?.type === 'boolean' && b.hasError.default === false && b.hasError.unsetAt === 'false' && emptiedArgs({ error: true }, b).error === slotMark('error') && !('error' in emptiedArgs({ error: false }, b)));
  { const { wordsOf } = await import('./from-code.mjs');
    // (a placed message whose Label the slot's stand-in fills: the design draws the mapping's words there, Label, as the
    // instance's text; the slot is spoken for by the axis, so its stand-in is those words, never a {error} binding)
    const fc = { props: { label: { type: 'string', figma: 'Label' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '{label}' } } };
    const w = wordsOf(fc, [slotMark('error')], p), plain = wordsOf(fc, [slotMark('error')], code());
    ok('a slot an axis speaks for, its stand-in in a placed component\'s text, is the mapping\'s words there; a slot of its own is still its prop',
      p.validation.words === 'Label' && w.Label === 'Label' && plain.Label === '{error}', JSON.stringify({ w, plain }));
    const { axisSlots } = await import('./from-code.mjs');
    ok('…and that slot is the code\'s alone, the axis the design\'s: listed as spoken for; none where no axis speaks', [...axisSlots(p)].join() === 'error' && axisSlots(code()).size === 0); }
  const none = (d, j, c = code(), twice = {}) => !('validation' in unsetSlots(c, d, j, twice));
  ok('none where the default fills the slot, the other value leaves it unset or empty, the axis has three values, the code prop is no slot or a placed or sampled one, or the mapping moves two args',
    none(design, { validation: { arg: 'error', values: { none: 'x', error: 'Label' } } }) && none(design, { validation: { arg: 'error', values: { none: undefined, error: undefined } } })
    && none(design, { validation: { arg: 'error', values: { none: undefined, error: '' } } }) && none({ validation: { ...design.validation, values: ['none', 'error', 'warning'] } }, joins)
    && none(design, joins, { error: { type: 'string', code: 'error' } }) && none(design, joins, { error: { type: 'slot', code: 'error', placed: true } }) && none(design, joins, { error: { type: 'slot', code: 'error', sample: 'e' } })
    && none(design, joins, code(), { validation: ['error', 'tone'] }) && none(design, {}));
}
// an element's words as it draws them, from its text nodes and its computed white space: collapsed white space is one
// space, kept white space (a code block, as Figma keeps a text's newlines and indents) the text as written, kept breaks
// keep only the newlines; the ends trimmed either way (a template's own line breaks around a label), a node of white
// space alone kept where white space is kept, and white-space read where white-space-collapse is not computed
// (`el`: an element whose child nodes are these texts; an object among them is an element child, whose words are its own)
const el = (...xs) => ({ childNodes: xs.map((x) => (typeof x === 'string' ? { nodeType: 3, textContent: x } : { nodeType: 1, textContent: 'inner' })) });
{ const c = { whiteSpaceCollapse: 'collapse' }, k = { whiteSpaceCollapse: 'preserve' };
  // covers from-code: characters
  ok('words read as drawn: collapsed is a space, preserved keeps newlines and runs, preserve-breaks newlines only',
    wordsAsDrawn(el('1\n2\n  x'), c) === '1 2 x' && wordsAsDrawn(el('1\n2\n  x'), k) === '1\n2\n  x'
    && wordsAsDrawn(el('1\r\n2'), { whiteSpaceCollapse: 'break-spaces' }) === '1\n2' && wordsAsDrawn(el('a  \n  b c'), { whiteSpaceCollapse: 'preserve-breaks' }) === 'a\nb c');
  ok('the ends are trimmed, so a label a template wraps in line breaks is still its words; collapsed, a node of white space alone is dropped',
    wordsAsDrawn(el('\n  Save\n'), { whiteSpaceCollapse: 'preserve-breaks' }) === 'Save' && wordsAsDrawn(el('  Save '), c) === 'Save' && wordsAsDrawn(el(' ', 'a', '\n  '), c) === 'a');
  ok('a node of white space alone between words is one space, as the browser draws it ({first} {last}); runs across nodes collapse to one',
    wordsAsDrawn(el('Ada', ' ', 'Lovelace'), c) === 'Ada Lovelace' && wordsAsDrawn(el('a', '\n  ', 'b'), c) === 'a b' && wordsAsDrawn(el('a ', ' b'), c) === 'a b');
  ok('where white space is kept, a node of white space alone is kept: two lines written as three nodes are two lines',
    wordsAsDrawn(el('line1', '\n', 'line2'), k) === 'line1\nline2');
  ok('with no white-space-collapse computed (an older browser), white-space says it: pre and pre-wrap keep, pre-line keeps breaks',
    wordsAsDrawn(el('a\n  b'), { whiteSpace: 'pre' }) === 'a\n  b' && wordsAsDrawn(el('a\n  b'), { whiteSpace: 'pre-wrap' }) === 'a\n  b'
    && wordsAsDrawn(el('a  \n  b'), { whiteSpace: 'pre-line' }) === 'a\nb' && wordsAsDrawn(el('a\n  b'), { whiteSpace: 'normal' }) === 'a b'); }
ok('kept breaks keep a node of white space alone that holds a newline; an element child\'s words are its own, not this one\'s (a placed instance\'s texts read as the walk reads them)',
  wordsAsDrawn(el('a', '\n', 'b'), { whiteSpaceCollapse: 'preserve-breaks' }) === 'a\nb' && wordsAsDrawn(el('a', '  ', 'b'), { whiteSpaceCollapse: 'preserve-breaks' }) === 'a b'
  && wordsAsDrawn(el('x\n', {}, '  y'), { whiteSpaceCollapse: 'preserve' }) === 'x\n  y');

// every field a reading takes from the design is tagged by the rule that took it: the paths a step changed, none where
// the code already said the same
ok('changedPaths: the leaves that differ, a key added or gone among them', JSON.stringify(changedPaths({ a: { b: 1, c: 2 }, d: [1] }, { a: { b: 1, c: 3, e: 0 }, d: [2] })) === JSON.stringify(['a.c', 'a.e', 'd.0']) && changedPaths({ a: 1 }, { a: 1 }).length === 0);
{ const A = assistsOf(), r = { component: 'board-card', anatomy: { t: { textAlign: 'left' } } };
  A.take('component-name', r, () => { r.component = 'Board card'; });
  A.take('text-align', r, () => { r.anatomy.t.textAlign = 'left'; });
  A.add('slot-sample', 'anatomy.s/x');
  ok('assistsOf: a step that changed a field tags it by its rule; one that changed nothing tags none', JSON.stringify(A.out()) === JSON.stringify({ 'component-name': ['component'], 'slot-sample': ['anatomy.s/x'] })); }

// the borrowings in a render's read: a container the design draws as a graphic takes its shape, a placed instance and
// its insides take their main's tokens for a zero, and a name inside a placed component the markup does not carry is
// the design's; each tagged by its rule, once per field
{ const A = assistsOf(), x = { kind: 'container', full: true };
  A.take('design-kind', { anatomy: { dot: x } }, () => asShape(x, { kind: 'graphic', shape: 'ellipse' }, false, { kind: 'graphic', shape: 'ellipse' }));
  const h = { kind: 'instance', layout: { direction: 'row' } }, value = (t) => ({ 'S/0': 0 })[t];
  A.take('placed-main-token', { anatomy: { chip: h } }, () => zeroTokens(h, { layout: { padding: { top: 'S/0', end: 'S/0', bottom: 'S/0', start: 'S/0' } } }, value, { fill: true }));
  const same = { kind: 'instance', layout: { direction: 'row', padding: { top: 'S/0', end: 'S/0', bottom: 'S/0', start: 'S/0' } } };
  A.take('placed-main-token', { anatomy: { kept: same } }, () => zeroTokens(same, { layout: { padding: { top: 'S/0', end: 'S/0', bottom: 'S/0', start: 'S/0' } } }, value, { fill: true }));
  const out = A.out();
  ok('a shape and a main\'s zero tokens taken from the design are tagged; a token already there is not',
    out['design-kind'].includes('anatomy.dot.kind') && out['design-kind'].includes('anatomy.dot.shape') && out['placed-main-token'].some((q) => q.startsWith('anatomy.chip.layout.padding')) && !out['placed-main-token'].some((q) => q.startsWith('anatomy.kept')));
  ok('a name inside a placed component is borrowed where only the design names it; the markup\'s own is not',
    nameInside('chip', 'chip/label', null, { 'chip/label': 'Label' }) !== nameInside('chip', 'chip/label', null, null)
    && nameInside(null, 'label', 'Own', { label: 'Label' }) === nameInside(null, 'label', 'Own', null));
  // 2026-12-03: a layer a governed mapping places outside any placed component, whose markup carries no name (a page
  // footer's side action, the design's Button under the id showSideActionButton): the name the mapping's path states,
  // the design's for that layer, declared and never borrowed; the markup's own still wins
  ok('a mapped layer outside a placed component whose markup names it not takes the design\'s name for it, never borrowed',
    nameInside(null, 'container/showSideActionButton', null, { 'container/showSideActionButton': 'Button' }) === 'Button'
    && !nameBorrowed(null, 'container/showSideActionButton', null, { 'container/showSideActionButton': 'Button' })
    && nameInside(null, 'x', 'Own', { x: 'Button' }) === 'Own' && nameInside(null, 'x', null, null) === null && nameBorrowed('chip', 'chip/label', null, { 'chip/label': 'Caption' }));
  // 2026-12-11: a placed menu item's Top spacer, which the holder's design leaves unnamed because its id spells it back
  // (menuListItem_5/topSpacer), and the item's own markup names Top spacer: one name said two ways, never borrowed
  ok('a name inside a placed component the design leaves unsaid, its id spelling it back, and the markup says as so spelled is the same name, never borrowed; one the design gives otherwise still is',
    !nameBorrowed('item', 'item/topSpacer', 'Top spacer', { 'item/topSpacer': null }) && !nameBorrowed('item_5', 'item_5/topSpacer', 'Top spacer', {})
    && nameBorrowed('item', 'item/topSpacer', 'Top spacer', { 'item/topSpacer': 'Gap' }) && nameBorrowed('item', 'item/icon', null, { 'item/icon': 'Chevron--left' })
    && nameBorrowed('item', 'item/topSpacer', 'Spacer', { 'item/topSpacer': null })); }

// the room the root is read in is the design's width: a root at that width, or filling it, reads the design's number
ok('roomTaken: a root at the room\'s width, or a fill whose canvas is the room, took it from the design; another width did not',
  JSON.stringify(roomTaken({ id: 'root', width: 360 }, 360)) === JSON.stringify(['anatomy.root.width'])
  && JSON.stringify(roomTaken({ id: 'root', width: 'fill', canvas: { width: 360 } }, 360)) === JSON.stringify(['anatomy.root.canvas.width'])
  && !roomTaken({ id: 'root', width: 300 }, 360).length && !roomTaken({ id: 'root', width: 360 }, null).length && !roomTaken({ id: 'x', parent: 'root', width: 360 }, 360).length);
ok('roomTaken: …a width the root\'s own sheet states is the code\'s, at the room\'s number or not; a fill\'s canvas is still the room\'s',
  !roomTaken({ id: 'root', width: 360 }, 360, true).length
  && JSON.stringify(roomTaken({ id: 'root', width: 'fill', canvas: { width: 360 } }, 360, true)) === JSON.stringify(['anatomy.root.canvas.width']));
{ const { roomGiven } = await import('./from-code.mjs'), at = (width, canvas) => roomGiven({ width, ...(canvas && { canvas }) });
  ok('roomGiven: a root is read in the room it was drawn in: its own width, a fill\'s canvas, and for a share the room it is that share of; one that says none has none',
    JSON.stringify([at(360), at('fill', { width: 360 }), at('50%', { width: 180 }), at('33.33%', { width: 119.99 }), at('50%'), at('0%', { width: 0 }), at('hug'), at('fill', { height: 20 }), at('calc(50% - 4px)', { width: 176 })]) === JSON.stringify([360, 360, 360, 360.01, null, null, null, null, null]));
  ok('roomTaken: …the size a root in per cent came to in the room is the room\'s too', JSON.stringify(roomTaken({ id: 'root', width: '50%', canvas: { width: 180 } }, 360)) === JSON.stringify(['anatomy.root.canvas.width'])); }
// covers from-code: size-fixed size-hug
ok('rootSaysWidth: a length the root declares is its own; none, a percentage, a calc() of one or a keyword leaves the width to the room',
  rootSaysWidth({ 'inline-size': '360px' }) && rootSaysWidth({ width: '3rem' }) && !rootSaysWidth({}) && !rootSaysWidth({ width: '100%' }) && !rootSaysWidth({ width: 'calc(100% - 8px)' }) && !rootSaysWidth({ 'inline-size': 'fit-content' }) && !rootSaysWidth({ width: 'auto' }));
ok('rootSaysWidth: …a custom property is its own only where it resolves to a length that is no percentage; one resolving to 100%, or unresolved, is the room\'s',
  rootSaysWidth({ width: 'var(--size-card)' }, '360px') && !rootSaysWidth({ width: 'var(--size-card)' }, '100%') && !rootSaysWidth({ width: 'var(--size-card)' }, null) && !rootSaysWidth({ width: 'var(--size-card)' }));
ok('rootSaysWidth: …a custom property with a fallback is asked of the page like a bare one, and is lossy no more once it is answered',
  rootSaysWidth({ width: 'var(--avatar-size, var(--avatar-sm))' }, '32px') && !rootSaysWidth({ width: 'var(--size, 100%)' }, '100%') && !rootSaysWidth({ width: 'var(--size, 20px)' }, null) && !rootSaysWidth({ width: '50vw' }));
ok('rootSaysWidth: …a var() inside a calc() is resolved by no one, so the width is the room\'s, whatever is handed in',
  !rootSaysWidth({ width: 'calc(var(--pct))' }) && !rootSaysWidth({ width: 'calc(var(--pct))' }, '360px') && !rootSaysWidth({ width: 'calc(var(--a) + 8px)' }) && rootSaysWidth({ width: 'calc(2rem + 8px)' }));
ok('nameBorrowed: a name only the design gives, or a markup name the design drops, is borrowed; the markup\'s own kept is not',
  nameBorrowed('chip', 'chip/label', null, { 'chip/label': 'Caption' }) && nameBorrowed('chip', 'chip/label', 'Own', { 'chip/label': null })
  && !nameBorrowed(null, 'label', 'Own', { label: 'Label' }) && !nameBorrowed('chip', 'chip/label', null, { 'chip/label': null }));
{ // (a card kept whole, holding an icon the code colours as the card's main colours its glyph)
  const mains = byComponentName([{ contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon' }, 'icon/glyph': { kind: 'graphic', parent: 'icon', background: 'C/a' } }, variants: [] }]);
  const read = () => ({ root: { kind: 'container' }, card: { kind: 'instance', parent: 'root', component: 'Card' }, 'card/icon': { kind: 'instance', parent: 'card', component: 'Icon', background: 'C/a' } });
  const A = assistsOf(), a = read();
  colourKept(A, a, mains, { partial: true, whole: new Set(['card']), coloured: new Set(), reading: true });
  const B = assistsOf(), b = read();
  colourKept(B, b, mains, { partial: true, whole: new Set(['card']), coloured: null, reading: true });
  ok('colourKept: a colour the reading drops because the design states none there is tagged; with no design, nothing is',
    JSON.stringify(Object.keys(A.out())) === JSON.stringify(['design-colour-kept']) && !Object.keys(B.out()).length, A.out()); }
// what the generated module says it draws (to-markup's `export const figma`), read from the code's text: the
// component's name, so the reading names it as the code does; none where the module says nothing
ok('codeFigma: the design component a generated module names, read from its text; null where it names none',
  codeFigma('export function renderX() {}\nexport const figma = {"component":"Button/❖ Button"};\n').component === 'Button/❖ Button'
  && codeFigma('export function renderX() {}') === null && codeFigma(undefined) === null);
{ const warn = console.warn, said = [], hand = "export const figma = { component: 'Hand' };"; console.warn = (x) => said.push(x);
  let got; try { got = [codeFigma(hand), codeFigma('export function renderX() {}')]; } finally { console.warn = warn; }
  ok('codeFigma: a line that says what it draws in no JSON is said as not read; a module with no such line says nothing', JSON.stringify(got) === '[null,null]' && said.length === 1 && said[0].includes(hand), JSON.stringify(said)); }
// an enum's design name from the code's mapping (to-markup's parity axes, keyed by the design's prop name): the one axis
// that moves that arg alone; none where two do, or where an axis moves another arg too
{ const props = { appearance: { type: 'enum', values: ['default', 'primary'], code: 'appearance' }, state: { type: 'enum', values: ['default', 'hover'], code: 'state' }, size: { type: 'enum', values: ['s', 'm'], code: 'size' }, kept: { type: 'enum', values: ['a', 'b'], code: 'kept', figma: 'Own' } };
  const axes = { appearance: { default: {}, primary: { appearance: 'primary' } }, State: { default: {}, hover: { pseudo: 'hover' }, pressed: { state: 'hover' } }, Size: { s: {}, m: { size: 'm', other: 1 } }, Kept: { a: {}, b: { kept: 'b' } } };
  axisNames(props, axes);
  const one = { arrow: { type: 'enum', values: ['default'], code: 'arrow' } };
  axisNames(one, { Arrow: { Default: {} }, Other: { x: {} } });
  ok('axisNames: a one-value enum takes the axis that moves nothing whose option is its value', one.arrow.figma === 'Arrow');
  ok('axisNames: an enum takes the name of the one mapping axis that moves its arg alone; one moved beside another arg, or already named, keeps its own',
    props.appearance.figma === 'appearance' && props.state.figma === 'State' && props.size.figma === undefined && props.kept.figma === 'Own'); }
// a padding the code writes as 0 (to-code's `padding: 0`, or a zero token) is said, as the code says it; one it leaves
// unset is not, and a padding read already is kept
// 2026-11-28: whether a placed instance's own children can be drawn over one another, measured on the page: two in the
// flow side by side cannot; one placed out of the flow, or one a margin pulls over the other, can; one alone cannot
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to measure children in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const k = '<i style="display: block; width: 10px; height: 10px"></i>';
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><div id="a" style="display: flex">${k}${k}</div><div id="b" style="display: flex; position: relative">${k}<i style="position: absolute; width: 4px; height: 4px"></i></div><div id="c" style="display: flex">${k}<i style="display: block; width: 10px; height: 10px; margin-left: -5px"></i></div><div id="d" style="display: flex">${k}</div><div id="e" style="display: flex">${k}<i style="display: none"></i></div><div id="f" style="display: flex"><i style="display: block; width: 10px; height: 10px"><b style="display: block; width: 20px; height: 4px"></b></i>${k}</div>` });
      const got = await call(tab, (src) => { const f = new Function(`return ${src}`)(); return ['a', 'b', 'c', 'd', 'e', 'f'].map((q) => f(document.getElementById(q), getComputedStyle)); }, childrenMeet.toString());
      ok('children drawn apart do not meet; one out of the flow, pulled over another, or spilling over it by a part of its own does; one alone, or beside one not drawn, does not', JSON.stringify(got) === '[false,true,true,false,false,true]', JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// 2026-11-29: a root's width written as a custom property is resolved on the page (varWidthOn): a token of 100% is no
// width of the root's own; and CSS's ellipse, border-radius: 50%, keeps its percentage in the computed corners (cornersOf)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to resolve a width token in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>:root { --full: 100%; --card: var(--base); --base: 3rem; }</style><div id="a" style="inline-size: var(--full)"></div><div id="b" style="inline-size: var(--card)"></div><div id="c" style="inline-size: var(--none, 20px)"></div><div id="g" style="inline-size: var(--none, var(--card))"></div><i id="d" style="display: block; width: 8px; height: 8px; border-radius: 50%"></i><i id="e" style="display: block; width: 8px; height: 8px; border-radius: 999px"></i>' });
      const got = await Promise.all([['#a', 'var(--full)'], ['#b', 'var(--card)'], ['#c', 'var(--none, 20px)']].map((x) => call(tab, varWidthOn, x)));
      ok('varWidthOn: a token resolves on the element, its own var()s substituted, else its fallback; one of 100% is no width of the root\'s own',
        JSON.stringify(got) === '["100%","3rem","20px"]' && !rootSaysWidth({ 'inline-size': 'var(--full)' }, got[0]) && rootSaysWidth({ 'inline-size': 'var(--card)' }, got[1]), JSON.stringify(got));
      const nested = await Promise.all(['var(--none, var(--card))', 'var(--none, var(--nor-this, 4rem))', 'var(--none, var(--nor-this))'].map((v) => call(tab, varWidthOn, ['#g', v])));
      ok('varWidthOn: …a fallback that is itself a custom property is resolved in turn, and one that names nothing set is null',
        JSON.stringify(nested) === '["3rem","4rem",null]' && rootSaysWidth({ 'inline-size': 'var(--none, var(--card))' }, nested[0]), JSON.stringify(nested));
      const corners = await call(tab, ([cs, c]) => { const corners = new Function(`return ${cs}`)(), corner = new Function(`return ${c}`)(); return ['d', 'e'].map((q) => { const s = getComputedStyle(document.getElementById(q)); return corners([s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius], 8, 8, corner).ellipse || false; }); }, [cornersOf.toString(), cornerOf.toString()]);
      ok('cornersOf, on computed corners: border-radius 50% reads as an ellipse, 999px as a rounded box', JSON.stringify(corners) === '[true,false]', JSON.stringify(corners));
    } finally { await browser.close(); }
  }
}
// 2026-11-28: a 0 padding written by a shorthand with a var() in it (`padding: var(--space-0) 0 0 0`, a variant's) is
// written all the same: Chrome lists its longhands empty, and read so the variant's padding went unread, its sides
// taking the base's token
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate } = await import('../shared/cdp.mjs');
  const { authoredSide } = await import('../parity/external.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a written padding in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await tab.send('DOM.enable'); await tab.send('CSS.enable');
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>:root { --z: 0px } #a { padding: var(--z) 0 0 0 } #b { padding: 0 } #c { margin: 0 }</style><div id="a"></div><div id="b"></div><div id="c"></div>' });
      const at = (q) => paddingWritten(undefined, false, (p) => authoredSide(tab, q, p, false));
      const four = JSON.stringify({ top: 0, end: 0, bottom: 0, start: 0 });
      const [a, b, c] = [await at('#a'), await at('#b'), await at('#c')];
      ok('a 0 padding a shorthand writes with a var() is written, as one written plainly is; none written is none', JSON.stringify(a) === four && JSON.stringify(b) === four && c === null, JSON.stringify([a, b, c]));
      // and as the reader settles it, each side's token by the vars its side is written with (a variant's
      // `var(--space-0) 0 0 0`: the top that token, the rest the 0 written, never the token the base binds)
      const { authoredSideVars } = await import('../parity/external.mjs');
      const lay = await paddingRead({ direction: 'row' }, false, (p) => authoredSide(tab, '#a', p, false), async (v, p) => ((await authoredSideVars(tab, '#a', p, false)).includes('--z') ? 'space/0' : v));
      // covers from-code: padding var-float
      ok('the reader settles that padding side by side: the side the token writes is the token, the rest the 0 written', JSON.stringify(lay.padding) === JSON.stringify({ top: 'space/0', end: 0, bottom: 0, start: 0 }), JSON.stringify(lay));
      // a box no layout lays out keeps its own padding (css.mjs: a frame's with no auto layout, a cross glyph's bound at its
      // start and end, read as nothing while the sheet wrote none): the sides it has or the code writes, each by its token
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>:root { --q: 2px } #p { padding-inline: var(--q) } #z { padding-block-start: 0 } #n { margin: 0 }</style><div id="p"></div><div id="z"></div><div id="n"></div>' });
      const own = async (q) => { const read = await tab.send('Runtime.evaluate', { expression: `(() => { const s = getComputedStyle(document.querySelector('${q}')); return { top: parseFloat(s.paddingTop), end: parseFloat(s.paddingRight), bottom: parseFloat(s.paddingBottom), start: parseFloat(s.paddingLeft) }; })()`, returnByValue: true });
        return ownPaddingRead(read.result.value, false, (p) => authoredSide(tab, q, p, false), async (v, p) => ((await authoredSideVars(tab, q, p, false)).includes('--q') ? 'space/025' : v)); };
      const [opp, oz, on] = [await own('#p'), await own('#z'), await own('#n')];
      ok('a box with no layout reads its own padding by the sides it has or the code writes, each by its token; none, none', JSON.stringify(opp) === JSON.stringify({ end: 'space/025', start: 'space/025' }) && JSON.stringify(oz) === JSON.stringify({ top: 0 }) && on === null, JSON.stringify([opp, oz, on]));
      // a square corner and an opacity the code writes with a token (to-code's var(--corner-radius-0), and its disabled
      // dim, var(--ds-dim, var(--state-disabled-opacity))): read from its words, never the design's guess (design-zero-token,
      // opacity-token); written raw, the number stays
      const T = [['Corner radius/0', 0, null, 'Radius', [0]], ['Spacing/0', 0, null, 'Spacing', [0]], ['State/disabled opacity', 50, null, 'State', [50]]];
      const r0 = cssName('Radius', 'Corner radius/0'), dim = cssName('State', 'State/disabled opacity');
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>:root { ${r0}: 0px; ${dim}: 0.5 } #r { border-radius: var(${r0}) } #q { border-radius: 0 } #m { border-radius: var(${r0}) 0 0 0 } #o { opacity: var(--ds-dim, var(${dim})) } #p { opacity: 0.5 }</style><div id="r"></div><div id="q"></div><div id="m"></div><div id="o"></div><div id="p"></div>` });
      // (tok's `guess` false: a token only where a var names one, never one found by value)
      const named = (kind, v, vars) => (vars.length ? designTokenFor(kind, v, T, null, null, null, vars).token : undefined);
      const corner = (q) => squareCorner(async (c) => named('radius', 0, await authoredSideVars(tab, q, c, false)));
      const { authoredVars } = await import('../parity/external.mjs');
      const op = (...qs) => opacityRead(0.5, async (pct, at) => named('opacity', pct, await authoredVars(tab, at, 'opacity')), qs);
      // (an instance's opacity: its own box first, then the box in its parent's flow, where the code may write it instead)
      ok('a square box written with a token on all four corners is that token, one written 0 or on one corner only none; an opacity written with a token is that token, on its own box or its flow box, 0.5 written raw stays 0.5',
        (await corner('#r')) === 'Corner radius/0' && (await corner('#q')) === null && (await corner('#m')) === null && (await op('#o', '#o')) === 'State/disabled opacity' && (await op('#p', '#o')) === 'State/disabled opacity' && (await op('#p', '#p')) === 0.5,
        JSON.stringify([await corner('#r'), await corner('#q'), await corner('#m'), await op('#o', '#o'), await op('#p', '#o'), await op('#p', '#p')]));
    } finally { await browser.close(); }
  }
}
ok('paddingSaid: a 0 padding the code writes is four sides of 0; one it leaves unset, or one already read, is none',
  JSON.stringify(paddingSaid(undefined, { top: '0', end: null, bottom: null, start: null })) === JSON.stringify({ top: 0, end: 0, bottom: 0, start: 0 })
  && paddingSaid(undefined, { top: null, end: null, bottom: null, start: null }) === null
  && paddingSaid({ top: 4, end: 0, bottom: 0, start: 0 }, { top: '4px', end: '0', bottom: '0', start: '0' }) === null);
// a placed component's key from what the code places: each module's own word for the component it draws, by the name
// the reading gives the instance; none where the module says no key
ok('codeKeys: the key each placed module says it draws, by the instance\'s name; none where it says none',
  JSON.stringify(codeKeys({ 'radio-radio': 'Radio/❖ Radio', 'icon-x': 'Icon' }, (f) => ({ 'radio-radio': { component: 'Radio/❖ Radio', key: 'k9' }, 'icon-x': { component: 'Icon' } })[f])) === JSON.stringify({ 'Radio/❖ Radio': 'k9' }));
ok('codeKeys: two modules saying different keys for one instance name say none',
  JSON.stringify(codeKeys({ a: 'Radio', b: 'Radio' }, (f) => ({ a: { key: 'k1' }, b: { key: 'k2' } })[f])) === '{}');
// a name or key the code declares (its module's label, as Code Connect's) is identity, not a measurement: recorded as
// declared, never as assisted; a module without the label still borrows them from the design, tagged
{ const named = codeName('button-button', (f) => ({ 'button-button': { component: 'Button/❖ Button' } })[f]), bare = codeName('button-button', () => null);
  const A = assistsOf(), r = { component: bare.component };
  A.take('component-name', r, () => { r.component = 'Button/❖ Button'; });
  ok('codeName: the module\'s label names it, declared; without one the folder stays, and the design\'s name is a component-name borrowing',
    named.component === 'Button/❖ Button' && named.declared && bare.component === 'button-button' && !bare.declared && JSON.stringify(A.out()) === JSON.stringify({ 'component-name': ['component'] })); }
{ const read = () => ({ root: { kind: 'container' }, r: { kind: 'instance', parent: 'root', component: 'Radio' } });
  const A = assistsOf(), a = read(), da = keyInstances(a, { Radio: 'k1' }, { Radio: 'k1' }, A);
  const B = assistsOf(), b = read(), db = keyInstances(b, {}, { Radio: 'k1' }, B);
  ok('keyInstances: a key the placed module declares is declared, untagged; without it the library\'s is a placed-key borrowing',
    a.r.key === 'k1' && da && !Object.keys(A.out()).length && b.r.key === 'k1' && !db && JSON.stringify(B.out()) === JSON.stringify({ 'placed-key': ['anatomy.r.key'] })); }
{
  // the comparison leaves a layer inside a placed instance to its component where the design leaves it unsaid
  const { placedOver } = await import('./from-code.mjs');
  const f = { root: { kind: 'container' }, 'root/tag': { kind: 'instance' }, box: { kind: 'container' } };
  ok('a layer under a placed instance the design leaves out is its component\'s; one under a plain layer, or nothing, is not',
    placedOver(f, 'root/tag/content/close') === true && placedOver(f, 'box/inner') === false && placedOver(f, 'gone/inner') === false
    && placedOver({ ...f, 'root/tag/label': { kind: 'text' } }, 'root/tag/icon') === false);
}
// the forced states read back under the design's own name for its axis: a library spelling it `state` compared as `state`
ok('stateProp: the read-back interaction prop takes the design\'s axis name; none without a design',
  stateProp(['hover'], [], { props: { s: { type: 'enum', role: 'interaction', figma: 'state' } } }).figma === 'state' && !('figma' in stateProp(['hover'], [], null)) && stateProp(['hover'], ['loading'], null).values.join() === 'rest,hover,loading');
// a design whose states hold one called `rest` beside its own rest (`default`): that state read back as itself, set as the
// markup's prop, never taken for rest; the house's rest, `rest`, as before
{ const { restOf } = await import('./from-code.mjs');
  const msg = { props: { state: { type: 'enum', values: ['default', 'hover', 'rest'], default: 'default', role: 'interaction', pointer: ['hover'], figma: 'state' } } };
  const house = { props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } } };
  const read = stateProp(['hover'], ['rest'], msg);
  ok('a state called rest that is not the design\'s rest is read as itself',
    restOf(msg) === 'default' && read.default === 'default' && read.values.join() === 'default,hover,rest' && restOf(house) === 'rest' && stateProp(['hover'], [], house).values.join() === 'rest,hover');
}
// the states in the order the code's own mapping lists its state axis (to-markup writes the axis in the design's order),
// so no design is asked for it: rest, then the pointer states and a state set as a prop, interleaved as that axis has them;
// a mapping that lists no state axis, or not every state read, leaves the reader's own order
{ const msg = { props: { state: { type: 'enum', values: ['default', 'hover', 'press', 'focus', 'rest'], default: 'default', role: 'interaction', figma: 'state' } } };
  const axes = { type: { a: {}, b: { typeOption: 'b' } }, state: { default: {}, hover: { pseudo: 'hover' }, press: { pseudo: 'active' }, focus: { pseudo: 'focus-visible' }, rest: { state: 'rest' } } };
  ok('stateProp: the states in the order the code\'s mapping lists its state axis; the reader\'s own order without one',
    stateProp(['focus', 'hover', 'press'], ['rest'], msg, axes).values.join() === 'default,hover,press,focus,rest'
    && stateProp(['focus', 'hover', 'press'], ['rest'], msg).values.join() === 'default,focus,hover,press,rest'
    && stateProp(['focus', 'hover', 'press'], ['rest'], msg, { state: { default: {}, hover: { pseudo: 'hover' } } }).values.join() === 'default,focus,hover,press,rest');
}
{ // several slots side by side in one box (a panel's head, body and foot slots), as many components placed there: each
  // slot is given the one at its own place, in the order its layer stands, never the first for all
  const slot = { component: 'Slot', props: {}, anatomy: { root: { kind: 'container' } } }, part = (n) => ({ component: `Kit/${n}`, props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } } }), a = part('Top'), b = part('Mid'), c = part('End');
  const panel = { component: 'Panel', props: { foot: { type: 'instance', figma: 'slot <Foot>', swaps: ['sFoot'] }, head: { type: 'instance', figma: 'slot <Head>', swaps: ['sHead'] }, body: { type: 'instance', figma: 'slot <Body>', swaps: ['sBody'] } },
    anatomy: { root: { kind: 'container' }, sHead: { kind: 'instance', parent: 'root', component: 'Slot', order: 0 }, sBody: { kind: 'instance', parent: 'root', component: 'Slot', order: 1 }, sFoot: { kind: 'instance', parent: 'root', component: 'Slot', order: 2 } } };
  const lib = { slot, a, b, c };
  const got = (raw) => JSON.stringify(passedSwaps(panel, 'p', raw, (sl) => lib[sl], (nm) => Object.values(lib).find((y) => y.component === nm)));
  ok('passedSwaps: several slots in one box, as many components placed there: each slot the one at its own place',
    got([{ id: 'p/x', kind: 'instance', parent: 'p', slug: 'a' }, { id: 'p/y', kind: 'instance', parent: 'p', slug: 'b' }, { id: 'p/z', kind: 'instance', parent: 'p', slug: 'c' }]) === '{"slot <Foot>":"End","slot <Head>":"Top","slot <Body>":"Mid"}');
  // (a slot left its placeholder is drawn there still, under its own id, to-markup's data-figma-id, or one named for its
  // component where the markup says none: it holds its place)
  const at = (n, slug) => ({ id: `p/${n}`, kind: 'instance', parent: 'p', slug }), own = (n) => at(n, 'slot');
  ok('passedSwaps: a slot left at its default holds its place, and is given nothing',
    got([own('sHead'), at('y', 'b'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Body>":"Mid"}'
    && got([at('x', 'a'), own('sBody'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Head>":"Top"}'
    && got([at('x', 'a'), own('sBody'), own('sFoot')]) === '{"slot <Head>":"Top"}'
    && got([own('slot'), at('y', 'b'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Body>":"Mid"}', got([own('sHead'), at('y', 'b'), at('z', 'c')]));
  // (a layer hidden on the instance itself, no prop saying so, leaves fewer drawn than there are slots: placed only
  // between those known by their ids, else unread)
  ok('passedSwaps: a slot whose place among those drawn cannot be told is left unread, never the first for all',
    got([at('y', 'b'), at('z', 'c')]) === '{}' && got([at('x', 'a')]) === '{}'
    && got([at('x', 'a'), own('sBody')]) === '{"slot <Head>":"Top"}', got([at('y', 'b'), at('z', 'c')]));
  // (what stands in a slot's place of no contract the library holds, another library's instance, counts too)
  ok('passedSwaps: another library\'s component in one slot holds its place',
    got([{ id: 'p/q', kind: 'container', parent: 'p', foreign: 'Else/Thing' }, at('y', 'b'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Body>":"Mid"}');
  // (nor is an icon drawn as a mark in a slot, or the component's own part between two slots, any slot's content)
  const mid = { ...panel, anatomy: { ...panel.anatomy, title: { kind: 'instance', parent: 'root', component: 'Kit/Mid', order: 0.5 } } };
  ok('passedSwaps: a slot\'s icon mark holds its place, and the component\'s own part between two slots takes none',
    got([{ id: 'p/sHead', kind: 'graphic', parent: 'p', asset: 'star' }, at('y', 'b'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Body>":"Mid"}'
    && got([{ id: 'p/star', kind: 'graphic', parent: 'p', asset: 'star' }, at('y', 'b'), at('z', 'c')]) === '{"slot <Foot>":"End","slot <Body>":"Mid"}'
    && JSON.stringify(passedSwaps(mid, 'p', [at('x', 'a'), at('title', 'b'), at('y', 'b'), at('z', 'c')], (sl) => lib[sl], () => null)) === '{"slot <Foot>":"End","slot <Head>":"Top","slot <Body>":"Mid"}');
  // (each slot's layer at another size is another layer, sHeadL, one prop driving both: only those drawn at the props count)
  const L = (order) => ({ kind: 'instance', parent: 'root', component: 'Slot', order }), by = (nm) => Object.values(lib).find((y) => y.component === nm), read = (fc, raw, w) => JSON.stringify(passedSwaps(fc, 'p', raw, (sl) => lib[sl], by, w));
  const sized = { ...panel, props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' }, head: { ...panel.props.head, swaps: ['sHead', 'sHeadL'] }, body: { ...panel.props.body, swaps: ['sBody', 'sBodyL'] } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { size: 's' }, add: { sHead: L(0), sBody: L(1) } }, { when: { size: 'l' }, add: { sHeadL: L(0), sBodyL: L(1) } }] };
  const both = [at('x', 'a'), at('y', 'b')];
  ok('passedSwaps: only the slots\' layers drawn at the instance\'s props are counted, not another size\'s',
    ['s', 'l'].every((v) => read(sized, both, { Size: v }) === '{"slot <Head>":"Top","slot <Body>":"Mid"}'), read(sized, both, { Size: 's' }));
  // (a slot a boolean shows, its placeholder replaced by what it is passed: its layer is found nowhere, so the boolean
  // reads off (shownRead) and the layer is in none drawn at the props read; as many placed as there are slots with it on
  // says it is there, as many as without it says it is not)
  const shown = { ...panel, props: { head: panel.props.head, body: panel.props.body, foot: panel.props.foot, showBody: { type: 'boolean', default: true, figma: 'Show body', shows: ['sBody'] } },
    anatomy: { root: { kind: 'container' }, sHead: L(0), sFoot: L(2) }, variants: [{ when: { showBody: true }, add: { sBody: L(1) } }] };
  const off = { 'Show body': false }, three = [at('x', 'a'), at('y', 'b'), at('z', 'c')];
  ok('passedSwaps: a slot whose boolean reads off as its placeholder is replaced is counted where the page draws one more',
    read(shown, three, off) === '{"slot <Head>":"Top","slot <Body>":"Mid","slot <Foot>":"End"}'
    && read(shown, [three[0], three[2]], off) === '{"slot <Head>":"Top","slot <Foot>":"End"}', read(shown, three, off));
  // (a swap's value is one component, so three in two slots and one a boolean reads off is that slot's too, one component
  // given twice or not; with two such slots and one drawn, which of them is drawn cannot be told: only the slot whose
  // place is one either way is read)
  const two = { ...shown, props: { ...shown.props, tail: { type: 'instance', figma: 'slot <Tail>', swaps: ['sTail'] }, showTail: { type: 'boolean', default: false, figma: 'Show tail', shows: ['sTail'] } },
    variants: [...shown.variants, { when: { showTail: true }, add: { sTail: L(3) } }] };
  ok('passedSwaps: of several slots booleans show, as many drawn as fit more than one way: only a place that is one in all of them is read',
    read(shown, [at('x', 'a'), at('x_2', 'a'), at('y', 'b')], off) === '{"slot <Head>":"Top","slot <Body>":"Top","slot <Foot>":"Mid"}'
    && read(two, three, { 'Show tail': false }) === '{"slot <Head>":"Top"}'
    && read(two, three, { ...off, 'Show tail': false }) === '{"slot <Head>":"Top"}'
    && read(two, [at('x', 'a'), at('z', 'c')], off) === '{"slot <Head>":"Top","slot <Foot>":"End"}', read(two, three, { 'Show tail': false }));
  // (and a glyph inside content whose slot is untold names none of those slots, by both functions together, as the
  // reading calls them; a slot whose own layer is drawn takes its glyph still)
  const both2 = (raw, glyphs, layerGlyphs) => { const untold = new Map(), passed = passedSwaps(panel, 'p', raw, (sl) => lib[sl], by, {}, () => false, untold); return JSON.stringify(swapsRead(panel, {}, { glyphs, layerGlyphs }, passed, (g) => g, untold).w); };
  const else1 = { id: 'p/q', kind: 'container', parent: 'p', foreign: 'Else/Thing' };
  ok('swapsRead: a glyph drawn inside content whose slot cannot be told names no slot; a drawn layer\'s glyph is still read',
    both2([at('x', 'a')], ['menu'], []) === '{}' && both2([else1], ['menu'], []) === '{}'
    && both2([else1, at('y', 'b'), at('z', 'c')], ['menu'], []) === '{"slot <Foot>":"End","slot <Body>":"Mid"}'
    && both2([at('x', 'a')], ['menu', 'bell'], [['sFoot', ['bell']]]) === '{"slot <Foot>":"bell"}'
    && both2([], ['menu'], []) === '{"slot <Foot>":"menu","slot <Head>":"menu","slot <Body>":"menu"}', both2([at('x', 'a')], ['menu'], []));
}
{ // a slot is doubtful only where its boolean reads off or is not read; what cannot be told is said, and a glyph inside it
  // is no slot's value
  const L = (order) => ({ kind: 'instance', parent: 'root', component: 'Slot', order }), part = (n) => ({ component: `Kit/${n}`, props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } } });
  const lib = { slot: { component: 'Slot', props: {}, anatomy: { root: { kind: 'container' } } }, a: part('Top'), b: part('Mid') }, by = (nm) => Object.values(lib).find((y) => y.component === nm);
  const swap = (f, l) => ({ type: 'instance', figma: f, swaps: [l] }), shows = (f, l) => ({ type: 'boolean', default: false, figma: f, shows: [l] });
  const all3 = (fc, raw, w, glyphs = [], layerGlyphs = [], emptyDrawn = true, shown = {}) => { const untold = new Map(), said = [], passed = passedSwaps(fc, 'p', raw, (sl) => lib[sl], by, w, () => false, untold, (f) => said.push(f), emptyDrawn, shown); return JSON.stringify([swapsRead(fc, w, { glyphs, layerGlyphs }, passed, (g) => g, untold).w, said]); };
  const bar = { component: 'Bar', props: { icon: swap('icon', 'sIcon'), content: swap('content', 'sContent'), tail: swap('tail', 'sTail'), showIcon: shows('Show icon', 'sIcon'), showTail: shows('Show tail', 'sTail') },
    anatomy: { root: { kind: 'container' }, sContent: L(1) }, variants: [{ when: { showIcon: true }, add: { sIcon: L(0) } }, { when: { showTail: true }, add: { sTail: L(2) } }] };
  const bell = { id: 'p/bell', kind: 'graphic', parent: 'p', asset: 'bell' }, top = { id: 'p/x', kind: 'instance', parent: 'p', slug: 'a' };
  const on = all3(bar, [bell, top], { 'Show icon': true, 'Show tail': false }, ['bell']);
  ok('passedSwaps: a slot whose boolean reads on is drawn, so an icon mark and a component beside a slot read off are each read, and nothing is untold',
    on === '[{"icon":"bell","content":"Top"},[]]', on);
  const off = all3(bar, [bell, top], { 'Show icon': false, 'Show tail': false }, ['bell']), unread = all3(bar, [bell, top], {}, ['bell']);
  ok('passedSwaps: two slots whose booleans read off, or are not read, and one drawn: which is untold, and said by its name',
    off === '[{},["icon","content","tail"]]' && unread === off, `${off} ${unread}`);
  // (a slot alone in its box: another library's content in it is told to be no value the library holds)
  const one = { component: 'One', props: { slot: swap('slot', 'sOne') }, anatomy: { root: { kind: 'container' }, sOne: L(0) } }, other = { id: 'p/q', kind: 'container', parent: 'p', foreign: 'Else/Thing' };
  const lone = all3(one, [other], {}, ['menu']);
  ok('passedSwaps: another library\'s content in a slot alone in its box is untold and said, never read as a glyph drawn inside it; an icon there is still read',
    lone === '[{},["slot"]]' && all3(one, [{ ...bell }], {}, ['bell']) === '[{"slot":"bell"},[]]' && all3(one, [top], {}) === '[{"slot":"Top"},[]]', lone);
  // (an icon's mark beside it stands in the box, not in that content: the slot's, whatever glyph the content draws first)
  const beside = all3(one, [other, { ...bell }], {}, ['menu', 'bell']), inside = all3(one, [other, { ...bell }], {}, ['menu']);
  ok('passedSwaps: an icon beside another library\'s box in a slot alone in its box is read; one drawn only inside that box never is', beside.startsWith('[{"slot":"bell"}') && inside === '[{},["slot"]]', `${beside} ${inside}`);
  // (a slot left empty whose own layer the page shows holds its place, whatever that layer is drawn as; it is told, so not said)
  const trio = { component: 'Trio', props: { head: swap('head', 'sHead'), body: swap('body', 'sBody'), foot: swap('foot', 'sFoot'), showBody: shows('Show body', 'sBody') }, anatomy: { root: { kind: 'container' }, sHead: L(0), sFoot: L(2) }, variants: [{ when: { showBody: true }, add: { sBody: L(1) } }] };
  const empty = all3(trio, [{ id: 'p/sHead', kind: 'container', parent: 'p' }, top, { ...top, id: 'p/y', slug: 'b' }], { 'Show body': false });
  ok('passedSwaps: an empty slot whose own layer the page shows is given nothing, and the content after it is its own slots\'', empty === '[{"body":"Top","foot":"Mid"},[]]', empty);
  // (a page that may draw an empty slot nowhere, a project's own: Head empty and Body filled reads as Head filled and Body
  // off, so which is untold; as many placed as there are slots is one way, and so is each on a page that draws them)
  const two = [top, { ...top, id: 'p/y', slug: 'b' }], hid = all3(trio, two, { 'Show body': false }, [], [], false);
  ok('passedSwaps: on a page that may draw an empty slot nowhere, content that may be either slot\'s is untold and said by each, one for every slot too where a boolean reads off; read where it reads on, and where empty slots are drawn',
    hid === '[{},["head","body","foot"]]' && all3(trio, [...two, { ...top, id: 'p/z' }], { 'Show body': false }, [], [], false) === hid && all3(trio, [...two, { ...top, id: 'p/z' }], { 'Show body': true }, [], [], false) === '[{"head":"Top","body":"Mid","foot":"Top"},[]]'
    && all3(trio, two, { 'Show body': false }) === '[{"head":"Top","foot":"Mid"},[]]', hid);
  // (every pair: a slot alone in its box or one of three sharing it, its boolean on, off or unread, and what stands there
  // fitting one way, more than one, or none. A hidden slot is given nothing, and a component added beside it is not its)
  const names = ['head', 'body', 'foot'], boxed = (ns) => ({ component: 'Boxed', props: { ...Object.fromEntries(ns.map((n) => [n, swap(n, `s${n}`)])), showHead: shows('Show head', 'shead') }, anatomy: { root: { kind: 'container' }, ...Object.fromEntries(ns.slice(1).map((n, i) => [`s${n}`, L(i + 1)])) }, variants: [{ when: { showHead: true }, add: { shead: L(0) } }] });
  const mid = { ...top, id: 'p/y', slug: 'b' }, more = { ...top, id: 'p/z' }, reads = { on: { 'Show head': true }, off: { 'Show head': false }, unread: {} };
  const table = {
    'alone on one': '[{"head":"Top"},[]]', 'alone on several': '[{},["head"]]', 'alone on none': '[{},[]]',
    'alone off one': '[{"head":"Top"},[]]', 'alone off several': '[{},["head"]]', 'alone off none': '[{},[]]',
    'alone unread one': '[{"head":"Top"},[]]', 'alone unread several': '[{},["head"]]', 'alone unread none': '[{},[]]',
    'shared on one': '[{"head":"Top","body":"Mid","foot":"Top"},[]]', 'shared on several': '[{},["head","body","foot"]]', 'shared on none': '[{},[]]',
    'shared off one': '[{"body":"Top","foot":"Mid"},[]]', 'shared off several': '[{},["head","body","foot"]]', 'shared off none': '[{},[]]',
    'shared unread one': '[{"body":"Top","foot":"Mid"},[]]', 'shared unread several': '[{},["head","body","foot"]]', 'shared unread none': '[{},[]]',
  };
  const page = (box, b, fits) => (fits === 'none' ? [] : box === 'alone' ? (fits === 'one' ? [top] : [top, mid]) : fits === 'several' ? [top] : b === 'on' ? [top, mid, more] : [top, mid]);
  const wrong = Object.entries(table).map(([k, want]) => { const [box, b, fits] = k.split(' '), got = all3(boxed(box === 'alone' ? ['head'] : names), page(box, b, fits), reads[b]); return got === want ? null : `${k}: ${got}`; }).filter(Boolean);
  ok('passedSwaps: a slot alone in its box or sharing it, its boolean on, off or unread: content is read where it fits one way, else untold and said, and a hidden slot takes none', !wrong.length, wrong.join('; '));
  // (the lone slot's column on a page made by hand, where it may be hidden and the component another's, added beside it)
  const byHand = ['on', 'off', 'unread'].map((b) => all3(boxed(['head']), [top], reads[b], [], [], false)).join(' ');
  ok('passedSwaps: on a page made by hand, the component beside a lone slot whose boolean reads off is untold, one unread is the slot\'s; on a generated one it is the slot\'s either way, whose boolean reads off because the content replaced its layer', byHand === '[{"head":"Top"},[]] [{},["head"]] [{"head":"Top"},[]]', byHand);
  // (every pair of a slot's state and the page's kind: what its boolean reads, what the page shows of its layer, whether
  // the component draws it at these props)
  const st = (w, shown, placed, gen) => slotState(boxed(['head']), 'shead', w === null ? {} : { 'Show head': w }, shown === null ? {} : { 'Show head': shown }, placed, gen);
  const pairs = [[true, true], [false, false], [false, 'gone'], [false, null], [null, null]].map(([w, sh]) => [st(w, sh, true, true), st(w, sh, true, false), st(w, sh, false, true), st(w, sh, false, false)].join(' ')).join('; ');
  ok('slotState: on, off, unread, untold or drawn elsewhere, for every reading of its boolean on a generated page and one made by hand; one no boolean shows is on only where empty slots are drawn',
    pairs === 'on on elsewhere elsewhere; off untold elsewhere elsewhere; unread untold elsewhere elsewhere; unread untold elsewhere elsewhere; unread unread elsewhere elsewhere'
    && slotState(boxed(names), 'sbody', {}, {}, true, true) === 'on' && slotState(boxed(names), 'sbody', {}, {}, true, false) === 'unread', pairs);
  // (2026-12-22, report 46386c18: on a page made by hand a component beside a slot drawn only at another size, and two
  // beside two slots whose booleans read off, were each read as the slot's, nothing said)
  const large = { component: 'Large', props: { size: { type: 'enum', values: ['s', 'l'], default: 's', figma: 'Size' }, head: swap('head', 'shead') }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { size: 'l' }, add: { shead: L(0) } }] };
  const twoOff = { component: 'Two', props: { head: swap('head', 'shead'), body: swap('body', 'sbody'), showHead: shows('Show head', 'shead'), showBody: shows('Show body', 'sbody') }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { showHead: true }, add: { shead: L(0) } }, { when: { showBody: true }, add: { sbody: L(1) } }] };
  const hand = [all3(large, [top], { Size: 's' }, [], [], false), all3(large, [top], { Size: 'l' }, [], [], false), all3(twoOff, [top, mid], { 'Show head': false, 'Show body': false }, [], [], false)].join(' ');
  ok('passedSwaps: on a page made by hand, a component beside a slot its props do not draw, and two beside two slots read off, are untold and said; at the slot\'s own size it is read', hand === '[{},["head"]] [{"head":"Top"},[]] [{},["head","body"]]', hand);
  // (a slot found hidden on a generated page is not drawn, so what stands there is the others'; one gone may be replaced)
  const seen = (sh) => all3(twoOff, [top], { 'Show head': false, 'Show body': false }, [], [], true, { 'Show head': sh, 'Show body': 'gone' }), hidden = `${seen(false)} ${seen('gone')}`;
  ok('passedSwaps: of two slots read off, the one whose layer is found hidden takes nothing and the other its content; both gone, which is untold', hidden === '[{"body":"Top"},[]] [{},["head","body"]]', hidden);
  // (of the slots sharing a box, the hidden one alone placed at these props: it takes no other's content either)
  const sole = { ...boxed(names), anatomy: { root: { kind: 'container' } }, variants: [{ when: { showHead: true }, add: { shead: L(0) } }, { when: { size: 'l' }, add: { sbody: L(1), sfoot: L(2) } }] };
  const solo = all3(sole, [top, mid], { 'Show head': false }), stood = all3(boxed(['head']), [{ id: 'p/shead', kind: 'instance', parent: 'p', slug: 'slot' }, top], { 'Show head': true });
  ok('passedSwaps: a hidden slot, the only one its box draws at these props, takes no content placed there; nor does one whose own layer stands there', solo === '[{},["head"]]' && stood === '[{},[]]', `${solo} ${stood}`);
}
{ // the swaps a placed instance is read at, of the glyphs it draws and the content passed: content in a slot whose layer
  // the page draws nowhere (its placeholder replaced) is that content, never a glyph drawn inside it; a swap whose layer is
  // drawn takes the glyph drawn there; content no glyph contends is taken as passed; one already read stands
  const fc = { component: 'Panel', props: { head: { type: 'instance', figma: '<Head>', swaps: ['sHead'] }, mark: { type: 'instance', figma: '<Mark>', swaps: ['mark'] } },
    anatomy: { root: { kind: 'container' }, sHead: { kind: 'instance', parent: 'root', component: 'Slot', order: 0 }, mark: { kind: 'instance', parent: 'root', component: 'Star', order: 1 } } };
  const got = (glyphs, layerGlyphs, passed, w = {}) => JSON.stringify(swapsRead(fc, w, { glyphs, layerGlyphs }, passed, (g) => g));
  ok('swapsRead: content passed where the page draws none of the swap\'s layers beats a glyph inside it; a glyph in a drawn layer beats content',
    got(['menu', 'bell'], [['mark', ['bell']]], { '<Head>': 'Top' }) === '{"w":{"<Mark>":"bell","<Head>":"Top"},"glyphOf":["<Mark>"]}'
    && got(['menu'], [['sHead', ['menu']], ['mark', []]], { '<Head>': 'Top' }) === '{"w":{"<Head>":"menu"},"glyphOf":["<Head>"]}'
    && got(['menu'], [], {}) === '{"w":{"<Head>":"menu","<Mark>":"menu"},"glyphOf":["<Head>","<Mark>"]}'
    && got([], [], { '<Head>': 'Top' }, { '<Head>': 'Said' }) === '{"w":{},"glyphOf":[]}', got(['menu', 'bell'], [['mark', ['bell']]], { '<Head>': 'Top' }));
}
{ // a placeholder swap given content (a picker's options slot holding a grid): read as the swap's value, by the passed
  // component's name; a placeholder left in place, or a drawing there, gives nothing
  const slot = { component: 'Slot', props: {}, anatomy: { root: { kind: 'container' } } }, grid = { component: 'Cal/Grid', props: {}, anatomy: { root: { kind: 'container' }, cell: { kind: 'text', parent: 'root' } } };
  const pick = { component: 'Pick', props: { opts: { type: 'instance', figma: 'slot {Options}', swaps: ['menu/slot'] } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { s: 'open' }, add: { menu: { kind: 'container', parent: 'root' }, 'menu/slot': { kind: 'instance', parent: 'menu', component: 'Slot' } } }] };
  const lib = { slot, grid }, byName = (nm) => Object.values(lib).find((y) => y.component === nm);
  const got = (raw) => passedSwaps(pick, 'pick', raw, (sl) => lib[sl], byName);
  ok('passedSwaps: a library component drawn in a placeholder swap\'s place is that swap\'s value; the placeholder itself is not',
    JSON.stringify(got([{ id: 'pick/menu/grid', kind: 'instance', parent: 'pick/menu', slug: 'grid' }])) === '{"slot {Options}":"Grid"}'
    && JSON.stringify(got([{ id: 'pick/menu/slot', kind: 'instance', parent: 'pick/menu', slug: 'slot' }])) === '{}' && JSON.stringify(got([])) === '{}');
  // a placeholder with props of its own (a slot with a Size), so no drawing, is read the same: the component passed in
  // its place is the swap's value (a popover item's slot given a definition item read as no swap at all)
  const sized = { ...slot, props: { size: { type: 'enum', values: ['default', 'small'], default: 'default', figma: 'Size' } } }, lib2 = { slot: sized, grid };
  const got2 = (raw) => JSON.stringify(passedSwaps(pick, 'pick', raw, (sl) => lib2[sl], (nm) => Object.values(lib2).find((y) => y.component === nm)));
  ok('passedSwaps: a component drawn in place of a placeholder that has props of its own is that swap\'s value',
    got2([{ id: 'pick/menu/grid', kind: 'instance', parent: 'pick/menu', slug: 'grid' }]) === '{"slot {Options}":"Grid"}'
    && got2([{ id: 'pick/menu/slot', kind: 'instance', parent: 'pick/menu', slug: 'slot' }]) === '{}', got2([{ id: 'pick/menu/grid', kind: 'instance', parent: 'pick/menu', slug: 'grid' }])); }
{ // a drawing swapped for another drawing (a list item's divider, full-width by default, given the middle-inset one): the
  // drawing passed is the swap's value, as any component is, by the name Figma gives it (the contract's figma.name, a
  // group's path below the page's: Lines/Inset), else its last name; the default drawing left in place gives nothing
  const full = { component: 'Dividers/Full', props: {}, anatomy: { root: { kind: 'container' }, line: { kind: 'graphic', parent: 'root' } } }, inset = { ...full, component: 'Dividers/Lines/Inset', figma: { name: 'Lines/Inset' } }, bare = { ...full, component: 'Dividers/Bare' };
  const item = { component: 'Item', props: { show: { type: 'boolean', default: false, shows: ['div'] }, swap: { type: 'instance', figma: 'Swap divider', swaps: ['div'] } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { show: true }, add: { div: { kind: 'instance', parent: 'root', component: 'Dividers/Full' } } }] };
  const lib = { full, inset, bare }, byName = (nm) => Object.values(lib).find((y) => y.component === nm);
  const got = (raw) => JSON.stringify(passedSwaps(item, 'item', raw, (sl) => lib[sl], byName));
  ok('passedSwaps: a drawing given in a drawing\'s swap is that swap\'s value; the default drawing is not',
    got([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'inset' }]) === '{"Swap divider":"Lines/Inset"}'
    && got([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'bare' }]) === '{"Swap divider":"Bare"}'
    && got([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'full' }]) === '{}', got([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'inset' }]));
  // (S2 I9 review) a drawing is the swap's value only as the swapped layer itself (its own id), never a sibling drawing
  // in the swap's box, which may be drawn where the swap's layer is hidden; and the default is the drawing the layer
  // places at the instance's props (`w`), a variant's own, not only the base's
  const dense = { ...item, props: { ...item.props, show: { ...item.props.show, figma: 'Show divider' }, dense: { type: 'boolean', default: false, figma: 'Dense' } }, variants: [...item.variants, { when: { dense: true }, set: { 'div.component': 'Dividers/Bare' } }] };
  const at = (raw, w) => JSON.stringify(passedSwaps(dense, 'item', raw, (sl) => lib[sl], byName, w));
  ok('passedSwaps: a sibling drawing in the swap\'s box is not its value; the default is the layer\'s at the instance\'s props',
    got([{ id: 'item/other', kind: 'instance', parent: 'item', slug: 'inset' }]) === '{}'
    && at([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'bare' }], { 'Show divider': true, Dense: true }) === '{}'
    && at([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'bare' }], { 'Show divider': true, Dense: false }) === '{"Swap divider":"Bare"}'
    && at([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'full' }], { 'Show divider': true, Dense: true }) === '{"Swap divider":"Full"}', at([{ id: 'item/div', kind: 'instance', parent: 'item', slug: 'bare' }], { 'Show divider': true, Dense: true })); }
{ // a swap whose box also holds the component's own parts (an app bar's thumbnail beside its title text): the title is
  // the component's own, never the swap's value; the swap left in place gives nothing
  const thumb = { component: 'Thumb', props: {}, anatomy: { root: { kind: 'container' } } }, title = { component: 'Text Large', props: {}, anatomy: { root: { kind: 'container' }, t: { kind: 'text', parent: 'root' } } };
  const bar = { component: 'Bar', props: { image: { type: 'instance', figma: 'Image', swaps: ['content/thumb'] } },
    anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/thumb': { kind: 'instance', parent: 'content', component: 'Thumb', swappedBy: 'image' }, 'content/title': { kind: 'instance', parent: 'content', component: 'Text Large' } }, variants: [] };
  const lib = { thumb, title }, byName = (nm) => Object.values(lib).find((y) => y.component === nm);
  ok('passedSwaps: the component\'s own part beside a swap is never read as the swap\'s value',
    JSON.stringify(passedSwaps(bar, 'bar', [{ id: 'bar/content/thumb', kind: 'instance', parent: 'bar/content', slug: 'thumb' }, { id: 'bar/content/title', kind: 'instance', parent: 'bar/content', slug: 'title' }], (sl) => lib[sl], byName)) === '{}');
  // a holder that does pass the same component as the bar's own part into the swap (Text Large into Image): read, since it
  // stands in the swap's place, not the own part's
  ok('passedSwaps: the same component as an own part, passed into the swap, is the swap\'s value',
    JSON.stringify(passedSwaps(bar, 'bar', [{ id: 'bar/content/textLarge', kind: 'instance', parent: 'bar/content', slug: 'title' }, { id: 'bar/content/title', kind: 'instance', parent: 'bar/content', slug: 'title' }], (sl) => lib[sl], byName)) === '{"Image":"Text Large"}'); }
{ // a drawing swapped for another drawing, walked under the name Figma gives a swapped layer, the component swapped in
  // (an icon's iconIcon, by default Image, given Search, walked as its search): the swap's value where the design says
  // that prop swaps the layer read there (`swapped`, swapLayerOf by withKeys); a drawing beside it the design does not
  // say so of is none
  const image = { component: 'Image', props: {}, anatomy: { root: { kind: 'container' }, g: { kind: 'graphic', parent: 'root' } } }, search = { ...image, component: 'Search (remote 837dd0)', figma: { name: 'Search' } };
  const icon = { component: 'Icon', props: { icon: { type: 'instance', figma: '<icon>', swaps: ['iconIcon'] } }, anatomy: { root: { kind: 'container' }, iconIcon: { kind: 'instance', parent: 'root', component: 'Image' } }, variants: [] };
  const lib = { image, search }, byName = (nm) => Object.values(lib).find((y) => y.component === nm);
  const got = (raw, swapped) => JSON.stringify(passedSwaps(icon, 'ic', raw, (sl) => lib[sl], byName, {}, swapped));
  const read = [{ id: 'ic/search', kind: 'instance', parent: 'ic', slug: 'search' }];
  ok('passedSwaps: a drawing in a swapped layer Figma names after the component swapped in is the swap\'s value, where the design says that prop swaps it',
    got(read, (k, f) => k === 'ic/search' && f === '<icon>') === '{"<icon>":"Search"}' && got(read) === '{}' && got(read, (k, f) => k === 'ic/search' && f === '<other>') === '{}'
    && got([{ id: 'ic/image', kind: 'instance', parent: 'ic', slug: 'image' }], () => true) === '{}', got(read, (k, f) => k === 'ic/search' && f === '<icon>')); }
{ // which layer a placed component's prop swaps, by the design's withKeys at the placement (Figma names a swapped layer
  // after the component swapped in): that prop's key, by one entry of its bare name (any case), on the one layer of that
  // key directly under the swap's parent, at some combination of fc's placement (the base, a variant's add or set), and
  // at none given to another prop; else no
  const icon = { component: 'Icon', props: { icon: { type: 'instance', figma: '<icon>', swaps: ['iconIcon'] }, badge: { type: 'instance', figma: '<badge>', swaps: ['badge'] } }, anatomy: { root: { kind: 'container' }, iconIcon: { kind: 'instance', parent: 'root', component: 'Image' } }, variants: [] };
  const design = (withKeys, component = 'Icon', more = {}, variants = []) => ({ component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, ic: { kind: 'instance', parent: 'root', component, ...(withKeys && { withKeys }) },
    'ic/search': { kind: 'instance', parent: 'ic', component: 'Search', key: 'ks' }, other: { kind: 'instance', parent: 'root', component: 'Search', key: 'kq' }, ...more }, variants });
  const real = design({ '<icon>#1:2': 'ks' }), at = (d, k = 'ic/search', prop = '<icon>', under = 'ic') => swapLayerOf(d, 'ic', k, icon, prop, under);
  ok('swapLayerOf: the layer the design\'s withKeys give that prop\'s key, inside that component\'s placement; else no',
    at(real) && at(design({ '<ICON>#1:2': 'ks' })) && !at(real, 'ic/search', '<badge>') && !at(design(null)) && !at(real, 'ic/search', '<unknown>')
    && !at(design({ '<icon>': 'ks', '<badge>': 'ks' })) && !at(design({ '<icon>': 'ks' }, 'Other')) && !at(design({ '<icon>': 'kq' }), 'other', '<icon>', 'root'));
  ok('…two entries of one bare name, two layers of that key under the parent, a layer deeper than the parent, or one not an instance or keyless: no',
    !at(design({ '<icon>#1:2': 'ks', '<icon>#5:6': 'ks' })) && !at(design({ '<icon>': 'ks' }, 'Icon', { 'ic/search2': { kind: 'instance', parent: 'ic', component: 'Search', key: 'ks' } }))
    && !at(design({ '<icon>': 'ks' }, 'Icon', { 'ic/x': { kind: 'container', parent: 'ic' }, 'ic/x/deep': { kind: 'instance', parent: 'ic/x', key: 'ks' } }), 'ic/x/deep')
    && !at(design({ '<icon>': 'ks' }, 'Icon', { 'ic/g': { kind: 'graphic', parent: 'ic', key: 'kg' } }), 'ic/g') && !at(design({ '<icon>': 'ks' }, 'Icon', { 'ic/n': { kind: 'instance', parent: 'ic' } }), 'ic/n'));
  // (a variant's own placement: its withKeys set, its component set, its own key of the layer; and one variant giving the
  // key to another prop makes it no prop's)
  const vSet = design(null, 'Icon', {}, [{ when: { s: 'on' }, set: { 'ic.withKeys': { '<icon>': 'kv' }, 'ic/search.key': 'kv' } }]);
  const vAdd = { ...design(null), anatomy: { root: { kind: 'container' } }, variants: [{ when: { s: 'on' }, add: { ic: { kind: 'instance', parent: 'root', component: 'Icon', withKeys: { '<icon>': 'ks' } }, 'ic/search': { kind: 'instance', parent: 'ic', key: 'ks' } } }] };
  ok('…a variant\'s placement says it as the base\'s does: its sets over its adds over the base; one variant giving that key to another prop, or setting another component, no',
    at(vSet) && at(vAdd) && !at(design({ '<icon>': 'ks' }, 'Icon', {}, [{ when: { s: 'on' }, set: { 'ic.withKeys': { '<badge>': 'ks' } } }]))
    && !at(design(null, 'Icon', {}, [{ when: { s: 'on' }, set: { 'ic.withKeys': { '<icon>': 'ks' }, 'ic.component': 'Other' } }])));
  // and through passedSwaps, the read drawing there is that prop's value, by what the code drew; a drawing the design
  // does not place there (the code drew close where the design swaps in search) reads none, as Figma's name for it is
  // unknown here: no value, never a guess
  const image = { component: 'Image', props: {}, anatomy: { root: { kind: 'container' }, g: { kind: 'graphic', parent: 'root' } } }, search = { ...image, component: 'Search (remote ks)', figma: { name: 'Search' } }, close = { ...image, component: 'Close', figma: { name: 'Close' } };
  const lib = { image, search, close }, byName = (nm) => Object.values(lib).find((y) => y.component === nm), sw = (d) => (k, f, under) => swapLayerOf(d, 'ic', k, icon, f, under);
  const read = [{ id: 'ic/search', kind: 'instance', parent: 'ic', slug: 'search' }], got = (d, r = read, f = icon) => JSON.stringify(passedSwaps(f, 'ic', r, (sl) => lib[sl], byName, {}, sw(d)));
  const withBadge = { ...icon, anatomy: { ...icon.anatomy, search: { kind: 'instance', parent: 'root', component: 'Search (remote ks)' } } };
  ok('passedSwaps with swapLayerOf: the drawing the code draws in the layer the design says <icon> swaps is its value; no withKeys, another drawing, or the component\'s own part there, none',
    got(real) === '{"<icon>":"Search"}' && got(design(null)) === '{}' && got(real, [{ id: 'ic/close', kind: 'instance', parent: 'ic', slug: 'close' }]) === '{}' && got(real, read, withBadge) === '{}'); }
{ // a part placed absolutely inside a placed component, added at one prop and moved at another (a picker's menu, open at
  // focus, lower at compact): the move is kept, judged by the part as the variant where it is drawn adds it, never by
  // another variant's add of it (one the design rules out, which draws it in flow)
  const code = { contract: 1, component: 'P', props: { state: { type: 'enum', values: ['rest', 'focus', 'hover'], default: 'rest' }, size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, off: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' } },
    variants: [{ when: { state: 'focus' }, add: { 'pick/menu': { kind: 'container', parent: 'pick', position: 'absolute', absolute: { x: 0, y: 48 } } } },
      { when: { state: 'focus', size: 'sm' }, set: { 'pick/menu.absolute': { x: 0, y: 40 } } },
      { when: { state: 'hover', off: true }, add: { 'pick/menu': { kind: 'container', parent: 'pick' } } }] };
  const v = asFigma(code).contract.variants.find((x) => x.when.state === 'focus' && x.when.size === 'sm');
  ok('asFigma: a move of a part placed absolutely inside a placed component is kept, judged by the add in force there', JSON.stringify((v.set || {})['pick/menu.absolute']) === '{"x":0,"y":40}', JSON.stringify(v)); }
{ // two layers of the design on one element (a picker's chevron at rest, its clear icon where a value is held): the one
  // the design draws at the combination read takes the element, whatever order the mapping lists them in
  const named = [['a', 'root', null], ['b > i', 'select/field/down', null], ['b > i', 'select/field/clear', null], ['b', 'select/field', null]];
  ok('namedAt: of two layers on one element, the one drawn here takes it, the other left out; shallower ones first; neither drawn, both kept',
    namedAt(named, { 'select/field/clear': {} }).map((x) => x[1]).join() === 'root,select/field,select/field/clear'
    && namedAt(named, { 'select/field/down': {} }).map((x) => x[1]).join() === 'root,select/field,select/field/down'
    && namedAt(named, {}).map((x) => x[1]).join() === 'root,select/field,select/field/down,select/field/clear'); }
{ // and named by what the element draws: a wrong stand-in (the chevron drawn where the clear icon is due) reads as the
  // layer it is, so it differs, never as the layer the design wants there
  const design = { anatomy: { root: { kind: 'container' }, 'f/down': { kind: 'instance', parent: 'root', component: 'Mark', with: { '<icon>': 'Chevron down' } } },
    variants: [{ when: { s: 'rest' }, remove: ['f/down'], add: { 'f/clear': { kind: 'instance', parent: 'root', component: 'Mark', with: { '<icon>': 'Cross circle' } } } }] };
  const named = [['a', 'root', null], ['b', 'f/down', null], ['b', 'f/clear', null]], names = (id) => layerNamesOf(design, id);
  ok('namedAt: a shared element is named by the glyph it draws, drawn here or not; with no glyph that fits, by what is drawn here',
    namedAt(named, { 'f/clear': {} }, { b: 'Chevron down' }, names).map((x) => x[1]).join() === 'root,f/down'
    && namedAt(named, { 'f/clear': {} }, { b: 'Cross circle' }, names).map((x) => x[1]).join() === 'root,f/clear'
    && namedAt(named, { 'f/clear': {} }, { b: 'Star' }, names).map((x) => x[1]).join() === 'root,f/clear'
    && layerNamesOf(design, 'f/down').includes('Chevron down')); }
{ // and a place another variant in force sets (placed absolutely at sm), and, where no add holds, only adds that may hold
  // with the variant: never one it rules out (a menu drawn in flow at disabled hover)
  const base = { contract: 1, component: 'P', props: { state: { type: 'enum', values: ['rest', 'focus', 'hover'], default: 'rest' }, size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, off: { type: 'boolean', default: false } } };
  const setBy = { ...base, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' }, 'pick/menu': { kind: 'container', parent: 'pick' } },
    variants: [{ when: { size: 'sm' }, set: { 'pick/menu.position': 'absolute' } }, { when: { size: 'sm', state: 'focus' }, set: { 'pick/menu.absolute': { x: 0, y: 40 } } }] };
  const maybe = { ...base, anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' } },
    variants: [{ when: { state: 'focus', size: 'sm' }, add: { 'pick/menu': { kind: 'container', parent: 'pick', position: 'absolute', absolute: { x: 0, y: 40 } } } },
      { when: { state: 'focus' }, set: { 'pick/menu.absolute': { x: 0, y: 48 } } },
      { when: { state: 'hover', off: true }, add: { 'pick/menu': { kind: 'container', parent: 'pick' } } }] };
  const at = (c, w) => (asFigma(c).contract.variants.find((x) => JSON.stringify(x.when) === JSON.stringify(w)).set || {})['pick/menu.absolute'];
  ok('asFigma: a place set by another variant in force counts, and where no add holds only adds that may hold with it do',
    JSON.stringify(at(setBy, { size: 'sm', state: 'focus' })) === '{"x":0,"y":40}' && JSON.stringify(at(maybe, { state: 'focus' })) === '{"x":0,"y":48}'); }
{ // the places of the variants in force taken by specificity, not by the list's order: the pair (placed absolutely at
  // compact focus) over the single prop (back in flow at compact), though listed first
  const code = { contract: 1, component: 'P', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest' }, size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, off: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container' }, pick: { kind: 'instance', parent: 'root', component: 'Pick' }, 'pick/menu': { kind: 'container', parent: 'pick' } },
    variants: [{ when: { state: 'focus', size: 'sm' }, set: { 'pick/menu.position': 'absolute' } }, { when: { size: 'sm' }, set: { 'pick/menu.position': null } },
      { when: { state: 'focus', size: 'sm', off: true }, set: { 'pick/menu.absolute': { x: 0, y: 40 } } }] };
  const v = asFigma(code).contract.variants.find((x) => x.when.off === true);
  ok('asFigma: the places of the variants in force are taken by specificity, the pair over the single prop', JSON.stringify((v.set || {})['pick/menu.absolute']) === '{"x":0,"y":40}'); }
{ // a glyph that is the component's own name fits every layer of it: those drawn here take it
  const design = { anatomy: { root: { kind: 'container' }, 'f/down': { kind: 'instance', parent: 'root', component: 'Mark' } },
    variants: [{ when: { s: 'rest' }, add: { 'f/clear': { kind: 'instance', parent: 'root', component: 'Mark' } } }] };
  const named = [['a', 'root', null], ['b', 'f/down', null], ['b', 'f/clear', null]];
  ok('namedAt: of several layers a glyph fits, those drawn here', namedAt(named, { 'f/clear': {} }, { b: 'Mark' }, (id) => layerNamesOf(design, id)).map((x) => x[1]).join() === 'root,f/clear'); }
{ // (and roundTrip, given such a reading against a design whose axis is `state`, raises no props row; review)
  const { roundTrip } = await import('./to-figma.mjs');
  const design = { contract: 1, component: 'L', props: { state: { type: 'enum', values: ['default', 'hover'], default: 'default', role: 'interaction', pointer: ['hover'], figma: 'state' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  // (unnamed, the house's mapping named it State, as it did before; axisNames leaves a named one alone)
  const reading = (named) => ({ ...design, props: { state: named ? stateProp(['hover'], [], design) : { ...stateProp(['hover'], [], null), figma: 'State' } } });
  const props = (r) => roundTrip(design, r, { layoutUnit: true, pointerFrom: design }).rows.filter((x) => x.at === 'props').length;
  ok('a reading whose state prop takes the design\'s axis name raises no props row; one named the house\'s way would', props(reading(true)) === 0 && props(reading(false)) === 1); }
{ // a placed component the design passes a pointer state of its own at this combination (an icon given State Focus by
  // the instance a focus adds, one the anatomy draws hovered of its own at hover): forced there too, by its own sheet's
  // pseudo-class; where a later variant gives it its rest (focus and on: State Default), at rest, or a prop that is no
  // pointer state, it is not
  const { forwardedAt } = await import('./from-code.mjs');
  const state = (pointer) => ({ type: 'enum', values: ['default', 'hover', 'focus'], default: 'default', figmaValues: ['Default', 'Hover', 'Focus'], role: 'interaction', pointer, figma: 'State' });
  const icon = { component: 'Icon', props: { state: state(['hover', 'focus']) }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const plain = { component: 'Plain', props: { on: { type: 'boolean', default: false, figma: 'on' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const c = { component: 'Pick', props: { state: state(['hover', 'focus']), on: { type: 'boolean', default: false, axis: true, figma: 'on' } },
    anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', component: 'Icon', with: { State: 'Hover' } }, p: { kind: 'instance', parent: 'root', component: 'Plain', with: { on: 'true' } } },
    variants: [{ when: { state: 'focus' }, add: { b: { kind: 'instance', parent: 'root', component: 'Icon', with: { State: 'Focus' } } }, remove: ['a'] },
      { when: { state: 'hover' }, set: { 'p.with': { on: 'false' } } }, { when: { state: 'focus', on: true }, set: { 'b.with': { State: 'Default' } } }] };
  const mains = { Icon: icon, Plain: plain }, PS = { hover: ':hover', focus: ':focus-visible' };
  const f = (w) => JSON.stringify(forwardedAt(c, w, (name) => mains[name], (m, v) => PS[v]));
  ok('a placed component given a pointer state of its own at this combination is forced there by its own pseudo-class, nowhere else', f({ state: 'focus' }) === '[{"id":"b","pseudo":"focus-visible"}]'
    && f({ state: 'focus', on: true }) === '[]' && f({ state: 'hover' }) === '[{"id":"a","pseudo":"hover"}]' && f({ state: 'default' }) === '[]', f({ state: 'focus' }) + f({ state: 'focus', on: true }) + f({ state: 'hover' })); }
// a placed instance a variant swaps for a component the library does not hold, marked there by to-markup, read back as that
// swap: the variant's component and key, no graphic fields, its colour as read (eval names it where the design gives
// none); a mark naming another glyph than the design's swap stays the code's graphic
{ const design = { anatomy: { s: { kind: 'instance', component: 'Status' } }, variants: [{ when: { status: 'error' }, set: { 's.component': 'Status/Error', 's.key': 'k-err', 's.with': null } }] };
  const read = (asset) => ({ anatomy: { s: { kind: 'instance', component: 'Status' } }, variants: [{ when: { status: 'error' }, set: { 's.kind': 'graphic', 's.component': null, 's.with': null, 's.key': null, 's.asset': asset, 's.background': 'rgba(0, 0, 0, 1)' } }] });
  const a = swappedMark(read('Status/Error'), design).variants[0].set, b = swappedMark(read('Other'), design).variants[0].set;
  ok('a variant\'s mark of a component the library does not hold reads back as that variant\'s swap; another glyph stays the code\'s',
    JSON.stringify(a) === JSON.stringify({ 's.component': 'Status/Error', 's.with': null, 's.key': 'k-err', 's.background': 'rgba(0, 0, 0, 1)' }) && b['s.kind'] === 'graphic' && b['s.asset'] === 'Other', JSON.stringify(a)); }
// (2026-11-27) and a mark naming the very icon the base reads there (a read-only field's chevron, drawn whole where that
// variant detaches the component that draws it open) is that instance still: no swap, its colour as read
{ const read = { anatomy: { c: { kind: 'instance', component: 'Chevron--down', key: 'k1' }, 'c/v': { kind: 'graphic', parent: 'c' } }, variants: [{ when: { ro: true }, set: { 'c.kind': 'graphic', 'c.asset': 'Chevron--down', 'c.key': null, 'c.background': 'I/disabled' } }] };
  const s = swappedMark(read, { anatomy: { c: { kind: 'instance', component: 'Chevron--down' } }, variants: [] }).variants[0].set;
  ok('a variant\'s mark of the icon the base reads there is that instance still, its colour as read', JSON.stringify(s) === JSON.stringify({ 'c.background': 'I/disabled' }), JSON.stringify(s));
  // (review: by its whole name: a glyph of that last name in another set is another icon)
  const other = { anatomy: { c: { kind: 'instance', component: 'Arrows/Chevron--down' } }, variants: [{ when: { ro: true }, set: { 'c.kind': 'graphic', 'c.asset': 'Chevron--down', 'c.key': null } }] };
  const o = swappedMark(other, { anatomy: { c: { kind: 'instance', component: 'Arrows/Chevron--down' } }, variants: [] }).variants[0].set;
  ok('…by its whole name: one of that last name in another set stays the code\'s graphic', o['c.kind'] === 'graphic' && o['c.asset'] === 'Chevron--down', JSON.stringify(o)); }
// children that say by z-index the first paints on top (to-code's firstOnTop over an overlapping group) read as first on
// top, a child placed absolutely among them too; the last on top, or one with no z-index, does not
{ const { stackedFirst } = await import('./rules.mjs');
  const k = (z, extra = {}) => ({ stack: { z, ...extra } });
  const rev = [k(3), k(2), k(1)], fwd = [k(1), k(2), k(3)];
  // covers from-code: reverse-z-index
  ok('children whose z-index paints the first on top read as first on top, one placed absolutely among them too; the last on top, or a child with none, not',
    stackedFirst(rev) && !stackedFirst(fwd) && !stackedFirst([k(3), { stack: {} }, k(1)]) && stackedFirst([k(3), k(2, { out: true }), k(1)]) && stackedFirst([k(3), k(1, { out: true }), k(2)]) && stackedFirst([k(3), k(1, { out: true })]) === null && stackedFirst([k(3), k(2, { out: true }), k(1, { out: true })]) === null && !stackedFirst([k(1), k(3, { out: true })]) && !stackedFirst([k(1)]));
  // (where each child says its place in the design by order, as to-code writes it in a restacked box, that is the
  // reference, a part out of the flow written out of the design's order among them too)
  const o = (z, cssOrder, extra = {}) => ({ cssOrder, stack: { z, ...extra } });
  ok('children that say their design place by order are judged against it, not the markup\'s order',
    stackedFirst([o(2, 2), o(1, 3, { out: true }), o(3, 1, { out: true })]) && !stackedFirst([o(2, 2), o(3, 3, { out: true }), o(1, 1, { out: true })])); }
// a first-on-top box's children numbered the reverse of their paint, a part placed absolutely last though written first
// (a field's background under its text, inside a placed component whose box's layout is not read); else as painted
{ const { childOrder } = await import('./rules.mjs');
  const bg = { id: 'bg', stack: { out: true, z: 1 } }, text = { id: 'text', stack: { z: 3 } }, icons = { id: 'icons', stack: { z: 2 } };
  const ids = (r) => r.ranked.map((e) => e.id).join();
  // covers from-code: children-order reverse-z-index
  ok('a first-on-top box\'s children are numbered the reverse of their paint, its absolute part among them; else as painted',
    ids(childOrder([text, bg, icons])) === 'text,icons,bg' && childOrder([text, bg, icons]).first
    && ids(childOrder([{ id: 'a' }, { id: 'b', stack: { out: true } }])) === 'a,b' && !childOrder([{ id: 'a' }, { id: 'b' }]).first);
  // (two at the same z-index paint the later on top, so the later is the first of the two)
  const z = (id, v) => ({ id, stack: { z: v } });
  ok('children at the same z-index are numbered as they paint, the later one on top', ids(childOrder([z('a', 2), z('b', 1), z('c', 1)], undefined, () => true)) === 'a,c,b');
  // (later as laid out: by CSS order before the markup's)
  ok('children at the same z-index are numbered by their laid-out order, CSS order first', ids(childOrder([z('a', 2), { ...z('b', 1), cssOrder: 3 }, { ...z('c', 1), cssOrder: 2 }], undefined, () => true)) === 'a,b,c');
  // (one child in the flow and no CSS order: which way the z-index counts is not known, read as painted)
  const u = childOrder([z('a', 2), { id: 'b', stack: { z: 1, out: true } }]);
  ok('a box whose order the code does not say reads as painted, its first-on-top unknown', u.first === null && ids(u) === 'b,a', JSON.stringify(u)); }
// a design prop the engine's rule joined to no arg, where the toolkit's markup renamed it off an HTML attribute's name,
// joins that arg: a flag's title (titleOption) keeps the design's name, never read back as Title beside it
{ const design = { title: { type: 'string' }, size: { type: 'string' }, label: { type: 'string' }, hidden: { type: 'string' } };
  const p = renamedJoins({ title: { fixed: undefined, missing: true }, size: { fixed: 'm', missing: true }, label: 'label', hidden: { missing: true } },
    { titleOption: { control: 'text' }, sizeOption: { control: 'text' }, label: {}, hiddenOption: { control: 'boolean', default: false } }, design,
    [{ key: 'title', name: 'titleOption', renamed: 'title' }, { key: 'size', name: 'size' }, { key: 'hidden', name: 'hiddenOption', renamed: 'hidden' }]);
  ok('a design prop renamed off an HTML attribute in the markup joins the arg the writer says it is, of its own kind; an arg only spelt as a rename would be, or one of another kind, does not',
    p.title.code === 'titleOption' && !p.title.missing && p.size.missing === true && p.label === 'label' && p.hidden.missing === true, JSON.stringify(p)); }
// the names a reading joins by are the writer's: under the project's own language, and by the rename its module records
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { recordSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs'), { HOUSE } = await import('./to-code.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'markup-names-'));
  const c = recordSettings({ component: 'Go', folder: 'go', props: { page: twoOptions('Page'), type: twoOptions('Type') }, anatomy: { root: { kind: 'container' } }, variants: [] }, HOUSE);
  const names = (framework) => markupNames({ framework, components: dir, library: () => ({ Go: c }), settingsOf: always(HOUSE) })('go', c);
  const args = { pageOption: { options: ['a', 'b'] }, typeOption: { options: ['a', 'b'] } };
  const joined = (n) => Object.fromEntries(Object.entries(renamedJoins({ page: { missing: true }, type: { missing: true } }, args, c.props, n.props, n.recorded)).map(([k, x]) => [k, x.code || null]));
  try {
    ok('a Kirby snippet\'s pageOption joins Page: the names are read in the project\'s own language', joined(names('kirby')).page === 'pageOption' && joined(names('react')).page === null, JSON.stringify(joined(names('kirby'))));
    ok('with nothing recorded, a <div>\'s Type was renamed by no one', joined(names('web-components')).type === null);
    fs.mkdirSync(path.join(dir, 'go')); fs.writeFileSync(path.join(dir, 'go', 'go.js'), 'export const figma = {"component":"Go","renamed":{"typeOption":"type"}};\n');
    const n = names('web-components'), axes = attrsByArg({ Type: { A: {}, B: { typeOption: 'b' } } }, n.props, n.recorded);
    ok('a typeOption an older version wrote where today\'s writes type joins Type, by what its module records', joined(n).type === 'typeOption', JSON.stringify(joined(n)));
    ok('and a placed one\'s is read by the attribute its host carries it as', JSON.stringify(axes) === '{"Type":{"A":{},"B":{"type":"b"}}}', JSON.stringify(axes));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); } }
// 2026-11-27: a mark (data-icon, a component the library does not hold) keeps its layout as read, the room about its glyph
// to-code writes on it, so a frame's padding goes round
ok('a mark keeps its layout and its corners, stroke and clipping as read', ['layout', 'radius', 'border', 'overflow'].every((k) => (MARK_FIELDS || []).includes(k)));
// (S2, 2026-12-20: a mark with no layout keeps its own padding as read, the walk's `padding` beside `layout`, as css.mjs
// writes a frame's with no auto layout and a holder sets it on a placed drawing through its hook: a remove button's cross,
// its start and end space/025, was read with none in every state; ownPaddingRead then names each side by its token)
// (in a page: a data-icon mark, no flex about it, padded by its holder's hook; the walk's mark step, boxStyling's layout
// and padding by its own halves (flowOf, paddingOf), kept by MARK_FIELDS, then ownPaddingRead on what it kept)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { authoredSide, authoredSideVars } = await import('../parity/external.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a padded mark in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await tab.send('DOM.enable'); await tab.send('CSS.enable');
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>:root { --space-025: 2px } .ds-tag__remove { --ds-cross-pad: var(--space-025) } .ds-tag__cross { display: inline-block; inline-size: 16px; block-size: 16px; padding-inline: var(--ds-cross-pad, 0) }</style><button class="ds-tag__remove"><span class="ds-tag__cross" data-icon="Cross" aria-hidden="true"></span></button>' });
      const e = await call(tab, ([flowSrc, padSrc, marks]) => {
        const flowOf = new Function(`return ${flowSrc}`)(), paddingOf = new Function(`return ${padSrc}`)(), px = (v) => +parseFloat(v).toFixed(2);
        const s = getComputedStyle(document.querySelector('[data-icon]')), own = {}, e = {};
        if (/flex/.test(s.display)) own.layout = flowOf(s, px);
        const pad = paddingOf(s, px);
        if (Object.values(pad).some(Boolean)) { if (own.layout) own.layout.padding = pad; else own.padding = pad; }
        for (const k of marks) if (own[k] !== undefined) e[k] = own[k];
        return e;
      }, [flowOf.toString(), paddingOf.toString(), MARK_FIELDS]);
      const q = '[data-icon]';
      const pad = e.padding && !e.layout ? await ownPaddingRead(e.padding, false, (p) => authoredSide(tab, q, p, false), async (v, p) => ((await authoredSideVars(tab, q, p, false)).includes('--space-025') ? 'space/025' : v)) : null;
      ok('a mark with no layout, padded by its holder\'s hook, keeps its padding through the walk and reads its start and end by their token',
        JSON.stringify(pad) === JSON.stringify({ end: 'space/025', start: 'space/025' }), JSON.stringify({ e, pad }));
    } finally { await browser.close(); }
  }
}
// (and in a page: to-code's sheet for a mark padded about its glyph, read off its computed style by the reader's own halves
// (flowOf, paddingOf): its layout as the design says it, its box the design's frame, 16 glyph and 4 room each side, and
// the glyph painted on it kept to its content box)
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { toCss } = await import('./to-code.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a mark in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const c = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Glyph', key: 'dd44', layout: { direction: 'row', gap: 0, align: 'center', crossAlign: 'center', padding: { top: 4, end: 4, bottom: 4, start: 4 } } }, 'icon/glyph': { kind: 'instance', parent: 'icon', component: 'Warn', width: 16, height: 16 } }, variants: [] };
    const sheet = toCss(c, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: () => null });
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>${sheet}</style><div class="ds-bar"><span class="ds-bar__icon" data-icon="Warn" aria-hidden="true"></span></div>` });
      const got = await call(tab, ([flowSrc, padSrc]) => {
        const flowOf = new Function(`return ${flowSrc}`)(), paddingOf = new Function(`return ${padSrc}`)(), px = (v) => +parseFloat(v).toFixed(2);
        const n = document.querySelector('[data-icon]'), s = getComputedStyle(n), r = n.getBoundingClientRect();
        return { flex: /flex/.test(s.display), flow: flowOf(s, px), pad: paddingOf(s, px), w: r.width, h: r.height, mask: s.maskOrigin || s.webkitMaskOrigin, bg: s.backgroundOrigin };
      }, [flowOf.toString(), paddingOf.toString()]);
      // covers from-code: layout-direction padding
      ok('a mark padded about its glyph reads back its layout from its computed style, is as big as the design\'s frame, and keeps its glyph to its content box',
        got.flex && got.flow.direction === 'row' && Object.values(got.pad).every((v) => v === 4) && got.w === 24 && got.h === 24 && got.mask === 'content-box' && got.bg === 'content-box', JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
{ // (2026-12-11, S2 F24: a swap's default drawn open is styled as the mark it stands for, its glyph's room a minimum over
  // its content box, so that minimum is room, never the frame's own min size)
  const { keepsRoom } = await import('./from-code.mjs');
  ok('a mark, and another library\'s instance drawn open, may keep room about its glyph; a plain box never',
    keepsRoom({ id: 'a' }, new Set(['a'])) && keepsRoom({ id: 'b', foreign: 'Icon' }, new Set()) && !keepsRoom({ id: 'c' }, new Set()));
}
{ // another library's instance the markup drew open (data-component, data-with), read back as the instance it is: its
  // component and props on the element and in each variant's set and add of them (2026-11-27)
  const read = { anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root', foreign: 'Status', foreignKey: 'k1', foreignWith: { Size: 'small' }, layout: { direction: 'row' } }, 'icon/glyph': { kind: 'container', parent: 'icon' }, box: { kind: 'container', parent: 'root' } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.foreignWith': { Size: 'large' }, 'icon.foreign': 'Status/Error', 'icon.foreignKey': 'k2' } }, { when: { tone: 'none' }, set: { 'icon.foreignWith': null } }, { when: { big: true }, add: { extra: { kind: 'container', parent: 'root', foreign: 'Badge' } } }] };
  const ids = foreignAsInstance(read), a = read.anatomy;
  ok('foreignAsInstance: a frame the markup drew for another library\'s instance is that instance again, its component, key and props as the markup says them (data-key, never a key taken from the design), in every variant; a frame of its own stays one',
    [...ids].sort().join() === 'extra,icon' && a.icon.kind === 'instance' && a.icon.component === 'Status' && JSON.stringify(a.icon.with) === '{"Size":"small"}' && a.icon.key === 'k1' && !('foreign' in a.icon) && !('foreignKey' in a.icon) && !('foreignWith' in a.icon) && a.icon.layout.direction === 'row'
      && JSON.stringify(read.variants[0].set) === '{"icon.with":{"Size":"large"},"icon.component":"Status/Error","icon.key":"k2"}' && read.variants[1].set['icon.with'] === null && read.variants[2].add.extra.kind === 'instance' && read.variants[2].add.extra.component === 'Badge' && !('with' in read.variants[2].add.extra)
      && a['icon/glyph'].kind === 'container' && a.box.kind === 'container');
  // (one a variant opened over a held instance, layers.mjs openForeign: that variant's frame is the instance again, its
  // kind no longer set, its component and key the swap's)
  const held = { anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Tag' } }, variants: [{ when: { tone: 'error' }, set: { 'st.kind': 'container', 'st.foreign': 'Err', 'st.foreignKey': 'k7' } }] };
  foreignAsInstance(held);
  ok('…and a variant\'s frame opened over a held instance is that variant\'s swap again, no kind set', JSON.stringify(held.variants[0].set) === '{"st.component":"Err","st.key":"k7"}', JSON.stringify(held.variants[0].set));
  // (review: a narrower variant that reads the held one again, no data-component there, gives no component of its own:
  // a foreign that is no name (false, null) is dropped, never written as the component)
  const back = { anatomy: { root: { kind: 'container' } }, variants: [{ when: { tone: 'error', big: true }, set: { 'st.kind': 'instance', 'st.foreign': false, 'st.foreignKey': null, 'st.component': 'Tag' } }, { when: { tone: 'none' }, set: { 'st.foreign': null } }] };
  foreignAsInstance(back);
  ok('…a foreign that is no name is dropped: the held component stays, never false or null', JSON.stringify(back.variants[0].set) === '{"st.kind":"instance","st.component":"Tag","st.key":null}' && JSON.stringify(back.variants[1].set) === '{}', JSON.stringify(back.variants.map((v) => v.set)));
  // (2026-12-19, a time picker's nested select base: a held instance keyed and given props, opened where one value places
  // it at a key no library holds, held again where a narrower variant sets the held key back. There the markup says no
  // data-key or data-with, as the held one is read as itself: its key and props are the held one's as read there, an
  // earlier variant's props (Size) included, never nulled by the frame's going)
  const keyed = { props: { size: { type: 'enum', values: ['lg', 'md'], default: 'lg' }, tone: { type: 'enum', values: ['ok', 'warn'], default: 'ok' } },
    anatomy: { root: { kind: 'container' }, st: { kind: 'instance', parent: 'root', component: 'Base', key: 'kB' } },
    variants: [{ when: { size: 'md' }, set: { 'st.with': { Size: 'Medium' } } }, { when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX', 'st.foreignWith': { Size: 'Large' } } },
      { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null, 'st.foreignWith': null }, combination: true }] };
  foreignAsInstance(keyed);
  const kw = expand(keyed, { size: 'md', tone: 'warn' }).st;
  ok('…and where a narrower variant reads the held one again, its key and props are the held one\'s as read there, never null',
    kw.kind === 'instance' && kw.key === 'kB' && JSON.stringify(kw.with) === '{"Size":"Medium"}' && expand(keyed, { tone: 'warn' }).st.key === 'kX', JSON.stringify([keyed.variants[2].set, kw]));
  // (and its kind there is the base's, said once: the opener's container gone, a narrower variant restating `instance`
  // says nothing the base does not, and a sheet would unset the held one's own styling there for it)
  ok('…and where it reads the held one again, its kind is the base\'s, never restated', !('st.kind' in keyed.variants[2].set) && kw.kind === 'instance', JSON.stringify(keyed.variants[2].set));
  // (but where another layer there still makes it a frame the code draws without the instance, the instance said there stays)
  const framed = { ...keyed, variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { size: 'md' }, set: { 'st.kind': 'container' } },
    { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null }, combination: true }] };
  foreignAsInstance(framed);
  ok('…and where another layer there still makes it a frame, its `instance` there is kept', expand(framed, { size: 'md', tone: 'warn' }).st.kind === 'instance', JSON.stringify(framed.variants.map((v) => v.set)));
  // (so too where that layer is a prop the narrower one does not name, at a state not the default: a pointer state's)
  const hovered = { ...keyed, props: { ...keyed.props, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest' } },
    variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { state: 'hover' }, set: { 'st.kind': 'container' } },
      { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null } }] };
  foreignAsInstance(hovered);
  ok('…and where a layer at a state it does not name makes it a frame, its `instance` is kept too', hovered.variants[2].set['st.kind'] === 'instance', JSON.stringify(hovered.variants.map((v) => v.set)));
  // (and where the base is no instance, or a layer that can hold there adds the part as another kind)
  const framedBase = { ...keyed, anatomy: { ...keyed.anatomy, st: { kind: 'container', parent: 'root' } },
    variants: [{ when: { tone: 'warn' }, set: { 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null } }] };
  foreignAsInstance(framedBase);
  const readded = { ...keyed, variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { state: 'hover' }, add: { st: { kind: 'container', parent: 'root' } } },
    { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null } }] };
  foreignAsInstance(readded);
  ok('…and where the base is no instance, or a layer that can hold there adds it as another kind, its `instance` is kept',
    framedBase.variants[1].set['st.kind'] === 'instance' && readded.variants[2].set['st.kind'] === 'instance', JSON.stringify([framedBase.variants[1].set, readded.variants[2].set]));
  // (one still drawn open there, its frame saying no key: no key there, never the held one's)
  const still = { ...keyed, variants: [keyed.variants[0], { when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { size: 'md', tone: 'warn' }, set: { 'st.foreignKey': null }, combination: true }] };
  foreignAsInstance(still);
  ok('…and where it is still drawn open, a frame saying no key has none, never the held one\'s', expand(still, { size: 'md', tone: 'warn' }).st.key === undefined && still.variants[2].set['st.key'] === null, JSON.stringify(still.variants[2].set));
  // (its component too, as its key and props: opened as another library's of another name, and read again there)
  const named = { ...keyed, anatomy: { ...keyed.anatomy, st: { ...keyed.anatomy.st, component: 'Base (remote kB)' } },
    variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base', 'st.foreignKey': 'kX' } }, { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null }, combination: true }] };
  foreignAsInstance(named);
  const nw = expand(named, { size: 'md', tone: 'warn' }).st;
  ok('…and its component is the held one\'s as read there, never the opener\'s', nw.component === 'Base (remote kB)' && nw.key === 'kB' && nw.kind === 'instance' && expand(named, { tone: 'warn' }).st.component === 'Base', JSON.stringify([named.variants[1].set, nw]));
  // (and where the opener says a component alone, no key or props: the data-component gone is what says the held one is read again)
  const alone = { ...named, variants: [{ when: { tone: 'warn' }, set: { 'st.kind': 'container', 'st.foreign': 'Base' } }, { when: { size: 'md', tone: 'warn' }, set: { 'st.kind': 'instance', 'st.foreign': null }, combination: true }] };
  foreignAsInstance(alone);
  ok('…and so where the opener said its component alone: the held one\'s again, its kind never restated', JSON.stringify(alone.variants[1].set) === '{"st.component":"Base (remote kB)"}', JSON.stringify(alone.variants[1].set));
  // (a component the variants leave the held one's is not restated)
  ok('…and a component that already stands there is not said again', !('st.component' in keyed.variants[2].set), JSON.stringify(keyed.variants[2].set));
  // (the drop is an invariant, so it is checked as one: over many contracts drawn at random (seeded), the restated
  // `instance` dropped from a variant that reads the held one again, put back, leaves what expand draws the same at every
  // combination: a hand-picked case found one layer order at a time, four review rounds of them, 2026-12-19)
  { let seed = 20261220; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (xs) => xs[Math.floor(R() * xs.length)];
    const props = { size: { type: 'enum', values: ['lg', 'md'], default: 'lg' }, tone: { type: 'enum', values: ['ok', 'warn'], default: 'ok' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest' } };
    const whenOf = () => { const w = {}; for (const k of Object.keys(props)) if (R() < 0.5) w[k] = pick(props[k].values); return Object.keys(w).length ? w : { tone: 'warn' }; };
    const layer = () => pick([
      () => ({ set: { 'st.kind': pick(['container', 'instance', 'text', null]) } }),
      () => ({ add: { st: { ...(R() < 0.7 ? { kind: pick(['container', 'instance', 'text']) } : {}), parent: 'root' } } }),
      () => ({ remove: ['st'] }),
      () => ({ set: { 'st.with': { Size: pick(['Large', 'Medium']) } } }),
    ])();
    const opener = () => ({ when: { tone: 'warn' }, set: { ...(R() < 0.8 ? { 'st.kind': 'container' } : {}), 'st.foreign': 'Base', 'st.foreignKey': 'kX' } });
    const reader = () => ({ when: { ...whenOf(), tone: 'warn' }, ...(R() < 0.3 ? { add: { st: { ...(R() < 0.6 ? { kind: pick(['container', 'instance', 'text']) } : {}), parent: 'root' } } } : {}), set: { 'st.kind': 'instance', 'st.foreign': null, 'st.foreignKey': null } });
    const random = () => {
      const variants = [opener(), ...Array.from({ length: Math.floor(R() * 4) }, () => ({ when: whenOf(), ...layer() })), reader()];
      for (let k = variants.length - 1; k > 1; k--) if (R() < 0.3) { const m = 1 + Math.floor(R() * k); [variants[k], variants[m]] = [variants[m], variants[k]]; }
      for (const v of variants) if (R() < 0.3) v.combination = true;
      return { props, anatomy: { root: { kind: 'container' }, st: R() < 0.8 ? { kind: 'instance', parent: 'root', component: 'Base', key: 'kB' } : { kind: 'container', parent: 'root' } }, variants };
    };
    const combos = [];
    for (const size of props.size.values) for (const tone of props.tone.values) for (const state of props.state.values) combos.push({ size, tone, state });
    const N = 2000, bad = []; let dropped = 0;
    for (let n = 0; n < N; n++) {
      const x = random(), was = JSON.parse(JSON.stringify(x));
      foreignAsInstance(x);
      const back = JSON.parse(JSON.stringify(x));
      for (const [i, v] of was.variants.entries()) if ((v.set || {})['st.kind'] === 'instance' && !('st.kind' in (x.variants[i].set || {}))) { back.variants[i].set['st.kind'] = 'instance'; dropped++; }
      const off = combos.filter((w) => JSON.stringify(expand(x, w).st) !== JSON.stringify(expand(back, w).st));
      if (off.length) bad.push(`${JSON.stringify(was.anatomy.st)} ${JSON.stringify(was.variants)} at ${JSON.stringify(off[0])}`);
    }
    ok(`…and over ${N} random contracts, its restated \`instance\` dropped (${dropped} times) changes what expand draws at no combination`, !bad.length && dropped > N / 10, `${bad.length} differ, the first: ${bad[0]}`); }
}
{ // a glyph that scales both ways inside another library's instance the markup drew open keeps its point, as derive keeps
  // it there (ownInsides: a part of an instance it draws open keeps its place); inside a held one it keeps none (2026-11-27)
  const c = () => ({ component: 'C', props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm' } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Check' }, 'i/v': { kind: 'graphic', parent: 'i', absolute: { x: 2.5, y: 2.5 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, 'i/b': { kind: 'container', parent: 'i', absolute: { x: 1, y: 1 } } }, variants: [{ when: { size: 'lg' }, set: { 'i/v.absolute': { x: 3.13, y: 3.13 }, 'i/b.absolute': { x: 2, y: 2 } } }] });
  const O = asFigma(c(), { foreign: new Set(['i']) }).contract, H = asFigma(c()).contract, open = O.anatomy, held = H.anatomy;
  ok('a glyph scaling both ways inside an instance drawn open keeps its point; inside a held one, and a part in flow, none',
    JSON.stringify(open['i/v'].absolute) === '{"x":2.5,"y":2.5}' && open['i/v'].constraints && !held['i/v'].absolute && held['i/v'].constraints && !open['i/b'].absolute, JSON.stringify([open['i/v'], held['i/v']]));
  // (and the point a variant sets it at, the icon drawn larger there: the status icon at 20px read 1 for 1.25)
  ok('…and the point a variant sets it at, likewise', JSON.stringify(O.variants[0].set) === '{"i/v.absolute":{"x":3.13,"y":3.13}}' && JSON.stringify(H.variants[0].set) === '{}', JSON.stringify([O.variants[0].set, H.variants[0].set]));
}
// a text whose words a pointer state changes holds a span of words per state (to-markup's data-words): its words are the
// shown span's, a hidden one's never; a plain element child's stay its own
{ const span = (words, display) => ({ nodeType: 1, hasAttribute: (k) => k === 'data-words', display, childNodes: [{ nodeType: 3, textContent: words }] });
  const had = globalThis.getComputedStyle; globalThis.getComputedStyle = (x) => ({ display: x.display });
  try {
    ok('words read as drawn: of the spans of words a pointer state shows, the shown one\'s alone',
      wordsAsDrawn({ childNodes: [span('Search', 'inline'), span('Typing', 'none')] }, { whiteSpaceCollapse: 'collapse' }) === 'Search'
      && wordsAsDrawn({ childNodes: [span('Search', 'none'), span('Typing', 'inline')] }, { whiteSpaceCollapse: 'collapse' }) === 'Typing'
      && wordsAsDrawn(el('a', {}), { whiteSpaceCollapse: 'collapse' }) === 'a');
  } finally { globalThis.getComputedStyle = had; }
  // (with no sheet to say, the spans its hidden attribute hides draw nothing: the rest's words alone)
  const bare = (words, hidden) => ({ nodeType: 1, hasAttribute: (k) => k === 'data-words', hidden, childNodes: [{ nodeType: 3, textContent: words }] });
  const g = globalThis.getComputedStyle; delete globalThis.getComputedStyle;
  try { ok('…and with no computed style, the one not hidden', wordsAsDrawn({ childNodes: [bare('Search', false), bare('Typing', true)] }, { whiteSpaceCollapse: 'collapse' }) === 'Search'); }
  finally { if (g) globalThis.getComputedStyle = g; } }
// report b423ea43: a text's colour runs (to-markup's data-run spans) read back as drawn: each piece's place in the words,
// a space collapsed across two pieces counted once, in the first; the ends trimmed as the words are; one piece, none
{ const text = (t) => ({ nodeType: 3, textContent: t }), run = (i, t) => ({ nodeType: 1, hasAttribute: (k) => k === 'data-run', getAttribute: () => String(i), ink: `c${i}`, childNodes: [text(t)] });
  const ink = (x) => x.ink, S = { whiteSpaceCollapse: 'collapse' };
  ok('a text\'s runs are read where its words as drawn put them, each with its colour and its span',
    JSON.stringify(runsAsDrawn({ childNodes: [run(0, '50 jobs'), run(1, ' of 586')] }, S, ink)) === '[{"start":0,"end":7,"color":"c0","run":"0"},{"start":7,"end":14,"color":"c1","run":"1"}]'
    && wordsAsDrawn({ childNodes: [run(0, '50 jobs'), run(1, ' of 586')] }, S) === '50 jobs of 586');
  ok('…white space collapsed across two pieces counted once, the ends trimmed, an empty piece none',
    JSON.stringify(runsAsDrawn({ childNodes: [text('\n  '), run(0, 'a  '), run(1, '  b'), run(2, ' '), text('\n')] }, S, ink).map((r) => [r.start, r.end])) === '[[0,2],[2,3]]', JSON.stringify(runsAsDrawn({ childNodes: [text('\n  '), run(0, 'a  '), run(1, '  b'), run(2, ' '), text('\n')] }, S, ink)));
  ok('…words written beside the pieces, by hand, are in no run: each piece where its own words are',
    JSON.stringify(runsAsDrawn({ childNodes: [text('Total: '), run(0, '50'), text(' jobs'), run(1, ' of 586')] }, S, ink).map((r) => [r.start, r.end])) === '[[7,9],[14,21]]', JSON.stringify(runsAsDrawn({ childNodes: [text('Total: '), run(0, '50'), text(' jobs'), run(1, ' of 586')] }, S, ink)));
  ok('…and a text of one piece holds no runs', runsAsDrawn({ childNodes: [run(0, 'all')] }, S, ink) === null && runsAsDrawn({ childNodes: [text('all')] }, S, ink) === null); }
// the mode an element computes at a pointer state, from the page's own rules under each mode's attribute (a probe)
{ const blocks = { a: { '--ink': 'A' }, p: { '--ink': 'P' } };
  const el = (attrs = {}, own = {}) => ({ attrs, own, kids: [], parentElement: null, style: {}, getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(x) { x.parentElement = this; this.kids.push(x); }, remove() { const u = this.parentElement; u.kids = u.kids.filter((x) => x !== this); this.parentElement = null; } });
  const value = (n, nm) => (nm in n.own ? n.own[nm] : n.attrs['data-ink'] ? blocks[n.attrs['data-ink']][nm] : n.parentElement ? value(n.parentElement, nm) : 'root');
  const style = (n) => ({ getPropertyValue: (nm) => value(n, nm) });
  const doc = { styleSheets: [{ cssRules: [{ cssRules: [{ selectorText: '[data-ink="a"]', style: ['--ink'] }, { selectorText: '[data-ink="p"]', style: ['--ink'] }, { selectorText: '[data-other="x"]', style: ['--o'] }] }] }], createElement: () => el() };
  const at = stateModes({ ink: [] }, doc, style), page = el(), n = el({ 'data-ink': 'a' });
  page.appendChild(n);
  const was = JSON.stringify(at(n, { ink: 'a' }));
  n.own['--ink'] = 'P'; const now = JSON.stringify(at(n, { ink: 'a' }));
  n.own['--ink'] = 'root'; const gone = JSON.stringify(at(n, { ink: 'a' }));
  // covers from-code: explicit-mode
  ok('stateModes: the attribute\'s mode where the element computes it; the mode whose declarations it computes where a state re-declares them; none where it inherits',
    was === '{"ink":"a"}' && now === '{"ink":"p"}' && gone === '{}' && page.kids.length === 1, JSON.stringify([was, now, gone]));
  // (two modes that compute alike: the one the design names first)
  blocks.q = { '--ink': 'P' }; doc.styleSheets[0].cssRules[0].cssRules.unshift({ selectorText: '[data-ink="q"]', style: ['--ink'] });
  n.own['--ink'] = 'P';
  ok('stateModes: of modes that compute alike, the design\'s answer here first, then the ones it names, else the first the page declares',
    JSON.stringify(stateModes({ ink: ['p'] }, doc, style)(n, { ink: 'a' })) === '{"ink":"p"}' && JSON.stringify(stateModes({ ink: [] }, doc, style)(n, { ink: 'a' })) === '{"ink":"q"}'
    && JSON.stringify(stateModes({ ink: ['p'] }, doc, style)(n, { ink: 'a' }, { ink: 'q' })) === '{"ink":"q"}');
  // (a value no mode gives: the attribute's is kept and that is said; and a mode an imported sheet declares is one of the page's)
  { const said = []; n.own['--ink'] = 'odd'; const kept = JSON.stringify(at(n, { ink: 'a' }, {}, said)), far = { styleSheets: [{ cssRules: [{ styleSheet: doc.styleSheets[0] }] }], createElement: doc.createElement };
    ok('stateModes: a value that is no declared mode\'s is said, with the attribute and the mode kept', kept === '{"ink":"a"}' && said.length === 1 && /`data-ink`.*`a`/.test(said[0]), JSON.stringify([kept, said]));
    n.own['--ink'] = 'P';
    ok('stateModes: a mode declared in an imported sheet is read', JSON.stringify(stateModes({ ink: ['p'] }, far, style)(n, { ink: 'a' })) === '{"ink":"p"}'); }
  // (and where the design takes the mode away, none, though another mode computes alike)
  n.own['--ink'] = 'root'; blocks.r = { '--ink': 'root' }; doc.styleSheets[0].cssRules[0].cssRules.push({ selectorText: '[data-ink="r"]', style: ['--ink'] });
  ok('stateModes: none where the design takes the mode away and the element computes what it inherits', JSON.stringify(stateModes({ ink: ['r'] }, doc, style)(n, { ink: 'a' }, { ink: null })) === '{}' && JSON.stringify(stateModes({ ink: ['r'] }, doc, style)(n, { ink: 'a' })) === '{"ink":"r"}'); }
// what a string prop's text reads back as in the self story: never equal to its default, so a literal equal to the
// default reads back as that literal and a bound text as the prop (boundText)
ok('standIn: a default\'s own characters in another order, never the same; empty stays empty',
  standIn('Label') === 'lebaL' && standIn('0/100') === '001/0' && standIn('Tag') === 'gaT' && standIn('abba') === 'bbaa' && standIn('') === '' && standIn(undefined) === undefined && standIn('*') === '**'
  && [...standIn('Label')].sort().join('') === [...'Label'].sort().join('')
  && boundText('Label', 't', { labelText: { type: 'string', code: 'labelText', sample: standIn('Label') } }, {}, null) === undefined
  && boundText(standIn('Label'), 't', { labelText: { type: 'string', code: 'labelText', sample: standIn('Label') } }, {}, null) === 'labelText');
// 2026-11-29: a story's args changed through Storybook's channel fail the read where a wait runs out, never read on: a
// picture still loading (argsInPlace), no word that the story drew, or a slot missing while the page still changes
// (slotsDrawn). Real Chrome; the preview is a stand-in page that answers the channel as Storybook's does
{ const fs = await import('node:fs'), { createServer } = await import('node:http');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { argsInPlace, slotsDrawn } = await import('./from-code.mjs'), { forceAt } = await import('./from-code-figma.mjs');
  const PREVIEW = `<!doctype html><body class="sb-show-main"><div id="root"></div><script>
    const on = {}; window.__args = {}; window.__mounts = 0; window.__mode = 'ok';
    window.__STORYBOOK_PREVIEW__ = { currentRender: { id: 's', story: { initialArgs: {}, argTypes: {} }, get phase() { return window.__phase; }, isPending: () => window.__pending }, storyStoreValue: { args: { get: () => window.__args, update: (id, more) => { window.__args = { ...window.__args, ...more }; } } },
      channel: { on: (e, f) => { on[e] = (on[e] || []).concat(f); }, off: (e, f) => { on[e] = (on[e] || []).filter((x) => x !== f); },
        emit: (e, d) => { if (e === 'updateStoryArgs') window.__args = { ...window.__args, ...d.updatedArgs }; else if (e === 'forceRemount') { if (window.__pending || window.__phase === 'completing') window.__broken = true; window.__mounts++; } else return; const mode = window.__mode; if (mode === 'silent') return;
          setTimeout(() => { document.getElementById('root').replaceChildren(Object.assign(document.createElement('button'), { textContent: Object.entries(window.__args).filter(([k]) => !['drop', 'busy', 'fetching', 'beacon'].includes(mode) || k !== 'slot').map(([, v]) => v).join(' ') }));
            if (mode === 'picture') document.body.append(Object.assign(new Image(10, 10), { src: '/never.png' }));
            if (mode === 'busy') setInterval(() => document.body.dataset.tick = String(Date.now()), 50);
            if (mode === 'fetching') fetch('/never-data');
            if (mode === 'beacon') { navigator.sendBeacon('/never-data', 'x'); new EventSource('/never-data'); }
            (on.storyRendered || []).forEach((f) => f()); }, 20); } } };
  </script></body>`;
  if (!fs.existsSync(findChrome())) ok('Chrome is here to change a story\'s args in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const server = createServer((req, res) => { if (req.url.startsWith('/never')) return; res.writeHead(200, { 'content-type': 'text/html' }); res.end(PREVIEW); });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const fresh = async (mode) => { await navigate(tab, `http://127.0.0.1:${server.address().port}/`); await call(tab, (m) => { window.__mode = m; }, mode); };
      const failed = (p) => p.then(() => null, (e) => e.message);
      await fresh('ok');
      ok('args changed in place, drawn, are taken', (await argsInPlace(tab, { size: 'lg' }, 'Chip')) === true);
      // (a starting value, React's defaultChecked, is taken once, when the component mounts, and a boolean set and then
      // left unset leaves an input as it was: a radio read checked where it was not. So the story is mounted anew)
      await fresh('ok');
      const mounts = () => call(tab, () => window.__mounts);
      const set = await argsInPlace(tab, { defaultChecked: true }, 'Radio'), one = await mounts(), still = await argsInPlace(tab, { defaultChecked: true }, 'Radio'), same = await mounts();
      const unset = await argsInPlace(tab, { defaultChecked: undefined, checked: true }, 'Radio'), two = await mounts();
      ok('…the story mounted anew at each change of them, and at none where they stay', set && still && unset && [one, same, two].join() === '1,1,2', JSON.stringify([set, still, unset, one, same, two]));
      // (short review of 2026-12-23: a story's afterEach runs on after Storybook says it drew, and a remount asked meanwhile
      // makes Storybook reload the page)
      await fresh('ok');
      await call(tab, () => { window.__pending = true; setTimeout(() => { window.__pending = false; }, 200); });
      const waited = await argsInPlace(tab, { size: 'lg' }, 'Chip');
      ok('…a render still ending is let end before the story is mounted anew', waited === true && await call(tab, () => !window.__broken));
      // (short review of 2026-12-23: Storybook's phase `completing` waits for the story's animations and then says it drew)
      await fresh('ok');
      await call(tab, () => { window.__phase = 'completing'; setTimeout(() => { window.__phase = 'finished'; }, 200); });
      const over = await argsInPlace(tab, { size: 'lg' }, 'Chip');
      ok('…and one still waiting for its animations is let end too', over === true && await call(tab, () => !window.__broken));
      await fresh('picture');
      ok('…a picture still loading 5 s after fails the read, naming the component', /^Chip, its args changed on the open page: a picture was still loading after 5 s/.test(await failed(argsInPlace(tab, { size: 'sm' }, 'Chip')) || ''));
      await fresh('ok');
      ok('slots filled and drawn: none missing', JSON.stringify(await slotsDrawn(tab, { slot: 'tolS' }, ['slot'])) === '[]');
      // (2026-12-25: 16 of one library's components were read with no hover, press or focus, the state lost as a slot was filled)
      await fresh('ok');
      await argsInPlace(tab, { size: 'lg' }, 'Chip');
      const over_ = { on: '#root > button', pseudo: 'hover' }, hovered = () => call(tab, () => document.querySelector('#root > button').matches(':hover'));
      await forceAt(tab, over_);
      const first = await hovered(); await slotsDrawn(tab, { slot: 'tolS' }, ['slot'], over_);
      ok('…and the pointer state the render was held in is held on the element the slots were drawn in', first && await hovered());
      await fresh('silent');
      ok('…a preview that never says it drew fails the read', /did not say the story drew within 3 s/.test(await failed(slotsDrawn(tab, { slot: 'tolS' }, ['slot'])) || ''));
      await fresh('drop');
      ok('…a slot missing on a page that holds still is one the story does not draw there', JSON.stringify(await slotsDrawn(tab, { slot: 'tolS' }, ['slot'])) === '["slot"]');
      await fresh('busy');
      ok('…and one missing while the page still changes fails the read, naming it', /a slot \(slot\): it had not drawn 5 s after the story drew, and the page was still changing/.test(await failed(slotsDrawn(tab, { slot: 'tolS' }, ['slot'])) || ''));
      await fresh('fetching');
      const { ReadStopped } = await import('../parity/hosts.mjs');
      const loading = await slotsDrawn(tab, { slot: 'tolS' }, ['slot']).then(() => null, (e) => e);
      ok('…and one missing while a request is still in flight, the page still, fails the read as a ReadStopped', loading instanceof ReadStopped && /a slot \(slot\): it had not drawn 5 s after the story drew, and the page was still loading/.test(loading.message), loading && loading.message);
      await fresh('beacon');
      const lasting = await slotsDrawn(tab, { slot: 'tolS' }, ['slot']).then((x) => JSON.stringify(x), (e) => e.message);
      ok('…while a beacon or an event stream left open is no request in flight: the slot is one the story does not draw', lasting === '["slot"]', lasting);
    } finally { await browser.close(); server.closeAllConnections(); server.close(); }
  }
}
// a compared library's enums under the design's names and values, as the mapping joins them; what no join reached
// listed; the person's skips said apart from the values the code was never driven to, which eval counts
{ const design = { props: { size: { type: 'enum', figma: 'Size', values: ['large', 'medium', 'huge', 'tiny'], default: 'large' }, tone: { type: 'enum', figma: 'Tone', values: ['muted', 'loud'], default: 'muted' },
    showLabel: { type: 'boolean', figma: 'Show label', default: true }, state: { type: 'enum', figma: 'State', role: 'interaction', values: ['enabled', 'hover', 'disabled'], default: 'enabled' }, label: { type: 'string', figma: 'Label' } } };
  const reading = { props: { size: { type: 'enum', code: 'size', values: ['sm', 'md', 'lg'], default: 'lg' }, variant: { type: 'enum', code: 'variant', values: ['muted', 'strong'], default: 'muted' }, state: { type: 'enum', role: 'interaction', values: ['rest', 'hover'], default: 'rest' } },
    variants: [{ when: { size: 'md' }, set: {} }, { when: { variant: 'strong', size: 'sm' }, set: {} }] };
  const joins = { size: { arg: 'size', values: { large: 'lg', medium: 'md' }, skip: ['huge', 'tiny'] }, tone: { arg: 'variant', values: { muted: 'muted', loud: 'strong' } }, showLabel: { fixed: true, missing: true }, state: { pseudo: { hover: 'hover' }, skip: ['disabled'] } };
  joinedValues(reading, design.props, joins);
  // covers from-code: variant
  ok('joinedValues: each joined enum takes the design\'s name and values, in its prop and every variant; a code value no design value meets stays the code\'s',
    reading.props.size.figma === 'Size' && JSON.stringify(reading.props.size.values) === '["sm","medium","large"]' && reading.props.size.default === 'large'
    && reading.props.variant.figma === 'Tone' && JSON.stringify(reading.variants.map((v) => v.when)) === '[{"size":"medium"},{"variant":"loud","size":"sm"}]', JSON.stringify(reading));
  const entry = { derived: true, story: 'kit-badge--default', found: 'found by name: Kit/Badge, its default story', props: { size: { skip: ['tiny'] } } };
  ok('joinsOf: a value the join skipped with no cause, nor the person\'s, is a defect it refuses to count, naming it', /Size's huge skipped with no cause/.test((() => { try { joinsOf(design, joins, reading, entry); return ''; } catch (e) { return e.message; } })()));
  joins.size.unsaid = { huge: 'no-option' };
  const said = joinsOf(design, joins, reading, entry);
  const cause = (k) => said.unoffered[k].map((x) => `${x.value}:${x.cause}`).join();
  ok('joinsOf: an axis no code prop does the job of is listed; the person\'s skips apart from the values never driven to, each with its cause (no option, no join, a state not forced); text is no axis; how the story was found kept',
    JSON.stringify(said.unmatched) === '["Show label"]' && JSON.stringify(said.skipped) === '{"size":["tiny"]}' && JSON.stringify(Object.keys(said.unoffered)) === '["size","showLabel","state"]'
    && cause('size') === 'huge:no-option' && cause('showLabel') === 'false:axis-unjoined' && cause('state') === 'disabled:state-not-forced'
    && said.derived === true && /Kit\/Badge/.test(said.story.found), JSON.stringify(said));
  const other = joinsOf(design, { ...joins, tone: { fixed: 'muted', ambiguous: ['variant', 'kind'] }, showLabel: { code: 'label', fixed: true } }, reading, entry);
  ok('joinsOf: an axis two code props could do is listed and ambiguous; one joined but held at a value is axis-held, not listed as one the code lacks',
    JSON.stringify(other.unmatched) === '["Tone"]' && other.unoffered.tone.map((x) => x.cause).join() === 'ambiguous' && other.unoffered.showLabel.map((x) => x.cause).join() === 'axis-held', JSON.stringify(other)); }
// (report 6e4e7509: a clip with nothing past the box draws nothing, so a placed component computing no clip there is no
// clip stopped; only one drawing something past its box is)
{ const { drawsPast } = await import('./from-code.mjs'), el = boxed;
  const style = (n) => ({ display: 'block', visibility: 'visible', opacity: '1', overflow: 'visible', ...n.st });
  ok('drawsPast: a box whose insides lie within it draws nothing past it; one with a part past it, at any depth, does',
    !drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], {}, [el([4, 4, 20, 20])])]), style)
    && drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], {}, [el([-8, 4, 20, 20])])]), style)
    && !drawsPast(el([0, 0, 24, 24], {}, [el([0.3, 0, 24.4, 24])]), style));
  ok('…nor does a part the page hides, one of no size, or one under a box of its own that clips',
    !drawsPast(el([0, 0, 24, 24], {}, [el([-8, 0, 40, 24], { visibility: 'hidden' }), el([-8, 0, 40, 24], { display: 'none' }), el([30, 30, 30, 40]), el([0, 0, 24, 24], { overflow: 'hidden' }, [el([-8, 0, 40, 24])])]), style));
  // (review of 6e4e7509: what no child's box says draws past too, a text run or a pseudo-element the box's scroll size
  // holds, and a child's shadow or outline; a hidden child's own child shown again; the edge a clip cuts at, the padding box)
  const sized = (r, st, kids, sw, sh) => Object.assign(el(r, st, kids), { scrollWidth: sw, scrollHeight: sh, clientWidth: r[2] - r[0], clientHeight: r[3] - r[1] });
  ok('drawsPast: a text run or pseudo-element past the box, by its scroll size, is past it; one within is not',
    drawsPast(sized([0, 0, 24, 24], {}, [], 60, 24), style) && !drawsPast(sized([0, 0, 24, 24], {}, [], 24, 24), style));
  ok('…a child\'s shadow or outline past the box is too; an inset shadow, or one within, is not',
    drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 2px 4px 0px' })]), style)
    && drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], { outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '0px' })]), style)
    && !drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 2px 4px 0px inset', outlineStyle: 'none', outlineWidth: '2px' })]), style)
    && !drawsPast(el([0, 0, 24, 24], {}, [el([4, 4, 20, 20], { boxShadow: 'rgba(0, 0, 0, 0.2) 0px 1px 2px 0px' })]), style));
  ok('…a hidden child\'s child shown again is read; and the edge is the padding box, inside the border',
    drawsPast(el([0, 0, 24, 24], {}, [el([0, 0, 24, 24], { visibility: 'hidden' }, [el([-8, 0, 20, 24], { visibility: 'visible' })])]), style)
    && drawsPast(el([0, 0, 24, 24], { borderLeftWidth: '2px' }, [el([1, 0, 20, 24])]), style)); }
// smoothing is written to CSS as nothing (figma-fact:smoothing-drawn-closest-by-radius): Figma's smoothed outline (the
// construction of figma-squircle, checked against Figma's own export of a 56×32 radius 12 smoothing 0.6 tag) against what
// Chrome draws for a plain radius, a superellipse at the radius (smooth-corners' K) and one with the radius raised to
// r(1 + s): the share of edge pixels, at 4×, whose coverage differs by more than a quarter
{ const fs = await import('node:fs'), { findChrome, launch, newPage, attach, navigate } = await import('../shared/cdp.mjs');
  const rad = (x) => x * Math.PI / 180;
  const figmaPath = (w, h, r, s) => {
    r = Math.min(r, Math.min(w, h) / 2); const budget = Math.min(w, h) / 2; let p = (1 + s) * r; s = Math.max(0, Math.min(s, budget / r - 1)); p = Math.min(p, budget);
    const arc = 90 * (1 - s), al = Math.sin(rad(arc / 2)) * r * Math.SQRT2, alpha = (90 - arc) / 2, p34 = r * Math.tan(rad(alpha / 2)), beta = 45 * s,
      c = p34 * Math.cos(rad(beta)), d = c * Math.tan(rad(beta)), b = (p - al - c - d) / 3, a = 2 * b, t = a + b + c;
    return [`M ${w - p} 0`, `c ${a} 0 ${a + b} 0 ${t} ${d}`, `a ${r} ${r} 0 0 1 ${al} ${al}`, `c ${d} ${c} ${d} ${b + c} ${d} ${t}`, `L ${w} ${h - p}`, `c 0 ${a} 0 ${a + b} ${-d} ${t}`,
      `a ${r} ${r} 0 0 1 ${-al} ${al}`, `c ${-c} ${d} ${-(b + c)} ${d} ${-t} ${d}`, `L ${p} ${h}`, `c ${-a} 0 ${-(a + b)} 0 ${-t} ${-d}`, `a ${r} ${r} 0 0 1 ${-al} ${-al}`, `c ${-d} ${-c} ${-d} ${-(b + c)} ${-d} ${-t}`,
      `L 0 ${p}`, `c 0 ${-a} 0 ${-(a + b)} ${d} ${-t}`, `a ${r} ${r} 0 0 1 ${al} ${-al}`, `c ${c} ${-d} ${b + c} ${-d} ${t} ${-d}`, 'Z'].join(' ');
  };
  const kOf = (s) => Math.log2(Math.LN2 / Math.log(1 / (1 - (1 - 1 / Math.SQRT2) / (1 + s))));
  // (a project's tag, button and checkbox sizes; a grid of box and radius; the 400×120 radius 40 box caps the radius)
  const shapes = [[56, 32, 12, 0.6], [16, 16, 4, 0.6], [134, 44, 12, 0.6], [320, 200, 16, 0.3], [320, 200, 24, 0.6], [320, 200, 40, 0.6], [400, 120, 40, 0.3], [400, 120, 40, 0.6], [320, 200, 16, 1], [320, 200, 40, 1], [400, 120, 40, 1]];
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw smoothing in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1400, deviceScaleFactor: 4, mobile: false });
      const rows = [];
      for (const [w, h, r, s] of shapes) {
        const W = w * 4, H = h * 4, K = kOf(s), rc = Math.min(r * (1 + s), Math.min(w, h) / 2), row = { w, h, r, s };
        for (const [k, st] of Object.entries({ plain: `border-radius:${r}px`, superellipse: `border-radius:${r}px;corner-shape:superellipse(${K})`, raised: `border-radius:${rc}px;corner-shape:superellipse(${K})` })) {
          await navigate(tab, 'http://smoothing.test/', { html: `<!doctype html><body style="margin:0;background:#fff"><canvas id=c width=${W} height=${H} style="width:${w}px;height:${h}px;display:block"></canvas><div style="position:absolute;left:0;top:${h + 20}px;width:${w}px;height:${h}px;background:#000;${st}"></div><script>const c=document.getElementById('c').getContext('2d');c.scale(4,4);c.fill(new Path2D(${JSON.stringify(figmaPath(w, h, r, s))}));window.ref=c.getImageData(0,0,${W},${H}).data</script>` });
          const { data } = await tab.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: h + 20, width: w, height: h, scale: 1 } });
          row[k] = await tab.evaluate(`(async () => { const img = new Image(); img.src = 'data:image/png;base64,${data}'; await img.decode(); const cv = document.createElement('canvas'); cv.width = ${W}; cv.height = ${H};
            const x = cv.getContext('2d'); x.drawImage(img, 0, 0, ${W}, ${H}); const a = x.getImageData(0, 0, ${W}, ${H}).data; let diff = 0, edge = 0;
            for (let i = 0; i < a.length; i += 4) { const css = 1 - a[i] / 255, fig = window.ref[i + 3] / 255; if (fig > 0.02 && fig < 0.98) edge++; if (Math.abs(css - fig) > 0.25) diff++; }
            return diff / Math.max(edge, 1); })()`);
        }
        rows.push(row);
      }
      const show = JSON.stringify(rows.map((r) => [r.w, r.h, r.r, r.s, +r.plain.toFixed(3), +r.superellipse.toFixed(3), +r.raised.toFixed(3)]));
      ok('a superellipse at the design\'s radius never draws Figma\'s smoothed corner closer than the plain radius', rows.every((r) => r.plain < r.superellipse), show);
      ok('…the plain radius is the closest at every smoothing up to 0.6, and off by under 1 pixel per edge pixel', rows.filter((r) => r.s <= 0.6).every((r) => r.plain <= r.raised && r.plain < 1), show);
      ok('…and at 1.0 off by under 2.5, where raising the radius wins only where the box leaves room and loses where it caps it (400×120, radius 40)', rows.filter((r) => r.s === 1).every((r) => r.plain < 2.5) && rows.some((r) => r.s === 1 && r.raised < r.plain) && rows.some((r) => r.s === 1 && r.raised > r.plain), show);
    } finally { await browser.close(); }
  }
}
// report b423ea43, end to end: the self leg draws a text of two colours as a span per run, coloured by the sheet, and
// the reading reads the runs back at the design's places in the design's colours: no row on them
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const { roundTrip } = await import('./to-figma.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const spec = { name: 'Count', id: '9:8', props: {}, variants: [{ name: 'Count', type: 'COMPONENT', w: 200, h: 30, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ type: 'TEXT', name: 'Label', text: '50 jobs of 586', w: 150, h: 26, x: 0, y: 0, textStyle: 'literal', fontSize: 20, fills: ['#161616'], fillRanges: [{ start: 0, end: 7, fills: ['#161616'] }, { start: 7, end: 14, fills: ['#8f8f8f'] }] }] }] };
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a text of two colours in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'colour-runs-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
      try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
      put(path.join(repo, 'styles', '_tokens.scss'), ':root { --text-primary: #161616; --text-muted: #8f8f8f; }\n');
      put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n'); put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans'));
      put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), { collections: { Text: { modes: ['Light'], values: { Light: { 'Text/primary': '#161616', 'Text/muted': '#8f8f8f' } } } }, textStyles: [] });
      put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const contract = derive(spec);
      for (const e of Object.values(contract.anatomy)) if (e.kind === 'text') e.typography = 'literal 20/26 regular Kit Sans';
      // (the runs bound to tokens, and a variant whose runs are cut elsewhere: the markup cuts at both, the reading merges
      // the pieces of one colour back into the runs of each)
      const [tid, t] = Object.entries(contract.anatomy).find(([, e]) => e.kind === 'text');
      t.color = 'Text/primary'; t.colorRanges = [{ start: 0, end: 7, color: 'Text/primary' }, { start: 7, end: 14, color: 'Text/muted' }];
      contract.props = { ...contract.props, muted: { type: 'boolean', default: false, figma: 'Muted', axis: true } };
      contract.variants = [...(contract.variants || []), { when: { muted: true }, set: { [`${tid}.colorRanges`]: [{ start: 0, end: 2, color: 'Text/muted' }, { start: 2, end: 14, color: 'Text/primary' }] } }];
      put(path.join(comps, 'count', 'contract.json'), contract); put(path.join(comps, 'count', 'figma.json'), spec);
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'count', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'count.json');
      const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null;
      const label = got && Object.values(got.anatomy).find((e) => e.kind === 'text'), rows = got ? roundTrip(contract, got, { layoutUnit: true }).rows : null;
      ok('the self leg reads a text of two colours back as its two runs, at the design\'s places in its tokens, the pieces cut for another combination merged: no row on them',
        r.status === 0 && !!label && JSON.stringify(label.colorRanges) === '[{"start":0,"end":7,"color":"Text/primary"},{"start":7,"end":14,"color":"Text/muted"}]' && !rows.some((x) => /colorRanges/.test(x.at)) && label.content === '50 jobs of 586',
        JSON.stringify([r.status, label, rows, r.stderr.slice(-600)]));
      // (roundTrip holds every combination, Muted on among them: there the runs start at 0 and 2)
      const muted = got && roundTrip(contract, got, { layoutUnit: true, whens: true }).rows;
      ok('…and at the combination that cuts them elsewhere, its own runs read back: no row there either', !!muted && !muted.some((x) => /colorRanges/.test(x.at)) && JSON.stringify(Object.keys(contract.props)) === '["muted"]', JSON.stringify([muted, Object.keys(contract.props)]));
    } finally { fs.rmSync(home, { recursive: true, force: true }); }
  }
}
// (coordinator, F36: a project's own box centring what it holds with display: grid and place-items declares no tracks:
// no Figma grid, read as before, its padding alone; one whose sheet writes tracks is the grid css.mjs writes)
{ const { gridFromSheet } = await import('./rules.mjs');
  const read = { direction: 'grid', grid: { columns: 1, rows: 1, columnGap: 0, rowGap: 0 }, padding: { top: 4, end: 4, bottom: 4, start: 4 } };
  const centring = gridFromSheet(read, { columns: null, rows: 'none' });
  ok('a box centred by a grid with no tracks written is no Figma grid: its padding alone', !centring.grid && JSON.stringify(centring.layout) === JSON.stringify({ padding: read.padding }), JSON.stringify(centring));
  // (named areas declare tracks too, css-grid-1 §7.3; a shorthand, grid-template or grid, the browser hands back as these
  // longhands: probed, Chrome 2026-12-11)
  { const r = gridFromSheet({ direction: 'grid', grid: { rowGap: 8, columnGap: 0 } }, { columns: null, rows: null });
    ok('…its gap said, naming it', r.grid === false && r.notes.length === 1 && /`row-gap: 8px`/.test(r.notes[0]) && !/column-gap/.test(r.notes[0]), JSON.stringify(r)); }
  ok('…one declaring only named areas is a grid', gridFromSheet(read, { columns: null, rows: null, areas: '"a b"' }).grid);
  ok('…one with nothing else laid out has no layout at all', gridFromSheet({ direction: 'grid', grid: { columns: 1, rows: 1 } }, { columns: null, rows: null }).layout === undefined);
  // (a child's lines state a grid too, its tracks then unread and said: css.mjs writes no list the design does not state)
  const lined = gridFromSheet(read, { columns: null, rows: null }, { lined: true });
  ok('…one with no tracks written whose children carry lines is a grid, its tracks not read, said', lined.grid && lined.layout.direction === 'grid' && !('columns' in lined.layout.grid) && lined.notes.length === 2, JSON.stringify(lined));
  const written = gridFromSheet(read, { columns: '7.5rem minmax(0, 2fr)', rows: 'repeat(3, auto)' }, { remPx: 16 });
  ok('…a sheet writing tracks is the grid, its sizes as written; a list of no Figma sizes gives no count nor sizes, said', written.grid && written.layout.grid.columns === 2 && written.layout.grid.columnSizes[1].type === 'FLEX' && !('rows' in written.layout.grid) && !('rowSizes' in written.layout.grid) && /grid-template-rows \(repeat/.test(written.notes.join()), JSON.stringify(written));
  const token = gridFromSheet(read, { columns: 'var(--track) minmax(0, 1fr)', rows: null });
  ok('…a list it cannot read, or one unwritten, keeps no count of the browser\'s, said', token.grid && !('columns' in token.layout.grid) && !('rows' in token.layout.grid) && /grid-template-columns/.test(token.notes[0] || '') && /grid-template-rows is not written/.test(token.notes[1] || ''), JSON.stringify(token));
}
// 2026-12-15 (report 80790276): an inside ring a child covers, which to-code repeats over the children by the box's
// ::after (box-shadow: inherit), reads back as the same inside stroke, no layer of its own; and a root size a variant
// chooses, read through the root's hook, as its size at each size (review of 2026-12-17: the case had no variant, so no
// hook was written)
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'covered-ring-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put(path.join(comps, 'ava', 'contract.json'), { contract: 1, component: 'Ava', props: { size: { type: 'enum', values: ['sm', 'md'], default: 'sm', figma: 'Size' } }, anatomy: { root: { kind: 'container', width: 48, height: 48, background: '#eeeeee', border: { color: '#ff00ff', width: 2 }, overflow: 'hidden' },
      image: { kind: 'graphic', parent: 'root', order: 0, shape: 'rectangle', width: 48, height: 48, background: '#0000ff', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } },
      variants: [{ when: { size: 'md' }, set: { 'root.width': 64, 'root.height': 64, 'image.width': 64, 'image.height': 64 } }] });
    put(path.join(comps, 'ava', 'figma.json'), { name: 'Ava', id: '5:1', page: 'P', description: '', props: { Size: { type: 'VARIANT', values: ['sm', 'md'], default: 'sm' } }, key: 'ka', default: { name: 'Size=sm', type: 'COMPONENT', w: 48, h: 48, sizing: 'FIXED/FIXED', children: [{ name: 'Image', type: 'RECTANGLE', w: 48, h: 48 }] }, variants: [{ name: 'Size=sm' }, { name: 'Size=md' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a covered ring in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'ava', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'ava.json');
      const j = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract : null, b = j && j.anatomy.root.border;
      const sheet = toCss(JSON.parse(fs.readFileSync(path.join(comps, 'ava', 'contract.json'), 'utf8')), 'ava', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
      ok('an inside ring a full-size child covers, repeated by its box\'s ::after, reads back as the same inside stroke, no layer of its own',
        r.status === 0 && !!b && b.width === 2 && !b.align && !b.inLayout && /ff00ff|255,\s*0,\s*255/i.test(JSON.stringify(b.color)) && !j.anatomy.root.shadow && Object.keys(j.anatomy).length === 2 && /::after/.test(sheet), JSON.stringify([j && j.anatomy, r.stderr.slice(-400)]));
      const md = j && (j.variants || []).find((v) => v.when && v.when.size === 'md');
      ok('…and a root size a variant chooses, read through the root\'s hook in the sheet, reads back as each size',
        /var\(--[\w-]*ava__root__inline-size, 3rem\)/.test(sheet) && /var\(--[\w-]*ava__root__inline-size, 4rem\)/.test(sheet) && j.anatomy.root.width === 48 && j.anatomy.root.height === 48
        && !!md && md.set['root.width'] === 64 && md.set['root.height'] === 64, JSON.stringify([j && j.anatomy.root, md, sheet.slice(0, 600)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// stage S3's cells a page alone answers: a component of a grid of three texts, each aligned its own way, in a box with a
// stroke in its layout and a maximum width, one text with a glyph shadow; drawn by the self leg and read back as stated.
// The contract's own values are the expected ones; the grid-gap, strokes-in-layout, max-width, align-left-center-right,
// align-justified and shadow-on-text cells
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs'), { face } = await import('./fixtures/face.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'read-back-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
    put(path.join(repo, 'styles', 'fonts.css'), '@font-face { font-family: "Kit Sans"; src: url(kit.ttf); }\n');
    put(path.join(repo, 'styles', 'kit.ttf'), face('Kit Sans', { advance: 500 }));
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const words = (order, more) => ({ kind: 'text', parent: 'cells', order, content: 'Words', typography: 'literal 16/24 regular Kit Sans', color: '#000000', width: 100, ...more });
    const anatomy = { root: { kind: 'container', width: 300, maxWidth: 400, border: { color: '#ff00ff', width: 2, inLayout: true }, layout: { direction: 'column' } },
      cells: { kind: 'container', parent: 'root', order: 0, width: 280, layout: { direction: 'grid', grid: { columns: 2, rows: 2, columnSizes: [track(100), track(100)], rowSizes: [track(24), track(24)], columnGap: 8, rowGap: 12 } } },
      'cells/middle': words(0, { textAlign: 'center' }), 'cells/last': words(1, { textAlign: 'end' }), 'cells/both': words(2, { textAlign: 'justify', shadow: { layers: [{ type: 'DROP_SHADOW', x: 1, y: 2, blur: 3, spread: 0, color: '#0000ff' }] } }) };
    put(path.join(comps, 'ava', 'contract.json'), { contract: 1, component: 'Ava', props: {}, anatomy, variants: [] });
    put(path.join(comps, 'ava', 'figma.json'), { name: 'Ava', id: '5:1', page: 'P', description: '', props: {}, key: 'ka', default: { name: 'Ava', type: 'COMPONENT', w: 300, h: 100, sizing: 'FIXED/HUG', children: [{ name: 'Cells', type: 'FRAME', w: 280, h: 60, children: ['Middle', 'Last', 'Both'].map((name) => ({ name, type: 'TEXT', text: 'Words', w: 100, h: 24 })) }] }, variants: [{ name: 'Ava' }] });
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read a grid of texts in (none found: install Chrome, the toolkit\'s one browser)', false);
    else {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', 'ava', '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off', TOOLKIT_SELF_DRAWN_CACHE: '0' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', 'ava.json'), a = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy : {};
      const shown = JSON.stringify([a, r.stderr.slice(-400)]), grid = ((a.cells || {}).layout || {}).grid || {}, root = a.root || {};
      ok('a text centred, at its end and justified reads back so', (a['cells/middle'] || {}).textAlign === 'center' && (a['cells/last'] || {}).textAlign === 'end' && (a['cells/both'] || {}).textAlign === 'justify', shown);
      ok('…the grid that holds them with its two gaps', grid.columnGap === 8 && grid.rowGap === 12, shown);
      ok('…the box with its stroke in the layout and its maximum width', (root.border || {}).inLayout === true && root.border.width === 2 && root.maxWidth === 400, shown);
      const glow = (((a['cells/both'] || {}).shadow || {}).layers || [])[0] || {};
      ok('…and a text\'s glyph shadow as its shadow', glow.type === 'DROP_SHADOW' && glow.x === 1 && glow.y === 2 && glow.blur === 3 && glow.spread === 0, shown);
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
// (review of 2026-12-17, report 80790276) the paint of an inside ring a child covers, on the toolkit's own markup and
// sheet: the child is positioned (to-code places a scaled child absolute), which Chrome paints over an inset box-shadow
// and over the box's outline alike; the box's ::after takes the ring over it. And an instance's override of that ring's
// colour paints too: the ::after takes the box-shadow the override writes
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, waitFor, call, screenshot } = await import('../shared/cdp.mjs');
  const { png } = await import('../parity/shots.mjs');
  const { selfSiteFiles } = await import('./site.mjs'), { serveSite } = await import('./served.mjs');
  const { HOUSE } = await import('./to-code.mjs');
  const image = { kind: 'graphic', parent: 'root', shape: 'rectangle', order: 0, width: 48, height: 48, background: '#0000ff', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const ava = { contract: 1, component: 'Ava', folder: 'ava', props: {}, anatomy: { root: { kind: 'container', width: 48, height: 48, background: '#eeeeee', border: { color: '#ff00ff', width: 4 }, overflow: 'hidden' }, image }, variants: [] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ava: { kind: 'instance', parent: 'root', component: 'Ava', border: { color: '#00ff00', width: 4 } }, 'ava/image': { ...image, parent: 'ava' } }, variants: [] };
  for (const c of [ava, card]) (await import('node:module')).createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, HOUSE);
  const library = { Ava: ava, Card: card }, files = selfSiteFiles(library, 'card', { settingsOf: always(HOUSE) });
  if (!fs.existsSync(findChrome())) ok('Chrome is here to paint a covered ring in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({}), site = await serveSite(files);
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `${site.url}index.html`); await waitFor(tab, '!!window.ready', { timeout: 10000 });
      // (each drawn at the page's corner in turn: the pixel 1px in from its left edge, half way down, read off a screenshot)
      const at = async (name) => {
        const r = await call(tab, (name) => { const s = document.createElement('section'); s.style.cssText = 'position:fixed;left:0;top:0'; s.append(window.R[name]({})); document.getElementById('stage').replaceChildren(s);
          const b = (name === 'ava' ? s.firstElementChild : s.firstElementChild.firstElementChild).getBoundingClientRect(); return { x: b.left, y: b.top, h: b.height }; }, name);
        const img = png(Buffer.from(await screenshot(tab), 'base64')), o = (Math.round(r.y + r.h / 2) * img.width + Math.round(r.x) + 1) * img.channels;
        return [...img.data.subarray(o, o + 3)].join(',');
      };
      const own = await at('ava'), over = await at('card');
      ok('an inside ring a positioned child covers paints over the child in Chrome, on the toolkit\'s own markup and sheet', own === '255,0,255', own);
      ok('…and an instance\'s override of its colour paints in the new colour', over === '0,255,0', over);
    } finally { await browser.close(); await site.close(); }
  }
}
{ // the one graphic a placed drawing is made of, nested in its boxes: what a colour on its mark names
  const glyph = { kind: 'graphic', parent: 'box', background: 'C/icon', width: 4 };
  const g = markGlyph({ root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, 'box/glyph': glyph });
  ok('markGlyph: a drawing of boxes and one graphic names that graphic, the boxes it sits in, and each layer under the drawing',
    !!g && g.key === 'box/glyph' && g.up.join() === 'box' && g.layers.map(([k]) => k).join() === 'box,box/glyph', JSON.stringify(g));
  ok('…one at the root has no boxes above it, as before', markGlyph({ root: { kind: 'container' }, glyph: { kind: 'graphic', parent: 'root', background: 'C/icon' } }).up.length === 0);
  ok('…two graphics, text, a placed part, a graphic with no token fill, or a box that is no container name none: a colour there names no one layer',
    [{ ...{ root: {}, box: { kind: 'container', parent: 'root' } }, a: { kind: 'graphic', parent: 'box', background: 'C/a' }, b: { kind: 'graphic', parent: 'box', background: 'C/b' } },
      { root: {}, t: { kind: 'text', parent: 'root' }, a: { kind: 'graphic', parent: 'root', background: 'C/a' } },
      { root: {}, i: { kind: 'instance', parent: 'root' }, a: { kind: 'graphic', parent: 'root', background: 'C/a' } },
      { root: {}, a: { kind: 'graphic', parent: 'root' } },
      { root: {}, box: { kind: 'slot', parent: 'root' }, a: { kind: 'graphic', parent: 'box', background: 'C/a' } }].every((x) => markGlyph(x) === null));
}
{ // (2026-12-20) a mode the markup says on a mark is its drawing's layer's (data-modes-in): moved there, where the reading holds it
  const r = { anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', modes: { tone: 'warn', own: 'x' }, modesIn: 'tone=box%2Fglyph' }, 'mark/box': { kind: 'container', parent: 'mark' }, 'mark/box/glyph': { kind: 'graphic', parent: 'mark/box' } },
    variants: [{ when: { a: true }, set: { 'mark.modes': { tone: 'danger' }, 'mark.modesIn': 'tone=box%2Fglyph' } }, { when: { b: true }, set: { 'mark.modes': { own: 'y' } } },
      { when: { c: true }, add: { lone: { kind: 'instance', parent: 'root', modes: { tone: 'warn' }, modesIn: 'tone=box%2Fglyph' } } }] };
  ok('modesInside: a mode the markup says is a layer\'s inside the drawing goes to that layer, base and variant; one it does not, and a layer the reading lacks, stay on the mark',
    modesInside(r) && r.anatomy['mark/box/glyph'].modes.tone === 'warn' && JSON.stringify(r.anatomy.mark.modes) === '{"own":"x"}' && !('modesIn' in r.anatomy.mark)
    && r.variants[0].set['mark/box/glyph.modes'].tone === 'danger' && JSON.stringify(r.variants[0].set['mark.modes']) === '{}' && !('mark.modesIn' in r.variants[0].set)
    && r.variants[1].set['mark.modes'].own === 'y' && r.variants[2].add.lone.modes.tone === 'warn' && !('modesIn' in r.variants[2].add.lone), JSON.stringify(r));
}
{ // (2026-12-20, review) a variant never writes the base, a cleared modesIn says none, a set's modes replace the whole object
  const mk = (variants) => ({ anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', modes: { tone: 'warn', own: 'x' }, modesIn: 'tone=box%2Fglyph' }, 'mark/box': { kind: 'container', parent: 'mark' }, 'mark/box/glyph': { kind: 'graphic', parent: 'mark/box', modes: { other: 'o' } } }, variants });
  const a = mk([{ when: { a: true }, add: { mark: { kind: 'instance', parent: 'root', modes: { tone: 'danger' }, modesIn: 'tone=box%2Fglyph' } } },
    { when: { e: true }, add: { mark: { kind: 'instance', parent: 'root', modes: { own: 'z' } } } }]);
  modesInside(a);
  ok('modesInside: a variant\'s add of the mark moves its mode onto the base layer in that variant\'s set, never into the base; one without it clears the base\'s there',
    a.anatomy['mark/box/glyph'].modes.tone === 'warn' && JSON.stringify(a.variants[0].set['mark/box/glyph.modes']) === '{"other":"o","tone":"danger"}' && !('modes' in a.variants[0].add.mark)
    && JSON.stringify(a.variants[1].set['mark/box/glyph.modes']) === '{"other":"o"}' && a.variants[1].add.mark.modes.own === 'z', JSON.stringify(a));
  const b = mk([{ when: { b: true }, set: { 'mark.modes': { tone: 'danger', own: 'x' }, 'mark.modesIn': null } }]);
  modesInside(b);
  ok('modesInside: a variant that clears modesIn keeps its mark\'s modes on the mark, and the base\'s moved mode leaves the layer there',
    JSON.stringify(b.variants[0].set['mark.modes']) === '{"tone":"danger","own":"x"}' && JSON.stringify(b.variants[0].set['mark/box/glyph.modes']) === '{"other":"o"}' && !('mark.modesIn' in b.variants[0].set), JSON.stringify(b));
  const c = mk([{ when: { c: true }, set: { 'mark.modes': { tone: 'danger' } } }, { when: { d: true }, set: { 'mark.modes': { own: 'y' } } }]);
  modesInside(c);
  ok('modesInside: a variant\'s emptied mark modes stay an empty set; one dropping a moved key clears it on the layer; a layer\'s set keeps its other modes',
    JSON.stringify(c.variants[0].set['mark.modes']) === '{}' && JSON.stringify(c.variants[0].set['mark/box/glyph.modes']) === '{"other":"o","tone":"danger"}'
    && JSON.stringify(c.variants[1].set['mark.modes']) === '{"own":"y"}' && JSON.stringify(c.variants[1].set['mark/box/glyph.modes']) === '{"other":"o"}', JSON.stringify(c));
}
{ // (2026-12-20) the mark and its layers added by one variant, its mode set by a narrower one (an icon added by iconBefore, its mode set at iconBefore + isSelected): moved there too
  const r = { anatomy: { root: { kind: 'container' } }, variants: [
    { when: { i: true }, add: { mark: { kind: 'instance', parent: 'root', modesIn: 'tone=box%2Fglyph' }, 'mark/box': { kind: 'container', parent: 'mark' }, 'mark/box/glyph': { kind: 'graphic', parent: 'mark/box', modes: { other: 'o' } } } },
    { when: { i: true, s: true }, set: { 'mark.modes': { tone: 'sel' } } }, { when: { s: true }, set: { 'mark.modes': { tone: 'sel' } } }] };
  modesInside(r);
  ok('modesInside: a mode a narrower variant sets on a mark another variant adds goes to the layer that variant adds; where none holds, it stays on the mark',
    JSON.stringify(r.variants[1].set['mark/box/glyph.modes']) === '{"other":"o","tone":"sel"}' && JSON.stringify(r.variants[1].set['mark.modes']) === '{}'
    && r.variants[2].set['mark.modes'].tone === 'sel' && !('mark/box/glyph.modes' in r.variants[2].set), JSON.stringify(r));
}
{ // (review, 2026-12-20) a mode set by a variant that partly overlaps the one adding the mark lands at both their props
  // on the added mark: a layer at both, moving it to the glyph; an emptied set a partly overlapping set's modes would
  // come back through is kept
  const r = { anatomy: { root: { kind: 'container' } }, variants: [
    { when: { i: true }, add: { mark: { kind: 'instance', parent: 'root', modesIn: 'tone=box%2Fglyph' }, 'mark/box': { kind: 'container', parent: 'mark' }, 'mark/box/glyph': { kind: 'graphic', parent: 'mark/box', modes: { other: 'o' } } } },
    { when: { s: true }, set: { 'mark.modes': { tone: 'sel' } } }, { when: { i: true, s: true, t: true }, set: { 'mark.width': 3 } }] };
  modesInside(r);
  const w = r.variants.findIndex((v) => JSON.stringify(v.when) === '{"i":true,"s":true}');
  ok('modesInside: a mode set by a variant partly overlapping the one that adds the mark goes to its layer where both hold, a layer at both props put in before any narrower one',
    w === 2 && JSON.stringify(r.variants[w].set) === '{"mark.modes":{},"mark/box/glyph.modes":{"other":"o","tone":"sel"}}' && r.variants[1].set['mark.modes'].tone === 'sel', JSON.stringify(r.variants));
  const q = { anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', modes: { tone: 'warn' }, modesIn: 'tone=box%2Fglyph' }, 'mark/box': { kind: 'container', parent: 'mark' }, 'mark/box/glyph': { kind: 'graphic', parent: 'mark/box' } },
    variants: [{ when: { s: true }, set: { 'mark.modes': { own: 'y' } } }, { when: { i: true, t: true }, set: { 'mark.modes': { tone: 'danger' } } }] };
  modesInside(q);
  ok('…and an emptied set a partly overlapping variant\'s modes would come back through, once dropped, is kept; no layer is put in where none moves',
    JSON.stringify(q.variants[1].set['mark.modes']) === '{}' && q.variants[1].set['mark/box/glyph.modes'].tone === 'danger' && q.variants.length === 2, JSON.stringify(q.variants));
}
{ // (2026-12-20) the mark a held drawing's instance in its own colour, so no colour put its layers under it (a button's
  // chevron added by iconAfter=true, its glyph's mode set at iconAfter + isSelected): its drawing's layers put there, the mode on its glyph
  const chev = { component: 'Chev', props: {}, anatomy: { root: { kind: 'container', width: 16 }, box: { kind: 'container', parent: 'root', width: 16 }, 'box/glyph': { kind: 'graphic', parent: 'box', background: 'C/icon', collections: { 'C/icon': 'Col' }, width: 16, paths: [{ data: 'M0' }] } }, variants: [] };
  const mains = (nm) => (nm === 'Chev' ? chev : null), atP = (m) => m.anatomy;
  const read = () => ({ anatomy: { root: { kind: 'container' } }, variants: [
    { when: { i: true }, add: { mark: { kind: 'instance', parent: 'root', component: 'Chev', width: 12 } } },
    { when: { i: true, s: true }, set: { 'mark.modes': { tone: 'sel' }, 'mark.modesIn': 'tone=box%2Fglyph' } },
    { when: { j: true }, add: { other: { kind: 'instance', parent: 'root', component: 'Chev', modes: { tone: 'sel' }, modesIn: 'tone=elsewhere' } } }] });
  const r = read();
  modesInside(r, mains, atP);
  // (its glyph keeps the main's colour with the collections that name it: a token written per collection is no variable
  // without them, and the second leg drew the chevron black, 2026-12-20)
  ok('modesInside: a held drawing\'s mark with none of its layers under it gets them, scaled to the mark, its glyph in the main\'s own colour and collections, and a narrower variant\'s mode goes to the glyph the markup names; one naming no graphic of it stays on the mark',
    r.variants[0].add['mark/box/glyph'] && r.variants[0].add['mark/box/glyph'].width === 12 && JSON.stringify(r.variants[0].add['mark/box/glyph'].collections) === '{"C/icon":"Col"}' && !('paths' in r.variants[0].add['mark/box/glyph']) && r.variants[0].add['mark/box'].parent === 'mark'
    && JSON.stringify(r.variants[1].set['mark/box/glyph.modes']) === '{"tone":"sel"}' && !('mark.modes' in r.variants[1].set)
    && !('other/box' in r.variants[2].add) && r.variants[2].add.other.modes.tone === 'sel', JSON.stringify(r));
  const q = read();
  modesInside(q);
  ok('…with no library to read the drawing from, nothing is put down: the mode stays on the mark', q.variants[1].set['mark.modes'].tone === 'sel' && !('mark/box' in q.variants[0].add), JSON.stringify(q));
  // (review, 2026-12-20: a mark the reading colours states its colour there; its glyph laid down in the main's colour
  // too would say two, one the colour the code replaced)
  const flat = { component: 'Flat', props: {}, anatomy: { root: { kind: 'container' }, glyph: { kind: 'graphic', parent: 'root', background: 'C/icon', collections: { 'C/icon': 'Col' } } }, variants: [] };
  const both = (nm) => ({ Chev: chev, Flat: flat })[nm] || null;
  const fa = { anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Flat', background: 'C/inverse', modes: { tone: 'glyph' }, modesIn: 'tone=glyph' } }, variants: [] };
  const fb = { anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Chev', background: 'C/icon' } },
    variants: [{ when: { s: true }, set: { 'mark.background': 'C/inverse', 'mark.modes': { tone: 'sel' }, 'mark.modesIn': 'tone=box%2Fglyph' } }] };
  modesInside(fa, both, atP); modesInside(fb, both, atP);
  ok('…a mark the reading colours, in the base or a variant, keeps that colour alone: its glyph is laid down with no colour or collections of the main\'s',
    fa.anatomy['mark/glyph'] && fa.anatomy['mark/glyph'].modes.tone === 'glyph' && !('background' in fa.anatomy['mark/glyph']) && !('collections' in fa.anatomy['mark/glyph']) && fa.anatomy.mark.background === 'C/inverse'
    && fb.anatomy['mark/box/glyph'] && !('background' in fb.anatomy['mark/box/glyph']) && !('collections' in fb.anatomy['mark/box/glyph']) && fb.variants[0].set['mark/box/glyph.modes'].tone === 'sel', JSON.stringify([fa, fb]));
}
// how a page of a project's own cuts what a box holds, and stacks it: the computed style is Chrome's, never one written here
{ const fs = await import('node:fs'), { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), { walkPage } = await import('./from-code-page.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to walk a page of block boxes and clipped ones (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const walked = async (css, held) => { await navigate(tab, 'http://round-trip.test/', { html: `<!doctype html><style>body { margin: 0 } p { margin: 0 } .box { width: 200px; ${css} }</style><div id="stage"><div class="box">${held}</div></div>` });
        const raw = await walkPage(walkOf(call, tab, '.box'));
        return (raw || []).find((e) => e.parent == null) || {}; };
      const cuts = async (css) => { const r = await walked(`display: flex; ${css}`, '<i>A</i><i>B</i>'); return [r.overflow ?? null, (r.unsaid || []).filter((w) => /overflow/.test(w)).map((w) => /`([^`]+)`/.exec(w)[1])]; };
      // css-overflow-3 §3.1: clip cuts at the overflow clip edge, the padding box while overflow-clip-margin (§3.2) is 0; beside
      // visible it cuts one axis, which Figma's one clipsContent cannot say; beside hidden both are cut (the spec computes that
      // clip to hidden, Chrome 159 leaves it clip)
      const cut = []; for (const css of ['overflow: hidden', 'overflow: clip', 'overflow-x: clip', 'overflow-y: clip', 'overflow: clip hidden', 'overflow: visible', 'overflow: clip; overflow-clip-margin: 4px']) cut.push(await cuts(css));
      ok('a box that clips on both axes is read as one hidden is; on one axis, or past its edge, what is not held is said', JSON.stringify(cut) === JSON.stringify([['hidden', []], ['hidden', []], [null, ['overflow-x: clip']], [null, ['overflow-y: clip']], ['hidden', []], [null, []], ['hidden', ['overflow-clip-margin: 4px']]]), JSON.stringify(cut));
      // CSS 2 §9.4.1: a block container's block-level boxes stand one under the other; how far apart is their margins, collapsed
      // (§8.3.1), so it is measured between the boxes drawn
      const stacks = async (held, css = '') => { const r = await walked(css, held); return [r.layout ? [r.layout.direction, r.layout.gap, r.layout.padding ? r.layout.padding.top : 0] : null, (r.unsaid || []).filter((w) => /^`display/.test(w)).map((w) => w.replace(/^`display: block`: |; how it lays out what it holds is not read$/g, ''))]; };
      const p = (style, w = 'A') => `<p style="${style}">${w}</p>`;
      const read = []; for (const [held, css] of [[p('') + p('margin-top: 8px')], [p('margin-bottom: 12px') + p('margin: 8px 0') + p('margin-top: 12px')], [p('') + p(''), 'padding: 4px'], [p('') + '<i style="position: absolute">x</i>' + p('margin-top: 8px')]]) read.push(await stacks(held, css));
      ok('block boxes one under the other, as far apart each, are a column of the distance drawn, margins collapsed and a part out of the flow left out', JSON.stringify(read) === JSON.stringify([[['column', 8, 0], []], [['column', 12, 0], []], [['column', 0, 4], []], [['column', 8, 0], []]]), JSON.stringify(read));
      const said = []; for (const [held, css] of [['<b>One</b> <i>Two</i>'], [p('') + p('margin-top: 8px') + p('margin-top: 9px')], [p('') + 'loose' + p('')], ['<p style="float: left">A</p>' + p('')], [p('') + p('margin-left: 10px')], [p('') + p('position: relative; top: 4px')], [p('') + p('visibility: hidden') + p('')], [p('')], [p('margin-top: 6px') + p(''), 'padding: 4px'], [p('') + p(''), 'columns: 2']]) said.push(await stacks(held, css));
      ok('…and any other block box says why its layout is not read, none taken for it', said.every(([l, w]) => l === null && w.length === 1) && JSON.stringify(said.map(([, w]) => w[0])) === JSON.stringify(['it lays out inline content', 'its parts stand 8px, 9px apart', 'it lays out inline content', 'a part floats', 'a part stands off its start edge', 'a part is moved from its place', 'a part not drawn takes room', 'one part, so no distance between two', 'its first part stands 6px from its top', 'it lays out in columns']), JSON.stringify(said));
      const moved = []; for (const css of ['rotate: x 60deg', 'scale: 0.5', "offset-path: path('M0 0 L 10 10')", 'rotate: 90deg', 'scale: -1 1']) moved.push(await stacks(p('') + p(`margin-top: 30px; ${css}`)));
      ok('…nor where a part is turned out of the plane, sized or moved by a property of its own; one turned in the plane or mirrored is measured as laid out', JSON.stringify(moved) === JSON.stringify([...Array(3).fill([null, ['a part is moved from its place']]), ...Array(2).fill([['column', 30, 0], []])]), JSON.stringify(moved));
      ok('…a flex box and a box of words alone say nothing of it', JSON.stringify([await stacks(p('') + p(''), 'display: flex'), await stacks('Words')].map(([, w]) => w)) === '[[],[]]');
      tab.close();
    } finally { await browser.close(); }
  }
}
// the declaration a value came from, at a field no design can be held against (report 1c0af3e0): asked of the page's cascade
{ const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), { fieldsStated, statedOut } = await import('./from-code-boxes.mjs'), { statedSo } = await import('./eval-compare.mjs'), { authoredValue, authoredRule } = await import('../parity/external.mjs');
  if (!(await import('node:fs')).existsSync(findChrome())) ok('Chrome is here to ask a page what its rules write (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, `data:text/html,${encodeURIComponent('<!doctype html><style>.box{--c:pointer;display:flex;cursor:var(--c)}.a{flex:0 3 auto}.b{flex-shrink:2}</style><div class="box"><i class="a"></i><i class="b"></i><i class="c"></i></div><p class="bare">x</p>')}`);
      // (what a part is read as: each true at its element, and one read wrong beside it)
      const parts = { box: { cursor: 'pointer', gap: 4 }, a: { flexShrink: 3, cursor: 'pointer' }, b: { flexShrink: 2 }, c: { flexShrink: 1 }, bare: { cursor: 'auto' } };
      const read = async (anatomy) => { const out = new Map(); await fieldsStated(anatomy, out, { tab, call, styles: new Map(), at: (id) => `.${id}`, authoredValue, authoredRule }); return statedOut(out); };
      const got = await read(parts), fields = Object.entries(parts).flatMap(([id, e]) => Object.entries(e).filter(([k]) => k !== 'gap').map(([k, v]) => [`${id}.${k}`, v]));
      ok('each value read at a field Figma has none for keeps the rule it came from: a longhand, a shorthand, a variable, one inherited, CSS\'s initial where no rule writes it',
        fields.every(([at, v]) => statedSo(got, at, v)) && got['a.flexShrink'][0].from === 'css' && got['b.flexShrink'][0].selector === '.b' && got['c.flexShrink'][0].from === 'initial' && got['bare.cursor'][0].from === 'initial' && !('box.gap' in got), JSON.stringify(got));
      const wrong = { box: { cursor: 'wait' }, a: { flexShrink: 7 }, c: { flexShrink: 7 }, bare: { cursor: 'wait' }, gone: { cursor: 'wait' } }, no = await read(wrong);
      ok('…and one the page does not say, read wrong or of no element there, is stated by none', Object.entries(wrong).flatMap(([id, e]) => Object.entries(e).map(([k, v]) => [`${id}.${k}`, v])).every(([at, v]) => !statedSo(no, at, v)), JSON.stringify(no));
    } finally { await browser.close(); }
  }
}
// 2026-12-24 (S3, tables): a placed component that is no cell itself stands in a cell its row's markup writes round it
// (to-code cellOf, `[data-cell]`), a table's <td> or a list's <li>, and the reader took that cell for a layer the design
// never had. It is read as the layer it wraps: its place, its order and its size on the cell its row lays out.
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); };
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cells-')), repo = path.join(home, 'p'), comps = path.join(repo, 'figma-design-system', 'snapshot', 'components');
  try {
    put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
    put(path.join(repo, 'figma-design-system', 'snapshot', 'tokens.json'), {});
    put(path.join(repo, 'figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', components: { elements: { Rates: 'table', Steps: 'ul', Undo: 'button', Prices: 'table', Stock: 'table', Head: 'th', Sum: 'td' } }, code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n## Component kinds\n\n| Set | Kind | Part | Layers |\n|---|---|---|---|\n| Rates | table | table | body → body row group; row → row; name → cell; undo → cell; mark → cell |\n| Steps | list | list | one → item; two → item |\n| Undo | button | | |\n| Prices | table | table | heads → row; sums → row; total → cell |\n| Stock | table | table | plain → row; oak → cell; undo → cell; long → row; ash → cell; mark → cell |\n| Head | table | column header | |\n| Sum | table | cell | |\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    const inst = (parent, order, component, more = {}) => within(parent, order, { kind: 'instance', component, ...more });
    const drawings = {
      Undo: { anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 60, height: 20, background: '#00ff00' } } },
      Mark: { anatomy: { root: { kind: 'container', width: 30, height: 20, background: '#0000ff' } } },
      Rates: { anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 300, height: 'hug' }, body: within('root', 0, { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'fill', height: 'hug' }), row: within('body', 0, { kind: 'container', layout: { direction: 'row', gap: 8 }, width: 'fill', height: 'hug' }),
        name: within('row', 0, { kind: 'container', width: 100, height: 20, background: '#ff0000' }), undo: inst('row', 1, 'Undo', { width: 'fill' }), mark: inst('row', 2, 'Mark') } },
      Head: { anatomy: { root: { kind: 'container', width: 60, height: 20, background: '#eeeeee' } } }, Sum: { anatomy: { root: { kind: 'container', width: 40, height: 20, background: '#dddddd' } } },
      Prices: { anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 6 }, width: 300, height: 'hug' }, heads: within('root', 0, { kind: 'container', layout: { direction: 'row', gap: 8 }, width: 'fill', height: 'hug' }), plan: inst('heads', 0, 'Head', { width: 'fill' }), cost: inst('heads', 1, 'Head'),
        sums: within('root', 1, { kind: 'container', layout: { direction: 'row', gap: 8 }, width: 'fill', height: 'hug' }), sum: inst('sums', 0, 'Sum', { width: 'fill' }), total: inst('sums', 1, 'Sum') } },
      // (its first column as wide as its widest cell, which its rows take from the table's grid: to-code columnsOf)
      Stock: { anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 6 }, width: 300, height: 'hug' }, plain: within('root', 0, { kind: 'container', layout: { direction: 'row', gap: 8, crossAlign: 'start' }, width: 'fill', height: 'hug' }), oak: within('plain', 0, { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 'hug', height: 'hug' }), dot: inst('oak', 0, 'Mark'), undo: inst('plain', 1, 'Undo', { width: 'fill' }),
        long: within('root', 1, { kind: 'container', layout: { direction: 'row', gap: 8, crossAlign: 'start' }, width: 'fill', height: 'hug' }), ash: within('long', 0, { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 'hug', height: 'hug' }), act: inst('ash', 0, 'Undo'), mark: inst('long', 1, 'Mark', { width: 'fill' }) } },
      Steps: { anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 4 }, width: 200, height: 'hug' }, one: inst('root', 0, 'Undo', { width: 'fill' }), two: inst('root', 1, 'Mark') } },
    };
    for (const [name, d] of Object.entries(drawings)) { const f = name.toLowerCase(), r = d.anatomy.root;
      const under = (up) => Object.entries(d.anatomy).filter(([, e]) => e.parent === up).map(([id, e]) => ({ name: id[0].toUpperCase() + id.slice(1), type: e.component ? 'INSTANCE' : 'FRAME', w: 30, h: 20, ...(e.component ? { component: e.component } : { children: under(id) }) }));
      put(path.join(comps, f, 'contract.json'), { contract: 1, component: name, props: {}, variants: [], ...d });
      put(path.join(comps, f, 'figma.json'), { name, id: `1:${name.length}${name.charCodeAt(0)}`, page: 'P', description: '', props: {}, key: `k-${f}`, default: { name, type: 'COMPONENT', w: r.width, h: 20, sizing: 'FIXED/HUG', children: under('root') }, variants: [] }); }
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read cells in (none found: install Chrome, the toolkit\'s one browser)', false);
    else for (const [f, name, expect] of [['rates', 'a table\'s cell', { ids: 'root,body,body/row,body/row/name,body/row/undo,body/row/mark', at: { 'body/row/undo': ['body/row', 'fill', 20], 'body/row/mark': ['body/row', 30, 20] } }], ['steps', 'a list\'s item', { ids: 'root,one,two', at: { one: ['root', 'fill', 20], two: ['root', 30, 20] } }], ['prices', 'a table\'s cell in a row straight in its table', { ids: 'root,heads,plan,cost,sums,sum,total', gap: 6, at: { plan: ['heads', 'fill', 20], cost: ['heads', 60, 20], sum: ['sums', 'fill', 20], total: ['sums', 40, 20] } }], ['stock', 'a table\'s cell in a row that takes its columns from the table\'s grid', { ids: 'root,plain,plain/oak,plain/oak/dot,undo,long,long/ash,long/ash/undo,mark', like: true, at: { undo: ['plain', 'fill', 20], mark: ['long', 'fill', 20] } }]]) {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', f, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${f}.json`), a = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy : {};
      ok(`${name} written round a placed component is read as the component it wraps, its place and size on the cell: no layer the design never had`, r.status === 0 && Object.keys(a).join() === expect.ids && (!expect.like || (a.root.layout.gap === 6 && a.root.layout.direction === 'column' && ['plain', 'long'].every((k) => a[k].layout.direction === 'row' && a[k].layout.gap === 8 && a[k].width === 'fill') && ['plain/oak', 'long/ash'].every((k) => a[k].width === 'hug' && a[k].height === 'hug') && !Object.values(a).some((e) => e.columns || e.cell))) && (!expect.gap || (a.root.layout.gap === expect.gap && a.sums.parent === 'root' && a.sums.order === 1)) && Object.entries(expect.at).every(([id, [parent, width, height]]) => a[id].kind === 'instance' && a[id].parent === parent && a[id].width === width && a[id].height === height), JSON.stringify([r.status, a, r.stderr.slice(-600)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
passed();
