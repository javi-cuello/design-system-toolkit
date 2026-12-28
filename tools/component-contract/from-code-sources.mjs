/* Where from-code.mjs reads from: code alone, the compared source, the governed page and the component's own.
   Reached through from-code.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { argId, camel, contractLibrary, libraryChanged } from './layers.mjs';
import { foldStates, foldedLibrary, plainFocus } from './fold-states.mjs';
import { swappedDrawing, placedPseudo, drawnAsOf } from './to-code.mjs';
import { ownIconOf, propsOf } from './to-markup.mjs';
import { wordsOfProp } from './to-markup-props.mjs';
import { CLEARED } from './rules.mjs';
import { variantValues } from '../shared/names.js';
import { cacheOff, pageKey, recorder, same } from './read-cache.mjs';
import { propAttr } from '../shared/prop-attr.mjs';
import { langOf } from '../shared/code-names.mjs';
import { autoLinedLibrary } from './line-box.mjs';
import { sourceParts, storedView, contractView, variantDefaults, clearValue, atProps, partsById, isSlotMark, markStandIns } from './from-code-boxes.mjs';
import { mappingArgs, librarySettings, placedLooks, inDesignStates } from './from-code-looks.mjs';
import { axisDefault, argsBeside, defaultsByArg, renamedJoins, compatible, standIn, selfControl, attrsByArg } from './from-code-props.mjs';
import { sheetOwner, sheetsOf, codeFigma } from './from-code-parts.mjs';
import { forceAt, combosFor, selfPlan, forwardedAt, drawnAsSeen, pageReusable, selfPageCode, cachedRender } from './from-code-figma.mjs';
import { noFirstReading } from './from-code-paint.mjs';
const req = createRequire(import.meta.url);

/* ---- where the code is opened ---- */

/* The names the toolkit's markup gives a component's props in a project's code, as its writer decides them: under the
   language of its `framework` (snapshot.config.json), the whole library (`library`, asked once) and the component's own
   settings (`settingsOf`); and `recorded`, the renames its module on disk says it was written with. (folder, contract)
   to { props, recorded }. Tested by test-from-code.mjs. */
export function markupNames({ framework, components, library, settingsOf }) {
  let all = null;
  return (folder, c) => {
    const file = path.join(components, folder, `${folder}.js`), said = fs.existsSync(file) ? codeFigma(fs.readFileSync(file, 'utf8')) : null;
    return { props: propsOf(c, all ||= library(), langOf(framework), settingsOf(folder)), recorded: (said && said.renamed) || {} };
  };
}

/*
 * A component's code, opened the one way for every project (tools/parity:
 * loadParity, then the engine's session and its host), whoever governs it.
 * What the run (from-code-run.mjs) asks of it:
 *
 *   render(args, state)  the component on screen with those args, a pointer
 *                        state forced where one is asked; `container` holds it
 *   api()                the code's own props: { args, argTypes } — a story's
 *                        controls, or, where the host declares none, the
 *                        mapping's `controls`
 *   windowOf(all), oneWindow(when, defaults)  a governed project's alone: the window the project states for a design
 *                        combination (null: the default one), given to render as `__window`; and, where the code is sent
 *                        nothing new for a combination and no window is stated, { why, excused } (excused: not compared, as
 *                        the project says its axis is the window's)
 *   tied                 the mapping's variants that match one combination equally and differ, in words
 *   root, pseudoOf       where it starts, and each pointer state: its pseudo class and the element it is forced on
 *   elements(figma)      each Figma element the mapping (or the rule) places, by selector
 *   joins(figma, argTypes)  which code prop does each Figma prop's job
 *   argsOf(when)         the args that draw a combination of Figma's props
 *
 * A library built elsewhere is compared: its mapping is sparse and joined by
 * rule (tools/parity/external.mjs). A repo whose code follows the design is
 * governed: its mapping states every variant's args, so a combination's args
 * are read off it and nothing is guessed.
 */
export async function openSource(label, name, { rebuild, codeOnly, self, second } = {}) {
  // (the round trip's legs read against a design, the one a code-only read has none of)
  if (codeOnly && (self || second)) throw Object.assign(new Error('from-code: --code-only reads a component with no design, and --self and --second read against one: give one of them'), { usage: true });
  const { loadParity } = await import('../parity/project.mjs');
  const project = await loadParity(label, { self: !!self });
  if (self) return selfSource(project, name, { second });
  if (codeOnly && project.mode !== 'compared') throw Object.assign(new Error(`${label}: its code is built from the design (governed), so it has no component of its own to read`), { usage: true });
  if (codeOnly) return codeOnlySource(label, name, rebuild);
  if (project.mode === 'compared') return comparedSource(label, name, rebuild);
  return governedSource(project, name);
}

/* A component the code has and Figma does not: its story found by its name
   in their Storybook, read from its root, with nothing to pair it with. */
async function codeOnlySource(label, name, rebuild) {
  const X = await import('../parity/external.mjs');
  const L = await X.openLibrary(label, { rebuild });
  const story = X.storyIndex(L.out).stories.get(X.storyKey(name));
  if (!story) { L.close(); throw Object.assign(new Error(`${name}: no story for it in ${label}'s Storybook`), { usage: true }); }
  const src = {
    label, tab: L.tab, lib: L.lib, repo: L.repo, out: L.dir, mode: L.map.mode, tokens: L.tokens, value: L.value, textStyle: L.textStyle,
    components: L.where.paths.components, story, container: '#storybook-root', m: { story }, pseudoOf: {}, root: null, codeOnly: true,
    instanceOf: (fw) => (L.map.rootClass ? L.map.rootClass.replace('{Name}', fw) : null),
    instancePattern: L.map.rootClass ? (await import('../parity/pair.mjs')).rootPattern(L.map.rootClass) : null,
    async render(all) { const { __state, ...args } = all; await L.show(story, args, src.m); },
    api: () => L.page.api(L.tab),
    // the story's own first element: what it draws is the component
    elements: async () => ({ root: { selector: '#storybook-root > *' } }),
    close: () => L.close(),
  };
  return src;
}

async function comparedSource(label, name, rebuild) {
  const X = await import('../parity/external.mjs');
  const L = await X.openLibrary(label, { rebuild });
  // the person's entry, else one derived from the story found by the component's name (external.mjs entryOf)
  let m0;
  try { m0 = L.entryOf(name); } catch (e) { L.close(); throw e; }
  const src = {
    // (an outside library's own code, written by its authors, which the project maps by no component mapping: none,
    // to-code ringSettings keeping its ring the box's outline and its stand-ins, and saying so)
    mapping: null,
    label, tab: L.tab, lib: L.lib, repo: L.repo, out: L.dir, mode: L.map.mode, tokens: L.tokens, value: L.value, textStyle: L.textStyle,
    components: L.where.paths.components, story: m0.story, container: '#storybook-root', m: m0, pseudoOf: {}, root: null, built: L.built,
    // the framework's own root class for a component, where the library names its framework (audit-defaults frameworks)
    instanceOf: (fw) => (L.map.rootClass ? L.map.rootClass.replace('{Name}', fw) : null),
    instancePattern: L.map.rootClass ? (await import('../parity/pair.mjs')).rootPattern(L.map.rootClass) : null,
    async render(all) {
      const { __state, ...args } = all;
      await L.show(src.story, args, src.m);
      await forceAt(L.tab, src.pseudoOf[__state]);
    },
    api: () => L.page.api(L.tab),
    // (paired under the joins as the story declares them, effectiveProps: a derived entry names no prop of its own)
    async elements(figma) {
      await L.show(src.story, {}, src.m);
      const m = { ...src.m, props: X.propsSide(L.repo, L.lib, figma, src.m, (await L.page.api(L.tab)).argTypes).map.props };
      return (await X.pairedElements(L.tab, L.show, figma, m, L.value, L.textStyle, false, undefined, undefined, L.lib.frameworkProfile.instance || null)).elements;
    },
    joins(figma, argTypes) { const side = X.propsSide(L.repo, L.lib, figma, src.m, argTypes); return side; },
    argsOf(all, m) { return X.argsFor(all, m).args; },
    close: () => L.close(),
  };
  return src;
}

/* The args a mapping's axes (`axes`, by Figma prop name) give a design's (`design`) defaults: each axis's option at its
   prop's default (axisDefault), its args merged, a pointer state's and the mapping's own keys (pseudo, on, layers) left
   out; an axis with no default said gives none. What a combination is diffed against where no variant is drawn there
   (governedReading's joins). Tested by test-from-code.mjs. */
export function argsAtDefaults(axes, design) {
  const out = {};
  for (const [ax, vals] of Object.entries(axes || {})) {
    const w = vals && typeof vals === 'object' ? axisDefault(design, ax, vals) : null, o = w != null ? vals[w] : null;
    if (!o || typeof o !== 'object' || 'pseudo' in o) continue;
    for (const [k, v] of Object.entries(o.args || o)) if (!['pseudo', 'on', 'layers', 'args'].includes(k)) out[k] = v;
  }
  return out;
}

/* The state axis a component of the library has: its settings' one resolver (projects.cjs stateAxisIn). */
const axisOf = (lib, component) => req('../snapshot/projects.cjs').stateAxisIn(lib.tokens, component);
/*
 * A governed mapping as from-code reads it, with nothing opened: `t` is the
 * engine's target (tools/parity/project.mjs: its mapping, and each Figma
 * variant's expanded args, pseudo state and the element that takes it), `b`
 * the component's bridge (derive.cjs). Each Figma combination draws the
 * variant the mapping expands for it; a Figma prop's code prop is the arg
 * that moves when that prop alone moves; a mapped layer is the contract
 * element its stored path is; a pointer state is forced where its option
 * says (`on`), else where the mapping's `state` says. Tested by
 * test-from-code.mjs.
 */
