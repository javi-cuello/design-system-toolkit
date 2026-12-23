// figma-screens-repair — scripts/relink-foreign.js (step 2, exact relinks: a component from another library)
// Runs inside the Figma plugin context after the screens prelude (FCA, figma, W: tools/shared/screens-walk.js),
// relink-book.js (RELINK) and relink-look.js (LOOK): the audit's own finder (FCA.composedFrame) names each placed instance whose component is not the official library's. It is
// swapped for the official one of the same name when Figma's own swap, tried on a throwaway clone, leaves all the
// screen shows the same. Else each official one it could be is tried the same way and offered with what would differ:
// the one of its name, or the variants nearest to it in the set of its name. One the person picks is swapped in, held to
// the differences they were shown. A swap that would lose what the screen itself set is never made, picked or not. A dry run unless `write`.
//   relinkForeign(screen, official, { write, sources, importMs, picks }) →
//     { id, screen, swapped: [row], offered: [row], left?: { key, why }, dry | written, restored?, stop? }
// `official`: the official library's published components, [{ key, name, set: { key, name } | null }], name the variant's
// own ("Size=md, State=Default") in a set. `sources`: as the finder takes it, { components: Set of published keys }.
// row: { key, layer, id, from, to, why?, pick?, refused?, take?, differs?, more?, mark?, lost?, candidates? }. `take`, the key a pick
// names. `differs`: [{ layer, at, field, from, to }], at most eight, `at` as relink-look.js says it, and `mark` stands for all of them.
// `lost`: what the screen set that the swap would lose, so nothing can be picked. `candidates`, where more than one is offered: each
// { name, key, off?, unlike?, differs?, more?, mark?, lost?, why? }, `off` the properties it differs by and `unlike` how many.
// `written`: whether any was swapped. `left`: an import that hung, or a write that missed; `restored` whether that one
// is back as it was, `stop` when it is not.

const said = RELINK.said;
const { OWN, COMPARED, setOf, nameOf, baseOf, bindingOf, shown, lookOf, mainsIn, wholeOf, differencesOf, setProps, cloneOn, saidOf, placedAs } = LOOK;
// (one answer of Figma's, waited for within the call's time; `tidy`, while a write is put back, within the time spared too)
let wait = 15000, tidy = false;
const held = (ask) => RELINK.held(ask, wait, tidy);

// (the one official component of that name: the set's name and the same property=value pairs in any order, or the
// component's own name where neither is in a set)
const pairsOf = (name) => JSON.stringify(String(name).split(",").map((s) => s.trim()).sort());
function matchesOf(main, official) {
  const set = setOf(main);
  return official.filter((o) => (set ? !!o.set && o.set.name === set.name && pairsOf(o.name) === pairsOf(main.name) : !o.set && o.name === main.name));
}

// (where none has its name whole, those in the set of its name, or the one alone: nearest first, `off` the properties that
// differ, at most MOST and any tied with the last)
const MOST = 3;
function nearestOf(main, official) {
  const set = setOf(main), name = set ? set.name : main.name, was = set ? main.name.split(",").map((s) => s.trim()) : [];
  const all = official.filter((o) => (o.set ? o.set.name : o.name) === name).map((o) => {
    const is = o.set ? o.name.split(",").map((s) => s.trim()) : [], of = (list, p) => { const x = list.find((y) => y.split("=")[0] === p); return x ? x.split("=").slice(1).join("=") : "none"; };
    const off = [...new Set([...was, ...is].map((x) => x.split("=")[0]))].filter((p) => of(was, p) !== of(is, p)).map((p) => p + " " + of(was, p) + " → " + of(is, p));
    return { ...o, unlike: off.length, off: off.join(", ") };
  }).sort((a, b) => a.unlike - b.unlike || (a.name < b.name ? -1 : 1));
  return all.filter((o, k) => k < MOST || o.unlike === all[MOST - 1].unlike).slice(0, 2 * MOST);
}

