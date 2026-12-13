// figma-screens-repair — scripts/repair.js
// The repair of a product file's screens in place: on each screen, Figma's own reset made exactly as the screens judge
// makes it on its throwaway clone (tools/shared/screens-walk.js resetAs, carried in as W), so the screen ends as the
// clone did, field for field. The body of a function with figma, OVERRIDES (tools/shared/overrides.mjs) and W in
// scope; it returns its parts.
//
//   repairScreen(screen, opts) one screen: the judge's verdicts and plan (W.judgeScreen, W.planOf), its hash, and the
//                    snapshot it would take; dry, the visible reverts and the stale touches; with { write: true, hash }
//                    (the hash of the plan the person approved), the snapshot kept on the file, the reset, every field
//                    but the reverts and the stale touches put back, and a read back held to the plan, else everything
//                    restored and the run stopped. A snapshot a write left is restored first, on the next run.
//   distinct(rows)   the rows' reverts as distinct changes (OVERRIDES.distinctCount): the same change on copied
//                    screens is one
//
// Revert and report (the user, 2026-12-13): every change no property allows is reverted to what the component and its
// props give, and each one that looks different is reported. Every other listed field, whether or not it is seen, is
// put back as it was.

const { FAITHFUL, BOUND, PAINT_BINDINGS, BINDABLE, SIZING, rounded, distinctCount } = OVERRIDES;
// bindings with no setBoundVariable on them: a listed layer holding one is left to a step by hand
const NEVER_BOUND = ["componentProperties", "textRangeFills"];
// where a write's snapshot is kept until it is read back: the file's root, keyed by screen id, so neither a screen
// instance's own reset nor another plugin's id loses it
const NS = "screens_repair"; // (Figma allows only letters, digits, _ and . in a shared plugin data namespace; a hyphen threw live, 2026-12-13)
const kept = { get: (id) => figma.root.getSharedPluginData(NS, id), set: (id, v) => figma.root.setSharedPluginData(NS, id, v) };

// a value in a few characters, for a row's from → to
const brief = (v) => { const j = JSON.stringify(v); return j === undefined ? "?" : j.length > 60 ? j.slice(0, 59) + "…" : j; };
// a plan's fingerprint (FNV-1a of its entries), for the write to hold to the dry run the person approved: each
// entry's own value on the screen and its verdict too, so any edit after the dry run refuses the write
const hashOf = (plan) => { let h = 0x811c9dc5; for (const ch of JSON.stringify(plan.entries.map((e) => [e.id, e.field, e.cls, e.verdict, e.now, e.expected]))) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };

