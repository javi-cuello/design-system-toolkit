// figma-screens-repair — scripts/relink-detached.js (step 2, exact relinks: a frame detached from a component)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js),
// relink-book.js (RELINK) and relink-look.js (LOOK): the audit's own finder (FCA.composedFrame) names each frame Figma
// marks as detached. It is replaced by an instance of the component Figma says it came from, by key, only when a
// throwaway clone shows that nothing on the screen changes and nothing the frame holds is lost. Anything else is
// offered with why. A dry run unless `write`.
//   relinkDetached(screen, official, { write, importMs }) →
//     { id, screen, replaced: [row], offered: [row], left?: { key, why }, dry | written, restored?, stop? }
// `official`: the official library's published components, [{ key, name, set: { key, name } | null }].
// row: { key, layer, id, from, to, why?, differs?: [{ layer, field, from, to }] }, at most eight differences.
// `written`: whether any was replaced. `left`: an import that hung, or a write that missed; `restored` whether that
// frame is back as it was, `stop` when it is not.

const said = RELINK.said;
const { MAX_DIFFS, OWN, nameOf, baseOf, shown, fieldsOf, lookOf, differencesOf, setProps, cloneOn } = LOOK;
const same = (a, b) => JSON.stringify(shown(a)) === JSON.stringify(shown(b));

// (what the frame is to its parent, given to the instance and compared on it. Its axis sizing modes are what
// layoutSizing says in the parent's terms, so they are left to it)
const PLACED = [...OWN.filter((f) => !/AxisSizingMode$/.test(f)), "explicitVariableModes"];
const ownOf = (frame) => ({ fields: PLACED.filter((f) => frame[f] !== undefined), bound: [] });
// (the frame's own type differs by nature)
async function lookWith(parent, node, own) {
  const look = await lookOf(parent, node, own);
  for (const l of look.layers) if (l.id === node.id) l.type = "FRAME";
  return look;
}

// ---- the same layer on both sides
// every layer under a root, hidden ones too: its place by types and names, `nth` among those that share it in its parent
function layersOf(root, nested) {
  const out = [];
  const go = (x, place, spot, path, hidden) => {
    const seen = {};
    for (const c of x.children || []) {
      const one = c.type + " " + c.name, nth = (seen[one] = (seen[one] || 0) + 1);
      const l = { node: c, place: JSON.stringify([place, one]), spot: JSON.stringify([spot, one, nth]), path: path + " / " + c.name, hidden: hidden || c.visible === false };
      out.push(l);
      if (nested || c.type !== "INSTANCE") go(c, l.place, l.spot, l.path, l.hidden);
    }
  };
  go(root, "", "", root.name, false);
  return out;
}
// (each property's value as the frame's counterpart layer shows it: the layer the instance's own reference names, found
// in the frame where that place is one layer's on both sides. A nested instance's layers refer to its own properties, so
// they are not read. Layers that give one property two values settle nothing) → { want, why? }
async function valuesFrom(frame, instance) {
  const REFS = { characters: "TEXT", visible: "BOOLEAN", mainComponent: "INSTANCE_SWAP" }, want = {};
  const mine = layersOf(instance, false), theirs = layersOf(frame, false), props = instance.componentProperties || {};
  for (const l of mine) for (const [ref, key] of Object.entries(l.node.componentPropertyReferences || {})) {
    if (!REFS[ref] || !props[key] || props[key].type !== REFS[ref]) continue;
    const at = theirs.filter((t) => t.place === l.place);
    if (at.length !== 1 || mine.filter((t) => t.place === l.place).length !== 1) continue;
    let v = at[0].node[ref];
    if (ref === "mainComponent") { const m = await at[0].node.getMainComponentAsync(); if (!m) continue; v = m.id; }
    if (key in want && want[key] !== v) return { want, why: "its layers give the property " + baseOf(key) + " two values" };
    want[key] = v;
  }
  return { want };
}