export function governedReading(t, b, { stateAxis = null, container = '' } = {}) {
  const at = (sel) => (sel ? `${container} ${sel}`.trim() : null);
  const names = [...t.variants.keys()];
  const optionsOf = variantValues;
  const propOf = Object.fromEntries(Object.entries(b.props).map(([id, p]) => [p.figma, id]));
  const valueIn = (id, option) => { const v = Object.entries(b.props[id].values || {}).find(([, o]) => o === option); return v ? v[0] : String(option).toLowerCase(); };
  const whenOf = (n) => Object.fromEntries(Object.entries(optionsOf(n)).filter(([p]) => propOf[p]).map(([p, o]) => [propOf[p], valueIn(propOf[p], o)]));
  // (the variant that names the most of the asked props: one naming Value=True beside a plain one is what the mapping says
  // of that value, wherever it stands in the list. Two naming as many keep the mapping's order; where they send the code
  // different things, `tied` says so)
  const keyed = (list) => list.map((n) => [n, Object.entries(whenOf(n))]), listed = keyed(names), drawn = keyed(((t.spec || {}).variants || []).map((v) => v.name)), tied = new Set();
  const closest = (list, when) => {
    let best = [], most = -1;
    for (const [n, w] of list) {
      if (w.length < most || !w.every(([k, v]) => k in when && String(v) === String(when[k]))) continue;
      if (w.length > most) { best = []; most = w.length; }
      best.push(n);
    }
    return best;
  };
  const sentBy = (n) => { const { args, pseudo, on, layers } = t.variants.get(n); return JSON.stringify([args, pseudo, on, layers]); };
  const variantFor = (when) => {
    const [first, ...rest] = closest(listed, when), other = rest.filter((n) => sentBy(n) !== sentBy(first));
    if (other.length) tied.add(`the mapping's variants ${[first, ...other].join(' and ')} match one combination equally and send the code different things: read as ${first}, the first listed`);
    return first;
  };
  const stateId = stateAxis && propOf[stateAxis];
  const pseudoOf = {};
  // (what the axis's value sends beside its pseudo-class, a value the product holds under the pointer state)
  const heldBy = (w) => { const o = (((t.mapping.axes || {})[stateAxis]) || {})[w]; return o && typeof o === 'object' ? argsBeside(o) : {}; };
  // (`plain`: the mapping's own read says it, project.mjs heldAs, the design's keyboard focus it leaves out counted)
  for (const [n, v] of t.variants) if (v.pseudo && stateId) { const w = whenOf(n); if (w[stateId] && !pseudoOf[w[stateId]]) { const held = heldBy(variantValues(n)[stateAxis]); pseudoOf[w[stateId]] = { pseudo: v.pseudo, ...(v.plain && { plain: true }), on: at(v.on || t.mapping.state || t.mapping.root), ...(Object.keys(held).length && { held }) }; } }
  for (const x of Object.values(pseudoOf)) if (plainFocus(x.pseudo, Object.values(pseudoOf).map((y) => y.pseudo))) x.plain = true;
  return {
    pseudoOf,
    // (the mapping's variant at a combination, by name; and the design's own, which a mapping's name that adds a boolean
    // property is not)
    variantOf: variantFor, drawnOf: (when) => closest(drawn, when)[0],
    // (what variantFor could not settle, in words, for the reading's notes)
    tied,
    argsOf(all) { const v = t.variants.get(variantFor(all)); return v ? { ...(t.mapping.sample || {}), ...v.args } : null; },
    joins(figma, defaults) {
      // (no variant drawn at the defaults: the args the mapping gives each axis's default, argsAtDefaults, never none, as
      // a default value asks for its arg too (to-markup toParity) and every other variant then carries it)
      const base = t.variants.get(variantFor(defaults)) || { args: argsAtDefaults(t.mapping.axes, figma) };
      const map = { props: {}, twice: {} };
      for (const [k, p] of Object.entries(figma.props)) {
        if (p.role === 'interaction') continue;
        // (an enum's values whose variant draws at the base's args: joined below to the base's own value of the arg the
        // prop moves, so the mapping's join says every value it draws and no re-join by words drops it: an avatar's
        // Icon, which sets no graphic, beside its Graphic, graphic: gold-cup)
        const atBase = [];
        for (const v of p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : []) {
          const r = t.variants.get(variantFor({ ...defaults, [k]: v }));
          if (!r) continue;
          if (p.type === 'enum' && JSON.stringify(r.args || {}) === JSON.stringify(base.args || {})) atBase.push(v);
          // an arg set, changed or left unset (back to the code's own default) between the two
          for (const arg of new Set([...Object.keys(r.args || {}), ...Object.keys(base.args || {})])) {
            const x = (r.args || {})[arg];
            if (JSON.stringify(x) === JSON.stringify(base.args[arg])) continue;
            const e = (map.props[k] = map.props[k] || { arg, values: {} });
            // left unset is recorded as unset: that option draws at the code's own default
            if (e.arg === arg) e.values[String(v)] = x;
            // a prop is one code prop: a second arg it moves is said, never dropped in silence
            else if (!(map.twice[k] || []).includes(arg)) (map.twice[k] = map.twice[k] || [e.arg]).push(arg);
          }
        }
        const e = map.props[k];
        if (e) for (const v of atBase) if (!(String(v) in e.values)) e.values[String(v)] = (base.args || {})[e.arg];
      }
      // a prop no variant's name carries (a boolean property, Show chevron): the mapping's own table for it says which
      // arg it moves, where the expanded variants cannot, as they are the same with it on or off
      const sq = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const [k, p] of Object.entries(figma.props)) {
        if (map.props[k] || p.role === 'interaction' || !(p.type === 'boolean' || p.type === 'enum')) continue;
        const table = (t.mapping.axes || {})[p.figma];
        if (!table || typeof table !== 'object') continue;
        const valueOf = (o) => (p.type === 'boolean' ? (/^true$/i.test(o) ? true : /^false$/i.test(o) ? false : null) : ((p.figmaValues || []).indexOf(o) >= 0 ? p.values[p.figmaValues.indexOf(o)] : p.values.find((v) => sq(v) === sq(o)) ?? null));
        const args = mappingArgs([table]);
        if (args.size !== 1) continue;
        const [arg] = args;
        const e = { arg, values: {} };
        for (const [o, x] of Object.entries(table)) { const v = valueOf(o); if (v !== null && x && typeof x === 'object') e.values[String(v)] = (x.args || x)[arg]; }
        if (Object.keys(e.values).length) map.props[k] = e;
      }
      return map;
    },
    // each layer the mapping places, as the contract element it is; a ruling or a layer that is not exactly
    // one element is refused, as the compared reader refuses it, never dropped
    elements() {
      const out = {}, skipped = [];
      Object.defineProperty(out, 'skipped', { value: skipped });
      // a layer name with a space at its end ("Frame ", as Figma keeps it) is the store's path with that space ("Frame  > 96"),
      // which a mapping written by hand or by the toolkit spells trimmed: each path also found by its trimmed segments
      // (a segment's number kept after its trimmed name: the store's "Box #2", its #2 right after the raw name, is "Box#2")
      const trimmed = (x) => x.split(' > ').map((g) => { const n = /#\d+$/.exec(g); return n ? g.slice(0, n.index).trim() + n[0] : g.trim(); }).join(' > ');
      const byTrim = {};
      for (const [k, v] of Object.entries(b.ids)) if (trimmed(k) !== k) (byTrim[trimmed(k)] = byTrim[trimmed(k)] || []).push(...v);
      const idsAt = (x) => b.ids[x] || byTrim[trimmed(x)];
      // a path the store keeps for two elements across variants (a Button one variant draws first and another second:
      // plain in one tree, #2 in the other) is the ones none of its namesakes (the same path but for its numbers: X, X#2,
      // X#2 > Label beside X > Label) names alone, until none narrows further; with none left, as the store has it. Only
      // its namesakes: a path another name holds alone (a variant that renames the Icon a Glyph) says nothing of its place
      // (each segment trimmed, as idsAt finds a path: a mapping spelling one namesake "Frame " and another "Frame")
      // (its number stripped first: the store adds `#N` right after the raw name, "Box #2" beside "Box ")
      const kin = (x) => x.split(' > ').map((g) => g.replace(/#\d+$/, '').trim()).join(' > ');
      const left = new Map(Object.entries(t.mapping.layers || {}).filter(([, s]) => s !== null).map(([x]) => [x, idsAt(x) || []]));
      for (let moved = true; moved;) {
        moved = false;
        const alone = new Map([...left].filter(([, xs]) => xs.length === 1).map(([x, [id]]) => [`${kin(x)}\n${id}`, x]));
        for (const [x, xs] of left) {
          const rest = xs.filter((id) => !alone.has(`${kin(x)}\n${id}`));
          if (xs.length > 1 && rest.length && rest.length < xs.length) { left.set(x, rest); moved = true; }
        }
      }
      for (const [path, sel] of Object.entries(t.mapping.layers || {})) {
        if (sel === null) continue;
        if (typeof sel !== 'string') throw new Error(`the layer ${path} carries a ruling (${JSON.stringify(sel)}): a governed mapping rules in its waivers`);
        // the second of two layers at one path is `#2`, as the store spells it, under that path where the store keeps
        // it; where one of them is hidden in some variant the store keeps both under the plain path, in tree order
        // (x, x_2, …), and `#N` takes the N-th
        const nth = /^(.*)#(\d+)$/.exec(path), named = t.mapping.layers || {};
        // (in that order only where each id's number says its place: ids no number tells apart, a Button and the one a
        // boolean adds, are refused, never put in the alphabet's order)
        const rank = (x) => +(x.match(/_(\d+)$/) || [0, 1])[1];
        const order = (xs) => (new Set(xs.map(rank)).size === xs.length ? [...xs].sort((a, c) => rank(a) - rank(c)) : null);
        // (a path narrowed to one is that one; else it and its `#N` take their places in one pool, every id the store keeps
        // at the plain path, so a part of them is never ordered where the whole says no order)
        const direct = left.get(path) || [];
        const pool = idsAt(nth ? nth[1] : path) || [], all = order(pool);
        const byPlace = direct.length !== 1 && pool.length > 1 && (nth || `${path}#2` in named);
        // (where to-markup left two namesakes one path, it says why: `unnumbered`)
        const why = ((t.mapping.unnumbered || {})[nth ? nth[1] : path]) ? `: ${t.mapping.unnumbered[nth ? nth[1] : path]}` : '';
        if (byPlace && !all) throw new Error(`the layer ${path} is one of ${pool.join(', ')}, whose ids say no order to number them by${why}`);
        const ids = direct.length === 1 ? direct : byPlace ? [all[nth ? +nth[2] - 1 : 0]].filter(Boolean) : nth ? [] : direct;
        // a layer inside another component's instance (Feedback message > Icon) is that component's, compared in its
        // own audit: the contract draws the instance, not its insides. Its nearest stored ancestor is said here, and
        // held to being an instance once the contract is open; any other missing layer is refused
        const ups = path.split(' > ').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join(' > ')).reverse();
        const up = ups.find((u) => (b.ids[u] || []).length === 1);
        if (!ids.length && up) { skipped.push({ path, up: b.ids[up][0] }); continue; }
        if (ids.length !== 1) throw new Error(`the layer ${path} is ${ids.length ? `several elements of the design (${ids.join(', ')})${why}` : 'no layer of the design'}`);
        // (two paths that come to one element with two selectors: one of them would be read in silence over the other)
        if (out[ids[0]] && out[ids[0]].selector !== at(sel)) throw new Error(`the layer ${path} is ${ids[0]}, which another mapped layer already is, by another selector`);
        out[ids[0]] = { selector: at(sel) };
      }
      if (t.mapping.root && !out.root) out.root = { selector: at(t.mapping.root) };
      return out;
    },
  };
}

/* A host that declares no props (a site's fragments): the mapping's `controls`, as a story's controls read. With none
   listed, a component whose stored spec says its Figma props are none (`props`, the spec's own field: one missing is
   not known, so null), an illustration, has the empty API, `declared: 'none'`: nothing to list, and the code's own
   props, if any, not read (said as such, never as none). One whose Figma props are slots alone (a menu the code fills
   from a list of items, looping a placed component) has each slot as content the host draws at its own (`placed`, no
   stand-in: what it draws given nothing is the slot's content), `declared: 'slots'`; else null. */
export function controlsApi(controls, props = null) {
  const isSlotProp = (v) => v === 'SLOT' || (!!v && typeof v === 'object' && v.type === 'SLOT');
  if ((!controls || !Object.keys(controls).length) && props && typeof props === 'object' && Object.keys(props).length && Object.values(props).every(isSlotProp)) {
    return { declared: 'slots', args: {}, argTypes: Object.fromEntries(Object.keys(props).map((k) => [argId(k), { control: 'slot', placed: true }])) };
  }
  if (!controls || !Object.keys(controls).length) return props && typeof props === 'object' && !Object.keys(props).length ? { declared: 'none', args: {}, argTypes: {} } : null;
  return { declared: true, args: Object.fromEntries(Object.entries(controls).map(([k, x]) => [k, x.default])),
    argTypes: Object.fromEntries(Object.entries(controls).map(([k, x]) => [k, { options: x.options || null, control: x.options ? 'select' : x.type, default: x.default }])) };
}

/* A token's value by its name, for a source: in the collection the asking layer binds it in, where the caller knows the
   layer (`from`), and in the modes that layer is set to (`pins`, rules.mjs modesAt). Asked by name alone, a name the collections do not settle is read in the one the layers of the
   contracts it may come from bind it in (`contractsOf`: the component's and those it places, asked once, at the first
   such name). Where neither settles it, none is read and why is kept in `unread`, which the reading notes
   (toolkit-standard §D 15), and in `unsaid` why one read may be another in its mode, which the run says. Tested by test-from-code.mjs. */
export function tokenReader(tokens, contractsOf) {
  const { readPinned, homesOf } = req('../snapshot/tokens.cjs'), unread = new Set(), unsaid = new Set();
  let homes = null;
  // (the collections a name is read in: the asking layer's, else those the contracts' layers bind it in)
  const homeOf = (name, from) => from ?? (homes ||= homesOf(...contractsOf()))(name);
  return { unread, unsaid, homeOf, read: (name, mode, from, pins) => {
    let r = readPinned(tokens, name, mode, pins, from);
    const token = !!r.among || from !== undefined;
    if (r.among && from === undefined) r = readPinned(tokens, name, mode, pins, homeOf(name));
    if (token && r.unread) unread.add(r.unread);
    if (r.unsaid) unsaid.add(r.unsaid);
    return r.value;
  } };
}

const noDesign = (dir) => `no Figma design is stored for it (${path.join(dir, 'figma.json')}), and this leg reads the project's code against its design: take a snapshot, or read the contract's own drawing with --self`;
export async function governedSource(project, name) {
  const { bridge } = req('./derive.cjs');
  const X = await import('../parity/external.mjs');
  const { session, windowFor, windowRule } = await import('../parity/session.mjs');
  const t = project.targets.find((x) => x.kind === 'component' && (x.folder === name || x.name === name));
  // (one with no stored design, a project that starts from a contract: this leg has nothing to hold its code to)
  const own = project.paths?.components && path.join(project.paths.components, name);
  if (!t && own && fs.existsSync(own) && !fs.existsSync(path.join(own, 'figma.json'))) throw Object.assign(new Error(`${name}: ${noDesign(own)}`), { refusal: true, kind: 'no-design' });
  // (a contract the project keeps with no mapping, a graphic drawn as an asset: a finding about that component, said
  // beside it as a refusal, never a broken run that stops the leg after three in a row)
  if (!t) throw Object.assign(new Error(`${name}: not in ${project.config.project}'s parity mappings: give its folder a parity.mjs to read it from code`), { refusal: true, kind: 'no-mapping' });
  const lib = project.lib;
  // a governed run measures every tier; a contract is read in the first, as the project lists them
  const tier = project.parity.tiers[0];
  const host = project.parity.host.kind;
  const container = host === 'storybook' ? '#storybook-root' : '[data-parity="c"]';
  const spec = req('../snapshot/store.cjs').readSpec(project.paths.components, t.folder, { compact: true });
  if (!spec) throw Object.assign(new Error(project.paths.components ? `${name}: ${noDesign(path.join(project.paths.components, t.folder))}` : `${name}: the project's config names no components folder (paths.components), so no spec can be read`), { usage: true });
  const b = bridge(spec);
  const G = governedReading(t, b, { stateAxis: axisOf(lib, spec.name), container });
  let elements;
  try { elements = G.elements(); } catch (e) { throw Object.assign(new Error(`${name}'s mapping: ${e.message}`), { usage: true }); }
  if (!Object.keys(elements).length) throw Object.assign(new Error(`${name}'s mapping places no element (no \`root\`, no \`layers\`): nothing to read the code from`), { usage: true });
  const api = host === 'storybook' ? null : controlsApi(t.mapping.controls, spec.props);
  if (host !== 'storybook' && !api) {
    const figma = spec.props && typeof spec.props === 'object' ? Object.keys(spec.props) : null;
    throw Object.assign(new Error(`${name}: the ${host} host declares no props, and the mapping lists no \`controls\`${figma ? `, where Figma gives it ${figma.join(', ')}` : ', and its spec has no `props` field to say it has none (snapshot it again)'} — add \`controls\` to the mapping, so the code's props can be read`), { usage: true });
  }
  const S = await session(project, { app: false });
  const tab = await S.acquire();
  const tokens = project.snapshot;
  // the window the project states for a combination's Breakpoint value, as the parity run draws that variant; null where
  // it states none, read at the default window
  const windowOf = (all) => {
    const n = G.drawnOf(all), tree = n && windowRule(n, project.parity.breakpoints) && t.spec.variants.find((v) => v.name === n);
    return tree ? windowFor(t, tree, project.parity, project.limits.componentWindowHeight) : null;
  };
  // a combination whose variant sends the code what the default's sends (no arg, no state) was read as the default is, at one
  // window: said, and `excused` only where every axis it moves is the one the project says is the window's
  // (parity.breakpoints.axis) with no window stated for that value. Any other axis may be one the code cannot draw, so it
  // is compared, and never told from its name
  const oneWindow = (when, defaults) => {
    const [n, base] = [G.variantOf({ ...defaults, ...when }), G.variantOf(defaults)], B = project.parity.breakpoints;
    if (!n || !base || n === base || windowRule(n, B)) return null;
    const sent = (v) => { const { args, pseudo, layers } = t.variants.get(v); return JSON.stringify([args, pseudo, layers]); };
    if (sent(n) !== sent(base)) return null;
    const [to, from] = [variantValues(n), variantValues(base)], moved = Object.keys({ ...from, ...to }).filter((a) => to[a] !== from[a]);
    const excused = !!B && moved.length > 0 && moved.every((a) => a === B.axis);
    return { excused, why: `the mapping sends the code nothing new for ${n}, so it was read as ${base} is, ${windowRule(base, B) ? `but at the default window, not the one parity.breakpoints states for ${base}` : 'at one window'}; ${excused ? `parity.breakpoints states no window for that ${B.axis}` : 'no setting says that axis is the window\'s (parity.breakpoints)'}` };
  };
  // a tab's own page: whether Storybook's story is open on it, and whether a state was forced there, so one tab never
  // takes another's for its own (fork, below, reads on more tabs of this session's pool)
  const renderOn = (tab) => {
    let opened = false, forced = false, at0 = null;
    const render = async (all, { reload = false } = {}) => {
      const { __state, __window = null, ...given } = all, args = { ...given, ...(src.pseudoOf[__state] || {}).held };
      const moved = String(__window) !== String(at0);
      at0 = __window;
      // the story already on screen takes new args through Storybook's own channel, with no reload of the preview
      // (a reload is most of a read: avatar's 600 reads took 2 minutes); a forced pointer state, before or now, reloads,
      // as a forced state would outlive the args it was forced for; so does a slot's stand-in
      const at = src.pseudoOf[__state];
      if (host === 'storybook' && opened && !forced && !reload && !moved && !(at && at.on) && await argsInPlace(tab, args, name)) return;
      forced = !!(at && at.on) || reload;
      opened = host === 'storybook';
      // (back from a stated window, a story's tab takes its own again: the host sets one only where it is given)
      if (host === 'storybook' && moved && !__window) await tab.send('Emulation.clearDeviceMetricsOverride');
      if (host === 'storybook') await S.PAGE.open(tab, { storyId: t.mapping.storyId, args, tier, ...(__window && { viewport: __window }) });
      else await S.PAGE.open(tab, [{ key: 'c', html: await S.PAGE.fragment(t.name, Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined))) }], { tier, viewport: __window || [project.limits.viewportWidth, project.limits.componentWindowHeight] });
      await forceAt(tab, src.pseudoOf[__state]);
    };
    return render;
  };
  // (every placed component's names and its own, one library built for the run)
  const { contracts } = await import('./official.mjs');
  let held = null;
  const libraryOf = () => (held ||= contractLibrary(contracts(req('../snapshot/projects.cjs').layout(null, project.config.project)).map(({ folder, contract }) => [folder, contract])));
  const namesIn = markupNames({ framework: project.config.framework, components: project.paths.components, settingsOf: librarySettings(project.paths.components),
    library: () => libraryOf() });
  const { closureOf } = await import('./site.mjs');
  const tokenAt = tokenReader(tokens, () => { const lib = libraryOf(), whole = closureOf(lib, [t.folder]); return Object.values(lib).filter((x) => whole.has(x.folder)); });
  const src = {
    governed: true, label: project.config.project, tab, lib, repo: project.repo, out: project.where.parity, mode: tier, tokens,
    // (the component's own parity mapping: what its markup holds, to-code ringSettings)
    mapping: t.mapping,
    value: (x, from, pins) => (typeof x === 'string' ? tokenAt.read(x, tier, from, pins) ?? x : x), tokensUnread: tokenAt.unread, tokensUnsaid: tokenAt.unsaid, tokenHome: tokenAt.homeOf,
    textStyle: (n) => (tokens.textStyles || []).find((x) => x.name === n),
    components: project.paths.components, story: t.mapping.storyId || t.name, container,
    m: { story: t.mapping.storyId || t.name, axes: t.mapping.axes }, root: t.mapping.root || null, pseudoOf: G.pseudoOf,
    // another component of the library inside this one, by the project's instance pattern (parity.instance)
    instanceOf: (slug) => (project.parity.instance ? project.parity.instance.replace(/\{(?:slug|Name)\}/, slug) : null),
    instancePattern: project.parity.instance ? (await import('../parity/pair.mjs')).rootPattern(project.parity.instance) : null,
    // another component's layers, by its folder: each contract element's selector, as its own mapping places it
    partsOf: sourceParts(project, 'governed', false, (slug) => { const x = project.targets.find((y) => y.kind === 'component' && y.folder === slug); return x && x.mapping ? x : null; }),
    // another component's mapping axes, by its folder: the props an instance of it is drawn at
    // (`fc`, its contract: an arg the toolkit's markup renamed read by the attribute it is written as, attrsByArg)
    axesOf: (slug, fc) => { const x = project.targets.find((y) => y.kind === 'component' && y.folder === slug), axes = x && x.mapping ? x.mapping.axes || null : null; if (!axes || !fc) return axes; const n = namesIn(slug, fc); return attrsByArg(axes, n.props, n.recorded); },
    // its mapping's named combinations (Inverse=True, Feedback=Neutral → { inverse: true }), where it lists them instead of axes
    combosOf: (slug) => combosFor(project.targets.find((y) => y.kind === 'component' && y.folder === slug)),
    // its contract's defaults, by each arg as axesOf names it, its module's recorded renames asked (defaultsByArg): a governed mapping lists args only for the values
    // that ask for some, never the arg and spelling its code gives the default, so one naming an arg otherwise never
    // matches and restStated reads no enum there (fails safe, no guess)
    defaultsOf: (slug, fc) => { const n = namesIn(slug, fc); return defaultsByArg(fc, n.props, n.recorded); },
    render: renderOn(tab), windowOf, oneWindow,
    // the same source on another tab of the pool, its own page and its own pointer state: what a read beside others is
    // given (readInOrder)
    fork: async () => { const t2 = await S.acquire(); return { ...src, tab: t2, levelsAsked: undefined, render: renderOn(t2) }; },
    api: async () => api || S.PAGE.api(tab),
    elements: async () => elements,
    // the mapping's joins, and the engine's one rule (effectiveProps) for a prop the mapping's variants do not move (a text)
    joins: (figma, argTypes, g = G.joins(figma, variantDefaults(figma))) => ({ twice: g.twice, map: { props: renamedJoins(X.effectiveProps(figma, g.props, Object.fromEntries(Object.keys(argTypes).map((k) => [k, {}])), argTypes, lib.codeProfile || {}), argTypes, figma.props, ...((n) => [n.props, n.recorded])(namesIn(t.folder, figma))) }, code: argTypes, framework: null, fw: lib.codeProfile || {} }),
    argsOf: (all) => G.argsOf(all) || {}, tied: G.tied,
    close: () => S.close(),
  };
  return src;
}

