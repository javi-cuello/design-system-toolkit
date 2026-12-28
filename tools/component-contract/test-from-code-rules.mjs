#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: rules and rings read from a sheet, the self page, and pointer and focus states forced in Chrome (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import { sourceOf } from './source-of.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { varOf, declared } from './fixtures/page-stand-ins.mjs';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { stackBox as box, stacksAt as z } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { wordNodes, paddingOf, wordsAsDrawn, axisValueOf } from './from-code.mjs';
import { cssName } from '../tokens/names.mjs';
import { toCss } from './to-code.mjs';
import { propsOf } from './to-markup-props.mjs';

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
    const names = { token: varOf, textStyle: always([]) };
    const style = declared;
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
    const names = { token: varOf, textStyle: always([]) };
    const style = declared;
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
        const parts = partsById(() => stored, '#stage'), sels = swappedLayers(pick, { partsOf: always(null), swapPartsOf: always(parts) }, 'pick');
        ok('a placed component\'s swapped layers are found by id where two parts share a stored path, and none for a contract that cannot be drawn', Object.keys(stored.layers).filter((k) => /Value/.test(k)).length === 1 && parts.value !== parts.valueTyped && ['late', 'early', 'shared'].every((l) => sels[l]) && partsById(() => selfMapping(null, { library }), '#stage') === null);
        ok('a governed reading, which has no writer\'s ids, takes no swapped layers: the first glyph drawn stands there',
          Object.keys(swappedLayers(pick, { partsOf: () => parts }, 'pick')).length === 0);
        const p = await open(selfSiteFiles(library, 'contact-card', { tokensCss }));
        try {
          const got = await call(p.tab, ([drawnSrc, ownSrc, sels]) => {
            const el = (id, icon) => { const m = sels[id].match(/\[data-part="?([^"\]]+)"?\]/g).pop(); return `<i ${m.slice(1, -1)} data-icon="${icon}">${icon === 'Home' ? '<svg data-own-icon></svg>' : ''}</i>`; };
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
  const files = selfSiteFiles({ Box: box, Tag: tag, Button: button }, 'box', { settingsOf: always(own) });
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
  const library = { Card: card, Button: btn }, files = selfSiteFiles(library, 'card', { settingsOf: always(own) });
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

passed();
