// figma-screens-repair — scripts/relink-detached.js (step 2, exact relinks: a frame detached from a component)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js),
// relink-book.js (RELINK) and relink-look.js (LOOK): the audit's own finder (FCA.composedFrame) names each frame Figma
// marks as detached. It is replaced by an instance of the component Figma says it came from, by key, only when a
// throwaway clone shows that nothing on the screen changes and nothing the frame holds is lost. Anything else is
// offered with why. A dry run unless `write`.
//   relinkDetached(screen, official, { write, importMs, comments }) →
//     { id, screen, replaced: [row], offered: [row], left?: { key, why }, unchecked?, dry | written, restored?, stop? }
// `comments`: { ids: [the node each comment of the file is pinned to] }, or { why } where they could not be read: a dry
// run then says so in `unchecked`, and a write offers the frame.
// `official`: the official library's published components, [{ key, name, set: { key, name } | null }].
// row: { key, layer, id, from, to, why?, differs?: [{ layer, at, field, from, to, variant? }], candidates? }, at most
// eight differences, `at` as relink-look.js says it. Of a set, `variant` names whose first difference it is, and
// `candidates` ({ name }) the variants that look the same.
// `written`: whether any was replaced. `left`: an import that hung, or a write that missed; `restored` whether that
// frame is back as it was, `stop` when it is not.

const said = RELINK.said;
const { MAX_DIFFS, OWN, nameOf, baseOf, lookNow, mainsIn, differencesOf, setProps, cloneOn } = LOOK;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// (what the frame is to its parent, given to the instance and compared on it. Its axis sizing modes are what
// layoutSizing says in the parent's terms, so they are left to it)
const PLACED = [...OWN.filter((f) => !/AxisSizingMode$/.test(f)), "explicitVariableModes"];
const ownOf = (frame) => ({ fields: PLACED.filter((f) => frame[f] !== undefined), bound: [] });
// (one answer of Figma's, waited for within the call's time: one that never comes ends that frame's judging, never the
// run, so a write made before it is told)
let wait = 15000;
const held = (ask) => RELINK.within(ask, wait).catch((e) => { throw e && e.late ? new Error(RELINK.over() ? RELINK.LATE : "Figma did not answer in time") : e; });
// (what each side is read with: `mains`, its components; `names`, the name a swapped layer is compared by)
const sideOf = async (root, names) => ({ mains: await held(() => mainsIn(root)), names: names || new Map() });
// (the frame's own type differs by nature)
function lookWith(parent, node, own, side) {
  const look = lookNow(parent, node, own, side.mains);
  for (const l of look.layers) { if (l.id === node.id) l.type = "FRAME"; if (side.names.has(l.id)) l.name = side.names.get(l.id); }
  return look;
}

// ---- all a layer holds
// Every property a designer can set on a layer (Figma's typings of the nodes a component can hold), seen or not: the
// frame and the instance must hold the same in each, on every layer, hidden ones too. A property missing from this
// table passes unseen, so every other one the typings give is named with why in tests/layer-properties.json, and a
// test fails on one in neither.
const TABLE = ["name", "visible", "locked", "opacity", "blendMode", "isMask", "maskType", "effects", "effectStyleId", "fills", "fillStyleId", "strokes", "strokeStyleId",
  "strokeWeight", "strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight", "strokeAlign", "strokeCap", "strokeJoin", "strokeMiterLimit", "dashPattern", "variableWidthStrokeProperties", "complexStrokeProperties",
  "cornerRadius", "cornerSmoothing", "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius",
  "x", "y", "width", "height", "rotation", "relativeTransform", "transform3d", "transformOrigin", "scene3d", "targetAspectRatio", "constraints", "minWidth", "maxWidth", "minHeight", "maxHeight",
  "layoutAlign", "layoutGrow", "layoutPositioning", "layoutSizingHorizontal", "layoutSizingVertical", "primaryAxisSizingMode", "counterAxisSizingMode",
  "layoutMode", "layoutWrap", "primaryAxisAlignItems", "counterAxisAlignItems", "counterAxisAlignContent", "itemSpacing", "counterAxisSpacing", "itemReverseZIndex", "strokesIncludedInLayout", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom",
  "gridRowCount", "gridColumnCount", "gridRowGap", "gridColumnGap", "gridRowSizes", "gridColumnSizes", "gridAutoTracks", "gridItemsPositioning", "gridRowSpan", "gridColumnSpan", "gridRowAnchorIndex", "gridColumnAnchorIndex", "gridChildHorizontalAlign", "gridChildVerticalAlign",
  "clipsContent", "overflowDirection", "numberOfFixedChildren", "overlayPositionType", "overlayBackground", "overlayBackgroundInteraction", "reactions", "animations", "animationStyles", "manualKeyframeTracks", "timelines",
  "layoutGrids", "gridStyleId", "guides", "exportSettings", "annotations", "devStatus", "boundVariables", "explicitVariableModes", "pluginData",
  "textAlignHorizontal", "textAlignVertical", "textAutoResize", "textTruncation", "maxLines", "leadingTrim", "hangingPunctuation", "hangingList", "autoRename", "textRanges", "openTypeFeatures",
  "vectorNetwork", "vectorPaths", "fillGeometry", "arcData", "pointCount", "innerRadius", "booleanOperation", "textPathStartData", "transformModifiers", "scaleFactor", "componentProperties", "component"];
