/*
 * tools/component-contract/derive.cjs — a component's contract, derived from its stored
 * spec: what it is (props, anatomy, how each prop changes it) in words no
 * platform owns, with every value a token where the design bound one.
 *
 *   derive(spec)            → the contract
 *   expand(contract, when)  → the flat anatomy one combination of props draws
 *
 * A layer above the snapshot, never a replacement and never a source: the
 * snapshot is what Figma drew, measured, and parity holds code to it; the
 * contract is what that drawing means, for a reader who needs the intent and
 * not the pixels — code built elsewhere (an MUI library), an agent's brief, a
 * docs page's props table, a version grade on the component's API. Written
 * 2026-10-05, after a comparison with Nathan Curtis's Specs (a hub that
 * normalizes intent extracted from Figma) and Southleft's DS Contracts (a
 * canonical contract both surfaces are generated from); this one takes
 * Curtis's place in the chain and neither's authority.
 *
 * Deterministic and checked against itself: `expand` rebuilds every stored
 * variant from the contract, and `selfCheck` says where it does not.
 */

const { nameOf } = require('../snapshot/graph.cjs');
const MODES = require('../tokens/modes.cjs');
const { resolve, layerPaths, boxOnly, smoothingEffect, strokeEffect, drawsStroke, DEFAULTS_RELEASE, versionLess } = require('../snapshot/spec.cjs');

const SHAPE = 1; // the contract format's version, written as `contract`: raised when a contract's shape changes
/* What derive could not read from its input (toolkit-standard §D 15, the no-guess rule), said beside the contract in
   eval's shape: `unstated: { gaps: [{ at, kind, why }], assisted: { <kind>: [at] } }`. A gap wrote nothing where the walk
   records nothing; `assisted`, a value taken by a rule rather than a record (a guess), is empty: derive takes none.
   Collected per deriveWith run (SAID, saved and restored round a nested run), written only where non-empty. */
