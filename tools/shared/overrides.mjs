/*
 * What a screen may set inside a library instance it places: a fact about Figma's components, one owner for the
 * screens audit (figma-screens-audit, its walk in figma-components-audit's probes: Figma's override fields, read
 * live) and the screens draw (tools/component-contract/to-figma.mjs screenContract: the contract's fields). Plain
 * JavaScript with no imports, so Audit lite's and the screens session's scripts carry it in as they carry other
 * shared code (`export ` stripped, wrapped in a scope: inlined()), and the contract editor's page imports it as is.
 */

/* Whether a component's name hides it from publishing: a part of it (`/`-separated) starting `.` or `_`. Figma's help
   page "Hide styles, components, and variables when publishing" (help.figma.com/hc/en-us/articles/360039238193)
   documents a leading `.` for a component; `_`, and a hidden folder (`.Building Blocks/…`), are what libraries are
   observed to publish without. The one rule for the drawing (placed from its own page, never imported), its draw order
   (drawn before what places it), the panel's pick and the compare's stand-ins; and for a screen, an instance of one is
   the file's own (a template), never a library instance whose layers a screen may not change. Read by a component's or
   set's name, never a variant's (`Size=_x` is a variant's value, not a hidden name). Inlined into the plugin code. */
export const hiddenFromPublishing = (name) => String(name || '').split('/').some((x) => /^\s*[._]/.test(x));

/* Override fields that set nothing anyone sees on the screen: a plugin's data, a lock, export settings, prototype links
   and flows, notes, layout grids and guides, the layers panel's state. Never a hand change of how a placed component
   looks; the Figma oracle ignores them too (oracle-figma.mjs OVERRIDE_IGNORED). */
export const NOT_LOOKS = ['pluginData', 'sharedPluginData', 'locked', 'lockMode', 'exportSettings', 'preserveRatio',
  'reactions', 'transitionNodeID', 'transitionDuration', 'transitionEasing', 'flowStartingPoints', 'prototypeStartNode',
  'animations', 'annotations', 'hyperlink', 'autoRename', 'expanded', 'textDecorationSkipInk', 'layoutGrids', 'gridStyleId', 'guides'];

/* The fields a write can snapshot and set back faithfully on a layer (figma-screens-repair, the one list): a listed
   field outside it leaves that screen to a step by hand. Beside them, each layer's number bindings (BOUND + field)
   and every instance's props and swap. */
export const FAITHFUL = ['fills', 'strokes', 'effects', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'textStyleId', 'characters', 'fontName', 'fontSize', 'letterSpacing', 'lineHeight', 'textCase', 'textDecoration',
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing',
  'cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'strokeWeight', 'strokeTopWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'strokeRightWeight', 'strokeAlign',
  'visible', 'opacity', 'blendMode', 'name', 'clipsContent', 'layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'layoutAlign', 'layoutGrow',
  'layoutPositioning', 'constraints', 'x', 'y', 'rotation', 'autoRename',
  // (every other override field Figma's typings, 1.142.0, declare writable on the nodes that carry it, set as a plain
  // value: auto layout, text layout, strokes and masks, a star's and an arc's shape, the full transform. Not on a text
  // path, where handleMirroring is read-only and text fields need fonts the walk does not load: a refusal there restores
  // and stops. Left by hand: openTypeFeatures, read-only on a text; vectorNetwork, set only through its async setter;
  // constrainProportions, in no typing)
  'layoutMode', 'layoutWrap', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'counterAxisAlignContent', 'itemReverseZIndex', 'relativeTransform',
  'strokeCap', 'strokeJoin', 'strokeMiterLimit', 'dashPattern', 'cornerSmoothing', 'isMask', 'maskType', 'arcData', 'pointCount', 'innerRadius', 'handleMirroring', 'booleanOperation', 'overflowDirection',
  'leadingTrim', 'paragraphIndent', 'paragraphSpacing', 'listSpacing', 'hangingPunctuation', 'hangingList', 'textAlignHorizontal', 'textAlignVertical', 'textAutoResize', 'textTruncation', 'maxLines', 'textWrapStyle',
  // (fields that set nothing seen, put back all the same: never cleared silently)
  'pluginData', 'exportSettings', 'layoutGrids', 'gridStyleId', 'locked', 'annotations', 'reactions', 'guides', 'expanded', 'preserveRatio', 'textDecorationSkipInk'];
