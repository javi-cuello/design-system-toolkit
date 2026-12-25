#!/usr/bin/env node
/*
 * Phase 1 of the round trip measured against Figma itself (library → contract): each component set read from Figma's
 * REST API (GET /v1/files/:key/nodes, the set and its variants whole), never through the snapshot plugin's walk, and
 * held field by field to
 *
 *   spec      the stored figma.json (the walk's reading of the same set), variant by variant, layer by layer
 *   contract  expand(contract, props) for each variant the set draws (layers.mjs), part by part
 *
 * Each side is read from Figma's own JSON by this file's mapping (FIELDS, below, the one table of what is compared
 * and how), never by the walk or derive: a value is never held to something computed from itself. Even the address is
 * Figma's own: a contract part is found in the REST tree by its layer's recorded id (addressParts), never by its name,
 * and a part two layers could be is `ambiguous`, never the first that fits.
 *
 * A field the REST API does not expose (a variable's name without the file_variables scope, a vector's paths, a
 * Dev Mode note's category, the plugin's flipped-boolean trees) is listed as not checkable (NOT_CHECKABLE), never counted as
 * passing; a bound value whose token name is not checkable is still held to being bound (`@bound`).
 *
 * Rows: { component, variant, path, figma, ours, kind } where kind is `<against>:<field>` (`spec:fills`,
 * `contract:layout.padding`, `contract:part`). A placed instance is held to its main's own contract, expanded at the
 * instance's props, with the host's word over it; where a main has no contract, a field Figma has there that the host
 * leaves unsaid is `contract:not stated`, counted apart, never a difference; where that main is another library's
 * (REST's `remote`) or one of this library's icons (the tokens' `_meta.icons`), what is inside it is said there, and the
 * field is skipped by that name, unless an instance overrides it or it is the placed instance's own place; an icon
 * clipping its one glyph (the one graphic, scaled both ways, that such a contract-less instance draws: derive's ownGlyph)
 * is the icon's own, skipped by that name; the glyph's size, place and constraints derive states, compared. Every field compared is counted, and every
 * field skipped (REST silent, mixed text, a swap REST does not name) is counted apart, never as passing. A library's
 * report, per side: the components that match on every field checked, that differ, that differ only by `not stated`,
 * and that had nothing checked; the differences and the `not stated` rows; and the kinds that differ most.
 *
 *   node tools/component-contract/oracle-figma.mjs --project <label>[,<label>…] [--cache <dir>] [--out <file>]
 *        [--version snapshot|latest] [--interval <s>] [--offline] [--top <n>] [components…]
 *
 * The REST token is the person's (version.cjs tokenFor: FIGMA_TOKEN, the project's command, ~/.config/figma/token):
 * sent to api.figma.com only, never printed or written. Requests go one at a time, --interval seconds apart (7 unless
 * said), a 429 waits its Retry-After; four failures in a row stop the run. Responses are cached under --cache
 * (<project home>/round-trip/oracle-figma/cache unless said), keyed by file and version, geometry stripped. The file
 * version read is the one the router recorded as the snapshot arrived (tokens.json sources[file].atOrAfter,
 * deliver.cjs), said `the snapshot is at or after <id>`; a snapshot older than that record is read at the first version saved at or after it
 * (changes.json), said `unpinned: may include later edits`.
 * --version latest reads the file as it is. --offline reads the cache alone, and the version its fetch recorded.
 * Exits 2 on a usage error, 1 when a fetch fails, else 0.
 */
import { NOT_LOOKS, TEXT_BINDABLE } from '../shared/overrides.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { drawnIn, drawnGrid, expand, camel, bareProp as bare } from './layers.mjs';
import { WEIGHTS } from '../parity/values.mjs';
import { isComposed, partHome } from '../tokens/from-snapshot.mjs';
// which parts a contract says turned on their own axes: its convention, read, never a value computed
import { turnedParts } from './to-code.mjs';
import PLATFORM from './platform-fields.json' with { type: 'json' };
import { CLEARED, UNCLIPPED, UNBLENDED, faceWeight, familyNamed, isShare, sharePx, PARAGRAPH_SPACING } from './rules.mjs';

const require = createRequire(import.meta.url);
const { pause } = require('../shared/figma-rest.cjs');
const { resolve: resolveSpec, layerPaths, versionLess, smoothingEffect } = require('../snapshot/spec.cjs');
const { variantValues: valuesOf } = require('../shared/names.js');
const { OWN: STYLED, keyIndex, partsById, layersByPlace, atProps, twinWords, GROUPED, groupWords, groupConstraints, FACTS, FAR_KEPT } = require('./derive.cjs');

/* ---------------------------------------------------------------- the mapping */

// a bound value whose variable's name the token cannot read (the variables endpoints need file_variables:read)
export const BOUND = '@bound';
const API = 'https://api.figma.com';
// a grid child's place, by the contract's words: REST's field that states each
const CELL_AS = { row: 'gridRowAnchorIndex', column: 'gridColumnAnchorIndex', rowSpan: 'gridRowSpan', columnSpan: 'gridColumnSpan', alignX: 'gridChildHorizontalAlign', alignY: 'gridChildVerticalAlign' };
const r2 = (v) => (typeof v === 'number' ? +v.toFixed(2) : v);
/* A layer's reference to a property, as the host's prop id: inside a placed instance (`propIds[ONLY]`, the host's full
   property keys) only a key the host defines is the host's (a swap it exposes deep down); any other names the placed
   component's own property, though its name be the host's too */
const ONLY = Symbol('host keys');
// (by its full key first: two properties of one name, Title the boolean and Title the words, are two props)
const propOf = (propIds, ref) => propIds[ref] ?? propIds[bare(ref)];
const refId = (propIds, ref) => (!ref || (propIds[ONLY] && !propIds[ONLY].has(ref)) ? undefined : propOf(propIds, ref));
const clear = (a) => a < 0.5 / 255;
const H = { LEFT: 'MIN', RIGHT: 'MAX', CENTER: 'CENTER', LEFT_RIGHT: 'STRETCH', SCALE: 'SCALE' };
const V = { TOP: 'MIN', BOTTOM: 'MAX', CENTER: 'CENTER', TOP_BOTTOM: 'STRETCH', SCALE: 'SCALE' };
// a placed layer's constraints in the walk's words and on the walk's terms (code.js): REST names mapped, none on a
// component, a group, a boolean operation or a layer auto layout places, none at Figma's default MIN/MIN
const constraintsOf = (n, parent) => {
  const placed = n.layoutPositioning === 'ABSOLUTE' || !(parent && parent.layoutMode && parent.layoutMode !== 'NONE');
  if (!placed || n.type === 'COMPONENT' || GROUPED.has(n.type) || !n.constraints) return undefined;
  const c = `${H[n.constraints.horizontal] || n.constraints.horizontal}/${V[n.constraints.vertical] || n.constraints.vertical}`;
  return c === 'MIN/MIN' ? undefined : c;
};
const ALIGN = { MIN: 'start', CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'space-between', BASELINE: 'baseline' };
// the words REST states of a main axis that say its layers stand together: a frame of one of them is none spread. What it
// answers of a frame spread evenly or around is not probed, so its silence, SPACE_BETWEEN or a word of its own is a skip
const PLACED = new Set(Object.keys(ALIGN).filter((k) => k !== 'SPACE_BETWEEN'));
const TEXT_ALIGN = { LEFT: 'start', CENTER: 'center', RIGHT: 'end', JUSTIFIED: 'justify' };
const KIND = { TEXT: 'text', INSTANCE: 'instance', SLOT: 'slot', FRAME: 'container', GROUP: 'container', COMPONENT: 'container', COMPONENT_SET: 'container', SECTION: 'container' };

/*
 * Every field compared, with where Figma's REST JSON says it. `spec` names the stored walk's field, `contract` the
 * contract part's; `how` is what is held: `value` (the same value), `bound` (bound or not, the token's name not
 * checkable), `where-stated` (compared only where the side that has it states it). The test holds this table to
 * the code: a field compared and not listed fails.
 */
export const FIELDS = [
  // set level
  { spec: 'props', contract: 'props.type/default/figmaValues', rest: 'componentPropertyDefinitions', how: 'value' },
  { spec: 'defaultVariant', rest: 'componentPropertyDefinitions[VARIANT].defaultValue', how: 'value' },
  { spec: 'slots.settings, slots.preferred', contract: 'props.settings/preferred (slot)', rest: 'componentPropertyDefinitions[SLOT].slotSettings, .preferredValues[].key', how: 'value' },
  { spec: 'description', rest: 'componentSets[id].description | components[id].description', how: 'value' },
  { spec: 'set', rest: 'size', how: 'value' },
  { spec: 'links', rest: 'componentPropertyReferences (every layer, hidden ones included)', how: 'value' },
  { spec: 'variants', contract: 'invalid', rest: 'children[].name (the variant grid drawn)', how: 'value' },
  { spec: 'place', rest: 'relativeTransform of each variant', how: 'value' },
  // per layer
  { spec: 'type', contract: 'kind', rest: 'type', how: 'value' },
  { spec: 'w, h', contract: 'width, height', rest: 'size; layoutSizingHorizontal/Vertical; boundVariables.width/height', how: 'value' },
  { spec: 'x, y, index', contract: 'absolute.x/y', rest: 'relativeTransform; children order (the spec\'s alone)', how: 'value' },
  { contract: 'absolute.end/bottom', rest: 'parent size less x + w', how: 'where-stated' },
  { spec: 'rotation, flip, visual', contract: 'rotation, flip', rest: 'relativeTransform; absoluteBoundingBox', how: 'value' },
  { spec: 'layout, pad, gap, wrap, crossGap, align, firstOnTop', contract: 'layout.*', rest: 'layoutMode, padding*, itemSpacing, layoutWrap, counterAxisSpacing, primary/counterAxisAlignItems, itemReverseZIndex', how: 'value' },
  { spec: 'sizing', rest: 'layoutSizingHorizontal/Vertical', how: 'value' },
  { spec: 'grid', contract: 'layout.grid', rest: 'gridColumnCount, gridRowCount, gridColumnGap, gridRowGap, gridColumnsSizing, gridRowsSizing, gridAutoTracks, gridItemsPositioning', how: 'where-stated' },
  { spec: 'cell', contract: 'cell', rest: Object.values(CELL_AS).join(', '), how: 'where-stated' },
  { spec: 'counterAxisAlignContent', contract: 'layout.counterAxisAlignContent', rest: 'counterAxisAlignContent', how: 'value' },
  { spec: 'targetAspectRatio', contract: 'targetAspectRatio', rest: 'targetAspectRatio', how: 'value' },
  { spec: 'overflowDirection', contract: 'overflowDirection', rest: 'overflowDirection', how: 'value' },
  { spec: 'layoutGrids', contract: 'layoutGrids', rest: 'layoutGrids', how: 'value' },
  { spec: 'absolute', contract: 'position', rest: 'layoutPositioning', how: 'value' },
  { spec: 'numberOfFixedChildren, position', contract: 'position', rest: 'scrollBehavior (FIXED, STICKY_SCROLLS)', how: 'value' },
  { spec: 'notes', contract: 'annotations', rest: 'annotations[].label, .properties[].type', how: 'value' },
  { spec: 'reactions', contract: 'reactions', rest: 'interactions[].trigger, .actions (destinationId of a component)', how: 'value' },
  { spec: 'constraints', contract: 'constraints', rest: 'constraints', how: 'value' },
  { spec: 'minWidth, maxWidth, minHeight, maxHeight', contract: 'minWidth, maxWidth, minHeight, maxHeight', rest: 'minWidth…', how: 'value' },
  { spec: 'radius, smoothing', contract: 'radius, smoothing', rest: 'cornerRadius, rectangleCornerRadii, cornerSmoothing', how: 'value' },
  { spec: 'mask, opacity, clips, blendMode', contract: 'mask, opacity, overflow, blend', rest: 'isMask, opacity, clipsContent, blendMode', how: 'value' },
  { spec: 'bindings', rest: 'boundVariables (padding, gap, radius, stroke weight, opacity, sizes, visible, a literal text\'s own fields)', how: 'bound' },
  { contract: 'visible', rest: 'boundVariables.visible', how: 'bound' },
  { spec: 'modes', rest: 'explicitVariableModes', how: 'bound' },
  { spec: 'modeIds', rest: 'explicitVariableModes (the collection\'s id and the mode\'s)', how: 'value' },
  { spec: 'exports', rest: 'exportSettings', how: 'value' },
  { spec: 'glyph', rest: 'fills, strokes of the layers of an instance of a component of this library, left bare', how: 'bound' },
  { spec: 'fills, fillStyle', contract: 'background, color, fillStyle', rest: 'fills (solid, gradient, image, video, pattern; blendMode, opacity, scalingFactor, filters, tileType, spacing, horizontalAlignment, verticalAlignment, sourceNodeId of a component), styles.fill', how: 'value' },
  { spec: 'strokes, strokeSides, strokeAlign, dashed, strokeCap, strokeJoin', contract: 'border.*', rest: 'strokes, strokeWeight, individualStrokeWeights, strokeAlign, strokeDashes, strokeCap, strokeJoin', how: 'value' },
  { spec: 'strokesInLayout', contract: 'border.inLayout', rest: 'strokesIncludedInLayout', how: 'where-stated' },
  { spec: 'effect, effects, effectLayers', contract: 'shadow', rest: 'styles.effect, effects (shadow, blur, progressive blur, noise, texture, glass)', how: 'value' },
  { spec: 'maskType', contract: 'maskType', rest: 'maskType', how: 'value' },
  { spec: 'strokeStyle, strokeMiterLimit', contract: 'border.strokeStyle, border.strokeMiterLimit', rest: 'styles.stroke, strokeMiterAngle', how: 'value' },
  { spec: 'openTypeFeatures, hyperlink', contract: 'openTypeFeatures, hyperlink', rest: 'style.opentypeFlags, style.hyperlink', how: 'value' },
  { spec: 'arc', contract: 'arc', rest: 'arcData', how: 'value' },
  { spec: 'text', contract: 'content', rest: 'characters; componentPropertyReferences.characters', how: 'value' },
  { spec: 'textStyle, fontSize, fontFamily, fontStyle, lineHeight, letterSpacing', contract: 'typography, letterSpacing', rest: 'styles.text, style.*', how: 'value' },
  { spec: 'textAlign, textAutoResize, textAlignVertical, truncate, maxLines, textCase, textDecoration, paragraphIndent, paragraphSpacing', contract: 'textAlign, autoResize, verticalAlign, truncate, maxLines, textCase, textDecoration, paragraphIndent, paragraphSpacing', rest: 'style.*', how: 'value' },
  { spec: 'listSpacing, listType', contract: 'listSpacing (left out where listType is NONE)', rest: 'style.listSpacing, lineTypes', how: 'value' },
  { spec: 'instanceOf, instanceOfKey, instanceOfId', contract: 'component, key', rest: 'componentId; components/componentSets maps', how: 'value' },
  { spec: 'props (instance), propValues', contract: 'with', rest: 'componentProperties', how: 'value' },
  { spec: 'propTypes', rest: 'componentProperties[].type', how: 'value' },
  { spec: 'swaps', contract: 'withKeys', rest: 'componentProperties (INSTANCE_SWAP); components/componentSets maps', how: 'value' },
  { spec: 'exposed', contract: 'exposed', rest: 'isExposedInstance', how: 'value' },
  { spec: 'id', rest: 'id', how: 'value' },
  { spec: 'overrides', rest: 'overrides', how: 'value' },
  { contract: 'swappedBy', rest: 'componentPropertyReferences.mainComponent', how: 'value' },
  { spec: 'children', contract: 'parts', rest: 'children (visible; an instance\'s where it has overrides or the store keeps its layers)', how: 'value' },
];

/* What REST does not say, so no row can pass or fail on it, each for a reason from the closed list REASONS. */
export const REASONS = ['scope', 'not in the response', "the walk's own", 'named otherwise', 'inference'];
export const NOT_CHECKABLE = [
  { reason: 'scope', field: 'variable names (bindings, bound fills, strokes, gradient stops, effects; contract token names)', why: 'GET /v1/files/:key/variables needs file_variables:read (Enterprise); a node gives the variable id only, so bound-or-not is held, the name is not' },
  { reason: 'scope', field: 'modes (collection and mode names)', why: 'explicitVariableModes gives ids; their names need the variables endpoint' },
  { reason: 'scope', field: 'collections, glyphCollection (of a bound name)', why: 'a node gives the variable id only; which collection holds it needs the variables endpoint' },
  { reason: 'not in the response', field: 'paths, outline (vector)', why: 'REST gives fillGeometry, the filled outline, not the vector network paths the walk reads' },
  { reason: 'not in the response', field: 'the category and markdown of a note', why: 'REST\'s Annotation states a label and properties (developers.figma.com/docs/rest-api/file-property-types); the published typings leave AnnotationsTrait an empty object' },
  { reason: 'named otherwise', field: 'what a reaction points at where the response does not name it, how long it takes', why: 'an id is one file\'s own: a component\'s is held where the response names it, a layer\'s where it is one of the same variant; REST states a duration in milliseconds (figma/rest-api-spec, SimpleTransition) and the plugin typings state no unit' },
  { reason: "the walk's own", field: 'flipped-boolean trees (`<variant>, Prop=value`)', why: 'the walk detaches an instance with the boolean flipped; Figma stores no such node' },
  { reason: 'not in the response', field: 'instanceOf page prefix', why: 'a remote component\'s page is not in the nodes response; the set and variant names are held' },
  { reason: 'not in the response', field: 'textStyle of mixed text', why: 'where both sides name one style it is held; REST gives per-range overrides as type styles, not style ids' },
  { reason: 'inference', field: 'contract whileEmpty, canvas, when, shows', why: 'inferences across variants (and flipped trees), not a field Figma stores' },
  { reason: 'named otherwise', field: 'overridden style ids (fillStyleId, strokeStyleId…)', why: 'REST names them inherit…StyleId and leaves some out where the plugin API lists them; the other overridden fields are held' },
  { reason: 'not in the response', field: 'smoothing of an instance, radius of an ellipse', why: 'REST leaves them out where the plugin API reads an instance\'s through to its component and gives an ellipse one; held where REST states them' },
  { reason: 'not in the response', field: 'smoothing of a layer with no radius', why: 'REST states cornerSmoothing only beside a corner radius; with none on either side it rounds nothing; held wherever a radius is' },
  { reason: 'not in the response', silent: FACTS['0.114.0'].filter((k) => k !== 'paragraphIndent'), field: 'textDecorationStyle, textDecorationOffset, textDecorationThickness, textDecorationColor, textDecorationSkipInk, textWrapStyle, hangingPunctuation, hangingList of a text', why: 'hangingPunctuation is held where an answer states it; REST\'s TypeStyle holds textDecoration and paragraphIndent but none of these (developers.figma.com/docs/rest-api/file-property-types, read 2026-12-05); the plugin API\'s walk is the only reader' },
  { reason: 'not in the response', silent: ['leadingTrim'], field: 'leadingTrim', why: 'held where an answer states it; no TypeStyle or node field says it in the published typings (@figma/rest-api-spec); the plugin API\'s walk is the only reader' },
  { reason: 'scope', field: 'the source of a pattern that is a layer outside its variant', why: 'REST states sourceNodeId (PatternPaint, @figma/rest-api-spec), one file\'s own id: a component\'s is held by its key where the response names it, a layer\'s by its path where it is one of the same variant; any other is counted as skipped, by name' },
  { reason: 'not in the response', field: 'layout.align space-evenly and space-around', why: 'REST\'s primaryAxisAlignItems is MIN, CENTER, MAX or SPACE_BETWEEN (HasFramePropertiesTrait, @figma/rest-api-spec); the plugin API states both words. A frame REST says is MIN, CENTER or MAX is held; SPACE_BETWEEN or none is a skip, by name' },
  { reason: 'not in the response', silent: ['scaleFactor', 'variableWidthStrokeProperties'], field: 'scaleFactor of an instance, variableWidthStrokeProperties', why: 'no node type of REST\'s states either (@figma/rest-api-spec leaves the variable width trait empty); the plugin API\'s walk is the only reader' },
  { reason: 'not in the response', silent: ['instanceOfVariants'], field: 'instanceOfVariants', why: 'the componentSets map gives a set\'s key, name and description, never its variants; another library\'s set is not in the answer' },
  { reason: 'not in the response', field: 'which shader a paint or an effect runs, and its settings', why: 'an id one file\'s own; the type is held' },
  { reason: 'not in the response', field: 'the space of a colour', why: 'REST gives a colour\'s numbers and names no space (Color, @figma/rest-api-spec), so a Display P3 colour\'s channels and alpha are held and its space is unread' },
  { reason: 'not in the response', field: 'whether a layer of an auto layout stays put while it scrolls, where the store is silent', why: 'REST says it (scrollBehavior) and the plugin API counts 0 in every auto layout (figma-fact:fixed-children-count-reads-0-in-auto-layout)' },
  { reason: 'not in the response', field: 'the type of a variable REST states none for (an EASING or a TIMING)', why: 'a type it does state is held; REST\'s VariableResolvedDataType is BOOLEAN, FLOAT, STRING or COLOR (@figma/rest-api-spec)' },
  { reason: 'not in the response', field: 'how an image is cropped, where the answer leaves its imageTransform out', why: 'REST states it for a cropped image (ImagePaint, @figma/rest-api-spec) and it is held to the plugin API\'s; one left out is counted as skipped, by name' },
  { reason: 'not in the response', field: 'how a video is scaled', why: 'REST lists VIDEO as a paint\'s type and states scaleMode for image paints alone (developers.figma.com/docs/rest-api/file-property-types)' },
  { reason: 'not in the response', field: 'the second axis of a noise or texture whose size differs on its two', why: 'REST\'s noiseSize is one number, held to the first axis (NoiseEffect, TextureEffect, @figma/rest-api-spec)' },
  { reason: 'not in the response', field: 'variantProperties', why: 'not in the nodes response; each variant\'s props are read from its name' },
];

// the plugin API's fields no REST node states, each said and never judged: NOT_CHECKABLE's `silent`, held to every property of REST's
// specification by test-oracle-figma-stated (vendor/figma-rest-api-spec)
export const UNHEARD = NOT_CHECKABLE.flatMap((x) => x.silent || []);
// (two an answer does state in a text's style, though the specification names neither: read where it does, as the walk records them)
const faceStated = (st, o) => { if (st.hangingPunctuation === true) o.hangingPunctuation = true; if (st.leadingTrim === 'CAP_HEIGHT') o.leadingTrim = st.leadingTrim; };
// (an answer that states one after all, on the layer or in its type style: said so, never called silent)
const unheard = (t, k, n, label = k) => t.skip(`${label}: REST ${n && (k in n || (n.style && k in n.style)) ? 'states it, and it is not read' : 'silent'}`);
const colour = (c, opacity = 1) => {
  const a = ('a' in c ? c.a : 1) * opacity;
  const rgb = [c.r, c.g, c.b].map((v) => Math.round(v * 255));
  if (a >= 0.9995) return '#' + rgb.map((v) => ('0' + v.toString(16)).slice(-2)).join('');
  return `rgb(${rgb.join(' ')} / ${+a.toFixed(3)})`;
};
/* A blend mode a paint is laid with, NORMAL (Figma's default) left out. */
const blendOf = (p) => (p.blendMode && p.blendMode !== 'NORMAL' && p.blendMode !== 'PASS_THROUGH' ? { blendMode: p.blendMode } : {});
const since = (walk, v) => !walk || !versionLess(walk, v);
const stopsOf = (p) => (p.gradientStops || []).map((st) => ({ position: +st.position.toFixed(4), color: st.boundVariables && st.boundVariables.color ? BOUND : colour(st.color, p.opacity ?? 1) }));
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
/* A radial, angular or diamond gradient by where it starts, its centre, where its last stop lands and its width: REST's
   three handles (the third "determines the width of the gradient", developers.figma.com/docs/rest-api/file-property-types),
   and on the stored side the points its transform takes to (0.5, 0.5), (1, 0.5) (figma-fact:angular-gradient-sweep) and
   (0.5, 1), read so on stored radial and angular paints beside REST's own handles, 2026-12-23. */
const placedGradient = (p) => ({ type: p.type, handles: (p.gradientHandlePositions || []).map((h) => [r3(h.x), r3(h.y)]), stops: stopsOf(p) });
const handlesOf = (t) => {
  const [[a, b, c], [d, e, f]] = t, det = a * e - b * d;
  return [[0.5, 0.5], [1, 0.5], [0.5, 1]].map(([x, y]) => [r3((e * (x - c) - b * (y - f)) / det), r3((a * (y - f) - d * (x - c)) / det)]);
};
const gradient = (p) => {
  const [s, e] = p.gradientHandlePositions || [];
  const angle = s && e ? Math.round(Math.atan2(e.y - s.y, e.x - s.x) * 180 / Math.PI + 90 + 360) % 360 : null;
  return { type: 'GRADIENT_LINEAR', angle, stops: stopsOf(p) };
};
/* The named values REST states of a paint or an effect, those it leaves out left out. */
const stated = (x, keys) => Object.fromEntries(keys.filter((k) => x[k] !== undefined && x[k] !== null).map((k) => [k, x[k]]));
/* An image's filters off 0, which changes nothing (ImageFilters, @figma/rest-api-spec). */
const filtersOf = (p) => { const on = Object.entries(p.filters || {}).filter(([, v]) => v); return on.length ? { filters: Object.fromEntries(on) } : {}; };
/* A paint's opacity where no colour of it says it: a solid's and an unbound gradient's are in their colours' alpha. */
const dimOf = (p) => { const held = p.type === 'SOLID' || (/^GRADIENT_/.test(p.type) && !(p.gradientStops || []).some((x) => x.boundVariables && x.boundVariables.color)); return !held && typeof p.opacity === 'number' && p.opacity < 1 ? { opacity: p.opacity } : {}; };
/* A paint with nothing said but its type, or an image but its scale mode too, is that one word, as the walk writes it. */
const plainPaint = (p) => (Object.keys(p).length === 1 ? p.type : p.type === 'IMAGE' && Object.keys(p).length === 2 && p.scaleMode ? `IMAGE:${p.scaleMode}` : p);
/* Figma's paints as the walk names them, a bound one as BOUND (a paint at no opacity is none, unless `all`: a style's
   or a stroke's; a bound paint whose resolved colour is clear is taken as clear, and so is one bound to a variable in
   `clearIds`, the ones the stored tokens hold clear in every mode (clearVariables): REST's colour for a bound paint
   is the one it cached, which can be a stale opaque one where the variable now resolves clear) */