let SAID = null;
// (`variant`, the one a gap was met in: said as `variants` where only some of the set's hold it, SAID.variants)
const gap = (at, kind, why, variant = null) => {
  if (!SAID) return;
  const k = `${kind} ${at}`, met = (SAID.gaps.get(k) || {}).in || new Set();
  SAID.gaps.set(k, { at, kind, why, in: variant == null ? met : met.add(variant) });
};
const saidOf = (S) => {
  const gaps = [...S.gaps.values()].map(({ in: met, ...g }) => (met.size && met.size < S.variants.size ? { ...g, variants: [...met].sort() } : g)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  return gaps.length ? { gaps, assisted: {} } : null;
};
const j = (x) => JSON.stringify(x);
// a combination drawn from its layers: one module, the editor's page reads it too
const { fewest, variantDefaults, cutsWords, apply, expand, partName, camel, kebab, propIds, valueIds, bareProp, isProp, figmaNames, propNamed, keyMatches, placedGlyphIn, defaultGlyphIn, keyIndex, groupOf, asGlyphOf, placedMatch } = require('./layers.mjs');

/* A variant's name as prop values: "Size=Large, Left icon=True". */
const { variantValues: valuesOf, defaultVariantOf } = require('../shared/names.js');

const KIND = { TEXT: 'text', INSTANCE: 'instance', SLOT: 'slot', FRAME: 'container', GROUP: 'container', COMPONENT: 'container', COMPONENT_SET: 'container', SECTION: 'container' };
// alignment and sizing words, from the one table every direction reads
const { alignFromFigma, sizeFromFigma, typeFromFigma, faceWeight, familyValue = (f) => f, spacingFromFigma, belowZero, cornersDrawn, CLEARED, UNCLIPPED, sameAsRead, unnamed: isUnnamed } = require('./rules.mjs');
// a long-running process (the snapshot router) reads this file fresh and keeps the rules.mjs it first loaded, which
// clearing require.cache never reloads: one without these helpers derives as before them, never a throw (store.cjs
// deletes a contract whose derive threw)
const VALUES = typeof typeFromFigma === 'function' && typeof spacingFromFigma === 'function';
/* Where a layer's box stands: its box's near edges, one rule for both axes, in the frame its x and y are stated in (the
   frame holding the group, for a group's layer). A turned layer's is the snapshot's `visual` (the box the eye sees, the
   absolute bounding box, never the turn's origin x and y are), in the group's box, so the group's own point is added; a
   mirrored one's, whose x (or y) Figma gives as its matrix's origin, the far edge, is its far edge less its size
   (a vertical mirror carries no visual box: the snapshot writes one only with a turn); any other is its x and y. The walk
   records each at six decimals (`exact`), so a sum of them taken to six is exact and only drops the computer's noise. */
const boxAt = (n, up = null) => {
  if (n.visual && n.visual.x != null && n.visual.y != null) {
    const g = up && up.type === 'GROUP' && up.x != null ? boxAt(up) : { x: 0, y: 0 };
    return { x: +(n.visual.x + g.x).toFixed(6), y: +(n.visual.y + g.y).toFixed(6) };
  }
  return { x: n.flip === 'x' ? +(n.x - (n.w || 0)).toFixed(6) : n.x, y: n.flip === 'y' ? +(n.y - (n.h || 0)).toFixed(6) : n.y };
};
// a turn of a quarter, either way (Figma's degrees, -180 to 180): the one turn whose box the parent lays out with its axes swapped
const QUARTER = (r) => typeof r === 'number' && Math.abs(Math.abs(r) - 90) < 0.01;
const TEXT_ALIGN = { LEFT: 'start', CENTER: 'center', RIGHT: 'end', JUSTIFIED: 'justify' };

/* One layer, said without Figma's words. A bound value is its token's name;
   an unbound one is the number Figma drew. Position (x, y) and the size a
   hug or fill resolves to are drawing, not intent, and are left to the
   snapshot. */
// A text's decoration face, paragraph indent, wrap style and hanging settings (snapshot 0.114.0), each said only where it
// is not Figma's own default, as the walk leaves them: the contract keeps the enums lower-cased and lengths as written.
/* A text's list spacing where the walk records that the text holds no list (snapshot 0.138.0 `listType` NONE, from its
   segments' listOptions) is left out: Figma's list spacing is "the spacing between list items" (StyledTextSegment
   .listSpacing) and a NONE range "plain text and is not part of any list" (TextListOptions), developers.figma.com, read
   2026-12-12, so it spaces nothing, as a set's cell arranges nothing of the component. Kept where the walk records a list,
   or nothing of it (a walk before 0.138.0, or a segment that names no type). */
function dropUnlistedSpacing(n, e) {
  if (n.listType === 'NONE') delete e.listSpacing;
}
function textFace(n, e) {
  if (n.leadingTrim && n.leadingTrim !== 'NONE') e.leadingTrim = n.leadingTrim;
  for (const k of ['textDecorationStyle', 'textWrapStyle']) if (typeof n[k] === 'string') e[k] = n[k].toLowerCase();
  for (const k of ['textDecorationOffset', 'textDecorationThickness', 'textDecorationColor']) if (typeof n[k] === 'string') e[k] = n[k];
  if (n.textDecorationSkipInk === false) e.textDecorationSkipInk = false;
  if (typeof n.paragraphIndent === 'number') e.paragraphIndent = n.paragraphIndent;
  for (const k of ['hangingPunctuation', 'hangingList']) if (n[k] === true) e[k] = true;
}
/* A text's own fields bound to variables (the walk's bindings, a uniform one of a text no style names), each by its token's
   name: the face's as an object in place of the one string, the rest of the face by value; the spacings on the part. A
   face field whose own value can be words (a family, a style name, a line height of `150%`) names its token as { token },
   so no reader takes a family for a variable or a variable for a family; one whose value is a number names it plainly. A
   style name's token is its own field beside the weight and slant that name resolves to. A text of several faces holds no
   one object, so its bound face is said unread (flatten). */
// every field of a text Figma binds: https://developers.figma.com/docs/plugins/api/VariableBindableTextField
const BINDS = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent'];
// (the face's are the ones faceOf reads, the others the part's own)
const FACE = Object.keys(faceOf({})).filter((k) => BINDS.includes(k)), SPACING = BINDS.filter((k) => !FACE.includes(k)), NUMBERS = ['fontSize', 'fontWeight'];
function textBindings(n, e, b) {
  for (const k of SPACING) if (b[k]) e[k] = b[k];
  if (n.textStyle !== 'literal' || !FACE.some((k) => b[k])) return;
  e.typography = typeFields(n, b);
}
function faceOf(n) {
  const { weight, slant } = typeof n.fontStyle === 'string' ? faceWeight(n.fontStyle) : {}, lh = n.lineHeight == null ? undefined : String(n.lineHeight);
  const axes = axesBeside(n);
  // (a face whose name gives no weight, `Condensed`, weighs what Figma says beside its axes)
  return { fontFamily: familyValue(n.fontFamily), fontSize: n.fontSize, fontWeight: weight === undefined && axes ? n.fontWeight : weight, italic: slant ? true : undefined, fontStyle: undefined, lineHeight: lh === 'auto' ? 0 : lh === undefined || lh.endsWith('%') ? lh : +lh, variationSettings: axes || undefined };
}
function typeFields(n, b = {}) {
  return Object.fromEntries(Object.entries(faceOf(n)).map(([k, v]) => [k, b[k] ? (NUMBERS.includes(k) ? b[k] : { token: b[k] }) : v]).filter(([, v]) => v !== undefined));
}
/* A text's font axes (the walk's variationSettings) that its family, weight and slant do not say already, null where they
   say them all: the weight they give, and upright and a normal width, which CSS sets an axis to where nothing is written
   (CSS Fonts 4 §7.12: font-style normal is slnt 0 and ital 0, font-width normal 100%). A null, no value stated, is a gap (flatten). */
function axesBeside(n) {
  const { weight = n.fontWeight, slant } = typeof n.fontStyle === 'string' ? faceWeight(n.fontStyle) : {}, said = { wght: weight, wdth: 100, ...(!slant && { slnt: 0, ital: 0 }) };
  const kept = Object.entries(n.variationSettings || {}).filter(([k, v]) => typeof v === 'number' && v !== said[k]);
  return kept.length ? Object.fromEntries(kept) : null;
}
// a text with no style by its values: the one string, or its fields where it has an axis no string says; null where the walk gives no size, family or line height
function typeOf(n) {
  const whole = axesBeside(n) && typeof n.fontSize === 'number' && n.fontFamily && n.lineHeight != null && typeFields(n);
  return whole && whole.fontWeight !== undefined ? whole : typeFromFigma(n);
}
/* What a layer states only in part, by the contract field it is in: what Figma names by an id that the walk could not
   name (a pattern's source, a reaction's destination, variable or mode, outside the component or its library), and a
   shader, whose id and properties no walk reads. Null is Figma's own none. */
const NAMED = { NODE: [['destination', 'reaction-destination']], UPDATE_MEDIA_RUNTIME: [['destination', 'reaction-destination']], SET_VARIABLE: [['variable', 'reaction-variable']], SET_VARIABLE_MODE: [['collection', 'reaction-mode'], ['mode', 'reaction-mode']], PATTERN: [['source', 'pattern-source']], SHADER: [['id', 'shader']] };
const WHY = { 'pattern-source': 'the walk names no component or layer of this one that the pattern repeats', 'reaction-destination': 'the walk names no component or layer of this one that a reaction goes to', 'reaction-variable': 'the walk names no variable a reaction sets or reads', 'reaction-mode': 'the walk names no collection or mode a reaction sets', shader: 'the walk reads neither the shader this runs nor its properties' };
function unnamedIn(v, out = new Set()) {
  if (!v || typeof v !== 'object') return out;
  if (!Array.isArray(v)) {
    for (const [k, kind] of Object.hasOwn(NAMED, v.type) ? NAMED[v.type] : []) if (v[k] === undefined) out.add(kind);
    if (v.type === 'VARIABLE_ALIAS' && v.variable === undefined && !(v.value && typeof v.value === 'object')) out.add('reaction-variable');
  }
  for (const x of Object.values(v)) unnamedIn(x, out);
  return out;
}
// how a layer stays while its frame scrolls, by the word Figma's REST gives it (HasFramePropertiesTrait's scrollBehavior), as CSS's position
const SCROLL_HELD = { FIXED: 'fixed', STICKY_SCROLLS: 'sticky' };
/* The word a group, or a boolean operation, follows its frame by, per axis: the one every layer in it states, a child group by its own layers
   (figma-fact:group-follows-its-children); an axis whose layers state two, or one of them none, is left out. `ownOf` reads
   a layer's own words, the walk's here, REST's in oracle-figma.mjs. */
const GROUPED = new Set(['GROUP', 'BOOLEAN_OPERATION']);
const walkedWords = (c) => { if (!c.constraints) return {}; const [horizontal, vertical] = String(c.constraints).toLowerCase().split('/'); return { horizontal, vertical }; };
function groupWords(n, ownOf = walkedWords) {
  const words = (n.children || []).map((c) => (GROUPED.has(c.type) ? groupWords(c, ownOf) : ownOf(c))), out = {};
  for (const axis of ['horizontal', 'vertical']) { const w = words.length && words[0][axis]; if (w && words.every((x) => x[axis] === w)) out[axis] = w; }
  return out;
}
/* A group's constraints by its children's (element): per axis, the one word every child states (a child group by its own
   children's); none where either axis has no one word (a constraint is stated on both axes or neither), or that word is
   stretch. Tested by test-contract.mjs. */
function groupConstraints(n, ownOf = walkedWords) {
  if (!n || !GROUPED.has(n.type)) return null;
  const out = groupWords(n, ownOf);
  // (MIN on both, Figma's default, left unsaid as the walk leaves a layer's out)
  // (nor stretch on either axis: stretched, derive's place drops the group's length for its insets, and to-figma draws a
  // group's stretched layers by that length, which a group cannot pin; left unsaid, the group keeps its box, as before)
  if (out.horizontal === 'stretch' || out.vertical === 'stretch') return null;
  return out.horizontal && out.vertical && !(out.horizontal === 'min' && out.vertical === 'min') ? out : null;
}
/* A grid's tracks as the walk records them, less the two settings that say nothing at Figma's default (GridLayoutMixin,
   @figma/plugin-typings): no automatic rows, each child placed by hand. */
function gridOf({ gridAutoTracks, gridItemsPositioning, ...rest }) {
  return { ...rest, ...(gridAutoTracks && gridAutoTracks !== 'NONE' && { gridAutoTracks }), ...(gridItemsPositioning && gridItemsPositioning !== 'MANUAL' && { gridItemsPositioning }) };
}
/* A text's parts where they differ in more than their fills (the walk's styledTextSegments, Figma's own list), each from
   where it starts to where it ends with what it alone has, in the text part's own fields: one list, so a colour that
   changes along the words is cut into it (never colorRanges beside it, which a text differing in its fills alone keeps).
   What a style gives is the style's, as on a whole text. A part whose size or face the walk does not give in full reads
   `literal`, a gap where its part is known (flatten). */
const written = (v) => v || undefined, wordBut = (none) => (v) => (v && v !== none ? v.toLowerCase() : undefined);
// (each field a part states itself where no style gives it, and how: a word only where it is not Figma's own default;
// `block`, one only a block of text takes: in CSS an inline box has no indent or wrap)
const RUN_OWN = {
  letterSpacing: { read: (v) => (VALUES ? spacingFromFigma(v) : undefined) },
  paragraphSpacing: { read: written, block: true }, paragraphIndent: { read: written, block: true }, listSpacing: { read: written, block: true },
  textCase: { read: wordBut('ORIGINAL') }, textDecoration: { read: wordBut('NONE') }, textWrapStyle: { read: wordBut('AUTO'), block: true },
};
function textRuns(n) {
  const segs = Array.isArray(n.styledTextSegments) ? n.styledTextSegments : [], fills = Array.isArray(n.fillRanges) ? n.fillRanges : [];
  if (!segs.length) return null;
  const cuts = [...new Set([...segs, ...fills].flatMap((s) => [s.start, s.end]))].sort((a, b) => a - b), over = (list, i) => list.find((s) => s.start <= i && i < s.end);
  const out = [];
  cuts.slice(0, -1).forEach((start, i) => {
    const s = over(segs, start), f = over(fills, start);
    if (!s) return;
    const run = { start, end: cuts[i + 1] }, whole = { ...n, ...s };
    const styled = whole.textStyle && whole.textStyle !== 'literal' && whole.textStyle !== 'mixed';
    if (['textStyle', ...FACE, 'variationSettings'].some((k) => s[k] !== undefined)) {
      const value = styled ? whole.textStyle : VALUES && typeOf(whole);
      run.typography = value || 'literal';
    }
    if (!styled) {
      for (const [k, { read }] of Object.entries(RUN_OWN)) { const v = read(s[k]); if (v !== undefined) run[k] = v; }
    }
    if (s.openTypeFeatures && Object.keys(s.openTypeFeatures).length) run.openTypeFeatures = s.openTypeFeatures;
    if (s.hyperlink) run.hyperlink = s.hyperlink;
    if (f && fills.length > 1) { if (f.fills.length) run.color = f.fills.length === 1 ? f.fills[0] : f.fills; if (f.fillStyle) run.fillStyle = f.fillStyle; }
    const last = out[out.length - 1], has = ({ start: _, end: __, ...rest }) => j(rest);
    if (last && has(last) === has(run)) last.end = run.end; else out.push(run);
  });
  return out.length > 1 ? out : null;
}
/* Two properties of one name on an instance (figma-fact:two-properties-can-share-a-name), which the walk keeps by Figma's
   full key (`propValues`, snapshot 0.153.0) and under their one name as the last of them alone. A contract states a property by
   its name, so it states neither: saidOnce leaves that name out of a record by name (`props`, `swaps`; the record itself
   where no name is held twice), and twinsOf gives each such name's values, a swap's with its component's key, for the gap
   that says them. twinWords is the gap's `at` after the part, one wording for derive and the oracle. */
const saidOnce = (n, by) => { if (!n.propValues || !by) return by; const two = new Set(Object.keys(n.propValues).map(bareProp)); return Object.fromEntries(Object.entries(by).filter(([k]) => !two.has(bareProp(k)))); };
const swapKey = (r) => (typeof (r.setKey || r.key) === 'string' ? r.setKey || r.key : null);
const twinWords = (entries) => `#${entries.map(([k, v, key]) => `${k}=${v === undefined ? 'no value recorded' : v}${key ? ` (${key})` : ''}`).sort().join(', ')}`;
function twinsOf(n) {
  const by = new Map();
  for (const [k, v] of Object.entries(n.propValues || {})) {
    const swap = v && typeof v === 'object' && typeof v.name === 'string';
    by.set(bareProp(k), [...(by.get(bareProp(k)) || []), swap ? [k, v.name, swapKey(v)] : [k, v && typeof v === 'object' ? JSON.stringify(v) : v, null]]);
  }
  // (a slot has no value the walk's API gives: its key is in the types alone)
  for (const k of Object.keys(n.propTypes || {})) if (by.has(bareProp(k)) && !(k in n.propValues)) by.get(bareProp(k)).push([k, undefined, null]);
  return by;
}
/* Whether a box of a fixed height holds, as drawn, more than that height: its words, or what stands beside them, already
   run out of it in the design. Read off the drawn sizes the walk records, a boolean's flipped tree among them: a layer's
   own height (its turned box's), a filling frame's contents (its own height is the room it was given, not what it
   needs), one under another with the gaps between, or the tallest side by side (in rows that wrap and in a grid, from
   the top of the first to the foot of the last, where each is drawn), the paddings and a stroke in layout. 1e-5: measured
   2026-12-24 over the fixed boxes with words of three libraries, a sum was over by a millionth (the sizes' own rounding)
   or by 0.001 and more (the design's, which a browser rounds up to its own unit), and nothing between. */
const laysOut = (n) => !!n.layout && n.layout !== 'NONE';
const flowing = (n) => (n.children || []).filter((c) => c && !c.absolute && c.visible !== false);
const wordsIn = (n) => laysOut(n) && flowing(n).some((c) => c.type === 'TEXT' || wordsIn(c));
function neededHeight(n) {
  const kids = flowing(n), fills = (c) => String(c.sizing || '').split('/')[1] === 'FILL' && c.type !== 'TEXT';
  const turnedBox = (c) => { const r = ((c.rotation || 0) * Math.PI) / 180; return c.rotation ? Math.abs(c.w * Math.sin(r)) + Math.abs(c.h * Math.cos(r)) : c.h; };
  const tall = kids.map((c) => Math.max(!fills(c) ? turnedBox(c) : laysOut(c) ? neededHeight(c) : 0, c.minHeight || 0));
  // (its own stroke too, where Figma gives it room in the layout: spec.cjs strokeEffect)
  const lines = strokeEffect(n, 'strokesInLayout') === true && Array.isArray(n.strokeSides) ? n.strokeSides[0] + n.strokeSides[2] : 0;
  const pad = (Array.isArray(n.pad) ? n.pad[0] + n.pad[2] : 0) + lines;
  if (!kids.length) return pad;
  if (n.wrap || n.layout === 'GRID') return pad + Math.max(...kids.map((c, i) => c.y + tall[i])) - Math.min(...kids.map((c) => c.y));
  if (n.layout === 'HORIZONTAL') return pad + Math.max(...tall);
  // (a gap shared out of the room left is none where no room is left)
  return pad + tall.reduce((sum, h) => sum + h, 0) + (/^SPACE_BETWEEN/.test(String(n.align)) ? 0 : (n.gap || 0) * (kids.length - 1));
}
const outgrows = (n) => !n.clips && laysOut(n) && String(n.sizing || '').split('/')[1] === 'FIXED' && wordsIn(n) && neededHeight(n) > n.h + 1e-5;
function element(n, parent, known, up = null, axes = [], turned = false, kinds = false) {
  const b = n.bindings || {};
  const e = { kind: KIND[n.type] || 'graphic' };
  if (parent) e.parent = parent;
  if (n.type === 'INSTANCE' && n.instanceOf) {
    e.component = nameOf(n.instanceOf, known);
    // its published key (a set's where the main is a variant): a name another component of the store may also carry (an
    // icon named Checkbox beside the Checkbox set), the key says which it is (layers.mjs keyMatches); a local one has none
    if (n.instanceOfKey) e.key = n.instanceOfKey;
    const given = saidOnce(n, n.props);
    if (given && Object.keys(given).length) e.with = given;
    // each swap's component by its published key, as the walk records it (snapshot 0.135.0 `swaps`): its set's where it
    // is a variant, as `key` is; a prop's value is the component's name alone, which two components may share, so the
    // generators match by this (to-markup keyOfSwap). One Figma found by its id alone (a local component, no published
    // key) is null: recorded, and with no key to tell it by, which no retake gives.
    const wk = Object.entries(saidOnce(n, n.swaps) || {}).filter(([, r]) => r && typeof r === 'object').map(([k, r]) => [k, swapKey(r)]);
    if (wk.length) e.withKeys = Object.fromEntries(wk);
    // exposed by the component it sits in (Figma's exposed instances): its props are that component's to pass on
    if (n.exposed) e.exposed = true;
    // scaled as a whole (Figma's Scale tool, InstanceNode.scaleFactor), said only where it is not its component's own size
    if (typeof n.scaleFactor === 'number' && n.scaleFactor !== 1) e.scaleFactor = n.scaleFactor;
  }
  if (n.layout === 'HORIZONTAL' || n.layout === 'VERTICAL') {
    // (its alignment as the walk records it, on every auto layout: one it does not record is left unwritten, a gap
    // flatten says, never MIN/MIN, which the plugin typings document as no default)
    const [main, cross] = typeof n.align === 'string' ? n.align.split('/') : [];
    // a side bound to a token is said by it, an unbound side by its own number beside it (four, below)
    const pad = Array.isArray(b.pad) ? b.pad.map((t, i) => t ?? (Array.isArray(n.pad) ? n.pad[i] : 0)) : n.pad;
    e.layout = { direction: n.layout === 'HORIZONTAL' ? 'row' : 'column', gap: b.gap ?? n.gap, ...(main && { align: alignFromFigma(main) }), ...(cross && { crossAlign: alignFromFigma(cross) }) };
    if (pad) e.layout.padding = { top: pad[0], end: pad[1], bottom: pad[2], start: pad[3] };
    if (n.wrap) { e.layout.wrap = true; if (n.crossGap != null) e.layout.crossGap = b.crossGap ?? n.crossGap; }
    // how its wrapped rows share the room across them, which Figma holds only where it wraps
    if (n.wrap && n.counterAxisAlignContent && n.counterAxisAlignContent !== 'AUTO') e.layout.counterAxisAlignContent = n.counterAxisAlignContent;
    // canvas stacking first on top (snapshot 0.62.0 on): which of two overlapping children paints over the other
    if (n.firstOnTop) e.layout.firstOnTop = true;
  } else if (n.layout === 'GRID') {
    // Figma's grid layout (snapshot 0.132.0): its tracks as recorded, its padding as a row or column's
    const pad = Array.isArray(b.pad) ? b.pad.map((t, i) => t ?? (Array.isArray(n.pad) ? n.pad[i] : 0)) : n.pad;
    e.layout = { direction: 'grid', ...(n.grid && { grid: { ...gridOf(n.grid), ...(b.gridRowGap && { rowGap: b.gridRowGap }), ...(b.gridColumnGap && { columnGap: b.gridColumnGap }) } }) };
    if (pad) e.layout.padding = { top: pad[0], end: pad[1], bottom: pad[2], start: pad[3] };
  } else if (Array.isArray(b.pad) && b.pad.some((t) => typeof t === 'string')) {
    // no auto layout, a padding the walk records only by its tokens: Figma keeps a frame's padding where its layout is none
    // (probed 2026-12-09), so each bound side is said, the others not (a cross glyph's frame bound at its two sides)
    e.padding = {};
    for (const [i, k] of ['top', 'end', 'bottom', 'start'].entries()) if (typeof b.pad[i] === 'string') e.padding[k] = b.pad[i];
  }
  if (n.sizing) {
    // a node turned a quarter keeps its own width and height (n.w, n.h: 169 by 16) while its parent lays out its turned
    // box (the snapshot's `visual`, 16 by 169), so its sizing words name the parent's axes: each said of its own axis,
    // the horizontal one of its height and the vertical one of its width (a slider's track turned upright fills its
    // column down, its own width). Any other turn is said as it stands
    // (only where code lays it out by its turned box: a part to-code draws in a wrapper (turnedParts, `turned`, found on
    // the contract derived without the swap), here in its parent's auto layout, neither axis hugging, a size container
    // cannot hug; anywhere else it turns in place and keeps Figma's order)
    const flows = turned && up && (up.layout === 'HORIZONTAL' || up.layout === 'VERTICAL') && !n.absolute && !/HUG/.test(String(n.sizing));
    const [w, h] = (QUARTER(n.rotation) && flows ? String(n.sizing).split('/').reverse() : String(n.sizing).split('/'));
    e.width = sizeFromFigma(w) || (b.w ?? n.w);
    e.height = sizeFromFigma(h) || (b.h ?? n.h);
    // (a size an instance binds to a token on an axis it hugs or fills is not said: Figma keeps that binding and draws
    // nothing of it, the instance the size of its contents or its minimum whatever the variable holds
    // (figma-fact:hug-ignores-bound-size), or its parent's share (figma-fact:size-binding-inert-under-fill), so a contract
    // saying it would ask code for a size the design does not hold; on a fixed axis the size is the token, above, and a
    // minimum's own binding is said apart, a nav slot hugging at its min-width token)
    // an auto layout that hugs but holds only layers placed out of its flow has nothing to hug: Figma keeps the size it
    // last had (a status icon's frame 16 high in 8 of padding, its icon scaled to it), so that size is the part's, where
    // it differs from its padding; hugging in CSS it would be its padding, and a placed layer's share of it unwritable
    // (figma-fact:empty-hug-keeps-size, as an empty frame keeps it, below)
    const kids = n.children || [];
    if (n.layout && Array.isArray(n.pad) && kids.length && kids.every((c) => c.absolute)) {
      // (not where its minimum holds that size: it hugs to it, its minimum said, a nav slot 300 wide at its min-width)
      const held = [];
      if (e.width === 'hug' && n.minWidth == null && Math.abs(n.w - (n.pad[1] + n.pad[3])) > 0.5) { e.width = b.w ?? n.w; held.push('width'); }
      if (e.height === 'hug' && n.minHeight == null && Math.abs(n.h - (n.pad[0] + n.pad[2])) > 0.5) { e.height = b.h ?? n.h; held.push('height'); }
      // (Figma still hugs there, at that size: said beside the part, never on it, as the contract's hugHeld, so the
      // drawing hugs where the library does and code, which reads the number, is not compared by it; anatomies moves it)
      if (held.length) e.hugHeld = held;
    }
    // an instance that hugs while the walk records nothing it holds hugs its component's layers: where no contract the
    // library holds is that component (anatomies, by `mains`), nothing would say them, and code would hug to 0 (a search's
    // hidden base 48 high, a skeleton stretched over it); its drawn size is kept, Figma still hugging there (hugHeld)
    if (n.type === 'INSTANCE' && n.layout && !kids.length) {
      const at = {};
      if (e.width === 'hug' && typeof n.w === 'number') at.width = b.w ?? n.w;
      if (e.height === 'hug' && typeof n.h === 'number') at.height = b.h ?? n.h;
      if (Object.keys(at).length) e.insidesHug = at;
    }
    // one that hugs along its direction while a layer in its flow fills there has no size of its own to hug: Figma makes
    // such a frame fixed on that axis, and one that still says it hugs keeps the size it was drawn at (a card 402 high,
    // its content filling it, stays 402 with its preview hidden), so that size is the part's, held as above; at 0 in
    // CSS the filling layer, and the frame with it, would collapse (figma-fact:hug-along-fill-keeps-size). Across, a fill
    // is stretched to the others, which it hugs (figma-fact:fill-across-hug-stretches): untouched
    else if (n.layout && kids.length) {
      const k = n.layout === 'HORIZONTAL' ? 'width' : 'height', i = k === 'width' ? 0 : 1;
      const fills = (c) => !c.absolute && c.visible !== false && String(c.sizing || '').split('/')[i] === 'FILL';
      // (not where a minimum or maximum bounds it there, a badge 16 to 34 wide round its filling label: its hug is
      // bounded by them, which code writes, and the probe that settled the fact held none)
      const bounded = k === 'width' ? n.minWidth != null || n.maxWidth != null : n.minHeight != null || n.maxHeight != null;
      if (e[k] === 'hug' && !bounded && typeof n[k === 'width' ? 'w' : 'h'] === 'number' && kids.some(fills)) { e[k] = b[k === 'width' ? 'w' : 'h'] ?? n[k === 'width' ? 'w' : 'h']; e.hugHeld = [k]; }
    }
    // a component that fills its set: the size the set gives it, a canvas fact, as `invalid` is (a row 420 wide)
    if (!parent && (w === 'FILL' || h === 'FILL')) e.canvas = { ...(w === 'FILL' ? { width: n.w } : {}), ...(h === 'FILL' ? { height: n.h } : {}) };
  }
  // (a minimum or maximum bound to a variable is kept by its token where the walk recorded no number: it drops a 0,
  // keeping the binding, a spacing block's minimum bound to spacing-00)
  for (const k of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (n[k] != null || b[k] != null) e[k] = b[k] ?? n[k];
  // an auto layout that hugs and holds nothing the walk records keeps the size it last had (Figma's way: a dialog's
  // empty slot at 200; a tile's icon frame 40 by 40 round the icon it hides; a status frame 16 high in 20 of padding),
  // wherever it differs from its padding: drawn without it, it is Figma's 100 for an empty frame. It holds only while
  // the part is empty (whileEmpty, below), so a frame code fills hugs what it holds, and a frame a boolean fills keeps
  // nothing
  if (['FRAME', 'SLOT', 'COMPONENT'].includes(n.type) && n.layout && n.sizing && !(n.children || []).length && Array.isArray(n.pad)) {
    const [w, h] = String(n.sizing).split('/');
    const kept = [];
    if (w === 'HUG' && n.minWidth == null && Math.abs(n.w - (n.pad[1] + n.pad[3])) > 0.5) { e.minWidth = n.w; kept.push('minWidth'); }
    if (h === 'HUG' && n.minHeight == null && Math.abs(n.h - (n.pad[0] + n.pad[2])) > 0.5) { e.minHeight = n.h; kept.push('minHeight'); }
    // (checked against every variant in anatomies: one a boolean fills elsewhere only holds hidden layers here)
    if (kept.length) e.emptyKept = kept;
  }
  // an auto layout that hugs what it holds keeps, once a boolean hides all it holds, the size it was drawn at (its
  // component's: a group 64 wide with its lead and its trail both hidden), where that differs from its padding;
  // resolved in anatomies (hugKept), kept only where every layer it holds is a boolean's, else gone
  // (figma-fact:hidden-children-keep-size)
  if (['FRAME', 'COMPONENT'].includes(n.type) && n.layout && n.sizing && (n.children || []).length && Array.isArray(n.pad)) {
    const [w, h] = String(n.sizing).split('/'), at = {};
    if (w === 'HUG' && n.minWidth == null && Math.abs(n.w - (n.pad[1] + n.pad[3])) > 0.5) at.minWidth = n.w;
    if (h === 'HUG' && n.minHeight == null && Math.abs(n.h - (n.pad[0] + n.pad[2])) > 0.5) at.minHeight = n.h;
    if (Object.keys(at).length) e.hugKept = at;
  }
  // placed out of the flow, at its point in its parent; out of the flow only in an auto layout, the one flow there is
  // (Figma applies layoutPositioning only to an auto layout's direct children, developers.figma.com/docs/plugins/api/
  // properties/nodes-layoutpositioning/: in a frame with none, one kept from a layout since removed places nothing, and
  // code reads no position there either, from-code's unplacedIn)
  if (n.absolute) { if (!up || up.layout) e.position = 'absolute'; if (n.x != null) e.absolute = boxAt(n, up); }
  if (Object.hasOwn(SCROLL_HELD, n.scrollBehavior || '')) e.position = SCROLL_HELD[n.scrollBehavior];
  // how it follows its parent's size where no auto layout places it (snapshot 0.61.0 on): a ring stretched round its box
  if (n.constraints) { const [h, v] = n.constraints.toLowerCase().split('/'); e.constraints = { horizontal: h, vertical: v }; }
  // a group's, or a boolean operation's, which Figma never states (figma-fact:group-follows-its-children; GroupNode has none: "to change the constraints of a group via the API, you must
  // iterate through the group's children", developers.figma.com/docs/plugins/api/GroupNode/; "a group will inherit its
  // bounds from the layers contained within it", help.figma.com/hc/en-us/articles/360039957734): its box is its
  // children's union, so where every child states one word on an axis, the group follows its frame by that word too
  // (an icon's group round a glyph scaled both ways scales with the instance, 13.06 wide in a 16 main, 9.80 in a 12
  // instance; code drew the group at its fixed 13.06). A child stating none, or children differing on either axis, leave it unsaid, as before
  // (nor where an auto layout places it: no constraint moves it there, and the walk keeps none for any layer placed so)
  else if (n.absolute || !up || !up.layout) { const g = groupConstraints(n); if (g) e.constraints = g; }
  // a corner bound to a token is said by it even at 0; per corner, a bound corner's token beside the others' numbers
  const four = (bound, own) => (Array.isArray(bound) ? bound.map((t, i) => t ?? (Array.isArray(own) ? own[i] : own ?? 0)) : bound ?? own);
  if (n.radius || b.radius) e.radius = four(b.radius, n.radius);
  // a layer's cell in a grid it sits in (snapshot 0.132.0); never the root's: a component's cell (a variant's in its set's
  // grid, a lone component's in a canvas frame laid out as a grid) is where it is arranged on the canvas, as its x/y
  // are, never the component's (report d30f0a6e)
  if (n.cell && parent) e.cell = n.cell;
  if (n.fills && n.fills.length) e[n.type === 'TEXT' ? 'color' : 'background'] = n.fills.length === 1 ? n.fills[0] : n.fills;
  // the paints switched off, each at its place in Figma's list of all of them (the walk's hiddenFills): none is drawn, and
  // turning one on is a design's fact, so a drawing puts each back unseen and code writes none
  if (Array.isArray(n.hiddenFills) && n.hiddenFills.length) e.hiddenFills = n.hiddenFills;
  // a text whose words carry more than one fill: each run's colour by where it starts and ends (the walk's fillRanges)
  // (its colour the first run's, the paint the text is drawn in before its runs)
  if (n.type === 'TEXT' && Array.isArray(n.fillRanges) && n.fillRanges.length && e.color === undefined && n.fillRanges[0].fills.length) e.color = n.fillRanges[0].fills.length === 1 ? n.fillRanges[0].fills[0] : n.fillRanges[0].fills;
  const runs = n.type === 'TEXT' ? textRuns(n) : null;
  if (runs) e.styledTextSegments = runs;
  else if (n.type === 'TEXT' && Array.isArray(n.fillRanges) && n.fillRanges.length > 1) e.colorRanges = n.fillRanges.map((r) => ({ start: r.start, end: r.end, color: r.fills.length === 1 ? r.fills[0] : r.fills, ...(r.fillStyle && { fillStyle: r.fillStyle }) }));
  // the colour style those fills come from, beside them (a style whose colour paints nothing, alone): the drawing paints
  // with it, as the library does; code has no styles, so a reading from code is never held to one (roundTrip)
  if (n.fillStyle) e.fillStyle = n.fillStyle;
  // a weight bound with no stroke painted is read here too; normalForm then says it as no stroke (nothing draws it), and a
  // variant that paints one states its whole stroke
  // an instance whose stroke the design hides (the walk keeps its weights, its paints none: every one hidden) draws none, where its
  // component, whichever it is, may draw one: said `none`, as cleared() says it for a component the library holds
  if (n.type === 'INSTANCE' && Array.isArray(n.strokes) && !n.strokes.length && Array.isArray(n.strokeSides) && !b.strokeWeight) e.border = CLEARED;
  else if ((n.strokes && n.strokes.length) || b.strokeWeight) {
    e.border = n.strokes && n.strokes.length ? { color: n.strokes.length === 1 ? n.strokes[0] : n.strokes } : {};
    if (b.strokeWeight) e.border.width = four(b.strokeWeight, n.strokeSides);
    if (n.strokeSides) e.border.sides = { top: n.strokeSides[0], end: n.strokeSides[1], bottom: n.strokeSides[2], start: n.strokeSides[3] };
    // drawn on its centre or outside the box rather than inside, taking room in the layout, dashed
    if (n.strokeAlign && n.strokeAlign !== 'INSIDE') e.border.align = n.strokeAlign.toLowerCase();
    // (taking room only as Figma gives it: an auto layout's own inside stroke, spec.cjs strokeEffect)
    if (strokeEffect(n, 'strokesInLayout') === true) e.border.inLayout = true;
    if (n.dashed) e.border.dash = n.dashed;
    if (n.strokeCap) e.border.cap = n.strokeCap.toLowerCase();
    // (how it turns its corners, recorded from snapshot 0.144.0 where it is not Figma's MITER; `mixed` where a vector's own differ)
    if (n.strokeJoin) e.border.join = n.strokeJoin.toLowerCase();
    // (its miter limit and its width along the path, in Figma's own words, and the style its paint comes from, by its name
    // as a fill's: no CSS border says any of them)
    for (const k of ['strokeMiterLimit', 'strokeStyle', 'variableWidthStrokeProperties']) if (n[k] != null) e.border[k] = n[k];
    // (a painted stroke every side of which weighs 0 draws nothing: no border, spec.cjs drawsStroke)
    if (e.border.color != null && !drawsStroke(n)) delete e.border;
  }
  // (strokes in layout on a part painting no stroke draws nothing, in Figma's layout today: figma-fact:stroke-room-own-inside-only;
  // a library frame's older layout that drew room there is the library's stored state, geometry's)
  // an effect with no style, its values recorded (snapshot 0.94.0, effectLayers): its layers, each a shadow's type, offset,
  // blur, spread and colour, or a blur's radius, each its variable where one binds it (effectOf); only
  // an older snapshot's, which recorded the word alone, stays `literal`. One with no visible effect's kind beside it
  // (`effects`, each visible one's, recorded beside the word since 0.33.0) in a spec a walk from 0.33.0 on took (`kinds`,
  // recordsKinds) has every effect hidden, which draws none: no shadow, as the reading shows (the walk records no effect
  // there from 0.99.1). One a walk before 0.33.0 took, which recorded no kinds, stays `literal`: its shadow may be real
  if (n.effect === 'literal' && Array.isArray(n.effectLayers) && n.effectLayers.length) e.shadow = { layers: n.effectLayers.map(effectOf) };
  else if (n.effect === 'literal' && kinds && !(Array.isArray(n.effects) && n.effects.length)) { /* every effect hidden: none drawn */ }
  else if (n.effect) e.shadow = n.effect;
  // (effects of a style whose name the walk could not read: drawn, their values unread, as `literal` says; flatten says the gap)
  else if (n.effects && n.effects.length) e.shadow = 'literal';
  // (and one bound to a token, whatever it resolves to here: a token at 100% in this mode is still the token, so an
  // instance binding its component's root's is trimmed as that root's, never said a literal 1 over it)
  if (b.opacity || (n.opacity != null && n.opacity !== 1)) e.opacity = b.opacity ?? n.opacity;
  // shown or hidden by a boolean variable, per mode (snapshot 0.95.0 on): the variable's name, as a bound number is said
  if (b.visible) e.visible = b.visible;
  // the collection each bound name came from, where another collection holds the name too (snapshot 0.96.0): the token
  // build names such a variable by its collection where the collections disagree, so code names it by this, layer by
  // layer, and a variant binding it from another says it as a change
  if (n.collections) e.collections = { ...n.collections };
  if (n.blendMode) e.blend = n.blendMode.toLowerCase();
  // (which kind of mask, only of one that is: Figma keeps the type on a layer that masks nothing)
  if (n.mask) { e.mask = true; if (n.maskType) e.maskType = n.maskType; }
  // the ratio its size is locked to, and the guides drawn over it
  if (n.targetAspectRatio) e.targetAspectRatio = { ...n.targetAspectRatio };
  if (Array.isArray(n.layoutGrids) && n.layoutGrids.length) e.layoutGrids = n.layoutGrids;
  // (as Figma draws it: none on a pill, figma-fact:smoothing-capped-by-side)
  { const s = smoothingEffect(n.smoothing, n.radius, n.w, n.h, n.sizing, n.constraints); if (s) e.smoothing = s; }
  if (n.clips) e.overflow = 'hidden';
  // (said beside the parts, the contract's outgrown: anatomies takes it off)
  if (outgrows(n)) e.outgrown = true;
  // which way it scrolls in a prototype (Figma's overflowDirection; NONE says nothing), and the notes written on it
  if (n.overflowDirection && n.overflowDirection !== 'NONE') e.overflowDirection = n.overflowDirection;
  if (Array.isArray(n.notes) && n.notes.length) e.annotations = n.notes;
  // (its prototype's reactions, as the walk writes them: Figma's alone, no CSS states one)
  if (Array.isArray(n.reactions) && n.reactions.length) e.reactions = n.reactions;
  // a shape the library drew as one rather than a box: an ellipse (a badge's dot), a rectangle (a focus ring), a line
  // (a divider: Figma's line, no height, turned to stand up; the walk records no path for it)
  if (n.type === 'ELLIPSE') e.shape = 'ellipse';
  if (n.type === 'LINE') e.shape = 'line';
  // part of a circle or a ring, in degrees (snapshot 0.62.0 on): a progress indicator at 50% is half of one
  if (n.arc) e.arc = { ...n.arc };
  // a vector's own outline (snapshot 0.86.0 on), Figma's paths, so a drawing draws the dot and not its box
  // (a divider's line along its box is dropped once placed, below, where to-figma's line draws it)
  if (n.paths) e.paths = n.paths.map((p) => ({ ...p }));
  // and its corners rounded vertex by vertex (snapshot 0.107.0), [x, y, radius] in its paths' coordinates: a radius read
  // "mixed" says none of them
  // (each one that rounds anything: one at a vertex the outline passes through smoothly draws nothing, and a radius
  // mixed for such alone says none, rules.mjs cornersDrawn)
  // (a rules.mjs a long-running router loaded before cornersDrawn: the radii as walked, never a throw)
  if (n.vertexRadii) { const c = typeof cornersDrawn === 'function' ? cornersDrawn(n) : n; if (c.vertexRadii && c.vertexRadii.length) e.vertexRadii = c.vertexRadii.map((v) => [...v]); else if (n.vertexRadii.length && e.radius === 'mixed' && c.radius === undefined) delete e.radius; }
  if (n.type === 'RECTANGLE') e.shape = 'rectangle';
  if (n.rotation) e.rotation = n.rotation;
  // a mirror, as the snapshot takes it out of the matrix (x: horizontal, y: vertical)
  if (n.flip) e.flip = n.flip;
  // a variable mode the layer sets (snapshot 0.75.0 on), under the attribute the token build writes it as
  if (n.modes) { const m = MODES.keyed(axes, n.modes); if (Object.keys(m).length) { e.modes = m; const mc = MODES.collectionsOf(axes, n.modes); if (Object.keys(mc).length) e.modeIn = mc; } }
  if (n.type === 'TEXT') {
    // a library style by its name; a text with none (the snapshot's literal) by its values, in the form code reads them
    // in (rules.mjs typeValue), where the snapshot holds them (0.82.0 on), else said as literal; several styles, mixed
    if (n.textStyle) e.typography = (VALUES && n.textStyle === 'literal' && typeOf(n)) || n.textStyle;
    if (n.textAlign) e.textAlign = TEXT_ALIGN[n.textAlign] || n.textAlign;
    if (n.maxLines) e.maxLines = n.maxLines;
    if (cutsWords(n)) e.truncate = true;
    // its font features and its link, the text's own whatever its style (a TextStyle holds neither, @figma/plugin-typings)
    if (n.openTypeFeatures && Object.keys(n.openTypeFeatures).length) e.openTypeFeatures = n.openTypeFeatures;
    if (n.hyperlink) e.hyperlink = n.hyperlink;
    // how the box follows its words, and where they sit in it: neither is a text style's
    // (Figma's TRUNCATE (layers.mjs cutsWords) is a box sized none, and truncate; drawn back so, Figma draws it alike,
    // and code reads it so)
    if (n.textAutoResize === 'TRUNCATE') e.autoResize = 'none';
    else if (n.textAutoResize) e.autoResize = n.textAutoResize.toLowerCase();
    // (as the design states it, a text that grows to its words too: there no alignment shows, but a drawing that
    // leaves it out is not the file; css.mjs writes it only where the box is taller than the words, from-code reads it
    // back (alignedOf), and to-figma's roundTrip (unaligned) takes the design's where the text grows)
    if (n.textAlignVertical) e.verticalAlign = n.textAlignVertical === 'CENTER' ? 'center' : n.textAlignVertical === 'BOTTOM' ? 'end' : 'start';
    // spacing and case a style would give, said only for words no style sets
    if (!n.textStyle) for (const k of ['letterSpacing', 'lineHeight', 'paragraphSpacing', 'listSpacing']) if (n[k] != null) e[k] = n[k];
    if (!n.textStyle) dropUnlistedSpacing(n, e);
    if (!n.textStyle && n.textCase) e.textCase = n.textCase.toLowerCase();
    if (!n.textStyle && n.textDecoration) e.textDecoration = n.textDecoration.toLowerCase();
    if (!n.textStyle) textFace(n, e);
    // the same for a literal text, only where the snapshot records its size (0.82.0 on), so an older snapshot's contract
    // stays as stored, and a mixed text, which records none, as it was (the line height is the typography's; the
    // spacing between paragraphs and list items whatever the sample's lines: it is the text's, which words typed into it
    // later draw, and a drawing that leaves it out on a one-line sample is not the file (2026-11-30: a label's 8 and a
    // message's 12 read back as none). On words of one paragraph it draws nothing in a page: eval's COMPLEMENT
    // one-paragraph-spacing, rules.mjs oneParagraph)
    // (and a text of several sizes or faces, whose parts are recorded: what all of them share the walk keeps on the text
    // alone, so it is said there, a share as that one share; what differs is each part's own, textRuns. A text whose every
    // part has a style leaves it to them)
    const parted = runs && (n.textStyle === 'literal' || n.styledTextSegments.some((s) => s.textStyle === 'literal'));
    if (VALUES && ((n.textStyle === 'literal' && typeof n.fontSize === 'number') || parted)) {
      const ls = spacingFromFigma(n.letterSpacing);
      if (ls !== undefined) e.letterSpacing = ls;
      for (const k of ['paragraphSpacing', 'listSpacing']) if (n[k] != null) e[k] = n[k];
      dropUnlistedSpacing(n, e);
      if (n.textCase) e.textCase = n.textCase.toLowerCase();
      if (n.textDecoration) e.textDecoration = n.textDecoration.toLowerCase();
      textFace(n, e);
    }
    if (!n.textStyle || n.textStyle === 'literal' || n.textStyle === 'mixed') textBindings(n, e, b);
    if (n.text !== undefined) e.content = n.text;
  }
  return e;
}

/* A layer's address: its names below the root, a repeated name among
   siblings numbered from its second (`Icon`, `Icon[2]`), kept as a list so a
   name with a slash in it stays one name. The same layer in two variants has
   the same address; that is what makes a delta meaningful. */
const SEP = '\u001f';
const keyOf = (segs) => segs.join(SEP);
/* The frames above a walked layer, nearest first and the root last, from its tree's list keyed by keyOf(segs): a group is
   none (Figma states a group's child's point in the frame that holds the group). */
function framesAbove(byKey, segs) {
  const out = [];
  for (let x = byKey.get(keyOf(segs)), p = x && x.parent; p; ) { const y = byKey.get(keyOf(p)); if (!y) break; if (y.node.type !== 'GROUP') out.push(y.node); p = y.parent; }
  return out;
}
// (`as`: the name a layer is addressed by where it is not its own, sameParts; `real`, each entry's address by the names
// the store gives, which the plugin's links name it by)
function paths(tree, as = null) {
  const out = [{ node: tree, segs: [], parent: null, order: 0, real: [] }];
  const go = (n, segs, real) => {
    const seen = {}, seenReal = {};
    (n.children || []).forEach((c, order) => {
      const name = (as && as.get(c)) ?? c.name;
      seen[name] = (seen[name] || 0) + 1;
      seenReal[c.name] = (seenReal[c.name] || 0) + 1;
      const own = [...segs, name + (seen[name] > 1 ? `[${seen[name]}]` : '')];
      const ownReal = [...real, c.name + (seenReal[c.name] > 1 ? `[${seenReal[c.name]}]` : '')];
      out.push({ node: c, segs: own, parent: segs, order, real: ownReal });
      go(c, own, ownReal);
    });
  };
  go(tree, [], []);
  return out;
}

/* One part the design names differently across variants, where the component states it: Figma matches a layer across
   variants by its name ("The layer names of the current instance and the variant or instance you're selecting must
   match", help.figma.com/hc/en-us/articles/360039150733), so two names are two layers unless the component's instance
   swap properties state them one: the same swaps, at least one, name each at its own stored path (`<Icon>` at one type
   and `❖ Icon (Beta)` at another, each the swap's one instance there). A swap names the instance it sets; a boolean or a
   text property names a role, which two layers can share, so neither pairs. Such a pair, an instance of one component (its key), the one instance of it in its box,
   at one place there (its box's, as addressed, and its place among the box's children in flow), is one part in every
   variant, addressed by the name it takes in the first variant that draws it (the default first), its name said per
   variant (the element's `name`): which of the names addresses it is the contract's naming, not a fact about the layers.
   Place and component alone state nothing: two names they would pair with no swap stating them one stay two parts, said
   once a run on stderr. Never where the two names are of two parts: where some variant
   draws both in one box, where the name taken is a sibling's own there, or where the props driving them differ; nor
   among repeats of one component in a box. Only a variant's own tree (a boolean's flipped tree takes its addresses from
   the variant it was flipped from, alignFlip). Names that already make one id are left. */
function sameParts(trees, links = {}, component = null, rounds = 64) {
  const both = new Set();
  const pair = (a, b) => JSON.stringify([a, b].sort());
  // (the instance swaps naming a layer, by its stored path below the root, each name unnumbered; `real`, a layer's own
  // path in its tree, the same way)
  const unnumbered = (segs) => segs.map((g) => String(g).replace(/\[\d+\]$/, '')).join(SEP);
  const swaps = new Map();
  for (const [p, l] of Object.entries(links || {})) if (l && l.kind === 'mainComponent') for (const at of l.layers || []) { const k = unnumbered([].concat(at)); swaps.set(k, (swaps.get(k) || new Set()).add(p)); }
  const swapsOf = (real) => [...(swaps.get(real) || [])].sort().join(SEP);
  const stated = (a, b) => !!swapsOf(a) && swapsOf(a) === swapsOf(b);
  const twoSaid = (a, b) => require('../snapshot/projects.cjs').saidOnce(`pairing: ${component || 'a component'}'s ${JSON.stringify(a.split(SEP).at(-1))} and ${JSON.stringify(b.split(SEP).at(-1))} (one component, one place, across variants) stay two parts: ${swapsOf(a) || swapsOf(b) ? 'the instance swaps naming them differ' : 'no instance swap of the component names both'}, and Figma matches a layer across variants by its name`);
  // (the names any one box draws side by side, per component: two of them are two parts)
  const sides = (n) => {
    const byKey = new Map();
    for (const c of n.children || []) if (c.type === 'INSTANCE' && c.instanceOfKey) byKey.set(c.instanceOfKey, [...(byKey.get(c.instanceOfKey) || []), c.name]);
    for (const names of byKey.values()) for (const a of names) for (const b of names) if (a !== b) both.add(pair(a, b));
    for (const c of n.children || []) sides(c);
  };
  for (const t of trees) sides(t);
  // A pairing is a name's in its box, since every reader addresses a layer by its names: a name paired in one variant is
  // paired in every variant that draws it in that box, where place alone cannot pair it (a namesake component beside it),
  // or else in none (some variant holds the name taken by another layer there, or draws the name twice, or another
  // component under it). One name in one box taking two ids made one stored layer two elements, which the mapping
  // refuses. Each round walks every tree afresh: `named`, the last round's pairings, (box, name) to the name taken and
  // the component, followed to its end (B paired to A, A to C: B is C); `off`, the (box, name)s some variant refused.
  // A round that meets refusals keeps only the outermost (a refusal under a box a refused pairing had merged is the
  // merge's, not the part's) and starts again with no pairings; a round that pairs as the last one did is the answer.
  let named = new Map();
  const off = new Set();
  const ends = (at, name) => {
    let w = named.get(keyOf2(at, name));
    for (const met = new Set([name]); w && named.has(keyOf2(at, w.name)) && !met.has(w.name);) { met.add(w.name); w = named.get(keyOf2(at, w.name)); }
    return w;
  };
  // (`at`, the box's address as paths() numbers it: of two boxes of one name, the second's children are its own; `real`,
  // its stored names)
  const go = (n, at, real, round) => {
    const kids = n.children || [], taken = new Set(kids.map((c) => c.name)), seen = {};
    const once = (key) => kids.filter((x) => x.type === 'INSTANCE' && x.instanceOfKey === key).length === 1;
    const flow = kids.filter((c) => !c.absolute);
    kids.forEach((c) => {
      let name = c.name;
      const here = keyOf2(at, c.name), was = !off.has(here) && ends(at, c.name), own = real ? `${real}${SEP}${c.name}` : c.name;
      const slot = c.type === 'INSTANCE' && c.instanceOfKey && !c.absolute && JSON.stringify([at, flow.indexOf(c), c.instanceOfKey]);
      const placed = (to) => to !== c.name && camel(to) !== camel(c.name) && !both.has(pair(to, c.name)) && !taken.has(to);
      const pairs = (to) => placed(to.name) && stated(to.real, own);
      if (was) {
        // (by name, wherever place cannot say: the one layer of that name there, of that component, in flow)
        if (slot && c.instanceOfKey === was.key && pairs(was) && kids.filter((x) => x.name === c.name).length === 1) {
          round.as.set(c, was.name); taken.add(was.name); name = was.name; round.named.set(here, was);
        } else {
          if (placed(was.name) && !stated(was.real, own)) twoSaid(was.real, own);
          round.refused.push([at.split(SEP).length, here]);
        }
      } else if (slot && !off.has(here) && once(c.instanceOfKey)) {
        const to = round.first.get(slot);
        if (to === undefined) round.first.set(slot, { name: c.name, real: own });
        else if (pairs(to)) { round.as.set(c, to.name); taken.add(to.name); name = to.name; round.named.set(here, { name: to.name, key: c.instanceOfKey, real: to.real }); }
        else if (placed(to.name)) twoSaid(to.real, own);
      }
      seen[name] = (seen[name] || 0) + 1;
      go(c, `${at}${SEP}${name}${seen[name] > 1 ? `[${seen[name]}]` : ''}`, own, round);
    });
  };
  const same = (a, b) => a.size === b.size && [...a].every(([k, v]) => b.has(k) && b.get(k).name === v.name);
  for (let i = 0; i < rounds; i++) {
    const round = { as: new WeakMap(), first: new Map(), named: new Map(), refused: [] };
    for (const t of trees) go(t, '', '', round);
    if (round.refused.length) {
      const top = Math.min(...round.refused.map(([d]) => d));
      for (const [d, here] of round.refused) if (d === top) off.add(here);
      named = new Map();
    } else if (same(round.named, named)) return round.as;
    else named = round.named;
  }
  // (never settled: nothing paired, each name its own part, Figma's own match by name, and said on stderr as the house's
  // fallbacks are, never a quiet one. The rounds are a run-time ceiling, not a value written: a review's fuzz of 80 000
  // random components settled in at most 5)
  require('../snapshot/projects.cjs').saidOnce(`pairing: ${component || 'a component'}'s parts named differently across variants did not settle in ${rounds} rounds, so none is paired: each name is its own part`);
  return new WeakMap();
}

/* The pairing of a boolean's tree with its variant's, read from the walk where it says which layer is which: by the
   layer's id (0.135.0 on: inside a flipped tree, its counterpart's in the component, layerId) only where the ids pair
   every child on both sides one to one, as the two trees do not always address a layer alike (slot content inside a
   nested instance is `I<inst>;<item>` in the variant and `I<inst>;<slot>;<item>` in the flipped tree), so a partial match
   is no record; else by its place among all its parent's children (0.83.0 on, `index`, the same in both trees, the hidden
   counted), where every child on both sides carries one, a boolean's own layer and the one it hides unpaired. Null where
   neither holds: onlyPairs then. */
function recordedPairs(a, b) {
  if (!a.length || !b.length) return null;
  if (a.length === b.length && [...a, ...b].every((x) => typeof x.id === 'string')) {
    const at = new Map(a.map((x, i) => [x.id, i]));
    const pairs = b.map((y, k) => [at.get(y.id), k]);
    if (at.size === a.length && new Set(b.map((y) => y.id)).size === b.length && pairs.every(([i]) => i !== undefined)) return pairs;
  }
  if ([...a, ...b].every((x) => Number.isInteger(x.index))) {
    const at = new Map(a.map((x, i) => [x.index, i]));
    return b.map((y, k) => [at.get(y.index), k]).filter(([i]) => i !== undefined);
  }
  return null;
}
/* The pairing where the walk records neither: the one the two lists allow, or null. A boolean only shows its layers, or
   only hides them, and changes neither their order, name nor type, so the shorter list is the longer with some left out.
   One way to leave them out is the pairing, proven and no guess; where several are, a layer keeps its component, props and
   words too, and one way under those is the pairing. Still several, or none, and nothing says which layer is which
   (3 502 boxes of 2 072 stored components measured 2026-12-22: 3 499 with one way, the other 3 with one by content). */
function onlyPairs(a, b) {
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  const named = (x, y) => x.name === y.name && x.type === y.type;
  const content = (x) => JSON.stringify([x.instanceOf, x.props, x.text, x.propValues]);
  for (const same of [named, (x, y) => named(x, y) && content(x) === content(y)]) {
    // the first place each can take, and the last: one way where they are the same
    const first = [], last = [];
    for (let i = 0, k = 0; i < s.length && k < l.length; k++) if (same(s[i], l[k])) first[i++] = k;
    for (let i = s.length - 1, k = l.length - 1; i >= 0 && k >= 0; k--) if (same(s[i], l[k])) last[i--] = k;
    if (first.length < s.length) return null;
    if (first.every((k, i) => k === last[i])) return first.map((k, i) => (s === a ? [i, k] : [k, i]));
  }
  return null;
}

/* A boolean's tree, addressed against the variant it was flipped from: a
   child the two share in order keeps the base's address; one only the
   boolean's tree has is the boolean's own layer, addressed under the prop
   (`Icon container#Left icon`); one only the base has is what the boolean
   hides. Matched by alignment, not by name: the walked trees hold visible
   layers only, so a left and a right icon both sit at `Icon container` in
   their own trees, and with the right icon on by default the left one's
   flip adds `Icon container[2]` by name (a review found exactly that). */
function alignFlip(base, flip, prop, as = null) {
  const list = [], hidden = [];
  const walk = (b, bSegs, f, fSegs, order) => {
    list.push({ node: f, segs: fSegs, parent: fSegs.length ? fSegs.slice(0, -1) : null, order });
    // inside a layer the boolean added, everything is its own, addressed by name below it
    if (!b) { for (const e of paths(f).slice(1)) list.push({ ...e, segs: [...fSegs, ...e.segs], parent: [...fSegs, ...e.parent] }); return; }
    const bk = b.children || [], fk = f.children || [];
    // (by the walk's record of which layer is which; without one, the one pairing the lists allow; with several, a gap,
    // and the box is left as its variant draws it: which layer the boolean shows is not said)
    const pairs = recordedPairs(bk, fk) || onlyPairs(bk, fk);
    if (!pairs) {
      gap(`${idOf(bSegs)} #${prop}`, 'flip-pairing', 'the layers this boolean shows or hides here are not told from the others: the walk records no id or place for each (ids recorded from snapshot 0.135.0), and their names and content allow more than one answer');
      for (const e of paths(b, as).slice(1)) list.push({ ...e, segs: [...bSegs, ...e.segs], parent: [...bSegs, ...e.parent] });
      return;
    }
    const matched = new Map(pairs.map(([i, k]) => [k, i]));
    const bSeen = {}, bAddr = bk.map((c) => { const name = (as && as.get(c)) ?? c.name; bSeen[name] = (bSeen[name] || 0) + 1; return name + (bSeen[name] > 1 ? `[${bSeen[name]}]` : ''); });
    // a boolean shows and hides this component's own layers, never one inside a placed instance: what differs in there
    // is the instance walked otherwise (a detached copy walks an instance whole), not the boolean's
    const own = b.type !== 'INSTANCE';
    if (own) bk.forEach((c, i) => { if (!pairs.some(([x]) => x === i)) hidden.push([...bSegs, bAddr[i]]); });
    const added = {};
    fk.forEach((c, k) => {
      if (matched.has(k)) { const i = matched.get(k); walk(bk[i], [...bSegs, bAddr[i]], c, [...fSegs, bAddr[i]], k); return; }
      if (!own) return;
      added[c.name] = (added[c.name] || 0) + 1;
      walk(null, null, c, [...fSegs, `${c.name}${added[c.name] > 1 ? `[${added[c.name]}]` : ''}#${prop}`], k);
    });
  };
  walk(base, [], flip, [], 0);
  return { list, hidden };
}

/* A variant name's values, each under its prop's own name: a name splits trimmed (`Shortcuts or Trigger =True`), and a
   prop Figma keeps with a trailing space (`Shortcuts or Trigger `) would not be found by it, its trees read as the
   variant's own. */
function valuesIn(props, name) {
  const own = new Map(Object.keys(props || {}).map((p) => [p.trim(), p]));
  return Object.fromEntries(Object.entries(valuesOf(name)).map(([k, v]) => [own.get(k) ?? k, v]));
}

function layout(spec) {
  const trees = spec.variants || [];
  const byName = new Map(trees.map((t) => [t.name, t]));
  const booleans = Object.keys(spec.props || {}).filter((p) => spec.props[p] === 'BOOLEAN');
  const hides = {};
  const baseOf = (t) => {
    const w = valuesIn(spec.props, t.name);
    const flipped = booleans.find((p) => p in w);
    return [w, flipped, flipped && byName.get(String(t.name).split(/,\s*/).filter((x) => !x.startsWith(flipped + '=')).join(', '))];
  };
  // (one part named differently across the variants' own trees, addressed by one name: sameParts)
  const as = sameParts(trees.filter((t) => !baseOf(t)[2]), spec.links, spec.name);
  const out = trees.map((t) => {
    const [w, flipped, base] = baseOf(t);
    if (!base) return { tree: t, when: w, list: paths(t, as) };
    const { list, hidden } = alignFlip(base, t, flipped, as);
    for (const h of hidden) (hides[flipped] = hides[flipped] || new Map()).set(keyOf(h), h);
    return { tree: t, when: w, list, from: trees.indexOf(base) };
  });
  untie(out);
  return { trees: out, hides, as };
}

/* Two layers two booleans show, both hidden by default, are each walked alone, so each stands at the same place among
   the visible children of its box, and which comes first is a tie no variant breaks (a menu item's top spacer and
   divider). Where the snapshot says each layer's place among all its parent's children, hidden ones counted (`index`,
   0.83.0 on), the boxes where two booleans flipped from one variant add layers at the same place take that place as
   their children's order in those booleans' trees, so the two come out in the order Figma draws them. Nowhere else, and
   never without it: a contract no tie touches is the one it was. */
function untie(trees) {
  const added = new Map();
  trees.forEach((t, i) => {
    if (t.from == null || t.from < 0) return;
    for (const e of t.list) {
      if (!e.parent || !e.segs.length || !e.segs.at(-1).includes('#') || e.parent.some((s) => s.includes('#'))) continue;
      const box = `${t.from}${SEP}${SEP}${keyOf(e.parent)}`;
      added.set(box, [...(added.get(box) || []), { i, order: e.order, index: e.node.index, parent: e.parent }]);
    }
  });
  for (const xs of added.values()) {
    const tied = xs.some((a) => xs.some((b) => b.i !== a.i && b.order === a.order && typeof a.index === 'number' && typeof b.index === 'number' && a.index !== b.index));
    if (!tied) continue;
    for (const i of new Set(xs.map((x) => x.i))) {
      const kids = trees[i].list.filter((e) => e.parent && keyOf(e.parent) === keyOf(xs[0].parent));
      if (kids.every((e) => typeof e.node.index === 'number')) for (const e of kids) e.order = e.node.index;
    }
  }
}

/* An element's id is its address in camel case, `/` between levels:
   `content/labelContainer/label`. It depends on nothing but the layer's own
   path, so a layer added elsewhere renames nothing (a review found leaf-name
   ids shifting when an unrelated `Label` appeared); a boolean's own layer is
   named for the prop that shows it (`content/leftIconIconContainer`). */
function idOf(segs) {
  if (!segs.length) return 'root';
  return segs.map((seg) => {
    // (`s`: a name may hold a line separator, U+2028, which `.` alone does not match)
    const [, name, n, prop] = seg.match(/^(.*?)(?:\[(\d+)\])?(?:#(.+))?$/s);
    // a repeat is numbered past a separator no name camel-cases to: "Item 2" is item2, the second "Item" item_2
    const base = camel(name) + (n ? `_${n}` : '');
    return prop ? camel(prop) + base.charAt(0).toUpperCase() + base.slice(1) : base;
  }).join('/');
}
// the address with the boolean tags and numbers off, as the plugin's links spell it
const plain = (segs) => segs.map((s) => s.replace(/#.*$/s, '')).join(SEP);

/*
 * Where each part is drawn, as a condition on the props that choose a
 * variant: { size: ['lg'] } for a part only the large size draws. Read off
 * every drawn variant and written only where it is exact, the part drawn
 * in a variant if and only if the condition holds; a part whose presence
 * no such condition explains says nothing here, and its variants say it.
 * A boolean's own layers are its `shows`, not a condition: they are read
 * with that boolean on.
 */
function partConditions(rows, props) {
  const out = {};
  const ids = new Set(rows.flatMap((r) => Object.keys(r.anatomy)));
  const keys = Object.keys(rows[0].when);
  for (const id of ids) {
    if (id === 'root') continue;
    const own = keys.filter((k) => (props[k].shows || []).includes(id));
    const seen = rows.filter((r) => own.every((k) => r.when[k] === true));
    const here = seen.filter((r) => id in r.anatomy);
    if (!here.length || here.length === seen.length) continue;
    // a layer inside a placed component is that component's, not a part of this one
    const tree = rows.find((r) => r.anatomy[id]).anatomy;
    let inside = false;
    for (let up = tree[id].parent; up && tree[up]; up = tree[up].parent) if (tree[up].kind === 'instance') { inside = true; break; }
    if (inside) continue;
    // drawn exactly where its parent is: the parent's condition says it
    const parent = tree[id].parent;
    if (parent && parent !== 'root' && seen.every((r) => (id in r.anatomy) === (parent in r.anatomy))) continue;
    const cond = {};
    for (const k of keys) {
      if (own.includes(k)) continue;
      const order = props[k].type === 'boolean' ? [false, true] : props[k].values;
      const all = new Set(seen.map((r) => r.when[k]));
      const at = order.filter((v) => here.some((r) => r.when[k] === v));
      if (at.length < all.size) cond[k] = at;
    }
    if (!Object.keys(cond).length) continue;
    const holds = (c) => (r) => Object.entries(c).every(([k, vs]) => vs.includes(r.when[k]));
    const exact = (c) => seen.every((r) => holds(c)(r) === (id in r.anatomy));
    if (!exact(cond)) continue;
    // only the props it needs: one whose other values the grid never draws with this part (a focus ring's
    // disabled, as disabled and focus are not drawn together) is the invalid list's to say, not the condition's
    for (const k of Object.keys(cond)) { const less = { ...cond }; delete less[k]; if (Object.keys(less).length && exact(less)) delete cond[k]; }
    out[id] = cond;
  }
  return out;
}

/* The place (position, constraints) flatten leaves out of a layer inside an instance, by part id, per flat anatomy: the
   component's, which its contract states, unless that contract has no such layer (one hidden in the component, shown by
   the instance; one the instance fills a slot with), when ownInsides gives it back, as nothing else says where it sits. */
const PLACE_ASIDE = new WeakMap();
/* That place given back to a layer: the walk reads a group's child from the frame holding the group, and
   it is taken in the group's box, as one outside an instance is (figma-fact:rest-group-child-placed-in-the-group). */
const placeBack = (p) => (p.group && p.absolute ? { ...p, absolute: { ...p.absolute, x: +(p.absolute.x - p.group.x).toFixed(6), y: +(p.absolute.y - p.group.y).toFixed(6) } } : p);
/* Each part's layer as the walk records it (its node id, 0.135.0 on), by part id, per flat anatomy (flatten), and per contract each
   main layer's node id to its part (deriveWith, every tree read): how ownInsides matches a layer renamed in an instance
   to its component's part by the record, `I<instance>;<layer>`, rather than by its place. */
const WALKED_AT = new WeakMap();
const PART_OF_ID = new WeakMap();
// each of a contract's walked trees (`tree`) and its overrides, by part, with the props the tree was drawn at
// (overriddenAt): kept beside the contract as PART_OF_ID is, never written
const OVERRIDDEN = new WeakMap();
// the release of the walk a contract was derived from, as its caller gave it (says), kept beside it likewise
const RELEASE_OF = new WeakMap();

/* Whether a walk from 0.33.0 on took a spec: some layer of it carries a field that release or a later one records (the
   visible effects' kinds, `effects`; corner smoothing, a mask, a text's auto resize, its place among its siblings, an
   effect's layers). One that carries none may be older, or hold nothing those fields describe: never taken for newer. */
const SINCE_033 = ['effects', 'smoothing', 'mask', 'textAutoResize', 'index', 'effectLayers'];
const recordsKinds = (trees) => trees.some((t) => t.list.some(({ node }) => node && SINCE_033.some((k) => node[k] != null)));
function flatten(list, characters = new Map(), known = [], axes = [], turned = null, kinds = false, slotOf = characters.slots || new Map(), variant = null) {
  const out = {}, aside = new Map();
  PLACE_ASIDE.set(out, aside);
  const ids = new Map();
  WALKED_AT.set(out, ids);
  const nodeAt = new Map(list.map((x) => [keyOf(x.segs), x.node])), byKey = new Map(list.map((x) => [keyOf(x.segs), x]));
  for (const { node, segs, parent, order } of list) {
    // in a box no auto layout places (nor an instance, whose own layers it are), a part is at its point in it
    const up = parent == null ? null : nodeAt.get(keyOf(parent));
    const e = element(node, parent == null ? null : idOf(parent), known, up, axes, !!turned && turned.has(idOf(segs)), kinds);
    const inInstance = segs.slice(0, -1).some((_, i) => (nodeAt.get(keyOf(segs.slice(0, i + 1))) || {}).type === 'INSTANCE');
    // (a group's child outside an instance: its point in the group's box, which code draws as a box of its own at the
    // group's point, as it draws any container; Figma states it in the frame holding the group, so the group's point is
    // taken off, and to-figma adds it back where it draws the group. Inside an instance its place is set aside in
    // Figma's frame, PLACE_ASIDE, the group's point beside it. A limit, not a loss: its constraints (max, stretch, centre)
    // are then measured against the group's box, whose size code fixes, so in code it does not follow a root resized as
    // Figma's does, where they follow the frame holding the group)
    const inGroup = !inInstance && up && up.type === 'GROUP' && up.x != null;
    const place = (e, inInstance) => {
      if (up && !up.layout && !inInstance && !e.absolute && node.x != null) {
        const at = boxAt(node, up), g = inGroup ? boxAt(up) : { x: 0, y: 0 };
        e.absolute = inGroup ? { x: +(at.x - g.x).toFixed(6), y: +(at.y - g.y).toFixed(6) } : at;
      }
      // and inside an instance, a layer its component places in a frame keeps no constraints either: like its position, an
      // instance cannot override them (figma-fact: no-nested-position-override), so they are the component's, and code reads
      // none there (one placed absolutely in an auto layout keeps them, with the position it states)
      // (but a glyph's scale both ways, which ownGlyph reads after to fold an icon's insides into the icon)
      if (inInstance && !e.absolute) asInInstance(e);
      // its far edges where it follows its parent's (a focus ring 4 outside its box, all round): how far from the
      // parent's end and bottom, as CSS's right and bottom say it; stretched, its size is its parent's less both
      // offsets, never a number measured at one label's width; centred, both edges say how far its centre stands from
      // the parent's, (x - end) / 2, which no size code gives either box changes (an icon 0.3 off the middle of a box that fills)
      // scaled with it, both edges say the parent's size it was drawn at, x + w + end, whose share Figma keeps (help.figma.com
      // 360039957734: Scale, a percentage of the frame), which code writes where the parent states no number (a state
      // layer that fills, a ripple in it): only on an axis the parent's sizing says HUG or FILL (on one it is fixed on, its
      // number already says it, an icon's glyph; with no sizing recorded, or the parent turned a quarter, whose sizing words
      // name its parent's axes, nothing is written); and on an axis a parent of fixed sizing stretches along in its own
      // parent, where this contract states its size as no number either (a skeleton's shimmer in a box stretched to the root)
      // (`frame` the parent itself: a group's child, framesAbove, is read by sizing alone)
      // (in the box its point is stated in: a group's child's is the group's, inGroup; one set aside inside an instance,
      // the frame holding the group, framesAbove)
      const frame = up && up.type === 'GROUP' && !inGroup ? framesAbove(byKey, segs)[0] : up;
      if (e.absolute && e.constraints && frame && frame.w != null && node.w != null) {
        const at = (v) => +v.toFixed(6);
        // (the frame's element as this place reads it: the copy set aside outside an instance keeps the frame's own
        // stretch, which the one inside it drops, asInInstance; a group's child reads the frame holding the group)
        let fs = parent;
        while (fs && nodeAt.get(keyOf(fs)) !== frame) fs = (byKey.get(keyOf(fs)) || {}).parent;
        const upEl = fs ? (!inInstance && aside.get(idOf(fs))) || out[idOf(fs)] : null;
        for (const [axis, far, from, size, own] of [['horizontal', 'end', 'x', 'width', 'w'], ['vertical', 'bottom', 'y', 'height', 'h']]) {
          const c = e.constraints[axis];
          const stretchedUp = !!upEl && !!upEl.absolute && (upEl.constraints || {})[axis] === 'stretch' && typeof upEl[size] !== 'number';
          const unfixed = c === 'scale' && !QUARTER(frame.rotation) && (stretchedUp || /^(HUG|FILL)$/.test(String(frame.sizing || '').split('/')[axis === 'horizontal' ? 0 : 1] || ''));
          if (!FAR_KEPT.has(c) && !unfixed) continue;
          e.absolute[far] = at(frame[own] - e.absolute[from] - node[own]);
          // (turned a quarter, it keeps both sides: the side it stretches along is its own other one, which no far
          // edge here gives back, and the one dropped was its thickness: a vertical slider's row of stops, 354 by 4
          // turned 90 and stretched top to bottom, lost its 4 and was drawn hugging, 2026-12-09; dropping the length
          // instead drew a notification's turned border line 1 long)
          if (c === 'stretch' && !QUARTER(node.rotation) && typeof e[size] === 'number') delete e[size];
        }
      }
      return e;
    };
    // (the place it would have outside an instance, set aside: PLACE_ASIDE)
    const outside = inInstance && !e.absolute ? place({ ...e }, false) : null;
    place(e, inInstance);
    // (a group's child: Figma states its point in the frame that holds the group, its box the group's; the group's own
    // point kept beside it, for an instance drawn open, where the group is a frame of its own: ownInsides)
    // (every layer's point is its box's near edges in that frame, boxAt's, so the group's own point is its box's too)
    if (outside && outside.absolute && up && up.type === 'GROUP' && up.x != null) outside.group = boxAt(up);
    if (outside && (outside.absolute || outside.constraints)) aside.set(idOf(segs), outside);
    // a line along its box (a divider, spec.cjs boxOnly) carries no paths where to-figma draws it as its line (a graphic
    // of no height, or no width, along that axis, that no icon names): the box and its stroke say it, as before 0.86.0,
    // and code has no path to write. Anywhere else (stretched both ways) the paths stay, so it is never drawn a frame
    if (e.paths && e.kind === 'graphic' && !e.asset && boxOnly(node.paths, node.w, node.h) && (Math.abs(node.h) <= 0.01 ? e.height === 0 : e.width === 0)) delete e.paths;
    if (parent != null) e.order = order;
    const prop = characters.get(keyOf(segs)) || characters.get(plain(segs));
    // (what each type of layer says besides its look: https://developers.figma.com/docs/plugins/api/nodes/)
    if (prop && node.type === 'TEXT') e.content = `{${prop}}`;
    // a slot is its prop's: Figma names the property after the slot layer (one inside a placed instance is that
    // instance's component's property, never this one's: what fills it is the instance's, as REST says it)
    // (by the slot property the walk records it is, snapshot DEFAULTS_RELEASE on; a walk before it records none: left unwritten, a
    // gap, never the property named after the layer, which a set holding two `Content` slots would name twice; no-guess)
    const id = idOf(segs);
    ids.set(id, node);
    if (node.type === 'SLOT' && !inInstance) {
      // (the properties the record says this layer is in this variant: one is its property; two, or one in another
      // variant only, no record for this one; never the last one listed)
      const at = slotOf.get(keyOf(segs)) || slotOf.get(plain(segs)) || [];
      const props = [...new Set(at.filter((x) => !x.vs || (variant != null && x.vs.includes(variant))).map((x) => x.prop))];
      if (props.length === 1) e.content = `{${props[0]}}`;
      else if (props.length > 1) gap(`${id}.content`, 'slot-property', `the walk records ${props.length} slot properties for this layer in one variant: no one is its property`);
      else if (!slotOf.recorded) gap(`${id}.content`, 'slot-property', `the walk records no slot property for this layer (componentPropertyReferences.slotContentId, recorded from snapshot ${DEFAULTS_RELEASE})`);
      else gap(`${id}.content`, 'slot-property', at.length ? 'the walk records this layer\'s slot property in other variants only' : 'no slot property references this slot layer (its slotContentId is unset)');
    }
    if (Array.isArray(node.styledTextSegments) && (textRuns(node) || []).some((r) => r.typography === 'literal')) gap(`${id}.styledTextSegments`, 'text-run', 'a part of this text whose size, line height or face the walk does not give in full');
    if (node.type === 'TEXT' && node.leadingTrim && e.leadingTrim === undefined) gap(`${id}.leadingTrim`, 'text-style-trim', `its leading trim ${node.leadingTrim} is its text style's, which the walk records no trim for`);
    // (a text's own axes, or each part's: a style's name says none of them, nor a weight its face's name does not)
    for (const [kind, why, has] of [
      ['font-axis', 'a variable font axis of its family that Figma states no value of', (s) => Object.values(s.variationSettings || {}).includes(null)],
      ['text-style-axes', 'its variable font axes are its text style\'s, which the walk records none for', (s) => s.textStyle && s.textStyle !== 'literal' && s.textStyle !== 'mixed' && !!axesBeside(s)],
    ]) if (node.type === 'TEXT' && [node, ...(node.styledTextSegments || []).map((s) => ({ textStyle: node.textStyle, ...s }))].some(has)) gap(`${id}.typography`, kind, why);
    if (node.textStyle === 'mixed' && FACE.some((k) => (node.bindings || {})[k])) gap(`${id}.typography`, 'text-binding', 'a text of several faces binds a field of its face to a variable, which no one face holds');
    for (const [field, v] of [[node.type === 'TEXT' ? 'color' : 'background', [node.fills, node.fillRanges]], ['border', node.strokes], ['shadow', node.effectLayers], ['reactions', node.reactions], ['hiddenFills', node.hiddenFills]]) for (const kind of unnamedIn(v)) gap(`${id}.${field}`, kind, WHY[kind]);
    { const lost = node.effect === 'literal' ? unnamedBound(node.effectLayers) : []; if (lost.length) gap(`${id}.shadow`, 'variable-unnamed', `bound to a variable Figma did not answer for: ${lost.join(', ')}; the value drawn is kept`); }
    if (!node.effect && (node.effects || []).length) gap(`${id}.shadow`, 'effect-style', `the walk records its effects (${node.effects.join(', ')}) and no name of the style they come from`);
    if (node.strokeStyle != null && !(e.border && e.border.strokeStyle)) gap(`${id}.border`, 'stroke-style', `its stroke style ${node.strokeStyle} is on a stroke that draws nothing, which no border says`);
    // (the last N children stay, hidden ones counted (figma's numberOfFixedChildren), which the walk leaves out: only its mark on each says which)
    const marked = (node.children || []).filter((c) => c.scrollBehavior === 'FIXED').length;
    if (node.numberOfFixedChildren > marked) gap(`${id}.position`, 'fixed-children', `${node.numberOfFixedChildren} of its last children stay while it scrolls, hidden ones counted, and the walk marks ${marked || 'none'} it records`);
    if ((node.layout === 'HORIZONTAL' || node.layout === 'VERTICAL') && typeof node.align !== 'string') gap(`${id}.layout.align`, 'layout-align', 'an auto layout the walk records no alignment for');
    for (const [field, why] of Object.entries(node.unread || {})) gap(`${id}.${field}`, 'figma-refused', `Figma refused this read: ${why}`);
    if (node.type === 'INSTANCE') for (const [name, held] of twinsOf(node)) gap(`${id} ${twinWords(held)}`, 'twin-props', `${node.instanceOf || 'its component'} has ${held.length} properties named ${name}, and a contract states a property by its name: neither value is stated, and it is read here without them`, variant);
    // (a transform group's box is its layers' and its modifiers', which no walk reads: figma-fact:transform-group-follows-its-children)
    if (node.type === 'TRANSFORM_GROUP') gap(id, 'transform-group', 'a transform group: the walk records neither its modifiers (a repeat, a skew) nor what they draw, so its box is all that is said');
    // the layer's own name where its id cannot say it back (a repeat, a boolean's link folded in)
    if (parent != null && partName(id) !== node.name) e.name = node.name;
    out[id] = e;
  }
  return out;
}

/* What one flat anatomy changes from another: keys set, elements added and
   removed. A key is `<element>.<field>`. */
function delta(from, to) {
  const set = {}, add = {}, remove = [];
  for (const [id, e] of Object.entries(to)) {
    if (!from[id]) { add[id] = e; continue; }
    for (const k of new Set([...Object.keys(from[id]), ...Object.keys(e)])) if (j(from[id][k]) !== j(e[k])) set[`${id}.${k}`] = e[k] === undefined ? null : e[k];
  }
  for (const id of Object.keys(from)) if (!to[id]) remove.push(id);
  return { set, add, remove };
}
const empty = (d) => !Object.keys(d.set).length && !Object.keys(d.add).length && !d.remove.length;


/* The state axis is the settings' `stateAxis` (figma-standard rule 4), and of
   its values the interaction states a browser or platform supplies are the
   settings' `pointerStates` (Rest is none, and Loading is a prop in code): the
   house defaults from standards/audit-settings.json, or a project's when the
   caller passes them (projects.cjs `deriveOptions`). Listed in, not ruled out:
   a State axis also carries Initial, Submitted, Drag over. */
// The house's settings as every tool reads them: the sections merged flat (projects.cjs flatSettings).
const HOUSE = (() => { try { return require('../snapshot/projects.cjs').flatSettings(require('../../standards/audit-settings.json')['audit-defaults'], {}); } catch { return {}; } })();

/*
 * The combinations not drawn, said as briefly as they hold: a prop is left out
 * of every entry when, for each entry, all its values are missing with the
 * other props alike ("disabled and focus", whatever the size); out of all or
 * none, never some. A key left out is any value, as every reader of the list
 * already takes it (to-figma, parity).
 */
function fold(missing, domains) {
  let rows = missing;
  const same = (a, b, ks) => ks.every((k) => a[k] === b[k]);
  for (const [k, values] of domains) {
    const rest = domains.map(([x]) => x).filter((x) => x !== k && rows.every((r) => x in r));
    if (!rest.length || !rows.every((r) => k in r)) continue;
    if (!rows.every((r) => values.every((v) => rows.some((o) => o[k] === v && same(o, r, rest))))) continue;
    rows = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([x]) => x !== k)))
      .filter((r, i, all) => all.findIndex((o) => JSON.stringify(o) === JSON.stringify(r)) === i);
  }
  return rows;
}
const isFlag = (t) => Array.isArray(t) && t.length === 2 && t.map((v) => String(v).toLowerCase()).sort().join() === 'false,true';
function valueFor(figmaProps, p, v) {
  const t = figmaProps[p];
  if (t === 'BOOLEAN' || isFlag(t)) return String(v).toLowerCase() === 'true';
  // an option by the one value rule (layers.mjs valueIds): `-50` and `+50` stay two
  const i = Array.isArray(t) ? t.indexOf(v) : -1;
  return i >= 0 ? valueIds(t)[i] : kebab(v);
}

/* Each Figma prop's contract id (layers.mjs propIds, the editor's rule too), made once per set of props. */
const PROP_IDS = new WeakMap();
function propId(figmaProps, p) {
  if (!figmaProps || typeof figmaProps !== 'object') return camel(p);
  let ids = PROP_IDS.get(figmaProps);
  if (!ids) {
    const names = Object.keys(figmaProps);
    const got = propIds(names.map((n) => ({ name: n, flag: figmaProps[n] === 'BOOLEAN' })));
    PROP_IDS.set(figmaProps, (ids = new Map(names.map((n, i) => [n, got[i]]))));
  }
  return ids.get(p) || camel(p);
}

/* The plugin's links (each a list of layer paths by the store's names, `layerVariants` or `variants` beside them where
   given) addressed as the variants' own trees address those layers: a path under a part sameParts renamed takes that
   part's address. Read per variant where the link says its variants (each through that variant's own tree), so a path
   is moved only where that tree moved it; the entries that come to one address are one, their variants joined.
   Without variants, a path takes every address the own trees give it. A boolean's flipped tree is never read: its
   added layers are addressed below the layer the boolean adds, not from the root. */
function relinked(links, trees) {
  const own = trees.filter((t) => t.from == null || t.from < 0);
  const mapOf = (t) => { const m = new Map(); for (const e of t.list) if (e.real) m.set(keyOf(e.real), keyOf(e.segs)); return m; };
  const maps = new Map(own.map((t) => [t.tree.name, mapOf(t)]));
  if (![...maps.values()].some((m) => [...m].some(([k, v]) => k !== v)) || !links) return links;
  // (a path by the address its nearest moved prefix takes in that tree; as given where none moved)
  const at = (m, segs) => { for (let i = segs.length; i > 0; i--) { const got = m.get(keyOf(segs.slice(0, i))); if (got !== undefined && got !== keyOf(segs.slice(0, i))) return [...got.split(SEP), ...segs.slice(i)]; } return segs; };
  return Object.fromEntries(Object.entries(links).map(([p, l]) => {
    if (!l || !Array.isArray(l.layers)) return [p, l];
    const per = Array.isArray(l.layerVariants), byAddr = new Map();
    const put = (segs, vs) => { const k = keyOf(segs); const was = byAddr.get(k); if (!was) byAddr.set(k, { segs, vs: vs && [...vs] }); else if (vs && was.vs) for (const n of vs) if (!was.vs.includes(n)) was.vs.push(n); };
    l.layers.forEach((a, j) => {
      const segs = [].concat(a), vs = per ? l.layerVariants[j] : Array.isArray(l.variants) ? l.variants : null;
      if (vs && vs.every((n) => maps.has(n))) for (const n of vs) put(at(maps.get(n), segs), [n]);
      else for (const m of (maps.size ? maps.values() : [new Map()])) put(at(m, segs), vs);
    });
    const got = [...byAddr.values()];
    if (got.length === l.layers.length && got.every((x, j) => keyOf(x.segs) === keyOf([].concat(l.layers[j])))) return [p, l];
    const out = { ...l, layers: got.map((x) => x.segs) };
    if (per || (Array.isArray(l.variants) && got.some((x) => x.vs && x.vs.length !== l.variants.length))) out.layerVariants = got.map((x) => x.vs || l.variants);
    return [p, out];
  }));
}

function read(stored) {
  let spec = resolve(stored);
  if (!(spec.variants || []).length) throw new Error(`${spec.name || 'spec'}: no variants to derive a contract from`);
  // the default variant first, where the plugin recorded which it is (0.50.0 on), on a copy: the stored spec is the caller's
  // (none recorded, or one the set does not hold: its first stands in, said to a caller that gives the walk's release;
  // a component alone, read again with a boolean turned, has no variant axis and no default to record)
  const { variant: first, stands } = defaultVariantOf(spec);
  if (SAID && SAID.release !== undefined && stands) gap('root', 'default-variant', `${spec.defaultVariant ? `the default variant recorded, ${spec.defaultVariant}, is not one of this set's` : 'the walk records no default variant of this set'}: its first, ${spec.variants[0].name}, stands in for it`);
  if (first !== spec.variants[0]) spec = { ...spec, variants: [first, ...spec.variants.filter((v) => v !== first)] };
  const { trees, hides } = layout(spec);
  // a link is a list of names below the variant, numbered as paths() numbers them: by the store's names, so one under a
  // part sameParts addresses by another name is addressed by that name too (each it takes, where variants differ)
  // (on a copy: the stored spec is the caller's)
  const links = relinked(spec.links, trees);
  if (links !== spec.links) spec = { ...spec, links };
  const characters = new Map();
  for (const [p, l] of Object.entries(spec.links || {})) if (l.kind === 'characters') for (const at of l.layers) characters.set(keyOf([].concat(at)), propId(spec.props, p));
  // the slot layers each slot property is, as the walk records them (`slots[p].layers`, snapshot DEFAULTS_RELEASE on: Figma's
  // componentPropertyReferences.slotContentId), addressed as the links are (relinked)
  const slotLinks = Object.fromEntries(Object.entries(spec.slots || {}).filter(([, x]) => x && Array.isArray(x.layers)).map(([p, x]) => [p, { kind: 'slot', layers: x.layers, ...(x.variants && { variants: x.variants }), ...(x.layerVariants && { layerVariants: x.layerVariants }) }]));
  // (each layer's properties with the variants the record names it in, `vs`, null for every one; `recorded` where the walk
  // records each slot's layers, an empty list included, so a layer no property names is unbound, not unread)
  const slotOf = new Map();
  for (const [p, l] of Object.entries(relinked(slotLinks, trees) || {})) l.layers.forEach((at, j) => {
    const k = keyOf([].concat(at)), vs = Array.isArray(l.layerVariants) ? l.layerVariants[j] : Array.isArray(l.variants) ? l.variants : null;
    slotOf.set(k, [...(slotOf.get(k) || []), { prop: propId(spec.props, p), vs }]);
  });
  slotOf.recorded = Object.keys(slotLinks).length > 0;
  // (carried on the characters map, which every flatten of these trees is handed)
  characters.slots = slotOf;
  return { spec, trees, hides, characters };
}

/* A part's point in a boolean's flipped tree, in the variant's frame, rebased only where the arithmetic proves it: the
   tree is walked from a detached copy, and its far edges are measured there. On each axis, D the root's size in the
   tree less the variant's, dW the same of the box the part's point is stated in (a group's child's, the group's;
   else framesAbove's nearest), each within 0.05: dW 0, the tree's point stands; D 0, the copy is the variant there, so it stands too,
   unless the other axis's D is not 0 and a text in the tree wraps (auto-resized in height: a reflow may have moved it);
   a root that hugs there in the copy too, which re-hugs what the boolean left, likewise, but a point stated in a root
   the variant hugs and the copy does not (an older snapshot's copy pinned at the variant's size) is null; dW equal to D, not 0, the whole difference is the copy's,
   and the point is rebased onto the variant's frame by what the constraint keeps (the near offset pinned to the start,
   the far one pinned to the end, the centre's offset centred, both insets stretched, the shares scaled). Before plugin
   0.97.0, where the copy was off the variant's size, or its sizing modes differed, the copy could keep a fixed size on
   a hugging axis (figma-fact:resize-pins-fixed-sizing); from 0.97.0 the plugin sets each axis's sizing to the
   variant's, so D is 0 but where the root's size changes otherwise; the rebase is for older snapshots and those roots. Anything else (a
   hidden sibling's room beside the copy's, a difference shared among filling siblings, a size not walked, no constraint
   recorded, no frame found above it) is null: placeUnrecorded, a row, never a guess. The part's size is the tree's,
   written where it differs from the variant's (`was`) by more than 0.05, and the point is worked out with it; on a
   stretched axis none is written (its insets carry it), nor on a scaled one where the point is rebased. `at`: the tree's point; `cons`: the variant's constraints; `wasUp`, `nowUp`: the frames above
   the part in the variant and in the tree (the root last); `node`: the part's in the tree; `was`: its element in the
   variant; `wraps`: whether a text in the tree wraps. Returns { at, size }, or null. */
function flipPoint(at, cons, wasUp, nowUp, node, was = {}, wraps = false) {
  const out = { ...at }, size = {}, r = (v) => +v.toFixed(6), eq = (a, b) => Math.abs(a - b) <= 0.05, upWas = wasUp[0], upNow = nowUp[0];
  if (!upWas || !upNow) return null;
  const rootWas = wasUp[wasUp.length - 1], rootNow = nowUp[nowUp.length - 1];
  const D = (dim) => (typeof rootWas[dim] === 'number' && typeof rootNow[dim] === 'number' ? rootNow[dim] - rootWas[dim] : null);
  for (const [axis, near, far, dim, side, other, field] of [['horizontal', 'x', 'end', 'w', 0, 'h', 'width'], ['vertical', 'y', 'bottom', 'h', 1, 'w', 'height']]) {
    const W0 = upWas[dim], W1 = upNow[dim], w = node && node[dim], d = D(dim), dOther = D(other);
    if (typeof W0 !== 'number' || typeof W1 !== 'number' || d == null) return null;
    const settled = dOther != null && eq(dOther, 0), c = (cons || {})[axis], hugs = (n) => String(n.sizing || '').split('/')[side] === 'HUG';
    // (the part's own size there: the tree's, written where it differs from the variant's; on a stretched axis none, as
    // its insets carry it; on a scaled one dropped where the point is rebased, as the shares are the variant's)
    if (c !== 'stretch' && typeof w === 'number' && typeof was[field] === 'number' && !eq(w, was[field])) size[field] = w;
    // (the point stated in a root the variant hugs on and the copy's fixed: an older snapshot's copy pinned at the
    // variant's size, which kept the boolean's room; nothing proves where the part stands. A frame below it that kept
    // its size keeps its proof)
    if (wasUp.length === 1 && hugs(rootWas) && !hugs(rootNow)) return null;
    // (the frame the variant's size within 0.05: an offset within 0.05 of the variant's own is the variant's, never a move
    // of a thousandth, a hidden layer still counted in a hugging root, figma-fact:resize-ignores-a-thousandth)
    if (eq(W1 - W0, 0)) { const own = was.absolute || {}; for (const f of [near, far]) if (typeof out[f] === 'number' && typeof own[f] === 'number' && eq(out[f], own[f])) out[f] = own[f]; continue; }
    if (eq(d, 0) || hugs(rootNow)) { if (settled || !wraps) continue; return null; }
    if (!eq(W1 - W0, d) || typeof w !== 'number' || typeof at[near] !== 'number') return null;
    if (c === 'min') { if (far in at) out[far] = r(W0 - at[near] - w); }
    else if (c === 'max' && typeof at[far] === 'number') out[near] = r(W0 - at[far] - w);
    // (centred: its centre's distance from the frame's middle rounded to whole px, half up, kept as Figma keeps it at
    // another size: figma-fact:centre-follows-rounded-middle)
    else if (c === 'center' && typeof at[far] === 'number') { const off = at[near] + w / 2 - Math.round(W1 / 2); out[near] = r(off + Math.round(W0 / 2) - w / 2); out[far] = r(W0 - out[near] - w); }
    else if (c === 'stretch') continue;
    else if (c === 'scale' && W1) { out[near] = r(at[near] * W0 / W1); if (typeof at[far] === 'number') out[far] = r(at[far] * W0 / W1); delete size[field]; }
    else return null;
  }
  return { at: out, size };
}

/* The layers part `k` holds in variant `i`'s tree and the booleans' trees flipped from it. */
const heldIn = (flat, trees, i, k) => new Set(flat.filter((_, g) => (trees[g].from != null && trees[g].from >= 0 ? trees[g].from : g) === i).flatMap((g) => Object.keys(g.anatomy).filter((c) => g.anatomy[c] && g.anatomy[c].parent === k)));

/* The combinations of several booleans no walked tree draws (a boolean's tree flips one) at which a part placed at a
   point stands somewhere no tree says, and what the contract says there: in each variant (`rows`, their trees `flat`,
   `trees`), for a part one of whose booleans' trees moves it, every set of two or more of the booleans that move it or
   show a layer it holds, one mover among them. Where they hide every layer the part holds, the part is a hugging frame
   left empty, which Figma keeps at its component's size (figma-fact:hidden-children-keep-size,
   figma-fact:emptied-instance-takes-main-size): the variant's own point (`absolute`); anywhere else no point is
   recorded (`absolute` null: placeUnrecorded). Each `{ at, k, absolute }`, `at` the whole combination; derive writes
   them, selfCheck holds the contract to them. */
// (the combinations untakenPlaces could not hold a variant to, by its result, where asked for with the spec's links and
// props, as selfCheck asks and derive, which writes nothing of them, does not)
const UNMEASURED = new WeakMap();
function untakenPlaces(rows, flat, trees, props, { L = null, figmaProps = {} } = {}) {
  const out = [], own = (i) => trees[i].from == null || trees[i].from < 0;
  const flags = Object.keys(props).filter((p) => props[p].type === 'boolean' && !props[p].axis);
  rows.forEach((r, i) => {
    if (!own(i)) return;
    const family = trees.map((t, g) => g).filter((g) => trees[g].from === i);
    for (const [k, x] of Object.entries(r.anatomy)) {
      if (!x || !x.absolute) continue;
      const moves = (g) => { const y = flat[g].anatomy[k]; return !!y && (!!y.placeUnrecorded || j(y.absolute) !== j(x.absolute)); };
      const movers = new Set(family.filter(moves).map((g) => flags.find((p) => rows[g].when[p] !== r.when[p])).filter(Boolean));
      if (!movers.size) continue;
      const held = heldIn(flat, trees, i, k);
      const near = flags.filter((p) => movers.has(p) || (props[p].shows || []).some((id) => held.has(id)));
      for (let m = 1; m < 1 << near.length; m++) {
        const S = near.filter((_, b) => m & (1 << b));
        if (S.length < 2 || !S.some((p) => movers.has(p))) continue;
        const at = { ...r.when, ...Object.fromEntries(S.map((p) => [p, !props[p].default])) };
        // (emptied: every layer it holds is one a boolean shows and that boolean is off there)
        const hidden = (c) => flags.some((p) => at[p] === false && (props[p].shows || []).includes(c));
        const emptied = held.size > 0 && [...held].every(hidden);
        // (a boolean every layer of which lies strictly inside one another of the set hides there shows nothing: the combination
        // draws as the rest alone, so where one boolean or none is left, its tree's point, or the variant's own; a
        // select's toggletip in the label its Show label hides)
        const inside = (c, h) => c.startsWith(`${h}/`);
        const moot = (p) => (props[p].shows || []).length > 0 && props[p].shows.every((c) => S.some((q) => q !== p && at[q] === false && (props[q].shows || []).some((h) => inside(c, h))));
        const live = S.filter((p) => !moot(p)), lone = live.length === 1 ? family.find((g) => rows[g].when[live[0]] !== r.when[live[0]]) : undefined;
        const left = live.length === S.length ? undefined : !live.length ? x.absolute : lone != null && flat[lone].anatomy[k] ? (flat[lone].anatomy[k].placeUnrecorded ? null : flat[lone].anatomy[k].absolute || null) : undefined;
        out.push({ at, k, absolute: left !== undefined ? left : emptied ? x.absolute : null, size: S.length, i, flags: Object.fromEntries(S.map((p) => [p, at[p]])) });
      }
    }
  });
  // and every such set in each other variant whose trees flip each boolean in it, for a part it places at a point that no
  // boolean there hides: where it stands is that variant's own, never what another variant's entry, at the narrower
  // `when` a part's single flips take, says (a divider the icon and the close button each push right at one alignment,
  // and neither moves at another). The variant's own entries at the largest sets this one holds, where it has any (a
  // boolean that moves nothing there leaves them standing); else its trees' (none moving it, its own point); a
  // disagreement among them is no point recorded
  // (the variant's own entries by variant and part, and by set of booleans: looked up, never scanned, per set and part)
  const sets = [...new Map(out.map((u) => [j(u.flags), u.flags])).values()], more = [], unmeasured = [];
  // (a boolean drives a variant where its link says it does, snapshot 0.61.0 on, by the variants it names or each of its
  // layers' variants; with no such list, where the variant draws a layer it shows. Its link found by the prop's id, as
  // every reader names props: propId)
  const drives = (p, i) => {
    const l = (Object.entries(L).find(([k, x]) => x.kind === 'visible' && propId(figmaProps, k) === p) || [])[1];
    const named = l && (l.variants || (l.layerVariants && l.layerVariants.flat()));
    return named ? named.includes(trees[i].tree.name) : (props[p].shows || []).some((id) => id in rows[i].anatomy);
  };
  // (the parts each set concerns: those of the entries above it was made for)
  const concerns = new Map();
  for (const u of out) { const key = j(u.flags); concerns.set(key, (concerns.get(key) || new Set()).add(u.k)); }
  const ownOf = new Map(), exact = new Set();
  for (const u of out) { const ik = `${u.i}|${u.k}`; ownOf.set(ik, [...(ownOf.get(ik) || []), u]); exact.add(`${ik}|${j(u.flags)}`); }
  rows.forEach((r, i) => {
    if (!own(i)) return;
    const family = trees.map((t, g) => g).filter((g) => trees[g].from === i);
    const flipOf = new Map(family.map((g) => [flags.find((p) => rows[g].when[p] !== r.when[p]), g]));
    const placed = Object.entries(r.anatomy).filter(([, x]) => x && x.absolute);
    if (!placed.length) return;
    for (const S of sets) {
      const at = { ...r.when, ...S };
      // (a boolean of the set that drives this variant, but that it walks no tree flipped for: where each part the set
      // concerns stands there is unmeasured, said with those booleans alone, never taken as held)
      const missing = Object.keys(S).filter((p) => !flipOf.has(p));
      if (missing.length) {
        const driving = L ? missing.filter((p) => drives(p, i)) : [];
        if (driving.length) for (const [k] of placed) if (concerns.get(j(S)).has(k)) unmeasured.push({ at, i, k, missing: driving });
        continue;
      }
      for (const [k, x] of placed) {
        const ik = `${i}|${k}`;
        if (exact.has(`${ik}|${j(S)}`)) continue;
        if (Object.keys(S).some((p) => !flat[flipOf.get(p)].anatomy[k])) continue;
        const subs = (ownOf.get(ik) || []).filter((u) => Object.entries(u.flags).every(([p, v]) => S[p] === v));
        const top = Math.max(0, ...subs.map((u) => u.size));
        const places = subs.length ? subs.filter((u) => u.size === top).map((u) => u.absolute)
          : Object.keys(S).map((p) => flat[flipOf.get(p)].anatomy[k]).filter((y) => y.placeUnrecorded || j(y.absolute) !== j(x.absolute)).map((y) => (y.placeUnrecorded ? null : y.absolute));
        const one = new Set(places.map(j)).size <= 1;
        more.push({ at, k, absolute: !places.length ? x.absolute : one ? places[0] : null, size: Object.keys(S).length, i, flags: S });
      }
    }
  });
  out.push(...more);
  // (fewer booleans first, as the contract's layers are applied in order: a larger set's entry comes after a smaller's)
  const sorted = out.sort((a, b) => a.size - b.size);
  if (L) UNMEASURED.set(sorted, unmeasured);
  return sorted;
}

/* Each walked tree's flat anatomy, as derive() layers them and selfCheck() holds the contract to them. */
// (the outside icons whose clip ownGlyph folded in, by flat entry: deriveWith's clipFolded)
const FOLDED = new WeakMap();
// (the parts that hug in Figma at the size they are written at, by flat entry: deriveWith's hugHeld)
const HELD = new WeakMap();
// (the parts whose contents outgrow their fixed height as drawn, by flat entry: deriveWith's outgrown)
const OUTGROWN = new WeakMap();
function anatomies(trees, characters, known, L, mains = null, found = null, axes = [], figmaProps = {}, turned = null, cut = null, ownCut = null) {
  // (each tree read as the variant it is of: a boolean's flipped tree as the one it was flipped from, the variant a
  // record's `variants` names)
  const variantOf = (t) => (t.from != null && t.from >= 0 && trees[t.from] ? trees[t.from].tree.name : t.tree.name);
  if (SAID) for (const t of trees) SAID.variants.add(variantOf(t));
  const kinds = recordsKinds(trees), flat = trees.map((t) => ({ when: t.when, anatomy: flatten(t.list, characters, known, axes, turned, kinds, characters.slots, variantOf(t)) }));
  // (the sizes a part hugs at in Figma while it holds only layers placed out of its flow, element's hugHeld: taken off
  // the part at once, by flat entry, for deriveWith's contract-level hugHeld)
  // (an instance hugging insides the walk does not record, element's insidesHug: its drawn size where no contract of the
  // library is its component, else it hugs its component's layers; never inside another instance, whose layers its own
  // component's contract says; inside an instance of a component no contract holds, it is held as if outside)
  const inInstance = (a, k) => { for (let p = a[k] && a[k].parent; p; p = a[p] && a[p].parent) if (a[p] && a[p].kind === 'instance' && mains(a[p].component, a[p].key || null)) return true; return false; };
  for (const f of flat) for (const [k, x] of Object.entries(f.anatomy)) if (x && x.insidesHug) {
    if (mains && x.component && !inInstance(f.anatomy, k) && !mains(x.component, x.key || null)) { Object.assign(x, x.insidesHug); x.hugHeld = [...new Set([...(x.hugHeld || []), ...Object.keys(x.insidesHug)])]; }
    delete x.insidesHug;
  }
  for (const f of flat) { const m = new Map(); for (const [k, x] of Object.entries(f.anatomy)) if (x && x.hugHeld) { m.set(k, x.hugHeld); delete x.hugHeld; } if (m.size) HELD.set(f, m); }
  for (const f of flat) { const s = new Set(); for (const [k, x] of Object.entries(f.anatomy)) if (x && x.outgrown) { s.add(k); delete x.outgrown; } if (s.size) OUTGROWN.set(f, s); }
  // a boolean only shows and hides: a layer its flipped tree shares with the variant it was flipped from is that
  // variant's, but for its place (a flip is walked from a detached instance, whose sizes are its own: a root 420 wide)
  // (its place among its siblings, and a part placed at a point its own point in that tree, flipPoint: what a boolean
  // hides moves what is left, a group centred in its parent re-hugging narrower stands further in; a part the variant
  // places whose point the tree does not give in the variant's frame says so, placeUnrecorded, never the variant's point
  // carried over)
  trees.forEach((t, i) => {
    if (t.from == null || t.from < 0) return;
    const was = flat[t.from].anatomy, now = flat[i].anatomy;
    const keyed = (list) => ({ byKey: new Map(list.map((x) => [keyOf(x.segs), x])), byId: new Map(list.map((x) => [idOf(x.segs), x])) });
    // (a group's child's point is in the group's box, flatten's inGroup: the group first, then the frames above it)
    const groupOf = (T, x) => { const p = x.parent && T.byKey.get(keyOf(x.parent)); return p && p.node.type === 'GROUP' && p.node.x != null ? [p.node] : []; };
    const W = keyed(trees[t.from].list), N = keyed(t.list), above = (T, id) => { const x = T.byId.get(id); return x ? [...groupOf(T, x), ...framesAbove(T.byKey, x.segs)] : []; };
    // (a text in the tree that wraps: auto-resized in height, its width the frame's)
    const wraps = t.list.some((x) => x.node.type === 'TEXT' && x.node.textAutoResize === 'HEIGHT');
    // (its place set aside too, PLACE_ASIDE: the variant's, or none where the variant sets none aside)
    const wasAside = PLACE_ASIDE.get(was), nowAside = PLACE_ASIDE.get(now);
    for (const id of Object.keys(now)) if (was[id]) {
      const own = now[id];
      now[id] = { ...was[id], ...(own.order != null ? { order: own.order } : {}) };
      if (was[id].absolute || own.absolute) {
        const got = own.absolute && flipPoint(own.absolute, was[id].constraints, above(W, id), above(N, id), (N.byId.get(id) || {}).node, was[id], wraps);
        if (got) { now[id].absolute = got.at; for (const [f, v] of Object.entries(got.size)) if (typeof now[id][f] === 'number') now[id][f] = v; }
        else { delete now[id].absolute; now[id].placeUnrecorded = true; }
      }
      if (wasAside && wasAside.has(id)) nowAside.set(id, wasAside.get(id)); else nowAside.delete(id);
    }
  });
  // a property that drives its layer in some variants only (snapshot 0.61.0 on): a swap names its instance there, so a
  // set giving each size its own icon swap on the one layer keeps which is whose; elsewhere a text keeps its own words
  // (each layer by its own variants where the walk says them, snapshot 0.90.0 on: two swaps driving one layer in turn)
  for (const [p, l] of Object.entries(L)) if ((l.variants || l.layerVariants) && l.kind !== 'visible') {
    const keys = l.layers.map((at) => keyOf([].concat(at)));
    const wsAt = keys.map((_, j) => (l.layerVariants ? l.layerVariants[j] : l.variants).map((n) => valuesIn(figmaProps, n)));
    trees.forEach((t, i) => {
      for (const e of t.list) {
        let j = keys.indexOf(keyOf(e.segs)); if (j < 0) j = keys.indexOf(plain(e.segs));
        if (j < 0) continue;
        const holds = wsAt[j].some((w) => Object.entries(w).every(([k, v]) => t.when[k] === v));
        const a = flat[i].anatomy[idOf(e.segs)];
        if (!a) continue;
        if (l.kind === 'mainComponent' && holds && a.kind === 'instance') a.swappedBy = propId(figmaProps, p);
        if (l.kind === 'characters' && !holds && a.content === `{${propId(figmaProps, p)}}` && typeof e.node.text === 'string') a.content = e.node.text;
        // (and where it holds, its layer is its own: one layer two properties drive in turn, a field's placeholder while
        // empty and its value once filled, names in each variant the one that drives it there)
        if (l.kind === 'characters' && holds && e.node.type === 'TEXT' && a.kind === 'text') a.content = `{${propId(figmaProps, p)}}`;
      }
    });
  }
  // the one spelling first, so an instance and its component are compared alike
  for (const f of flat) normalForm(f.anatomy);
  // the layers a boolean shows in each variant: those a tree flipped from it adds or takes away (and what they hold);
  // code draws one only while its boolean is on. Per variant: a layer a boolean shows in one may be a plain layer of another
  const shownBy = new Map(), byBoolean = (i) => shownBy.get(i) || new Set();
  trees.forEach((t, i) => { if (t.from == null || t.from < 0) return; const a = flat[i].anatomy, b = flat[t.from].anatomy, s = shownBy.get(t.from) || new Set(); for (const k of Object.keys(a)) if (!b[k]) s.add(k); for (const k of Object.keys(b)) if (!a[k]) s.add(k); shownBy.set(t.from, s); });
  // an empty auto layout's kept size stands only where no variant draws anything in it but layers a boolean shows: a
  // layer a boolean shows elsewhere is hidden here, and Figma keeps a frame whose layers are all hidden at the size it
  // has (figma-fact:hidden-children-keep-size), as code keeps it while the boolean is off; one any other layer fills is not
  // empty in code (a variant and its booleans' trees, each flipped from it: another variant filling a part of the same
  // name says nothing of this one's, a dialog's immersive content beside its default's empty one)
  const base = (i) => (trees[i].from != null && trees[i].from >= 0 ? trees[i].from : i);
  const filled = new Map();
  flat.forEach((f, i) => { const s = filled.get(base(i)) || new Set(); for (const [k, x] of Object.entries(f.anatomy)) if (x && x.parent && !byBoolean(base(i)).has(k)) s.add(x.parent); filled.set(base(i), s); });
  // (kept, the sizes say they hold only while the part is empty, `whileEmpty`: Figma's empty frame keeps the size it (figma-fact:empty-hug-keeps-size)
  // last had, and the same frame filled hugs what it holds, which a minimum would not: a dialog's content 172 empty, 146
  // filled on a screen)
  // (nor where this variant places it inside an instance, whose component's own layers code draws there, hidden ones
  // among them; a variant that detaches it keeps its size, the library's own; and a frame no slot holds, where any variant fills it: code draws every variant's layers in it, hidden
  // where another shows them, so it is never empty there. A caller fills a slot, so a slot's stands)
  const within = (a, k) => { for (let p = a[k] && a[k].parent; p; p = a[p] && a[p].parent) if (a[p] && a[p].kind === 'instance') return true; return false; };
  const placed = new Set(flat.flatMap((f) => Object.keys(f.anatomy).filter((k) => within(f.anatomy, k))));
  const anywhere = new Set(flat.flatMap((f, i) => Object.entries(f.anatomy).filter(([k]) => !byBoolean(base(i)).has(k)).map(([, x]) => x && x.parent).filter(Boolean)));
  const slotty = (a, x) => x.kind === 'slot' || (a[x.parent] || {}).kind === 'slot';
  // a hugging auto layout's drawn size (hugKept) stands as the size it keeps while empty where every layer it holds, in
  // its variant and the booleans' trees flipped from it, is one a boolean shows (a layer a flip adds or takes away): all
  // of them off, it holds nothing, and Figma keeps it at that size (figma-fact:hidden-children-keep-size: a frame whose
  // children are all hidden does not collapse); code draws a boolean's layer only while it is on, so the box is empty there and the size holds under
  // whileEmpty. Not inside an instance (placed, above); anywhere else the drawn size goes
  flat.forEach((f, i) => { for (const [k, x] of Object.entries(f.anatomy)) if (x && x.hugKept) {
    const held = [...heldIn(flat, trees, base(i), k)];
    if (held.length && held.every((c) => byBoolean(base(i)).has(c)) && !placed.has(k)) { Object.assign(x, x.hugKept); x.whileEmpty = Object.keys(x.hugKept); }
    delete x.hugKept;
  } });
  flat.forEach((f, i) => { for (const [k, x] of Object.entries(f.anatomy)) if (x && x.emptyKept) {
    const fills = filled.get(base(i)).has(k), inside = within(f.anatomy, k);
    if (fills || inside || (!slotty(f.anatomy, x) && anywhere.has(k))) {
      // a frame empty here that a layer fills in another variant keeps this size here all the same, as Figma keeps a hug
      // frame's size once its layers are all hidden (figma-fact:hidden-children-keep-size): said as hugHeld at this
      // combination, never as a minimum that would hold where the frame is filled (a status frame 40 by 16 in 10 of
      // padding holding two hidden instances); not inside an instance, whose frame is its component's
      if (!fills && !inside) {
        const ax = { minWidth: 'width', minHeight: 'height' }, held = HELD.get(f) || new Map();
        for (const m of x.emptyKept) x[ax[m]] = x[m];
        held.set(k, x.emptyKept.map((m) => ax[m])); HELD.set(f, held);
      }
      for (const m of x.emptyKept) delete x[m];
    } else x.whileEmpty = x.emptyKept;
    delete x.emptyKept;
  } });
  // an instance that clears its component's colour style or stroke says so (cleared), before its own styling is held to
  // its component's
  if (mains) for (const f of flat) cleared(f.anatomy, mains);
  // (`found`: a Map, by each variant's `when`, of the instances it hides a layer in)
  // an instance kept whole in one variant for a layer it hides there is kept whole in every variant that opens it: cut
  // elsewhere to its overrides, a layer it shows as its component's would read as one it hides (the contract keeps no
  // word for which), so the round trip held a layer code draws there as extra (a group whose first item's box is hidden
  // in one layout and shown in another state). Found under the regime used: an outer instance kept whole keeps what an
  // inner one holds, which may show it hiding a layer, so the set is grown until it holds. A variant that does not open
  // it lists nothing inside it, as before
  if (mains) {
    const whole = new Set();
    for (let grew = true; grew;) {
      grew = false;
      for (const f of flat) { const here = new Set(); ownInsides(JSON.parse(JSON.stringify(f.anatomy)), mains, { whole, found: here, ids: WALKED_AT.get(f.anatomy), stretched: true }); for (const h of here) if (!whole.has(h)) { whole.add(h); grew = true; } }
    }
    // (and an instance walked with no layer showing, `emptied`: its every layer hidden there, which no layer of the
    // contract can say, so the instance does, `hidesAll`, and `found`; never a reason to keep it whole elsewhere, which
    // would list its layers there)
    // (the walk opens an instance only where something in it is overridden, and then records an empty list where
    // nothing in it shows; one it did not open has no list: design-system-snapshot code.js)
    // (a layer stretched to its parent cut as its component's own, ownInsides' stretchedAs, only where no variant keeps
    // it as differing: one variant cutting a layer that another keeps makes the variants' delta remove it, or leave it
    // out of an add, where it is drawn (a tab's indicator cut in one layout, set in the others))
    // (an empty list alone is no hide: an older walk, or a read that failed, records one too; only where the walk
    // recorded a visibility override in it)
    const emptiedOf = (i) => new Set(trees[i].list.filter(({ node }) => node && node.type === 'INSTANCE' && Array.isArray(node.children) && !node.children.length && (node.overrides || []).some((o) => String(o).split(',').includes('visible'))).map(({ segs }) => idOf(segs)));
    const stretchedKept = new Set();
    for (const [i, f] of flat.entries()) {
      const a = JSON.parse(JSON.stringify(f.anatomy)), hits = new Set();
      ownInsides(a, mains, { whole, emptied: emptiedOf(i), ids: WALKED_AT.get(f.anatomy), stretchedHits: hits, stretched: true });
      for (const k of Object.keys(a)) if (!hits.has(k) && f.anatomy[k] && !Object.keys(a).some((o) => o.startsWith(k + '/') && hits.has(o))) stretchedKept.add(k);
    }
    for (const [i, f] of flat.entries()) {
      const emptied = emptiedOf(i);
      const here = new Set(), fo = new Set(), cuts = new Set(), parts = ownCut ? new Map() : null; ownInsides(f.anatomy, mains, { whole, found: here, folded: fo, emptied, cuts, cutParts: parts, stretchedKept, stretched: true }); if (found) found.set(JSON.stringify(f.when), [...here]); if (fo.size) FOLDED.set(f, fo);
      // (`ownCut`: by the same `when`, each layer cut as its component's own, as the design states it: what a drawing
      // draws where that component cannot be placed and a box stands in for it, so a part the design draws is drawn)
      if (ownCut && parts.size) ownCut.set(JSON.stringify(f.when), Object.fromEntries(parts));
      // (`cut`: by the same `when`, the instances under one `found` kept whole there that their own turn cut to their
      // overrides: a layer of one the contract does not list is its component's own, showing, though the outer one lists
      // in full. derive's word, as only its own `mains` says which it cut: a drawing resolving more never guesses. Under
      // one found there only, as a drawing holds a level to its list there alone)
      if (cut) { const under = (k) => { for (let x = (f.anatomy[k] || {}).parent; x; x = (f.anatomy[x] || {}).parent) if (here.has(x)) return true; return false; };
        cut.set(JSON.stringify(f.when), [...cuts].filter((k) => f.anatomy[k] && under(k)).sort()); }
    }
  }
  return flat;
}

/* An instance's insides are its component's. The walk opens an instance wherever anything in it is overridden and
   then records all of it, its component's own layers with the override; so a contract held another component's
   layers, or not, by whether someone overrode something. With `mains` (a component's name → its contract), each
   opened instance is held to its own component, expanded at the instance's props: a layer inside it that is
   exactly the component's is the component's and left out; one that differs is an override and kept, with the
   layers above it. Only the component's own reading decides: where it has no contract, or no such layer, the layer
   is kept. (A contract annotation of the component's own props, swappedBy, says nothing of how a layer looks.) */
// (nor does an instance's key, a look a reading from code never has: two keys that differ are held apart in own())
const IGNORED = new Set(['parent', 'order', 'name', 'swappedBy', 'key']);
// (every object's keys in order, a stroke's among them: a reading writes a dashed line's fields in another order than
// strokeForm leaves its component's, so a definition tooltip's underline, drawn as its component's, read as an override)
const look = (e) => sorted(Object.fromEntries(Object.entries(e).filter(([k]) => !IGNORED.has(k))));
/* An instance's own styling is its component's root's too: a field the instance states (its layout, corners, fill,
   stroke, effect, opacity, clipping, blend, smoothing, min and max sizes) that equals its component's root at the instance's
   props is the component's, and left out, so code and a drawing leave it to the component and no sheet writes it
   twice. Its size is the placement's (fill, hug, a fixed width), kept. */
const OWN = ['layout', 'padding', 'radius', 'background', 'fillStyle', 'border', 'shadow', 'opacity', 'overflow', 'blend', 'smoothing', 'targetAspectRatio', 'layoutGrids', 'overflowDirection', 'reactions', 'hiddenFills', 'annotations', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'modes', 'modeIn'];
/* The contract's one spelling of what two readings may say two ways, for every reader (derive, from-code): a stroke
   of one weight on all four sides is that weight (no sides). (An instance's prop at its component's default stays
   stated: to-figma picks the variant by it, and a nested instance's default is its holder's, not its component's; the
   comparison takes it as unstated, roundTrip's atDefault.) */
/* One effect layer as the snapshot records it (the plugin's effectLayer), in the contract's words: each field a variable
   binds (`bound`, by the field's own name: a shadow's colour, offsets, blur and spread, a blur's radius) is that
   variable's name, as any bound number is; the others their values. One whose variable Figma did not answer for is
   walked by its id, no name: the value it draws is kept, and the id is a gap (unnamedBound). */
const unnamed = (v) => v.collection == null && isUnnamed(v.name);
const unnamedBound = (layers) => (layers || []).flatMap((l) => Object.entries(l.bound || {}).filter(([, v]) => unnamed(v)).map(([f, v]) => `${f} (${v.name})`));
function effectOf(l) {
  const { bound, ...rest } = l;
  for (const [f, v] of Object.entries(bound || {})) if (!unnamed(v)) rest[f] = v.name;
  return rest;
}
/* Whether a part's corners draw nothing: a box of no size (0 by 0) with no stroke and no shadow, whose radius, any
   token or none, is drawn alike by Figma and CSS (nothing at all). Tested by test-contract.mjs. */
const cornerless = (e) => !!e && e.width === 0 && e.height === 0 && !e.border && !e.shadow;
function normalForm(anatomy, sized = new Set()) {
  for (const [id, e] of Object.entries(anatomy)) {
    const b = e && e.border;
    // a stroke with a weight and no paint draws nothing: no stroke at all, as code and the drawing read it
    if (b && typeof b === 'object' && b.color == null) { const { border: _, ...rest } = e; anatomy[id] = rest; continue; }
    if (!b || (!Array.isArray(b.width) && !b.sides)) continue;
    const sides = b.sides ? ['top', 'end', 'bottom', 'start'].map((k) => b.sides[k]) : null;
    const w = Array.isArray(b.width) ? b.width : b.width !== undefined ? [b.width, b.width, b.width, b.width] : sides;
    const even = w && w.every((v) => j(v) === j(w[0])) && w[0] !== 0 && w[0] != null && (!sides || (sides.every((v) => v === sides[0]) && sides[0] !== 0));
    if (even) { const { sides: _, ...rest } = b; anatomy[id] = { ...e, border: { ...rest, width: w[0] } }; }
    // and a weight per side that only repeats the sides, plain numbers (code's [0, 0, 1, 0] beside a bottom of 1): the
    // sides alone, as Figma says a stroke whose weight no variable binds
    else if (sides && Array.isArray(b.width) && b.width.every((v, i) => typeof v === 'number' && v === (sides[i] || 0))) { const { width: _, ...rest } = b; anatomy[id] = { ...e, border: rest }; }
  }
  // (a radius on a part whose corners draw nothing says nothing: dropped, as code and the drawing alike leave it unread;
  // after the strokes, so one with no paint is gone first; never on a part a variant sizes, strokes or shadows, `sized`)
  for (const [id, e] of Object.entries(anatomy)) if (!sized.has(id) && cornerless(e) && e.radius !== undefined) { const { radius: _, ...rest } = e; anatomy[id] = rest; }
  return anatomy;
}

// a value as JSON with every object's keys in order: two readings write a layout's fields in different orders
const sorted = (v) => JSON.stringify(v, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w));
// the names the token build writes per collection, as a test (names.mjs perCollection over options.prefixedTokens,
// prefixedIn): set for one derive, which is synchronous, so one library's never reaches another's; null where no build is
// known, every name then one token
let WRITTEN = null;
// (fn run under a build's names, `prefixed`: derive's and selfCheck's, each a whole synchronous run)
const underBuild = (prefixed, fn) => { const was = WRITTEN; WRITTEN = writtenOf(prefixed); try { return fn(); } finally { WRITTEN = was; } };
const writtenOf = (prefixed) => { if (!prefixed || !prefixed.length) return null; const { perCollection } = require('../tokens/names.mjs'), kept = new Set(prefixed); return (n) => perCollection(n, kept); };
// the names a field's value says: a string, or every string inside an object (a border's colour)
const words = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(words) : []);
// a field given back from a component's root, with the collection each of its names was bound from there (ownStyling
// drops a field and its collections together; what gives the field back gives both)
const giveBack = (e, f, R) => {
  e[f] = R[f];
  for (const w of words(R[f])) if (R.collections && R.collections[w] !== undefined) e.collections = { ...(e.collections || {}), [w]: R.collections[w] };
};
// one rule for every reading of a contract: derive's (Figma), from-code's (code)
// (a library's mains carry its build, `mains.written` (byComponentName's `written`), so every helper handed them, a
// reading's placedAs and wholeIn as much as derive's, holds an instance to one rule; else the derive under way's)
const writtenBy = (mains) => (mains && mains.written) || WRITTEN;
/* Whether an instance's value is its component's but for where it leads (a reaction's destination, a pattern's source),
   each held to its own root: the walk names a layer from the outermost component, so the instance itself is its component
   there, and a layer inside it has no name (a gap says so): unread, never an override. */
const pathOfPart = (anatomy, id) => {
  const under = (p) => Object.keys(anatomy).filter((k) => k !== 'root' && anatomy[k].parent === p).map((k) => ({ k, name: anatomy[k].name ?? partName(k), children: under(k) }));
  let at = null;
  layerPaths({ children: under('root') }, (n, p) => { if (n.k === id) at = p; });
  return at;
};
const LEADS = new Set(['destination', 'source']);
/* Whether a set's variant, by its name, is the one an instance is placed at (`with`): the same value on every axis the
   name says, each read as propsAt reads an instance's own; an axis the contract holds no prop for, by the instance's word. */
function placedAt(m, withProps, variant) {
  const low = (x) => String(x).trim().toLowerCase(), figma = Object.entries(m.props || {}).map(([k, q]) => q.figma || k), w = withProps || {};
  const named = valuesIn(Object.fromEntries(figma.map((f) => [f, true])), variant), said = Object.entries(w);
  return Object.entries(named).every(([axis, v]) => figma.some((f) => low(f) === low(axis)) || said.some(([k, x]) => low(k) === low(axis) && low(x) === low(v)))
    && sorted(propsAt(m, { ...w, ...named })) === sorted(propsAt(m, w));
}
function ledAlike(a, b, anatomy, id, m) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return a === b;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => {
    if (!LEADS.has(k) || !b[k]) return ledAlike(a[k], b[k], anatomy, id, m);
    if (a[k] === undefined || sorted(a[k]) === sorted(b[k])) return true;
    return !!a[k] && a[k].layer !== undefined && b[k].component !== undefined && b[k].component === anatomy[id].key && a[k].layer === pathOfPart(anatomy, id)
      && (b[k].variant === undefined || placedAt(m, anatomy[id].with, b[k].variant));
  });
}
const ledAs = (e, x, anatomy, id, m) => { const same = ['background', 'border', 'reactions', 'hiddenFills'].filter((f) => e[f] && x[f] && typeof x[f] === 'object' && ledAlike(e[f], x[f], anatomy, id, m)); return same.length ? { ...e, ...Object.fromEntries(same.map((f) => [f, x[f]])) } : e; };
function ownStyling(anatomy, mains, written = writtenBy(mains)) {
  for (const [id, e] of Object.entries(anatomy)) {
    const m = e && e.kind === 'instance' && e.component && mains(e.component, e.key);
    if (!m) continue;
    const root = atProps(m, e.with).root, led = root && ledAs(e, root, anatomy, id, m);
    // (a layout with no padding and one of four zeros are one layout: a reading from code says no padding it finds none of)
    const one = (f, v) => (f === 'layout' && v && typeof v === 'object' && !v.padding ? { ...v, padding: { top: 0, end: 0, bottom: 0, start: 0 } } : v);
    // (a stroke stays said beside a shadow cleared: to-code writes both in one box-shadow, so `none` alone would drop it)
    // (a value bound to a name the two hold from different collections (snapshot 0.96.0 `collections`) is another
    // variable of that name, the instance's own override, where the token build writes the name per collection
    // (`written`), so code carries it: a fill rebound to another collection's surface stays said. A name held at one value
    // everywhere is one token, code's alike either way, and the rule is the name's. `collections` is per layer, not per
    // field: a layer that binds the name from several (a list) cannot say which field took which, so the name's rule too)
    const sameHolding = (f) => words(e[f]).every((t) => { const a = (e.collections || {})[t], b = (root.collections || {})[t]; return a === undefined || b === undefined || Array.isArray(a) || Array.isArray(b) || !(written && written(t)) || a === b; });
    const gone = [];
    if (root) for (const f of OWN) if (e[f] !== undefined && !(f === 'border' && e.shadow === CLEARED) && sorted(one(f, led[f])) === sorted(one(f, root[f])) && sameHolding(f)) { gone.push(...words(e[f])); delete e[f]; }
    // (and the collection a dropped field's name was bound from, where nothing the instance still says names it; the map is
    // made anew, never edited: placedAs's part shares it with the contract it was read from, and a drawing that took the
    // name off that contract moved every reading's key of the library (report c3b2290a))
    if (gone.length && e.collections && typeof e.collections === 'object') {
      const still = new Set(Object.entries(e).filter(([k]) => k !== 'collections').flatMap(([, v]) => words(v)));
      const kept = Object.entries(e.collections).filter(([t]) => still.has(t) || !gone.includes(t));
      if (kept.length) e.collections = Object.fromEntries(kept); else delete e.collections;
    }
    // (a size kept only while empty goes with the size: one the instance no longer states is its component's)
    if (Array.isArray(e.whileEmpty)) { const kept = e.whileEmpty.filter((f) => e[f] !== undefined); if (kept.length) e.whileEmpty = kept; else delete e.whileEmpty; }
  }
  return anatomy;
}
/* An instance that draws no colour style, or no stroke, where its component's root has one at the instance's props has
   cleared it (Figma's override: an instance's own fills or strokes replace its component's, the style with them; a
   stroke's paint hidden draws none). Unsaid, it would be its component's, so it is said `none` (CLEARED, rules.mjs);
   corners squared off where its component's root rounds them are said 0.
   Only a reading from Figma says it: the walk records an instance's own style and stroke wherever it has them. */
