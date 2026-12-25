/*
 * The snapshot plugin's own walk (plugins/design-system-snapshot/code.js, `__headless`) run over Figma's REST JSON, in
 * Node: no second walker. `restFigma` is a stand-in for the plugin API's `figma` built from what REST gives (a node
 * subtree, its `components`, `componentSets` and `styles` maps) and the project's stored tokens (the names of the
 * variables a layer binds, by the key REST names them with); the plugin's code runs over it unchanged.
 *
 * What REST cannot give is never guessed: it is collected in `unmeasured` (a fact named, with the layer where it is
 * one), and the run is refused as a whole when any is. Today: a boolean property's flipped trees (they are made by an
 * instance Figma lays out again, createInstance and setProperties), a variable the stored tokens do not hold, a layer
 * set to another mode of a collection, gradients, a text with several styles, a letter spacing whose unit REST drops, a
 * component placed from another file by key, a stroke whose width varies, a text's trim
 * where the answer names none and the caller does not say the drawing writes none, and Dev Mode annotations (REST lists none: a drawing writes none).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aliasHome } from '../tokens/from-snapshot.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js');
const MIXED = Symbol('mixed');
// the layer types a stored walk met on both sides: any other is refused
const TYPES = new Set(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'SLOT', 'TEXT', 'VECTOR', 'RECTANGLE', 'ELLIPSE', 'LINE']);
// each type's properties as the plugin typings declare them (offline-figma.mjs, figma-nodes.json): the authority for what
// the plugin has on a layer, so a property it has that the shim sets nothing for is never read as absent
const PROPS = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(HERE, 'figma-nodes.json'), 'utf8')).types).map(([t, x]) => [t, new Set(x.props)]));
// the override field names REST and a stored walk agree on (the walk lists them under these names)
const OVERRIDES = new Set(['characters', 'componentProperties', 'counterAxisAlignItems', 'counterAxisSizingMode', 'fills', 'height', 'layoutAlign', 'layoutGrow', 'layoutPositioning', 'maxHeight', 'maxWidth', 'name', 'pluginData', 'primaryAxisAlignItems', 'primaryAxisSizingMode', 'styledTextSegments', 'textAutoResize', 'visible', 'width']);
// (REST names a constraint by its side, the plugin by MIN, MAX and STRETCH)
const PIN = { LEFT: 'MIN', RIGHT: 'MAX', TOP: 'MIN', BOTTOM: 'MAX', LEFT_RIGHT: 'STRETCH', TOP_BOTTOM: 'STRETCH' };
// what REST names in another word than the plugin (both typings: @figma/rest-api-spec 0.47.0, @figma/plugin-typings
// 1.142.0), and the paints and effects whose fields the two share: any other is said, never read in part
const SCROLL = { HORIZONTAL_SCROLLING: 'HORIZONTAL', VERTICAL_SCROLLING: 'VERTICAL', HORIZONTAL_AND_VERTICAL_SCROLLING: 'BOTH' };
const PAINTS = /^(SOLID|IMAGE|PATTERN|GRADIENT_\w+)$/, EFFECTS = /^(DROP_SHADOW|INNER_SHADOW|LAYER_BLUR|BACKGROUND_BLUR|TEXTURE|NOISE)$/;
const REST_ONLY = new Set(['children', 'boundVariables', 'style', 'styles', 'size', 'strokeDashes', 'individualStrokeWeights', 'rectangleCornerRadii', 'fillGeometry', 'strokeGeometry']);

/* A stored token's value as the plugin's `valuesByMode` holds it: a colour string as { r, g, b, a }, an alias as one. */
const colourOf = (s) => {
  let m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16) / 255, g: parseInt(m[1].slice(2, 4), 16) / 255, b: parseInt(m[1].slice(4), 16) / 255, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  m = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(s);
  if (m) return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: m[4] === undefined ? 1 : +m[4] };
  // (a colour in another notation is no colour here: the variable is refused where it is read, never taken for a number)
  return typeof s === 'string' && /^(#|rgb|hsl|oklch|color\()/i.test(s) ? { unreadable: s } : s;
};
/* The variables the stored tokens hold, by the key REST ids carry (`VariableID:<key>/<local id>`). An alias is its
   variable's id by that key, in the collection the snapshot recorded by id (from-snapshot.mjs aliasHome): `lost` says of
   any other id why it leads nowhere. */
export function variablesOf(tokens) {
  const byKey = new Map(), cols = new Map(), lost = new Map();
  const aliasId = (cname, c, mode, name) => {
    const to = c.alias[mode][name], { home, why } = aliasHome(tokens, cname, mode, name) || { why: 'whose collection a snapshot before 0.151.0 does not state: retake it' };
    const key = home && (tokens.collections[home].keys || {})[to];
    if (key) return `VariableID:${key}/alias`;
    const id = `alias:${cname}/${mode}/${name}`; // (its own: two files' variables may share a local id)
    lost.set(id, `an alias to ${to}, ${why || `whose key ${home} does not record`}`);
    return id;
  };
  for (const [cname, c] of Object.entries(tokens.collections || {})) {
    const modes = (c.modes || []).map((name) => ({ name, modeId: `${cname}:${name}` }));
    cols.set(`col:${cname}`, { id: `col:${cname}`, name: cname, modes, defaultModeId: `${cname}:${c.defaultMode}` });
    for (const [name, key] of Object.entries(c.keys || {})) {
      const valuesByMode = {};
      for (const m of modes) { const al = ((c.alias || {})[m.name] || {})[name]; valuesByMode[m.modeId] = al ? { type: 'VARIABLE_ALIAS', id: aliasId(cname, c, m.name, name) } : colourOf(((c.values || {})[m.name] || {})[name]); }
      byKey.set(key, { id: null, name, variableCollectionId: `col:${cname}`, remote: true, valuesByMode });
    }
  }
  return { byKey, cols, lost };
}