// (`walk`: the stored walk's release, none the newest: before 0.94.0 a gradient not linear was its type's name alone,
// before 0.145.0 a paint's blend mode and a tile's scale were not recorded)
// how an image is cropped, which REST states for STRETCH alone (rest-walk.mjs hands it on as the plugin API's own)
const cropOf = (p) => (p.scaleMode === 'STRETCH' && p.imageTransform ? { imageTransform: p.imageTransform } : {});
// (`named`: what another file can find a pattern's source by, `goesTo`; none given, its source is left out)
export function paintsOf(list, all = false, clearIds = null, walk = null, named = null) {
  const out = [];
  for (const p of list || []) {
    if (p.visible === false) continue;
    const op = p.opacity ?? 1;
    if (!all && clear(op)) continue;
    const bound = p.boundVariables && p.boundVariables.color;
    if (bound && !all && ((p.color && clear((p.color.a ?? 1) * op)) || (clearIds && clearIds.has(bound.id)))) continue;
    const mixed = since(walk, '0.145.0') ? { ...blendOf(p), ...dimOf(p) } : {}, more = Object.keys(mixed).length > 0;
    if (p.type === 'SOLID' && more) out.push({ type: 'SOLID', color: bound ? BOUND : colour(p.color, op), ...mixed });
    else if (bound) out.push(BOUND);
    else if (p.type === 'SOLID') out.push(colour(p.color, op));
    else if (p.type === 'GRADIENT_LINEAR') out.push({ ...gradient(p), ...mixed });
    else if (/^GRADIENT_/.test(p.type) && since(walk, '0.94.0')) out.push({ ...placedGradient(p), ...mixed });
    else if (p.type === 'PATTERN' && since(walk, '0.145.0')) out.push(plainPaint({ type: 'PATTERN', ...stated(p, ['tileType', 'scalingFactor', 'spacing', 'horizontalAlignment', ...(since(walk, '0.146.0') ? ['verticalAlignment'] : [])]), ...(named && p.sourceNodeId && since(walk, '0.146.0') && { source: named(p.sourceNodeId) }), ...mixed }));
    else if ((p.type === 'VIDEO' || p.type === 'SHADER') && since(walk, '0.145.0')) out.push(plainPaint({ type: p.type, ...mixed }));
    // (a tile's scale, REST's scalingFactor, which it states for TILE alone; 1 is the image at its own size)
    else if (p.type === 'IMAGE' && since(walk, '0.145.0') && (more || cropOf(p).imageTransform || filtersOf(p).filters || (p.scaleMode === 'TILE' && typeof p.scalingFactor === 'number'))) out.push({ type: 'IMAGE', scaleMode: p.scaleMode === 'STRETCH' ? 'CROP' : p.scaleMode, ...(p.scaleMode === 'TILE' && typeof p.scalingFactor === 'number' && { scalingFactor: r3(p.scalingFactor) }), ...cropOf(p), ...filtersOf(p), ...mixed });
    // (REST's STRETCH is the plugin API's CROP, the name the contract keeps: REST file-property-types, plugin typings)
    else if (p.type === 'IMAGE') out.push('IMAGE:' + (p.scaleMode === 'STRETCH' ? 'CROP' : p.scaleMode));
    else out.push(p.type);
  }
  return out;
}
/* The variables REST binds that the walk drops as clear in every mode, by REST's id. A node gives a variable's id only
   (its name needs file_variables:read), so an id is named where a node draws a paint style: the style's paint i, as the
   stored tokens hold it (paintStyles, a token's name for a bound one), is the node's paint i, whose binding REST gives
   by id. An id named two ways is named neither. A name is clear where every collection holding it holds, in every
   mode, a colour under half an 8-bit step and no alias (the walk reads an alias as a value, never as clear). */
