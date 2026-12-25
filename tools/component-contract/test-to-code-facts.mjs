#!/usr/bin/env node
// tools/component-contract/to-code.mjs and css.mjs: each capability a layer states, as the sheet writes it, and what CSS cannot
// say of it (the rest of the sheet's cases are test-to-code.mjs's).
import { isDeepStrictEqual } from 'node:util';
import { BASE, tokenNames } from './to-code.mjs';
import { declarations, uncommented } from './css.mjs';
import { ELEMENT } from './site.mjs';
import capabilities from './capabilities.json' with { type: 'json' };
import cssProperties from './css-properties.json' with { type: 'json' };
import { cssNames, typeFromFigma } from './rules.mjs';
import { ok, passed, sheetRules, ruleAt, has, names, decl, clean } from './fixtures/to-code-cases.mjs';

// one row per capability the sheet writes and nothing above asserts: its id, the page its value is read from, what the
// contract holds, and what a browser is to be given for each property the capability names (capabilities.json `css`, as the
// logical property it is on a horizontal page, css-logical-1 §4.1); null, not declared. A last cell names the property where the
// capability names none, or its longhands. Each is written twice and is the same both times
{
  const css = new Map(capabilities.map((c) => [c.id, cssNames(c)])), standard = new Set(cssProperties.properties);
  const properties = (id) => css.get(id).filter((p) => standard.has(p)).map((p) => p.replace(/width$/, 'inline-size').replace(/height$/, 'block-size'));
  const mdn = 'https://developer.mozilla.org/en-US/docs/Web/CSS/', figma = 'https://developers.figma.com/docs/plugins/api/';
  const row = (l) => () => decl({ kind: 'container', layout: { direction: 'row', wrap: true, gap: 8, ...l } }, { holds: true }), box = (e) => () => decl({ kind: 'container', ...e }, {}), text = (e) => () => decl({ kind: 'text', ...e }, {});
  // covers to-code: layout-none counter-axis-spacing max-width text-autoresize-none align-justified decoration-strikethrough css-decoration-double-dashed radius-per-corner radius-full color-space css-color-mix css-cursor
  for (const [id, source, write, expected, on = properties(id)] of [
    ['layout-none', `${mdn}position`, () => ({ ...decl({ kind: 'container', width: 40, height: 40 }, { root: true }), ...decl({ kind: 'graphic', position: 'absolute', absolute: { x: 4, y: 6 } }, {}) }), ['block', 'absolute']],
    ['counter-axis-spacing', `${mdn}row-gap`, row({ crossGap: 12 }), ['0.75rem', null]],
    ['counter-axis-spacing', `${figma}properties/nodes-counteraxisspacing (null syncs with itemSpacing)`, row({}), ['0.5rem', null], ['gap', 'row-gap']],
    ['max-width', `${mdn}max-inline-size`, box({ maxWidth: 240, maxHeight: 'Size/max' }), ['15rem', 'var(--size-max)']],
    ['text-autoresize-none', `${figma}properties/TextNode-textautoresize (NONE: fixed size, independent of its content)`, text({ width: 80, height: 20, autoResize: 'none' }), ['5rem', '1.25rem', null]],
    ['align-justified', `${mdn}text-align`, text({ textAlign: 'justify' }), ['justify']],
    ['decoration-strikethrough', `${mdn}text-decoration-line`, text({ textDecoration: 'strikethrough' }), ['line-through']],
    ['css-decoration-double-dashed', `${mdn}text-decoration-style`, text({ textDecoration: 'underline', textDecorationStyle: 'double' }), ['double']],
    ['css-decoration-double-dashed', `${mdn}text-decoration-style`, text({ textDecoration: 'underline', textDecorationStyle: 'dashed' }), ['dashed']],
    ['radius-per-corner', 'css-backgrounds-3 §4.1 (top-left, top-right, bottom-right, bottom-left)', box({ radius: [1, 2, 3, 'R/4'] }), ['1px 2px 3px var(--r-4)'], ['border-radius']],
    ['radius-full', `${mdn}border-radius`, box({ radius: 9999 }), ['9999px']],
    ['color-space', `${mdn}color_value/color`, box({ background: 'color(display-p3 1 0 0)' }), ['color(display-p3 1 0 0)'], ['background']],
    ['color-space', `${mdn}color_value/oklch`, box({ background: 'oklch(0.7 0.1 200)' }), ['oklch(0.7 0.1 200)'], ['background']],
    ['css-color-mix', `${mdn}color_value/color-mix`, box({ background: 'color-mix(in oklab, #ff0000 50%, #0000ff)' }), ['color-mix(in oklab, #ff0000 50%, #0000ff)'], ['background']],
    ['css-color-mix', `${mdn}CSS_colors/Relative_colors`, box({ background: 'rgb(from #ff0000 r g b / 0.5)' }), ['rgb(from #ff0000 r g b / 0.5)'], ['background']],
    ['css-cursor', `${mdn}cursor`, () => ruleAt(BASE, 'button'), ['pointer']],
  ]) {
    const got = write(), said = on.map((p) => got[p] ?? null);
    ok(`${id} is written as ${source} says`, isDeepStrictEqual(said, expected) && isDeepStrictEqual(write(), got), JSON.stringify({ on, said, expected }));
  }
}
// what Figma draws, or keeps beside a layer, and CSS has no word for (capabilities.json, an empty `css`): the sheet of a part that
// states it is the sheet of the part without it, and the field is said by name, on a box as on a path
{ const layer = (l) => ({ shadow: { layers: [l] } }), line = { color: 'Edge', width: 2 }, path = { kind: 'graphic', width: 40, height: 40 }, widths = { widthProfile: 'CUSTOM', variableWidthPoints: [{ position: 0, width: 1 }, { position: 1, width: 0.5 }] };
  const rows = [
    ['layout-grids', { layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }] }, {}, /^layoutGrids/],
    ['fill-diamond', { background: { type: 'GRADIENT_DIAMOND', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ color: '#ff0000', position: 0 }, { color: '#0000ff', position: 1 }] } }, {}, /^background \(a diamond gradient/],
    ['fill-shader', { background: { type: 'SHADER' } }, {}, /^background \(a shader paint/],
    ['stroke-variable-width', { border: { ...line, variableWidthStrokeProperties: widths } }, { border: line }, /^border\.variableWidthStrokeProperties \(/],
    ['stroke-variable-width', { ...path, border: { ...line, variableWidthStrokeProperties: widths } }, { ...path, border: line }, /^border\.variableWidthStrokeProperties \(/, { vector: true }],
    ['noise', layer({ type: 'NOISE', noiseType: 'MONOTONE', noiseSize: 1, density: 0.5, color: '#000000', blendMode: 'NORMAL' }), {}, /^shadow \(a noise layer/],
    ['texture', layer({ type: 'TEXTURE', blur: 3, noiseSize: 2, clipToShape: false }), {}, /^shadow \(a texture layer/],
    ['glass', layer({ type: 'GLASS', blur: 8, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 10, dispersion: 0.1 }), {}, /^shadow \(a glass layer/],
    ['annotations', { annotations: [{ label: 'Focus first' }] }, {}, /^annotations/],
    ['reactions', { reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }] }, {}, /^reactions/],
  ];
  const wrong = rows.filter(([, stated, without, said, at = {}]) => { const [d, bare, again] = [stated, without, stated].map((e) => declarations({ kind: 'container', width: 40, height: 40, ...e }, at, names)); return !(isDeepStrictEqual(d.decls, bare.decls) && isDeepStrictEqual(d, again) && d.unread.filter((u) => said.test(u)).length === 1 && !bare.unread.some((u) => said.test(u))); });
  // covers to-code: layout-grids fill-diamond fill-shader stroke-variable-width noise texture glass annotations reactions
  ok('a fact of the design CSS has no word for writes nothing and is said by its field', !wrong.length, wrong.map(([id]) => id).join());
  ok('…and a stroke of one width, or one a variant takes it off, says none', [undefined, null, 'none'].every((v) => !declarations({ kind: 'container', border: { ...line, variableWidthStrokeProperties: v } }, {}, names).unread.length)); }
// a size stated as CSS states one (a contract started in code): the value as it is, on each size property, never a var()
// of its text (https://developer.mozilla.org/en-US/docs/Web/CSS/width, its syntax: <percentage>, max-content,
// min-content, fit-content, fit-content(<length-percentage>), a math function); a token keeps its var()
{ const each = (v) => ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight'].map((k, i) => decl({ kind: 'container', [k]: v }, {})[['inline-size', 'block-size', 'min-inline-size', 'min-block-size', 'max-inline-size', 'max-block-size'][i]]);
  const wrong = (vs) => vs.filter((v) => !each(v).every((x) => x === v)).map((v) => [v, each(v)]);
  // covers to-code: css-percent-size
  ok('a percentage or a calc() stated as a size is written as it is, a token by its variable', !wrong(['50%', '33.5%', 'calc(100% - 16px)']).length && each('Size/50%').every((x) => x === 'var(--size-50-)')
    && decl({ kind: 'container', width: '50%' }, { grid: true })['inline-size'] === '50%', JSON.stringify([wrong(['50%', '33.5%', 'calc(100% - 16px)']), each('Size/50%')]));
  // covers to-code: css-intrinsic-keywords
  ok('min-content, max-content, fit-content and fit-content(200px) stated as a size are written as they are', !wrong(['min-content', 'max-content', 'fit-content', 'fit-content(200px)']).length, JSON.stringify(wrong(['min-content', 'max-content', 'fit-content', 'fit-content(200px)']))); }
// a token on a part of an effect with no style (https://developers.figma.com/docs/plugins/api/VariableBindableEffectField/:
// color, offsetX, offsetY, radius, spread; a blur's radius) is that part's var(), a blur's halved as its number is
{ const d = declarations({ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 'Space/1', y: 'Space/2', blur: 'Blur/m', spread: 'Space/3', color: 'Shade' }, { type: 'LAYER_BLUR', blur: 'Blur/m' }] } }, {}, names), v = Object.fromEntries(d.decls);
  // covers to-code: bound-effect
  ok('a token on a shadow\'s offset, blur or spread, or on a blur, is written by its variable',
    v['box-shadow'] === 'var(--space-1) var(--space-2) var(--blur-m) var(--space-3) var(--shade)' && v.filter === 'blur(calc(var(--blur-m) / 2))' && !d.unread.length, JSON.stringify(d)); }