function cleared(anatomy, mains, walk = walkOf(anatomy)) {
  for (const [id, e] of Object.entries(anatomy)) {
    const m = e && e.kind === 'instance' && e.component && mains(e.component, e.key);
    const root = m && atProps(m, e.with).root;
    if (!root) continue;
    if (typeof root.fillStyle === 'string' && root.fillStyle !== CLEARED && e.fillStyle === undefined) e.fillStyle = CLEARED;
    if (root.border && typeof root.border === 'object' && root.border.color != null && e.border === undefined) e.border = CLEARED;
    if (paintOf(root.background) && e.background === undefined) e.background = CLEARED;
    // (and corners: the walk records a radius wherever it is not 0, so none where its root has one is 0, squared off)
    if (cornered(root.radius) && says(walk, id, e, root, 'radius')) e.radius = 0;
    // (not smoothing: an instance resized so its corners have less room than its component's draws less, which code,
    // drawing the component's sheet, does not follow; a stated limit, figma-fact:smoothing-capped-by-side)
    // (and a shadow: the walk records an instance's effect wherever it has one, so none where its root has one cleared it)
    if (((typeof root.shadow === 'string' && root.shadow !== CLEARED) || (root.shadow && Array.isArray(root.shadow.layers))) && e.shadow === undefined) e.shadow = CLEARED;
    // (and clipping: the walk records a clip wherever a frame has one, so none where its root clips stopped it, said
    // `visible` (UNCLIPPED, rules.mjs): unsaid, it would be its component's clip)
    if (root.overflow === 'hidden' && says(walk, id, e, root, 'overflow')) e.overflow = UNCLIPPED;
    // (and a blend: the walk records one wherever a layer's mode is not pass-through, so none where its root
    // has one set it back, said `none`: unsaid, it would be its component's blend, and `normal` is Figma's NORMAL alone)
    if (blends(root.blend) && says(walk, id, e, root, 'blend')) e.blend = CLEARED;
    // (and an opacity: the walk records one wherever it is not 1, so none where its root is below 1 set it back to 1,
    // said: unsaid, it would be its component's)
    if (dims(root.opacity) && says(walk, id, e, root, 'opacity')) e.opacity = 1;
    sayUnset(e, root, walk, id);
    // (and a variable mode (figma-fact:cleared-mode-leaves-nothing): the walk records an instance's modes wherever it has them, its component's root's too, so a
    // collection its root sets that it sets none of was cleared, said none per collection: unsaid, a drawing keeps the
    // root's explicit mode there, a tag's close button inheriting its tag's)
    const gone = modesCleared(e, root, walk, id);
    if (gone.length) e.modes = { ...(e.modes && typeof e.modes === 'object' ? e.modes : {}), ...Object.fromEntries(gone.map((c) => [c, CLEARED])) };
  }
  return anatomy;
}
// an opacity that dims a part: any said but 1 (a bound token's value is not known here, and drawn unbound is not 1)
const dims = (o) => (typeof o === 'number' && o !== 1) || typeof o === 'string';
// a blend mode a part states, Figma's NORMAL included (it isolates; `none`, CLEARED, is one set back to pass-through)
const blends = (v) => v != null && v !== CLEARED;
// a radius that rounds a corner (0, or four zeros, rounds none)
const cornered = (v) => v != null && v !== 0 && !(Array.isArray(v) && v.every((x) => x === 0));
// a paint a part draws (a cleared one, none, draws nothing)
const sayUnset = (e, x, walk, id) => { for (const f of DATED) if (x[f] !== undefined && x[f] !== CLEARED && says(walk, id, e, x, f)) e[f] = CLEARED; };
/* Whether a field a placed layer does not state is a statement, the instance's own clearing: the one place an absence is
   judged. It is one only where the walk that took the layer records the field (FACTS dates each key by release) and Figma
   gave it (the layer's `unread` names what it refused); else it is unread, a gap already said, never `none`. `walk`:
   { release, refused(id) }, the layer's own walk. An absent blend over a component's NORMAL waits for the release that
   writes NORMAL; over any other blend it says that blend is gone, whichever walk took it. */