// ---- what the look cannot show
// (kept only where the instance holds the same: a variable, a style, a note, an export setting, a lock, a mode)
const KEPT = ["fillStyleId", "strokeStyleId", "effectStyleId", "gridStyleId", "textStyleId", "annotations", "exportSettings", "layoutGrids", "locked", "explicitVariableModes"];
const PLACE = ["x", "y", "width", "height", "turn", "fillGeometry", "strokeGeometry"];
const empty = (v) => v === undefined || v === null || v === "" || v === false || (typeof v === "object" && !Object.keys(v).length);
// → what the frame holds that the instance would lose, or null
async function lossOf(frame, instance) {
  const there = new Map(layersOf(instance, true).map((l) => [l.spot, l.node]));
  const root = { node: frame, path: frame.name, hidden: false, root: true };
  for (const l of [root, ...layersOf(frame, true)]) {
    const a = l.node, b = l.root ? instance : there.get(l.spot), on = l.path + (l.hidden ? ", hidden" : "");
    if (!b) return on + " is not in the component";
    if (!l.root && (a.visible === false) !== (b.visible === false)) return on + " is not hidden the same in the component";
    if (l.hidden) {
      const missA = [], missB = [], p = fieldsOf(a, missA), q = fieldsOf(b, missB);
      if (missA.length || missB.length) return on + " cannot be read";
      const f = [...new Set([...Object.keys(p), ...Object.keys(q)])].find((k) => !PLACE.includes(k) && !same(p[k], q[k]));
      if (f) return on + " holds other " + (f === "characters" ? "words" : f) + " than the component";
    }
    for (const f of KEPT) {
      if (l.root && f === "explicitVariableModes") continue;
      const v = a[f];
      if (typeof v === "symbol") return on + " has a mixed " + f + ", which cannot be compared";
      if (!empty(v) && !same(v, b[f])) return on + " has its own " + f;
    }
    for (const [f, v] of Object.entries(a.boundVariables || {})) if (!empty(v) && !same(v, (b.boundVariables || {})[f])) return on + " has its own variable on " + f;
    if (!l.root && a.type === "INSTANCE") {
      const m = await a.getMainComponentAsync(), n = await b.getMainComponentAsync();
      if (!m || !n || m.id !== n.id) return on + " is another component";
      const values = (x) => Object.fromEntries(Object.entries(x.componentProperties || {}).map(([k, p]) => [k, p.value]));
      if (!same(values(a), values(b))) return on + " has its own properties";
    }
  }
  return null;
}

// ---- the replacement, the same on the clone and on the screen
// The instance put at the frame's index, given what the frame is to its parent. The frame is hidden first, never
// removed here: a hidden layer takes no room in auto layout, so the parent can be read as it will be. `made.instance` is
// set at once, since Figma places a new instance on the open page. → the properties that did not take, as differences
async function putIn(frame, component, made) {
  const parent = frame.parent, index = parent.children.findIndex((c) => c.id === frame.id);
  const auto = !!parent.layoutMode && parent.layoutMode !== "NONE", flow = auto && frame.layoutPositioning !== "ABSOLUTE";
  const i = made.instance = component.createInstance();
  const set = (f) => { if (frame[f] !== undefined && !same(i[f], frame[f])) i[f] = frame[f]; };
  const { want, why } = await valuesFrom(frame, i);
  if (why) throw new Error(why);
  frame.visible = false;
  parent.insertChild(index, i);
  const lost = await setProps(i, want);
  set("name");
  if (i.visible === false) i.visible = true;
  if (auto) for (const f of ["layoutPositioning", "layoutAlign", "layoutGrow"]) set(f);
  for (const f of ["constraints", "minWidth", "maxWidth", "minHeight", "maxHeight"]) set(f);
  if (frame.explicitVariableModes !== undefined) await W.setValue(i, "explicitVariableModes", frame.explicitVariableModes);
  for (const f of ["layoutSizingHorizontal", "layoutSizingVertical"]) set(f);
  // (only an axis the frame holds fixed: a resize pins the axis it changes, figma-fact:resize-pins-fixed-sizing)
  const fixed = (f) => frame[f] === undefined || frame[f] === "FIXED";
  const w = fixed("layoutSizingHorizontal") ? frame.width : i.width, h = fixed("layoutSizingVertical") ? frame.height : i.height;
  if (w !== i.width || h !== i.height) i.resize(w, h);
  if (!flow) { set("x"); set("y"); }
  return lost;
}
const plain = (all) => all.slice(0, MAX_DIFFS).map(({ layer, field, from, to }) => ({ layer, field, from, to }));

