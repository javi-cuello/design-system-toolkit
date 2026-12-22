// figma-screens-repair — scripts/repair.js
// The repair of a product file's screens in place, by one rule for every screen: Figma's own reset on every instance
// that holds none of the screen's slot content (tools/shared/screens-walk.js resetAs, carried in as W), every field
// the plan keeps put back, and each real change the resets leave set alone, so the screen ends as the judge's clone
// did, field for field. The body of a function with figma, OVERRIDES (tools/shared/overrides.mjs) and W in scope; it
// returns its parts.
//
//   repairScreen(screen, opts) one screen: the judge's verdicts and plan (W.judgeScreen, W.planOf), its hash, and the
//                    snapshot it would take; dry, the visible reverts, the stale touches cleared and kept, and how many
//                    changes are set alone; with { write: true, hash } (the hash of the plan the person approved), the
//                    snapshot kept on the file, the write, and a read back held to the plan, else everything restored
//                    and the run stopped. A snapshot a write left is restored first, on the next run.
//                    A listed field with no stated value to hold it to is a gap, in "unstated": { gaps: [{ at, kind, why }],
//                    assisted: {} }, `at` its layer id|field. Kind "notJudged": the clone's reset dropped content in it or beside it,
//                    so it is kept as the screen has it. "unread": Figma could not read it, so the screen is `left`, unwritten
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
const NS = "screens_repair"; // (figma-fact:shared-plugin-data-namespace)
// (a snapshot over one entry's limit, 100 kB in Figma, met live on the copy 2026-12-13: kept in parts, `<id>#<i>`,
// the screen's own entry saying how many; parts of 40,000 characters stay under it in any text)
const PART = 40000;
const kept = {
  get: (id) => { const head = figma.root.getSharedPluginData(NS, id); const m = /^parts:(\d+)$/.exec(head); if (!m) return head; let v = ""; for (let i = 0; i < Number(m[1]); i++) v += figma.root.getSharedPluginData(NS, id + "#" + i); return v; },
  set: (id, v) => {
    const m = /^parts:(\d+)$/.exec(figma.root.getSharedPluginData(NS, id));
    if (m) for (let i = 0; i < Number(m[1]); i++) figma.root.setSharedPluginData(NS, id + "#" + i, "");
    if (!v || v.length <= PART) { figma.root.setSharedPluginData(NS, id, v || ""); return; }
    const n = Math.ceil(v.length / PART);
    for (let i = 0; i < n; i++) figma.root.setSharedPluginData(NS, id + "#" + i, v.slice(i * PART, (i + 1) * PART));
    figma.root.setSharedPluginData(NS, id, "parts:" + n);
  },
};

// a value in a few characters, for a row's from → to
const brief = (v) => { const j = JSON.stringify(v); return j === undefined ? "?" : j.length > 60 ? j.slice(0, 59) + "…" : j; };
// a plan's fingerprint (FNV-1a of its entries), for the write to hold to the dry run the person approved: each
// entry's own value on the screen and its verdict too, so any edit after the dry run refuses the write
const hashOf = (plan) => { let h = 0x811c9dc5; for (const ch of JSON.stringify(plan.entries.map((e) => [e.id, e.field, e.cls, e.verdict, e.now, e.expected]))) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); };

// The snapshot of a screen: every instance's component and props, and every field any instance lists, templates'
// lists too, whatever it sets, with what setting it back needs (a binding per number field, a size's sizing modes
// after it, a text's autoRename), each tied to its plan entry (`of`). → { instances, fields } or { why } where one
// cannot be set back faithfully, never cleared silently.
// What putting one listed field back needs, taken into `fields` as it is now, the one rule for every listed field the
// write takes: the field (a binding key by key, a text styled in parts whole), a size's
// sizing modes after it, a bindable number's binding beside it, a text's autoRename. → a reason the field cannot be
// set back faithfully, or null.
function snapshotEntry(x, e, plan, fields) {
  const of = e.id + "|" + e.field;
  const take = (x, f, of) => { if (!fields.some((q) => q.id === x.id && q.f === f)) fields.push({ id: x.id, name: x.name, f, v: W.readValue(x, f), of }); };
  try {
    if (e.field === "boundVariables") {
      // (and every key the clone's reset binds, so a key the screen unbound, its own, is held unbound after a reset)
      const mine = new Set([...Object.keys(x.boundVariables || {}), ...Object.keys((e.expected && typeof e.expected === "object" && e.expected) || {})]);
      const keys = new Set([...mine, ...(e.truthKeys || [])]);
      // (a key Figma's setBoundVariable refuses on this node is never set: the read back holds the whole binding; one only
      // the clone binds, refused, is no key the screen set)
      for (const k of keys) if (!PAINT_BINDINGS.includes(k)) { if (NEVER_BOUND.includes(k) && !mine.has(k)) continue; if (NEVER_BOUND.includes(k)) return { why: x.name + "'s " + k + " binding cannot be set back" }; if (OVERRIDES.bindableOn(x, k)) take(x, BOUND + k, of); }
      return null;
    }
    // (a field no setter takes, a text's openTypeFeatures, whose value the write leaves as it is: nothing to set back,
    // and the read back holds it to the clone's; one the write would change stays left, met on the copy 2026-12-13)
    if (!FAITHFUL.includes(e.field) && e.field !== "styledTextSegments") return e.cls === "judged" && JSON.stringify(e.now) === JSON.stringify(e.expected) ? null : { why: x.name + "'s " + e.field + " cannot be set back faithfully" };
    if (x.type === "TEXT") {
      if ("autoRename" in x) take(x, "autoRename", of);
      // (a text styled in parts, a bold word: its words and every range kept whole, never one field flattened over
      // them; a change the write reverts on such a text would be undone by putting its ranges back, so that one is
      // left to a step by hand)
      let ranges = null; try { ranges = W.readValue(x, "textRanges"); } catch (err) { ranges = null; }
      if (!ranges) return { unread: of, why: x.name + "'s text ranges cannot be read" };
      if (ranges.ranges.length > 1 && (e.field === "characters" || e.field === "styledTextSegments" || OVERRIDES.TEXT_RANGES.includes(e.field))) {
        if (plan.entries.some((p) => p.id === x.id && p.cls === "judged" && p.verdict === "real" && (p.field === "characters" || OVERRIDES.TEXT_RANGES.includes(p.field))))
          return { why: x.name + " is styled in parts and its " + e.field + " is reverted: putting its ranges back would undo the revert" };
        if (!fields.some((f) => f.id === x.id && f.f === "textRanges")) fields.push({ id: x.id, name: x.name, f: "textRanges", v: ranges, of: x.id + "|textRanges" });
        return null;
      }
    }
    take(x, e.field, of);
    // (under the size's key: a size the reset reverts takes its sizing with it; one set alone has them set back after it)
    if (e.field === "width" || e.field === "height") for (const m of SIZING) if (m in x && x[m] !== undefined) take(x, m, of);
    if (BINDABLE.includes(e.field)) take(x, BOUND + e.field, of);
    return null;
  } catch (err) { return { unread: of, why: (x.name || "a layer") + ": " + ((err && err.message) || err) }; }
}

