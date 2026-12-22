// figma-screens-repair — scripts/relink-look.js (step 2, exact relinks: how the two steps that replace a layer compare it)
// Runs inside the Figma plugin context after the screens prelude (figma, W: tools/shared/screens-walk.js), as LOOK,
// before relink-foreign.js and relink-detached.js.
//   lookOf(root, target, own) → { layers: [{ id, path, at, depth, type, name, inSlot, fields }], unread }: all that shows;
//     `at`, the layer's place inside `target` by name ("" for itself), null outside it
//   lookNow(root, target, own, mains) → the same with no await, the components (mainsIn) read before
//   mainsIn(root, which) → Map: each instance's id under a root → its component's id, null where it cannot be read
//   differencesOf(a, b, placed) → [{ layer, at, field, from, to, inSlot }] between two looks, empty when they are the same
//   cloneOn(page, host) → a clone of `host` on the throwaway page, in the screen's mode context
//   setProps(node, want) → the properties set on an instance; what did not take, as differences
//   saidOf({ why } | { all, lost }) → what a row says of one judged replacement: { why } or { lost?, differs?, more?, mark? }
//   placedAs(host, before, after) → whether a layer must stand where it stood: not where its own parent lays it out and it
//     takes another size
//   wholeOf(root, { mains, names }, which) → every property a layer holds (TABLE), layer by layer, hidden ones too; layersOf, same, TABLE, KNOWN
//   shown, setOf, nameOf, baseOf, OWN, COMPARED, MAX_DIFFS

const MAX_DIFFS = 8;
const setOf = (c) => (c && c.parent && c.parent.type === "COMPONENT_SET" ? c.parent : null);
const nameOf = (c, set) => (set ? set.name + " / " + c.name : c.name);

// ---- what a layer shows
// (every layer must give its size, place and opacity; a field Figma does not have on that kind of layer reads
// undefined, the same on both sides. One that throws, reads mixed, or is missing where it is needed was not read, and
// nothing is judged on it)
const SHAPES = ["VECTOR", "ELLIPSE", "POLYGON", "STAR", "LINE", "BOOLEAN_OPERATION"];
const PAINTED = [...SHAPES, "FRAME", "INSTANCE", "RECTANGLE"];
const LOOKS = ["width", "height", "x", "y", "opacity", "blendMode", "effects", "cornerSmoothing", "clipsContent", "isMask", "maskType", "arcData", "itemReverseZIndex"];
const RADII = ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
const SIDE_STROKES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
const STROKE = ["strokeAlign", "strokeCap", "strokeJoin", "strokeMiterLimit", "dashPattern", "complexStrokeProperties"];
const TEXT = ["textAlignHorizontal", "textAlignVertical", "textAutoResize", "textTruncation", "maxLines", "leadingTrim", "hangingPunctuation", "hangingList"];
const UNSEEN = ["boundVariables", "textStyleId", "fillStyleId"];
// (the listed fields the look compares, a text's as its ranges give them: any other the screen set would be lost unseen)
const COMPARED = [...LOOKS, ...RADII, ...SIDE_STROKES, ...STROKE, ...TEXT, "cornerRadius", "strokeWeight", "fills", "strokes", "relativeTransform", "rotation", "name", "visible",
  "componentProperties", "characters", "openTypeFeatures", "styledTextSegments", "textRanges", "fontName", "fontSize", "textCase", "textDecoration", "textDecorationStyle", "textDecorationOffset", "textDecorationThickness",
  "textDecorationColor", "textDecorationSkipInk", "lineHeight", "letterSpacing", "listOptions", "listSpacing", "indentation", "paragraphIndent", "paragraphSpacing", "textWrapStyle", "hyperlink"];