/* A number field's variable binding (`boundVariables.<field>`, as BOUND names it), set back with setBoundVariable, never
   as a raw number; paints carry their own bindings. */
export const BOUND = 'boundVariables.';
export const PAINT_BINDINGS = ['fills', 'strokes', 'effects', 'layoutGrids'];
/* A text's style ranges, read with getStyledTextSegments and set back range by range with Figma's setRange* setters
   (the field with its first letter capitalised): a text styled in parts (a bold word) is put back whole, never
   flattened. Derived or read-only segment fields (fontWeight, fontStyle, openTypeFeatures, textStyleOverrides) are left
   out; textStyleId, fillStyleId and boundVariables have their own setters. Every field a range can hold, so nothing a
   range carries is lost silently. */
export const TEXT_RANGES = ['textStyleId', 'fontName', 'fontSize', 'textCase', 'textDecoration', 'textDecorationStyle', 'textDecorationOffset',
  'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk', 'lineHeight', 'letterSpacing', 'fills', 'fillStyleId', 'listOptions',
  'listSpacing', 'indentation', 'paragraphIndent', 'paragraphSpacing', 'textWrapStyle', 'hyperlink', 'boundVariables'];
/* The fields setBoundVariable takes: VariableBindableNodeField on any node, and VariableBindableTextField on a text
   node only. The typings (1.142.0) accept both on any node; Figma refused a text field on an instance live, 2026-12-13
   ("invalid variable field for non-text node: 'fontSize'"). */
export const NODE_BINDABLE = ['height', 'width', 'characters', 'itemSpacing', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'visible', 'cornerRadius', 'topLeftRadius', 'topRightRadius',
  'bottomLeftRadius', 'bottomRightRadius', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'counterAxisSpacing', 'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'opacity', 'gridRowGap', 'gridColumnGap'];
export const TEXT_BINDABLE = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent'];
export const bindableOn = (node, key) => NODE_BINDABLE.includes(key) || (node && node.type === 'TEXT' && TEXT_BINDABLE.includes(key));
/* The text fields set back after their fonts are loaded. */
export const TEXT_FIELDS = ['characters', 'fontName', 'fontSize', 'letterSpacing', 'lineHeight', 'textCase', 'textDecoration', 'textStyleId',
  'leadingTrim', 'paragraphIndent', 'paragraphSpacing', 'listSpacing', 'hangingPunctuation', 'hangingList', 'textAlignHorizontal', 'textAlignVertical', 'textAutoResize', 'textTruncation', 'maxLines', 'textWrapStyle'];
/* A field a variable can bind on the layer itself: its binding is snapshotted beside it, listed or not. */
export const BINDABLE = ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing',
  'cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'strokeWeight', 'strokeTopWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'strokeRightWeight',
  'opacity', 'visible', 'characters', 'fontSize', 'fontFamily', 'fontWeight', 'letterSpacing', 'lineHeight', 'paragraphSpacing', 'paragraphIndent'];
/* A size set back by resize turns its sizing to fixed: these are snapshotted beside a size and put back after it. */
export const SIZING = ['layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode'];

/* The instance a screen placed that owns a layer: walking up from the layer to the screen, the outermost library
   instance, stopping at a slot (a slot's content is the screen's, and an instance in it is placed itself). A template
   (an instance whose component is hidden from publishing, `isTemplate`) is the file's own, never one, so a library
   instance inside it is placed itself. `up(x)` is a node's parent below the screen, null at the screen. → the
   instance, or null. One rule for the judge, the walk, the repair and the rebuild. */