async function snapshotOf(want, plan, byId, keptSwap = () => false, leftIds = new Set()) {
  const fields = [];
  for (const e of plan.entries) {
    if (e.field === "mainComponent" || e.field === "componentProperties") continue;
    const why = snapshotEntry(byId.get(e.id), e, plan, fields);
    if (why) return why;
  }
  // (what the judge left unjudged, inside content its reset dropped or a size or place beside it: put back as it was)
  for (const k of plan.dropped || []) {
    const cut = k.lastIndexOf("|"), id = k.slice(0, cut), field = k.slice(cut + 1), x = byId.get(id);
    if (!x || field === "mainComponent" || field === "componentProperties") continue;
    const why = snapshotEntry(x, { id, field }, plan, fields);
    if (why) return why;
  }
  // (what the screen lists under a swap by hand the write reverts: never put back on success, the swap gone with it,
  // but kept for a restore, which swaps the component back first, the same layers and ids beneath it again)
  const under = [];
  for (const u of plan.underSwap || []) {
    const x = byId.get(u.id); if (!x) continue;
    // (an instance's props, or its component, under the swap: kept as an instance is, restored after the swap above it)
    if (u.field === "componentProperties" || u.field === "mainComponent") {
      if (x.type === "INSTANCE" && !under.some((q) => q.id === x.id)) { let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { return { unread: u.id + "|" + u.field, why: (x.name || "a layer") + ": " + ((err && err.message) || err) }; } const props = {}; for (const [k, v] of Object.entries(x.componentProperties || {})) props[k] = v.value; under.push({ id: x.id, main: m ? m.id : null, props }); }
      continue;
    }
    // (a binding kept key by key, as the plan's own are: a paint's inside its paint, a key Figma refuses never set)
    if (u.field === "boundVariables") {
      for (const k of Object.keys(x.boundVariables || {})) if (!PAINT_BINDINGS.includes(k)) {
        if (NEVER_BOUND.includes(k)) return { why: x.name + "'s " + k + " binding, under a swap by hand, cannot be kept for a restore" };
        if (OVERRIDES.bindableOn(x, k) && !fields.some((q) => q.id === x.id && q.f === BOUND + k)) fields.push({ id: x.id, name: x.name, f: BOUND + k, v: W.readValue(x, BOUND + k), of: u.id + "|" + u.field, ...(!keptSwap(u.id) && { swapOnly: true }) });
      }
      continue;
    }
    if (!FAITHFUL.includes(u.field) && u.field !== "styledTextSegments") return { why: x.name + "'s " + u.field + ", under a swap by hand, cannot be kept for a restore" };
    try { fields.push({ id: x.id, name: x.name, f: u.field, v: W.readValue(x, u.field), of: u.id + "|" + u.field, ...(!keptSwap(u.id) && { swapOnly: true }) }); } catch (err) { return { unread: u.id + "|" + u.field, why: (x.name || "a layer") + ": " + ((err && err.message) || err) }; }
  }
  // (every instance's name as the screen shows it: one the editor gave on a swap is listed nowhere, and a reset with the
  // swap set back through the API leaves the component's own layer name, figma-fact:editor-swap-name-unlisted. Put
  // back where it moved; under a swap the write reverts, kept for a restore only)
  const swaps = want.filter((w) => plan.entries.some((e) => e.id === w.id && e.field === "mainComponent" && e.cls === "judged") && !keptSwap(w.id) && !leftIds.has(w.id)).map((w) => w.p || []);
  for (const w of want) {
    const x = byId.get(w.id); if (!x || fields.some((q) => q.id === x.id && q.f === "name")) continue;
    const gone = swaps.some((sp) => sp.length < (w.p || []).length && sp.every((k, i) => w.p[i] === k)) || swaps.some((sp) => sp === w.p);
    fields.push({ id: x.id, name: x.name, f: "name", v: x.name, of: x.id + "|name", ...(gone && { swapOnly: true }) });
  }
  // (a layer placed absolute keeps its place, an instance or any other: a reset takes its layoutPositioning back and its
  // x and y with it, and setting ABSOLUTE back never returns them, figma-fact:reset-absolute-loses-place. Only where some
  // list holds its layoutPositioning, the one a reset takes back, judged, dropped or under a swap; after it, by order.
  // Under a swap the write reverts, kept for a restore only; one the write takes back to the flow is never set, placeOff)
  const positioned = [...plan.entries.map((e) => e.id), ...(plan.underSwap || []).map((u) => u.id), ...(plan.dropped || []).map((k) => k.slice(0, k.lastIndexOf("|")))];
  const listedAt = new Set([...plan.entries, ...(plan.underSwap || [])].filter((e) => e.field === "layoutPositioning").map((e) => e.id).concat((plan.dropped || []).filter((k) => k.endsWith("|layoutPositioning")).map((k) => k.slice(0, k.lastIndexOf("|")))));
  for (const id of new Set(positioned)) {
    const x = byId.get(id); if (!x || !listedAt.has(id) || x.layoutPositioning !== "ABSOLUTE") continue;
    const only = (plan.underSwap || []).some((u) => u.id === id) && !keptSwap(id);
    // (with its parent's size and its constraint: a write that resizes the parent places it as Figma's resize would)
    const ps = (f) => (x.parent && typeof x.parent.width === "number" ? (f === "x" ? x.parent.width : x.parent.height) : null), con = (f) => (x.constraints ? x.constraints[f === "x" ? "horizontal" : "vertical"] : null);
    for (const f of ["x", "y"]) if (!fields.some((q) => q.id === x.id && q.f === f)) fields.push({ id: x.id, name: x.name, f, v: x[f], of: x.id + "|" + f, ps: ps(f), con: con(f), ...(only && { swapOnly: true }) });
  }
  return { instances: [...want.map((w) => ({ id: w.id, main: w.main ? w.main.id : null, props: w.props })), ...under], fields, slotted: (want.slotted || []).map((w) => w.id) };
}

