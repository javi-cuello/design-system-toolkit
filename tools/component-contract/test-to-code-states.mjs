#!/usr/bin/env node
// tools/component-contract/to-code.mjs: which of two states a sheet draws where CSS holds both at once (the rest of the
// sheet's cases are test-to-code.mjs's).
import { createRequire } from 'node:module';
import { toCss, statesInOrder, HOUSE } from './to-code.mjs';
import { chip, ok, passed, sheetRules, has, names, holds } from './fixtures/to-code-cases.mjs';
import { declarations } from './css.mjs';
import fs from 'node:fs';

// two states CSS holds at once draw one, whichever the design lists first and however many props the losing one's rule
// names (rulesOf sorts by that count, so order alone lets hover's pair land after the press)
{ const { YIELDS, STACKED } = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const both = (lose, ps, order) => toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', ...order], pointer: order } },
    variants: [...order.map((v) => ({ when: { state: v }, set: { 'root.background': `C/${v}` } })), { when: { size: 'sm', state: lose }, set: { 'root.background': `C/${lose}-sm` } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: ps } });
  // (what the sheet's rules give the root with the pseudo-classes `on` held, each selector's own conditions read)
  const drawn = (sheet, on, sm, hovers = true) => sheetRules(sheet).filter((r) => r.d.background && (!r.at || r.at === `@media ${hovers ? '' : 'not '}(hover: hover)`) && /^\.ds-chip(:where|$)/.test(r.sel) && !/ > \.ds-/.test(r.sel) && matches(r.sel, on, sm)).at(-1).d.background;
  const matches = (sel, on, sm) => { // `:where`, `:is`, `:not` and `:has` read by their arguments; an attribute by `sm`, or by the list of those the box has
    const list = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } return [...out, cur].map((x) => x.trim()); };
    const one = (s) => { let i = 0, yes = true; while (i < s.length) {
      if (s[i] === '[') { const j = s.indexOf(']', i); yes = yes && (Array.isArray(sm) ? sm.includes(s.slice(i, j + 1)) : s.slice(i, j + 1) === '[data-size="sm"]' && sm); i = j + 1; continue; }
      const m = /^(\.[\w-]+|:[\w-]+|\*)/.exec(s.slice(i)); if (!m) throw new Error(`unread selector: ${s.slice(i)}`);
      i += m[0].length; if (s[i] !== '(') { if (m[0][0] === ':') yes = yes && on.includes(m[0]); continue; }
      let d = 0, j = i; do { if (s[j] === '(') d++; if (s[j] === ')') d--; j++; } while (d);
      const arg = s.slice(i + 1, j - 1); i = j;
      yes = yes && (m[0] === ':has' ? false : m[0] === ':not' ? !list(arg).some(one) : list(arg).some(one)); } return yes; };
    return one(sel); };
  const wins = (lose, win, ps) => [[lose, win], [win, lose]].every((order) => { const sheet = both(lose, ps, order), of = (v) => `var(--c-${v})`;
    return [false, true].every((sm) => drawn(sheet, [ps[lose], ps[win]], sm) === of(win) && drawn(sheet, [ps[win]], sm) === of(win) && drawn(sheet, [ps[lose]], sm) === of(sm ? `${lose}-sm` : lose)); });
  // covers to-code: state-pressed state-hover
  ok('a press wins over hover, whichever the design lists first and however many props hover\'s rule names', wins('hover', 'press', { hover: ':hover', press: ':active' }), both('hover', { hover: ':hover', press: ':active' }, ['press', 'hover']));
  // (the same clash by a part, not a value: one hover alone draws, at a press that does not)
  { const mark = { kind: 'graphic', parent: 'root', order: 1, width: 4, height: 4, background: 'C/mark' };
    const shown = (order) => { const sheet = toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', ...order], pointer: order } }, variants: [{ when: { state: 'press' }, set: { 'root.background': 'C/press' } }, { when: { state: 'hover' }, add: { mark } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: { hover: ':hover', press: ':active' } } });
      return [[':hover'], [':hover', ':active']].map((on) => sheetRules(sheet).filter((r) => r.d.display && !/not \(hover/.test(r.at) && / > \.ds-chip__mark$/.test(r.sel) && matches(r.sel.replace(/ > \.ds-chip__mark$/, ''), on, false)).at(-1).d.display !== 'none').join(); };
    // covers to-code: state-pressed state-hover
    ok('…and a part only hover draws is gone while the box is pressed, whichever is listed first', [['hover', 'press'], ['press', 'hover']].every((o) => shown(o) === 'true,false'), JSON.stringify([shown(['hover', 'press']), shown(['press', 'hover'])])); }
  // covers to-code: state-pressed state-hover
  { const kinds = (invalid, order = ['hover', 'press'], hover = {}) => toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', ...order], pointer: order } }, invalid, variants: order.map((v) => ({ when: { state: v, ...(v === 'hover' ? hover : {}) }, set: { 'root.background': `C/${v}` } })) }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: { hover: ':hover', press: ':active' } } });
    const NONE = [{ size: 'sm', state: 'press' }], on = [':hover', ':active'], orders = [['hover', 'press'], ['press', 'hover']];
    const seen = orders.flatMap((o) => [{}, { size: 'sm' }].map((h) => [drawn(kinds(NONE, o, h), on, true), drawn(kinds([], o, h), on, true)].join()));
    ok('…but a kind the design draws no press of keeps its hover while pressed, whichever is listed first', seen.every((x) => x === 'var(--c-hover),var(--c-press)'), JSON.stringify(seen));
    ok('…and of a kind drawn neither way, or pressed with no hover, the press still says what is drawn', orders.every((o) => drawn(kinds([...NONE, { size: 'sm', state: 'hover' }], o), on, true) === 'var(--c-press)' && drawn(kinds(NONE, o), [':active'], true) === 'var(--c-press)'));
    // (the list as derive writes it: a second gap leaves every prop in every entry, so a kind is told by all of them)
    const { fold } = createRequire(import.meta.url)('./derive.cjs');
    const VALUES = { type: ['solid', 'ghost'], size: ['md', 'sm'], disabled: [false, true] }, every = Object.entries(VALUES).reduce((all, [k, vs]) => all.flatMap((m) => vs.map((v) => ({ ...m, [k]: v }))), [{}]);
    const props = { ...chip.props, type: { type: 'enum', values: VALUES.type, default: 'solid' }, disabled: { type: 'boolean', default: false } };
    const has = (m) => [`[data-type="${m.type}"]`, '[data-type]', `[data-size="${m.size}"]`, '[data-size]', ...(m.disabled ? ['[data-disabled]', '[data-disabled="true"]'] : [])];
    // three gaps, alone and together: no ghost pressed; nothing disabled in either state; no small one hovered
    const gaps = [(m, v) => v === 'press' && m.type === 'ghost', (m) => m.disabled, (m, v) => v === 'hover' && m.size === 'sm'];
    const wrong = [[0], [0, 1], [0, 2], [1, 2], [0, 1, 2]].flatMap((at) => { const gone = (m, v) => at.some((i) => gaps[i](m, v));
      const invalid = fold(every.flatMap((m) => ['hover', 'press'].filter((v) => gone(m, v)).map((state) => ({ ...m, state }))), [...Object.entries(VALUES), ['state', ['rest', 'hover', 'press']]]);
      return orders.flatMap((o) => { const sheet = toCss({ ...chip, props: { ...props, state: { ...chip.props.state, values: ['rest', ...o], pointer: o } }, invalid, variants: o.map((v) => ({ when: { state: v }, set: { 'root.background': `C/${v}` } })) }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: { hover: ':hover', press: ':active' } } });
        // (a kind drawn in neither state is asked nothing here)
        return every.filter((m) => !(gone(m, 'hover') && gone(m, 'press'))).map((m) => [m, drawn(sheet, on, has(m)), `var(--c-${gone(m, 'press') ? 'hover' : 'press'})`]).filter(([, is, want]) => is !== want).map(([m, is]) => `gaps ${at}, ${o}: ${JSON.stringify(m)} draws ${is}`); }); });
    ok('…nor does it matter how many props tell such a kind, or that the two states lack different kinds', wrong.length === 0, wrong.slice(0, 6).join('; ')); }
  // covers to-code: state-focus
  ok('…and every pair the map names, each by the same rule: the one that yields never draws while the other holds', Object.entries(YIELDS).every(([win, lose]) => wins('lose', 'win', { lose, win })), JSON.stringify(YIELDS));
  // (neither gives way: what both set is the later one's in STACKED, and what one alone sets stays)
  // covers to-code: state-focus state-pressed state-hover
  const stacked = STACKED.flatMap((under, i) => STACKED.slice(i + 1).flat().flatMap((over) => under.map((x) => [x, over]))).filter(([x, y]) => YIELDS[y] !== x);
  ok('…and focus over hover, a press over focus, on what both set, whichever the design lists first and however many props the other\'s rule names', stacked.length === 4 && stacked.every(([lose, win]) => wins('lose', 'win', { lose, win })), JSON.stringify(stacked));
  { const ps = { hover: ':hover', focus: ':focus-visible' }, order = ['focus', 'hover'], sheet = toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', ...order], pointer: order } }, variants: [{ when: { state: 'focus' }, set: { 'root.opacity': 0.5 } }, { when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: ps } });
    ok('…and what hover alone sets is still drawn on a focused box', drawn(sheet, [':hover', ':focus-visible'], false) === 'var(--c-hover)'); }
  // (a rule that may hold beside a state and sets the same is never passed: the one drawing the design states would move)
  { const at = (when, p) => ({ when, parts: { root: new Map([[p, { v: 'x' }]]) } }), c = { props: { state: { role: 'interaction' } } }, t = { pseudoClasses: { hover: ':hover', focus: ':focus' } };
    const ask = (p) => { const held = [], rules = [at({ state: 'focus' }, 'background'), at({ size: 'sm' }, p), at({ state: 'hover', size: 'sm' }, 'background')], out = statesInOrder(rules, c, t, held); return [out.map((r) => rules.indexOf(r)).join(''), held.length]; };
    ok('…never past a rule that may hold beside it and sets the same, which is told as held', JSON.stringify([ask('color'), ask('background-color')]) === '[["120",0],["012",1]]', JSON.stringify([ask('color'), ask('background-color')])); }
  // (…and the sheet says so, by the two states and what both set: nobody finds it by pressing a focused box)
  { const kinds = (between) => toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', 'press', 'hover'], pointer: ['press', 'hover'] } }, variants: [{ when: { state: 'press' }, set: { 'root.background': 'C/press', 'root.opacity': 0.5 } }, ...between, { when: { state: 'hover', size: 'sm' }, set: { 'root.background': 'C/hover' } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    const line = (sheet) => (/\/\* Drawn in the design's own order[^*]*\*\//.exec(sheet) || [''])[0], says = [line(kinds([{ when: { size: 'sm' }, set: { 'root.background': 'C/sm' } }])), line(kinds([]))];
    ok('…and the sheet names the two states and what both set, none where the order could be put right', /: press under hover \(root background\)\. \*\/$/.test(says[0]) && says[1] === '', JSON.stringify(says)); }
  const all = [...new Set([...Object.values(HOUSE.pseudoClasses), ...Object.entries(YIELDS).flat()].filter(Boolean))], ranked = STACKED.flat();
  ok('…and every pseudo-class the house settings or the map name has its place in that order, once', all.length > 3 && all.every((x) => ranked.filter((y) => y === x).length === 1), JSON.stringify(all));

  // a tap leaves :hover matching where nothing hovers (knowledge/code/css-architecture.md, Interaction states)
  // covers to-code: state-hover
  { const ps = { hover: ':hover', press: ':active' }, sheet = (more = []) => toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', 'hover', 'press'], pointer: ['hover', 'press'] } }, anatomy: { ...chip.anatomy, root: { ...chip.anatomy.root, background: 'C/rest' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }, { when: { state: 'press' }, set: { 'root.background': 'C/press' } }, ...more] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, pseudoClasses: ps } });
    const plain = sheet(), kind = sheet([{ when: { size: 'sm', state: 'rest' }, combination: true, set: { 'root.background': 'C/rest-sm' } }]), seen = (s, sm) => [[true, [':hover']], [false, [':hover']], [false, []], [false, [':hover', ':active']]].map(([hovers, on]) => drawn(s, on, sm, hovers)).join();
    ok('a hover look is drawn only where the pointer hovers: a tapped box keeps its rest look, and a press its own', seen(plain, false) === 'var(--c-hover),var(--c-rest),var(--c-rest),var(--c-press)', seen(plain, false));
    ok('…and so does one whose rest look is a rule of its own, asking for no hover', seen(kind, true) === 'var(--c-hover),var(--c-rest-sm),var(--c-rest-sm),var(--c-press)', seen(kind, true));
    ok('…every rule that asks for the hover stands inside the query', sheetRules(kind).every((r) => !/:hover/.test(r.sel.replace(/:not\(:hover/g, '')) || /\(hover: hover\)/.test(r.at)), kind); } }