/* Whether an instance's component (`m`, its main) is a template: its set's name, else its own, hidden from publishing. */
export const isTemplateMain = (m) => !!m && hiddenFromPublishing(m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent.name : m.name);
export function ownerOf(layer, up, isTemplate) {
  let owner = null;
  for (let x = layer; x; x = up(x)) {
    if (x !== layer && x.type === 'SLOT') return owner;
    if (x.type === 'INSTANCE' && !isTemplate(x)) owner = x;
  }
  return owner;
}

/* The class of a field an instance lists on a layer, one for the audit's rows and the repair's write: `props` (set
   back with the props), `ignored` (sets nothing seen), `own` (the screen's to set: kept, never a row), or `judged`
   (Figma's reset decides: a real one is reverted and reported, a stale one cleared). `atRoot`: the layer is the placed
   instance itself; `refs` its componentPropertyReferences. A binding (BOUND + field) takes its field's class. A judged
   field that is the screen's picture (screenContent) is kept too, as content. */
export function classOf(field, atRoot, refs) {
  const f = field.startsWith(BOUND) ? field.slice(BOUND.length) : field;
  if (f === 'componentProperties') return 'props';
  if (NOT_LOOKS.includes(f)) return 'ignored';
  return screenSets(f, atRoot, refs) ? 'own' : 'judged';
}

/* Every font the texts under a node use (the node itself where it is a text), each once: loaded before any
   setProperties or appendChild, which Figma refuses over an unloaded font. `mixed` is figma.mixed. */
export function fontsUnder(n, mixed) {
  const texts = n.type === 'TEXT' ? [n] : n.findAllWithCriteria ? n.findAllWithCriteria({ types: ['TEXT'] }) : n.findAll ? n.findAll((x) => x.type === 'TEXT') : [];
  const out = new Map();
  for (const t of texts) {
    const mixedFont = t.fontName === mixed || typeof t.fontName === 'symbol';
    const names = mixedFont ? (t.characters && t.getRangeAllFontNames ? t.getRangeAllFontNames(0, t.characters.length) : []) : [t.fontName];
    for (const f of names) if (f && typeof f === 'object') out.set(f.family + '\u0000' + f.style, f);
  }
  return [...out.values()];
}


/* One rounding for every comparison of a value (the screens audit's judge, the repair's read back, a row's value):
   numbers to the thousandth, whatever else as it is; a copy, safe to keep. */
export function rounded(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)));
}

/* Figma's reset of an instance's own direct overrides: removeOverrides(), or resetOverrides() before it (deprecated in
   plugin typings 1.142.0). The one call for it, toolkit-wide (inlined where a plugin's code is a string). */
export const resetOverridesOf = (n) => (typeof n.removeOverrides === 'function' ? n.removeOverrides() : n.resetOverrides());

/* The same change on copied screens counted once (the user, 2026-12-12): entries { component: { key, name }, layer,
   field, from, to, screen? } grouped by component key, layer, field and from → to, each with how many instances and
   screens hold it, most first. The audit's distinct changes and the repair's kept and cleared ones are counted here. */
export function distinctCount(entries) {
  const m = new Map();
  for (const e of entries || []) {
    if (!e || !e.component) continue;
    const k = [e.component.key, e.layer, e.field, e.from, e.to].join('\u0000');
    if (!m.has(k)) m.set(k, { component: e.component.name, key: e.component.key, layer: e.layer, field: e.field, from: e.from, to: e.to, instances: 0, screens: new Set() });
    const g = m.get(k); g.instances++; if (e.screen) g.screens.add(e.screen);
  }
  return [...m.values()].map((g) => ({ ...g, screens: g.screens.size })).sort((a, b) => b.instances - a.instances || (a.component < b.component ? -1 : 1));
}

/* Distinct changes counted in parts (one screen a call) merged into what one count over all would give: groups of the
   same component key, layer, field, from and to summed, instances and screens (a screen is in one part only). */