/* The room a read gives the component: the element that holds its root (`root` its selector, climbed to the story's own child
   of `container` where `climb`) made a block `width` px wide, whatever the story's wrapper lays out. What it was is kept on it, for
   argsInPlace to give back before the next value. Tested by test-from-code-run.mjs. */
export async function giveRoom(tab, { root, container, climb, width }) {
  const { call } = await import('../shared/cdp.mjs');
  await call(tab, ([sel, container, climb, w]) => {
    let root = document.querySelector(sel); if (!root) return;
    const holder = document.querySelector(container);
    if (climb) while (root.parentElement && root.parentElement !== holder && root.parentElement !== document.body) root = root.parentElement;
    const up = root.parentElement; if (!up) return;
    if (up.dataset.contractRoom === undefined) up.dataset.contractRoom = up.getAttribute('style') || '';
    Object.assign(up.style, { display: 'block', width: `${w}px`, minWidth: '0', maxWidth: 'none', padding: '0' });
  }, [root, container, climb, width]);
}

/* A story's args changed on the page it is open on, the story mounted anew at them (hosts.mjs giveArgs), instead of a reload (`args` the read's, an arg left unset
   undefined): Storybook's word that it drew, then the fonts and its pictures (hosts.mjs imagesAnswered, failing at its
   cap). False where the change cannot be made on the open page (an option no arg names, no word in 3 s, its error screen), so
   the caller reloads, which redraws whole. Tested by test-from-code-text.mjs. */