// One component tried on a clone of the frame's parent → { same: true, loses } | { differs } | { unjudged: why }
async function trial(page, node, component, own, before) {
  const parent = node.parent, clone = await cloneOn(page, parent), made = {};
  try {
    const twin = W.at(clone, W.pathOf(parent, node));
    if (!twin || twin.type !== "FRAME") return { unjudged: "its clone has no such layer" };
    // (a clone that shows something else before the change judges another screen)
    const start = await lookWith(clone, twin, own), off = differencesOf(before, start, false)[0];
    if (start.unread.length || off) return { unjudged: "a clone does not show the same before the change (" + (start.unread[0] || off.layer + " " + off.field) + ")" };
    const lost = await putIn(twin, component, made);
    if (lost.length) return { differs: plain(lost) };
    const now = await lookWith(clone, made.instance, own);
    if (now.unread.length) return { unjudged: now.unread[0] + " cannot be read on the instance" };
    const all = differencesOf(before, now, false);
    if (all.length) return { differs: plain(all) };
    const loses = await lossOf(node, made.instance);
    twin.remove();
    const end = await lookWith(clone, made.instance, own), late = differencesOf(before, end, false);
    if (end.unread.length || late.length) return end.unread.length ? { unjudged: end.unread[0] + " cannot be read once the frame is gone" } : { differs: plain(late) };
    return { same: true, loses };
  } finally {
    for (const x of [made.instance, clone]) if (x) { try { if (!x.removed) x.remove(); } catch (e) { /* the page goes with it */ } }
  }
}