// (the kinds of layer the table covers whole: any other holds what is not in it, so its frame is offered)
const KNOWN = ["FRAME", "GROUP", "INSTANCE", "SLOT", "RECTANGLE", "ELLIPSE", "POLYGON", "STAR", "LINE", "VECTOR", "BOOLEAN_OPERATION", "TRANSFORM_GROUP", "SLICE", "TEXT", "TEXT_PATH"];
const TEXTS = ["TEXT", "TEXT_PATH"];
// (what the instance carries in another field: a frame's axis modes are its layoutSizing, listed too, in its own terms)
const CARRIED = ["primaryAxisSizingMode", "counterAxisSizingMode"];
const TYPE = ["fontName", "fontSize", "textCase", "textDecoration", "textDecorationStyle", "textDecorationOffset", "textDecorationThickness", "textDecorationColor", "textDecorationSkipInk", "letterSpacing", "lineHeight", "listOptions", "listSpacing",
  "indentation", "paragraphIndent", "paragraphSpacing", "textWrapStyle", "hyperlink", "fills", "fillStyleId", "textStyleId"];
// (a value as compared: numbers rounded for float noise, keys in one order, nothing and none the same)
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : typeof v === "number" ? Math.round(v * 1000) / 1000 : v);
const bare = (v) => (v === undefined || v === null || v === "" || (typeof v === "object" && !Object.keys(v).length) ? null : sorted(v));
// (one property, read; it throws where it cannot be. Mixed is a value only where its parts are listed: each side, each
// corner, a vector's points)
function heldIn(x, f, root, side) {
  if (f === "component") { if (root || x.type !== "INSTANCE") return null; const m = side.mains.get(x.id); if (!m) throw new Error("no component"); return m; }
  if (f === "componentProperties" || f === "scaleFactor") return root || x.type !== "INSTANCE" ? null : f === "scaleFactor" ? x[f] : Object.fromEntries(Object.entries(x[f] || {}).map(([k, p]) => [k, { value: p.value, boundVariables: p.boundVariables }]));
  if (f === "pluginData") return W.readValue(x, f);
  if (f === "name" && side.names.has(x.id)) return side.names.get(x.id);
  if (TEXTS.includes(x.type)) {
    if (TYPE.includes(f)) return null;
    if (f === "openTypeFeatures") return x.getStyledTextSegments([f]).map((s) => [s.start, s.end, s[f]]);
    if (f === "textRanges") {
      const { characters, ranges } = W.readValue(x, f), parts = [];
      for (const { start, end, ...style } of ranges) { const last = parts[parts.length - 1], s = sorted(style); if (last && last.end === start && same(last.style, s)) last.end = end; else parts.push({ start, end, style: s }); }
      return { characters, parts };
    }
  } else if (f === "textRanges" || f === "openTypeFeatures") return null;
  const v = x[f];
  // (every layer reads its top frame's timeline as one of its own, by that frame's id: the screen's, not the
  // layer's, figma-fact:timelines-name-the-top-frame)
  if (f === "timelines" && Array.isArray(v)) { const over = []; for (let p = x.parent; p; p = p.parent) over.push(p.id); return v.filter((t) => !over.includes(t.id)); }
  if (typeof v !== "symbol") return v;
  if (x.vectorNetwork || (f === "cornerRadius" && x.topLeftRadius !== undefined) || (f === "strokeWeight" && x.strokeTopWeight !== undefined)) return "mixed";
  throw new Error("mixed");
}
// every layer under a root, itself first, each by its place in the tree, never by its name
function layersOf(root, nested) {
  const out = [];
  const go = (x, spot, path, at, hidden) => {
    out.push({ node: x, spot, path, at, hidden });
    if (nested || x === root || x.type !== "INSTANCE") (x.children || []).forEach((c, k) => go(c, spot + "/" + k, path + " / " + c.name, at ? at + " / " + c.name : c.name, hidden || c.visible === false));
  };
  go(root, "", root.name, "", false);
  return out;
}
// → [{ spot, on, at, held }], `held` each property's value; it throws on the first that cannot be read
const wholeOf = (root, side) => layersOf(root, true).map(({ node, spot, path, at, hidden }) => {
  const held = { type: spot ? node.type : null }, on = path + (hidden ? ", hidden" : "");
  for (const f of TABLE) if (spot || !CARRIED.includes(f)) try { held[f] = bare(heldIn(node, f, !spot, side)); } catch (e) { throw new Error(on + " " + f + " cannot be read"); }
  return { spot, on, at, held };
});
// what the two hold otherwise, as differences: [] when the instance holds all the frame does and nothing more
function lossesOf(frame, instance) {
  const there = new Map(instance.map((l) => [l.spot, l])), here = new Set(frame.map((l) => l.spot)), out = [];
  const cut = (v) => (v && typeof v === "object" ? JSON.stringify(v).slice(0, 300) : v);
  for (const a of frame) {
    const b = there.get(a.spot);
    if (!b) out.push({ layer: a.on, at: a.at, field: "layer", from: a.on, to: null });
    else for (const f of ["type", ...TABLE]) if (!same(a.held[f], b.held[f])) out.push({ layer: a.on, at: a.at, field: f, from: cut(a.held[f]), to: cut(b.held[f]) });
  }
  for (const b of instance) if (!here.has(b.spot)) out.push({ layer: b.on, at: b.at, field: "layer", from: null, to: b.on });
  return out;
}
function saidOf({ layer, field, from, to }) {
  if (field === "layer") return layer + (to === null ? " is not in the component" : " is in the component and not in the frame");
  const words = (v) => String(v).split('"parts"')[0], named = field !== "textRanges" ? field : same(words(from), words(to)) ? "type styles" : "words";
  return layer + " holds other " + named + " than the component";
}