const WALK_KEY = { radius: ['cornerRadius'], overflow: ['clipsContent'] };
const says = (walk, id, e, x, f) => {
  if (e[f] !== undefined) return false;
  const keys = f === 'blend' ? ['blendMode', ...(x.blend === 'normal' ? ['blendMode NORMAL'] : [])] : WALK_KEY[f] || [f], refused = walk.refused(id) || {};
  return keys.every((k) => !(k in refused) && records(walk.release, k));
};
const walkOf = (anatomy, ids = WALKED_AT.get(anatomy)) => ({ release: SAID ? SAID.release : undefined, refused: (id) => ((ids && ids.get(id)) || {}).unread });
// a contract's own walk, for its parts read into another's (what Figma refused, by the gaps it says)
const walkOfContract = (m) => ({ release: RELEASE_OF.get(m), refused: (id) => Object.fromEntries(((m.unstated || {}).gaps || []).filter((g) => g.kind === 'figma-refused' && g.at.startsWith(`${id}.`)).map((g) => [g.at.slice(id.length + 1), g.why])) });
const paintOf = (v) => v != null && v !== CLEARED && !(Array.isArray(v) && !v.length);
/* The one colour a placed component draws its glyph in at the instance's props: the background of its root's graphic
   children, where they hold one colour (an icon's vector, a slot placeholder's fill), else null. to-code writes it on
   the instance (its color), so a reading that finds it there reads the component's own colour, no override (from-code). */
