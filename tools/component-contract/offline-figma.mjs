#!/usr/bin/env node
/*
 * tools/component-contract/offline-figma.mjs — the Figma leg's drawing run in Node, against a stand-in for Figma, so a
 * change to the drawing (to-figma.mjs, derive.cjs, geometry.mjs) that moves what it draws is seen at land time, without
 * Figma. The leg itself needs a live redraw (about 45 minutes through a bridge), so lands never measured it: on
 * 2026-11-30 two landed changes cut it from 28 of 90 to 9 of 90 (every line drawn without its stroke, an icon's clip
 * turned off), and nothing said so.
 *
 * Per component of a library's panel: its contract derived from its stored figma.json today (so a derive change moves
 * it), drawn by pluginCode against fakeFigma, and what the drawing set on each node it made kept as a "drawn shape":
 * per node, by its path of names, its type and every property the drawing wrote (fills, strokes and weights, clip, auto
 * layout and sizing, padding and gap, size, text, bound variables, the component an instance places or was swapped to,
 * the props set on it). Written (by a run or an accept; a check reads only) to <home>/round-trip/<folder>.drawn-offline.json; the accepted copy, every component's,
 * is <home>/round-trip/drawn-offline.accepted.json. eval.mjs --projects … --offline-figma [--check | --accept] runs it.
 *
 * What it cannot see, by construction: where Figma's auto layout puts and sizes things (a width it computes is never
 * written), what a placed instance holds inside (its main is a stub with no layers, so an override on its insides is
 * not drawn here and a failure to find one is said in `missing` only), fonts (every font loads), the library file's
 * own keys (what the snapshot does not key is taken as found under a made-up key, as the live lookup mostly finds it),
 * and the drawing in the library's own file (ownFile is off). A change only those reach still needs the live redraw.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* The node properties the shape leaves out: identity, plugin bookkeeping, and positions Figma's auto layout overwrites. */
const SKIP = new Set(['id', 'parent', 'children', 'removed', 'mainComponent', 'componentPropertyDefinitions', 'variantProperties', 'componentProperties', 'defaultVariant', 'key']);

/* A paint, a variable, a font as one short value, so a shape reads and diffs plainly. */
const round = (x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x);
function plain(v, names) {
  if (v == null || typeof v !== 'object') return typeof v === 'symbol' ? 'mixed' : round(v);
  if (Array.isArray(v)) return v.map((x) => plain(x, names));
  if (v.type === 'VARIABLE_ALIAS') return `var ${names.get(v.id) || v.id}`;
  if (v.__node) return `node ${v.name}`;
  const out = {};
  for (const k of Object.keys(v).sort()) out[k] = plain(v[k], names);
  return out;
}

/* A stand-in for the plugin API, deep enough for pluginCode's RUNTIME to draw a set: every node it makes is kept, with
   each property written to it. `known`: { [key]: { name, variants?: { [variantName]: key }, defaultVariant?, props? } }
   for the components and sets a drawing imports (a key it does not know imports as a component named by the key);
   `names`: key → name for styles and variables. */