// (the instance's own, compared on it alone and only where the screen set them: a resize lists its sizing and bindings,
// figma-fact:instance-resize-lists-root-only)
const OWN = ["primaryAxisSizingMode", "counterAxisSizingMode", "layoutSizingHorizontal", "layoutSizingVertical", "layoutGrow", "layoutAlign", "layoutPositioning", "constraints", "minWidth", "maxWidth", "minHeight", "maxHeight"];

// (a value as compared: its bindings and style links aside, keys in one order)
function shown(v) {
  if (Array.isArray(v)) return v.map(shown);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.keys(v).filter((k) => !UNSEEN.includes(k)).sort().map((k) => [k, shown(v[k])]));
}
const seenOnly = (list) => (Array.isArray(list) ? list.filter((p) => p.visible !== false) : list);
// (a path's numbers rounded as every other number is, float noise only)
const paths = (g) => (g || []).map((p) => ({ ...p, data: String(p.data).replace(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi, (n) => String(Math.round(+n * 1000) / 1000)) }));

function fieldsOf(x, unread) {
  const out = {};
  const get = (f, needed) => {
    let raw; try { raw = x[f]; } catch (e) { unread.push(f); return undefined; }
    if (raw === undefined) { if (needed) unread.push(f); return undefined; }
    const v = W.read(x, f);
    if (v === undefined) unread.push(f);
    return v;
  };
  const has = (f) => { try { return x[f] !== undefined; } catch (e) { return true; } };
  const take = (fs, needed = []) => { for (const f of fs) { const v = get(f, needed.includes(f)); if (v !== undefined) out[f] = shown(f === "effects" ? seenOnly(v) : v); } };
  take(LOOKS, ["width", "height", "x", "y", "opacity"]);
  // (turned or flipped: the transform without its place)
  const t = get("relativeTransform"); if (t) out.turn = t.map((r) => r.slice(0, 2));
  // (each corner and side alone where the layer has them: the one value reads mixed when they differ)
  take(has("topLeftRadius") ? RADII : ["cornerRadius"]);
  if (x.type === "TEXT") {
    take(TEXT);
    let r = null; try { r = W.readValue(x, "textRanges"); } catch (e) { unread.push("text"); }
    if (r) {
      out.characters = r.characters;
      // (parts that differ only by a binding or a style link are one part)
      const parts = [];
      for (const { start, end, ...rest } of r.ranges) {
        for (const f of ["fontName", "fontSize"]) if (rest[f] === undefined) unread.push(f);
        const s = shown({ ...rest, fills: seenOnly(rest.fills) }), last = parts[parts.length - 1];
        if (last && last.end === start && JSON.stringify(last.style) === JSON.stringify(s)) last.end = end; else parts.push({ start, end, style: s });
      }
      // (one part is the whole text: how long the words are is no part of its style)
      if (parts.length === 1) { delete parts[0].start; delete parts[0].end; }
      out.text = JSON.parse(JSON.stringify(parts, (k, v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v)));
    }
    // (Figma gives a text's features by its parts alone, none of them where none is set)
    try { const s = x.getStyledTextSegments(["openTypeFeatures"]).map((p) => [p.start, p.end, p.openTypeFeatures || {}]); if (s.some((p) => Object.keys(p[2]).length)) out.features = shown(s.length === 1 ? s[0][2] : s); } catch (e) { unread.push("openTypeFeatures"); }
  } else { const f = get("fills", PAINTED.includes(x.type)); if (f !== undefined) out.fills = shown(seenOnly(f)); }
  if (SHAPES.includes(x.type)) { const g = get("fillGeometry", true); if (g) out.fillGeometry = shown(paths(g)); }
  // (a stroke's weight and shape only where it has a stroke to show)
  const s = get("strokes", PAINTED.includes(x.type));
  if (s !== undefined) out.strokes = shown(seenOnly(s));
  if (out.strokes && out.strokes.length) {
    take(has("strokeTopWeight") ? SIDE_STROKES : ["strokeWeight"], ["strokeWeight"]); take(STROKE);
    if (SHAPES.includes(x.type)) { const g = get("strokeGeometry", true); if (g) out.strokeGeometry = shown(paths(g)); }
  }
  return out;
}