// The snapshot of a screen: every instance's component and props, and every field any instance lists, templates'
// lists too, whatever it sets, with what setting it back needs (a binding per number field, a size's sizing modes
// after it, a text's autoRename), each tied to its plan entry (`of`). → { instances, fields } or { why } where one
// cannot be set back faithfully, never cleared silently.
// What putting one listed field back needs, taken into `fields` as it is now, the one rule for the full write and
// the one-by-one write's swapped instance: the field (a binding key by key, a text styled in parts whole), a size's
// sizing modes after it, a bindable number's binding beside it, a text's autoRename. → a reason the field cannot be
// set back faithfully, or null.
function snapshotEntry(x, e, plan, fields) {
  const of = e.id + "|" + e.field;
  const take = (x, f, of) => { if (!fields.some((q) => q.id === x.id && q.f === f)) fields.push({ id: x.id, name: x.name, f, v: W.readValue(x, f), of }); };
  try {
    if (e.field === "boundVariables") {
      const keys = new Set([...Object.keys(x.boundVariables || {}), ...Object.keys((e.expected && typeof e.expected === "object" && e.expected) || {})]);
      // (a key Figma's setBoundVariable refuses on this node is never set: the read back holds the whole binding)
      for (const k of keys) if (!PAINT_BINDINGS.includes(k)) { if (NEVER_BOUND.includes(k)) return { why: x.name + "'s " + k + " binding cannot be set back" }; if (OVERRIDES.bindableOn(x, k)) take(x, BOUND + k, of); }
      return null;
    }
    if (!FAITHFUL.includes(e.field) && e.field !== "styledTextSegments") return { why: x.name + "'s " + e.field + " cannot be set back faithfully" };
    if (x.type === "TEXT") {
      if ("autoRename" in x) take(x, "autoRename", of);
      // (a text styled in parts, a bold word: its words and every range kept whole, never one field flattened over
      // them; a change the write reverts on such a text would be undone by putting its ranges back, so that one is
      // left to a step by hand)
      let ranges = null; try { ranges = W.readValue(x, "textRanges"); } catch (err) { ranges = null; }
      if (!ranges) return { why: x.name + "'s text ranges cannot be read" };
      if (ranges.ranges.length > 1 && (e.field === "characters" || e.field === "styledTextSegments" || OVERRIDES.TEXT_RANGES.includes(e.field))) {
        if (plan.entries.some((p) => p.id === x.id && p.cls === "judged" && p.verdict === "real" && (p.field === "characters" || OVERRIDES.TEXT_RANGES.includes(p.field))))
          return { why: x.name + " is styled in parts and its " + e.field + " is reverted: putting its ranges back would undo the revert" };
        if (!fields.some((f) => f.id === x.id && f.f === "textRanges")) fields.push({ id: x.id, name: x.name, f: "textRanges", v: ranges, of: x.id + "|textRanges" });
        return null;
      }
    }
    take(x, e.field, of);
    if (e.field === "width" || e.field === "height") for (const m of SIZING) if (m in x && x[m] !== undefined) take(x, m, of);
    if (BINDABLE.includes(e.field)) take(x, BOUND + e.field, of);
    return null;
  } catch (err) { return { why: (x.name || "a layer") + ": " + ((err && err.message) || err) }; }
}

function snapshotOf(want, plan, byId) {
  const fields = [];
  for (const e of plan.entries) {
    if (e.field === "mainComponent" || e.field === "componentProperties") continue;
    const why = snapshotEntry(byId.get(e.id), e, plan, fields);
    if (why) return why;
  }
  // (what the screen lists under a swap by hand the write reverts: never put back on success, the swap gone with it,
  // but kept for a restore, which swaps the component back first, the same layers and ids beneath it again)
  for (const u of plan.underSwap || []) {
    const x = byId.get(u.id); if (!x) continue;
    if (!FAITHFUL.includes(u.field) && u.field !== "styledTextSegments") return { why: x.name + "'s " + u.field + ", under a swap by hand, cannot be kept for a restore" };
    try { fields.push({ id: x.id, name: x.name, f: u.field, v: W.readValue(x, u.field), of: u.id + "|" + u.field, swapOnly: true }); } catch (err) { return { why: (x.name || "a layer") + ": " + ((err && err.message) || err) }; }
  }
  return { instances: want.map((w) => ({ id: w.id, main: w.main ? w.main.id : null, props: w.props })), fields, slotted: (want.slotted || []).map((w) => w.id) };
}

// Fields set back in their one order: values, then a size's sizing modes after the size, then bindings, then the
// values whose binding is none, again; each found by id alone (a missing one is an error, never a place). → errors.
async function putBack(entries) {
  const errs = [], one = async (e) => { try { const x = await figma.getNodeByIdAsync(e.id); if (!x) throw new Error((e.name || e.id) + " is gone"); if (JSON.stringify(rounded(W.readValue(x, e.f))) !== JSON.stringify(rounded(e.v))) await W.setValue(x, e.f, e.v); } catch (err) { errs.push(String((err && err.message) || err)); } };
  const isB = (e) => e.f.startsWith(BOUND);
  // (auto layout in Figma's order: layoutWrap is refused unless the frame lays out horizontally, and
  // counterAxisAlignContent unless it wraps, as the typings say; so the mode, then the wrap, then the rest)
  for (const f of LAYOUT_FIRST) for (const e of entries.filter((e) => e.f === f)) await one(e);
  for (const e of entries.filter((e) => !isB(e) && !SIZING.includes(e.f) && !LAYOUT_FIRST.includes(e.f))) await one(e);
  for (const e of entries.filter((e) => SIZING.includes(e.f))) await one(e);
  for (const e of entries.filter(isB)) await one(e);
  for (const e of entries.filter((e) => !isB(e) && entries.some((b) => b.id === e.id && b.f === BOUND + e.f && b.v === null))) await one(e);
  return errs;
}