// (what the screen set on the instance itself: of OWN the fields Figma lists, and each binding that is not its
// component's → { fields, bound })
function ownOf(node, main) {
  const set = new Set((node.overrides || []).filter((o) => o.id === node.id).flatMap((o) => o.overriddenFields || []));
  const a = node.boundVariables || {}, b = main.boundVariables || {}, unlike = (f) => JSON.stringify(a[f] || null) !== JSON.stringify(b[f] || null);
  return { fields: OWN.filter((f) => set.has(f)), bound: set.has("boundVariables") ? [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(unlike) : [] };
}
// ---- what the screen set, to be found again after the swap
// (each layer by the names on the way down to it, a repeated one counted, since a swap gives every layer another id;
// `slot`, inside a slot; `hidden`, shut by a layer above; `shut`, by itself too)
function placesOf(root) {
  const ids = new Map(), at = new Map();
  const go = (x, path, slot, hidden) => {
    const seen = {}, l = { node: x, path, slot, hidden, shut: hidden || x.visible === false };
    ids.set(x.id, l); at.set(path, l);
    for (const c of x.children || []) { seen[c.name] = (seen[c.name] || 0) + 1; go(c, path + " / " + c.name + (seen[c.name] > 1 ? " (" + seen[c.name] + ")" : ""), slot || x.type === "SLOT", l.shut); }
  };
  go(root, "", false, false);
  return { ids, at };
}
const HUGS = { width: "layoutSizingHorizontal", height: "layoutSizingVertical" };
const text = (v) => (v === undefined ? undefined : JSON.stringify(v));
// (the variable a property is bound to)
const boundTo = (p) => (((p && p.boundVariables) || {}).value || {}).id || null;
// (one thing a layer holds, as text to compare: a property by its base name and type, a binding, a slot's content layer by layer,
// a component, or a field. Throws where it cannot be read, or two are named alike)
function heldBy(l, what, name, mains, type) {
  const x = l.node;
  if (what === "property") { const p = Object.entries(x.componentProperties || {}).filter(([k, v]) => baseOf(k) === name && v.type === type); if (p.length > 1) throw new Error("two of its properties are named " + name); return p.length ? text([p[0][1].value, boundTo(p[0][1])]) : undefined; }
  if (what === "binding") return text(bindingOf(x, name));
  if (what === "slot") return text(x.findAll(() => true).map((y) => [y.type, y.name, y.visible !== false, y.type === "INSTANCE" ? mains.get(y.id) || null : null, y.type === "TEXT" ? y.characters : null, y.reactions || []]).concat(unseenIn(l, mains)));
  if (name === "mainComponent") { const m = mains.get(x.id); if (!m) throw new Error("mainComponent cannot be read"); return text(m); }
  if (name === "reactions") return text(x.reactions || []);
  return text(shown(OVERRIDES.rounded(W.readValue(x, name))));
}
// (a slot's hidden layers, whole, since the look reads none of what they hold; where auto layout places or sizes one, that is the layout's)
const unseenIn = (l, mains) => wholeOf(l.node, { mains, names: new Map() }, (y) => y.spot && (l.shut || y.hidden || y.node.visible === false)).map(({ spot, held: h }) => {
  let y = l.node; for (const k of spot.split("/").slice(1)) y = y.children[k];
  if (y.parent.layoutMode && y.parent.layoutMode !== "NONE" && y.layoutPositioning !== "ABSOLUTE") for (const f of ["x", "y", "relativeTransform", "fillGeometry", ...Object.keys(HUGS).filter((k) => y[HUGS[k]] !== "FIXED")]) delete h[f];
  return [spot, h];
});
// (what the screen set on the instance: what Figma's own lists name, the instance's and each one's nested in it, its
// prototype links and what its slots hold, save what its component has the same → { set: [{ path, what, name, type, value,
// said }] } or { why } where one cannot be found or read. A shown field that cannot be read alone is left to the look)
async function setOn(node, main) {
  const here = placesOf(node), there = placesOf(main), mains = await held(() => mainsIn(node)), own = await held(() => mainsIn(main)), set = new Map();
  const add = (l, what, name, type) => {
    // (a side that hugs its content is not a size the screen set, though Figma lists it as one once the words change:
    // figma-fact:hug-size-listed-as-override. On a layer that shows, the look names the new size)
    if (what === "field" && HUGS[name] && l.node[HUGS[name]] === "HUG") return null;
    let v, was; const plain = there.at.get(l.path);
    try { v = heldBy(l, what, name, mains, type); } catch (e) { return what === "field" && !l.shut && COMPARED.includes(name) ? null : said(e); }
    try { was = plain && heldBy(plain, what, name, own, type); } catch (e) { was = undefined; }
    if (v !== was) set.set([l.path, what, name, type].join("|"), { path: l.path, what, name, type, value: v, said: (what === "field" ? name : what === "slot" ? "content" : what + " " + name) + " on " + node.name + l.path + (l.path && l.shut ? ", hidden" : "") });
    return null;
  };
  const lists = [...here.ids.values()].filter((l) => l.node.type === "INSTANCE" && !l.slot).flatMap((l) => l.node.overrides || []);
  if ((node.reactions || []).length) lists.push({ id: node.id, overriddenFields: ["reactions"] });
  for (const o of lists) {
    const l = here.ids.get(o.id), fields = o.overriddenFields || [];
    if (!l && fields.length) return { why: "the screen set " + fields.join(", ") + " on a layer that cannot be found, which the swap may lose unseen" };
    // (a slot's content is held whole, below; the instance's own properties go with the swap)
    if (!l || l.slot) continue;
    const a = l.node, plain = (there.at.get(l.path) || {}).node, keys = (p) => [a, plain].flatMap((x) => Object.keys((x && x[p]) || {}));
    for (const f of fields) {
      let bad = null;
      if (f === "componentProperties") { if (l.path) for (const x of [a, plain]) for (const [k, p] of Object.entries((x && x[f]) || {})) if (p.type !== "SLOT") bad = bad || add(l, "property", baseOf(k), p.type); }
      else if (f === "boundVariables") for (const k of keys(f)) bad = bad || add(l, "binding", k);
      else bad = add(l, "field", f);
      if (bad) return { why: "not judged: the screen set " + f + " on " + node.name + l.path + ", " + bad };
    }
  }
  for (const l of here.ids.values()) if (l.node.type === "SLOT" && !l.slot) { const bad = add(l, "slot", ""); if (bad) return { why: "not judged: the content of " + node.name + l.path + ", " + bad }; }
  return { set: [...set.values()] };
}
// (what of it a swapped one no longer holds, each in words)
async function lostOn(node, set) {
  const mains = await held(() => mainsIn(node)), at = placesOf(node).at;
  return set.filter((q) => { const l = at.get(q.path); try { return !l || heldBy(l, q.what, q.name, mains, q.type) !== q.value; } catch (e) { return true; } }).map((q) => q.said);
}
// ---- the swap and its props, the same on the clone and on the screen
function propsOf(node, main) {
  let defs = null; try { defs = (setOf(main) || main).componentPropertyDefinitions || null; } catch (e) { defs = null; }
  return Object.entries(node.componentProperties || {}).map(([key, p]) => ({ key, base: baseOf(key), type: p.type, value: p.value, bound: boundTo(p), def: defs && defs[key] ? defs[key].defaultValue : undefined }));
}
// (properties given their variables again, [{ key, base, value, bound }] → those that did not take, as differences)
async function bindProps(node, want) {
  const lost = [], of = (key) => (node.componentProperties || {})[key];
  for (const { key, base, value, bound } of want) {
    if (boundTo(of(key)) !== bound) try {
      const v = await held(() => figma.variables.getVariableByIdAsync(bound));
      if (v) await held(() => W.setPropsBack(node, { [key]: figma.variables.createVariableAlias(v) }));
    } catch (e) { if (e && e.late) throw e; }
    const p = of(key); if (boundTo(p) !== bound || p.value !== value) lost.push({ layer: node.name, at: "", field: "binding of property " + base, from: bound, to: boundTo(p) });
  }
  return lost;
}
// (the words each text of a layer shows, in order; a hidden layer's are not among them)
const wordsOf = (node) => (node.type === "TEXT" ? [node.characters] : (node.children || []).filter((c) => c.visible !== false).flatMap(wordsOf));
// (a swap keeps the instance's own name, fills and size and brings the new component's layers: figma-fact:swap-replaces-children)
// → the properties the swap could not keep, as differences
async function swapTo(node, component, props) {
  const before = wordsOf(node), moved = [];
  node.swapComponent(component);
  const now = Object.entries(node.componentProperties || {}), want = {}, ties = [], lost = [];
  // (libraries name a part's one text their own way: where each has a single text property, the words go to it, held
  // below to the same words showing, since the other's one text may be a count beside a label)
  const texts = now.filter(([, v]) => v.type === "TEXT"), lone = texts.length === 1 && props.filter((p) => p.type === "TEXT").length === 1 ? texts : [];
  for (const p of props) {
    // (a slot's content is compared as layers, never set as a value; a variant's axes are the component's own)
    if (p.type === "SLOT" || (p.type === "VARIANT" && !p.bound)) continue;
    // (one at its old component's default was never the screen's: the official one's own default stands, and the look judges it)
    if (!p.bound && p.def !== undefined && p.value === p.def) continue;
    const same = p.type === "TEXT" && lone.length ? lone : now.filter(([k, v]) => baseOf(k) === p.base && v.type === p.type);
    const gone = { layer: node.name, at: "", field: (p.type === "VARIANT" ? "binding of property " : "property ") + p.base, from: p.value, to: null };
    if (same.length !== 1 || props.filter((q) => q.base === p.base && q.type === p.type).length > 1 || (p.type === "VARIANT" && same[0][1].value !== p.value)) { lost.push(gone); continue; }
    if (p.bound) ties.push({ ...p, key: same[0][0] }); else want[same[0][0]] = p.value;
    if (baseOf(same[0][0]) !== p.base) moved.push(gone);
  }
  const refused = [...await held(() => setProps(node, want)), ...await bindProps(node, ties)], after = wordsOf(node);
  return [...lost, ...moved.filter((d) => !before.includes(d.from) || JSON.stringify(before) !== JSON.stringify(after)), ...refused];
}

// Figma's own swap on a clone → { why } where it could not be judged, else { before, after, all, lost }: the look before and
// after, every difference between them, and what the screen set that it would lose, in words.
async function judge(page, host, node, component, props, own, set) {
  const before = await held(() => lookOf(host, node, own));
  if (before.unread.length) return { why: "not judged: " + before.unread[0] + " cannot be read" };
  const clone = await held(() => cloneOn(page, host));
  try {
    const twin = W.at(clone, W.pathOf(host, node));
    if (!twin || twin.type !== "INSTANCE") return { why: "not judged: its clone has no such layer" };
    // (a clone that shows something else before the swap judges another screen)
    const start = await held(() => lookOf(clone, twin, own)), off = differencesOf(before, start, false)[0];
    if (start.unread.length || off) return { why: "not judged: a clone does not show the same before the swap (" + (start.unread[0] || off.layer + " " + off.field) + ")" };
    // (nor one that does not hold what the screen set: nothing could be said of what the swap loses)
    const bare = await lostOn(twin, set);
    if (bare.length) return { why: "not judged: a clone does not hold the " + bare[0] };
    const gone = await swapTo(twin, component, props), after = await held(() => lookOf(clone, twin, own));
    if (after.unread.length) return { why: "not judged: " + after.unread[0] + " cannot be read after the swap" };
    // (the clone stands elsewhere: the place is the screen's)
    for (const f of ["x", "y"]) after.layers[0].fields[f] = before.layers[0].fields[f];
    return { before, after, all: [...gone, ...differencesOf(before, after, false)], lost: [...gone.map((d) => d.field + " (" + d.from + ")"), ...await lostOn(twin, set)] };
  } finally { try { clone.remove(); } catch (e) { /* the page goes with it */ } }
}
const whyOf = (j, nested) => (j.lost.length ? "the swap would lose what the screen set: " + j.lost[0] : j.all.some((d) => d.inSlot) ? "holds slot content the swap does not keep the same" : nested ? "nested inside another instance, and the swap changes what it shows" : "the swap changes what the screen shows");

// (the outermost instance around a layer, itself where none; `slot`: false where the nearest one holds it as its own
// layer, not in a slot)
function hostOf(node) {
  let host = node, slot = null;
  for (let x = node.parent; x && x.type !== "PAGE"; x = x.parent) { if (slot === null && (x.type === "SLOT" || x.type === "INSTANCE")) slot = x.type === "SLOT"; if (x.type === "INSTANCE") host = x; }
  return { host, slot: slot !== false };
}

async function relinkForeign(screen, official, opts) {
  const write = !!(opts && opts.write), ms = (opts && opts.importMs) || 15000, key = "screen-foreign|" + screen.id;
  const found = (await RELINK.finds(() => FCA.composedFrame(screen, [], { sources: (opts && opts.sources) || {} }))).filter((f) => f.kind === "foreign" && f.what === "component");
  const end = {};
  wait = ms;
  let page = null, halted = null, any = false;
  return RELINK.account(screen, key, "swapped", found, async (book) => {
  const imported = RELINK.importer((k) => figma.importComponentByKeyAsync(k), ms, "component");
  try {
    // (innermost first: a swap around a layer can give that layer another id)
    for (const f of [...found].reverse()) {
      const row = { key, layer: f.path, id: f.id, from: f.name, to: null };
      const offer = book.offering(f, row);
      if (!halted && RELINK.over()) halted = RELINK.LATE;
      if (halted) { offer(halted, true); continue; }
      let node = null, main = null, miss = "Figma gives none", gone = null;
      try {
        ({ value: node, why: gone } = await RELINK.layerOf(screen, f.id, ms));
        main = node ? await held(() => node.getMainComponentAsync()) : null;
      } catch (e) { main = null; miss = said(e); }
      if (gone) { offer(gone, true); continue; }
      if (!main) { offer("not judged: its component cannot be read: " + miss, true); continue; }
      row.from = nameOf(main, setOf(main));
      const { host, slot } = hostOf(node);
      if (!slot) { offer("nested inside another instance, not in a slot of it"); continue; }
      const same = matchesOf(main, official), options = same.length ? same : nearestOf(main, official), one = same.length === 1;
      if (!options.length) { offer("no component of that name"); continue; }
      let props, own, on;
      try { props = propsOf(node, main); own = ownOf(node, main); on = await setOn(node, main); } catch (e) { on = { why: "not judged: " + said(e) }; }
      if (one) row.to = nameOf(same[0], same[0].set);
      if (on.why) { offer(on.why, true); continue; }
      for (const o of options) {
        const got = RELINK.over() ? { why: RELINK.LATE } : await imported(o.key);
        if (got.hung) end.left = { key, why: got.why };
        o.component = got.value; o.unread = !!got.hung || got.why === RELINK.LATE;
        try { o.j = !got.value ? { why: got.why } : await judge(page || (page = W.throwaway()), host, node, got.value, props, own, on.set); } catch (e) { o.j = { why: "not judged: " + said(e) }; }
      }
      // (nothing known of one the library or the call's time left unread: its row asks nothing, so an answer given stands)
      const unread = options.find((o) => o.unread); if (unread) { row.to = null; offer(unread.j.why, true); continue; }
      const exact = one && !options[0].j.why && !options[0].j.all.length && !options[0].j.lost.length;
      if (one && !exact) { const { why, ...judged } = saidOf(options[0].j); Object.assign(row, why ? {} : { take: options[0].key }, judged); }
      if (!one) row.candidates = options.map((o) => ({ name: nameOf(o, o.set), key: o.key, ...(o.off && { off: o.off, unlike: o.unlike }), ...saidOf(o.j) }));
      const why = one ? options[0].j.why || whyOf(options[0].j, host !== node) : same.length ? same.length + " components of that name (" + same.map((m) => m.key).join(", ") + ")" : "no component has every property of its name: the nearest in its set are offered";
      if (RELINK.kept(opts && opts.picks, "screen-foreign", row)) { offer(RELINK.KEPT); continue; }
      // (a pick is taken on the differences it was given on, and never where something the screen set would go)
      const pick = exact ? null : RELINK.pickOf(opts && opts.picks, "screen-foreign", row), chosen = exact ? options[0] : pick && pick.take ? options.find((o) => o.key === pick.take) : null;
      if (pick && pick.stale) row.refused = pick.stale;
      else if (pick && !chosen) row.refused = "the picked component is not one of those offered";
      else if (chosen && (chosen.j.why || chosen.j.lost.length)) row.refused = chosen.j.why || whyOf(chosen.j);
      // (any part tried and left without a verdict: every `why` of a judge says so)
      if (!chosen || row.refused) { const blind = options.find((o) => o.j.why); offer(why, blind && blind.j.why); continue; }
      const holds = RELINK.holds(opts && opts.picks, node); if (holds) { offer(holds); continue; }
      const j = chosen.j, component = chosen.component, name = nameOf(chosen, chosen.set), { candidates, ...rest } = row, taken = { ...rest, to: name, take: chosen.key, mark: "same", ...(!exact && { pick: name, ...saidOf(j) }) };
      const unseen = RELINK.unlisted(opts, "screen-foreign", taken); if (unseen) { offer(unseen); continue; }
      if (!write) { book.done(f, taken); continue; }
      // (someone may have edited it while it was judged: read again, the look last, and nothing waited for from there to the swap)
      try {
        const m = await held(() => node.getMainComponentAsync()), again = await setOn(node, main), now = await held(() => lookOf(host, node, own));
        if (!m || m.id !== main.id || now.unread.length || differencesOf(j.before, now, true).length || text([again, propsOf(node, main), ownOf(node, main)]) !== text([on, props, own])) { offer(RELINK.MOVED, true); continue; }
      } catch (e) { offer("not judged: " + said(e), true); continue; }
      if (RELINK.over()) { halted = RELINK.LATE; offer(halted, true); continue; }
      // (the write: the same swap, read back against what the clone showed after its own, and against what the screen set.
      // A miss is swapped back and ends the screen)
      try {
        const gone = await swapTo(node, component, props), now = await held(() => lookOf(host, node, own)), m = await held(() => node.getMainComponentAsync());
        const d = [...gone, ...differencesOf(j.after, now, placedAs(host, j.before, j.after))][0], lost = (await lostOn(node, on.set))[0];
        if (!m || m.id !== component.id || now.unread.length || d || lost) throw Object.assign(new Error("not the same once swapped (" + (d ? d.layer + " " + d.field : now.unread[0] || lost || (m ? "its component" : "its component, which cannot be read")) + ")"), { unread: !d && (now.unread.length > 0 || (!lost && !m)) });
        book.done(f, taken); any = true;
      } catch (e) {
        // (a component that cannot be read is swapped back all the same)
        let back = false; tidy = true;
        try {
          const m = await held(() => node.getMainComponentAsync()).catch(() => null);
          if (!m || m.id !== main.id) node.swapComponent(main);
          await held(() => W.setPropsBack(node, Object.fromEntries(props.filter((p) => p.type !== "SLOT" && !p.bound).map((p) => [p.key, p.value]))));
          const loose = await bindProps(node, props.filter((p) => p.bound)), now = await held(() => lookOf(host, node, own)), has = node.componentProperties || {}, is = await held(() => node.getMainComponentAsync());
          back = !loose.length && !!is && is.id === main.id && !now.unread.length && !differencesOf(j.before, now, true).length && !(await lostOn(node, on.set)).length && props.every((p) => p.type === "SLOT" || (has[p.key] && has[p.key].value === p.value && boundTo(has[p.key]) === p.bound));
        } catch (err) { back = false; } finally { tidy = false; }
        const missed = row.layer + ": " + said(e) + (back ? ", swapped back" : ", and not back as it was");
        end.left = { key, why: missed }; end.restored = back; if (!back) end.stop = any = true;
        offer(missed, !!(e && (e.late || e.unread))); halted = "not reached: the write of another instance on this screen missed";
      }
    }
  } finally {
    if (page) { try { page.remove(); } catch (e) { await held(() => W.sweep()).catch((err) => { end.left = end.left || { key, why: "its throwaway page was left: " + said(err) }; }); } }
    // (the walk keeps a screen's instances once read)
    if (write) W.forget(screen.id);
  }
  return { ...end, ...(write ? { written: any } : { dry: true }) };
  });
}

return { relinkForeign };
