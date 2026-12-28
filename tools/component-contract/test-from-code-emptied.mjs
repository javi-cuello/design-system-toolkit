#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: snapped outlines, mirrored frames, emptied groups, contents hosts and literal text (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import { isDeepStrictEqual } from 'node:util';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { within } from './fixtures/cases.mjs';
import { put, varOf, declared } from './fixtures/page-stand-ins.mjs';
import { stackBox as box, stacksAt as z } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { lengthAt, snappedOffset, asFigma, textTypeSource, typedText } from './from-code.mjs';
import { CSS_WIDE } from '../shared/web-names.mjs';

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
      await (await import('./from-code-page.mjs')).readSizes({ authoredWidth: (await import('../parity/external.mjs')).authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw: near, rawWith: near, styles: new Map(), readCut: async () => {}, lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: { 'hug/rip': ['block', 'block'] }, layoutOf: always(null), mainOf: always(null), writtenRoom: async () => 55.34, positionedUp: async () => true,
        insets: { 'hug/rip': { x: 14, y: 0, end: -14, bottom: 10, drawn: { x: 13.84, y: 0, end: -13.84, bottom: 10 } } } });
      ok('…and a scaled part whose share is not worked out takes both its edges off the page as drawn', near[1].constraints.horizontal === 'scale' && near[1].absolute.x === 13.84 && near[1].absolute.end === -13.84, JSON.stringify(near[1]));
      // (2026-12-24, a review: a far edge written as a share, its point the walk's own: both off the page as drawn, never the far one off the whole px)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>[data-contract-id="hug/pin"] { position: absolute; right: 10%; width: 10px; top: 0; height: 10px }</style><div data-contract-id="hug" style="position: relative; width: 55.34px; height: 20px"><i data-contract-id="hug/pin"></i></div>' });
      const pin = [{ id: 'hug', kind: 'container', width: 55.34, height: 20 }, { id: 'hug/pin', parent: 'hug', kind: 'container', width: 10, height: 10, absolute: { x: 39.81, y: 0 } }];
      await (await import('./from-code-page.mjs')).readSizes({ authoredWidth: (await import('../parity/external.mjs')).authoredWidth, call, L: { tab }, notes: [], A: { add() {} }, raw: pin, rawWith: pin, styles: new Map(), readCut: async () => {}, lengthOf: always(null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: { 'hug/pin': ['block', 'block'] }, layoutOf: always(null), mainOf: always(null), writtenRoom: async () => 55.34, positionedUp: async () => true,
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
      const css = declared;
      const browser = await launch({});
      try {
        const tab = await attach(await newPage(browser.endpoint));
        const own = [];
        for (const q of [both, last]) {
          const Q = { kind: 'graphic', width: 100, height: 50, radius: 4, absolute: { x: 0, y: 0 }, border: { color: q, align: 'outside', width: 2 } }, dq = declarations(Q, { pseudo: true }, { token: varOf, textStyle: always([]) });
          await navigate(tab, 'http://conic-ring.test/', { html: `<!doctype html><style>#r{position:absolute;box-sizing:border-box;width:${Q.width}px;height:${Q.height}px;${css(dq.decls)}} #r::after{${css(dq.after || [])}}</style><body style="margin:0"><div id="r"></div>` });
          const oq = await call(tab, () => { const n = document.getElementById('r'), s = getComputedStyle(n), f = getComputedStyle(n, '::after');
            return { image: f.backgroundImage, left: parseFloat(f.left), padLeft: parseFloat(f.paddingLeft), padTop: parseFloat(f.paddingTop), transform: f.transform, w: parseFloat(s.width), h: parseFloat(s.height) }; });
          own.push([q, oq, angularRingRead(oq, oq.w, oq.h)]);
        }
        ok('…and the stops a paint has at 0 and 1 in one colour read back whole in Chrome, never taken for the seam the writer adds',
          own.every(([q, , b]) => !!b && JSON.stringify(b.color.stops) === JSON.stringify(q.stops)) && !/\) [\d.]+deg/.test(own[0][1].image) && /\) 0deg,/.test(own[1][1].image) && !/ 360deg/.test(own[1][1].image), JSON.stringify(own));
      const P = { kind: 'graphic', width: 173.294464, height: 88.403587, radius: 7.8, absolute: { x: 0, y: 0 }, border: { color: [paint, paint], align: 'outside', width: 2 } };
      const d = declarations(P, { pseudo: true }, { token: varOf, textStyle: always([]) });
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
      const cssOf = (c) => declarations({ kind: 'text', ...c }, {}, { token: varOf, textStyle: always([]) }).decls.map(([p, v]) => `${p}: ${v}`).join('; ');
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

passed();
