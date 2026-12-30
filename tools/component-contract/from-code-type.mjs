/* What from-code.mjs reads of a text's type, and what a part's computed style says that the contract has no word for.
   Reached through from-code.mjs only. */
import { WEIGHTS } from '../parity/values.mjs';
import { CSS_WIDE, cssInitial } from '../shared/web-names.mjs';
import { typeValue, spacingFromCss, spacingShare, textFromCss, CASE_ROWS, DECORATION_ROWS, LINES_CSS, firstFamily, leadingOf, leadingFromCss, sharePx } from './rules.mjs';
import { isRow, namedBy, styleFor, px2 } from './from-code-looks.mjs';
import { selectorsOf } from '../shared/selectors.mjs';
import cssProperties from './css-properties.json' with { type: 'json' };

/* The CSS properties a function's own source names, in its order: quoted ('font-size') or as a style's field (s.fontSize), a call's
   name (.filter()) aside.
   So the list of what a reader reads is the reader's code, and no second list falls behind it. */
export function namesRead(read) {
  const css = new Map(cssProperties.properties.flatMap((p) => [[`'${p}'`, p], [`.${p.replace(/-(\w)/g, (_, c) => c.toUpperCase())}`, p]]));
  return [...new Set((String(read).match(/'[a-z-]+'|\.[a-zA-Z]+\b(?!\()/g) || []).filter((w) => css.has(w)).map((w) => css.get(w)))];
}

/* A text's fields (typedText's, no style picked) with the tokens its type was written with (`vars`: each property's
   custom properties, authoredVars): `typography` an object of its four fields where one is bound, else the string it was (a bound
   family or line height `{ token }`, as derive writes it: a bare string there is a family's own name or a stated line);
   letter spacing and indent beside it. `unsaid`: a binding the contract has no place for. Tested by test-from-code-capabilities.mjs. */
export function typeBound(t, fields, vars, table, names = {}) {
  const out = { ...fields }, unsaid = [], by = (kind, p, v) => (v == null || v === '' ? null : namedBy(kind, v, table, vars[p], names));
  const weight = Object.hasOwn(WEIGHTS, t.weight) ? WEIGHTS[t.weight] : +t.weight || null;
  const bound = { fontFamily: by('family', 'font-family', t.family), fontWeight: by('number', 'font-weight', weight), fontSize: by('number', 'font-size', t.size), lineHeight: by('number', 'line-height', t.lineHeight) };
  const said = Object.values(bound).filter(Boolean);
  if (said.length && t.italic) unsaid.push(`type bound to ${said.join(', ')} on an italic text: the contract's type fields have no word for italic, so its values are read`);
  else if (said.length) out.typography = { fontFamily: bound.fontFamily ? { token: bound.fontFamily } : firstFamily(t.family), fontWeight: bound.fontWeight || weight, fontSize: bound.fontSize || t.size, lineHeight: bound.lineHeight ? { token: bound.lineHeight } : leadingOf(t), ...(t.axes && { variationSettings: t.axes }) };
  const style = (vars['font-style'] || []).find((v) => table.some((r) => isRow(v, r, names)));
  if (style) unsaid.push(`\`font-style: var(${style})\`: a font style's token names a face in Figma and a slant in CSS, so it is not read`);
  const ls = by('number', 'letter-spacing', parseFloat((t.own || {})['letter-spacing'])), indent = by('number', 'text-indent', out.paragraphIndent);
  if (ls) out.letterSpacing = ls;
  if (indent) out.paragraphIndent = indent;
  return { fields: out, unsaid };
}
/* A read type (textTypeOf's) told the shares of its size its line height (`share`) and its letter spacing (`tracking`) were
   written as (rules.mjs leadingFromCss, spacingShare): the page computes px whatever wrote them, so each is read from the
   rule that states it, on the element or where it inherits from, through the custom properties it is written with. An
   inherited em or percentage is the length it came to, still a share of this text's size where nothing between states
   another size. Only one that comes to the px drawn: another element's rule (a placeholder's own) or a layer order not
   read says nothing of this text. `authoredStated` external.mjs's, handed in as the page's other readers are. Tested by test-from-code-walk.mjs. */
export async function sharesStated(t, authoredStated, tab, selector, cache = null) {
  const read = async (property, px, fromCss) => {
    const said = px ? await authoredStated(tab, selector, property, cache) : null;
    if (!said) return undefined;
    const sized = said.at ? await authoredStated(tab, selector, 'font-size', cache) : null, share = fromCss(said.value, !sized || sized.at >= said.at);
    return share && Math.abs(sharePx(t.size, share) - px) <= 0.02 ? share : undefined;
  };
  const share = await read('line-height', t.lineHeight, leadingFromCss), tracking = await read('letter-spacing', spacingFromCss((t.own || {})['letter-spacing']), spacingShare);
  return Object.assign(t, share && { share }, tracking && { tracking });
}
/* The properties a type is made of: those typeBound names. */
export const TYPE_VARS = namesRead(typeBound);

/* The longhands of CSS's own list whose names start with `family`, but those `read`; a name others extend (font-variant,
   font-synthesis) is their shorthand, whose parts say it. */
const cssLonghands = (family, read) => { const all = Object.keys(cssProperties.initial); return all.filter((p) => p.startsWith(family) && !read.includes(p) && !all.some((q) => q.startsWith(`${p}-`))); };

/* What a box's computed style says that the contract has no field for, each as a note quoting it. BOX_UNSAID: the property,
   its initial value (mdn-data's) and the other values the walk does read. `s` the box's style, `up` its parent's, before and after its generated boxes' styles, those no reader took; `shaped`, its mask or clip was read as
   an arc or a path; `text`, its align-content places its words, which alignedOf reads. Runs in the page, handed in as unsaidSource, so it names nothing outside itself. */
const BOX_UNSAID = [['position', 'relative', 'absolute', 'fixed'], ['transition-duration'], ['animation-name'], ['background-blend-mode'], ['aspect-ratio'], ['perspective']].map(([p, ...read]) => [p, cssInitial(p), read]);
// (what the `grid` shorthand sets beside the two track lists the walk reads: https://drafts.csswg.org/css-grid-2/#grid-shorthand)
const GRID_UNSAID = ['grid-auto-rows', 'grid-auto-columns', 'grid-auto-flow', 'grid-template-areas'].map((p) => [p, cssInitial(p), []]);
// (every longhand of a background but those fillsFromCss and the place below read, and its blend, said above)
const BACKGROUND_UNSAID = cssLonghands('background-', ['color', 'image', 'size', 'repeat', 'position', 'position-x', 'position-y', 'blend-mode'].map((p) => `background-${p}`)).map((p) => [p, cssInitial(p)]);
export const unsaidSource = () => `(s, up, more) => (${unsaidOf})(s, up, more, ${[BOX_UNSAID, GRID_UNSAID, BACKGROUND_UNSAID].map((x) => JSON.stringify(x)).join(', ')})`;
export function unsaidOf(s, up, { shaped = false, text = false, before = null, after = null } = {}, box = BOX_UNSAID, grid = GRID_UNSAID, ground = BACKGROUND_UNSAID) {
  const out = [], say = (p, v) => out.push(`\`${p}${v === undefined ? '' : `: ${v}`}\`: the contract has no word for it`);
  const of = (p) => s[p.replace(/-(\w)/g, (_, c) => c.toUpperCase())], isGrid = /grid/.test(s.display || '');
  for (const [p, initial, read] of [...box, ...(isGrid ? grid : [])]) { const v = of(p); if (v && !v.split(', ').every((x) => x === initial || read.includes(x))) say(p, v); }
  // (a layer placed off its start; one its box's own size, or placed at the centre as cover and contain are, has none to say;
  // an image cover or contain places at its start is one off that centre, a gradient, of no size of its own, the box's)
  if (s.backgroundImage && s.backgroundImage !== 'none' && s.backgroundPosition) {
    const sizes = String(s.backgroundSize || 'auto').split(', '), images = [''];
    let depth = 0, quoted = false;
    for (const ch of s.backgroundImage) { if (ch === '"') quoted = !quoted; else if (!quoted) depth += ch === '(' ? 1 : ch === ')' ? -1 : 0; if (ch === ',' && !depth && !quoted) images.push(''); else images[images.length - 1] += ch; }
    if (s.backgroundPosition.split(', ').some((v, i) => { const z = sizes[i % sizes.length]; const fitted = /^(cover|contain)$/.test(z); return (v !== '0% 0%' || (fitted && !/gradient\(/.test((images[i] || '').split('"')[0]))) && z !== '100% 100%' && !(v === '50% 50%' && fitted); })) say('background-position', s.backgroundPosition);
  }
  // (how a background is held, placed and cut, where one is drawn: a colour alone is only cut; words filled by it are read,
  // and a glyph's own drawing is its mark's, to-code markRoom)
  const pictured = !!s.backgroundImage && s.backgroundImage !== 'none', filled = pictured || (!!s.backgroundColor && !/^rgba\(.*, 0\)$|^transparent$/.test(s.backgroundColor));
  if (!shaped) for (const [p, initial] of ground) { const v = of(p), cut = p === 'background-clip'; if (v && (cut ? filled : pictured) && !v.split(', ').every((x) => x === initial || (cut && text && x === 'text'))) say(p, v); }
  // (auto is read, scrollsAs; `scroll` too, but for the bars it keeps where nothing overflows)
  const scrolls = [s.overflowX, s.overflowY].map((v) => (v === 'scroll' ? v : null));
  if (scrolls[0] && scrolls[0] === scrolls[1]) say('overflow', scrolls[0]); else scrolls.forEach((v, i) => v && say(`overflow-${'xy'[i]}`, v));
  // (a box cut on both axes is read as a clip; clip beside visible cuts one axis, which Figma's clipsContent, one boolean for the
  // frame (https://developers.figma.com/docs/plugins/api/FrameNode/, plugin typings 1.142.0), does not say, and its margin moves the edge it cuts at: css-overflow-3 §3.1, §3.2)
  const over = [s.overflowX, s.overflowY], clips = over.map((v) => v === 'clip');
  clips.forEach((v, i) => v && over[1 - i] === 'visible' && say(`overflow-${'xy'[i]}`, 'clip'));
  if (clips.includes(true) && s.overflowClipMargin && s.overflowClipMargin !== '0px') say('overflow-clip-margin', s.overflowClipMargin);
  if (!shaped) for (const p of ['mask-image', 'clip-path']) if (of(p) && of(p) !== 'none') say(p, of(p));
  // (a transform the walk reads is a turn in the plane, or a mirror along an axis, each with its move: from-code-places
  // unturn; a turn about another axis, a slant, a size, a mirror turned and any matrix3d() are none)
  const off = (n) => Math.abs(Math.abs(n) - 1) > 1e-4, m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''), [a, b, c, d] = m ? m[1].split(',').map(Number) : [];
  const near = (x) => Math.abs(x) < 1e-6, taken = !!m && !off(Math.hypot(a, b)) && !off(Math.hypot(c, d)) && ((near(b) && near(c)) || (near(a - d) && near(b + c)));
  if (s.rotate && s.rotate !== 'none' && !/^(z\s+|0\s+0\s+1\s+)?\S+$/.test(s.rotate)) say('rotate', s.rotate);
  if (s.scale && s.scale !== 'none' && s.scale.split(' ').some((v) => off(+v))) say('scale', s.scale);
  if (s.transform && s.transform !== 'none' && !taken) say('transform', s.transform);
  if (s.zoom && off(+s.zoom)) say('zoom', s.zoom);
  if (/^--/.test(s.positionAnchor || '')) say('position-anchor', s.positionAnchor);
  if (!text && s.alignContent && s.alignContent !== 'normal' && !(/flex/.test(s.display) && s.flexWrap === 'nowrap')) say('align-content', s.alignContent);
  const SIDES = ['Top', 'Right', 'Bottom', 'Left'], wide = (x) => SIDES.filter((k) => parseFloat(x[`border${k}Width`]) > 0 && x[`border${k}Style`] !== 'none');
  const one = (vs) => (new Set(vs).size === 1 ? vs[0] : vs.join(', ')), drawn = wide(s);
  const styles = drawn.map((k) => s[`border${k}Style`]), colours = drawn.map((k) => s[`border${k}Color`]);
  if (styles.some((v) => !['solid', 'dashed', 'hidden'].includes(v)) || new Set(styles).size > 1) say('border-style', one(styles));
  if (new Set(colours).size > 1) say('border-color', colours.join(', '));
  const shapes = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => s[`corner${k}Shape`]);
  // (a computed corner is a superellipse(), round's superellipse(1): https://drafts.csswg.org/css-borders-4/#corner-shape-value)
  if (shapes.some((v) => v && v !== 'round' && v !== 'superellipse(1)')) say('corner-shape', one(shapes));
  for (const [name, f] of [['::before', before], ['::after', after]]) {
    if (!f || !f.content || f.content === 'none' || f.content === 'normal' || f.display === 'none') continue;
    const paints = (f.backgroundColor && !/^rgba\(.*, 0\)$|^transparent$/.test(f.backgroundColor)) || (f.backgroundImage && f.backgroundImage !== 'none') || (f.boxShadow && f.boxShadow !== 'none') || wide(f).length > 0;
    if (paints || f.content !== '""') say(name);
  }
  return out;
}