export function fakeFigma({ known = {}, names = {}, families = [] } = {}) {
  let ids = 0;
  const varNames = new Map();
  const pd = {};
  const nodes = [];
  const all = (n) => [n, ...n.children.flatMap(all)];
  const mk = (type, init = {}) => {
    const written = new Set();
    const data = {};
    const t = {
      __node: true, id: `${type[0]}:${++ids}`, type, name: type === 'TEXT' ? 'Text' : type[0] + type.slice(1).toLowerCase(), children: [], parent: null, removed: false, visible: true,
      fills: type === 'FRAME' || type === 'COMPONENT' ? [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }] : type === 'TEXT' || type === 'RECTANGLE' || type === 'ELLIPSE' || type === 'VECTOR' ? [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] : [],
      strokes: type === 'LINE' || type === 'VECTOR' ? [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }] : [], strokeWeight: 1, effects: [], opacity: 1,
      clipsContent: type === 'FRAME' || type === 'INSTANCE' || type === 'COMPONENT', layoutMode: 'NONE', width: 100, height: type === 'LINE' ? 0 : 100, x: 0, y: 0, rotation: 0,
      boundVariables: {}, componentPropertyDefinitions: {}, componentProperties: {}, variantProperties: null,
      fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12, characters: '', textStyleId: '', fillStyleId: '', effectStyleId: '', ...init,
      appendChild(c) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = proxy; this.children.push(c); },
      insertChild(i, c) { if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = proxy; this.children.splice(i, 0, c); },
      appendChildAt(c, i) { this.insertChild(i, c); },
      remove() { this.removed = true; if (this.parent) this.parent.children.splice(this.parent.children.indexOf(proxy), 1); this.parent = null; },
      resize(w, h) { proxy.width = w; proxy.height = h; }, resizeWithoutConstraints(w, h) { proxy.width = w; proxy.height = h; },
      setBoundVariable(f, v) { written.add(`bound.${f}`); this.boundVariables = { ...this.boundVariables, [f]: v ? { type: 'VARIABLE_ALIAS', id: v.id } : undefined }; },
      setExplicitVariableModeForCollection(col, mode) { written.add('modes'); data.__modes = { ...(data.__modes || {}), [typeof col === 'string' ? col : col.name || col.id]: mode }; },
      async setTextStyleIdAsync(id) { proxy.textStyleId = id; }, async setFillStyleIdAsync(id) { proxy.fillStyleId = id; }, async setEffectStyleIdAsync(id) { proxy.effectStyleId = id; },
      async setStrokeStyleIdAsync(id) { proxy.strokeStyleId = id; },
      setProperties(p) { written.add('props'); data.__props = { ...(data.__props || {}), ...plainProps(p) }; Object.assign(this.componentProperties, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { type: (this.componentProperties[k] || {}).type || 'TEXT', value: v }]))); },
      swapComponent(c) { written.add('swap'); this.mainComponent = c; data.__swap = c.name; },
      async getMainComponentAsync() { return this.mainComponent || null; },
      addComponentProperty(name, type, value) { const k = type === 'VARIANT' ? name : `${name}#${ids}:0`; this.componentPropertyDefinitions[k] = { type, defaultValue: value }; written.add('defs'); return k; },
      editComponentProperty(k, x) { const d = this.componentPropertyDefinitions[k]; if (!d) return k; const nk = x.name ? `${x.name}#${k.split('#')[1] || ''}` : k; delete this.componentPropertyDefinitions[k]; this.componentPropertyDefinitions[nk] = { ...d, ...x }; written.add('defs'); return nk; },
      deleteComponentProperty(k) { delete this.componentPropertyDefinitions[k]; written.add('defs'); },
      createInstance() { const i = mk('INSTANCE', { name: this.name, mainComponent: proxy, clipsContent: this.clipsContent, width: this.width, height: this.height }); i.componentProperties = Object.fromEntries(Object.entries(this.__defs || {}).map(([k, d]) => [k, { type: d.type, value: d.defaultValue }])); return i; },
      findAll(f = () => true) { return all(proxy).slice(1).filter(f); }, findOne(f) { return all(proxy).slice(1).find(f) || null; },
      findChild(f) { return this.children.find(f) || null; }, findChildren(f = () => true) { return this.children.filter(f); },
      findAllWithCriteria({ types = [] } = {}) { return all(proxy).slice(1).filter((n) => !types.length || types.includes(n.type)); },
      getPluginData: (k) => data[`pd:${k}`] || '', setPluginData: (k, v) => { data[`pd:${k}`] = v; },
      getSharedPluginData: () => '', setSharedPluginData() {}, getRangeAllFontNames() { return [this.fontName]; },
      getRangeFontName() { return this.fontName; }, setRangeFontName() {}, setRangeFills() {}, setRangeTextStyleIdAsync: async () => {},
      createSlot() { const s = mk('SLOT'); this.appendChild(s); return s; },
      __written: written, __data: data,
    };
    const proxy = new Proxy(t, {
      get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(set|get|reset|swap|clear|create|add|remove|find|edit)[A-Z]/.test(k) ? () => undefined : undefined),
      set: (o, k, v) => { o[k] = v; if (typeof k === 'string' && !k.startsWith('__') && !SKIP.has(k)) written.add(k); return true; },
    });
    nodes.push(proxy);
    return proxy;
  };
  const plainProps = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k.split('#')[0], typeof v === 'string' && byId.has(v) ? `node ${byId.get(v).name}` : v]));
  const byId = new Map();
  const remember = (n) => { byId.set(n.id, n); return n; };
  // the components and sets a drawing imports, each made once per key: a set with a variant per key it holds
  const imported = new Map();
  const comp = (name, key, defs = {}) => { const c = remember(mk('COMPONENT', { name, key, clipsContent: true })); c.__defs = defs; return c; };
  const importAny = (key, wantSet) => {
    if (imported.has(key)) return imported.get(key);
    const k = known[key] || null;
    let out;
    if (k && k.variants) {
      const set = remember(mk('COMPONENT_SET', { name: k.name, key }));
      const defs = k.props || {};
      for (const [vn, vk] of Object.entries(k.variants)) { const v = comp(vn, vk, defs); v.variantProperties = Object.fromEntries(vn.split(',').map((x) => x.split('=').map((y) => y.trim())).filter((x) => x.length === 2)); set.appendChild(v); imported.set(vk, v); }
      set.defaultVariant = set.children.find((c) => c.name === k.defaultVariant) || set.children[0] || null;
      set.componentPropertyDefinitions = defs;
      out = set;
    } else out = comp(k ? k.name : `key ${key}`, key, (k && k.props) || {});
    imported.set(key, out);
    if (wantSet && out.type !== 'COMPONENT_SET') return null;
    return out;
  };
  const variable = (key) => { const v = { id: `V:${key}`, key, name: names[key] || key, resolvedType: 'COLOR', valuesByMode: {}, variableCollectionId: 'C:0', remote: true }; varNames.set(v.id, v.name); return v; };
  const style = (key) => ({ id: `S:${key}`, key, name: names[key] || key, type: 'TEXT', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12 });
  const root = { children: [], type: 'DOCUMENT', getPluginData: (k) => pd[k] || '', setPluginData: (k, v) => { pd[k] = v; }, findAllWithCriteria: () => [], findAll: () => [], findOne: () => null };
  const page = mk('PAGE', { name: 'Drawing' });
  root.children.push(page);
  const figma = {
    root, currentPage: page, mixed: Symbol('mixed'),
    loadAllPagesAsync: async () => {}, setCurrentPageAsync: async (p) => { figma.currentPage = p; }, getNodeByIdAsync: async (id) => byId.get(id) || null,
    loadFontAsync: async () => {}, listAvailableFontsAsync: async () => families.flatMap((family) => FACES.flatMap((style) => [{ fontName: { family, style } }, { fontName: { family, style: `${style} Italic` } }])),
    getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [],
    getStyleByIdAsync: async (id) => (typeof id === 'string' && id.startsWith('S:') ? style(id.slice(2)) : null),
    importStyleByKeyAsync: async (key) => style(key),
    importComponentByKeyAsync: async (key) => { const c = importAny(key, false); if (!c || c.type !== 'COMPONENT') throw new Error('not a component'); return c; },
    importComponentSetByKeyAsync: async (key) => { const c = importAny(key, true); if (!c) throw new Error('not a set'); return c; },
    createFrame: () => remember(mk('FRAME')), createComponent: () => remember(mk('COMPONENT', { clipsContent: false })), createText: () => remember(mk('TEXT')),
    createRectangle: () => remember(mk('RECTANGLE')), createEllipse: () => remember(mk('ELLIPSE')), createVector: () => remember(mk('VECTOR')), createLine: () => remember(mk('LINE')),
    createPage: () => { const p = mk('PAGE'); root.children.push(p); return p; },
    combineAsVariants: (cs, parent) => { const s = remember(mk('COMPONENT_SET', { clipsContent: true })); for (const c of cs) s.appendChild(c); if (parent) parent.appendChild(s); return s; },
    variables: {
      importVariableByKeyAsync: async (key) => variable(key), getVariableByIdAsync: async (id) => (typeof id === 'string' && id.startsWith('V:') ? variable(id.slice(2)) : null),
      getLocalVariablesAsync: async () => [], getVariableCollectionByIdAsync: async (id) => ({ id, name: id, modes: [], defaultModeId: 'M:0' }),
      setBoundVariableForPaint: (p, f, v) => ({ ...p, boundVariables: { ...(p.boundVariables || {}), [f]: { type: 'VARIABLE_ALIAS', id: v.id } } }),
      setBoundVariableForEffect: (e, f, v) => ({ ...e, boundVariables: { ...(e.boundVariables || {}), [f]: { type: 'VARIABLE_ALIAS', id: v.id } } }),
      createVariableAlias: (v) => ({ type: 'VARIABLE_ALIAS', id: v.id }),
    },
  };
  return { figma, nodes, varNames, byId };
}