const glyphsOf = (m, withProps) => Object.values(atProps(m, withProps)).filter((x) => x.parent === 'root' && x.kind === 'graphic' && typeof x.background === 'string');
function glyphColour(m, withProps) {
  const glyphs = [...new Set(glyphsOf(m, withProps).map((x) => x.background))];
  return glyphs.length === 1 ? glyphs[0] : null;
}
/* Each instance a stored spec's trees hold with the colour its main draws its glyph in (the walk's `glyph`, beside it
   `glyphCollection`, snapshot 0.134.0, and `glyphAtDefault`, 0.136.0): { component, key, with, glyph, collection, atDefault },
   one per distinct record, in a fixed
   order. derive's `glyphs`. */
function placedGlyphs(stored, known = []) {
  const out = new Map();
  const visit = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'INSTANCE' && n.instanceOf && typeof n.glyph === 'string') {
      const g = { component: nameOf(n.instanceOf, known), ...(n.instanceOfKey && { key: n.instanceOfKey }), ...(Object.keys(saidOnce(n, n.props) || {}).length && { with: saidOnce(n, n.props) }), glyph: n.glyph, ...(n.glyphCollection && { collection: n.glyphCollection }), ...(n.glyphAtDefault === true && { atDefault: true }) };
      out.set(JSON.stringify(g), g);
    }
    for (const c of n.children || []) visit(c);
  };
  const trees = (x) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : []);
  for (const t of [stored && stored.default, ...trees(stored && stored.variants)]) visit(t);
  return [...out.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, g]) => g);
}
/* The colour a placed component draws its glyph in at its props, as { token, cols }: its main's own (glyphColour), else,
   for one the library holds no contract for, the colour the contracts placing it record (mains.glyphOf, layers.mjs
   placedGlyphIn); null for none known. What to-code writes on the instance and from-code takes for no override. */
function ownGlyphOf(mains, component, key = null, withProps = undefined) {
  if (!mains || !component) return null;
  const m = mains(component, key);
  if (m) { const token = glyphColour(m, withProps); return token ? { token, cols: glyphCollections(m, withProps) } : null; }
  return typeof mains.glyphOf === 'function' ? mains.glyphOf(component, key, withProps) : null;
}
/* The collection the component's glyphs record that colour from (snapshot 0.96.0, a layer's `collections`), as a layer's
   record: { <name>: collection }, two as a sorted list, null where none records one (to-code names the token by it). */
function glyphCollections(m, withProps) {
  const name = glyphColour(m, withProps);
  const cols = name ? [...new Set(glyphsOf(m, withProps).map((x) => (x.collections || {})[name]).filter(Boolean))].sort() : [];
  return cols.length ? { [name]: cols.length === 1 ? cols[0] : cols } : null;
}
/* A placed component as one of its instances draws it: at the instance's props, each swap it states applied (the
   target's own drawing where the library holds it), its own nested instances' styling left to theirs, and each part
   keyed as the instance names its layer (asPlaced). `swapped`: the swapped parts whose drawing is not the library's;
   `back`: each key to the component's own. */
/* The styling fields the walk lists as overridden somewhere in a walked instance at part `k` of contract `m`, at props
   `at` (the snapshot's `overrides`: per overridden layer inside the instance, its overridden Figma fields, without the
   layer's id), each as the contract field (or a border's sub-field) it would set. Figma carries an instance's own
   override across a swap (figma-fact:swap-carries-stroke-override), but the walk cannot say which listed layer is the
   instance's own: it records no id, skips hidden layers (kidsOf, isShown) and stops at its depth, so a layer it does not
   record under the part may hold any of them. None is carried; each is named a gap where a swap drops it (placedAs). */
const each = (names, ...fields) => Object.fromEntries(names.split(' ').map((n) => [n, fields]));
const FIELD_OF = {
  ...each('clipsContent', 'overflow'), ...each('fills backgrounds backgroundStyleId', 'background', 'hiddenFills'), ...each('fillStyleId', 'fillStyle'),
  ...each('strokes strokeStyleId', 'border.color'), ...each('strokeWeight strokeTopWeight stokeTopWeight strokeRightWeight strokeBottomWeight strokeLeftWeight', 'border.width'),
  ...each('strokeAlign', 'border.align'), ...each('dashPattern', 'border.dash'), ...each('strokeCap', 'border.cap'), ...each('strokeJoin', 'border.join'), ...each('strokeMiterLimit', 'border.strokeMiterLimit'), ...each('variableWidthStrokeProperties', 'border.variableWidthStrokeProperties'),
  ...each('targetAspectRatio', 'targetAspectRatio'), ...each('layoutGrids gridStyleId', 'layoutGrids'), ...each('overflowDirection', 'overflowDirection'), ...each('reactions', 'reactions'),
  ...each('effects effectStyleId', 'shadow'), ...each('opacity', 'opacity'), ...each('blendMode', 'blend'), ...each('explicitVariableModes', 'modes'),
  // which of Figma's changed fields (https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts) one contract field holds: a corner's radii, the paddings, the layout's own
  ...each('cornerRadius topLeftRadius topRightRadius bottomLeftRadius bottomRightRadius', 'radius'), ...each('cornerSmoothing', 'smoothing'),
  // the four paddings and the four bounds, as https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts names them
  ...each('paddingLeft paddingTop paddingRight paddingBottom', 'layout.padding', 'padding'), ...each('minWidth', 'minWidth'), ...each('maxWidth', 'maxWidth'), ...each('minHeight', 'minHeight'), ...each('maxHeight', 'maxHeight'),
  // the layout's own fields, under the names https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts gives them
  ...each('layoutMode layoutWrap itemSpacing counterAxisSpacing primaryAxisAlignItems counterAxisAlignItems counterAxisAlignContent itemReverseZIndex gridAutoTracks gridItemsPositioning', 'layout'),
};
// the fields the part keeps as its component places it, across a swap too (M[sid], placedAs), so none is dropped: its box
// and its place in the row
// (its first line), and those no box's styling is: names and what an editor sees, what a text says and how (the
// swapped-in component's own text), what a shape is, its behaviour, and `boundVariables`, which Figma lists beside each field it binds
// (a choice of ours among the names of NodeChangeProperty in https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts, each
// release's held whole by test-contract.mjs; `lockMode`, `boundVariables` and `textDecorationSkipInk` are listed by real files and not by that type)
const NO_FIELD = new Set(`width height x y relativeTransform rotation constraints constrainProportions layoutAlign layoutGrow layoutPositioning primaryAxisSizingMode counterAxisSizingMode
  name parent pluginData locked lockMode visible expanded autoRename type description guides exportSettings boundVariables componentProperties componentPropertyDefinitions componentPropertyReferences
  characters text openTypeFeatures styledTextSegments fontName fontSize lineHeight leadingTrim paragraphIndent paragraphSpacing textWrapStyle listSpacing hangingPunctuation hangingList letterSpacing textAlignHorizontal textAlignVertical textCase textDecoration textDecorationSkipInk textAutoResize textTruncation maxLines textStyleId hyperlink
  vectorNetwork arcData innerRadius pointCount booleanOperation handleMirroring isMask maskType shapeType
  overlayPositionType overlayBackgroundInteraction overlayBackground flowStartingPoints prototypeStartNode prototypeBackgrounds animationStyles animations manualKeyframeTracks
  connectorStart connectorEnd connectorLineType connectorStartStrokeCap connectorEndStrokeCap codeLanguage code widgetSyncedState mediaData embedData linkUnfurlData authorVisible authorName textBackground`.split(/\s+/));
/* The contract fields a list of overridden Figma fields sets. One neither table knows (Figma adds them) is said by its
   own name, never passed over (§D 15); the plugin typings' NodeChangeProperty is held to both (test-contract.mjs). */
const fieldsOf = (figma) => (Object.hasOwn(FIELD_OF, figma) ? FIELD_OF[figma] : NO_FIELD.has(figma) ? [] : [figma]);
function overriddenAt(m, at, k) {
  const out = new Set();
  for (const r of OVERRIDDEN.get(m) || []) if (Object.entries(r.when).every(([p, v]) => at[p] === v)) for (const o of r.by.get(k) || []) for (const f of String(o).split(',')) for (const y of fieldsOf(f)) out.add(y);
  return [...out].sort();
}
/* Each layer of a placed instance to the id the walk recorded its counterpart in the instance's own main at, by place: an
   instance changes neither the order nor the number of its main's layers (figma-fact:no-nested-position-override), and the
   walk records each layer's place among all its parent's, hidden ones counted (`index`). The one rule the contract
   (drawnByPlace) and the oracle (REST's tree) pair by. `trees`: the walks of that one main, a boolean's flip among them.
   `mainOf`: the main's id an instance names; `seats`: the place in the main of each child listed, null where not said.
   Inside a nested instance of the component the main holds there, by the rest of the id, which an import keeps
   (figma-fact:library-ids-carry-across-files). What the instance can fill or swap (a slot, a nested instance of another
   component) is not followed; `swapped` false leaves such an instance itself unpaired too (the contract's: paired, the
   swap would be cut as the main's own, and which component is drawn there go unsaid). */
function layersByPlace(inst, trees, { mainOf = (n) => n.componentId, seats = (n) => n.children.map((_, i) => i), swapped = true } = {}) {
  const out = new Map();
  const go = (n, recs) => { const at = (n.children || []).length ? seats(n, recs) : null; if (at) n.children.forEach((c, i) => pair(c, recs.flatMap((r) => (r.children || []).filter((k) => k.index === at[i] && typeof k.id === 'string')))); };
  const pair = (c, at) => {
    if (new Set(at.map((k) => k.id)).size !== 1) return;
    const other = c.type === 'INSTANCE' && at.some((k) => k.instanceOfId !== mainOf(c));
    if (other && !swapped) return;
    out.set(c.id, at[0].id);
    if (c.type === 'SLOT' || other) return;
    if (c.type !== 'INSTANCE') return go(c, at);
    const rests = new Map(), read = (k, own) => { for (const x of k.children || []) { if (typeof x.id === 'string' && x.id.startsWith(own)) rests.set(x.id.slice(own.length), x.id); read(x, own); } };
    for (const k of at) read(k, `I${k.id.replace(/^I/, '')};`);
    const tie = (x) => { for (const y of x.children || []) { const id = typeof y.id === 'string' && rests.get(y.id.slice(c.id.length + 1)); if (id) out.set(y.id, id); tie(y); } };
    tie(c);
  };
  go(inst, trees);
  return out;
}
/* The same for an instance as the walk records it: it lists the layers drawn, in order, and no place. So the nth is the
   nth the main draws at the instance's props (`draws`), only where the instance overrides no layer's visibility and lists
   as many; anything else is not said, and stays unpaired. The trees are the ones at those props in the main it names by id. */
function drawnByPlace(node, m, at, draws) {
  if (!node.instanceOfId || !m.figma || m.figma.id !== node.instanceOfId || (node.overrides || []).some((o) => String(o).split(',').includes('visible'))) return null;
  const trees = (OVERRIDDEN.get(m) || []).filter((r) => r.tree && Object.entries(r.when).every(([p, v]) => at[p] === v)).map((r) => r.tree);
  const shown = (k) => draws(k) || (k.children || []).some(shown);
  return layersByPlace(node, trees, { mainOf: (n) => n.instanceOfId, swapped: false, seats: (n, recs) => {
    const own = [...new Set(recs.flatMap((r) => (r.children || []).filter(shown).map((k) => k.index)))].sort((x, y) => x - y);
    return own.length === n.children.length && own.every(Number.isInteger) ? own : null;
  } });
}
const OVER_SWAP = ['fillStyle', 'border', 'background', 'shadow'];
function placedAs(anatomy, id, m, mains) {
const e = anatomy[id];
const drawn = atProps(m, e.with);
let M = { ...drawn };
  // the parts whose styling stays as walked (asWalked, below), by key here: each to the components it was walked as
  const walked = new Map();
  const walkedOf = (c, at = (k) => k) => { const A = RAW.has(c) ? null : c.asWalked || {}; return (k, x) => (A ? (A[k] || []).includes(walkedAs(x)) : true) && walked.set(at(k), true); };
  { const w = walkedOf(m); for (const [k, x] of Object.entries(M)) if (x && x.kind === 'instance') w(k, x); }
  // a swap the instance states (Icon: folder) draws that component where the swap points: compared so, its glyph
  // the swapped icon's own drawing, so only what an instance can override there (its colour) is compared
  // `into`: each swapped part (the component's own key) to the target whose drawing it now holds
  const low = (x) => String(x).toLowerCase(), swapped = [], into = {}, over = {}
  let placedKey = null;
  const figmas = figmaNames(m.props);
  for (const [pk, q] of Object.entries(m.props || {})) {
    if (q.type !== 'instance' || !(q.swaps || []).length) continue;
    const w = Object.entries(e.with || {}).find(([k]) => isProp(k, q.figma || pk, figmas, true));
    if (!w) continue;
    for (const sid of q.swaps) {
      if (!M[sid] || !M[sid].component) continue;
      // (a part two properties swap in turn, each in its own variants (a set's icon per size), is swapped here only by
      // the one its layer names at the instance's props, swappedBy: the other's value is not drawn here)
      if (drawn[sid] && drawn[sid].swappedBy && drawn[sid].swappedBy !== pk) continue;
      // a swap's target as the design states it: the instance placed there where it is the target (its name the value's,
      // or ending in /value, its key the swap's where the instance states one); else the value with the key the instance
      // states beside it (derive's withKeys; Figma's swap property names its key, figma-fact swap-property-names-its-key),
      // named as the main that key resolves to; else the value alone. Never a name built from the main's own icon's
      // folder (2026-12-20: a tile's Page swap built as "Multi-purpose /Page", keyless, named no component: never drawn)
      // (the instance placed there under the key the instance's own layer names it by, as asPlaced keys the placed parts)
      const v = String(w[1]), sk = (e.withKeys || {})[w[0]] || null, pe = anatomy[`${id}/${(placedKey || (placedKey = Object.fromEntries(Object.entries(asPlaced(drawn).back).map(([k, x]) => [x, k]))))[sid] || sid}`] || {}, placed = pe.component;
      const isPlaced = !!placed && (low(placed) === low(v) || low(placed).endsWith(`/${low(v)}`)) && keyMatches(pe.key, sk);
      const { key: _k, ...was } = M[sid], tkey = (isPlaced && pe.key) || sk;
      // the target's own drawing where this library holds it (its insides are what the swap draws); else only its colour
      const T = mains(isPlaced ? placed : v, tkey), target = isPlaced ? placed : (T && tkey && T.component) || v;
      M[sid] = { ...was, component: target, ...(tkey && { key: tkey }) };
      if (T) {
        into[sid] = T;
        // (its styling is no longer as walked: the walk's record there was the swapped-out component's, so a style the
        // target's root has and that record lacks was never cleared; cleared, below, would say it none, and the host
        // then give it back as its own override. 2026-12-20: a popover's slot swapped to a definition item, its root's
        // transparent fill said on every holder, read back as a black slot)
        // (and a style that walk recorded on the part equal to the swapped-out component's own root's at its props is that
        // component's, not an override: carried, the target would state it as its own and its host give it back. Only one
        // differing from that root's is the instance's own, which the swap carries (figma-fact swap-carries-stroke-override),
        // and stays. 2026-12-20 review)
        // (a styling field the walk lists as overridden in the part is not carried either: Figma carries the instance's own
        // override across the swap, but the walk cannot say the field is the part's own rather than a layer's under it it
        // does not record (overriddenAt); named a gap, never a value. 2026-12-20 review: carried on the walk's silence)
        // (unless the instance's own walk recorded the swapped part itself, its target placed there (pe, isPlaced): that
        // record is what Figma draws on the node, read live at walk time (the snapshot opens an instance whose swap property
        // is off its default, 0.142.0), never a model of what the swap carried (plugin-api.d.ts: swapComponent keeps
        // overrides by heuristics). The listed fields are then left to the target's root here, and the host's part states
        // its walked value wherever it differs from that root)
        const listed = walked.has(sid) ? overriddenAt(m, propsAt(m, e.with), sid) : [];
        if (listed.length && isPlaced) { for (const f of new Set(listed.map((y) => y.split('.')[0]))) delete M[sid][f]; }
        else if (listed.length) gap(`${id}/${sid}`, 'swap-override-unattributed', `the walk lists ${listed.join(', ')} overridden in the swapped part, and records no id saying the part's own layer holds them, not one under it it skips (hidden, or past its depth)`);
        const O0 = walked.delete(sid) && was.component && mains(was.component, _k || null), oR = O0 && atProps(O0, was.with).root;
        // (`over`: what the component says over the swapped-out component on that part; read without mains it says no
        // clearing, so a style that component's root has and the part as walked lacks is one, as cleared() says it)
        over[sid] = Object.fromEntries(OVER_SWAP.map((f) => [f, was[f] !== undefined ? was[f] : oR && oR[f] !== undefined ? CLEARED : undefined]).filter(([, v]) => v !== undefined));
        if (oR) {
          for (const f of OWN) if (M[sid][f] !== undefined && sorted(M[sid][f]) === sorted(oR[f])) delete M[sid][f];
          // (with the collection a dropped field's name was bound from, where nothing it still says names it, as ownStyling)
          const C = M[sid].collections, still = new Set(Object.entries(M[sid]).filter(([k]) => k !== 'collections').flatMap(([, x]) => words(x)));
          if (C && typeof C === 'object') { const c = Object.fromEntries(Object.entries(C).filter(([t]) => still.has(t))); if (Object.keys(c).length) M[sid].collections = c; else delete M[sid].collections; }
        }
        const tA = atProps(T, M[sid].with);
        // (a colour the component states on its own icon's layer, where that icon's own component does not draw it
        // (an override, or an icon no stored contract draws), carried to the target's layer of the same path: Figma
        // keeps an override across a swap where the layers' names match, so the swapped icon draws in the placed
        // component's colour, as the held instance's code draws it, not the target's own. 2026-12-18: a list item's
        // trailing icon, the trailing element's own icon colour, stated as the swipe item's override)
        const O = was.component && mains(was.component, _k || null), oA = O ? atProps(O, was.with) : null, kept = {};
        for (const k of Object.keys(M)) {
          const p = k.startsWith(`${sid}/`) && k.slice(sid.length + 1), x = p && M[k];
          if (!x || x.kind !== 'graphic' || x.background === undefined) continue;
          const own = oA && oA[p];
          if (!own || own.background !== x.background || own.fillStyle !== x.fillStyle) kept[p] = x;
        }
        for (const k of Object.keys(M)) if (k.startsWith(`${sid}/`)) delete M[k];
        for (const k of walked.keys()) if (k.startsWith(`${sid}/`)) walked.delete(k);
        // (and a layer its root scales (Figma's scale constraint) drawn at the size the placed instance gives that root,
        // not the target's own: a 24 icon placed at 20 draws its glyph and its point at 20/24 of its own)
        const tR = tA.root || {}, scaled = (te) => {
          if (!te || (te.parent && te.parent !== 'root') || !te.constraints) return te;
          const r = { ...te };
          for (const [axis, size, off] of [['horizontal', 'width', 'x'], ['vertical', 'height', 'y']]) {
            const to = M[sid][size], from = tR[size];
            if (te.constraints[axis] !== 'scale' || typeof to !== 'number' || typeof from !== 'number' || !from || to === from || typeof te[size] !== 'number') continue;
            r[size] = +(te[size] * to / from).toFixed(6);
            if (r.absolute && typeof r.absolute[off] === 'number') r.absolute = { ...r.absolute, [off]: +(r.absolute[off] * to / from).toFixed(6) };
          }
          return r;
        };
        for (const [tk, te0] of Object.entries(tA)) if (tk !== 'root') {
          const te = scaled(te0), c = te && te.kind === 'graphic' && kept[tk], { background: _b, fillStyle: _f, collections: _c, ...bare } = te || {};
          M[`${sid}/${tk}`] = { ...(c ? { ...bare, ...Object.fromEntries(['background', 'fillStyle', 'collections'].filter((f) => c[f] !== undefined).map((f) => [f, c[f]])) } : te), parent: !te.parent || te.parent === 'root' ? sid : `${sid}/${te.parent}` };
        }
        // (its parts as walked by its own contract's word)
        { const w = walkedOf(T, (k) => `${sid}/${k}`); for (const [tk, te] of Object.entries(tA)) if (tk !== 'root' && te && te.kind === 'instance') w(tk, te); }
        continue;
      }
      swapped.push(sid);
    }
  }
  // the component as placed (its swaps applied), its own nested instances' styling left to theirs, as this one's was;
  // each part under the name its layer has in the instance (a part a boolean shows is named for it in its own
  // contract, for its layer alone here)
  const placed = asPlaced(M), keyOf = Object.fromEntries(Object.entries(placed.back).map(([k, v]) => [v, k]));
  M = placed.M;
  for (let i = 0; i < swapped.length; i++) swapped[i] = keyOf[swapped[i]] || swapped[i];
  // (an instance of it that clears its own component's style or stroke says none, as derive says it of a host's: cleared;
  // only where the component was read without mains, whose instances keep the style they draw, so one with none cleared
  // it. One read with mains, as a store keeps it, already says none where an instance cleared, and an unsaid style there
  // is its component's, left out by ownStyling: read as cleared, it was a none no instance said)
  // A contract read with mains lists the instances its mains did not resolve (asWalked: another library's, or one whose
  // main threw), each with the components it was walked as there, which keep their style as walked too, so they are
  // cleared here as well; a swap target's parts by its own contract's list)
  const own = walkOfContract(m);
  if (walked.size) cleared(Object.fromEntries(Object.entries(M).filter(([k]) => walked.has(placed.back[k] || k))), mains, { ...own, refused: (k) => own.refused(placed.back[k] || k) });
  // (but not the clip of one whose clip its derive folded in, ownGlyph's clipFolded at the instance's props: walked
  // clipping, it clips as its own root does, never stopped. 2026-12-17: a library's toggletip icon read stopped there,
  // so every holder's reading of it clipping said a clip the design never states; an icon the instance swaps is another
  // component, its clip never the folded one's)
  const at = propsAt(m, e.with), folded = (k) => ((m.clipFolded || {})[k] || []).some((c) => Object.entries(c).every(([p, v]) => at[p] === v));
  for (const [k, x] of Object.entries(M)) { const own = placed.back[k] || k; if (x && x.overflow === UNCLIPPED && walked.has(own) && folded(own) && x.component === (drawn[own] || {}).component) { const { overflow: _, ...rest } = x; M[k] = rest; } }
  ownStyling(M, mains);
  return { M, swapped, back: placed.back, into, over };
}

/* `partial`: a reading that holds only some of an instance's layers (from-code reads the ones a contract keeps): no layer
   it lacks says the instance hides one, so none is kept whole for it; each it holds goes where it equals its component's */
/* An arc in the one form both sides are compared in (to-figma's arcs): its start on the turn and its end that start
   plus the sweep, a whole turn 360, so a sweep from 270 that Figma ends at 0 and code at 360 is one arc. */
const arcTurn = (a) => +((((a % 360) + 360) % 360).toFixed(2));
function arcForm(y) {
  if (!y || !y.arc) return y;
  const start = arcTurn(y.arc.start), sweep = arcTurn(y.arc.end - y.arc.start) || 360;
  return { ...y, arc: { ...y.arc, start, end: +(start + sweep).toFixed(2) } };
}

/* A reading's layer without what a browser adds to its component's part, where that part states none: the mark that the
   box's children meet (from-code's `overlap`, stackLikeDesign's to read, no field of the drawing), a scaled or pinned
   part's far edges it measures (to-figma's pinned compares them where both sides state them), a vector's paths, which
   the walk records inside no instance (to-figma drops them so); and a size Chrome serves at six significant digits
   (browser-fact:number-serialised-six-significant-digits), the part's own within sameAsRead. For a reading only. */
function readAs(y, x, reading) {
  if (!reading || !y || !x) return y;
  const r = { ...y };
  delete r.overlap;
  if (r.paths && !x.paths) delete r.paths;
  if (r.absolute && x.absolute) { const a = { ...r.absolute }; for (const f of ['end', 'bottom']) if (x.absolute[f] === undefined) delete a[f]; r.absolute = a; }
  for (const f of ['width', 'height']) if (r[f] !== x[f] && typeof sameAsRead === 'function' && sameAsRead(r[f], x[f])) r[f] = x[f];
  return r;
}
// a part without the size it keeps only while empty (whileEmpty): an instance's layer keeps none (anatomies), so its
// component's part is compared without it
const emptyless = (e) => { if (!e || !e.whileEmpty) return e; const r = { ...e }; for (const f of e.whileEmpty) delete r[f]; delete r.whileEmpty; return r; };
/* A component's part without what a reading from code cannot say, where the reading says none (to-figma's roundTrip holds
   neither there): a colour style, Figma's alone, its colour still compared (a slider's inactive track and its stop's
   dot); and the vertical alignment of a text that grows to its words, where it shows nowhere and no CSS writes it
   (an action button's label); whether a nested instance is exposed; and which child paints on top. Else every such
   part read as an override the design does not state. For a reading only. */
// a text grows to its words where it resizes so, or says no resizing and hugs or states no height (to-figma's unaligned
// asks the same)
const textGrows = (d) => /^(width_and_height|height)$/.test(d.autoResize || '') || (!d.autoResize && (d.height == null || d.height === 'hug'));
/* Whether a part's children can overlap, in a component's expanded anatomy `M` or at any variant of its contract `m`:
   its layout's gap below 0 (rules.mjs belowZero: a token by its value, `names` the settings' belowZero, by default those
   the contract carries from its library: projects.cjs recordSettings), set whole or by a dotted path, or a child placed
   absolutely. Else which paints on top shows nowhere (from-code's stackLikeDesign holds the same). */
function overlaps(M, id, m = null, names = ((m && m[Symbol.for('toolkit.librarySettings')]) || {}).belowZero) {
  const below = (g) => g != null && belowZero(g, names);
  const out = (c) => !!c && (c.position === 'absolute' || !!c.absolute);
  const kids = (a) => Object.values(a || {}).some((c) => c && c.parent === id && out(c));
  if (below(((M[id] || {}).layout || {}).gap) || kids(M)) return true;
  if (!m) return false;
  const all = { ...(m.anatomy || {}), ...Object.assign({}, ...(m.variants || []).map((v) => v.add || {})) };
  return below(((all[id] || {}).layout || {}).gap) || kids(all) || (m.variants || []).some((v) => { const st = v.set || {};
    return below((st[`${id}.layout`] || {}).gap) || below(st[`${id}.layout.gap`])
      || Object.entries(st).some(([k, x]) => { const f = /^(.+)\.(position|absolute)$/.exec(k); return f && (all[f[1]] || {}).parent === id && (f[2] === 'position' ? x === 'absolute' : !!x); }); });
}
/* A slot's preferred values' types as the walk recorded them (snapshot 0.105.0, `preferredTypes`, in the order of
   `preferred`), by key: COMPONENT or COMPONENT_SET, which the drawing writes as given, importing nothing to learn it. A key
   with none recorded (a bare key, a snapshot before 0.105.0) has none. */