// (report 6b692eed, 2026-12-17: a ring whose corner is no more than its clearance, ring 4 clear 4 about a square box, was
// the box's outline, square, the design 4; an outline's corner is its box's grown by the clearance, and a square one stays
// square (knowledge/code/figma-handoff.md, Focus rings, Corners). Where no corner on a box at the ringed box's edge draws
// the ring's, it is drawn on a box at the ring layer's own edge with its own corner, the outline inside that edge)
{ const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const box = (root, ring, settings = undefined) => toCss({ component: 'Sq', props: { state }, anatomy: { root: { kind: 'container', width: 80, height: 40, ...root } },
    variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', ...ring } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, ...(settings && { settings: { ...HOUSE, ...settings } }) });
  const after = (css, d) => has(css, /::after$/, { content: '""', position: 'absolute', 'pointer-events': 'none', outline: /^var\(--ds-ring/, ...d });
  const square = box({}, { radius: 4 });
  ok('a ring of corner 4, 4 clear of a square box, is drawn on a box at its own edge with its corner: inset -4, corner 4, the outline inside that edge; the box\'s own outline off',
    after(square, { inset: '-4px', 'border-radius': '4px', 'outline-offset': '-2px' }) && has(square, /:focus-visible/, { position: 'relative', outline: '0' }) && !holds(square, 'border-radius', /^0px$|calc/), square);
  ok('…a corner under its clearance, on a painted box too, the same; a square ring about a rounded box is drawn square',
    after(box({}, { radius: 2 }), { inset: '-4px', 'border-radius': '2px' }) && after(box({ background: 'Bg' }, { radius: 3 }), { 'border-radius': '3px', 'outline-offset': '-2px' })
    && after(box({ background: 'Bg', radius: 8 }, {}), { inset: '-4px', 'border-radius': '0', 'outline-offset': '-2px' }));
  ok('…a ring of the box\'s own corner standing clear of it is the box\'s corner less the clearance, not the box\'s grown by it',
    after(box({ background: 'Bg', radius: 8 }, { radius: 8 }), { inset: '0', 'border-radius': '4px', 'outline-offset': '2px' }));
  ok('…its outline across the layer\'s edge or outside it starts there: minus half the width, or 0',
    after(box({}, { radius: 4, border: { color: 'Focus', width: 2, align: 'center' } }), { 'outline-offset': '-1px', 'border-radius': '4px' }) && after(box({}, { radius: 4, border: { color: 'Focus', width: 2, align: 'outside' } }), { 'outline-offset': '0', inset: '-4px' }));
  ok('…over a border in the layout, past it by the clearance',
    after(box({ border: { color: 'Line', width: [1, 1, 2, 1], inLayout: true } }, { radius: 4 }), { inset: '-5px -5px -6px -5px' }));
  const clips = box({ overflow: 'hidden' }, { radius: 4 });
  ok('…a box that clips, the ring outside it, would cut that box off: it keeps the outline and says so', !has(clips, /::after$/, { outline: /./ }) && /focus ring's corners \(4\)/.test(clips), clips);
  ok('…a ring rounder than its clearance about a bare box, or square about a square box, stays the box\'s outline',
    !has(box({}, { radius: 8 }), /::after$/, { outline: /./ }) && has(box({}, { radius: 8 }), /:focus-visible/, { 'border-radius': '4px' }) && !has(box({}, {}), /::after$/, { outline: /./ }) && !has(box({ background: 'Bg' }, {}), /::after$/, { outline: /./ }));
  // (review: a corner token is less its clearance only where the least it takes is known over it; else, or at no more, a box
  // at the ring's own edge with the token; an explicit square corner is square, as an unsaid one)
  ok('a ring\'s corner token, its least unknown or no more than its clearance, is drawn on a box at its own edge with the token; known over it, the box\'s corner less the clearance',
    after(box({}, { radius: 'Corner/4' }), { inset: '-4px', 'border-radius': 'var(--corner-4)', 'outline-offset': '-2px' }) && after(box({}, { radius: 'Corner/4' }, { tokenRange: { 'Corner/4': [4, 8] } }), { 'border-radius': 'var(--corner-4)' })
    && has(box({}, { radius: 'Corner/8' }, { tokenRange: { 'Corner/8': [6, 8] } }), /:focus-visible/, { 'border-radius': 'calc(var(--corner-8) - 4px)' }) && !has(box({}, { radius: 'Corner/8' }, { tokenRange: { 'Corner/8': [6, 8] } }), /::after$/, { outline: /./ }));
  ok('…a square ring said 0 about a box said 0 is the box\'s outline', !has(box({ radius: 0 }, { radius: 0 }), /::after$/, { outline: /./ }) && !has(box({ background: 'Bg', radius: 0 }, { radius: 0 }), /::after$/, { outline: /./ }));
  { // a bare box ringed at its own edge at one size and by its outline at another: the second draws no box beside its outline
    const two = toCss({ component: 'Sq', props: { state, size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, anatomy: { root: { kind: 'container', width: 80, height: 40 } },
      variants: [{ when: { state: 'focus', size: 'sm' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', radius: 4 } } },
        { when: { state: 'focus', size: 'lg' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', radius: 12 } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    ok('…a box ringed at its own edge in one combination and by its outline in another is never ringed twice: no box of its own beside the outline', after(two, { 'border-radius': '4px' }) && has(two, /::after$/, { content: 'none' }) && has(two, /:focus-visible/, { 'border-radius': '8px' }), two); }
  // in Chrome, the ring the sheet draws at focus is pixel for pixel the ring layer the design draws: a border of the ring's
  // width and corner on a box at the layer's own edge (markup as a project writes it by hand: one element, no ring part)
  const { findChrome, launch, pageTarget, attach, navigate, viewport, screenshot, forceState } = await import('../shared/cdp.mjs');
  const { png } = await import('../parity/shots.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw the ring in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await pageTarget(browser.endpoint));
      await viewport(tab, 160, 120);
      const pixels = async (css, focus, ref = '') => {
        await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>:root{--focus:#000;--bg:#ccc;--corner-4:4px}body{margin:0;background:#fff}.ds-sq{position:absolute;left:40px;top:40px}${css}${ref}</style><div class="ds-sq" tabindex="0"></div><i class="ref"></i>`)}`);
        if (focus) await forceState(tab, [{ selector: '.ds-sq', pseudo: 'focus-visible' }]);
        return png(Buffer.from(await screenshot(tab), 'base64')).data;
      };
      // [box, ring, the layer as the design draws it: its border's alignment, the stroke's outer edge and corner]
      // (a stroke across the layer's edge or outside it: Figma's outer corner is the layer's grown by the stroke's reach,
      // its inner the layer's less what reaches in, never below 0, and a square one stays square (figma-fact:ring-stroke-corner-grows,
      // probed in Figma 126.13.5): a 2px border at the outer edge with that corner draws both)
      const centre = { color: 'Focus', width: 2, align: 'center' }, outside = { color: 'Focus', width: 2, align: 'outside' };
      const cases = [[{}, { radius: 4 }, 4, 4], [{}, { radius: 2 }, 4, 2], [{ background: 'Bg' }, { radius: 4 }, 4, 4], [{ background: 'Bg', radius: 8 }, {}, 4, 0],
        [{ background: 'Bg', radius: 8 }, { radius: 8 }, 4, 8], [{}, { radius: 'Corner/4' }, 4, 4], [{}, { radius: 4, border: centre }, 5, 5], [{}, { radius: 4, border: outside }, 6, 6],
        [{}, { radius: 1, border: centre }, 5, 2], [{}, { radius: 1, border: outside }, 6, 3], [{}, { border: centre }, 5, 0], [{}, { border: outside }, 6, 0],
        [{}, { radius: 8, border: centre }, 5, 9], [{}, { radius: 8, border: outside }, 6, 10], [{ background: 'Bg', radius: 8 }, { border: outside }, 6, 0]];
      const off = [];
      for (const [root, ring, edge, corner] of cases) {
        const css = box(root, ring);
        const ref = `.ref{position:absolute;left:${40 - edge}px;top:${40 - edge}px;width:${80 + 2 * edge}px;height:${40 + 2 * edge}px;box-sizing:border-box;border:2px solid #000;border-radius:${corner}px}`;
        const [got, want] = [await pixels(css, true), await pixels(css, false, ref)];
        const diff = got.reduce((t, v, i) => t + (Math.abs(v - want[i]) > 8 ? 1 : 0), 0);
        if (diff) off.push(`${JSON.stringify([root, ring])}: ${diff} channels off`);
      }
      ok('in Chrome the ring drawn at focus is the design\'s layer pixel for pixel: corner 4 or 2 clear 4 of a square box, bare or painted; square about a rounded box; the box\'s own corner 4 clear; across or outside its edge, a border at the stroke\'s outer edge grown by its reach', !off.length, off.join('; '));
      // a round join on a square box: Figma's outer corner a quarter circle of the stroke's reach, its inner square
      // (figma-fact:ring-stroke-corner-grows)
      const turned = [];
      for (const [align, edge] of [['outside', 8], ['center', 4]]) {
        const { decls } = declarations({ kind: 'graphic', width: 80, height: 40, border: { color: '#000000', width: 8, align, join: 'round' } }, {}, names);
        const got = await pixels(`.ds-sq{width:80px;height:40px;${decls.filter(([p]) => /^(outline|border)/.test(p)).map(([p, v]) => `${p}:${v}`).join(';')}}`, false);
        const want = await pixels('', false, `.ref{position:absolute;left:${40 - edge}px;top:${40 - edge}px;width:${80 + 2 * edge}px;height:${40 + 2 * edge}px;box-sizing:border-box;border:8px solid #000;border-radius:${edge}px}`);
        const diff = got.reduce((t, v, i) => t + (Math.abs(v - want[i]) > 8 ? 1 : 0), 0);
        if (diff) turned.push(`${align}: ${diff} channels off`);
      }
      ok('in Chrome a square box\'s stroke with a round join is round outside by its reach and square inside, across its edge and outside it', !turned.length, turned.join('; '));
    } finally { await browser.close(); }
  } }

passed();