/* Whether the browser passes over a sheet, an @import or a group: turned off, or under media that does not match. Runs in the
   page, handed in as source (eachRuleSource, emptyRuleSource). Tested by test-from-code.mjs. */
export const sheetOff = (x) => !!(x.disabled || (x.media && x.media.mediaText && !matchMedia(x.media.mediaText).matches));

/* Every rule of `sheets` in sheet order, handed to `take` one by one, then the rules inside it (an @import's sheet, a
   group's) unless `take` answers true. What the browser does not apply is passed over: a sheet turned off, one or a group
   under media that does not match, and what a feature test it fails holds (the test itself is handed over first, so
   `take` may read it). A sheet of another origin gives its rules to no script (cssom-1, cssRules): passed over
   here, said once by name in from-code-places emptyRuleOf, whose own walk keeps each rule's parent and layer. Runs in the
   page, handed in as source (textTypeSource, stateModesSource). Tested by test-from-code-text.mjs. */
export const eachRuleSource = () => `(sheets, take) => (${eachRule})(sheets, take, ${sheetOff})`;
export function eachRule(sheets, take, off = sheetOff) {
  const fails = (r) => !!r.constructor && r.constructor.name === 'CSSSupportsRule' && !CSS.supports(r.conditionText);
  const visit = (rules) => { for (const r of rules || []) { if (off(r) || take(r) === true || fails(r)) continue; if (r.styleSheet) open(r.styleSheet); else visit(r.cssRules); } };
  const open = (sh) => { if (off(sh)) return; let rules = null; try { rules = sh.cssRules; } catch { /* another origin's: said there */ } visit(rules); };
  for (const sh of sheets) open(sh);
}