/* The nodes a REST tree names by id: `swaps`, an instance's component or a swap's value, which the reading cannot stand
   without, and `pointed`, what only a reaction leads to or a pattern repeats. */
function namedIn(doc) {
  const swaps = new Set(), needed = new Set(), pointed = new Set();
  (function scan(r) {
    if (r.componentId) needed.add(r.componentId);
    for (const v of Object.values(r.componentProperties || {})) if (v.type === 'INSTANCE_SWAP' && typeof v.value === 'string') { swaps.add(v.value); needed.add(v.value); }
    for (const x of r.interactions || []) for (const id of destinations(x.actions)) pointed.add(id);
    for (const p of [...(r.fills || []), ...(r.strokes || [])]) if (p.type === 'PATTERN' && p.sourceNodeId) pointed.add(p.sourceNodeId);
    (r.children || []).forEach(scan);
  })(doc);
  for (const id of needed) pointed.delete(id);
  return { swaps, pointed };
}
/* Each `destinationId` in a reaction's actions, those a condition holds too. */
const destinations = (x) => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => (k === 'destinationId' && typeof v === 'string' ? [v] : destinations(v))) : []);

/* The plugin API over `doc` (a REST node: the set, with its maps) on a page named `pageName`.
   → { figma, unmeasured, unread } */