/* A drawn node's shape: its type and every property the drawing wrote, read as it ends (clip and strokes always: what a
   drawing leaves at the default is a value too). */
function shapeOf(n, varNames) {
  const o = { type: n.type };
  const keys = new Set([...n.__written, 'clipsContent', 'strokes', 'strokeWeight']);
  for (const k of [...keys].sort()) {
    if (k === 'props') { o.props = plain(n.__data.__props, varNames); continue; }
    if (k === 'swap') { o.swap = n.__data.__swap; continue; }
    if (k === 'modes') { o.modes = plain(n.__data.__modes, varNames); continue; }
    if (k === 'defs') continue;
    if (k.startsWith('bound.')) continue;
    if (k === 'clipsContent' && !('clipsContent' in n && ['FRAME', 'COMPONENT', 'INSTANCE', 'COMPONENT_SET'].includes(n.type))) continue;
    if (k === 'strokeWeight' && !(n.strokes || []).length && !n.__written.has('strokeWeight')) continue;
    o[k] = plain(n[k], varNames);
  }
  const bound = Object.entries(n.boundVariables || {}).filter(([, v]) => v);
  if (bound.length) o.bound = Object.fromEntries(bound.sort(([a], [b]) => (a < b ? -1 : 1)).map(([f, v]) => [f, plain(v, varNames)]));
  if (n.type === 'INSTANCE' && n.mainComponent) o.main = n.mainComponent.name;
  if (n.type === 'COMPONENT_SET') o.defs = Object.fromEntries(Object.entries(n.componentPropertyDefinitions).map(([k, d]) => [k.split('#')[0], d.type]).sort());
  return o;
}