// a token nothing names is said, a gap, and only the layer it is on is left out
{ const none = { ...names, token: (t) => (/^No/.test(t) ? undefined : names.token(t)) }, drop = { type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000' };
  const wrong = [['x', 'offset'], ['y', 'offset'], ['blur', 'blur'], ['spread', 'spread'], ['color', 'colour']].filter(([k, what]) => {
    const d = declarations({ kind: 'container', shadow: { layers: [drop, { ...drop, [k]: 'No/1' }] } }, {}, none), v = Object.fromEntries(d.decls);
    return !(v['box-shadow'] === '0 1px 2px 0 #000000' && d.unstated?.gaps.some((g) => g.at === 'shadow' && g.why === `its ${what} No/1, no token named`)); });
  const blur = declarations({ kind: 'container', shadow: { layers: [{ type: 'LAYER_BLUR', blur: 'No/1' }] } }, {}, none), style = declarations({ kind: 'container', shadow: 'No/1' }, {}, none);
  // covers to-code: bound-effect
  ok('a token on an effect that nothing names is a gap, said, the other shadows still drawn', !wrong.length && [blur, style].every((d) => !d.decls.length && d.unstated?.gaps.some((g) => g.at === 'shadow')), JSON.stringify([wrong, blur, style])); }
// a shadow on words is their glyphs', not their box's: text-shadow, its blur read as box-shadow's, the first on top, no
// spread and no inset (https://www.w3.org/TR/css-text-decor-4/#text-shadow-property; no spread or inset in the property MDN documents, https://developer.mozilla.org/en-US/docs/Web/CSS/text-shadow); a style, a box-shadow list whose
// layers the contract does not hold, is a gap there
{ const drop = (o) => ({ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000040', ...o }), on = (e) => { const d = declarations(e, {}, names); return { ...d, v: Object.fromEntries(d.decls) }; };
  const t = on({ kind: 'text', shadow: { layers: [drop({ y: 'Space/1' }), drop({ x: 1, blur: 0, color: 'Shade' })] } }), odd = on({ kind: 'text', shadow: { layers: [drop({ spread: 3 }), drop({ type: 'INNER_SHADOW' })] } });
  const style = on({ kind: 'text', shadow: 'Elevation/1' }), none = on({ kind: 'text', shadow: 'none' });
  // covers to-code: shadow-on-text
  ok('a drop shadow on a text is text-shadow, top first; its spread and an inner one said; a style on it a gap; cleared, none',
    t.v['text-shadow'] === '1px 2px 0 var(--shade), 0 var(--space-1) 4px #00000040' && !('box-shadow' in t.v) && !t.unread.length
    && odd.v['text-shadow'] === '0 2px 4px #00000040' && odd.unread.some((u) => /spread/.test(u)) && odd.unread.some((u) => /inner/.test(u))
    && !style.decls.length && style.unstated.gaps.some((g) => g.at === 'shadow') && none.v['text-shadow'] === 'none' && !('box-shadow' in none.v), JSON.stringify([t, odd, style, none]));
  // a vector's follows its outline: filter: drop-shadow(), its third length the standard deviation, half box-shadow's blur
  // (https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow), before the layer's own blur; two are chained,
  // the second drawn of the first too, said; a rectangle's stays its box's
  const paths = [{ data: 'M 0 0 L 10 0 L 10 10 Z', windingRule: 'NONZERO' }], v = on({ kind: 'graphic', paths, shadow: { layers: [drop(), { type: 'LAYER_BLUR', blur: 6 }] } });
  const svg = Object.fromEntries(declarations({ kind: 'graphic', paths, shadow: { layers: [drop({ blur: 'Blur/m' })] } }, { vector: true }, names).decls);
  const two = on({ kind: 'graphic', paths, shadow: { layers: [drop(), drop({ y: 1, blur: 0 })] } }), box = on({ kind: 'graphic', shape: 'rectangle', shadow: { layers: [drop()] } });
  // covers to-code: shadow-on-vector
  ok('a drop shadow on a vector is filter: drop-shadow() at half the blur, before its layer blur; two chained, said; a rectangle\'s is box-shadow',
    v.v.filter === 'drop-shadow(0 2px 2px #00000040) blur(3px)' && !('box-shadow' in v.v) && svg.filter === 'drop-shadow(0 2px calc(var(--blur-m) / 2) #00000040)'
    && two.v.filter === 'drop-shadow(0 1px 0 #00000040) drop-shadow(0 2px 2px #00000040)' && two.unread.some((u) => /^shadow \(2 drop shadows/.test(u))
    && box.v['box-shadow'] === '0 2px 4px 0 #00000040' && !('filter' in box.v), JSON.stringify([v, svg, two, box])); }
// the three modes CSS names otherwise (https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode, its values: normal,
// …, plus-darker, plus-lighter; https://developers.figma.com/docs/plugins/api/BlendMode/ LINEAR_BURN, LINEAR_DODGE and
// PASS_THROUGH, a layer's own default, which blends nothing: normal, CSS's initial)
for (const [id, mode, css] of [
  // covers to-code: blend-plus-lighter blend-plus-darker blend-pass-through
  ['blend-plus-lighter', 'linear_dodge', 'plus-lighter'], ['blend-plus-darker', 'linear_burn', 'plus-darker'], ['blend-pass-through', 'pass_through', 'normal']]) {
  const got = decl({ kind: 'container', blend: mode }, {})['mix-blend-mode'];
  ok(`${id}: Figma's ${mode} is written ${css}`, got === css, got); }
// a blend whose support the capability's note holds in doubt is written and said, and no other is
{ const said = (e) => declarations({ kind: 'container', ...e }, { pseudo: true }, names).unread.filter((u) => /blend/.test(u));
  const cast = said({ width: 10, height: 10, shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#00000040', blendMode: 'LINEAR_BURN' }] } });
  ok('plus-darker is written and said to be drawn by no browser the repo can name; plus-lighter and a standard blend say nothing', /^blend \(plus-darker: .*formal syntax.*no browser support data/.test(said({ blend: 'linear_burn' })[0] || '')
    && cast.some((u) => /^shadow\.blendMode \(plus-darker: .*formal syntax/.test(u)) && !said({ blend: 'linear_dodge' }).length && !said({ blend: 'multiply' }).length && !said({ blend: 'pass_through' }).length, JSON.stringify([said({ blend: 'linear_burn' }), cast])); }
// a text's bound face fields as derive holds them, { token }: a family and a line height by their variables, the typed family
// beside one a family and never a variable; a style name's token holds a name no CSS property takes, so it is said
{ const t = (typography) => { const d = declarations({ kind: 'text', typography }, {}, names); return { v: Object.fromEntries(d.decls), unread: d.unread }; }, face = { fontFamily: 'Inter', fontSize: 14, fontWeight: 600, lineHeight: 20 };
  const both = t({ ...face, fontFamily: { token: 'Font/sans' }, fontSize: 'Font/size', lineHeight: { token: 'Font/line' } }), line = t({ ...face, lineHeight: { token: 'Font/line' } }), style = t({ ...face, fontStyle: { token: 'Font/style' } });
  // covers to-code: bound-text-fields
  ok('a bound family and a bound line height are their variables, a typed family beside one is that family, a bound style name is said',
    both.v['font-family'] === 'var(--font-sans)' && both.v['line-height'] === 'var(--font-line)' && both.v['font-size'] === 'var(--font-size)' && !both.unread.length
    && line.v['font-family'] === '"Inter"' && line.v['line-height'] === 'var(--font-line)' && !line.unread.length
    && style.v['font-family'] === '"Inter"' && !('font-style' in style.v) && style.v['font-weight'] === '600' && style.unread.length === 1 && /^typography\.fontStyle \(Font\/style: /.test(style.unread[0]), JSON.stringify([both, line, style])); }
// a token on a text's own field (https://developers.figma.com/docs/plugins/api/VariableBindableTextField/) is its var(), a
// number its px
{ const t = decl({ kind: 'text', paragraphIndent: 'Space/2', letterSpacing: 'Track/1' }, {}), n = decl({ kind: 'text', paragraphIndent: 12 }, {});
  // covers to-code: bound-text-fields
  ok('a token on a paragraph indent or a letter spacing is written by its variable, a number in px', t['text-indent'] === 'var(--space-2)' && t['letter-spacing'] === 'var(--track-1)' && n['text-indent'] === '12px', JSON.stringify([t, n])); }
// a fact the contract does not record is a gap: said, and nothing written for it, never 0, 50%, unset or a token's name made
// of what it holds (toolkit-standard §D 15)
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at), whys: (d.unstated?.gaps || []).map((g) => `${g.at}: ${g.why}`) }; };
  const box = { width: 100, height: 50, border: { start: 0, end: 0, top: 0, bottom: 0 } };
  // an override on a placed instance, and on a part inside one: the component's own fill stands, the gap is named
  const { sheetAndGaps } = await import('./to-code.mjs');
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20, background: 'C/soft' }, pic: { kind: 'container', parent: 'root', width: 8, height: 8, background: 'C/line' } } };
  const card = (over, inside, variants = []) => ({ contract: 1, component: 'Card', folder: 'card', props: { on: { type: 'boolean', default: false, figma: 'On' } }, variants, anatomy: { root: { kind: 'container', width: 40, height: 40 },
    tag: { kind: 'instance', component: 'Tag', parent: 'root', ...over }, ...(inside && { 'tag/pic': { kind: 'container', parent: 'tag', width: 8, height: 8, ...inside } }) } });
  const placed = (c) => { const r = sheetAndGaps(c, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tag: tag, Card: c } }); return { css: r.css.replace(/\/\*[\s\S]*?\*\//g, ''), at: r.unstated.gaps.map((g) => g.at) }; };
  const own = placed(card({ background: 'IMAGE' })), deep = placed(card({}, { background: 'IMAGE' })), whole = placed(card({ background: 'IMAGE:FILL' }));
  ok('an image fill of no scale mode set on a placed instance is a gap, its component\'s own fill never unset', own.at.join() === 'tag.background' && !/background[a-z_-]*:/.test(own.css) && !whole.at.length && /background[a-z_-]*:/.test(whole.css), JSON.stringify([own, whole]));
  ok('…and on a part inside a placed component', deep.at.join() === 'tag/pic.background' && !/background[a-z_-]*:/.test(deep.css), JSON.stringify(deep));
  const turned = placed(card({ background: 'C/one' }, { background: 'C/one' }, [{ when: { on: true }, set: { 'tag.background': 'IMAGE', 'tag/pic.background': 'IMAGE' } }]));
  ok('…and in a variant over the defaults\' own override: back to the component\'s own fill, never unset', turned.at.sort().join() === 'tag.background,tag/pic.background' && !/background[a-z_-]*: (unset|initial|;)/.test(turned.css) && /var\(--c-soft\)/.test(turned.css) && /var\(--c-line\)/.test(turned.css), JSON.stringify(turned));
  // centred by its near offset alone, its size or its parent's not known: where its centre sits is not known
  const mid = (o, at) => read({ kind: 'container', position: 'absolute', absolute: { x: 10, y: 10 }, constraints: { horizontal: 'center', vertical: 'center' }, ...o }, at);
  const lone = [mid({}, { box }), mid({ width: 8, height: 8 }, {}), mid({ width: 8, height: 8 }, { box: { ...box, width: null, height: null } })], known = mid({ width: 8, height: 8 }, { box });
  ok('a part centred with its near offset alone, its size or its parent\'s not known, is written at no inset and said', lone.every((d) => d.gaps.join() === 'absolute.end,absolute.bottom' && !Object.keys(d.v).some((p) => /^inset|^translate/.test(p))) && !known.gaps.length && 'inset-inline-start' in known.v, JSON.stringify([lone, known]));
  // a variable the snapshot could not name, wherever a name is written
  const V = 'VariableID:1:2', stops = [{ position: 0, color: '#ff0000' }, { position: 1, color: V }], turn = [[1, 0, 0], [0, 1, 0]];
  const unnamed = { 'a vector\'s fill': [{ kind: 'graphic', background: V }, { vector: true }, 'background'], 'a vector\'s stroke': [{ kind: 'graphic', border: { color: V, width: 1 } }, { vector: true }, 'border'], 'a text\'s colour': [{ kind: 'text', color: V }, {}, 'color'],
    'a text\'s stacked colours': [{ kind: 'text', color: ['C/one', V] }, {}, 'color'], 'a stroke': [{ kind: 'container', border: { color: V, width: 1, align: 'inside', inLayout: true } }, {}, 'border'], 'a ring': [{ kind: 'container', border: { color: V, width: 1 } }, {}, 'border'],
    'a fill\'s stop': [{ kind: 'container', background: { type: 'GRADIENT_LINEAR', transform: turn, stops } }, {}, 'background'], 'a stroke\'s stop': [{ kind: 'container', border: { color: { type: 'GRADIENT_LINEAR', transform: turn, stops }, width: 1, inLayout: true } }, {}, 'border'],
    'a radius': [{ kind: 'container', radius: V }, {}, 'radius'], 'a corner': [{ kind: 'container', radius: [V, 0, 0, 0] }, {}, 'radius'], 'a gap': [{ kind: 'container', layout: { direction: 'row', gap: V } }, { holds: true }, 'layout'], 'an opacity': [{ kind: 'container', opacity: V }, {}, 'opacity'],
    'a width': [{ kind: 'container', width: V }, {}, 'width'], 'a shadow\'s colour': [{ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: V }] } }, {}, 'shadow'] };
  const bad = Object.entries(unnamed).map(([what, [e, at, field]]) => [what, field, read(e, at)]).filter(([, field, d]) => /variableid|undefined/i.test(JSON.stringify(d.v)) || d.whys.join() !== `${field}: a variable the snapshot could not name`);
  ok('a variable the snapshot could not name is a gap on its field, once, never a token named after its id', !bad.length, JSON.stringify(bad));
  const lit = read({ kind: 'container', border: { color: V, width: 1 }, shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000' }] } });
  ok('…and a ring with no name leaves the shadow beside it drawn', lit.v['box-shadow'] === '0 1px 2px 0 #000000' && lit.gaps.join() === 'border', JSON.stringify(lit));
  // a grid cell's line and span, a scaled part's offset and size
  const cell = read({ kind: 'container', cell: { column: 1, columnSpan: 1, rowSpan: 1 } }, { grid: true }), span = read({ kind: 'container', cell: { row: 0, rowSpan: 1, column: 1 } }, { grid: true });
  ok('a grid cell whose line or span is not recorded is a gap, the other axis written', cell.gaps.join() === 'cell.row' && cell.v['grid-column'] === '2' && !('grid-row' in cell.v) && span.gaps.join() === 'cell.column' && span.v['grid-row'] === '1', JSON.stringify([cell, span]));
  const scaled = (o, at = { box }) => read({ kind: 'container', position: 'absolute', constraints: { horizontal: 'scale', vertical: 'min' }, absolute: { x: 10, y: 0 }, width: 20, height: 10, ...o }, at);
  const noOffset = scaled({ absolute: { y: 0 } }), noSize = scaled({ width: undefined }), hug = scaled({ width: 'hug' }), noBox = scaled({}, {});
  ok('a scaled part with no offset or no size recorded is a gap; one whose size or parent is no number, what CSS cannot say',
    noOffset.gaps.join() === 'absolute.x' && noSize.gaps.join() === 'width' && [hug, noBox].every((d) => !d.gaps.length && d.unread.some((u) => /is no number/.test(u))), JSON.stringify([noOffset, noSize, hug, noBox]));
  const inGrid = placed({ ...card({ cell: { column: 0, columnSpan: 1, rowSpan: 1 } }), anatomy: { ...card({ cell: { column: 0, columnSpan: 1, rowSpan: 1 } }).anatomy, root: { kind: 'container', width: 40, height: 40, layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FLEX', value: 1 }] } } } } });
  ok('…and a placed component\'s own place in a grid says it too', inGrid.at.join() === 'tag.cell.row', JSON.stringify(inGrid.at));
  // a gradient's stop with no colour, and a transform recorded apart from one CSS cannot draw
  const paint = (type, o) => read({ kind: 'container', width: 10, height: 10, background: { type, transform: turn, stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }], ...o } });
  const bare = ['GRADIENT_LINEAR', 'GRADIENT_RADIAL'].map((t) => paint(t, { stops: [{ position: 0, color: '#ff0000' }, { position: 1 }] }));
  ok('a gradient stop with no colour recorded is a gap', bare.every((d) => d.whys.join() === 'background: a gradient a stop of which names no colour' && !('background' in d.v)), JSON.stringify(bare));
  const flat = paint('GRADIENT_RADIAL', { transform: undefined }), askew = paint('GRADIENT_RADIAL', { transform: [[0.7, 0.4, 0], [-0.4, 0.9, 0]] });
  ok('a radial gradient recorded without its transform is a gap; one turned off the axes is what CSS cannot say', flat.whys.join() === 'background: a radial gradient recorded without its transform' && !askew.gaps.length && askew.unread.some((u) => /turned off the box's axes/.test(u)), JSON.stringify([flat, askew]));
  // a shadow's every part, and a blur's radius
  const drop = { type: 'DROP_SHADOW', x: 1, y: 1, blur: 2, spread: 0, color: '#000000' };
  const parts = [['x', 'offset'], ['y', 'offset'], ['blur', 'blur'], ['spread', 'spread'], ['color', 'colour']].map(([k, what]) => [k, what, read({ kind: 'container', shadow: { layers: [drop, { ...drop, [k]: undefined }] } })]).filter(([, what, d]) => d.whys.join() !== `shadow: its ${what} not recorded` || d.v['box-shadow'] !== '1px 1px 2px 0 #000000');
  ok('a shadow whose offset, blur, spread or colour is not recorded is a gap, never 0, the other shadows still drawn', !parts.length, JSON.stringify(parts));
  const vec = read({ kind: 'graphic', paths: [{ data: 'M 0 0 L 10 0 L 10 10 Z' }], shadow: { layers: [{ ...drop, blur: undefined }] } }), words = read({ kind: 'text', shadow: { layers: [{ ...drop, spread: undefined }] } });
  ok('…a vector\'s blur too; a text\'s spread, which text-shadow has none of, is none', vec.gaps.join() === 'shadow' && !('filter' in vec.v) && !words.gaps.length && words.v['text-shadow'] === '1px 1px 2px #000000', JSON.stringify([vec, words]));
  const soft = ['LAYER_BLUR', 'BACKGROUND_BLUR'].map((type) => read({ kind: 'container', shadow: { layers: [{ type }] } }));
  ok('a blur whose radius is not recorded is a gap', soft.every((d) => d.whys.join() === 'shadow: its blur not recorded' && !Object.keys(d.v).length), JSON.stringify(soft));
  const corner = read({ kind: 'container', radius: [4, undefined, 4, 4] });
  ok('a corner whose radius is not recorded is a gap, never 0', corner.gaps.join() === 'radius' && !('border-radius' in corner.v), JSON.stringify(corner)); }
// a variant whose own value is a gap leaves the defaults' standing, as an override on a placed instance does, never unset;
// what CSS cannot say of an override on a placed instance, or on a part inside one, is said
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const own = (over) => sheetAndGaps({ contract: 1, component: 'Pin', folder: 'pin', props: { on: { type: 'boolean', default: false, figma: 'On' }, big: { type: 'boolean', default: false, figma: 'Big' } }, anatomy: { root: { kind: 'container', width: 40, height: 40, background: 'C/soft', radius: 4 } },
    variants: [{ when: { big: true }, set: { 'root.background': 'C/line' } }, { when: { on: true }, set: over }] }, 'pin', {});
  const fill = own({ 'root.background': 'IMAGE' }), corner = own({ 'root.radius': [4, null, 4, 4] }), crop = own({ 'root.background': 'IMAGE:CROP' });
  ok('a part\'s own value that is a gap in a variant is said, and the defaults\' stands: never unset', fill.unstated.gaps.map((g) => g.at).join() === 'root.background' && !/background[a-z-]*: (unset|initial)/.test(uncommented(fill.css)) && /var\(--c-soft\)/.test(fill.css)
    && corner.unstated.gaps.map((g) => g.at).join() === 'root.radius' && !/border-radius: unset/.test(uncommented(corner.css)), fill.css + corner.css);
  ok('…one CSS cannot say is said as that', !crop.unstated.gaps.length && /CSS cannot say it: background \(an image fill at CROP[^)]*\) on root/.test(crop.css), crop.css);
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20, background: 'C/soft' }, pic: { kind: 'container', parent: 'root', width: 8, height: 8, background: 'C/line' } } };
  const card = (over, inside) => { const c = { contract: 1, component: 'Card', folder: 'card', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 40 }, tag: { kind: 'instance', component: 'Tag', parent: 'root', ...over }, ...(inside && { 'tag/pic': { kind: 'container', parent: 'tag', width: 8, height: 8, ...inside } }) } }; return sheetAndGaps(c, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tag: tag, Card: c } }); };
  // covers to-code: fill-video
  const wrong = [['IMAGE:CROP', 'an image fill at CROP'], ['VIDEO', 'a video paint']].flatMap(([bg, why]) => [[card({ background: bg }), 'tag'], [card({}, { background: bg }), 'tag/pic']].filter(([r, id]) => r.unstated.gaps.length || !new RegExp(`CSS cannot say it: background \\(${why}[^)]*\\) on ${id}\\. `).test(r.css)).map(([r]) => r.css));
  ok('…and on a placed instance, or a part inside one, it is said too', !wrong.length, wrong.join('\n'));
  ok('…an override CSS can write says nothing', !/CSS cannot say it/.test(card({ background: 'C/one' }, { background: 'C/one', filled: true }).css)); }