export function restFigma({ doc, components = {}, componentSets = {}, styles = {}, pageName, tokens, textDefaults = false, documentColorProfile = null }) {
  const unmeasured = [];
  const say = (why) => { if (!unmeasured.includes(why)) unmeasured.push(why); };
  // (one fact REST leaves open where the plugin has no answer either: said beside a reading that stands, never a refusal)
  const unread = [];
  const leave = (why) => { if (!unread.includes(why)) unread.push(why); };
  const { pointed } = namedIn(doc);
  const { byKey, cols, lost } = variablesOf(tokens);
  const byId = new Map();
  const variableOf = (id) => { const v = byKey.get(String(id).replace(/^VariableID:/, '').split('/')[0]); if (!v) say(lost.get(id) || `a variable the stored tokens do not hold (${id})`); else if (Object.values(v.valuesByMode).some((x) => x && x.unreadable)) say(`a variable whose stored colour is in a notation not read (${v.name})`); return v ? { ...v, id } : null; };
  // a component the file or a library holds, named as the plugin names it: a variant by its set
  const compView = (id) => {
    const c = components[id];
    if (!c) return null;
    const set = c.componentSetId && componentSets[c.componentSetId];
    const sv = set ? { id: c.componentSetId, type: 'COMPONENT_SET', name: set.name, key: set.key, parent: null, remote: !!set.remote } : null;
    const o = { id, type: 'COMPONENT', name: c.name, key: c.key, parent: sv, remote: !!c.remote };
    // (its own layers, where the walk asks a nested instance's counterpart in it (code.js swappedInside): the component's
    // node where the read holds it, else refused, as REST gives an instance's main by id alone)
    Object.defineProperty(o, 'children', { enumerable: false, get: () => { const own = byId.get(id); if (own && own.children) return own.children; say(`a component's own layers REST was not asked for (${c.name}): a nested instance's variant against its main's copy unread`); return []; } });
    return o;
  };
  const styleOf = (id) => (styles[id] ? { id, name: styles[id].name, type: styles[id].styleType } : null);
  const paintsOf = (list, at) => (list || []).map((p) => {
    if (!PAINTS.test(p.type)) say(`a ${p.type} paint (${at}): never read over REST`);
    if (/^GRADIENT/.test(p.type)) say(`a gradient paint (${at}): REST gives its handles, not the plugin's transform`);
    // (the transform made from the handles, so a walk that goes on past what it said (walkRest's partial) reads one)
    const h = p.gradientHandlePositions, asked = /^GRADIENT/.test(p.type) && !p.gradientTransform && Array.isArray(h) && h.length >= 3, tf = asked ? gradientTransformOf(h) : null;
    if (asked && !tf) say(`a gradient paint whose handles span no area (${at}): no transform is made from them`);
    return { visible: true, opacity: 1, ...p, ...(tf && { gradientTransform: tf }), ...(p.type === 'SOLID' && p.color ? { color: p.color } : {}),
      // (an image cropped is REST's STRETCH, the one mode it gives an imageTransform for, and the plugin's CROP)
      ...(p.type === 'IMAGE' && p.scaleMode === 'STRETCH' && { scaleMode: 'CROP' }) };
  });
  const boundOf = (b = {}) => {
    const o = {};
    for (const [k, v] of Object.entries(b)) {
      if (k === 'rectangleCornerRadii') for (const [f, a] of Object.entries(v)) { const to = { RECTANGLE_TOP_LEFT_CORNER_RADIUS: 'topLeftRadius', RECTANGLE_TOP_RIGHT_CORNER_RADIUS: 'topRightRadius', RECTANGLE_BOTTOM_RIGHT_CORNER_RADIUS: 'bottomRightRadius', RECTANGLE_BOTTOM_LEFT_CORNER_RADIUS: 'bottomLeftRadius' }[f]; if (to) o[to] = a; else say(`a bound corner radius REST names ${f}`); }
      else if (k === 'individualStrokeWeights') for (const [f, a] of Object.entries(v)) { const to = { BORDER_TOP_WEIGHT: 'strokeTopWeight', BORDER_RIGHT_WEIGHT: 'strokeRightWeight', BORDER_BOTTOM_WEIGHT: 'strokeBottomWeight', BORDER_LEFT_WEIGHT: 'strokeLeftWeight' }[f]; if (to) o[to] = a; else say(`a bound stroke weight REST names ${f}`); }
      else if (k === 'size') { if (v.x) o.width = v.x; if (v.y) o.height = v.y; }
      else if (v && !Array.isArray(v) && v.type !== 'VARIABLE_ALIAS') say(`a binding REST names ${k} as a group`);
      else o[k] = v;
    }
    return o;
  };

  // the path as the plugin writes it (each command and number apart; REST: `M0 5C0 2.2`). REST keeps six significant digits,
  // so a coordinate that falls exactly on a rounding tie of the walk (two decimals) cannot be told from one just past it
  const pathOf = (d, at) => {
    for (const x of d.match(/-?\d*\.?\d+/g) || []) { if (Math.abs(+x) >= 1000) say(`a path coordinate of 1000 or more (${x}, ${at}): REST keeps six digits, under three decimals`); const t = Math.abs(+x) * 1000; if (Math.abs(t - Math.round(t)) < 1e-6 && Math.round(t) % 10 === 5 && !/\.\d{4}/.test(x)) say(`a path coordinate on a rounding tie (${x}, ${at}): REST keeps six digits`); }
    return d.replace(/([MLCQZAHVST])/g, ' $1 ').replace(/\s+/g, ' ').trim();
  };
  // each node as a Proxy: a property the plugin API has on this type (offline-figma's typings table) that the shim has not
  // set is a property REST was not asked for or does not give, and reading it refuses the reading, never reads as undefined
  const proxied = (n) => new Proxy(n, {
    has: (t, k) => Object.hasOwn(t, k) || (PROPS[t.type] ? PROPS[t.type].has(k) : false),
    get: (t, k) => {
      if (Object.hasOwn(t, k)) return t[k];
      if (typeof k === 'symbol') return undefined;
      if (PROPS[t.type] && PROPS[t.type].has(k)) say(`a property REST does not give (${t.type}.${k}, ${t.name})`);
      return undefined;
    },
  });
  // the plugin's layout grids: a field Figma ignores for a grid's kind is not the plugin's, though REST gives a value for it
  // (a GRID's alignment, a STRETCH's sectionSize), and a count REST gives as no plain number is one Figma works out (Auto)
  const gridOf = (g, at) => {
    const { numSections, ...bound } = g.boundVariables || {}, vars = { ...bound, ...(numSections && { count: numSections }) };
    const o = { pattern: g.pattern, visible: g.visible, color: g.color, ...(Object.keys(vars).length && { boundVariables: vars }) };
    if (g.pattern === 'GRID') return { ...o, sectionSize: g.sectionSize };
    if (!(g.count >= 1 && g.count < 2 ** 31 - 1)) say(`a layout grid's count REST gives as ${g.count} (${at})`);
    return { ...o, alignment: g.alignment, gutterSize: g.gutterSize, count: g.count, ...(g.alignment !== 'STRETCH' && { sectionSize: g.sectionSize }), ...(g.alignment !== 'CENTER' && { offset: g.offset }) };
  };
  const view = (r, parent, within) => {
    if (!TYPES.has(r.type)) say(`a ${r.type} layer (${r.name}): never read over REST`);
    const give = (names) => { for (const k of names) if (k in r) n[k] = r[k]; };
    const has = (k) => !!(PROPS[r.type] && PROPS[r.type].has(k));
    const n = { id: r.id, name: r.name, type: r.type, parent, removed: false, visible: r.visible !== false };
    const [w, h] = r.size ? [r.size.x, r.size.y] : r.absoluteBoundingBox ? [r.absoluteBoundingBox.width, r.absoluteBoundingBox.height] : [0, 0];
    n.width = w; n.height = h;
    // (a turned or mirrored layer: REST's rotation is in radians and its matrix the plugin's, neither held to a stored walk)
    const m = r.relativeTransform;
    if (m && (Math.abs(m[0][0] - 1) > 1e-9 || Math.abs(m[1][1] - 1) > 1e-9 || Math.abs(m[0][1]) > 1e-9 || Math.abs(m[1][0]) > 1e-9) || r.rotation) say(`a turned or mirrored layer (${r.name})`);
    n.relativeTransform = m || [[1, 0, 0], [0, 1, 0]]; n.x = n.relativeTransform[0][2]; n.y = n.relativeTransform[1][2]; n.rotation = 0;
    if (r.absoluteBoundingBox) n.absoluteBoundingBox = r.absoluteBoundingBox;
    { const own = r.type === 'COMPONENT_SET' ? componentSets[r.id] : r.type === 'COMPONENT' ? components[r.id] : null; if (own && own.key) n.key = own.key; }
    n.opacity = r.opacity === undefined ? 1 : r.opacity;
    n.boundVariables = boundOf(r.boundVariables);
    // (the plugin gives an empty id where no style is set)
    for (const [k, s] of [['fillStyleId', 'fill'], ['strokeStyleId', 'stroke'], ['effectStyleId', 'effect'], ['textStyleId', 'text']]) if (has(k)) n[k] = (r.styles && r.styles[s]) || '';
    // (REST gives the map only where a layer sets a mode; none is the plugin's empty map)
    n.explicitVariableModes = r.explicitVariableModes || {};
    if (Object.keys(n.explicitVariableModes).length) say(`a layer set to another mode of a collection (${r.name})`);
    if (r.annotations && r.annotations.length) say(`Dev Mode annotations (${r.name})`);
    // (REST lists none: the drawing writes none, and a library's own layer read this way is said in the header)
    if (has('annotations')) n.annotations = [];
    if (has('fills')) n.fills = paintsOf(r.fills, r.name);
    if (has('strokes')) n.strokes = paintsOf(r.strokes, r.name);
    if (has('effects')) n.effects = (r.effects || []).map((e) => { if (!EFFECTS.test(e.type)) say(`a ${e.type} effect (${r.name}): never read over REST`); return { visible: true, ...e }; });
    if (has('layoutSizingHorizontal')) {
      // (REST leaves a sizing out where it is FIXED, but a text that resizes with its words the plugin says HUG:
      // refused where REST is silent on a text that does)
      for (const [k, key] of [['layoutSizingHorizontal', 'H'], ['layoutSizingVertical', 'V']]) {
        if (r[k]) n[k] = r[k];
        else if (r.type === 'TEXT' && ((r.style || {}).textAutoResize === 'WIDTH_AND_HEIGHT' || (key === 'V' && (r.style || {}).textAutoResize === 'HEIGHT'))) say(`a layer's ${key} sizing REST leaves out where it could hug (${r.name})`);
        else n[k] = 'FIXED';
      }
    }
    if (has('layoutPositioning')) n.layoutPositioning = r.layoutPositioning || 'AUTO';
    if (has('isMask')) n.isMask = !!r.isMask;
    if (has('maskType') && r.maskType) n.maskType = r.maskType;
    // (the ratio a size is locked to: developers.figma.com/docs/rest-api/file-node-types, `targetAspectRatio`, which the
    // typings lack; a layer said locked by the older `preserveRatio` alone has a ratio nobody stated, so it stays unset)
    if (has('targetAspectRatio') && (r.targetAspectRatio || !r.preserveRatio)) n.targetAspectRatio = r.targetAspectRatio || null;
    if (has('layoutGrids')) n.layoutGrids = (r.layoutGrids || []).map((g) => gridOf(g, r.name));
    if (has('overflowDirection')) { const d = r.overflowDirection || 'NONE'; if (d === 'NONE' || SCROLL[d]) n.overflowDirection = SCROLL[d] || d; }
    // (REST says it of each layer, `scrollBehavior`, which the walk takes as it stands; the plugin counts them on the
    // parent, from the end: where they are not the last ones no count says which, so it is left at none and said)
    if (/^(FIXED|SCROLLS|STICKY_SCROLLS)$/.test(r.scrollBehavior)) n.scrollBehavior = r.scrollBehavior;
    else if (r.scrollBehavior) leave(`how a layer scrolls, which REST gives as ${r.scrollBehavior} (${r.name})`);
    if (has('numberOfFixedChildren')) {
      const fixed = (r.children || []).map((c) => c.scrollBehavior === 'FIXED'), count = fixed.filter(Boolean).length, last = !count || fixed.slice(-count).every(Boolean);
      n.numberOfFixedChildren = last ? count : 0; n.fixedChildrenStated = true;
      if (!last) leave(`the count of layers that stay put (${r.name}): they are not the last ones, each is marked itself`);
    }
    // (left out where a layer has none, but an answer stripped of them still names where the layer leads, `transitionNodeID`:
    // then unset. A transition's duration is milliseconds here (rest-api-spec 0.47.0) and seconds in the plugin, held in
    // single precision: its typings print 0.20000000298023224 for 0.2 s (1.142.0, ReactionMixin), as a timing variable
    // reads (figma-fact:timing-variables-are-32-bit-floats). A trigger's timeout and
    // delay are milliseconds in both (developers.figma.com/docs/plugins/api/Trigger), so they stand)
    if (has('reactions') && (r.interactions || !r.transitionNodeID)) {
      n.reactions = JSON.parse(JSON.stringify((r.interactions || []).map(({ trigger, actions }) => ({ trigger, actions }))), (k, v) => (k === 'transition' && v && typeof v.duration === 'number' ? { ...v, duration: Math.fround(v.duration / 1000) } : v));
    }
    // (openapi.yaml 0.47.0 states no default for these three; only a horizontal layout wraps: one left out is recorded as a new layer has it, and said)
    for (const k of ['blendMode', 'constraints', 'layoutWrap']) if (has(k) && !r[k] && (k !== 'layoutWrap' || r.layoutMode === 'HORIZONTAL')) leave(`a layer's ${k}, which REST leaves out and states no default for (${r.name})`);
    if (has('blendMode')) n.blendMode = r.blendMode || 'PASS_THROUGH';
    if (has('constraints')) n.constraints = r.constraints ? { horizontal: PIN[r.constraints.horizontal] || r.constraints.horizontal, vertical: PIN[r.constraints.vertical] || r.constraints.vertical } : { horizontal: 'MIN', vertical: 'MIN' };
    if (has('layoutMode')) {
      // (NONE: its default there)
      n.layoutMode = r.layoutMode || 'NONE'; n.layoutWrap = r.layoutWrap || 'NO_WRAP'; n.itemReverseZIndex = !!r.itemReverseZIndex;
      for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing']) n[k] = r[k] || 0;
      n.counterAxisSpacing = r.counterAxisSpacing ?? null;
      n.primaryAxisAlignItems = r.primaryAxisAlignItems || 'MIN'; n.counterAxisAlignItems = r.counterAxisAlignItems || 'MIN';
      n.strokesIncludedInLayout = !!r.strokesIncludedInLayout;
      // (their defaults as file-node-types states them)
      n.counterAxisAlignContent = r.counterAxisAlignContent || 'AUTO';
      if (has('gridAutoTracks')) n.gridAutoTracks = r.gridAutoTracks || 'NONE';
      if (has('gridItemsPositioning')) n.gridItemsPositioning = r.gridItemsPositioning || 'MANUAL';
    }
    if (has('clipsContent')) n.clipsContent = !!r.clipsContent;
    if (has('minWidth')) { n.minWidth = r.minWidth ?? null; n.maxWidth = r.maxWidth ?? null; n.minHeight = r.minHeight ?? null; n.maxHeight = r.maxHeight ?? null; }
    // (openapi.yaml 0.47.0: 1 where REST leaves it out)
    const stroke = r.strokeWeight ?? 1;
    if (has('strokeTopWeight')) {
      const sw = r.individualStrokeWeights;
      n.strokeTopWeight = sw ? sw.top : stroke; n.strokeRightWeight = sw ? sw.right : stroke; n.strokeBottomWeight = sw ? sw.bottom : stroke; n.strokeLeftWeight = sw ? sw.left : stroke;
      n.strokeWeight = sw ? MIXED : stroke;
    } else if (has('strokeWeight')) n.strokeWeight = stroke;
    if (has('strokeAlign')) n.strokeAlign = r.strokeAlign || 'INSIDE';
    if (has('strokeCap')) n.strokeCap = r.strokeCap || 'NONE';
    if (has('strokeJoin')) n.strokeJoin = r.strokeJoin || 'MITER';   // (REST leaves out a property at its default: MITER, github.com/figma/rest-api-spec openapi.yaml 0.47.0)
    // (REST gives the angle a miter turns to a bevel at, 28.96 degrees by default; the plugin the ratio, 1 over the sine of
    // its half. A stroke whose width varies has points of another shape than the plugin's: unset, so said)
    if (has('strokeMiterLimit')) n.strokeMiterLimit = 1 / Math.sin((r.strokeMiterAngle ?? 28.96) * Math.PI / 360);
    if (has('variableWidthStrokeProperties') && !(r.variableWidthPoints || []).length) n.variableWidthStrokeProperties = null;
    if (has('cornerRadius')) {
      const cr = r.rectangleCornerRadii;
      if (cr) { n.cornerRadius = cr.every((x) => x === cr[0]) ? cr[0] : MIXED; [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius] = cr; }
      else { n.cornerRadius = r.cornerRadius || 0; n.topLeftRadius = n.topRightRadius = n.bottomRightRadius = n.bottomLeftRadius = n.cornerRadius; }
    }
    if (has('cornerSmoothing')) n.cornerSmoothing = r.cornerSmoothing || 0;
    if (has('dashPattern')) n.dashPattern = r.strokeDashes || [];
    // (export settings as REST gives them, ExportSetting: a constraint on a JPG or PNG alone, which the plugin's SVG and
    // PDF settings have none of)
    if (has('exportSettings')) n.exportSettings = (r.exportSettings || []).map((e) => ({ format: e.format, suffix: e.suffix || '', ...(/^(JPG|PNG)$/.test(e.format) && e.constraint && { constraint: e.constraint }) }));
    // (an instance's scale-tool factor is no REST field (rest-api-spec, 2026-12-12): read as 1 only where the caller says
    // the reading is of a drawing that writes no such value, `textDefaults` (to-figma never scales an instance), else refused)
    if (r.type === 'INSTANCE' && textDefaults) n.scaleFactor = 1;
    if (r.type === 'VECTOR') {
      n.vectorPaths = (r.fillGeometry || []).map((g) => ({ windingRule: g.windingRule, data: pathOf(g.path, r.name) }));
      if (!n.vectorPaths.length && (r.strokeGeometry || []).length) say(`an open vector's own path (${r.name}): REST gives its outline only`);
    }
    if (r.type === 'ELLIPSE') n.arcData = r.arcData || { startingAngle: 0, endingAngle: 2 * Math.PI, innerRadius: 0 };
    if (r.type === 'TEXT') {
      const s = r.style || {};
      n.characters = r.characters;
      n.fontSize = s.fontSize; n.fontName = { family: s.fontFamily, style: s.fontStyle };
      n.textAlignHorizontal = s.textAlignHorizontal; n.textAlignVertical = s.textAlignVertical; n.textAutoResize = s.textAutoResize || 'NONE';
      n.textCase = s.textCase || 'ORIGINAL'; n.textTruncation = s.textTruncation || 'DISABLED'; n.maxLines = s.maxLines ?? null;
      n.paragraphSpacing = s.paragraphSpacing || 0; n.listSpacing = s.listSpacing || 0; n.paragraphIndent = s.paragraphIndent || 0;
      // (a decoration's own face, offset, thickness and colour are no REST field: a text decorated is refused)
      n.textDecoration = s.textDecoration || 'NONE';
      for (const k of ['textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk']) n[k] = undefined;
      if (n.textDecoration !== 'NONE') say(`an underlined or struck text (${r.name}): REST gives no decoration style, offset, thickness or colour`);
      // (nor are wrapping and hanging punctuation or lists: read as their defaults only where the caller proves the text
      // says none, `textDefaults`, as the drawing writes none unless its contract does)
      // (a trim is in no REST documentation, though an answer names one where a text has it: taken where it is given)
      if (s.leadingTrim || textDefaults) n.leadingTrim = s.leadingTrim || 'NONE';
      if (s.fontWeight !== undefined) n.fontWeight = s.fontWeight;
      n.hyperlink = s.hyperlink ? { type: s.hyperlink.type, value: s.hyperlink.type === 'NODE' ? s.hyperlink.nodeID : s.hyperlink.url } : null;
      // (the typings spell it opentypeFlags, the docs page openTypeFlags: 1 is on, 0 off)
      const flags = Object.entries(s.opentypeFlags || s.openTypeFlags || {});
      if (flags.some(([, x]) => x !== 0 && x !== 1)) say(`an OpenType feature set to more than on or off (${r.name})`);
      n.openTypeFeatures = Object.fromEntries(flags.map(([k, x]) => [k, !!x]));
      if (textDefaults) { n.textWrapStyle = 'AUTO'; n.hangingPunctuation = false; n.hangingList = false; }
      n.lineHeight = s.lineHeightUnit === 'INTRINSIC_%' ? { unit: 'AUTO' } : s.lineHeightUnit === 'PIXELS' ? { unit: 'PIXELS', value: s.lineHeightPx } : { unit: 'PERCENT', value: s.lineHeightPercentFontSize };
      // REST gives a spacing in pixels alone, never the unit it was set in: a layer on a text style that holds the spacing
      // the style authored takes the style's own (unit and value). The limit: a layer overriding its style with a spacing
      // that is the same in pixels (a style's 2% and an override of 0.24px at 12px) reads as the style's own, which the
      // plugin would say in the unit of the override; REST cannot tell the two
      n.letterSpacing = { unit: 'PIXELS', value: s.letterSpacing || 0 };
      if (s.letterSpacing) {
        const st = (tokens.textStyles || []).find((x) => x.name === (styles[r.styles && r.styles.text] || {}).name), a = st && st.authored && st.authored.letterSpacing;
        const px = a && (a.unit === 'PERCENT' ? a.value * s.fontSize / 100 : a.value);
        if (a && Math.abs(px - s.letterSpacing) < 0.005) n.letterSpacing = { unit: a.unit, value: a.value };
        else say(`a letter spacing (${r.name}): REST gives it in pixels, the plugin in the unit it was set in, and the layer's text style does not say it`);
      }
      if ((r.characterStyleOverrides || []).some(Boolean)) say(`a text with several styles (${r.name})`);
    }
    if (r.type === 'COMPONENT' || r.type === 'COMPONENT_SET') {
      const own = (r.type === 'COMPONENT_SET' ? componentSets : components)[r.id] || {}, d = own.description || '';
      // (always given for a component, and for a set only where it has some: the typings' Component and ComponentSet)
      if (own.documentationLinks || r.type === 'COMPONENT_SET') n.documentationLinks = own.documentationLinks || [];
      n.description = d; n.descriptionMarkdown = '';
      n.componentPropertyDefinitions = Object.fromEntries(Object.entries(r.componentPropertyDefinitions || {}).map(([k, e]) => [k, e.type === 'SLOT' ? { type: e.type, description: e.description || '', slotSettings: e.slotSettings, preferredValues: e.preferredValues || [] } : e]));
    }
    if (r.componentPropertyReferences) n.componentPropertyReferences = r.componentPropertyReferences;
    else if (has('componentPropertyReferences')) n.componentPropertyReferences = {};
    if (r.type === 'INSTANCE') {
      n.getMainComponentAsync = async () => { const c = compView(r.componentId); if (!c) say(`an instance's component REST does not list (${r.name})`); return c; };
      // (only the field names a stored walk met on REST's side too are known to be the plugin's: another is refused)
      n.overrides = (r.overrides || []).map((o) => ({ ...o, overriddenFields: o.overriddenFields.map((f) => { const g = f === 'sharedPluginData' ? 'pluginData' : f; if (!OVERRIDES.has(g)) say(`an override REST names ${f} (${r.name}): not yet held to a stored walk`); return g; }) }));
      n.componentProperties = Object.fromEntries(Object.entries(r.componentProperties || {}).filter(([, v]) => v.type !== 'SLOT')); n.exposedInstances = r.exposedInstances || []; n.isExposedInstance = !!r.isExposedInstance;
    }
    if (r.type === 'COMPONENT_SET') {
      // the variant Figma holds as the default is the one whose axes are all at the set's defaults
      const want = Object.entries(r.componentPropertyDefinitions || {}).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => `${k}=${d.defaultValue}`);
      Object.defineProperty(n, 'defaultVariant', { get: () => n.children.find((c) => want.every((w) => c.name.split(', ').includes(w))) || null });
    }
    // a text's list formatting is REST's `lineTypes`, one per line (ORDERED | UNORDERED | NONE, developers.figma.com
    // rest-api file-node-types, TEXT, read 2026-12-12): one segment a line, as the plugin asks for listOptions alone
    n.getStyledTextSegments = (fields) => {
      if (r.type === 'TEXT' && Array.isArray(fields) && fields.length === 1 && fields[0] === 'listOptions') {
        if (Array.isArray(r.lineTypes) && r.lineTypes.length) return r.lineTypes.map((type) => ({ listOptions: { type } }));
        say(`a text's list formatting, which REST names in lineTypes, not given (${r.name})`); return [];
      }
      say(`a text with several faces (${r.name})`); return [];
    };
    const p = proxied(n);
    // inside an instance a layer hidden is not handed over while the plugin skips invisible instance children
    if (r.children) {
      const kids = r.children.map((c) => view(c, p, within || r.type === 'INSTANCE'));
      Object.defineProperty(n, 'children', { enumerable: true, get: () => (figma.skipInvisibleInstanceChildren && (within || r.type === 'INSTANCE') ? kids.filter((c) => c.visible) : kids) });
    }
    n.findAll = (f) => { const out = []; const go = (x) => { for (const c of x.children || []) { if (!f || f(c)) out.push(c); go(c); } }; go(p); return out; };
    n.findOne = (f) => n.findAll(f)[0] || null;
    byId.set(r.id, p);
    return p;
  };

  const page = { id: '0:1', type: 'PAGE', name: pageName, parent: null, removed: false, loadAsync: async () => {} };
  const root = { type: 'DOCUMENT', name: pageName, ...(documentColorProfile && { documentColorProfile }), children: [page], getPluginData: () => '', findAllWithCriteria: () => [] };
  page.parent = root;
  const set = view(doc, page, false);
  page.children = [set];
  page.findAll = (f) => { const out = []; const go = (x) => { for (const c of x.children || []) { if (!f || f(c)) out.push(c); go(c); } }; go(page); return out; };
  const figma = {
    root, fileKey: null, skipInvisibleInstanceChildren: false,
    loadAllPagesAsync: async () => {},
    getNodeByIdAsync: async (id) => { const x = byId.get(id) || compView(id); if (!x) { if (pointed.has(id)) leave(`the layer a reaction leads to or a pattern repeats, outside what REST gave (${id})`); else say(`a node REST does not list (${id})`); } return x || null; },
    getStyleByIdAsync: async (id) => styleOf(id),
    variables: {
      getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [],
      getVariableByIdAsync: async (id) => variableOf(id),
      getVariableCollectionByIdAsync: async (id) => cols.get(id) || null,
    },
    annotations: { getAnnotationCategoriesAsync: async () => [] },
    importComponentByKeyAsync: async (key) => { say(`a component placed from another file by key (${key})`); throw new Error('not in this file'); },
    importComponentSetByKeyAsync: async (key) => { say(`a component placed from another file by key (${key})`); throw new Error('not in this file'); },
    createInstance() { throw new Error('REST cannot lay an instance out again'); },
  };
  return { figma, unmeasured, unread };
}