/* The set a drawing made, as { "<path of names>": shape }: a name repeated among siblings takes its place (#2). */
export function drawnShape(set, varNames = new Map()) {
  const out = {};
  const walk = (n, at) => {
    out[at] = shapeOf(n, varNames);
    const seen = {};
    for (const c of n.children) { seen[c.name] = (seen[c.name] || 0) + 1; walk(c, `${at}/${c.name}${seen[c.name] > 1 ? `#${seen[c.name]}` : ''}`); }
  };
  walk(set, set.name);
  return out;
}

/* Every face of every family a drawing names: the stand-in loads them all, so a font is never what a shape differs by. */
const FACES = Object.keys(req('../tokens/dtcg.js').WEIGHTS);
export const familiesOf = (contract, tokenFile) => [...new Set([...[...JSON.stringify(contract).matchAll(/"literal [^ "]+ [^ "]+ ([^"]+)"/g)].map((x) => x[1].replace(/ italic$/i, '')), ...(tokenFile.textStyles || []).map((t) => (t.fontName || {}).family || t.fontFamily).filter(Boolean)])].sort();

const Async = Object.getPrototypeOf(async () => {}).constructor;

/* One contract drawn against the stand-in: { shape, missing } or { error }. `code` is pluginCode's output. The global
   `figma` is set for the run and put back after. */
export async function runOffline(code, fake) {
  const saved = globalThis.figma;
  globalThis.figma = fake.figma;
  fake.figma.root.setPluginData('to-figma-running', '1');
  try {
    const res = await new Async(`const __token = 1;\n${code}`)();
    const set = fake.byId.get(res.set);
    if (!set) return { error: 'the drawing made no set' };
    return { shape: drawnShape(set, fake.varNames), missing: [...(res.missing || [])].sort() };
  } catch (e) {
    return { error: String((e && e.message) || e).split('\n')[0] };
  } finally { if (saved === undefined) delete globalThis.figma; else globalThis.figma = saved; }
}

/* A library's panel drawn offline: { [folder]: { shape, missing } | { error } }. Each contract derived from its stored
   figma.json today (as check-specs derives it), under the library's settings as official.mjs records them; the keys as
   to-figma's runner builds them from the snapshot (storeKeys), and whatever it would look up in the library file
   taken as found under a key made from its name. */
export async function drawLibrary(label, { only = null, toFigma = null, panelOf = null } = {}) {
  const T = toFigma || (await import('./to-figma.mjs'));
  const projects = req('../snapshot/projects.cjs');
  const where = projects.layout(null, label);
  if (where.error) throw new Error(where.error);
  const { libraryOf } = await import('../parity/project.mjs');
  const { contracts, officials } = await import('./official.mjs');
  // (the panel as eval.mjs reads it; passed in where eval.mjs is the one running, whose module is still loading then)
  const readPanel = panelOf || (await import('./eval.mjs')).readPanel;
  const derive = req('./derive.cjs');
  const settings = T.drawSettings(libraryOf(label));
  const dir = where.paths.components;
  const tokenFile = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
  let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index */ }
  const panel = only || readPanel(where.projectDir) || [];
  const isVar = T.varNamer(Object.values(tokenFile.collections || {}).flatMap((col) => [...Object.keys(col.keys || {}), ...Object.values(col.values || {}).flatMap((m) => Object.keys(m || {}))]));
  const folders = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'figma.json')));
  const specOf = (d) => JSON.parse(fs.readFileSync(path.join(dir, d, 'figma.json'), 'utf8'));
  const knownNames = folders.map((d) => { try { return specOf(d).name; } catch { return null; } }).filter(Boolean);
  const optionsOf = projects.deriveOptionsFor(dir);
  const mains = derive.byComponentName(contracts(where).map(({ contract }) => contract));
  const of = officials(where).of;
  // every component the store keys, by key: its name and, for a set, its variants' keys and props (an import's answer)
  const known = {};
  const vk = T.variantKeys(dir, knownNames, []);
  for (const d of folders) {
    let s; try { s = specOf(d); } catch { continue; }
    if (!s.key) continue;
    const props = Object.fromEntries(Object.entries(s.props || {}).map(([k, t]) => (Array.isArray(t) ? [k, { type: 'VARIANT', defaultValue: t[0], variantOptions: t }] : [k, { type: t, defaultValue: t === 'BOOLEAN' ? true : '' }])));
    known[s.key] = { name: s.name, ...(vk[s.name] && { variants: vk[s.name] }), defaultVariant: s.defaultVariant, props };
  }
  const out = {};
  for (const folder of panel) {
    if (!folders.includes(folder)) { out[folder] = { error: 'no stored figma.json' }; continue; }
    let c;
    const found = new Map();
    try { c = of(derive.derive(specOf(folder), knownNames, { ...optionsOf(folder), found }), folder); } catch (e) { out[folder] = { error: `no contract derived: ${e.message.split('\n')[0]}` }; continue; }
    const p = T.plan(c, { axisOrder: settings.axisOrder }), want = T.needs(p, isVar);
    const inStore = T.storeKeys(want, tokenFile, dir, settings.iconContainer);
    const m = inStore.missing;
    const made = (kind, n) => `${kind}:${n}`;
    const keys = { styles: { ...inStore.styles, ...Object.fromEntries(m.styles.map((n) => [n, made('style', n)])) }, icons: Object.fromEntries(m.icons.map((n) => [n, made('icon', n)])),
      iconContainer: m.container ? made('set', m.container) : null, fillStyles: Object.fromEntries((m.fillStyles || []).map((n) => [n, made('fill', n)])),
      fillStyleColours: T.styleColours(tokenFile, want.fillStyles), vars: { ...inStore.vars, ...Object.fromEntries(m.vars.map((n) => [n, made('var', n)])) }, held: inStore.held,
      effects: Object.fromEntries((tokenFile.effects || []).filter((fx) => fx.key && want.effects.includes(fx.name)).map((fx) => [fx.name, fx.key])),
      values: Object.fromEntries(want.vars.map((n) => [n, req('../snapshot/tokens.cjs').valueOf(tokenFile, n, settings.mode)]).filter(([, v]) => v != null)),
      ownFile: false, modes: T.modeSets(tokenFile, { ownFile: false }), variants: inStore.variants,
      sets: Object.fromEntries((m.components || []).filter((n) => !inStore.variants[n]).map((n) => [n, made('set', n)])) };
    for (const t of m.swaps || []) keys.variants[t] ||= { [t]: made('set', t) };
    if (T.textVarsOf) keys.textVars = T.textVarsOf(p, tokenFile);
    if (JSON.stringify(c).includes('"IMAGE:')) { const byKey = T.keyedNames(dir); keys.image = Object.keys(byKey).find((k) => byKey[k] === c.component) || null; }
    // what each key names, so a shape says a style or a variable by its name
    const names = {};
    for (const [n, k] of [...Object.entries(keys.styles), ...Object.entries(keys.vars), ...Object.entries(keys.effects), ...Object.entries(keys.fillStyles)]) names[k] = n;
    const wk = { ...known };
    for (const [n, k] of [...Object.entries(keys.icons), ...Object.entries(keys.sets)]) wk[k] ||= { name: n };
    if (keys.iconContainer) wk[keys.iconContainer] ||= { name: m.container, variants: {} };
    const whole = Object.fromEntries([...found].map(([when, ids]) => [Object.entries(JSON.parse(when)).map(([k, v]) => `${k}=${v}`).sort().join(', '), ids]));
    const arrangement = T.arrangementOf(specOf(folder), p.variants.map((v) => v.name));
    const code = T.pluginCode(c, keys, { axisOrder: settings.axisOrder, sizeAxis: settings.sizeAxis, imageVariant: settings.imageVariant, mains, whole, arrangement });
    out[folder] = await runOffline(code, fakeFigma({ known: wk, names, families: familiesOf(c, tokenFile) }));
  }
  return out;
}

/* Where a library's offline shapes live: one per component beside its readings, and the accepted copy of them all. */
export const offlineFile = (home, folder) => path.join(home, 'round-trip', `${folder}.drawn-offline.json`);
export const acceptedFile = (home) => path.join(home, 'round-trip', 'drawn-offline.accepted.json');

/* The accepted copy, one component a line: a change shows as that component's line in the library's own history. */
export const perLine = (byFolder) => `{\n${Object.entries(byFolder).map(([f, x]) => `${JSON.stringify(f)}: ${JSON.stringify(x)}`).join(',\n')}\n}\n`;

/* What moved between two components' drawings: rows { at, field, was, now }, a node gone or new as its whole shape. */
export function shapeDiff(was, now) {
  const rows = [];
  if (was && was.error !== now?.error && (was.error || now?.error)) rows.push({ at: '', field: 'error', was: was.error ?? null, now: now?.error ?? null });
  const a = (was && was.shape) || {}, b = (now && now.shape) || {};
  for (const at of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    if (!(at in b)) { rows.push({ at, field: '(node)', was: a[at].type, now: null }); continue; }
    if (!(at in a)) { rows.push({ at, field: '(node)', was: null, now: b[at].type }); continue; }
    for (const f of [...new Set([...Object.keys(a[at]), ...Object.keys(b[at])])].sort()) {
      const x = JSON.stringify(a[at][f] ?? null), y = JSON.stringify(b[at][f] ?? null);
      if (x !== y) rows.push({ at, field: f, was: a[at][f] ?? null, now: b[at][f] ?? null });
    }
  }
  const ma = JSON.stringify((was && was.missing) || []), mb = JSON.stringify((now && now.missing) || []);
  if (ma !== mb) rows.push({ at: '', field: 'missing', was: (was && was.missing) || [], now: (now && now.missing) || [] });
  return rows;
}

/* A library's offline drawing against its accepted copy: { changed: { folder: rows }, unaccepted: [folder] }. */
export function compareLibrary(accepted, now) {
  const changed = {}, unaccepted = [];
  for (const f of Object.keys(now).sort()) {
    if (!(f in accepted)) { unaccepted.push(f); continue; }
    const rows = shapeDiff(accepted[f], now[f]);
    if (rows.length) changed[f] = rows;
  }
  for (const f of Object.keys(accepted)) if (!(f in now)) changed[f] = [{ at: '', field: '(component)', was: 'drawn', now: 'not in the panel' }];
  return { changed, unaccepted };
}

const short = (v) => { const s = JSON.stringify(v); return s && s.length > 90 ? `${s.slice(0, 87)}...` : s; };
export const sayRows = (rows, max = 12) => [...rows.slice(0, max).map((r) => `    ${r.at || '(component)'} ${r.field}: ${short(r.was)} → ${short(r.now)}`), ...(rows.length > max ? [`    … and ${rows.length - max} more`] : [])];

/* --projects a,b --offline-figma [--check | --accept]: each library's panel drawn offline, written beside its readings;
   --check holds it to the accepted copy (exit 1 on any change, or none accepted), --accept takes it. Returns the exit code. */
export async function offlineRun(labels, { check = false, accept = false, say = console.log, toFigma = null, panelOf = null } = {}) {
  const projects = req('../snapshot/projects.cjs');
  let code = 0;
  const t0 = Date.now();
  for (const label of labels) {
    const where = projects.layout(null, label);
    if (where.error) { say(where.error); return 2; }
    const t = Date.now();
    const now = await drawLibrary(label, { toFigma, panelOf });
    const home = where.projectDir;
    // (a check reads only: a land writes nothing into a project's folder)
    if (!check) fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true }); // not-shared: a run's or an accept's, never --check-registered's (bin/check)
    for (const [f, x] of check ? [] : Object.entries(now)) {
      const body = JSON.stringify(x) + '\n';
      if (!fs.existsSync(offlineFile(home, f)) || fs.readFileSync(offlineFile(home, f), 'utf8') !== body) fs.writeFileSync(offlineFile(home, f), body); // not-shared: a run's or an accept's, never --check-registered's (bin/check)
    }
    const errors = Object.entries(now).filter(([, x]) => x.error);
    const took = `${((Date.now() - t) / 1000).toFixed(1)}s`;
    if (accept) {
      // (what this accept takes over the last, said whole: an accept is a decision made with the diff in front of it)
      if (fs.existsSync(acceptedFile(home))) for (const [f, rows] of Object.entries(compareLibrary(JSON.parse(fs.readFileSync(acceptedFile(home), 'utf8')), now).changed)) { say(`  accepting ${f}: ${rows.length} change(s)`); for (const l of sayRows(rows)) say(l); }
      fs.writeFileSync(acceptedFile(home), perLine(now)); // not-shared: a run's or an accept's, never --check-registered's (bin/check)
      // (the root it lives under, registered so a land's check finds it: --check-registered)
      registerRoot(process.env.TOOLKIT_PROJECTS_ROOT);
      say(`${label}: ${Object.keys(now).length} offline drawing(s) accepted${errors.length ? `, ${errors.length} not drawn (${errors.map(([f]) => f).join(', ')})` : ''} (${took})`);
      continue;
    }
    if (!check) { say(`${label}: ${Object.keys(now).length} drawn offline, ${errors.length} not drawn (${took})`); continue; }
    if (!fs.existsSync(acceptedFile(home))) { say(`${label}: no accepted offline drawing at ${acceptedFile(home)}: run with --offline-figma --accept once`); code = 1; continue; }
    const { changed, unaccepted } = compareLibrary(JSON.parse(fs.readFileSync(acceptedFile(home), 'utf8')), now);
    const n = Object.keys(changed).length;
    if (!n && !unaccepted.length) { say(`${label}: every offline drawing as accepted (${Object.keys(now).length}, ${took})`); continue; }
    code = 1;
    say(`${label}: ${n} component(s) drawn otherwise than accepted${unaccepted.length ? `, ${unaccepted.length} never accepted (${unaccepted.join(', ')})` : ''} (${took}):`);
    for (const [f, rows] of Object.entries(changed)) { say(`  ${f}: ${rows.length} change(s)`); for (const l of sayRows(rows)) say(l); }
  }
  if (code && check) say(`the drawing moved: if every change above is meant, accept it with eval.mjs --projects ${labels.join(',')} --offline-figma --accept`);
  if (labels.length > 1) say(`offline Figma leg: ${((Date.now() - t0) / 1000).toFixed(1)}s for ${labels.length} libraries`);
  return code;
}