const alphaOf = (v) => { if (typeof v !== 'string') return null; if (/^#[0-9a-f]{6}$/i.test(v)) return 1; if (/^#[0-9a-f]{8}$/i.test(v)) return parseInt(v.slice(7), 16) / 255; const m = /^rgba?\(.*\/\s*([\d.e+-]+)\s*\)$/.exec(v); return m ? +m[1] : /^rgba?\(/.test(v) ? 1 : null; };
export function clearVariables(tokens, docs) {
  const ids = new Set();
  if (!tokens) return ids;
  const verdict = new Map();
  for (const c of Object.values(tokens.collections || {})) {
    for (const [mode, values] of Object.entries(c.values || {})) for (const [name, v] of Object.entries(values || {})) {
      const a = alphaOf(v), aliased = !!(c.alias && c.alias[mode] && c.alias[mode][name]);
      verdict.set(name, verdict.get(name) !== false && a != null && clear(a) && !aliased);
    }
  }
  const styles = new Map((tokens.paintStyles || []).map((s) => [s.name, s.paints || []]));
  const named = new Map();
  const visit = (n, styleNames) => {
    for (const [k, list] of [['fill', n.fills], ['stroke', n.strokes]]) {
      const id = n.styles && (n.styles[k] || n.styles[k + 's']);
      const paints = id && styleNames[id] && styles.get(styleNames[id].name);
      const rest = Array.isArray(list) ? list.filter((p) => p.visible !== false) : [];
      if (!paints || paints.length !== rest.length) continue;
      rest.forEach((p, i) => {
        const b = p.boundVariables && p.boundVariables.color, name = paints[i] && paints[i].color;
        if (!b || !b.id || typeof name !== 'string' || LITERAL.test(name)) return;
        (named.get(b.id) || named.set(b.id, new Set()).get(b.id)).add(name);
      });
    }
    for (const c of n.children || []) visit(c, styleNames);
  };
  for (const { document, styles: s } of docs || []) if (document) visit(document, s || {});
  for (const [id, names] of named) if (names.size === 1 && verdict.get([...names][0]) === true) ids.add(id);
  return ids;
}
// a value as ours writes it, a token's name as BOUND: a colour literal, an image, a paint type or a gradient stay
const LITERAL = /^(#|rgb\(|color\(|IMAGE:|GRADIENT_|SOLID$|VIDEO$|PATTERN$|SHADER$|EMOJI$)/;
export function paintOurs(v) {
  const isPaint = v && typeof v === 'object' && !Array.isArray(v), mixed = isPaint ? { ...blendOf(v), ...(typeof v.opacity === 'number' && { opacity: v.opacity }) } : {}, hold = (c) => (LITERAL.test(String(c)) ? c : BOUND);
  if (isPaint && v.type === 'SOLID') return { type: 'SOLID', color: hold(v.color), ...mixed };
  if (isPaint && v.type === 'IMAGE') return plainPaint({ type: 'IMAGE', scaleMode: v.scaleMode, ...(v.imageTransform && { imageTransform: v.imageTransform }), ...(typeof v.scalingFactor === 'number' && { scalingFactor: r3(v.scalingFactor) }), ...filtersOf(v), ...mixed });
  if (isPaint && !/^GRADIENT_/.test(v.type)) return plainPaint(v);
  if (isPaint && v.type !== 'GRADIENT_LINEAR') return { type: v.type, handles: v.transform ? handlesOf(v.transform) : undefined, stops: (v.stops || []).map((s) => ({ position: s.position, color: hold(s.color) })), ...mixed };
  if (isPaint) return { ...mixed, type: v.type, angle: v.angle == null ? null : ((v.angle % 360) + 360) % 360, stops: (v.stops || []).map((s) => ({ position: s.position, color: LITERAL.test(String(s.color)) ? s.color : BOUND })) };
  return typeof v === 'string' && !LITERAL.test(v) ? BOUND : v;
}
const num = (v) => (typeof v === 'number' ? v : v == null ? v : BOUND);

/* Where a layer sits and how it turns, from its matrix, as the walk reads them. */
function placeOf(n) {
  const t = n.relativeTransform;
  if (!t) return {};
  const [[a, c, x], [b, d, y]] = t;
  const out = { x: r2(x), y: r2(y) };
  const turn = Math.atan2(-b, a) * 180 / Math.PI;
  if (a * d - b * c < 0) {
    const deg = r2(Math.atan2(b, -a) * 180 / Math.PI) + 0;
    out.flip = Math.abs(deg) === 180 ? 'y' : 'x';
    if (deg && Math.abs(deg) !== 180) out.rotation = deg;
  } else if (r2(turn)) out.rotation = r2(turn);
  // (a turn under a hundredth of a degree is the matrix's rounding, none)
  out.turned = !!r2(turn);
  return out;
}
const sizeOf = (n) => (n.size ? { w: r2(n.size.x), h: r2(n.size.y) } : n.absoluteBoundingBox ? { w: r2(n.absoluteBoundingBox.width), h: r2(n.absoluteBoundingBox.height) } : {});
const four = (bv, keys) => { const r = keys.map((k) => (bv[k] ? BOUND : null)); return r.some(Boolean) ? r : null; };

/* A node's bound fields under the plugin API's names: REST nests a corner's and a side's under rectangleCornerRadii
   (RECTANGLE_TOP_LEFT_CORNER_RADIUS) and individualStrokeWeights (BORDER_TOP_WEIGHT). */
const NESTED = { RECTANGLE_TOP_LEFT_CORNER_RADIUS: 'topLeftRadius', RECTANGLE_TOP_RIGHT_CORNER_RADIUS: 'topRightRadius', RECTANGLE_BOTTOM_RIGHT_CORNER_RADIUS: 'bottomRightRadius', RECTANGLE_BOTTOM_LEFT_CORNER_RADIUS: 'bottomLeftRadius',
  BORDER_TOP_WEIGHT: 'strokeTopWeight', BORDER_RIGHT_WEIGHT: 'strokeRightWeight', BORDER_BOTTOM_WEIGHT: 'strokeBottomWeight', BORDER_LEFT_WEIGHT: 'strokeLeftWeight' };
export function boundOf(n) {
  const out = { ...(n.boundVariables || {}) };
  for (const k of ['rectangleCornerRadii', 'individualStrokeWeights']) {
    const nest = out[k];
    delete out[k];
    if (nest && typeof nest === 'object') for (const [x, v] of Object.entries(nest)) out[NESTED[x] || x] = v;
  }
  // a size bound as size.x and size.y
  if (out.size && typeof out.size === 'object') { if (out.size.x) out.width = out.size.x; if (out.size.y) out.height = out.size.y; delete out.size; }
  return out;
}
// (REST gives a text's bound field as a list of aliases, or one)
// what a text style holds beside its face (TextStyle, @figma/plugin-typings), which derive leaves to the style a text names
// (its letter spacing apart, which an unstyled text's row holds: STYLED_REST alone is unsaid)
const STYLED_REST = ['textCase', 'textDecoration', ...PARAGRAPH_SPACING], STYLED_OWN = ['letterSpacing', ...STYLED_REST];
// a text's one list type, or MIXED; null where REST gives none
const listTypeOf = (n) => { const ts = n.characters && Array.isArray(n.lineTypes) && n.lineTypes.every((t) => typeof t === 'string') ? [...new Set(n.lineTypes)] : []; return ts.length > 1 ? 'MIXED' : ts[0] || null; };
const faceBound = (bv, k, walk) => [].concat(bv[k] || []).length > 0 && since(walk, k === 'fontStyle' ? '0.146.0' : '0.145.0');
function bindingsOf(n, walk = null) {
  const bv = boundOf(n), out = {};
  const pad = four(bv, ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']); if (pad) out.pad = pad;
  if (bv.itemSpacing) out.gap = BOUND;
  if (bv.counterAxisSpacing) out.crossGap = BOUND;
  if (bv.gridRowGap && since(walk, '0.132.0')) out.gridRowGap = BOUND;
  if (bv.gridColumnGap && since(walk, '0.132.0')) out.gridColumnGap = BOUND;
  const radius = four(bv, ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius']);
  if (radius) out.radius = radius; else if (bv.cornerRadius) out.radius = [BOUND, BOUND, BOUND, BOUND];
  const stroke = four(bv, ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']);
  if (stroke || bv.strokeWeight) out.strokeWeight = stroke ? stroke.map((w) => w || (bv.strokeWeight ? BOUND : null)) : [BOUND, BOUND, BOUND, BOUND];
  if (bv.opacity) out.opacity = BOUND;
  for (const k of ['minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'width', 'height']) if (bv[k]) out[k === 'width' ? 'w' : k === 'height' ? 'h' : k] = BOUND;
  // a boolean variable showing or hiding the layer (REST boundVariables.visible; the walk's since 0.95.0)
  if (bv.visible) out.visible = BOUND;
  // (a text's own, of a text no style names and whose parts share one face; a face's style from 0.146.0)
  if (n.type === 'TEXT' && since(walk, '0.145.0') && !(n.styles && n.styles.text) && !(n.characterStyleOverrides || []).some(Boolean)) for (const k of TEXT_BINDABLE) if (faceBound(bv, k, walk)) out[k] = BOUND;
  return Object.keys(out).length ? out : null;
}
// the stored bindings with each name as BOUND, a radius said once as its four corners
export function bindingsOurs(b) {
  if (!b) return null;
  const out = {};
  for (const [k, v] of Object.entries(b)) {
    if (k === 'radius' && !Array.isArray(v)) out[k] = [BOUND, BOUND, BOUND, BOUND];
    else out[k] = Array.isArray(v) ? v.map((x) => (x ? BOUND : null)) : BOUND;
  }
  return out;
}

const styleName = (ctx, n, k) => { const id = n.styles && (n.styles[k] || n.styles[k + 's']); return id && ctx.styles[id] ? ctx.styles[id].name : null; };
// an instance's component as the walk names it: its set's name and its own (the page prefix is not checkable)
function mainOf(ctx, n) {
  const c = ctx.components[n.componentId];
  if (!c) return null;
  const set = c.componentSetId && ctx.componentSets[c.componentSetId];
  return { name: set ? `${set.name} / ${c.name}` : c.name, owner: set ? set.name : c.name, key: set ? set.key : c.key, id: c.componentSetId || n.componentId };
}
// a swap whose component the response does not name is not checkable
export const UNNAMED = '@unnamed';
// a slot among an instance's properties, whose value REST gives as an object and the walk's API as none: no value is stored
const SLOTTED = '@slot';
const swapName = (ctx, id) => { const c = ctx.components[id]; if (!c) return UNNAMED; const s = c.componentSetId && ctx.componentSets[c.componentSetId]; return s ? s.name : c.name; };
/* The component each instance swap of an instance holds, by the property's full key, held to what the walk records from
   0.135.0 (its `swaps`, byKey): its id, its key, and a variant's set's key and own name; its id alone, `unnamed`, where the response names no
   component of it. */
function swapsOf(ctx, n) {
  if (!since(ctx.walk, '0.135.0')) return null;
  const all = Object.entries(n.componentProperties || {}).filter(([, p]) => p.type === 'INSTANCE_SWAP' && typeof p.value === 'string').map(([k, p]) => {
    const c = ctx.components[p.value], s = c && c.componentSetId && ctx.componentSets[c.componentSetId];
    return [k, !c || (c.componentSetId && !s) ? { id: p.value, unnamed: true } : { id: p.value, ...(c.key && { key: c.key }), ...(s && { ...(s.key && { setKey: s.key }), variant: c.name }) }];
  });
  return all.length ? Object.fromEntries(all) : null;
}
/* What a pattern repeats or a reaction goes to, as the walk names it from 0.146.0: a component by its key, a variant by its
   set's and its own name, a layer of the same variant by its path (`ctx.here`, placesIn's); UNNAMED where the response
   names nothing of that id (a layer elsewhere: its id is one file's own). */
const goesTo = (ctx, id) => {
  if (ctx.here && ctx.here.has(id)) return { layer: ctx.here.get(id) };
  const c = ctx.components[id], s = c ? c.componentSetId && ctx.componentSets[c.componentSetId] : ctx.componentSets[id];
  if (c && c.componentSetId) return s && s.key ? { component: s.key, variant: c.name } : UNNAMED;
  return (c || s) && (c || s).key ? { component: (c || s).key } : UNNAMED;
};
/* Each layer of a variant by its id, its path as the walk's `placeOf` gives it: no hidden layer, none inside an instance. */
function placesIn(root) {
  const shown = (n) => ({ name: n.name, id: n.id, children: n !== root && n.type === 'INSTANCE' ? [] : (n.children || []).filter((c) => c.visible !== false).map(shown) }), out = new Map();
  layerPaths(shown(root), (n, p) => { out.set(n.id, p); });
  return out;
}
/* Both sides with that place, or without it on either where REST's answer names nothing of that id, or
   states none: said by name. One REST names and the store does not is a difference. */
function bothNamed(t, k, a, b, key) {
  const { [key]: x, ...ra } = a, { [key]: y, ...rb } = b;
  if ((x === undefined && y === undefined) || x === null || y === null) return [a, b];
  // (a variant whose set the caller cannot name is held by its own name)
  const setless = x && y && y.variant && !y.component && x.variant === y.variant;
  if (x === UNNAMED || x === undefined || setless) { t.skip(`${k}.${key}: named by one file's own id, unread`); return [ra, rb]; }
  return [a, b];
}
/* An instance's properties, or a set's, each under Figma's full key (its label and, after `#`, its id), held to the store's:
   by that key wherever the store states an id; a label no other property here has is the same key without its id; a label
   several share, the store giving no id of any, is not told apart: left out on both sides, skipped by name. */
function byKey(t, field, a, b) {
  if (!a || !b) return [a && Object.fromEntries(Object.entries(a).map(([k, v]) => [aloneIn(a, k) ? bare(k) : k, v])), b];
  const x = {}, y = { ...b }, unsaid = new Set();
  for (const [k, v] of Object.entries(a)) {
    const label = bare(k);
    if (aloneIn(a, k)) x[k in b ? k : label] = v;
    else if (label in b && !Object.keys(a).some((o) => o !== label && bare(o) === label && o in b)) unsaid.add(label);
    else x[k] = v;
  }
  for (const label of unsaid) { delete y[label]; t.skip(`${field}.${label}: a label several properties share, their keys not stated`); }
  return [x, y];
}
/* Two properties of one label, which a walk from 0.153.0 keeps by Figma's full key in `propValues` and by the label alone in
   `props` and `swaps` (its last value): each under its own key, as byKey reads them. A label one of whose swaps the walk
   could not name (its value the bare id) stays as it is, not told apart. */
function keyedTwins(o) {
  const { propValues: pv, ...rest } = o;
  if (!pv) return o;
  const unnamed = new Set(Object.keys(pv).filter((k) => (o.propTypes || {})[k] === 'INSTANCE_SWAP' && typeof pv[k] === 'string').map(bare));
  const props = { ...o.props }, swaps = { ...o.swaps }, told = Object.keys(pv).filter((k) => !unnamed.has(bare(k)));
  for (const k of told) { delete props[bare(k)]; delete swaps[bare(k)]; }
  for (const k of told) {
    const v = pv[k];
    if (v && typeof v === 'object') { const { name, ...ref } = v; props[k] = name; swaps[k] = ref; } else props[k] = v;
  }
  return { ...rest, props, ...(Object.keys(swaps).length && { swaps }) };
}
/* Two properties of one label on an instance, whose values a contract says as a gap and never in `with` (derive's twinsOf): out
   of Figma's side where the gap says these very values, by name; where it says others, or none, they stay, a row. `by`: the
   contracts that may say it, each with the layer's part in it and the variant it is drawn in (a gap naming variants says those alone), the host's first and then each main's around the layer,
   outermost first: the first with a gap of that label is the one held to, as an outer one's word stands over an inner's. */
function twinsSaid(t, by, a) {
  const gaps = by.map(([c, id, variant]) => [id, (((c.unstated || {}).gaps) || []).filter((g) => g.kind === 'twin-props' && (!g.variants || g.variants.includes(variant))).map((g) => g.at)]), all = Object.entries(a.with || {}), keys = a.withKeys || {};
  for (const label of new Set(all.map(([k]) => bare(k)))) {
    const held = all.filter(([k]) => bare(k) === label);
    const [id, said] = gaps.find(([part, at]) => at.some((x) => x.startsWith(`${part} #${label}#`))) || [];
    if (held.length < 2 || !said || !said.includes(`${id} ${twinWords(held.map(([k, v]) => [k, v === SLOTTED ? undefined : v, typeof keys[k] === 'string' ? keys[k] : null]))}`)) continue;
    for (const f of ['with', 'withKeys']) if (a[f]) { a[f] = Object.fromEntries(Object.entries(a[f]).filter(([k]) => bare(k) !== label)); if (!Object.keys(a[f]).length) delete a[f]; }
    t.skip('two properties of one name, both values the contract\'s gap');
  }
}
const aloneIn = (o, k) => Object.keys(o).filter((x) => bare(x) === bare(k)).length === 1;
const instanceProps = (ctx, n) => Object.fromEntries(Object.entries(n.componentProperties || {}).map(([k, p]) => [k, p.type === 'INSTANCE_SWAP' && typeof p.value === 'string' ? swapName(ctx, p.value) : p.value && typeof p.value === 'object' ? SLOTTED : p.value]));
// a stroke's join, which REST leaves out at MITER, Figma's default: null there, and against a walk before 0.144.0, which
// recorded none
const joinOf = (n, ctx) => (n.strokeJoin && n.strokeJoin !== 'MITER' && (!ctx.walk || !versionLess(ctx.walk, '0.144.0')) ? n.strokeJoin : null);
/* A grid's tracks from REST's gridColumnsSizing or gridRowsSizing, "the string for the CSS grid-template-columns
   property": a px track FIXED, an fr one (minmax(0, 1fr) too) FLEX, one that fits its content HUG (the plugin API's
   GridTrackSize). A track written any other way is not guessed: the whole list is unread. */
export function tracksOf(css) {
  if (typeof css !== 'string' || !css.trim()) return undefined;
  const cut = (s) => { const out = []; let at = 0, cur = ''; for (const ch of s.trim()) { if (ch === '(') at++; if (ch === ')') at--; if (!at && /\s/.test(ch)) { if (cur) out.push(cur); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; };
  const out = [];
  for (const t of cut(css)) {
    const rep = /^repeat\(\s*(\d+)\s*,(.*)\)$/s.exec(t);
    if (rep) { const inner = tracksOf(rep[2]); if (!inner) return undefined; for (let i = 0; i < +rep[1]; i++) out.push(...inner); continue; }
    const px = /^([\d.]+)px$/.exec(t), fr = /^(?:minmax\(\s*0(?:px)?\s*,\s*)?([\d.]+)fr\)?$/.exec(t);
    if (px) out.push({ type: 'FIXED', value: +px[1] }); else if (fr) out.push({ type: 'FLEX', value: +fr[1] }); else if (/^(fit-content\(.*\)|max-content)$/.test(t)) out.push({ type: 'HUG' }); else return undefined;
  }
  return out;
}
// a word REST states off its default, which the walk leaves out (developers.figma.com/docs/rest-api/file-node-types)
const off = (v, standard) => (v === standard ? undefined : v);
/* A frame's grid and a child's cell in it, as REST states them; a fact it leaves out is left out (held where stated).
   Recorded by the walk from 0.132.0. `bv`: the bound fields, for the contract's side, which names a bound gap there. */
function gridOf(n, ctx, bv = {}) {
  if (n.layoutMode !== 'GRID' || !since(ctx.walk, '0.132.0')) return null;
  const all = { columns: n.gridColumnCount, rows: n.gridRowCount, columnGap: bv.gridColumnGap ? BOUND : n.gridColumnGap, rowGap: bv.gridRowGap ? BOUND : n.gridRowGap, columnSizes: tracksOf(n.gridColumnsSizing), rowSizes: tracksOf(n.gridRowsSizing), ...(since(ctx.walk, '0.145.0') && { gridAutoTracks: off(n.gridAutoTracks, 'NONE'), gridItemsPositioning: off(n.gridItemsPositioning, 'MANUAL') }) };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
}
function cellOf(n, parent, ctx) {
  if (!parent || parent.layoutMode !== 'GRID' || n.layoutPositioning === 'ABSOLUTE' || !since(ctx.walk, '0.132.0')) return null;
  const out = Object.fromEntries(Object.entries(CELL_AS).map(([k, as]) => [k, n[as]]).filter(([, v]) => v !== undefined));
  return Object.keys(out).length ? out : null;
}
// ours in the same terms: an alignment left out is AUTO, a hugging track has no size of its own
const gridOurs = (g) => { const size = (l) => l && l.map((t) => (t.type === 'HUG' ? { type: 'HUG' } : t)), num2 = (v) => (typeof v === 'string' ? BOUND : v); return { ...g, columnGap: num2(g.columnGap), rowGap: num2(g.rowGap), columnSizes: size(g.columnSizes), rowSizes: size(g.rowSizes) }; };
const cellOurs = (c) => ({ alignX: 'AUTO', alignY: 'AUTO', ...c });
/* What REST's documentation gives as a field's value where an answer leaves it out, and the walk that first recorded it
   (developers.figma.com/docs/rest-api/file-node-types, read 2026-12-23). */
const STANDARD = { gridAutoTracks: ['NONE', '0.145.0'], gridItemsPositioning: ['MANUAL', '0.145.0'], alignX: ['AUTO', '0.132.0'], alignY: ['AUTO', '0.132.0'] };
/* Two of these held field by field: one with a documented default is held to it; any other REST leaves out, or states in a form not read, is skipped by name. */
function perField(t, vname, p, k, a, b, walk) {
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [standard, from] = STANDARD[f] || [];
    if (standard && !(f in a) && since(walk, from)) { t.check(vname, p, `${k}.${f}`, standard, b[f] ?? standard); continue; }
    if (!(f in a)) { if (b[f] !== undefined) t.skip(`${k}.${f}: REST silent`); continue; }
    t.check(vname, p, `${k}.${f}`, a[f], b[f]);
  }
}
/* Each effect that draws, its values, as the walk records them where no style names them (0.94.0; a shadow's blend and
   whether it shows behind a see-through layer, 0.135.0). Every field a variable binds is said bound, as the walk's
   `bound` and the contract's token both are; a blur's, from 0.100.6, where the walk first names it. */
function effectLayersOf(n, ctx) {
  return (n.effects || []).filter((x) => x.visible !== false).map((x) => {
    const bv = x.boundVariables || {}, val = (key, v) => (bv[key] ? BOUND : v);
    if (x.type === 'LAYER_BLUR' || x.type === 'BACKGROUND_BLUR') return { type: x.type, blur: since(ctx.walk, '0.100.6') ? val('radius', x.radius) : x.radius, ...(x.blurType === 'PROGRESSIVE' && { blurType: 'PROGRESSIVE', ...(since(ctx.walk, '0.145.0') && stated(x, ['startRadius', 'startOffset', 'endOffset'])) }) };
    if ((x.type === 'NOISE' || x.type === 'TEXTURE') && since(ctx.walk, '0.145.0')) return { type: x.type, ...(typeof x.radius === 'number' && { blur: val('radius', x.radius) }), ...stated(x, ['noiseType', 'noiseSize', 'density', 'clipToShape', 'opacity', 'blendMode']), ...(x.color && { color: colour(x.color) }), ...(x.secondaryColor && { secondaryColor: colour(x.secondaryColor) }) };
    if (x.type === 'GLASS' && since(ctx.walk, '0.145.0')) return { type: 'GLASS', ...(typeof x.radius === 'number' && { blur: val('radius', x.radius) }), ...stated(x, ['lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion']) };
    if (x.type !== 'DROP_SHADOW' && x.type !== 'INNER_SHADOW') return { type: x.type };
    const late = since(ctx.walk, '0.135.0');
    return { type: x.type, x: val('offsetX', x.offset.x), y: val('offsetY', x.offset.y), blur: val('radius', x.radius), spread: val('spread', x.spread || 0), color: bv.color ? BOUND : colour(x.color),
      ...(late && x.blendMode && { blendMode: x.blendMode }), ...(late && x.type === 'DROP_SHADOW' && typeof x.showShadowBehindNode === 'boolean' && { showShadowBehindNode: x.showShadowBehindNode }) };
  });
}
// (a length that is a word is its token's name: the contract's side)
const effectOurs = ({ bound = {}, ...l }) => ({ ...l, ...Object.fromEntries(['x', 'y', 'blur', 'spread'].filter((f) => f in l).map((f) => [f, num(l[f])])), ...('color' in l && { color: LITERAL.test(String(l.color)) ? l.color : BOUND }), ...Object.fromEntries(Object.keys(bound).map((f) => [f, BOUND])) });
/* Whether two written colours hold the same channels and alpha, whatever space each names: REST's as `colour` rounds them, to
   an 8-bit step, the store's to four places (the walk's), so a channel is within half a step and what those places round. */
const channelsOf = (v) => {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(v), m = hex || /^(?:rgb\(|color\(display-p3 )([^/)]+)(?:\/\s*([\d.e-]+)\s*)?\)$/.exec(v);
  if (!m) return null;
  return hex ? { c: hex.slice(1).map((x) => parseInt(x, 16)), a: 1 } : { c: m[1].trim().split(/\s+/).map((x) => +x * (v.startsWith('color(') ? 255 : 1)), a: m[2] === undefined ? 1 : +m[2] };
};
const sameChannels = (x, y) => { const p = channelsOf(x), q = channelsOf(y); return !!p && !!q && p.c.length === q.c.length && p.c.every((v, i) => Math.abs(v - q.c[i]) <= 0.5 + 255 * 0.00005 + 1e-9) && Math.abs(p.a - q.a) <= 0.001 + 1e-9; };
/* What REST has no word for, left out of both sides of a paint or an effect and said by name: a video's scale mode and a
   grain's size on two axes (NOT_CHECKABLE). */
function unsaid(t, k, a, b) {
  if (Array.isArray(a) && Array.isArray(b)) { const both = a.map((x, i) => (i < b.length ? unsaid(t, k, x, b[i]) : [x])); return [both.map((x) => x[0]), b.map((y, i) => (i < a.length ? both[i][1] : y))]; }
  if (a && b && a.layers && b.layers) { const [x, y] = unsaid(t, k, a.layers, b.layers); return [{ ...a, layers: x }, { ...b, layers: y }]; }
  const type = (x) => (x && typeof x === 'object' ? x.type : String(x).split(':')[0]);
  // a Display P3 colour (the walk's from 0.145.0, by the file's own profile): REST gives a colour's numbers and names no space,
  // so the numbers and the alpha are held and the space alone is unread
  const wide = (x, y) => { if (typeof y !== 'string' || !y.startsWith('color(') || typeof x !== 'string' || !/^(#|rgb\()/.test(x) || !sameChannels(x, y)) return x; t.skip(`${k}: a Display P3 colour, REST names no space`); return y; };
  if (typeof b === 'string') a = wide(a, b);
  else if (a && b && typeof a === 'object' && type(a) === type(b)) {
    for (const c of ['color', 'secondaryColor']) if (c in a && c in b) a = { ...a, [c]: wide(a[c], b[c]) };
    if (a.stops && b.stops && a.stops.length === b.stops.length) a = { ...a, stops: a.stops.map((x, i) => ({ ...x, color: wide(x.color, b.stops[i].color) })) };
  }
  if (type(a) === 'SHADER' && type(b) === 'SHADER') { t.skip(`${k}: a shader's id and settings, unread`); return [a, b].map((x) => plainPaint({ type: 'SHADER', ...stated(x, ['blendMode', 'opacity']) })); }
  if (type(a) === 'PATTERN' && type(b) === 'PATTERN') { const o = (x) => (typeof x === 'string' ? { type: x } : x), [x, y] = bothNamed(t, k, o(a), o(b), 'source'); return [plainPaint(x), plainPaint(y)]; }
  if (!b || typeof b !== 'object' || type(a) !== type(b)) return [a, b];
  if (b.type === 'VIDEO' && 'scaleMode' in b) { const { scaleMode, ...rest } = b; t.skip(`${k}.scaleMode: REST silent`); return [a, plainPaint(rest)]; }
  if (b.type === 'IMAGE' && b.imageTransform && (a === 'IMAGE:CROP' || (a.scaleMode === 'CROP' && !a.imageTransform))) { const { imageTransform, ...rest } = b; t.skip(`${k}.imageTransform: REST silent`); return [a, plainPaint(rest)]; }
  // (REST's one number is the first axis's, as noiseSizeVector's x is noiseSize: to-figma.mjs)
  if (b.noiseSize && typeof b.noiseSize === 'object') { t.skip(`${k}.noiseSize.y: REST silent`); return [a, { ...b, noiseSize: b.noiseSize.x }]; }
  return [a, b];
}
/* A bevel's threshold as a ratio: REST's strokeMiterAngle in degrees, the plugin API's limit 1 / sin(angle / 2), which is
   4 at the 28.96 degrees Figma makes a stroke with, left out as the walk leaves it (0.145.0). */
const miterOf = (n, ctx) => { if (typeof n.strokeMiterAngle !== 'number' || !since(ctx.walk, '0.145.0')) return null; const v = r2(1 / Math.sin(n.strokeMiterAngle * Math.PI / 360)); return v === 4 ? null : v; };
const strokeStyleOf = (n, ctx) => (since(ctx.walk, '0.145.0') ? styleName(ctx, n, 'stroke') : null);
// which way a frame scrolls in a prototype, REST's word and the plugin API's (NONE, neither way, is left out)
const SCROLLS = { HORIZONTAL_SCROLLING: 'HORIZONTAL', VERTICAL_SCROLLING: 'VERTICAL', HORIZONTAL_AND_VERTICAL_SCROLLING: 'BOTH' };
/* How a layer sits while its frame scrolls, REST's scrollBehavior (IsLayerTrait, figma/rest-api-spec: SCROLLS, FIXED, STICKY_SCROLLS) in
   the contract's words. The plugin API counts a frame's fixed layers and has no word for a sticky one, so the store's
   silence is a difference; in any auto layout it counts 0 where REST says FIXED, so a silence there is unread
   (figma-fact:fixed-children-count-reads-0-in-auto-layout). */
export const shownKids = (n) => (n.children || []).filter((c) => c.visible !== false);
export const autoLaid = (n) => !!n && !!n.layoutMode && n.layoutMode !== 'NONE';
const FLOW = "scrollBehavior: an auto layout's, which the plugin API counts as 0";
const HELD = { FIXED: 'fixed', STICKY_SCROLLS: 'sticky' };
/* A layer's blend where it has one: PASS_THROUGH, Figma's default, is none; NORMAL isolates the layer's own children, a
   blend the walk records from 0.145.0. */
const blendsAs = (n, ctx) => !!n.blendMode && n.blendMode !== 'PASS_THROUGH' && (n.blendMode !== 'NORMAL' || since(ctx.walk, '0.145.0'));
const heldAt = (n, ctx) => (since(ctx.walk, '0.145.0') ? HELD[n.scrollBehavior] : undefined);
/* A layer's Dev Mode notes and prototype reactions, on both sides in what both state: REST's Annotation has a label and
   pinned properties and no category; a reaction's ids are one file's own, and REST alone states a duration's unit. */
const notesOf = (list) => list.map((a) => ({ text: plainText(a.label ?? a.text), properties: (a.properties || []).map((p) => p.type || p) }));
const reactionsOf = (list) => list.map(({ trigger, actions }) => ({ trigger: trigger && stated(trigger, ['type', 'device', 'keyCodes']), actions: (actions || []).map((x) => ({ ...stated(x, ['type', 'url', 'navigation', 'mediaAction']), ...(x.destination !== undefined && { destination: x.destination }), ...(x.transition && { transition: { ...stated(x.transition, ['type', 'direction']), easing: x.transition.easing && x.transition.easing.type } }) })) }));
/* The notes a placed layer's component holds for it: the same layer's in each instance around it, out to its own component
   (its id less its first parts), and for an instance its component's. `whole`: the answer has all of them (`noted`, readElsewhere's). */
function componentNotes(n, noted) {
  const parts = String(n.id).startsWith('I') ? String(n.id).slice(1).split(';') : [];
  const ids = parts.slice(1).map((_, i) => parts.slice(i + 1)).map((x) => (x.length > 1 ? `I${x.join(';')}` : x[0]));
  if (n.type === 'INSTANCE' && n.componentId) ids.push(n.componentId);
  return { notes: notesOf(ids.flatMap((id) => (noted && noted.get(id)) || [])), whole: !!noted && ids.length > 0 && ids.every((id) => noted.has(id)) };
}
/* `ours` a layer's notes or reactions as stored, held to REST's own list `theirs` (none given: unread, said). A placed
   layer's notes are its own and its component's, which REST keeps on the component: one the
   component's own list has is said so, any other is held as the layer's own. `placed`: that layer in REST, or null. */
// `ctx`: what names a reaction's destination; `self`: the key of the set the contract is of (its `{variant}` is that set's)
function listed(t, variant, p, field, theirs, ours, placed, ctx = null, self = null) {
  if (ours === CLEARED) ours = [];
  const notes = field !== 'reactions', read = notes ? notesOf : reactionsOf;
  if (!Array.isArray(theirs)) { if (ours && ours.length) t.skip(`${field}: REST silent`); return; }
  if (!notes) {
    const each = (list, f) => (list || []).map((x) => ({ ...x, actions: (x.actions || []).map((y) => (y ? f(y) : y)) }));
    // (a walk before 0.146.0 recorded no destination: said, never judged)
    const late = since(ctx.walk, '0.146.0');
    if (!late && theirs.some((x) => (x.actions || []).some((y) => y && 'destinationId' in y))) t.skip("reactions.destination: stated by REST, not recorded by the store's older walk");
    theirs = each(theirs, (y) => ('destinationId' in y && late ? { ...y, destination: y.destinationId === null ? null : goesTo(ctx, y.destinationId) } : y));
    ours = each(ours, (y) => (y.destination && y.destination.variant && !y.destination.component && self ? { ...y, destination: { component: self, variant: y.destination.variant } } : y));
  }
  const a = read(theirs); let b = read(ours || []);
  if (!notes) a.forEach((x, i) => { const y = b[i]; if (y && y.actions.length === x.actions.length) x.actions.forEach((z, j) => { [x.actions[j], y.actions[j]] = bothNamed(t, 'reactions', z, y.actions[j], 'destination'); }); });
  if (!a.length && !b.length) return;
  if (notes && (ours || []).some((x) => x.category)) t.skip(`${field}.category: REST silent`);
  if (!notes) t.skip('reactions: durations, unread');
  if (notes && placed) {
    const { notes: main, whole } = componentNotes(placed, ctx && ctx.noted), known = (x) => main.some((y) => same(x, y)), extra = b.filter((x) => !a.some((y) => same(x, y)));
    if (extra.some(known)) t.skip(`${field}: a placed layer's, its component's own`);
    if (!whole && a.length + extra.length === b.length && !extra.every(known)) t.skip(`${field}: a placed layer's, its component not in the answer`);
    b = b.filter((x) => !extra.includes(x) || !(known(x) || (!whole && a.length + extra.length === b.length)));
  }
  t.check(variant, p, field, a, b);
}
/* A layer's reactions, held from the walk that first recorded them (0.145.0); before it, what either side has is said. */
function reacted(t, variant, p, n, ours, ctx, self = null) {
  if (since(ctx.walk, '0.145.0')) listed(t, variant, p, 'reactions', n.interactions, ours, null, ctx, self);
  else if ((n.interactions || []).length || (ours || []).length) t.skip('reactions: stated by REST, not recorded by the store\'s older walk');
}
/* A layer's facts recorded from 0.145.0, said alike by the walk and the contract. */
function lateFacts(n, ctx) {
  const o = {};
  if (!since(ctx.walk, '0.145.0')) return o;
  if (n.isMask && n.maskType) o.maskType = n.maskType;
  if (n.targetAspectRatio) o.targetAspectRatio = { x: n.targetAspectRatio.x, y: n.targetAspectRatio.y };
  if (SCROLLS[n.overflowDirection]) o.overflowDirection = SCROLLS[n.overflowDirection];
  if (Array.isArray(n.layoutGrids) && n.layoutGrids.length) o.layoutGrids = n.layoutGrids.map(layoutGridOf);
  const st = n.type === 'TEXT' ? n.style || {} : {};
  if (st.opentypeFlags && Object.keys(st.opentypeFlags).length) o.openTypeFeatures = Object.fromEntries(Object.entries(st.opentypeFlags).map(([k, v]) => [k, v === 1]));
  if (st.hyperlink) o.hyperlink = { type: st.hyperlink.type, value: st.hyperlink.type === 'NODE' ? st.hyperlink.nodeID : st.hyperlink.url };
  return o;
}
const wrapsApart = (n, ctx) => n.layoutWrap === 'WRAP' && n.counterAxisAlignContent && n.counterAxisAlignContent !== 'AUTO' && since(ctx.walk, '0.145.0');
/* A layout grid in one set of words, whichever side states it: its pattern, alignment and numbers, a bound one BOUND. */
const GRID_NUMBERS = ['sectionSize', 'gutterSize', 'offset', 'count'];
function layoutGridOf(g) {
  const bv = g.boundVariables || {}, o = { pattern: g.pattern, visible: g.visible !== false };
  if (g.pattern !== 'GRID') o.alignment = g.alignment;
  // (a stretched grid's section and a centred one's offset are moot: each API fills or leaves out its own)
  for (const k of g.pattern === 'GRID' ? ['sectionSize'] : GRID_NUMBERS) if (bv[k]) o[k] = BOUND; else if (typeof g[k] === 'number' && g[k] >= 0 && !(k === 'sectionSize' && g.alignment === 'STRETCH') && !(k === 'offset' && g.alignment === 'CENTER')) o[k] = r2(g[k]);
  if (g.color) o.color = colour(g.color);
  return o;
}

// REST's names for an overridden field where the plugin API's differ
const OVERRIDE_NAME = { preserveRatio: 'constrainProportions', transitionNodeID: 'reactions', transitionDuration: 'reactions', transitionEasing: 'reactions' };
// (the overrides that open an instance, as the walk that stored it reads them: since 0.101.0 its own props, name and
// visibility alone open nothing, while on a layer inside it they do; before, those fields opened nothing anywhere.
// `walk`: the stored walk's release, none the newest)
// (and since 0.108.0 a plugin's data opens nothing, wherever it is: no override of how anything looks)
const OWN_ONLY = ['componentProperties', 'name', 'visible'];
const overridesOf = (n, walk = null) => (n.overrides || []).map((ov) => (!walk || !versionLess(walk, '0.108.0') ? { ...ov, overriddenFields: (ov.overriddenFields || []).filter((f) => f !== 'pluginData') } : ov))
  .filter((ov) => ov.overriddenFields.some((f) => ((!walk || !versionLess(walk, '0.101.0')) && ov.id !== n.id) || !OWN_ONLY.includes(f)));

/*
 * One REST node in the stored walk's words (plugins/design-system-snapshot walk()), read from Figma's JSON: the fields
 * the walk writes, under the same conditions, with a bound value as BOUND. `parent` is the REST parent.
 */
// a group's (or boolean's) children are placed in the frame that holds the group by the plugin API, in the group by
// REST: `origin` is that group's place, added back
const GROUPS = new Set(['GROUP', 'BOOLEAN_OPERATION']);
export function restWalk(n, ctx, depth = 0, parent = null, at, inInstance = false, origin = { x: 0, y: 0 }) {
  const { w, h } = sizeOf(n);
  const o = { name: n.name, type: n.type, w, h };
  const p = placeOf(n);
  if (depth > 0) {
    o.x = r2(p.x + origin.x); o.y = r2(p.y + origin.y);
    if (typeof at === 'number') o.index = at;
    const img = (n.fills || []).find((f) => f.type === 'IMAGE' && f.imageTransform);
    if (img) { const [[a, b]] = img.imageTransform; const deg = Math.round(Math.atan2(b, a) * 180 / Math.PI); if (deg) o.fillRotation = deg; }
    if (p.turned && n.absoluteBoundingBox && parent && parent.absoluteBoundingBox) {
      const b = n.absoluteBoundingBox, q = parent.absoluteBoundingBox;
      o.visual = { x: r2(b.x - q.x), y: r2(b.y - q.y), w: r2(b.width), h: r2(b.height) };
    }
  }
  if (n.layoutMode && n.layoutMode !== 'NONE') {
    o.layout = n.layoutMode; o.pad = [n.paddingTop || 0, n.paddingRight || 0, n.paddingBottom || 0, n.paddingLeft || 0];
    o.gap = n.itemSpacing || 0; o.wrap = n.layoutWrap === 'WRAP';
    if (o.wrap) o.crossGap = typeof n.counterAxisSpacing === 'number' ? n.counterAxisSpacing : o.gap;
    if (n.itemReverseZIndex) o.firstOnTop = true;
    o.align = (n.primaryAxisAlignItems || 'MIN') + '/' + (n.counterAxisAlignItems || 'MIN');
    const g = gridOf(n, ctx); if (g) o.grid = g;
    if (wrapsApart(n, ctx)) o.counterAxisAlignContent = n.counterAxisAlignContent;
  }
  const cell = cellOf(n, parent, ctx); if (cell) o.cell = cell;
  if (n.layoutSizingHorizontal) o.sizing = n.layoutSizingHorizontal + '/' + n.layoutSizingVertical;
  if (n.layoutPositioning === 'ABSOLUTE') o.absolute = true;
  const placed = o.absolute || !(parent && parent.layoutMode && parent.layoutMode !== 'NONE');
  if (placed && n.type !== 'COMPONENT' && !GROUPED.has(n.type) && n.constraints) {
    const c = `${H[n.constraints.horizontal] || n.constraints.horizontal}/${V[n.constraints.vertical] || n.constraints.vertical}`;
    if (c !== 'MIN/MIN') o.constraints = c;
  }
  for (const k of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (n[k]) o[k] = n[k];
  const radii = n.rectangleCornerRadii;
  if (radii && !radii.every((x) => x === radii[0])) o.radius = radii;
  else if (n.cornerRadius) o.radius = n.cornerRadius;
  if (n.cornerSmoothing) o.smoothing = r2(n.cornerSmoothing);
  if (n.isMask) o.mask = true;
  Object.assign(o, lateFacts(n, ctx));
  const fixed = (n.children || []).filter((c) => heldAt(c, ctx) === 'fixed').length; if (fixed) o.numberOfFixedChildren = fixed;
  if (heldAt(n, ctx) === 'sticky') o.position = 'sticky';
  // (the layer itself, by REST's own word, which the walk records from 0.146.0)
  if (heldAt(n, ctx) === 'fixed' && since(ctx.walk, '0.146.0')) o.scrollBehavior = 'FIXED';
  if (typeof n.opacity === 'number' && n.opacity !== 1) o.opacity = r2(n.opacity);
  const bound = bindingsOf(n, ctx.walk); if (bound) o.bindings = bound;
  if (n.explicitVariableModes && Object.keys(n.explicitVariableModes).length) { o.modes = BOUND; if (since(ctx.walk, '0.135.0')) o.modeIds = { ...n.explicitVariableModes }; }
  const presets = since(ctx.walk, '0.135.0') ? exportsOf(n) : []; if (presets.length) o.exports = presets;
  if (n.clipsContent) o.clips = true;
  if (blendsAs(n, ctx)) o.blendMode = n.blendMode;
  if (Array.isArray(n.strokeDashes) && n.strokeDashes.length) o.dashed = n.strokeDashes.map(r2);
  const strokes = (n.strokes || []);
  if (n.strokeCap && n.strokeCap !== 'NONE' && strokes.length) o.strokeCap = n.strokeCap;
  if (strokes.length && joinOf(n, ctx)) o.strokeJoin = joinOf(n, ctx);
  if (n.type === 'ELLIPSE' && n.arcData) {
    const a = n.arcData, deg = (r) => Math.round((r * 180) / Math.PI * 100) / 100;
    if (a.innerRadius || Math.abs(a.endingAngle - a.startingAngle - 2 * Math.PI) > 1e-6) o.arc = { start: deg(a.startingAngle), end: deg(a.endingAngle), inner: Math.round(a.innerRadius * 1000) / 1000 };
  }
  if (p.flip) o.flip = p.flip;
  if (p.rotation != null) o.rotation = p.rotation;
  if (Array.isArray(n.fills) && n.fills.length) { const f = paintsOf(n.fills, false, ctx.clearIds, ctx.walk, (id) => goesTo(ctx, id)); if (f.length) o.fills = f; }
  const fs = styleName(ctx, n, 'fill'); if (fs) o.fillStyle = fs;
  if (strokes.length) {
    o.strokes = paintsOf(strokes, true, null, ctx.walk, (id) => goesTo(ctx, id));
    if (strokeStyleOf(n, ctx)) o.strokeStyle = strokeStyleOf(n, ctx);
    if (miterOf(n, ctx)) o.strokeMiterLimit = miterOf(n, ctx);
    const s = n.individualStrokeWeights;
    o.strokeSides = s ? [s.top, s.right, s.bottom, s.left] : [n.strokeWeight, n.strokeWeight, n.strokeWeight, n.strokeWeight];
    o.strokeAlign = n.strokeAlign;
  }
  // (stated of a frame with no stroke too)
  if ('strokesIncludedInLayout' in n) o.strokesInLayout = n.strokesIncludedInLayout;
  const es = styleName(ctx, n, 'effect');
  // (an effect with no style only where one draws, as the walk records it from 0.99.1 on; an earlier walk wrote the word
  // for hidden ones too, so a store it took is read so; no walk stamped is the newest)
  const shownFx = (n.effects || []).some((e) => e.visible !== false), oldFx = !!ctx.walk && versionLess(ctx.walk, '0.99.1');
  if (es) o.effect = es; else if (shownFx || (oldFx && (n.effects || []).length)) o.effect = 'literal';
  if (!es && shownFx && since(ctx.walk, '0.94.0')) o.effectLayers = effectLayersOf(n, ctx);
  if ((n.effects || []).length) {
    const kinds = n.effects.filter((e) => e.visible !== false).map((e) => e.type + (e.blurType === 'PROGRESSIVE' ? '_PROGRESSIVE' : '') + ((e.type === 'INNER_SHADOW' || e.type === 'DROP_SHADOW') && (e.spread || e.boundVariables?.spread) ? ':spread' : ''));
    if (kinds.length) o.effects = kinds; // (a bound spread may store 0 after a colour re-bind, as the walk tags it)
  }
  if (n.type === 'TEXT') {
    const st = n.style || {};
    o.text = String(n.characters || '').slice(0, 400);
    const mixed = (n.characterStyleOverrides || []).some(Boolean);
    o.textStyle = mixed ? 'mixed' : styleName(ctx, n, 'text') || 'literal';
    if (o.textStyle === 'literal') { if (typeof st.fontSize === 'number') o.fontSize = r2(st.fontSize); if (st.fontFamily) { o.fontFamily = st.fontFamily; o.fontStyle = st.fontStyle; } }
    o.textAlign = st.textAlignHorizontal;
    o.textAutoResize = st.textAutoResize || 'NONE';
    if (st.textTruncation && st.textTruncation !== 'DISABLED') o.truncate = st.textTruncation;
    if (st.maxLines > 0) o.maxLines = st.maxLines;
    if (st.paragraphSpacing > 0) o.paragraphSpacing = r2(st.paragraphSpacing);
    if (st.listSpacing > 0) o.listSpacing = r2(st.listSpacing);
    // (beside it, whether the text holds a list, as the walk records it from its segments (0.138.0): REST's lineTypes, one
    // per line, the one type every line holds or MIXED; none where REST gives none)
    if (st.listSpacing > 0 && listTypeOf(n)) o.listType = listTypeOf(n);
    faceStated(st, o);
    if (st.paragraphIndent > 0) o.paragraphIndent = r2(st.paragraphIndent);
    if (st.textCase && st.textCase !== 'ORIGINAL') o.textCase = st.textCase;
    if (st.textDecoration && st.textDecoration !== 'NONE') o.textDecoration = st.textDecoration;
    if (st.textAlignVertical && st.textAlignVertical !== 'TOP') o.textAlignVertical = st.textAlignVertical;
    if (st.letterSpacing) o.letterSpacing = r2(st.letterSpacing);
    o.lineHeight = lineHeightOf(st);
  }
  const inner = GROUPS.has(n.type) && depth > 0 ? { x: o.x, y: o.y } : { x: 0, y: 0 };
  if (n.type === 'INSTANCE') {
    const m = mainOf(ctx, n);
    o.instanceOf = m ? m.name : null;
    if (m && m.key) o.instanceOfKey = m.key;
    if (m) o.instanceOfId = m.id;
    o.props = instanceProps(ctx, n);
    const types = Object.entries(n.componentProperties || {}).map(([k, p]) => [k, p.type]);
    if (types.length && since(ctx.walk, '0.153.0')) o.propTypes = Object.fromEntries(types);
    const sw = swapsOf(ctx, n);
    if (sw) o.swaps = sw;
    if (n.isExposedInstance === true && since(ctx.walk, '0.93.0')) o.exposed = true;
    const ov = overridesOf(n, ctx.walk);
    if (ov.length && depth < 12) {
      // REST names a style override inheritFillStyleId where the plugin API says fillStyleId
      // the plugin API's `textStyleId` alone is REST's `inheritTextStyleId,text`
      // (REST's `text` is always beside inheritTextStyleId: the text style's override, the plugin API's textStyleId)
      o.overrides = ov.map((x) => (x.overriddenFields.includes('inheritTextStyleId') && x.overriddenFields.includes('text') ? { overriddenFields: x.overriddenFields.filter((f) => f !== 'text') } : x)).map((x) => [...new Set(x.overriddenFields.map((f) => (OVERRIDE_NAME[f] || f.replace(/^inherit(\w)(\w*StyleId)$/, (_, a, b) => a.toLowerCase() + b))))].join(','));
    }
    // (its layers, where it has overrides, or where the store keeps them for a reason of the walk's own that REST lists as
    // no override: another library's component, a nested instance exposed or swapped, two booleans flipped. Read off
    // Figma's tree, so a layer the store made up is still a row, and one it lost there is a row too)
    if ((ov.length || (ctx.opened && ctx.opened.has(n.id))) && depth < 12) o.children = (n.children || []).filter((c) => c.visible !== false).map((c) => restWalk(c, ctx, depth + 1, n, undefined, true, inner));
    return o;
  }
  if (n.children && depth < 12) {
    o.children = [];
    for (const [i, c] of n.children.entries()) if (c.visible !== false) o.children.push(restWalk(c, ctx, depth + 1, n, inInstance ? undefined : i, inInstance, inner));
  }
  return o;
}
/* The ids of the instances a stored tree keeps the layers of. */
const openedIn = (tree, out = new Set()) => { for (const c of tree.children || []) { if (c.type === 'INSTANCE' && c.id && c.children) out.add(c.id); openedIn(c, out); } return out; };
/* A layer's export presets as the walk records them: an image's scale or size, which the plugin API states for PNG and JPG
   alone where REST gives every format one (ExportSettingsImage, ExportSettingsSVG, @figma/plugin-typings). */
const exportsOf = (n) => (n.exportSettings || []).map((e) => ({ format: e.format, ...(['PNG', 'JPG'].includes(e.format) && e.constraint && { constraint: e.constraint.type, value: e.constraint.value }), ...(e.suffix && { suffix: e.suffix }) }));
/* What the sets of a file say of a layer drawn elsewhere: `noted`, each layer's own notes by its id, `texts`, each component's own text by its id, and `painted`, the
   layers inside an instance some instance lists as painted over. An instance placed inside another does not repeat what its
   counterpart in that one's component lists (seen in REST's answers: "fills" listed on the icon in its host, an empty list on
   the same icon where that host is placed): the layer's id is looked up from each instance around it. */
const FILLED = ['fills', 'inheritFillStyleId'], STROKED = ['strokes', 'inheritStrokeStyleId', 'strokeWeight'];
const PAINTING = [...FILLED, ...STROKED, 'opacity', 'blendMode', 'visible', 'isMask', 'styleOverrideTable'];
export function readElsewhere(docs) {
  const texts = new Map(), painted = new Set(), noted = new Map();
  const visit = (n) => {
    noted.set(n.id, n.annotations || []);
    if (n.type === 'TEXT' && !String(n.id).startsWith('I')) texts.set(n.id, n);
    for (const o of n.overrides || []) if (o.overriddenFields.some((f) => PAINTING.includes(f))) painted.add(o.id);
    for (const c of n.children || []) visit(c);
  };
  docs.forEach(visit);
  return { texts, painted, noted };
}
const paintedOver = (id, painted) => { const ids = String(id).replace(/^I/, '').split(';'); return ids.slice(0, -1).some((_, i) => painted.has(`I${ids.slice(i).join(';')}`)); };
/* How much wider, and how far along, each layer of a tree is where its hugging texts take the width their own component
   draws them at. REST keeps the size a text was last laid out at: the same words in the same style can be 21 wide in their
   component and 16 in an instance of it (a character the face lacks, drawn by another font), and every layer that hugs
   the text, fills beside it or follows it moves with that. Figma's auto layout, exactly, on the horizontal axis; NaN
   where it is not settled here (a wrap, a grid, a clamp, a turn, a constraint), which equals no stored value. */
function remeasured(root, texts) {
  const moved = new Map(), grown = new Map();
  if (!texts || !texts.size) return moved;
  const fills = (n) => n.layoutSizingHorizontal === 'FILL', hugs = (n) => n.layoutSizingHorizontal === 'HUG';
  const flows = (c) => c.layoutPositioning !== 'ABSOLUTE', clamped = (n) => n.minWidth !== undefined || n.maxWidth !== undefined, sum = (l) => l.reduce((x, y) => x + y, 0);
  const row = (n) => n.layoutMode === 'HORIZONTAL' && n.layoutWrap !== 'WRAP';
  const ownText = (n) => { const id = String(n.id), m = id.startsWith('I') && texts.get(id.split(';').pop()); return m && m.size && n.size && ['characters', 'style', 'characterStyleOverrides', 'styleOverrideTable'].every((k) => same(m[k], n[k])) ? m : null; };
  // how much wider what a layer hugs makes it
  const grow = (n) => {
    const kids = shownKids(n), each = new Map(kids.map((c) => [c, grow(c)])), inFlow = kids.filter((c) => flows(c) && !fills(c));
    let g = 0;
    if (hugs(n)) {
      if (n.type === 'TEXT') { const m = ownText(n); g = m ? m.size.x - n.size.x : 0; }
      else if (inFlow.some((c) => each.get(c))) g = row(n) ? sum(inFlow.map((c) => each.get(c))) : n.layoutMode === 'VERTICAL' ? Math.max(...inFlow.map((c) => c.size.x + each.get(c))) - Math.max(...inFlow.map((c) => c.size.x)) : NaN;
      if (g && (clamped(n) || placeOf(n).turned)) g = NaN;
    }
    grown.set(n, g);
    return g;
  };
  const lay = (n, g) => {
    const kids = shownKids(n), inFlow = kids.filter(flows), put = (c, w, x) => { moved.set(c, { w, x }); lay(c, w); };
    const spare = g - sum(inFlow.filter((c) => !fills(c)).map((c) => grown.get(c))), filling = inFlow.filter(fills);
    let along = !row(n) || !spare || filling.length ? 0 : { MIN: 0, CENTER: spare / 2, MAX: spare }[n.primaryAxisAlignItems || 'MIN'] ?? NaN;
    for (const c of kids) {
      const own = grown.get(c);
      if (!flows(c) || !(row(n) || n.layoutMode === 'VERTICAL')) { const none = g || own ? NaN : 0; put(c, none, none); continue; }
      let w = !fills(c) ? own : row(n) ? spare / filling.length : g;
      if (w && fills(c) && clamped(c)) w = NaN;
      if (row(n)) { put(c, w, along); along += w; } else put(c, w, g === w ? 0 : { MIN: 0, CENTER: (g - w) / 2, MAX: g - w }[n.counterAxisAlignItems || 'MIN'] ?? NaN);
    }
  };
  const g = grow(root);
  moved.set(root, { w: g, x: 0 });
  lay(root, g);
  return moved;
}
const REMEASURED = "a hugging text its own component draws at another width in REST: the store holds the layout at that width";
/* The one colour the layers inside an instance paint, as the walk's mainGlyph reads it off the component: BOUND, or the
   colour; undefined where they paint none, several, or what is no one colour. `why`: REST cannot say. */
function glyphOf(n, ctx) {
  if (Object.values(n.componentProperties || {}).some((p) => p.type === 'BOOLEAN' || p.type === 'INSTANCE_SWAP')) return { why: "glyph: an instance's own booleans or swaps may draw other layers than its component" };
  // (the walk's glyph is the component's own colour, which a layer an instance around it paints over does not show)
  const over = (x) => (x.children || []).some((c) => paintedOver(c.id, ctx.painted) || over(c));
  if (ctx.painted && over(n)) return { why: "glyph: an instance around the icon paints its layers over, its component's own colour not read" };
  const ids = new Set(), colours = new Set();
  let mixed = false;
  const visit = (x) => {
    if (x.visible === false || mixed) return;
    if (x !== n && !x.isMask) {
      if ((typeof x.opacity === 'number' && x.opacity < 1) || (x.blendMode && !['NORMAL', 'PASS_THROUGH'].includes(x.blendMode))) { mixed = true; return; }
      const w = x.individualStrokeWeights, noStroke = w ? ['top', 'right', 'bottom', 'left'].every((k) => !w[k]) : x.strokeWeight === 0;
      if (Object.values(x.styleOverrideTable || {}).some((st) => st.fills)) { mixed = true; return; }
      for (const p of [...(x.fills || []), ...(noStroke ? [] : x.strokes || [])]) {
        const [said] = paintsOf([p], false, ctx.clearIds, ctx.walk);
        if (said === undefined) continue;
        if (typeof said !== 'string' || p.type !== 'SOLID' || (p.opacity ?? 1) < 1) { mixed = true; return; }
        if (said === BOUND) ids.add(p.boundVariables.color.id); else colours.add(said);
      }
    }
    if (x.type === 'BOOLEAN_OPERATION') return;
    for (const c of x.children || []) visit(c);
  };
  visit(n);
  if (mixed || (ids.size && colours.size)) return {};
  if (ids.size > 1) return { why: 'glyph: two variables, whose names are unread' };
  return ids.size ? { glyph: BOUND } : colours.size === 1 ? { glyph: [...colours][0] } : {};
}
// a line height as it was set: px, 'auto', or `N%` of the font size, REST's lineHeightUnit telling which
// (https://developers.figma.com/docs/rest-api/file-property-types/, TypeStyle; its lineHeightPercentFontSize left out of an
// answer, the px it gives beside the size say the percent)
function lineHeightOf(st) {
  if (!st.lineHeightUnit || st.lineHeightUnit === 'INTRINSIC_%') return 'auto';
  if (st.lineHeightUnit !== 'FONT_SIZE_%') return r2(st.lineHeightPx);
  return `${r2(st.lineHeightPercentFontSize ?? (st.lineHeightPx * 100) / st.fontSize)}%`;
}
// (a letter spacing's unit REST states nowhere: letterSpacing is "Space between characters in px", the same page. So one
// stated here, in px or as a share, is held to its px and its unit said unread, never passed as compared)
const SPACING_UNIT = 'letterSpacing: its unit, REST gives px alone', unitUnread = (v) => typeof v === 'number' || isShare(v) || (typeof v === 'string' && /^-?[\d.]+(px)?$/.test(v));

/* The stored node's fields in the same terms: bound names as BOUND, a percent spacing as px, all REST says of one; a line height in the unit it was set in. */
export function specOurs(s, figmaNode) {
  const o = keyedTwins({ ...s });
  delete o.children; delete o.notes;
  for (const k of Object.keys(UNHELD.spec)) delete o[k];
  if (o.bindings) o.bindings = bindingsOurs(o.bindings);
  if (o.modes) o.modes = BOUND;
  if (o.glyph && !LITERAL.test(o.glyph)) o.glyph = BOUND;
  // a turn the walk rounded to 0 is none, and its visual box the layer's own
  if (o.rotation === 0) { delete o.rotation; delete o.visual; }
  if (o.fills && Array.isArray(o.fills)) o.fills = o.fills.map(paintOurs);
  if (o.strokes && Array.isArray(o.strokes)) o.strokes = o.strokes.map(paintOurs);
  if (o.grid) o.grid = gridOurs(o.grid);
  if (o.cell) o.cell = cellOurs(o.cell);
  if (Array.isArray(o.effectLayers)) o.effectLayers = o.effectLayers.map(effectOurs);
  if (Array.isArray(o.layoutGrids)) o.layoutGrids = o.layoutGrids.map(layoutGridOf);
  const size = figmaNode && figmaNode.style && figmaNode.style.fontSize;
  const px = (v) => (typeof v === 'string' && !isShare(v) && v !== 'auto' ? r2(parseFloat(v)) : v);
  if ('letterSpacing' in o) o.letterSpacing = px(sharePx(size, o.letterSpacing) ?? o.letterSpacing);
  if ('lineHeight' in o) o.lineHeight = px(o.lineHeight);
  if (Array.isArray(o.overrides)) o.overrides = overrideFields(o.overrides);
  return o;
}
// an override's fields, sorted, a style id's left out (REST lists a fill style's override and not always a stroke's),
// and an entry of strokes or effects alone, either side's: REST has no inheritStrokeStyleId or inheritEffectStyleId, and
// lists a stroke or effect style's override as `strokes` or `effects`, or not at all, where the plugin API says
// strokeStyleId or effectStyleId (a count only: the fields' names are not checked)
const PAINT_ONLY = new Set(['strokes', 'effects']);
const overrideFields = (list) => list.map((x) => x.split(',').filter((f) => !/StyleId$/.test(f))).filter((fs) => fs.some((f) => !PAINT_ONLY.has(f))).map((fs) => fs.sort().join(',')).sort();
function restOurs(o, walk = null) {
  const out = { ...o };
  delete out.children;
  // a walk before 0.151.0 kept an instance's first eight, then a style's alone is left out: cut the same way for it alone
  if (Array.isArray(out.overrides)) out.overrides = overrideFields(since(walk, '0.151.0') ? out.overrides : out.overrides.slice(0, 8));
  return out;
}
const same = (a, b, tol = 0.011) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= tol;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i], tol));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); return [...ks].every((k) => same(a[k], b[k], tol)); }
  return a === b;
};

/* Each visible node of a REST tree by its store path (spec.cjs layerPaths: `A > B`, a repeat `A#2`). */
function byPath(tree) {
  const m = new Map([['$root', tree]]);
  layerPaths(visible(tree), (node, p) => { m.set(p, node.$n); });
  return m;
}
// the visible layers only, each holding its REST node (`$n`), as the walk sees a variant
const visible = (n) => ({ name: n.name, $n: n, children: (n.children || []).filter((c) => c.visible !== false).map(visible) });

/*
 * What one comparison found: its rows, how many fields it checked, and how many it skipped and why (a field REST does
 * not state, a text of mixed styles, a swap REST does not name). A skipped field is never a checked one, so a
 * component with nothing checked is "not checked", never a match.
 */
/* A slot's settings as both sides hold them: none, or none stated, is null (a walk before settings were read keeps none) */
const slotSettings = (x) => (x && Object.keys(x).length ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : null);
function tally(component, against) {
  const t = { rows: [], checked: 0, skipped: {} };
  t.check = (variant, p, field, figma, ours, eq = same) => { t.checked++; if (!eq(figma, ours)) t.rows.push({ component, variant, path: p, figma, ours, kind: `${against}:${field}`, against }); };
  t.differ = (variant, p, field, figma, ours) => { t.checked++; t.rows.push({ component, variant, path: p, figma, ours, kind: `${against}:${field}`, against }); };
  t.skip = (why, n = 1) => { t.skipped[why] = (t.skipped[why] || 0) + n; };
  return t;
}
/* What REST states of a layer that the store's walk was too old to record: `a` as that walk's release reads it, `late` as the
   newest does. No row, since the store could not hold it, and said by name, so an old store never reads as agreeing. */
const older = (t, a, late) => { for (const k of new Set([...Object.keys(a), ...Object.keys(late)])) if (!same(a[k], late[k])) t.skip(`${k}: stated by REST, not recorded by the store's older walk`); };
/* What a stored layer or a contract's part holds that no row compares, each with what is said of it (NOT_CHECKABLE's reasons):
   the one list, which the two sides' readings leave out by (specOurs, partOurs) and every one left out is counted by. A
   part's `parent` and `name` are what its layer is found by, so a wrong one is a part missing; its `order` is not compared;
   `filled` is derive's word that an instance fills a slot. Which release of the walk reads a field (derive.cjs FACTS) does
   not say this: it holds what the walk records, not what REST states. */
const NOTHING = 'compared with nothing', ADDRESS = 'what the part\'s layer is found by';
const UNHELD = { spec: { paths: NOTHING, outline: NOTHING, unrecorded: NOTHING, collections: NOTHING, glyphCollection: NOTHING },
  contract: { parent: ADDRESS, name: ADDRESS, order: NOTHING, paths: NOTHING, modes: NOTHING, collections: NOTHING, whileEmpty: NOTHING, canvas: NOTHING, shows: NOTHING, filled: NOTHING } };
const unheld = (t, side, x) => { for (const [k, why] of Object.entries(UNHELD[side])) if (x[k] !== undefined) t.skip(`${k}: ${why}`); };
/* The REST keys of a layer the oracle reads nowhere. A layer's REST JSON is read through `track`, which notes every key
   a comparison asks for; each key a layer carries that nothing asked for is skipped, counted by name (`REST key not
   read: k`), never passed over: a key Figma adds, or one FIELDS has no row for, shows in the report instead of
   vanishing. Keys listed here are Figma's own bookkeeping, no drawn fact. */
export const REST_IGNORED = {
  id: 'Figma\'s own id: the layer is matched by name and place, and the store\'s own id is held to it (diffTree)',
  pluginData: 'a plugin\'s private notes, nothing drawn',
  sharedPluginData: 'plugins\' shared notes, nothing drawn',
  devStatus: 'Dev Mode\'s ready-for-dev mark, nothing drawn',
  locked: 'an editing lock, nothing drawn',
  transitionNodeID: 'a prototype link, nothing drawn',
  transitionDuration: 'a prototype link, nothing drawn',
  transitionEasing: 'a prototype link, nothing drawn',
};
const TRACKED = new WeakMap();
export function track(node, seen) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return node;
  // (one proxy per layer per comparison: the layers compare by identity, and each comparison keeps its own `seen`)
  if (!TRACKED.has(seen)) TRACKED.set(seen, new WeakMap());
  const mine = TRACKED.get(seen);
  if (mine.has(node)) return mine.get(node);
  const proxy = new Proxy(node, {
    get(target, k) {
      if (typeof k === 'string') (seen.get(target.type) || seen.set(target.type, new Set()).get(target.type)).add(k);
      const v = Reflect.get(target, k);
      return k === 'children' && Array.isArray(v) ? v.map((c) => track(c, seen)) : v;
    },
  });
  mine.set(node, proxy);
  return proxy;
}
/* `seen`: per kind of layer (its REST type), the keys a comparison asked of one; an `in` probe asks nothing.
   Per key a layer under `root` carries that `seen` never holds for its kind and REST_IGNORED does not name: the layers carrying it. */
export function restUnread(root, seen) {
  const out = {};
  const visit = (n) => {
    if (!n || typeof n !== 'object') return;
    for (const k of Object.keys(n)) if (k !== 'children' && !(seen.get(n.type) || new Set()).has(k) && !(k in REST_IGNORED)) out[k] = (out[k] || 0) + 1;
    for (const c of Array.isArray(n.children) ? n.children : []) visit(c);
  };
  visit(root);
  return out;
}
const result = (t, raw, seen) => {
  if (raw) for (const [k, n] of Object.entries(restUnread(raw, seen))) t.skip(`REST key not read: ${k}`, n);
  return { rows: t.rows, checked: t.checked, skipped: t.skipped };
};

/* -------------------------------------------------------- figma vs the spec */

export function compareSpec(component, rawNode, spec, ctx) {
  const t = tally(component, 'spec'), seen = new Map(), setNode = track(rawNode, seen);
  const isSet = setNode.type === 'COMPONENT_SET';
  const variants = isSet ? setNode.children || [] : [setNode];
  // set level
  const defs = setNode.componentPropertyDefinitions || {};
  const [props, storedProps] = byKey(t, 'props', Object.fromEntries(Object.entries(defs).map(([k, d]) => [k, d.type === 'VARIANT' ? d.variantOptions : d.type])), spec.props || {});
  for (const k of new Set([...Object.keys(props), ...Object.keys(storedProps)])) t.check(null, `props.${k}`, 'props', props[k], storedProps[k]);
  // each slot's settings and preferred instances (REST states both on its SLOT definition; once said not to): a slot
  // the walk did not record says so as missing, never skipped (preferred keys sorted, as roundTrip compares them: their order is no claim)
  const [slots, storedSlots] = byKey(t, 'slots', Object.fromEntries(Object.entries(defs).filter(([, d]) => d.type === 'SLOT')), spec.slots || {});
  for (const [k, d] of Object.entries(slots)) {
    const w = storedSlots[k];
    if (!w) { t.differ(null, `slots.${k}`, 'slots', 'drawn', 'missing'); continue; }
    t.check(null, `slots.${k}.settings`, 'slots.settings', slotSettings(d.slotSettings), slotSettings(w.settings));
    t.check(null, `slots.${k}.preferred`, 'slots.preferred', (d.preferredValues || []).map((x) => x.key).sort(), [...(w.preferred || [])].sort());
  }
  if (isSet) {
    const want = Object.fromEntries(Object.entries(defs).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => [bare(k), d.defaultValue]));
    t.check(null, 'defaultVariant', 'defaultVariant', want, valuesOf(spec.defaultVariant || ''));
  }
  const meta = isSet ? ctx.componentSets[setNode.id] : ctx.components[setNode.id];
  if (meta) t.check(null, 'description', 'description', meta.description || '', spec.description || '', (a, b) => plainText(a) === plainText(b));
  else t.skip('description: the set is not in the response');
  // (the set's size; its own auto layout, which the walk records beside it since 0.102.0, is a frame's layout the
  // variants' own checks hold, never this size's)
  if (isSet && setNode.size) t.check(null, 'set', 'set', { w: r2(setNode.size.x), h: r2(setNode.size.y) }, spec.set && { w: spec.set.w, h: spec.set.h });
  // (as the walk that stored it read them: 0.90.0 on, into instances and per layer, 0.90.2 on only for keys no outer layer takes; the file's stamp, else a store's
  // single stamp from before files were stamped; none at all is the newest)
  const links = linksOf(variants, !ctx.walk || !versionLess(ctx.walk, '0.90.0') ? new Set(Object.keys(defs)) : null, !ctx.walk || !versionLess(ctx.walk, '0.90.2'));
  for (const k of new Set([...Object.keys(links), ...Object.keys(spec.links || {})])) t.check(null, `links.${k}`, 'links', links[k], (spec.links || {})[k]);
  // variant by variant
  const stored = new Map((spec.variants || []).map((v) => [v.name, v]));
  const figmaNames = new Set(variants.map((v) => v.name));
  for (const v of variants) {
    const s = stored.get(v.name);
    if (!s) { t.differ(v.name, '$root', 'variant', 'drawn', 'missing'); continue; }
    t.check(v.name, '$root', 'variant', true, true);
    const cx = { ...ctx, opened: openedIn(s), here: placesIn(v) };
    const walked = restWalk(v, cx);
    if (isSet) { const p = placeOf(v); walked.place = { x: p.x, y: p.y }; }
    diffTree(walked, s, v, t, cx, ctx.walk ? restWalk(v, { ...cx, walk: null }) : null);
  }
  // a stored variant Figma does not draw, other than a flipped boolean's (the walk's own: skipped)
  const booleans = Object.entries(defs).filter(([, d]) => d.type === 'BOOLEAN').map(([k]) => bare(k));
  for (const name of stored.keys()) {
    if (figmaNames.has(name)) continue;
    if (booleans.some((b) => new RegExp(`, ${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=(True|False)$`).test(name))) t.skip('flipped-boolean tree');
    else t.differ(name, '$root', 'variant', 'missing', 'stored');
  }
  return result(t, rawNode, seen);
}
/*
 * The stored token file's collections held to Figma's GET /v1/files/:key/variables/local, `answer` in its documented shape
 * (developers.figma.com/docs/rest-api/variables-endpoints; GetLocalVariablesResponse, figma/rest-api-spec): each local
 * variable's first alias per mode, scopes, code syntax and whether it is hidden from publishing. A fact the store keeps
 * for no variable, an alias whose target the answer does not name and an extended collection's modes are skipped by name.
 * The endpoint is Enterprise only (file_variables:read), and answers for the file as it is now, no version to ask: the run
 * reads it once a project (readVariables). No live answer has met this.
 */
export function compareVariables(tokens, answer) {
  const t = tally('variables', 'variables'), { variables = {}, variableCollections = {} } = (answer && answer.meta) || {};
  // an alias whose target the answer does not name: the store's own alias there is a name no id settles, a gap; a value it
  // keeps instead is the alias itself, held by its id, or a plain one, which is no alias
  const unnamedAlias = (at, id, alias, held, field) => {
    if (alias || held === undefined) { t.skip('alias: its target is not in the answer'); return; }
    t.check(null, at, field, id, held && held.type === 'VARIABLE_ALIAS' ? held.id : held);
  };
  // a colour at an opacity, part by part: a value, or the variable it names, its collection told by its id
  const composed = (at, raw, held) => {
    if (held === undefined) { t.skip('value: the store keeps none'); return; }
    if (!isComposed(held)) { t.differ(null, at, 'value', 'a colour and an opacity', held); return; }
    for (const k of ['color', 'opacity']) {
      const is = raw[k], has = held[k], link = is && is.type === 'VARIABLE_ALIAS', to = link && variables[is.id];
      if (link && !to) { unnamedAlias(`${at} ${k}`, is.id, has && has.variable, has, 'value'); continue; }
      if (!link || !has || !has.variable) { t.check(null, `${at} ${k}`, 'value', link ? to.name : k === 'color' ? colour(is) : r3(is), typeof has === 'number' ? r3(has) : has); continue; }
      if (has.collection && has.variable !== to.name) { t.differ(null, `${at} ${k}`, 'value', to.name, has.variable); continue; }
      const { home } = partHome(tokens, has), entry = home && tokens.collections[home];
      if (!entry || !entry.id) { t.skip("value: a composed colour's variable, its collection not settled by the store"); continue; }
      const ids = [entry.id, ...(entry.copies || [])];
      t.check(null, `${at} ${k} collection`, 'value', to.variableCollectionId, ids.includes(to.variableCollectionId) ? to.variableCollectionId : ids);
    }
  };
  for (const c of Object.values(variableCollections)) {
    if (c.remote) { t.skip('a collection of another library'); continue; }
    const s = (tokens.collections || {})[c.name];
    if (!s) { t.differ(null, c.name, 'collection', 'present', 'missing'); continue; }
    for (const v of c.variableIds.map((id) => variables[id]).filter((x) => x && !x.deletedButReferenced)) {
      const p = `${c.name}/${v.name}`, sorted = (l) => [...(l || [])].sort();
      const type = (s.types || {})[v.name];
      if (!type) t.skip('type: the store keeps none');
      else if (!v.resolvedType) t.skip('type: REST silent');
      else t.check(null, p, 'type', v.resolvedType, type);
      if (s.scopes) t.check(null, p, 'scopes', sorted(v.scopes), sorted(s.scopes[v.name])); else t.skip('scopes: the store keeps none');
      if (s.codeSyntax) t.check(null, p, 'codeSyntax', v.codeSyntax || {}, s.codeSyntax[v.name] || {}); else t.skip('codeSyntax: the store keeps none');
      t.check(null, p, 'hidden', !!v.hiddenFromPublishing, (s.hidden || []).includes(v.name));
      if (c.isExtension) { t.skip('alias: an extended collection\'s'); continue; }
      for (const m of c.modes) {
        const raw = (v.valuesByMode || {})[m.modeId], to = raw && raw.type === 'VARIABLE_ALIAS' ? variables[raw.id] : null;
        if (isComposed(raw)) { composed(`${p} @${m.name}`, raw, ((s.values || {})[m.name] || {})[v.name]); continue; }
        if (raw && raw.type === 'VARIABLE_ALIAS' && !to) { unnamedAlias(`${p} @${m.name}`, raw.id, ((s.alias || {})[m.name] || {})[v.name], ((s.values || {})[m.name] || {})[v.name], 'alias'); continue; }
        t.check(null, `${p} @${m.name}`, 'alias', to ? to.name : null, ((s.alias || {})[m.name] || {})[v.name] || null);
        if (!to) continue;
        const led = ((s.aliasTo || {})[m.name] || {})[v.name];
        // (walked with every alias from 0.151.0: one missing from such a store is lost, not unread)
        if (!led) {
          const release = (tokens._meta || {}).plugin;
          if (release && !versionLess(release, '0.151.0')) t.check(null, `${p} @${m.name} collection`, 'alias', to.variableCollectionId, null);
          else t.skip(release ? 'alias: its collection, which a walk before 0.151.0 does not record' : 'alias: its collection, which the store does not record, nor its release');
          continue;
        }
        // (the entry it leads to holds the ids of every collection joined in it; one the store has no entry of, its own)
        const home = Object.values(tokens.collections).find((x) => x.id === led.collectionId || (x.copies || []).includes(led.collectionId));
        const ids = home ? [home.id, ...(home.copies || [])] : [led.collectionId];
        t.check(null, `${p} @${m.name} collection`, 'alias', to.variableCollectionId, ids.includes(to.variableCollectionId) ? to.variableCollectionId : ids);
      }
    }
  }
  return { rows: t.rows, checked: t.checked, skipped: t.skipped };
}

// a description as words: REST gives it plain, the walk as markdown (a link's text, emphasis, a list's markers)
// (REST also drops the line a bold heading ends, so the words are held with no space between them)
export const plainText = (t) => String(t || '').replace(/^[ \t]*(?:[-*+]|\d+\.)[ \t]+/gm, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(+c)).replace(/(\*\*|__|\*|_|`)(\S(?:.*?\S)?)\1/g, '$2').replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1').replace(/[\s﻿​]+/g, '');

function diffTree(walked, stored, restRoot, t, ctx, latest = null) {
  const { walk } = ctx;
  const variant = walked.name;
  const fig = new Map([['$root', walked]]); layerPaths(walked, (n, p) => { fig.set(p, n); });
  const ours = new Map([['$root', stored]]); layerPaths(stored, (n, p) => { ours.set(p, n); });
  const rest = byPath(restRoot), moved = remeasured(restRoot, ctx.texts);
  const late = new Map([['$root', latest]]); if (latest) layerPaths(latest, (n, p) => { late.set(p, n); });
  for (const [p, f] of fig) {
    const o = ours.get(p);
    if (!o) { if (ours.has(parentPath(p))) t.differ(variant, p, 'layer', 'present', 'missing'); continue; }
    t.check(variant, p, 'layer', true, true);
    const a = restOurs(f, walk), b = specOurs(o, rest.get(p));
    if (unitUnread(o.letterSpacing)) t.skip(SPACING_UNIT);
    if (late.get(p)) older(t, restOurs(f, walk), restOurs({ place: f.place, ...late.get(p) }));
    unheld(t, 'spec', o);
    if (p === '$root') { delete a.name; delete b.name; }
    const n = rest.get(p); delete b.reactions;
    // (its id, which the walk records from 0.135.0; a store with no walk stamped and none kept says nothing of it)
    if (n && n.id !== undefined) { if ('id' in b || (walk && since(walk, '0.135.0'))) a.id = n.id; else t.skip(walk ? "id: stated by REST, not recorded by the store's older walk" : 'id: the store keeps none'); }
    if (n) { listed(t, variant, p, 'notes', n.annotations, o.notes, String(n.id).startsWith('I') || n.type === 'INSTANCE' ? n : null, ctx); reacted(t, variant, p, n, o.reactions, ctx); }
    if (!('numberOfFixedChildren' in b) && a.numberOfFixedChildren && autoLaid(n)) { delete a.numberOfFixedChildren; t.skip(FLOW); }
    if (!('scrollBehavior' in b) && a.scrollBehavior && autoLaid(rest.get(parentPath(p)))) { delete a.scrollBehavior; t.skip(FLOW); }
    if (f.textStyle === 'mixed' && b.bindings) { const all = Object.entries(b.bindings), kept = all.filter(([x]) => !TEXT_BINDABLE.includes(x)); if (kept.length < all.length) { t.skip('bindings: a mixed text\'s own, unread'); if (kept.length) b.bindings = Object.fromEntries(kept); else delete b.bindings; } }
    if (n && n.type === 'INSTANCE' && !f.children) {
      if ((n.children || []).some((c) => c.visible !== false)) t.skip("children: an instance kept bare, its component's own");
      // (its component one of this library's icons: by the tokens' list, or by the store's own word)
      const main = ctx.components[n.componentId], owner = mainOf(ctx, n);
      if (main && since(walk, '0.134.0') && ('glyph' in b || (main.remote === false && ctx.icons && ctx.icons.has(owner.owner)))) {
        const g = glyphOf(n, ctx);
        if (g.why) { t.skip(g.why); delete b.glyph; } else if (g.glyph) a.glyph = g.glyph;
      }
    }
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      // REST silent on a field the walk states: skipped, by name (an instance's corner smoothing, which the plugin API
      // reads through to its component; an ellipse's radius; whether strokes take room; sizing on a vector)
      if (!(k in a) && UNHEARD.includes(k)) { unheard(t, k, n); continue; }
      if ((k === 'grid' || k === 'cell') && a[k] && b[k]) { perField(t, variant, p, k, a[k], b[k], ctx.walk); continue; }
      if (!(k in a) && k === 'foreign') { t.skip('foreign: the walk\'s own mark, REST silent'); continue; }
      // (strokesIncludedInLayout is an auto-layout frame's, false where REST leaves it out there; on any other layer it is silent)
      if (!(k in a) && k === 'strokesInLayout' && autoLaid(n)) { t.check(variant, p, k, false, b[k]); continue; }
      if (!(k in a) && (k === 'strokesInLayout' || k === 'sizing' || (k === 'smoothing' && f.type === 'INSTANCE') || (k === 'radius' && f.type === 'ELLIPSE'))) { t.skip(`${k}: REST silent`); continue; }
      // (a vector's corners rounded vertex by vertex, mixed: no one radius REST states)
      if (!(k in a) && k === 'radius' && o.radius === 'mixed') { t.skip('radius: mixed per vertex, REST silent'); continue; }
      // (a corner smoothing on a layer with no radius on either side: REST states cornerSmoothing only beside a radius)
      if (k === 'smoothing' && !(k in a) && !('radius' in a) && (!('radius' in b) || b.radius === 'mixed')) { t.skip(b.radius === 'mixed' ? 'smoothing: radius mixed per vertex, REST silent' : 'smoothing: no radius, REST silent'); continue; }
      // (one style the store names for every run is the style REST names on the layer, whatever the runs override)
      if (k === 'textStyle' && a[k] === 'mixed' && k in b) { const own = b[k] !== 'mixed' && styleName(ctx, n, 'text'); if (own) t.check(variant, p, k, own, b[k]); else t.skip('textStyle of mixed text'); continue; }
      // how many layers an instance overrides (restOurs: of the first eight before 0.151.0); the fields' names are REST's own, not checkable
      if (k === 'overrides' && Array.isArray(a[k]) && Array.isArray(b[k])) { t.check(variant, p, k, a[k].length, b[k].length); continue; }
      if (k === 'instanceOf' && typeof a[k] === 'string' && typeof b[k] === 'string') { t.check(variant, p, k, a[k], b[k], (x, y) => y === x || y.endsWith('/' + x)); continue; }
      // (the one other value Figma's own reading gives it, to the hundredth: any third one is a row)
      if ((k === 'w' || k === 'x') && a[k] !== b[k] && moved.get(n) && moved.get(n)[k] && r2(a[k] + moved.get(n)[k]) === b[k]) { t.skip(`${k}: ${REMEASURED}`); continue; }
      if (k === 'props' || k === 'swaps') { const [x, y] = dropUnnamed(t, ...byKey(t, k, a[k], b[k])); a[k] = x; b[k] = y; }
      if (k === 'fills' || k === 'strokes' || k === 'effectLayers') { t.check(variant, p, k, ...unsaid(t, k, a[k], b[k])); continue; }
      t.check(variant, p, k, a[k], b[k]);
    }
  }
  for (const p of ours.keys()) if (!fig.has(p) && fig.has(parentPath(p))) t.differ(variant, p, 'layer', 'missing', 'present');
}
const parentPath = (p) => (p.includes(' > ') ? p.slice(0, p.lastIndexOf(' > ')) : '$root');


/* The plugin's propLinks, read off REST: which layers each property drives, hidden ones counted. From walk 0.90.0 on
   (`keys`, the set's own property keys) it also reads inside placed instances, a reference there being the set's only by
   one of its keys, and says each layer's own variants where they are fewer than the property's; before, not into
   instances, as the walk that stored the snapshot read them. From 0.90.2 (`narrow`) it reads inside instances only for
   the keys no outer layer takes. */
export function linksOf(roots, keys, narrow = false) {
  const links = {}, where = {}, byLayer = {};
  let root = '';
  const walk = (node, at, keys, inside = false) => {
    const seen = {};
    for (const c of node.children || []) {
      const k = c.visible === false ? (seen[c.name] || 0) + 1 : (seen[c.name] = (seen[c.name] || 0) + 1);
      const here = [...at, c.name + (k > 1 ? `[${k}]` : '')];
      const refs = c.componentPropertyReferences;
      if (refs) for (const kind of ['characters', 'visible', 'mainComponent']) {
        if (!refs[kind]) continue;
        if (inside && !keys.has(refs[kind])) continue;
        const prop = bare(refs[kind]);
        const l = links[prop] || (links[prop] = { kind, layers: [] });
        let i = l.layers.findIndex((x) => x.join('/') === here.join('/') && x.length === here.length);
        if (i < 0) { l.layers.push(here); i = l.layers.length - 1; }
        (where[prop] || (where[prop] = new Set())).add(root);
        const per = byLayer[prop] || (byLayer[prop] = []);
        (per[i] || (per[i] = new Set())).add(root);
      }
      if (c.type !== 'INSTANCE') walk(c, here, keys, inside);
      else if (keys) walk(c, here, keys, true);
    }
  };
  if (!narrow || !keys) for (const v of roots) { root = v.name; walk(v, [], keys); }
  else {
    for (const v of roots) { root = v.name; walk(v, [], null); }
    const only = new Set([...keys].filter((k) => k.includes('#') && !(bare(k) in links)));
    if (only.size) for (const v of roots) { root = v.name; walk(v, [], only); }
  }
  for (const [prop, l] of Object.entries(links)) {
    if (where[prop].size < roots.length) l.variants = roots.map((v) => v.name).filter((n) => where[prop].has(n));
    if (keys && byLayer[prop].some((x) => x.size < where[prop].size)) l.layerVariants = byLayer[prop].map((x) => roots.map((v) => v.name).filter((n) => x.has(n)));
  }
  return links;
}

/* ---------------------------------------------------- figma vs the contract */

const radiusList = (v) => (v == null ? undefined : Array.isArray(v) ? v.map(num) : [num(v), num(v), num(v), num(v)]);
const one = (list) => (!list || !list.length ? undefined : list.length === 1 ? list[0] : list);

// the letter spacing a text style was authored with, in px as REST states a layer's (`ctx.textStyles`, the store's);
// undefined where the store keeps none, a variable sets it (its value is a mode's), or two styles share the name
const styleSpacing = (ctx, name) => {
  const all = (ctx.textStyles || []).filter((s) => s.name === name), [s] = all, ls = s && s.authored && s.authored.letterSpacing;
  if (all.length !== 1 || !ls || typeof ls.value !== 'number' || (s.bound || {}).letterSpacing) return undefined;
  return ls.unit === 'PIXELS' ? r2(ls.value) : ls.unit === 'PERCENT' && typeof s.size === 'number' ? r2(ls.value / 100 * s.size) : undefined;
};
/* One REST node as a contract part says it, the parts ours states where-stated only (absolute.end/bottom). */
export function restPart(n, parent, ctx, propIds, frame = parent, { turned = false } = {}) {
  const e = { kind: KIND[n.type] || 'graphic' };
  const bv = boundOf(n);
  const { w, h } = sizeOf(n);
  const p = placeOf(n);
  const word = { FILL: 'fill', HUG: 'hug' };
  // a quarter-turned layer's sizing is said on its parent's axes, its size on its own: the contract says the words on
  // its own axes only where code draws it turned in a wrapper (`turned`, to-code turnedParts), else in Figma's order
  const quarter = turned && p.rotation != null && Math.abs(Math.abs(p.rotation) - 90) < 0.01;
  const [sh, sv] = quarter ? [n.layoutSizingVertical, n.layoutSizingHorizontal] : [n.layoutSizingHorizontal, n.layoutSizingVertical];
  e.width = bv.width ? BOUND : word[sh] || w;
  e.height = bv.height ? BOUND : word[sv] || h;
  if (n.layoutMode && n.layoutMode !== 'NONE') {
    const val = (k) => (bv[k] ? BOUND : n[k] || 0);
    e.layout = { direction: n.layoutMode === 'HORIZONTAL' ? 'row' : 'column', gap: val('itemSpacing'), align: ALIGN[n.primaryAxisAlignItems || 'MIN'], crossAlign: ALIGN[n.counterAxisAlignItems || 'MIN'],
      padding: { top: val('paddingTop'), end: val('paddingRight'), bottom: val('paddingBottom'), start: val('paddingLeft') } };
    if (n.layoutWrap === 'WRAP') { e.layout.wrap = true; e.layout.crossGap = bv.counterAxisSpacing ? BOUND : typeof n.counterAxisSpacing === 'number' ? n.counterAxisSpacing : e.layout.gap; }
    if (n.itemReverseZIndex) e.layout.firstOnTop = true;
    if (wrapsApart(n, ctx)) e.layout.counterAxisAlignContent = n.counterAxisAlignContent;
    // (a grid's children sit in its cells: no gap or alignment of the flow, the grid's own)
    const grid = gridOf(n, ctx, bv); if (grid) e.layout = { direction: 'grid', grid, padding: e.layout.padding };
  }
  const cell = cellOf(n, parent, ctx); if (cell) e.cell = cell;
  const fills = Array.isArray(n.fills) ? paintsOf(n.fills, false, ctx.clearIds, ctx.walk, (id) => goesTo(ctx, id)) : [];
  if (fills.length) e[n.type === 'TEXT' ? 'color' : 'background'] = one(fills);
  const fs = styleName(ctx, n, 'fill'); if (fs) e.fillStyle = fs;
  const strokes = Array.isArray(n.strokes) ? paintsOf(n.strokes, true, null, ctx.walk, (id) => goesTo(ctx, id)) : [];
  // a weight, bound or not, with no paint draws no stroke: no border (derive's normalForm, as code and the drawing read it)
  if (strokes.length) {
    const s = n.individualStrokeWeights;
    const side = (k, x) => (bv[k] || bv.strokeWeight ? BOUND : x);
    // each side's binding said whether or not REST gives the sides' weights (it leaves them out when all four are equal)
    const widths = [side('strokeTopWeight', s ? s.top : n.strokeWeight), side('strokeRightWeight', s ? s.right : n.strokeWeight), side('strokeBottomWeight', s ? s.bottom : n.strokeWeight), side('strokeLeftWeight', s ? s.left : n.strokeWeight)];
    e.border = { color: one(strokes), width: widths };
    if (n.strokeAlign === 'CENTER') e.border.align = 'center'; else if (n.strokeAlign === 'OUTSIDE') e.border.align = 'outside';
    if (Array.isArray(n.strokeDashes) && n.strokeDashes.length) e.border.dash = n.strokeDashes.map(r2);
    if (n.strokeCap && n.strokeCap !== 'NONE') e.border.cap = n.strokeCap.toLowerCase();
    if (strokeStyleOf(n, ctx)) e.border.strokeStyle = strokeStyleOf(n, ctx);
    if (miterOf(n, ctx)) e.border.strokeMiterLimit = miterOf(n, ctx);
    if (joinOf(n, ctx)) e.border.join = joinOf(n, ctx).toLowerCase();
    if ('strokesIncludedInLayout' in n) e.border.inLayout = n.strokesIncludedInLayout || undefined;
  }
  const radii = n.rectangleCornerRadii;
  const rb = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];
  const radius = radii ? radii.map((x, i) => (bv[rb[i]] ? BOUND : x)) : n.cornerRadius ? [0, 1, 2, 3].map((i) => (bv[rb[i]] ? BOUND : n.cornerRadius)) : rb.some((k) => bv[k]) ? rb.map((k) => (bv[k] ? BOUND : 0)) : undefined;
  if (radius && radius.some((x) => x !== 0)) e.radius = radius;
  { const bb = n.size ? {} : n.rotation ? {} : n.absoluteBoundingBox || {}, s = smoothingEffect(n.cornerSmoothing, radii || n.cornerRadius, n.size ? n.size.x : bb.width, n.size ? n.size.y : bb.height, n.layoutSizingHorizontal ? `${n.layoutSizingHorizontal}/${n.layoutSizingVertical}` : undefined, constraintsOf(n, parent)); if (s) e.smoothing = r2(s); }
  if (bv.opacity) e.opacity = BOUND; else if (typeof n.opacity === 'number' && n.opacity !== 1) e.opacity = r2(n.opacity);
  if (bv.visible) e.visible = BOUND;
  if (n.clipsContent) e.overflow = 'hidden';
  if (n.isMask) e.mask = true;
  Object.assign(e, lateFacts(n, ctx));
  if (blendsAs(n, ctx)) e.blend = n.blendMode.toLowerCase();
  if (n.layoutPositioning === 'ABSOLUTE') e.position = 'absolute';
  if (heldAt(n, ctx)) e.position = heldAt(n, ctx);
  const placed = n.layoutPositioning === 'ABSOLUTE' || (parent && !(parent.layoutMode && parent.layoutMode !== 'NONE'));
  if (parent && placed) {
    // the contract's place (REFERENCE, the shape): x and y, except a mirrored layer's on its mirrored axis, its near
    // edge, which is the box the eye sees where it is turned too, else its matrix origin less its size
    const bb = n.absoluteBoundingBox, pb = parent.absoluteBoundingBox;
    const near = (axis, size) => (p.turned && bb && pb ? r2(bb[axis] - pb[axis]) : r2(p[axis] - size));
    // (turned, the turned box's corner on both axes, as derive's boxAt takes the walk's visual box, never the matrix's
    // origin; with no bounding box here, the origin as before)
    const seen = p.turned && bb && pb;
    const box = { x: seen || p.flip === 'x' ? near('x', w) : p.x, y: seen || p.flip === 'y' ? near('y', h) : p.y, w, h };
    // inside a boolean, placed in the frame that holds it (as the plugin API places it); `frame` is that frame. A group's
    // child is in the group's own box, REST's place and the contract's (derive.cjs place)
    if (parent.type !== 'GROUP' && frame && frame !== parent && frame.absoluteBoundingBox && pb) { box.x = r2(box.x + pb.x - frame.absoluteBoundingBox.x); box.y = r2(box.y + pb.y - frame.absoluteBoundingBox.y); }
    const ps = sizeOf(parent);
    e.absolute = { x: box.x, y: box.y, end: r2(ps.w - box.x - box.w), bottom: r2(ps.h - box.y - box.h) };
    const c = GROUPED.has(n.type) ? groupConstraints(n, restWords) : n.constraints && restWords(n);
    if (c) {
      if (!(c.horizontal === 'min' && c.vertical === 'min')) e.constraints = c;
    }
  }
  for (const k of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (bv[k]) e[k] = BOUND; else if (n[k]) e[k] = n[k];
  if (p.rotation != null) e.rotation = p.rotation;
  if (p.flip) e.flip = p.flip;
  if (n.type === 'RECTANGLE') e.shape = 'rectangle';
  if (n.type === 'ELLIPSE') e.shape = 'ellipse';
  if (n.type === 'LINE') e.shape = 'line';
  if (n.type === 'ELLIPSE' && n.arcData) {
    const a = n.arcData, deg = (r) => Math.round((r * 180) / Math.PI * 100) / 100;
    if (a.innerRadius || Math.abs(a.endingAngle - a.startingAngle - 2 * Math.PI) > 1e-6) e.arc = { start: deg(a.startingAngle), end: deg(a.endingAngle), inner: Math.round(a.innerRadius * 1000) / 1000 };
  }
  const es = styleName(ctx, n, 'effect');
  if (es) e.shadow = es; else if ((n.effects || []).some((x) => x.visible !== false)) e.shadow = since(ctx.walk, '0.94.0') ? { layers: effectLayersOf(n, ctx) } : 'literal';
  // a slot holds what its property gives it
  const slot = n.componentPropertyReferences && n.componentPropertyReferences.slotContentId;
  if (refId(propIds, slot)) e.content = `{${refId(propIds, slot)}}`;
  if (n.type === 'TEXT') {
    const st = n.style || {};
    const ref = n.componentPropertyReferences && n.componentPropertyReferences.characters;
    e.content = refId(propIds, ref) ? `{${refId(propIds, ref)}}` : String(n.characters || '');
    const mixed = (n.characterStyleOverrides || []).some(Boolean);
    const style = styleName(ctx, n, 'text');
    e.typography = mixed ? 'mixed' : style || { size: st.fontSize, lineHeight: ((v) => (v === 'auto' ? 0 : v))(lineHeightOf(st)), weight: faceWeight(st.fontStyle).weight ?? st.fontWeight, italic: !!st.italic, family: st.fontFamily };
    // (each bound field of a literal face as bound)
    if (!mixed && !style) for (const [k, as] of Object.entries(FACE_AS)) if (faceBound(bv, k, ctx.walk)) e.typography[as] = BOUND;
    e.textAlign = TEXT_ALIGN[st.textAlignHorizontal] || st.textAlignHorizontal;
    e.autoResize = String(st.textAutoResize || 'NONE').toLowerCase();
    if (st.textAlignVertical === 'CENTER') e.verticalAlign = 'center'; else if (st.textAlignVertical === 'BOTTOM') e.verticalAlign = 'end';
    if (st.textTruncation === 'ENDING') e.truncate = true;
    if (st.maxLines > 0) e.maxLines = st.maxLines;
    faceStated(st, e);
    if (!style && faceBound(bv, 'paragraphIndent', ctx.walk)) e.paragraphIndent = BOUND; else if (st.paragraphIndent > 0) e.paragraphIndent = r2(st.paragraphIndent);
    if (!style && faceBound(bv, 'paragraphSpacing', ctx.walk)) e.paragraphSpacing = BOUND; else if (st.paragraphSpacing > 0) e.paragraphSpacing = r2(st.paragraphSpacing);
    // (a text the walk says holds no list, recorded from 0.138.0, has none to space: derive's dropUnlistedSpacing)
    if (st.listSpacing > 0 && !(since(ctx.walk, '0.138.0') && listTypeOf(n) === 'NONE')) e.listSpacing = r2(st.listSpacing);
    if (!style && faceBound(bv, 'letterSpacing', ctx.walk)) e.letterSpacing = BOUND; else if (st.letterSpacing) e.letterSpacing = r2(st.letterSpacing);
    if (st.textCase && st.textCase !== 'ORIGINAL') e.textCase = st.textCase.toLowerCase();
    if (st.textDecoration && st.textDecoration !== 'NONE') e.textDecoration = st.textDecoration.toLowerCase();
  }
  if (n.type === 'INSTANCE') {
    const m = mainOf(ctx, n);
    if (m) { e.component = m.owner; if (m.key) e.key = m.key; }
    const w = instanceProps(ctx, n);
    if (Object.keys(w).length) e.with = w;
    // (by key, a variant's its set's, as derive states it; null for one with no key)
    const sw = swapsOf(ctx, n);
    if (sw) e.withKeys = Object.fromEntries(Object.entries(sw).map(([k, r]) => [k, r.unnamed ? UNNAMED : r.setKey || r.key || null]));
    if (n.isExposedInstance === true && since(ctx.walk, '0.93.0')) e.exposed = true;
    const swap = n.componentPropertyReferences && n.componentPropertyReferences.mainComponent;
    if (refId(propIds, swap)) e.swappedBy = refId(propIds, swap);
  }
  return e;
}

// a literal typography as its parts (`literal 14/20 semibold italic Brand Sans Pro`), else the style's name
// (an object where a field of it is bound, derive.cjs textBindings: each by its value, a token as bound, said as { token }
// where the field's own value can be words and plainly where it is a number)
const worded = (v) => (v && typeof v === 'object' && typeof v.token === 'string' ? BOUND : v);
// (a face's field that can be bound, as typeOurs names it: its `font` dropped)
const FACE_AS = Object.fromEntries(TEXT_BINDABLE.filter((k) => /^font|^lineHeight$/.test(k)).map((k) => [k, k.replace(/^font(.)/, (_, c) => c.toLowerCase())]));
function typeOurs(v) {
  if (v && typeof v === 'object') {
    return { size: num(v.fontSize), lineHeight: worded(v.lineHeight), weight: num(v.fontWeight), italic: !!v.italic, family: familyNamed(worded(v.fontFamily)), ...(v.fontStyle && { style: worded(v.fontStyle) }) };
  }
  const m = /^literal (\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?%?) ([a-z]+)( italic)?(?: (.+))?$/.exec(String(v));
  if (!m) return v;
  return { size: +m[1], lineHeight: isShare(m[2]) ? m[2] : +m[2], weight: WEIGHTS[m[3]] ?? m[3], italic: !!m[4], family: familyNamed(m[5]) };
}
// the contract's own fields an instance can say it clears (derive)
const CLEARS = ['border', 'fillStyle', 'background', 'shadow', 'blend', 'targetAspectRatio', 'layoutGrids', 'overflowDirection', 'reactions'];
/* A contract part in the same terms: tokens as BOUND, a radius as its four corners, a border's width as four sides. */
export function partOurs(e) {
  const o = {};
  for (const [k, v] of Object.entries(e)) {
    if (k in UNHELD.contract) continue;
    // what an instance clears (rules.mjs CLEARED), as said: none (fields)
    if (v === CLEARED && CLEARS.includes(k)) { o[k] = CLEARED; continue; }
    if (k === 'width' || k === 'height') o[k] = v === 'hug' || v === 'fill' ? v : num(v);
    else if (k === 'background' || k === 'color') o[k] = Array.isArray(v) ? v.map(paintOurs) : paintOurs(v);
    else if (k === 'layout') {
      o.layout = { ...v, gap: num(v.gap), padding: v.padding && Object.fromEntries(Object.entries(v.padding).map(([s, x]) => [s, num(x)])) };
      if ('crossGap' in v) o.layout.crossGap = num(v.crossGap);
      if (v.grid) { o.layout.grid = gridOurs(v.grid); if (!('gap' in v)) delete o.layout.gap; }
    } else if (k === 'border') {
      const wd = Array.isArray(v.width) ? v.width.map(num) : v.width == null ? undefined : [num(v.width), num(v.width), num(v.width), num(v.width)];
      o.border = { ...v, color: Array.isArray(v.color) ? v.color.map(paintOurs) : paintOurs(v.color), width: wd };
      // a width per side is said as `sides` where none is bound
      if (v.sides && o.border.width == null) o.border.width = [v.sides.top, v.sides.end, v.sides.bottom, v.sides.start];
      delete o.border.sides;
    } else if (k === 'radius') o.radius = radiusList(v);
    else if (k === 'opacity' || /^(min|max)(Width|Height)$/.test(k)) o[k] = num(v);
    else if (k === 'visible') o.visible = BOUND;
    else if (k === 'typography') o.typography = typeOurs(v);
    else if (TEXT_BINDABLE.includes(k) && !(k in FACE_AS)) o[k] = typeof v === 'string' && !/^-?[\d.]+(%|px)?$/.test(v) ? BOUND : v;
    else if (k === 'shadow' && v && Array.isArray(v.layers)) o.shadow = { layers: v.layers.map(effectOurs) };
    else if (k === 'cell') o.cell = cellOurs(v);
    else if (k === 'layoutGrids' && Array.isArray(v)) o.layoutGrids = v.map(layoutGridOf);
    else o[k] = v;
  }
  return o;
}

/*
 * Which REST layer each contract part is: the one whose id the walk recorded for that part (`partOf`, each layer id to
 * its part, derive's partsById), never the one its name fits, since an instance can rename a layer and two layers can
 * share a name. Inside an instance a layer's id is `I<instance>;<layer in its component>`, so `inst` reads its rest as
 * the component's own id. A part no recorded id names is `unrecorded`: which layer it is is not said, so it is not
 * compared. Two drawn layers recorded as one part are ambiguous, never the first. An imported main's own layers carry
 * ids of this file, not the library's its instances' layers carry (figma-fact:remote-main-ids-differ): there `trees` is
 * the walk of the very component the instance names by id, and its layers are found by place (derive's layersByPlace).
 */
export function addressParts(flat, variant, partOf, { inst = false, trees = null } = {}) {
  const found = new Map([['root', variant]]), ambiguous = new Map(), taken = new Set([variant]);
  const pre = `I${String(variant.id).replace(/^I/, '')};`;
  const placed = trees && trees.length ? layersByPlace(variant, trees) : null;
  const idIn = (id) => { if (placed) return placed.get(id) ?? null; if (!inst) return id; if (typeof id !== 'string' || !id.startsWith(pre)) return null; const rest = id.slice(pre.length); return rest.includes(';') ? `I${rest}` : rest; };
  // (`met`: each layer a recorded id names, a hidden one too)
  const at = new Map(), met = new Map([[variant, 'root']]);
  const walk = (n, shown) => { for (const c of n.children || []) {
    const id = partOf && partOf.get(idIn(c.id)), here = shown && c.visible !== false;
    if (id !== undefined && id in flat && id !== 'root') { met.set(c, id); if (here) at.set(id, [...(at.get(id) || []), c]); }
    walk(c, here);
  } };
  walk(variant, true);
  for (const [id, ns] of at) { if (ns.length === 1) found.set(id, ns[0]); else ambiguous.set(id, ns.map((x) => `${x.name} (${x.id})`)); for (const n of ns) taken.add(n); }
  const known = new Set(partOf ? partOf.values() : []);
  const unrecorded = new Set(Object.keys(flat).filter((id) => id !== 'root' && !known.has(id)));
  // (the parts whose own layers here are not all told by id: one inside is no layer's, so a layer inside no id names may
  // be it. A component copied from another file keeps, in its instances, the ids its layers had there, which no walk reads)
  const seen = new Set(met.values()), short = new Set(Object.keys(flat).filter((id) => id !== 'root' && !seen.has(id)).map((id) => flat[id].parent || 'root').filter((id) => seen.has(id)));
  return { found, ambiguous, taken, unrecorded, met, short };
}

/* REST layers no part took, by their path in Figma's tree, inside an instance only where the walk goes (an instance
   that overrides something, every one around it too) */
function untaken(variant, taken, release = null) {
  const out = [];
  const walk = (n, at, open) => {
    for (const c of (n.children || []).filter((x) => x.visible !== false)) {
      const p = at ? `${at} > ${c.name}` : c.name;
      if (open && !taken.has(c)) out.push({ path: p, node: c });
      const opens = c.type !== 'INSTANCE' || overridesOf(c, release).length > 0;
      walk(c, p, open && opens);
      // (an instance the walk leaves shut whose only overrides show layers: those layers, which its host says)
      if (open && !opens) {
        const shown = new Set((c.overrides || []).filter((o) => (o.overriddenFields || []).includes('visible')).map((o) => o.id));
        const find = (m, q) => { for (const d of (m.children || []).filter((x) => x.visible !== false)) { const dp = `${q} > ${d.name}`; if (shown.has(d.id) && !taken.has(d)) out.push({ path: dp, node: d }); find(d, dp); } };
        if (shown.size) find(c, p);
      }
    }
  };
  walk(variant, '', true);
  return out;
}

/* Each Figma property's contract prop, by the property's full key: the prop of that very key, else of its name, type and default, else of
   its name and type, else of its name (a type that differs is then a row), each prop taken once and in order, so two
   of one name are two props. `defs` a set's definitions or an instance's componentProperties (no default: by order). */
const PROP_KIND = { VARIANT: ['enum', 'boolean'], BOOLEAN: ['boolean'], TEXT: ['string'], INSTANCE_SWAP: ['instance'], SLOT: ['slot'] };
export function propsOfDefs(defs, cprops) {
  const out = {}, used = new Set();
  const sameDefault = (d, p) => d.defaultValue !== undefined && (String(d.defaultValue) === String(p.default) || (p.figmaValues && p.values && p.figmaValues[p.values.indexOf(p.default)] === d.defaultValue));
  // (a prop that states a whole key takes the property of that very key first; one drawn anew has another id, so what is
  // left pairs by the name. An axis has no id, so a bare name may be its key and a property's name both: while a free
  // one of the prop's own kind shares the name, the prop takes no other)
  const kind = (k, p) => (p.axis ? defs[k].type === 'VARIANT' : defs[k].type === 'VARIANT' ? p.type === 'enum' : (PROP_KIND[defs[k].type] || []).includes(p.type));
  const mayBe = (k, p) => kind(k, p) || !Object.keys(defs).some((o) => !out[o] && bare(o) === bare(k) && kind(o, p));
  for (const [id, p] of Object.entries(cprops)) if (p.figma in defs && !out[p.figma] && (defs[p.figma].type !== 'VARIANT' || kind(p.figma, p))) { out[p.figma] = id; used.add(id); }
  const pick = (k, typed, dflt) => Object.entries(cprops).find(([id, p]) => !used.has(id) && bare(p.figma) === bare(k) && mayBe(k, p) && (!typed || (PROP_KIND[defs[k].type] || []).includes(p.type)) && (!dflt || sameDefault(defs[k], p)));
  for (const [typed, dflt] of [[true, true], [true, false], [false, false]]) for (const k of Object.keys(defs)) {
    if (out[k]) continue;
    const hit = pick(k, typed, dflt);
    if (hit) { out[k] = hit[0]; used.add(hit[0]); }
  }
  return out;
}

export function compareContract(component, rawNode, contract, ctx) {
  const t = tally(component, 'contract'), seen = new Map(), setNode = track(rawNode, seen);
  const isSet = setNode.type === 'COMPONENT_SET';
  const variants = isSet ? setNode.children || [] : [setNode];
  const defs = setNode.componentPropertyDefinitions || {};
  const cprops = contract.props || {};
  const idOfProp = propsOfDefs(defs, cprops);
  const hostOnly = { ...idOfProp, [ONLY]: new Set(Object.keys(defs)) };
  // props: each Figma property a contract prop of its type, default and options
  const TYPE = { VARIANT: 'enum', BOOLEAN: 'boolean', TEXT: 'string', INSTANCE_SWAP: 'instance', SLOT: 'slot' };
  for (const [k, d] of Object.entries(defs)) {
    const id = idOfProp[k], p = id && cprops[id];
    if (!p) { t.differ(null, `props.${bare(k)}`, 'props', d.type, 'missing'); continue; }
    const axisBool = d.type === 'VARIANT' && p.type === 'boolean' && p.axis;
    if (!axisBool) t.check(null, `props.${id}.type`, 'props.type', TYPE[d.type], p.type);
    if (d.type === 'VARIANT') {
      const opts = p.figmaValues || (axisBool ? ['False', 'True'] : null);
      if (opts) t.check(null, `props.${id}.figmaValues`, 'props.values', d.variantOptions, opts); else t.skip('props.values: the contract keeps no Figma spelling');
      const def = axisBool ? /^true$/i.test(d.defaultValue) : p.values && p.figmaValues ? p.values[p.figmaValues.indexOf(d.defaultValue)] : d.defaultValue;
      t.check(null, `props.${id}.default`, 'props.default', def, p.default);
    } else if (d.type === 'BOOLEAN') t.check(null, `props.${id}.default`, 'props.default', d.defaultValue, p.default);
    else if (d.type === 'SLOT' && p.type === 'slot') {
      t.check(null, `props.${id}.settings`, 'props.settings', slotSettings(d.slotSettings), slotSettings(p.settings));
      t.check(null, `props.${id}.preferred`, 'props.preferred', (d.preferredValues || []).map((x) => x.key).sort(), [...(p.preferred || [])].sort());
    }
  }
  const paired = new Set(Object.values(idOfProp));
  for (const [id, p] of Object.entries(cprops)) if (!paired.has(id)) t.differ(null, `props.${id}`, 'props', 'missing', p.type);
  // each variant's props in the contract's spelling, by the contract's own figmaValues
  const whenOf = (name) => {
    const when = {};
    for (const [fp, fv] of Object.entries(valuesOf(name))) {
      const id = idOfProp[fp]; if (!id) continue;
      const p = cprops[id], i = (p.figmaValues || []).indexOf(fv);
      if (p.type === 'boolean') when[id] = /^true$/i.test(fv);
      else when[id] = p.values && i >= 0 ? p.values[i] : fv;
    }
    return when;
  };
  // the grid: a combination drawn iff no invalid entry names it
  if (isSet && (Array.isArray(contract.invalid) || contract.drawn)) {
    const drawn = new Set(variants.map((v) => JSON.stringify(sortKeys(whenOf(v.name)))));
    const axes = Object.entries(defs).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => [bare(k), d.variantOptions]);
    if (axes.reduce((n, [, opts]) => n * opts.length, 1) <= 4096) for (const c of axes.reduce((acc, [k, opts]) => acc.flatMap((x) => opts.map((o) => ({ ...x, [k]: o }))), [{}])) {
      const name = Object.entries(c).map(([k, v]) => `${k}=${v}`).join(', ');
      const when = whenOf(name), isDrawn = drawn.has(JSON.stringify(sortKeys(when)));
      const invalid = undrawn(contract, when);
      t.check(null, name, 'invalid', isDrawn ? 'valid' : 'invalid', invalid ? 'invalid' : 'valid');
    } else if (contract.drawn) {
      // (too many to walk: each variant is one the contract draws, and it draws no more than there are)
      const whens = [...drawn].map((x) => JSON.parse(x)), props = Object.keys(whens[0] || {}), values = (k) => (contract.props[k].type === 'boolean' ? [false, true] : contract.props[k].values);
      for (const when of whens) t.check(null, JSON.stringify(when), 'drawn', 'valid', undrawn(contract, when) ? 'invalid' : 'valid');
      t.check(null, 'the set', 'drawn, how many', whens.length, drawnGrid(contract, props.map((k) => [k, values(k)])).length);
    } else t.skip('invalid: over 4,096 combinations');
  } else if (isSet) t.skip('invalid: the contract lists none');
  // part by part, each variant Figma draws; the parts the contract says turned on their own axes
  const turned = turnedParts(contract);
  // why a main no contract holds says what is inside it all the same: another library's, or an icon this one stores
  // (never one this project stores as a component, `ctx.own` by name: a sibling file's is remote too, and an icon's
  // name can be a component's)
  const elsewhere = (inst) => {
    const c = ctx.components[inst.componentId], m = mainOf(ctx, inst);
    // (a remote component of a stored one's name but another key is a namesake: another library's copy, never ours)
    const namesake = c && c.remote && ctx.ownKeys && ctx.ownKeys.has(m.owner) && !ctx.ownKeys.get(m.owner).has(m.key);
    if (!m || (ctx.own && ctx.own.has(m.owner) && !namesake)) return null;
    if (c && c.remote) return 'inside another library\'s component: that library\'s contract says it';
    return ctx.icons && ctx.icons.has(m.owner) ? 'inside an icon: its stored drawing says it' : null;
  };
  // a placed instance's main, expanded at the instance's props by its own contract (ctx.mains: its key → the contract)
  const expansions = new Map();
  // each contract's recorded layer ids, by part (ctx.layerParts); none, and no layer is paired
  const layerParts = (c) => (ctx.layerParts && ctx.layerParts(c)) || null, recordedIds = (layerParts(contract) || { size: 0 }).size > 0;
  const expansion = (inst) => {
    if (expansions.has(inst)) return expansions.get(inst);
    const m = mainOf(ctx, inst), main = m && ctx.mains ? ctx.mains(m.key, m.owner) : null;
    let x = null;
    if (main) {
      // (two of one label and type holding two values: the main's contract states neither's id, so which prop each is is not said)
      const held = Object.entries(inst.componentProperties || {});
      if (held.some(([k, p]) => held.some(([o, q]) => o !== k && bare(o) === bare(k) && q.type === p.type && !same(q.value, p.value)))) { t.skip(TWINS); expansions.set(inst, ALIKE); return ALIKE; }
      // (each of the instance's properties the main's prop of its name and type, by its full key: propsOfDefs)
      const ip = propsOfDefs(inst.componentProperties || {}, main.props || {});
      const when = whenOfProps(main, ip, instanceProps(ctx, inst));
      if (!when) { expansions.set(inst, UNSPELT); return UNSPELT; }
      // (a variant deleted from the set while an instance of it stands: expanded, the default's look would be taken for
      // it; the main says nothing of it, as one with no contract)
      if (undrawn(main, when)) { expansions.set(inst, null); return null; }
      const mflat = expand(main, when);
      const partOf = layerParts(main);
      if (!partOf || !partOf.size) { t.skip(NO_ID); expansions.set(inst, UNPAIRED); return UNPAIRED; }
      // (by id; an imported main's, whose ids are this file's own, by place in the main the instance names)
      const c = ctx.components[inst.componentId], byId = addressParts(mflat, inst, partOf, { inst: true });
      const trees = byId.met.size === 1 && c && c.remote && ctx.layerTrees ? ctx.layerTrees(main).filter((r) => r.id === inst.componentId) : [];
      const { found, met, short } = trees.length ? addressParts(mflat, inst, partOf, { inst: true, trees }) : byId;
      // a text a string prop fills says the instance's value for it; a part an instance prop swaps, the component it names
      // (and without the size the main's part keeps only while it is empty, whileEmpty: an instance's layer keeps none, derive's emptyless)
      const part = (id) => {
        const o = partOurs(mflat[id]); const r = /^\{(\w+)\}$/.exec(o.content || '');
        for (const f of mflat[id].whileEmpty || []) if (f in o) { delete o[f]; t.skip(`${f}: an empty main's minimum (whileEmpty), an instance's keeps none`); }
        // (a slot's placeholder is the main's own slot property, checked against its own set: what fills it at the host
        // is the instance's, never a property of the host's that REST names on the layer, whatever value the instance
        // gives that property; a text's placeholder takes the instance's words)
        if (r && mflat[id].kind === 'slot' && (main.props || {})[r[1]] && main.props[r[1]].type === 'slot') { delete o.content; t.skip('content: the main\'s own slot property'); }
        else if (r && typeof when[r[1]] === 'string') o.content = when[r[1]];
        // (a vector the main rounds per vertex, mixed: no one radius REST states, as for a host's own part)
        if (mflat[id].radius === 'mixed') { delete o.radius; t.skip('radius: mixed per vertex, REST silent'); }
        // (the main's own swap property is the main's to say, checked against its own set; at the host it drives nothing)
        if (o.swappedBy !== undefined) { delete o.swappedBy; t.skip('swappedBy: the main\'s own property'); }
        // (a part swapped to another component: the styling here that is the swapped-out one's own root's, `$out`, mainSays;
        // every field where that component has no contract to tell its own from this main's overrides, which stay)
        for (const [pid, p] of Object.entries(main.props || {})) if (p.type === 'instance' && (p.swaps || []).includes(id) && typeof when[pid] === 'string') {
          if (!sameComponent(o.component, when[pid])) {
            const old = o.key && ctx.mains ? ctx.mains(o.key) : null, R = old ? partOurs(atProps(old, o.with || {}).root || {}) : null;
            o.$out = STYLED.filter((f) => f in o && (!R || sortedJson(o[f]) === sortedJson(R[f])));
          }
          o.component = when[pid]; delete o.key; o.$swapped = true;
          // (its key as the instance's own property holds it, which `withKeys` is held to: another component of that name is not it)
          const held = (swapsOf(ctx, inst) || {})[Object.keys(ip).find((f) => ip[f] === pid)]; if (held && (held.setKey || held.key)) o.key = held.setKey || held.key;
        }
        return o;
      };
      x = { main, byNode: new Map([...found].map(([id, n]) => [n, id])), part, turned: turnedParts(main), flat: mflat, met, short };
    }
    expansions.set(inst, x);
    return x;
  };
  for (const v of variants) {
    ctx = { ...ctx, here: placesIn(v) };
    const flat = expand(contract, whenOf(v.name));
    const { found, ambiguous, taken, unrecorded } = addressParts(flat, v, layerParts(contract));
    const fpath = new Map([[v, '$root']]);
    layerPaths(visible(v), (x, p) => { fpath.set(x.$n, p); });
    const parentOf = new Map();
    const index = (n) => { for (const c of n.children || []) { parentOf.set(c, n); index(c); } };
    index(v);
    const inInstance = (n) => { for (let q = parentOf.get(n); q && q !== v; q = parentOf.get(q)) if (q.type === 'INSTANCE') return true; return false; };
    const ownProps = (n) => (inInstance(n) ? hostOnly : idOfProp);
    // whether a layer under `up` is no layer of the main placed at `q`, which so says nothing of it: `up` a nested instance
    // swapped for another component, whose layers are that one's own and take the main's overrides by name alone
    // (figma-fact:swap-names-new-mains-layers), none of the parts the main states there of its name; or a slot whose layer
    // here carries an id of its own, not one in the instance: content put in it, which carries nothing over
    const broughtIn = (q, x, up, n) => {
      const id = x.met.get(up), p = x.flat[id];
      if (up.type === 'SLOT') { let c = n; while (parentOf.get(c) !== up) c = parentOf.get(c); return !c.id.startsWith(`I${q.id.replace(/^I/, '')};`); }
      const m = up.type === 'INSTANCE' && mainOf(ctx, up);
      if (!m || !m.key || !p || !p.key || m.key === p.key) return false;
      const word = camel(n.name);
      return !Object.entries(x.flat).some(([k, y]) => k.startsWith(`${id}/`) && (y.name ? camel(y.name) : k.slice(k.lastIndexOf('/') + 1).replace(/_\d+$/, '')) === word);
    };
    // what the mains' own contracts say of a layer: each instance around it (itself first) expanded at its props, the
    // innermost said first and each outer main over it (null where none says it); `whole` where every one of those
    // instances has a contract, so a field none says is a difference, else it is `not stated`
    // (`away`: every main without a contract is another library's or one of this library's icons, which say what is
    // inside them; the layer's own fields stay rows where an instance overrides it, as does a placed instance's place)
    const mainSays = (n) => {
      const said = [], by = [];
      let whole = true, inner = false, geo = null, why = null, plain = false, self = false, inside = false, selfSaid = false;
      for (let q = n; q && q !== v; q = parentOf.get(q)) {
        if (q.type !== 'INSTANCE') continue;
        const x = expansion(q);
        if (x === UNSPELT || x === UNPAIRED || x === ALIKE) return { unspelt: x === UNSPELT ? SPELL : x === ALIKE ? TWINS : NO_ID };
        if (!x) { whole = false; const w = elsewhere(q); if (w) { why = why || w; if (q === n) self = true; else inside = true; } else plain = true; continue; }
        // (a layer no recorded id names, beside a part of the main's no layer is: which it is is not said)
        if (!x.met.has(n)) { let up = parentOf.get(n); while (up && !x.met.has(up)) up = parentOf.get(up); if (up && x.short.has(x.met.get(up)) && !broughtIn(q, x, up, n)) return { unspelt: NO_ID }; }
        // an instance's own size is its placement's (fill, hug, a fixed width, or its place where stretched), never its main's root's
        if (x.byNode.has(n)) { by.unshift([x.main, x.byNode.get(n), (ctx.components[q.componentId] || {}).name]); const o = x.part(x.byNode.get(n)); if (q === n) { delete o.width; delete o.height; selfSaid = true; } if (!said.length) { inner = x.turned.has(x.byNode.get(n)); if (q !== n) geo = { q, x }; } said.push(o); }
      }
      // (an outer main's part swapped to another component states the swapped-out one's styling: where the instance's
      // own main says its root, that styling is the target's, its own main's word, never the outer's)
      for (const o of said) if (o.$out) { const out = o.$out; delete o.$out; if (selfSaid) for (const f of out) { delete o[f]; t.skip('a swapped-out component\'s styling: the swap target\'s own main says it'); } }
      // (a size any instance around the layer lists as overridden on it, an outer one's too: a stated value)
      if (geo) { geo.listed = new Set(); for (let q = parentOf.get(n); q && q !== v; q = parentOf.get(q)) if (q.type === 'INSTANCE') for (const o of q.overrides || []) if (o.id === n.id) for (const f of o.overriddenFields || []) geo.listed.add(f); }
      // (`self`: the layer is such an instance, its presence and place another main's or the host's to say, unless one
      // around it is such too; `inside`: it lies within one; `shown`: an instance shows it, which its host says)
      const away = why && !plain ? { why, self: self && !inside, inside, overridden: overriddenHere(n), shown: shownHere(n) } : null;
      // (an outer one stating the instance's props states its swaps' keys with them, derive's `with` and `withKeys` of one
      // layer: the inner one's keys are those of the component it took out)
      return { said: said.length ? said.reduce((m, o) => { const { withKeys, ...rest } = m; return { ...(o.with ? rest : m), ...o }; }, {}) : null, whole, turned: inner, geo, away, by };
    };
    // the fields any instance around a layer (itself included) lists as overridden on it, in REST's names
    const shownHere = (n) => { for (let q = n; q && q !== v; q = parentOf.get(q)) if (q.type === 'INSTANCE' && (q.overrides || []).some((o) => o.id === n.id && (o.overriddenFields || []).includes('visible'))) return true; return false; };
    const overriddenHere = (n) => { const out = new Set(); for (let q = n; q && q !== v; q = parentOf.get(q)) if (q.type === 'INSTANCE') for (const o of overridesOf(q, ctx.walk)) if (o.id === n.id) for (const f of o.overriddenFields) if (!OVERRIDE_IGNORED.has(f)) out.add(f); return out; };
    // a field left to a main said elsewhere: skipped, named, unless an instance overrides it here (a field REST names
    // that no contract field maps to keeps every field a row) or it is the placed instance's own place
    const aside = (vname, id, a, b, away) => {
      const unknown = [...away.overridden].some((f) => !OVERRIDE_KNOWN.has(f) && !OVERRIDE_IGNORED.has(f));
      // (a styled text's spacing, case and decoration listed beside its style swapped, inheritTextStyleId, come with the
      // new style, which the part's typography names: REST lists them with a swap: 64 of the 66 overrides naming them on one field's placeholder)
      const withStyle = (k) => STYLED_OWN.includes(k) && away.overridden.has('inheritTextStyleId') && typeof a.typography === 'string' && typeof b.typography === 'string';
      const held = (k) => !withStyle(k) && (unknown || !(k in OVERRIDDEN_AS) || OVERRIDDEN_AS[k].some((f) => away.overridden.has(f)) || (away.self && PLACE.includes(k)));
      // (a styled text's field an instance overrides here stays a row though fields() would skip it as its style's: derive
      // never states a styled text's decoration, so that row is the override's only signal)
      for (const k of Object.keys(a)) {
        if (k in b || OWN.includes(k) || stretched(a, b, k)) continue;
        if (held(k)) t.differ(vname, `${id}.${k}`, 'not stated', a[k], undefined);
        else if (byPlace(a, b, k)) continue;
        else t.skip(away.why);
        delete a[k];
      }
    };
    // (what fields() skips as said otherwise: a size a layer stretched on its axis has from its place, where the part says
    // its end (or bottom); a styled text's spacing, case and decoration, its style's where the part names the style)
    // (a stretched size is its place's whether or not an instance lists it overridden, resizing being what stretching does;
    // fields() holds the place's end and bottom)
    const stretched = (a, b, k) => { const c = a.constraints || {}, abs = b.absolute || {}; return (k === 'width' && c.horizontal === 'stretch' && 'end' in abs) || (k === 'height' && c.vertical === 'stretch' && 'bottom' in abs); };
    const styledOwn = (a, b, k) => STYLED_OWN.includes(k) && typeof a.typography === 'string' && typeof b.typography === 'string';
    const byPlace = (a, b, k) => stretched(a, b, k) || styledOwn(a, b, k);
    const unstated = (vname, id, a, b) => { for (const k of Object.keys(a)) if (!(k in b) && !OWN.includes(k) && !byPlace(a, b, k)) { t.differ(vname, `${id}.${k}`, 'not stated', a[k], undefined); delete a[k]; } };
    const frameOf = (n) => { let f = parentOf.get(n) || null; while (f && GROUPS.has(f.type)) f = parentOf.get(f); return f; };
    // an icon's clipping its one glyph (derive's ownGlyph): where an instance whose main holds no contract draws one layer,
    // a graphic scaled both ways, and the contract names that one part inside it, the icon's clipping is its own, said by
    // no host: skipped, named, never a row. The glyph's size, place and constraints are compared: derive states them
    // (2026-11-27), so one the contract leaves unsaid is a row
    const glyphInside = (instId) => { const inner = Object.keys(flat).filter((k) => k.startsWith(`${instId}/`)); return inner.length === 1 && flat[inner[0]].parent === instId && flat[inner[0]].kind === 'graphic' ? inner[0] : null; };
    const folded = (instId, glyph) => {
      const icon = found.get(instId), g = found.get(glyph);
      if (!icon || !g || icon.type !== 'INSTANCE' || expansion(icon) !== null) return false;
      const shown = (icon.children || []).filter((c) => c.visible !== false);
      return shown.length === 1 && shown[0] === g && !!g.constraints && g.constraints.horizontal === 'SCALE' && g.constraints.vertical === 'SCALE';
    };
    const FOLDED = 'an icon clipping its glyph folded into its icon: the icon\'s own (derive ownGlyph)';
    const fold = (id, a, b) => {
      const part = flat[id], glyph = part.kind === 'instance' ? glyphInside(id) : null;
      const fields = glyph && folded(id, glyph) && a.overflow === 'hidden' ? ['overflow'] : [];
      for (const k of fields) if (k in a && !(k in b)) { delete a[k]; t.skip(FOLDED); }
    };
    for (const [id, part] of Object.entries(flat)) {
      if (ambiguous.has(id)) { t.differ(v.name, id, 'ambiguous', ambiguous.get(id), 'one part'); continue; }
      if (unrecorded.has(id)) { t.skip(NO_ID); continue; }
      const n = found.get(id);
      if (!n) { t.differ(v.name, id, 'part', 'missing', 'present'); continue; }
      t.check(v.name, id, 'part', true, true);
      const parent = parentOf.get(n) || null;
      const says = n.type === 'INSTANCE' || inInstance(n) ? mainSays(n) : null;
      // turned on its own axes by the contract that says its size: the host's, else the main's that does
      const turnedHere = turned.has(id) || (!!says && says.turned && !('width' in part) && !('height' in part));
      // (a layer inside a placed instance names its component's properties, never this one's unless by this one's key: refId)
      const a = partAt(n, n === v ? null : parent, ownProps(n), n === v ? null : frameOf(n), { turned: turnedHere });
      twinsSaid(t, [[contract, id, v.name], ...((says && says.by) || [])], a);
      unheld(t, 'contract', part);
      let b = partOurs(part);
      // an instance, and a layer inside one, says what differs from its component (derive's ownStyling): what it leaves
      // unsaid is its main's, read from the main's own contract expanded at the instance's props, the host's word over
      // it; with no contract for the main, a field Figma has there is a row of its own, `not stated`, never a difference
      if (says) {
        const { said, whole, unspelt } = says;
        if (unspelt) for (const k of Object.keys(a)) if (!(k in b) && !OWN.includes(k)) { delete a[k]; t.skip(unspelt); }
        if (said) {
          b = { ...said, ...b }; for (const k of OWN) if (k in said && !(k in part)) delete b[k];
          // a paint the host states is the whole fill: its main's fill style goes with the main's paint (Figma detaches it)
          if (('background' in part || 'color' in part) && !('fillStyle' in part)) delete b.fillStyle;
        }
        if (!whole) { fold(id, a, b); if (says.away) aside(v.name, id, a, b, says.away); else unstated(v.name, id, a, b); }
      }
      fields(v.name, id, n, a, b, part, says ? constrained(n, parent, says.geo, part) : null, parent);
    }
    // a layer Figma draws that no part is: inside an instance whose main's contract says it, held to that; else a row
    for (const { path: p, node } of untaken(v, taken, ctx.walk)) {
      const { said, whole, unspelt, turned: mainTurned, geo, away, by } = inInstance(node) ? mainSays(node) : { said: null, whole: true };
      if (unspelt) { t.skip(unspelt); continue; }
      // (a walk that recorded no id says of no layer that no part is it)
      if (!recordedIds) { t.skip(NO_ID); continue; }
      if (!said && away && away.inside && !away.overridden.size && !away.shown) { t.skip(away.why); continue; }
      if (!said) { if (whole) t.differ(v.name, p, 'part', 'present', 'missing'); else t.differ(v.name, p, 'not stated', 'present', undefined); continue; }
      t.check(v.name, p, 'part', true, true);
      const a = partAt(node, parentOf.get(node) || null, ownProps(node), frameOf(node), { turned: !!mainTurned });
      twinsSaid(t, by, a);
      if (!whole) { if (away) aside(v.name, p, a, said, away); else unstated(v.name, p, a, said); }
      fields(v.name, p, node, a, said, {}, constrained(node, parentOf.get(node), geo, {}), parentOf.get(node));
    }
  }
  return result(t, rawNode, seen);

  function partAt(n, parent, props, frame, how) {
    const a = restPart(n, parent, ctx, props, frame, how);
    if (ctx.walk) older(t, a, restPart(n, parent, { ...ctx, walk: null }, props, frame, how));
    return a;
  }
  function fields(vname, id, n, a, b, part, moved = null, parent = null) {
    // a layer a resized instance's constraints move: its main's place and size where they put it (constrained, below)
    const loose = new Set();
    if (moved) { b = { ...b, ...moved.at }; for (const k of Object.keys(moved.at)) loose.add(k); }
    // a field said cleared (the host's or a main's word over its own) is none: Figma's having one, a row
    for (const k of CLEARS) if (b[k] === CLEARED) { b = { ...b }; delete b[k]; }
    // a clip said stopped (rules.mjs UNCLIPPED, the host's or a main's word over its own) is none: Figma's clipping there, a row
    if (b.overflow === UNCLIPPED) { b = { ...b }; delete b.overflow; }
    // (before the walk of 0.145.0, which first told Figma's NORMAL from none, UNBLENDED was the word for a cleared blend)
    if (b.blend === UNBLENDED && !since(ctx.walk, '0.145.0')) { b = { ...b }; delete b.blend; }
    // a part an instance prop swaps is named by the prop's value; its key is the instance's swap's, where REST names it
    if (b.$swapped) { b = { ...b }; delete b.$swapped; if ('key' in a && !('key' in b)) { delete a.key; t.skip('key: a swap whose key REST does not name on its property, the contract silent'); } }
    // a layer stretched on an axis is sized by its place where the contract says its end (or bottom); with neither
    // that nor a width, its width is held to Figma's box
    const abs = b.absolute || {};
    if (a.constraints && a.constraints.horizontal === 'stretch' && !('width' in b)) { if ('end' in abs) { delete a.width; t.skip('width: said by the stretched layer\'s end'); } else a.width = sizeOf(n).w; }
    if (a.constraints && a.constraints.vertical === 'stretch' && !('height' in b)) { if ('bottom' in abs) { delete a.height; t.skip('height: said by the stretched layer\'s bottom'); } else a.height = sizeOf(n).h; }
    for (const f of part.whileEmpty || []) if (!(f in a)) { delete b[f]; t.skip(`${f}: an empty frame's minimum (whileEmpty)`); }
    if (n.type === 'INSTANCE' && !('smoothing' in a) && 'smoothing' in b) { delete b.smoothing; t.skip('smoothing: REST silent'); }
    if (n.type === 'ELLIPSE' && !('radius' in a) && 'radius' in b) { delete b.radius; t.skip('radius: REST silent'); }
    // (a vector's corners rounded vertex by vertex, `mixed`: no one radius REST states, the walk's word only)
    if (part.radius === 'mixed' && !('radius' in a)) { delete b.radius; t.skip('radius: mixed per vertex, REST silent'); }
    // (four zeros said, as an instance squaring off its component's corners says them: REST leaves zeros out, restPart)
    if (!('radius' in a) && Array.isArray(b.radius) && b.radius.every((x) => x === 0)) delete b.radius;
    // (a corner smoothing with no radius on either side, moot: REST states cornerSmoothing only beside a radius)
    // (a vector's per-vertex radius, `mixed`, is no radius REST states either: the same, said so)
    if (!('smoothing' in a) && 'smoothing' in b && !('radius' in a) && (!('radius' in b) || part.radius === 'mixed')) { delete b.smoothing; t.skip(part.radius === 'mixed' ? 'smoothing: radius mixed per vertex, REST silent' : 'smoothing: no radius, REST silent'); }
    if (unitUnread(b.letterSpacing)) t.skip(SPACING_UNIT);
    if (isShare(b.letterSpacing)) b = { ...b, letterSpacing: sharePx((n.style || {}).fontSize, b.letterSpacing) ?? b.letterSpacing };
    // a styled text's case, decoration and spacings, which derive leaves to the style a text names (Figma's text style holds them; one with a run of its own is `mixed` here and still names its style)
    for (const k of STYLED_REST) if (typeof a.typography === 'string' && (a.typography !== 'mixed' || styleName(ctx, n, 'text')) && typeof b.typography === 'string' && k in a && !(k in b)) { delete a[k]; t.skip(`${k}: a styled text's, unsaid`); }
    // (one style the contract names for every run is the style REST names on the layer, whatever the runs override)
    if (a.typography === 'mixed') {
      const own = typeof b.typography === 'string' && b.typography !== 'mixed' && styleName(ctx, n, 'text');
      if (own) t.check(vname, id, 'typography', own, b.typography); else t.skip('textStyle of mixed text');
      delete a.typography; delete b.typography;
    }
    // a styled text's letter spacing is its style's, said by the contract only where the layer sets its own
    if (typeof a.typography === 'string' && 'letterSpacing' in a && !('letterSpacing' in b)) {
      const own = styleSpacing(ctx, a.typography);
      if (own !== undefined) t.check(vname, id, 'letterSpacing', a.letterSpacing, own); else t.skip('letterSpacing: a styled text\'s, the contract silent');
      delete a.letterSpacing;
    }
    // the fields whose main's parent size is not known, or a group's no one word moves, where Figma or the main has them: skipped, counted
    for (const [f, why] of moved ? [...moved.skip.map((f) => [f, MOVED]), ...moved.mixed.map((f) => [f, TWO_WORDS])] : []) {
      const [k, sub] = f.split('.');
      if (sub) { const had = (a[k] && sub in a[k]) || (b[k] && sub in b[k]); if (a[k]) { a[k] = { ...a[k] }; delete a[k][sub]; } if (b[k]) { b[k] = { ...b[k] }; delete b[k][sub]; } if (had) t.skip(why); }
      else if (k in a || k in b) { delete a[k]; delete b[k]; t.skip(why); }
    }
    // held in place in an auto layout, which the plugin API cannot tell: the layer's own word there, else none
    if (a.position === 'fixed' && (!b.position || b.position === 'absolute') && autoLaid(parent)) { if (n.layoutPositioning === 'ABSOLUTE') a.position = 'absolute'; else delete a.position; t.skip(FLOW); }
    if (b.annotations || b.reactions) { b = { ...b }; delete b.annotations; delete b.reactions; }
    listed(t, vname, id, 'annotations', n.annotations, part.annotations, String(n.id).startsWith('I') || n.type === 'INSTANCE' ? n : null, ctx);
    reacted(t, vname, id, n, part.reactions, ctx, (ctx.componentSets[rawNode.id] || {}).key);
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (k === 'absolute') {
        // x and y wherever either side places the layer, end and bottom where the contract states them
        if (!b.absolute) { t.differ(vname, id, 'absolute', a.absolute, undefined); continue; }
        for (const f of ['x', 'y', 'end', 'bottom']) {
          if ((f === 'end' || f === 'bottom') && !(f in b.absolute)) {
            // (a layer whose own constraint keeps a far edge states it, derive's word: left out there, a difference; under
            // any other the contract is silent)
            if (!(a.absolute && f in a.absolute)) continue;
            const held = FAR_KEPT.has((part.constraints || {})[f === 'end' ? 'horizontal' : 'vertical']) && !(moved && moved.skip.includes(`absolute.${f}`));
            if (held) t.differ(vname, id, `absolute.${f}`, a.absolute[f], undefined); else t.skip(`absolute.${f}: unsaid, the contract silent`);
            continue;
          }
          // (an axis neither side has left, skipped above: no check counted)
          if (!(f in b.absolute) && !(a.absolute && f in a.absolute)) continue;
          t.check(vname, id, `absolute.${f}`, a.absolute && a.absolute[f], b.absolute[f], (x, y) => same(x, y, 0.51));
        }
        continue;
      }
      if (k === 'cell' && a.cell && b.cell) { perField(t, vname, id, 'cell', a.cell, b.cell, ctx.walk); continue; }
      if (!(k in a) && UNHEARD.includes(k)) { unheard(t, k, n); continue; }
      if (k === 'border' && a.border && b.border) {
        for (const f of new Set([...Object.keys(a.border), ...Object.keys(b.border)])) {
          if (UNHEARD.includes(f)) { unheard(t, f, n, `border.${f}`); continue; }
          if (f === 'inLayout' && !('inLayout' in a.border) && !autoLaid(n)) { t.skip('border.inLayout: REST silent'); continue; }
          t.check(vname, id, `border.${f}`, ...unsaid(t, `border.${f}`, a.border[f], b.border[f]));
        }
        continue;
      }
      if (k === 'layout' && a.layout && b.layout) {
        for (const f of new Set([...Object.keys(a.layout), ...Object.keys(b.layout)])) if (f === 'grid' && a.layout.grid && b.layout.grid) perField(t, vname, id, 'layout.grid', a.layout.grid, b.layout.grid, ctx.walk); else if (f === 'align' && /^space-(evenly|around)$/.test(b.layout.align) && !PLACED.has(n.primaryAxisAlignItems)) t.skip(`layout.align ${b.layout.align}: Figma's REST has no such value`); else t.check(vname, id, `layout.${f}`, a.layout[f], b.layout[f]);
        continue;
      }
      if (k === 'component' && typeof a[k] === 'string' && typeof b[k] === 'string') { t.check(vname, id, k, a[k], b[k], (x, y) => y === x || y.endsWith('/' + x) || y.endsWith(' / ' + x)); continue; }
      // a swap the property makes everywhere is the prop's `swaps`; `swappedBy` says one that holds in some variants
      if (k === 'swappedBy' && !b[k]) { const p = cprops[a[k]]; t.check(vname, id, k, a[k], p && (p.swaps || []).includes(id) ? a[k] : undefined); continue; }
      if (k === 'with' || k === 'withKeys') { const [x, y] = dropUnnamed(t, ...byKey(t, k, a[k], b[k])); a = { ...a, [k]: x }; b = { ...b, [k]: y }; }
      if (loose.has(k)) { t.check(vname, id, k, a[k], b[k], (x, y) => same(x, y, 0.51)); continue; }
      if (k === 'background' || k === 'color' || k === 'shadow') { t.check(vname, id, k, ...unsaid(t, k, a[k], b[k])); continue; }
      t.check(vname, id, k, a[k], b[k]);
    }
    }
}
/* A layer inside a resized instance, placed by its constraints (no auto layout places it), is where they put it as its
   parent grows from its main's size to the size Figma draws: at the far edge, its near edge moves by the growth; centred,
   its near edge by the move of the parent's middle rounded to whole px, half up, its far edge by the rest
   (figma-fact:centre-follows-rounded-middle); stretched, its size grows; scaled, its place and size scale (Figma's constraints). The main's
   numbers (its part's x, end, width, and the y axis alike) are moved so where the host leaves them to the main, and
   compared within the place's tolerance; a size Figma lists as overridden on the layer is a stated value, held as said.
   A layer turned a quarter is moved so on its turned box, on the parent's axes (figma-fact:turned-constraints-on-parent-axes):
   its own height is that box's width and its own width its height, its far edges the turned box's less the difference
   (to-code turnedBox, from-code turnedBack); one turned any other way is skipped, counted, as its box is not probed.
   Where the main's parent size is not known (a root or a part that fills, a hug the instance does not keep), those
   fields are skipped, counted. `geo`: the innermost instance whose main says the layer, and its expansion. */
/* A layer's own constraints as REST states them, in the contract's words. REST says TOP and LEFT of every group, and a
   word of a boolean operation that does not place it, where neither has any: a group's are its layers', derive's groupWords (figma-fact:group-follows-its-children), and on an axis whose layers
   state two words its place in a resized instance is skipped, counted: no word of the contract says it. */
const restWords = (n) => (n.constraints ? { horizontal: (H[n.constraints.horizontal] || '').toLowerCase(), vertical: (V[n.constraints.vertical] || '').toLowerCase() } : {});
const TWO_WORDS = "place in a resized instance: a group's whose layers state two constraints on the axis, which the contract has no word for";
const MOVED = "absolute: the main's, moved by its constraints in a resized instance";
export function constrained(n, parent, geo, part) {
  const flows = parent && parent.layoutMode && parent.layoutMode !== 'NONE' && n.layoutPositioning !== 'ABSOLUTE';
  if (!geo || !n.constraints || flows || !parent) return null;
  const group = GROUPED.has(n.type), pins = group ? groupWords(n, restWords) : restWords(n);
  const { q, x } = geo, id = x.byNode.get(n), pid = parent === q ? 'root' : x.byNode.get(parent);
  const e = id && x.flat[id];
  if (!e) return null;
  const listed = geo.listed || new Set();
  const at = {}, skip = [], mixed = [];
  // (turned a quarter: its own sizes on the parent's axes swapped, its far edges the turned box's (turnedBox); turned any
  // other way, its box not probed: skipped)
  const turn = placeOf(n).rotation, quarter = turn != null && Math.abs(Math.abs(turn) - 90) < 0.01, odd = turn != null && !quarter;
  const sizeOn = { width: quarter ? 'height' : 'width', height: quarter ? 'width' : 'height' };
  const dw = quarter && typeof e.width === 'number' && typeof e.height === 'number' ? e.width - e.height : quarter ? null : 0;
  const seen = { ...(e.absolute || {}) };
  if (dw != null) { if (typeof seen.end === 'number') seen.end = r2(seen.end + dw); if (typeof seen.bottom === 'number') seen.bottom = r2(seen.bottom - dw); }
  for (const [axis, from, far, size, own] of [['horizontal', 'x', 'end', 'width', 'w'], ['vertical', 'y', 'bottom', 'height', 'h']]) {
    const c = (pins[axis] || (group ? 'mixed' : 'min')).toUpperCase();
    const ownSize = sizeOn[size];
    // (pinned at the near edge, its far edge, where the main states one, moves by the whole growth)
    const moves = { MIN: [far], STRETCH: [ownSize], MAX: [from], CENTER: [from, far], SCALE: [from, far, ownSize], MIXED: [from, far, ownSize] }[c] || [];
    if (c === 'MIN' && typeof seen[far] !== 'number') continue;
    // (what the host states, and a size Figma lists as overridden, are held as said)
    const free = moves.filter((f) => (f === ownSize ? !(ownSize in part) && !listed.has(ownSize) : !('absolute' in part)));
    if (!free.length) continue;
    const was = odd || dw == null ? null : mainSize(x.flat, pid, axis, q), now = sizeOf(parent)[own];
    if (was == null || now == null) { for (const f of free) skip.push(f === ownSize ? ownSize : `absolute.${f}`); continue; }
    const d = now - was, r = was ? now / was : 1;
    if (Math.abs(d) < 0.01) continue;
    if (c === 'MIXED') { for (const f of free) mixed.push(f === ownSize ? ownSize : `absolute.${f}`); continue; }
    // (CENTER: its near edge by the frame's middle's move, each middle rounded to whole px half up, its far edge by the rest
    // of the change: figma-fact:centre-follows-rounded-middle)
    const mid = Math.round(now / 2) - Math.round(was / 2);
    const abs = seen;
    const move = (f, v) => (typeof v !== 'number' ? v : c === 'SCALE' ? r2(v * r) : c === 'CENTER' ? r2(v + (f === from ? mid : d - mid)) : f === from && c === 'MAX' ? r2(v + d) : f === far && c === 'MIN' ? r2(v + d) : f === ownSize && c === 'STRETCH' ? r2(v + d) : v);
    for (const f of free) {
      if (f === ownSize) { if (typeof e[ownSize] === 'number') at[ownSize] = move(ownSize, e[ownSize]); continue; }
      if (typeof abs[f] === 'number') at.absolute = { ...(at.absolute || abs), [f]: move(f, abs[f]) };
    }
  }
  if (at.absolute) at.absolute = { ...seen, ...at.absolute };
  // (turned a quarter, its far edges back on its own sizes as they now stand, derive's: the turned box's less the
  // difference; one the constraints left but a size they changed moves too)
  // (its own sizes as they now stand: predicted, else the host's, else the main's; one Figma lists as overridden, its
  // value not stated here, leaves the far edges unknown: skipped, counted)
  if (quarter && dw != null && !('absolute' in part) && (at.absolute || 'width' in at || 'height' in at)) {
    const sz = (k) => (k in at ? at[k] : k in part ? part[k] : listed.has(k) ? null : e[k]), w = sz('width'), h = sz('height');
    const d2 = typeof w === 'number' && typeof h === 'number' ? w - h : null, back = { ...(at.absolute || seen) };
    for (const [k, sign] of [['end', -1], ['bottom', 1]]) if (typeof back[k] === 'number') { if (d2 != null) back[k] = r2(back[k] + sign * d2); else { delete back[k]; skip.push(`absolute.${k}`); } }
    at.absolute = back;
  } else if (at.absolute) at.absolute = { ...e.absolute, ...at.absolute };
  return { at, skip, mixed };
}
/* A part's size on an axis as its main draws it: its number; stretched with both edges said, its parent's less both;
   the root's number, or where it hugs and the instance hugs too, the instance's own (it holds what the main holds);
   else not known (null). */
function mainSize(flat, id, axis, q) {
  const [size, from, far, own, sizing] = axis === 'horizontal' ? ['width', 'x', 'end', 'w', 'layoutSizingHorizontal'] : ['height', 'y', 'bottom', 'h', 'layoutSizingVertical'];
  const e = id && flat[id];
  if (!e) return null;
  if (typeof e[size] === 'number') return e[size];
  if (id === 'root') return e[size] === 'hug' && q[sizing] === 'HUG' ? sizeOf(q)[own] ?? null : null;
  const abs = e.absolute || {};
  if (e.constraints && e.constraints[axis] === 'stretch' && typeof abs[from] === 'number' && typeof abs[far] === 'number') {
    const p = mainSize(flat, e.parent || 'root', axis, q);
    return p == null ? null : p - abs[from] - abs[far];
  }
  return null;
}
// an instance whose props its main's contract cannot spell is not expanded: its insides are skipped, never guessed
const UNSPELT = { unspelt: true }, UNPAIRED = { unpaired: true }, ALIKE = { alike: true };
const NO_ID = 'layers paired by id alone: the walk recorded none for this one, so which part it is is not said';
const TWINS = "an instance's two properties of one label and type, which its main's contract does not tell apart";
const SPELL = "an instance's props its main's contract cannot spell";
// the fields a placed instance says of itself, never its main's
const OWN = ['kind', 'component', 'key', 'with', 'withKeys', 'swappedBy'];
// an instance's styling, unsaid where it is its own component's root's (derive's ownStyling)
// a value as JSON with every object's keys in order
const sortedJson = (v) => JSON.stringify(v, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : 1))) : w));
const sameComponent = (x, y) => { if (typeof x !== 'string' || typeof y !== 'string') return x === y; const [a, b] = x.length < y.length ? [x, y] : [y, x]; return a === b || b.endsWith(`/${a}`) || b.endsWith(` / ${a}`); };
// a placed instance's own place and size: the host's to say, never its main's
const PLACE = ['width', 'height', 'absolute', 'position', 'constraints', 'flip', 'rotation'];
// the overridden fields REST lists, by the contract field each one sets; a contract field not listed here, or an
// overridden field none maps, keeps the row
// (a styled text's spacing, case and decoration each by its own name only, as REST lists one overridden: letterSpacing and
// textCase appear by name in the stored REST files, never as a style field; a style swapped, inheritTextStyleId, is the
// typography's, which names the style)
const TEXT_OVERRIDES = ['fontSize', 'fontFamily', 'fontPostScriptName', 'fontWeight', 'italic', 'letterSpacing', 'lineHeightPx', 'lineHeightPercent', 'lineHeightPercentFontSize', 'lineHeightUnit', 'textCase', 'textDecoration', 'inheritTextStyleId', 'openTypeFlags', 'paragraphSpacing', 'listSpacing', 'paragraphIndent', 'textAlignHorizontal', 'textAlignVertical', 'textAutoResize', 'characterStyleOverrides', 'styleOverrideTable', 'lineIndentations', 'lineTypes', 'hangingPunctuation', 'maxLines', 'boundVariables'];
const LAYOUT_OVERRIDES = ['itemSpacing', 'counterAxisSpacing', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'counterAxisAlignItems', 'primaryAxisAlignItems', 'counterAxisSizingMode', 'primaryAxisSizingMode', 'layoutGrow', 'layoutAlign', 'layoutPositioning', 'itemReverseZIndex', 'strokesIncludedInLayout', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'targetAspectRatio', 'layoutGrids', 'grid', 'boundVariables'];
// (every stroke field REST gives a node, but the outline it works out and whether layout counts it)
const STROKE_OVERRIDES = [...new Set([...STROKED, ...Object.values(PLATFORM.rest.types).flatMap(Object.keys).filter((k) => /stroke/i.test(k) && !/Geometry$|IncludedInLayout$/.test(k)), 'boundVariables'])];
const FILL_OVERRIDES = [...FILLED, 'boundVariables'];
const RADIUS_OVERRIDES = ['cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'rectangleCornerRadii', 'cornerSmoothing', 'boundVariables'];
const OVERRIDDEN_AS = {
  background: FILL_OVERRIDES, fillStyle: FILL_OVERRIDES, color: FILL_OVERRIDES, border: STROKE_OVERRIDES, opacity: ['opacity', 'boundVariables'], blend: ['blendMode'],
  cell: LAYOUT_OVERRIDES, targetAspectRatio: LAYOUT_OVERRIDES, layoutGrids: LAYOUT_OVERRIDES, openTypeFeatures: TEXT_OVERRIDES,
  shadow: ['effects', 'inheritEffectStyleId', 'boundVariables'], radius: RADIUS_OVERRIDES, smoothing: RADIUS_OVERRIDES,
  width: ['width', ...LAYOUT_OVERRIDES], height: ['height', ...LAYOUT_OVERRIDES], minWidth: LAYOUT_OVERRIDES, maxWidth: LAYOUT_OVERRIDES, minHeight: LAYOUT_OVERRIDES, maxHeight: LAYOUT_OVERRIDES,
  layout: LAYOUT_OVERRIDES, position: LAYOUT_OVERRIDES, overflow: ['clipsContent'], constraints: ['constraints'], absolute: ['width', 'height', 'constraints', ...LAYOUT_OVERRIDES],
  content: ['characters', 'text'], typography: TEXT_OVERRIDES, letterSpacing: ['letterSpacing'], textCase: ['textCase'], textDecoration: ['textDecoration'], paragraphIndent: ['paragraphIndent'], paragraphSpacing: ['paragraphSpacing'], listSpacing: ['listSpacing'], autoResize: TEXT_OVERRIDES, verticalAlign: TEXT_OVERRIDES, textAlign: TEXT_OVERRIDES,
};
const OVERRIDE_KNOWN = new Set(Object.values(OVERRIDDEN_AS).flat());
// overridden fields that set nothing the contract compares on the layer: its name and visibility are the walk's, the rest no contract holds
// (and those that set nothing anyone sees, one list with the screens audit's: tools/shared/overrides.mjs NOT_LOOKS)
const OVERRIDE_IGNORED = new Set(['name', 'visible', 'componentProperties', 'explicitVariableModes', ...NOT_LOOKS]);
// a combination a contract draws no variant at (layers.mjs drawnIn, which refuses one that does not say)
const undrawn = (contract, when) => !drawnIn(contract)(when);
// an instance's props (Figma's names and values) in its main's contract's spelling
function whenOfProps(main, ip, given) {
  const when = {};
  for (const [fp, fv] of Object.entries(given)) {
    const id = ip[fp], p = id && main.props[id];
    if (!p || fv === UNNAMED || fv === SLOTTED) continue;
    if (p.type === 'boolean') when[id] = typeof fv === 'boolean' ? fv : /^true$/i.test(fv);
    else if (p.type === 'enum') {
      // by the contract's own figmaValues, as whenOf spells a variant; else a value the contract spells as Figma does;
      // else null, not checkable: guessed, a value no variant names expands the default by accident
      const i = (p.figmaValues || []).indexOf(fv);
      if (p.values && i >= 0) when[id] = p.values[i]; else if ((p.values || []).includes(fv)) when[id] = fv; else return null;
    } else when[id] = fv;
  }
  return when;
}
// what a swap REST does not name holds is compared by neither side beyond its id, where both state one; that there is one
// is REST's word, so a side without it keeps it as a difference. A slot is stored by neither walk nor contract. Each
// dropped is counted, by name; how many
function dropUnnamed(t, a, b) {
  const slots = Object.keys(a || {}).filter((k) => a[k] === SLOTTED), named = (x) => x !== UNNAMED && !(x && x.unnamed);
  const swaps = Object.keys(a || {}).filter((k) => !named(a[k]) && b && k in b && !(a[k].id && b[k] && b[k].id && a[k].id !== b[k].id)), gone = [...slots, ...swaps];
  const less = (o) => { const kept = Object.entries(o || {}).filter(([k]) => !gone.includes(k)); return kept.length ? Object.fromEntries(kept) : undefined; };
  if (slots.length) t.skip('a slot among an instance\'s properties, the store silent', slots.length);
  if (swaps.length) t.skip('swap REST does not name', swaps.length);
  return gone.length ? [less(a), less(b), gone.length] : [a, b, 0];
}
export const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

/* ------------------------------------------------------------- reading Figma */

const strip = (n) => { delete n.fillGeometry; delete n.strokeGeometry; delete n.vectorNetwork; for (const c of n.children || []) strip(c); return n; };

/* A fetch, polite: one at a time, `interval` ms apart, a 429 waiting its Retry-After, a failure retried, four in a row
   thrown. The token goes in a header to api.figma.com and nowhere else. A 429 is judged by the shared rule
   (tools/shared/figma-rest.cjs: whole seconds only, none or unreadable said, never guessed), with `longest` at ten
   minutes rather than its two: this crawl runs unattended, one call every seven seconds over many minutes, so a long
   wait costs nobody watching, where a collect has a person waiting on it. Before, a missing Retry-After was read as
   60 s and one asking for days was waited ten minutes four times over before the throw. */
export function client(token, { interval = 7000, longest = 600, fetch = globalThis.fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} } = {}) {
  let last = 0;
  return async function get(p) {
    let fails = 0;
    for (;;) {
      const wait = last + interval - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      // (the status and headers kept apart from the body: a 429 whose body is not JSON keeps its Retry-After)
      let r, body, status = 0;
      try { r = await fetch(API + p, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(120000) }); status = r.status; } catch (e) { r = { status: 0 }; body = { err: e.message }; }
      if (status) try { body = await r.json(); } catch (e) { body = { err: e.message }; if (status === 200) status = 0; }
      if (status === 200) return body;
      fails++;
      const retry = status === 429 ? pause(r, { longest, what: p.split('?')[0] }) : interval * 2;
      const said = `figma: ${p.split('?')[0]} answered ${status || 'nothing'} (${(body && (body.err || body.message)) || ''})`;
      if (retry instanceof Error) { log(`${said}; ${retry.message}`); throw retry; }
      log(`${said}; waiting ${Math.round(retry / 1000)}s`);
      if (fails >= 4 || (status && status !== 429 && status < 500)) throw new Error(`figma ${p.split('?')[0]}: ${status} ${(body && (body.err || body.message)) || ''}`);
      await sleep(retry);
    }
  };
}