// a wrapped layout's lines, a grid's flow, a ratio, a trimmed text, its features and its link
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at) }; };
  const wrap = (l) => read({ kind: 'container', layout: { direction: 'row', wrap: true, gap: 4, crossGap: 8, ...l } }, { holds: true });
  const auto = wrap({}), spread = wrap({ counterAxisAlignContent: 'SPACE_BETWEEN' }), one = wrap({ wrap: undefined, counterAxisAlignContent: 'SPACE_BETWEEN' });
  // Figma divides the free space between the lines and respects counterAxisSpacing only at AUTO (@figma/plugin-typings,
  // counterAxisAlignContent); align-content takes space-between (mdn-data)
  // covers to-code: align-content
  ok('wrapped lines spread apart are align-content: space-between, their gap set aside; on a layout that does not wrap, said', spread.v['align-content'] === 'space-between' && !('row-gap' in spread.v) && !spread.unread.length && auto.v['row-gap'] === '0.5rem' && !('align-content' in auto.v)
    && !('align-content' in one.v) && one.unread.some((u) => /^layout\.counterAxisAlignContent/.test(u)), JSON.stringify([auto, spread, one]));
  const grid = (g) => read({ kind: 'container', layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FIXED', value: 20 }], ...g } } }, { holds: true });
  const flow = grid({ gridItemsPositioning: 'ROW_AUTO_FLOW' }), rows = grid({ gridAutoTracks: 'ROWS' }), still = grid({});
  // covers to-code: grid-auto-flow
  ok('a grid whose items flow by order is grid-auto-flow: row; one placed by hand says none', flow.v['grid-auto-flow'] === 'row' && !flow.unread.length && !('grid-auto-flow' in still.v) && !still.unread.length, JSON.stringify([flow, still]));
  // (Figma's typings state no size for a row it adds)
  // covers to-code: grid-auto-tracks
  ok('a grid that adds rows by itself: the size of an added row is recorded nowhere, so grid-auto-rows is not written but said, the rows it has written', !('grid-auto-rows' in rows.v) && rows.gaps.join() === 'layout.grid.gridAutoTracks' && rows.v['grid-template-rows'] === '1.25rem', JSON.stringify(rows));
  const ratio = (o, at) => read({ kind: 'container', width: 160, height: 90, targetAspectRatio: { x: 16, y: 9 }, ...o }, at), sized = ratio({}), across = ratio({ width: 'fill' }, { row: false, flow: true }), down = ratio({ height: 'fill' }, { row: false, flow: true }), odd = ratio({ targetAspectRatio: { x: 16 } });
  // covers to-code: aspect-ratio
  ok('a locked ratio is aspect-ratio, a size the ratio gives beside a side that fills left to it; one side of it missing is a gap', sized.v['aspect-ratio'] === '16 / 9' && sized.v['block-size'] === '5.625rem' && !sized.unread.length
    && across.v['aspect-ratio'] === '16 / 9' && !('block-size' in across.v) && across.v.flex === 'none' && !('inline-size' in down.v) && !('aspect-ratio' in odd.v) && odd.gaps.join() === 'targetAspectRatio', JSON.stringify([sized, across, down, odd]));
  const put = ratio({ kind: 'instance', component: 'Tag', width: 'fill' }, { row: false, flow: true });
  ok('…a placed component\'s own size there gives way to the ratio', put.v['aspect-ratio'] === '16 / 9' && put.v['block-size'] === 'auto' && put.v.flex === 'none', JSON.stringify(put));
  const trim = read({ kind: 'text', leadingTrim: 'CAP_HEIGHT' }), mixed = read({ kind: 'text', leadingTrim: 'mixed' });
  // covers to-code: leading-trim
  ok('a text trimmed to its cap height is text-box: trim-both cap alphabetic; a mixed one is said', trim.v['text-box'] === 'trim-both cap alphabetic' && !trim.unread.length && !('text-box' in mixed.v) && mixed.unread.some((u) => /^leadingTrim/.test(u)), JSON.stringify([trim, mixed]));
  const ot = read({ kind: 'text', openTypeFeatures: { CALT: false, SS01: true } }), some = read({ kind: 'text', openTypeFeatures: 'mixed' });
  // covers to-code: opentype
  ok('OpenType features are font-feature-settings, each tag in the case fonts register it, on or off; mixed ones are said', ot.v['font-feature-settings'] === '"calt" off, "ss01" on' && !ot.unread.length && !('font-feature-settings' in some.v) && some.unread.some((u) => /^openTypeFeatures/.test(u)), JSON.stringify([ot, some]));
  const url = read({ kind: 'text', hyperlink: { type: 'URL', value: 'https://example.com' } }), node = read({ kind: 'text', hyperlink: { type: 'NODE', value: '1:2' } });
  // covers to-code: hyperlink
  ok('a link is the markup\'s, said in the sheet; one to a layer says it has no address', !Object.keys(url.v).length && /^hyperlink \(.*<a href>/.test(url.unread.join()) && !Object.keys(node.v).length && /^hyperlink \(.*a layer/.test(node.unread.join()), JSON.stringify([url, node])); }
// a paint's own facts, a scrolling frame, a blur that grows and a percent line height
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.why) }; };
  const box = (background, o) => read({ kind: 'container', width: 40, height: 40, background, ...o }), solid = (o) => ({ type: 'SOLID', color: 'C/top', ...o });
  const spread = ['space-evenly', 'space-around'].map((align) => read({ kind: 'container', layout: { direction: 'row', align } }, { holds: true }));
  // covers to-code: main-align-space-evenly main-align-space-around
  ok('items spread evenly or around are justify-content by the same word', spread[0].v['justify-content'] === 'space-evenly' && spread[1].v['justify-content'] === 'space-around' && !spread.some((d) => d.unread.length), JSON.stringify(spread));
  const over = box(['C/low', solid({ blendMode: 'COLOR_BURN' })]), low = box(solid({ blendMode: 'MULTIPLY' })), none = ['LINEAR_DODGE', 'LINEAR_BURN'].map((blendMode) => box(['C/low', solid({ blendMode })]));
  // covers to-code: fill-blend
  ok('a paint\'s blend is background-blend-mode, a word a layer; with nothing under it, or in a mode that property has no word for, it is said, never swapped',
    over.v['background-blend-mode'] === 'color-burn, normal' && over.v.background === 'linear-gradient(var(--c-top), var(--c-top)), var(--c-low)' && !over.unread.length
    && low.v.background === 'var(--c-top)' && !('background-blend-mode' in low.v) && low.unread.some((u) => /^background \(a paint's blend multiply with nothing under it/.test(u))
    && none.every((d) => !('background-blend-mode' in d.v) && d.v.background) && /no plus-lighter\)$/.test(none[0].unread.join()) && /no plus-darker\)$/.test(none[1].unread.join()), JSON.stringify([over, low, none]));
  const hidden = [box(undefined), box([]), box(['C/low'])];
  ok('a hidden paint, which the contract leaves out of the list, draws no layer: none at all where it was the only one', hidden.slice(0, 2).every((d) => !Object.keys(d.v).some((p) => /^background/.test(p)) && !d.unread.length) && hidden[2].v.background === 'var(--c-low)', JSON.stringify(hidden));
  const word = read({ kind: 'text', color: solid({ blendMode: 'MULTIPLY' }) }), words = read({ kind: 'text', color: ['C/low', solid({ blendMode: 'SCREEN' })] }), vec = read({ kind: 'graphic', paths: [{ data: 'M 0 0 L 9 0 L 9 9 Z' }], background: solid({ opacity: 0.5 }) }, { vector: true });
  ok('…on a text and a vector too, a paint\'s opacity a share of its colour, a colour not named a gap', word.v.color === 'var(--c-top)' && word.unread.some((u) => /^color \(a paint's blend multiply/.test(u)) && words.v['background-blend-mode'] === 'screen, normal'
    && vec.v.fill === 'color-mix(in srgb, var(--c-top) 50%, transparent)' && box(solid({ color: undefined })).gaps.join() === 'a solid paint that names no colour', JSON.stringify([word, words, vec]));
  const turn = [[0, 1, 0], [-1, 0, 1]], sweep = (o, size) => box({ type: 'GRADIENT_ANGULAR', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: 'C/top' }], ...o }, size);
  const square = sweep({}), turned = sweep({ transform: turn }), wide = sweep({}, { width: 80 }), bare = sweep({ transform: undefined }), askew = sweep({ transform: [[1, 0, 0], [0, 2, 0]] }), part = sweep({ stops: [{ position: 0.25, color: '#ff0000' }, { position: 0.75, color: '#0000ff' }] });
  // covers to-code: fill-angular
  ok('an angular gradient on a square box is a conic-gradient from its handle, its seam blended; on any other box, or stretched, it is said; with no transform a gap',
    square.v.background === 'conic-gradient(from 90deg at 50% 50%, #ff0000 0%, var(--c-top) 100%)' && !square.unread.length && turned.v.background !== square.v.background && /^conic-gradient\(from \d+deg at 50% 50%/.test(turned.v.background)
    && part.v.background === 'conic-gradient(from 90deg at 50% 50%, #800080 0deg, #ff0000 25%, #0000ff 75%, #800080 360deg)' && ![wide, bare, askew].some((d) => d.v.background) && /unit square/.test(wide.unread.join()) && bare.gaps.length === 1 && /stretches or mirrors/.test(askew.unread.join()), JSON.stringify([square, turned, part, wide, bare, askew]));
  const image = (o) => box({ type: 'IMAGE', scaleMode: 'FILL', ...o }), toned = image({ filters: { contrast: 0.4 } }), crop = image({ scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.25]] });
  // covers to-code: image-filters
  ok('an image\'s filters are said by name, the image still drawn', / center \/ cover no-repeat$/.test(toned.v.background) && toned.unread.join() === 'background (an image fill\'s filters, contrast: CSS filters the whole element, not one background layer)', JSON.stringify(toned));
  const tiled = image({ scaleMode: 'TILE', scalingFactor: 0.5 });
  ok('…and a tile\'s own scale', / repeat$/.test(tiled.v.background) && /scalingFactor: not written/.test(tiled.unread.join()), JSON.stringify(tiled));
  // covers to-code: fill-image-crop
  ok('a cropped image is said, never drawn at a fit it does not have', !('background' in crop.v) && /^background \(an image fill at CROP/.test(crop.unread.join()), JSON.stringify(crop));
  const pattern = box({ type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 0, y: 0 } });
  // covers to-code: fill-pattern
  ok('a pattern is said, never taken for a colour', !('background' in pattern.v) && pattern.unread.join() === 'background (a pattern paint)', JSON.stringify(pattern));
  const off = read({ kind: 'container', width: 40, height: 40, hiddenFills: [{ at: 0, paint: '#00ff00' }] });
  // covers to-code: fill-visible
  ok('a fill switched off is said, and nothing painted for it', !Object.keys(off.v).some((p) => /^background/.test(p)) && off.unread.join() === 'hiddenFills', JSON.stringify(off));
  const strokes = read({ kind: 'container', width: 40, height: 40, border: { color: ['C/low', 'C/top'], width: 1, align: 'inside' } });
  // covers to-code: stroke-multiple
  ok('several strokes on one box are said, none drawn for the others', !Object.keys(strokes.v).some((p) => /^(border|outline|box-shadow)/.test(p)) && /^border \(a list of stroke paints/.test(strokes.unread.join()), JSON.stringify(strokes));
  const grows = read({ kind: 'container', shadow: { layers: [{ type: 'BACKGROUND_BLUR', blurType: 'PROGRESSIVE', blur: 8, startRadius: 0, startOffset: { x: 0, y: 0 }, endOffset: { x: 0, y: 1 } }] } });
  ok('a blur that grows across the box is said, never drawn as one even blur', !('backdrop-filter' in grows.v) && /^shadow \(a progressive background blur/.test(grows.unread.join()), JSON.stringify(grows));
  const tall = read({ kind: 'text', typography: typeFromFigma({ fontSize: 16, lineHeight: '150%', fontFamily: 'Inter', fontStyle: 'Regular' }) });
  // covers to-code: line-height-percent
  ok('a percent line height is a number with no unit, taken again of whatever size the text is drawn at', tall.v['line-height'] === '1.5' && !tall.unread.length, JSON.stringify(tall));
  const line = (lineHeight, o = {}) => read({ kind: 'text', typography: { fontFamily: 'Inter', fontSize: 'Font/size', fontWeight: 400, lineHeight, ...o } }), lines = [line('150%'), line('128.57%'), line(24), line(0), line({ token: 'Font/line' })];
  ok('…beside a size a mode changes too, where px stay px, Auto normal and a height a token names that token', lines.map((d) => d.v['line-height']).join() === '1.5,1.2857,1.5rem,normal,var(--font-line)' && lines.every((d) => d.v['font-size'] === 'var(--font-size)' && !d.unread.length), JSON.stringify(lines));
  const inPx = ['24', 'auto'].map((lineHeight) => read({ kind: 'text', typography: typeFromFigma({ fontSize: 16, lineHeight, fontFamily: 'Inter', fontStyle: 'Regular' }) }).v['line-height']);
  ok('a line height in px is written as that length, never a share it happens to be, and Auto as normal', inPx.join() === '1.5rem,normal', JSON.stringify(inPx));
  const scroll = (overflowDirection, o = { overflow: 'hidden' }) => read({ kind: 'container', overflowDirection, ...o }), across = scroll('HORIZONTAL'), down = scroll('VERTICAL'), both = scroll('BOTH'), open = scroll('VERTICAL', {}), still = scroll('NONE');
  // covers to-code: css-overflow-scroll
  ok('a frame that scrolls is overflow auto on its axis, the other cut; one open on the other axis is said', across.v.overflow === 'auto hidden' && down.v.overflow === 'hidden auto' && both.v.overflow === 'auto' && still.v.overflow === 'hidden'
    && ![across, down, both, still].some((d) => d.unread.length) && open.v.overflow === 'hidden auto' && /^overflow \(open on the axis/.test(open.unread.join()), JSON.stringify([across, down, both, open, still])); }
// a mask: the parts after it cut to its outline, each in its own box; what no clip-path states is said on the mask
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const pin = (x, y, width, height, o) => ({ kind: 'container', parent: 'root', width, height, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x, y }, background: 'C/line', ...o });
  const css = (m, photo) => sheetAndGaps({ contract: 1, component: 'Pic', folder: 'pic', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 40 }, under: pin(0, 0, 40, 40), shade: pin(10, 5, 20, 20, { mask: true, maskType: 'VECTOR', ...m }), photo: pin(0, 0, 40, 30, photo) } }, 'pic', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }).css;
  const square = css({ radius: 4 }), round = css({ shape: 'ellipse' }), others = [css({ maskType: 'ALPHA' }), css({ maskType: undefined }), css({}, { width: 'C/w' })];
  // covers to-code: mask
  ok('a mask cuts the parts after it to its outline and paints nothing; one no clip states is said with the parts it cuts, and cuts none',
    has(square, '.ds-pic > .ds-pic__photo', { 'clip-path': 'inset(5px 10px 5px 10px round 4px)' }) && has(square, '.ds-pic > .ds-pic__shade', { visibility: 'hidden' }) && !/mask/.test(square) && (square.match(/clip-path/g) || []).length === 1
    && has(round, '.ds-pic > .ds-pic__photo', { 'clip-path': 'ellipse(10px 10px at 20px 15px)' }) && others.every((c) => !/clip-path:|visibility:/.test(c) && /mask \(it cuts photo: /.test(c)), [square, ...others].join('\n')); }