function preferredTypesOf(slot) {
  const keys = slot.preferred || [], types = slot.preferredTypes || [];
  const out = {};
  keys.forEach((k, i) => { if (types[i] === 'COMPONENT' || types[i] === 'COMPONENT_SET') out[k] = types[i]; });
  return Object.keys(out).length ? { preferredTypes: out } : {};
}
function unsayable(x, y, reading, overlap = true) {
  if (!x || !y) return x;
  // (a note is on the layer it was written on: one placed without it is no change of its component's)
  if (x.annotations !== undefined && y.annotations === undefined) { const { annotations: _, ...rest } = x; x = rest; }
  if (!reading) return x;
  const r = { ...x };
  if (r.fillStyle !== undefined && y.fillStyle === undefined) delete r.fillStyle;
  // (and whether a nested instance is exposed, the Figma component's API, which no reading from code holds: to-figma's
  // roundTrip never compares it; a notification's close button's Close icon, read as an override in every combination)
  if (r.exposed !== undefined && y.exposed === undefined) delete r.exposed;
  // (and the guides drawn over a frame, Figma's canvas alone)
  if (r.layoutGrids !== undefined && y.layoutGrids === undefined) delete r.layoutGrids;
  if (r.reactions !== undefined && y.reactions === undefined) delete r.reactions;
  if (r.hiddenFills !== undefined && y.hiddenFills === undefined) delete r.hiddenFills;
  // (and which child paints on top, a layout's firstOnTop, where its children cannot overlap (`overlap` false: no gap
  // below 0, none placed absolutely): there the order they paint in shows nowhere, and a reading says none when it cuts,
  // from-code's stackLikeDesign taking the design's after by the same rule (a menu item's content). Where they can
  // overlap the code says it by z-index (to-code restacked, as it does for every box of two or more stacked first on top) and the reading reads it back, so a difference stays one)
  if (!overlap && r.layout && r.layout.firstOnTop !== undefined && y.layout && y.layout.firstOnTop === undefined) { const { firstOnTop: _, ...l } = r.layout; r.layout = l; }
  if (r.kind === 'text' && r.verticalAlign !== undefined && y.verticalAlign === undefined && textGrows(r)) delete r.verticalAlign;
  return r;
}
/* A stroke in the form a reading from code can say it, for a reading only (to-figma's dashes and line equivalences): a
   dash as dashed, its pattern and cap unstated in CSS; a line's stroke (a graphic of no width or height) without its
   alignment, which draws it nowhere else. So a placed layer code draws as its component does is its component's. */
function strokeForm(e, reading, pathed) {
  if (!reading || !e || !e.border || typeof e.border !== 'object') return e;
  const b = { ...e.border };
  if (b.dash) { b.dash = 'dashed'; delete b.cap; }
  // (nor its width along the path or its colour style, which no CSS states; its miter limit only on a path, `pathed`: SVG's
  // stroke-miterlimit, which css.mjs writes and from-code-looks.mjs reads, where no CSS border has one)
  for (const k of ['variableWidthStrokeProperties', 'strokeStyle', ...(pathed ? [] : ['strokeMiterLimit'])]) delete b[k];
  // (only a centred one: an inside or outside stroke on a shape of no size draws nothing in Figma, while CSS draws an edge)
  if (e.kind === 'graphic' && (e.width === 0 || e.height === 0) && b.align === 'center') delete b.align;
  return { ...e, border: b };
}
/* A layer as the walk records it inside an instance, where its own point is unsaid (flatten's place; ownInsides holds a
   component's part to it): no point, as no instance can override one (figma-fact: no-nested-position-override), and no
   constraints either, but a glyph's scale both ways, which ownGlyph reads after to fold an icon's insides into the icon.
   In place. */
const scaledBoth = (c) => !!c && c.horizontal === 'scale' && c.vertical === 'scale';
const asInInstance = (e) => { delete e.absolute; if (!scaledBoth(e.constraints)) delete e.constraints; return e; };
// (`named`: whether a layer's name inside an instance is the instance's to say, an override (the design's, and wholeIn's
// question of it); a reading from code names no layer, so it matches by place alone: `placed`, a Set, is given each layer
// matched so where more than one could be meant, placedMatch's `unsure`)
function ownInsides(anatomy, mains, { partial = false, whole = new Set(), coloured = null, reading = false, named = !reading, found = null, folded = null, emptied = null, cuts = null, cutParts = null, stretchedHits = null, stretchedKept = null, stretched = false, placed = null, written = writtenBy(mains), ids = WALKED_AT.get(anatomy) } = {}) {
  ownStyling(anatomy, mains, written);
  const walk = reading ? { refused: () => null } : walkOf(anatomy, ids); // (a reading from code records every field it is held to)
  // (a nested instance an outer instance's turn kept as drawing another style, stroke, fill or effect than that
  // instance's component draws there: an inner instance's component drawing it alike does not make it that one's, as
  // the outer component's word is said over the inner's (a host restoring a style its placed component cleared on a
  // nested icon))
  const stated = new Set();
  // (the layers an outer instance's turn cut as its component's own: drawn, so a nested instance's turn never takes one
  // for hidden (a slider item's active rail, its left rail's bar cut at the rail's turn))
  const cutAsOwn = new Set();
  // (a layer an instance's turn finds its component's own, left only as the path to one inside it kept: `held`)
  const held = new Set();
  // (a layer an outer instance's turn kept as differing from what its component draws there, every instance on its way
  // down placed at the props that component places it at: the outer component's word on that layer is the last, so a
  // nested instance's own turn, which compares it to its own component's, never cuts it (a list's trailing text set
  // otherwise than the list sets it, alike to the text's own component). One on the way at other props draws its own
  // component's there, so the nested turns decide: `keptOver`)
  const keptOver = new Set();
  for (const id of Object.keys(anatomy)) {
    const e = anatomy[id];
    if (!e || e.kind !== 'instance' || !e.component) continue;
    const m = mains(e.component, e.key);
    // (a component the library does not hold: its layers are drawn open, as this component's own (layers.mjs
    // openForeign), so each keeps the place it has in its frame (PLACE_ASIDE), a glyph's point beside its scale, which
    // a share of its frame then says)
    if (!m) {
      // (one walked with nothing showing in it, `emptied`: it hides every layer it has, said on it, `hidesAll`, and in `found`)
      if (found && emptied && emptied.has(id) && !partial && !Object.keys(anatomy).some((k) => k.startsWith(id + '/'))) { found.add(id); e.hidesAll = true; }
      if (ownGlyph(anatomy, id) && folded) folded.add(id);
      const asideOf = PLACE_ASIDE.get(anatomy), near = (k) => { for (let up = (anatomy[k] || {}).parent; up; up = (anatomy[up] || {}).parent) if ((anatomy[up] || {}).kind === 'instance') return up; return null; };
      if (asideOf) for (const k of Object.keys(anatomy)) {
        const kept = asideOf.get(k), e = anatomy[k];
        if (!kept || !e || !e.constraints || e.absolute || near(k) !== id) continue;
        const p = placeBack(kept);
        for (const f of ['absolute', 'constraints']) if (p[f] !== undefined) e[f] = p[f];
      }
      continue;
    }
    const { M, swapped, back, into, over } = placedAs(anatomy, id, m, mains);
    const SHAPE_OF = new Set(['width', 'height', 'constraints']);
    const inner = Object.keys(anatomy).filter((k) => k.startsWith(id + '/'));
    // (one walked with nothing showing in it, `emptied`, that its component draws layers in: it hides them all, said on
    // it, `hidesAll`, and in `found`: listing nothing is otherwise its component drawn as it is)
    if (!inner.length) { if (found && emptied && emptied.has(id) && !partial && Object.keys(M).some((mk) => mk !== 'root')) { found.add(id); e.hidesAll = true; } continue; }
    // a layer of the component the instance does not draw (hidden: the walk records what shows) is an override no
    // layer here can say: the instance is kept whole. A layer inside a nested instance this one draws is not hidden: that
    // instance's insides are its own component's (left out above, as an icon's glyph is), not missing; unless the walk
    // opened that instance (it records an instance's insides only where one is overridden, and then only those that
    // show), when a layer missing there is hidden after all
    // (on the design's path, a layer the instance names otherwise than its component's part is matched by the walk's
    // record (0.135.0 on): its id `I<instance>;<layer>`, whose rest is that layer's id in the component, the part that
    // id is (PART_OF_ID). Where none says it, its place alone is no record of which part it is: left unmatched, so the
    // part it might be reads as hidden and the instance is kept whole, every layer as walked, and said as a gap
    // (no-guess, toolkit-standard §D 15); a reading's match, from-code's, is its own owner's)
    const { match, byPlace, unsure } = innerMatch(anatomy, id, M, { reading });
    if (reading && placed) for (const r of unsure) placed.add(`${id}/${r}`);
    if (!reading) {
      const partOf = PART_OF_ID.get(m), at = ids && ids.get(id), own = at && at.id, toKey = new Map(Object.entries(back || {}).map(([k, v]) => [v, k]));
      const pre = typeof own === 'string' ? `I${own.replace(/^I/, '')};` : null;
      const placedIds = partOf && at ? drawnByPlace(at, m, propsAt(m, e.with), (k) => { const p = partOf.get(k.id); return p != null && !!(M[toKey.get(p)] || M[p]); }) : null;
      const recorded = (r) => {
        const nid = ids && (ids.get(`${id}/${r}`) || {}).id;
        if (!partOf || !pre || typeof nid !== 'string' || !nid.startsWith(pre)) return null;
        const rest = nid.slice(pre.length), asId = (x) => (x.length > 1 ? `I${x.join(';')}` : x[0]);
        let part = partOf.get(asId(rest.split(';')));
        // (a layer inside a part the instance swaps is the target's: its id there the target's own layer id after the
        // swapped instance's, `<swapped>;<layer in target>`, read by the target's own ids, as placedAs drew its parts)
        if (part == null) {
          const segs = rest.split(';');
          for (let i = segs.length - 1; i > 0 && part == null; i--) {
            const sid = partOf.get(asId(segs.slice(0, i))), T = sid != null && (into || {})[sid], tOf = T && PART_OF_ID.get(T);
            const tp = tOf && tOf.get(asId(segs.slice(i)));
            if (tp != null) part = tp === 'root' ? sid : `${sid}/${tp}`;
          }
        }
        // (an imported main's own layers carry this file's ids, its instances' the library's: by place, layersByPlace)
        if (part == null && placedIds) part = partOf.get(placedIds.get(nid));
        return part == null ? null : toKey.get(part) || (M[part] ? part : null);
      };
      // every layer by its id first; a name says which part only where no id does, no id took that part, and the component
      // names no sibling alike that is missing here: of two layers of one name an instance hides one, the other is walked
      // under the first's address
      const said = new Map(inner.map((k) => k.slice(id.length + 1)).map((r) => [r, recorded(r)]).filter(([, mk]) => mk && M[mk]));
      const taken = new Set(said.values()), called = (k) => (M[k].name ? camel(M[k].name) : k.slice(k.lastIndexOf('/') + 1).replace(/_\d+$/, ''));
      const drawn = new Set(Object.values(match));
      for (const k of inner) {
        const r = k.slice(id.length + 1), mk = match[r];
        if (said.has(r)) { match[r] = said.get(r); continue; }
        if (!mk) continue;
        if (byPlace.has(r)) { delete match[r]; gap(`${id}/${r}`, 'placed-layer-unmatched', 'a layer renamed in the instance, matched to its component\'s part by place alone: the walk records no id (0.135.0 on) that says which part it is'); continue; }
        if (taken.has(mk) || Object.keys(M).some((o) => o !== mk && o !== 'root' && groupOf(o) === groupOf(mk) && !drawn.has(o) && called(o) === called(mk))) { delete match[r]; gap(`${id}/${r}`, 'placed-layer-unmatched', 'one of two layers its component names alike, the other not drawn here: the walk records no id (0.135.0 on) that says which of them it is'); }
      }
    }
    // what the component says over a part this instance swaps (`over`) is carried to the target by whoever reads the
    // contract. Where the walk drew the target's own root there instead, left out above as that component's, it is said, or
    // the component's word would hide it (an icon whose style a link clears, swapped for one that draws its own)
    if (!reading) for (const [r, mk] of Object.entries(match)) {
      const e = anatomy[`${id}/${r}`], o = over[back[mk]];
      const m2 = o && e.kind === 'instance' && e.component && mains(e.component, e.key), R = m2 && atProps(m2, e.with).root;
      if (R) for (const f of Object.keys(o)) if (e[f] === undefined && R[f] !== undefined && sorted(R[f]) !== sorted(o[f])) giveBack(e, f, R);
    }
    const drawnAs = new Set(Object.values(match));
    const opened = (up) => Object.values(match).some((mk) => mk.startsWith(`${up}/`));
    const delegated = (mk) => mk.split('/').slice(0, -1).some((_, i, a) => { const up = a.slice(0, i + 1).join('/'); return M[up] && M[up].kind === 'instance' && drawnAs.has(up) && !opened(up); });
    // a slot's sample children are what the component shows until a caller fills it: an instance that fills it otherwise
    // hides none of them; one left unfilled shows its samples, so a sample not drawn there is hidden after all
    const filled = (p) => { const k = Object.keys(match).find((r) => match[r] === p); return !!k && inner.some((x) => anatomy[x].parent === `${id}/${k}` && !match[x.slice(id.length + 1)]); };
    // (a slot the instance fills is said so on its entry, `filled`, the one word a drawing holds it by: to-figma's
    // slotsHeld takes out the samples of a slot so marked, never one it merely failed to find a layer in)
    for (const [r, mk] of Object.entries(match)) if (M[mk] && M[mk].kind === 'slot' && filled(mk) && anatomy[`${id}/${r}`]) anatomy[`${id}/${r}`] = { ...anatomy[`${id}/${r}`], filled: true };
    const sampled = (mk) => { for (let p = M[mk] && M[mk].parent; p && p !== 'root'; p = M[p] && M[p].parent) if (M[p] && M[p].kind === 'slot') return filled(p); return false; };
    // an icon coloured as code colours it (on the instance, or the svg that stands for it until from-code's asIcon; no
    // glyph read) at the colour its component gives the one
    // glyph inside it (Figma's way) is its component's, which Figma does not say on the instance: to-figma's glyph
    // equivalence, for a reading (from-code); not in an instance the design keeps whole where the design states a colour
    // for that icon or its glyph (`coloured`: the layers it states one for; none given, every layer there), so the reading
    // keeps the icon's (a library's select chevron); one it states none for there is its component's still (a library's Status
    // notification's Warning--filled, kept whole in a slider's error state)
    const states = (k) => !coloured || [...coloured].some((c) => c === k || c.startsWith(`${k}/`));
    if (reading) for (const k of inner) {
      if (whole.has(id) && states(k)) continue;
      const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
      if (!x || x.kind !== 'instance' || !['instance', 'graphic'].includes(e.kind) || e.background == null || x.background != null || inner.some((q) => q.startsWith(k + '/'))) continue;
      const kids = Object.keys(M).filter((q) => M[q] && M[q].parent === mk), g = kids.length === 1 && M[kids[0]];
      if (g && g.kind === 'graphic' && g.background === e.background) { const { background: _, ...rest } = e; anatomy[k] = rest; }
    }
    // a layer's constraints with no position of its own, equal to its component's part at the instance's props, are
    // that component's (an instance cannot override them, figma-fact: no-nested-position-override; a glyph's scale both
    // ways was kept only for ownGlyph, which runs on an instance with no component here): left out, after the
    // comparison below, which reads them as walked; one that differs is kept
    const sameCons = (a, b) => !!a && !!b && a.horizontal === b.horizontal && a.vertical === b.vertical;
    // (only where this instance is the nearest one above: a layer of an instance nested in it is left to that instance's
    // own turn, so an icon's glyph keeps its scale until ownGlyph folds it)
    const host = (k) => { for (let up = (anatomy[k] || {}).parent; up; up = (anatomy[up] || {}).parent) if ((anatomy[up] || {}).kind === 'instance') return up; return null; };
    const inherit = () => { for (const k of inner) { if (host(k) !== id) continue; const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk]; if (e && e.constraints && !e.absolute && x && keyMatches(e.key, x.key) && sameCons(e.constraints, x.constraints)) { const { constraints: _, ...rest } = e; anatomy[k] = rest; } } };
    // (`whole`: instances the design keeps whole, so a reading keeps what it reads there too)
    // (`found`: where given, collects the instances kept whole for a layer they hide, so a drawing hides there what
    // the contract does not list, and nowhere else)
    // a layer its component's contract does not state (hidden there, shown here; a slot's fill) has its place given back
    // (PLACE_ASIDE), which no contract says otherwise (a state layer stretched over its handle, a bar's fourth segment)
    const asideOf = PLACE_ASIDE.get(anatomy);
    if (asideOf) for (const k of inner) {
      const p = asideOf.get(k);
      if (!p || !anatomy[k] || host(k) !== id || match[k.slice(id.length + 1)]) continue;
      const r = { ...anatomy[k] }, back = placeBack(p);
      for (const f of ['absolute', 'constraints']) if (back[f] !== undefined) r[f] = back[f];
      for (const f of ['width', 'height']) if (!(f in p)) delete r[f];
      anatomy[k] = r;
    }
    // a layer kept that draws no fill where its component's part has one has cleared it (an instance's override: its
    // fills emptied, or at no opacity, which the walk does not record): said none, or a reader would take the part's
    // unsaid fill as its component's (a library's read-only time picker's field background); in an instance kept whole too,
    // whose every layer is kept, as walked (a field's background a read-only state empties)
    // (Figma's reading only: one from code says a fill cleared only where it saw one painted clear, readCleared)
    const sayCleared = (kept) => {
      for (const k of kept) {
        const e = anatomy[k], x = M[match[k.slice(id.length + 1)]];
        if (!e || !x || e.kind !== 'instance' || x.kind !== 'instance') continue;
        const m2 = e.component && mains(e.component, e.key), R = (m2 && atProps(m2, e.with).root) || {};
        const drawn = (o, f) => (o[f] === CLEARED ? undefined : o[f] !== undefined ? o[f] : R[f] === CLEARED ? undefined : R[f]);
        if (['fillStyle', 'border', 'background', 'shadow'].some((f) => sorted(drawn(e, f)) !== sorted(drawn(x, f)))) stated.add(k);
      }
      if (!reading) for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        if (e && x && e.kind !== 'instance' && e.background === undefined && paintOf(x.background)) e.background = CLEARED;
        if (e && x && e.kind !== 'instance') sayUnset(e, x, walk, k);
        // (and a layer that draws no colour style where its component's part has one: the instance detached it, its
        // fills set by hand, a time picker's option text; unsaid, a drawing keeps the part's style there)
        if (e && x && e.kind !== 'instance' && e.fillStyle === undefined && typeof x.fillStyle === 'string' && x.fillStyle !== CLEARED) e.fillStyle = CLEARED;
        // (and a variable mode its component's part sets that the layer sets none of: the instance cleared it, so it
        // inherits the mode above it; said cleared per collection, or a drawing keeps the part's explicit mode there)
        if (e && x && e.kind !== 'instance') { const gone = modesCleared(e, x, walk, k); if (gone.length) e.modes = { ...(e.modes || {}), ...Object.fromEntries(gone.map((c) => [c, CLEARED])) }; }
        // and a nested instance that draws no colour style where its component's part has one (its fills replaced, the
        // style with them): its own component's root's style is what it draws where it says none, so only where that
        // root has none either (the walk records an instance's own style wherever it has one)
        if (e && x && e.kind === 'instance' && e.fillStyle === undefined && typeof x.fillStyle === 'string' && x.fillStyle !== CLEARED) {
          const m2 = e.component && mains(e.component, e.key), R = m2 && atProps(m2, e.with).root;
          if (!R || typeof R.fillStyle !== 'string' || R.fillStyle === CLEARED) e.fillStyle = CLEARED;
        }
      }
      // a placed layer this component clears the style or stroke of (none) that draws its own component's again: its own
      // styling, left out above as that component's, is said, or it would read as this one's none (a reading from code
      // reads no colour style, so only Figma's)
      if (!reading) for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        const R = x && e && e.kind === 'instance' && e.component && (mains(e.component, e.key) ? atProps(mains(e.component, e.key), e.with).root : null);
        if (R) for (const f of ['fillStyle', 'border', 'background', 'shadow']) if (x[f] === CLEARED && e[f] === undefined && R[f] !== undefined) giveBack(e, f, R);
        if (R && x.radius === 0 && e.radius === undefined && cornered(R.radius)) e.radius = R.radius;
      }
    };
    // (on every layer kept, whether the instance is cut to its overrides or kept whole: a mark only adds what the layer draws)
    const sayStopped = (kept) => {
      // and one kept that does not clip where its component's part does has stopped it (an override): said `visible`
      // (UNCLIPPED), or a reader would take the part's clip as its component's. Both readings: each reads a clip wherever
      // one is drawn (the walk's clips, code's computed overflow), so none read is none drawn. A nested instance too, where
      // its own component's root does not clip (none resolved: its styling as walked), as its unsaid clip is that root's;
      // not one of another component than the part's, or a swap draws, whose part's clip was the swapped-out component's
      for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        if (!e || !x || e.kind === 'text' || x.overflow !== 'hidden' || !says(walk, k, e, x, 'overflow')) continue;
        if (e.kind === 'instance' && (swapped.includes(mk) || x.component !== e.component || !keyMatches(e.key, x.key))) continue;
        const m2 = e.kind === 'instance' && e.component && mains(e.component, e.key), R = m2 && atProps(m2, e.with).root;
        if (!R || R.overflow !== 'hidden') e.overflow = UNCLIPPED;
      }
      // and a clip this component stops that the placed layer draws again, its own component's, left out above: said. Both
      // readings: each reads a clip wherever one is drawn
      for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        const R = x && e && e.kind === 'instance' && e.component && x.overflow === UNCLIPPED && e.overflow === undefined && (mains(e.component, e.key) ? atProps(mains(e.component, e.key), e.with).root : null);
        if (R && R.overflow === 'hidden') e.overflow = 'hidden';
      }
      // and a blend: one kept that states none where its component's part has one has set it back, said `none`
      // (CLEARED); a placed layer this component sets back that draws its own component's again, said. Figma's reading
      // only: one from code reads no blend mode but a placed component's root computing normal (readCleared)
      if (!reading) for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        if (e && x && e.kind !== 'instance' && blends(x.blend) && says(walk, k, e, x, 'blend')) e.blend = CLEARED;
        const R = x && e && e.kind === 'instance' && e.component && x.blend !== undefined && e.blend === undefined && (mains(e.component, e.key) ? atProps(mains(e.component, e.key), e.with).root : null);
        if (R && blends(R.blend) && R.blend !== x.blend && says(walk, k, e, R, 'blend')) e.blend = R.blend;
      }
      // and an opacity: one kept that is at 1 where its component's part is below it has set it back, said 1. Both
      // readings: each records an opacity wherever it is below 1 (the walk's, code's computed one), so none read is 1
      // drawn; a nested instance's own, its component's root's, is said by cleared() (from code, readCleared's `opaque`)
      for (const k of kept) {
        const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
        if (e && x && e.kind !== 'instance' && dims(x.opacity) && says(walk, k, e, x, 'opacity')) e.opacity = 1;
      }
    };
    // (`found` says where the instance hides a layer, whichever way it came to be kept whole)
    // (a layer cut as its component's own stands for all it holds: one inside it, which the walk did not record as the
    // instance there was not opened, is drawn as that component's, never hidden (a rail's right half cut whole at an
    // outer instance's turn, its two segments then read as missing at the rail's))
    const asOwn = (mk) => mk.split('/').some((_, i, a) => cutAsOwn.has(`${id}/${a.slice(0, i + 1).join('/')}`));
    const hidesHere = !partial && Object.keys(M).some((mk) => mk !== 'root' && !drawnAs.has(mk) && !delegated(mk) && !sampled(mk) && !asOwn(mk));
    if (whole.has(id) || hidesHere) { if (found && hidesHere) found.add(id); sayCleared(inner); sayStopped(inner); inherit(); continue; }
    // (`cuts`: where given, collects each instance cut here to its overrides; not one its component has no root at its
    // props for, which the contract's `open` keeps as walked)
    if (cuts && atProps(m, e.with).root) cuts.add(id);
    // (a field its part has that this layer's walk could not say is no difference of the layer's: says)
    const told = (x, k) => Object.fromEntries(Object.entries(x).filter(([f]) => !['blend', 'modes', ...DATED].includes(f) || anatomy[k][f] !== undefined || says(walk, k, anatomy[k], x, f)));
    const own = (k) => {
      // (one the walk opened with nothing showing in it, `emptied`, is never its component's own: it hides what that
      // draws, said by its own turn, and cut here every layer under it would read as drawn, asOwn)
      if (emptied && emptied.has(k)) return false;
      // (a vector's paths are its component's: the walk records none inside an instance, snapshot 0.86.0, so a placed
      // layer is held to its part without them where it states none)
      // (and a slot's placeholder is its component's own property, which a layer inside the instance never names: flatten)
      const mk = match[k.slice(id.length + 1)], x1 = mk && M[mk], x2 = x1 && emptyless(x1), x0 = x2 && x2.kind === 'slot' && anatomy[k].content === undefined ? (({ content: _, ...r }) => r)(x2) : x2, x4 = x0 && x0.paths && !anatomy[k].paths ? (({ paths: _, ...r }) => r)(x0) : x0, x3 = x4 && !reading ? told(x4, k) : x4;
      // (a key is no look, but two that differ are two components: a swap to another library's Icon of one name)
      if (!x3 || !keyMatches(anatomy[k].key, x3.key)) return false;
      // (a layer the instance names otherwise than its component's part, matched to it by its place: a name no swap gives,
      // as a swap keeps the layer's name (figma-fact:swap-keeps-layer-name), so the instance's own, an override kept for
      // the drawing to set. 2026-12-02: a pager's second icon, renamed arrow-right in the library, drawn as Icon)
      if (named && (anatomy[k].name ?? partName(k.slice(k.lastIndexOf('/') + 1))) !== (x3.name ?? partName(mk.slice(mk.lastIndexOf('/') + 1)))) return false;
      // (a mode its part sets that the layer cleared is an override: kept, to say it, sayCleared)
      if (!reading && anatomy[k].kind !== 'instance' && modesCleared(anatomy[k], x3, walk, k).length) return false;
      // (a layer of an instance nested in this one has its position-less constraints left out at that instance's own
      // turn, as this component's own contract already has them: compared so, where the component's part has none)
      const y1 = asGlyphOf(ledAs(anatomy[k], x3, anatomy, id, m), x3, reading), pathed = !!(x3.paths || (y1 && y1.paths)), x = strokeForm(unsayable(x3, anatomy[k], reading, overlaps(M, mk, m)), reading, pathed), y0 = strokeForm(y1, reading, pathed);
      const y = readAs(host(k) !== id && y0.constraints && !y0.absolute && !x.constraints ? (({ constraints: _, ...r }) => r)(y0) : y0, x, reading);
      if (swapped.some((s) => mk.startsWith(s + '/'))) { const bare = (o) => Object.fromEntries(Object.entries(o).filter(([f]) => !SHAPE_OF.has(f))); return look(arcForm(bare(y))) === look(arcForm(bare(x))); }
      if (look(arcForm(y)) === look(arcForm(x))) return true;
      // a part pinned to its parent's far edge (bottom, end) stands where the parent's size puts it: its near offset
      // follows from that size (a footer pinned to the bottom of a dialog the instance makes taller), so it is no
      // override; compared without it
      const pinned = (y) => { if (!y.absolute) return y; const c = y.constraints || {}, a = { ...y.absolute };
        if (c.vertical === 'max' && a.bottom != null) delete a.y; if (c.horizontal === 'max' && a.end != null) delete a.x; return { ...y, absolute: a }; };
      // (and one centred in it (Figma's center constraint) moved as far from both edges, its size kept: centred where the
      // parent's size puts it (figma-fact absolute-follows-constraints-in-instance), no override, as none can move it
      // (figma-fact no-nested-position-override); compared at its component's point. 2026-12-20: a toggle's hidden icon
      // 14 from the top of an instance 52 high, 12 in its 48-high component)
      const centred = (y) => {
        const c = y.constraints || {}, xc = x.constraints || {}, xa = x.absolute || {};
        if (!y.absolute) return y;
        const a = { ...y.absolute }, num = (...v) => v.every((n) => typeof n === 'number');
        for (const [axis, near, far] of [['horizontal', 'x', 'end'], ['vertical', 'y', 'bottom']]) if (c[axis] === 'center' && xc[axis] === 'center' && num(a[near], a[far], xa[near], xa[far]) && Math.abs((a[near] - xa[near]) - (a[far] - xa[far])) < 0.01) { a[near] = xa[near]; a[far] = xa[far]; }
        return { ...y, absolute: a };
      };
      if (look(arcForm(pinned(centred(y)))) === look(arcForm(pinned(x)))) return true;
      // a part scaled with its parent (Figma's scale constraint) is as big, and as far in, as the instance makes that
      // parent: its size and point the parent's share of its own, no override (a card's state layer 80 high in an
      // instance 80 high, of a frame 360 square); its point unstated where it states none, as the walk records none
      // inside an instance (flatten) and none can override it (figma-fact: no-nested-position-override), and in a
      // reading its constraints too, as code reads none there
      const scaledAs = (y) => {
        const c = x.constraints || {}, pi = anatomy[anatomy[k].parent] || {}, pm = M[x.parent || 'root'] || {}, r = { ...y };
        let any = false;
        for (const [axis, size, off] of [['horizontal', 'width', 'x'], ['vertical', 'height', 'y']]) {
          if (c[axis] !== 'scale' || ![pi[size], pm[size], x[size], y[size]].every((v) => typeof v === 'number') || !pm[size]) continue;
          const f = pi[size] / pm[size];
          if (Math.abs(y[size] - x[size] * f) > 0.5) return y;
          r[size] = x[size]; any = true;
          if (r.absolute && x.absolute && typeof r.absolute[off] === 'number' && typeof x.absolute[off] === 'number') { if (Math.abs(r.absolute[off] - x.absolute[off] * f) > 0.5) return y; r.absolute = { ...r.absolute, [off]: x.absolute[off] }; }
        }
        return any ? r : y;
      };
      { const s = scaledAs(y), placeless = (m) => { const o = { ...m }; for (const f of reading ? ['absolute', 'constraints'] : ['absolute']) if (s[f] === undefined) delete o[f]; return o; };
        if (s !== y && look(arcForm(s)) === look(arcForm(placeless(x)))) return true; }
      // a part stretched to its parent (Figma's stretch constraint, both edges held at its offsets) is as big as the
      // instance makes that parent less those offsets, a size its component states none of (its constraints and offsets
      // say it, figma-fact:resize-moves-absolute-by-constraint, figma-fact:absolute-follows-constraints-in-instance): no override (a focus ring 4 out on every side of a
      // 16 box, 24 in the instance); compared without that size. A design's alone: a reading's cut is wholeHosts' test of a
      // host the contract keeps whole, and a size a contract states there is one derive kept
      const stretchedAs = (y) => {
        const c = x.constraints || {}, a = x.absolute || {}, pi = anatomy[anatomy[k].parent] || {}, r = { ...y };
        let any = false;
        for (const [axis, size, near, far] of [['horizontal', 'width', 'x', 'end'], ['vertical', 'height', 'y', 'bottom']]) {
          if (c[axis] !== 'stretch' || x[size] !== undefined || ![pi[size], y[size], a[near], a[far]].every((v) => typeof v === 'number')) continue;
          // (half a pixel: the walk rounds a placed layer's size and offsets apart, so a stretch can sum off by a rounding)
          if (Math.abs(y[size] - (pi[size] - a[near] - a[far])) > 0.5) return y;
          delete r[size]; any = true;
        }
        return any ? r : y;
      };
      // an icon's size said by its width, as code says it (a Size that is its width and height): to-figma's iconSize
      // equivalence, for a reading (from-code)
      const sized = (y) => { const { Size, ...w } = y.with || {}; const same = Size != null && String(Size) === String(y.width) && y.width === y.height; const { with: _, ...r } = y; return same ? (Object.keys(w).length ? { ...r, with: w } : r) : y; };
      // and its place and constraints where the reading states none, which no instance can
      // override (figma-fact: no-nested-position-override): code reads none where the component places a layer in a frame (a library's
      // Checkbox icon's box at 1, 1, scaled), so their absence is the component's own; one the reading does state is
      // compared, so a part code places elsewhere stays a difference (a design's are compared as walked, above)
      const unstated = (m, by) => { const r = { ...m }; for (const f of ['absolute', 'constraints']) if (by[f] === undefined) delete r[f]; return r; };
      if (reading) return look(arcForm(sized(y))) === look(arcForm(unstated(sized(x), y)));
      // a design's: its component's part as the walk records it inside an instance (asInInstance), where the walk keeps
      // no point of its own: one placed out of an auto layout's flow at a point keeps it and its constraints there
      // (element), so is compared whole (one the design states at the component's point is its own above, any other kept)
      const walked = (m) => (m.absolute && m.position === 'absolute' ? m : asInInstance({ ...m }));
      if (look(arcForm(y)) === look(arcForm(walked(x)))) return true;
      // (the stretched size alone: collected, not cut, where `stretchedHits` asks; never cut where `stretchedKept` names
      // the layer, one another variant keeps as differing from its component, as a layer cut in one variant and kept in
      // another is removed or dropped by the variants' delta though drawn in both)
      // (`stretched`: a design's derive alone, anatomies' passes; any other caller, a reading drawn back into a contract
      // or to-figma's test of a hidden layer, compares the size as stated, or a placed tab's swapped icon is cut as its
      // component's)
      if (!stretched) return false;
      const s = stretchedAs(y);
      if (s === y || look(arcForm(s)) !== look(arcForm(walked(x)))) return false;
      if (stretchedHits) { stretchedHits.add(k); return false; }
      return !(stretchedKept && stretchedKept.has(k));
    };
    // (and a slot the instance fills holds what its caller put there, every layer of it said, one like a sample too: a
    // drawing then holds the slot to them alone, its samples taken out, which a cut one would be, to-figma's slotsHeld)
    const fillsSlot = (k) => { const p = anatomy[k].parent, mp = p && p.startsWith(id + '/') && match[p.slice(id.length + 1)]; return !!mp && !!M[mp] && M[mp].kind === 'slot' && filled(mp); };
    const kept = new Set(inner.filter((k) => stated.has(k) || fillsSlot(k) || keptOver.has(k) || !own(k)));
    // (a component's part it states: one it never states, matched to none, is no word of it to keep)
    const stateOf = (k) => M[match[k.slice(id.length + 1)]];
    const alike = (k) => { const e = anatomy[k], x = stateOf(k); return !!e && !!x && e.kind === 'instance' && x.kind === 'instance' && e.component === x.component && keyMatches(e.key, x.key) && !swapped.includes(match[k.slice(id.length + 1)]) && sorted(e.with || {}) === sorted(x.with || {}); };
    for (const k of kept) { let ok = !!stateOf(k); for (let up = anatomy[k].parent; ok && up && up !== id; up = (anatomy[up] || {}).parent) if ((anatomy[up] || {}).kind === 'instance') ok = alike(up); if (ok) keptOver.add(k); }

    for (const k of inner) if (!kept.has(k)) { if ([...kept].some((x) => x.startsWith(k + '/'))) held.add(k); else { if (cutParts) cutParts.set(k, anatomy[k]); delete anatomy[k]; cutAsOwn.add(k); } }
    // a layer kept for another field whose variable modes are its component's part's there: those modes are that
    // component's, as the walk leaves them unsaid inside an instance (it records a placed layer's modes only where
    // overridden), so a reading's, drawn as the component draws them, are left out too (a reading's only: the design's
    // already says none there)
    if (reading) for (const k of kept) {
      const e = anatomy[k], mk = match[k.slice(id.length + 1)], x = mk && M[mk];
      if (e && x && e.kind !== 'instance' && e.modes && sorted(e.modes) === sorted(x.modes)) { const { modes: _, modeIn: __, ...rest } = e; anatomy[k] = rest; }
    }
    sayCleared(kept);
    sayStopped(kept);
    inherit();
  }
  // one so held whose every layer a nested instance's own turn then cut is its component's own with nothing to lead to:
  // cut too, deepest first, as it is where none was kept below it, whatever a nested turn made of it (a list's row's
  // state layer, its list's own, kept for a trailing text the row's turn then found the row's own)
  for (const k of [...held].sort((a, b) => b.split('/').length - a.split('/').length)) if (anatomy[k] && !Object.keys(anatomy).some((x) => x.startsWith(k + '/'))) delete anatomy[k];
}