/*
 * The version to read: the first saved at or after the snapshot `at` (dates compared as dates: `08:26:13Z` is before
 * `08:26:13.582Z`, which a string comparison denies), else null, the file as it is. Never pinned: a snapshot stores no
 * version id, so the one read may hold edits made between the snapshot and its save.
 */
export async function versionAt(get, fileKey, at) {
  const when = Date.parse(at);
  if (!at || Number.isNaN(when)) return null;
  let page = await get(`/v1/files/${fileKey}/versions?page_size=50`), after = null;
  for (let i = 0; i < 20; i++) {
    for (const v of page.versions || []) { if (Date.parse(v.created_at) >= when) after = v; else return after && { id: after.id, at: after.created_at, pinned: false }; }
    const next = page.pagination && page.pagination.next_page;
    if (!next || !String(next).startsWith(`${API}/`)) break;
    page = await get(String(next).slice(API.length));
  }
  return after && { id: after.id, at: after.created_at, pinned: false };
}
/* What a result says it read. */
export const readAt = (version, snapshotAt) => `read at ${version && version.id ? `${version.id}, ${version.at || 'its date unknown'}` : 'latest'}${version && version.atOrAfter ? `; the snapshot is at or after ${version.id}` : `; unpinned: may include later edits than the snapshot of ${snapshotAt || 'an unknown time'}`}`;
/* The version the router recorded for file `file` when its snapshot arrived (tokens.json _meta.sources[file].atOrAfter,
   deliver.cjs): the snapshot is at or after it, never pinned to it (edits after it may be in the snapshot). An older
   snapshot records none: null. */
