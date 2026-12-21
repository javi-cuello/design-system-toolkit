// figma-screens-repair — scripts/relink-foreign.js (step 2, exact relinks: a component from another library)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js): the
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

const MAX_DIFFS = 8, SPARE_MS = 10000;
const setOf = (c) => (c && c.parent && c.parent.type === "COMPONENT_SET" ? c.parent : null);
const nameOf = (c, set) => (set ? set.name + " / " + c.name : c.name);
const said = (e) => String((e && e.message) || e).slice(0, 160);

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
const UNSEEN = ["boundVariables", "textStyleId", "fillStyleId", "hyperlink"];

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
// `target`, the instance being swapped, is the one whose component is meant to change)
async function lookOf(root, target) {
  const layers = [], unread = [];
  const go = async (x, trail, depth, inSlot) => {
    const hidden = x.visible === false;
    if (hidden && !inSlot) return;
    const t = [...trail, x.name], path = t.join(" / "), miss = [];
    const fields = hidden ? { visible: false } : fieldsOf(x, miss);
    if (inSlot && x.type === "INSTANCE" && x.id !== target.id) { const m = await x.getMainComponentAsync().catch(() => null); if (m) fields.component = m.id; else miss.push("component"); }
    for (const f of miss) unread.push(path + " " + f);
    layers.push({ path, depth, type: x.type, name: x.name, inSlot, fields });
    if (hidden) return;
    for (const c of x.children || []) await go(c, t, depth + 1, x.type === "SLOT" || (inSlot && x.type !== "INSTANCE"));
  };
  await go(root, [], 0, false);
  return { layers, unread };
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
    const same = now.filter(([k, v]) => baseOf(k) === p.base && v.type === p.type);
    if (same.length === 1) want[same[0][0]] = p.value;
    else if (p.def === undefined || p.value !== p.def) lost.push({ layer: node.name, field: "property " + p.base, from: p.value, to: null });
  }
  await W.setPropsBack(node, want);
  for (const [k, v] of Object.entries(want)) { const h = (node.componentProperties || {})[k]; if (!h || h.value !== v) lost.push({ layer: node.name, field: "property " + baseOf(k), from: v, to: h ? h.value : null }); }
  return lost;
}

// (an import by key can hang where the file has not enabled the library, as a variable's does (relink.js), so it is
// held to a time)
async function importComponent(key, ms) {
  let timer; const late = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error("timed out"), { late: true })), ms); });
  try { return await Promise.race([figma.importComponentByKeyAsync(key), late]); } finally { clearTimeout(timer); }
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
async function judge(page, host, node, component, props) {
  const before = await lookOf(host, node);
  if (before.unread.length) return { why: "not judged: " + before.unread[0] + " cannot be read" };
  const clone = await cloneOn(page, host);
  try {
    const twin = W.at(clone, W.pathOf(host, node));
    if (!twin || twin.type !== "INSTANCE") return { why: "not judged: its clone has no such layer" };
    // (a clone that shows something else before the swap judges another screen)
    const start = await lookOf(clone, twin), off = differencesOf(before, start, false)[0];
    if (start.unread.length || off) return { why: "not judged: a clone does not show the same before the swap (" + (start.unread[0] || off.layer + " " + off.field) + ")" };
    const lost = await swapTo(twin, component, props), after = await lookOf(clone, twin);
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

const HUNG = "the library's component could not be imported: enable the library in this file (Assets → Libraries), then run again";
async function relinkForeign(screen, official, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-foreign|" + screen.id;
  const found = (await FCA.composedFrame(screen, [], { sources: (opts && opts.sources) || {} })).findings.filter((f) => f.kind === "foreign");
  const swapped = [], offered = [], imported = new Map(), end = {};
  let page = null, halted = null, hung = false;
  try {
    // (innermost first: a swap around a layer can give that layer another id)
    for (const f of [...found].reverse()) {
      const row = { key, layer: f.path, id: f.id, from: f.name, to: null };
      const offer = (why, more) => offered.unshift({ ...row, why, ...more });
      if (f.what !== "component") { offer("a foreign variable or text style: not swapped by this step"); continue; }
      if (!halted && globalThis.__toolkitDeadline && Date.now() > globalThis.__toolkitDeadline - SPARE_MS) halted = "not reached in the call's time: run again";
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
      const k = matches[0].key;
      if (!imported.has(k)) {
        // (one import that hung means the library is not enabled: no other is waited for)
        if (hung) { offer(HUNG); continue; }
        try { imported.set(k, await importComponent(k, ms)); }
        catch (e) { if (e && e.late) { hung = true; end.left = { key, why: HUNG }; offer(HUNG); } else offer("could not be imported: " + said(e)); continue; }
      }
      const component = imported.get(k);
      let j, props;
      try {
        props = propsOf(node, main);
        if (!page) { page = figma.createPage(); page.name = W.THROWAWAY; }
        j = await judge(page, host, node, component, props);
      } catch (e) { j = { why: "not judged: " + said(e) }; }
      if (!j.before) { offer(j.why, j.differs && { differs: j.differs }); continue; }
      if (!write) { swapped.unshift(row); continue; }
      // (the write: the same swap, read back against the look taken before it. A miss is swapped back and ends the screen)
      try {
        const lost = await swapTo(node, component, props), now = await lookOf(host, node), m = await node.getMainComponentAsync();
        const d = [...lost, ...differencesOf(j.before, now, true)][0];
        if (!m || m.id !== component.id || now.unread.length || d) throw new Error("not the same once swapped (" + (d ? d.layer + " " + d.field : now.unread[0] || "its component") + ")");
        swapped.unshift(row);
      } catch (e) {
        let back = false;
        try {
          const m = await node.getMainComponentAsync();
          if (!m || m.id !== main.id) node.swapComponent(main);
          await W.setPropsBack(node, Object.fromEntries(props.filter((p) => p.type !== "SLOT").map((p) => [p.key, p.value])));
          const now = await lookOf(host, node), held = node.componentProperties || {}, is = await node.getMainComponentAsync();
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
  return { id: screen.id, screen: screen.name, swapped, offered, ...end, ...(write ? { written: swapped.length > 0 } : { dry: true }) };
}

return { relinkForeign, matchesOf, lookOf, differencesOf };