export async function argsInPlace(tab, args, name) {
  const { call } = await import('../shared/cdp.mjs'), { giveArgs } = await import('../parity/hosts.mjs');
  // an arg left unset (where the component's own default draws) is a word on its way in, as JSON drops undefined
  const UNSET = '\u0000unset';
  const ok = await call(tab, async ([a, sameSrc, giveSrc]) => {
    const UNSET = '\u0000unset';
    try {
    const p = window.__STORYBOOK_PREVIEW__, r = p && p.currentRender;
    if (!r || !r.story) return false;
    const init = r.story.initialArgs || {};
    // this read's args, and the story's own for every other arg now away from it: one render, not a reset and an update
    const now = p.storyStoreValue.args.get(r.id) || {}, same = new Function(`return ${sameSrc}`)();
    // as the address's args are typed: a contract's value is a word, which Storybook turns into the option it
    // names (24, false) on the way in from the address and not from the channel; one no option names reloads
    const want = {};
    for (const [k, v1] of Object.entries(a)) {
      const v0 = v1 === UNSET ? undefined : v1;
      const t = r.story.argTypes[k] || {}, ty = t.type && t.type.name;
      let v = v0;
      if (typeof v === 'string' && t.options && t.options.length) { const o = t.options.find((x) => String(x) === v); if (o === undefined) return false; v = o; }
      else if (typeof v === 'string' && ty === 'number') v = Number(v);
      else if (typeof v === 'string' && ty === 'boolean') v = v === 'true';
      want[k] = v;
    }
    for (const k of new Set([...Object.keys(now), ...Object.keys(init)])) if (!(k in want) && !same(now[k], init[k])) want[k] = init[k];
    const moved = Object.fromEntries(Object.entries(want).filter(([k, v]) => !same(v, now[k])));
    // the room the last read gave the story (giveRoom) goes first, as a reload would take it: the element that holds the
    // story outlives a remount, so a value whose design states no width was mounted and read in the last one's
    for (const n of document.querySelectorAll('[data-contract-room]')) { n.setAttribute('style', n.dataset.contractRoom); n.removeAttribute('data-contract-room'); }
    // Storybook's own word that the story drew, some 100 ms after the DOM first changes: a wait for the DOM to
    // change and hold still read the last args (avatar's teal as cyan) one run in four, whatever it watched
    const drawn = !Object.keys(moved).length || await new Function(`return ${giveSrc}`)()(p, moved, 3000);
    // drawn, not Storybook's error screen (the reload's open refuses that too)
    if (!drawn || !document.body.classList.contains('sb-show-main')) return false;
    // and what the reload's settle waits for, the fonts and the pictures the browser is loading (a new src), below by
    // the settle's own rules (hosts.mjs fontsAnswered, imagesAnswered)
    // a reload draws the new args at rest; a change of args starts the CSS transitions between them
    // (chip's colours read mid-way, as no token), so they are run to their end
    for (const x of document.getAnimations()) if (x instanceof CSSTransition) x.finish();
    // and React keeps the elements, with the ids the walk stamped on them for the last read (chip's
    // label read as its own child), so they go, as a reload would take them
    for (const n of document.querySelectorAll('[data-figma-id], [data-figma-text], [data-contract-id], [data-contract-up], [data-contract-turn], [data-contract-cell], [data-contract-scroll]')) for (const k of ['data-figma-id', 'data-figma-text', 'data-contract-id', 'data-contract-up', 'data-contract-turn', 'data-contract-cell', 'data-contract-scroll']) n.removeAttribute(k);
    // and focus goes, as the reload's settle takes it
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    return true;
    } catch { return false; }
  }, [Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v === undefined ? UNSET : v])), same.toString(), giveArgs.toString()]).catch(() => false);
  if (ok) { const H = await import('../parity/hosts.mjs'); await H.fontsAnswered(tab, `${name}, its args changed on the open page`); await H.imagesAnswered(tab, `${name}, its args changed on the open page`); }
  return ok;
}