/* A component's parts keyed as an instance of it names them: its own contract names a part by its layer's address, and
   where that cannot say the layer's name back (a part a boolean shows is named for the prop too: showIconIcon) it
   records the name; an instance's walk names that layer by its name alone (icon). Each segment so renamed, unless two
   parts would meet under one key, when both keep their own. `back` maps each key to the component's own. */
/* The collections a component's part (`x`) sets a variable mode for that a layer placed from it (`e`) sets none of:
   the instance cleared each (Figma's reading: the walk records a layer's modes wherever it has them). */
const modesCleared = (e, x, walk, id) => (x && x.modes && typeof x.modes === 'object' && says(walk, id, {}, x, 'modes') ? Object.keys(x.modes).filter((c) => x.modes[c] !== CLEARED && !(e.modes && typeof e.modes === 'object' && c in e.modes)) : []);

function asPlaced(M) {
  // built from the top down: a part keeps its own name where its renamed one would meet another's, and what is under it
  // follows its parent's key, so a key and its parent's always agree
  const last = (mk) => { const x = M[mk], s = mk.slice(mk.lastIndexOf('/') + 1); return x && x.name ? camel(x.name) : s; };
  const memo = new Map();
  const keyOf = (mk) => {
    if (mk === 'root' || !mk.includes('/') && !M[mk]) return mk;
    if (memo.has(mk)) return memo.get(mk);
    const up = mk.includes('/') ? mk.slice(0, mk.lastIndexOf('/')) : null, base = up ? `${keyOf(up)}/` : '';
    const sibs = Object.keys(M).filter((o) => o !== mk && o !== 'root' && (o.includes('/') ? o.slice(0, o.lastIndexOf('/')) : null) === up);
    const mine = last(mk), meets = sibs.some((o) => last(o) === mine || o.slice(o.lastIndexOf('/') + 1) === mine);
    const k = base + (meets ? mk.slice(mk.lastIndexOf('/') + 1) : mine);
    memo.set(mk, k);
    return k;
  };
  const out = {}, back = {};
  for (const [mk, x] of Object.entries(M)) {
    const k = keyOf(mk);
    out[k] = x.parent && x.parent !== 'root' ? { ...x, parent: keyOf(x.parent) } : x;
    // (a part its key now names says its name no more, as derive names a layer only where its id cannot say it: the
    // same layer walked inside the instance reads none)
    if (k !== mk && typeof x.name === 'string' && partName(k) === x.name) { const { name: _, ...rest } = out[k]; out[k] = rest; }
    back[k] = mk;
  }
  return { M: out, back };
}

/* The layers inside the placed instance `id` of `anatomy` matched to the parts `M` (placedAs's): placedMatch's answer. */
const innerMatch = (anatomy, id, M, opts) => placedMatch(M, Object.fromEntries(Object.keys(anatomy).filter((k) => k.startsWith(`${id}/`)).map((k) => [k.slice(id.length + 1), anatomy[k]])), opts);

/* An instance of a component this library does not hold (an icon from its own set) that draws one graphic, scaled to
   the instance on both axes: its frame clipping that graphic is the icon's own (a glyph code draws is cut to its own
   box). The graphic keeps its box, its scale and its point in the icon (ownInsides gives the point back), as the
   snapshot records them: the icon is drawn open (layers.mjs openForeign), the glyph a box at its share of the icon
   (2026-11-27, review: its size was once dropped as the icon's drawing, which left nothing to draw it by). */
function ownGlyph(anatomy, id) {
  const inner = Object.keys(anatomy).filter((k) => k.startsWith(id + '/'));
  const g = inner.length === 1 && anatomy[inner[0]];
  if (!g || g.kind !== 'graphic' || g.parent !== id || !g.constraints || g.constraints.horizontal !== 'scale' || g.constraints.vertical !== 'scale') return false;
  if (anatomy[id].overflow !== 'hidden') return false;
  delete anatomy[id].overflow;
  // (said where it folded one: unsaid, an icon as walked is drawn unclipped (to-figma's plan), as one the library leaves
  // unclipped is, so deriveWith notes this one beside asWalked, clipFolded, never on the part a reading is compared by)
  return true;
}

/* A value an instance gives one of its component's props, as that prop holds it: an enum's by Figma's spelling or its
   own, a boolean's by its two words; undefined where the prop holds no such value. */
function heldValue(q, v) {
  const low = (x) => String(x).toLowerCase(), is = (x) => low(x) === low(v);
  if (q.type === 'boolean') return is(true) ? true : is(false) ? false : undefined;
  if (q.type !== 'enum') return v;
  const at = (q.figmaValues || []).findIndex(is);
  return at >= 0 ? q.values[at] : q.values.find(is);
}
/* Each name an instance's props give, with the prop of its component it is: the one of that very name, else the one name
   that differs from it by letter case alone. Two properties can differ by case alone (`Icon` beside `icon`), so a name
   that could be two, or one already given by its own name or by another spelling, is none (`key` null), and `alike` says
   the names it was told from. */
function propsGiven(m, withProps) {
  const low = (x) => String(x).toLowerCase(), names = new Map(Object.entries(m.props || {}).map(([k, q]) => [String(q.figma || k), k]));
  const all = Object.entries(withProps || {}).map(([k, v]) => ({ name: propNamed([...names.keys()], k) ?? k, v })), given = new Set(all.map((x) => x.name));
  return all.map(({ name, v }) => {
    if (names.has(name)) return { name, v, key: names.get(name) };
    const alike = [...names.keys()].filter((n) => low(n) === low(name)), rival = [...given].some((n) => n !== name && low(n) === low(name));
    return alike.length === 1 && !rival ? { name, v, key: names.get(alike[0]) } : { name, v, key: null, alike };
  });
}
/* What an instance's props say that its component's contract does not hold (a component changed since the instance was
   placed), each [prop, value, why]: propsAt passes such a prop over and finds no variant for such a value. */
function unheldProps(m, withProps = {}) {
  return propsGiven(m, withProps).flatMap(({ name, v, key, alike }) => {
    const q = key && m.props[key];
    if (q && (heldValue(q, v) !== undefined || v === undefined)) return [];
    return [[name, v, q ? 'which holds no such value' : alike.length ? `where only letter case tells it from ${alike.join(', ')}, and which it is is not stated` : 'which holds no such prop']];
  });
}

/* An instance's props (`with`, by Figma's names; an enum by Figma's own spelling of its value) as its component's own
   values, every other prop at its variant default: what expand() takes. atProps's, shared with from-code's wordsOf. */
function propsAt(m, withProps = {}) {
  const vals = { ...variantDefaults(m) };
  for (const { v, key: mk } of propsGiven(m, withProps)) {
    if (!mk) continue;
    const q = m.props[mk], held = heldValue(q, v);
    vals[mk] = held !== undefined ? held : q.type === 'enum' ? kebab(String(v)) : q.type === 'boolean' ? false : v;
  }
  return vals;
}

/* A component as one of its instances draws it: its contract expanded at the instance's props (`with`, by Figma's
   names; an enum by Figma's own spelling of its value), each text prop's placeholder its words there, else the
   prop's default. One reading for derive (an instance's insides held to it) and to-code (what a placed icon draws in). */
function atProps(m, withProps = {}) {
  const M = expand(m, propsAt(m, withProps)), given = propsGiven(m, withProps);
  const words = (t) => {
    const r = /^\{(.+)\}$/.exec(t || ''), q = r && m.props[r[1]];
    if (!q) return t;
    const w = given.find((x) => x.key === r[1]);
    return w ? w.v : q.default ?? t;
  };
  for (const [k, x] of Object.entries(M)) if (x && typeof x.content === 'string') M[k] = { ...x, content: words(x.content) };
  return M;
}

/* A lookup of components' contracts by name, for derive's `mains`: each derived once, from its own spec, without
   `mains` itself (a component is held to its own component's reading as that reading stands). `specs` maps a name
   to its stored spec. */
/* A library's components by name, as every reader looks one up: its whole name in any case, and none where two share
   a name (a web and a mobile Button). `contracts` is a list of contracts. */
function byComponentName(contracts, { written } = {}) {
  const low = (x) => String(x).toLowerCase(), count = {};
  for (const c of contracts) count[low(c.component)] = (count[low(c.component)] || 0) + 1;
  const by = new Map(contracts.filter((c) => count[low(c.component)] === 1).map((c) => [low(c.component), c]));
  const byKey = keyIndex(contracts.map((c) => [c.folder || c.component, c.figma && c.figma.key, c]));
  // by its key where one is given and held; else by name, never the one a key says it is not
  const found = (name, key = null) => (key && byKey.get(key)) || [by.get(low(name)) || null].filter((c) => c && keyMatches(c.figma && c.figma.key, key))[0] || null;
  // whether the snapshot recorded what props drive (its links, plugin 0.50.0 on): some text or swap of the library says so
  found.linked = contracts.some((c) => Object.values(c.props || {}).some((q) => (q.sets || []).length || (q.swaps || []).length));
  // (and the library's token build, the names it writes per collection, as a test (writtenOf): ownStyling's rule for a
  // binding from another collection, wherever these mains are handed)
  // (unsaid, the build the contracts were read under: the names it writes per collection their library settings record,
  // projects.cjs librarySettingsFor's prefixedTokens, so every reader that builds mains from loaded contracts is held alike)
  const recorded = written !== undefined ? written : writtenOf([...new Set(contracts.flatMap((c) => ((c && c[Symbol.for('toolkit.librarySettings')]) || {}).prefixedTokens || []))].sort());
  if (recorded) found.written = recorded;
  // (and the colour each icon it holds no contract for draws its glyph in, as the contracts placing it record: ownGlyphOf)
  found.glyphOf = (name, key = null, w = null) => placedGlyphIn(contracts, name, key, w);
  // (and at its set's own defaults, for a mark that states no props: defaultGlyphIn)
  found.glyphDefault = (name, key = null) => defaultGlyphIn(contracts, name, key);
  return found;
}
function mainsFrom(specs, known = [], optionsOf = () => ({}), shared = []) {
  const done = new Map(), threw = new Map(), low = (x) => String(x).toLowerCase();
  // (a name two specs share, a web and a mobile Button, is no one component: left unresolved, its instances kept whole;
  // `shared`, the names the caller dropped as two folders' already, are said the same way)
  // (`specs` is keyed by name, or by folder where two of a library's share one: a spec's own name is its name, the entry's
  // key what optionsOf is asked for, and two of one name are each found by key alone)
  const entries = Object.entries(specs), nameOf = (n, sp) => low((sp && sp.name) || n);
  const sharedLow = shared.map(low);
  // (`prefer`, the entries of the placer's own file: a name or key two files' components share is its own file's where
  // that file holds one alone, as Figma resolves a name inside its file first; else unresolved, by name and by key)
  const view = (prefer) => {
    const count = {}, own = {};
    for (const [n, sp] of entries) { count[nameOf(n, sp)] = (count[nameOf(n, sp)] || 0) + 1; if (prefer && prefer(n)) own[nameOf(n, sp)] = (own[nameOf(n, sp)] || 0) + 1; }
    const unique = (n, sp) => (own[nameOf(n, sp)] ? own[nameOf(n, sp)] === 1 && prefer(n) : count[nameOf(n, sp)] === 1);
    const twice = new Set([...Object.keys(count).filter((n) => count[n] > 1 && own[n] !== 1), ...sharedLow]);
    const byName = new Map(entries.filter(([n, sp]) => unique(n, sp)).map(([n, sp]) => [nameOf(n, sp), [n, sp]]));
    const byKey = keyIndex(entries.map(([n, sp]) => [n, sp && sp.key, [n, sp]]), prefer);
    // (whether a name is unresolved because two specs share it: a reader that says why it has no main asks)
    // by its key where one is given and held; else by its whole name only (Icons/Close is not this library's Close), and
    // never a component the key says it is not (an icon named Checkbox is not the Checkbox set)
    const hitOf = (name, key) => {
      const named = byName.get(low(name));
      return (key && byKey.get(key)) || (named && keyMatches(named[1].key, key) ? named : null);
    };
    const main = (name, key = null) => {
      const hit = hitOf(name, key);
      if (!hit) return null;
      if (!done.has(hit[0])) { try { done.set(hit[0], derive(hit[1], known, optionsOf(hit[0]))); } catch (e) { done.set(hit[0], null); threw.set(hit[0], String((e && e.message) || e)); } }
      return done.get(hit[0]);
    };
    // (`failed`: what its derive threw, for a component held and not read, so it is never said as one not held; else null)
    const failed = (name, key = null) => { const hit = main(name, key) ? null : hitOf(name, key); return (hit && threw.get(hit[0])) || null; };
    // (`twice`: the folders that share the key it was asked by, where that leaves it unresolved; else null)
    const heldTwice = (name, key = null) => (key && !hitOf(name, key) ? byKey.twice(key) : null);
    return Object.assign(main, { failed, twice: heldTwice, shared: (name) => twice.has(low(name)), prefer: (p) => view(p) });
  };
  return view(null);
}

// the constraints under which a layer's far edge is stated whatever its parent's sizing (derive, `far`; oracle-figma.mjs reads the same)
const FAR_KEPT = new Set(['stretch', 'max', 'center']);
/* `known` is every stored component name, so an instance of `Table - Cell / Fill`
   resolves to that set and not to `Table - Cell` (graph.cjs nameOf). */
// the contracts derived here without `mains` (mainsFrom's): their instances' styling is as walked, never pruned to
// their components' (placedAs)
const RAW = new WeakSet();
// an instance as mains looked it up: its component's name, and its key where it has one (`Box#k1`), since mains resolve
// by key first and refuse a name of another key
const walkedAs = (e) => (e.key ? `${e.component}#${e.key}` : e.component);
function derive(stored, known = [], options = {}) {
  // a part turned a quarter is said in its own axes only where code draws it in a wrapper (to-code.mjs turnedParts, one
  // rule for the contract, the code and the drawing): found on the contract said without the swap, then said again
  // (each read under its library's settings, where deriveOptions gives them: projects.cjs recordSettings)
  const recorded = (c) => (options.settings ? require('../snapshot/projects.cjs').recordSettings(c, options.settings) : c);
  return underBuild(options.prefixedTokens, () => {
    // (a contract's layer ids, PART_OF_ID, kept on the one recordSettings hands back)
    const kept = (c) => { const r = recorded(c); if (r !== c) for (const W of [PART_OF_ID, OVERRIDDEN, RELEASE_OF]) if (W.has(c)) W.set(r, W.get(c)); return r; };
    const first = kept(deriveWith(stored, known, options, null));
    const turned = turnedOf(first);
    const out = turned.size ? kept(deriveWith(stored, known, options, turned)) : first;
    if (!options.mains) RAW.add(out);
    return out;
  });
}
const turnedOf = (contract) => require('./to-code.mjs').turnedParts(contract);
/* Which component each placed instance's swap puts in, by key, as the walk found it (derive's `swapKeys`, filled for a
   drawing, never the contract: a reading from code names a swap by its component alone). A swap's value is its
   component's last name ("settings" for Icons/settings), which two components of a library can share; the instance
   swapped in below the placed one carries the key of the one the design put there. Into `out` (a Map): the part's id →
   { prop: { value: key } }, a value whose layers below name two keys, or whose part takes two keys for it across the
   variants, null (no key known: the drawing falls back to the name). Only the props its main's contract types as swaps
   (`mains`, type instance): an instance whose main the store does not hold says no key, and is swapped by name; one whose
   main's name two folders share says why, as `$unkeyed`. */
function swapKeysOf(trees, known, mains, out) {
  for (const t of trees) for (const { node, segs } of t.list) {
    if (!node || node.type !== 'INSTANCE' || !node.props || !(node.children || []).length || !mains) continue;
    const main = nameOf(node.instanceOf, known), m = mains(main, node.instanceOfKey || null);
    // (a main two folders share is no one component: no swap of it is typed, so none is keyed, and the drawing says so
    // at each swap it then draws by name)
    if (!m && typeof mains.shared === 'function' && mains.shared(main)) { out.set(idOf(segs), { ...(out.get(idOf(segs)) || {}), $unkeyed: `its main's name, ${main}, is two folders'` }); continue; }
    const swaps = Object.entries((m && m.props) || {}).filter(([, q]) => q && q.type === 'instance').map(([pk, q]) => q.figma || pk), figmas = figmaNames(m && m.props);
    if (!swaps.length) continue;
    const below = [];
    const look = (n) => { for (const c of n.children || []) { if (c.type === 'INSTANCE' && typeof c.instanceOf === 'string' && c.instanceOfKey) below.push([nameOf(c.instanceOf, known), c.instanceOfKey]); look(c); } };
    look(node);
    if (!below.length) continue;
    const id = idOf(segs), mine = out.get(id) || {};
    for (const [k, v] of Object.entries(saidOnce(node, node.props))) {
      if (typeof v !== 'string' || !v || !swaps.includes(propNamed(figmas, k, true))) continue;
      const keys = [...new Set(below.filter(([n]) => n === v || n.endsWith(`/${v}`)).map(([, key]) => key))];
      if (!keys.length) continue;
      const byValue = mine[k] || (mine[k] = {}), key = keys.length === 1 ? keys[0] : null;
      byValue[v] = v in byValue && byValue[v] !== key ? null : key;
    }
    if (Object.keys(mine).length) out.set(id, mine);
  }
  return out;
}
/* The parts the library drew as groups (derive's `groups`, filled for a drawing, never the contract: code has no group,
   and the contract keeps a layer's kind, not its type), by id, per variant: into `out` (a Map), the variant's `when` as
   JSON → its ids (a Set), as `found` keys them; a tree flipped from a variant (a boolean's) is that variant's. A part a
   group in one variant and a frame in another is a group in the first alone. (One only a flipped tree holds, shown where
   its boolean is on, is filed under its variant: a drawing draws each variant with every boolean on, so no finer key
   exists to file it by.) A group inside a placed instance is that component's, which a drawing finds rather than
   draws, so none there. */
function groupsOf(trees, out) {
  for (const t of trees) {
    let base = t; for (let n = 0; base.from != null && base.from >= 0 && trees[base.from] && n < 50; n++) base = trees[base.from];
    const at = new Map(t.list.map((x) => [keyOf(x.segs), x.node])), key = JSON.stringify(base.when || {});
    for (const { node, segs } of t.list) if (node && node.type === 'GROUP' && !segs.slice(0, -1).some((_, i) => (at.get(keyOf(segs.slice(0, i + 1))) || {}).type === 'INSTANCE')) { if (!out.has(key)) out.set(key, new Set()); out.get(key).add(idOf(segs)); }
  }
  return out;
}
/* What the walk recorded of each part's layer, by id, per variant (derive's `records`, filled for a drawing, never the
   contract: code has no node id): the layer's node id (`id`, snapshot 0.135.0 on: inside an instance Figma's
   `I<instance>;<layer>`, in a flipped tree the component's own layer's), its explicit modes by collection and mode id
   (`modeIds`), an instance's swaps by component id and key (`swaps`), its scale (`scaleFactor`) and its main's id
   (`instanceOfId`, the set's where the main is a variant), each only where the
   walk wrote it. Into `out` (a Map), the variant's `when` as JSON → (part id → record), as groupsOf files them: a tree
   flipped from a variant (a boolean's) is that variant's, its layers the component's own by id. A part two layers of one
   variant answer to with different records is null there (which one is not stated: the drawing refuses it). */
function recordsOf(trees, out) {
  const FIELDS = ['id', 'modeIds', 'swaps', 'scaleFactor', 'instanceOfId'];
  for (const t of trees) {
    let base = t; for (let n = 0; base.from != null && base.from >= 0 && trees[base.from] && n < 50; n++) base = trees[base.from];
    const key = JSON.stringify(base.when || {});
    if (!out.has(key)) out.set(key, new Map());
    const at = out.get(key);
    for (const { node, segs } of t.list) {
      if (!node) continue;
      const rec = Object.fromEntries(FIELDS.filter((f) => node[f] !== undefined).map((f) => [f, node[f]]));
      const id = idOf(segs);
      if (!at.has(id)) at.set(id, rec);
      else if (at.get(id) && JSON.stringify(at.get(id)) !== JSON.stringify(rec)) at.set(id, null);
    }
  }
  return out;
}
/* The frames whose stored state only Figma's legacy auto layout holds (derive's `legacy`, filled for a drawing, never the
   contract: code has no layout version, and the plugin API reads and sets none): a frame laid out, not wrapping, fixed on an
   axis or hugging it with no layer shown, stored smaller than its padding there, which a frame of the new version cannot be
   (figma-fact:fixed-size-clamped-to-padding); or one spacing its children between, one layer shown in its flow, stored
   centred on the flow, which the new version places at the start (figma-fact:space-between-lone-child-stored-centred); or
   one spacing two or more between that overrun it, stored overlapping, which the new version stacks from the start
   (figma-fact:space-between-overrun-stored-overlapped); or one sharing its room equally among layers filling it whose inside
   strokes differ along the flow, which the new version shares unequally (figma-fact:fill-share-counts-inside-stroke); or one whose centre-stroked lines the stored height gives room (figma-fact:line-stroke-room-not-drawable).
   Into `out` (a Map): the variant's `when` as JSON → its ids (a Set), as groupsOf keys them, and under `$seeds` (an array,
   in the order met) each such frame of a variant itself (no boolean's flipped copy, nothing inside an instance) as the
   drawing finds it in the library's file: the variant's name and the place among its parent's children (`index`) of each
   layer from the variant down, with their names (none: the variant itself, a component's own frame). */
function legacyOf(trees, out) {
  const AX = [['w', 0, 3, 1], ['h', 1, 0, 2]], shown = (n) => (n.children || []).filter((c) => c && c.visible !== false && !c.absolute);
  const below = (n) => !!n.layout && !n.wrap && Array.isArray(n.pad) && AX.some(([f, i, a, b]) => {
    const sizing = String(n.sizing || '').split('/')[i], sum = n.pad[a] + n.pad[b];
    return (sizing === 'FIXED' || (sizing === 'HUG' && !shown(n).length)) && typeof n[f] === 'number' && typeof sum === 'number' && n[f] < sum - 0.01;
  });
  const centred = (n) => {
    if (!n.layout || n.wrap || String(n.align || '').split('/')[0] !== 'SPACE_BETWEEN' || !Array.isArray(n.pad)) return false;
    const kids = shown(n); if (kids.length !== 1) return false;
    const [f, xy, , a, b] = n.layout === 'HORIZONTAL' ? ['w', 'x', 0, 3, 1] : ['h', 'y', 1, 0, 2], k = kids[0];
    if (![n[f], k[f], k[xy], n.pad[a], n.pad[b]].every((v) => typeof v === 'number')) return false;
    const mid = n.pad[a] + (n[f] - n.pad[a] - n.pad[b] - k[f]) / 2;
    return Math.abs(k[xy] - mid) < 0.01 && Math.abs(k[xy] - n.pad[a]) >= 0.01;
  };
  // (or one spacing its children between, two or more shown in its flow that overrun it there, stored with the first at
  // its start and the last at its end, overlapping: the new version stacks them from the start, the legacy one spaces them
  // by the negative room (figma-fact:space-between-overrun-stored-overlapped); a layer's extent there its box as drawn,
  // a turned line's included)
  const overrun = (n) => {
    if (!n.layout || n.wrap || String(n.align || '').split('/')[0] !== 'SPACE_BETWEEN' || !Array.isArray(n.pad)) return false;
    const kids = shown(n); if (kids.length < 2) return false;
    const [f, xy, a, b] = n.layout === 'HORIZONTAL' ? ['w', 'x', 3, 1] : ['h', 'y', 0, 2], box = (k) => (k.visual && typeof k.visual[f] === 'number' ? k.visual : k);
    if (![n[f], n.pad[a], n.pad[b]].every((v) => typeof v === 'number') || !kids.every((k) => typeof box(k)[f] === 'number' && typeof box(k)[xy] === 'number')) return false;
    const sum = kids.reduce((t, k) => t + box(k)[f], 0), first = box(kids[0]), last = box(kids.at(-1));
    return sum > n[f] - n.pad[a] - n.pad[b] + 0.01 && Math.abs(first[xy] - n.pad[a]) < 0.01 && Math.abs(last[xy] + last[f] - (n[f] - n.pad[b])) < 0.01;
  };
  // (or one sharing its room among two or more layers filling its flow, stored at equal shares, where those layers' inside
  // strokes, painted and not in layout, are of unequal weights along the flow: the new version adds each layer's to its
  // share, the legacy one shares the room equally (figma-fact:fill-share-counts-inside-stroke))
  const strokeAlong = (k, f) => (Array.isArray(k.strokes) && k.strokes.length && k.strokeAlign === 'INSIDE' && k.strokesInLayout !== true && Array.isArray(k.strokeSides) ? (f === 'w' ? k.strokeSides[1] + k.strokeSides[3] : k.strokeSides[0] + k.strokeSides[2]) : 0);
  const fillShared = (n) => {
    if (!n.layout || n.layout === 'GRID' || n.wrap) return false;
    const [f, i] = n.layout === 'HORIZONTAL' ? ['w', 0] : ['h', 1];
    const fills = shown(n).filter((k) => String(k.sizing || '').split('/')[i] === 'FILL' && typeof k[f] === 'number');
    if (fills.length < 2 || fills.some((k) => Math.abs(k[f] - fills[0][f]) >= 0.01)) return false;
    const s = fills.map((k) => strokeAlong(k, f));
    return s.every((x) => typeof x === 'number' && Number.isFinite(x)) && s.some((x) => Math.abs(x - s[0]) >= 0.01);
  };
  // (or one hugging its height, including strokes in layout, holding only unturned centre-stroked lines, stored taller than
  // its padding: the new version counts no centre stroke in layout, so it is its padding's height there
  // (figma-fact:line-stroke-room-not-drawable); the legacy one gave the stroke's half room)
  const lineRoom = (n) => !!n.layout && String(n.sizing || '').split('/')[1] === 'HUG' && n.strokesInLayout === true && (n.children || []).length > 0 && Array.isArray(n.pad)
    && n.children.every((c) => c && c.type === 'LINE' && c.h === 0 && c.strokeAlign === 'CENTER' && !c.rotation) && typeof n.h === 'number' && n.h > n.pad[0] + n.pad[2] + 0.01;
  if (!out.has('$seeds')) out.set('$seeds', []);
  const seeds = out.get('$seeds');
  for (const t of trees) {
    let base = t; for (let n = 0; base.from != null && base.from >= 0 && trees[base.from] && n < 50; n++) base = trees[base.from];
    const at = new Map(t.list.map((x) => [keyOf(x.segs), x.node])), key = JSON.stringify(base.when || {}), own = t.from == null || t.from < 0;
    for (const { node, segs } of t.list) {
      if (!node || node.type !== (segs.length ? 'FRAME' : 'COMPONENT') || !(below(node) || centred(node) || overrun(node) || fillShared(node) || lineRoom(node))) continue;
      const up = segs.slice(0, -1).map((_, i) => at.get(keyOf(segs.slice(0, i + 1))) || {});
      if (up.some((u) => u.type === 'INSTANCE')) continue;
      if (!out.has(key)) out.set(key, new Set());
      out.get(key).add(idOf(segs));
      const chain = segs.length ? [...up, node] : [];
      if (own && chain.every((c) => Number.isInteger(c.index)) && !seeds.some((x) => x.variant === t.tree.name && x.at.join() === chain.map((c) => c.index).join())) seeds.push({ variant: t.tree.name, at: chain.map((c) => c.index), names: chain.map((c) => c.name) });
    }
  }
  return out;
}
const partsOf = (trees) => {
  const partOf = new Map();
  for (const t of trees) for (const { node, segs } of t.list) if (node && typeof node.id === 'string' && !partOf.has(node.id)) partOf.set(node.id, idOf(segs));
  return partOf;
};
/* The part each recorded layer id of a stored spec is, as its contract names it, with nothing else derived: how a judge
   pairs a part with Figma's own layer (oracle-figma.mjs addressParts). Empty for a walk that recorded no id (before 0.135.0). */
function partsById(stored) {
  const was = SAID;
  SAID = { gaps: new Map(), variants: new Set() };
  try { return partsOf(read(stored).trees); } finally { SAID = was; }
}
function deriveWith(...args) {
  const was = SAID;
  SAID = { gaps: new Map(), variants: new Set() };
  try { const contract = deriveBody(...args), said = saidOf(SAID); if (said) contract.unstated = said; return contract; } finally { SAID = was; }
}
/* What the walk reads of a layer from each release on, by the walk's own keys: absent in an older snapshot, each is unread,
   never its default (`release`, the snapshot's own, as its _meta says it, null where it states none; a caller that gives
   none is told nothing). Each release is the changelog's, checked against the walk's code at each version; a key the contract
   never holds (outline, exports, place, variables) is not named. A key
   the walk gains is held here by test-contract.mjs, which reads the walk's code (spec-keys.mjs walkKeys); a value it gains
   under a key it had, the walk's keys do not show: blendMode's NORMAL, written with its value. */