/* The plugin's walk of the set `doc` (REST's node, with its maps), the shape `__headless` returns for it: the component
   (`comp`), or `{ unmeasured: [...] }` where REST cannot give all of it. A set with a boolean property is refused at once: its
   flipped trees are an instance Figma lays out again. */
/* (`partial`: the walk returned with what REST could not give said beside it, never refused for it: the screens leg
   rebuilding a template from a saved version, where each such field is a row to flag, not a reason to draw nothing) */
async function walked({ doc, components, componentSets, styles, pageName, tokens, shared = [], lookup = null, textDefaults = false, wholeAt = null, partial = false, documentColorProfile = null }) {
  const defs = doc.componentPropertyDefinitions || {};
  if (Object.values(defs).some((d) => d.type === 'BOOLEAN')) return { unmeasured: [`a boolean property (${Object.keys(defs).filter((k) => defs[k].type === 'BOOLEAN').join(', ')}): its flipped trees are an instance Figma lays out again, which REST cannot do`] };
  // the components an instance swap names that REST left out (another file's, an icon not placed): asked once, by id, of
  // the file that holds them (`lookup(ids)` → { components, componentSets })
  // (with them what a reaction or a pattern names outside the set, a component there named by its key)
  const held = new Set(); (function scan(r) { held.add(r.id); (r.children || []).forEach(scan); })(doc);
  const named = namedIn(doc), ask = [...named.swaps, ...[...named.pointed].filter((id) => !held.has(id))].filter((id) => !components[id]);
  if (ask.length && lookup) { const got = await lookup(ask).catch(() => null); if (got) { components = { ...components, ...got.components }; componentSets = { ...componentSets, ...got.componentSets }; } }
  const { figma, unmeasured, unread } = restFigma({ doc, components, componentSets, styles, pageName, tokens, textDefaults, documentColorProfile });
  const code = fs.readFileSync(PLUGIN, 'utf8');
  const run = new (Object.getPrototypeOf(async () => {}).constructor)('figma', 'SCOPE', 'SHARED', 'WHOLE_AT', `${code}\nreturn __headless();`);
  let out;
  try { out = await run(figma, [doc.id], shared, wholeAt); } catch (e) { return { unmeasured: [...unmeasured, `the walk stopped: ${(process.env.DEBUG ? String(e && e.stack) : String(e && e.message || e)).split('\n').slice(0, process.env.DEBUG ? 4 : 1).join(' / ')}`] }; }
  if (unmeasured.length && !partial) return { unmeasured };
  const comp = (out.components || []).find((x) => x.id === doc.id);
  if (!comp) return { unmeasured: [`the walk found no component ${doc.id}`] };
  if (out.unanswered) return { unmeasured: [`${out.unanswered} lookup(s) unanswered`] };
  // (the file's colour profile, which REST does not state: no field of GetFileResponse, DocumentNode or any other type of
  // @figma/rest-api-spec 0.47.0 (registry.npmjs.org, published 2026-10-30, read 2026-12-23) names a profile or a space: said beside the reading and never a refusal, since a value is
  // read whole and only the space it is written in is open; none where the caller holds it)
  if (!documentColorProfile) unread.unshift('the file\'s colour profile: REST does not state it, so a colour is written as sRGB');
  return { comp, ...(partial && unmeasured.length && { unmeasured }), ...(unread.length && { unread }) };
}