// (each property's value as the frame's counterpart layer shows it: the layer the instance's own reference names, and
// the one at its place in the frame. A nested instance's layers refer to its own properties, so they are not read.
// Layers that give one property two values settle nothing) → { want, swapped: [{ spot, name }] }
async function valuesFrom(frame, instance) {
  const REFS = { characters: "TEXT", visible: "BOOLEAN", mainComponent: "INSTANCE_SWAP" }, want = {}, swapped = [];
  const theirs = new Map(layersOf(frame, false).map((l) => [l.spot, l.node])), props = instance.componentProperties || {};
  for (const l of layersOf(instance, false)) for (const [ref, key] of Object.entries((l.spot && l.node.componentPropertyReferences) || {})) {
    const at = theirs.get(l.spot);
    if (!REFS[ref] || !props[key] || props[key].type !== REFS[ref] || !at || at.type !== l.node.type) continue;
    // (mainComponent is a name to compare here, never a property to read: Figma refuses the read, only the async one answers)
    let v = ref === "mainComponent" ? null : at[ref];
    if (ref === "mainComponent") {
      const m = await held(() => at.getMainComponentAsync()); if (!m) continue; v = m.id;
      // (the editor names a swapped layer as its component, a write does not, figma-fact:editor-swap-name-unlisted: that
      // name is no one's own, so it is not a difference)
      if ([m.name, m.parent && m.parent.type === "COMPONENT_SET" ? m.parent.name : m.name].includes(at.name)) swapped.push({ spot: l.spot, name: at.name });
    }
    if (key in want && want[key] !== v) throw new Error("its layers give the property " + baseOf(key) + " two values");
    want[key] = v;
  }
  return { want, swapped };
}