const LAYOUT_FIRST = ["layoutMode", "layoutWrap", "counterAxisAlignContent"];
// Everything as the snapshot holds it: each instance's component and props, then every field. → whether all came back.
async function restore(snap) {
  let ok = true;
  for (const i of snap.instances || []) {
    try {
      const x = await figma.getNodeByIdAsync(i.id); if (!x) { ok = false; continue; }
      const m = await x.getMainComponentAsync();
      if (i.main && (!m || m.id !== i.main)) x.swapComponent(await figma.getNodeByIdAsync(i.main));
      await W.setPropsBack(x, i.props);
    } catch (e) { ok = false; }
  }
  if ((await putBack(snap.fields || [])).length) ok = false;
  // (and every layer the screen put in a slot still there: the snapshot holds fields, never layers, so a reset that took
  // one away is a loss no field restores, said as not restored, its snapshot kept)
  for (const id of snap.slotted || []) if (!(await figma.getNodeByIdAsync(id))) ok = false;
  return ok;
}

async function repairScreen(screen, opts) {
  const write = !!(opts && opts.write), row = { screen: screen.name, id: screen.id };
  // (a write that dropped before its read back left its snapshot: restored first, said, nothing else written; one that
  // does not come back in full is kept, and the run stops)
  const left = kept.get(screen.id);
  // (a dry run writes nothing, a pending snapshot included: said, for the write to restore)
  if (left && !write) return { ...row, left: "a write on this screen was interrupted: its snapshot is kept on the file", step: "run the write: it restores the screen from its snapshot first" };
  if (left) { const restored = await restore(JSON.parse(left)); if (restored) kept.set(screen.id, ""); return { ...row, resumed: true, restored, ...(restored ? {} : { error: "an interrupted write could not be restored in full: its snapshot is kept", stop: true }) }; }
  W.forget(screen.id);
  const want = await W.wantOf(screen);
  // (a screen too large to judge within the call's time: left, said, nothing written; the run goes on)
  let judgement; try { judgement = await W.judgeScreen(screen, { check: true, want }); } catch (e) { if (e && e.overTime) return { ...row, left: "over its call's time: the screen is too large to judge in one call", step: "run the repair on this screen alone, with more time" }; throw e; }
  const { verdicts, dropped } = judgement;
  const plan = await W.planOf(screen, verdicts), hash = hashOf(plan);
  const { byId, path: paths } = (await W.instancesOf(screen)).tree;
  // (each change the write reverts that looks different: the screen's value → the component's, at its placed instance)
  const owners = new Map(plan.all.map((x) => [x.id, x]));
  const where = (e) => { const names = []; for (let x = byId.get(e.id); x && x.id !== e.owner; x = x.parent) names.unshift(x.name); return names.join(" > "); };
  const compOf = async (id) => { const o = owners.get(id); let m = null; try { m = o ? await o.getMainComponentAsync() : null; } catch (e) { m = null; } return m ? { key: m.key || m.id, name: m.parent && m.parent.type === "COMPONENT_SET" ? m.parent.name + " / " + m.name : m.name } : null; };
  const reverts = [];
  for (const e of plan.entries) if (e.cls === "judged" && e.verdict === "real") reverts.push({ component: await compOf(e.owner), instance: e.owner, layer: where(e), field: e.field, from: brief(e.now), to: brief(e.expected) });
  Object.assign(row, { hash, reverts, stale: plan.entries.filter((e) => e.cls === "judged" && e.verdict === "stale").length });
  if (plan.unread.length) return { ...row, left: plan.unread.length + " listed field" + (plan.unread.length === 1 ? "" : "s") + " Figma could not read on the screen or its clone: nothing written, the expected state unknown" };
  // (a reset that would drop what the screen placed in a nested slot: no reset; each change reverted one by one)
  // (one by one, every stale touch stays: said as kept, never counted as cleared)
  if (dropped && dropped.length) return targeted(screen, { ...row, stale: 0, staleKept: row.stale, kept: dropped, notJudged: plan.dropped.length }, plan, byId, write, opts, hash, judgement.droppedPaths || []);
  const snap = snapshotOf(want, plan, byId);
  if (snap.why) return { ...row, left: snap.why, step: "select the layer → Reset changes, by hand, keeping what it needs" };
  if (!write) return { ...row, dry: true };
  if (!opts.hash || opts.hash !== hash) return { ...row, left: opts.hash ? "the screen changed since the dry run the go was given on: run the dry run again" : "no dry run approved for this screen: run the dry run first" };
  kept.set(screen.id, JSON.stringify(snap));
  // (every field but the plan's reverts and stale touches put back: the judged ones stay as the reset left them)
  const judged = new Set(plan.entries.filter((e) => e.cls === "judged").map((e) => e.id + "|" + e.field));
  const back = snap.fields.filter((e) => !judged.has(e.of) && !e.swapOnly);
  let error = null;
  try {
    await W.resetAs(screen, want);
    const errs = await putBack(back);
    if (errs.length) throw new Error(errs[0]);
  } catch (e) { error = String((e && e.message) || e); }
  // (read back: every judged field as the judge's clone holds it, a swap by its component's id; everything put back as
  // it was; every instance's props. Only a layer under a swap the write reverted may be gone.)
  const differs = [];
  if (!error) {
    // (under a swap the write reverted, by the paths read before it: a layer that was there is gone now, and reading
    // its parents would throw)
    const swapped = plan.entries.filter((e) => e.field === "mainComponent" && e.cls === "judged").map((e) => e.id);
    const swapPaths = swapped.map((id) => paths.get(id)).filter(Boolean);
    const underSwap = (id) => { const p = paths.get(id); return !!p && swapPaths.some((sp) => sp.length < p.length && sp.every((k, i) => p[i] === k)); };
    // (every layer the screen put in a slot still there, by its id: a reset that put the slot's own content back in its
    // place, met live, is a loss no listed field shows)
    for (const w of want.slotted || []) { if (underSwap(w.id)) continue; if (!(await figma.getNodeByIdAsync(w.id))) differs.push((w.name || w.id) + ", put in a slot by the screen, is gone"); }
    for (const e of plan.entries) {
      if (e.cls !== "judged" || e.field === "componentProperties") continue;
      const x = await figma.getNodeByIdAsync(e.id);
      if (!x) { if (!underSwap(e.id)) differs.push(e.id + " is gone"); continue; }
      if (e.field === "mainComponent") { let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { m = null; } if (!m || m.id !== e.expectedId) differs.push((x.name || e.id) + " mainComponent"); continue; }
      if (JSON.stringify(W.read(x, e.field)) !== JSON.stringify(e.expected)) differs.push((x.name || e.id) + " " + e.field);
    }
    for (const e of back) { const x = await figma.getNodeByIdAsync(e.id); if (!x) { if (!underSwap(e.id)) differs.push(e.id + " is gone"); continue; } if (JSON.stringify(W.read(x, e.f)) !== JSON.stringify(rounded(e.v))) differs.push((x.name || e.id) + " " + e.f); }
    // (an instance whose swap by hand the write reverted holds the reset component's props now, never the screen's)
    for (const w of want) { if (swapped.includes(w.id)) continue; const x = await figma.getNodeByIdAsync(w.id); if (!x) { if (!underSwap(w.id)) differs.push(w.id + " is gone"); continue; } const now = {}; for (const [k, v] of Object.entries(x.componentProperties || {})) now[k] = v.value; for (const [k, v] of Object.entries(w.props)) if (k in now && now[k] !== v) differs.push((x.name || w.id) + " prop " + k); }
  }
  if (error || differs.length) {
    const restored = await restore(snap);
    // (a restore that did not bring everything back keeps its snapshot, for the next run to try again)
    if (restored) kept.set(screen.id, "");
    return { ...row, error: error || "read back differs from the judge's clone: " + differs.slice(0, 4).join("; "), restored, stop: true };
  }
  kept.set(screen.id, "");
  return { ...row, written: true };
}

