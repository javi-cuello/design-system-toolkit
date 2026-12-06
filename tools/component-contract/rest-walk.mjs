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
 * component placed from another file by key, and Dev Mode annotations (REST lists none: a drawing writes none).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.join(HERE, '..', '..', 'plugins', 'design-system-snapshot', 'code.js');
const require = createRequire(import.meta.url);
const MIXED = Symbol('mixed');
const FRAMES = new Set(['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'SLOT']);
const BOXES = new Set([...FRAMES, 'RECTANGLE']);
const SHAPES = new Set(['VECTOR', 'LINE', 'ELLIPSE', 'RECTANGLE', 'STAR', 'POLYGON', 'BOOLEAN_OPERATION']);
// (REST names a constraint by its side, the plugin by MIN, MAX and STRETCH)
const PIN = { LEFT: 'MIN', RIGHT: 'MAX', TOP: 'MIN', BOTTOM: 'MAX', LEFT_RIGHT: 'STRETCH', TOP_BOTTOM: 'STRETCH' };
const REST_ONLY = new Set(['children', 'boundVariables', 'style', 'styles', 'size', 'strokeDashes', 'individualStrokeWeights', 'rectangleCornerRadii', 'fillGeometry', 'strokeGeometry']);

/* A stored token's value as the plugin's `valuesByMode` holds it: a colour string as { r, g, b, a }, an alias as one. */
const colourOf = (s) => {
  let m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (m) return { r: parseInt(m[1].slice(0, 2), 16) / 255, g: parseInt(m[1].slice(2, 4), 16) / 255, b: parseInt(m[1].slice(4), 16) / 255, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  m = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(s);
  return m ? { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: m[4] === undefined ? 1 : +m[4] } : s;
};
/* The variables the stored tokens hold, by the key REST ids carry (`VariableID:<key>/<local id>`). */
export function variablesOf(tokens) {
  const byKey = new Map(), cols = new Map();
  for (const [cname, c] of Object.entries(tokens.collections || {})) {
    const modes = (c.modes || []).map((name) => ({ name, modeId: `${cname}:${name}` }));
    cols.set(`col:${cname}`, { id: `col:${cname}`, name: cname, modes, defaultModeId: `${cname}:${c.defaultMode}` });
    for (const [name, key] of Object.entries(c.keys || {})) {
      const valuesByMode = {};
      for (const m of modes) { const al = ((c.alias || {})[m.name] || {})[name]; valuesByMode[m.modeId] = al ? { type: 'VARIABLE_ALIAS', id: al } : colourOf(((c.values || {})[m.name] || {})[name]); }
      byKey.set(key, { id: null, name, variableCollectionId: `col:${cname}`, remote: true, valuesByMode });
    }
  }
  return { byKey, cols };
}

/* The plugin API over `doc` (a REST node: the set, with its maps) on a page named `pageName`.
   → { figma, unmeasured } */
export function restFigma({ doc, components = {}, componentSets = {}, styles = {}, pageName, tokens }) {
  const unmeasured = [];
  const say = (why) => { if (!unmeasured.includes(why)) unmeasured.push(why); };
  const { byKey, cols } = variablesOf(tokens);
  const byId = new Map();
  const variableOf = (id) => { const v = byKey.get(String(id).replace(/^VariableID:/, '').split('/')[0]); if (!v) say(`a variable the stored tokens do not hold (${id})`); return v ? { ...v, id } : null; };
  // a component the file or a library holds, named as the plugin names it: a variant by its set
  const compView = (id) => {
    const c = components[id];
    if (!c) return null;
    const set = c.componentSetId && componentSets[c.componentSetId];
    const sv = set ? { id: c.componentSetId, type: 'COMPONENT_SET', name: set.name, key: set.key, parent: null, remote: !!set.remote } : null;
    return { id, type: 'COMPONENT', name: c.name, key: c.key, parent: sv, remote: !!c.remote };
  };
  const styleOf = (id) => (styles[id] ? { id, name: styles[id].name, type: styles[id].styleType } : null);
  const paintsOf = (list, at) => (list || []).map((p) => {
    if (/^GRADIENT/.test(p.type)) say(`a gradient paint (${at}): REST gives its handles, not the plugin's transform`);
    return { visible: true, opacity: 1, ...p, ...(p.type === 'SOLID' && p.color ? { color: p.color } : {}) };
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
    for (const x of d.match(/-?\d*\.?\d+/g) || []) { const t = Math.abs(+x) * 1000; if (Math.abs(t - Math.round(t)) < 1e-6 && Math.round(t) % 10 === 5 && !/\.\d{4}/.test(x)) say(`a path coordinate on a rounding tie (${x}, ${at}): REST keeps six digits`); }
    return d.replace(/([MLCQZAHVST])/g, ' $1 ').replace(/\s+/g, ' ').trim();
  };
  const view = (r, parent, within) => {
    const n = { id: r.id, name: r.name, type: r.type, parent, removed: false, visible: r.visible !== false, rest: r };
    for (const k of Object.keys(r)) if (!REST_ONLY.has(k)) n[k] = r[k];
    const [w, h] = r.size ? [r.size.x, r.size.y] : r.absoluteBoundingBox ? [r.absoluteBoundingBox.width, r.absoluteBoundingBox.height] : [0, 0];
    n.width = w; n.height = h;
    if (r.relativeTransform) { n.x = r.relativeTransform[0][2]; n.y = r.relativeTransform[1][2]; n.rotation = r.rotation === undefined ? Math.atan2(-r.relativeTransform[1][0], r.relativeTransform[0][0]) * 180 / Math.PI : r.rotation * 180 / Math.PI; }
    else { n.x = 0; n.y = 0; n.rotation = 0; }
    { const own = r.type === 'COMPONENT_SET' ? componentSets[r.id] : r.type === 'COMPONENT' ? components[r.id] : null; if (own && own.key) n.key = own.key; }
    n.opacity = r.opacity === undefined ? 1 : r.opacity;
    n.boundVariables = boundOf(r.boundVariables);
    if (r.styles && r.styles.fill) n.fillStyleId = r.styles.fill;
    if (r.styles && r.styles.effect) n.effectStyleId = r.styles.effect;
    if (r.styles && r.styles.stroke) n.strokeStyleId = r.styles.stroke;
    if (r.explicitVariableModes && Object.keys(r.explicitVariableModes).length) say(`a layer set to another mode of a collection (${r.name})`);
    if (r.annotations && r.annotations.length) say(`Dev Mode annotations (${r.name})`);
    if ('fills' in r || SHAPES.has(r.type) || r.type === 'TEXT' || FRAMES.has(r.type)) { n.fills = paintsOf(r.fills, r.name); n.strokes = paintsOf(r.strokes, r.name); n.effects = (r.effects || []).map((e) => ({ visible: true, ...e })); }
    if (FRAMES.has(r.type) || r.type === 'TEXT' || SHAPES.has(r.type)) {
      n.layoutSizingHorizontal = r.layoutSizingHorizontal || 'FIXED'; n.layoutSizingVertical = r.layoutSizingVertical || 'FIXED';
      n.layoutPositioning = r.layoutPositioning || 'AUTO'; n.isMask = !!r.isMask; n.blendMode = r.blendMode || 'PASS_THROUGH';
      n.constraints = r.constraints ? { horizontal: PIN[r.constraints.horizontal] || r.constraints.horizontal, vertical: PIN[r.constraints.vertical] || r.constraints.vertical } : { horizontal: 'MIN', vertical: 'MIN' };
    }
    if (FRAMES.has(r.type)) {
      n.layoutMode = r.layoutMode || 'NONE'; n.layoutWrap = r.layoutWrap || 'NO_WRAP'; n.itemReverseZIndex = !!r.itemReverseZIndex;
      for (const k of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing']) n[k] = r[k] || 0;
      n.primaryAxisAlignItems = r.primaryAxisAlignItems || 'MIN'; n.counterAxisAlignItems = r.counterAxisAlignItems || 'MIN';
      n.clipsContent = !!r.clipsContent; n.strokesIncludedInLayout = !!r.strokesIncludedInLayout;
      n.minWidth = r.minWidth ?? null; n.maxWidth = r.maxWidth ?? null; n.minHeight = r.minHeight ?? null; n.maxHeight = r.maxHeight ?? null;
    }
    if (BOXES.has(r.type)) {
      const sw = r.individualStrokeWeights;
      n.strokeTopWeight = sw ? sw.top : r.strokeWeight || 0; n.strokeRightWeight = sw ? sw.right : r.strokeWeight || 0; n.strokeBottomWeight = sw ? sw.bottom : r.strokeWeight || 0; n.strokeLeftWeight = sw ? sw.left : r.strokeWeight || 0;
      n.strokeWeight = sw ? MIXED : r.strokeWeight || 0;
      const cr = r.rectangleCornerRadii;
      if (cr) { n.cornerRadius = cr.every((x) => x === cr[0]) ? cr[0] : MIXED; [n.topLeftRadius, n.topRightRadius, n.bottomRightRadius, n.bottomLeftRadius] = cr; }
      else { n.cornerRadius = r.cornerRadius || 0; n.topLeftRadius = n.topRightRadius = n.bottomRightRadius = n.bottomLeftRadius = n.cornerRadius; }
      n.cornerSmoothing = r.cornerSmoothing || 0;
    }
    if (r.strokeDashes) n.dashPattern = r.strokeDashes;
    if (r.type === 'VECTOR') {
      n.vectorPaths = (r.fillGeometry || []).map((g) => ({ windingRule: g.windingRule, data: pathOf(g.path, r.name) }));
      if (!n.vectorPaths.length && (r.strokeGeometry || []).length) say(`an open vector's own path (${r.name}): REST gives its outline only`);
    }
    if (r.type === 'TEXT') {
      const s = r.style || {};
      n.fontSize = s.fontSize; n.fontName = { family: s.fontFamily, style: s.fontStyle };
      n.textAlignHorizontal = s.textAlignHorizontal; n.textAlignVertical = s.textAlignVertical; n.textAutoResize = s.textAutoResize || 'NONE';
      n.textCase = s.textCase || 'ORIGINAL'; n.textDecoration = s.textDecoration || 'NONE'; n.textTruncation = s.textTruncation || 'DISABLED'; n.maxLines = s.maxLines;
      n.paragraphSpacing = s.paragraphSpacing || 0; n.listSpacing = s.listSpacing || 0;
      n.lineHeight = s.lineHeightUnit === 'INTRINSIC_%' ? { unit: 'AUTO' } : s.lineHeightUnit === 'PIXELS' ? { unit: 'PIXELS', value: s.lineHeightPx } : { unit: 'PERCENT', value: s.lineHeightPercentFontSize };
      // REST gives a spacing in pixels alone, never the unit it was set in: a layer on a text style that holds the spacing
      // the style authored takes the style's own (unit and value), one set apart from its style is not known
      n.letterSpacing = { unit: 'PIXELS', value: s.letterSpacing || 0 };
      if (s.letterSpacing) {
        const st = (tokens.textStyles || []).find((x) => x.name === (styles[r.styles && r.styles.text] || {}).name), a = st && st.authored && st.authored.letterSpacing;
        const px = a && (a.unit === 'PERCENT' ? a.value * s.fontSize / 100 : a.value);
        if (a && Math.abs(px - s.letterSpacing) < 0.005) n.letterSpacing = { unit: a.unit, value: a.value };
        else say(`a letter spacing (${r.name}): REST gives it in pixels, the plugin in the unit it was set in, and the layer's text style does not say it`);
      }
      n.textStyleId = (r.styles && r.styles.text) || '';
      if ((r.characterStyleOverrides || []).some(Boolean)) say(`a text with several styles (${r.name})`);
    }
    if (r.type === 'COMPONENT' || r.type === 'COMPONENT_SET') n.description = ((r.type === 'COMPONENT_SET' ? componentSets : components)[r.id] || {}).description || '';
    if (r.type === 'COMPONENT' || r.type === 'COMPONENT_SET') n.componentPropertyDefinitions = Object.fromEntries(Object.entries(r.componentPropertyDefinitions || {}).map(([k, d]) => [k, d.type === 'SLOT' ? { type: d.type, description: d.description || '', slotSettings: d.slotSettings, preferredValues: d.preferredValues || [] } : d]));
    if (r.type === 'ELLIPSE' && r.arcData) n.arcData = r.arcData;
    if (r.type === 'INSTANCE') {
      n.getMainComponentAsync = async () => { const c = compView(r.componentId); if (!c) say(`an instance's component REST does not list (${r.name})`); return c; };
      n.overrides = (r.overrides || []).map((o) => ({ ...o, overriddenFields: o.overriddenFields.map((f) => (f === 'sharedPluginData' ? 'pluginData' : f)) })); n.componentProperties = Object.fromEntries(Object.entries(r.componentProperties || {}).filter(([, v]) => v.type !== 'SLOT')); n.exposedInstances = r.exposedInstances || []; n.isExposedInstance = !!r.isExposedInstance;
    }
    if (r.type === 'COMPONENT_SET') {
      // the variant Figma holds as the default is the one whose axes are all at the set's defaults
      const want = Object.entries(r.componentPropertyDefinitions || {}).filter(([, d]) => d.type === 'VARIANT').map(([k, d]) => `${k}=${d.defaultValue}`);
      Object.defineProperty(n, 'defaultVariant', { get: () => n.children.find((c) => want.every((w) => c.name.split(', ').includes(w))) || null });
    }
    n.getStyledTextSegments = () => { say(`a text with several faces (${r.name})`); return []; };
    // inside an instance a layer hidden is not handed over while the plugin skips invisible instance children
    if (r.children) {
      const kids = r.children.map((c) => view(c, n, within || r.type === 'INSTANCE'));
      Object.defineProperty(n, 'children', { enumerable: true, get: () => (figma.skipInvisibleInstanceChildren && (within || r.type === 'INSTANCE') ? kids.filter((c) => c.visible) : kids) });
    }
    n.findAll = (f) => { const out = []; const go = (x) => { for (const c of x.children || []) { if (!f || f(c)) out.push(c); go(c); } }; go(n); return out; };
    n.findOne = (f) => n.findAll(f)[0] || null;
    byId.set(r.id, n);
    return n;
  };

  const page = { id: '0:1', type: 'PAGE', name: pageName, parent: null, removed: false, loadAsync: async () => {} };
  const root = { type: 'DOCUMENT', name: pageName, children: [page], getPluginData: () => '', findAllWithCriteria: () => [] };
  page.parent = root;
  const set = view(doc, page, false);
  page.children = [set];
  page.findAll = (f) => { const out = []; const go = (x) => { for (const c of x.children || []) { if (!f || f(c)) out.push(c); go(c); } }; go(page); return out; };
  const figma = {
    root, fileKey: null, skipInvisibleInstanceChildren: false,
    loadAllPagesAsync: async () => {},
    getNodeByIdAsync: async (id) => { const x = byId.get(id) || compView(id); if (!x) say(`a node REST does not list (${id})`); return x || null; },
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
  return { figma, unmeasured };
}

/* The plugin's walk of the set `doc` (REST's node, with its maps), the shape `__headless` returns for it: the component
   (`comp`), or `{ unmeasured: [...] }` where REST cannot give all of it. A set with a boolean property is refused at once: its
   flipped trees are an instance Figma lays out again. */
export async function walkRest({ doc, components, componentSets, styles, pageName, tokens, shared = [], lookup = null }) {
  const defs = doc.componentPropertyDefinitions || {};
  if (Object.values(defs).some((d) => d.type === 'BOOLEAN')) return { unmeasured: [`a boolean property (${Object.keys(defs).filter((k) => defs[k].type === 'BOOLEAN').join(', ')}): its flipped trees are an instance Figma lays out again, which REST cannot do`] };
  // the components an instance swap names that REST left out (another file's, an icon not placed): asked once, by id, of
  // the file that holds them (`lookup(ids)` → { components, componentSets })
  const swaps = new Set();
  (function scan(r) { for (const v of Object.values(r.componentProperties || {})) if (v.type === 'INSTANCE_SWAP' && typeof v.value === 'string' && !components[v.value]) swaps.add(v.value); (r.children || []).forEach(scan); })(doc);
  if (swaps.size && lookup) { const got = await lookup([...swaps]).catch(() => null); if (got) { components = { ...components, ...got.components }; componentSets = { ...componentSets, ...got.componentSets }; } }
  const { figma, unmeasured } = restFigma({ doc, components, componentSets, styles, pageName, tokens });
  const code = fs.readFileSync(PLUGIN, 'utf8');
  const run = new (Object.getPrototypeOf(async () => {}).constructor)('figma', 'SCOPE', 'SHARED', `${code}\nreturn __headless();`);
  let out;
  try { out = await run(figma, [doc.id], shared); } catch (e) { return { unmeasured: [...unmeasured, `the walk stopped: ${(process.env.DEBUG ? String(e && e.stack) : String(e && e.message || e)).split('\n').slice(0, process.env.DEBUG ? 4 : 1).join(' / ')}`] }; }
  if (unmeasured.length) return { unmeasured };
  const comp = (out.components || []).find((x) => x.id === doc.id);
  if (!comp) return { unmeasured: [`the walk found no component ${doc.id}`] };
  if (out.unanswered) return { unmeasured: [`${out.unanswered} lookup(s) unanswered`] };
  return { comp };
}
void require;
