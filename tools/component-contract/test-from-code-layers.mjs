#!/usr/bin/env node
// tools/component-contract/from-code.mjs: what a reading says of a layer inside another: a mark's own colour, given to the
// graphic it draws, and the stacking of the layers a box holds. In Chrome only where a case names it.
// Run: node tools/component-contract/test-from-code-layers.mjs
import { createRequire } from 'node:module';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { thrown, heard as listen } from './fixtures/cases.mjs';
import { attrsOf, boxed, laidOut } from './fixtures/page-stand-ins.mjs';
import { same as sameJson } from './read-cache.mjs';
import { markColourInside, modesInside, stackLikeDesign, stackPaths, statedIn, unplacedIn, placedLayoutOf } from './from-code.mjs';
import { withDrawnWords } from './from-code-sources.mjs';
import { toCss } from './to-code.mjs';
const derive = createRequire(import.meta.url)('./derive.cjs'), { expand, byComponentName } = derive;
{ // a colour read on a mark that is a held drawing's instance goes to the graphic inside its boxes, where the design says it
  const warn = { component: 'Warn', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', width: 15 }, 'box/glyph': { kind: 'graphic', parent: 'box', background: 'C/icon', width: 15, paths: [{ data: 'M0' }], constraints: { horizontal: 'scale' }, absolute: { x: 0, y: 0 } } }, variants: [] };
  const flat = { component: 'Flat', props: {}, anatomy: { root: { kind: 'container' }, glyph: { kind: 'graphic', parent: 'root', background: 'C/icon' } }, variants: [] };
  const mains = (nm) => ({ Warn: warn, Flat: flat })[nm] || null, byPart = ({ anatomy }) => anatomy;
  const read = () => ({ anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root' }, 'icon/mark': { kind: 'instance', parent: 'icon', component: 'Warn', background: 'C/inverse', collections: { 'C/inverse': 'Color' } }, 'icon/flat': { kind: 'instance', parent: 'icon', component: 'Flat', background: 'C/inverse' } }, variants: [] });
  const r = read(), moved = markColourInside(r, mains, byPart);
  ok('markColourInside: a mark of a drawing whose graphic sits in a box says its colour on that graphic, the box beside it, and none on itself',
    moved && !('background' in r.anatomy['icon/mark']) && !r.anatomy['icon/mark'].collections && r.anatomy['icon/mark/box/glyph'].background === 'C/inverse' && r.anatomy['icon/mark/box/glyph'].parent === 'icon/mark/box'
    && r.anatomy['icon/mark/box'].parent === 'icon/mark' && r.anatomy['icon/mark/box/glyph'].collections['C/inverse'] === 'Color' && !r.anatomy['icon/mark/box/glyph'].paths && !r.anatomy['icon/mark/box/glyph'].constraints && !r.anatomy['icon/mark/box/glyph'].absolute, JSON.stringify(r.anatomy));
  ok('…a graphic at the root keeps the colour on the mark, as read before', r.anatomy['icon/flat'].background === 'C/inverse' && !r.anatomy['icon/flat/glyph']);
  const same = read(); same.anatomy['icon/mark'].background = 'C/icon';
  ok('…a colour the drawing already draws its graphic in is no override, left as read', !markColourInside(same, mains, byPart) && same.anatomy['icon/mark'].background === 'C/icon');
  const had = read(); had.anatomy['icon/mark/box/glyph'] = { kind: 'graphic', parent: 'icon/mark', background: 'C/own' };
  ok('…and a mark with layers read under it already is left as read', !markColourInside(had, mains, byPart) && had.anatomy['icon/mark'].background === 'C/inverse');
  // (2026-12-19: a 16 drawing's mark read at a 12 box draws its layers at 12/16, as to-markup's markSays says them on
  // the mark: the layers taken down to the instance at that scale, never at the drawing's own size)
  const scaled = read(); warn.anatomy.root.width = 20; warn.anatomy.root.height = 20; warn.anatomy.box.height = 15; warn.anatomy['box/glyph'].height = 15;
  Object.assign(scaled.anatomy['icon/mark'], { width: 16, height: 12 }); markColourInside(scaled, mains, byPart);
  const unsized = read(); markColourInside(unsized, mains, byPart);
  delete warn.anatomy.root.width; delete warn.anatomy.root.height; delete warn.anatomy.box.height; delete warn.anatomy['box/glyph'].height;
  { const { lengthsAt } = await import('./from-code.mjs'), at = (b, kx, ky) => { const r = lengthsAt({ border: b }, kx, ky); return JSON.stringify([r.at.border, r.unsaid]); }, b = { color: 'Line', width: 1, dash: [4, 2] };
    const got = [at(b, 2, 2), at(b, 2, 3), at({ color: 'Line', dash: [4, 2] }, 2, 2), at({ ...b, dash: 'dashed' }, 2, 2), at(b, 1, 1)].join(' ');
    ok('a stroke\'s dash is scaled as its width is, unsaid with it where the box is scaled unevenly; one stated as dashed holds no length', got === '[{"color":"Line","width":2,"dash":[8,4]},[]] [null,["border","dash"]] [{"color":"Line","dash":[8,4]},[]] [{"color":"Line","width":2,"dash":"dashed"},[]] [null,[]]', got);
    const more = lengthsAt({ shadow: { layers: [{ blur: 4 }] }, vertexRadii: [[0, 0, 2]] }, 2, 2).unsaid.join();
    ok('…and a shadow and a vector\'s own corners, whose lengths no field here scales, are named', more === 'shadow,vertexRadii', more); }
  ok('…a mark read at another box than the drawing\'s root draws each layer at that box\'s share of it, each axis its own; a box unread keeps the drawing\'s own',
    scaled.anatomy['icon/mark/box'].width === 12 && scaled.anatomy['icon/mark/box'].height === 9 && scaled.anatomy['icon/mark/box/glyph'].width === 12 && scaled.anatomy['icon/mark/box/glyph'].height === 9
    && unsized.anatomy['icon/mark/box/glyph'].width === 15, JSON.stringify([scaled.anatomy, unsized.anatomy['icon/mark/box/glyph']]));
  // (report 7a87da33: the whole drawing is drawn at its mark's box, so every length of each layer is at that box's share
  // of the drawing, in every combination that moves the box, and a box the reading cannot say is said, never guessed)
  { const pad = { component: 'Pad', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 },
      box: { kind: 'container', parent: 'root', width: 16, height: 16, radius: 4, border: { color: 'C/line', width: 1 }, layout: { direction: 'row', gap: 2, padding: { top: 1, end: 2, bottom: 1, start: 2 } } },
      'box/glyph': { kind: 'graphic', parent: 'box', background: 'C/icon', width: 12, height: 14 } }, variants: [] };
    const tok = structuredClone(pad); tok.component = 'Tok'; tok.anatomy.box.layout.padding.start = 'Space/2';
    const ms = (nm) => ({ Pad: pad, Tok: tok })[nm] || null;
    const mk = (o, up = {}, variants = []) => ({ anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root', ...up }, 'icon/mark': { kind: 'instance', parent: 'icon', component: 'Pad', background: 'C/inverse', ...o } }, variants });
    const go = (r) => { const said = []; markColourInside(r, ms, byPart, said); modesInside(r, ms, byPart, said); const b = r.anatomy['icon/mark/box'], g = r.anatomy['icon/mark/box/glyph'];
      return { said, r, base: b && [b.width, b.height, b.radius, b.border.width, b.layout.gap, Object.values(b.layout.padding), g.width, g.height] }; };
    const at = (k) => [16 * k, 16 * k, 4 * k, k, 2 * k, [k, 2 * k, k, 2 * k], 12 * k, 14 * k], is = sameJson;
    const big = go(mk({ width: 16, height: 16 }, {}, [{ when: { size: 'l' }, set: { 'icon/mark.width': 32, 'icon/mark.height': 32 } }])), s = big.r.variants[0].set;
    ok('a mark with padding, at a second size, reads its widths, heights, padding, gap, radius and stroke at that size in its variant', is(big.base, at(1)) && !big.said.length
      && is([s['icon/mark/box.width'], s['icon/mark/box.height'], s['icon/mark/box.radius'], (s['icon/mark/box.border'] || {}).width, (s['icon/mark/box.layout'] || {}).gap, Object.values((s['icon/mark/box.layout'] || {}).padding || {}), s['icon/mark/box/glyph.width'], s['icon/mark/box/glyph.height']], at(2))
      && s['icon/mark/box.border'].color === 'C/line' && s['icon/mark/box.layout'].direction === 'row', JSON.stringify(big));
    const half = go(mk({ width: 8, height: 8 }));
    ok('…and at another size in the base, each at that share', is(half.base, at(0.5)) && !half.said.length, JSON.stringify(half));
    const fill = go(mk({ width: 'fill', height: 'fill' }, { width: 40, height: 40, layout: { padding: { top: 4, end: 4, bottom: 4, start: 4 } } }, [{ when: { size: 's' }, set: { 'icon.width': 16, 'icon.height': 16 } }]));
    ok('…one that fills its box is drawn at the box\'s room between its padding, in each variant that resizes the box', is(fill.base, at(2)) && !fill.said.length && fill.r.variants[0].set['icon/mark/box.width'] === 8 && fill.r.variants[0].set['icon/mark/box.radius'] === 2, JSON.stringify(fill));
    const lost = go(mk({ width: 'fill', height: 16 }));
    ok('…one that fills a box of no known room keeps the drawing\'s own size, said', is(lost.base, at(1)) && lost.said.length === 1 && /icon\/mark: its width fills a box whose room is not known/.test(lost.said[0]), JSON.stringify(lost));
    const oneWay = go(mk({ width: 32, height: 16 }));
    ok('…a box scaled unevenly scales each axis its own, its corner and stroke said', is(oneWay.base, [32, 16, 4, 1, 4, [1, 4, 1, 4], 24, 14]) && oneWay.said.some((x) => /radius, border/.test(x)), JSON.stringify(oneWay));
    const named = go(mk({ component: 'Tok', width: 32, height: 32 }));
    ok('…and a length a token names keeps the token, said', named.r.anatomy['icon/mark/box'].layout.padding.start === 'Space/2' && named.r.anatomy['icon/mark/box'].layout.padding.end === 4 && named.said.some((x) => /padding/.test(x)), JSON.stringify(named));
    const added = mk({}, {}, []); const m0 = { ...added.anatomy['icon/mark'], width: 16, height: 16 }; delete added.anatomy['icon/mark'];
    added.variants = [{ when: { after: true }, add: { 'icon/mark': m0 } }, { when: { size: 'l' }, set: { 'icon/mark.width': 32, 'icon/mark.height': 32 } }, { when: { after: false, size: 's' }, set: { 'icon/mark.width': 8 } }];
    const on = go(added);
    ok('…a mark a variant adds is resized by a variant that holds with it, and by none that cannot', on.r.variants[0].add['icon/mark/box'].width === 16 && on.r.variants[1].set['icon/mark/box.width'] === 32 && !('icon/mark/box.width' in on.r.variants[2].set), JSON.stringify(on));
    const two = go(mk({ width: 'fill', height: 16 }, { width: 24, layout: { padding: { top: 0, end: 4, bottom: 0, start: 4 } } }, [{ when: { a: true }, set: { 'icon.width': 40 } }, { when: { b: true }, set: { 'icon.layout': { padding: { top: 0, end: 0, bottom: 0, start: 0 } } } }]));
    ok('…and two variants that each move the box and can hold at once are said, where the reading states neither\'s size', two.r.variants[0].set['icon/mark/box.width'] === 32 && two.r.variants[1].set['icon/mark/box.width'] === 24 && two.said.some((x) => /hold at once/.test(x)), JSON.stringify(two)); }
  const other = read(); delete other.anatomy['icon/mark'].collections; warn.anatomy['box/glyph'].collections = { 'C/icon': 'Main colours' };
  markColourInside(other, mains, byPart); delete warn.anatomy['box/glyph'].collections;
  ok('…the graphic keeps none of its main\'s collections, which name the main\'s own colour, not the one read', !other.anatomy['icon/mark/box/glyph'].collections, JSON.stringify(other.anatomy['icon/mark/box/glyph']));
  const varied = read(); varied.variants = [{ when: { tone: 'warn' }, set: { 'icon/mark.background': 'C/warn', 'icon/mark.collections': { 'C/warn': 'Color' }, 'icon/flat.background': 'C/warn' } }];
  markColourInside(varied, mains, byPart);
  const vs = varied.variants[0].set;
  ok('…a variant\'s colour on a mark whose colour went inside goes to the same graphic, its collections with it; a mark left as read keeps its variant\'s',
    vs['icon/mark/box/glyph.background'] === 'C/warn' && vs['icon/mark/box/glyph.collections']['C/warn'] === 'Color' && !('icon/mark.background' in vs) && !('icon/mark.collections' in vs) && vs['icon/flat.background'] === 'C/warn', JSON.stringify(vs));
  const swapped = read(); swapped.variants = [{ when: { tone: 'warn' }, set: { 'icon/mark.component': 'Flat', 'icon/mark.background': 'C/warn' } }];
  markColourInside(swapped, mains, byPart);
  ok('…but one whose variant places another component there keeps the colour on the mark, as its graphic is not the one read under it', swapped.variants[0].set['icon/mark.background'] === 'C/warn', JSON.stringify(swapped.variants[0].set));
  const readded = read(); readded.variants = [{ when: { tone: 'a' }, add: { 'icon/mark': { kind: 'instance', parent: 'icon', component: 'Flat' } }, set: { 'icon/mark.background': 'C/warn' } }, { when: { tone: 'b' }, remove: ['icon/mark'], set: { 'icon/mark.background': 'C/warn' } }];
  markColourInside(readded, mains, byPart);
  ok('…nor one whose variant adds its own layer there or removes it', readded.variants.every((v) => v.set['icon/mark.background'] === 'C/warn'), JSON.stringify(readded.variants));
  // (review of 8fd55c58a: a mark a variant adds whose colour went inside, coloured by a wider variant that holds with it:
  // that colour goes to the same graphic; one set at a variant that cannot hold with the add stays as read)
  const addedMark = () => ({ kind: 'instance', parent: 'icon', component: 'Warn', background: 'C/inverse' });
  const onAdd = { anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root' } }, variants: [{ when: { after: true }, add: { 'icon/after': addedMark() } },
    { when: { after: true, tone: 'warn' }, set: { 'icon/after.background': 'C/warn', 'icon/after.collections': { 'C/warn': 'Color' } } },
    { when: { after: false, tone: 'warn' }, set: { 'icon/after.background': 'C/warn' } }] };
  markColourInside(onAdd, mains, byPart);
  ok('…a variant\'s colour on a mark another variant adds, whose colour went inside, goes to the same graphic where the two hold together',
    onAdd.variants[0].add['icon/after/box/glyph'].background === 'C/inverse' && onAdd.variants[1].set['icon/after/box/glyph.background'] === 'C/warn'
    && onAdd.variants[1].set['icon/after/box/glyph.collections']['C/warn'] === 'Color' && !('icon/after.background' in onAdd.variants[1].set)
    && onAdd.variants[2].set['icon/after.background'] === 'C/warn', JSON.stringify(onAdd.variants));
  const two = read(); two.variants = [{ when: { tone: 'warn' }, set: { 'icon/mark.background': 'C/warn', 'icon/mark.collections': { 'C/warn': 'Color', 'C/line': 'Lines' } } }];
  markColourInside(two, mains, byPart);
  ok('…and only the colour\'s own collection goes with it, any other staying on the mark', JSON.stringify(two.variants[0].set['icon/mark/box/glyph.collections']) === '{"C/warn":"Color"}' && JSON.stringify(two.variants[0].set['icon/mark.collections']) === '{"C/line":"Lines"}', JSON.stringify(two.variants[0].set));
  const bare = read(); bare.variants = [{ when: { tone: 'warn' }, set: { 'icon/mark.background': 'C/warn' } }];
  markColourInside(bare, mains, byPart);
  ok('…and a variant\'s colour with no collection of its own clears the base colour\'s on the graphic, which names the base colour, not this one',
    bare.anatomy['icon/mark/box/glyph'].collections['C/inverse'] === 'Color' && bare.variants[0].set['icon/mark/box/glyph.background'] === 'C/warn' && Object.hasOwn(bare.variants[0].set, 'icon/mark/box/glyph.collections') && bare.variants[0].set['icon/mark/box/glyph.collections'] === null, JSON.stringify(bare.variants[0].set));
}
// (browser-fact:var-fallback-revert-layer) a hook unset falling back to revert-layer, `color: var(<hook>, revert-layer)`
// in the components layer, draws what the layers below give, as no declaration would; with no fallback it computes as
// unset, the parent's colour, passing over them (the base layer's colour on that element too). And the mark hook to-code
// takes back to initial on a component's root at no weight, in the components layer: a rule of that layer on that
// instance outweighs it, as does an unlayered one; a lower layer's rule setting the hook on the root loses to it, and so
// does an ancestor's value, so an instance nested in a coloured one reads none of the holder's
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a hook\'s revert-layer fallback in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint));
      const html = '<!doctype html><style>@layer base, components;@layer base { .m, .n { color: rgb(255, 0, 0); } .q { --h: rgb(128, 0, 128); } }'
        + '@layer components { :where(.r) { --h: initial; } .o > .r { --h: rgb(0, 128, 0); } :where(.r > .m) { color: var(--h, revert-layer); } :where(.r > .n) { color: var(--h); } }'
        + '.p { color: rgb(0, 0, 255); } .u { --h: rgb(0, 128, 128); } .v { --h: rgb(255, 165, 0); }</style>'
        + '<div class="p"><div class="r"><i class="m" id="a"></i><i class="n" id="c"></i></div>'
        + '<div class="o"><div class="r"><i class="m" id="b"></i><div class="r"><i class="m" id="d"></i></div></div></div>'
        + '<div class="r q"><i class="m" id="e"></i></div><div class="r u"><i class="m" id="f"></i></div>'
        + '<div class="v"><div class="r"><i class="m" id="g"></i></div></div></div>';
      await navigate(tab, `data:text/html,${encodeURIComponent(html)}`);
      const got = await call(tab, () => Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => [id, getComputedStyle(document.getElementById(id)).color])));
      ok('in Chrome, a hook unset falling back to revert-layer draws the lower layer colour; set, the hook colour; with no fallback, unset, the parent colour, past the lower layer colour; nested in a set one past the root reset, the lower layer colour',
        got.a === 'rgb(255, 0, 0)' && got.b === 'rgb(0, 128, 0)' && got.c === 'rgb(0, 0, 255)' && got.d === 'rgb(255, 0, 0)', JSON.stringify(got));
      ok('in Chrome, the root reset outweighs a lower layer rule setting the hook on the root and an ancestor value, and loses to an unlayered rule',
        got.e === 'rgb(255, 0, 0)' && got.g === 'rgb(255, 0, 0)' && got.f === 'rgb(0, 128, 128)', JSON.stringify(got));
    } finally { await browser.close(); }
  }
}
// end to end: the sheets to-code writes for a holder and for the item it places, with a swapped mark: the holder's own rule
// on the instance (`.ds-out > .ds-out__mid`) outweighs the item's root reset, so its mark takes the holder's colour; an
// item nested in it reads none of it, the lower layer's colour; and an unheld placed instance (a part row, read on the
// part's own rule) the same
{ const fs = await import('node:fs');
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const icon = { contract: 1, component: 'Icon', folder: 'icon', props: { size: { type: 'variant', values: ['s', 'm'], default: 's' } }, anatomy: { root: { kind: 'container', width: 16, height: 16 }, glyph: { kind: 'graphic', parent: 'root', width: 16, height: 16 } }, variants: [] };
  const item = { contract: 1, component: 'Item', folder: 'item', props: { icon: { type: 'instance', default: 'Icon', swaps: ['av'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', component: 'Icon', with: {}, width: 16, height: 16 } }, variants: [] };
  const out = { contract: 1, component: 'Out', folder: 'out', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Item', with: { icon: 'Other/queues' } },
    'mid/av': { kind: 'instance', parent: 'mid', component: 'Other/queues', width: 16, height: 16 }, 'mid/av/vector': { kind: 'graphic', parent: 'mid/av', width: 12, height: 12, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/b' } }, variants: [] };
  const library = { Icon: icon, Item: item, Out: out }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const loose = { ...item, props: {}, anatomy: { ...item.anatomy, av: { ...item.anatomy.av, component: 'Other/queues' } } };
  const outLoose = { ...out, anatomy: { ...out.anatomy, mid: { ...out.anatomy.mid, with: {} } } }, libLoose = { ...library, Item: loose, Out: outLoose };
  const sheets = [[toCss(item, 'item', { naming, library }), toCss(out, 'out', { naming, library })], [toCss(loose, 'item', { naming, library: libLoose }), toCss(outLoose, 'out', { naming, library: libLoose })]];
  const mid = /\.ds-out > \.ds-out__mid \{/.test(sheets[0][1]) && /\.ds-out > \.ds-out__mid \{/.test(sheets[1][1]);
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a holder\'s mark hook over the root reset in (none found: install Chrome, the toolkit\'s one browser)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await newPage(browser.endpoint)), got = [];
      for (const [itemCss, outCss] of sheets) {
        const html = `<!doctype html><style>@layer base, components; :root { --c-b: rgb(0, 128, 0); } @layer base { .ds-item__av { color: rgb(255, 0, 0); } }${itemCss}${outCss}</style>`
          + '<div class="ds-out"><div class="ds-out__mid ds-item"><i class="ds-item__av" data-icon="x" id="b"></i><div class="ds-item"><i class="ds-item__av" data-icon="x" id="d"></i></div></div></div>';
        await navigate(tab, `data:text/html,${encodeURIComponent(html)}`);
        got.push(await call(tab, () => Object.fromEntries(['b', 'd'].map((id) => [id, getComputedStyle(document.getElementById(id)).color]))));
      }
      ok('in Chrome, the holder rule to-code writes on a placed item outweighs its root reset: its mark takes the holder colour, an item nested in it the lower layer colour, swapped or unheld',
        mid && got.every((g) => g.b === 'rgb(0, 128, 0)' && g.d === 'rgb(255, 0, 0)'), `${JSON.stringify(got)}\n${sheets.flat().join('\n')}`);
    } finally { await browser.close(); }
  }
}

{ // 2026-11-30: …and the stacking alone where the code draws the layout but for it: at the base, and on a layer stackLikeDesign
  // adds for a combination that wants otherwise (each layout that layer sets, never the layer as one path), so eval.mjs's
  // complement can tell the stacking taken from a layout taken
  const lay = (first) => ({ direction: 'row', gap: 0, ...(first && { firstOnTop: true }) });
  const design = { props: { size: { type: 'enum', values: ['md', 'sm', 'lg'], default: 'md' } },
    anatomy: { root: { kind: 'container', layout: lay(true) }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } },
    variants: [{ when: { size: 'sm' }, set: { 'root.layout': lay(false) } }] };
  const was = { props: structuredClone(design.props), anatomy: { root: { kind: 'container', layout: lay(false) }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } }, variants: [] };
  const now = structuredClone(was); stackLikeDesign(now, design, (t) => t);
  ok('stackPaths: the stacking taken alone is tagged as that field, at the base and on a layer added for it',
    JSON.stringify(stackPaths(was, now)) === JSON.stringify(['anatomy.root.layout.firstOnTop', 'variants.0.set.root.layout.firstOnTop']) && !!now.anatomy.root.layout.firstOnTop && !now.variants[0].set['root.layout'].firstOnTop, JSON.stringify([stackPaths(was, now), now.variants])); }
{ // a child placed absolutely can overlap the rest, though the design places it so too: its stacking is the code's as
  // read (by z-index or paint), never the design's copied, so a background painted over its text is a row
  const design = { props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, text: { kind: 'text', parent: 'root', order: 0 }, bg: { kind: 'graphic', parent: 'root', order: 1, position: 'absolute' } }, variants: [] };
  // (the page drew the background over the text, so the reading marks the box `overlap`, as every reading does from the drawn boxes)
  const code = { props: {}, anatomy: { root: { kind: 'container', overlap: true, layout: { direction: 'row', gap: 0 } }, text: { kind: 'text', parent: 'root', order: 0 }, bg: { kind: 'graphic', parent: 'root', order: 1, position: 'absolute' } }, variants: [] };
  stackLikeDesign(code, design, (t) => t);
  ok('a box with a child placed absolutely keeps the stacking read off the code, where the design places it so too', !code.anatomy.root.layout.firstOnTop);
  // (so does one whose children the page drew overlapping some other way, a grid cell or a margin: `overlap`)
  const laid = { props: {}, anatomy: { root: { kind: 'container', overlap: true, layout: { direction: 'row', gap: 0 } }, text: { kind: 'text', parent: 'root', order: 0 }, bg: { kind: 'graphic', parent: 'root', order: 1 } }, variants: [] };
  stackLikeDesign(laid, { ...design, anatomy: { ...design.anatomy, bg: { kind: 'graphic', parent: 'root', order: 1 } } }, (t) => t);
  ok('a box whose children were drawn overlapping keeps the stacking read off the code', !laid.anatomy.root.layout.firstOnTop);
  // (a part out of the flow held deeper spills past its holder: a menu a header opens, over the content after it; its box
  // counts as each holder's up to the first that clips, so the box holding header and content is seen to overlap)
  // (and where one prop opens it, the box apart at the rest: its layout one the combinations share, so the design's
  // stacking taken at the rest never stands for the combination where they meet; that one keeps what the page painted)
  const opens = { props: { open: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0, firstOnTop: true } }, head: { kind: 'container', parent: 'root', order: 0 }, body: { kind: 'container', parent: 'root', order: 1 } }, variants: [] };
  const opened = { ...structuredClone(opens), anatomy: { ...structuredClone(opens.anatomy), root: { kind: 'container', layout: { direction: 'column', gap: 0 } } }, variants: [{ when: { open: true }, set: { 'root.overlap': true } }] };
  stackLikeDesign(opened, opens, (t) => t, null, undefined, { ownPage: true });
  const layerAt = (on) => opened.variants.find((v) => v.when && v.when.open === on && v.set && v.set['root.layout']);
  // (2026-12-10: a box of two children keeps the stacking read at every combination, apart or meeting: to-code says it
  // by z-index wherever the design stacks them first on top, so the design's never stands in for it)
  ok('a box of two children keeps the stacking read, apart at the rest and where a prop opens a part over its siblings',
    !opened.anatomy.root.layout.firstOnTop && !layerAt(true) && !layerAt(false), JSON.stringify(opened));
  // 2026-12-04: a child placed absolutely that the page drew meeting none of its siblings (a visually hidden text, no
  // size) at the combinations one prop keeps it: how they stack shows nowhere there, so the read stacking is no reading
  // and gets no layer; those combinations take the box's stacking as the rest (a project's menu item rose 2 -> 3 rows on
  // `content.layout.firstOnTop`, eight layers each setting the base's layout but for its stacking)
  const lay = { direction: 'row', gap: 8, firstOnTop: true };
  const shy = { props: { muted: { type: 'boolean', default: false }, picked: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0, firstOnTop: true } }, row: { kind: 'container', parent: 'root', layout: lay }, 'row/icon': { kind: 'graphic', parent: 'row' }, 'row/label': { kind: 'text', parent: 'row' } }, variants: [] };
  const shyRead = { ...structuredClone(shy), anatomy: { ...structuredClone(shy.anatomy), root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, row: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 8 } },
    'row/hidden': { kind: 'container', parent: 'row', position: 'absolute', overflow: 'hidden', width: 0, height: 0, absolute: { x: 12, y: 22 } } }, variants: [{ when: { muted: true }, remove: ['row/hidden'] }] };
  stackLikeDesign(shyRead, shy, (t) => t, null, undefined, { ownPage: true });
  // (2026-12-10: the row draws two children or more at every combination, so the stacking read is kept, none here)
  ok('a box of two or more keeps the stacking read, an absolute child meeting none of its siblings included: no layer, and the design\'s never taken',
    !shyRead.anatomy.row.layout.firstOnTop && !shyRead.variants.some((v) => Object.keys(v.set || {}).some((k) => k.endsWith('.layout'))), JSON.stringify(shyRead));
  // (review of 2026-12-10: a prop the code has and the design none of, adding a child: at its combinations the box draws
  // two, so the stacking read is kept there, never the design's taken at the rest standing for it)
  // (the design draws two there, so at the rest, the code's one child, the design's is taken; of one on both sides it
  // would order nothing, 2026-12-10)
  const solo = { props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, a: { kind: 'text', parent: 'root' }, b: { kind: 'text', parent: 'root' } }, variants: [] };
  const extra = { props: { icon: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, a: { kind: 'text', parent: 'root' } }, variants: [{ when: { icon: true }, add: { i: { kind: 'graphic', parent: 'root' } } }] };
  stackLikeDesign(extra, solo, (t) => t, null, undefined, { ownPage: true });
  ok('a box a code-only prop gives a second child keeps the stacking read at that prop, and takes the design\'s at the rest',
    !!(expand(extra, { icon: false }).root.layout || {}).firstOnTop && !(expand(extra, { icon: true }).root.layout || {}).firstOnTop, JSON.stringify(extra));
  const { spilledBoxes } = await import('./from-code.mjs');
  const walked = [{ id: 'root' }, { id: 'head', parent: 'root', rect: [0, 0, 10, 10] }, { id: 'menu', parent: 'head', stack: { out: true }, rect: [0, 12, 10, 40] }, { id: 'body', parent: 'root', rect: [0, 10, 10, 50] },
    { id: 'clip', parent: 'root', overflow: 'hidden', rect: [0, 50, 10, 60] }, { id: 'clip/in', parent: 'clip' }, { id: 'clip/in/pop', parent: 'clip/in', stack: { out: true }, rect: [0, 0, 10, 50] }];
  const sp = spilledBoxes(walked), boxOf = (id) => JSON.stringify(sp.get(walked.find((e) => e.id === id)) || null);
  ok('spilledBoxes: a part out of the flow counts as its holders\' boxes up to the first that clips, never past it',
    boxOf('head') === '[[0,12,10,40]]' && boxOf('root') === '[[0,12,10,40]]' && boxOf('clip/in') === '[[0,0,10,50]]' && boxOf('clip') === 'null' && boxOf('body') === 'null', JSON.stringify([...sp].map(([e, r]) => [e.id, r])));
  // (a box that clips by scrolling cuts as hidden does, the page's computed overflow read whole, `clipped`; a placed
  // component's own elements spilling past it, `spill`, count as its parts out of the flow; one wholly inside its
  // holder, by the boxes drawn, leaves nothing of its own)
  const walked2 = [{ id: 'root' }, { id: 'scroll', parent: 'root', clipped: true, rect: [0, 0, 10, 10] }, { id: 'scroll/pop', parent: 'scroll', stack: { out: true }, rect: [0, 0, 10, 50] },
    { id: 'drop', parent: 'root', rect: [0, 10, 10, 20], spill: [[0, 20, 10, 90]] }, { id: 'dot', parent: 'root', rect: [0, 20, 10, 30] }, { id: 'dot/in', parent: 'dot', stack: { out: true }, rect: [1, 21, 3, 23] }];
  const sp2 = spilledBoxes(walked2), box2 = (id) => JSON.stringify(sp2.get(walked2.find((e) => e.id === id)) || null);
  ok('spilledBoxes: a box clipped by scrolling stops them; a placed component\'s spill is its own; one inside its holder leaves nothing',
    box2('scroll') === 'null' && box2('drop') === '[[0,20,10,90]]' && box2('root') === '[[0,20,10,90]]' && box2('dot') === 'null', JSON.stringify([...sp2].map(([e, r]) => [e.id, r])));
  // (a placed component's own elements read off the page: an element placed absolutely past its box, up to the first
  // that clips, on either axis, by any value but visible)
  const { placedSpills } = await import('./from-code.mjs'), { spillingParts, clipsOverflow } = await import('./rules.mjs');
  const el = boxed;
  const menu = el([0, 20, 10, 90], { position: 'absolute', overflow: 'visible' }), cut = el([0, 20, 10, 90], { position: 'absolute', overflow: 'visible' });
  const dropEl = el([0, 0, 10, 20], { position: 'relative', overflow: 'visible' }, [el([0, 0, 10, 20], { position: 'static', overflow: 'visible' }), menu, el([0, 0, 10, 20], { position: 'relative', overflow: 'visible clip' }, [cut])]);
  ok('placedSpills: a placed component\'s element placed past its box spills; one under a positioned box clipping on one axis does not',
    JSON.stringify(placedSpills(dropEl, (n) => ({ display: 'block', ...n.st }), spillingParts, clipsOverflow)) === '[[0,20,10,90]]');
  // (nor one the page does not show, hidden or fully see-through; but one placed fixed, or absolutely past a clipping box
  // that is not its containing block, is not cut by that box)
  const at2 = (st) => el([0, 30, 10, 99], st);
  const shows = el([0, 0, 10, 20], { position: 'relative', overflow: 'visible' }, [el([0, 0, 10, 20], { position: 'static', overflow: 'visible', visibility: 'hidden' }, [at2({ position: 'absolute', overflow: 'visible' })]), el([0, 0, 10, 20], { position: 'static', overflow: 'visible', opacity: '0' }, [at2({ position: 'absolute', overflow: 'visible' })]),
    el([0, 0, 10, 20], { position: 'static', overflow: 'hidden' }, [el([0, 40, 10, 60], { position: 'absolute', overflow: 'visible' }), el([0, 70, 10, 80], { position: 'fixed', overflow: 'visible' })])]);
  ok('placedSpills: what is hidden or see-through spills nothing; a fixed part, and an absolute one past a clipping box not its containing block, do',
    JSON.stringify(placedSpills(shows, (n) => ({ display: 'block', visibility: 'visible', opacity: '1', ...n.st }), spillingParts, clipsOverflow)) === '[[0,40,10,60],[0,70,10,80]]', JSON.stringify(placedSpills(shows, (n) => ({ display: 'block', visibility: 'visible', opacity: '1', ...n.st }), spillingParts, clipsOverflow)));
  // (a box's own words have a box too, their text nodes' union, so a sibling a margin pulls over them is caught)
  const { wordsRect } = await import('./from-code.mjs');
  const t = (w, l, r) => ({ nodeType: 3, textContent: w, b: { left: l, top: 0, right: r, bottom: 5, width: r - l, height: 5 } });
  const range = { selectNodeContents(c) { this.c = c; }, getBoundingClientRect() { return this.c.b; } };
  ok('a box\'s own words are measured run by run, each text node\'s box its own, so an element between two runs is not covered', JSON.stringify(wordsRect({ childNodes: [t('a', 0, 10), { nodeType: 1 }, t(' ', 40, 44), t('b', 20, 30)] }, range)) === '[[0,0,10,5],[20,0,30,5]]'); }
{ // a reading's rest state is the design's Enabled (a library's slider): its stacking goes on the reading's own rest, never
  // on a layer naming `enabled`, a state the reading has no word for, which held at no combination it draws
  const st = (values, def) => ({ type: 'enum', values, default: def, figma: 'State', role: 'interaction', pointer: ['hover'] });
  const design = { props: { state: st(['enabled', 'hover', 'focus'], 'enabled') }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, a: { kind: 'text', parent: 'root' }, b: { kind: 'text', parent: 'root' } },
    variants: [{ when: { state: 'hover' }, set: { 'root.layout': { direction: 'row', gap: 0 } } }, { when: { state: 'focus' }, set: { 'root.layout': { direction: 'row', gap: 0 } } }] };
  const code = { props: { state: st(['rest', 'hover', 'focus'], 'rest') }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, a: { kind: 'text', parent: 'root' }, b: { kind: 'text', parent: 'root' } }, variants: [] };
  stackLikeDesign(code, design, (t) => t);
  ok('stacking at the design\'s default state goes on the reading\'s rest, its own word for it',
    !code.variants.some((v) => v.when.state === 'enabled') && expand(code, { state: 'rest' }).root.layout.firstOnTop === true && !expand(code, { state: 'hover' }).root.layout.firstOnTop); }