// (every visible layer under `root`, in order. What sits in a slot is the screen's content, so there a hidden layer is
// listed too and an instance's component is compared: the slot's own default put in its place is not the content kept.
// `target`, the instance being swapped, is the one whose component is meant to change; `own`, what the screen set on it,
// as ownOf names it)
async function mainsIn(root, which = () => true) {
  const all = root.findAll((x) => x.type === "INSTANCE" && which(x));
  const ids = await Promise.all(all.map((x) => x.getMainComponentAsync().then((m) => (m ? m.id : null), () => null)));
  return new Map(all.map((x, k) => [x.id, ids[k]]));
}
const underSlot = (x) => { for (let p = x.parent; p; p = p.parent) { if (p.type === "SLOT") return true; if (p.type === "INSTANCE") return false; } return false; };
const lookOf = async (root, target, own) => lookNow(root, target, own, await mainsIn(root, underSlot));
function lookNow(root, target, own, mains) {
  const layers = [], unread = [];
  const go = (x, trail, depth, inSlot, inside) => {
    const hidden = x.visible === false;
    if (hidden && !inSlot) return;
    const t = [...trail, x.name], path = t.join(" / "), miss = [], within = x.id === target.id ? [] : inside && [...inside, x.name];
    const fields = hidden ? { visible: false } : fieldsOf(x, miss);
    if (inSlot && x.type === "INSTANCE" && x.id !== target.id) { const m = mains.get(x.id); if (m) fields.component = m; else miss.push("component"); }
    if (own && x.id === target.id) {
      for (const f of own.fields) { let v; try { v = x[f]; } catch (e) { v = undefined; } if (v === undefined) miss.push(f); else fields[f] = shown(v); }
      for (const f of own.bound) fields["binding of " + f] = bindingOf(x, f);
    }
    for (const f of miss) unread.push(path + " " + f);
    layers.push({ id: x.id, path, at: within && within.join(" / "), depth, type: x.type, name: x.name, inSlot, fields });
    if (inSlot && !hidden && x.reactions && x.reactions.length) fields.reactions = x.reactions;
    if (hidden) return;
    for (const c of x.children || []) go(c, t, depth + 1, x.type === "SLOT" || (inSlot && x.type !== "INSTANCE"), within);
  };
  go(root, [], 0, false, null);
  return { layers, unread };
}
const short = (v) => (v === undefined ? null : v && typeof v === "object" ? JSON.stringify(v).slice(0, 300) : v);
// (`placed`: the root's own place compared too, for the layer on the screen; a clone stands elsewhere)
function differencesOf(a, b, placed) {
  const out = [], one = (l) => (l ? l.type + " " + l.name : null);
  for (let k = 0; k < Math.max(a.layers.length, b.layers.length); k++) {
    const p = a.layers[k], q = b.layers[k];
    // (past a layer that is not the same one, no pair can be trusted)
    if (!p || !q || p.type !== q.type || p.name !== q.name || p.depth !== q.depth) { out.unshift({ layer: (p || q).path, at: (p || q).at, field: "layer", from: one(p), to: one(q), inSlot: !!((p && p.inSlot) || (q && q.inSlot)) }); break; }
    for (const f of new Set([...Object.keys(p.fields), ...Object.keys(q.fields)])) {
      if (k === 0 && !placed && (f === "x" || f === "y")) continue;
      if (JSON.stringify(p.fields[f]) !== JSON.stringify(q.fields[f])) out.push({ layer: p.path, at: p.at, field: f, from: short(p.fields[f]), to: short(q.fields[f]), inSlot: p.inSlot });
    }
  }
  return out;
}

