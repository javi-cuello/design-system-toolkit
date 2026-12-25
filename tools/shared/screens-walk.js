// tools/shared/screens-walk.js
// The screens of a product file as both the screens audit (figma-screens-audit) and the repair (figma-screens-repair)
// read them: which pages hold screens, a selection's screens, every screen walked by the composed-frame walk
// (figma-components-audit's FCA.composedFrame, handed in as FCA), each screen's placed instances, and Figma's own reset
// on a throwaway clone as the judge of its overrides. The body of a function of FCA, with figma and OVERRIDES
// (tools/shared/overrides.mjs) in scope; it returns its parts. Never a skill's own: both call it (toolkit-standard §D 2).
//
//   pages(exempt)    the pages that hold screens: none in a library (a file with a component page: its other pages
//                    are its cover and docs), else every page but those `exempt` names (the project's exemptPages)
//   asLibrary()      why pages() finds none in a file read as a library, naming its first component page; null in any other
//   hasScreens(ex)   whether any such page holds a screen (the stage's `screens` fact), stopping at the first
//   covered(sel)     the screens a selection covers, as nodes: a selected screen, the screen a selected layer sits in,
//                    every screen in a selected section
//   selected(sel, exempt) of those, the ones this audit walks: { screens: [{ id, name }], dropped: [names on a page
//                    it does not read] }; none in a library, so a selected docs frame there scopes nothing
//   instancesOf(s)   every instance on a screen and which it placed: { all, placed, placedBy, templates }
//   wantOf(s), resetAs(root, want) what each instance holds, and Figma's reset made as the judge makes it, on a root
//   judgeScreen(s, opts) Figma's own reset on throwaway clones of the screen, made as the repair makes it, as the
//                    judge of its overrides: { verdicts, dropped, reset }
//   planOf(s, verdicts) the value each listed field must hold after a write of that reset: { entries, unread }
//   readValue, setValue, read  the one reader and setter of a listed field, and its rounded value as compared
//   throwaway()      makes a throwaway page; sweep() removes those a stopped run left;
//                    unmarked() counts pages of that name with no mark (an older version's): never screens, never removed
//   walk(exempt, only, sources, go) every screen on those pages (only those ids, when given), walked, what comes from outside
//                    the source library judged against `sources` (its published keys, { components, variables, styles }
//                    as arrays; none: only what is the file's own): { walked: [{ screen, id, page, pageId, result }], failed: [{ screen, id }] }

// a component page holds a component or set at its top, or in a section there; one made inside a screen does not count
const holdsComponents = (nodes) => nodes.some((c) => c.type === "COMPONENT" || c.type === "COMPONENT_SET" || (c.type === "SECTION" && holdsComponents(c.children || [])));

const componentPage = () => figma.root.children.find((p) => holdsComponents(p.children)) || null;
async function asLibrary() {
  await figma.loadAllPagesAsync();
  const p = componentPage();
  return p ? "no screen was read: the file is taken as a library, because its page \"" + p.name + "\" holds components" : null;
}

async function pages(exempt) {
  await figma.loadAllPagesAsync();
  const all = figma.root.children;
  if (componentPage()) return [];
  return all.filter((p) => !(exempt || []).includes(p.name) && p.name !== THROWAWAY);
}

async function hasScreens(exempt) {
  return (await pages(exempt)).some((p) => FCA.screensIn(p.children).length > 0);
}

// A selection lives on one page, so selecting everything on a page scopes the run to that page.
// the node at a screen's level above a selected one: itself when its parent is a page or a section
const atScreenLevel = (n) => { let up = n; while (up && up.parent && up.parent.type !== "PAGE" && up.parent.type !== "SECTION") up = up.parent; return up; };

function covered(selection) {
  const out = new Map();
  for (const n of selection || []) for (const s of FCA.screensIn([atScreenLevel(n)].filter(Boolean))) out.set(s.id, s);
  return [...out.values()];
}

// only what walk() reaches counts: a screen on a page the project exempts, or a hidden frame or section selected, is
// named as dropped; a library has no screens, so there nothing is either
async function selected(selection, exempt) {
  const want = covered(selection);
  // a hidden screen or section, selected or above a selected layer, is named; a hidden layer inside a visible screen is that screen's
  const hidden = [...new Set((selection || []).map(atScreenLevel).filter((u) => u && u.visible === false && /^(FRAME|INSTANCE|SECTION)$/.test(u.type)).map((u) => u.name))];
  if (!want.length && !hidden.length) return { screens: [], dropped: [] };
  if (!(await pages([])).length) return { screens: [], dropped: [] };
  const read = await pages(exempt);
  const walkable = new Set();
  for (const p of read) for (const s of FCA.screensIn(p.children)) walkable.add(s.id);
  return { screens: want.filter((s) => walkable.has(s.id)).map((s) => ({ id: s.id, name: s.name })), dropped: want.filter((s) => !walkable.has(s.id)).map((s) => s.name).concat(hidden) };
}