const box = (order, parent) => ({ kind: 'container', parent, order });
{ // (one its place alone gives, where several could be meant, is the part the reading's own derive takes it for, and says)
  const a = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'B' }, 'b/dot': box(0, 'b') };
  const has = (...ids) => statedIn(a, 'b', 'b/dot', { component: 'B', props: {}, variants: [], anatomy: { root: { kind: 'container' }, ...Object.fromEntries(ids.map((id, i) => [id, box(i, 'root')])) } }, () => null);
  const cell = { contract: 1, component: 'B', props: {}, variants: [], anatomy: { root: { kind: 'container' }, icon: box(0, 'root'), badge: box(1, 'root') } }, D = derive;
  const { match } = D.innerMatch(a, 'b', D.placedAs(a, 'b', cell, () => null).M, { reading: true });
  ok('a layer taken for one of several parts by its place alone is that part here as in the reading\'s derive, never the design\'s own in one and the component\'s in the other', has('icon', 'badge') === !!match.dot && has('icon') && match.dot === 'icon', JSON.stringify([has('icon', 'badge'), has('icon'), match])); }
{ // (a pick only another variant of the placed component makes is said too; one a variant matches by its name is certain)
  const a = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'B' }, 'b/dot': box(0, 'b') };
  const at = (...ids) => { const out = [], m = { component: 'B', props: { on: { type: 'boolean', figma: 'On', default: false } }, anatomy: { root: { kind: 'container' } }, variants: ids.map((own) => ({ when: { on: true }, add: Object.fromEntries(own.map((id, i) => [id, box(i, 'root')])) })) }; return `${statedIn(a, 'b', 'b/dot', m, () => null, (id) => out.push(id))} ${out.join()}`; };
  ok('a layer only a variant of the placed component could have, by its place among several, is said', at(['icon', 'badge']) === 'true b/dot' && at(['icon', 'badge'], ['dot']) === 'true ' && at(['icon']) === 'true ' && at([]) === 'false ', [at(['icon', 'badge']), at(['icon', 'badge'], ['dot']), at(['icon']), at([])].join(' | ')); }
{ const label = (a, b) => withDrawnWords({ props: { label: { type: 'string', sets: ['a', 'b'] } }, anatomy: { a: { kind: 'text', content: a }, b: { kind: 'text', content: b } } }).label.default;
  ok('a string with no default takes the words all its layers draw; layers drawing different words give none, never the first one\'s', label('Go', 'Go') === 'Go' && label('Go', 'Stop') === undefined && label('Go', '{label}') === undefined, JSON.stringify([label('Go', 'Go'), label('Go', 'Stop')])); }
{ const c = (v) => withDrawnWords({ props: { label: { type: 'string', sets: ['a'] } }, anatomy: { a: { kind: 'text', content: 'Go' } }, variants: [{ when: { on: true }, set: { 'a.content': v } }] }).label.default;
  ok('…the words a variant sets on a layer counted with them', c('Stop') === undefined && c('Go') === 'Go' && c('{other}') === 'Go', JSON.stringify([c('Stop'), c('Go')])); }
