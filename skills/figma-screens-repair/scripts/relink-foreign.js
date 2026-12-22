// figma-screens-repair — scripts/relink-foreign.js (step 2, exact relinks: a component from another library)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js),
// relink-book.js (RELINK) and relink-look.js (LOOK): the audit's own finder (FCA.composedFrame) names each placed instance whose component is not the official library's. It is
// swapped for the official one of the same name only when Figma's own swap, tried on a throwaway clone, leaves all the
// screen shows the same. Anything else is offered with what would differ. A dry run unless `write`.
//   relinkForeign(screen, official, { write, sources, importMs }) →
//     { id, screen, swapped: [row], offered: [row], left?: { key, why }, dry | written, restored?, stop? }
// `official`: the official library's published components, [{ key, name, set: { key, name } | null }], name the variant's
// own ("Size=md, State=Default") in a set. `sources`: as the finder takes it, { components: Set of published keys }.
// row: { key, layer, id, from, to, why?, differs?: [{ layer, at, field, from, to }], candidates? }, at most eight
// differences, `at` as relink-look.js says it; `candidates` ({ name, key }), the components that share its name.
// `written`: whether any was swapped. `left`: an import that hung, or a write that missed; `restored` whether that one
// is back as it was, `stop` when it is not.

const said = RELINK.said;
const { MAX_DIFFS, OWN, COMPARED, setOf, nameOf, baseOf, lookOf, differencesOf, setProps, cloneOn } = LOOK;

// (the one official component of that name: the set's name and the same property=value pairs in any order, or the
// component's own name where neither is in a set)
const pairsOf = (name) => JSON.stringify(String(name).split(",").map((s) => s.trim()).sort());
function matchesOf(main, official) {
  const set = setOf(main);
  return official.filter((o) => (set ? !!o.set && o.set.name === set.name && pairsOf(o.name) === pairsOf(main.name) : !o.set && o.name === main.name));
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
// ---- the swap and its props, the same on the clone and on the screen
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
    else lost.push({ layer: node.name, at: "", field: "property " + p.base, from: p.value, to: null });
  }
  return [...lost, ...await setProps(node, want)];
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
    return { why, differs: all.slice(0, MAX_DIFFS).map(({ layer, at, field, from, to }) => ({ layer, at, field, from, to })), more: all.length - MAX_DIFFS };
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
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], { sources: (opts && opts.sources) || {} }))).filter((f) => f.kind === "foreign");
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
      if (matches.length !== 1) { offer(matches.length ? matches.length + " components of that name (" + matches.map((m) => m.key).join(", ") + ")" : "no component of that name", matches.length > 1 && { candidates: matches.map((m) => ({ name: nameOf(m, m.set), key: m.key })) }); continue; }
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
        if (!page) { page = W.throwaway(); }
        j = await judge(page, host, node, component, props, own);
      } catch (e) { j = { why: "not judged: " + said(e) }; }
      if (!j.before) { offer(j.why, j.differs && { differs: j.differs, ...(j.more > 0 && { more: j.more }) }); continue; }
      if (RELINK.kept(opts && opts.picks, "screen-foreign", row)) { offer(RELINK.KEPT); continue; }
      const holds = RELINK.holds(opts && opts.picks, node); if (holds) { offer(holds); continue; }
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

return { relinkForeign };
