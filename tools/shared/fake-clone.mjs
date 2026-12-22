// tools/shared/fake-clone.mjs: a stand-in Figma for the screens walk's judge and the repair's reset (tests only): nodes linked to their parents,
// with findAll, findOne, clone, remove; an instance's removeOverrides puts each field its list names back to the layer's
// `base` (its main's value), its props back to `defaults` and its component to `baseComp`, as Figma's does for that
// instance's own list; a page made by createPage joins the root, so a sweep sees it.
import * as OV from './overrides.mjs';
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

// the types findAllWithCriteria takes, as Figma's own refusal lists them (read live 2026-12-22): TEXT_PATH and
// TRANSFORM_GROUP are layer types it refuses
export const CRITERIA_TYPES = 'DOCUMENT PAGE SLICE FRAME GROUP COMPONENT COMPONENT_SET INSTANCE BOOLEAN_OPERATION VECTOR RECTANGLE LINE ELLIPSE POLYGON STAR TEXT STICKY SHAPE_WITH_TEXT CONNECTOR CODE_BLOCK WIDGET STAMP LINK_UNFURL EMBED HIGHLIGHT SECTION MEDIA SECTION_OVERLAY WASHI_TAPE TABLE TABLE_CELL VARIABLE VARIABLE_SET SLIDE SLOT SPEC_BLOCK'.split(' ');

export const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });

export function tree(n, parent = null) {
  n.parent = parent;
  // (notes as Figma takes them: one of label or labelMarkdown, never both, though it reads both back, met live)
  if ('annotations' in n && !Object.getOwnPropertyDescriptor(n, 'annotations').set) { let a = n.annotations; Object.defineProperty(n, 'annotations', { configurable: true, enumerable: true, get() { return a; }, set(v) { if ((v || []).some((x) => x.label !== undefined && x.labelMarkdown !== undefined)) throw new Error('in set_annotations: Property "annotations" failed validation: Only one of label or labelMarkdown should be given.'); a = (v || []).map((x) => ({ label: x.labelMarkdown || x.label, ...x })); } }); }
  for (const c of n.children || []) tree(c, n);
  const all = (x) => (x.children || []).flatMap((c) => [c, ...all(c)]);
  // (each layer reads the timeline of the frame at the top of its page or section, by that frame's id, met live 2026-12-22)
  if (!('timelines' in n) && !['DOCUMENT', 'PAGE'].includes(n.type)) Object.defineProperty(n, 'timelines', { configurable: true, enumerable: false, get() { let t = this; while (t.parent && !['PAGE', 'SECTION', 'DOCUMENT'].includes(t.parent.type)) t = t.parent; return [{ id: t.id, duration: 2 }]; }, set(v) { Object.defineProperty(this, 'timelines', { configurable: true, enumerable: true, writable: true, value: v }); } });
  // (mainComponent read at once, refused as Figma does where pages load on demand, met live 2026-12-22)
  if (n.type === 'INSTANCE') Object.defineProperty(n, 'mainComponent', { configurable: true, enumerable: false, get() { throw new Error('in get_mainComponent: Cannot call with documentAccess: dynamic-page. Use node.getMainComponentAsync instead.'); } });
  // (an instance's override list read back frozen, as Figma's is: "object is not extensible" on a push, met live)
  if (n.type === 'INSTANCE') { let ov = n.overrides; delete n.overrides; Object.defineProperty(n, 'overrides', { configurable: true, enumerable: true, get() { return ov === undefined ? undefined : Object.freeze([...ov]); }, set(v) { ov = v; } }); }
  n.findAll = function (pred = () => true) { return all(this).filter(pred); };
  n.findAllWithCriteria = function ({ types }) { const no = types.find((t) => !CRITERIA_TYPES.includes(t)); if (no) throw new Error(`in findAllWithCriteria: Property "criteria" failed validation: Invalid option: ${no}`); return all(this).filter((x) => types.includes(x.type)); };
  n.findOne = function (pred) { return all(this).find(pred) || null; };
  n.getPluginData = function (k) { return (this.pluginData || {})[k] || ''; };
  n.setPluginData = function (k, v) { const d = { ...(this.pluginData || {}) }; if (v) d[k] = v; else delete d[k]; this.pluginData = d; };
  n.getPluginDataKeys = function () { return Object.keys(this.pluginData || {}); };
  // (a layer's dev resources, its layers' too when asked; a page's measurements)
  n.getDevResourcesAsync = async function (o) { return [this, ...(o && o.includeChildren ? this.findAll() : [])].flatMap((x) => x.devResources || []); };
  n.getMeasurements = function () { return this.measurements || []; };
  // (a field bound to a variable, or unbound with null, as Figma's setBoundVariable does)
  n.setBoundVariable = function (k, v) { if (!OV.bindableOn(this, k)) throw new Error(`in setBoundVariable: invalid variable field for ${this.type === 'TEXT' ? 'text' : 'non-text'} node: '${k}'`); const b = { ...(this.boundVariables || {}) }; if (v) b[k] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete b[k]; this.boundVariables = b; };
  n.setExplicitVariableModeForCollection = function (c, m) { this.explicitVariableModes = { ...(this.explicitVariableModes || {}), [c.id]: m }; };
  n.clearExplicitVariableModeForCollection = function (c) { const o = { ...(this.explicitVariableModes || {}) }; delete o[c.id]; this.explicitVariableModes = o; };
  n.remove = function () { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); };
  if (!n.appendChild) n.appendChild = function (c) { if (c.parent && c.parent.children) c.parent.children = c.parent.children.filter((x) => x !== c); c.parent = this; this.children = [...(this.children || []), c]; };
  // (as Figma's: at an index of its children, counted before the move; refused where the parent is inside an instance)
  if (!n.insertChild) n.insertChild = function (k, c) { for (let x = this; x; x = x.parent) if (x.type === 'INSTANCE') throw new Error('in insertChild: Cannot move node. New parent is an instance or is inside of an instance'); if (k > this.children.length) throw new Error('in insertChild: Index out of bounds'); const next = this.children[k]; if (c.parent && c.parent.children) c.parent.children = c.parent.children.filter((x) => x !== c); const at = next && next !== c ? this.children.indexOf(next) : k; c.parent = this; this.children = [...this.children.slice(0, at), c, ...this.children.slice(at)]; };
  n.clone = function () {
    const ids = new Map();
    const dup = (x) => { const y = { ...x, id: 'k' + x.id, children: (x.children || []).map(dup) }; ids.set(x.id, y.id); for (const k of ['base', 'defaults', 'componentProperties', 'fills', 'strokes', 'ranges', 'baseProps']) if (k in x) y[k] = copy(x[k]); delete y.resets; delete y._held; delete y.setCalls; return y; };
    const c = dup(this);
    const relist = (y) => { if (y.alsoReset) y.alsoReset = y.alsoReset.map(([id, f]) => [ids.get(id) || id, f]); if (y.dropsOnReset) y.dropsOnReset = y.dropsOnReset.map((id) => ids.get(id) || id); if (y.removesOnReset) y.removesOnReset = y.removesOnReset.map((id) => ids.get(id) || id); if (y.replacesOnReset) y.replacesOnReset = y.replacesOnReset.map(([id, make]) => [ids.get(id) || id, make]); if (y.refillsOnReset) y.refillsOnReset = y.refillsOnReset.map(([id, make]) => [ids.get(id) || id, make]); if (y.overrides) y.overrides = y.overrides.map((o) => ({ id: ids.get(o.id) || o.id, overriddenFields: [...o.overriddenFields] })); (y.children || []).forEach(relist); };
    relist(c);
    // (a test's hook sees the clone wired as a node, so a method it wraps is kept)
    const t = tree(c, null);
    if (this.cloneHook) this.cloneHook(t);
    return t;
  };
  if (n.type === 'TEXT') {
    // (a text's style ranges, `ranges` [{ start, end, …fields }]; one range over the words when none is given. Setting
    // the words, as Figma does, leaves one range styled as the first; setRange<Field> / getRange<Field> take a range's
    // bounds as Figma's do)
    const rangesOf = (t) => t.ranges || [{ start: 0, end: (t.characters || '').length, ...(t.fontName ? { fontName: t.fontName } : {}) }];
    let words = n.characters;
    Object.defineProperty(n, 'characters', { enumerable: true, configurable: true, get() { return words; }, set(v) { const first = rangesOf(this)[0]; words = v; this.ranges = [{ ...first, start: 0, end: v.length }]; } });
    n.getStyledTextSegments = function (fields) { return rangesOf(this).map((r) => { const o = { characters: words.slice(r.start, r.end), start: r.start, end: r.end }; for (const f of fields) if (f in r) o[f] = copy(r[f]); return o; }); };
    // (as Figma: a setter splits ranges at its bounds and sets every range inside; a getter returns the one value its
    // ranges share, else a mixed symbol)
    const split = (t, at) => { t.ranges = rangesOf(t); const k = t.ranges.findIndex((r) => r.start < at && at < r.end); if (k >= 0) { const r = t.ranges[k]; t.ranges.splice(k, 1, { ...copy(r), end: at }, { ...copy(r), start: at }); } };
    const inside = (t, s, e) => { split(t, s); split(t, e); return t.ranges.filter((r) => r.start >= s && r.end <= e); };
    const merged = (t) => { const out = []; for (const r of t.ranges) { const p = out[out.length - 1]; const { start: a, end: b, ...x } = r; if (p) { const { start: c, end: d, ...y } = p; if (JSON.stringify(x) === JSON.stringify(y)) { p.end = r.end; continue; } } out.push({ ...r }); } t.ranges = out; };
    const MIXED = Symbol('mixed');
    for (const f of ['fontName', 'fontSize', 'fills', 'textStyleId', 'fillStyleId', 'letterSpacing', 'lineHeight', 'textCase', 'textDecoration', 'hyperlink']) {
      const C = f[0].toUpperCase() + f.slice(1);
      n['getRange' + C] = function (s, e) { const vs = rangesOf(this).filter((r) => r.start < e && r.end > s).map((r) => JSON.stringify(r[f])); return new Set(vs).size === 1 ? copy(rangesOf(this).find((r) => r.start < e && r.end > s)[f]) : MIXED; };
      const set = function (s, e, v) { for (const r of inside(this, s, e)) { if (v === undefined) delete r[f]; else r[f] = copy(v); } merged(this); };
      if (f === 'textStyleId' || f === 'fillStyleId') n['setRange' + C + 'Async'] = async function (s, e, v) { set.call(this, s, e, v); };
      else n['setRange' + C] = set;
    }
    // (Figma's getter is per field, getRangeBoundVariable, singular: there is no getRangeBoundVariables)
    n.getRangeBoundVariable = function (s, e, k) { const vs = rangesOf(this).filter((r) => r.start < e && r.end > s).map((r) => JSON.stringify(((r.boundVariables || {})[k]) || null)); return new Set(vs).size === 1 ? JSON.parse(vs[0]) : MIXED; };
    n.setRangeBoundVariable = function (s, e, k, v) { for (const r of inside(this, s, e)) { r.boundVariables = { ...(r.boundVariables || {}) }; if (v) r.boundVariables[k] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete r.boundVariables[k]; } merged(this);
      // (as Figma: the text's own list names a field any of its ranges binds)
      const b = { ...(this.boundVariables || {}) }; if (v) b[k] = [{ type: 'VARIABLE_ALIAS', id: v.id }]; else if (!this.ranges.some((r) => (r.boundVariables || {})[k])) delete b[k]; if (v || this.boundVariables) this.boundVariables = b; };
  }
  if (n.type === 'INSTANCE') {
    n.getMainComponentAsync = async function () { return this.comp || null; };
    // (as Figma's, probed live 2026-12-13: a component that brings its own layers, `kids`, replaces the children, new
    // ids; swapped back, the same layers come back, ids and changes kept. One that names none keeps them, as before)
    n.swapComponent = function (m, byReset = false) {
      // (a test's instance may refuse a swap to one component, as Figma refuses a swap it cannot make)
      if (!byReset && this.refuseSwapTo === m.id) throw new Error('in swapComponent: refused');
      this._held = this._held || new Map();
      if (this.comp) this._held.set(this.comp.id, this.children);
      const back = this._held.get(m.id);
      this.comp = m;
      if (!back && !m.kids) return;
      this.children = back || m.kids(this.id);
      for (const c of this.children) tree(c, this);
      // (a test's component may carry a change across by layer name, or drop one of the instance's own, as a swap by
      // swapComponent might; a reset gives the component's own state, with neither)
      if (byReset) return;
      if (m.carries && this.children[0]) this.overrides = [...(this.overrides || []), { id: this.children[0].id, overriddenFields: ['fills'] }];
      if (m.carriesUp && this.children[0] && this.parent) this.parent.overrides = [...(this.parent.overrides || []), { id: this.children[0].id, overriddenFields: ['fills'] }];
      // (or on an instance beneath it, where Figma lists a nested instance's changes: its own list, never the outer's)
      if (m.carriesDown) { const inner = this.findOne((n) => n.type === 'INSTANCE'); if (inner) { const leaf = inner.children[0] || inner; inner.overrides = [...(inner.overrides || []), { id: leaf.id, overriddenFields: ['fills'] }]; } }
      for (const [f, v] of Object.entries(m.dropsOwn || {})) this[f] = copy(v);
    };
    // (props that fit only the component they were set on: on another, Figma refuses them, as it did an Avatar's on a
    // user-round icon, met live)
    n.setProperties = function (p) { if (this.propsFit && this.comp !== this.propsFit) throw new Error('in setProperties: Unable to find a variant with those property values'); if (this.refuseSet) { this.refuseSet = false; throw new Error('refused'); } const fig = globalThis.__fakeFigma; if (fig) for (const t of [this, ...this.findAll((x) => x.type === 'TEXT')]) if (t.type === 'TEXT' && t.fontName && !fig.loaded.includes(t.fontName.family + ' ' + t.fontName.style)) throw new Error('unloaded font ' + t.fontName.family); (this.setCalls = this.setCalls || []).push(Object.keys(p).join()); for (const [k, v] of Object.entries(p)) this.componentProperties[k] = { ...this.componentProperties[k], value: v }; };
    n.removeOverrides = function () {
      if (this.failReset) throw new Error('reset failed');
      (this.resets = this.resets || []).push(this.id);
      const at = new Map([this, ...this.findAll()].map((x) => [x.id, x]));
      for (const o of this.overrides || []) { const x = at.get(o.id); if (x) for (const f of o.overriddenFields) if (x.base && f in x.base) x[f] = copy(x.base[f]); }
      // (a change another list holds that this reset clears too: a template's listing of a layer inside this one)
      for (const [id, f] of this.alsoReset || []) { const x = at.get(id); if (x && x.base && f in x.base) x[f] = copy(x.base[f]); }
      // (a layer this reset drops but Figma still lists at its place: content in a slot of a component nested in this one;
      // any read of it throws, as Figma's does)
      // (or gone from its slot altogether, the slot left empty, as Figma did on another screen)
      // (or replaced at its place by the slot's own default content, a new layer, as Figma did on a third screen)
      for (const [id, make] of this.replacesOnReset || []) { const x = at.get(id); if (x && x.parent) { const k = x.parent.children.indexOf(x); x.parent.children[k] = tree(make(), x.parent); x.gone = true; } }
      // (or a slot the designer emptied refilled with the slot's own default content, a new layer: the review of
      // 0175b528..558b71e9, after Figma replaced slot content with the slot's defaults live)
      for (const [id, make] of this.refillsOnReset || []) { const s = at.get(id); if (s && !(s.children || []).length) s.children = [tree(make(), s)]; }
      for (const id of this.removesOnReset || []) { const x = at.get(id); if (x && x.parent) x.parent.children = x.parent.children.filter((c) => c !== x); }
      for (const id of this.dropsOnReset || []) { const x = at.get(id); if (x) { x.dead = true; Object.defineProperty(x, 'id', { configurable: true, get() { throw new Error(`The node with id "${id}" does not exist`); } }); Object.defineProperty(x, 'name', { configurable: true, get() { throw new Error(`in get_name: The node (instance sublayer or table cell) with id "${id}" does not exist`); }, set() { throw new Error(`in set_name: The node with id "${id}" does not exist`); } }); } }
      if (this.defaults) this.componentProperties = copy(this.defaults);
      // (a layer's name the editor gave it on a swap, unlisted, back to the component's own (`baseName`) on a reset above
      // it, as Figma's did to swapped icons on the copy, figma-fact:editor-swap-name-unlisted)
      for (const x of this.findAll((y) => y.baseName !== undefined)) x.name = x.baseName;
      for (const x of [this, ...this.findAll((y) => y.type === 'INSTANCE')]) { if (x.baseComp && x.comp !== x.baseComp) x.swapComponent(x.baseComp, true); if (x.baseProps) x.componentProperties = copy(x.baseProps); }
      this.overrides = [];
    };
  }
  return n;
}