/* Whether what names an element (its class, id, name, data-* or its style) sets a cursor: a rule that holds on an element of
   no kind with those names and not on one with none, which tells a class from the page's `*` where both give one cursor. A
   nested rule is asked under the rules it sits in (css-nesting-1 §3). `each` is eachRule: a sheet of another origin is said
   there. Runs in the page (passed as source); tested by test-to-figma-update.mjs. */
export const namedSetsSource = () => `(n) => (${namedSets})(n, ${eachRuleSource()})`;
function namedSets(n, each) {
  const [named, plain] = ['', ''].map(() => document.createElement('no-kind'));
  // our words (class, id, style, name): the attributes that say which element this is or how it looks, as bareCursor's
  for (const { name, value } of n.attributes) if (/^(class|id|style|name)$|^data-/.test(name)) named.setAttribute(name, value);
  let sets = !!named.style.cursor;
  each(document.styleSheets, (r) => {
    if (sets || !r.style || !r.style.cursor) return;
    let sel = r.selectorText || '&';
    for (let p = r.parentRule; p; p = p.parentRule) if (p.selectorText) sel = sel.includes('&') ? sel.replace(/&/g, `:is(${p.selectorText})`) : `:is(${p.selectorText}) :is(${sel})`;
    try { sets = named.matches(sel) && !plain.matches(sel); } catch { /* a selector no element answers to (a pseudo-element's) */ }
  });
  return sets;
}

