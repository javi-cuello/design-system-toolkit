// figma-screens-repair — scripts/relink-foreign.js (step 2, exact relinks: a component from another library)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js)
// and relink-book.js (RELINK): the
// audit's own finder (FCA.composedFrame) names each placed instance whose component is not the official library's. It is
// swapped for the official one of the same name only when Figma's own swap, tried on a throwaway clone, leaves all the
// screen shows the same. Anything else is offered with what would differ. A dry run unless `write`.
//   relinkForeign(screen, official, { write, sources, importMs }) →
//     { id, screen, swapped: [row], offered: [row], left?: { key, why }, dry | written, restored?, stop? }
// `official`: the official library's published components, [{ key, name, set: { key, name } | null }], name the variant's
// own ("Size=md, State=Default") in a set. `sources`: as the finder takes it, { components: Set of published keys }.
// row: { key, layer, id, from, to, why?, differs?: [{ layer, field, from, to }] }, at most eight differences.
// `written`: whether any was swapped. `left`: an import that hung, or a write that missed; `restored` whether that one
// is back as it was, `stop` when it is not.

const MAX_DIFFS = 8;
const setOf = (c) => (c && c.parent && c.parent.type === "COMPONENT_SET" ? c.parent : null);
const nameOf = (c, set) => (set ? set.name + " / " + c.name : c.name);
const said = RELINK.said;

// (the one official component of that name: the set's name and the same property=value pairs in any order, or the
// component's own name where neither is in a set)
const pairsOf = (name) => JSON.stringify(String(name).split(",").map((s) => s.trim()).sort());
function matchesOf(main, official) {
  const set = setOf(main);
  return official.filter((o) => (set ? !!o.set && o.set.name === set.name && pairsOf(o.name) === pairsOf(main.name) : !o.set && o.name === main.name));
}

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
async function lookOf(root, target, own) {
  const layers = [], unread = [];
  const go = async (x, trail, depth, inSlot) => {
    const hidden = x.visible === false;
    if (hidden && !inSlot) return;
    const t = [...trail, x.name], path = t.join(" / "), miss = [];
    const fields = hidden ? { visible: false } : fieldsOf(x, miss);
    if (inSlot && x.type === "INSTANCE" && x.id !== target.id) { const m = await x.getMainComponentAsync().catch(() => null); if (m) fields.component = m.id; else miss.push("component"); }
    if (own && x.id === target.id) {
      for (const f of own.fields) { let v; try { v = x[f]; } catch (e) { v = undefined; } if (v === undefined) miss.push(f); else fields[f] = shown(v); }
      for (const f of own.bound) fields["binding of " + f] = (x.boundVariables || {})[f] || null;
    }
    for (const f of miss) unread.push(path + " " + f);
    layers.push({ path, depth, type: x.type, name: x.name, inSlot, fields });
    if (inSlot && !hidden && x.reactions && x.reactions.length) fields.reactions = x.reactions;
    if (hidden) return;
    for (const c of x.children || []) await go(c, t, depth + 1, x.type === "SLOT" || (inSlot && x.type !== "INSTANCE"));
  };
  await go(root, [], 0, false);
  return { layers, unread };
}
// (what the screen set on the instance itself: of OWN the fields Figma lists, and each binding that is not its
// component's → { fields, bound })
function ownOf(node, main) {
  const set = new Set((node.overrides || []).filter((o) => o.id === node.id).flatMap((o) => o.overriddenFields || []));
  const a = node.boundVariables || {}, b = main.boundVariables || {}, unlike = (f) => JSON.stringify(a[f] || null) !== JSON.stringify(b[f] || null);
  return { fields: OWN.filter((f) => set.has(f)), bound: set.has("boundVariables") ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(unlike) : [] };
}
// (what the screen set on the instance that the look above does not compare → why, or null. Figma's own lists say it: the
// instance's and each one's nested in it, a slot's content aside, which is compared as layers. A hidden layer shows
// nothing, so all it lists but its own hiding is unseen. A prototype link is read too, on the instance itself)
function unseenOn(node, main) {
  const at = new Map(), lists = [];
  const go = (x, path, hidden) => {
    at.set(x.id, { path, hidden, shut: hidden || x.visible === false });
    if (x.type === "INSTANCE") lists.push(...(x.overrides || []));
    for (const c of x.children || []) { if (x.type === "SLOT") at.set(c.id, null); else go(c, path + " / " + c.name, hidden || x.visible === false); }
  };
  go(node, node.name, false);
  const links = node.reactions || [];
  if (links.length && JSON.stringify(links) !== JSON.stringify(main.reactions || [])) return "the screen set a prototype link on " + node.name + ", which the swap may lose";
  const inSlot = (id) => { for (let x = node.findOne((y) => y.id === id); x && x.id !== node.id; x = x.parent) if (at.has(x.id) && at.get(x.id) === null) return true; return false; };
  for (const o of lists) {
    const l = at.get(o.id);
    if (!l && inSlot(o.id)) continue;
    const lost = (o.overriddenFields || []).filter((f) => !l || (l.shut ? l.hidden || f !== "visible" : !COMPARED.includes(f) && !(o.id === node.id && (f === "boundVariables" || OWN.includes(f)))));
    if (lost.length) return "the screen set " + lost.join(", ") + " on " + (l ? l.path + (l.shut ? ", hidden" : "") : "a layer that cannot be found") + ", which the swap may lose unseen";
  }
  return null;
}
const short = (v) => (v === undefined ? null : v && typeof v === "object" ? JSON.stringify(v).slice(0, 300) : v);
// (`placed`: the root's own place compared too, for the layer on the screen; a clone stands elsewhere)
function differencesOf(a, b, placed) {
  const out = [], one = (l) => (l ? l.type + " " + l.name : null);
  for (let k = 0; k < Math.max(a.layers.length, b.layers.length); k++) {
    const p = a.layers[k], q = b.layers[k];
    // (past a layer that is not the same one, no pair can be trusted)
    if (!p || !q || p.type !== q.type || p.name !== q.name || p.depth !== q.depth) { out.unshift({ layer: (p || q).path, field: "layer", from: one(p), to: one(q), inSlot: !!((p && p.inSlot) || (q && q.inSlot)) }); break; }
    for (const f of new Set([...Object.keys(p.fields), ...Object.keys(q.fields)])) {
      if (k === 0 && !placed && (f === "x" || f === "y")) continue;
      if (JSON.stringify(p.fields[f]) !== JSON.stringify(q.fields[f])) out.push({ layer: p.path, field: f, from: short(p.fields[f]), to: short(q.fields[f]), inSlot: p.inSlot });
    }
  }
  return out;
}