// A component that can be placed: createInstance puts a new instance on the open page, as Figma's does, with the
// component's own layers (`kids(id)`), look (`look`) and property defaults (`props`). Setting a property writes every
// layer whose componentPropertyReferences name it; FILL is refused outside auto layout.
export function placeable(c, open) {
  let made = 0;
  c.createInstance = function () {
    const id = `n${++made}:${this.id}`, i = tree(L('INSTANCE', (this.parent || this).name, id, { ...copy(this.look), comp: this, componentProperties: copy(this.props || {}), children: this.kids ? this.kids(id) : [], overrides: [] }));
    const set = i.setProperties;
    i.setProperties = function (p) { for (const k of Object.keys(p)) if (!(k in this.componentProperties)) throw new Error('in setProperties: Could not find a component property with name: ' + k); set.call(this, p); for (const x of this.findAll()) for (const [f, k] of Object.entries(x.componentPropertyReferences || {})) if (k in p) { if (f === 'mainComponent') x.comp = { ...x.comp, ...(this.comp.swaps || {})[p[k]], id: p[k] }; else x[f] = p[k]; } };
    i.resize = function (w, h) { this.width = w; this.height = h; };
    for (const f of ['layoutSizingHorizontal', 'layoutSizingVertical']) { let v = i[f]; Object.defineProperty(i, f, { configurable: true, enumerable: true, get() { return v; }, set(to) { if (to === 'FILL' && !(this.parent && ['HORIZONTAL', 'VERTICAL'].includes(this.parent.layoutMode))) throw new Error('in set_' + f + ': FILL can only be set on children of auto-layout frames'); v = to; } }); }
    open().appendChild(i);
    return i;
  };
  return c;
}