/* What the page reads of a text's type: its computed values, and what a text with no style says beside them (spacing,
   case, decoration). A line an ancestor draws is drawn on the text and not in its own computed value (decoration is
   not inherited): propagated to what is in the flow, a flex item too, never to what is out of it or inside an atomic
   inline (CSS Text Decoration 3 §2), so each ancestor's is taken up to the first such box. Runs in the page, so it
   names nothing outside itself: it is handed in as textTypeSource, CSS's own words written into it. */
// (the properties that change how a text is drawn and that the contract has no field for, each with its initial value and
// the others that are read or draw the same: every longhand of the font but those a type is made of (TYPE_VARS), and
// every longhand of the text but those read (TEXT_READ) and those that change nothing beside one said (TEXT_BESIDE))
// TEXT_READ: what textTypeOf asks for by name, what a text's lines are read from, and the two the walk reads itself
export const TEXT_READ = [...namesRead(textTypeOf), ...LINES_CSS, 'text-align', 'text-shadow'];
// (each with the property it does nothing without, or is a part of: the edge a box is trimmed to,
// https://drafts.csswg.org/css-inline-3/#text-box-edge; a mark's colour and place,
// https://drafts.csswg.org/css-text-decor-4/#emphasis-marks; and white-space's longhand,
// https://drafts.csswg.org/css-text-4/#white-space-property)
const TEXT_BESIDE = { 'text-box-edge': 'text-box-trim', 'text-emphasis-color': 'text-emphasis-style', 'text-emphasis-position': 'text-emphasis-style', 'text-wrap-mode': 'white-space' };
// (what Chrome computes for one left unset where it is not mdn-data's initial value: no-autospace for `normal`; 0px for an
// inset of 0; 0px between words for `normal`, css-text-4 §10.1; and 100% for a face's width, css-fonts-4 §2.3, whose name
// mdn-data has not. A case is read, each of its values by CASE_ROWS)
const UNSET = { 'text-autospace': ['no-autospace'], 'text-decoration-inset': ['0', '0px'], 'font-stretch': ['normal', '100%'], 'word-spacing': [cssInitial('word-spacing'), '0px'] };
const TEXT_UNSAID = {
  ...Object.fromEntries([...cssLonghands('font-', TYPE_VARS), ...cssLonghands('text-', [...TEXT_READ, ...Object.keys(TEXT_BESIDE)])].map((p) => [p, [cssInitial(p)]])),
  ...UNSET,
  ...Object.fromEntries(['text-transform', 'font-variant-caps'].map((p) => [p, [cssInitial(p), ...CASE_ROWS.filter((r) => r[1] === p).map((r) => r[2])]])),
};
// (`texts`: each sheet's text parsed once a reader, whatever the texts it reads)
export const textTypeSource = () => `((texts) => (n, s, W) => (${textTypeOf})(n, s, W, ${JSON.stringify(CSS_WIDE)}, ${JSON.stringify(TEXT_UNSAID)}, ${eachRuleSource()}, ${px2}, ${selectorsOf}, texts))(new Map())`;
export function textTypeOf(n, s, WEIGHT, wide = CSS_WIDE, noField = TEXT_UNSAID, each = eachRule, px = px2, selectors = selectorsOf, texts = new Map()) {
  const lines = new Set(), drawers = [];
  // (whether a flex or grid container lays it out: its parent's display, one of `contents` making no box, css-display-3 §2.5)
  const itemOf = (el) => { let d; do { el = el && el.parentElement; d = el ? getComputedStyle(el).display : ''; } while (d === 'contents'); return /^(inline-)?(flex|grid)$/.test(d); };
  for (let at = n, c = s; ;) {
    if (c.textDecorationLine && c.textDecorationLine !== 'none') drawers.push(c);
    for (const l of String(c.textDecorationLine || '').split(' ')) if (l && l !== 'none') lines.add(l);
    // (a flex or grid item's display computes as a block's, so an inline one here is an atomic inline; its float is
    // computed as written and does nothing, css-flexbox-1 §3 "float and clear do not create floating or clearance of flex
    // item, and do not take it out-of-flow", css-grid-1 §5.1 "float and clear have no effect on a grid item")
    if (/^(absolute|fixed)$/.test(c.position) || (c.float && c.float !== 'none' && !itemOf(at)) || /^inline-/.test(c.display) || !at || !at.parentElement) break;
    at = at.parentElement; c = getComputedStyle(at);
  }
  // (and the decoration's face no style holds, said beside a style as beside values, as derive says it: ink skipping turned
  // off, CSS's none; its auto is Figma's default, said by neither)
  let face = s.textDecorationSkipInk === 'none' ? { textDecorationSkipInk: false } : null;
  // (hanging punctuation, which a browser lacking it computes nothing of: read from the sheet's feature test of it,
  // css.mjs's @supports (code-standard rule 68), of the rules that select the text the one the cascade picks, by
  // importance, specificity, then order (css-cascade-5 §6.1), at the value the rule itself gives, never the test's; one that
  // computes it, as computed. A layer another rule disagrees with, an @container, @scope or another @supports around it, a
  // value no text of its sheet tells, or an ancestor's (it inherits, css-text-3 §8.2.1) is said, not weighed)
  let hang = s.hangingPunctuation;
  const unsaid = [];
  if (hang === undefined) {
    const set = [];
    // (what stands around a rule that sheet order does not weigh, up through the @import that brought its sheet)
    const around = (x, test) => {
      for (let p = x; p; p = p.parentRule || (p.parentStyleSheet && p.parentStyleSheet.ownerRule)) {
        if (p === test) continue;
        const m = /^@(layer|container|scope|supports)\b/.exec(p.cssText || ''); if (m) return m[1];
        if (typeof p.layerName === 'string') return 'layer';
      }
      return null;
    };
    // (what a rule gives it, and whether !important: the page's own rules drop a declaration the browser lacks
    // (browser-fact:unsupported-declaration-not-kept), so its sheet's text is parsed again with the property under a custom one's name, which every browser keeps, and the rule at the same
    // place read; null where the sheet has no text to read or the page has changed its rules since)
    const HANG = '--hanging-punctuation', { split, heavier, weightOf } = selectors();
    const parsed = (sh) => {
      if (!texts.has(sh)) {
        let own = null;
        try {
          let text = sh.ownerNode && sh.ownerNode.localName === 'style' ? sh.ownerNode.textContent : null;
          if (text == null && sh.href) { const q = new XMLHttpRequest(); q.open('GET', sh.href, false); q.send(); if (q.status === 200) text = q.responseText; }
          if (text != null) { own = new CSSStyleSheet(); own.replaceSync(text.replace(/(^|[^\w-])hanging-punctuation(?=\s*:)/gi, `$1${HANG}`)); }
        } catch { own = null; }
        texts.set(sh, own);
      }
      return texts.get(sh);
    };
    // (declarations after a nested rule are a rule of their own, css-nesting-1 §4.3, which the page lacks where it dropped
    // them all: left out of the count, and read with the rule they stand in)
    const loose = (y) => !!y.constructor && y.constructor.name === 'CSSNestedDeclarations';
    const givenIn = (x) => {
      const at = []; let p = x;
      // (a constructed sheet keeps no @import, cssom-1 §6.1.2, so they are left out of the count)
      for (; p.parentRule; p = p.parentRule) at.unshift([...p.parentRule.cssRules].filter((y) => !loose(y)).indexOf(p));
      const sh = p.parentStyleSheet, own = sh && parsed(sh); if (!own) return null;
      at.unshift([...sh.cssRules].filter((y) => !y.styleSheet).indexOf(p));
      let y = own; for (const i of at) y = y && y.cssRules && [...y.cssRules].filter((z) => !loose(z))[i];
      if (!y || y.selectorText !== x.selectorText) return null;
      let v = '', important = false;
      for (const d of [y, ...[...(y.cssRules || [])].filter(loose)]) {
        const w = d.style ? d.style.getPropertyValue(HANG).trim() : ''; if (!w) continue;
        const bang = d.style.getPropertyPriority(HANG) === 'important';
        if (bang || !important) { v = w; important = bang; }
      }
      // (a var() is the page's to resolve, and revert-layer another layer's to give: neither is the value)
      return /\bvar\(|^revert-layer$/i.test(v) ? null : { v, important };
    };
    // (a nested rule's selector: `&` the rule it sits in, else a descendant of it; a group's inside one, that rule's)
    const whole = (x) => {
      const up = x.parentRule ? whole(x.parentRule) : null;
      if (!x.selectorText || up == null) return x.selectorText || up;
      return split(x.selectorText).map((q) => (q.includes('&') ? q.replace(/&/g, `:is(${up})`) : `:is(${up}) ${q}`)).join(', ');
    };
    // (a value not told is one that may hang)
    const hangs = (v) => v === null || (v !== 'none' && !wide.includes(v.toLowerCase())), named = (v) => `\`hanging-punctuation${v === null ? '' : `: ${v}`}\``;
    const tests = (r) => /^\(\s*hanging-punctuation\s*:[^)]+\)$/.test(r.conditionText || '');
    // (each rule inside the feature test that gives it a value, the test's own where it stands inside a style rule)
    const inTest = (r, test) => {
      const take = (x) => {
        if (loose(x)) return true;
        if (x !== r && tests(x)) { inTest(x, test); return true; }
        const q = whole(x); if (!q) return false;
        const got = givenIn(x); if (!got || got.v) set.push({ x, q, v: got && got.v, important: got && got.important, at: around(x, test) });
        return false;
      };
      if (take(r) !== true) each([r], take);
    };
    each(n.ownerDocument.styleSheets, (r) => { if (!tests(r)) return false; inTest(r, r); return true; });
    for (let el = n; el && set.length; el = el.parentElement) {
      const hits = set.filter(({ q, v }) => { try { return el.matches(q); } catch { if (el === n) unsaid.push(`\`${q}\`: a selector the page cannot match, so its ${named(v)} is not read`); return false; } });
      if (!hits.length) continue;
      // (weighed only where the rules disagree; a list's weight is its heaviest selector that holds, Selectors 4 §17)
      const apart = hits.some((h) => h.v !== hits[0].v);
      if (apart) for (const h of hits) { h.weight = split(h.q).filter((q) => { try { return el.matches(q); } catch { return false; } }).map(weightOf).reduce((a, b) => (heavier(b, a) > 0 ? b : a), [0, 0, 0]); }
      const last = apart ? hits.reduce((a, b) => ((b.important - a.important || heavier(b.weight, a.weight)) >= 0 ? b : a)) : hits.at(-1);
      const some = [last, ...hits].find((h) => hangs(h.v)), untold = hits.some((h) => h.v === null), odd = hits.find((h) => h.at && (h.at !== 'layer' || hits.some((o) => o.v !== h.v)));
      if (some && odd) unsaid.push(`${named(some.v)}: a rule for it stands in an @${odd.at}, which is not weighed, so it is not read`);
      else if (some && untold) unsaid.push(`${named(null)}: what a rule behind its feature test gives it is not told: a var() or another layer's, or a sheet whose text is not readable or no longer the page's, so it is not read`);
      // (one that gives it back takes its parent's: it inherits, and no browser's own sheet sets it; initial is none)
      else if (wide.includes(last.v.toLowerCase()) && last.v.toLowerCase() !== 'initial') continue;
      // (a run of a text is said by its text)
      else if (some && el !== n) { if (last === some && !n.hasAttribute('data-run')) unsaid.push(`${named(some.v)}: set on an ancestor and inherited, which is not read`); } else hang = last.v;
      break;
    }
  }
  if (hang && hang !== 'none' && !wide.includes(hang.toLowerCase())) (face || (face = {})).hangingPunctuation = true;
  // (the spacing between words drawn one block per paragraph, to-markup's data-paragraph: the row gap of the grid they
  // are laid out in, css.mjs's, which it computes whatever its paragraphs, one or several)
  const blocks = [...n.children].flatMap((x) => (x.hasAttribute('data-words') ? [...x.children] : [x])).some((x) => x.hasAttribute('data-paragraph'));
  const gap = /grid/.test(s.display) && blocks ? px(s.rowGap) : 0;
  if (gap > 0) (face || (face = {})).paragraphSpacing = gap;
  // the line's own face, as the box that draws it says it (CSS Text Decoration 4 §2.2 to §2.4, §2.8), and the indent and
  // wrap: each in the snapshot's form, one at its initial value said by neither side; a value no field holds is `unsaid`
  const say = (p, v) => unsaid.push(`\`${p}: ${v}\`: the contract has no word for it`), put = (k, v) => { (face || (face = {}))[k] = v; };
  const span = (v) => { const m = /^(-?[\d.]+(?:e[-+]?\d+)?)(px|%)$/i.exec(v); return m && px(m[1]) + m[2]; };
  const faceOf = (c) => [c.textDecorationStyle, c.textUnderlineOffset, c.textDecorationThickness, c.textDecorationColor];
  const [style, offset, thick, colour] = drawers.length ? faceOf(drawers[0]) : [];
  if (drawers.some((c) => String(faceOf(c)) !== String(faceOf(drawers[0])))) unsaid.push('lines drawn by several boxes, each with a face of its own: the nearest one\'s read, the contract holding one');
  if (style === 'wavy' || style === 'dotted') put('textDecorationStyle', style); else if (style && style !== 'solid') say('text-decoration-style', style);
  for (const [k, p, v] of [['textDecorationOffset', 'text-underline-offset', offset], ['textDecorationThickness', 'text-decoration-thickness', thick]]) {
    if (!v || v === 'auto') continue;
    if (span(v)) put(k, span(v)); else say(p, v);
  }
  // (the text's own colour is what a line takes unasked, currentcolor: said only where it is another)
  if (colour && colour !== s.color) {
    const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(colour), a = m && m[4] !== undefined ? +m[4] : 1;
    const rgb = m && m.slice(1, 4).map((v) => Math.round(+v));
    put('textDecorationColor', !m ? colour : a >= 0.9995 ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : `rgb(${rgb.join(' ')} / ${+a.toFixed(3)})`);
  }
  // (a list item's marker outside its box, css-lists-3 §3.3: its words hang beside it)
  if (s.display === 'list-item' && s.listStylePosition === 'outside' && (s.listStyleType !== 'none' || (s.listStyleImage && s.listStyleImage !== 'none'))) put('hangingList', true);
  const indent = s.textIndent && span(s.textIndent);
  if (indent && /px$/.test(indent) && parseFloat(indent) > 0) put('paragraphIndent', parseFloat(indent)); else if (s.textIndent && !(indent && parseFloat(indent) === 0)) say('text-indent', s.textIndent);
  if (s.textWrapStyle === 'balance' || s.textWrapStyle === 'pretty') put('textWrapStyle', s.textWrapStyle); else if (s.textWrapStyle && s.textWrapStyle !== 'auto') say('text-wrap-style', s.textWrapStyle);
  // (each font axis it sets, css-fonts-4 §6.12's list of a tag and a number, but one its weight, width and slant already set
  // to that value, §7.12, as derive.cjs axesBeside leaves it out; a list that reads as none is said below, whole)
  const listed = s.fontVariationSettings, found = [...String(listed || '').matchAll(/"([^"]{4})" (-?[\d.]+(?:e[-+]?\d+)?)/g)], whole = !!listed && found.map((m) => m[0]).join(', ') === listed;
  const given = { wght: +s.fontWeight, ...((s.fontStretch || '100%') === '100%' && { wdth: 100 }), ...(s.fontStyle === 'normal' && { slnt: 0, ital: 0 }) }, axes = whole ? found.map((m) => [m[1], +m[2]]).filter(([k, v]) => v !== given[k]) : [];
  for (const [p, silent] of Object.entries(noField)) { if (whole && p === 'font-variation-settings') continue; const v = s[p.replace(/-(\w)/g, (_, c) => c.toUpperCase())]; if (v && !silent.includes(v)) say(p, v); }
  return { size: px(s.fontSize), lineHeight: px(s.lineHeight), weight: WEIGHT[s.fontWeight] ?? String(s.fontWeight), italic: s.fontStyle !== 'normal', family: s.fontFamily, own: { 'letter-spacing': s.letterSpacing, 'text-transform': s.textTransform, 'font-variant-caps': s.fontVariantCaps, 'text-decoration-line': [...lines].join(' ') || 'none' }, ...(axes.length && { axes: Object.fromEntries(axes) }), ...(face && { face }), ...(unsaid.length && { unsaid }) };
}