export function recordedOf(meta, file) {
  const x = meta && meta.sources && meta.sources[file] && meta.sources[file].atOrAfter;
  return x && x.id ? { id: x.id, at: x.at || null, atOrAfter: true } : null;
}

/* Every set's REST node, cached per file and version, fetched in batches no bigger than `per` ids or `variants` variants. */
export async function fetchSets(get, fileKey, sets, { version, cache, offline = false, per = 20, variants = 150, log = () => {} }) {
  const dir = path.join(cache, fileKey, version || 'latest');
  fs.mkdirSync(dir, { recursive: true });
  const file = (id) => path.join(dir, id.replace(/[^0-9A-Za-z;-]/g, '_') + '.json');
  const out = {}, want = [];
  for (const s of sets) { try { out[s.id] = JSON.parse(fs.readFileSync(file(s.id), 'utf8')); } catch { want.push(s); } }
  if (offline || !want.length) return out;
  const batches = [];
  let b = [], n = 0;
  for (const s of want) { if (b.length && (b.length >= per || n + s.count > variants)) { batches.push(b); b = []; n = 0; } b.push(s); n += s.count; }
  if (b.length) batches.push(b);
  for (const [i, batch] of batches.entries()) {
    log(`figma ${fileKey}: batch ${i + 1}/${batches.length} (${batch.length} sets)`);
    const body = await get(`/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(batch.map((s) => s.id).join(','))}&geometry=paths${version ? `&version=${version}` : ''}`);
    for (const s of batch) {
      const got = body.nodes && body.nodes[s.id];
      const keep = got ? { version: body.version, document: strip(got.document), components: got.components, componentSets: got.componentSets, styles: got.styles } : { version: body.version, missing: true };
      fs.writeFileSync(file(s.id), JSON.stringify(keep));
      out[s.id] = keep;
    }
  }
  return out;
}