// Fields set back in their one order: values, then a size's sizing modes after the size, then bindings, then the
// values whose binding is none, again; each found by id alone (a missing one is an error, never a place). → errors.
// The screen being written, and each of its layers by id: found by a walk of the screen, never by Figma's
// getNodeByIdAsync, which answered a layer inside an instance with "Unable to establish connection to Figma" after 10 s
// while the walk found it at once, figma-fact:node-by-id-sublayer-refused. Walked again when a layer is not found, or
// found removed (a swap replaces the layers beneath it), once for one not found until the next swap, props write or
// step marks the walk stale (`fresh()`: a swap back brings old ids back, live, the walk lacking them), so a screen of
// thousands of layers is not walked again for each layer gone under a swap; a layer outside the screen is
// asked of Figma. A layer a reset dropped, whose id throws when read, is passed over.
let writing = null, layers = null, walked = false;
const walkLayers = () => { layers = new Map(); walked = true; for (const n of [writing, ...writing.findAll(() => true)]) { try { layers.set(n.id, n); } catch (e) { /* a dropped layer */ } } };
const fresh = () => { walked = false; };
async function nodeOf(id) {
  if (!writing) return figma.getNodeByIdAsync(id);
  if (!layers) walkLayers();
  let n = layers.get(id);
  if (n && !n.removed) return n;
  if (n || !walked) { walkLayers(); n = layers.get(id); if (n && !n.removed) return n; }
  return id.startsWith("I") ? null : figma.getNodeByIdAsync(id);
}
// (a place is set and read only on a layer still placed absolute: on one in the flow its layout places it)
const placeOff = (x, f) => (f === "x" || f === "y") && x.layoutPositioning !== "ABSOLUTE";
// (a place held where its parent now has another size moves as Figma's resize moves it, by its constraint: probed live
// 2026-12-14, a 320 frame resized to 200 took a child at 200 to 80 at MAX, 140 at CENTER, 125 at SCALE, kept it at MIN
// and STRETCH, figma-fact:resize-moves-absolute-by-constraint)
const placeAt = (x, e) => {
  if ((e.f !== "x" && e.f !== "y") || e.ps == null || !x.parent) return e.v;
  const now = e.f === "x" ? x.parent.width : x.parent.height, d = now - e.ps;
  if (!d) return e.v;
  // (a rotated layer's x is its origin, not its box's left, so a scaled one is never guessed: put back where it was)
  return e.con === "MAX" ? e.v + d : e.con === "CENTER" ? e.v + d / 2 : e.con === "SCALE" && e.ps && !x.rotation ? e.v * now / e.ps : e.v;
};

async function putBack(entries) {
  const errs = [], one = async (e) => { try { const x = await nodeOf(e.id); if (!x) throw new Error((e.name || e.id) + " is gone"); if (placeOff(x, e.f)) return; const v = placeAt(x, e); if (JSON.stringify(rounded(W.readValue(x, e.f))) !== JSON.stringify(rounded(v))) await W.setValue(x, e.f, v); } catch (err) { errs.push(String((err && err.message) || err)); } };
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
  let ok = true; fresh();
  for (const i of snap.instances || []) {
    try {
      const x = await nodeOf(i.id); if (!x) { ok = false; continue; }
      const m = await x.getMainComponentAsync();
      if (i.main && (!m || m.id !== i.main)) { x.swapComponent(await figma.getNodeByIdAsync(i.main)); fresh(); }
      await W.setPropsBack(x, i.props); fresh();
    } catch (e) { ok = false; }
  }
  fresh();
  if ((await putBack(snap.fields || [])).length) ok = false;
  // (each place again once every sizing is back, as the write's last step does)
  if ((await putBack((snap.fields || []).filter((e) => e.f === "x" || e.f === "y"))).length) ok = false;
  fresh();
  // (and every layer the screen put in a slot still there: the snapshot holds fields, never layers, so a reset that took
  // one away is a loss no field restores, said as not restored, its snapshot kept)
  for (const id of snap.slotted || []) { try { if (!(await nodeOf(id))) ok = false; } catch (e) { ok = false; } }
  // (and every slot's children as they were, the same ids in the same order: a slot refilled is not restored)
  for (const q of snap.slots || []) { try { const n = await nodeOf(q.id); if (n && (n.children || []).map((c) => c.id).join(",") !== q.kids) ok = false; } catch (e) { ok = false; } }
  return ok;
}