// (a property's name before "#": the id after it is each library's own)
const baseOf = (k) => k.replace(/#[^#]*$/, "");
// (what a field is bound to; an instance's bound properties by their base names)
const bindingOf = (x, f) => { const b = (x.boundVariables || {})[f] || null; return f === "componentProperties" && b ? Object.entries(b).map(([k, v]) => baseOf(k) + " " + (v && v.id)).sort() : b; };
// (properties set by key and read back → those that did not take, as differences)
async function setProps(node, want) {
  await W.setPropsBack(node, want);
  const lost = [];
  for (const [k, v] of Object.entries(want)) { const h = (node.componentProperties || {})[k]; if (!h || h.value !== v) lost.push({ layer: node.name, at: "", field: "property " + baseOf(k), from: v, to: h ? h.value : null }); }
  return lost;
}

// (a clone of `host` on the throwaway page, in the screen's mode context, as judgeScreen makes its own)
async function cloneOn(page, host) {
  const clone = host.clone(); page.appendChild(clone);
  const modes = {};
  for (let x = host.parent; x && x.type !== "DOCUMENT"; x = x.parent) for (const [c, m] of Object.entries(x.explicitVariableModes || {})) if (!(c in modes)) modes[c] = m;
  for (const [c, m] of Object.entries(modes)) if (!((clone.explicitVariableModes || {})[c])) { const col = await figma.variables.getVariableCollectionByIdAsync(c); if (col) clone.setExplicitVariableModeForCollection(col, m); }
  return clone;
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
// → [{ spot, on, at, held }], `held` each property's value; it throws on the first that cannot be read. `which`, the layers to read
const wholeOf = (root, side, which = () => true) => layersOf(root, true).filter(which).map(({ node, spot, path, at, hidden }) => {
  const held = { type: spot ? node.type : null }, on = path + (hidden ? ", hidden" : "");
  for (const f of TABLE) if (spot || !CARRIED.includes(f)) try { held[f] = bare(heldIn(node, f, !spot, side)); } catch (e) { throw new Error(on + " " + f + " cannot be read"); }
  return { spot, on, at, hidden, held };
});

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// (`mark`, all the differences as one short string, those past the eighth too. Where a layer outside the part stands and
// how it is sized is the layout's: another part picked beside it moves that before this one's turn comes)
const LAID = ["x", "y", "width", "height", "fillGeometry", "strokeGeometry"];
const markOf = (all) => { let h = 0x811c9dc5; for (const ch of JSON.stringify(all.filter((d) => d.at !== null || !LAID.includes(d.field)).map((d) => [d.at === null ? d.layer : d.at, d.field, d.from, d.to]))) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); };
// (the eight a row lists, the weightiest first: another layer, a binding or property gone, the rest of the part, then a size
// or place, then what moved around it)
const weight = (d) => (d.at === null ? 4 : d.field === "layer" ? 0 : /^(binding of |property |boundVariables)/.test(d.field) ? 1 : LAID.includes(d.field) ? 3 : 2);
function saidOf(j) {
  if (j.why) return { why: j.why };
  const more = j.all.length - MAX_DIFFS;
  return { ...(j.lost.length && { lost: j.lost.slice(0, MAX_DIFFS) }), ...(j.all.length && { differs: [...j.all].sort((a, b) => weight(a) - weight(b)).slice(0, MAX_DIFFS).map(({ layer, at, field, from, to }) => ({ layer, at, field, from: short(from), to: short(to) })), ...(more > 0 && { more }), mark: markOf(j.all) }) };
}
function placedAs(host, before, after) {
  const p = host.parent, a = before.layers[0].fields, b = after.layers[0].fields;
  return !(p && p.layoutMode && p.layoutMode !== "NONE" && host.layoutPositioning !== "ABSOLUTE" && (a.width !== b.width || a.height !== b.height));
}

return { MAX_DIFFS, OWN, COMPARED, TABLE, KNOWN, layersOf, wholeOf, same, setOf, nameOf, baseOf, bindingOf, shown, lookOf, lookNow, mainsIn, differencesOf, setProps, cloneOn, saidOf, placedAs };