/* Slots filled through Storybook's channel (`args`, each a stand-in word): the story's word that it drew, 3 s at most;
   then the words of those in `wait` looked for, 5 s at most. One still missing is taken as a slot the story does not draw
   there only where the page holds still for 500 ms with no request in flight (the tab's network events, from before the
   args went in; a beacon, an event stream or a socket aside) and none starting; otherwise, and where the story never says it drew, the read stops (ReadStopped).
   Filling them mounts the story anew, so the pointer state the render was held in (`at`) goes with the element it was
   forced on: it is forced again on the one now there. Returns the slots whose words the page does not show. Tested by
   test-from-code-text.mjs. */
export async function slotsDrawn(tab, args, wait, at = null) {
  const { call } = await import('../shared/cdp.mjs');
  const { ReadStopped, giveArgs } = await import('../parity/hosts.mjs');
  if (!tab.on) throw new Error('slotsDrawn needs a tab that reports its network events (shared/cdp.mjs attach)');
  const flying = new Set();
  let started = 0;
  // (a beacon, an event stream or a socket stays open for good, and draws no slot: not counted)
  const lasting = new Set(['Ping', 'EventSource', 'WebSocket']);
  const offs = [tab.on('Network.requestWillBeSent', (x) => { if (lasting.has(x.type)) return; flying.add(x.requestId); started++; }), tab.on('Network.loadingFinished', (x) => flying.delete(x.requestId)), tab.on('Network.loadingFailed', (x) => flying.delete(x.requestId))];
  const shown = async () => { if (at) await forceAt(tab, at); return call(tab, (a) => Object.keys(a).filter((k) => !document.body.textContent.includes(a[k])), args); };
  try {
    const r = await call(tab, async ([args, wait, giveSrc]) => {
      const p = window.__STORYBOOK_PREVIEW__;
      // a slot not drawn before may draw at these props: Storybook's word that it drew is waited for, 3 s at most
      if (!(await new Function(`return ${giveSrc}`)()(p, args, 3000))) return { silent: true };
      const out = () => Object.keys(args).filter((k) => !document.body.textContent.includes(args[k]));
      for (let i = 0; i < 100; i++) { if (out().every((k) => !wait.includes(k))) return { done: true }; await new Promise((r) => setTimeout(r, 50)); }
      return { late: out().filter((k) => wait.includes(k)) };
    }, [args, wait, giveArgs.toString()]);
    if (r.silent) throw new ReadStopped('the slot args', 'Storybook did not say the story drew within 3 s');
    if (r.done) return await shown();
    // (the page held still and quiet on the network for 500 ms, 3 s at most)
    const before = started, busy = flying.size;
    const still = await call(tab, () => new Promise((res) => { let t; const end = (v) => { ob.disconnect(); clearTimeout(t); clearTimeout(cap); res(v); }; const ob = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => end(true), 500); }); ob.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true }); t = setTimeout(() => end(true), 500); const cap = setTimeout(() => end(false), 3000); }));
    if (!still || busy || flying.size || started !== before) throw new ReadStopped(`a slot (${r.late.join(', ')})`, `it had not drawn 5 s after the story drew, and the page was still ${!still ? 'changing' : 'loading'}`);
    return await shown();
  } finally { for (const off of offs) off(); }
}

/* Whether part `id` of contract `c` (its entry `e` as the second reading has it), an instance of a component no library
   holds, is an icon (glyphsDown's `ownIcon`): one of the project's own icons in `library` (to-markup ownIconOf, its
   variants' swaps counted), or one the design draws one lone graphic in, in its anatomy or a variant's add (the glyph
   whose colour the first reading took up onto the instance: to-figma's glyph). Tested by test-from-code.mjs. */
export function mainlessIcon(c, id, e, library) {
  const lone = (A) => { const ks = Object.keys(A || {}).filter((k) => k.startsWith(`${id}/`)); return ks.length === 1 && A[ks[0]].parent === id && A[ks[0]].kind === 'graphic'; };
  return ownIconOf({ ...c, anatomy: { ...c.anatomy, [id]: e } }, id, library) != null || [c.anatomy, ...(c.variants || []).map((v) => v.add)].some(lone);
}

/* The second trip's contract with an icon's colour, said on the instance as the first reading compares it, back on the
   one glyph inside, as the design says it and as the sheet writes it (to-figma's glyph, undone): `anatomy` and each
   variant's add and set, changed in place, beside `mainOf`, the library's mains. A colour `design`, the component's own
   contract, states on the instance itself, and on no part inside it, is that instance's fill, and stays there.
   Tested by test-from-code.mjs. */