// a text whose parts differ in more than their fills: a span each, every field the part holds written on it by the text's
// own writer; what only a block takes, and a link, said; colorRanges beside it, an older contract's, unchanged above
{ const { sheetAndGaps, runCuts } = await import('./to-code.mjs');
  const seg = (o, text) => ({ contract: 1, component: 'Note', folder: 'note', props: {}, variants: [], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Read the terms', color: 'Text/primary', ...text, styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 14, ...o }] } } });
  const run = (o, text) => { const c = seg(o, text), css = sheetAndGaps(c, 'note', { naming: ELEMENT }).css; return { cuts: runCuts(c, 'label'), css, d: Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('> [data-run="1"]')).map((r) => r.d)) }; };
  const all = run({ typography: 'literal 14/20 semibold Brand Sans', letterSpacing: 1, textCase: 'upper', textDecoration: 'underline', openTypeFeatures: { SS01: true }, color: 'Text/link', fillStyle: 'Link' });
  const block = run({ paragraphIndent: 8, textWrapStyle: 'balance', hyperlink: { type: 'URL', value: 'https://example.com' } }), face = run({ typography: 'literal' });
  const two = run({ color: [{ type: 'SOLID', color: '#ff0000' }, { type: 'SOLID', color: '#0000ff', opacity: 0.5 }] });
  const spaced = run({ typography: 'literal 14/20 semibold Brand Sans' }, { typography: 'literal 14/20 regular italic Brand Sans', letterSpacing: 2 });
  ok('a part keeps what it shares with its text and hands back what it does not: only its weight and slant are its own', JSON.stringify(spaced.d) === '{"font-weight":"600","font-style":"normal"}', JSON.stringify(spaced.d));
  const track = (text, part) => run(part, { typography: 'literal 20/30 regular Brand Sans', letterSpacing: '2%', ...text }).d['letter-spacing'] ?? null, big = { typography: 'literal 40/60 regular Brand Sans' };
  ok('a part of a text of another size writes its share of its own size again, as an em is handed on as the length it came to; one of the text\'s size, or a spacing in px, is inherited',
    JSON.stringify([track({}, { ...big, letterSpacing: '2%' }), track({}, big), track({}, { typography: 'literal 20/30 bold Brand Sans', letterSpacing: '2%' }), track({ letterSpacing: 1 }, { ...big, letterSpacing: 1 }), track({}, { ...big, letterSpacing: 1 })]) === '["0.02em","0.02em",null,null,"1px"]', JSON.stringify(track({}, { ...big, letterSpacing: '2%' })));
  // covers to-code: mixed-ranges
  ok('a text of several styles is cut at each part and each part takes every field it holds; what a span cannot hold is said',
    JSON.stringify(all.cuts) === '[0,5,14]' && all.d['font-weight'] === '600' && /Brand Sans/.test(all.d['font-family']) && 'font-size' in all.d && 'line-height' in all.d && 'letter-spacing' in all.d && all.d['text-transform'] === 'uppercase' && /underline/.test(Object.entries(all.d).filter(([k]) => /decoration/.test(k)).join()) && all.d['font-feature-settings'] === '"ss01" on' && /--text-link/.test(all.d.color)
    && !('text-indent' in block.d) && !('text-wrap-style' in block.d) && ['paragraphIndent (', 'textWrapStyle (', 'hyperlink ('].every((f) => block.css.includes(f)) && !('font-size' in face.d) && /typography/.test(face.css) && two.d['background-clip'] === 'text' && two.d.color === 'transparent', JSON.stringify([all.d, block, face, two], null, 1)); }