const FACTS = require('./walk-releases.json').facts;
const SINCE = new Map(Object.entries(FACTS).flatMap(([r, keys]) => keys.map((k) => [k, r])));
// A locked proportion, the guides or the scrolling direction the component's part has and this layer has not: the walk
// records each wherever a layer has it, so the instance cleared it, said none; unsaid, it would be the component's.
// (so: what Figma and the contract call by one name, and a release began recording; and a hidden fill, the contract's own)
const DATED = [...Object.keys(FIELD_OF).filter((k) => FIELD_OF[k].includes(k) && SINCE.has(k)), 'hiddenFills'];
// whether a walk of this release writes the key: any does one FACTS does not date; `null`, a snapshot that states no
// release, is known to write none of the dated; undefined, a caller that gives none, is told nothing and asks nothing
const records = (release, key) => release === undefined || !SINCE.has(key) || (release !== null && !versionLess(release, SINCE.get(key)));
function deriveBody(stored, known, { stateAxis: libraryAxis = HOUSE.stateAxis || null, settings = null, pointerStates = HOUSE.pointerStates || [], mains = null, found = null, cut = null, ownCut = null, swapKeys = null, groups = null, legacy = null, records = null, modeAxes = [], release = undefined } = {}, turned = null) {
  if (SAID) SAID.release = release;
  if (release === null) gap('root', 'walk-release', 'the snapshot states no release of the walk that took it, so no absence of a field a later release began recording can be told from Figma\'s default');
  const later = release ? Object.entries(FACTS).filter(([r]) => versionLess(release, r)) : [];
  if (later.length) gap('root', 'walk-release', `walked at ${release}, before the walk read ${later.map(([r, facts]) => `${facts.join(', ')} (${r})`).join('; ')}: one absent here is unread, not Figma's default`);
  // (a component that spells its state axis otherwise says so in its library's settings, variants.stateAxes)
  const stateAxis = require('../snapshot/projects.cjs').stateAxisIn({ stateAxis: libraryAxis, stateAxes: (settings || {}).stateAxes }, stored.name);
  const pointer = new Set(pointerStates.map(kebab));
  const { spec, trees, hides, characters } = read(stored);
  if (swapKeys) swapKeysOf(trees, known, mains, swapKeys);
  if (groups) groupsOf(trees, groups);
  if (legacy) legacyOf(trees, legacy);
  if (records) recordsOf(trees, records);
  const figmaProps = spec.props || {};
  const L = spec.links || {};
  const flat = anatomies(trees, characters, known, L, mains, found, modeAxes, figmaProps, turned, cut, ownCut);
  const addresses = new Map();
  for (const t of trees) for (const e of t.list) addresses.set(keyOf(e.segs), e.segs);
  const base = flat[0];

  // props: an enum's default is the default variant's value, a boolean's the
  // opposite of the value its walked trees were flipped to
  const props = {};
  for (const [p, t] of Object.entries(figmaProps)) {
    const id = propId(figmaProps, p);
    // drawn as False/True variants, said so: the invalid list, folded, need not name it
    // (and Figma's spelling and order of its two options where they are not False, True: isDisabled=false)
    if (isFlag(t)) props[id] = { type: 'boolean', default: valueFor(figmaProps, p, base.when[p] ?? 'False'), axis: true, ...(t.join() === 'False,True' ? {} : { figmaValues: [...t] }) };
    else if (Array.isArray(t)) {
      props[id] = { type: 'enum', values: valueIds(t), default: valueFor(figmaProps, p, base.when[p] ?? t[0]) };
      // Figma's spelling of each, which the kebab-case values lose (Primary, Icon only) or the house's would change (lg)
      props[id].figmaValues = [...t];
      if (stateAxis && p === stateAxis) { props[id].role = 'interaction'; props[id].pointer = props[id].values.filter((v) => pointer.has(v)); }
    } else if (t === 'BOOLEAN') {
      const flipped = flat.find((f) => p in f.when);
      props[id] = { type: 'boolean', ...(flipped && { default: !valueFor(figmaProps, p, flipped.when[p]) }) };
      // (its tree is named by the value it was flipped to, the other one its default; no tree, no word of either)
      if (!flipped) gap(`props.${id}.default`, 'boolean-default', 'the walk flips no tree for this boolean, and its default is read from the tree');
    } else if (t === 'TEXT') {
      // (its default is the property's defaultValue, as the walk records it (snapshot DEFAULTS_RELEASE on); a walk before it, or a
      // default bound to a variable, records none: left unwritten, a gap, never the words a layer holds in the default
      // variant, which no document says are it (no-guess, toolkit-standard §D 15))
      const td = spec.textDefaults && spec.textDefaults[p];
      props[id] = { type: 'string', ...(typeof td === 'string' ? { default: td } : {}) };
      if (typeof td !== 'string') gap(`props.${id}.default`, 'text-default', `the walk records no default for this text property (its defaultValue, recorded from snapshot ${DEFAULTS_RELEASE} unless bound to a variable)`);
    }
    else if (t === 'INSTANCE_SWAP') props[id] = { type: 'instance' };
    else if (t === 'SLOT') props[id] = { type: 'slot', ...(spec.slots && spec.slots[p] ? { settings: spec.slots[p].settings, preferred: spec.slots[p].preferred, ...preferredTypesOf(spec.slots[p]), ...(spec.slots[p].description ? { description: spec.slots[p].description } : {}) } : {}) };
    else props[id] = { type: String(t).toLowerCase() };
    props[id].figma = p;
    // what the prop drives: a boolean the layers its trees add, or, on by
    // default, the layers they hide; a text or a swap the layers the plugin
    // links it to (0.50.0 on)
    if (t === 'BOOLEAN') {
      const own = [...addresses.values()].filter((segs) => segs.length && segs.at(-1).endsWith(`#${p}`)).map(idOf);
      const gone = [...((hides[p] || new Map()).values())].map(idOf);
      const shows = [...new Set([...own, ...gone])];
      if (shows.length) props[id].shows = shows;
    }
    const l = L[p];
    if (l && l.kind !== 'visible') {
      const want = new Set(l.layers.map((at) => keyOf([].concat(at))));
      const hit = [...addresses.values()].filter((segs) => want.has(keyOf(segs)) || want.has(plain(segs))).map(idOf);
      if (hit.length) props[id][{ characters: 'sets', mainComponent: 'swaps' }[l.kind]] = [...new Set(hit)];
    }
  }
  // the description is guidance, the docs' and the designer's: Curtis and Pitre both leave it out

  const defaults = variantDefaults({ props });
  const whenOf = (w) => ({ ...defaults, ...Object.fromEntries(Object.entries(w).filter(([p]) => p in figmaProps).map(([p, v]) => [propId(figmaProps, p), valueFor(figmaProps, p, v)])) });
  const rows = flat.map((f) => ({ when: whenOf(f.when), d: delta(base.anatomy, f.anatomy), anatomy: f.anatomy }));

  // layers, read the way a grid is read: what one prop value changes with
  // every other prop at its default, then what a pair changes on top of its
  // two layers, then a trio on top of those (an icon's colour for Secondary
  // and Danger together, at every size and state), each from the variant that
  // has exactly those values; what is left is per combination. Fitted on the drawn variants, so expand() is
  // exact for every one of them (selfCheck).
  const contract = { contract: SHAPE, component: spec.name, figma: { name: spec.figmaName || spec.name, ...(spec.key ? { key: spec.key } : {}), id: spec.id }, props, anatomy: base.anatomy, variants: [] };
  // (each layer's node id, in every tree read, to the part it is: PART_OF_ID, for an instance of this component)
  PART_OF_ID.set(contract, partsOf(trees));
  RELEASE_OF.set(contract, release);
  // (and each tree's overrides, by part, at the props it was drawn at: OVERRIDDEN, for overriddenAt)
  OVERRIDDEN.set(contract, rows.map((r, i) => ({ when: r.when, tree: (trees[i].list.find(({ segs }) => !segs.length) || trees[i].list[0] || {}).node, by: new Map(trees[i].list.filter(({ node }) => node && Array.isArray(node.overrides) && node.overrides.length).map(({ node, segs }) => [idOf(segs), node.overrides])) })));
  const off = (r) => Object.keys(defaults).filter((k) => r.when[k] !== defaults[k]);
  for (const size of [1, 2, 3]) {
    for (const r of rows.slice(1)) {
      const moved = off(r);
      if (moved.length !== size) continue;
      const when = Object.fromEntries(moved.map((k) => [k, r.when[k]]));
      const d = delta(expand(contract, r.when), r.anatomy);
      if (!empty(d)) contract.variants.push({ when, ...d });
    }
  }
  // what is left per combination, as entries that stack (expand applies every one that holds, the more specific last):
  // each said at the variant's props and the booleans its own tree flips, so the variant Figma draws with its booleans
  // as it likes (all on, to show every layer, which no walked tree, each flipping one, records) takes what each tree
  // leaves; a variant's own tree first, then each flip's on top of it. A boolean no tree of the row flips is left out,
  // but where what is left touches it, that much is pinned to its value there, in an entry of its own: an add of a layer
  // it shows (or one under it) would show it with the boolean off; a field its own entries set on another layer, or a
  // layer they add or remove, would undo what it does at its other value. A field on its own layers ties nothing: where
  // it hides them there is nothing to set
  const loose = Object.keys(props).filter((p) => props[p].type === 'boolean' && !props[p].axis);
  const under = (id, top) => id === top || id.startsWith(top + '/');
  const shown = (p, id) => (props[p].shows || []).some((x) => under(id, x));
  const ownOf = (p) => contract.variants.filter((v) => !v.combination && p in v.when).flatMap((v) => [...Object.keys(v.set || {}), ...Object.keys(v.add || {}), ...(v.remove || [])]);
  const pins = (p, own, kind, k) => (kind === 'set' ? own.includes(k) && !shown(p, k.slice(0, k.lastIndexOf('.'))) : kind === 'add' ? shown(p, k) || own.includes(k) : own.includes(k));
  const flips = (r) => loose.filter((p) => r.when[p] !== defaults[p]);
  for (const r of [...rows.slice(1).filter((x) => !flips(x).length), ...rows.slice(1).filter((x) => flips(x).length)]) {
    if (off(r).length <= 3) continue;
    const rest = delta(expand(contract, r.when), r.anatomy);
    if (empty(rest)) continue;
    const at = Object.fromEntries(Object.entries(r.when).filter(([p]) => !loose.includes(p) || flips(r).includes(p)));
    const owns = new Map(loose.filter((p) => !(p in at)).map((p) => [p, ownOf(p)]));
    const groups = new Map();
    const put = (kind, k, v) => {
      const pinned = [...owns].filter(([p, own]) => pins(p, own, kind, k)).map(([p]) => p);
      const when = { ...at, ...Object.fromEntries(pinned.map((p) => [p, r.when[p]])) }, key = j(when);
      if (!groups.has(key)) groups.set(key, { when, set: {}, add: {}, remove: [], combination: true });
      const g = groups.get(key);
      if (kind === 'set') g.set[k] = v; else if (kind === 'add') g.add[k] = v; else g.remove.push(k);
    };
    for (const [k, v] of Object.entries(rest.set)) put('set', k, v);
    for (const [k, v] of Object.entries(rest.add)) put('add', k, v);
    for (const k of rest.remove) put('remove', k);
    contract.variants.push(...groups.values());
  }
  // a part placed at a point, at the combinations of several booleans no walked tree draws (each flips one), where a
  // boolean among them moves it (untakenPlaces): the variant's own point where they empty the hugging frame it is (Figma
  // keeps that frame at its component's size), else placeUnrecorded, never a point composed from the trees
  // (each combination expanded once while the contract stands: many parts share one, and every write clears it)
  const expanded = new Map(), expandAt = (at) => { const key = j(at); if (!expanded.has(key)) expanded.set(key, expand(contract, at)); return expanded.get(key); };
  for (const { at, k, absolute } of untakenPlaces(rows, flat, trees, props)) {
    const now = expandAt(at)[k] || {};
    if (absolute ? j(now.absolute) === j(absolute) && !now.placeUnrecorded : now.placeUnrecorded && now.absolute == null) continue;
    // (said at its variant's axis values and the booleans off-default there, never at those booleans alone, which would
    // hold in every variant)
    const keys = Object.keys(at).filter((p) => at[p] !== defaults[p] || (props[p] && (props[p].axis || props[p].type !== 'boolean')));
    const set = absolute ? { [`${k}.absolute`]: absolute, ...(now.placeUnrecorded && { [`${k}.placeUnrecorded`]: null }) } : { [`${k}.absolute`]: null, [`${k}.placeUnrecorded`]: true };
    expanded.clear();
    if (keys.length <= 3) { contract.variants.push({ when: Object.fromEntries(keys.map((p) => [p, at[p]])), set, add: {}, remove: [] }); continue; }
    // (an entry at this very combination: named by every prop, the most specific there, so its place is the one drawn)
    const hit = contract.variants.find((v) => v.combination && Object.keys(v.when).length === Object.keys(at).length && Object.entries(v.when).every(([p, x]) => at[p] === x));
    if (hit) hit.set = { ...hit.set, ...set }; else contract.variants.push({ when: at, set, add: {}, remove: [], combination: true });
  }
  for (const v of contract.variants) { if (!Object.keys(v.set).length) delete v.set; if (!Object.keys(v.add).length) delete v.add; if (!v.remove.length) delete v.remove; }

  // the variant-axis combinations the grid leaves out, where there are few enough to list; past that, the ones it draws
  // (layers.mjs drawnIn, which every reader asks)
  const axes = Object.entries(figmaProps).filter(([, t]) => Array.isArray(t)).map(([p]) => propId(figmaProps, p));
  const domains = axes.map((k) => [k, props[k].type === 'boolean' ? [false, true] : props[k].values]);
  const total = domains.reduce((n, [, vs]) => n * vs.length, 1);
  if (axes.length > 1 && total <= 4096) {
    const drawn = new Set(rows.map((r) => j(axes.map((k) => r.when[k]))));
    const missing = [];
    const go = (i, acc) => {
      if (i === axes.length) { if (!drawn.has(j(acc))) missing.push(Object.fromEntries(axes.map((k, x) => [k, acc[x]]))); return; }
      for (const v of domains[i][1]) go(i + 1, [...acc, v]);
    };
    go(0, []);
    if (missing.length) contract.invalid = fold(missing, domains);
  } else if (axes.length > 1) Object.assign(contract, { invalid: null, drawn: fewest(rows.map((r) => r.when), domains) });
  // a part drawn only under some props' values (an icon at one size only), said once per part
  const when = partConditions(rows, props);
  if (Object.keys(when).length) contract.when = when;
  // the sizes a part hugs at in Figma while it holds only layers placed out of its flow (a slot hugging its absolute
  // backdrop, 160 by 160 in no padding): the part says the size, which code draws (hugging, it would be its padding), and
  // this says Figma hugs there, keeping it (figma-fact:empty-hug-keeps-size), so the drawing hugs as the library does.
  // Beside the parts, as clipFolded is, never on one a reading is compared by: `<id>.<width|height>`, with the
  // variant-axis combinations it holds at, folded as `invalid` is ([{}] wherever the part is sized there); not at one
  // where any tree sizes it there without hugging (a status icon's frame fixed at 16 in one status, hugging at 16 in another)
  const heldAt = (f, id) => (HELD.get(f) || new Map()).get(id) || [];
  const sized = (x, ax) => x && x[ax] != null && x[ax] !== 'hug' && x[ax] !== 'fill';
  const cell = (i) => Object.fromEntries(axes.map((k) => [k, rows[i].when[k]]));
  const hugHeld = {};
  for (const id of [...new Set(flat.flatMap((f) => [...(HELD.get(f) || new Map()).keys()]))].sort()) for (const ax of ['width', 'height']) {
    const held = new Map(), fixed = new Set();
    flat.forEach((f, i) => { if (!sized(f.anatomy[id], ax)) return; const c = cell(i); if (heldAt(f, id).includes(ax)) held.set(j(c), c); else fixed.add(j(c)); });
    const at = [...held].filter(([x]) => !fixed.has(x)).map(([, c]) => c);
    if (!at.length) continue;
    hugHeld[`${id}.${ax}`] = !fixed.size && at.length === held.size ? [{}] : fold(at, axes.map((k) => [k, props[k].type === 'boolean' ? [false, true] : props[k].values]));
  }
  if (Object.keys(hugHeld).length) contract.hugHeld = hugHeld;
  // the boxes of a fixed height whose contents already outgrow it as drawn (outgrows), beside the parts as hugHeld is:
  // each with the variant-axis combinations it does so at, folded, and, where only a boolean's flipped tree does, that
  // boolean's value with them. Two booleans turned together are no tree the walk takes, so that pair is not said
  const outgrown = {}, outgrownAt = (i, id) => i >= 0 && (OUTGROWN.get(flat[i]) || new Set()).has(id);
  for (const id of [...new Set(flat.flatMap((f) => [...(OUTGROWN.get(f) || [])]))].sort()) {
    const by = new Map();
    flat.forEach((f, i) => {
      const from = trees[i].from, flipped = from != null && from >= 0;
      if (!outgrownAt(i, id) || (flipped && outgrownAt(from, id))) return;
      const turned = flipped ? Object.fromEntries(Object.keys(props).filter((k) => !axes.includes(k) && rows[i].when[k] !== rows[from].when[k]).map((k) => [k, rows[i].when[k]])) : {};
      const k = j(turned), at = by.get(k) || by.set(k, { turned, cells: new Map() }).get(k);
      at.cells.set(j(cell(i)), cell(i));
    });
    outgrown[id] = [...by.values()].flatMap(({ turned, cells }) => {
      const drawn = new Set(rows.map((_, i) => j(cell(i))));
      return (cells.size === drawn.size ? [{}] : fold([...cells.values()], axes.map((k) => [k, props[k].type === 'boolean' ? [false, true] : props[k].values]))).map((w) => ({ ...w, ...turned }));
    });
  }
  if (Object.keys(outgrown).length) contract.outgrown = outgrown;
  // the colour each placed component the store keeps no spec of (one of the library's own icons) draws its glyph in, as the
  // walk records it on the instance left bare (its `glyph`, snapshot 0.134.0): beside the parts, never on one a reading is
  // compared by, read through the library (layers.mjs placedGlyphIn, ownGlyphOf) as a main's own glyph colour is
  const glyphs = placedGlyphs(stored, known);
  if (glyphs.length) contract.glyphs = glyphs;
  // the instances `mains` did not resolve (another library's component, or one whose main threw): no none was said of
  // them and their styling stays as walked, so a reader placing this component reads their unsaid style as cleared
  // (placedAs); every other instance's none is already said, and an unsaid style there is its component's
  if (mains) {
    // (each with the components it was walked as, by name and key: a variant whose part names a component mains resolved is not walked)
    const walked = {};
    for (const f of flat) for (const [id, e] of Object.entries(f.anatomy)) if (e && e.kind === 'instance' && e.component && (e.fillStyle === undefined || e.border === undefined)) { const m = mains(e.component, e.key); if (!m || !atProps(m, e.with).root) walked[id] = [...new Set([...(walked[id] || []), walkedAs(e)])].sort(); }
    if (Object.keys(walked).length) contract.asWalked = Object.fromEntries(Object.entries(walked).sort(([a], [b]) => (a < b ? -1 : 1)));
    // and every instance mains did not resolve, whatever it states (`open`): its layers are stated as walked, never cut to
    // their overrides (ownInsides cuts only against a component it holds), so a layer of it stating no fill has none
    // (to-figma's override clears its component's); by the components it was walked as, as asWalked says them
    const open = {};
    for (const f of flat) for (const [id, e] of Object.entries(f.anatomy)) if (e && e.kind === 'instance' && e.component) {
      const m = mains(e.component, e.key);
      if (!m || !atProps(m, e.with).root) open[id] = [...new Set([...(open[id] || []), walkedAs(e)])].sort();
      if (m) for (const [prop, v, not] of unheldProps(m, e.with)) gap(`${id} #${prop}=${v}`, 'instance-prop', `the instance is placed at ${prop}=${v} of ${e.component}, ${not}: its component is read here without it`);
      const why = !m && typeof mains.failed === 'function' && mains.failed(e.component, e.key);
      if (why) gap(`${id} (${walkedAs(e)})`, 'main-unread', `the library holds ${e.component}, and its spec could not be read (${why}): its layers here are stated as walked, as one the library does not hold`);
      const two = !m && typeof mains.twice === 'function' && mains.twice(e.component, e.key);
      if (two) gap(`${id} (${walkedAs(e)})`, 'key-twice', `its key is held by ${two.join(' and ')}, and nothing says which it is: its layers here are stated as walked, as one the library does not hold`);
    }
    if (Object.keys(open).length) contract.open = Object.fromEntries(Object.entries(open).sort(([a], [b]) => (a < b ? -1 : 1)));
    // and those of them whose clip ownGlyph folded into the icon, by the combinations it was folded at (the variant
    // axes, folded as `invalid` is: a key left out is any value; [{}] everywhere), every tree read, a boolean's too (an
    // icon only a boolean shows): unsaid, to-figma draws an icon as walked unclipped, as one the library left unclipped
    // is, and this one clips
    const foldAt = {};
    flat.forEach((f, i) => { for (const id of FOLDED.get(f) || []) (foldAt[id] = foldAt[id] || []).push(Object.fromEntries(axes.map((k) => [k, rows[i].when[k]]))); });
    const domains = axes.map((k) => [k, props[k].type === 'boolean' ? [false, true] : props[k].values]);
    // (folded wherever the icon is drawn: [{}])
    const everywhere = (id) => flat.every((f) => !(id in f.anatomy) || (FOLDED.get(f) || new Set()).has(id));
    if (Object.keys(foldAt).length) contract.clipFolded = Object.fromEntries(Object.entries(foldAt).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, at]) => [id, everywhere(id) ? [{}] : fold([...new Map(at.map((c) => [j(c), c])).values()], domains)]));
  }
  return contract;
}



/* Every stored variant, rebuilt from the contract and compared with the
   anatomy the snapshot draws: [] when the contract carries all of it. */
function selfCheck(stored, contract, known = [], options = {}) {
  return underBuild(options.prefixedTokens, () => selfChecked(stored, contract, known, options));
}
function selfChecked(stored, contract, known, options) {
  contract = contract || derive(stored, known, options);
  const { spec, trees, characters } = read(stored);
  const figmaProps = spec.props || {};
  const flat = anatomies(trees, characters, known, spec.links || {}, options.mains || null, null, options.modeAxes || [], figmaProps, turnedOf(contract));
  const bad = [], rows = [];
  for (const [i, t] of trees.entries()) {
    const when = Object.fromEntries(Object.entries(t.when).filter(([p]) => p in figmaProps).map(([p, v]) => [propId(figmaProps, p), valueFor(figmaProps, p, v)]));
    rows.push({ when: { ...variantDefaults(contract), ...when }, anatomy: flat[i].anatomy });
    const d = delta(expand(contract, when), flat[i].anatomy);
    if (!empty(d)) bad.push(`${t.tree.name}: ${[...Object.keys(d.set), ...Object.keys(d.add).map((k) => `+${k}`), ...d.remove.map((k) => `-${k}`)].slice(0, 4).join(', ')}`);
  }
  // (and the combinations no tree draws: where a part stands where untakenPlaces says, and, at each set of booleans it
  // names, in every other variant where no such entry is its own, a part placed at a point stands as one of that
  // variant's own trees places it, never as another variant's entry says)
  const untaken = untakenPlaces(rows, flat, trees, contract.props || {}, { L: spec.links || {}, figmaProps }), place = (e) => j([e.absolute ?? null, !!e.placeUnrecorded]);
  // (the contract stands here: each combination expanded once)
  const expanded = new Map(), expandAt = (at) => { const key = j(at); if (!expanded.has(key)) expanded.set(key, expand(contract, at)); return expanded.get(key); };
  const own = new Set(untaken.map((u) => `${u.i}|${u.k}|${j(u.flags)}`));
  // (a set of booleans whose parts' places a variant walks no tree for: unmeasured, never passed)
  // (on lines of their own, `unmeasured: `, which a reader counts apart from the variants the contract does not rebuild)
  for (const { at, k, missing } of UNMEASURED.get(untaken) || []) bad.push(`unmeasured: ${j(at)}: ${k}, no tree flips ${missing.join(', ')} in this variant`);
  for (const { at, k, absolute } of untaken) {
    const e = expandAt(at)[k] || {};
    if (absolute ? j(e.absolute) !== j(absolute) || e.placeUnrecorded : !e.placeUnrecorded || e.absolute != null) bad.push(`${j(at)}: ${k}.${absolute ? 'absolute' : 'placeUnrecorded'}`);
  }
  const sets = [...new Map(untaken.map((u) => [j(u.flags), u.flags])).values()];
  rows.forEach((r, i) => {
    if (trees[i].from != null && trees[i].from >= 0) return;
    const family = rows.filter((_, g) => g === i || trees[g].from === i);
    // (only sets of booleans each of which a tree of this variant flips: one it walks no tree for says nothing here)
    const flipped = new Set(family.flatMap((f) => Object.keys(f.when).filter((p) => f.when[p] !== r.when[p])));
    for (const S of sets) {
      if (!Object.keys(S).every((p) => flipped.has(p))) continue;
      const at = { ...r.when, ...S };
      if (j(at) === j(r.when)) continue;
      const got = expandAt(at);
      for (const [k, x] of Object.entries(r.anatomy)) {
        if (!x || !x.absolute || !got[k] || own.has(`${i}|${k}|${j(S)}`)) continue;
        if (!family.some((f) => f.anatomy[k] && place(f.anatomy[k]) === place(got[k]))) bad.push(`${j(at)}: ${k}.absolute (another variant's)`);
      }
    }
  });
  // (and each variant with every boolean its trees flip turned as they turn it, which no tree draws and Figma draws its
  // variant as: each boolean's own layers there as its own tree draws them, but for their order and place, which the
  // others' layers move)
  const cprops = contract.props || {}, under = (id, top) => id === top || id.startsWith(top + '/');
  const PLACED = new Set(['order', 'absolute', 'placeUnrecorded']);
  rows.forEach((r, i) => {
    if (trees[i].from != null && trees[i].from >= 0) return;
    const fl = rows.map((f, g) => [f, g]).filter(([, g]) => trees[g].from === i)
      .map(([f, g]) => [Object.keys(f.when).filter((p) => f.when[p] !== r.when[p] && cprops[p] && cprops[p].type === 'boolean' && !cprops[p].axis), g]).filter(([ps]) => ps.length === 1).map(([[p], g]) => [p, g]);
    if (new Set(fl.map(([p]) => p)).size < 2) return;
    const all = { ...r.when, ...Object.fromEntries(fl.map(([p, g]) => [p, rows[g].when[p]])) }, got = expandAt(all);
    for (const [p, g] of fl) {
      const ids = Object.keys(rows[g].anatomy).filter((id) => (cprops[p].shows || []).some((x) => under(id, x)) && rows[g].anatomy[id]);
      // (a layer its tree draws and the point lacks is said `-<id>`, where the layer it sits in is drawn there: one inside
      // a layer another boolean hides goes with it; one both draw, by the fields that differ)
      const pa = (id) => rows[g].anatomy[id].parent;
      const off = ids.filter((id) => got[id] || pa(id) == null || got[pa(id)]).flatMap((id) => (!got[id] ? [`-${id}`] : Object.keys({ ...rows[g].anatomy[id], ...got[id] }).filter((f) => !PLACED.has(f) && j(rows[g].anatomy[id][f]) !== j(got[id][f])).map((f) => `${id}.${f}`)));
      if (off.length) bad.push(`${j(all)}: ${p}'s layers not as its own tree draws them: ${off.slice(0, 4).join(', ')}`);
    }
  });
  return bad;
}

/*
 * Which stored layer each contract element is, read forward from the spec:
 * the contract's id (idOf, above) and the store's path (spec.cjs layerPaths:
 * `Content > Label`, `Aside#2`) of the same node in the same variant. The
 * parity mappings name layers by the store's path and the contract names
 * them by id; this is the one place the two meet, and it never inverts an
 * id, since two layer names can camel-case alike. One id may sit at more
 * than one path (a boolean's layer, aligned against the variant it flips
 * from, is numbered differently in its own tree), and one path may be more
 * than one id across variants; both are kept. `props` gives each prop's
 * Figma name and options under the contract's own spelling of them. `clashes`
 * lists an id two different addresses take, which no translation can undo.
 */
const loose = (key) => key.split(SEP).map((s) => s.trim().toLowerCase()).join(SEP);
function bridge(stored) {
  const { trees } = read(stored);
  const paths = {}, ids = {}, owner = {}, clashes = [];
  const add = (map, k, v) => { (map[k] = map[k] || new Set()).add(v); };
  for (const t of trees) {
    const at = new Map([[t.tree, '$root']]);
    layerPaths(t.tree, (node, p) => { at.set(node, p); });
    for (const e of t.list) {
      const id = idOf(e.segs);
      const key = keyOf(e.segs.map((s) => s.replace(/#.*$/s, '')));
      // two names one id are said as a clash, since the id cannot say which name; where they differ only in case or
      // surrounding space (`Text overflow`, `Text Overflow`, `Accordion content `) they are one part, kept at both paths;
      // otherwise (`Text-overflow`; two scripts that fold to `layer`) two layers, the second path left out
      if (owner[id] !== undefined && owner[id] !== key) {
        clashes.push(`${id}: ${owner[id].split(SEP).join(' > ')} and ${key.split(SEP).join(' > ')}`);
        if (loose(owner[id]) !== loose(key)) continue;
      } else owner[id] = key;
      const p = at.get(e.node);
      if (p == null) continue;
      add(paths, id, p);
      add(ids, p, id);
    }
  }
  // each prop by its contract id, with its Figma name and each option by the value the contract spells it (valueFor)
  const figmaProps = resolve(stored).props || {};
  const props = Object.fromEntries(Object.entries(figmaProps).map(([p, t]) => [propId(figmaProps, p), { figma: p,
    ...(Array.isArray(t) && { values: Object.fromEntries(t.map((v) => [String(valueFor(figmaProps, p, v)), v])) }) }]));
  return { paths: sortedLists(paths), ids: sortedLists(ids), props, clashes: [...new Set(clashes)] };
}

/* The placed instances a contract keeps whole (one hides a layer no prop shows, so derive kept layers equal to its
   component's), over every variant at once: each whose insides the reading's own cut (ownInsides, partial, `reading`)
   would shrink. One source for from-code, which keeps them whole in its reading, and to-figma's roundTrip, which fills
   no part of one (a part code did not draw there stays missing). With the reading's cut: a library's Status notification,
   kept whole in a slider's error state with its glyph's place unstated, read as nothing to drop under a cut that held
   place against its component. `mains` is byComponentName over the library. */
function wholeHosts(contract, mains) {
  if (!contract || !mains) return new Set();
  const all = Object.assign({}, ...[...(contract.variants || [])].reverse().map((v) => v.add || {}), contract.anatomy || {});
  // (and one a variant alone hides every layer of: its delta sets `hidesAll` on a part the base holds)
  for (const v of contract.variants || []) for (const [k, x] of Object.entries(v.set || {})) if (x === true && k.endsWith('.hidesAll') && all[k.slice(0, -9)]) all[k.slice(0, -9)] = { ...all[k.slice(0, -9)], hidesAll: true };
  return wholeIn(all, mains, { reading: true });
}
/* The same question of one anatomy (one variant's flat): the instances whose insides a partial cut would shrink, with the
   reading's equivalences where it is a reading's (`reading`), else derive's own, as a drawing of the design is. */
/* The children a box draws in an expanded anatomy `x`, by id: those listed under it, and a placed instance's own as its
   component draws them at the instance's props (`mains`, atProps), each as its insides are keyed (`<instance>/<layer>`);
   never one that paints nothing (an empty, unpainted container of no area). Fewer than two, which child paints on top (firstOnTop) draws nothing: no code can say it and no drawing shows it
   (to-figma's roundTrip and from-code's stackLikeDesign hold it so). Known limit: a layer an instance hides by
   visibility alone, which the walk does not record, is still counted, so such a box keeps its stacking compared.
   Tested by test-to-figma.mjs. */
function drawnChildren(x, id, mains = null) {
  // (a child that paints nothing, an empty container of no area, unpainted, is no child to stack: a closed popover's
  // holder, 0.001 square)
  const blank = (a, k) => { const c = a[k]; return !!c && c.kind === 'container' && !c.background && !c.border && !c.shadow
    && [c.width, c.height].some((v) => typeof v === 'number' && v <= 0.01) && !Object.values(a).some((y) => y && y.parent === k); };
  const kids = new Set(Object.keys(x).filter((k) => x[k] && x[k].parent === id && !blank(x, k)));
  const e = x[id], m = e && e.kind === 'instance' && e.component && mains && mains(e.component, e.key);
  if (m) { const M = atProps(m, e.with || {}); for (const [k, c] of Object.entries(M)) if (c && c.parent === 'root' && !blank(M, k)) kids.add(`${id}/${k}`); }
  return kids;
}

function wholeIn(all, mains, { reading = false } = {}) {
  const out = new Set();
  for (const [id, x] of Object.entries(all || {})) {
    if (!x || x.kind !== 'instance' || !mains(x.component, x.key)) continue;
    const sub = Object.fromEntries(Object.entries(all).filter(([k]) => k === id || k.startsWith(`${id}/`)).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));
    const n = Object.keys(sub).length;
    // (a layer the design names otherwise than its component is the design's override, never a sign of a hidden one: the
    // reading cuts it by place, the design keeps it, and neither makes the instance whole)
    ownInsides(sub, mains, { partial: true, reading, named: true });
    // (one that says it hides every layer lists none for a cut to shrink)
    if (x.hidesAll || Object.keys(sub).length < n) out.add(id);
  }
  return out;
}

/* Two names as one key, neither running into the other. Also sent into Figma by its source (to-figma-tokens.mjs). */
const keyOf2 = (at, name) => JSON.stringify([at, name]);

// a table of sets as lists, each in one order (from-code-boxes.mjs writes its bridge the same way)
function sortedLists(m) { return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v].sort()])); }
module.exports = { sortedLists, FAR_KEPT, innerMatch, keyOf2, RUN_OWN, partsById, layersByPlace, GROUPED, groupWords, groupConstraints, fieldsOf, sameParts, writtenOf, dims, cornered, derive, expand, selfCheck, flipPoint, SHAPE, variantDefaults, bridge, fold, mainsFrom, keyIndex, atProps, propsAt, glyphColour, glyphCollections, ownGlyphOf, placedGlyphs, ownStyling, OWN, normalForm, cornerless, byComponentName, ownGlyph, ownInsides, asPlaced, placedAs, twinWords, wholeHosts, wholeIn, textGrows, overlaps, drawnChildren, FACTS };