// Each screen walked on its own: one that cannot be read (its node gone mid-run, a main that will not load) is named
// in `failed`, and the rest still walked. skipInvisibleInstanceChildren is off for the walk and put back after, as the
// snapshot walk does (Audit lite's components stage leaves it on): with it on, a main's hidden nested layers go unread,
// a slot's default would read as the designer's own, and a layer hidden by hand would go untold. What a screen may set
// inside a placed component is OVERRIDES (tools/shared/overrides.mjs), carried in beside this script.
// With `go` (the person's go for this file: the judge writes a throwaway clone), each screen's overrides are judged by
// Figma's own reset first (judgeScreen), the first screen checked that its clone lists what it does; without it, the
// override check does not run and the run says so.
async function walk(exempt, only, sources, go) {
  const walked = [], failed = [], ownOf = new Map(), mainCache = new Map(), lookups = new Map(), keep = only && only.length ? new Set(only) : null;
  const sets = {};
  for (const k of ["components", "variables", "styles"]) if (sources && Array.isArray(sources[k])) sets[k] = new Set(sources[k]);
  const was = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = false;
  let first = true, swept = 0;
  try {
    if (go) swept = await sweep();
    for (const page of await pages(exempt))
      for (const s of FCA.screensIn(page.children)) {
        if (keep && !keep.has(s.id)) continue;
        // read before the walk: a node removed mid-run throws on any read, its name included
        const screen = s.name, id = s.id;
        let verdicts, lost;
        if (go) {
          // (over the call's time, the walk stops before another clone: the screens left are said)
          try { overTime(); } catch (e) { return { walked, failed, swept, stopped: "over its call's time: the walk stopped before " + screen + "; run the rest in another call" }; }
          try { const j = await judgeScreen(s, { check: first }); verdicts = j.verdicts; const gone = [...(j.dropped || []), ...(j.droppedB || [])]; if (gone.length) lost = "the reset drops " + gone.join(", ") + ", which the screen placed in a slot of a component nested in another"; }
          // (a reset that would drop what the screen placed is a finding on the screen, as the repair leaves it, not a
          // failure: the rest of the screen is still audited)
          catch (e) { if (e && e.stop) return { walked, failed, swept, stopped: e.message }; if (e && e.overTime) return { walked, failed, swept, stopped: "over its call's time: the walk stopped at " + screen + "; run the rest in another call" }; verdicts = undefined; failed.push({ screen, id, why: "not judged: " + String((e && e.message) || e).slice(0, 120) }); }
          first = false;
        }
        try { walked.push({ screen, id, page: page.name, pageId: page.id, ...(lost && { lost }), result: await FCA.composedFrame(s, undefined, { ownOf, mainCache, lookups, sources: sets, overrides: OVERRIDES, ...(verdicts && { verdicts }) }) }); }
        catch (e) { failed.push({ screen, id, why: "not walked: " + String((e && e.message) || e).slice(0, 160) }); }
      }
  } finally { figma.skipInvisibleInstanceChildren = was; }
  return { walked, failed, swept };
}

// The throwaway page the judge clones a screen onto, marked in its plugin data: a run sweeps any left by one that
// stopped, and never a page of the person's that only has its name.
const THROWAWAY = "Screens audit (throwaway, removed)", MARK = "screens-throwaway";
function throwaway() { const p = figma.createPage(); p.setPluginData(MARK, "1"); p.name = THROWAWAY; return p; }
const unmarked = () => figma.root.children.filter((p) => p.name === THROWAWAY && !p.getPluginData(MARK)).length;
async function sweep() {
  let n = 0;
  for (const p of [...figma.root.children]) if (p.name === THROWAWAY && p.getPluginData(MARK)) { try { p.remove(); n++; } catch (e) { /* said by the next sweep */ } }
  return n;
}

// Every instance on a screen (the screen too where it is one), and which the screen placed (OVERRIDES.ownerOf: a
// template never one): { all, placed, placedBy, templates }. The judge and the repair reset the placed ones and those
// nested in them that hold no slot content (judgeScreen's reset set).
// (read once a screen until something resets it, kept by its id: the judge, the plan and the repair each asked again,
// 13 s of one screen's 20 in the desktop app, 2026-12-13; every component read in one await, every parent from the
// tree, never `parent` per level)
const seen = new Map();
const forget = (id) => (id ? seen.delete(id) : seen.clear());
async function instancesOf(screen) {
  if (seen.has(screen.id)) return seen.get(screen.id);
  const T = treeOf(screen), all = [...T.byId.values()].filter((x) => x.type === "INSTANCE");
  const mains = await Promise.all(all.map((o) => o.getMainComponentAsync().catch(() => null)));
  const mainOf = new Map(all.map((o, k) => [o.id, mains[k]]));
  const templates = new Set(all.filter((o) => OVERRIDES.isTemplateMain(mainOf.get(o.id))).map((o) => o.id));
  const up = (x) => { if (x.id === screen.id) return null; const p = T.path.get(x.id); return p && p.length ? T.at(p.slice(0, -1)) : null; };
  const placedBy = (o) => OVERRIDES.ownerOf(o, up, (x) => templates.has(x.id)) === o;
  const r = { all, placed: all.filter(placedBy), placedBy, templates, mainOf, tree: T, up };
  seen.set(screen.id, r);
  return r;
}