/* The same, with what REST could not give also in the one shape (toolkit-standard §D 15): `unstated: { gaps: [{ at, kind,
   why }], assisted: {} }`, a gap per `unmeasured` line and per `unread` one (said, never refused for), at the set; none where REST gave all of it. This reading takes no
   value by a rule, so `assisted` is empty. */
export async function walkRest(asked) {
  const out = await walked(asked);
  const gaps = [...(out.unmeasured || []).map((why) => ['rest-unmeasured', why]), ...(out.unread || []).map((why) => ['rest-unread', why])];
  return gaps.length ? { ...out, unstated: { gaps: gaps.map(([kind, why]) => ({ at: asked.doc.name || asked.doc.id, kind, why })), assisted: {} } } : out;
}

/* A gradient's transform, as the plugin gives it, from the handles REST gives: the gradient's space puts its start at (0, 0.5), its
   end at (1, 0.5) and its width's handle at (0, 1); inverted. null where the handles are missing or span no area. */
function gradientTransformOf(h) {
  if (!Array.isArray(h) || h.length < 3) return null;
  const gx = [h[1].x - h[0].x, h[1].y - h[0].y], gy = [(h[2].x - h[0].x) * 2, (h[2].y - h[0].y) * 2];
  const t = [h[0].x - 0.5 * gy[0], h[0].y - 0.5 * gy[1]], det = gx[0] * gy[1] - gy[0] * gx[1];
  if (!det) return null;
  const ia = gy[1] / det, ib = -gy[0] / det, id = -gx[1] / det, ie = gx[0] / det;
  return [[ia, ib, -(ia * t[0] + ib * t[1])], [id, ie, -(id * t[0] + ie * t[1])]];
}
/* Each picture a node read over REST holds (an image fill: a company's logo, a photo), by its place under that node: at
   each level the child's name, which of its same-named siblings it is and how many they are, so a hidden layer the snapshot leaves out
   (outside an instance; inside one the library's layers are all drawn) shifts nothing; its paints as the Plugin API takes
   them (REST's imageRef is the image's hash). A screen's pictures are its content, as its texts are, and the snapshot
   keeps only that one is there (IMAGE:FILL), so the screens leg draws them from here (to-figma's `pictures`). One beside a paint
   not read here is given with no fills and `unread`, the kinds of paint, for the drawing to say. */
