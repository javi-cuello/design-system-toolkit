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
  "componentProperties", "characters", "styledTextSegments", "textRanges", "fontName", "fontSize", "textCase", "textDecoration", "textDecorationStyle", "textDecorationOffset", "textDecorationThickness",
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
      for (const f of own.bound) fields["binding of " + f] = (x.boundVariables || {})[f] || null;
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

return { MAX_DIFFS, OWN, COMPARED, setOf, nameOf, baseOf, shown, lookOf, lookNow, mainsIn, differencesOf, setProps, cloneOn, saidOf, placedAs };