// a layer's place under a root, as child indexes, and the layer at a place (a clone's ids differ from the screen's)
const pathOf = (root, n) => { const p = []; for (let x = n; x && x.id !== root.id; x = x.parent) p.unshift(x.parent.children.findIndex((c) => c.id === x.id)); return p; };
// A tree read once: every layer's id, its path (child indexes from the root) and the layer at each path, in one walk.
// A layer's path read up through `parent.children` for each listed change instead, measured in the desktop app,
// 2026-12-13: the judge's check and verdicts took 17 and 27 s of one screen, 2.7 to 10 s a screen once read through
// this walk. A layer that no longer exists (a reset dropped it) is kept at its path, unread.
function treeOf(root) {
  const byId = new Map(), path = new Map(), byPath = new Map();
  const go = (n, p) => { byPath.set(p.join(","), n); let id = null; try { id = n.id; } catch (e) { return; } byId.set(id, n); path.set(id, p); let kids = null; try { kids = n.children; } catch (e) { kids = null; } if (kids) for (let k = 0; k < kids.length; k++) go(kids[k], [...p, k]); };
  go(root, []);
  return { byId, path, at: (p) => (p ? byPath.get(p.join(",")) || null : null), rel: (x, n) => { const a = path.get(x.id), b = path.get(n.id); return a && b ? b.slice(a.length) : null; } };
}
// (each level's children read once: Figma builds the array anew on every read, and a screen's frames hold hundreds)
const at = (root, p) => { let x = root; for (const i of p) { let k = null; try { k = x && x.children; } catch (e) { return null; } if (!k || !k[i]) return null; x = k[i]; } return x; };
// The same, remembering each place found, so a walk of many places in one tree reads each level once (measured live
// 2026-12-13: 373 lookups on one screen's clone took 15 s one by one). `changed(p)` forgets every place below p, after
// an edit there that may replace its layers. → { at(p), changed(p) }
function placesOf(root) {
  const memo = new Map([["", root]]);
  const get = (p) => {
    let n = p.length, x = null;
    while (n > 0 && !memo.has(p.slice(0, n).join("."))) n--;
    x = memo.get(p.slice(0, n).join("."));
    for (let d = n; d < p.length; d++) { let k = null; try { k = x && x.children; } catch (e) { return null; } if (!k || !k[p[d]]) return null; x = k[p[d]]; memo.set(p.slice(0, d + 1).join("."), x); }
    return x;
  };
  const changed = (p) => { const pre = p.join(".") + "."; for (const k of [...memo.keys()]) if (k.startsWith(pre) || (p.length === 0 && k !== "")) memo.delete(k); };
  return { at: get, changed };
}
// The one reader and setter of a listed field, for the judge, the repair's snapshot and its restore. A value is a copy
// (JSON); a binding (OVERRIDES.BOUND + field) the variable's id, a list of ids for a text's typography, or null; a
// node's own plugin data { key: value }; a text's words and style ranges (textRanges) by getStyledTextSegments. Mixed, or a field the node lacks,
// throws.
const BOUND = OVERRIDES.BOUND;
function readValue(x, f) {
  if (f.startsWith(BOUND)) {
    const a = (x.boundVariables || {})[f.slice(BOUND.length)];
    if (Array.isArray(a)) { const ids = a.map((v) => v && v.id).filter(Boolean); return ids.length ? ids : null; }
    return a && a.id ? a.id : null;
  }
  if (f === "styledTextSegments") f = "textRanges";
  if (f === "textRanges") { if (typeof x.getStyledTextSegments !== "function") throw new Error(f + " cannot be read"); return { characters: x.characters, ranges: x.getStyledTextSegments(OVERRIDES.TEXT_RANGES).map(({ characters, ...r }) => r) }; }
  if (f === "pluginData") { const out = {}; for (const k of (x.getPluginDataKeys ? x.getPluginDataKeys() : [])) out[k] = x.getPluginData(k); return out; }
  const v = x[f];
  if (typeof v === "symbol") throw new Error(f + " is mixed");
  if (v === undefined || typeof v === "function") throw new Error(f + " cannot be read");
  return JSON.parse(JSON.stringify(v));
}
// a listed field's value as compared: rounded (OVERRIDES.rounded), or undefined where it cannot be read
// (a binding's keys in one order, whatever order Figma returns them in: two reads compare as text)
const sortedKeys = (v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
const read = (n, f) => { try { const v = OVERRIDES.rounded(readValue(n, f)); return f === "boundVariables" ? sortedKeys(v) : v; } catch (e) { return undefined; } };
// a field set back: a binding with setBoundVariable, a text field after the layer's fonts and the value's own, a style
// or prototype links with their async setters, a size by resize, plugin data key by key
async function setValue(x, f, v) {
  if (f.startsWith(BOUND)) {
    const key = f.slice(BOUND.length), ids = Array.isArray(v) ? [...new Set(v)] : v ? [v] : [];
    if (ids.length > 1) throw new Error(key + " is bound to more than one variable");
    if (x.type === "TEXT") await loadFonts(x);
    x.setBoundVariable(key, ids.length ? await figma.variables.getVariableByIdAsync(ids[0]) : null);
    return;
  }
  // which setter Figma has for a field: https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts
  if (f === "textRanges" || f === "styledTextSegments") { await setRanges(x, v); return; }
  // (a note is read with both labels and taken with one, figma-fact:annotation-one-label)
  if (f === "annotations") { x.annotations = (v || []).map((a) => { const o = { ...a }; if (o.labelMarkdown !== undefined) delete o.label; return o; }); return; }
  if (f === "pluginData") { for (const k of (x.getPluginDataKeys ? x.getPluginDataKeys() : [])) if (!(k in v)) x.setPluginData(k, ""); for (const [k, val] of Object.entries(v || {})) x.setPluginData(k, val); return; }
  if (OVERRIDES.TEXT_FIELDS.includes(f)) {
    await loadFonts(x);
    if (f === "fontName" && v) await figma.loadFontAsync(v);
    if (f === "textStyleId") { const st = v ? await figma.getStyleByIdAsync(v) : null; if (st && st.fontName) await figma.loadFontAsync(st.fontName); await (typeof x.setTextStyleIdAsync === "function" ? x.setTextStyleIdAsync(v) : (x.textStyleId = v)); return; }
  }
  if (f === "fillStyleId" && typeof x.setFillStyleIdAsync === "function") { await x.setFillStyleIdAsync(v); return; }
  if (f === "strokeStyleId" && typeof x.setStrokeStyleIdAsync === "function") { await x.setStrokeStyleIdAsync(v); return; }
  if (f === "effectStyleId" && typeof x.setEffectStyleIdAsync === "function") { await x.setEffectStyleIdAsync(v); return; }
  if (f === "gridStyleId" && typeof x.setGridStyleIdAsync === "function") { await x.setGridStyleIdAsync(v); return; }
  if (f === "reactions" && typeof x.setReactionsAsync === "function") { await x.setReactionsAsync(v); return; }
  if (f === "width" || f === "height") { x.resize(f === "width" ? v : x.width, f === "height" ? v : x.height); return; }
  // (each collection's mode set or cleared through the setters Figma documents for it, never by assigning the map)
  if (f === "explicitVariableModes") {
    const want = v || {};
    for (const c of Object.keys(x.explicitVariableModes || {})) if (!(c in want)) { const col = await figma.variables.getVariableCollectionByIdAsync(c); if (!col) throw new Error("the variable collection " + c + " is not in the file"); x.clearExplicitVariableModeForCollection(col); }
    for (const [c, m] of Object.entries(want)) if ((x.explicitVariableModes || {})[c] !== m) { const col = await figma.variables.getVariableCollectionByIdAsync(c); if (!col) throw new Error("the variable collection " + c + " is not in the file"); x.setExplicitVariableModeForCollection(col, m); }
    return;
  }
  x[f] = v;
}
// a text's words and style ranges set back as read (readValue "textRanges"): its fonts and each range's loaded, the
// words set where they differ, then each range's fields where they differ from what the range holds now (a field set
// to the value it already has would still detach the range's text style), the text style first, bindings last
const cap = (f) => f[0].toUpperCase() + f.slice(1);
// the fields a text range can bind to a variable (OVERRIDES.TEXT_BINDABLE, Figma's VariableBindableTextField)
const TEXT_BINDABLE = OVERRIDES.TEXT_BINDABLE;
async function setRanges(x, v) {
  await loadFonts(x);
  for (const r of v.ranges) if (r.fontName && typeof r.fontName === "object") await figma.loadFontAsync(r.fontName);
  if (x.characters !== v.characters) x.characters = v.characters;
  // (a range split otherwise on the canvas reads mixed: never the same, so set)
  const same = (a, b) => typeof a !== "symbol" && typeof b !== "symbol" && JSON.stringify(OVERRIDES.rounded(a)) === JSON.stringify(OVERRIDES.rounded(b));
  for (const r of v.ranges) if (r.textStyleId) { const st = await figma.getStyleByIdAsync(r.textStyleId); if (st && st.fontName) await figma.loadFontAsync(st.fontName); }
  const now = (r, f) => { const g = x["getRange" + cap(f)]; return typeof g === "function" ? g.call(x, r.start, r.end) : undefined; };
  for (const r of v.ranges) {
    if ("textStyleId" in r && !same(now(r, "textStyleId"), r.textStyleId)) await x.setRangeTextStyleIdAsync(r.start, r.end, r.textStyleId);
    for (const f of OVERRIDES.TEXT_RANGES) {
      if (f === "textStyleId" || f === "fillStyleId" || f === "boundVariables" || !(f in r) || same(now(r, f), r[f])) continue;
      const set = x["setRange" + cap(f)]; if (typeof set !== "function") throw new Error(x.name + ": a range's " + f + " cannot be set back");
      set.call(x, r.start, r.end, r[f]);
    }
    if ("fillStyleId" in r && !same(now(r, "fillStyleId"), r.fillStyleId)) await x.setRangeFillStyleIdAsync(r.start, r.end, r.fillStyleId);
    // (a range's bindings, each read by Figma's getRangeBoundVariable, one field at a time: every field a text range can
    // bind, so one the snapshot lacks is cleared)
    for (const k of TEXT_BINDABLE) {
      const want = (r.boundVariables || {})[k];
      let has = null; try { has = x.getRangeBoundVariable(r.start, r.end, k); } catch (e) { has = null; }
      if (typeof has !== "symbol" && (want && want.id || null) === (has && has.id || null)) continue;
      x.setRangeBoundVariable(r.start, r.end, k, want && want.id ? await figma.variables.getVariableByIdAsync(want.id) : null);
    }
  }
}
// every font under a node loaded (OVERRIDES.fontsUnder): Figma refuses setProperties and a text's words over an unloaded font
// (each font once a run: with every font already loaded, nothing is awaited. Measured in the desktop app, 2026-12-13:
// an await between a clone's edits took 26 and 44 s at single instances, the fonts themselves loading in 0 ms; with
// those awaits gone the screen took 4.9 s, not over 115. Why the await costs so is not documented: Figma's docs and
// blog say an edit can cascade layout through nested instances, not when that runs)
const fontsLoaded = new Set();
async function loadFonts(n) { for (const f of OVERRIDES.fontsUnder(n, figma.mixed)) { const k = f.family + "\u0000" + f.style; if (fontsLoaded.has(k)) continue; await figma.loadFontAsync(f); fontsLoaded.add(k); } }
// an instance's props set back where they differ from what it holds now, its fonts loaded first: setting a swap
// property to the component it already holds resets what its parent sets (figma-fact:same-swap-value-resets), so an
// unchanged prop is never set. One rule for the judge, the repair and its restore.
async function setPropsBack(c, want) {
  const now = {}; for (const [k, v] of Object.entries(c.componentProperties || {})) now[k] = v.value;
  const diff = {}; for (const [k, v] of Object.entries(want || {})) if (k in now && now[k] !== v) diff[k] = v;
  if (Object.keys(diff).length) { await loadFonts(c); c.setProperties(diff); return true; }
  return false;
}
// What each instance on the screen holds before anything is written: its place, whether the screen placed it, its
// component, whether a property swaps it, and its props. Beside them (`slotted`), every layer the screen put in a slot,
// whatever its type: a reset above it can drop it, and a frame or a text there names no instance to be checked by.
async function wantOf(screen) {
  const { all, placedBy, mainOf, tree: T } = await instancesOf(screen), out = [];
  for (const o of all) {
    const m = mainOf.get(o.id) || null;
    const props = {}; for (const [k, v] of Object.entries(o.componentProperties || {})) props[k] = v.value;
    out.push({ id: o.id, name: o.name, p: o === screen ? [] : T.path.get(o.id), placed: placedBy(o), main: m, mainName: m ? m.name : null, propSwap: !!(o.componentPropertyReferences && o.componentPropertyReferences.mainComponent), props });
  }
  out.slotted = [];
  for (const slot of screen.findAll((x) => x.type === "SLOT")) for (const c of slot.children || []) out.slotted.push({ id: c.id, name: c.name, p: T.path.get(c.id) });
  return out;
}
// Figma's reset as the judge makes it, on `root` (the throwaway clone, or the screen itself for the repair): each
// placed instance reset with removeOverrides, deepest first; then, top down, a swap a property made put back where its
// component differs, and the props that differ set back. The one procedure for the judge and the repair. With
// `skipDropped` (the judge's clone), a placed layer the reset dropped is skipped and returned, never set back. With
// `reset` (the repair, on the screen: every instance that holds none of the screen's slot content), which instances
// are reset; else the placed ones, as the judge resets its clone.
// The deadline the service gives a run (figma-audit server.mjs, globalThis.__toolkitDeadline), less 10 s to tidy up:
// a judge or a reset past it stops, its clone removed, rather than run on in Figma after its caller gave up.
const SPARE_MS = 10000;
const overTime = () => { const d = globalThis.__toolkitDeadline; if (d && Date.now() > d - SPARE_MS) throw Object.assign(new Error("over its call's time"), { overTime: true }); };
async function resetAs(root, want, opts) {
  forget(root.id);
  // (what each place held before the reset, by id: the clone's ids differ from the screen's, so the judge gives its
  // own; on the screen itself, each layer's own id)
  const idAt = (opts && opts.idAt) || ((w) => w.id), resets = (opts && opts.reset) || ((w) => w.placed);
  const P = placesOf(root);
  for (const w of [...want].reverse()) { overTime(); if (!resets(w)) continue; const c = P.at(w.p); if (c && c.type === "INSTANCE") { OVERRIDES.resetOverridesOf(c); P.changed(w.p); } }
  // (a layer the reset took away is known by identity, never by place, all three ways met live 2026-12-13: still
  // listed but dead, gone from its slot, or replaced at its place by the slot's own default content. Read without an
  // await: a dead layer throws on any read, and an await between edits was measured slow, above)
  const alive = (c) => { try { return !!(c && c.id && !c.removed); } catch (e) { return false; } };
  const sameAt = (w) => { let c = null; try { c = P.at(w.p); } catch (e) { return null; } try { return c && alive(c) && c.id === idAt(w) ? c : null; } catch (e) { return null; } };
  // (a layer replaced under a nested instance whose component the reset gave back, a swap by hand undone: it lies under
  // that swap, never dropped, and its props belong to the other component. The ancestor's component read only then)
  const swapped = [], mainNow = new Map();
  const ancestors = (w) => want.filter((a) => !a.placed && a.p.length < w.p.length && a.p.every((k, i) => w.p[i] === k)).sort((a, b) => b.p.length - a.p.length);
  const underSwap = async (w) => {
    for (const a of ancestors(w)) {
      const c = sameAt(a); if (!c || c.type !== "INSTANCE") continue;
      if (!mainNow.has(a.id)) { let m = null; try { m = await c.getMainComponentAsync(); } catch (e) { m = null; } mainNow.set(a.id, m); }
      const m = mainNow.get(a.id);
      if (m && a.main && m.id !== a.main.id) { if (!swapped.some((p) => p.join() === a.p.join())) swapped.push(a.p); return true; }
    }
    return false;
  };
  // (said as what it is: content in a slot, or a layer of a component the reset replaced with no swap above it)
  const inSlot = (w) => (want.slotted || []).some((x) => x.id === w.id);
  const lost = (w) => Object.assign(new Error("the reset drops " + (w.name || w.id) + (inSlot(w) ? ", content in a slot of a component nested in another" : ", a layer the reset replaced with no swap above it")), { lost: true });
  const skip = !!(opts && opts.skipDropped), dropped = [];
  const under = (w) => [...dropped.map((d) => d.p), ...swapped].some((p) => p.length <= w.p.length && p.every((k, i) => w.p[i] === k));
  for (const w of want) {
    overTime();
    if (under(w)) continue;
    const c = sameAt(w);
    // (what the screen placed is its own, a swap above it or not: never under a swap, always a loss)
    if (!c) { if (!w.placed && await underSwap(w)) continue; if (!skip) throw lost(w); dropped.push(w); continue; }
    if (c.type !== "INSTANCE") continue;
    try {
      // (its component read only where a property swaps it: no await for any other instance)
      if (w.propSwap && w.main) { const cm = await c.getMainComponentAsync(); if (cm && w.main.id !== cm.id) { c.swapComponent(w.main); P.changed(w.p); } }
      // (a nested instance swapped by hand: the reset gives back the component's own, which the screen's props do not fit
      // — an Avatar's on a user-round icon, met live. Its props are skipped; the judge says the swap)
      try { if (await setPropsBack(c, w.props)) P.changed(w.p); } catch (e) { if (!/Unable to find a variant/.test(String(e && e.message))) throw e; const cm = await c.getMainComponentAsync(); if (!w.main || !cm || cm.id === w.main.id) throw e; }
    } catch (e) { throw new Error("could not be set back at " + (w.name || w.id) + " (" + String((e && e.message) || e).slice(0, 80) + ")"); }
  }
  // (every layer the screen put in a slot still held, a frame or a text as much as an instance)
  // (the screen's own, under a swap or not: only one inside content already counted dropped is passed over)
  const inDropped = (w) => dropped.some((d) => d.p.length <= w.p.length && d.p.every((k, i) => w.p[i] === k));
  for (const w of want.slotted || []) {
    if (inDropped(w) || sameAt(w)) continue;
    if (!skip) throw lost(w);
    dropped.push(w);
  }
  dropped.swapped = swapped;
  return dropped;
}
// The fields that losing content can move: a size, a place, a sizing mode. Inside a placed component whose reset
// dropped content, the clone's value of one is no judge of it.
const MOVES = ["width", "height", "x", "y", "minWidth", "maxWidth", "minHeight", "maxHeight", "layoutSizingHorizontal", "layoutSizingVertical", "primaryAxisSizingMode", "counterAxisSizingMode", "layoutAlign", "layoutGrow", "relativeTransform"];

// Figma's own reset as the only judge of a screen's overrides (the user, 2026-12-13), made exactly as the repair makes
// it on the screen, so the clone predicts the write. The reset set (`reset`): every placed instance, and every instance
// nested in one, that holds none of the screen's slot content and whose own reset leaves every slot beneath it with the
// same children (found on a first throwaway clone, each such instance reset and its slots' children compared: an
// emptied slot refilled with the slot's defaults is a change), deepest first. A template is never in it: its reset
// undoes the designer's valid swaps inside it. Live, 2026-12-13: resetting every instance that holds no slot content,
// nested ones included, lost none on 4 screens and cleared about 85% of the listings. Clone B resets that set and sets the props back: it judges every field a placed instance in the set
// owns. Clone A resets every placed instance, as before: it judges the fields the other placed instances own (those
// holding slot content, never reset on the screen; the repair sets their real changes alone) and the screen's own.
// Each field any instance on the screen lists (templates' lists too) compared with its clone's: equal is stale,
// different real, one Figma cannot read unread. A nested instance whose component differs after the reset is a swap by
// hand (`mainComponent`). A clone that cannot be set back is not judged, said. Content a reset drops (a slot's, in a
// component nested in another) is never judged: each field inside it, and each size or place that clone judges, is
// `dropped`. With `check`, the first clone's lists are first held to the screen's: a clone that lists otherwise would
// judge something else, so the run stops. Every clone and the page are removed in a finally.
// → { verdicts, dropped, droppedPaths, droppedB, reset }: verdicts "<layer id>|<field>" to { verdict, now, truth, raw }
// (raw: the clone's value, unrounded, for a write); the names and places of the placed layers clone A's reset dropped;
// the names of those clone B's dropped (the write's own reset: it refuses the write); the reset set's ids.
async function judgeScreen(screen, opts) {
  const check = !!(opts && opts.check), verdicts = new Map();
  overTime();
  let page = null; const clones = [];
  try {
    const { all, placedBy, templates, up } = await instancesOf(screen), want = (opts && opts.want) || await wantOf(screen);
    page = throwaway();
    // (each clone in the screen's mode context: each mode its ancestors set, nearest first, that it does not set itself)
    const modes = {};
    for (let x = screen; x && x.type !== "DOCUMENT"; x = x.parent) for (const [c, m] of Object.entries((x && x.explicitVariableModes) || {})) if (!(c in modes)) modes[c] = m;
    // (each layer found by id from one map per tree, never a search of an instance per listed change: on a screen of
    // thousands of layers that search held Figma's main thread for minutes, met live 2026-12-13)
    const S = treeOf(screen), sMap = S.byId, wById = new Map(all.map((x) => [x.id, x]));
    const prefix = (a, b) => a.length <= b.length && a.every((k, i) => b[i] === k);
    const strict = (a, b) => a.length < b.length && prefix(a, b);
    // (what an instance lists, by each layer's place below it: ids differ in a clone)
    const sig = (x, C) => { const T = C.byId.has(x.id) && !sMap.has(x.id) ? C : S, map = T.byId; let ovs = []; try { ovs = x.overrides || []; } catch (e) { ovs = []; } return ovs.map((o) => { const node = o.id === x.id ? x : map.get(o.id); return JSON.stringify(node ? T.rel(x, node) : null) + ":" + [...(o.overriddenFields || [])].sort().join(","); }).sort().join("|"); };
    let first = check;
    const makeClone = async () => {
      overTime();
      const clone = screen.clone(); page.appendChild(clone); clones.push(clone);
      for (const [c, m] of Object.entries(modes)) if (!((clone.explicitVariableModes || {})[c])) { const col = await figma.variables.getVariableCollectionByIdAsync(c); if (col) clone.setExplicitVariableModeForCollection(col, m); }
      const C = treeOf(clone);
      if (first) {
        first = false;
        for (const w of want) {
          overTime();
          const o = wById.get(w.id), c = C.at(w.p);
          if (!c || c.type !== "INSTANCE" || sig(o, S) !== sig(c, C)) throw Object.assign(new Error("the clone of " + screen.name + " lists other overrides than the screen at " + (w.name || w.id) + ": Figma's reset on a clone cannot judge this file; the run stops"), { stop: true });
          // (and resolves every listed field to the screen's value before the reset: a clone in another context would
          // judge another screen)
          for (const ov of o.overrides || []) { const node = ov.id === o.id ? o : sMap.get(ov.id), twin = node ? C.at(S.path.get(node.id)) : null; for (const f of ov.overriddenFields || []) if (node && JSON.stringify(read(node, f)) !== JSON.stringify(twin ? read(twin, f) : undefined)) throw Object.assign(new Error("the clone of " + screen.name + " resolves " + (node.name || node.id) + " " + f + " otherwise than the screen: Figma's reset on a clone cannot judge it; the run stops"), { stop: true }); }
        }
      }
      return { clone, C };
    };
    // (the reset set: placed, holding none of the screen's slot content, and leaving every slot beneath it as it is)
    const slotted = want.slotted || [];
    const holds = (w) => slotted.some((s) => s.p && strict(w.p, s.p));
    // (a placed instance, or one nested in a placed instance; never a template, nor one under a template alone)
    const ownerId = (n) => { const o = n ? OVERRIDES.ownerOf(n, up, (x) => templates.has(x.id)) : null; return o ? o.id : null; };
    const candidates = want.filter((w) => w.p && !templates.has(w.id) && (w.placed || !!ownerId(sMap.get(w.id))) && !holds(w));
    const slots = [...sMap.values()].filter((n) => n.type === "SLOT").map((n) => S.path.get(n.id));
    const kept = new Set();
    const probe = candidates.filter((w) => slots.some((sp) => strict(w.p, sp)));
    if (probe.length) {
      const { clone } = await makeClone();
      // (places looked up live, forgotten below each reset and props set back: a swap back replaces the layers there)
      const P = placesOf(clone);
      const kids = (sp) => { const s = P.at(sp); try { return s ? (s.children || []).map((k) => k.id).join(",") : "gone"; } catch (e) { return "dead"; } };
      for (const w of [...probe].reverse()) {
        overTime();
        const c = P.at(w.p); if (!c || c.type !== "INSTANCE") continue;
        const mine = slots.filter((sp) => strict(w.p, sp)), before = mine.map(kids).join("|");
        OVERRIDES.resetOverridesOf(c); P.changed(w.p);
        // (its props and those of the instances beneath it set back, top down, as the write sets them: a prop can
        // bring a slot's default content back)
        for (const q of want) { if (!prefix(w.p, q.p)) continue; const n = P.at(q.p); try { if (n && n.type === "INSTANCE" && !n.removed && await setPropsBack(n, q.props)) P.changed(q.p); } catch (e) { /* compared as it is */ } }
        if (mine.map(kids).join("|") !== before) kept.add(w.id);
      }
      // (and every candidate around one kept: its reset reaches the same slots)
      for (const w of candidates) if ([...kept].some((id) => { const k = want.find((q) => q.id === id); return k && strict(w.p, k.p); })) kept.add(w.id);
      try { clone.remove(); } catch (e) { /* the page goes below */ }
    }
    const R = new Set(candidates.filter((w) => !kept.has(w.id)).map((w) => w.id));
    // (a clone reset as `reset` says; each place's layer before the reset known by its id, so what the reset kept is known)
    const judged = async (reset) => {
      const own = await makeClone(), { clone } = own;
      const before = (w) => { const n = own.C.at(w.p); try { return n ? n.id : null; } catch (e) { return null; } };
      let dropped = [];
      try { dropped = (await resetAs(clone, want, { skipDropped: true, idAt: before, ...(reset && { reset }) })) || []; } catch (e) { if (e && e.overTime) throw e; throw new Error("its clone " + e.message); }
      // (clone B, as the write after its reset: every listed field the plan keeps (a layer the screen owns, or a field
      // the screen may set, its own size, place, name) put back, so what derives from them reads as on the screen)
      // (never onto a clone whose reset dropped content: its places hold the slot's defaults, other layers. A, resetting
      // everything, can drop; B never may. Met live 2026-12-14: putting back onto A's dropped places failed 110 screens)
      if (reset && !dropped.length) {
        const C = treeOf(clone), sets = [];
        for (const o of all) {
          let ovs = []; try { ovs = o.overrides || []; } catch (e) { ovs = []; }
          for (const ov of ovs) {
            const node = ov.id === o.id ? o : sMap.get(ov.id); if (!node) continue;
            const twin = C.at(S.path.get(node.id) || []); if (!twin) continue;
            const owner = OVERRIDES.ownerOf(node, up, (x) => templates.has(x.id));
            let refs = null; try { refs = node.componentPropertyReferences || null; } catch (e) { refs = null; }
            for (const f of ov.overriddenFields || []) {
              if (f === "componentProperties" || f === "mainComponent" || f === "boundVariables") continue;
              if (owner && OVERRIDES.classOf(f, owner === node, refs) === "judged") continue;
              for (const g of [f, ...(OVERRIDES.BINDABLE.includes(f) && OVERRIDES.bindableOn(node, f) ? [OVERRIDES.BOUND + f] : [])]) {
                let v; try { v = readValue(node, g); } catch (e) { continue; }
                sets.push({ twin, f: g, v });
              }
            }
          }
        }
        const sizing = (q) => OVERRIDES.SIZING.includes(q.f), bound = (q) => q.f.startsWith(OVERRIDES.BOUND);
        for (const q of [...sets.filter((q) => !sizing(q) && !bound(q)), ...sets.filter(sizing), ...sets.filter(bound)]) {
          try { if (JSON.stringify(read(q.twin, q.f)) !== JSON.stringify(OVERRIDES.rounded(q.v))) await setValue(q.twin, q.f, q.v); }
          catch (e) { let nm = "a layer"; try { nm = q.twin.name || nm; } catch (e2) { /* a dead layer */ } throw new Error("its clone could not take back " + nm + "'s " + q.f + " (" + String((e && e.message) || e).slice(0, 80) + ")"); }
        }
      }
      return { C: treeOf(clone), dropped, undone: dropped.swapped || [] };
    };
    // (inside dropped content, or, with content dropped, any size or place that clone judges: a frame shrinking moves
    // what is around it, up through any template above)
    const droppedAt = (J, p, f) => J.dropped.length > 0 && (MOVES.includes(f) || J.dropped.some((d) => prefix(d.p, p)));
    // (clone A, everything reset, is the component's truth; clone B resets the set R alone. An instance whose reset on
    // its own leaves a field otherwise than A does is taken out of R and set alone instead: met live on the copy
    // 2026-12-14, a menu item placed in a slot, reset without its menu, took an icon colour its component never gives)
    // (A puts back what the screen keeps, as B and the write do, so the two differ only in what is reset)
    // (a listing is cleared by the reset of the instance whose list holds it, or of one above that in the set
    // (figma-fact:remove-overrides-nested), never by its layer's outermost owner: a Button in the set inside a Card left
    // out of it, for slot content, is reset alone, and what the Button lists is judged by that reset; up to a slot)
    const rOwner = (n) => { for (let x = n; x; x = up(x)) { if (x !== n && x.type === "SLOT") return null; if (x.type === "INSTANCE" && R.has(x.id)) return x; } return null; };
    // (a template's listing is cleared by the reset of the instance in the set that holds the layer, never the template's)
    const lister = (o, node) => (templates.has(o.id) ? rOwner(node) : rOwner(o));
    const A = await judged((w) => w.placed);
    let B = R.size ? await judged((w) => R.has(w.id)) : null;
    for (let round = 0; B; round++) {
      // (each B rebuilt is compared again; a set that has not settled after four rebuilds leaves the screen unjudged, said)
      const off = new Set();
      for (const o of all) {
        let ovs = []; try { ovs = o.overrides || []; } catch (e) { ovs = []; }
        for (const ov of ovs) {
          const node = ov.id === o.id ? o : sMap.get(ov.id); if (!node) continue;
          const ownerNode = OVERRIDES.ownerOf(node, up, (x) => templates.has(x.id)), inR = lister(o, node), owner = inR ? inR.id : null; if (!ownerNode || !owner) continue;
          const p = S.path.get(node.id) || [], ta = A.C.at(p), tb = B.C.at(p); if (!ta || !tb) continue;
          let refs = null; try { refs = node.componentPropertyReferences || null; } catch (e) { refs = null; }
          for (const f of ov.overriddenFields || []) {
            // (only what the judge reverts: B puts back what the screen keeps, A does not)
            if (f === "mainComponent" || f === "componentProperties" || f === "boundVariables" || OVERRIDES.classOf(f, ownerNode === node, refs) !== "judged") continue;
            if (droppedAt(A, p, f) || droppedAt(B, p, f)) continue;
            const va = read(ta, f), vb = read(tb, f);
            if (va !== undefined && vb !== undefined && JSON.stringify(va) !== JSON.stringify(vb)) { /* every instance in the set from the lister up: any of them resets the lister's list */ for (let x = inR; x; x = up(x)) { if (x !== inR && x.type === "SLOT") break; if (x.type === "INSTANCE" && R.has(x.id)) off.add(x.id); } break; }
          }
        }
      }
      if (!off.size) break;
      if (round === 4) throw new Error("the reset set did not settle in four rebuilds: the screen is not judged");
      for (const id of off) R.delete(id);
      B = R.size ? await judged((w) => R.has(w.id)) : null;
    }
    // (a listing's judge, by the instance whose list holds it: clone B where that one or one above it is in the reset
    // set, else clone A)
    const judgeOf = (n, node) => (n && lister(n, node || n) && B ? B : A || B);
    // (first, each nested instance's component: none lists it; after the reset, with the props set back, another one is
    // a swap by hand, read all in one await. What the screen lists under such a swap has no twin to judge it by: the
    // swap is the change, and reverting it replaces all beneath, so those fields are `underSwap`, never unread)
    // (never one under a swap the reset undid: its place holds the other component's layer, no swap of its own)
    const nested = all.filter((o) => { if (placedBy(o)) return false; const J = judgeOf(o), p = S.path.get(o.id) || []; return !J.dropped.some((d) => prefix(d.p, p)) && !J.undone.some((sp) => strict(sp, p)); });
    const pairs = await Promise.all(nested.map(async (o) => { const twin = judgeOf(o).C.at(S.path.get(o.id)); let om = null, tm = null; try { om = await o.getMainComponentAsync(); tm = twin && twin.type === "INSTANCE" ? await twin.getMainComponentAsync() : null; } catch (e) { /* not judged */ } return { o, om, tm }; }));
    const swaps = [];
    // (a swap inside another swap is under the outer one: reverting the outer replaces it, never a swap of its own)
    const found = pairs.filter(({ om, tm }) => om && tm && om.id !== tm.id).map((x) => ({ ...x, p: S.path.get(x.o.id) || [] }));
    for (const { o, om, tm, p } of found) {
      if (found.some((f) => strict(f.p, p))) continue;
      verdicts.set(o.id + "|mainComponent", { verdict: "real", now: om.name, truth: tm.name, nowId: om.id, truthId: tm.id, sameKey: !!om.key && om.key === tm.key }); swaps.push(p);
    }
    const underSwap = (p) => swaps.some((sp) => strict(sp, p));
    for (const o of all) {
      overTime();
      let ovs = []; try { ovs = o.overrides || []; } catch (e) { ovs = []; }
      for (const ov of ovs) {
        const node = ov.id === o.id ? o : sMap.get(ov.id);
        if (!node) continue;
        const p = S.path.get(node.id) || pathOf(screen, node), J = judgeOf(o, node);
        const twin = J.C.at(p);
        for (const f of ov.overriddenFields || []) {
          const key = node.id + "|" + f;
          if (verdicts.has(key)) continue;
          const a = read(node, f);
          if (droppedAt(J, p, f)) { verdicts.set(key, { verdict: "dropped", now: a }); continue; }
          if (underSwap(p)) { verdicts.set(key, { verdict: "underSwap", now: a }); continue; }
          const b = twin ? read(twin, f) : undefined;
          let raw; if (b !== undefined) { try { raw = readValue(twin, f); } catch (e) { raw = undefined; } }
          // (a number a variable can bind: the clone's binding too, so a value set alone is known not to lose one)
          let truthBound; if (b !== undefined && OVERRIDES.BINDABLE.includes(f)) { try { truthBound = readValue(twin, OVERRIDES.BOUND + f); } catch (e) { truthBound = undefined; } }
          verdicts.set(key, a === undefined || b === undefined ? { verdict: "unread", now: a, truth: b } : { verdict: JSON.stringify(a) === JSON.stringify(b) ? "stale" : "real", now: a, truth: b, raw, ...(truthBound !== undefined && { truthBound }) });
        }
      }
    }
    // (clone B's drops apart: the write makes B's reset on the screen, so any drop there refuses the write)
    const dropped = A ? A.dropped : [], droppedB = B ? B.dropped : [];
    return { verdicts, dropped: dropped.map((w) => w.name || w.id), droppedPaths: dropped.map((w) => w.p), droppedB: droppedB.map((w) => w.name || w.id), reset: [...R] };
  } finally {
    for (const clone of clones) { try { if (!clone.removed) clone.remove(); } catch (e) { /* the page goes below */ } }
    try { if (page && !page.removed) page.remove(); } catch (e) { /* swept by the next run */ }
  }
}

// What a write of the judge's reset leaves on the screen, field by field, from its verdicts: each listed field's class
// (OVERRIDES.classOf; a layer no placed instance owns is the file's own, and a picture is the screen's content) and the
// value it must hold after the write: the clone's where the class is judged (a visible revert, or a stale touch), else
// the screen's own, whatever it sets (every field nothing reverts is put back). The repair's dry run and its read back
// both come from this. → { entries: [{ id, field, cls, verdict, now, expected, owner }], unread: [keys] }.
async function planOf(screen, verdicts) {
  const { all, templates, tree, up } = await instancesOf(screen), byId = tree.byId;
  const entries = [], unread = [], dropped = [], underSwap = [];
  for (const [key, v] of verdicts) {
    const cut = key.lastIndexOf("|"), id = key.slice(0, cut), field = key.slice(cut + 1), node = byId.get(id);
    if (!node) continue;
    if (v.verdict === "unread") { unread.push(key); continue; }
    if (v.verdict === "dropped") { dropped.push(key); continue; }
    if (v.verdict === "underSwap") { underSwap.push({ id, field }); continue; }
    const owner = OVERRIDES.ownerOf(node, up, (x) => templates.has(x.id));
    let refs = null; try { refs = node.componentPropertyReferences || null; } catch (e) { refs = null; }
    let cls = field === "mainComponent" ? "judged" : !owner ? "own" : OVERRIDES.classOf(field, owner === node, refs);
    // (a binding listed beside the screen's own fields is the screen's when every key that moved is one of them)
    if (field === "boundVariables" && owner && OVERRIDES.bindingOwn(v.now, v.truth, owner === node, refs)) cls = "own";
    // (a binding whose moved keys are mixed: each key the screen may set kept as the screen has it, the rest the clone's)
    let expectedB;
    if (field === "boundVariables" && cls === "judged" && owner && v.now && v.truth && typeof v.now === "object" && typeof v.truth === "object") {
      // (keys in the one order every read of a binding gives)
      const keys = [...new Set([...Object.keys(v.truth), ...Object.keys(v.now)])].sort(), mix = {};
      for (const k of keys) { const src = OVERRIDES.classOf(k, owner === node, refs) === "own" ? v.now : v.truth; if (src[k] !== undefined) mix[k] = src[k]; }
      if (JSON.stringify(mix) !== JSON.stringify(v.truth)) expectedB = mix;
    }
    const fv = verdicts.get(id + "|fills");
    if (cls === "judged" && OVERRIDES.screenContent(field, v.now, v.truth, fv ? [fv.now, fv.truth] : null)) cls = "own";
    entries.push({ id, field, cls, verdict: v.verdict, now: v.now, expected: cls === "judged" ? (expectedB !== undefined ? expectedB : v.truth) : v.now, ...(field === "boundVariables" && v.truth && typeof v.truth === "object" && { truthKeys: Object.keys(v.truth) }), ...(cls === "judged" && v.raw !== undefined && { raw: v.raw }), ...(cls === "judged" && v.truthBound !== undefined && { truthBound: v.truthBound }), owner: owner ? owner.id : null, ...(field === "mainComponent" && { expectedId: v.truthId, nowId: v.nowId, ...(v.sameKey && { sameKey: true }) }) });
  }
  return { entries, unread, dropped, underSwap, all };
}


return { forget, pages, asLibrary, hasScreens, covered, selected, walk, instancesOf, judgeScreen, planOf, wantOf, resetAs, setPropsBack, loadFonts, read, readValue, setValue, pathOf, at, sweep, unmarked, throwaway };