export function picturesOf(doc) {
  const out = [];
  const paint = (p) => p.type === 'IMAGE'
    ? { type: 'IMAGE', imageHash: p.imageRef, ...(p.scaleMode && { scaleMode: p.scaleMode === 'STRETCH' ? 'CROP' : p.scaleMode }), ...(p.imageTransform && { imageTransform: p.imageTransform }), ...(p.scalingFactor != null && { scalingFactor: p.scalingFactor }), ...(p.rotation && { rotation: p.rotation }), ...(p.opacity != null && { opacity: p.opacity }), ...(p.visible === false && { visible: false }) }
    : p.type === 'SOLID' && p.color ? { type: 'SOLID', color: { r: p.color.r, g: p.color.g, b: p.color.b }, opacity: p.opacity != null ? p.opacity : p.color.a != null ? p.color.a : 1, ...(p.visible === false && { visible: false }) }
      : /^GRADIENT/.test(p.type) && gradientTransformOf(p.gradientHandlePositions) ? { type: p.type, gradientTransform: gradientTransformOf(p.gradientHandlePositions), gradientStops: (p.gradientStops || []).map((s) => ({ position: s.position, color: s.color })), ...(p.opacity != null && { opacity: p.opacity }), ...(p.visible === false && { visible: false }) } : null;
  const walk = (n, at, inside) => {
    const fills = Array.isArray(n.fills) ? n.fills : [];
    if (at.length && n.visible !== false && fills.some((p) => p.type === 'IMAGE' && p.imageRef)) { const ps = fills.map(paint), lost = fills.filter((p, i) => !ps[i]).map((p) => p.type); out.push(lost.length ? { at, unread: [...new Set(lost)] } : { at, fills: ps }); }
    const kids = (n.children || []).filter((c) => inside || c.visible !== false), seen = {}, of = (name) => kids.filter((c) => c.name === name).length;
    for (const c of kids) { const k = seen[c.name] = (seen[c.name] ?? -1) + 1; walk(c, [...at, [c.name, k, of(c.name)]], inside || c.type === 'INSTANCE'); }
  };
  if (doc) walk(doc, [], doc.type === 'INSTANCE');
  return out;
}