export function glyphsDown(anatomy, variants, mainOf, props = {}, valueOf = () => undefined, ownIcon = () => false, design = null) {
  // (a token's values, one per mode the page can be drawn in: `valueOf` may say one or a list; two tokens are one colour
  // only where they match in every mode, never in one by coincidence)
  const valuesOf = (x) => { const v = valueOf(x); return v === undefined ? undefined : [].concat(v); };
  const opened = variants.flatMap((v) => Object.keys(v.add || {}));
  // (keyed as the main names its one glyph; an icon the library holds no contract for (`ownIcon` says which: the
  // caller's, selfSource), as the snapshot names an icon's vector, `icon`: the sheet writes the colour whatever the key.
  // Any other component no library holds is drawn closed, a mark of its name, never an icon (to-markup's
  // unread-library), so a colour on it is its own: moved down, the mark drew it in currentColor on an empty glyph. A main
  // that is anything but its root and that one glyph is left as read: a colour on its instance cannot be told from a
  // fill of its own)
  const glyphOf = (id, e, scope) => {
    // (a part inside it, here or added by a variant: it is open, and its glyph is read as it is)
    if (!e || e.kind !== 'instance' || [...Object.keys(scope), ...opened].some((k) => k.startsWith(`${id}/`))) return null;
    const m = mainOf(e.component, e.key);
    if (!m) return ownIcon(id, e) ? [`${id}/icon`, {}] : null;
    const rest = Object.entries(m.anatomy).filter(([k]) => k !== 'root');
    if (rest.length !== 1 || rest[0][1].kind !== 'graphic' || rest[0][1].parent !== 'root') return null;
    // (the main's glyph whole, its colour too where the instance says none, so the sheet finds nothing of it
    // overridden but the colour)
    const { parent: _, ...g } = rest[0][1];
    return [`${id}/${g.name ? camel(g.name) : rest[0][0]}`, g, m, rest[0][0]];
  };
  // whether a colour read on the instance (`colour`, undefined where it says none) is its glyph's, at the instance's props
  // there (`w`, a variant's own where it sets them): a main whose root paints nothing there colours only its glyph, so
  // it is; one whose root paints (an avatar's surface, an icon tile's) has two colours an instance can override, so it is
  // the glyph's only where it is the glyph's own colour there and not the root's; any other is left as read (§D 15).
  // Painting nothing: none, or a colour or a token valued clear (readCleared's painted)
  // (a token paints nothing only where it is clear in every mode)
  const paints = (v) => { const vs = typeof v === 'string' && valuesOf(v); return typeof v === 'string' && v !== CLEARED && !clearValue(v) && !(vs && vs.every((x) => clearValue(x))); };
  // (by the values each resolves to where the snapshot has them, the same in every mode, so an alias of the glyph's
  // token is the glyph's, and two tokens alike in one mode only are two colours)
  const key = (x) => { const vs = valuesOf(x); return vs && vs.some((y) => y !== undefined) ? JSON.stringify(vs) : undefined; };
  const is = (a, b) => a === b || (key(a) !== undefined && key(a) === key(b));
  // (a box filled behind its one shape, a system bar's behind its handle, reads as an icon coloured does: a main whose
  // root paints nothing, a colour on its instance. Only the design tells them apart; one it states on both, or on
  // neither, is decided by the main as before)
  const states = (at, colour) => !!design && [design.anatomy, ...(design.variants || []).map((v) => v.add)].some((A) => Object.entries(A || {}).some(([k, e]) => at(k) && e && e.background != null && is(colour, e.background)))
    || !!design && (design.variants || []).some((v) => Object.entries(v.set || {}).some(([k, x]) => k.endsWith('.background') && at(k.slice(0, -'.background'.length)) && x != null && is(colour, x)));
  const glyphs = (id, m, gk, w, colour) => {
    if (!m) return true;
    if (colour != null && states((k) => k === id, colour) && !states((k) => k.startsWith(`${id}/`), colour)) return false;
    const A = atProps(m, w || {}), fill = A.root && A.root.background;
    if (!paints(fill)) return true;
    const own = A[gk] && A[gk].background;
    return colour != null && is(colour, own) && !is(colour, fill);
  };
  // the props a variant places the instance at, where it sets them (its set's, else its add's), else the scope's (`w`)
  const setAt = (v, id, w) => (`${id}.with` in v.set ? v.set[`${id}.with`] : ((v.add || {})[id] || {}).with ?? w);
  // a glyph for every instance a colour lands on (its own, or a variant's set), so a set has a part to land on
  // (or one a scope colours, the anatomy's or a variant's that adds it: where another adds it with no colour, its glyph
  // is added there too with none, so the colour another scope gave it does not stay on it, and to-code draws the
  // drawing's own colour there: drawn's markColours)
  // (the props the instance is placed at where a variant does not set them: the base's, the anatomy's own as read; with
  // no instance there, the adds' where they all agree, else the main's defaults (a set-only variant beside adds at
  // different props has no one base, and is never decided by whichever add came last); an add's own variant is decided
  // at its add's, setAt. Alike where a scope's colour is decided and where a variant's set is moved)
  const baseWith = (id) => {
    if (scopes[0][1][id]) return scopes[0][1][id].with;
    const ws = [...new Set(scopes.slice(1).filter(([, as]) => as[id]).map(([, as]) => JSON.stringify(as[id].with ?? null)))];
    return ws.length === 1 ? JSON.parse(ws[0]) ?? undefined : undefined;
  };
  const down = (scope) => {
    const keys = {};
    for (const [id, e] of Object.entries(scope)) {
      const g = glyphOf(id, e, scope);
      if (!g) continue;
      const [key, own, m, gk] = g;
      // (each colour decided at its own scope's props: the glyph is made where any scope's colour is its glyph's, this
      // one's, another add's or a variant's set; where this one's is not, it stays on the instance and the glyph has none)
      const here = e.background != null && glyphs(id, m, gk, e.with, e.background);
      const elsewhere = scopes.some(([s, as]) => s !== scope && as[id] && as[id].background != null && glyphs(id, m, gk, as[id].with, as[id].background))
        || variants.some((v) => v.set && `${id}.background` in v.set && glyphs(id, m, gk, setAt(v, id, baseWith(id)), v.set[`${id}.background`]));
      if (!here && !elsewhere) continue;
      mainsOf[id] = [m, gk, baseWith(id)];
      keys[id] = key;
      const { background: read, ...kept } = e, background = here ? read : undefined, rest = here ? kept : e;
      // (a scope that leaves it no colour, where another colours it, leaves the glyph none too: the main's own colour
      // there is its drawing's own, which to-code's drawn says on the mark's rule, never an override on the part's; only
      // a drawing an instance swap takes, swappedDrawing, the one to-code draws so: any other keeps the main's colour)
      const { background: _own, collections: _cols, ...bare } = own;
      const strip = background == null && swappedDrawing({ props }, id, e, mainOf);
      scope[id] = rest; scope[key] = { kind: 'graphic', order: 0, ...(strip ? bare : own), parent: id, ...(background != null && { background }) };
    }
    return keys;
  };
  // (each scope as read, before down moves any colour out of it)
  const scopes = [anatomy, ...variants.map((v) => v.add).filter(Boolean)].map((s) => [s, { ...s }]);
  const mainsOf = {};
  const keys = down(anatomy);
  for (const v of variants) if (v.add) Object.assign(keys, down(v.add));
  // (a variant's colour, at the props that variant places the instance at, where it sets them)
  for (const [id, key] of Object.entries(keys)) {
    const [m, gk, w] = mainsOf[id];
    // (each variant's colour decided before any is moved, so another's set that stays on the instance is seen as read)
    const decided = variants.filter((v) => v.set && `${id}.background` in v.set).map((v) => [v, glyphs(id, m, gk, setAt(v, id, w), v.set[`${id}.background`])]);
    for (const [v, moves] of decided) {
      if (!moves) continue;
      const at = setAt(v, id, w);
      v.set[`${key}.background`] = v.set[`${id}.background`];
      // (where a scope, or another variant's set that can hold with this one (compatible), keeps a colour on the instance,
      // the variant's own there is replaced, never deleted, or the instance would paint that colour under the glyph's: the
      // root's own fill at the variant's props, else none, as to-code writes a contract's none)
      const kept = scopes.some(([s]) => s[id] && s[id].background != null) || decided.some(([u, um]) => u !== v && !um && compatible(u, v));
      if (!kept) { delete v.set[`${id}.background`]; continue; }
      const fill = m && (atProps(m, at || {}).root || {}).background;
      v.set[`${id}.background`] = paints(fill) ? fill : CLEARED;
    }
  }
}
/** Every mode a project's tokens are read in, each as its collection names it (one written in code's own form may fit none:
 *  "HighContrast" is high-contrast there); with no snapshot, the tiers the page is measured in. */
export const modesRead = ({ snapshot, parity }) => {
  const named = Object.values((snapshot && snapshot.collections) || {}).flatMap((e) => e.modes || []);
  return [...new Set((named.length ? named : parity.tiers).map(String))];
};
/* A contract's props, a string with no default given the words its layers draw in the design (the reading binds the layer to
   it, so they are the design's): the one set they all draw, wordsOfProp; layers drawing different words give none, which
   derive says as a gap (`text-default`). Tested by test-from-code-props.mjs. */
export const withDrawnWords = (c) => Object.fromEntries(Object.entries(c.props || {}).map(([k, p]) => { const t = p.type === 'string' && p.default == null ? wordsOfProp(c, p) : undefined; return [k, t === undefined ? p : { ...p, default: t }]; }));
/*
 * The library as the toolkit itself renders it (--self): each component's web component and sheet, from its contract,
 * on site.mjs's page, with no project code. Read like a governed mapping (governedReading over to-markup's toParity),
 * so what differs from the contract here is the toolkit's own translation loss; what differs only against the
 * project's code is the project's. Its readings go to <home>/round-trip/self/from-code/, which eval.mjs's self leg reads.
 */