// a part that hands back a case or a decoration its text does not have, or takes its text's case off, is no gap; what CSS
// draws under every part of a text, its decoration, is one where a part has another; features taken off are written off
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const at = (text, o) => { const css = sheetAndGaps({ contract: 1, component: 'Note', folder: 'note', props: {}, variants: [], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Read the terms', typography: 'literal 14/20 regular Brand Sans', ...text, styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 14, ...o }] } } }, 'note', { naming: ELEMENT }).css; return { css, d: Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('> [data-run="1"]')).map((r) => r.d)), said: /Not written/.test(css) }; };
  const upper = [at({ textCase: 'upper' }, { textCase: 'none' }), at({ textCase: 'upper' }, { textCase: 'original' })], caps = at({ textCase: 'small_caps' }, { textCase: 'none' }), plain = [at({}, { textCase: 'none' }), at({}, { textDecoration: 'none' })], space = at({ letterSpacing: 2 }, { letterSpacing: 0 });
  ok('a part of a text whose case is none is written so and said nowhere, nor is a decoration of none on a text of none, nor a spacing of 0', upper.every((x) => x.d['text-transform'] === 'none' && !x.said) && caps.d['font-variant-caps'] === 'normal' && !caps.said && plain.every((x) => !Object.keys(x.d).length && !x.said) && space.d['letter-spacing'] === '0' && !space.said, JSON.stringify([upper, caps, plain, space], null, 1));
  const lined = [at({ textDecoration: 'underline' }, { textDecoration: 'none' }), at({ textDecoration: 'underline' }, { textDecoration: 'strikethrough' })], same = at({ textDecoration: 'underline' }, { textDecoration: 'underline' });
  ok('a part whose decoration is not its text\'s is said: CSS draws the text\'s under every part of it', lined.every((x) => /textDecoration \(the underline of the whole text/.test(x.css)) && !same.said && lined[1].d['text-decoration-line'] === 'line-through', JSON.stringify([lined, same], null, 1));
  const off = at({ openTypeFeatures: { SS01: true } }, { openTypeFeatures: {} });
  ok('a part with none of its text\'s font features has them off', off.d['font-feature-settings'] === 'normal' && !off.said, JSON.stringify(off)); }
// a part that fills its row's height up to a cap, through the sheet (browser-fact:percent-height-resolves): stretched in a row
// its content sizes, 100% of one with a height, by what the row says of itself and, where the row fills or takes a share, by
// what holds it; in the one variant or state that hugs, there alone; where nothing says, 100% and said
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const row = (o, crossAlign = 'center') => ({ kind: 'container', layout: { direction: 'row', gap: 0, crossAlign }, ...o }), bar = (o) => ({ kind: 'container', order: 0, width: 20, height: 'fill', maxHeight: 40, background: 'C/line', ...o });
  const sheet = (anatomy, more = {}) => sheetAndGaps({ contract: 1, component: 'Row', folder: 'row', props: {}, variants: [], anatomy, ...more }, 'row', { naming: ELEMENT }).css;
  const of = (css, end = '[data-part="bar"]') => Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith(end)).map((r) => r.d)), said = (css) => /maxHeight \(/.test(css);
  const stretched = (css, end) => { const x = of(css, end); return x['align-self'] === 'stretch' && !/100%/.test(x['block-size'] || ''); }, whole = (css, end) => { const x = of(css, end); return x['block-size'] === '100%' && !('align-self' in x); };
  const one = (o, at) => sheet({ root: row(o, at), bar: bar({ parent: 'root' }) });
  const hugs = [one({ height: 'hug' }), one({ height: 'hug' }, 'start')], fixed = [one({ height: 60 }), one({ height: 'C/h' })], start = one({ height: 60 }, 'start');
  ok('a capped fill down is stretched in a row that hugs or starts its items, and 100% of a row of a stated height; the cap a hugging row cannot centre is said', hugs.every((c) => stretched(c)) && said(hugs[0]) && !said(hugs[1]) && stretched(start) && fixed.every((c) => whole(c) && !said(c)), [...hugs, ...fixed, start].join('\n'));
  const held = (outer, height, o) => sheet({ root: outer, box: row({ parent: 'root', order: 0, height, ...o }), bar: bar({ parent: 'box' }) });
  const column = (o) => ({ kind: 'container', layout: { direction: 'column', gap: 0 }, ...o });
  const given = [held(row({ height: 'hug' }), 'fill'), held(column({ height: 'hug' }), 'fill'), held(row({ height: 60 }), '50%'), held(row({ height: 60 }), 'fill', { maxHeight: 50 })], none = [held(row({ height: 'hug' }), '50%'), held(column({ height: 'hug' }), '50%')];
  ok('a row that fills has the height its parent gives it, and one that takes a share has one only where its parent does', given.every((c) => whole(c) && !said(c)) && none.every((c) => stretched(c) && said(c)), [...given, ...none].join('\n'));
  const unsaid = [one({ height: 'fill' }), one({}), held({ kind: 'container', height: 60 }, 'fill'), held(row({}), '50%')];
  ok('…and where the contract does not say what gives the row its height, 100% is written and said', unsaid.every((c) => whole(c) && said(c)), unsaid.join('\n'));
  const props = { size: { type: 'enum', values: ['tall', 'snug'], default: 'tall' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } };
  const tree = { root: row({ height: 60 }), bar: bar({ parent: 'root' }) };
  for (const [k, v, cond] of [['size', 'snug', /size="?snug/], ['state', 'hover', /:hover/]]) { const css = sheet(tree, { props: { [k]: props[k] }, variants: [{ when: { [k]: v }, set: { 'root.height': 'hug' } }] });
    const rest = Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('[data-part="bar"]') && !cond.test(r.sel)).map((r) => r.d)), there = Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('[data-part="bar"]') && cond.test(r.sel)).map((r) => r.d));
    ok(`a row that hugs only at ${k} ${v} stretches it there alone, and hands back its 100%`, rest['block-size'] === '100%' && !('align-self' in rest) && there['align-self'] === 'stretch' && 'block-size' in there && there['block-size'] !== '100%', css); }
  const turned = (height) => sheet({ root: row({ height }), bar: { ...bar({ parent: 'root' }), width: 'fill', height: 20, maxHeight: undefined, maxWidth: 40, rotation: 90 } }), wrap = (css) => sheetRules(css).filter((r) => /bar/.test(r.sel) && r.d['container-type'] === 'size').map((r) => r.d)[0] || {};
  const T = [turned('hug'), turned(60)];
  ok('a part turned a quarter in a row that hugs has its wrapper stretched so, and the cap said as its width\'s', wrap(T[0])['align-self'] === 'stretch' && !('block-size' in wrap(T[0])) && /maxWidth \(/.test(T[0]) && wrap(T[1])['block-size'] === '100%' && !/max(Width|Height) \(/.test(T[1]), T.join('\n'));
  const across = sheet({ root: row({ height: 'hug' }), bar: { ...bar({ parent: 'root' }), rotation: 90, width: 20 } });
  ok('…and its own height, which lies along the row once turned, is said nowhere', !/max(Width|Height) \(/.test(across), across);
  // (a part may bear any name, `undefined` too, a value a library's own icon is given: the root is in none, so never in it)
  const named = sheet({ root: row({ height: 60 }), undefined: bar({ parent: 'root' }) });
  ok('a part named undefined holds nothing: the root has no box above it', whole(named, '[data-part="undefined"]'), named);
  // a placed component whose row the placer lets hug: the part inside is stretched there, over its own sheet's 100%
  const slab = { contract: 1, component: 'Slab', folder: 'slab', props: {}, variants: [], anatomy: { root: row({ height: 60 }), box: row({ parent: 'root', order: 0, height: 60 }), 'box/bar': bar({ parent: 'box' }) } };
  const host = { contract: 1, component: 'Row', folder: 'row', props: {}, variants: [], anatomy: { root: row({ height: 60 }), slab: { kind: 'instance', component: 'Slab', parent: 'root', order: 0 }, 'slab/box': row({ parent: 'slab', order: 0, height: 'hug' }), 'slab/box/bar': bar({ parent: 'slab/box' }) } };
  const placed = sheetAndGaps(host, 'row', { naming: ELEMENT, library: { slab, row: host } }).css;
  ok('a part of a placed component whose row the placer lets hug is stretched there', /align-self: stretch/.test(placed), placed); }
// a layer at Figma's NORMAL composites as one group; any other blend, or none recorded, writes no isolation
{ const at = (blend) => decl({ kind: 'container', ...(blend && { blend }) }, {});
  ok('a part at normal is isolated, one at another blend or none recorded is not', at('normal').isolation === 'isolate' && !('isolation' in at('multiply')) && !('isolation' in at()), JSON.stringify([at('normal'), at('multiply'), at()])); }
// what a sheet carries that CSS draws nothing of: an instance's scale, and an isolation written for stacking alone
{ const { sheetAndGaps } = await import('./to-code.mjs'), held = { contract: 1, component: 'Held', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20, layout: { direction: 'row', gap: 0 } } } };
  const box = (more = {}) => ({ kind: 'container', width: 40, height: 40, layout: { direction: 'row', gap: 0 }, ...more });
  const wrap = (scaleFactor, variants = []) => ({ contract: 1, component: 'Wrap', props: { big: { type: 'boolean', default: false } }, variants, anatomy: { root: box(), it: { kind: 'instance', component: 'Held', parent: 'root', order: 0, width: 15, height: 15, ...(scaleFactor && { scaleFactor }) } } });
  for (const [how, library] of [['the library holds', { Held: held }], ['it does not', {}]]) {
    const css = (c) => sheetAndGaps(c, 'wrap', { naming: ELEMENT, library: { ...library, wrap: c } }).css, marks = (c) => sheetRules(css(c)).filter((r) => '--figma-scale' in r.d).map((r) => r.d['--figma-scale']);
    const drawn = (c) => sheetRules(css(c)).map((r) => [r.sel, Object.entries(r.d).filter(([p]) => p !== '--figma-scale')]).filter(([, d]) => d.length);
    ok(`a placed instance of a component ${how} carries its scale raw, unset where a variant has none, and draws as one unscaled`, isDeepStrictEqual([marks(wrap(0.75)), marks(wrap()), marks(wrap(undefined, [{ when: { big: true }, set: { 'it.scaleFactor': 1.3333333730697632 } }]))], [['0.75'], [], ['1.3333333730697632']]) && isDeepStrictEqual(drawn(wrap(0.75)), drawn(wrap())), css(wrap(0.75))); }
  { const mid = wrap(0.75), host = { contract: 1, component: 'Host', props: {}, variants: [], anatomy: { root: box({ width: 60 }), wrap: { kind: 'instance', component: 'Wrap', parent: 'root', order: 0, width: 40, height: 40 }, 'wrap/it': { kind: 'instance', component: 'Held', parent: 'wrap', order: 0, width: 20, height: 20 } } }, library = { Held: held, Wrap: mid, host };
    const said = (c, folder) => sheetRules(sheetAndGaps(c, folder, { naming: ELEMENT, library }).css).flatMap((r) => Object.entries(r.d).filter(([p]) => p.includes('--figma-scale'))), [own] = said(mid, 'wrap'), [over] = said(host, 'host'), hook = /^var\((--[\w-]+), 0\.75\)$/.exec((own || [])[1] || '');
    ok('a component placing one whose inner instance is scaled, its own not, takes the scale away through its hook: empty, never the 0.75 below', !!hook && !!over && over[0] === hook[1] && /^var\(--[\w-]+,\s*\)$/.test(over[1]), JSON.stringify([own, over])); }
  const pile = (firstOnTop, more = {}) => sheetRules(sheetAndGaps({ contract: 1, component: 'Pile', props: {}, variants: [], anatomy: { root: box({ layout: { direction: 'row', gap: -8, ...(firstOnTop && { firstOnTop }) }, ...more }), ...Object.fromEntries(['a', 'b'].map((k, order) => [k, { kind: 'container', parent: 'root', order, width: 20, height: 20, background: '#ff0000' }])) } }, 'pile', { naming: ELEMENT }).css).map((r) => r.d).filter((d) => 'isolation' in d).map((d) => [d['--figma-stacks'] ?? null, d['mix-blend-mode'] ?? null]);
  ok('an isolation the sheet adds to stack a box\'s children is marked so, and a design\'s normal blend is not', isDeepStrictEqual([pile(true), pile(false, { blend: 'normal' }), pile(true, { blend: 'normal' }), pile(false)], [[['true', null]], [[null, 'normal']], [['true', 'normal']], []]), JSON.stringify([pile(true), pile(false, { blend: 'normal' }), pile(true, { blend: 'normal' }), pile(false)])); }