// ---- the swap and its props, the same on the clone and on the screen
// (a property's name before "#": the id after it is each library's own)
const baseOf = (k) => k.replace(/#[^#]*$/, "");
function propsOf(node, main) {
  let defs = null; try { defs = (setOf(main) || main).componentPropertyDefinitions || null; } catch (e) { defs = null; }
  return Object.entries(node.componentProperties || {}).map(([key, p]) => ({ key, base: baseOf(key), type: p.type, value: p.value, def: defs && defs[key] ? defs[key].defaultValue : undefined }));
}
// (a swap keeps the instance's own name, fills and size and brings the new component's layers: figma-fact:swap-replaces-children)
// → the properties the swap could not keep, as differences
async function swapTo(node, component, props) {
  node.swapComponent(component);
  const now = Object.entries(node.componentProperties || {}), want = {}, lost = [];
  for (const p of props) {
    // (a slot's content is compared as layers, never set as a value)
    if (p.type === "SLOT") continue;
    // (one at its old component's default was never the screen's: the official one's own default stands, and the look judges it)
    if (p.def !== undefined && p.value === p.def) continue;
    const same = now.filter(([k, v]) => baseOf(k) === p.base && v.type === p.type);
    if (same.length === 1) want[same[0][0]] = p.value;
    else lost.push({ layer: node.name, field: "property " + p.base, from: p.value, to: null });
  }
  await W.setPropsBack(node, want);
  for (const [k, v] of Object.entries(want)) { const h = (node.componentProperties || {})[k]; if (!h || h.value !== v) lost.push({ layer: node.name, field: "property " + baseOf(k), from: v, to: h ? h.value : null }); }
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
// Figma's own swap on a clone → { why, differs? }, or { before } when all the screen shows is the same.
async function judge(page, host, node, component, props, own) {
  const before = await lookOf(host, node, own);
  if (before.unread.length) return { why: "not judged: " + before.unread[0] + " cannot be read" };
  const clone = await cloneOn(page, host);
  try {
    const twin = W.at(clone, W.pathOf(host, node));
    if (!twin || twin.type !== "INSTANCE") return { why: "not judged: its clone has no such layer" };
    // (a clone that shows something else before the swap judges another screen)
    const start = await lookOf(clone, twin, own), off = differencesOf(before, start, false)[0];
    if (start.unread.length || off) return { why: "not judged: a clone does not show the same before the swap (" + (start.unread[0] || off.layer + " " + off.field) + ")" };
    const lost = await swapTo(twin, component, props), after = await lookOf(clone, twin, own);
    if (after.unread.length) return { why: "not judged: " + after.unread[0] + " cannot be read after the swap" };
    const all = [...lost, ...differencesOf(before, after, false)];
    if (!all.length) return { before };
    const why = all.some((d) => d.inSlot) ? "holds slot content the swap does not keep the same" : host !== node ? "nested inside another instance, and the swap changes what it shows" : "the swap changes what the screen shows";
    return { why, differs: all.slice(0, MAX_DIFFS).map(({ layer, field, from, to }) => ({ layer, field, from, to })) };
  } finally { try { clone.remove(); } catch (e) { /* the page goes with it */ } }
}

// (the outermost instance around a layer, itself where none; `slot`: false where the nearest one holds it as its own
// layer, not in a slot)
function hostOf(node) {
  let host = node, slot = null;
  for (let x = node.parent; x && x.type !== "PAGE"; x = x.parent) { if (slot === null && (x.type === "SLOT" || x.type === "INSTANCE")) slot = x.type === "SLOT"; if (x.type === "INSTANCE") host = x; }
  return { host, slot: slot !== false };
}

async function relinkForeign(screen, official, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-foreign|" + screen.id;
  const found = (await FCA.composedFrame(screen, [], { sources: (opts && opts.sources) || {} })).findings.filter((f) => f.kind === "foreign");
  const end = {};
  let page = null, halted = null, any = false;
  return RELINK.account(screen, key, "swapped", found, async (book) => {
  const imported = RELINK.importer((k) => figma.importComponentByKeyAsync(k), ms, "component");
  try {
    // (innermost first: a swap around a layer can give that layer another id)
    for (const f of [...found].reverse()) {
      const row = { key, layer: f.path, id: f.id, from: f.name, to: null };
      const offer = (why, more) => book.offer(f, { ...row, why, ...more });
      if (f.what !== "component") { offer("a foreign variable or text style: not swapped by this step"); continue; }
      if (!halted && RELINK.over()) halted = RELINK.LATE;
      if (halted) { offer(halted); continue; }
      let node = null, main = null;
      try {
        node = await figma.getNodeByIdAsync(f.id).catch(() => null) || screen.findOne((x) => x.id === f.id);
        main = node ? await node.getMainComponentAsync() : null;
      } catch (e) { main = null; }
      if (!main) { offer("not judged: its component cannot be read"); continue; }
      row.from = nameOf(main, setOf(main));
      const matches = matchesOf(main, official);
      if (matches.length !== 1) { offer(matches.length ? matches.length + " components of that name (" + matches.map((m) => m.key).join(", ") + ")" : "no component of that name"); continue; }
      row.to = nameOf(matches[0], matches[0].set);
      const { host, slot } = hostOf(node);
      if (!slot) { offer("nested inside another instance, not in a slot of it"); continue; }
      let unseen; try { unseen = unseenOn(node, main); } catch (e) { unseen = "not judged: " + said(e); }
      if (unseen) { offer(unseen); continue; }
      const got = await imported(matches[0].key);
      if (got.hung) end.left = { key, why: got.why };
      if (!got.value) { offer(got.why); continue; }
      const component = got.value;
      let j, props, own;
      try {
        props = propsOf(node, main); own = ownOf(node, main);
        if (!page) { page = figma.createPage(); page.name = W.THROWAWAY; }
        j = await judge(page, host, node, component, props, own);
      } catch (e) { j = { why: "not judged: " + said(e) }; }
      if (!j.before) { offer(j.why, j.differs && { differs: j.differs }); continue; }
      if (!write) { book.done(f, row); continue; }
      // (the write: the same swap, read back against the look taken before it. A miss is swapped back and ends the screen)
      try {
        const lost = await swapTo(node, component, props), now = await lookOf(host, node, own), m = await node.getMainComponentAsync();
        const d = [...lost, ...differencesOf(j.before, now, true)][0];
        if (!m || m.id !== component.id || now.unread.length || d) throw new Error("not the same once swapped (" + (d ? d.layer + " " + d.field : now.unread[0] || "its component") + ")");
        book.done(f, row); any = true;
      } catch (e) {
        let back = false;
        try {
          const m = await node.getMainComponentAsync();
          if (!m || m.id !== main.id) node.swapComponent(main);
          await W.setPropsBack(node, Object.fromEntries(props.filter((p) => p.type !== "SLOT").map((p) => [p.key, p.value])));
          const now = await lookOf(host, node, own), held = node.componentProperties || {}, is = await node.getMainComponentAsync();
          back = !!is && is.id === main.id && !now.unread.length && !differencesOf(j.before, now, true).length && props.every((p) => p.type === "SLOT" || (held[p.key] && held[p.key].value === p.value));
        } catch (err) { back = false; }
        const why = row.layer + ": " + said(e) + (back ? ", swapped back" : ", and not back as it was");
        end.left = { key, why }; end.restored = back; if (!back) end.stop = true;
        offer(why); halted = "not reached: the write of another instance on this screen missed";
      }
    }
  } finally {
    if (page) { try { page.remove(); } catch (e) { await W.sweep(); } }
    // (the walk keeps a screen's instances once read)
    if (write) W.forget(screen.id);
  }
  return { ...end, ...(write ? { written: any } : { dry: true }) };
  });
}

return { relinkForeign, matchesOf, lookOf, differencesOf };
