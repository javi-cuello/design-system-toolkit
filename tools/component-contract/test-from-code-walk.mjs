#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: how a page is walked: layers, their order and what paints over what, cuts, scrolling boxes (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { pxOf, saysNothing, styleOf, put, styledAt, walkOf } from './fixtures/page-stand-ins.mjs';
import { onPage } from './fixtures/on-page.mjs';
import { stackBox as box, stacksAt as z, fixedTrack as track } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { cornerOf, zeroTokens, textTypeSource } from './from-code.mjs';
import { toCss } from './to-code.mjs';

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
// …and the walk itself over that markup, the page a stand-in that computes what each element is given here (no browser)
{
  const { walkPage } = await import('./from-code-page.mjs'), { kebab } = await import('./oracle-dom.mjs');
  const BASE = { display: 'block', position: 'static', visibility: 'visible', opacity: '1', order: '0', zIndex: 'auto', contain: 'none', overflowX: 'visible', overflowY: 'visible', transform: 'none', translate: 'none', rotate: 'none', scale: 'none', perspective: 'none', filter: 'none', backdropFilter: 'none', willChange: 'auto', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', outlineStyle: 'none', outlineWidth: '0px', content: 'normal', mixBlendMode: 'normal', maskImage: 'none', clipPath: 'none', direction: 'ltr', flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'normal', alignItems: 'normal', alignContent: 'normal', columnGap: 'normal', rowGap: 'normal', cursor: 'auto', width: 'auto', height: 'auto', transitionDuration: '0s', animationName: 'none', backgroundBlendMode: 'normal', aspectRatio: 'auto', isolation: 'auto', color: 'rgb(0, 0, 0)', float: 'none', cssFloat: 'none',
    ...Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((k) => [[`border${k}Width`, '0px'], [`border${k}Style`, 'none'], [`border${k}Color`, 'rgb(0, 0, 0)'], [`padding${k}`, '0px'], [`margin${k}`, '0px']])), ...Object.fromEntries(['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => [`border${k}Radius`, '0px'])) };
  const styleOf = (n, pseudo) => { const st = { ...BASE, ...(pseudo ? {} : n.css) }; st.overflow = st.overflowX === st.overflowY ? st.overflowX : `${st.overflowX} ${st.overflowY}`; return new Proxy(st, { get: (o, p) => (p === 'getPropertyValue' ? (k) => Object.entries(o).find(([q]) => kebab(q) === k)?.[1] ?? '' : p === 'length' ? 0 : o[p] ?? '') }); };
  const el = (cls, css, rect, attrs = {}, kids = []) => {
    const at = { ...(cls && { class: cls }), ...attrs }, n = { nodeType: 1, tagName: 'DIV', localName: 'div', css, childNodes: kids, children: kids, childElementCount: kids.length, firstElementChild: kids[0] || null, firstChild: kids[0] || null, classList: cls ? [cls] : [], className: cls, textContent: '', hidden: false, style: {}, isConnected: true, parentElement: null, ownerDocument: { styleSheets: [], getAnimations: always([]) }, getAnimations: always([]), attributes: [],
      hasAttribute: (a) => a in at, getAttribute: (a) => at[a] ?? null, setAttribute: (a, v) => { at[a] = String(v); }, removeAttribute: (a) => { delete at[a]; }, get attributes() { return Object.entries(at).map(([name, value]) => ({ name, value })); }, getBoundingClientRect: () => { const [x, y, w, h] = rect; return { left: x, top: y, right: x + w, bottom: y + h, x, y, width: w, height: h }; }, getClientRects: () => [rect],
      contains: (m) => { for (let q = m; q; q = q.parentElement) if (q === n) return true; return false; }, matches: always(false), getRootNode: saysNothing, closest: always(null), querySelector: always(null), querySelectorAll: always([]), scrollWidth: rect[2], clientWidth: rect[2], scrollHeight: rect[3], clientHeight: rect[3] };
    kids.forEach((c) => { c.parentElement = n; }); return n;
  };
  const walkAll = (call, tab) => walkPage(walkOf(call, tab, '.held', { partClass: '^held__(.+)$' }));
  const read = async (root) => {
    const stage = el('stage', {}, [0, 0, 400, 400], {}, [root]), had = ['document', 'getComputedStyle', 'CSS', 'Node'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
    const put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
    put('document', { querySelector: (q) => (q === '.held' ? root : q === '#stage' ? stage : null), querySelectorAll: always([]), body: stage, documentElement: stage, activeElement: null, styleSheets: [], createRange: () => ({ selectNodeContents() {}, getBoundingClientRect: () => ({ width: 0, height: 0 }) }) });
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

passed();