// The step by hand for what a write cannot set alone, or leaves listed on a component that holds slot content: Figma
// has no per-layer reset a plugin can call (figma-fact:no-per-layer-reset)
const HAND = "select the layer → Reset changes, by hand, keeping the slot's content";
const under = (a, b) => a.length < b.length && a.every((k, i) => b[i] === k);

// One real change set alone to the clone's value, without a reset: a field (W.setValue, the clone's own value
// unrounded); a number a variable can bind, where neither the screen nor the clone binds it; a binding, key by key
// with setBoundVariable; a nested swap by hand, swapped back to the clone's component unless the screen's slot content
// lies inside it. `now` is the layer's value as it stands (the screen's in a dry run, after the resets in a write).
// → { ops } or { why, step } where it cannot be set alone.
function aloneOf(e, x, now, slotted, pathOf) {
  const name = (x && x.name) || e.id;
  const byHand = (what) => ({ why: name + "'s " + what + " cannot be set back alone, without a reset", step: HAND });
  if (!x) return { why: name + " is gone" };
  if (e.field === "mainComponent") {
    const holds = slotted.some((s) => s.p && under(pathOf(x.id), s.p));
    if (!e.expectedId || !e.nowId) return byHand(e.field);
    // (holding the screen's slot content: carried across only between two imports of one component, the same key, where
    // the slots are the same; the content copied, the component swapped, the copy put in the slot of the same name, as a
    // person would. Moving it out cannot work: it stays a layer of the instance, and the swap removes it (probed live on
    // the copy, 2026-12-13). Between two components, the content stays, by hand)
    // (carrying it across by a copy changes the screen, figma-fact:slot-content-clone-loses-instance-size, and a restore
    // cannot bring the original layers back: left)
    if (holds) return { why: name + (e.sameKey ? ", another import of the same component," : " is swapped by hand to another component and") + " holds content in a slot: swapping it back would drop that content", step: "copy the content, swap " + name + " back by hand, then paste the content into its slot", keepSwap: true };
    return { ops: [{ id: x.id, swapTo: e.expectedId }] };
  }
  if (e.field === "boundVariables") {
    const a = now || {}, b = e.expected || {}, ops = [];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (JSON.stringify(a[k]) === JSON.stringify(b[k]) || PAINT_BINDINGS.includes(k)) continue;
      if (NEVER_BOUND.includes(k) || !OVERRIDES.bindableOn(x, k)) return byHand(k + " binding");
      const ids = [].concat(b[k] || []).map((v) => v && v.id).filter(Boolean);
      if (ids.length > 1) return byHand(k + " binding (to several variables)");
      ops.push({ id: x.id, f: BOUND + k, v: ids[0] || null });
    }
    return { ops };
  }
  if (!FAITHFUL.includes(e.field) || e.raw === undefined) return byHand(e.field);
  // (a number a variable can bind, set alone where neither side binds it: else the binding would be lost)
  if (BINDABLE.includes(e.field) && ((x.boundVariables || {})[e.field] || e.truthBound)) return byHand(e.field);
  if (x.type === "TEXT" && (e.field === "characters" || e.field === "styledTextSegments" || OVERRIDES.TEXT_RANGES.includes(e.field))) { let r = null; try { r = W.readValue(x, "textRanges"); } catch (err) { r = null; } if (!r || r.ranges.length > 1) return { why: name + " is styled in parts: its " + e.field + " cannot be set alone", step: HAND }; }
  return { ops: [{ id: x.id, f: e.field, v: e.raw }] };
}

// Every "<layer id>|<field>" some instance on the screen lists now, and which instances list it.
function listedOn(all) {
  const by = new Map();
  for (const o of all) { let ovs = []; try { ovs = o.overrides || []; } catch (e) { ovs = []; } for (const ov of ovs) for (const f of ov.overriddenFields || []) { const k = ov.id + "|" + f; if (!by.has(k)) by.set(k, []); by.get(k).push(o.id); } }
  return by;
}