export function mergeDistinct(lists) {
  const m = new Map();
  for (const g of [].concat(...(lists || []))) {
    if (!g) continue;
    const k = [g.key, g.layer, g.field, g.from, g.to].join('\u0000');
    if (!m.has(k)) m.set(k, { ...g, instances: 0, screens: 0 });
    const t = m.get(k); t.instances += g.instances; t.screens += g.screens;
  }
  return [...m.values()].sort((a, b) => b.instances - a.instances || (a.component < b.component ? -1 : 1));
}

/* A prop type, by the field its reference names on a layer (componentPropertyReferences). */
export const PROP_FIELD = { BOOLEAN: 'visible', TEXT: 'characters', INSTANCE_SWAP: 'mainComponent' };

/* Each row names the contract's fields (the draw) and Figma's override fields (an instance's `overrides`) for one
   thing. On the instance itself (`root`) or a layer inside it (`inner`): 'own' is the screen's to set; 'hand' never
   is; a prop type is the screen's only where the layer's reference names that field. `byHost`: the prop sets it
   through the instance above (the draw writes it with that instance's props, never on the layer). `byRef`: the draw
   carries it on the layer and writes it only where the drawn layer's own reference names a prop, else lists it as a
   hand override, never drawn (words on a text no text prop drives: the user's ruling, 2026-12-12). A field no row
   names, and no NOT_LOOKS entry, is 'hand' on both sides; `boundVariables` is judged per number field (BOUND), a
   paint's binding with its paint. */
export const SCREEN_SETS = [
  // the tree itself, never an override
  { contract: ['kind', 'parent', 'order', 'exposed'], figma: [], root: 'own', inner: 'own' },
  // props: the placed instance's, and a nested instance's
  { contract: ['with', 'withKeys'], figma: ['componentProperties'], root: 'own', inner: 'own' },
  { contract: ['name'], figma: ['name'], root: 'own', inner: 'own' },
  { contract: ['modes'], figma: ['explicitVariableModes'], root: 'own', inner: 'own' },
  { contract: ['component'], figma: ['mainComponent'], root: 'own', inner: 'INSTANCE_SWAP', byHost: true },
  { contract: ['visible'], figma: ['visible'], root: 'own', inner: 'BOOLEAN' },
  { contract: ['content'], figma: ['characters'], root: 'hand', inner: 'TEXT', byRef: true },
  // where the instance sits and its size: the screen's, on the instance itself only
  { contract: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'], figma: ['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'layoutSizingHorizontal', 'layoutSizingVertical', 'layoutGrow', 'layoutAlign', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'constrainProportions'], root: 'own', inner: 'hand' },
  { contract: ['absolute', 'position', 'constraints', 'rotation', 'flip'], figma: ['x', 'y', 'layoutPositioning', 'constraints', 'rotation', 'relativeTransform'], root: 'own', inner: 'hand' },
];

/* Whether a screen may set Figma's override `field` on a layer of a placed library instance (`atRoot`: the instance
   itself), `refs` that layer's componentPropertyReferences. */
export function screenSets(field, atRoot, refs) {
  if (NOT_LOOKS.includes(field)) return true;
  const row = SCREEN_SETS.find((r) => r.figma.includes(field));
  const v = row ? (atRoot ? row.root : row.inner) : 'hand';
  if (v === 'own' || v === 'hand') return v === 'own';
  return !!(refs && refs[PROP_FIELD[v]]);
}

/* A field's value as a row shows it (shortValue): rounded (rounded()); a text, fill, stroke or effect style by
   `ref('style', id)` and a variable a value binds by `ref('variable', id)`, each as the caller names it. Mixed
   (figma.mixed), absent, or a style or variable the caller cannot name, is unknown: undefined. Overrides themselves
   are judged by Figma's own reset (figma-screens-audit judgeScreen), never here. */