/* The local variables of the file a project's tokens are read from, kept beside the sets (`cache`/variables) for --offline,
   which reads that alone; null where it cannot be read, said, since a plan without the endpoint is no fault of the file's. */
export async function readVariables(get, fileKey, { cache, offline = false, log = () => {} }) {
  const at = path.join(cache, 'variables', `${fileKey}.json`);
  if (offline) { try { return JSON.parse(fs.readFileSync(at, 'utf8')); } catch { log('variables not read: none kept'); return null; } }
  let answer;
  try { answer = await get(`/v1/files/${fileKey}/variables/local`); } catch (e) { log(`variables not read: ${e.message}`); return null; }
  fs.mkdirSync(path.dirname(at), { recursive: true });
  fs.writeFileSync(at, JSON.stringify(answer));
  return answer;
}

/* ------------------------------------------------------------------- report */

/* Per side: components that match on every field checked (at least one), that differ, and that had nothing checked
   (or are not in Figma); the fields checked and skipped. `both`: matched on both sides. */
// a field the contract leaves to a main it has no contract for: counted apart, never a difference
const UNSTATED = (x) => /:not stated$/.test(x.kind);
export function report(label, results, top = 5) {
  const side = (k) => {
    const out = { matched: 0, differing: 0, notStated: 0, notChecked: 0, checked: 0, skipped: 0, differences: 0, unstated: 0 };
    for (const r of results) {
      const s = !r.missing && r[k];
      if (!s || !s.checked) { out.notChecked++; if (s) out.skipped += Object.values(s.skipped || {}).reduce((a, b) => a + b, 0); continue; }
      out.checked += s.checked; out.skipped += Object.values(s.skipped || {}).reduce((a, b) => a + b, 0);
      const unsaid = s.rows.filter(UNSTATED).length;
      out.differences += s.rows.length - unsaid; out.unstated += unsaid;
      if (s.rows.length > unsaid) out.differing++; else if (unsaid) out.notStated++; else out.matched++;
    }
    return out;
  };
  const ok = (s) => s && s.checked > 0 && !s.rows.length;
  const kinds = {};
  for (const r of results) for (const x of [...((r.spec || {}).rows || []), ...((r.contract || {}).rows || [])].filter((y) => !UNSTATED(y))) { const k = kinds[x.kind] || (kinds[x.kind] = { kind: x.kind, rows: 0, components: new Set(), example: x }); k.rows++; k.components.add(r.component); }
  const ranked = Object.values(kinds).sort((a, b) => b.components.size - a.components.size || b.rows - a.rows).slice(0, top).map((k) => ({ kind: k.kind, components: k.components.size, rows: k.rows, example: k.example }));
  const skippedBy = {};
  for (const r of results) for (const k of ['spec', 'contract']) for (const [why, n] of Object.entries((r[k] || {}).skipped || {})) skippedBy[`${k}: ${why}`] = (skippedBy[`${k}: ${why}`] || 0) + n;
  return { label, components: results.length, unread: results.filter((r) => r.missing).length, spec: side('spec'), contract: side('contract'), both: results.filter((r) => !r.missing && ok(r.spec) && ok(r.contract)).length, skippedBy, top: ranked };
}