async function selfSource(project, name, { second = false, shared = null } = {}) {
  // the sheet, the markup and the mapping written under the library's own settings, the ones the reading reads under
  const settingsOf = librarySettings(project.paths.components);
  const X = await import('../parity/external.mjs');
  const { expand } = await import('../parity/project.mjs');
  const { rootPattern } = await import('../parity/pair.mjs');
  const { contracts } = await import('./official.mjs');
  const { withProjectIcons } = await import('./to-markup.mjs');
  const { selfSite, selfMapping, closureOf, ELEMENT } = await import('./site.mjs'), served_ = await import('./served.mjs'), { facesMissing } = served_, { facesOf } = await import('./faces.mjs');
  const cdp = await import('../shared/cdp.mjs'), { pool, navigate, call, waitFor, media } = cdp;
  // one page served and one Chrome per reading, launched at its first need, its forks' windows opened in them (fork,
  // below); live() keeps its text, which the read cache keys by
  const once = (f) => { let p = null; return () => (p ||= f()); };
  const serveSite = shared ? shared.serveSite : once(() => served_.serveSite(files)), launch = shared ? shared.launch : once(() => cdp.launch({}));
  const { schemeOf } = await import('../parity/hosts.mjs');
  const where = project.where;
  // (the project's own icons drawn in place, each stored SVG under its mark, as the web components' generator draws them:
  // to-markup withProjectIcons)
  const library = withProjectIcons(foldedLibrary(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), settingsOf), where, { framework: 'web-components' });
  let c = Object.values(library).find((x) => x.folder === name);
  // (by the library as the design has it: a second trip's reading, put in it below, records no collection)
  const designed = { ...library }, tokenAt = shared ? shared.tokenAt : tokenReader(project.snapshot, () => { const whole = closureOf(designed, [name]); return Object.values(designed).filter((x) => whole.has(x.folder)); });
  if (!c) throw Object.assign(new Error(`${name}: no contract for it in ${project.config.project}`), { usage: true });
  // --second: the round trip again, from what the first came back as (round-trip/self/from-code), so what a second
  // trip changes is the translation not settling (idempotence); the reader and its design stay the same. Only what the
  // first trip built is taken (its anatomy and variants): its props keep the contract's (their Figma values, which
  // booleans are axes, what is invalid, when a part shows), since the reading's are said in Figma's convention and the
  // render pairs each variant with the spec by them; the props are the self leg's to measure
  if (second) {
    let first = null;
    try { first = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'self', 'from-code', `${name}.json`), 'utf8')).asFigma; } catch { /* below */ }
    if (!first) { let taken = {}; try { taken = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'taken.json'), 'utf8')); } catch { /* none taken */ } throw noFirstReading(name, taken); }
    const props = withDrawnWords(c);
    // (an icon's colour back on its one glyph: glyphsDown)
    const mainOf = req('./derive.cjs').byComponentName(Object.values(library));
    const anatomy = { ...placedLooks(first.anatomy, mainOf) }, variants = inDesignStates(JSON.parse(JSON.stringify(first.variants || [])), first, c);
    for (const v of variants) if (v.add) v.add = placedLooks(v.add, mainOf, { ...anatomy, ...v.add }, v.set || {});
    // (a token's value in every mode: each tier the page is measured in and each mode any collection holds, so two
    // tokens alike in light and apart in dark are two colours)
    // (a token one of them leaves unread has no known colour: two such are never called one)
    const modes = modesRead(project);
    glyphsDown(anatomy, variants, mainOf, c.props, (x) => { const vs = modes.map((m) => tokenAt.read(x, m)); return vs.every((v) => v !== undefined) ? vs : undefined; }, (id, e) => mainlessIcon(c, id, e, library), c);
    const held = Object.keys(library).find((k) => library[k] === c);
    c = library[held] = { ...c, props, anatomy, variants };
    libraryChanged(library);
  }
  // the toolkit's page names its parts and instances its own way (data-part, ds-<folder>): none of the project's code
  // settings (its framework's components, part and icon classes, code profile) apply to it
  const lib = { ...project.lib, frameworkComponents: {}, code: {}, frameworkProfile: null, codeProfile: {} };
  const tier = project.parity.tiers[0], container = '[data-parity="c"]';
  // to-markup's mapping, its rulings (a layer another instance draws, a slot's sample, a pointer-only part) left out
  // as a governed mapping keeps them in its waivers: what is not placed is not read
  // (drawn once per contract: a placed component's is asked for its paths and again for its ids)
  const drawnMappings = new Map(), drawnMapping = (x) => { if (!drawnMappings.has(x)) drawnMappings.set(x, selfMapping(x, { library, settings: settingsOf(x.folder) })); return drawnMappings.get(x); };
  const mappingOf = (x) => { const m = drawnMapping(x); return { ...m, layers: Object.fromEntries(Object.entries(m.layers).filter(([, s]) => typeof s === 'string')) }; };
  // (the design it is read against: the stored one, else the contract's own, a project that starts from a contract or from
  // code storing none; on --second the contract as designed, never the reading put in its place)
  // (one whose keyboard-focus boolean is folded into its state (fold-states.mjs) is read as folded, which no store holds)
  const folds = new Set(contracts(where).filter(({ folder, contract }) => foldStates(contract, settingsOf(folder)).folded).map((x) => x.folder));
  const viewOf = (x) => (!folds.has(x.folder) && storedView(project.paths.components, x.folder)) || contractView(Object.values(designed).find((y) => y.folder === x.folder), designed);
  const targetOf = (x) => { const mapping = mappingOf(x), view = viewOf(x); return { mapping, view, variants: expand(mapping, view.variants, project.parity.variants) }; };
  const t = targetOf(c), b = t.view.bridge;
  const G = governedReading(t, b, { stateAxis: axisOf(lib, c.component), container });
  // each pointer state forced on the placed components the design passes one of their own at that combination too
  // (forwardedAt), found by the markup's own selector for that part; one forced at live renders that matched at none is
  // refused at close, never skipped in silence (a stale selector)
  const forwardMain = req('./derive.cjs').byComponentName(Object.values(library)), forwardSel = partsById(() => drawnMapping(c), container) || {};
  const forwardPseudo = (main, v) => placedPseudo(main, v, settingsOf);
  // (shared with its forks, below: a selector is stale only where no window's render matched it)
  const forwardTried = shared ? shared.forwardTried : new Map();
  let elements;
  try { elements = G.elements(); } catch (e) { throw Object.assign(new Error(`${name}'s mapping from to-markup: ${e.message}`), { usage: true }); }
  // the tokens as the project's token build writes them (plain custom properties), and the project's own faces
  // (faces.mjs projectFaces): text in any other is refused at each render, never measured in the machine's
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const tokensCss = (where.paths.styles ? read(path.join(where.paths.styles, '_tokens.scss')) : '');
  if (!tokensCss) throw Object.assign(new Error(`${project.config.project}: no _tokens.scss under paths.styles to render the tokens with`), { usage: true });
  // only the component and what it places, with only the tokens their sheets reach (site.mjs selfSiteFiles): every
  // matched-styles answer matched the whole library's sheet and carried the whole tokens rule it inherits, 85 to 93% of
  // a reading's time (a library's text field's 553 KB an answer, 31 ms to 3)
  // (each text at Auto line height drawn at the px Figma draws it at, by the served face's own file, line-box.mjs: as
  // eval's self compare holds the reading to it)
  // (a fork reads the page the reading serves (serveSite, once): that page's own files, never drawn again beside it)
  const page = shared ? shared.page : (() => { const faces = facesOf(where); return { faces, ...selfSite(autoLinedLibrary(library, faces), name, { tokensCss, settingsOf, faces }) }; })();
  const { faces, files } = page;
  // (the components that page serves, by folder: partsOf and swapPartsOf answer for these alone)
  const served = closureOf(library, [name]), servedAt = (slug) => (served.has(slug) ? Object.values(library).find((y) => y.folder === slug) : undefined);
  // the locale and time zone every tab is pinned to, as the parity engine pins its own (session.mjs envOf)
  const env = (await import('../parity/session.mjs')).envOf(project);
  // the page served and Chrome launched when a read first needs them: with the read cache, a reading whose every
  // answer is kept needs neither (read-cache.mjs)
  let site = null, browser = null, tab = null, owns = null;
  const forks = [];
  const live = async () => {
    if (tab) return tab;
    site = await serveSite(files);
    browser = await launch({});
    tab = await pool(browser.endpoint, env).acquire();
    // the tier's colour scheme, as the parity engine opens a page (hosts.mjs schemeOf): headless Chrome takes the
    // system's otherwise, and a Mac that turns dark at night read a library's dark tokens (a spinner's currentcolor as
    // text/subtle), and kept them in the read cache
    const scheme = schemeOf(tier, project.schemes);
    await media(tab, { 'prefers-color-scheme': scheme });
    if (!(await call(tab, (s) => matchMedia(`(prefers-color-scheme: ${s})`).matches, scheme))) throw new Error(`the toolkit's own page did not take the ${scheme} colour scheme`);
    return tab;
  };
  // the code's props as a story's controls say them: to-markup's own, at their defaults, a string's at its stand-in
  // (standIn), so a reading tells the words a prop gives from a literal equal to them: what a text reads back as, never
  // what is laid out (selfPlan)
  // (under the library's settings, as its markup is written: which pointer states are the browser's, to-markup propsOf)
  const own = propsOf(c, library, undefined, settingsOf(c.folder)).filter((x) => x.type !== 'event');
  // a text entry's has-value is its input's, no prop of the markup's (to-markup folds it): the story says it as a
  // boolean that fills the value when on, so the reading has it under the design's name
  const { entryOf, entrySample } = await import('./to-code.mjs'), entry = entryOf(c), valueProp = entry && own.find((x) => x.type === 'value');
  const flag = valueProp && !own.some((x) => x.name === camel(entry.flag)) && { name: camel(entry.flag), on: entry.on, value: valueProp.name, sample: entrySample(c, entry) };
  const api = { args: { ...Object.fromEntries(own.map((x) => [x.name, x.type === 'string' ? standIn(x.default) : x.default])), ...(flag && { [flag.name]: !flag.on, [flag.value]: '' }) }, argTypes: { ...(flag && { [flag.name]: { control: 'boolean', type: 'boolean', default: !flag.on } }), ...Object.fromEntries(own.map((x) => [x.name, selfControl(x, flag)])) } };
  // the design's combination a render at these args draws, and the args with every text the reading leaves unsaid at its
  // default, its stand-in beside it: each of the markup's props by its contract key, the has-value
  // flag by its own, the state by the design's value; what forwardedAt and drawnAsOf read
  // (selfPlan's: what a render at these args draws, read when it is asked, src.stateArg being set after)
  const planOf = (all) => selfPlan(all, { c, own, flag, entry, pseudoOf: src.pseudoOf, stateArg: src.stateArg,
    forwarded: (combo) => forwardedAt(c, combo, forwardMain, forwardPseudo).filter((x) => forwardSel[x.id]).map(({ id, pseudo, plain }) => ({ selector: forwardSel[id], pseudo, ...(plain && { plain }) })) });
  const tokens = project.snapshot;
  const src = {
    governed: true, self: true, label: project.config.project, tab, lib, repo: project.repo, out: path.join(where.projectDir, 'round-trip', second ? 'self2' : 'self'), mode: tier, tokens,
    // (on --second, the contract the markup was drawn from: the first reading's anatomy, for the names and rings it keeps)
    ...(second && { drawnFrom: c }),
    value: (x, from, pins) => (typeof x === 'string' ? tokenAt.read(x, tier, from, pins) ?? x : x), tokensUnread: tokenAt.unread, tokensUnsaid: tokenAt.unsaid, tokenHome: tokenAt.homeOf,
    textStyle: (n) => (tokens.textStyles || []).find((x) => x.name === n),
    components: project.paths.components, story: t.mapping.storyId, container, m: { story: t.mapping.storyId, axes: t.mapping.axes }, root: t.mapping.root, pseudoOf: G.pseudoOf,
    // whose sheet a rule of the page stands in: one sheet holds every component's (siteFiles' all.css), so by the text of
    // each, drawn as it was served
    sheetOwner: () => (owns ||= sheetOwner(files['all.css'], sheetsOf(files['all.css'], page.drawn))),
    // what each served module says it draws (to-markup's export): the code's own word for the component
    figmaOf: (folder) => codeFigma(files[`components/${folder}/${folder}.js`]),
    instanceOf: (slug) => `${ELEMENT.prefix}${slug}`,
    instancePattern: rootPattern(`${ELEMENT.prefix}{slug}`),
    // (the one attribute to-markup carries a text prop bound to no layer in, under the naming it draws this page with:
    // propsOf `carried`; a project's own code states no such attribute, so none is read there)
    carriedAttr: (key) => propAttr(key, ELEMENT),
    // (only for a component the page serves, the one read and what it places (selfSiteFiles' closureOf): no other can be
    // met on it, and drawing every other one's mapping was nearly all of a reading the read cache answered whole, a
    // library's badge 106 of 114 s, 2026-12-17)
    partsOf: sourceParts(project, 'self', second, (slug) => { const x = servedAt(slug); return x ? targetOf(x) : null; }),
    // (a swap's layers alone by the writer's ids: a boolean keeps the lookup by stored paths, since a layer drawn is not
    // what the boolean says, where its host states it and a variant draws the layer anyway)
    swapPartsOf: (slug) => { const x = servedAt(slug); return x ? partsById(() => drawnMapping(x), container) : null; },
    // (each arg by the attribute its host carries it as: a prop renamed in code, Type as typeOption, keeps its own name
    // there, type="square", which is what a reading of the placed one finds: attrsByArg)
    axesOf: (slug) => { const x = Object.values(library).find((y) => y.folder === slug); return x ? attrsByArg(mappingOf(x).axes || null, propsOf(x, library, undefined, settingsOf(x.folder))) : null; },
    combosOf: () => null,
    // (its contract's defaults, by each arg as axesOf names it: defaultsByArg)
    defaultsOf: (slug, fc) => { const x = Object.values(library).find((y) => y.folder === slug); return defaultsByArg(fc, x ? propsOf(x, library) : []); },
    // each read on a clean page (render, below): a forced pointer state never outlives the args it was forced for
    statesAsArg: true,
    // the placed components a render at these args forces a pointer state of their own on (forwardedAt), each part id
    // with its pseudo-class: what render forced, and what the reading takes as that component's state (axisValueOf)
    // (and, where this one is at no pointer state, those the design gives one of their own that this one's sheet draws,
    // to-code's drawnAsOf, each with its selector: taken at that state only where the page shows it so, seenAs)
    forwardedOf(all) {
      const { combo, __state } = planOf(all);
      if (!src.pseudoOf[__state]) return drawnAsOf(c, { ...variantDefaults(c), ...combo }, forwardMain, settingsOf(c.folder), undefined, forwardPseudo).filter((x) => forwardSel[x.id]).map(({ id, pseudo, plain }) => ({ id, pseudo, ...(plain && { plain }), selector: forwardSel[id] }));
      return forwardedAt(c, combo, forwardMain, forwardPseudo).filter((x) => forwardSel[x.id]);
    },
    // (those of them the page draws as their pseudo-class does, drawnAsSeen: one question of the rendered page's, kept by
    // the read cache as any other)
    seenAs: (targets) => (src.cache ? src.cache.step('drawn-as', `${drawnAsSeen}\0${JSON.stringify(targets)}`, (t) => drawnAsSeen(t, targets)) : drawnAsSeen(src.tab, targets)),
    // (it gives the render's glyphs the project's faces lack, for the reading's notes: draw sets them)
    render: async (all) => { await src.draw(planOf(all)); return src.lacks; },
    // a render as planned (selfPlan): the args the story is given, the words its texts read back as (the same markup built
    // once more with them and marked on the one drawn, markStandIns), the pointer state forced and the placed components
    // forced with it
    async draw({ args, words, at, also }) {
      // a page loaded once serves the next read, unless the last one left anything outside the stage (a popover on the
      // body): then it is loaded again, so nothing a read did reaches the next. A forced pointer state is let go instead
      // of reloading (shared/cdp.mjs releaseStates), before the next render goes in, so no ancestor still held hovered or
      // focused styles it: each reload cost about 1.5 s, the page and the
      // first matched styles after it (a dropdown read 184 of them, 1566 s to 283 s with the served page cut
      // down below, the same reading, 2026-11-22)
      const tab = await live();
      if (src.forced) { await (await import('../shared/cdp.mjs')).releaseStates(tab); src.forced = false; }
      if (!src.clean || !(await call(tab, pageReusable))) {
        await navigate(tab, `${site.url}index.html`);
        await waitFor(tab, '!!window.ready', { timeout: 10000 }).catch((e) => { throw new Error(`the toolkit's own page did not load: ${(tab.trouble || []).join('; ') || e.message}`); });
        await call(tab, () => { window.bodyAt = document.body.childElementCount; });
        src.clean = true;
      }
      if (at) src.forced = true;
      await call(tab, ([folder, a, theme, words, mark]) => {
        document.documentElement.setAttribute('data-theme', theme);
        const s = document.createElement('section'); s.setAttribute('data-parity', 'c'); s.style.cssText = 'display:flow-root;inline-size:max-content;padding:24px';
        const given = Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)), drawn = window.R[folder](given);
        if (Object.keys(words).length) new Function(`return ${mark}`)()(drawn, window.R[folder]({ ...given, ...words }), Object.values(words));
        s.append(drawn);
        document.getElementById('stage').replaceChildren(s);
        return true;
      }, [name, args, String(tier).toLowerCase(), words, markStandIns.toString()]);
      // the stage drawn as a settle waits for any page: its fonts, its pictures, the stage's DOM quiet and its animations
      // run out, each failing at its cap (hosts.mjs), then the pointer state forced
      { const H = await import('../parity/hosts.mjs'), what = `${name} at ${JSON.stringify(args).slice(0, 120)}`; await H.fontsAnswered(tab, what); await H.imagesAnswered(tab, what);
        if (!(await H.quietUnder(tab, ['#stage']))) throw new H.ReadStopped(what, 'the stage was still changing after 3 s');
        await H.settled(tab, what); }
      const { missed } = await forceAt(tab, at, also);
      // (asked with the state held: a pointer state's rules can set another family)
      const unserved = await facesMissing(tab, container, faces, { own: isSlotMark });
      // (a glyph the project's faces lack is the project's, said on the reading, never refused: served.mjs facesMissing)
      src.lacks = unserved.lacks;
      // (a finding about the project's faces, exit 3, not a broken run: fonts are per component, and no number of them stops a run)
      if (unserved.length) throw Object.assign(new Error(`${name}: text the project's faces do not draw (an @font-face with a url() in a stylesheet snapshot.config.json's paths.stylesheets names, or, with none listed, in the stylesheet the site serves: styles.compiled, else its sass build's output), so not measured in this machine's: ${unserved.join('; ')}`), { refusal: true, kind: 'faces-unserved' });
      for (const { selector } of also) { const t = forwardTried.get(selector) || { tried: 0, hit: 0 }; t.tried++; if (!missed.includes(selector)) t.hit++; forwardTried.set(selector, t); }
    },
    api: async () => api,
    elements: async () => elements,
    joins: (figma, argTypes, g = G.joins(figma, variantDefaults(figma))) => ({ twice: g.twice, map: { props: renamedJoins(X.effectiveProps(figma, g.props, Object.fromEntries(Object.keys(argTypes).map((k) => [k, {}])), argTypes, lib.codeProfile || {}), argTypes, figma.props, own) }, code: argTypes, framework: null, fw: lib.codeProfile || {} }),
    argsOf: (all) => G.argsOf(all) || {}, tied: G.tied,
    // the same reading on a window of its own in this reading's Chrome (its own page, pointer state and read cache
    // chain), for reads beside each other (readInOrder): what the run has learned of the state axis carried over
    fork: async () => {
      const f = await selfSource(project, name, { second, shared: { forwardTried, tokenAt, serveSite, launch, page, stats: src.cache && src.cache.stats } });
      Object.assign(f, { pseudoOf: src.pseudoOf, stateArg: src.stateArg });
      forks.push(f);
      return f;
    },
    close: async () => {
      for (const f of forks.splice(0)) await f.close();
      // (a fork's window goes with the Chrome, which the reading that launched it closes)
      if (shared) return;
      if (browser) await browser.close(); if (site) await site.close();
      const stale = [...forwardTried].filter(([, t]) => t.tried && !t.hit).map(([sel]) => sel);
      if (stale.length) throw new Error(`${name}: a placed component the design forwards a pointer state to matched no element at any render: ${stale.join(', ')}`);
    },
  };
  // (a Chrome whose version cannot be read cannot be keyed: read through it, keeping nothing)
  const chrome = (await import('../shared/cdp.mjs')).installedChrome();
  if (chrome == null && !cacheOff()) console.error(`${name}: the installed Chrome's version could not be read, so nothing is kept in the read cache`);
  if (cacheOff() || chrome == null) { src.tab = await live(); return src; }
  // the read cache (read-cache.mjs): the page's key, every render a combination of it, and every question put to the
  // page through a tab that answers from it
  const key = pageKey({ files, chrome, env: JSON.stringify(env), system: `${process.platform} ${(await import('node:os')).release()}`,
    // (how a render's args are worked out is not here: each render is kept by what it draws, planLabel)
    code: selfPageCode({ draw: src.draw, live, faces, scheme: schemeOf(tier, project.schemes), name, tier, container }) });
  // (an element's matched styles kept once by their content: every element inherits the tokens' :root rule)
  // (a fork's answers counted in the reading's own stats, said once in its cache line)
  const rec = recorder({ key, live, pool: (o) => Array.isArray(o.cssProperties), stats: shared ? shared.stats : undefined });
  const draw = src.draw, close = src.close;
  // each render kept by what it draws (selfPlan), so a contract change that alters it misses
  // (and what it lacks a question kept with it: a render the cache answers is never drawn, so draw sets nothing then)
  src.render = async (all) => { await cachedRender(rec, planOf, draw)(all); return rec.step('faces-lack', '', () => src.lacks); };
  src.tab = { evaluate: (expr) => rec.step('eval', expr, (t) => t.evaluate(expr)), send: (method, params) => rec.send(method, params) };
  src.cache = rec;
  src.close = async () => { await rec.close(); await close(); };
  return src;
}