// a text's paint that is no one colour is clipped to its glyphs, or said on the colour; never dropped, never a token's name
{ const say = (e) => { const d = declarations({ kind: 'text', width: 100, height: 20, ...e }, {}, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), said: [...d.unread, ...((d.unstated || {}).gaps || []).map((g) => g.at)].join() }; };
  const g = { type: 'GRADIENT_LINEAR', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] };
  const one = say({ color: g }), list = say({ color: [g] }), named = say({ color: 'GRADIENT_RADIAL' }), video = say({ color: { type: 'VIDEO' } }), over = say({ color: g, background: '#ffffff' });
  ok('a gradient as a text\'s colour is its background clipped to the glyphs, one no CSS draws is said', [one, list].every((x) => /linear-gradient/.test(x.v.background) && x.v['background-clip'] === 'text' && x.v.color === 'transparent') && [named, video, over].every((x) => !('color' in x.v) && /^color/.test(x.said)), JSON.stringify([one, list, named, video, over])); }
// what the contract does not state is said, never a number or a side taken for it
{ const say = (e) => { const d = declarations({ kind: 'container', ...e }, { holds: true }, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), gaps: ((d.unstated || {}).gaps || []).map((g) => g.at).join() }; };
  const pad = say({ layout: { direction: 'row', gap: 0, padding: { top: 4, bottom: 4, start: 8 } } }), dir = say({ layout: { gap: 0 } }), arc = say({ shape: 'ellipse', arc: { start: 0, end: 90 } });
  ok('a padding side, a direction or an arc\'s hollow not recorded is said, the rest written', !('padding' in pad.v) && 'padding-inline-start' in pad.v && 'padding-block-start' in pad.v && !('padding-inline-end' in pad.v) && /layout\.padding\.end/.test(pad.gaps)
    && !('flex-direction' in dir.v) && /layout\.direction/.test(dir.gaps) && !('mask' in arc.v) && /arc\.inner/.test(arc.gaps), JSON.stringify([pad, dir, arc])); }