// One screen, by the one rule for every screen (the user, 2026-12-13), the judge making exactly the reset the write
// makes (the review of 0175b528..558b71e9):
// 1. the judge's reset set (W.judgeScreen `reset`: every placed instance, and every instance nested in one, that holds
//    none of the screen's slot content and leaves its slots' children as they are) reset with Figma's removeOverrides,
//    deepest first, and the props set back top down, each slotted layer held by identity (W.resetAs); a template never;
// 2. every listed field the plan keeps (own, unjudged, dropped) put back, by the one snapshot rule (snapshotEntry);
// 3. each real change the reset did not bring to the clone's value set alone (aloneOf): those a placed instance outside
//    the set owns, never reset since its reset drops or refills slot content. A value or a binding set alone stays
//    listed (only removeOverrides clears a listing); one that cannot be set alone leaves the screen restored, by hand,
//    and the run goes on;
// 4. what stays listed (a stale touch, a change set alone) said as keptListed, with the step by hand, never cleared.
// Live, 2026-12-13, on a copy of a production file: writing a field back to the component's own value does not clear
// its override (32 of 32 fields stayed listed), only removeOverrides does; a placed component's removeOverrides drops,
// removes or replaces content the designer put in a slot of a component nested in it; removeOverrides on the
// instances that hold none lost no slot content on 4 screens and cut the listed fields 430→63, 578→106, 1606→347 and
// 1944→345; a nested instance's removeOverrides clears only its own list and resets its props to the defaults.
async function repairScreen(screen, opts) {
  const write = !!(opts && opts.write), row = { screen: screen.name, id: screen.id };
  // (a write that dropped before its read back left its snapshot: restored first, said, nothing else written; one that
  // does not come back in full is kept, and the run stops)
  const left = kept.get(screen.id);
  // (a dry run writes nothing, a pending snapshot included: said, for the write to restore)
  if (left && !write) return { ...row, left: "a write on this screen was interrupted: its snapshot is kept on the file", step: "run the write: it restores the screen from its snapshot first" };
  if (left) { writing = screen; layers = null; const restored = await restore(JSON.parse(left)); if (restored) kept.set(screen.id, ""); return { ...row, resumed: true, restored, ...(restored ? {} : { error: "an interrupted write could not be restored in full: its snapshot is kept", stop: true }) }; }
  W.forget(screen.id);
  writing = screen; layers = null;
  const want = await W.wantOf(screen);
  // (a screen too large to judge within the call's time: left, said, nothing written; the run goes on)
  // (a write takes the dry run's judgement, never judging again: the screen held to it by every value the judge read,
  // each instance's component and props; any difference leaves the screen for a new dry run)
  let judgement;
  if (write && opts.judged) {
    const j = opts.judged, map = new Map(j.verdicts), inst = await W.instancesOf(screen), { byId: live } = inst.tree;
    const moved = (() => {
      // (a change made after the dry run, listed anywhere it was not: the judgement never saw it, and a reset would take
      // it away unread)
      for (const k of listedOn(inst.all).keys()) { const f = k.slice(k.lastIndexOf("|") + 1); if (f !== "componentProperties" && f !== "mainComponent" && !map.has(k)) { const x = live.get(k.slice(0, k.lastIndexOf("|"))); if (x) return (x.name || k) + " " + f + " newly listed"; } }
      for (const [key, v] of map) {
        const cut = key.lastIndexOf("|"), id = key.slice(0, cut), f = key.slice(cut + 1), x = live.get(id);
        if (!x) return id + " is gone";
        if (f === "mainComponent") continue;
        if (v.now !== undefined && JSON.stringify(W.read(x, f)) !== JSON.stringify(v.now)) return (x.name || id) + " " + f;
      }
      const mains = new Map((j.mains || []).map((m) => [m[0], m]));
      for (const w of want) { const m = mains.get(w.id); if (!m) return (w.name || w.id) + " is new"; if ((w.main ? w.main.id : null) !== m[1] || JSON.stringify(w.props) !== JSON.stringify(m[2])) return (w.name || w.id) + " component or props"; }
      if (mains.size !== want.length) return "an instance is gone";
      return null;
    })();
    if (moved) return { ...row, left: "the screen changed since the dry run the go was given on (" + moved + "): run the dry run again" };
    judgement = { ...j, verdicts: map };
  } else {
    try { judgement = await W.judgeScreen(screen, { check: true, want }); } catch (e) { if (e && e.overTime) return { ...row, left: "over its call's time: the screen is too large to judge in one call", step: "run the repair on this screen alone, with more time" }; throw e; }
  }
  const { verdicts, dropped } = judgement;
  const plan = await W.planOf(screen, verdicts), hash = hashOf(plan);
  const inst = await W.instancesOf(screen), { byId, path: paths } = inst.tree, templates = inst.templates || new Set();
  const pathOf = (id) => paths.get(id) || [];
  // (a slot is a layer: its own listed fields are judged as any layer's, and set alone when real, since its owner
  // holds the content. An instance the screen put in a slot is a placed component like any other, judged, reset or set
  // alone; a frame or a text the screen drew there has no owner (OVERRIDES.ownerOf), so it is the screen's own, never
  // reverted. SlotNode.resetSlot is never called: it puts the slot's default content back, and resetting an instance
  // holding slot content can drop it, figma-fact:reset-drops-nested-slot-content)
  const slotted = want.slotted || [];
  // (each change the write reverts that looks different: the screen's value → the component's, at its placed instance)
  const owners = new Map(plan.all.map((x) => [x.id, x]));
  const where = (e) => { const names = []; for (let x = byId.get(e.id); x && x.id !== e.owner; x = x.parent) names.unshift(x.name); return names.join(" > "); };
  const compOf = async (id) => { const o = owners.get(id); let m = null; try { m = o ? await o.getMainComponentAsync() : null; } catch (e) { m = null; } return m ? { key: m.key || m.id, name: m.parent && m.parent.type === "COMPONENT_SET" ? m.parent.name + " / " + m.name : m.name } : null; };
  const reverts = [], revertOf = [];
  for (const e of plan.entries) if (e.cls === "judged" && e.verdict === "real" && revertOf.push(e)) reverts.push({ component: await compOf(e.owner), instance: e.owner, layer: where(e), field: e.field, from: brief(e.now), to: brief(e.expected) });
  // (the reset set, the judge's own: every placed instance, and every instance nested in one, holding none of the
  // screen's slot content and leaving its slots as they are. The other placed instances are never reset: what they own
  // is set alone, what they list stays)
  const R = new Set(judgement.reset || []);
  // (a field stays listed where an instance never reset lists it: each removeOverrides clears only its own list)
  const listers = listedOn(plan.all);
  const pre = (a, b) => a.length <= b.length && a.every((k, i) => b[i] === k);
  // (an id the read tree lacks has no path to climb: never counted as reached, so its change is set alone)
  const Rp = [...R].filter((id) => paths.has(id)).map(pathOf);
  // (a change the write's reset reaches: every list holding it reset, each by an instance in the set at or above its
  // lister, or, for a template's listing, by one between the template and the layer, as the judge climbs. No reset in
  // the set sits above a slot on that climb: a slot on it holds a layer, and an instance holding slot content is never
  // in the set. A change no list holds, a swap by hand, is reached by its owner's reset. Anything else is set alone)
  const resets = (L, e) => {
    if (R.has(L)) return true;
    if (!paths.has(L) || !paths.has(e.id)) return false;
    const lp = pathOf(L), ep = pathOf(e.id);
    return Rp.some((rp) => pre(rp, lp) || (templates.has(L) && pre(lp, rp) && pre(rp, ep)));
  };
  const reached = (e) => { const ls = listers.get(e.id + "|" + e.field) || []; return ls.length ? ls.every((L) => resets(L, e)) : R.has(e.owner); };
  const outside = (e) => !!e.owner && !reached(e);
  const listedOutside = (e) => (listers.get(e.id + "|" + e.field) || []).length > 0 && !reached(e);
  const holders = new Set(want.filter((w) => w.placed && !R.has(w.id)).map((w) => w.id));
  const judged = plan.entries.filter((e) => e.cls === "judged" && e.field !== "componentProperties");
  const listed = judged.filter((e) => e.field !== "mainComponent");
  const keptOf = (isKept) => ({ stale: listed.filter((e) => e.verdict === "stale" && !isKept(e)).length, keptListed: listed.filter(isKept).length });
  const holderNames = [...holders].map((id) => (byId.get(id) || {}).name).filter(Boolean);
  const keptStep = (n) => (n ? { keptStep: (holderNames.length ? "on " + holderNames.slice(0, 3).join(", ") + ": " : "") + HAND } : {});
  const unstated = (gaps) => (gaps.length ? { unstated: { gaps, assisted: {} } } : {});
  const gaps = [...plan.dropped.map((at) => ({ at, kind: "notJudged", why: "the reset drops content in it or beside it, so the clone does not show the component's value: kept as the screen has it" })),
    ...plan.unread.map((at) => ({ at, kind: "unread", why: "Figma could not read it on the screen or its clone" }))];
  Object.assign(row, { hash, reverts, ...keptOf(listedOutside), ...unstated(gaps), ...(dropped && dropped.length && { kept: dropped }) });
  Object.assign(row, keptStep(row.keptListed));
  // (the write's own reset, made on clone B, dropped something: never written, said)
  if (judgement.droppedB && judgement.droppedB.length) return { ...row, left: "the reset the write makes drops " + judgement.droppedB.join(", ") + ": nothing written", step: HAND };
  if (plan.unread.length) return { ...row, left: "Figma could not read a listed field on the screen or its clone: nothing written, the expected state unknown" };
  // (what the reset leaves for the write to set alone: a real change a placed instance outside the reset set owns. A
  // prediction: the write sets alone whatever real change the reset did not bring to the clone's value)
  const reals = judged.filter((e) => e.verdict === "real");
  const alone = reals.filter(outside);
  // (a swap by hand holding the screen's slot content stays as it is, said with its step, and everything beneath it
  // kept as the screen holds it; the rest of the screen is written. Met on the copy 2026-12-14: five Modal screens
  // left whole kept icon colours no property gives. Any other change that cannot be set alone leaves the screen)
  const leftSwaps = [];
  for (const e of alone) {
    const a = aloneOf(e, byId.get(e.id), e.now, slotted, pathOf);
    if (!a.why) continue;
    if (a.keepSwap && !reals.some((r) => r !== e && under(pathOf(e.id), pathOf(r.id)))) { leftSwaps.push({ e, why: a.why, step: a.step }); continue; }
    return { ...row, left: a.why, step: a.step };
  }
  const keptSwap = (id) => { const p = paths.get(id); return !!p && leftSwaps.some((l) => under(pathOf(l.e.id), p)); };
  for (const l of leftSwaps) for (const list of [judged, reals, alone]) list.splice(list.indexOf(l.e), 1);
  // (nothing else to write: the screen left, as one held by the swap alone)
  if (leftSwaps.length && !reals.length && !R.size) return { ...row, left: leftSwaps[0].why, step: leftSwaps[0].step };
  if (leftSwaps.length) {
    row.reverts = reverts.filter((r, i) => !leftSwaps.some((l) => l.e === revertOf[i]));
    row.leftChanges = leftSwaps.map((l) => ({ layer: where(l.e), field: l.e.field, why: l.why, step: l.step }));
  }
  const snap = await snapshotOf(want, plan, byId, keptSwap, new Set(leftSwaps.map((l) => l.e.id)));
  if (snap.why) return { ...row, ...(snap.unread && unstated([...gaps, { at: snap.unread, kind: "unread", why: snap.why }])), left: snap.why, step: "select the layer → Reset changes, by hand, keeping what it needs" };
  if (!write) return { ...row, dry: true, alonePredicted: alone.length, judged: { reset: [...R], dropped: judgement.dropped || [], droppedB: judgement.droppedB || [], verdicts: [...verdicts], mains: want.map((w) => [w.id, w.main ? w.main.id : null, w.props]) } };
  if (!opts.hash || opts.hash !== hash) return { ...row, left: opts.hash ? "the screen changed since the dry run the go was given on: run the dry run again" : "no dry run approved for this screen: run the dry run first" };
  // (every slot's children, in order, before the write: the read back and a restore hold them)
  const slotKids = [...byId.values()].filter((n) => n.type === "SLOT").map((n) => ({ id: n.id, name: n.name, kids: (n.children || []).map((c) => c.id).join(",") }));
  snap.slots = slotKids;
  kept.set(screen.id, JSON.stringify(snap));
  // (every field but the judged ones put back: the judged stay as the resets and the writes alone leave them)
  const judgedKeys = new Set(judged.map((e) => e.id + "|" + e.field));
  const back = snap.fields.filter((e) => !judgedKeys.has(e.of) && !e.swapOnly);
  const swapped = plan.entries.filter((e) => e.field === "mainComponent" && e.cls === "judged" && !leftSwaps.some((l) => l.e === e)).map((e) => e.id);
  const swapPaths = swapped.map((id) => paths.get(id)).filter(Boolean);
  const underSwap = (id) => { const p = paths.get(id); return !!p && swapPaths.some((sp) => under(sp, p)); };
  const setAlone = [], swappedAlone = [];
  const sized = new Set(), realAt = new Map(reals.map((e) => [e.id + "|" + e.field, e]));
  let error = null;
  // (a change set alone that fails is tagged: the screen is restored and left by hand, and the run goes on)
  const byHand = (err) => Object.assign(err instanceof Error ? err : new Error(String(err)), { alone: true });
  const apply = async (e, x, now) => { try { await applyAlone(e, x, now); } catch (err) { throw byHand(err); } };
  const applyAlone = async (e, x, now) => {
    const a = aloneOf(e, x, now, slotted, pathOf);
    if (a.why) throw new Error(a.why);
    for (const o of a.ops) {
      if (o.swapTo) {
        // (figma-fact:swap-replaces-children; its props are set back as the judge sets them, and any that do not fit the component are left)
        const m = await figma.getNodeByIdAsync(o.swapTo); if (!m) throw new Error((x.name || e.id) + " mainComponent: the component to swap back to is not in the file");
        x.swapComponent(m); fresh();
        const w = want.find((q) => q.id === x.id);
        try { await W.setPropsBack(x, w ? w.props : {}); } catch (err) { if (!/Unable to find a variant/.test(String(err && err.message))) throw err; } finally { fresh(); }
        swappedAlone.push(x);
        continue;
      }
      await W.setValue(x, o.f, o.v);
    }
    setAlone.push(e);
  };
  let aloneFailed = false;
  try {
    await W.resetAs(screen, want, { reset: (w) => R.has(w.id) }); fresh();
    // (beneath a swap kept, every instance's component and props as the screen held them, as a restore sets them: the
    // judge left them unjudged, so a reset there must take nothing away. Met on the copy 2026-12-14: a Button swapped by
    // hand inside a kept Modal, swapped back by its reset)
    for (const i of snap.instances || []) {
      if (!keptSwap(i.id) || !i.main) continue;
      const x = await nodeOf(i.id); if (!x) throw new Error(i.id + ", beneath a swap kept, is gone");
      const m = await x.getMainComponentAsync();
      if (!m || m.id !== i.main) { x.swapComponent(await figma.getNodeByIdAsync(i.main)); fresh(); }
      await W.setPropsBack(x, i.props); fresh();
    }
    // (swaps first, so what the screen keeps on a swapped instance is put back over it; then the fields)
    for (const e of reals.filter((e) => e.field === "mainComponent")) {
      const x = await nodeOf(e.id); if (!x) throw new Error((e.id) + " is gone");
      let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { m = null; }
      if (!m || m.id !== e.expectedId) await apply(e, x);
    }
    fresh(); const errs = await putBack(back);
    if (errs.length) throw new Error(errs[0]);
    for (const e of reals.filter((e) => e.field !== "mainComponent")) {
      const x = await nodeOf(e.id);
      if (!x) { if (underSwap(e.id)) continue; throw new Error(e.id + " is gone"); }
      const now = W.read(x, e.field);
      if (JSON.stringify(now) !== JSON.stringify(e.expected)) await apply(e, x, now);
    }
    // (a place again once every layoutPositioning is final, a judged one set alone included)
    const placeErrs = await putBack(back.filter((e) => e.f === "x" || e.f === "y"));
    if (placeErrs.length) throw new Error(placeErrs[0]);
    // (a size set alone by resize turns its sizing to fixed: each sizing mode on that layer back as it must be, the
    // clone's where it is a real change, else the screen's)
    for (const e of setAlone) if (e.field === "width" || e.field === "height") sized.add(e.id);
    for (const q of snap.fields.filter((q) => SIZING.includes(q.f) && sized.has(q.id))) {
      const r = realAt.get(q.id + "|" + q.f), v = r ? r.raw : q.v, x = await nodeOf(q.id);
      try { if (x && JSON.stringify(rounded(W.readValue(x, q.f))) !== JSON.stringify(rounded(v))) await W.setValue(x, q.f, v); } catch (err) { throw byHand(err); }
    }
  } catch (e) { error = String((e && e.message) || e); aloneFailed = !!(e && e.alone); }
  // (read back: every judged field as the judge's clone holds it, a swap by its component's id; everything put back as
  // it was; every instance's props; every slotted layer by its id. Only a layer under a swap reverted may be gone.)
  const differs = [], carried = [];
  fresh();
  if (!error) {
    // (every layer the screen put in a slot still there, by its id: a reset that put the slot's own content back in its
    // place, met live, is a loss no listed field shows)
    for (const w of slotted) { if (underSwap(w.id)) continue; let got = null; try { got = await nodeOf(w.id); } catch (e) { got = null; } if (!got) differs.push((w.name || w.id) + ", put in a slot by the screen, is gone"); }
    for (const e of judged) {
      const x = await nodeOf(e.id);
      if (!x) { if (!underSwap(e.id)) differs.push(e.id + " is gone"); continue; }
      if (e.field === "mainComponent") { let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { m = null; } if (!m || m.id !== e.expectedId) differs.push((x.name || e.id) + " mainComponent"); continue; }
      if (JSON.stringify(W.read(x, e.field)) !== JSON.stringify(e.expected)) differs.push((x.name || e.id) + " " + e.field);
    }
    // (every slot's children the same ids in the same order: a slot refilled with its defaults is a loss no field shows)
    for (const q of slotKids) { if (underSwap(q.id)) continue; const n = await nodeOf(q.id); if (!n) { differs.push((q.name || q.id) + ", a slot, is gone"); continue; } if ((n.children || []).map((c) => c.id).join(",") !== q.kids) differs.push((q.name || q.id) + ": its children changed"); }
    // (a size set alone: its sizing modes as they must be)
    for (const q of snap.fields.filter((q) => SIZING.includes(q.f) && sized.has(q.id))) { const r = realAt.get(q.id + "|" + q.f), x = await nodeOf(q.id); if (x && JSON.stringify(W.read(x, q.f)) !== JSON.stringify(rounded(r ? r.raw : q.v))) differs.push((x.name || q.id) + " " + q.f); }
    for (const e of back) { const x = await nodeOf(e.id); if (!x) { if (!underSwap(e.id)) differs.push(e.id + " is gone"); continue; } if (placeOff(x, e.f)) continue; if (JSON.stringify(W.read(x, e.f)) !== JSON.stringify(rounded(placeAt(x, e)))) differs.push((x.name || e.id) + " " + e.f); }
    // (every instance's component as it must be: a swap reverted by its clone's, every other as the screen held it, so a
    // valid swap no reset may undo, a template's, is read back too)
    for (const w of want) {
      if (swapped.includes(w.id) || underSwap(w.id) || !w.main) continue;
      const x = await nodeOf(w.id); if (!x) continue;
      let m = null; try { m = await x.getMainComponentAsync(); } catch (err) { m = null; }
      if (!m || m.id !== w.main.id) differs.push((x.name || w.id) + " component");
    }
    // (an instance whose swap by hand the write reverted holds the reset component's props now, never the screen's)
    for (const w of want) { if (swapped.includes(w.id) || underSwap(w.id)) continue; const x = await nodeOf(w.id); if (!x) { differs.push(w.id + " is gone"); continue; } const now = {}; for (const [k, v] of Object.entries(x.componentProperties || {})) now[k] = v.value; for (const [k, v] of Object.entries(w.props)) if (k in now && now[k] !== v) differs.push((x.name || w.id) + " prop " + k); }
    // (a swap set alone: no change carried onto the new layers beneath it, which Figma's swapComponent keeps by layer
    // name; the clone's held none. Looked for on the lists of the instances beneath it, its own, and those of the
    // components around it: Figma lists a nested instance's changes on its own list)
    for (const x of swappedAlone) {
      const beneath = new Set(x.findAll(() => true).map((n) => n.id));
      const around = [...x.findAll((n) => n.type === "INSTANCE"), x, ...(function* up(n) { for (let q = n.parent; q; q = q.parent) yield q; })(x)];
      if (around.some((a) => { if (a.type !== "INSTANCE") return false; let ovs = []; try { ovs = a.overrides || []; } catch (err) { ovs = []; } return ovs.some((o) => beneath.has(o.id)); })) carried.push(x.name || x.id);
    }
  }
  if (error || differs.length || carried.length) {
    const restored = await restore(snap);
    // (a restore that did not bring everything back keeps its snapshot, for the next run to try again)
    if (restored) kept.set(screen.id, "");
    // (a change Figma carried onto a swapped component's layers by name is known Figma behaviour: the screen restored
    // is left with the step by hand, and the run goes on; anything else stops it)
    if (!error && !differs.length && restored) return { ...row, left: carried.join(", ") + ": swapping back carries changes onto the component's layers by name", step: HAND, restored };
    if (aloneFailed && restored) return { ...row, left: error + ": a change that cannot be set alone", step: HAND, restored };
    // (beside a swap kept, a read back that differs is that limit, not a wrong judge: restored, left, the run goes on)
    if (leftSwaps.length && restored) return { ...row, left: (error || "read back differs: " + [...differs, ...carried].slice(0, 3).join("; ")) + ", beside " + leftSwaps[0].e.id + " kept", step: HAND, restored };
    return { ...row, error: error || "read back differs from the judge's clone: " + [...differs, ...carried.map((c) => c + ": changes carried onto the swapped component's layers")].slice(0, 4).join("; "), restored, stop: true };
  }
  kept.set(screen.id, "");
  // (what is left listed, read from the instances' lists as they are now: a stale touch, or a real change set alone to
  // the component's value, on a component never reset. Counted kept, never cleared)
  const now = listedOn((await W.instancesOf(screen)).all);
  const counts = keptOf((e) => now.has(e.id + "|" + e.field));
  const base = { ...row }; delete base.keptStep;
  return { ...base, ...counts, ...keptStep(counts.keptListed), written: true, alone: setAlone.length };
}

// The rows' reverts as distinct changes first (the same change on copied screens is one), then their instances.
function distinct(rows) {
  // (a screen left or restored reverted nothing: only a dry run's and a written screen's reverts count)
  const counted = (rows || []).filter((r) => r.dry || r.written);
  const reverted = distinctCount(counted.flatMap((r) => (r.reverts || []).map((c) => ({ ...c, screen: r.id }))));
  return { reverted, counts: { reverted: reverted.length, revertedInstances: reverted.reduce((n, x) => n + x.instances, 0), stale: counted.reduce((n, r) => n + (r.stale || 0), 0), notJudged: counted.reduce((n, r) => n + ((r.unstated || {}).gaps || []).filter((g) => g.kind === "notJudged").length, 0), keptListed: counted.reduce((n, r) => n + (r.keptListed || 0), 0) } };
}

return { repairScreen, distinct, restore, NS };