// ---- what is offered before any trial
const linksOf = (x) => (x.reactions && x.reactions.length ? x.reactions : null);
function targetsOf(page) {
  const out = new Set();
  const go = (v) => { if (Array.isArray(v)) v.forEach(go); else if (v && typeof v === "object") for (const [k, y] of Object.entries(v)) { if (k === "destinationId" && y) out.add(y); else go(y); } };
  for (const x of page.findAll(() => true)) { const r = linksOf(x); if (r) go(r); }
  return out;
}
function refusedBy(node, targets) {
  let page = null;
  for (let x = node.parent; x; x = x.parent) { if (x.type === "INSTANCE") return "inside an instance, whose layers are its component's"; if (x.type === "PAGE") page = x; }
  if (node.parent.layoutMode === "GRID") return "in a grid, whose cells this step does not set";
  if (node.boundVariables && node.boundVariables.visible) return "its visibility is bound to a variable, which this step cannot hold while it replaces it";
  const inside = node.findAll(() => true);
  if (inside.some((x) => x.detachedInfo)) return "holds another detached frame: replace that one first";
  const linked = [node, ...inside].find(linksOf);
  if (linked) return "a prototype link starts at " + (linked === node ? node.name : node.name + " / " + linked.name) + ", which the replacement may lose";
  const aimed = targets(page), hit = [node, ...inside].find((x) => aimed.has(x.id));
  return hit ? "a prototype link elsewhere on the page points at " + hit.name + ", whose id would go" : null;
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
  const found = (await FCA.composedFrame(screen, [], {})).findings.filter((f) => f.kind === "detached" && f.by === "figma" && !f.root);
  const end = {}, aims = new Map();
  const targets = (p) => { if (!aims.has(p.id)) aims.set(p.id, targetsOf(p)); return aims.get(p.id); };
  let page = null, halted = null, any = false;
  return RELINK.account(screen, key, "replaced", found, async (book) => {
  const imported = RELINK.importer((k) => figma.importComponentByKeyAsync(k), ms, "component");
  // (the one component a clone proves, every other the mark names proved to look otherwise) → { component, before } | { why, differs? }
  const proven = async (node, candidates, row) => {
    const parent = node.parent, own = ownOf(node), before = await lookWith(parent, node, own), many = candidates.length > 1;
    if (before.unread.length) return { why: "not judged: " + before.unread[0] + " cannot be read" };
    const matches = [], misses = [];
    for (const c of candidates) {
      const name = nameOf(c, c.set), at = many ? name + ": " : "";
      if (RELINK.over()) { halted = RELINK.LATE; return { why: halted }; }
      const got = await imported(c.key);
      if (got.hung) end.left = { key, why: got.why };
      if (!got.value) return { why: at + got.why };
      if (!page) { page = figma.createPage(); page.name = W.THROWAWAY; }
      const t = await trial(page, node, got.value, own, before);
      if (t.unjudged) return { why: "not judged: " + at + t.unjudged };
      if (t.same) matches.push({ name, component: got.value, loses: t.loses }); else misses.push({ name, differs: t.differs });
      if (matches.length > 1) return { why: "more than one variant looks the same (" + matches.map((m) => m.name).join(", ") + ")" };
    }
    // (none of a set's variants: the first difference of each, never the nearest one picked)
    if (!matches.length) return many ? { why: "none of the " + candidates.length + " variants looks the same", differs: misses.slice(0, MAX_DIFFS).map((m) => ({ variant: m.name, ...m.differs[0] })) } : { why: "the component does not look the same", differs: misses[0].differs };
    row.to = matches[0].name;
    return matches[0].loses ? { why: matches[0].loses + ", which the replacement would lose" } : { component: matches[0].component, before, own };
  };
  try {
    for (const f of found) {
      const row = { key, layer: f.path, id: f.id, from: null, to: null };
      const offer = (why, more) => book.offer(f, { ...row, why, ...more });
      if (!halted && RELINK.over()) halted = RELINK.LATE;
      if (halted) { offer(halted); continue; }
      let node = null, j = null;
      try {
        node = await figma.getNodeByIdAsync(f.id).catch(() => null) || screen.findOne((x) => x.id === f.id);
        if (!node) { offer("not judged: the layer can no longer be found"); continue; }
        row.from = node.name;
        const { candidates, why } = namedBy(node.detachedInfo, official);
        if (candidates) row.to = candidates.length === 1 ? nameOf(candidates[0], candidates[0].set) : candidates[0].set.name;
        const refused = why || refusedBy(node, targets);
        if (refused) { offer(refused); continue; }
        j = await proven(node, candidates, row);
      } catch (e) { j = { why: "not judged: " + said(e) }; }
      if (!j.component) { offer(j.why, j.differs && { differs: j.differs }); continue; }
      if (!write) { book.done(f, row); continue; }
      // (the write: the same steps, read back against the look taken before; the frame goes only once it is equal)
      const parent = node.parent, order = parent.children.map((c) => c.id).join(), made = {};
      let gone = false;
      const check = async (what) => {
        const now = await lookWith(parent, made.instance, j.own), d = differencesOf(j.before, now, true)[0];
        if (now.unread.length || d) throw new Error("not the same " + what + " (" + (d ? d.layer + " " + d.field : now.unread[0]) + ")");
      };
      try {
        const lost = (await putIn(node, j.component, made))[0];
        if (lost) throw new Error("not the same once replaced (" + lost.layer + " " + lost.field + ")");
        const m = await made.instance.getMainComponentAsync();
        if (!m || m.id !== j.component.id) throw new Error("not the same once replaced (its component)");
        await check("once replaced");
        const loses = await lossOf(node, made.instance);
        if (loses) throw new Error("not the same once replaced (" + loses + ")");
        node.remove(); gone = true;
        await check("once the frame was gone");
        book.done(f, row); any = true;
      } catch (e) {
        let back = false;
        if (!gone) try {
          if (made.instance) made.instance.remove();
          if (node.visible === false) node.visible = true;
          const now = await lookWith(parent, node, j.own);
          back = !now.unread.length && !differencesOf(j.before, now, true).length && parent.children.map((c) => c.id).join() === order;
        } catch (err) { back = false; }
        const why = row.layer + ": " + said(e) + (back ? ", the frame left as it was" : ", and not back as it was");
        end.left = { key, why }; end.restored = back; if (!back) end.stop = true;
        offer(why); halted = "not reached: the write of another frame on this screen missed";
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

return { relinkDetached };