// a stroke's reach is the weight its sides record, not 1; an unrecorded shadow length reaches anywhere
{ const { paintReach } = await import('./to-code.mjs');
  const A = (o) => ({ root: { kind: 'container', width: 100, height: 100 }, a: { kind: 'container', parent: 'root', position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 10, y: 10, end: 70, bottom: 70 }, width: 20, height: 20, ...o } });
  const reach = (o) => paintReach(A(o), 'root', 'a'), line = (o) => ({ border: { color: 'C/line', align: 'outside', ...o } });
  ok('an outside stroke reaches as far as its sides say, one of no recorded weight anywhere, and a shadow of no recorded blur anywhere', reach(line({ sides: { top: 4, end: 4, bottom: 4, start: 4 } })) === 6 && reach(line({})) === -Infinity
    && reach({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, spread: 0 }] } }) === -Infinity && reach({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, blur: 3, spread: 0 }] } }) === 7, JSON.stringify([reach(line({ sides: { top: 4, end: 4, bottom: 4, start: 4 } })), reach(line({}))])); }
// a mask hidden in one variant cuts nothing there: the parts after it whole again
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const pin = (o) => ({ kind: 'container', parent: 'root', width: 20, height: 20, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 0, y: 0 }, background: 'C/line', ...o });
  const css = sheetAndGaps({ contract: 1, component: 'Pic', folder: 'pic', props: { bare: { type: 'boolean', default: false, figma: 'Bare' } }, variants: [{ when: { bare: true }, remove: ['shade'] }], anatomy: { root: { kind: 'container', width: 40, height: 40 }, shade: pin({ mask: true, maskType: 'VECTOR' }), photo: pin({ width: 40, height: 40 }) } }, 'pic', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }).css;
  const photo = sheetRules(css).filter((r) => /__photo$/.test(r.sel) && 'clip-path' in r.d);
  ok('a mask one variant hides cuts there nothing', photo.length === 2 && /^inset/.test(photo[0].d['clip-path']) && /unset|none/.test(photo[1].d['clip-path']) && /bare/.test(photo[1].sel), css); }