export function figmaWith(pages, extra = {}) {
  const shared = {};
  // Figma's own rule, met live 2026-12-13: a shared plugin data namespace takes only letters, digits, _ and . (a hyphen throws).
  const nsOk = (ns, f) => { if (!/^[A-Za-z0-9_.]+$/.test(ns)) throw new Error(`in ${f}: The namespace can only consist of alphanumeric characters, _ or .`); };
  const root = { type: 'DOCUMENT', children: pages, getSharedPluginData: (ns, k) => { nsOk(ns, 'getSharedPluginData'); return shared[ns + '/' + k] || ''; }, setSharedPluginData: (ns, k, v) => { if (Buffer.byteLength(String(v || ''), 'utf8') > 100000) throw new Error('in setSharedPluginData: This pluginData entry exceeds 100 kB per entry limit.'); nsOk(ns, 'setSharedPluginData'); shared[ns + '/' + k] = v; } };
  const onRoot = (p) => { p.remove = function () { this.removed = true; root.children = root.children.filter((x) => x !== this); }; return p; };
  for (const p of pages) onRoot(tree(p, null));
  const fig = {
    root, mixed: Symbol('mixed'), skipInvisibleInstanceChildren: true, made: 0,
    loadAllPagesAsync: async () => {}, loaded: [],
    loadFontAsync: async (f) => { fig.loaded.push(f.family + ' ' + f.style); },
    createPage() {
      fig.made++;
      const p = tree({ type: 'PAGE', name: 'Page', id: 'pg' + fig.made, children: [] });
      p.appendChild = function (c) { if (c.parent && c.parent.children) c.parent.children = c.parent.children.filter((x) => x !== c); c.parent = this; this.children.push(c); };
      root.children.push(onRoot(p));
      return p;
    },
    getNodeByIdAsync: async (id) => root.children.flatMap((p) => [p, ...p.findAll()]).find((x) => !x.dead && x.id === id) || null,
    variables: { getVariableByIdAsync: async (id) => (id ? { id } : null), getVariableCollectionByIdAsync: async (id) => ({ id }) },
    getStyleByIdAsync: async () => null,
    teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => [] },
    ...extra,
  };
  globalThis.__fakeFigma = fig;
  fig.versions = []; fig.saveVersionHistoryAsync = async (title) => { fig.versions.push(title); return { id: 'v' + fig.versions.length }; };
  return fig;
}
