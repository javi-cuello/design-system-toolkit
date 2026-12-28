#!/usr/bin/env node
// tools/component-contract/from-code.mjs, read in Chrome: text and marks: hanging punctuation, paragraphs, alignment, blends, widths, padding, smoothing, rings and cells (test-from-code.mjs holds the pure parts).
import './fixtures/own-lock.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { within } from './fixtures/cases.mjs';
import { put, walkOf, varOf } from './fixtures/page-stand-ins.mjs';
import { stackBox as box, stacksAt as z, fixedTrack as track } from '../shared/fixtures/placed.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

import { wordNodes, MARK_FIELDS, flowOf, paddingOf, wordsAsDrawn, designTokenFor, asFigma, cornerOf, cornersOf, wordsOf, rootSaysWidth, varWidthOn, textTypeSource, typedText, paddingWritten, paddingRead, childrenMeet, readCleared, alignedOf, opacityRead, squareCorner, ownPaddingRead } from './from-code.mjs';
import { cssName } from '../tokens/names.mjs';
import { toCss } from './to-code.mjs';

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
  const dec = (c) => declarations({ kind: 'text', typography: 'literal 10/10 regular sans-serif', autoResize: 'none', height: 40, ...c }, {}, { token: varOf, textStyle: always([]) });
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
    const sheet = toCss(c, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: always(null) });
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
// (to-code cellOf, `[data-part-cell]`), a table's <td> or a list's <li>, and the reader took that cell for a layer the design
// never had. It is read as the layer it wraps: its place, its order and its size on the cell its row lays out.
{ const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
  const { findChrome } = await import('../shared/cdp.mjs');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cells-')), repo = path.join(home, 'p'), comps = path.join('figma-design-system', 'snapshot', 'components');
  // (each path is the project's own, written under its folder in the temp one)
  const put = (f, x) => { const at = path.join(repo, f); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, typeof x === 'string' ? x : JSON.stringify(x)); };
  try {
    put(path.join('snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
    put(path.join('styles', '_tokens.scss'), ':root { --size-cap: 320px; --size-pin: 24px; --size-arm: 44px; }\n');
    put(path.join('figma-design-system', 'snapshot', 'tokens.json'), { collections: { Size: { modes: ['V'], defaultMode: 'V', values: { V: { 'size/cap': 320, 'size/pin': 24, 'size/arm': 44 } }, types: { 'size/cap': 'FLOAT', 'size/pin': 'FLOAT', 'size/arm': 'FLOAT' } } } });
    put(path.join('figma-design-system', 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', components: { elements: { Rates: 'table', Steps: 'ul', Undo: 'button', Prices: 'table', Stock: 'table', Head: 'th', Sum: 'td' } }, code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n## Component kinds\n\n| Set | Kind | Part | Layers |\n|---|---|---|---|\n| Rates | table | table | body → body row group; row → row; name → cell; undo → cell; mark → cell |\n| Steps | list | list | one → item; two → item |\n| Undo | button | | |\n| Prices | table | table | heads → row; sums → row; total → cell |\n| Stock | table | table | plain → row; oak → cell; undo → cell; long → row; ash → cell; mark → cell |\n| Head | table | column header | |\n| Sum | table | cell | |\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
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
      Steps: { anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 4 }, width: 200, height: 'hug' }, one: inst('root', 0, 'Undo', { width: 'fill', maxWidth: 'size/cap' }), two: inst('root', 1, 'Mark'), three: inst('root', 2, 'Pin'), four: inst('root', 3, 'Pin', { width: 'size/arm', rotation: 90 }) } },
      Pin: { anatomy: { root: { kind: 'container', width: 'size/pin', height: 20, background: '#00ffff' } } },
    };
    for (const [name, d] of Object.entries(drawings)) { const f = name.toLowerCase(), r = d.anatomy.root;
      const under = (up) => Object.entries(d.anatomy).filter(([, e]) => e.parent === up).map(([id, e]) => ({ name: id[0].toUpperCase() + id.slice(1), type: e.component ? 'INSTANCE' : 'FRAME', w: 30, h: 20, ...(e.component ? { component: e.component } : { children: under(id) }) }));
      put(path.join(comps, f, 'contract.json'), { contract: 1, component: name, props: {}, variants: [], ...d });
      put(path.join(comps, f, 'figma.json'), { name, id: `1:${name.length}${name.charCodeAt(0)}`, page: 'P', description: '', props: {}, key: `k-${f}`, default: { name, type: 'COMPONENT', w: r.width, h: 20, sizing: 'FIXED/HUG', children: under('root') }, variants: [] }); }
    if (!fs.existsSync(findChrome())) ok('Chrome is here to read cells in (none found: install Chrome, the toolkit\'s one browser)', false);
    else for (const [f, name, expect] of [['rates', 'a table\'s cell', { ids: 'root,body,body/row,body/row/name,body/row/undo,body/row/mark', at: { 'body/row/undo': ['body/row', 'fill', 20], 'body/row/mark': ['body/row', 30, 20] } }], ['steps', 'a list\'s item', { ids: 'root,one,two,three,four', at: { one: ['root', 'fill', 20], two: ['root', 30, 20], three: ['root', 'size/pin', 20], four: ['root', 'size/arm', 20] }, max: 'size/cap' }], ['prices', 'a table\'s cell in a row straight in its table', { ids: 'root,heads,plan,cost,sums,sum,total', gap: 6, at: { plan: ['heads', 'fill', 20], cost: ['heads', 60, 20], sum: ['sums', 'fill', 20], total: ['sums', 40, 20] } }], ['stock', 'a table\'s cell in a row that takes its columns from the table\'s grid', { ids: 'root,plain,plain/oak,plain/oak/dot,undo,long,long/ash,long/ash/undo,mark', like: true, at: { undo: ['plain', 'fill', 20], mark: ['long', 'fill', 20] } }]]) {
      const r = spawnSync(process.execPath, [new URL('./from-code.mjs', import.meta.url).pathname, '--project', 'p', f, '--self'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(repo, 'figma-design-system', 'round-trip', 'self', 'from-code', `${f}.json`), a = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).contract.anatomy : {};
      ok(`${name} written round a placed component is read as the component it wraps, its place and size on the cell: no layer the design never had`, r.status === 0 && Object.keys(a).join() === expect.ids && (!expect.max || a.one.maxWidth === expect.max) && (!expect.like || (a.root.layout.gap === 6 && a.root.layout.direction === 'column' && ['plain', 'long'].every((k) => a[k].layout.direction === 'row' && a[k].layout.gap === 8 && a[k].width === 'fill') && ['plain/oak', 'long/ash'].every((k) => a[k].width === 'hug' && a[k].height === 'hug') && !Object.values(a).some((e) => e.columns || e.cell))) && (!expect.gap || (a.root.layout.gap === expect.gap && a.sums.parent === 'root' && a.sums.order === 1)) && Object.entries(expect.at).every(([id, [parent, width, height]]) => a[id].kind === 'instance' && a[id].parent === parent && a[id].width === width && a[id].height === height), JSON.stringify([r.status, a, r.stderr.slice(-600)]));
    }
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}

passed();