/* A text's type (textTypeOf's) as the contract says it: the style that holds its values, else those values (`raw`: the
   toolkit's own rendering wrote them so) with the spacing, case and decoration beside them (rules.mjs, as css.mjs
   writes them). A text matched to a style by size, line height and weight reads as that style alone; what the design
   says of the layer takes nothing out. `fields` is the element's; `pick` how a style was chosen. */
export function typedText(t, { styles = [], raw = false, designed = null } = {}) {
  const type = { ...t, family: firstFamily(t.family) }, own = t.own || {};
  const pick = raw ? { value: typeValue(type) } : styleFor(type, styles, designed);
  const fields = { typography: pick.token ?? pick.value };
  if (!pick.token) {
    const ls = t.tracking ?? spacingFromCss(own['letter-spacing']), tc = textFromCss(CASE_ROWS, own), td = textFromCss(DECORATION_ROWS, own);
    if (ls !== undefined) fields.letterSpacing = ls;
    if (tc) fields.textCase = tc;
    if (td) fields.textDecoration = td;
  }
  // (a font axis is a field of the values' own, css.mjs's; a style's name says the whole type and no axis beside it)
  if (t.axes && !pick.token) fields.typography = { fontFamily: type.family, fontSize: t.size, fontWeight: WEIGHTS[t.weight] ?? (+t.weight || t.weight), ...(t.italic && { italic: true }), lineHeight: leadingOf(t), variationSettings: t.axes };
  Object.assign(fields, t.face);
  return { pick, fields, ...(pick.token && t.axes && { unsaid: axesUnsaid(t) }) };
}
/* A text's font axes beside a style its code names or draws, which the contract has nowhere to hold: said. */
export const axesUnsaid = (t) => (t.axes ? [`\`font-variation-settings: ${Object.entries(t.axes).map(([k, v]) => `"${k}" ${v}`).join(', ')}\`: beside a text style, whose name says no axis; not read`] : []);