/* The projects roots whose libraries hold an accepted offline drawing, as --accept registers them: the default root
   always, and each other one an accept ran under (TOOLKIT_PROJECTS_ROOT), one per line in this machine's
   ~/.toolkit/round-trip-roots (TOOLKIT_ROUND_TRIP_ROOTS names another file), so a land checks libraries kept outside
   the projects folder too. */
export const rootsFile = () => process.env.TOOLKIT_ROUND_TRIP_ROOTS || path.join(os.homedir(), '.toolkit', 'round-trip-roots');
export const registeredRoots = (file = rootsFile()) => { try { return [...new Set(fs.readFileSync(file, 'utf8').split('\n').map((x) => x.trim()).filter(Boolean))]; } catch { return []; } };
export function registerRoot(root, file = rootsFile()) {
  if (!root) return;
  const abs = path.resolve(root);
  if (registeredRoots(file).includes(abs)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true }); // not-shared: a run's or an accept's, never --check-registered's (bin/check)
  fs.appendFileSync(file, `${abs}\n`); // not-shared: a run's or an accept's, never --check-registered's (bin/check)
}

/* node offline-figma.mjs --check-registered: every library under the projects root (TOOLKIT_PROJECTS_ROOT, else the default) and each registered one that
   holds an accepted offline drawing, held to it (eval.mjs --projects … --offline-figma --check, one run per root). bin/check
   runs it, so a land whose drawing moves stops there, the changes printed. Exit 0 every one as accepted, 1 a change, 77
   none to check. */
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] !== '--check-registered' || process.argv.length > 3) { console.error('usage: offline-figma.mjs --check-registered'); process.exit(2); }
  const { spawnSync } = await import('node:child_process');
  let checked = 0, failed = false;
  // (the run's own root first, the default where none is set)
  for (const root of [...new Set([process.env.TOOLKIT_PROJECTS_ROOT || null, ...registeredRoots()])]) {
    if (root && !fs.existsSync(root)) { console.log(`${root} (registered in ${rootsFile()}) is not there: skipped`); continue; }
    const env = { ...process.env };
    if (root) env.TOOLKIT_PROJECTS_ROOT = root; else delete env.TOOLKIT_PROJECTS_ROOT;
    const h = spawnSync(process.execPath, [path.join(HERE, '..', 'snapshot', 'projects.cjs'), 'homes'], { encoding: 'utf8', env });
    const labels = (h.stdout || '').split('\n').filter(Boolean).map((l) => l.split('\t')).filter(([, home]) => home && fs.existsSync(acceptedFile(home))).map(([l]) => l);
    if (!labels.length) continue;
    checked += labels.length;
    const r = spawnSync(process.execPath, [path.join(HERE, 'eval.mjs'), '--projects', labels.join(','), '--offline-figma', '--check'], { encoding: 'utf8', env });
    process.stdout.write(r.stdout.split('\n').filter((l) => !/^(guess|settings): /.test(l)).join('\n'));
    if (r.status !== 0) { failed = true; process.stdout.write(r.stderr); }
  }
  if (!checked) { console.log('skip: no library holds an accepted offline drawing (eval.mjs --projects <labels> --offline-figma --accept)'); process.exit(77); }
  process.exit(failed ? 1 : 0);
}