/* --------------------------------------------------------------------- run */

async function main(argv) {
  const opt = { projects: [], only: [], version: 'snapshot', interval: 7, top: 5 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project') opt.projects.push(...String(argv[++i] || '').split(',').filter(Boolean));
    else if (a === '--cache') opt.cache = argv[++i];
    else if (a === '--out') opt.out = argv[++i];
    else if (a === '--version') opt.version = argv[++i];
    else if (a === '--interval') opt.interval = +argv[++i];
    else if (a === '--top') opt.top = +argv[++i];
    else if (a === '--offline') opt.offline = true;
    else if (a.startsWith('--')) { console.error(`unknown flag ${a}`); return 2; }
    else opt.only.push(a);
  }
  if (!opt.projects.length || !['snapshot', 'latest'].includes(opt.version) || !(opt.interval >= 0)) { console.error('usage: oracle-figma.mjs --project <label>[,<label>…] [--cache <dir>] [--out <file>] [--version snapshot|latest] [--interval <s>] [--offline] [--top <n>] [components…]'); return 2; }
  const projects = require('../snapshot/projects.cjs');
  if (opt.out) require('../shared/trial.cjs').refuseProjectWrite(path.resolve(opt.out));
  const { tokenFor } = require('../snapshot/version.cjs');
  const all = [], reports = [];
  for (const label of opt.projects) {
    const w = projects.layout(undefined, label);
    if (!w || w.error || !w.paths) { console.error(w && w.error ? w.error : `no project ${label}`); return 2; }
    let config = null;
    try { config = JSON.parse(fs.readFileSync(path.join(w.repo || w.projectDir, 'snapshot.config.json'), 'utf8')); } catch { /* the token file */ }
    const token = opt.offline ? 'offline' : tokenFor(w.repo, config);
    if (!token) { console.error(`${label}: no Figma token (FIGMA_TOKEN, the project's figmaToken command, or ~/.config/figma/token)`); return 2; }
    const get = client(token, { interval: opt.interval * 1000, log: (s) => console.error(s) });
    const cache = opt.cache ? path.join(opt.cache, label) : path.join(w.projectDir, 'round-trip', 'oracle-figma', 'cache');
    // a run that fills the cache writes into the project where it keeps it there: refused from a toolkit branch
    // (shared/trial.cjs); --offline only reads it
    if (!opt.offline) createRequire(import.meta.url)('../shared/trial.cjs').refuseProjectWrite(cache);
    let index = {};
    try { index = JSON.parse(fs.readFileSync(w.paths.index, 'utf8')).components || {}; } catch { /* every folder under its spec's own file below */ }
    let changes = [];
    try { changes = JSON.parse(fs.readFileSync(w.paths.changes, 'utf8')); } catch { /* no snapshot time: the file as it is */ }
    const specs = fs.readdirSync(w.paths.components).filter((f) => fs.existsSync(path.join(w.paths.components, f, 'figma.json')));
    const folders = specs.filter((f) => !opt.only.length || opt.only.includes(f));
    const keys = projects.libraryRoles(w.doc).components;
    let meta = null, tokens = null;
    try { tokens = JSON.parse(fs.readFileSync(w.paths.tokens, 'utf8')); meta = tokens._meta; } catch { /* no pin recorded */ }
    // every contract the project keeps, by its component's key: a placed instance is expanded through its main's
    const folderOf = new Map();
    for (const f of fs.readdirSync(w.paths.components)) {
      try { const c = JSON.parse(fs.readFileSync(path.join(w.paths.components, f, 'contract.json'), 'utf8')); folderOf.set(c, f); } catch { /* no contract */ }
    }
    const byKey = keyIndex([...folderOf].map(([c, f]) => [f, c.figma && c.figma.key, c])), mains = (key) => byKey.get(key);
    // each contract's recorded layer ids by part, read once off the spec it was derived from
    const partsOf = new Map();
    const recordOf = (c) => {
      if (!partsOf.has(c)) { let r = { parts: null, trees: [] }; try { const s = JSON.parse(fs.readFileSync(path.join(w.paths.components, folderOf.get(c), 'figma.json'), 'utf8')); r = { parts: partsById(s), trees: resolveSpec(s).variants || [] }; } catch { /* no spec: nothing recorded */ } partsOf.set(c, r); }
      return partsOf.get(c);
    };
    const layerParts = (c) => recordOf(c).parts, layerTrees = (c) => recordOf(c).trees;
    // (each stored component's keys by its name: a remote one of that name and another key is not this project's)
    const ownKeys = new Map();
    for (const c of folderOf.keys()) if (c.figma && c.figma.key && c.figma.name) (ownKeys.get(c.figma.name) || ownKeys.set(c.figma.name, new Set()).get(c.figma.name)).add(c.figma.key);
    // the components this project stores, by name (its index's, else each spec's): never another library's or an icon
    const own = new Set(Object.values(index).map((x) => x && x.name).filter(Boolean));
    // (every stored spec's name, the components not asked for among them)
    for (const f of specs) try { const n = JSON.parse(fs.readFileSync(path.join(w.paths.components, f, 'figma.json'), 'utf8')).name; if (n) own.add(n); } catch { /* unreadable: the index's name */ }
    const byFile = {};
    for (const f of folders) {
      const stored = JSON.parse(fs.readFileSync(path.join(w.paths.components, f, 'figma.json'), 'utf8'));
      const file = (index[f] || {}).file || keys[0];
      (byFile[file] || (byFile[file] = [])).push({ folder: f, stored, id: stored.id, count: 1 + (stored.variants || []).length });
    }
    const results = [];
    for (const [file, sets] of Object.entries(byFile)) {
      const at = changes.filter((c) => c.file === file && c.at && !Number.isNaN(Date.parse(c.at))).map((c) => c.at).sort((x, y) => Date.parse(x) - Date.parse(y)).pop();
      let version = null;
      if (opt.offline) {
        // the version the cache holds, as its fetch recorded it (version.json)
        const d = path.join(cache, file);
        const vs = fs.existsSync(d) ? fs.readdirSync(d) : [];
        if (vs.length !== 1) { console.error(`${label}: ${file}: ${vs.length ? 'more than one version cached' : 'nothing cached'}; name one with --cache`); return 2; }
        try { version = JSON.parse(fs.readFileSync(path.join(d, vs[0], 'version.json'), 'utf8')); } catch { version = vs[0] === 'latest' ? null : { id: vs[0], pinned: false }; }
      } else if (opt.version === 'snapshot') {
        // the version the router recorded when the snapshot arrived, else the first saved after it, unpinned
        version = recordedOf(meta, file);
        if (!version) try { version = await versionAt(get, file, at); } catch (e) { console.error(e.message); return 1; }
      }
      const said = readAt(version, at);
      console.log(`${label}: ${file} ${said}; ${sets.length} components`);
      let got;
      try { got = await fetchSets(get, file, sets, { version: version && version.id, cache, offline: opt.offline, log: (s) => console.error(s) }); } catch (e) { console.error(e.message); return 1; }
      if (!opt.offline) fs.writeFileSync(path.join(cache, file, (version && version.id) || 'latest', 'version.json'), JSON.stringify({ ...(version || { id: null, pinned: false }), snapshotAt: at || null }) + '\n');
      // (the variables the walk drops as clear in every mode, named through every set's paint styles)
      const read = sets.map((s) => got[s.id]).filter((r) => r && !r.missing), clearIds = clearVariables(tokens, read), elsewhere = readElsewhere(read.map((r) => r.document).filter(Boolean));
      for (const s of sets) {
        const r = got[s.id];
        if (!r || r.missing || !r.document) { results.push({ component: s.folder, missing: true, readAt: said }); continue; }
        const ctx = { styles: r.styles || {}, components: r.components || {}, componentSets: r.componentSets || {}, mains, icons: new Set((meta && meta.icons) || []), own, ownKeys, layerParts, layerTrees, clearIds, textStyles: (tokens && tokens.textStyles) || [], ...elsewhere, walk: meta && ((meta.sources && meta.sources[file] && meta.sources[file].plugin) || (!meta.sources && meta.plugin)) };
        const spec = resolveSpec(s.stored);
        let contract = null;
        try { contract = JSON.parse(fs.readFileSync(path.join(w.paths.components, s.folder, 'contract.json'), 'utf8')); folderOf.set(contract, s.folder); } catch { /* no contract: the spec alone */ }
        results.push({ component: s.folder, readAt: said, spec: compareSpec(s.folder, r.document, spec, ctx), contract: contract ? compareContract(s.folder, r.document, contract, ctx) : null });
      }
    }
    const home = projects.libraryRoles(w.doc).tokens || (keys.length === 1 ? keys[0] : null), answer = tokens && home ? await readVariables(get, home, { cache, offline: opt.offline, log: (l) => console.log(`${label}: ${l}`) }) : null;
    const rep = report(label, results, opt.top);
    if (answer) {
      const { rows, checked, skipped } = compareVariables(tokens, answer);
      rep.variables = { checked, skipped, differences: rows.length };
      all.push(...rows.map((x) => ({ library: label, readAt: 'as the file is now', ...x })));
      console.log(`${label}: variables, as the file is now: ${checked} fields checked, ${rows.length} differences, ${Object.values(skipped).reduce((x, y) => x + y, 0)} skipped`);
    }
    reports.push(rep);
    for (const r of results) for (const k of ['spec', 'contract']) if (r[k]) all.push(...r[k].rows.map((x) => ({ library: label, readAt: r.readAt, ...x })));
    const line = (s) => `${s.matched} match, ${s.differing} differ, ${s.notStated} only not stated, ${s.notChecked} not checked (${s.checked} fields checked, ${s.differences} differences, ${s.unstated} not stated, ${s.skipped} skipped)`;
    console.log(`${label}: ${rep.components} components${rep.unread ? ` (${rep.unread} not in Figma)` : ''}; spec: ${line(rep.spec)}; contract: ${line(rep.contract)}; both match: ${rep.both}`);
    for (const k of rep.top) console.log(`  ${k.kind}: ${k.components} components, ${k.rows} rows — e.g. ${k.example.component} ${k.example.variant || ''} ${k.example.path}: figma ${JSON.stringify(k.example.figma)} ours ${JSON.stringify(k.example.ours)}`);
  }
  if (opt.out) fs.writeFileSync(opt.out, JSON.stringify({ reports, notCheckable: NOT_CHECKABLE, rows: all }, null, 1) + '\n');
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e.stack || e.message); process.exit(1); });