// ---- the replacement, the same on the clone and on the screen
// The instance made on the throwaway page, all that needs Figma's answer done there: its properties, its modes, its
// components read. → { instance, side, lost }
async function made(page, frame, component) {
  const i = component.createInstance(); page.appendChild(i);
  const { want, swapped } = await valuesFrom(frame, i), lost = await held(() => setProps(i, want));
  if (!same(i.name, frame.name)) i.name = frame.name;
  if (i.visible === false) i.visible = true;
  if (frame.explicitVariableModes !== undefined) await held(() => W.setValue(i, "explicitVariableModes", frame.explicitVariableModes));
  const spots = new Map(layersOf(i, false).map((l) => [l.spot, l.node.id]));
  return { instance: i, side: await sideOf(i, new Map(swapped.map((s) => [spots.get(s.spot), s.name]))), lost };
}
// The instance put at the frame's index and given what the frame is to its parent. The frame is hidden first: a hidden
// layer takes no room in auto layout, so the parent reads as it will be. No await from here to the frame's removal or
// its return: the plugin cannot be closed between, so no run leaves a hidden frame behind.
function place(frame, i) {
  const parent = frame.parent, index = parent.children.findIndex((c) => c.id === frame.id);
  const auto = !!parent.layoutMode && parent.layoutMode !== "NONE", flow = auto && frame.layoutPositioning !== "ABSOLUTE";
  const has = Object.fromEntries([...PLACED, "x", "y", "width", "height"].map((f) => [f, frame[f]]));
  const set = (f) => { if (has[f] !== undefined && !same(i[f], has[f])) i[f] = has[f]; };
  frame.visible = false;
  parent.insertChild(index, i);
  if (auto) for (const f of ["layoutPositioning", "layoutAlign", "layoutGrow"]) set(f);
  for (const f of ["constraints", "minWidth", "maxWidth", "minHeight", "maxHeight"]) set(f);
  for (const f of ["layoutSizingHorizontal", "layoutSizingVertical"]) set(f);
  // (only an axis the frame holds fixed: a resize pins the axis it changes, figma-fact:resize-pins-fixed-sizing)
  const fixed = (f) => has[f] === undefined || has[f] === "FIXED";
  const w = fixed("layoutSizingHorizontal") ? has.width : i.width, h = fixed("layoutSizingVertical") ? has.height : i.height;
  if (w !== i.width || h !== i.height) i.resize(w, h);
  if (!flow) { set("x"); set("y"); }
}
// (`was`, what the parent showed and the frame held before; `now`, the instance as `made` gives it. → null once the
// frame is gone and all is the same, else { differs } or { why }, `gone` whether the frame already is)
function swap(node, now, was, placed) {
  const parent = node.parent, i = now.instance, fixed = parent.numberOfFixedChildren, side = { mains: new Map([...was.side.mains, ...now.side.mains]), names: now.side.names };
  const check = () => {
    const look = lookWith(parent, i, was.own, side), all = look.unread.length ? [] : differencesOf(was.look, look, placed);
    if (look.unread.length) return { why: look.unread[0] + " cannot be read on the instance" };
    if (all.length) return { differs: all };
    if (parent.numberOfFixedChildren !== fixed) return { why: "the number of layers " + parent.name + " keeps fixed when scrolling changes" };
    const lost = lossesOf(was.whole, wholeOf(i, side));
    return lost.length ? { why: saidOf(lost[0]) + ", which the replacement would lose", differs: lost } : null;
  };
  if (now.lost.length) return { differs: now.lost };
  place(node, i);
  const off = check(); if (off) return off;
  node.remove();
  const late = check(); return late && { ...late, gone: true };
}
const plain = (all) => all.slice(0, MAX_DIFFS).map(({ layer, at, field, from, to }) => ({ layer, at, field, from, to }));

// One component tried on a clone of the frame's parent → { same: true } | { differs, why? } | { unjudged: why }
async function trial(page, node, component, was) {
  const parent = node.parent, clone = await held(() => cloneOn(page, parent));
  let now = null;
  try {
    const twin = W.at(clone, W.pathOf(parent, node));
    if (!twin || twin.type !== "FRAME") return { unjudged: "its clone has no such layer" };
    // (a clone that shows something else before the change judges another screen)
    const side = await sideOf(clone), start = lookWith(clone, twin, was.own, side), off = differencesOf(was.look, start, false)[0];
    if (start.unread.length || off) return { unjudged: "a clone does not show the same before the change (" + (start.unread[0] || off.layer + " " + off.field) + ")" };
    now = await made(page, twin, component);
    const miss = swap(twin, now, { ...was, side }, false);
    return !miss ? { same: true } : miss.differs ? { differs: plain(miss.differs), more: miss.differs.length - MAX_DIFFS, why: miss.why } : { unjudged: miss.why };
  } finally {
    for (const x of [now && now.instance, clone]) if (x) { try { if (!x.removed) x.remove(); } catch (e) { /* the page goes with it */ } }
  }
}