// the facts CSS states and Figma has no field for (a contract started in code), each written as the contract holds it
{ const read = (e, at = {}) => { const d = declarations({ kind: 'container', ...e }, at, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at) }; };
  const is = (d, v) => Object.entries(v).every(([p, x]) => d.v[p] === x);
  const { sheetAndGaps } = await import('./to-code.mjs');
  const cleared = read({ blend: 'none' });
  ok('a blend an instance set back writes no blend and no isolation, and says nothing', !Object.keys(cleared.v).length && clean(cleared), JSON.stringify(cleared));
  const pin = { constraints: { horizontal: 'min', vertical: 'max' }, absolute: { x: 8, y: 0, end: 0, bottom: 16 } }, fixed = read({ position: 'fixed', ...pin });
  // covers to-code: css-fixed
  ok('a fixed part is position: fixed at the insets its constraints pin', is(fixed, { position: 'fixed', 'inset-inline-start': '0.5rem', 'inset-block-end': '1rem' }) && clean(fixed) && is(read({ position: 'absolute', ...pin }), { position: 'absolute' })
    && read({ position: 'fixed', ...pin }, { box: { width: 90, height: 90, border: { start: 2, end: 2, top: 2, bottom: 2 } } }).v['inset-inline-start'] === '0.375rem', JSON.stringify(fixed));
  const sticky = read({ position: 'sticky' }, { anchors: true, flow: true });
  // covers to-code: css-sticky
  ok('a sticky part is position: sticky at the top edge, where Figma\'s stops, never relative or absolute, and nothing is said', is(sticky, { position: 'sticky', 'inset-block-start': '0' }) && !sticky.gaps.length && clean(sticky), JSON.stringify(sticky));
  const line = (o, at) => read({ border: { color: '#ff0000', width: 4, inLayout: true, ...o } }, at), styles = ['double', 'groove', 'ridge', 'inset', 'outset'];
  const ring = line({ borderStyle: 'double', inLayout: false }), around = line({ borderStyle: 'ridge', align: 'outside', inLayout: false });
  // covers to-code: css-border-style
  ok('a stroke\'s line style is its border\'s or its outline\'s; one drawn as a shadow says it', styles.every((s) => is(line({ borderStyle: s }), { 'border-top': `4px ${s} #ff0000`, 'border-inline-start': `4px ${s} #ff0000` }) && clean(line({ borderStyle: s })))
    && around.v.outline === '4px ridge #ff0000' && /^border\.borderStyle \(double/.test(ring.unread.join()) && line({}).v['border-top'] === '4px solid #ff0000', JSON.stringify([ring, around]));
  const four = { top: '#ff0000', end: 'C/line', bottom: '#0000ff', start: '#00ff00' }, sides = line({ color: four }), shade = line({ color: four, inLayout: false }), lost = line({ color: { ...four, end: null } });
  // covers to-code: css-per-side-color
  ok('a stroke of a colour per side draws each side in its own, as a border or a shadow; a side with none recorded is said, the others drawn',
    is(sides, { 'border-top': '4px solid #ff0000', 'border-inline-end': '4px solid var(--c-line)', 'border-bottom': '4px solid #0000ff', 'border-inline-start': '4px solid #00ff00' }) && clean(sides)
    && shade.v['box-shadow'] === 'inset 0 4px 0 0 #ff0000, inset calc(-1 * 4px * var(--inline-sign, 1)) 0 0 0 var(--c-line), inset 0 -4px 0 0 #0000ff, inset calc(4px * var(--inline-sign, 1)) 0 0 0 #00ff00' && clean(shade)
    && !('border-inline-end' in lost.v) && 'border-top' in lost.v && lost.gaps.join() === 'border.color.end', JSON.stringify([sides, shade, lost]));
  const round = (radius) => read({ radius }).v['border-radius'];
  // covers to-code: css-elliptical-radius
  ok('an elliptical radius is written as it is, one corner of four in the two lists CSS takes', round('10px / 20px') === '10px / 20px' && round('50% 0 / 20% 10px') === '50% 0 / 20% 10px' && round(['10px / 20px', 4, 0, 'Radius/m']) === '10px 4px 0 var(--radius-m) / 20px 4px 0 var(--radius-m)', JSON.stringify([round('10px / 20px'), round(['10px / 20px', 4, 0, 'Radius/m'])]));
  // covers to-code: css-percent-radius
  ok('a percentage radius is written as it is, a token by its variable', round('50%') === '50%' && round(['50%', 0, 4, 0]) === '50% 0 4px 0' && round('Radius/50%') === 'var(--radius-50-)' && round('Radius / 4') === names.token('Radius / 4'), JSON.stringify([round('50%'), round('Radius/50%'), round('Radius / 4')]));
  const cuts = ['bevel', 'scoop', 'notch', 'square'];
  // covers to-code: css-corner-shape-other
  ok('a corner\'s shape is corner-shape by the same word', cuts.every((s) => is(read({ radius: 8, cornerShape: s }), { 'corner-shape': s, 'border-radius': '8px' }) && clean(read({ radius: 8, cornerShape: s }))) && !('corner-shape' in read({ radius: 8 }).v));
  const tone = read({ filter: 'grayscale(1) contrast(1.2)' }), soft = read({ filter: 'grayscale(1)', shadow: { layers: [{ type: 'LAYER_BLUR', blur: 8 }] } });
  // covers to-code: css-filter-misc
  ok('CSS\'s other filters are filter as stated, beside a layer blur on the same property, their order said', tone.v.filter === 'grayscale(1) contrast(1.2)' && clean(tone) && soft.v.filter === 'grayscale(1) blur(4px)' && /^filter \(its order/.test(soft.unread.join()), JSON.stringify([tone, soft]));
  const stripes = 'repeating-linear-gradient(45deg, #ff0000 0 10px, #0000ff 10px 20px)';
  // covers to-code: css-repeating-gradient
  ok('a repeating gradient is its background as stated, alone or over another paint', read({ background: stripes }).v.background === stripes && read({ background: ['#ffffff', stripes] }).v.background === `${stripes}, #ffffff` && clean(read({ background: stripes })), JSON.stringify(read({ background: ['#ffffff', stripes] })));
  const flow = (direction, o) => read({ layout: { direction, gap: 8, ...o } }, { holds: true }), kid = (direction) => sheetAndGaps({ contract: 1, component: 'Rev', folder: 'rev', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction, gap: 0 } }, a: { kind: 'container', parent: 'root', width: 'fill', height: 20 } } }, 'rev', { naming: ELEMENT }).css;
  // covers to-code: css-direction-reverse
  ok('a reversed flow is flex-direction as stated, a child filling it sized along the same axis as one that is not', ['row-reverse', 'column-reverse'].every((d) => flow(d).v['flex-direction'] === d && clean(flow(d)) && kid(d).replaceAll(d, d.split('-')[0]) === kid(d.split('-')[0]))
    && flow('row-reverse', { gap: -4 }).v.gap === undefined && !flow('row-reverse', { gap: -4 }).unread.length, kid('column-reverse'));
  const auto = read({ margin: '0 auto' });
  // covers to-code: css-margin-auto
  ok('a margin is written as stated', auto.v.margin === '0 auto' && clean(auto), JSON.stringify(auto));
  const areas = '"head head" "nav main"', grid = read({ layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }], gridTemplateAreas: areas } } }, { holds: true });
  // covers to-code: css-grid-areas
  ok('a grid\'s areas are grid-template-areas as stated', grid.v['grid-template-areas'] === areas && clean(grid), JSON.stringify(grid));
  const type = (typography) => read({ kind: 'text', typography }), vary = type({ fontSize: 16, lineHeight: 24, fontWeight: 'Weight/m', variationSettings: { opsz: 14, GRAD: -25 } }), fluid = type({ fontSize: 'clamp(1rem, 2vw, 2rem)' });
  // covers to-code: css-font-variation
  ok('a text\'s axes are font-variation-settings, its other fields each their own property', is(vary, { 'font-variation-settings': '"opsz" 14, "GRAD" -25', 'font-size': '1rem', 'line-height': '1.5rem', 'font-weight': 'var(--weight-m)' }) && clean(vary), JSON.stringify(vary));
  // covers to-code: css-fluid-type
  ok('a CSS function as a size of type is font-size as stated, a token by its variable; a family alone is itself', fluid.v['font-size'] === 'clamp(1rem, 2vw, 2rem)' && clean(fluid) && type({ fontSize: 'Size/m' }).v['font-size'] === 'var(--size-m)' && type({ fontFamily: 'Inter' }).v['font-family'] === '"Inter"' && clean(type({ fontFamily: 'Inter' })), JSON.stringify(fluid));
  const timed = read({ transition: 'opacity var(--time-fast) var(--ease-in)' });
  // covers to-code: var-easing-timing
  ok('a transition naming a time\'s and an easing\'s properties keeps both, as the token build names them (test-build-tokens.mjs)', is(timed, { transition: 'opacity var(--time-fast) var(--ease-in)' }) && clean(timed) && tokenNames.token('Time/fast') === 'var(--time-fast)', JSON.stringify(timed));
  const move = read({ transition: 'opacity 200ms ease-in', animation: 'spin 1s linear infinite' });
  // covers to-code: css-transition
  ok('a transition and an animation are written as stated, the animation\'s keyframes said', is(move, { transition: 'opacity 200ms ease-in', animation: 'spin 1s linear infinite' }) && move.gaps.join() === 'animation' && clean(read({ transition: 'none' })), JSON.stringify(move)); }
passed();