// A screen whose reset would drop content it placed in a nested slot: never reset. Each change the judge found real
// is set alone to the clone's value, and nothing else is touched: the content, its listed touches and every stale one
// stay. Set alone: a field (W.setValue, the clone's own value unrounded); a number a variable can bind, where neither the
// screen nor the clone binds it; a binding, key by key with setBoundVariable; a nested swap by hand, swapped back to the
// clone's component, unless the dropped content lies inside it. Everything written is snapshotted first (kept on the
// file), a swap with its component, props and what lies under it; the read back holds each write to the clone and every
// other listed field, outside a swap written, to what it held, else all is restored and the run stops. What cannot be
// set alone (a text styled in parts whose words or style change, a field outside FAITHFUL) leaves the screen to a step
// by hand.
async function targeted(screen, row, plan, byId, write, opts, hash, droppedPaths) {
  const writes = plan.entries.filter((e) => e.cls === "judged" && e.verdict === "real");
  const { tree } = await W.instancesOf(screen);
  const pathOf = (id) => tree.path.get(id) || [];
  const under = (a, b) => a.length < b.length && a.every((k, i) => b[i] === k);
  const byHand = (name, field) => ({ ...row, left: name + "'s " + field + " cannot be set back alone, without a reset", step: "select the layer → Reset changes, by hand, keeping the slot's content" });
  const ops = [], fields = [], instances = [], swapped = [];
  for (const e of writes) {
    const x = byId.get(e.id), name = (x && x.name) || e.id;
    if (!x) return { ...row, left: name + " is gone" };
    if (e.field === "mainComponent") {
      if (droppedPaths.some((d) => under(pathOf(x.id), d))) return { ...row, left: name + " is swapped by hand and holds content in a slot: swapping it back would drop that content", step: "move the content out, swap " + name + " back by hand, then put the content back" };
      if (!e.expectedId || !e.nowId) return byHand(name, e.field);
      const props = {}; for (const [k, v] of Object.entries(x.componentProperties || {})) props[k] = v.value;
      instances.push({ id: x.id, main: e.nowId, props }); swapped.push(pathOf(x.id));
      ops.push({ id: x.id, swapTo: e.expectedId, props });
      // (every field the instance itself lists, kept, stale or a size not judged, snapshotted and held to its value:
      // swapComponent keeps them, probed for name, fills and size; any it drops is said by the read back and restored)
      const own = [...plan.entries.filter((p) => p.id === x.id && p.field !== "mainComponent" && p.field !== "componentProperties" && !(p.cls === "judged" && p.verdict === "real")).map((p) => p.field),
        ...(plan.dropped || []).filter((k) => k.slice(0, k.lastIndexOf("|")) === x.id).map((k) => k.slice(k.lastIndexOf("|") + 1))];
      // (taken by the full write's own rule, snapshotEntry: a binding key by key, a size's sizing modes, a number's binding)
      const before = fields.length;
      for (const f of new Set(own)) {
        const entry = plan.entries.find((p) => p.id === x.id && p.field === f) || { id: x.id, field: f };
        const why = snapshotEntry(x, entry, plan, fields);
        if (why) return byHand(name, f + " (on a swap): " + why.why);
      }
      for (const q of fields.slice(before)) q.held = true;
      continue;
    }
    if (e.field === "boundVariables") {
      const now = e.now || {}, want = e.expected || {};
      for (const k of new Set([...Object.keys(now), ...Object.keys(want)])) {
        if (JSON.stringify(now[k]) === JSON.stringify(want[k]) || PAINT_BINDINGS.includes(k)) continue;
        if (NEVER_BOUND.includes(k) || !OVERRIDES.bindableOn(x, k)) return byHand(name, k + " binding");
        const ids = [].concat(want[k] || []).map((a) => a && a.id).filter(Boolean);
        if (ids.length > 1) return byHand(name, k + " binding (to several variables)");
        try { fields.push({ id: x.id, name: x.name, f: BOUND + k, v: W.readValue(x, BOUND + k), of: e.id + "|" + e.field }); } catch (err) { return byHand(name, k + " binding"); }
        ops.push({ id: x.id, f: BOUND + k, v: ids[0] || null });
      }
      continue;
    }
    if (!FAITHFUL.includes(e.field) || e.raw === undefined) return byHand(name, e.field);
    // (a number a variable can bind, set alone where neither side binds it: else the binding would be lost)
    if (BINDABLE.includes(e.field) && ((x.boundVariables || {})[e.field] || e.truthBound)) return byHand(name, e.field);
    if (x.type === "TEXT" && (e.field === "characters" || e.field === "styledTextSegments" || OVERRIDES.TEXT_RANGES.includes(e.field))) { let r = null; try { r = W.readValue(x, "textRanges"); } catch (err) { r = null; } if (!r || r.ranges.length > 1) return { ...row, left: name + " is styled in parts: its " + e.field + " cannot be set alone", step: "select the layer → Reset changes, by hand, keeping the slot's content" }; }
    try { fields.push({ id: x.id, name: x.name, f: e.field, v: W.readValue(x, e.field), of: e.id + "|" + e.field }); } catch (err) { return { ...row, left: name + ": " + ((err && err.message) || err) }; }
    ops.push({ id: x.id, f: e.field, v: e.raw });
  }
  // (what lies under a swap written, for a restore only: it swaps the component back first, the same layers beneath)
  for (const u of plan.underSwap || []) {
    const x = byId.get(u.id); if (!x || !swapped.some((sp) => under(sp, pathOf(x.id)))) continue;
    if (!FAITHFUL.includes(u.field) && u.field !== "styledTextSegments") return byHand(x.name, u.field + " (under a swap)");
    try { fields.push({ id: x.id, name: x.name, f: u.field, v: W.readValue(x, u.field), of: u.id + "|" + u.field, swapOnly: true }); } catch (err) { return byHand(x.name, u.field); }
  }
  // (a field held on a swapped instance that a later write on it changes, a binding key or a number's binding beside
  // it, is that write's: never held against it. No size is written here: with content dropped, none is judged)
  const written = new Set(ops.filter((o) => o.f).map((o) => o.id + "|" + o.f));
  for (let k = fields.length - 1; k >= 0; k--) { const q = fields[k]; if (q.held && (written.has(q.id + "|" + q.f) || (q.f.startsWith(BOUND) && written.has(q.id + "|" + q.f.slice(BOUND.length))))) fields.splice(k, 1); }
  if (!write) return { ...row, dry: true, targeted: true };
  if (!opts.hash || opts.hash !== hash) return { ...row, left: opts.hash ? "the screen changed since the dry run the go was given on: run the dry run again" : "no dry run approved for this screen: run the dry run first" };
  const snap = { instances, fields, slotted: ((await W.wantOf(screen)).slotted || []).map((w) => w.id) };
  kept.set(screen.id, JSON.stringify(snap));
  let error = null;
  try {
    for (const o of ops) {
      const x = await figma.getNodeByIdAsync(o.id);
      if (!x) throw new Error(o.id + " is gone");
      // (swapped back alone, then its props set back as the judge sets them on its clone. Probed live 2026-12-13:
      // swapComponent keeps the instance's own name, size and fills, which the plan keeps or writes; removeOverrides
      // would reset its props too, and a swap back after it does not always return the same layers, so it is never used)
      if (o.swapTo) {
        const m = await figma.getNodeByIdAsync(o.swapTo); if (!m) throw new Error("the component to swap back to is not in the file");
        x.swapComponent(m);
        // (props that do not fit the component swapped back to are left, as the judge leaves them, and not read back)
        try { await W.setPropsBack(x, o.props); } catch (err) { if (!/Unable to find a variant/.test(String(err && err.message))) throw err; o.unfit = true; }
        continue;
      }
      await W.setValue(x, o.f, o.v);
    }
  } catch (e) { error = String((e && e.message) || e); }
  const differs = [], carried = [];
  const underWrittenSwap = (id) => swapped.some((sp) => under(sp, pathOf(id)));
  // (the fields a swapped instance lists, held to what they were; and its props, as set back)
  if (!error) for (const h of fields.filter((f) => f.held)) { const x = await figma.getNodeByIdAsync(h.id); if (!x) { differs.push(h.id + " is gone"); continue; } if (JSON.stringify(W.read(x, h.f)) !== JSON.stringify(rounded(h.v))) differs.push((x.name || h.id) + " " + h.f + " (on a swap)"); }
  if (!error) for (const o of ops.filter((o) => o.swapTo && !o.unfit)) { const x = await figma.getNodeByIdAsync(o.id); if (!x) continue; const now = {}; for (const [k, v] of Object.entries(x.componentProperties || {})) now[k] = v.value; for (const [k, v] of Object.entries(o.props || {})) if (k in now && now[k] !== v) differs.push((x.name || o.id) + " prop " + k); }
  if (!error) for (const e of plan.entries) {
    // (a field held for a swapped instance is read back above, once)
    if (e.field === "componentProperties" || underWrittenSwap(e.id) || fields.some((f) => f.held && f.id === e.id && f.f === e.field)) continue;
    const x = await figma.getNodeByIdAsync(e.id);
    if (!x) { differs.push(e.id + " is gone"); continue; }
    // (a swap written: its component the clone's, and no change carried onto the new layers beneath it, which Figma's
    // swapComponent keeps by layer name; the clone's held none. Looked for on the lists of the instances beneath it,
    // its own, and those of the components around it: Figma lists a nested instance's changes on its own list)
    if (e.field === "mainComponent") { if (writes.includes(e)) { let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { m = null; } if (!m || m.id !== e.expectedId) differs.push((x.name || e.id) + " mainComponent"); const beneath = new Set(x.findAll(() => true).map((n) => n.id)); let hit = false; for (const a of [...x.findAll((n) => n.type === "INSTANCE"), x, ...(function* up(n) { for (let q = n.parent; q; q = q.parent) yield q; })(x)]) { if (hit) break; if (a.type !== "INSTANCE") continue; let ovs = []; try { ovs = a.overrides || []; } catch (err) { ovs = []; } if (ovs.some((o) => beneath.has(o.id))) hit = true; } if (hit) carried.push(x.name || e.id); } continue; }
    const want = writes.includes(e) ? e.expected : e.now;
    if (JSON.stringify(W.read(x, e.field)) !== JSON.stringify(want)) differs.push((x.name || e.id) + " " + e.field);
  }
  if (error || differs.length || carried.length) {
    const restored = await restore(snap);
    if (restored) kept.set(screen.id, "");
    // (a change Figma carried onto a swapped component's layers by name is known Figma behaviour: the screen restored
    // is left with the step by hand, and the run goes on; anything else stops it)
    if (!error && !differs.length && restored) return { ...row, targeted: true, left: carried.join(", ") + ": swapping back carries changes onto the component's layers by name", step: "select it → Reset changes, by hand, keeping the slot's content", restored };
    return { ...row, targeted: true, error: error || "read back differs: " + [...differs, ...carried.map((c) => c + ": changes carried onto the swapped component's layers")].slice(0, 4).join("; "), restored, stop: true };
  }
  kept.set(screen.id, "");
  return { ...row, targeted: true, written: true };
}

// The rows' reverts as distinct changes first (the same change on copied screens is one), then their instances.
function distinct(rows) {
  // (a screen left or restored reverted nothing: only a dry run's and a written screen's reverts count)
  const counted = (rows || []).filter((r) => r.dry || r.written);
  const reverted = distinctCount(counted.flatMap((r) => (r.reverts || []).map((c) => ({ ...c, screen: r.id }))));
  return { reverted, counts: { reverted: reverted.length, revertedInstances: reverted.reduce((n, x) => n + x.instances, 0), stale: counted.reduce((n, r) => n + (r.stale || 0), 0) } };
}

return { repairScreen, distinct, restore, NS };