// Report: 3a2807d4 — with no design read, a value named none was taken to show nothing by its name

{ const raw = [{ id: 'root', kind: 'container' }, { id: 'pin', kind: 'instance', parent: 'root' }, { id: 'mark', kind: 'graphic', parent: 'pin' },
    { id: 'box', kind: 'container', parent: 'pin', layout: { direction: 'row' } }, { id: 'dot', kind: 'graphic', parent: 'box' }, { id: 'free', kind: 'graphic', parent: 'root' }];
  ok('a part inside a placed component, in a box with no auto layout, has no place read (the design writes none); in flow or outside one, it does',
    unplacedIn(raw, raw[2]) && !unplacedIn(raw, raw[4]) && !unplacedIn(raw, raw[5]) && !unplacedIn(raw, raw[0]));
  ok('a part placed absolutely in a placed component whose main has auto layout keeps its place (a button\'s focus ring)',
    !unplacedIn(raw, raw[2], (u) => (u.kind === 'instance' ? { direction: 'row' } : u.layout)));
  // (2026-11-28: a layer the placed component does not have, the design's own added inside its instance, is placed by
  // the design, as derive gives it its place: a state layer stretched over a slider's handle)
  const knob = { component: 'Knob', props: { on: { type: 'boolean', default: false } }, variants: [{ when: { on: true }, add: { glow: { kind: 'graphic', parent: 'root' } } }], anatomy: { root: { kind: 'container' }, grip: { kind: 'graphic', parent: 'root' } } };
  const held = [{ id: 'root', kind: 'container' }, { id: 'knob', kind: 'instance', parent: 'root', component: 'Knob' }, { id: 'knob/grip', kind: 'graphic', parent: 'knob', order: 0 }, { id: 'knob/layer', kind: 'graphic', parent: 'knob', order: 1, name: 'Layer' }];
  const mainOf = (n) => (n === 'Knob' ? knob : null);
  const { autoSized, outOfFlowIn, statedIn, statedCentre, asFigma: shapedOf, addedIn } = await import('./from-code.mjs');
  // (2026-12-11, no guesses: a box measured at the middle is centred only where its declarations centre it: 50% and a
  // translate of -50% on that axis, or auto margins between two insets; a translate of another
  // length or another transform that happens to land it there is no centre)
  // covers from-code: css-margin-auto
  ok('a box is centred on an axis only where CSS states it: 50% and -50% there, or auto margins between two insets; never by sitting there',
    statedCentre({ left: '50%', translate: '-50% 0' }, 'horizontal') && !statedCentre({ left: '50%', top: '4px', translate: '-50% 0' }, 'vertical')
    // (right to left, report a2920d15: the inline shift by the direction's sign, rules.mjs CENTRE_SHIFT; never on the block axis)
    && statedCentre({ 'inset-inline-start': 'round(50%, 1px)', translate: 'calc(-50% * var(--inline-sign, 1)) 0' }, 'horizontal')
    && !statedCentre({ 'inset-block-start': 'round(50%, 1px)', translate: '0 calc(-50% * var(--inline-sign, 1))' }, 'vertical')
    && statedCentre({ top: 'calc(50% + 4px)', transform: 'translateY(-50%)' }, 'vertical') && !statedCentre({ top: '50%', transform: 'translateX(-50%)' }, 'vertical')
    && statedCentre({ inset: '0', margin: 'auto' }, 'horizontal') && statedCentre({ left: '0', right: '0', 'margin-inline': 'auto' }, 'horizontal') && !statedCentre({ inset: '0', margin: '0 auto' }, 'vertical')
    && !statedCentre({ left: '0', right: '0', margin: '0' }, 'horizontal') && !statedCentre({ left: '12px', translate: '-20px 0' }, 'horizontal') && !statedCentre({ left: '12px', transform: 'rotate(45deg)' }, 'horizontal')
    && !statedCentre({}, 'horizontal') && !statedCentre({ translate: '7px 0' }, 'horizontal') && !statedCentre({ transform: 'rotate(45deg)' }, 'vertical')
    // (review: a static position is the parent's alignment's, not read here; two spellings that differ are the cascade's)
    && !statedCentre({ left: '50%', 'inset-inline-start': '0', translate: '-50% 0' }, 'horizontal') && !statedCentre({ inset: '0', 'margin-left': '0', 'margin-inline': 'auto' }, 'horizontal'));
  // (the middle rounded to whole px, as css.mjs writes a centre (figma-fact:centre-follows-rounded-middle), as written and
  // as Chrome serializes it, its length first; a round() of anything but the half is no centre)
  ok('…or at the middle rounded to whole px, kept off it by a length or not, as written or as Chrome serializes it',
    statedCentre({ top: 'round(50%, 1px)', translate: '0 -50%' }, 'vertical') && statedCentre({ 'inset-block-start': 'calc(-1.5px + round(50%, 1px))', translate: '0 -50%' }, 'vertical')
    && statedCentre({ left: 'calc(round(50%, 1px) + 0.25rem)', transform: 'translateX(-50%)' }, 'horizontal') && !statedCentre({ top: 'round(up, 50%, 1px)', translate: '0 -50%' }, 'vertical')
    && !statedCentre({ top: 'calc(round(50%, 1px) + 10%)', translate: '0 -50%' }, 'vertical'));
  { const a = Object.fromEntries(held.map((r) => [r.id, r]));
    const layer = { kind: 'graphic', parent: 'knob', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' } };
    const c = { component: 'Holder', props: {}, variants: [], anatomy: { root: { kind: 'container' }, knob: { kind: 'instance', parent: 'root', component: 'Knob' }, 'knob/layer': layer } };
    c.props = { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg' } }; c.variants = [{ when: { size: 'sm' }, set: { 'knob/layer.absolute': { x: 0, y: -4, end: 0, bottom: 0 } } }];
    const keptSet = (shapedOf(c, { added: new Set(['knob/layer']) }).contract.variants[0] || {}).set || {};
    const kept = shapedOf(c, { added: new Set(['knob/layer']) }).contract.anatomy['knob/layer'], dropped = shapedOf(c).contract.anatomy['knob/layer'];
    ok('the layers a placed component does not have are found as such, the base\'s and a variant\'s add, one it has not', (() => { const at = addedIn({ ...c, variants: [{ when: { size: 'sm' }, add: { 'knob/extra': { kind: 'container', parent: 'knob', name: 'Extra' } } }], anatomy: Object.fromEntries(held.map(({ id, ...r }) => [id, r])) }, mainOf); return at.has('knob/layer') && at.has('knob/extra') && !at.has('knob/grip') && !at.has('knob'); })());
    { const glyph = (name) => ({ kind: 'instance', parent: 'icon', component: name, order: 0 }), icon = { component: 'Icon', props: {}, variants: [], anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Star', order: 0 } } };
      const banner = { component: 'Banner', props: { look: { type: 'enum', values: ['warning', 'error'], default: 'warning' } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon' }, 'icon/warning': glyph('Warning') }, variants: [{ when: { look: 'error' }, add: { 'icon/error': glyph('Error') }, remove: ['icon/warning'] }] };
      const said = [], own = [...addedIn(banner, (n) => (n === 'Icon' ? icon : null), (id) => said.push(id))];
      ok('the icons a prop swaps, never drawn together, are each the one part they stand for: none taken by its place, none the design\'s own', !said.length && !own.length, JSON.stringify([said, own])); }
    ok('a layer a placed component does not have keeps its place, and a variant\'s of it, in the reading\'s shape, as derive keeps them; one it has keeps none',
      !statedIn(a, 'knob', 'knob/layer', knob, mainOf) && statedIn(a, 'knob', 'knob/grip', knob, mainOf) && !!kept.absolute && !!kept.constraints && !dropped.absolute && !dropped.constraints && !!keptSet['knob/layer.absolute'], JSON.stringify([kept, dropped, keptSet])); }
  const layoutOfMain = (u) => (u.kind === 'instance' ? (mainOf(u.component) || {}).anatomy.root.layout : u.layout);
  ok('a part out of the flow says position only where its parent lays out: a placed component whose main has no auto layout is a frame, one the library does not hold is taken to lay out',
    !outOfFlowIn(held[1], layoutOfMain, (u) => mainOf(u.component)) && outOfFlowIn({ kind: 'instance', component: 'Other' }, layoutOfMain, () => null)
    && outOfFlowIn({ kind: 'container', layout: { direction: 'row' } }) && !outOfFlowIn({ kind: 'container' }) && outOfFlowIn(null));
  ok('an absolutely placed box whose size a variant takes back (unset, initial, revert) shrinks to fit, as auto does; a length does not',
    ['', 'auto', 'fit-content', 'unset', 'initial', 'revert', 'revert-layer', ' unset '].every(autoSized) && !['2.5rem', '40px', '100%'].some(autoSized));
  ok('a layer a placed component does not have is placed by the design; one it has, at these props or a variant\'s, stays its component\'s',
    !unplacedIn(held, held[3], undefined, mainOf) && unplacedIn(held, held[2], undefined, mainOf) && unplacedIn(held, held[3])
    && unplacedIn([...held, { id: 'knob/glow', kind: 'graphic', parent: 'knob', order: 2 }], { id: 'knob/glow', kind: 'graphic', parent: 'knob', order: 2 }, undefined, mainOf)
    // (one that only shares a part's name, under another parent, is the design's own: an added icon; matched as derive
    // matches the design's, placedMatch)
    && !unplacedIn([...held, { id: 'knob/grip/glow', kind: 'graphic', parent: 'knob/grip', order: 0 }], { id: 'knob/grip/glow', kind: 'graphic', parent: 'knob/grip', order: 0 }, undefined, mainOf));
  // (2026-12-21: a placed component whose root lays out a row at one value and places its parts absolutely at another,
  // read at the props it is drawn at: an avatar's image at its hexagon appearance has no place of its own to read)
  { const badge = { component: 'Badge', props: { shape: { type: 'enum', values: ['round', 'hex'], default: 'round', figma: 'shape' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, face: { kind: 'graphic', parent: 'root' } },
      variants: [{ when: { shape: 'hex' }, set: { 'root.layout': null }, remove: ['face'], add: { image: { kind: 'container', parent: 'root', absolute: { x: 1, y: 0 } } } }] };
    const of = (n) => (n === 'Badge' ? badge : null);
    const at = (w) => [{ id: 'root', kind: 'container' }, { id: 'badge', kind: 'instance', parent: 'root', component: 'Badge', ...(w && { with: w }) }, { id: 'badge/image', kind: 'container', parent: 'badge', order: 0 }];
    const hex = at({ shape: 'hex' }), round = at({ shape: 'round' }), byId = new Map([['badge', { shape: 'hex' }]]);
    ok('a placed component\'s layout is its main\'s root at the props it is drawn at: a part it places absolutely there has no place read; at its default, laid out, one does',
      placedLayoutOf(of)(hex[1]) == null && placedLayoutOf(of)(round[1]).direction === 'row' && placedLayoutOf(of, byId)(at()[1]) == null
      && unplacedIn(hex, hex[2], placedLayoutOf(of), of) && !unplacedIn(round, round[2], placedLayoutOf(of), of) && placedLayoutOf(of)(hex[0]) === undefined); }
  // (2026-11-27: one in another library's icon drawn open inside a placed component is placed by the design: a field's
  // open chevron's glyph at its point)
  const open = [...raw, { id: 'chev', kind: 'container', foreign: 'Chevron--up', parent: 'pin' }, { id: 'glyph', kind: 'graphic', parent: 'chev' }];
  ok('…but a part in another library\'s instance drawn open inside it has its place read', !unplacedIn(open, open[7])); }


{ // 2026-11-28: a placed instance the design stacks first on top where its component, at its props, stacks none (a
  // checkbox's toggletip): the reading keeps no layout for it (its component's), and where the page draws its children
  // apart, how they stack shows nowhere, so it is the design's; where they meet, or the override changes more, it is not
  // (byComponentName from derive.cjs, imported above)
  const lay = { direction: 'column', gap: 0, align: 'end', crossAlign: 'center', padding: { top: 0, end: 0, bottom: 0, start: 0 } };
  const tip = { contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container', layout: lay }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } }, variants: [] };
  const design = { props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } } },
    variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', layout: { ...lay, firstOnTop: true } } } }] };
  const read = (overlap) => ({ props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } } },
    variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', ...(overlap && { overlap: true }) } } }] });
  const at = (c) => (expand(c, { on: true }).tip || {}).layout;
  const apart = read(false), met = read(true), more = read(false);
  stackLikeDesign(apart, design, (t) => t, byComponentName([tip]));
  stackLikeDesign(met, design, (t) => t, byComponentName([tip]));
  stackLikeDesign(more, { ...design, variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', layout: { ...lay, align: 'start', firstOnTop: true } } } }] }, (t) => t, byComponentName([tip]));
  ok('a placed instance stacked first on top by the design alone takes it where its children are drawn apart; not where they meet, nor where the override changes more',
    JSON.stringify(at(apart)) === JSON.stringify({ ...lay, firstOnTop: true }) && at(met) === undefined && at(more) === undefined, JSON.stringify([at(apart), at(met), at(more)]));
  // (2026-12-10: one whose component draws one child at its props, a toggletip shut, orders nothing: left as read)
  const tip1 = { ...tip, anatomy: { root: tip.anatomy.root, a: tip.anatomy.a } }, shut = read(false);
  stackLikeDesign(shut, design, (t) => t, byComponentName([tip1]));
  ok('…and one whose component draws one child there takes nothing: its stacking orders nothing', at(shut) === undefined, JSON.stringify(at(shut)));
  // 2026-11-30: its tags say what it took: the layout whole for the instance (no layout of the code's there), so a guess
  const was = read(false), now = structuredClone(was); stackLikeDesign(now, design, (t) => t, byComponentName([tip]));
  ok('stackPaths: a layout the code has none of, taken whole on a layer of its own, is tagged as the layout', JSON.stringify(stackPaths(was, now)) === JSON.stringify(['variants.1.set.tip.layout']), JSON.stringify(stackPaths(was, now)));
  // 2026-12-03: a placed instance's insides the reading draws (its mapping names them: a page footer's Button > Content),
  // which the design lists none of: stacked as the placed component's own drawing at the instance's props stacks them,
  // as the component's own reading takes it, never left unread (a content of two children on a project's page, where
  // they cannot meet; of one child it orders nothing and is left as read, 2026-12-10)
  const btn = { contract: 1, component: 'Button', props: {}, anatomy: { root: { kind: 'container', layout: lay }, content: { kind: 'container', parent: 'root', layout: { ...lay, firstOnTop: true } }, 'content/a': { kind: 'text', parent: 'content' }, 'content/c': { kind: 'text', parent: 'content' } }, variants: [] };
  const footer = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  const placed = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' }, 'b/content': { kind: 'container', parent: 'b', layout: { ...lay } }, 'b/content/a': { kind: 'text', parent: 'b/content' }, 'b/content/c': { kind: 'text', parent: 'b/content' } }, variants: [] };
  stackLikeDesign(placed, footer, (t) => t, byComponentName([btn]));
  ok('inside a placed instance the design lists none of, the reading\'s insides stack as the placed component\'s own', placed.anatomy['b/content'].layout.firstOnTop === true, JSON.stringify(placed.anatomy['b/content']));
  // (review of 2026-12-10: the component's layers are counted under their holder as keyed, so a content the code draws
  // with one child where the component draws two is no lone box, and a box holding the instance with one child is one)
  const short = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' }, 'b/content': { kind: 'container', parent: 'b', layout: { ...lay } }, 'b/content/a': { kind: 'text', parent: 'b/content' } }, variants: [] };
  stackLikeDesign(short, footer, (t) => t, byComponentName([btn]));
  const outer = { props: {}, anatomy: { root: { kind: 'container', layout: { ...lay } }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  stackLikeDesign(outer, { ...footer, anatomy: { ...footer.anatomy, root: { kind: 'container', layout: { ...lay, firstOnTop: true } } } }, (t) => t, byComponentName([btn]));
  ok('…a content of one child in code and two in the component takes the component\'s; the box holding the instance alone is left as read',
    short.anatomy['b/content'].layout.firstOnTop === true && !outer.anatomy.root.layout.firstOnTop, JSON.stringify([short.anatomy['b/content'], outer.anatomy.root]));
}

// a part inside a placed component keeps its place among the component's own children as laid out: by their CSS order,
// seen through a turn's wrapper drawn as no box, one out of the flow keeping its markup place (2026-12-19: a popover placed
// at its bottom, whose sheet orders the caret a turn wraps before the content, read caret and content both first)
{
  const { cssOrderOf, keptPlace, laidOutOf } = await import('./from-code.mjs');
  const [orderOf, kept, laid] = [cssOrderOf, keptPlace, laidOutOf].map((f) => new Function(`return ${f.toString()}`)());
  const styled = ({ style }) => style;
  const el = (st, attrs = {}, kids = []) => { const n = { style: { display: 'block', position: 'static', visibility: 'visible', ...st }, children: kids, ...attrsOf(attrs), getClientRects: laidOut.getClientRects }; kids.forEach((c) => { c.parentElement = n; }); n.firstElementChild = kids[0] || null; return n; };
  const content = el({ order: '2' }), caret = el({ order: '1' }), wrap = el({ display: 'contents' }, { 'data-turn': '' }, [caret]), shade = el({ position: 'absolute' });
  el({ display: 'flex' }, { 'data-contract-id': 'pop' }, [content, wrap, shade]);
  const at = (n, o) => kept(n, 'pop', o, styled, laid, orderOf);
  ok('a placed component\'s own children keep their places by CSS order, through a turn\'s wrapper; one out of the flow keeps its markup place',
    at(content, 0) === 1 && at(caret, 1) === 0 && at(shade, 2) === 2, JSON.stringify([at(content, 0), at(caret, 1), at(shade, 2)]));
  const a = el({}), b = el({ order: '3' }); el({ display: 'block' }, { 'data-contract-id': 'box' }, [a, b]);
  ok('…as written where the component lays them out by no order, and none where the parent is not the component', kept(a, 'box', 0, styled, laid, orderOf) === 0 && kept(b, 'box', 1, styled, laid, orderOf) === 1 && kept(content, 'other', 0, styled, laid, orderOf) === null);
  // (a cell its row's markup writes round a placed component, and a turn whose wrapper is a box)
  for (const [mark, st] of [['data-part-cell', {}], ['data-part-cell', { display: 'contents' }], ['data-turn', {}]]) {
    const p = el({}), q = el({}); el({ display: 'flex' }, { 'data-contract-id': 'row' }, [el(st, { [mark]: '' }, [p]), el(st, { [mark]: '' }, [q])]);
    ok(`…and one in a wrapper marked ${mark}, ${st.display || 'a box'}, keeps the place its wrapper has`, kept(p, 'row', 0, styled, laid, orderOf) === 0 && kept(q, 'row', 1, styled, laid, orderOf) === 1); }
  // (2026-12-25: `<td data-cell="price">`, a mark other code writes for its own ends, was taken for the cell to-markup writes, and dropped)
  { const p = el({}); el({ display: 'flex' }, { 'data-contract-id': 'row' }, [el({}, { 'data-cell': 'price' }, [p])]);
    ok('…and a page\'s own data-cell is no wrapper of ours', kept(p, 'row', 0, styled, laid, orderOf) === null); }
}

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
    const { said: heard, say } = listen(), err = console.error; console.error = say;
    let none, seen;
    try { none = parts(project, 'governed', false, () => ({ mapping: { root: '.a', layers: {} }, variants: new Map() }))('alone');
      seen = parts(project, 'self', false, () => ({ mapping: { root: '.a', layers: { Label: '.b' } }, variants: new Map(), view: { bridge: { paths: { label: ['Label'] }, ids: { Label: ['label'] }, props: {}, clashes: [] } } }))('alone'); } finally { console.error = err; }
    ok('…a placed component\'s parts by the view its target carries, and with none stored said by name, never a TypeError', none === null && seen?.label === '.b' && heard.length === 1 && /no stored design at .*alone\/figma\.json: take a snapshot/.test(heard[0]), JSON.stringify([none, seen, heard]));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

passed();