// ---- what is offered before any trial
const linksOf = (x) => (x.reactions && x.reactions.length ? x.reactions : null);
// (every value of the objects a layer's prototype links are made of, nested ones too, by its key)
function eachIn(v, on) { if (Array.isArray(v)) v.forEach((x) => eachIn(x, on)); else if (v && typeof v === "object") for (const [k, y] of Object.entries(v)) { on(k, y); eachIn(y, on); } }
// (the layer an address of a Figma file names, or null)
function addressed(url) {
  const id = (/[?&]node-id=([^&#]+)/.exec(url || "") || [])[1]; if (!id) return null;
  let plain; try { plain = decodeURIComponent(id); } catch (e) { plain = id; }
  return plain.replace(/-/g, ":");
}
// (every layer of the file a text links to, or a text or a prototype link names by its address: { id → which }. Read
// once a run: a frame replaced since held no link and was named by none)
let named = null;
function linked() {
  if (named) return named;
  const all = new Map(), add = (id, by) => { if (id && !all.has(id)) all.set(id, by); };
  for (const p of figma.root.children) {
    if (RELINK.over()) throw new Error(RELINK.LATE);
    // (figma-fact:criteria-search-refuses-text-path: found by the walk the links need anyway)
    const walked = p.findAll((x) => linksOf(x) || x.type === "TEXT_PATH");
    for (const x of [...p.findAllWithCriteria({ types: ["TEXT"] }), ...walked.filter((x) => x.type === "TEXT_PATH")]) {
      const links = typeof x.hyperlink === "symbol" ? x.getStyledTextSegments(["hyperlink"]).map((s) => s.hyperlink) : [x.hyperlink];
      for (const h of links) if (h) add(h.type === "NODE" ? h.value : addressed(h.value), "a text's link");
    }
    for (const x of walked) eachIn(x.reactions, (k, v) => { if (k === "url") add(addressed(v), "a prototype link's address"); });
  }
  return (named = all);
}
// (every layer of a page something on it names: a prototype link's target, a measurement's two ends)
function targetsOf(page) {
  const out = new Set(), measured = new Set(page.getMeasurements().flatMap((m) => [m.start.node.id, m.end.node.id]));
  for (const x of page.findAll(linksOf)) eachIn(x.reactions, (k, v) => { if (k === "destinationId" && v) out.add(v); });
  return { out, measured };
}
function refusedBy(node, found, targets, pinned) {
  let page = null, box = null;
  for (let x = node.parent; x; x = x.parent) { if (!box && ["SLOT", "INSTANCE", "COMPONENT", "COMPONENT_SET"].includes(x.type)) box = x; if (x.type === "PAGE") page = x; }
  if (box && /^COMPONENT/.test(box.type)) return "inside the component " + box.name + ", drawn on this screen, whose properties may set its layers";
  if (box) return box.type === "SLOT" ? "in a slot of a placed component (" + box.name + "): the screen's own content, which this step does not replace there" : "inside the instance " + box.name + ", whose layers are its component's";
  if (node.parent.layoutMode === "GRID") return "in a grid, whose cells this step does not set";
  const beside = node.parent.children, fixed = node.parent.numberOfFixedChildren || 0;
  if (fixed && beside.findIndex((c) => c.id === node.id) >= beside.length - fixed) return "fixed while " + node.parent.name + " scrolls, which this step does not set";
  const all = [node, ...node.findAll(() => true)], on = (x) => (x === node ? node.name : node.name + " / " + x.name);
  // (only one this step lists: a hidden one is judged as any other layer)
  const inner = all.find((x) => x !== node && found.some((f) => f.id === x.id));
  if (inner) return "holds another detached frame (" + inner.name + "): replace that one first";
  const odd = all.find((x) => !KNOWN.includes(x.type));
  if (odd) return "holds a layer of a kind this step does not compare (" + odd.type + ", " + odd.name + ")";
  const starts = all.find(linksOf);
  if (starts) return "a prototype link starts at " + on(starts) + ", which the replacement may lose";
  const aimed = targets(page), hit = all.find((x) => aimed.out.has(x.id));
  if (hit) return "a prototype link elsewhere on the page points at " + hit.name + ", whose id would go";
  const read = all.find((x) => linked().has(x.id)), sized = all.find((x) => aimed.measured.has(x.id));
  if (read) return linked().get(read.id) + " points at " + on(read) + ", whose id would go";
  if (sized) return "a measurement is drawn on " + on(sized) + ", which would lose it";
  const noted = all.find((x) => pinned.has(x.id));
  return noted ? "a comment is pinned to " + on(noted) + ", which would lose its place" : null;
}
// (dev resources set on its layers; one inherited from a nested instance's component comes with it. The first that
// hangs is the last waited for: `state.hung`)
async function resourceOn(node, ms, state) {
  const HUNG = "not judged: Figma did not say whether a dev resource is attached in it";
  if (state.hung) return HUNG;
  let all; try { all = await RELINK.within(() => node.getDevResourcesAsync({ includeChildren: true }), ms); } catch (e) { if (!e || !e.late) throw e; if (RELINK.over()) return RELINK.LATE; state.hung = true; return HUNG; }
  const own = all.find((r) => !r.inheritedNodeId);
  return own ? "a dev resource is attached in it (" + (own.name || own.url) + "), which would be lost" : null;
}
// Which components Figma's mark names → { candidates } | { why }. A component's own key names one, a set's its variants.
function namedBy(info, official) {
  if (!info || info.type !== "library" || !info.componentKey) return { why: info && info.type === "local" ? "detached from a component of this file, not of the official library" : "not judged: Figma does not say which component it was detached from" };
  const one = official.filter((o) => o.key === info.componentKey);
  const candidates = one.length ? one : official.filter((o) => o.set && o.set.key === info.componentKey);
  return candidates.length ? { candidates } : { why: "the official library publishes no component of the key it was detached from (" + info.componentKey + ")" };
}

async function relinkDetached(screen, official, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-detached|" + screen.id;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], {}))).filter((f) => f.kind === "detached" && f.by === "figma" && !f.root);
  const notes = (opts && opts.comments) || { why: "not given" }, pinned = new Set(notes.ids || []), end = {}, aims = new Map();
  if (!notes.ids && found.length) end.unchecked = "comments pinned to a detached frame: " + notes.why;
  const resources = {};
  wait = ms;
  const targets = (p) => { if (!aims.has(p.id)) aims.set(p.id, targetsOf(p)); return aims.get(p.id); };
  let page = null, halted = null, any = false;
  return RELINK.account(screen, key, "replaced", found, async (book) => {
  if (found.length) await held(() => figma.loadAllPagesAsync());
  const imported = RELINK.importer((k) => figma.importComponentByKeyAsync(k), ms, "component");
  // (the one component a clone proves, every other the mark names proved to look otherwise) → { component, before } | { why, differs? }
  const proven = async (node, candidates, row) => {
    const parent = node.parent, own = ownOf(node), side = await sideOf(parent), look = lookWith(parent, node, own, side), many = candidates.length > 1;
    if (look.unread.length) return { why: "not judged: " + look.unread[0] + " cannot be read" };
    const was = { own, side, look, whole: wholeOf(node, side) };
    const matches = [], misses = [];
    for (const c of candidates) {
      const name = nameOf(c, c.set), at = many ? name + ": " : "";
      if (RELINK.over()) { halted = RELINK.LATE; return { why: halted }; }
      const got = await imported(c.key);
      if (got.hung) end.left = { key, why: got.why };
      if (!got.value) return { why: at + got.why };
      if (!page) { page = W.throwaway(); }
      // (a variant that throws leaves the set unproven, and is named)
      let t; try { t = await trial(page, node, got.value, was); } catch (e) { t = { unjudged: said(e) }; }
      if (t.unjudged) return { why: "not judged: " + at + t.unjudged };
      if (t.same) matches.push({ name, component: got.value }); else misses.push({ name, differs: t.differs, more: t.more, why: t.why });
      if (matches.length > 1) return { why: "more than one variant looks the same (" + matches.map((m) => m.name).join(", ") + ")", candidates: matches.map((m) => ({ name: m.name })) };
    }
    // (none of a set's variants: the first difference of each, never the nearest one picked)
    if (!matches.length) return many ? { why: "none of the " + candidates.length + " variants looks the same", differs: misses.slice(0, MAX_DIFFS).map((m) => ({ variant: m.name, ...m.differs[0] })), more: misses.length - MAX_DIFFS } : { why: misses[0].why || "the component does not look the same", differs: misses[0].differs, more: misses[0].more };
    row.to = matches[0].name;
    return { component: matches[0].component, was };
  };
  try {
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, from: null, to: null };
      const offer = (why, more) => book.offer(f, { ...row, why, ...more });
      if (!halted && RELINK.over()) halted = RELINK.LATE;
      if (halted) { offer(halted); continue; }
      let node = null, j = null;
      try {
        node = await held(() => figma.getNodeByIdAsync(f.id)).catch(() => null) || screen.findOne((x) => x.id === f.id);
        if (!node) { offer("not judged: the layer can no longer be found"); continue; }
        row.from = node.name;
        const { candidates, why } = namedBy(node.detachedInfo, official);
        if (candidates) row.to = candidates.length === 1 ? nameOf(candidates[0], candidates[0].set) : candidates[0].set.name;
        let refused = why || refusedBy(node, found, targets, pinned);
        if (!refused && write && !notes.ids) refused = "whether a comment is pinned to it is not known: comments " + notes.why;
        if (!refused) refused = await resourceOn(node, ms, resources);
        if (refused) { offer(refused); continue; }
        j = await proven(node, candidates, row);
      } catch (e) { j = { why: "not judged: " + said(e) }; }
      if (!j.component) { offer(j.why, { ...(j.differs && { differs: j.differs }), ...(j.more > 0 && { more: j.more }), ...(j.candidates && { candidates: j.candidates }) }); continue; }
      if (RELINK.kept(opts && opts.picks, "screen-detached", row)) { offer(RELINK.KEPT); continue; }
      const holds = RELINK.holds(opts && opts.picks, node); if (holds) { offer(holds); continue; }
      if (!write) { book.done(f, row); continue; }
      // (the write: the instance made aside, then the same swap, read back against what was read before the trial)
      let now = null, miss = null, parent = null, order = "", fixed;
      // (`changed`: someone may have edited the frame while it was judged; its components are asked again for it)
      let changed = false;
      try {
        parent = node.parent; order = parent.children.map((c) => c.id).join(); fixed = parent.numberOfFixedChildren;
        now = await made(page, node, j.component);
        changed = lossesOf(j.was.whole, wholeOf(node, await sideOf(parent))).length > 0;
      } catch (e) { offer("not judged: " + said(e)); continue; }
      if (RELINK.over()) { halted = RELINK.LATE; offer(halted); continue; }
      if (changed) { offer("not judged: changed while it was being judged, run again"); continue; }
      try { miss = swap(node, now, j.was, true); } catch (e) { miss = { why: said(e), gone: !!node.removed }; }
      if (!miss) { book.done(f, row); any = true; continue; }
      // (undone in the same breath, the frame shown before anything else can fail)
      let back = false;
      if (!miss.gone) try {
        node.visible = true;
        now.instance.remove();
        const look = lookWith(parent, node, j.was.own, j.was.side);
        back = !look.unread.length && !differencesOf(j.was.look, look, true).length && !lossesOf(j.was.whole, wholeOf(node, j.was.side)).length && parent.children.map((c) => c.id).join() === order && parent.numberOfFixedChildren === fixed;
      } catch (e) { back = false; }
      // (not put back: the screen holds a change, and the run says so)
      if (!back) any = true;
      const why = row.layer + ": not the same once " + (miss.gone ? "the frame was gone" : "replaced") + " (" + (miss.why || miss.differs[0].layer + " " + miss.differs[0].field) + ")" + (back ? ", the frame left as it was" : ", and not back as it was");
      end.left = { key, why }; end.restored = back; if (!back) end.stop = true;
      offer(why); halted = "not reached: the write of another frame on this screen missed";
    }
  } finally {
    if (page) { try { page.remove(); } catch (e) { await W.sweep(); } }
    // (the walk keeps a screen's instances once read)
    if (write) W.forget(screen.id);
  }
  return { ...end, ...(write ? { written: any } : { dry: true }) };
  });
}

return { relinkDetached };