export function valueOf(field, v, ref) {
  if (v === undefined || typeof v === 'symbol' || typeof v === 'function') return undefined;
  // (a variable or style the caller cannot name by key is unknown: never matched by its name, never equal by default)
  let unknown = false;
  const named = (kind, id) => { const k = ref(kind, id); if (k === undefined || k === null || k === '') unknown = true; return k; };
  if (/StyleId$/.test(field)) { if (typeof v !== 'string') return undefined; const out = v ? { style: named('style', v) } : ''; return unknown ? undefined : out; }
  const norm = (x) => {
    if (typeof x === 'number') return rounded(x);
    if (Array.isArray(x)) return x.map(norm);
    if (!x || typeof x !== 'object') return x;
    if (x.type === 'VARIABLE_ALIAS' && typeof x.id === 'string') return { variable: named('variable', x.id) };
    const out = {};
    for (const k of Object.keys(x).sort()) out[k] = norm(x[k]);
    return out;
  };
  const out = norm(v);
  return unknown ? undefined : out;
}
// A binding whose every key that moved is one the screen may set on this node (its own size, say: met live 2026-12-14,
// a card sized by its grid, its width's variable unbound) is the screen's own, never a change. One rule for the
// audit's rows and the repair's plan. → true when it is the screen's own.
export function bindingOwn(now, truth, placed, refs) {
  const a = now || {}, b = truth || {}, moved = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return moved.length > 0 && moved.every((k) => classOf(k, placed, refs) === 'own');
}
/* Whether a placed layer's fills hold a picture its main's do not (none there, or another image): the screen's content,
   a photo or an avatar, never a change to revert. A fill style beside such a picture is part of it: `fills`, the
   layer's [screen's, component's] fills, decides it. */
export function screenContent(field, placed, main, fills) {
  if (field === 'fillStyleId') return !!fills && screenContent('fills', fills[0], fills[1]);
  if (field !== 'fills' || !Array.isArray(placed)) return false;
  const pics = (ps) => (Array.isArray(ps) ? ps.filter((p) => p && p.type === 'IMAGE' && p.visible !== false).map((p) => p.imageHash || '') : []);
  const mine = pics(placed), theirs = pics(main);
  return mine.length > 0 && mine.some((h) => !theirs.includes(h));
}

/* The variable and style ids a field's value names, for a caller to look up before it compares. */
export function idsIn(field, v) {
  const out = [];
  if (/StyleId$/.test(field)) { if (typeof v === 'string' && v) out.push({ kind: 'style', id: v }); return out; }
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.type === 'VARIABLE_ALIAS' && typeof x.id === 'string') out.push({ kind: 'variable', id: x.id }); else Object.values(x).forEach(walk); } };
  walk(v);
  return out;
}
/* A field's value in a few words, for a row that names the main's value and the screen's: a paint list by its first
   shown paint (its variable's name, else its hex and any opacity under 1), a style or variable by `ref`, a number as
   is, anything else its JSON cut to 40 characters. */
export function shortValue(field, v, ref) {
  const x = valueOf(field, v, ref);
  if (x === undefined) return '?';
  const hex = (c) => '#' + ['r', 'g', 'b'].map((k) => Math.round((c[k] || 0) * 255).toString(16).padStart(2, '0')).join('');
  if (Array.isArray(x) && (field === 'fills' || field === 'strokes')) {
    const p = x.find((q) => q && q.visible !== false);
    if (!p) return 'none';
    const solid = p.type === 'SOLID' && p.color ? hex(p.color) + (p.opacity !== undefined && p.opacity < 1 ? ' at ' + p.opacity : '') : '';
    if (p.boundVariables && p.boundVariables.color) return p.boundVariables.color.variable + (solid ? ' ' + solid : '');
    if (solid) return solid;
    return String(p.type || '?').toLowerCase();
  }
  if (x && typeof x === 'object' && 'style' in x) return String(x.style);
  if (typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean') return String(x);
  const j = JSON.stringify(x);
  return j.length > 40 ? j.slice(0, 39) + '…' : j;
}

/* This module as a script a plugin or a session carries (`src` its text): its exports stripped, in a scope of its own,
   bound to `name`. */
export function inlined(src, name) {
  const names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  return `const ${name} = (() => {\n${src.replace(/^export /gm, '')}\nreturn { ${names.join(', ')} };\n})();`;
}
