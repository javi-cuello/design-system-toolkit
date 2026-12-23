#!/usr/bin/env node
// node plugins/design-system-snapshot/tests/test-walk.mjs — the walk that
// records a node, run outside Figma: code.js is loaded headless (no __html__)
// into a context with a stub `figma`, and `walk` is called on plain objects.
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const src = readFileSync(fileURLToPath(new URL("../code.js", import.meta.url)), "utf8");
const figma = { variables: { getVariableByIdAsync: async () => null, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableCollectionByIdAsync: async () => null }, getStyleByIdAsync: async () => null };
// (a node by its id, anywhere under the root, as Figma finds it)
const findById = async (id) => { const find = (x) => { if (!x) return null; if (x.id === id) return x; for (const c of x.children || []) { const f = find(c); if (f) return f; } return null; }; for (const pg of (figma.root || {}).children || []) { const f = find(pg); if (f) return f; } return null; };
figma.getNodeByIdAsync = findById;
const ctx = vm.createContext({ figma, console, setTimeout, clearTimeout });
const { cutShortNow, boundOn, walk, unrecorded, flippedWalk, finishedLine, propLinks, unboundPaints, componentName, collectComponents, place, loadPages, drawnIn, familyMetric, autoLineAt, unescaped, VERSION, freshLookups, nameKey, sharedOf, sizedLike, timingNow, laterModeVersions, readAs, copiesAre } = vm.runInContext(src + "\n;({ copiesAre: (cs) => { modeCopies = cs; }, readAs: (name, at) => { treeName = name; trail.length = 0; wholeAt = at ? new Map(Object.entries(at).map(([k, v]) => [k, new Set(v.split(','))])) : null; }, laterModeVersions, cutShortNow: () => cutShort, boundOn, timingNow: () => timing, sizedLike, nameKey, sharedOf, freshLookups, walk, unrecorded, flippedWalk, finishedLine, propLinks, unboundPaints, componentName, collectComponents, place, loadPages, drawnIn, familyMetric, autoLineAt, unescaped, VERSION })", ctx);

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? name + "\n" + why : name); console.log("ok", name); };
const row = (counterAxisSpacing, layoutWrap = "WRAP") => ({
  name: "Row", type: "FRAME", width: 200, height: 40, x: 0, y: 0, layoutMode: "HORIZONTAL",
  paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, itemSpacing: 8, layoutWrap, counterAxisSpacing,
  primaryAxisAlignItems: "MIN", counterAxisAlignItems: "MIN", children: [], boundVariables: {},
});

// Review of 2 October 2026, round 3 (S14): a wrapping frame whose line
// spacing is "the same as items" (null) recorded nothing and flagged nothing.
const same = await walk(row(null), 1);
// covers walk: counter-axis-spacing
ok("a wrapping frame's null line spacing is recorded as the item spacing it means", same.crossGap === 8);
ok("…so nothing is left unrecorded", unrecorded(row(null), same).length === 0);
const own = await walk(row(24), 1);
ok("a line spacing of its own is recorded as set", own.crossGap === 24);
const flat = await walk(row(null, "NO_WRAP"), 1);
ok("a frame that does not wrap has no line spacing", !("crossGap" in flat));
// covers walk: reverse-z-index
ok("a frame stacked first on top says so; one stacked last on top does not", (await walk({ ...row(null), itemReverseZIndex: true }, 1)).firstOnTop === true && !("firstOnTop" in flat));

const box = (name, type, children = [], visible = true) => ({ name, type, visible, width: 10, height: 10, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children });

// 0.127.0: what places and sizes a layer was stored at two decimals, which drew the last digit of everything a turn or an
// offset moved (a group 33.7768 high drawn 33.7722 for a turn stored -2.16 against -2.16467; a ripple at 18.6640625 drawn 18.66)
{
  const fine = await walk({ ...box("Ripple", "FRAME"), width: 33.7768, height: 11.123456789, x: 18.6640625, y: 4.46497, rotation: -2.16467,
    absoluteBoundingBox: { x: 118.6640625, y: 4.4651, width: 10.5, height: 12.3456 }, parent: { absoluteBoundingBox: { x: 100, y: 0, width: 50, height: 50 } } }, 1);
  ok("a layer's size, point and turn are kept at six decimals, not two", fine.w === 33.7768 && fine.h === 11.123457 && fine.x === 18.664063 && fine.y === 4.46497 && fine.rotation === -2.16467);
  ok("…and a turned layer's visible box with them", JSON.stringify(fine.visual) === JSON.stringify({ x: 18.664063, y: 4.4651, w: 10.5, h: 12.3456 }));
  const none = await walk({ ...box("Hair", "FRAME"), x: 3.00000001, rotation: 0.004 }, 1);
  ok("…a turn under a hundredth of a degree still reads as none, and a float's noise is no digit", !("rotation" in none) && !("visual" in none) && none.x === 3);
}

// 0.111.0: a boolean-flipped variant was walked from a detached instance, and after a snapshot Figma's publish dialog
// counted two components modified (lone components whose nested instances hold filled
// slots). The instance is now walked live, as the frame it would detach to, and nothing is detached. A fake library
// records every write a run makes to a component or its set, and counts a detach as one, as the dialog did.
{
  const writes = [];
  const watched = (o, label) => new Proxy(o, { set(t, k, v) { if (k !== "parent") writes.push(`${label}.${String(k)}`); t[k] = v; return true; } });
  const leaf = (id, name, type = "FRAME", children = [], visible = true) => ({ ...box(name, type, children, visible), id });
  // the component: an overlay its boolean hides, a hidden layer, and a nested Drawer whose slot the component filled,
  // which Figma lists on the Drawer as the component's own override (height, name, width)
  const itemIn = (pre) => leaf(pre + "3:3", "Item");
  const slotIn = (pre, type = "SLOT") => leaf(pre + "3:2", "Content slot", type, [itemIn(pre)]);
  const drawerIn = (id, pre, overrides, slotType) => ({ ...leaf(id, "Drawer", "INSTANCE", [leaf(pre + "3:1", "Header"), slotIn(pre, slotType)]),
    overrides, componentProperties: {}, getMainComponentAsync: async () => ({ id: "7:0", key: "k7", name: "Drawer", parent: { type: "PAGE", name: "Drawer" } }) });
  const vNodes = [leaf("2:1", "Overlay"), leaf("2:3", "Spare", "FRAME", [], false), drawerIn("2:2", "I2:2;", [{ id: "2:2", overriddenFields: ["height", "name", "width"] }])];
  vNodes[0].componentPropertyReferences = { visible: "Overlay#1:0" };
  const byId = new Map(); (function index(n) { byId.set(n.id, n); for (const c of n.children || []) index(c); })({ id: "-", children: vNodes });
  figma.getNodeByIdAsync = async (id) => byId.get(id) || null;
  // what createInstance() hands back: the same layers under instance ids; the Drawer inherits the component's
  // override, so Figma lists none directly on it
  const live = () => {
    const pre = "I9:1;";
    const all = [{ ...leaf(pre + "2:1", "Overlay"), componentPropertyReferences: { visible: "Overlay#1:0" } }, leaf(pre + "2:3", "Spare", "FRAME", [], false), drawerIn(pre + "2:2", pre + "2:2;", [])];
    const inst = { ...leaf("9:1", "Panel", "INSTANCE"), overrides: [], removed: false };
    // an instance's hidden layers are not handed over while skipInvisibleInstanceChildren is on
    Object.defineProperty(inst, "children", { get: () => (figma.skipInvisibleInstanceChildren ? all.filter((c) => c.visible !== false) : all) });
    inst.setProperties = (p) => { all[0].visible = p["Overlay#1:0"]; inst.overrides = [{ id: pre + "2:1", overriddenFields: ["visible"] }]; };
    inst.resize = () => writes.push("instance.resize");
    inst.remove = () => { inst.removed = true; };
    // what detaching gave: the root a frame, its slots frames, the Drawer's inherited override its own
    inst.detachInstance = () => { writes.push("Panel.detachInstance"); return { ...leaf("9:2", "Panel", "FRAME", [all[0], all[1], drawerIn("9:3", "I9:3;", [{ id: "9:3", overriddenFields: ["height", "name", "width"] }], "FRAME")]), remove() { this.removed = true; } }; };
    return inst;
  };
  const comp = { type: "COMPONENT", name: "Panel", id: "1:1", width: 10, height: 10, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children: vNodes,
    componentPropertyDefinitions: { "Overlay#1:0": { type: "BOOLEAN", defaultValue: true } }, createInstance: live };
  const page = { type: "PAGE", name: "Panel", children: [] };
  comp.parent = page; const main = watched(comp, "Panel"); page.children.push(main); page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type));
  const scratchPage = { type: "PAGE", name: "Snapshot (temporary)", children: [], appendChild(n) { this.children.push(n); n.parent = this; }, remove() {} };
  figma.createPage = () => scratchPage;
  figma.root = { children: [page] };
  figma.skipInvisibleInstanceChildren = true;
  const [got] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("a library run writes nothing to a component, and detaches nothing", writes.length === 0, writes.join(", "));
  ok("…and puts skipInvisibleInstanceChildren back as it found it", figma.skipInvisibleInstanceChildren === true);
  const tree = got.variants.find((t) => t.name === "Panel, Overlay=False");
  // the payload the detached frame gave, with its slot put back: what the live walk must equal
  const was = live(); was.setProperties({ "Overlay#1:0": false });
  const frame = was.detachInstance(); writes.length = 0;
  const expected = await walk(frame, 0); expected.children[0].children[1].type = "SLOT"; expected.name = tree && tree.name;
  // (each layer's id apart: the detached frame's are its own, the live tree's its component's, 0.135.0, held below)
  const idless = (t) => JSON.stringify(t, (k, v) => (k === "id" ? undefined : v));
  ok("the flipped variant walked live records what the detached frame did", idless(tree) === idless(expected), JSON.stringify(tree) + "\n" + JSON.stringify(expected));
  // 0.135.0: a flipped tree's layers by the ids of the component's own: the root the variant's, a layer `I<root>;a` as
  // `a`, one inside its nested instance `I<root>;a;b` as `Ia;b`, never the instance's live ids, which go when it does
  const ids = (t) => [t.id, ...(t.children || []).flatMap(ids)];
  ok("a flipped tree records each layer by its id in the component, not the temporary instance's", ids(tree).join() === "1:1,2:2,I2:2;3:1,I2:2;3:2,I2:2;3:3", ids(tree).join());
  ok("…its root a frame, its slot a slot, the hidden layer counted in each place, the nested instance walked by its component's override",
    tree.type === "FRAME" && tree.children.map((c) => c.name).join() === "Drawer" && tree.children[0].index === 2 && tree.children[0].children[1].type === "SLOT" && tree.children[0].overrides[0] === "height,name,width", JSON.stringify(tree));
  figma.getNodeByIdAsync = findById; delete figma.createPage; delete figma.skipInvisibleInstanceChildren;
}
// …and a detach makes every override on a nested instance its own: the component layer's, the root's on it or below
// it, and its own, at any depth (I<root>;a;b is the component's Ia;b), listed in one pinned order (review, 0.111.0)
{
  const node = (id, name, type, children = [], extra = {}) => ({ ...box(name, type, children), id, componentProperties: {},
    getMainComponentAsync: async () => ({ id: "7:" + name, key: "k" + name, name, parent: { type: "PAGE", name } }), ...extra });
  const cps = new Map([
    ["2:2", { type: "INSTANCE", overrides: [{ id: "2:2", overriddenFields: ["width", "height", "name"] }, { id: "I2:2;3:1", overriddenFields: ["characters"] }] }],
    ["I2:2;4:4", { type: "INSTANCE", overrides: [{ id: "I2:2;4:4", overriddenFields: ["fills"] }] }],
  ]);
  figma.getNodeByIdAsync = async (id) => cps.get(id) || null;
  const inner = node("I9:1;2:2;4:4", "Badge", "INSTANCE", [node("I9:1;2:2;4:4;5:1", "Dot", "FRAME")], { overrides: [] });
  const drawer = node("I9:1;2:2", "Drawer", "INSTANCE", [node("I9:1;2:2;3:1", "Title", "FRAME"), inner], { overrides: [{ id: "I9:1;2:2", overriddenFields: ["opacity"] }] });
  const root = node("9:1", "Panel", "INSTANCE", [drawer], { overrides: [{ id: "I9:1;2:2", overriddenFields: ["fills"] }, { id: "I9:1;2:2;3:1", overriddenFields: ["fontSize"] }, { id: "I9:1;2:2;4:4", overriddenFields: ["strokes"] }, { id: "I9:1;7:7", overriddenFields: ["visible"] }] });
  figma.skipInvisibleInstanceChildren = true;
  const t = await flippedWalk(root);
  const d = t.children[0], b = d.children[1];
  // covers walk: instance-overrides
  ok("a nested instance's overrides merge the component layer's, the root's on it and below it, and its own, in one pinned order",
    JSON.stringify(d.overrides) === JSON.stringify(["fills,height,name,opacity,width", "characters,fontSize", "strokes"]), JSON.stringify(d.overrides));
  ok("…an instance nested in a nested instance takes its component layer's (I<root>;a;b is Ia;b) and the root's on it",
    JSON.stringify(b.overrides) === JSON.stringify(["fills,strokes"]) && b.children.length === 1, JSON.stringify(b));
  ok("…and the root's override on another layer stays off both", !JSON.stringify(t).includes("visible,"));
  figma.getNodeByIdAsync = findById; delete figma.skipInvisibleInstanceChildren;
}
// 0.115.0: Figma says an instance is exposed only on the component's own layer, so a flipped tree recorded a nested
// instance its component exposes as not exposed (a navigation rail's FAB with Show Menu off); its counterpart says
{
  const node = (id, name, type, children = [], extra = {}) => ({ ...box(name, type, children), id, componentProperties: {}, overrides: [],
    getMainComponentAsync: async () => ({ id: "7:" + name, key: "k" + name, name, parent: { type: "PAGE", name } }), ...extra });
  const cps = new Map([["2:2", { type: "INSTANCE", isExposedInstance: true, overrides: [] }], ["2:3", { type: "INSTANCE", isExposedInstance: false, overrides: [] }]]);
  figma.getNodeByIdAsync = async (id) => cps.get(id) || null;
  const root = node("9:1", "Rail", "INSTANCE", [node("I9:1;2:2", "FAB", "INSTANCE", [], { isExposedInstance: false }), node("I9:1;2:3", "Menu", "INSTANCE", [], { isExposedInstance: false })]);
  const t = await flippedWalk(root);
  ok("a flipped tree records a nested instance exposed where its component's own layer is, and none where it is not",
    t.children[0].exposed === true && t.children[1].exposed === undefined, JSON.stringify(t.children.map((c) => [c.name, c.exposed])));
  const plain = await walk(node("I9:1;2:2", "FAB", "INSTANCE", [], { isExposedInstance: false }), 1);
  ok("…outside a flipped tree, Figma's own answer alone", plain.exposed === undefined, JSON.stringify(plain));
  figma.getNodeByIdAsync = findById;
}
// 0.128.0: a drawing is read as the library was where WHOLE_AT says the library recorded an instance's layers: the
// library's instance held an override (a same-value one Figma lists) the drawing never made, so its layers read as none
{
  const node = (id, name, type, children = [], extra = {}) => ({ ...box(name, type, children), id, componentProperties: {}, overrides: [],
    getMainComponentAsync: async () => ({ id: "7:" + name, key: "k" + name, name, parent: { type: "PAGE", name } }), ...extra });
  const tree = () => node("9:1", "Form", "COMPONENT", [node("1:1", "Title", "FRAME"), node("2:1", "Group", "INSTANCE", [node("I2:1;3:1", "Item", "FRAME")]), node("2:2", "Other", "INSTANCE", [node("I2:2;3:1", "Item", "FRAME")])]);
  readAs("A", null);
  const bare = await walk(tree(), 0);
  ok("an instance with no override of its own records no layers, as before", bare.children[1].children === undefined && bare.children[2].children === undefined, JSON.stringify(bare.children));
  readAs("A", { A: "1" });
  const asked = await walk(tree(), 0);
  ok("…one the library recorded the layers of (its place in the tree named) records them, and no other", asked.children[1].children && asked.children[1].children.length === 1 && asked.children[2].children === undefined, JSON.stringify(asked.children));
  readAs("B", { A: "1" });
  const other = await walk(tree(), 0);
  ok("…in the tree of that name alone", other.children[1].children === undefined, JSON.stringify(other.children));
  readAs("", null);
}
// 0.112.0: an instance the component placed in a nested instance's slot is the component's own layer, so Figma has no
// layer at the nested address (I<root>;tabs;item → Itabs;item); its overrides were read as none and its layers dropped
// from every flipped tree, where the unflipped variant recorded them (a header's tab bar items, report bf60b4b6)
{
  const node = (id, name, type, children = [], extra = {}) => ({ ...box(name, type, children), id, componentProperties: {},
    getMainComponentAsync: async () => ({ id: "7:" + name, key: "k" + name, name, parent: { type: "PAGE", name } }), ...extra });
  const cps = new Map([
    ["6:1", { id: "6:1", type: "INSTANCE", name: "Tab bar", overrides: [{ id: "6:1", overriddenFields: ["width"] }] }],
    ["6:5", { id: "6:5", type: "INSTANCE", name: "Item", overrides: [{ id: "6:5", overriddenFields: ["width", "height", "name"] }, { id: "I6:5;8:1", overriddenFields: ["characters"] }] }],
  ]);
  figma.getNodeByIdAsync = async (id) => cps.get(id) || null;
  const item = node("I9:1;6:1;6:5", "Item", "INSTANCE", [node("I9:1;6:1;6:5;8:1", "Label", "TEXT")], { overrides: [{ id: "I9:1;6:1;6:5;8:1", overriddenFields: ["fills"] }] });
  const bar = node("I9:1;6:1", "Tab bar", "INSTANCE", [node("I9:1;6:1;6:2", "Tabs slot", "SLOT", [item])], { overrides: [] });
  const root = node("9:1", "Header", "INSTANCE", [bar], { overrides: [] });
  figma.skipInvisibleInstanceChildren = true;
  const t = await flippedWalk(root);
  const it = t.children[0].children[0].children[0];
  ok("an instance in a nested instance's slot takes its component layer's overrides and keeps its layers",
    JSON.stringify(it.overrides) === JSON.stringify(["height,name,width", "characters,fills"]) && it.children.length === 1, JSON.stringify(it));
  ok("…a layer of another name at a shorter address is never taken for it", (await (async () => {
    cps.set("6:5", { id: "6:5", type: "INSTANCE", name: "Other", overrides: [{ id: "6:5", overriddenFields: ["width"] }] });
    const again = await flippedWalk(root); return !again.children[0].children[0].children[0].overrides.some((o) => o.includes("width"));
  })()));
  // 2026-12-08: Figma's desktop app left a counterpart's lookup by id unanswered for good (a data table header cell's
  // resizer), and the walk of the drawn set and the library's snapshot were refused for it; the counterpart is one of
  // the walked set's own layers, found among them, Figma never asked
  cps.set("6:5", { id: "6:5", type: "INSTANCE", name: "Item", overrides: [{ id: "6:5", overriddenFields: ["width", "height", "name"] }, { id: "I6:5;8:1", overriddenFields: ["characters"] }] });
  const asked = [];
  figma.getNodeByIdAsync = (id) => { asked.push(id); return new Promise(() => {}); };
  // (the component the flipped instance is of: its layers' full addresses, a nested one's `I<host>;<id>` among them)
  // (as Figma holds them: the component's own layers, an instance's under it, each found by its address step by step;
  // the component is never listed whole, which took a dropdown menu's walk from 10 s to 494 s, 2026-12-08)
  const sub = { id: "I6:1;6:5", type: "INSTANCE", name: "Item", overrides: [{ id: "I6:1;6:5", overriddenFields: ["width", "height", "name"] }, { id: "I6:1;6:5;8:1", overriddenFields: ["characters"] }],
    children: [{ id: "I6:1;6:5;8:1", type: "TEXT", name: "Label" }] };
  const comp = { id: "5:1", type: "COMPONENT", name: "Header", findAll: () => { throw new Error("listed whole"); }, findOne: () => { throw new Error("listed whole"); },
    children: [{ ...cps.get("6:1"), children: [{ id: "I6:1;6:2", type: "SLOT", name: "Tabs slot", children: [sub] }] }] };
  const within = await flippedWalk(root, comp);
  const wi = within.children[0].children[0].children[0];
  ok("a flipped tree's counterparts, a nested one's composite address too, are found among its component's own layers, never asked of Figma by id",
    JSON.stringify(wi.overrides) === JSON.stringify(["height,name,width", "characters,fills"]) && !asked.length, JSON.stringify([wi.overrides, asked]));
  // (a slot's content its component places keeps its bare id inside the nested instance's slot: found there too, from
  // the address review; the bare Item found under the tab bar's slot, never asked of Figma)
  { const bare = { ...cps.get("6:5"), children: [] }, comp2 = { ...comp, children: [{ ...cps.get("6:1"), children: [{ id: "I6:1;6:2", type: "SLOT", name: "Tabs slot", children: [bare] }] }] };
    const found = await (async () => { asked.length = 0; const t2 = await flippedWalk(root, comp2); return t2.children[0].children[0].children[0]; })();
    ok("…and a slot's content at its bare id, inside a nested instance's slot, is found there, never asked of Figma (its composite address, which no layer holds, is asked as before)",
      found.overrides.some((o) => o.includes("width")) && !asked.includes("6:5"), JSON.stringify([found.overrides, asked])); }
  // 0.130.2: a slot's content placed in a nested instance keeps the slot in its id there (I6:1;6:2;6:5), where the
  // instance names it without (I9:1;6:1;6:5), probed live on a library's page header; read as no layer, its counterpart
  // and its own layers were asked of Figma by id, which never answered, and the snapshot was refused for 921 lookups
  { const label = { id: "I6:1;6:2;6:5;8:1", type: "TEXT", name: "Label" };
    const held = { ...cps.get("6:5"), id: "I6:1;6:2;6:5", overrides: [{ id: "I6:1;6:2;6:5", overriddenFields: ["width", "height", "name"] }, { id: "I6:1;6:2;6:5;8:1", overriddenFields: ["characters"] }], children: [label] };
    const comp3 = { ...comp, children: [{ ...cps.get("6:1"), children: [{ id: "I6:1;6:2", type: "SLOT", name: "Tabs slot", children: [held] }] }] };
    asked.length = 0;
    const t3 = await flippedWalk(root, comp3), got = t3.children[0].children[0].children[0];
    ok("a slot's content in a nested instance, its id holding the slot where the instance's address does not, is found among the component's own layers, its layers too, never asked of Figma",
      JSON.stringify(got.overrides) === JSON.stringify(["height,name,width", "characters,fills"]) && !asked.length, JSON.stringify([got.overrides, asked])); }
  // 0.130.3 (review, probed live): slot content wrapped in a frame in the slot keeps the same address, the frame left
  // out (component I6:1;6:2;6:5 under the frame I6:1;6:2;6:4, instance I9:1;6:1;6:5): found there too, never asked
  { const label = { id: "I6:1;6:2;6:5;8:1", type: "TEXT", name: "Label" };
    const held = { ...cps.get("6:5"), id: "I6:1;6:2;6:5", overrides: [{ id: "I6:1;6:2;6:5", overriddenFields: ["width", "height", "name"] }, { id: "I6:1;6:2;6:5;8:1", overriddenFields: ["characters"] }], children: [label] };
    const wrap = { id: "I6:1;6:2;6:4", type: "FRAME", name: "Wrap", children: [held] };
    const comp4 = { ...comp, children: [{ ...cps.get("6:1"), children: [{ id: "I6:1;6:2", type: "SLOT", name: "Tabs slot", children: [wrap] }] }] };
    asked.length = 0;
    const t4 = await flippedWalk(root, comp4), got = t4.children[0].children[0].children[0];
    ok("a slot's content wrapped in a frame in a nested instance's slot is found among the component's own layers, its layers too, never asked of Figma",
      JSON.stringify(got.overrides) === JSON.stringify(["height,name,width", "characters,fills"]) && !asked.length, JSON.stringify([got.overrides, asked])); }
  figma.getNodeByIdAsync = findById; delete figma.skipInvisibleInstanceChildren;
}
// review of report bf60b4b6: with the slot's host two levels down (A's component puts C in B's slot), the counterpart is
// IA;C, kept before the bare C its own component holds
{
  const node = (id, name, type, children = [], extra = {}) => ({ ...box(name, type, children), id, componentProperties: {},
    getMainComponentAsync: async () => ({ id: "7:" + name, key: "k" + name, name, parent: { type: "PAGE", name } }), ...extra });
  const cps = new Map([
    ["6:1", { id: "6:1", type: "INSTANCE", name: "A", overrides: [{ id: "6:1", overriddenFields: ["width"] }] }],
    ["I6:1;6:2", { id: "I6:1;6:2", type: "INSTANCE", name: "B", overrides: [{ id: "I6:1;6:2", overriddenFields: ["width"] }] }],
    ["I6:1;6:5", { id: "I6:1;6:5", type: "INSTANCE", name: "Item", overrides: [{ id: "I6:1;6:5", overriddenFields: ["height", "width"] }] }],
    ["6:5", { id: "6:5", type: "INSTANCE", name: "Item", overrides: [{ id: "6:5", overriddenFields: ["fills"] }] }],
  ]);
  figma.getNodeByIdAsync = async (id) => cps.get(id) || null;
  const item = node("I9:1;6:1;6:2;6:5", "Item", "INSTANCE", [node("I9:1;6:1;6:2;6:5;8:1", "Label", "TEXT")], { overrides: [] });
  const b = node("I9:1;6:1;6:2", "B", "INSTANCE", [node("I9:1;6:1;6:2;6:3", "Slot", "SLOT", [item])], { overrides: [] });
  const a = node("I9:1;6:1", "A", "INSTANCE", [b], { overrides: [] });
  const root = node("9:1", "Header", "INSTANCE", [a], { overrides: [{ id: "I9:1;6:1;6:2;6:5", overriddenFields: ["name"] }] });
  figma.skipInvisibleInstanceChildren = true;
  const t = await flippedWalk(root);
  const it = t.children[0].children[0].children[0].children[0];
  ok("an instance in a slot two hosts down takes the outer host's address (IA;C) before the bare one, with the root's overrides on it",
    JSON.stringify(it.overrides) === JSON.stringify(["height,name,width"]), JSON.stringify(it.overrides));
  figma.getNodeByIdAsync = findById; delete figma.skipInvisibleInstanceChildren;
}
// The line the window shows at a run's end says how long it took and nothing of which calls: kinds overlap, and their
// sum read longer than the run (_meta.timing keeps them, 0.111.0)
{
  const lib = finishedLine({ components: [1, 2], iconSets: [1], graphics: [] }, true, 45200);
  const scr = finishedLine({ screens: [{ tree: {} }, {}] }, true, 67000);
  ok("the finished line says only what was read and in how long", lib === "2 components, 1 icon sets exported, 0 graphics, read in 45 s" && scr === "1 of 2 frames ready for dev, read in 67 s", lib + " | " + scr);
  ok("…no window text says which calls overlapped", !/calls overlap/.test(src));
}

// 2026-11-23: two layers two booleans show, both hidden by default, were each
// walked alone, at the same place among the visible children, so which comes
// first was lost (a menu item's top spacer and divider). Each walked child
// says its place among all its parent's children, hidden ones counted.
{
  const kids = [box("Top spacer", "FRAME", [], false), box("Divider", "FRAME"), box("Hidden", "FRAME", [], false), box("Content", "FRAME")];
  const item = box("Item", "FRAME", kids);
  const walked = await walk(item, 0);
  // covers walk: children-order
  ok("a walked child says its place among all its parent's children, hidden ones counted",
    JSON.stringify(walked.children.map((c) => [c.name, c.index])) === JSON.stringify([["Divider", 1], ["Content", 3]]));
  ok("…and the root, which has no parent walked, says none", !("index" in walked));
  ok("…every other field as before: the children are still the visible ones, in order", walked.children.length === 2 && walked.children[0].x === 0);
  // Figma hands an instance's children without the hidden ones (skipInvisibleInstanceChildren), so a place counted
  // there would be a visible place said as a whole one: none is said inside an instance, at any depth
  const host = { ...box("Icon", "INSTANCE", [box("Hidden", "FRAME", [], false), box("Frame", "FRAME", [box("Glyph", "FRAME")])]),
    getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ overriddenFields: ["fills"] }] };
  const held = await walk(box("Row", "FRAME", [box("Gap", "FRAME", [], false), host]), 0);
  const icon = held.children[0];
  ok("…and none is said inside an instance, whose hidden children Figma may not hand over, the instance itself placed",
    icon.index === 1 && icon.children.length === 1 && !("index" in icon.children[0]) && !("index" in icon.children[0].children[0]));
}
// 0.93.0: a nested instance the component exposes (Figma's exposed instances) is recorded as exposed, its props the
// component's to pass on; one it does not expose records nothing
{
  const inst = (exposed) => ({ ...box("Icon", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [], ...(exposed !== undefined && { isExposedInstance: exposed }) });
  const [on, off, none] = [await walk(inst(true), 1), await walk(inst(false), 1), await walk(inst(undefined), 1)];
  // covers walk: nested-instance
  ok("an exposed nested instance is recorded as exposed; one not exposed, or an API without the field, records nothing", on.exposed === true && !("exposed" in off) && !("exposed" in none));
}

// 2026-11-30: an override of a layer's visibility, name or props inside an instance walked nothing, so a layer hidden
// there was read as its main's, every layer shown (a list item's insides hidden in a drawing); the instance's own
// props, name and visibility, recorded on it already, still walk nothing
{
  const own = (fields, at) => ({ ...box("Item", "INSTANCE", [{ ...box("Check", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [] }, box("Value", "FRAME", [], at !== "inner")]), id: "I:1",
    getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ id: at === "inner" ? "I:1;2" : "I:1", overriddenFields: fields }] });
  const inner = await walk(own(["visible"], "inner"), 1);
  ok("a layer hidden inside an instance walks its layers, the hidden one dropped", JSON.stringify((inner.children || []).map((c) => c.name)) === '["Check"]');
  ok("…and so does a layer's props or name changed inside it", Array.isArray((await walk(own(["componentProperties"], "inner"), 1)).children) && Array.isArray((await walk(own(["name"], "inner"), 1)).children));
  ok("…while the instance's own props, name or visibility walk nothing", !("children" in (await walk(own(["componentProperties", "name", "visible"], "self"), 1))));
  // (2026-12-02: a drawing's mark on an icon it placed, set and cleared, left pluginData among the icon's overridden
  // fields, and each was walked with its component's glyph where the library's walked nothing)
  ok("…nor a plugin's data, on the instance or a layer inside it", !("children" in (await walk(own(["name", "pluginData"], "self"), 1))) && !("children" in (await walk(own(["pluginData"], "inner"), 1))));
  // covers walk: instance-overrides
  ok("…and a field overridden beside it still walks, pluginData left out of what it records", JSON.stringify((await walk(own(["pluginData", "fills"], "inner"), 1)).overrides) === '["fills"]');
}

// 2026-11-25: an overridden instance Figma had not built yet handed over no children while skipInvisibleInstanceChildren
// was on (live: [] with it on, its layer with it off, then with it on again), so a placed icon was recorded empty though
// REST lists its layer. One read with the flag off builds them, the flag put back, the hidden ones still dropped.
{
  const kids = [box("Glyph", "VECTOR"), box("Hidden", "FRAME", [], false)];
  const lazy = { ...box("Icon", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ overriddenFields: ["fills"] }] };
  Object.defineProperty(lazy, "children", { get: () => (figma.skipInvisibleInstanceChildren ? [] : kids) });
  figma.skipInvisibleInstanceChildren = true;
  const walked = await walk(lazy, 1);
  ok("an instance handing over no children with the flag on is read once with it off: its visible layers recorded",
    JSON.stringify(walked.children.map((c) => c.name)) === '["Glyph"]');
  ok("…and the flag put back on", figma.skipInvisibleInstanceChildren === true);
  delete figma.skipInvisibleInstanceChildren;
}

// 2026-11-26: a hidden sublayer handed over with the flag off was read for its visibility after the flag went back on,
// when Figma no longer knows it ("get_visible: The node … does not exist"), and the whole snapshot stopped. Visibility is
// read while the flag is off; a sublayer that throws anyway is not drawn.
{
  let on = true;
  let readOn = 0;
  const ghost = box("Ghost", "FRAME"); Object.defineProperty(ghost, "visible", { get: () => { if (on) { readOn++; throw new Error("in get_visible: The node does not exist"); } return false; } });
  const gone = box("Gone", "FRAME"); Object.defineProperty(gone, "visible", { get: () => { throw new Error("in get_visible: The node does not exist"); } });
  const kids = [box("Glyph", "VECTOR"), ghost, gone];
  const lazy = { ...box("Icon", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ overriddenFields: ["fills"] }] };
  Object.defineProperty(lazy, "children", { get: () => (on ? [] : kids) });
  Object.defineProperty(figma, "skipInvisibleInstanceChildren", { configurable: true, get: () => on, set: (v) => { on = v; } });
  let walked = null, err = null; try { walked = await walk(lazy, 1); } catch (e) { err = e; }
  ok("a sublayer Figma no longer knows once the flag is back on does not stop the snapshot, and is not drawn",
    !err && JSON.stringify(walked.children.map((c) => c.name)) === '["Glyph"]');
  ok("…its visibility read while the flag is off, before Figma forgets it", readOn === 0);
  const broken = box("Broken", "FRAME"); Object.defineProperty(broken, "visible", { get: () => { throw new Error("in get_visible: something else"); } });
  const plain = { ...box("Icon", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ overriddenFields: ["fills"] }], children: [broken] };
  let loud = null; try { await walk(plain, 1); } catch (e) { loud = e; }
  ok("…and any other failure reading a layer still stops the snapshot", !!loud);
  const bad = box("Bad", "FRAME"); Object.defineProperty(bad, "visible", { get: () => { throw new Error("in get_visible: something else"); } });
  const lazyBad = { ...box("Icon", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [{ overriddenFields: ["fills"] }] };
  Object.defineProperty(lazyBad, "children", { get: () => (on ? [] : [bad]) });
  on = true; try { await walk(lazyBad, 1); } catch (e) { /* expected */ }
  ok("…and the flag is put back on even when that failure stops it", on === true);
  delete figma.skipInvisibleInstanceChildren;
}

// Round 4: the release is stamped on every payload, so the store can tell a
// field the plugin began to record from one a library began to use.
const pkg = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8"));
ok("the plugin's release constant is package.json's", VERSION === pkg.version && /^\/\/ Design system snapshot — v/.test(src) && src.split("\n")[0].includes("v" + pkg.version));
ok("…and both payloads carry it in _meta", (src.match(/plugin: VERSION/g) || []).length === 2);

// 2026-10-05: a contract read `Label text: TEXT` and a layer reading "Label"
// with nothing joining them; the join lives on the layer. A review then found
// two same-named labels merged into one link, and references inside a nested
// instance read as the outer component's.
const node = (name, kids = [], refs, extra = {}) => ({ name, children: kids, componentPropertyReferences: refs, ...extra });
const v1 = node("Size=Large", [node("Content", [node("Label", [], { characters: "Title#1:2" }), node("Label", [], { characters: "Subtitle#7:8" }),
  node("Icon", [node("Glyph", [], { visible: "Title#9:9" })], { visible: "Left icon#3:4", mainComponent: "Icon#5:6" }, { type: "INSTANCE" })])]);
const v2 = node("Size=Small", [node("Content", [node("Hidden", [], undefined, { visible: false }), node("Label", [], { characters: "Title#1:2" })]), node("Badge", [], { visible: "Left icon#3:4" })]);
const links = propLinks([v1, v2]);
// covers walk: text-prop boolean-visibility instance-swap
ok("each property names the layers it drives, as lists of names numbered among visible siblings, once across variants; one driving them in some variants only names those",
  JSON.stringify(links) === JSON.stringify({ Title: { kind: "characters", layers: [["Content", "Label"]] }, Subtitle: { kind: "characters", layers: [["Content", "Label[2]"]], variants: ["Size=Large"] },
    "Left icon": { kind: "visible", layers: [["Content", "Icon"], ["Badge"]], layerVariants: [["Size=Large"], ["Size=Small"]] }, Icon: { kind: "mainComponent", layers: [["Content", "Icon"]], variants: ["Size=Large"] } }));
ok("…and a reference inside a nested instance is the inner component's, not recorded", !links.Title.layers.some((l) => l.includes("Glyph")));
// 0.90.0: a property the set exposes on a layer inside a placed instance is recorded by its own key; two swaps driving one
// layer in turn (an icon, and another when selected) each name the variants they drive it in
{ const inner = (refs) => node("Menu", [node("Text", [], refs)], undefined, { type: "INSTANCE" });
  const deep = propLinks([node("V", [node("Label", [], { characters: "Title#1:2" }), inner({ characters: "Badge#9:9", visible: "Title#1:2" }), inner({ characters: "Own#5:5" })])], new Set(["Title#1:2", "Badge#9:9"]));
  ok("…unless the reference is by one of the set's own keys that no outer layer takes: then it is the set's (0.90.2: read only then)",
    JSON.stringify(deep.Badge.layers) === JSON.stringify([["Menu", "Text"]]) && JSON.stringify(deep.Title.layers) === JSON.stringify([["Label"]]) && !deep.Own);
  const on = (sel) => node(`Selected=${sel}`, [node("Icon", [], { mainComponent: sel ? "Icon selected#2:2" : "Icon#1:1" }, { type: "INSTANCE" }), node("Lead", [], { mainComponent: "Icon#1:1" }, { type: "INSTANCE" })]);
  const turn = propLinks([on(false), on(true)]);
  ok("…and a layer two swaps drive in turn names its variants under each",
    JSON.stringify(turn.Icon.layerVariants) === JSON.stringify([["Selected=false"], ["Selected=false", "Selected=true"]]) && JSON.stringify(turn["Icon selected"].variants) === JSON.stringify(["Selected=true"]) && !turn["Icon selected"].layerVariants); }

// 0.61.0: a layer placed out of the flow keeps how it follows its parent; one in the flow, or pinned top left, says nothing
const ring = await walk({ ...box("Focus ring", "RECTANGLE"), layoutPositioning: "ABSOLUTE", constraints: { horizontal: "STRETCH", vertical: "STRETCH" }, parent: { layoutMode: "HORIZONTAL" } }, 1);
const flowing = await walk({ ...box("Label", "FRAME"), constraints: { horizontal: "STRETCH", vertical: "MIN" }, parent: { layoutMode: "HORIZONTAL" } }, 1);
const pinned = await walk({ ...box("Dot", "FRAME"), constraints: { horizontal: "MIN", vertical: "MIN" }, parent: { layoutMode: "NONE" } }, 1);
// covers walk: constraint-stretch
ok("a layer out of the flow keeps its constraints; one in the flow or pinned top left does not", ring.constraints === "STRETCH/STRETCH" && !("constraints" in flowing) && !("constraints" in pinned));

// 0.62.0: a half circle and a rounded line were read as a whole circle and a square one
const half = await walk({ ...box("Progress", "ELLIPSE"), arcData: { startingAngle: 0, endingAngle: Math.PI, innerRadius: 0.5 } }, 1);
const whole = await walk({ ...box("Dot", "ELLIPSE"), arcData: { startingAngle: 0, endingAngle: 2 * Math.PI, innerRadius: 0 } }, 1);
const capped = await walk({ ...box("Line", "VECTOR"), strokes: [{ type: "SOLID", visible: true, color: { r: 0, g: 0, b: 0 } }], strokeCap: "ROUND" }, 1);
// covers walk: stroke-cap
ok("an ellipse's arc is kept where it is not whole, in degrees, and a stroke's rounded ends", JSON.stringify(half.arc) === '{"start":0,"end":180,"inner":0.5}' && !("arc" in whole) && capped.strokeCap === "ROUND");

// 0.144.0: how a stroke turns its corners was not read, so a rounded or cut join drew back square
{ const ink = [{ type: "SOLID", visible: true, color: { r: 0, g: 0, b: 0 } }], join = async (j, strokes = ink) => (await walk({ ...box("Line", "VECTOR"), strokes, strokeJoin: j }, 1)).strokeJoin;
  // covers walk: stroke-join
  ok("a stroke's join is kept where it is not Figma's default, never where no stroke is drawn, and one that varies along a vector is said",
    await join("ROUND") === "ROUND" && await join("BEVEL") === "BEVEL" && await join("MITER") === undefined && await join("ROUND", []) === undefined && await join(Symbol("mixed")) === "MIXED"); }

// 0.85.0: a vector's outline was not read, so a dot drawn back as a square of its size compared the same
{
  const shape = (data, windingRule = "NONZERO") => walk({ ...box("Dot", "VECTOR"), width: 8, height: 8, vectorPaths: [{ windingRule, data }] }, 1);
  const circle = await shape("M 8 4 C 8 6.209139029184977 6.209139029184977 8 4 8 C 1.790860970815023 8 0 6.209139029184977 0 4 C 0 1.790860970815023 1.790860970815023 0 4 0 C 6.209139029184977 0 8 1.790860970815023 8 4 Z", "NONE");
  const square = await shape("M 0 0 L 8 0 L 8 8 L 0 8 L 0 0 Z");
  ok("a vector records its outline, and a circle's is not a square's", typeof circle.outline === "string" && circle.outline.length === 8 && circle.outline !== square.outline);
  const again = await shape("M 8 4 C 8 6.209139 6.209139 8 4 8 C 1.790861 8 0 6.209139 0 4 C 0 1.790861 1.790861 0 4 0 C 6.209139 0 8 1.790861 8 4 Z");
  ok("…read at the walk's rounding, so one outline written to more or fewer places is the same", again.outline === circle.outline);
  ok("…and a layer that is not a vector records none", !("outline" in (await walk(box("Frame", "FRAME"), 1))));
  // 0.86.0: the paths themselves, so a drawing can draw the dot it was given, not its box
  // covers walk: vector-shape
  ok("a vector records its paths at six decimals (0.127.0), with their fill rule", JSON.stringify(circle.paths) === JSON.stringify([{ windingRule: "NONE", data: "M 8 4 C 8 6.209139 6.209139 8 4 8 C 1.790861 8 0 6.209139 0 4 C 0 1.790861 1.790861 0 4 0 C 6.209139 0 8 1.790861 8 4 Z" }]));
  const inside = await walk({ ...box("Dot", "VECTOR"), vectorPaths: [{ windingRule: "NONZERO", data: "M 0 0 L 8 0 L 8 8 Z" }] }, 2, undefined, true);
  ok("…but not inside an instance, whose drawing is its component's", !("paths" in inside) && typeof inside.outline === "string");
  const glyph = await walk({ ...box("Glyph", "VECTOR"), vectorPaths: [{ windingRule: "NONZERO", data: "M 0 0" + " L 1.25 2.5".repeat(1200) + " Z" }] }, 1);
  ok("…nor past the cap: a glyph's kilobytes keep only their outline", !("paths" in glyph) && typeof glyph.outline === "string");
  // 0.122.0: a shape of a few kilobytes (a library's loading indicator, a radio's mark: 1–11 kB) is kept whole, so it is
  // drawn as it is and not as its box
  const mark = await walk({ ...box("Mark", "VECTOR"), vectorPaths: [{ windingRule: "NONZERO", data: "M 0 0" + " L 1.25 2.5".repeat(400) + " Z" }] }, 1);
  ok("…while a shape of a few kilobytes keeps its paths", Array.isArray(mark.paths) && mark.paths[0].data.length > 4000);
}

// 0.61.0: a component is named under its page unless the page is its own, a private one's underscore aside
const on = (page, name) => componentName({ name, parent: { type: "PAGE", name: page } });
ok("a component on its own page is its name, a private one too; on another page it is under it",
  on("_Label", "_Label") === "_Label" && on("Label", "_Label") === "_Label" && on("Graphic", "Switch") === "Graphic/Switch");

// 0.53.0: an icon's unbound paints, which its SVG cannot say.
const solid = (bound) => ({ type: "SOLID", visible: true, ...(bound ? { boundVariables: { color: { id: "v" } } } : {}) });
const glyph = { name: "Size=16", type: "COMPONENT", children: [
  { name: "a", type: "VECTOR", fills: [solid(true)], strokes: [solid(false)] },
  { name: "b", type: "VECTOR", fills: [solid(false)], strokes: [], fillStyleId: "S:1" },
  { name: "c", type: "VECTOR", visible: false, fills: [solid(false)] },
] };
ok("an icon counts its visible solid paints that no variable or style binds", unboundPaints(glyph) === 1);

// 0.65.1: 0.65.0's measured progress dropped the page each list belongs to, and every library snapshot stopped on
// "page is not defined"; a component is filed under its own page
{
  const pageOf = (name, comp) => { const p = { type: "PAGE", id: `page:${name}`, name, children: [] }; if (comp) { comp.parent = p; p.children.push(comp); } p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); return p; };
  const chip = { type: "COMPONENT", name: "Chip", id: "1:1", width: 40, height: 20, children: [], componentPropertyDefinitions: {} };
  const tag = { type: "COMPONENT", name: "Tag", id: "1:2", width: 40, height: 20, children: [], componentPropertyDefinitions: {} };
  figma.root = { children: [pageOf("Cover"), pageOf("Chip", chip), pageOf("Tag", tag)] };
  const got = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("each component is filed under its own page", got.map((c) => c.page).join() === "Chip,Tag");
}
// 0.77.0: a property named with a `#` of its own (`# of lines`) kept nothing of its name: everything from the `#`
// was taken for the id Figma appends (`Label#1:0`)
{
  const pageOf = (name, comp) => { const p = { type: "PAGE", id: `page:${name}`, name, children: [comp] }; comp.parent = p; p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); return p; };
  const bar = { type: "COMPONENT", name: "Bar", id: "4:1", width: 40, height: 20, children: [], componentPropertyDefinitions: { "# of lines": { type: "VARIANT", defaultValue: "One", variantOptions: ["One", "Two"] }, "Label#1:0": { type: "TEXT", defaultValue: "x" } } };
  figma.root = { children: [pageOf("Bar", bar)] };
  const got = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("a property's own `#` stays in its name; only Figma's id is dropped", JSON.stringify(Object.keys(got[0].props).sort()) === JSON.stringify(["# of lines", "Label"]));
}
// 0.84.0: a set's arrangement is the library's: each variant's place in the set and the set's size, so a drawing
// places its variants where the library does (bubbles painting outside 16 px variants overlapped on a grid of boxes)
{
  const v = (name, x, y) => ({ type: "COMPONENT", name, id: "5:" + x, x, y, width: 16, height: 16, children: [], componentPropertyDefinitions: {} });
  const set = { type: "COMPONENT_SET", name: "Tip", id: "5:0", width: 794, height: 1300, children: [v("Position=Top", 149, 1042), v("Position=Left", 740, 60)],
    componentPropertyDefinitions: { Position: { type: "VARIANT", defaultValue: "Top", variantOptions: ["Top", "Left"] } } };
  for (const c of set.children) c.parent = set;
  const p = { type: "PAGE", name: "Tip", children: [set] }; set.parent = p; p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type));
  figma.root = { children: [p] };
  const [got] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("each variant's place in its set is recorded, and the set's size", JSON.stringify(got.variants.map((x) => x.place)) === '[{"x":149,"y":1042},{"x":740,"y":60}]' && JSON.stringify(got.set) === '{"w":794,"h":1300}');
  ok("…beside the variant's own box, never as its x and y (a layer's place in its parent, which readers add up)", !("x" in got.variants[0]) && !("y" in got.variants[0]));
}
// 0.102.0: a set's own auto layout, where it has one, beside its size: a variant that fills its set fills that layout's
// room, which a drawing laid out by hand could not give it (two components drew a FILL variant FIXED)
{
  const v = (name, y) => ({ type: "COMPONENT", name, id: "6:" + y, x: 0, y, width: 200, height: 40, layoutSizingHorizontal: "FILL", layoutSizingVertical: "HUG", children: [], componentPropertyDefinitions: {} });
  const set = { type: "COMPONENT_SET", name: "List", id: "6:0", width: 240, height: 120, layoutMode: "VERTICAL", paddingTop: 20, paddingRight: 20, paddingBottom: 20, paddingLeft: 20, itemSpacing: 0, layoutWrap: "NO_WRAP",
    primaryAxisAlignItems: "MIN", counterAxisAlignItems: "MIN", layoutSizingHorizontal: "FIXED", layoutSizingVertical: "HUG", children: [v("Type=A", 20), v("Type=B", 60)],
    componentPropertyDefinitions: { Type: { type: "VARIANT", defaultValue: "A", variantOptions: ["A", "B"] } } };
  for (const c of set.children) c.parent = set;
  const p = { type: "PAGE", name: "List", children: [set] }; set.parent = p; p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type));
  figma.root = { children: [p] };
  const [got] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  // covers walk: layout-direction padding item-spacing size-fixed size-hug
  ok("a set's own auto layout is recorded beside its size, as a frame's is", JSON.stringify(got.set) === '{"w":240,"h":120,"layout":"VERTICAL","pad":[20,20,20,20],"gap":0,"wrap":false,"align":"MIN/MIN","sizing":"FIXED/HUG"}', JSON.stringify(got.set));
}
// 0.108.0: a set's own stroke, minimum and maximum, as a frame's: a set whose stroke takes room in its layout keeps its
// variants that far in from its padding, which a drawing taking none put 1 px off (38 components of one library); in
// auto layout whether it takes room is said either way, so a set with no stroke is told from an older walk's
{
  const v = (name, x) => ({ type: "COMPONENT", name, id: "8:" + x, x, y: 25, width: 24, height: 24, children: [], componentPropertyDefinitions: {} });
  const setOf = (extra) => ({ type: "COMPONENT_SET", name: "Radio", id: "8:0", width: 122, height: 74, layoutMode: "HORIZONTAL", paddingTop: 24, paddingRight: 24, paddingBottom: 24, paddingLeft: 24, itemSpacing: 24, layoutWrap: "NO_WRAP",
    primaryAxisAlignItems: "MIN", counterAxisAlignItems: "CENTER", layoutSizingHorizontal: "HUG", layoutSizingVertical: "HUG", children: [v("On=False", 25), v("On=True", 73)],
    componentPropertyDefinitions: { On: { type: "VARIANT", defaultValue: "False", variantOptions: ["False", "True"] } }, ...extra });
  const read = async (set) => { for (const c of set.children) c.parent = set; const p = { type: "PAGE", name: "Radio", children: [set] }; set.parent = p; p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); figma.root = { children: [p] }; return (await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }))[0].set; };
  const stroked = await read(setOf({ strokes: [{ type: "SOLID", visible: true, color: { r: 0.59, g: 0.28, b: 1 }, opacity: 1 }], strokeWeight: 1, strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, strokeAlign: "INSIDE", strokesIncludedInLayout: true, minWidth: 100 }));
  // covers walk: stroke-inside stroke-per-side strokes-in-layout min-width
  ok("a set records its own stroke's sides, alignment and room in its layout, and its minimum, as a frame does",
    JSON.stringify(stroked.strokeSides) === "[1,1,1,1]" && stroked.strokeAlign === "INSIDE" && stroked.strokesInLayout === true && Array.isArray(stroked.strokes) && stroked.minWidth === 100, JSON.stringify(stroked));
  const bare = await read(setOf({ strokes: [], strokesIncludedInLayout: false }));
  ok("…and a set in auto layout with no stroke says it takes no room, so it is told from an older walk's", bare.strokesInLayout === false && !("strokeSides" in bare) && !("minWidth" in bare), JSON.stringify(bare));
}
// 0.102.0: a turn the walk's rounding reads as none is none: a float left over from a turn and back recorded rotation 0
// and a visual box (130 rows in four components)
{
  const turnedBy = (r) => ({ ...box("Mark", "FRAME"), rotation: r, absoluteBoundingBox: { x: 5, y: 5, width: 10, height: 10 }, parent: { absoluteBoundingBox: { x: 0, y: 0, width: 40, height: 40 } } });
  const nearly = await walk(turnedBy(1e-14), 1), real = await walk(turnedBy(90), 1);
  ok("a rotation that rounds to none records no rotation and no visual box", !("rotation" in nearly) && !("visual" in nearly), JSON.stringify(nearly));
  // covers walk: rotation
  ok("…and a real one records both", real.rotation === 90 && !!real.visual);
}
// 0.73.0: a scratch page's components are trials, not the library; a snapshot took two as components
{
  const pageOf = (name, comp) => { const p = { type: "PAGE", id: `page:${name}`, name, children: [] }; if (comp) { comp.parent = p; p.children.push(comp); } p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); return p; };
  const mk = (name, id) => ({ type: "COMPONENT", name, id, width: 40, height: 20, children: [], componentPropertyDefinitions: {} });
  figma.root = { children: [pageOf("Chip", mk("Chip", "3:1")), pageOf("Scratch — agent trial 2026-11-04", mk("Template", "3:2")), pageOf("🚧 scratch", mk("Try", "3:3")), pageOf("Scratch card", mk("Card", "3:4")), pageOf("Scratchpad notes", mk("Note", "3:5")), pageOf("Scratch [old]", mk("Old", "3:6")), pageOf("Scratch-card", mk("Card2", "3:7"))] };
  const got = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("a page named Scratch is not read for components, after a marker or none; Scratch card, Scratch-card and Scratchpad are", got.map((c) => c.page).join() === "Chip,Scratch card,Scratchpad notes,Scratch-card");
  const byPage = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], pages: /^[🚧C]/ });
  const byId = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["3:3"]) });
  { let walked = 0; for (const pg of figma.root.children) { const f = pg.findAll; pg.findAll = (g) => { walked++; return f(g); }; }
    await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["3:1"]) });
    ok("a run naming its components' ids finds them by id, walking no page's nodes (0.114.1: a large file's findAll ran Figma's cloud runtime out)", walked === 0, walked); }
  ok("a page rule does not reach a scratch page; a run naming a component's id reads it", byPage.map((c) => c.page).join() === "Chip" && byId.map((c) => c.page).join() === "🚧 scratch");
}
// 0.117.0: a call past its time stops before its next walk (never its first), says where, and leaves the later sets
{
  const v = (name, id) => ({ type: "COMPONENT", name, id, width: 40, height: 20, x: 0, y: 0, children: [], componentPropertyDefinitions: {} });
  const mk = (id, n) => { const set = { type: "COMPONENT_SET", name: "S" + id, id, width: 120, height: 20, children: [...Array(n)].map((_, i) => v("Size=" + i, id + "." + i)), componentPropertyDefinitions: { Size: { type: "VARIANT", defaultValue: "0", variantOptions: [...Array(n)].map((_, i) => String(i)) } } }; for (const c of set.children) c.parent = set; return set; };
  const a = mk("6:1", 3), b = mk("6:2", 2);
  const pg = { type: "PAGE", id: "page:T", name: "T", children: [a, b] }; a.parent = pg; b.parent = pg; pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type));
  figma.root = { children: [pg] };
  const out = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["6:1", "6:2"]), until: Date.now() - 1 });
  ok("past its time a call walks one, stops, says where with the set's whole count, and leaves the later set", out.length === 1 && out[0].variants.length === 1 && JSON.stringify(out[0].slice) === "[0,1,3]" && JSON.stringify(cutShortNow()) === JSON.stringify({ id: "6:1", at: 1, of: 3 }), JSON.stringify(out.map((c) => [c.id, c.slice])) + JSON.stringify(cutShortNow()));
  const rest = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["6:1", "6:2"]), slice: { "6:1": [1, 3] } });
  ok("…the rest taken up from that walk, the later set whole", rest.length === 2 && JSON.stringify(rest[0].slice) === "[1,3,3]" && rest[1].variants.length === 2 && !rest[1].slice && cutShortNow() === null);
  const early = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["6:1", "6:2"]), slice: { "6:1": [2, 3] }, until: Date.now() - 1 });
  { // (review round 1) past its time before a set begins: stopped there with its count, before its links are read
    let linked = 0; const m0 = b.children[0], was = Object.getOwnPropertyDescriptor(m0, "children"), kids = m0.children;
    Object.defineProperty(m0, "children", { get() { linked++; return kids; }, configurable: true });
    const before = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["6:1", "6:2"]), slice: { "6:1": [2, 3] }, until: Date.now() - 1 });
    const reads = linked; Object.defineProperty(m0, "children", was);
    ok("…a set begun past the time is stopped at its first walk with its whole count, its layers never read", before.length === 1 && JSON.stringify(cutShortNow()) === JSON.stringify({ id: "6:2", at: 0, of: 2 }) && reads === 0, reads + JSON.stringify(cutShortNow()));
  }
  ok("…a call that stops at a set's first walk for it records nothing of that set", early.length === 1 && early[0].id === "6:1" && JSON.stringify(cutShortNow()) === JSON.stringify({ id: "6:2", at: 0, of: 2 }), JSON.stringify(early.map((c) => c.id)) + JSON.stringify(cutShortNow()));
}
// 0.116.1: the bound variables read layer by layer, none held (findAll() ran Figma's cloud out of memory): the same ids,
// a variant's, a nested layer's fill and stroke, an instance's insides and a lone component's, a scratch-free page
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const leaf = { type: "RECTANGLE", name: "Dot", fills: [{ type: "SOLID", boundVariables: { color: alias("v:fill") } }], strokes: [{ type: "SOLID", boundVariables: { color: alias("v:stroke") } }], boundVariables: {} };
  const inst = { type: "INSTANCE", name: "Icon", boundVariables: {}, children: [{ type: "VECTOR", name: "Glyph", fills: [{ type: "SOLID", boundVariables: { color: alias("v:deep") } }], boundVariables: {} }] };
  const variant = { type: "COMPONENT", name: "Size=S", boundVariables: { paddingLeft: alias("v:pad") }, children: [{ type: "FRAME", name: "Row", boundVariables: { itemSpacing: alias("v:gap") }, children: [leaf, inst] }] };
  const set = { type: "COMPONENT_SET", name: "Chip", boundVariables: {}, children: [variant] }; variant.parent = set;
  const lone = { type: "COMPONENT", name: "Badge", boundVariables: { width: alias("v:lone") }, children: [] };
  const pg = { type: "PAGE", name: "Chip", children: [set, lone] }; set.parent = pg; lone.parent = pg;
  let calls = 0;
  pg.findAllWithCriteria = () => [set, variant, lone];
  for (const n of [set, variant, lone]) n.findAll = () => { calls++; return []; };
  const ids = [...(await boundOn([pg]))].sort().join();
  ok("the bound variables are every layer's under every component, read without findAll()", ids === "v:deep,v:fill,v:gap,v:lone,v:pad,v:stroke" && calls === 0, ids);
}
// 0.130.7: an instance Figma's cloud has not built yet hands over no children while skipInvisibleInstanceChildren is on, so a
// variable bound only inside it (a nested favicon's colour, the one binding of a remote collection) was never reached, and the
// tokens lacked that collection where the walk, which builds the instance (kidsOf), named it. Report 7ab5305e.
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const shown = { type: "VECTOR", name: "Vector", visible: true, boundVariables: { fills: [alias("v:brand")] }, fills: [] };
  const hidden = { type: "VECTOR", name: "Hidden", visible: false, boundVariables: { fills: [alias("v:hidden")] }, fills: [] };
  let built = false;
  const tab = { type: "INSTANCE", name: "Tab 4", boundVariables: {} };
  Object.defineProperty(tab, "children", { get: () => { if (!figma.skipInvisibleInstanceChildren) { built = true; return [shown, hidden]; } return built ? [shown] : []; } });
  const comp = { type: "COMPONENT", name: "Tab bar", boundVariables: {}, children: [tab] }; tab.parent = comp;
  const pg = { type: "PAGE", name: "Tab bar", children: [comp] }; comp.parent = pg;
  pg.findAllWithCriteria = () => [comp];
  figma.skipInvisibleInstanceChildren = true;
  const ids = [...(await boundOn([pg]))].join();
  ok("a variable bound inside an instance not built yet is reached, and a hidden layer's still is not", ids === "v:brand", ids);
  ok("…and skipInvisibleInstanceChildren is put back on", figma.skipInvisibleInstanceChildren === true);
  delete figma.skipInvisibleInstanceChildren;
}
// 0.125.0: a collection a layer only sets a mode on (an icon tile's colour helper: no variable of it bound anywhere) is among
// what the file's components reach, by its collection id, so the tokens hold it and an axis names it
{
  const slot = { type: "FRAME", name: "Slot", boundVariables: {}, explicitVariableModes: { "VariableCollectionId:k/1:2": "m1" }, children: [] };
  const comp = { type: "COMPONENT", name: "Cell", boundVariables: {}, children: [slot] }; slot.parent = comp;
  const pg = { type: "PAGE", name: "Cell", children: [comp] }; comp.parent = pg;
  pg.findAllWithCriteria = () => [comp];
  const ids = [...(await boundOn([pg]))].join();
  ok("a collection a layer sets a mode on is reached with the variables the components bind", ids === "VariableCollectionId:k/1:2", ids);
}
// 0.143.0: a component of another library placed here (or one deleted from the file) has variants no instance shows: a
// variable only such a variant binds was missing from the tokens, though the walk stores that component whole. Each such
// main is read once, whole, those met inside it too; one that cannot be read is said, never read as binding none.
// Report ae1c4b66.
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const reads = {};
  const main = (id, key, x = {}) => {
    const kids = ["A", "B"].map((v) => ({ type: "COMPONENT", id: id + v, name: "State=" + v, remote: true, boundVariables: v === "B" ? { opacity: alias("v:" + key) } : {}, children: [] }));
    const set = { type: "COMPONENT_SET", id, key, name: "Lent " + key, remote: true, boundVariables: {}, ...x };
    Object.defineProperty(set, "children", { get: () => { reads[key] = (reads[key] || 0) + 1; return kids; } });
    for (const k of kids) k.parent = set;
    return set;
  };
  const place = (set) => ({ type: "INSTANCE", id: "i" + set.id, name: "Placed", boundVariables: {}, children: [], getMainComponentAsync: async () => set.children[0] });
  const inner = main("L:2", "kin"), outer = main("L:1", "kout"), gone = main("L:3", "kgone", { remote: false }), lost = main("L:4", "klost");
  const instances = [place(outer), place(outer), place(gone), place(lost)];
  outer.children[1].children.push(place(inner), place(outer));
  for (const g of gone.children) g.remote = false;
  const comp = { type: "COMPONENT", id: "1:1", name: "Card", boundVariables: {}, children: instances }; 
  const pg = { type: "PAGE", name: "Card", children: [comp] }; comp.parent = pg; pg.findAllWithCriteria = () => [comp];
  const held = { "L:1": outer, "L:2": inner, "L:3": gone };
  figma.getNodeByIdAsync = async (id) => held[id] || null;
  // (read by the getMainComponentAsync stand-in too: only what the walk of the main itself reads is counted)
  const got = await boundOn([pg]);
  figma.getNodeByIdAsync = findById;
  ok("a variable only an unplaced variant of another library's component binds is read, one inside such a component and one deleted from the file too", [...got].sort().join() === "v:kgone,v:kin,v:kout", [...got].sort().join());
  ok("…each such component walked once, however often it is placed", got.done && [...got.done].sort().join() === "kgone,kin,klost,kout", got.done && [...got.done].join());
  ok("…and one Figma does not give is said, never read as binding nothing", got.unread && got.unread.length === 1 && got.unread[0].name === "what klost binds" && /L:4, met placed, is not in the file to read/.test(got.unread[0].reason), JSON.stringify(got.unread));
  // (a deleted main keeps its key: the page said is the deleted one's, never another library's)
  comp.children = [place(gone), place(lost)];
  figma.getNodeByIdAsync = async () => null;
  const bare = await boundOn([pg]);
  figma.getNodeByIdAsync = findById;
  ok("…a deleted main that has a key and cannot be read is said on the page Deleted from the file, another library's on its own", bare.unread.map((u) => u.page).join() === "Deleted from the file,Another library", JSON.stringify(bare.unread));
  comp.children = [{ ...place(outer), getMainComponentAsync: async () => { throw new Error("no connection"); } }];
  const none = await boundOn([pg]);
  ok("…and so is a component holding an instance whose main Figma does not give", none.unread && none.unread.length === 1 && none.unread[0].name === "what Card binds" && /1 instance/.test(none.unread[0].reason), JSON.stringify(none.unread));
}
// 0.144.1: each instance's main is asked of Figma once a run, though the read of the bindings and the walk both need it; and
// that read's timeouts are its own: three mains Figma left unanswered in it had the walk ask nothing after, and the run refused.
{
  const at = (kids, x = {}) => {
    const comp = { ...box("Card", "COMPONENT", kids), id: "1:1", componentPropertyDefinitions: {} };
    const page = { type: "PAGE", id: "p1", name: "Card", loadAsync: async () => {}, children: [comp] }; comp.parent = page;
    page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type));
    const run = vm.runInContext(src.replace("const VARIABLE_WAIT = 5000;", "const VARIABLE_WAIT = 20;") + "\n;({ boundOn, collectFacts, variable, freshLookups, main: (n) => mainOf(n), said: () => [timedOut, unanswered, unread.length] })", vm.createContext({ figma: { ...figma, root: { children: [page] }, getNodeByIdAsync: async () => null, ...x }, console, setTimeout, clearTimeout }));
    return { run, page };
  };
  let asked = 0;
  const dot = { type: "COMPONENT", name: "Dot", id: "9:1", key: "kd", remote: false, parent: { type: "PAGE", parent: null } };
  const placed = ["a", "b"].map((id) => ({ type: "INSTANCE", id, name: "Dot", boundVariables: {}, children: [], getMainComponentAsync: async () => { asked++; return dot; } }));
  const one = at(placed);
  await one.run.boundOn([one.page]);
  const twice = [await one.run.main(placed[0]), await one.run.main(placed[1])];
  ok("the mains the bindings' read asked for are not asked again by the walk", asked === 2 && twice.every((m) => m === dot), String(asked));
  one.run.freshLookups(); await one.run.main(placed[0]);
  ok("…and a new run asks again", asked === 3, String(asked));
  const hung = ["a", "b", "c", "d"].map((id) => ({ type: "INSTANCE", id, name: "Slow", boundVariables: {}, children: [], getMainComponentAsync: () => (id === "d" ? Promise.resolve(dot) : new Promise(() => {})) }));
  const slow = at(hung, { variables: { ...figma.variables, getLocalVariablesAsync: async () => [], getVariableByIdAsync: async (id) => ({ id, name: "V/" + id }) } });
  const b = await slow.run.boundOn([slow.page]), after = await slow.run.main(hung[3]);
  ok("three mains the bindings' read had no answer for are said, and leave the walk its own three tries", JSON.stringify(slow.run.said()) === "[0,0,0]" && after === dot && /4 instance/.test(b.unread[0].reason), JSON.stringify([slow.run.said(), b.unread]));
  // (the audit's facts: a variable Figma refuses, or never gives, is said beside the names it gave)
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const facts = async (ask) => { const f = at([{ type: "FRAME", id: "f", name: "Row", children: [], explicitVariableModes: { "VariableCollectionId:1:1": "m" }, boundVariables: { itemSpacing: alias("v:a"), width: alias("v:b") } }], { variables: { ...figma.variables, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableCollectionByIdAsync: async () => null, getVariableByIdAsync: async (id) => (id === "v:b" ? ask() : { id, name: id }) }, getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [] }); const r = await f.run.collectFacts(); return [r.used.join(), (r.unreadable || []).map((u) => u.reason).join()]; };
  const [threw, never, gone] = [await facts(() => Promise.reject(new Error("no connection"))), await facts(() => new Promise(() => {})), await facts(async () => null)];
  ok("a variable the components bind that Figma refuses or never gives is said in the facts, never left out as unused; one it says is gone is not", [threw, never].every(([u, w]) => u === "v:a" && /did not give 1 variable/.test(w)) && gone[0] === "v:a" && gone[1] === "", JSON.stringify([threw, never, gone]));
}
// 0.150.0: a read Figma refuses (its promise rejects, its property throws) is said, with the layer and the field that hold it
{
  const no = () => Promise.reject(new Error("no connection")), alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const run = (row, x = {}, end = "") => {
    const comp = { ...box("Card", "COMPONENT", [row]), id: "1:1", key: "kc", componentPropertyDefinitions: {} };
    const page = { type: "PAGE", id: "p1", name: "Card", loadAsync: async () => {}, children: [comp] }; comp.parent = page;
    page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type));
    const variables = { ...figma.variables, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableCollectionByIdAsync: async () => null, getVariableByIdAsync: async (id) => ({ id, name: id, valuesByMode: {} }), ...x.variables };
    return vm.runInContext(src + "\n;({ collectTokens, namesShared, walk, notesOf, glyphFill, variable, collectionOf, collectScreens, boundKept, boundSet, bound: () => boundIds, said: () => boundUnread(), collectScreensOf: (f) => { const pg = figma.root.children[0]; pg.children = [f]; f.parent = pg; return collectScreens(); } })", vm.createContext({ figma: { ...figma, root: { name: "Lib", getPluginData: () => "", setPluginData: () => {}, children: [page] }, getNodeByIdAsync: async () => null, getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], ...x, variables }, console, setTimeout, clearTimeout }));
  };
  const row = (x) => ({ ...box("Row", "FRAME", []), id: "f", boundVariables: {}, ...x });
  const has = (r, ...parts) => r.said().some((u) => parts.every((t) => `${u.name} ${u.reason}`.includes(t)));
  const bound = row({ boundVariables: { itemSpacing: alias("lib/v:b") } }), refuse = { variables: { getVariableByIdAsync: no } };
  const t = run(bound, refuse); await t.collectTokens();
  ok("a bound variable Figma refuses is said by the tokens read, with the layer and field that bind it", has(t, "variable lib/v:b", "Row (f) itemSpacing", "no connection"), JSON.stringify(t.said()));
  const n = run(bound, refuse); await n.namesShared();
  ok("…and by a scoped run's names, so a name it shares is never taken as unique in silence", has(n, "variable lib/v:b", "Row (f) itemSpacing"), JSON.stringify(n.said()));
  const k = run(bound); await k.collectTokens();
  const kept = k.boundSet(JSON.parse(JSON.stringify(k.boundKept(k.bound()))));
  ok("…the holder kept from one call of a run to the next, and nothing said where every read is answered", kept.by && kept.by.get("lib/v:b") === "Row (f) itemSpacing" && k.said().length === 0, JSON.stringify(k.said()));
  const moded = row({ explicitVariableModes: { "VariableCollectionId:9:9": "m" } }), c = run(moded, { variables: { getVariableCollectionByIdAsync: no } });
  await c.collectTokens(); const o = await c.walk(moded, 0), o2 = await c.walk({ ...moded, id: "g" }, 0);
  ok("a mode whose collection Figma refuses is said by the tokens and on each layer that sets it", has(c, "collection VariableCollectionId:9:9", "explicitVariableModes") && [o, o2].every((x) => /VariableCollectionId:9:9.*no connection/.test((x.unread || {}).modes)), JSON.stringify([c.said(), o]));
  const styled = row({ effectStyleId: "S:e" }), e = run(styled, { getStyleByIdAsync: no }); await e.collectTokens();
  ok("an effect style Figma refuses is said, never a style the library lacks", has(e, "style S:e", "Row (f) effectStyleId"), JSON.stringify(e.said()));
  const shut = row({}); Object.defineProperty(shut, "explicitVariableModes", { get() { throw new Error("held in error"); }, enumerable: true });
  const h = run(shut); await h.collectTokens();
  ok("a layer whose modes cannot be read is said by the tokens read", has(h, "Row (f)", "explicitVariableModes", "held in error"), JSON.stringify(h.said()));
  const noted = row({ annotations: [{ label: "Hi", categoryId: "c1" }] }), a = run(noted, { annotations: { getAnnotationCategoriesAsync: no } }); await a.notesOf(noted);
  ok("annotation categories Figma refuses are said, the notes still read", has(a, "annotation categories", "no connection"), JSON.stringify(a.said()));
  const at = { ...box("Home", "FRAME", [moded]), id: "s1", devStatus: { type: "READY_FOR_DEV" } }, sc = run(row({}), { variables: { getVariableCollectionByIdAsync: no } });
  const p2 = await run(row({}), { variables: { getVariableCollectionByIdAsync: no } }).collectScreensOf(at);
  ok("a screens run sends what Figma refused, as a library's does", (p2.unreadable || []).some((u) => /VariableCollectionId:9:9/.test(u.name) && /no connection/.test(u.reason)) && !(await sc.collectScreens()).unreadable, JSON.stringify(p2.unreadable));
  // 0.150.1: a number's variable Figma answers null for, and a refused read of a font's axes or a grid cell, were let go in silence
  const deaf = { variables: { getVariableByIdAsync: async (id) => (id === "lib/v:gone" ? null : { id, name: id, valuesByMode: {} }) } }, lost = alias("lib/v:gone");
  const numbers = row({ boundVariables: { itemSpacing: lost, paddingTop: lost, opacity: lost, visible: lost, width: lost, strokeWeight: lost, topLeftRadius: lost } }), dn = await run(numbers, deaf).walk(numbers, 0);
  ok("a number bound to a variable Figma does not answer for names it by its id, as a paint does", JSON.stringify(dn.bindings) === JSON.stringify({ pad: ["lib/v:gone", null, null, null], gap: "lib/v:gone", radius: ["lib/v:gone", null, null, null], strokeWeight: Array(4).fill("lib/v:gone"), opacity: "lib/v:gone", w: "lib/v:gone", visible: "lib/v:gone" }), JSON.stringify(dn.bindings));
  const words = { ...box("Words", "TEXT"), id: "w", characters: "Read", textStyleId: "", fontSize: 14, fontName: { family: "Inter", style: "Regular", variationSettings: { wght: 400 } }, boundVariables: { fontSize: [lost] } };
  const dw = await run(words, deaf).walk(words, 0);
  ok("…a text's own field too", (dw.bindings || {}).fontSize === "lib/v:gone", JSON.stringify(dw.bindings));
  const paint = (id) => ({ type: "SOLID", color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(id) } }), glyph = { ...box("Glyph", "COMPONENT", [{ ...box("A", "VECTOR"), fills: [paint("lib/v:gone")] }, { ...box("B", "VECTOR"), fills: [paint("lib/v:b")] }]), id: "g1" };
  const drawn = await run(glyph, deaf).glyphFill(glyph);
  ok("…and an icon's glyph is said painted with it, never with the next layer's variable", drawn === "lib/v:gone", String(drawn));
  const axesShut = { getFontFamilyVariationAxes: () => { throw new Error("fonts not loaded"); } }, fr = run(words, axesShut), fw = await fr.walk(words, 0);
  ok("a font's axes Figma refuses are said, by the run and on the text, the axes its face states kept", has(fr, "font axes of Inter", "Words (w) fontName", "fonts not loaded") && /fonts not loaded/.test((fw.unread || {}).fontName) && JSON.stringify(fw.variationSettings) === '{"wght":400}', JSON.stringify([fr.said(), fw]));
  const mix = Symbol("mixed"), parted = { ...words, fontName: mix, boundVariables: {}, getStyledTextSegments: (keys) => [300, 700].map((wght, i) => ({ start: i, end: i + 1, ...(keys.includes("fontName") && { fontName: { family: "Inter", style: "Regular", variationSettings: { wght } } }) })) }, pr = run(parted, axesShut), pw = await pr.walk(parted, 0);
  ok("…and where a text's parts differ in them", has(pr, "font axes of Inter", "Words (w) fontName") && /fonts not loaded/.test((pw.unread || {}).fontName) && pw.styledTextSegments.length === 2, JSON.stringify([pr.said(), pw]));
  const cell = { ...box("Cell", "FRAME"), id: "c", parent: { layoutMode: "GRID" }, gridRowAnchorIndex: 0 }; Object.defineProperty(cell, "gridColumnAnchorIndex", { get() { throw new Error("held in error"); }, enumerable: true });
  const cr = run(cell), cw = await cr.walk(cell, 0);
  ok("a grid cell Figma refuses is said by the run and on its layer", has(cr, "Cell (c) cell", "held in error") && /held in error/.test((cw.unread || {}).cell), JSON.stringify([cr.said(), cw]));
  // (a refused list of the file's own is no loss: each id is asked by itself, so what it answers is recorded and nothing is said)
  const lists = run(moded, { variables: { getLocalVariablesAsync: no, getLocalVariableCollectionsAsync: no, getVariableCollectionByIdAsync: async (id) => ({ id, name: "Theme", modes: [{ modeId: "m", name: "Dark" }] }) } });
  ok("a refused list of the file's own loses no variable or collection asked by its id", (await lists.variable("lib/v:b")).name === "lib/v:b" && (await lists.collectionOf("VariableCollectionId:9:9")).name === "Theme" && lists.said().length === 0, JSON.stringify(lists.said()));
}
// 0.116.0: a set too large for one call is walked in slices of its walks, every other field the whole set's
{
  const v = (name, id) => ({ type: "COMPONENT", name, id, width: 40, height: 20, x: 0, y: 0, children: [], componentPropertyDefinitions: {} });
  const set = { type: "COMPONENT_SET", name: "Table", id: "5:1", width: 120, height: 20, children: [v("Size=S", "5:2"), v("Size=M", "5:3"), v("Size=L", "5:4")], componentPropertyDefinitions: { Size: { type: "VARIANT", defaultValue: "S", variantOptions: ["S", "M", "L"] } } };
  for (const c of set.children) c.parent = set;
  const pg = { type: "PAGE", id: "page:Table", name: "Table", children: [set] }; set.parent = pg; pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type));
  figma.root = { children: [pg] };
  const [whole] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["5:1"]) });
  const [part] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["5:1"]), slice: { "5:1": [1, 3] } });
  ok("a slice walks only its walks, in order, and says which; the rest of the set is the whole set's", part.variants.map((x) => x.name).join() === "Size=M,Size=L" && JSON.stringify(part.slice) === "[1,3,3]" && !("slice" in whole) && whole.variants.length === 3 && JSON.stringify(part.props) === JSON.stringify(whole.props), JSON.stringify(part).slice(0, 300));
}
// 0.90.7: a library holding thirty pages the round trip draws on had each walked, only for the store to drop them,
// and the run crashed Figma; they are left out like a scratch page, and read when named by id
{
  const pageOf = (name, comp) => { const p = { type: "PAGE", id: `page:${name}`, name, children: [] }; if (comp) { comp.parent = p; p.children.push(comp); } p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); return p; };
  const mk = (name, id) => ({ type: "COMPONENT", name, id, width: 40, height: 20, children: [], componentPropertyDefinitions: {} });
  figma.root = { children: [pageOf("Switch", mk("Switch", "4:1")), pageOf("Round trip · Switch", mk("Switch", "4:2"))] };
  const got = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  const byId = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["4:2"]) });
  ok("a page the round trip draws on is not walked; a run naming its component's id reads it", got.map((c) => c.page).join() === "Switch" && byId.map((c) => c.page).join() === "Round trip · Switch");
  const { DRAWING_PAGE } = (await import("node:module")).createRequire(import.meta.url)("../../../tools/snapshot/payload.cjs");
  ok("…the prefix the same one the store drops", src.includes(`/^(${DRAWING_PAGE}|`));
}
// 0.69.0: a slot's preferred values are keys, which name nothing to a reader that did not store the component;
// this file's own are named from the file, importing nothing; another library's by import, a variant by its set;
// one that cannot be named is null, and the names stay in the order of the keys
{
  const pageOf = (name, comp) => { const p = { type: "PAGE", id: `page:${name}`, name, children: [comp] }; comp.parent = p; p.findAll = (f) => p.children.filter(f); p.findAllWithCriteria = ({ types }) => p.children.filter((n) => types.includes(n.type)); return p; };
  const pref = [{ type: "COMPONENT", key: "local1" }, { type: "COMPONENT_SET", key: "set1" }, { type: "COMPONENT", key: "v1" }, "c1", { type: "COMPONENT", key: "gone" }];
  const card = { type: "COMPONENT", name: "Card", key: "local1", id: "2:1", width: 40, height: 20, children: [], componentPropertyDefinitions: { "Content slot#1:0": { type: "SLOT", description: "", preferredValues: pref } } };
  const imported = [];
  figma.root = { children: [pageOf("Card", card)], findAllWithCriteria: () => [card] };
  figma.importComponentSetByKeyAsync = async (k) => { imported.push(k); return k === "set1" ? { type: "COMPONENT_SET", name: "Button" } : null; };
  figma.importComponentByKeyAsync = async (k) => { imported.push(k);
    if (k === "v1") return { type: "COMPONENT", name: "Size=Small", parent: { type: "COMPONENT_SET", name: "Tag" } };
    if (k === "c1") return { type: "COMPONENT", name: "List item", parent: { type: "PAGE" } };
    throw new Error("not published"); };
  const [got] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  const slot = got.slots && got.slots["Content slot"];
  // covers walk: slot
  ok("a preferred value is named: this file's from the file, another's by import, a variant by its set; one that will not import is null",
    slot && JSON.stringify(slot.preferred) === '["local1","set1","v1","c1","gone"]' && JSON.stringify(slot.preferredNames) === '["Card","Button","Tag","List item",null]'
    && !imported.includes("local1"));
  // 0.105.0: and each with the type Figma gives it, so a drawing writes it without importing (null for a bare key)
  ok("…and each preferred value keeps the type Figma gives it, in the same order", JSON.stringify(slot.preferredTypes) === '["COMPONENT","COMPONENT_SET","COMPONENT",null,"COMPONENT"]', JSON.stringify(slot));
  // 0.119.0: a name the caller gives (PREF_NAMES; null for a key that names nothing) is taken, never imported
  imported.length = 0; ctx.PREF_NAMES = { set1: "Given", gone: null };
  const [given] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }).finally(() => { delete ctx.PREF_NAMES; });
  ok("…a name given before the walk is taken as given, its key never imported; the rest as before",
    JSON.stringify(given.slots["Content slot"].preferredNames) === '["Card","Given","Tag","List item",null]' && !imported.includes("set1") && !imported.includes("gone") && imported.includes("v1"), JSON.stringify([given.slots["Content slot"].preferredNames, imported]));
  delete figma.importComponentSetByKeyAsync; delete figma.importComponentByKeyAsync; delete figma.root.findAllWithCriteria;
}
// 0.66.0: where the Figma MCP runs this file (in Figma's cloud) a node whose font the cloud lacks cannot be moved, and
// every page is loaded on its own; each falls back there, and the plugin's own run never meets the fallback
{
  const moved = [];
  ok("a node is placed where it is asked to go", place({ appendChild: (x) => moved.push(x) }, "n") === true && moved[0] === "n");
  ok("one whose font the run cannot load stays where it was made", place({ appendChild: () => { throw new Error('in appendChild: unloaded font "Inter Display Medium"'); } }, "n") === false);
  let other = null; try { place({ appendChild: () => { throw new Error("node is locked"); } }, "n"); } catch (e) { other = e.message; }
  ok("any other refusal is still an error", other === "node is locked");
  const loaded = [];
  figma.loadAllPagesAsync = async () => { throw new Error('"loadAllPagesAsync" is not a supported API'); };
  figma.root = { children: [{ loadAsync: async () => loaded.push(1) }, { loadAsync: async () => loaded.push(2) }] };
  await loadPages();
  ok("pages load one by one where loading them all is refused", loaded.join() === "1,2");
  let all = 0; figma.loadAllPagesAsync = async () => { all++; }; loaded.length = 0;
  await loadPages();
  ok("…and all at once where it is not", all === 1 && loaded.length === 0);
  // 0.89.1: a large file loads its pages for minutes before the first step, and a window on "Starting…" read as hung
  {
    const events = [];
    const fw = { ...figma, root: { name: "Lib", children: [{ loadAsync: async () => events.push("page") }, { loadAsync: async () => events.push("page") }], getPluginData: () => "", setPluginData() {} },
      showUI() {}, ui: { postMessage: (m) => m.type === "progress" && events.push(m.text + (m.total ? ` ${m.done}/${m.total}` : "")), onmessage: null },
      clientStorage: { getAsync: async () => "", setAsync: async () => {} }, getNodeByIdAsync: async () => null,
      loadAllPagesAsync: async () => { events.push("loadAll"); } };
    const lp = vm.runInContext(src + "\n;loadPages", vm.createContext({ figma: fw, console, __html__: "", fetch: () => new Promise(() => {}), setTimeout, clearTimeout }));
    await lp(true);
    ok("a snapshot loads page by page, each named before it loads", events.join() === 'loading page "undefined" 0/2,page,loading page "undefined" 1/2,page');
    events.length = 0; fw.loadAllPagesAsync = async () => { throw new Error("not supported"); };
    await lp(true);
    ok("…the same where loading them all is refused", /^loading page .* 0\/2,page,loading page .* 1\/2,page$/.test(events.join()));
    events.length = 0; await lp();
    ok("…and says nothing where the plugin only opens (detect)", events.join() === "page,page");
  }
  const text = (id, chars, auto, h) => ({ textStyleId: id, characters: chars, textAutoResize: auto, height: h });
  const page = (name, texts) => ({ name, findAllWithCriteria: () => texts });
  figma.root = { children: [page("Snapshot (temporary)", [text("S:1", "Hg", "WIDTH_AND_HEIGHT", 99)]), page("Button", [text("S:1", "two\nlines", "WIDTH_AND_HEIGHT", 40), text("S:1", "Wide", "HEIGHT", 30), text("S:1", "Label", "WIDTH_AND_HEIGHT", 20)])] };
  ok("a style's line is measured from one-line text already drawn in it, never the run's own", drawnIn({ id: "S:1" }) === 20);
  ok("…and none where nothing is drawn in it", drawnIn({ id: "S:2" }) === null);
  figma.root = { children: [page("Button", [text("S:3", "one" + String.fromCharCode(0x2028) + "two", "WIDTH_AND_HEIGHT", 40)])] };
  ok("…nor where its only text breaks its line with a line separator", drawnIn({ id: "S:3" }) === null);
  // 0.87.1/0.87.2: where a style's line can be neither measured nor found drawn, its family's Auto line height is read from
  // text already drawn in that family, no font's metrics named in code; never a rounded guess (review 2026-11-24): each
  // drawn text's whole-pixel height bounds the metric, and a size gets a height only where those bounds fix one
  const inFamily = (family, size, h, x = {}) => ({ characters: "Ab", textAutoResize: "WIDTH_AND_HEIGHT", fontName: { family, style: "Regular" }, fontSize: size, lineHeight: { unit: "AUTO" }, leadingTrim: "NONE", height: h, ...x });
  figma.root = { children: [page("Snapshot (temporary)", [inFamily("Sans", 100, 999)]), page("Card", [inFamily("Sans", 48, 58), inFamily("Sans", 64, 77), inFamily("Sans", 64, 99, { lineHeight: { unit: "PIXELS", value: 99 } }), inFamily("Sans", 80, 58, { leadingTrim: "CAP_HEIGHT" }), inFamily("Serif", 80, 90)])] };
  const range = familyMetric("Sans");
  ok("a family's metric is bounded by every one-line Auto text drawn in it, a fixed line and a trimmed one left out", range && range[0] === 57.5 / 48 && range[1] === 77.5 / 64, JSON.stringify(range));
  // covers walk: line-height-auto
  ok("…a size those bounds fix gets its whole-pixel height, the one Figma draws", autoLineAt(48, range) === 58 && autoLineAt(16, range) === 19);
  ok("…and a size they do not fix gets none (unmeasured), never a rounded guess", autoLineAt(100, range) === null);
  ok("…and none where nothing is drawn in that family", familyMetric("Mono") === null && autoLineAt(16, null) === null);
  ok("a description the cloud hands back escaped reads as typed", unescaped("west, &lt;- &amp; &quot;back&quot; &#39;x&#39; -&gt;") === "west, <- & \"back\" 'x' ->" && unescaped("a < b") === "a < b");
}
// 0.67.0: a duplicated file keeps its original's id, so the key tells them
// apart; a Development run is given it only where the manifest asks.
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("../manifest.json", import.meta.url)), "utf8"));
ok("the manifest asks for the file key, and both payloads send it", manifest.enablePrivatePluginApi === true && (src.match(/fileKey: figma\.fileKey,/g) || []).length === 2);
{
  const writes = [], data = {}, root = { getPluginData: (k) => data[k] || "", setPluginData: (k, v) => { writes.push(k); data[k] = v; }, getRelaunchData: () => ({}), setRelaunchData() {} };
  const id = vm.runInContext(src + "\n;fileId()", vm.createContext({ figma: { ...figma, root }, console }));
  ok("a headless run makes no id in another plugin's data", id === null && writes.length === 0);
  // opening the window is no press (toolkit-standard §D 0, principle I2): the file is only read until Snapshot, which
  // stamps the id before it asks the router for the file, and puts the plugin under Tools
  const asked = [], tools = {}, ui = { postMessage() {}, onmessage: null, resize() {} };
  Object.assign(root, { name: "Library", children: [], findAllWithCriteria: () => [], getRelaunchData: () => tools, setRelaunchData: (v) => { writes.push("relaunch"); Object.assign(tools, v); } });
  vm.runInContext(src, vm.createContext({ figma: { ...figma, root, showUI() {}, ui, clientStorage: { getAsync: async () => "", setAsync: async () => {} }, getNodeByIdAsync: async () => null }, console, __html__: "", URL, setTimeout, clearTimeout, fetch: async (u) => { asked.push(String(u)); return { status: 500, json: async () => ({ ok: false, error: "refused" }) }; } }));
  for (let i = 0; i < 50 && asked.length < 2; i++) await new Promise((r) => setTimeout(r, 5));
  ok("opening the window writes nothing in the file", asked.length >= 1 && writes.length === 0, writes.join());
  asked.length = 0;
  for (let i = 0; i < 2; i++) await ui.onmessage({ type: "snapshot" });
  ok("…and Snapshot stamps the id and the Tools entry, once, the router asked by that id", /^f[0-9a-z]+$/.test(data.snapshotFileId || "") && writes.slice().sort().join() === "relaunch,snapshotFileId" && asked[0].includes(data.snapshotFileId), writes.join() + " " + asked[0]);
}
{
  const ask = (res) => vm.runInContext(src + "\n;reachable()", vm.createContext({ figma, console, fetch: async () => res }));
  ok("a router answering 500 is listening, so its own error is shown", (await ask({ ok: false, status: 500 })) === true && (await ask({ ok: true, status: 200 })) === true);
  const none = vm.runInContext(src + "\n;reachable()", vm.createContext({ figma, console, fetch: async () => { throw new TypeError("Failed to fetch"); } }));
  ok("…and only no answer at all is nobody listening", (await none) === false);
}
// 0.92.0: every variant was rendered as an asset wherever the file had an icon page; a components library with one
// rendered 4 778 at 2x and crashed Figma. Now only a file the router says its project lists as an asset library.
{
  const asked = (answer) => vm.runInContext(src + "\n;kind().then(() => assetFile)", vm.createContext({ figma: { ...figma, fileKey: "K", root: { ...figma.root, getPluginData: () => "F" }, variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [{}] } }, console, fetch: answer }));
  const reply = (body) => async () => ({ status: 200, json: async () => body });
  ok("a file the router names an asset library renders each variant", (await asked(reply({ ok: true, kind: "library", asset: true }))) === true);
  ok("…one it does not, icon page or not, renders the default alone", (await asked(reply({ ok: true, kind: "library", asset: false }))) === false && (await asked(reply({ ok: true, kind: "library" }))) === false);
  ok("…and with no router, none is one", (await asked(async () => { throw new TypeError("Failed to fetch"); })) === false);
  // a setting the router refuses (projects.cjs fileSettings: a pattern that is none) is kept, and a snapshot stops on it
  const refused = await vm.runInContext(src + "\n;kind().then(() => refusedKind)", vm.createContext({ figma: { ...figma, fileKey: "K", root: { ...figma.root, getPluginData: () => "F" }, variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [{}] } }, console,
    fetch: async () => ({ status: 500, json: async () => ({ ok: false, error: "audit-settings pages.dividerPage in x.md is no regular expression the plugin can read" }) }) }));
  ok("a file setting the router refuses is kept by name, for the snapshot to stop on", /pages\.dividerPage/.test(refused));
  ok("…the walk reads the router's word, not the icon page", /const assetLibrary = assetFile;/.test(src) && !/assetLibrary = figma\.root\.children\.some\(isIconPage\)/.test(src));
}
// 2026-11-05: a mirrored illustration was recorded as rotation -180, the
// angle Figma reports for a flip, and its code's scaleX(-1) was waived.
const leaf = (relativeTransform, rotation) => ({ name: "Art", type: "RECTANGLE", width: 72, height: 72, x: 0, y: 0, rotation, relativeTransform, boundVariables: {} });
const mirrored = await walk(leaf([[-1, 0, 72], [0, 1, 0]], -180), 1);
// covers walk: flip
ok("a horizontal mirror is a flip on x, not a turn", mirrored.flip === "x" && !("rotation" in mirrored));
ok("…and the turn Figma reports for it is not left unrecorded", unrecorded(leaf([[-1, 0, 72], [0, 1, 0]], -180), mirrored).length === 0);
const upside = await walk(leaf([[1, 0, 0], [0, -1, 72]], 180), 1);
ok("a vertical mirror is a flip on y, not a turn", upside.flip === "y" && !("rotation" in upside));
const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
const turned = await walk(leaf([[c, s, 0], [-s, c, 0]], 30), 1);
ok("a turn without a mirror stays a turn", turned.rotation === 30 && !("flip" in turned));
const both = await walk(leaf([[-c, s, 0], [s, c, 0]], 0), 1);
ok("a mirror and a turn are carried apart", both.flip === "x" && both.rotation === 30);
// 2026-11-10: a rule annotated once on a template's header never reached the screens built on it:
// Figma keeps an annotation on the layer it was written on. A screens run reads the main
// component's layer (the id without its first part) and says where the note came from.
{
  const page = { type: "PAGE", name: "Components" };
  const set = { type: "COMPONENT_SET", name: "Screen", parent: page };
  const variant = { type: "COMPONENT", name: "Fixed height=False", parent: set };
  const header = { id: "1:2433", name: "App header", parent: variant, annotations: [{ labelMarkdown: "Only global actions stay here.", categoryId: "c1" }] };
  const crumb = { id: "I1:2433;1:850", name: "Breadcrumb", parent: header, annotations: [{ labelMarkdown: "Shows how deep the page sits." }] };
  const crumbSet = { type: "COMPONENT", name: "Breadcrumb", parent: page };
  const crumbOwn = { id: "1:850", name: "Breadcrumb", parent: crumbSet, annotations: [{ labelMarkdown: "Truncate long labels." }] };
  const libSet = { type: "COMPONENT_SET", name: "Button", parent: page, remote: true };
  const libLayer = { id: "4:4", name: "Label", parent: { type: "COMPONENT", name: "Size=M", parent: libSet }, annotations: [{ labelMarkdown: "A library's note." }] };
  const byId = new Map([[header.id, header], [crumb.id, crumb], [crumbOwn.id, crumbOwn], [libLayer.id, libLayer]]);
  const f = { ...figma, getNodeByIdAsync: async (id) => byId.get(id) || null, annotations: { getAnnotationCategoriesAsync: async () => [{ id: "c1", label: "Development" }] } };
  const load = (code) => vm.runInContext(code + "\n;({ walk, setWhole: (v) => { walkWhole = v; sourceSeen.clear(); } })", vm.createContext({ figma: f, console, setTimeout, clearTimeout }));
  const lib = load(src);
  const layer = (id, name, annotations) => ({ id, name, type: "FRAME", width: 10, height: 10, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children: [], annotations });
  lib.setWhole(true);
  const h = await lib.walk(layer("I15:2054;1:2433", "App header"), 1);
  // covers walk: annotations
  ok("a screen's instance layer carries its main component's note, its category and where it came from",
    JSON.stringify(h.notes) === JSON.stringify([{ text: "Only global actions stay here.", category: "Development", from: "Components/Screen" }]));
  const c = await lib.walk(layer("I15:2054;1:2433;1:850", "Breadcrumb", [{ labelMarkdown: "Three levels here." }]), 2);
  ok("…its own note first, then every component's, nearest first, each saying which",
    JSON.stringify(c.notes.map((x) => x.text)) === JSON.stringify(["Three levels here.", "Shows how deep the page sits.", "Truncate long labels."]) && c.notes[1].from === "Components/Screen" && c.notes[2].from === "Components/Breadcrumb");
  ok("a note the layer says itself is not said again", (await lib.walk(layer("I15:2054;1:2433", "App header", [{ labelMarkdown: "Only global actions stay here." }]), 1)).notes.length === 1);
  ok("a library component's layer gives none: its own snapshot carries it", !("notes" in (await lib.walk(layer("I15:2054;4:4", "Label"), 1))));
  ok("a layer whose counterpart has another name (a swapped part) takes no note", !("notes" in (await lib.walk(layer("I15:2054;1:2433", "Search bar"), 1))));
  ok("a counterpart not in this file (a library's) takes none", !("notes" in (await lib.walk(layer("I15:2054;9:9", "Toolbar"), 1))));
  lib.setWhole(false);
  ok("a library run reads no component's notes onto its instances", !("notes" in (await lib.walk(layer("I15:2054;1:2433", "App header"), 1))));
  const planted = load(src.replace("if (!walkWhole || typeof n.id", "if (typeof n.id"));
  planted.setWhole(false);
  ok("(planted) without the screens-only guard a library run takes them", "notes" in (await planted.walk(layer("I15:2054;1:2433", "App header"), 1)));
}

// 0.81.0: the facts mode the audit's tokens and icons stages read live (figma-project-audit stages.json),
// 0.131.0: a screens run told which frames to read (the screens leg's read back) reads those alone, each with its tree,
// marked ready for dev or not; told nothing, a marked frame is read whole and an unmarked one by name
{
  const read = vm.runInContext(src + "\n;screenRead", vm.createContext({ figma, console }));
  const ready = { type: "FRAME", id: "1:1", devStatus: { type: "READY_FOR_DEV" } }, drawn = { type: "FRAME", id: "1:2", devStatus: null }, other = { type: "FRAME", id: "1:3", devStatus: { type: "READY_FOR_DEV" } };
  ok("screens: every frame at a page's top, a marked one whole, an unmarked one by name", read(ready, null) === "tree" && read(drawn, null) === "name" && read({ type: "TEXT" }, null) === null);
  const wanted = new Set(["1:2"]);
  ok("…told which, those frames alone, whole, even one no person marked", read(drawn, wanted) === "tree" && read(ready, wanted) === null && read(other, wanted) === null);
}

// run as another plugin runs it: `__html__` shadowed, `FACTS` set, `return __headless()` appended.
{
  const vars = { "V:1": { id: "V:1", name: "Icon/default", remote: false }, "V:2": { id: "V:2", name: "Space/4", remote: false }, "V:3": { id: "V:3", name: "Scratch/only", remote: false } };
  const solid = (bound) => ({ type: "SOLID", visible: true, color: { r: 0, g: 0, b: 0 }, ...(bound ? { boundVariables: { color: { type: "VARIABLE_ALIAS", id: bound } } } : {}) });
  const glyph = (name, fill) => ({ type: "COMPONENT", name, width: 16, visible: true, fills: [], strokes: [], children: [{ type: "VECTOR", name: "v", visible: true, fills: [fill], strokes: [], children: [] }],
    exportAsync: async () => { throw new Error("the facts mode exported an SVG"); } });
  const iconSet = { type: "COMPONENT_SET", name: "plus", children: [glyph("Size=16", solid("V:1")), glyph("Size=24", solid())] };
  for (const k of iconSet.children) k.parent = iconSet;
  const button = { type: "COMPONENT", name: "Button", parent: null, fills: [], strokes: [], effects: [], boundVariables: { itemSpacing: { type: "VARIABLE_ALIAS", id: "V:2" } }, findAll: () => [] };
  // 0.81.2: a component on a page a person marks Scratch binds a token the stored specs never see
  const draft = { type: "COMPONENT", name: "Draft", parent: null, fills: [], strokes: [], effects: [], boundVariables: { itemSpacing: { type: "VARIABLE_ALIAS", id: "V:3" } }, findAll: () => [] };
  const page = (name, sets) => ({ type: "PAGE", name, findAll: (pred) => sets.filter(pred), findAllWithCriteria: ({ types }) => sets.filter((n) => types.includes(n.type)),
    findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? sets.flatMap((x) => [x, ...(x.type === "COMPONENT_SET" ? x.children : [])]) : []) });
  const iconPage = page("❖ Icons", [iconSet]), compPage = page("❖ Button", [button]), scratch = page("Scratch", [draft]);
  iconSet.parent = iconPage; button.parent = compPage; draft.parent = scratch;
  const root = { name: "Lib", children: [compPage, iconPage, scratch], getPluginData: () => "",
    findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [button, iconSet, ...iconSet.children, draft] : []) };
  for (const c of [iconSet, ...iconSet.children]) c.findAll = c.findAll || (() => c.children || []);
  const wrote = [];
  const ff = { root, fileKey: "K", loadAllPagesAsync: async () => {}, skipInvisibleInstanceChildren: false,
    variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async () => null },
    // 0.81.1: an Auto line height is measured by drawing a text; the facts mode draws nothing
    getLocalTextStylesAsync: async () => [{ id: "S:1", name: "Body", key: "k", fontName: { family: "Inter", style: "Regular" }, fontSize: 16, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PERCENT", value: 0 }, boundVariables: {} }],
    // (a refusal alone would pass: the measure falls back to the metric when drawing fails, so each call is counted)
    createText: () => { wrote.push("text"); throw new Error("drew a text"); }, createPage: () => { wrote.push("page"); throw new Error("made a page"); },
    loadFontAsync: async () => { wrote.push("font"); throw new Error("loaded a font to measure"); }, getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
  const facts = await vm.runInContext("(async () => { const __html__ = undefined; const FACTS = true;\n" + src + "\nreturn __headless(); })()",
    vm.createContext({ figma: ff, __html__: "<ui/>", console, setTimeout, clearTimeout }));
  ok("facts mode: run inside a plugin with a __html__ of its own, the shadow keeps it headless and it answers", facts && facts.fileKey === "K" && Array.isArray(facts.icons));
  ok("…each icon variant with its size, unbound paints and glyph fill, and no SVG",
    JSON.stringify(facts.icons) === JSON.stringify([{ name: "plus", size: 16, unbound: 0, fill: "Icon/default" }, { name: "plus", size: 24, unbound: 1 }]));
  ok("…the icon page and its sets, as a snapshot names them", facts.iconPage === "❖ Icons" && JSON.stringify(facts.iconSets) === JSON.stringify(["plus"]));
  // the icon page's glyph colour reaches the unused check through the icon facts (owns.iconColours), as the stored specs leave the icon page out
  ok("…the variables the components bind, by name, off the icon and scratch pages as the stored specs are, and those components counted", JSON.stringify(facts.used) === JSON.stringify(["Space/4"]) && facts.components === 1, JSON.stringify(facts.used));
  ok("…and skipInvisibleInstanceChildren put back as it was, so the caller's next read sees every layer", ff.skipInvisibleInstanceChildren === false);
  ok("a text style records its case and decoration, the defaults included, so none reads as unknown", facts.tokens.textStyles[0].textCase === "ORIGINAL" && facts.tokens.textStyles[0].textDecoration === "NONE");
  ok("…an Auto line height nothing measures or bounds is recorded unmeasured, with no number guessed", facts.tokens.textStyles.length === 1 && facts.tokens.textStyles[0].lineHeightSource === "unmeasured" && facts.tokens.textStyles[0].lineHeight === null && wrote.length === 0, wrote.join(", "));
  ok("…and the tokens payload a snapshot sends", facts.tokens && facts.tokens._meta.plugin === VERSION && typeof facts.tokens.collections === "object");
}

// 2026-11-22: a text with no style recorded no size or face, so code drew its
// browser's 16px where 12px was drawn; a styled text's are its style's.
{
  const text = (textStyleId) => ({ name: "Label", type: "TEXT", width: 30, height: 16, x: 0, y: 0, characters: "Label", textStyleId, textAlignHorizontal: "LEFT", fontSize: 12, fontName: { family: "Inter", style: "Semi Bold" }, lineHeight: { unit: "PIXELS", value: 16 }, letterSpacing: { unit: "PIXELS", value: 0 }, boundVariables: {} });
  const bare = await walk(text(""), 1);
  // covers walk: font-size font-family font-style-name
  ok("a text with no style records its size and face", bare.textStyle === "literal" && bare.fontSize === 12 && bare.fontFamily === "Inter" && bare.fontStyle === "Semi Bold");
  const several = await walk({ ...text(Symbol("mixed")), fontSize: Symbol("mixed"), fontName: Symbol("mixed") }, 1);
  ok("…a text of several styles records none", several.textStyle === "mixed" && !("fontSize" in several) && !("fontFamily" in several));
  // 2026-11-24, measured in a project's file: a variable font's text (Glyphic Sans, `variationSettings`) reads its
  // fontName as mixed with one segment, so 776 texts with no style in three libraries said a size and no face
  const seg = (family, style, start, end) => ({ start, end, fontName: { family, style, variationSettings: { wght: 400 } } });
  const variable = await walk({ ...text(""), fontName: Symbol("mixed"), getStyledTextSegments: () => [seg("Glyphic Sans", "Regular", 0, 5)] }, 1);
  ok("…a variable font's text, read as mixed in one face, records that face", variable.fontFamily === "Glyphic Sans" && variable.fontStyle === "Regular");
  const two = await walk({ ...text(""), fontName: Symbol("mixed"), getStyledTextSegments: () => [seg("Inter", "Regular", 0, 2), seg("Inter", "Bold", 2, 5)] }, 1);
  ok("…one truly in two faces still records none", !("fontFamily" in two) && !("fontStyle" in two));
  const axes = (wght, start, end) => ({ start, end, fontName: { family: "Inter", style: "Regular", variationSettings: { wght } } });
  const weights = await walk({ ...text(""), fontName: Symbol("mixed"), getStyledTextSegments: () => [axes(400, 0, 2), axes(700, 2, 5)] }, 1);
  ok("…one face at two weights of its axes is two faces, and records none", !("fontFamily" in weights) && !("fontStyle" in weights));
}
// 0.132.0, report 99ac9c48: a frame in Figma's grid layout records its tracks, and each layer in it its cell
{
  const card = (i) => ({ name: "Card", type: "FRAME", width: 338, height: 430, x: 0, y: 0, visible: true, children: [], layoutMode: "NONE", gridRowAnchorIndex: Math.floor(i / 4), gridColumnAnchorIndex: i % 4, gridRowSpan: 1, gridColumnSpan: 1 });
  const grid = { name: "Grid", type: "FRAME", width: 1400, height: 900, x: 0, y: 0, visible: true, layoutMode: "GRID", paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, itemSpacing: 0, layoutWrap: "NO_WRAP", primaryAxisAlignItems: "MIN", counterAxisAlignItems: "MIN",
    gridColumnCount: 4, gridRowCount: 3, gridColumnGap: 16, gridRowGap: 24, gridColumnSizes: [0, 1, 2, 3].map(() => ({ type: "FLEX", value: 1 })), gridRowSizes: [0, 1, 2].map(() => ({ type: "HUG" })), children: [] };
  grid.children = [0, 1, 2, 3, 4].map((i) => ({ ...card(i), parent: grid }));
  grid.boundVariables = { gridRowGap: { type: "VARIABLE_ALIAS", id: "v:rowgap" } };
  grid.children[1].gridChildHorizontalAlign = "CENTER"; grid.children[1].gridChildVerticalAlign = "AUTO";
  const getVar = figma.variables.getVariableByIdAsync;
  figma.variables.getVariableByIdAsync = async (id) => (id === "v:rowgap" ? { id, name: "Spacing/24", key: "krow", remote: true, scopes: [], variableCollectionId: "c", valuesByMode: { m: 24 } } : getVar(id));
  const g = await walk(grid, 0);
  figma.variables.getVariableByIdAsync = getVar;
  ok("…its gaps bound to a token are recorded by the token, and a layer's alignment in its cell where it is not AUTO", g.bindings && g.bindings.gridRowGap === "Spacing/24" && g.children[1].cell.alignX === "CENTER" && !("alignY" in g.children[1].cell), JSON.stringify({ bindings: g.bindings, cell: g.children[1].cell }));
  const pinned = { ...grid.children[0], name: "Badge", layoutPositioning: "ABSOLUTE", parent: grid };
  grid.children.push(pinned);
  const g2 = await walk(grid, 0);
  grid.children.pop();
  // (no-guess, round-trip 2026-12-14: a span the API does not give is never written as 1; the typings state no default)
  const unspanned = { ...grid.children[2], name: "Unspanned", parent: grid }; delete unspanned.gridRowSpan; delete unspanned.gridColumnSpan;
  grid.children.push(unspanned);
  const g3 = await walk(grid, 0);
  grid.children.pop();
  ok("…a cell whose span the API does not give records no span, never 1", g3.children && g3.children.at(-1).cell && !("rowSpan" in g3.children.at(-1).cell) && !("columnSpan" in g3.children.at(-1).cell) && g3.children[0].cell.rowSpan === 1, JSON.stringify(g3.children && g3.children.at(-1).cell));
  ok("…an absolute layer of a grid records no cell (Figma gives it none)", g2.children && g2.children.at(-1).name === "Badge" && !("cell" in g2.children.at(-1)), JSON.stringify(g2.children && g2.children.at(-1)));
  // covers walk: layout-grid grid-gap grid-child-anchor
  ok("a grid records its columns, rows, gaps and tracks, and each layer its cell", g.grid && g.grid.columns === 4 && g.grid.rows === 3 && g.grid.columnGap === 16 && g.grid.rowGap === 24 && g.grid.columnSizes.length === 4 && g.grid.columnSizes[0].type === "FLEX" && g.children && g.children[4].cell && g.children[4].cell.row === 1 && g.children[4].cell.column === 0, JSON.stringify({ grid: g.grid, cell: g.children && g.children[4] && g.children[4].cell }));
}
// 0.131.0, report dab3a7cf: a text whose words carry two fills (a count in dark, its total in grey) read its fills mixed
// and was stored with no colour; each run of one fill is recorded, and its own fills are the first run's
{
  const solid = (v) => ({ type: "SOLID", visible: true, opacity: 1, blendMode: "NORMAL", color: { r: v, g: v, b: v } });
  const runs = await walk({ name: "Count", type: "TEXT", width: 150, height: 26, x: 0, y: 0, characters: "50 jobs of 586", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 20, fontName: { family: "Inter", style: "Medium" }, fills: Symbol("mixed"),
    getStyledTextSegments: (f) => (f.includes("fills") ? [{ start: 0, end: 7, fills: [solid(0.0863)] }, { start: 7, end: 14, fills: [solid(0.5608)] }] : []) }, 1);
  ok("a text of two fills records each run, and no fills of its own (every reader of a layer's fills reads it as before)", Array.isArray(runs.fillRanges) && runs.fillRanges.length === 2 && runs.fillRanges[1].start === 7 && runs.fillRanges[1].end === 14 && !("fills" in runs) && runs.fillRanges[0].fills[0] !== runs.fillRanges[1].fills[0], JSON.stringify({ fills: runs.fills, ranges: runs.fillRanges }));
  const was = figma.getStyleByIdAsync;
  figma.getStyleByIdAsync = async (id) => (id === "S:muted" ? { id, name: "Text/muted", type: "PAINT", remote: false } : null);
  const styled = await walk({ name: "Count", type: "TEXT", width: 150, height: 26, x: 0, y: 0, characters: "50 jobs of 586", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 20, fontName: { family: "Inter", style: "Medium" }, fills: Symbol("mixed"),
    getStyledTextSegments: (f) => (f.includes("fills") ? [{ start: 0, end: 7, fills: [solid(0.0863)], fillStyleId: "" }, { start: 7, end: 14, fills: [solid(0.5608)], fillStyleId: "S:muted" }] : []) }, 1);
  figma.getStyleByIdAsync = was;
  ok("…a run of a colour style records the style's name, as a layer's", styled.fillRanges[1].fillStyle === "Text/muted" && !("fillStyle" in styled.fillRanges[0]), JSON.stringify(styled.fillRanges));
}

// 2026-11-24, the Figma oracle: a text past 400 characters (a project's multi-line code snippet, 648) was cut there, and
// the contract kept the cut copy as the layer's content
{
  const long = "x".repeat(1520);
  const walked = await walk({ name: "Code", type: "TEXT", width: 300, height: 400, x: 0, y: 0, characters: long, textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 14, fontName: { family: "Glyphic Mono", style: "Regular" }, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PIXELS", value: 0 }, boundVariables: {} }, 1);
  // covers walk: characters
  ok("a text is recorded whole, however long", walked.text === long);
}

// 2026-11-24: a run could not be stopped. Cancel sets a flag the walk reads at
// each component's step; the run stops there, before the next is read.
{
  let reads = 0;
  const comp = (name) => ({ name, type: "COMPONENT", id: name, parent: { type: "PAGE" }, get componentPropertyDefinitions() { reads++; return {}; } });
  figma.root = { children: [{ name: "Chip", type: "PAGE", findAll: (f) => [comp("A"), comp("B")].filter(f), findAllWithCriteria: ({ types }) => [comp("A"), comp("B")].filter((n) => types.includes(n.type)) }] };
  vm.runInContext("cancelled = true", ctx);
  const stopped = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }).then(() => null, (e) => e);
  vm.runInContext("cancelled = false", ctx);
  ok("a cancelled run stops before the next component, and says it was cancelled", stopped && stopped.constructor.name === "Cancelled" && reads === 0);
}

// 0.88.0: each collection records its default mode by name, which need not be its first; an alias into a collection
// lacking the mode reads that default
{
  const coll = (id, modes, defaultModeId, variableIds) => ({ id, name: id, modes, defaultModeId, variableIds, isExtension: false });
  const theme = coll("Theme", [{ name: "Alt", modeId: "t-a" }, { name: "Base", modeId: "t-b" }], "t-b", ["v1"]);
  const prim = coll("Primitives", [{ name: "One", modeId: "p-1" }, { name: "Two", modeId: "p-2" }], "p-2", ["v2", "v3"]);
  const vars = {
    v1: { id: "v1", name: "Fg", key: "k1", scopes: [], resolvedType: "FLOAT", variableCollectionId: "Theme", valuesByMode: { "t-a": { type: "VARIABLE_ALIAS", id: "v2" }, "t-b": { type: "VARIABLE_ALIAS", id: "v2" } } },
    v2: { id: "v2", name: "Grey", key: "k2", scopes: [], resolvedType: "FLOAT", variableCollectionId: "Primitives", valuesByMode: { "p-1": 1, "p-2": 2 } },
    v3: { id: "v3", name: "Hex", key: "k3", scopes: [], resolvedType: "STRING", variableCollectionId: "Primitives", valuesByMode: { "p-1": "#ffffff", "p-2": "#ffffff" } },
  };
  const page = { type: "PAGE", name: "Page", children: [], findAll: () => [], findAllWithCriteria: () => [] };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [theme, prim], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ Theme: theme, Primitives: prim })[id] || null },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", c);
  // covers walk: var-modes
  ok("a collection records its default mode by name, not its first", t.collections.Theme.defaultMode === "Base" && t.collections.Primitives.defaultMode === "Two");
  // covers walk: var-alias
  ok("…and an alias into a collection without the mode reads its default mode", t.collections.Theme.values.Alt.Fg === 2 && t.collections.Theme.values.Base.Fg === 2);
  ok("each variable's type is recorded, words that read as a colour told from one", JSON.stringify([t.collections.Theme.types, t.collections.Primitives.types]) === JSON.stringify([{ Fg: "FLOAT" }, { Grey: "FLOAT", Hex: "STRING" }]));
  const curve = { type: "EASE_OUT", easingFunctionCubicBezier: { x1: 0, y1: 0, x2: Math.fround(0.58), y2: 1 } }, motion = { Fast: ["TIMING", Math.fround(0.1)], Out: ["EASING", curve], Spring: ["EASING", { type: "CUSTOM_SPRING", easingFunctionSpring: { bounce: Math.fround(0.3) } }], Hold: ["EASING", { type: "HOLD" }] };
  Object.entries(motion).forEach(([name, [resolvedType, value]], i) => { vars["m" + i] = { id: "m" + i, name, key: "mk" + i, scopes: [], resolvedType, variableCollectionId: "Primitives", valuesByMode: { "p-1": value, "p-2": value } }; prim.variableIds.push("m" + i); });
  const m = (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }))).collections.Primitives;
  // covers walk: var-easing-timing
  ok("a time and an easing keep their type, and their value as Figma gives it, float noise aside", JSON.stringify([m.types, m.values.One.Fast, m.values.One.Out, m.values.One.Spring, m.values.One.Hold]) === JSON.stringify([{ Grey: "FLOAT", Hex: "STRING", Fast: "TIMING", Out: "EASING", Spring: "EASING", Hold: "EASING" }, 0.1, { type: "EASE_OUT", easingFunctionCubicBezier: { x1: 0, y1: 0, x2: 0.58, y2: 1 } }, { type: "CUSTOM_SPRING", easingFunctionSpring: { bounce: 0.3 } }, { type: "HOLD" }]), JSON.stringify([m.types, m.values.One]));
  // a colour and an opacity in one variable (VariableComposedColor), either an alias, and one reached through an alias
  const link = (id) => ({ type: "VARIABLE_ALIAS", id }), teal = { r: 0, g: 128 / 255, b: 128 / 255 };
  Object.entries({ Teal: teal, Both: { color: link("c0"), opacity: link("v2") }, Own: { color: link("c0"), opacity: 40 }, Typed: { color: { ...teal, a: 0.5 }, opacity: link("v2") }, Through: link("c1"), Lost: { color: link("gone"), opacity: 0.4 } })
    .forEach(([name, value], i) => { vars["c" + i] = { id: "c" + i, name, key: "ck" + i, scopes: [], resolvedType: "COLOR", variableCollectionId: "Primitives", valuesByMode: { "p-1": value, "p-2": value } }; prim.variableIds.push("c" + i); });
  const mixes = (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }))).collections.Primitives, mix = mixes.values.One, by = (variable) => ({ variable, collection: "Primitives" });
  // covers walk: var-composed-color
  ok("a variable made of a colour and an opacity keeps both, each its value or the variable it names, never one colour nor a file's own id", JSON.stringify([mix.Both, mix.Own, mix.Typed, mix.Through, mixes.alias.One ? mixes.alias.One.Through : mixes.alias.Through]) === JSON.stringify([{ color: by("Teal"), opacity: by("Grey") }, { color: by("Teal"), opacity: 40 }, { color: "rgb(0 128 128 / 0.5)", opacity: by("Grey") }, { color: by("Teal"), opacity: by("Grey") }, "Both"]), JSON.stringify([mix, mixes.alias]));
  ok("…and a part whose variable Figma does not answer keeps its id, as a paint does", JSON.stringify(mix.Lost) === JSON.stringify({ color: { variable: "gone" }, opacity: 0.4 }), JSON.stringify(mix.Lost));
  // (another library's collection of a local one's name: the part names it as its entry and a layer's binding do, entryName)
  const twin = { ...prim, id: "Twin", key: "tk", remote: true, variableIds: ["r0"] };
  vars.r0 = { id: "r0", name: "Teal", key: "rk0", remote: true, scopes: [], resolvedType: "COLOR", variableCollectionId: "Twin", valuesByMode: { "p-1": teal, "p-2": teal } };
  vars.c1.valuesByMode = { "p-1": { color: link("r0"), opacity: link("v2") }, "p-2": { color: link("c0"), opacity: 40 } };
  const near = { ...ff, variables: { ...ff.variables, getVariableCollectionByIdAsync: async (id) => ({ Theme: theme, Primitives: prim, Twin: twin })[id] || null } };
  const apart = (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: near, console, setTimeout, clearTimeout }))).collections.Primitives.values;
  ok("…and a part of another library's collection under a local one's name says which, as that collection's entry is named", JSON.stringify([apart.One.Both.color, apart.One.Both.opacity, apart.Two.Both.color]) === JSON.stringify([{ variable: "Teal", collection: "Primitives (remote)" }, by("Grey"), by("Teal")]), JSON.stringify(apart));
}

// 0.103.0: the file's own lists are read once a run, by the tokens, the names collections share, a layer's collections
// and each lookup alike; a new run reads them again
{
  const coll = (id, variableIds) => ({ id, name: id === "c1" ? "Shades" : "Shades 2", modes: [{ name: "Base", modeId: "m" }], defaultModeId: "m", variableIds, isExtension: false });
  const one = coll("c1", ["v1"]), two = coll("c2", ["v2"]);
  const vars = { v1: { id: "v1", name: "pill-edge", key: "k1", scopes: [], variableCollectionId: "c1", valuesByMode: { m: 1 } }, v2: { id: "v2", name: "pill-edge", key: "k2", scopes: [], variableCollectionId: "c2", valuesByMode: { m: 2 } } };
  const calls = { vars: 0, cols: 0, byId: 0 };
  const page = { type: "PAGE", name: "Page", children: [], findAll: () => [], findAllWithCriteria: () => [] };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => (calls.vars++, Object.values(vars)), getLocalVariableCollectionsAsync: async () => (calls.cols++, [one, two]), getVariableByIdAsync: async (id) => (calls.byId++, vars[id] || null), getVariableCollectionByIdAsync: async (id) => (calls.byId++, ({ c1: one, c2: two })[id] || null) },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const { collectTokens: tokens, walk: w, variable: v, collectionOf: co, namesShared: ns } = vm.runInContext(src + "\n;({ collectTokens, walk, variable, collectionOf, namesShared })", c);
  const layer = { ...box("Pill", "FRAME"), strokes: [{ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v2" } } }], strokeWeight: 1 };
  await tokens();
  const got = await w(layer, 0);
  await v("v1"); await co("c2"); await ns();
  ok("a run reads each of the file's own lists once, for the tokens, a layer's collections, the names collections share and each lookup, and asks none of its own by id", calls.vars === 1 && calls.cols === 1 && calls.byId === 0 && got.collections && got.collections["pill-edge"] === "Shades 2", JSON.stringify({ calls, collections: got.collections }));
  // (a variable added since: the next run's list holds it)
  vars.v3 = { id: "v3", name: "added", key: "k3", scopes: [], variableCollectionId: "c1", valuesByMode: { m: 3 } };
  await tokens(); await w(layer, 0); const added = await v("v3"); await v("v1");
  ok("…and a new run reads them again, once each, a variable added since among its own", calls.vars === 2 && calls.cols === 2 && calls.byId === 0 && added === vars.v3, JSON.stringify(calls));
}

// 0.91.0: two other libraries' collections under one name are both kept, their variables joined by mode name, the
// first's kept where both name one; and an effect style another library gives the components is recorded as remote
{
  const coll = (id, modes, variableIds) => ({ id, name: "Space", remote: true, modes, defaultModeId: modes[0].modeId, variableIds, isExtension: false });
  const one = coll("s1", [{ name: "M", modeId: "a-m" }], ["va", "vc"]), two = coll("s2", [{ name: "m", modeId: "b-m" }, { name: "N", modeId: "b-n" }], ["vb", "vc2"]);
  const three = coll("s3", [{ name: "M", modeId: "c-m" }], ["vd", "vb3"]);
  const v = (id, name, col, values) => ({ id, name, key: "k" + id, scopes: [], remote: true, variableCollectionId: col, valuesByMode: values });
  const vars = { va: v("va", "pad/a", "s1", { "a-m": 1 }), vc: v("vc", "pad/c", "s1", { "a-m": 3 }), vb: v("vb", "pad/b", "s2", { "b-m": 2, "b-n": 5 }), vc2: v("vc2", "pad/c", "s2", { "b-m": 9, "b-n": 9 }), vd: v("vd", "pad/d", "s3", { "c-m": 7 }), vb3: v("vb3", "pad/b", "s3", { "c-m": 8 }) };
  vars.vs = v("vs", "ring/alias", "s1", { "a-m": { type: "VARIABLE_ALIAS", id: "vb" } }); // (in no collection's list: read only through the style)
  const bound = { boundVariables: { paddingLeft: { type: "VARIABLE_ALIAS", id: "va" }, itemSpacing: { type: "VARIABLE_ALIAS", id: "vb" }, paddingTop: { type: "VARIABLE_ALIAS", id: "vc" }, paddingBottom: { type: "VARIABLE_ALIAS", id: "vd" } } };
  const shadow = { type: "EFFECT", name: "Raised", key: "e1", remote: true, effects: [{ type: "DROP_SHADOW", visible: true, offset: { x: 0, y: 1 }, radius: 2, spread: 0, color: { r: 0, g: 0, b: 0, a: 0.1 }, boundVariables: { spread: { type: "VARIABLE_ALIAS", id: "vs" } } }] };
  const label = { type: "TEXT", name: "Label", effectStyleId: "S:e1", characters: "" };
  // (its layers reached as children, in the one walk the variables take: a second, by findAll, ran the cloud out of memory, 2026-12-10)
  const comp = { type: "COMPONENT", name: "Box", parent: null, ...bound, children: [label], findAll: () => { throw new Error("a second walk of every layer, by findAll"); } };
  label.parent = comp;
  const page = { type: "PAGE", name: "Page", children: [comp], findAll: () => [comp], findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [comp] : []) };
  // (a round trip's drawing page, whose layers are never searched: one holds a shadow no component uses)
  const drawing = { type: "PAGE", name: "Round trip · Box", children: [], findAll: () => [], findAllWithCriteria: () => { throw new Error("searched a drawing page"); } };
  const ff = { root: { name: "Lib", children: [page, drawing], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ s1: one, s2: two, s3: three })[id] || null },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async (id) => (id === "S:e1" ? shadow : null) };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", c);
  const sp = t.collections.Space;
  ok("two other libraries' collections under one name are both kept, the first bound first even when bound again after the second: the second's variables join, by mode name whatever its case, a name both hold counted once", !!sp && sp.values.M["pad/a"] === 1 && sp.values.M["pad/b"] === 2 && sp.values.N["pad/b"] === 5 && sp.modes.join() === "M,N" && t._meta.collectionCounts.Space === 4);
  ok("…a name both hold keeps the first's value, and a third of that name keeps the second's where they meet", sp.values.M["pad/c"] === 3 && !("pad/c" in sp.values.N) && sp.values.M["pad/b"] === 2 && sp.values.M["pad/d"] === 7);
  // covers walk: bound-effect shadow-spread
  ok("…a style's bound spread its stored 0 lost is read in its collection's default mode of two, through an alias to another collection", t.effects[0].layers[0].spread === 2, JSON.stringify(t.effects[0].layers));
  // covers walk: effect-style
  ok("an effect style another library gives the components is recorded, marked remote, off a text layer too, and no drawing page is searched", t.effects.length === 1 && t.effects[0].name === "Raised" && t.effects[0].remote === true && t.effects[0].layers.length === 1);
}

// 0.126.0: another library's collection under a local one's name is kept as its own entry, `<name> (remote)`; and a
// variable a component binds that its remote collection's list leaves out (that list reads 0) is read with its collection
{
  const col = (id, name, remote, modes, variableIds) => ({ id, name, remote, modes, defaultModeId: modes[0].modeId, variableIds, isExtension: false });
  const local = col("L1", "Spacing", false, [{ name: "Mode 1", modeId: "l-1" }], ["vl"]);
  const far = col("R1", "Spacing", true, [{ name: "Mode 1", modeId: "r-1" }, { name: "Other", modeId: "r-2" }], ["vr", "vr2"]);
  const nav = col("R2", "Top navigation", true, [{ name: "XL", modeId: "n-xl" }, { name: "S", modeId: "n-s" }], []);
  const v = (id, name, c, values, extra = {}) => ({ id, name, key: "k" + id, scopes: [], remote: c.remote, variableCollectionId: c.id, valuesByMode: values, ...extra });
  const vars = { vl: v("vl", "-025", local, { "l-1": 2 }), vr: v("vr", "⚠️ Space025", far, { "r-1": 2 }, { hiddenFromPublishing: true }), vr2: v("vr2", "⚠️ Space050", far, { "r-1": 4 }, { hiddenFromPublishing: true }),
    vn: v("vn", "Min width", nav, { "n-xl": 1200, "n-s": 320 }, { hiddenFromPublishing: true }) };
  const bound = { boundVariables: { paddingLeft: { type: "VARIABLE_ALIAS", id: "vr" }, minWidth: { type: "VARIABLE_ALIAS", id: "vn" } } };
  const comp = { type: "COMPONENT", name: "Box", parent: null, ...bound, findAll: () => [] };
  const page = { type: "PAGE", name: "Page", children: [comp], findAll: () => [comp], findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [comp] : []) };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [vars.vl], getLocalVariableCollectionsAsync: async () => [local], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ L1: local, R1: far, R2: nav })[id] || null },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
  // (a name both hold, bound from the remote's: recorded under the entry's name, as the tokens hold it)
  const dupL = v("vdl", "gap", local, { "l-1": 1 }), dupR = v("vdr", "gap", far, { "r-1": 9 });
  bound.boundVariables.itemSpacing = { type: "VARIABLE_ALIAS", id: "vdr" };
  // (a local name that only slugs like the remote's `⚠️ Space025`: two variables to a binding, so the remote's stays)
  vars.vsl = v("vsl", "Space025", local, { "l-1": 2 }); local.variableIds.push("vsl");
  vars.vdl = dupL; vars.vdr = dupR; local.variableIds.push("vdl"); far.variableIds.push("vdr"); ff.variables.getLocalVariablesAsync = async () => [vars.vl, dupL, vars.vsl];
  const ctx = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", ctx);
  const sp0 = t.collections.Spacing;
  const rec = await vm.runInContext("bindingCollections", ctx)({ type: "FRAME", boundVariables: { itemSpacing: { type: "VARIABLE_ALIAS", id: "vdr" } } });
  ok("…a name both hold is one variable to a binding: stored once, in the local's, so no binding records a collection for it and the build renames nothing", rec === null && "gap" in sp0.values["Mode 1"] && !("gap" in t.collections["Spacing (remote)"].values["Mode 1"]), JSON.stringify(rec));
  ok("…and the names-only read (a scoped run's) shares no name for it either", !(await vm.runInContext("namesShared", ctx)()).has("gap"));
  const sp = t.collections.Spacing, ap = t.collections["Spacing (remote)"], tn = t.collections["Top navigation"];
  ok("a remote collection under a local one's name is its own entry, `<name> (remote)`, marked remote with its own modes (one no kept variable has a value in is dropped), holding only the variables a component binds whose name no other collection holds exactly (the build would prefix a name two hold, renaming tokens in use), hidden as Figma says; the local's stay as they were", ap && ap.remote === true && ap.modes.join() === "Mode 1" && !("Other" in ap.values) && ap.values["Mode 1"]["⚠️ Space025"] === 2 && !("⚠️ Space050" in ap.values["Mode 1"]) && !("gap" in ap.values["Mode 1"]) && !("gap" in ap.keys) && ap.keys["⚠️ Space025"] === "kvr" && ap.hidden.join() === "⚠️ Space025" && !("-025" in ap.values["Mode 1"]) && t._meta.collectionCounts["Spacing (remote)"] === 1, JSON.stringify(ap));
  ok("…and the local entry holds only its own: one mode, its own variables, no remote flag, counted by its own list", sp && sp.modes.join() === "Mode 1" && Object.keys(sp.values["Mode 1"]).join() === "-025,Space025,gap" && !sp.remote && t._meta.collectionCounts.Spacing === 3, JSON.stringify(sp));
  ok("a variable a component binds that its remote collection's list leaves out is read with its collection, in every mode, the collection counted by what is read", tn && tn.remote === true && tn.values.XL["Min width"] === 1200 && tn.values.S["Min width"] === 320 && tn.keys["Min width"] === "kvn" && tn.hidden.join() === "Min width" && t._meta.collectionCounts["Top navigation"] === 1, JSON.stringify(tn));
}

// 0.130.8: a library imported more than once leaves a copy of its collection per import under one key, and a copy's list
// can hold two of one variable; a read took whichever the walk and the list met first, so two reads of one file stored
// one colour's blue as 14 and as 40 (Atlassian, report a0a51fe4). The copy imported last is read, whatever the order.
{
  const read = async (flip) => {
    const col = (id, name, modes, variableIds) => ({ id, key: id.split(":")[1].split("/")[0], name, remote: true, modes, defaultModeId: modes[0].modeId, variableIds, isExtension: false });
    const v = (id, name, c, values) => ({ id, name, key: id.split(":")[1].split("/")[0], scopes: [], remote: true, variableCollectionId: c.id, valuesByMode: values });
    const a = (id) => ({ type: "VARIABLE_ALIAS", id });
    // the base colours: one copy whose list holds Neutral300A twice, the later import's 14 and the earlier's 40
    const base = col("VariableCollectionId:kbase/2242:140", "Base color", [{ name: "Value", modeId: "b:0" }], []);
    // the colour collection in two imports: the old aliases the old Neutral300A, the new the new one; mode ids differ
    const oldC = col("VariableCollectionId:kcol/16382:711", "Color", [{ name: "Light", modeId: "o:0" }, { name: "Dark", modeId: "o:1" }], []);
    const newC = col("VariableCollectionId:kcol/27745:431", "Color", [{ name: "Light", modeId: "n:0" }, { name: "Dark", modeId: "n:1" }], []);
    // (an earlier import under another name, with a mode the later one lacks: that mode keeps its own value)
    const helper = col("VariableCollectionId:kcol/10000:1", "Helper", [{ name: "link", modeId: "h:0" }], []);
    const vars = {};
    const put = (x, c) => { vars[x.id] = x; c.variableIds.push(x.id); };
    put(Object.assign(v("VariableID:kn300/2242:47", "Neutral300A", base, { "b:0": 40 }), { description: "old", hiddenFromPublishing: true }), base);
    put(Object.assign(v("VariableID:kn300/3315:0", "Neutral300A", base, { "b:0": 14 }), { description: "new", hiddenFromPublishing: true }), base);
    put(v("VariableID:kborder/16382:635", "border/default", oldC, { "o:0": a("VariableID:kn300/2242:47"), "o:1": 1 }), oldC);
    put(v("VariableID:kborder/30077:3", "border/default", newC, { "n:0": a("VariableID:kn300/3315:0"), "n:1": 2 }), newC);
    put(v("VariableID:kold/16382:640", "only/old", oldC, { "o:0": 5, "o:1": 6 }), oldC);
    put(v("VariableID:kborder/10000:2", "border/default", helper, { "h:0": 7 }), helper);
    if (flip) { base.variableIds.reverse(); for (const c of [oldC, newC]) c.variableIds.reverse(); }
    const bind = (name, id) => ({ type: "COMPONENT", name, parent: null, boundVariables: { fills: [a(id)] }, findAll: () => [] });
    const comps = [bind("Old", "VariableID:kborder/16382:635"), bind("New", "VariableID:kborder/30077:3"), bind("Swatch", "VariableID:kn300/2242:47"), bind("Icon", "VariableID:kborder/10000:2")];
    if (flip) comps.reverse();
    const cols = Object.fromEntries([base, oldC, newC, helper].map((c) => [c.id, c]));
    const page = { type: "PAGE", name: "Page", children: comps, findAll: () => comps, findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? comps : []) };
    const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
      variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => cols[id] || null },
      getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
    const t = await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }));
    return t.collections;
  };
  const one = await read(false), two = await read(true);
  const strip = (c) => JSON.stringify(c, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
  ok("a collection a file holds in two imports, and a variable one copy lists twice, read in either walk and list order, store the same values", strip(one) === strip(two), strip(one) + "\n" + strip(two));
  ok("…the copy imported last, by its id: the colour's alias and the variable it names both read 14, in that copy's modes", one.Color && one.Color.values.Light["border/default"] === 14 && one["Base color"].values.Value.Neutral300A === 14 && one.Color.values.Dark["border/default"] === 2 && one.Color.alias.Light["border/default"] === "Neutral300A", strip(one));
  ok("…its description and hidden mark from that copy too, the name listed twice stored once", one["Base color"].descriptions.Neutral300A === "new" && one["Base color"].hidden.join() === "Neutral300A", strip(one));
  ok("…a mode the later copy lacks keeps the earlier copy's own value, not the later one's default", one.Helper && one.Helper.values.link["border/default"] === 7, strip(one));
  ok("…and a name only the earlier import holds is still kept, from it", one.Color.values.Light["only/old"] === 5 && one.Color.values.Dark["only/old"] === 6, strip(one));
}

// 0.93.1: a remote text style whose family the file lacks is still recorded: its font reads mixed off the style and
// off getRangeFontName, and the text's first segment names it
{
  const style = { type: "TEXT", name: "Paragraph/Default", key: "p1", remote: true, fontName: Symbol("mixed"), fontSize: 14, lineHeight: { unit: "PIXELS", value: 20 }, letterSpacing: { unit: "PIXELS", value: 0 }, boundVariables: {} };
  const dot = { type: "TEXT", name: "Dot", textStyleId: "S:p1", characters: "·", getRangeFontName: () => Symbol("mixed"), getStyledTextSegments: (f, s, e) => [{ characters: "·", start: s ?? 0, end: e ?? 1, fontName: { family: "SF Pro Text", style: "Regular" } }] };
  const comp = { type: "COMPONENT", name: "Comment", parent: null, findAll: (f) => [dot].filter(f || (() => true)) };
  dot.parent = comp;
  const page = { type: "PAGE", name: "Page", children: [comp], findAll: () => [comp], findAllWithCriteria: ({ types }) => (types.includes("TEXT") ? [dot] : types.includes("COMPONENT") ? [comp] : []) };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async () => null, getVariableCollectionByIdAsync: async () => null },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async (id) => (id === "S:p1" ? style : null) };
  const t = await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }));
  const got = t.textStyles.find((x) => x.name === "Paragraph/Default");
  // covers walk: text-style
  ok("a remote text style whose family the file lacks is recorded, its family read off its text's first segment", !!got && got.remote === true && got.family === "SF Pro Text" && got.weight === "Regular" && got.size === 14);
}

// 0.98.0: an Auto line height says where it came from: a font that never loads in time is cut and says so; one that
// will not load takes a text drawn in the style, said `drawn`, never `measured`
{
  const styleOf = (id) => ({ id, type: "TEXT", name: `Body ${id}`, key: id, fontName: { family: "Inter", style: "Regular" }, fontSize: 16, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PERCENT", value: 0 }, boundVariables: {} });
  const drawn = { type: "TEXT", textStyleId: "S:d", textAutoResize: "WIDTH_AND_HEIGHT", characters: "Hg", height: 22, fontName: { family: "Inter", style: "Regular" }, lineHeight: { unit: "PIXELS", value: 22 }, fontSize: 16 };
  const run = async (loadFontAsync, id, cutNow) => {
    const page = { type: "PAGE", name: "Page", children: [], findAll: () => [], findAllWithCriteria: ({ types }) => (types.includes("TEXT") ? [drawn] : []) };
    const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K", loadFontAsync,
      variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async () => null, getVariableCollectionByIdAsync: async () => null },
      getLocalTextStylesAsync: async () => [styleOf(id)], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
    // (cutNow: the font's 4 s wait elapses at once; every other wait is real)
    const t = await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout: (f, ms) => (cutNow && ms === 4000 ? (f(), 0) : setTimeout(f, ms)), clearTimeout }));
    return t;
  };
  const cutT = await run(() => new Promise(() => {}), "S:c", true), cut = cutT.textStyles[0];
  ok("a font measure the timeout cuts falls back and says it was cut", cut.lineHeightTimedOut === true && cut.lineHeightSource !== "measured", JSON.stringify(cut));
  ok("…and the tokens count it, for the store to refuse", cutT._meta.lineHeightsTimedOut === 1);
  const offT = await run(async () => { throw new Error("no font"); }, "S:d"), off = offT.textStyles[0];
  ok("…none cut, none counted", !("lineHeightsTimedOut" in offT._meta));
  // covers walk: line-height-auto
  ok("…a font that will not load takes the text drawn in the style, said drawn, and nothing was cut", off.lineHeightSource === "drawn" && off.lineHeight === +(22 / 16).toFixed(4) && !off.lineHeightTimedOut, JSON.stringify(off));
  // 0.117.1: three measures cut and the rest are not tried, each said cut (a window out of sight fires each cut a minute
  // late: five styles of a font that hangs cost five minutes)
  {
    let waits = 0;
    const page = { type: "PAGE", name: "Page", children: [], findAll: () => [], findAllWithCriteria: () => [] };
    const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K", loadFontAsync: () => new Promise(() => {}),
      variables: { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async () => null, getVariableCollectionByIdAsync: async () => null },
      getLocalTextStylesAsync: async () => ["S:1", "S:2", "S:3", "S:4", "S:5"].map(styleOf), getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
    const five = await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout: (f, ms) => (ms === 4000 ? (waits++, f(), 0) : setTimeout(f, ms)), clearTimeout }));
    ok("…a font that hangs is waited for three times, not once a style, and every style says it was cut", waits === 3 && five.textStyles.length === 5 && five.textStyles.every((x) => x.lineHeightTimedOut === true), `${waits} waits; ${JSON.stringify(five.textStyles.map((x) => x.lineHeightTimedOut))}`);
    // (the next run in the same window waits again: freshLookups clears the count)
    waits = 0;
    const ctx = vm.createContext({ figma: ff, console, setTimeout: (f, ms) => (ms === 4000 ? (waits++, f(), 0) : setTimeout(f, ms)), clearTimeout });
    await vm.runInContext(src + "\n;collectTokens()", ctx); waits = 0;
    await vm.runInContext("collectTokens()", ctx);
    ok("…and the next run in the same window waits for it again", waits === 3, `${waits} waits`);
  }
}

// 0.89.4: a variable lookup Figma never answers is given up, and after three the rest are not asked
{
  let asked = 0; const posted = [];
  const fw = { ...figma, root: { name: "Lib", children: [], getPluginData: () => "", setPluginData() {} },
    showUI() {}, ui: { postMessage: (m) => posted.push(m), onmessage: null }, clientStorage: { getAsync: async () => "", setAsync: async () => {} },
    getNodeByIdAsync: async () => null, variables: { getVariableByIdAsync: () => { asked++; return new Promise(() => {}); }, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [] } };
  // the wait for one id elapses at once; a list's (LIST_WAIT) never does, as a list Figma answers
  const now = (f, ms) => { if (ms !== 30000) f(); return 0; };
  const vctx = vm.createContext({ figma: fw, console, __html__: "", fetch: () => new Promise(() => {}), setTimeout: now, clearTimeout() {} });
  const v = vm.runInContext(src + "\n;variable", vctx);
  const got = [];
  for (const id of ["a", "b", "c", "d", "e"]) got.push(await v(id));
  ok("a variable Figma never returns reads as none, and the run goes on", got.every((x) => x === null));
  ok("…and after three unanswered the rest are not asked", asked === 3);
  ok("…and the count the tokens record is every lookup left unread, the ones never asked too", vm.runInContext("unanswered", vctx) === 5);
  ok("…each listed, the two never asked marked so", JSON.stringify(vm.runInContext("unread", vctx).map((x) => [x.id, !!x.notAsked])) === '[["a",false],["b",false],["c",false],["d",true],["e",true]]', JSON.stringify(vm.runInContext("unread", vctx)));
  await v("a");
  ok("…each counted once and not asked again in the run", vm.runInContext("unanswered", vctx) === 5 && asked === 3);
  vm.runInContext("freshLookups()", vctx); await v("a");
  ok("…and a new run gives each its three tries again, asking what the last gave up on", asked === 4 && vm.runInContext("unanswered", vctx) === 1);
  // 0.98.0: an import Figma never answers is a lookup given up on too, counted with them (the store refuses that snapshot)
  vm.runInContext("freshLookups()", vctx);
  fw.importComponentByKeyAsync = () => new Promise(() => {});
  const named = await vm.runInContext("preferredName", vctx)({ type: "COMPONENT", key: "far" });
  ok("a component import Figma never answers names nothing and is counted unanswered, never stored as a plain null", named === null && vm.runInContext("unanswered", vctx) === 1);
  ok("…a strike on the imports' own count, none on the lookups'", vm.runInContext("importsTimedOut", vctx) === 1 && vm.runInContext("timedOut", vctx) === 0);
  delete fw.importComponentByKeyAsync;
  // 0.118.1: a layer asked by its id that Figma never answers (its connection lost) is given up on and counted, never
  // waited for for good: a part hung twenty minutes on one inside a boolean's walk
  {
    vm.runInContext("freshLookups()", vctx);
    const was = fw.getNodeByIdAsync; fw.getNodeByIdAsync = () => new Promise(() => {});
    const { name, ref } = await vm.runInContext("swapOf", vctx)("I1:2;3:4");
    ok("a layer Figma never answers is given up on and counted unanswered, said a layer", vm.runInContext("unanswered", vctx) === 1 && vm.runInContext("unread", vctx)[0].kind === "layer" && name === "I1:2;3:4" && ref === null, JSON.stringify(vm.runInContext("unread", vctx)));
    fw.getNodeByIdAsync = was;
    // …and a style asked by its id, the same way (review: a main component, a style, the scope's sets, each bounded)
    vm.runInContext("freshLookups()", vctx);
    const wasS = fw.getStyleByIdAsync; fw.getStyleByIdAsync = () => new Promise(() => {});
    await vm.runInContext("styleName", vctx)("S:hung");
    ok("…and a style Figma never answers is given up on and counted, said a style", vm.runInContext("unread", vctx).some((x) => x.kind === "style" && x.id === "S:hung"), JSON.stringify(vm.runInContext("unread", vctx)));
    fw.getStyleByIdAsync = wasS;
  }
  // 0.118.0: imports strike on their own count: three hung imports (a key no one here may see, which Figma's app leaves
  // unanswered) stopped every variable lookup after them; lookups that hung stop no import
  {
    vm.runInContext("freshLookups(); importsTimedOut = 3", vctx);
    const was = fw.variables.getVariableByIdAsync;
    let looked = 0; fw.variables.getVariableByIdAsync = async (id) => { looked++; return { id, name: "v", remote: false, variableCollectionId: "c" }; };
    await vm.runInContext("variable", vctx)("after-imports");
    // (this context's timers fire at once, so a lookup asked is cut: what counts is that it was asked, not skipped)
    ok("three hung imports leave the variable lookups after them asked", looked === 1 && !vm.runInContext("unread", vctx).some((x) => x.notAsked), `${looked} asked, ${vm.runInContext("JSON.stringify(unread)", vctx)}`);
    fw.variables.getVariableByIdAsync = was;
    vm.runInContext("freshLookups(); timedOut = 3", vctx);
    let imported = 0; fw.importComponentByKeyAsync = async () => { imported++; return { type: "COMPONENT", name: "Card", parent: { type: "PAGE" } }; };
    await vm.runInContext("preferredName", vctx)({ type: "COMPONENT", key: "after-lookups" });
    ok("…and three hung lookups leave the imports after them asked", imported === 1 && !vm.runInContext("unread", vctx).some((x) => x.notAsked), JSON.stringify(vm.runInContext("unread", vctx)));
    delete fw.importComponentByKeyAsync;
  }
  {
    // a collection, a scoped run's collection and a component met after the third strike are marked never asked too
    vm.runInContext("freshLookups(); timedOut = 3; importsTimedOut = 3", vctx);
    fw.variables.getVariableCollectionByIdAsync = () => new Promise(() => {}); fw.importComponentByKeyAsync = () => new Promise(() => {});
    await vm.runInContext("collectionOf", vctx)("c:x");
    await vm.runInContext("preferredName", vctx)({ type: "COMPONENT", key: "far-later" });
    ok("…and the list, a collection and a component import met after the third strike are listed as never asked", JSON.stringify(vm.runInContext("unread", vctx).map((x) => [x.kind, !!x.notAsked])) === '[["list",true],["collection",true],["component",true]]', JSON.stringify(vm.runInContext("unread", vctx)));
    // (a scoped run's names collections share: another library's variable, read, whose collection is met after the third)
    vm.runInContext("freshLookups(); timedOut = 3; boundIds = new Set(['Lib/v:1']); varCache['Lib/v:1'] = { id: 'Lib/v:1', name: 'edge', remote: true, variableCollectionId: 'Lib/c:1' }", vctx);
    await vm.runInContext("namesShared()", vctx);
    ok("…and so is another library's collection a scoped run's shared names meet after it", vm.runInContext("unread", vctx).some((x) => x.id === "Lib/c:1" && x.kind === "collection" && x.notAsked), JSON.stringify(vm.runInContext("unread", vctx)));
    vm.runInContext("boundIds = null; delete varCache['Lib/v:1']", vctx);
    delete fw.variables.getVariableCollectionByIdAsync; delete fw.importComponentByKeyAsync;
    vm.runInContext("freshLookups()", vctx);
  }
  // 2026-11-30: each one given up on is named with where it was needed, so the store's refusal names them
  vm.runInContext("freshLookups(); lookingAt = 'Buttons / Button'", vctx);
  await v("far");
  ok("a lookup given up on is listed by its id, its kind and the page and set the walk was reading", JSON.stringify(vm.runInContext("unread", vctx)) === JSON.stringify([{ id: "far", kind: "variable", at: "Buttons / Button" }]));
  vm.runInContext("freshLookups()", vctx);
  ok("…and a new run starts its list afresh", vm.runInContext("unread.length", vctx) === 0 && vm.runInContext("lookingAt", vctx) === null);
  // 2026-11-30: the file's own variables and collections come from its lists, never asked by id: under load three by id
  // outlasted the wait and left every lookup after them unread
  {
    asked = 0; let colAsked = 0;
    const mineV = { id: "VariableID:1:2", name: "Schemes/Error", variableCollectionId: "VariableCollectionId:1:1" }, mineC = { id: "VariableCollectionId:1:1", name: "Theme" };
    Object.assign(fw.variables, { getLocalVariablesAsync: async () => [mineV], getLocalVariableCollectionsAsync: async () => [mineC], getVariableCollectionByIdAsync: () => { colAsked++; return new Promise(() => {}); } });
    vm.runInContext("freshLookups()", vctx);
    const [a, b] = await Promise.all([v("VariableID:1:2"), v("VariableID:1:2")]);
    const c = await vm.runInContext("collectionOf", vctx)("VariableCollectionId:1:1");
    ok("a variable and a collection of the file's own are read from its lists, never asked by id nor waited for", a === mineV && b === mineV && c === mineC && asked === 0 && colAsked === 0 && vm.runInContext("unanswered", vctx) === 0);
    await v("VariableID:lib/9:9");
    ok("…while another library's is still asked by id, waited for and counted", asked === 1 && vm.runInContext("unanswered", vctx) === 1);
    // a list that fails: each id is asked by id instead, waited for and counted, while a reader of the whole list is told
    asked = 0;
    Object.assign(fw.variables, { getLocalVariablesAsync: async () => { throw new Error("the document is closing"); } });
    vm.runInContext("freshLookups()", vctx);
    const failed = await v("VariableID:1:7");
    ok("a list that fails leaves each id asked by id, waited for and counted", failed === null && asked === 1 && vm.runInContext("unanswered", vctx) === 1, JSON.stringify({ failed, asked, u: vm.runInContext("unread", vctx) }));
    ok("…while a reader of the whole list is told", await vm.runInContext("ownVariables()", vctx).then(() => false, (e) => /closing/.test(e.message)));
    Object.assign(fw.variables, { getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [] });
    delete fw.variables.getVariableCollectionByIdAsync;
    vm.runInContext("freshLookups()", vctx);
  }
  // a list Figma never answers is given its own, longer wait, then given up on and counted, and each id asked by id: the
  // run never hangs on it
  {
    const waits = []; let byId = 0;
    const mine = { id: "VariableID:1:2", name: "Schemes/Error" };
    const fl = { ...fw, variables: { getLocalVariablesAsync: () => new Promise(() => {}), getLocalVariableCollectionsAsync: async () => [], getVariableByIdAsync: async (id) => { byId++; return id === mine.id ? mine : null; } } };
    const lc = vm.createContext({ figma: fl, console, __html__: "", fetch: () => new Promise(() => {}), setTimeout: (f, ms) => { waits.push(ms); if (ms === 30000) f(); return 0; }, clearTimeout() {} });
    const lv = vm.runInContext(src + "\n;variable", lc);
    const got = await Promise.race([lv("VariableID:1:2"), new Promise((r) => setTimeout(() => r("hung"), 2000))]);
    ok("a list Figma never answers is waited for longer than an id, then counted as given up on, and the id asked by id", got === mine && byId === 1 && waits.includes(30000) && waits.includes(5000) && JSON.stringify(vm.runInContext("unread", lc)) === JSON.stringify([{ id: "local variables", kind: "list" }]), JSON.stringify({ got, byId, waits }));
    await lv("VariableID:1:3");
    ok("…and asked once a run, not again for each id", waits.filter((w) => w === 30000).length === 1);
    vm.runInContext("freshLookups(); timedOut = 3", lc);
    await lv("VariableID:1:9");
    ok("…and a list met after the third strike is never asked, and its entry says so", waits.filter((w) => w === 30000).length === 1 && JSON.stringify(vm.runInContext("unread", lc)[0]) === JSON.stringify({ id: "local variables", kind: "list", notAsked: true }), JSON.stringify(vm.runInContext("unread", lc)));
  }
  // 0.132.0: a screen built on a template holds the library's components deeper than a library's do (a job card's tags
  // at 12, never read): a screens run reads 32 levels, a library run 12
  ok("a screens run reads 32 levels deep, a library run 12", (() => { const at = (f) => src.slice(src.indexOf(f), src.indexOf(f) + 400); return /depthCap = 32;/.test(at("async function collectScreens")) && /depthCap = 12;/.test(at("async function collectLibrary")) && (src.match(/depth < depthCap/g) || []).length === 3 && !/depth < 12/.test(src); })());
  ok("…a library run and a screens run each start so",["async function collectTokens", "async function collectScreens"].every((f) => src.slice(src.indexOf(f), src.indexOf(f) + 300).includes("freshLookups();")));
  ok("…and a wait past a second says so, a step with no count (a bar that runs)", posted.some((m) => m.type === "progress" && /Figma is slow/.test(m.text) && m.total === undefined));
}

// 0.94.0: a stroke painted with an angular gradient keeps its stops and placement, and a layer's own effects with no
// style keep their values: each was a bare word (GRADIENT_ANGULAR, literal) no reader could draw or compare
{
  const angular = { type: "GRADIENT_ANGULAR", visible: true, opacity: 1, blendMode: "NORMAL", gradientTransform: [[1, 0, 0], [0, 1, 0]],
    gradientStops: [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }] };
  const glow = { type: "INNER_SHADOW", visible: true, offset: { x: 0, y: 1 }, radius: 3, spread: 2, color: { r: 0, g: 0, b: 0, a: 0.25 }, blendMode: "NORMAL", boundVariables: {} };
  const hidden = { ...glow, type: "DROP_SHADOW", visible: false };
  const blur = { type: "LAYER_BLUR", visible: true, radius: 4, blurType: "NORMAL" };
  const rect = { name: "Rect", type: "RECTANGLE", width: 20, height: 10, x: 0, y: 0, boundVariables: {}, fills: [], strokes: [angular], strokeWeight: 2, strokeAlign: "OUTSIDE", effects: [glow, hidden, blur] };
  const w = await walk(rect, 0);
  const g = w.strokes && w.strokes[0];
  // covers walk: stroke-gradient gradient-stops
  ok("an angular gradient stroke keeps its type, stops and transform, and no linear angle", g && g.type === "GRADIENT_ANGULAR" && g.stops.length === 2 && g.stops[0].position === 0 && typeof g.stops[1].color === "string" && JSON.stringify(g.transform) === "[[1,0,0],[0,1,0]]" && !("angle" in g));
  // covers walk: inner-shadow layer-blur
  ok("a layer's own effects keep each visible one's values in order, a hidden one left out", w.effect === "literal" && JSON.stringify(w.effectLayers.map((e) => e.type)) === '["INNER_SHADOW","LAYER_BLUR"]'
    && w.effectLayers[0].x === 0 && w.effectLayers[0].y === 1 && w.effectLayers[0].blur === 3 && w.effectLayers[0].spread === 2 && typeof w.effectLayers[0].color === "string" && w.effectLayers[1].blur === 4);
  const styled = await walk({ ...rect, effectStyleId: "S:x" }, 0);
  ok("…and a layer whose effects come from a style records the style's name alone, its values the style's", !("effectLayers" in styled));
  const none = await walk({ ...rect, effects: [hidden, { ...blur, visible: false }] }, 0);
  ok("…and a layer whose effects are all hidden records no effect: it draws none", !("effect" in none) && !("effects" in none) && !("effectLayers" in none), JSON.stringify(none));
}

// 0.95.0: a boolean variable bound to a layer's visibility (VariableBindableNodeField 'visible') is recorded by name
// under bindings, as a bound number is: a layer one mode hides drew in every mode
{
  const vars = { vb: { id: "vb", name: "Show/Badge", resolvedType: "BOOLEAN" } };
  const fv = { variables: { getVariableByIdAsync: async (id) => vars[id] || null, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [] }, getStyleByIdAsync: async () => null };
  const w = vm.runInContext(src + "\n;walk", vm.createContext({ figma: fv, console, setTimeout, clearTimeout }));
  const badge = { ...box("Badge", "FRAME"), boundVariables: { visible: { type: "VARIABLE_ALIAS", id: "vb" } } };
  const got = await w(box("Row", "FRAME", [badge]), 0);
  // covers walk: var-boolean
  ok("a layer's visibility bound to a boolean variable is recorded as the variable's name under bindings", got.children[0].bindings && got.children[0].bindings.visible === "Show/Badge");
  ok("…and a layer with none bound records no visibility binding", !(got.bindings && "visible" in got.bindings));
}

// 0.96.0: a binding is recorded by its variable's name, and a name two collections hold does not say which one the
// layer binds; the token build names such a variable by its collection where the two disagree. The walk records the
// collection beside the name, only for a name another collection holds, keyed as the build keys it.
{
  const vars = { "v:a": { id: "v:a", name: "pill-edge", variableCollectionId: "c:1", valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 } } },
    "v:b": { id: "v:b", name: "Pill Edge", variableCollectionId: "c:2", valuesByMode: { m: { r: 1, g: 1, b: 1, a: 1 } } },
    "v:c": { id: "v:c", name: "Spacing/8", variableCollectionId: "c:1", valuesByMode: { m: 8 } } };
  const colls = { "c:1": { id: "c:1", name: "Shades 1", variableIds: ["v:a", "v:c"], modes: [] }, "c:2": { id: "c:2", name: "Shades 2", variableIds: ["v:b"], modes: [] } };
  const was = { ...figma.variables };
  Object.assign(figma.variables, { getVariableByIdAsync: async (id) => vars[id] || null, getLocalVariablesAsync: async () => Object.values(vars), getVariableCollectionByIdAsync: async (id) => colls[id] || null });
  freshLookups();
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const layer = { ...box("Pill", "FRAME"), itemSpacing: 8, layoutMode: "HORIZONTAL", paddingTop: 0, paddingRight: 0, paddingBottom: 0, paddingLeft: 0, primaryAxisAlignItems: "MIN", counterAxisAlignItems: "MIN",
    boundVariables: { itemSpacing: alias("v:c") }, strokes: [{ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias("v:b") } }], strokeWeight: 1 };
  const w = await walk(layer, 0);
  // covers walk: var-color var-float
  ok("a binding to a name two collections hold, as the build keys it (a case or punctuation split too), records its collection beside the name; one a single collection holds records none",
    w.strokes[0] === "Pill Edge" && JSON.stringify(w.collections) === JSON.stringify({ "Pill Edge": "Shades 2" }) && w.bindings.gap === "Spacing/8");
  ok("…and a layer binding no such name carries no collections", !("collections" in await walk({ ...layer, strokes: [] }, 0)));
  // 0.100.6: a fill that paints nothing (a Transparent token, clear in every mode) records no fill, so no collection
  // either, as the layer bound to it reads the same as one with the fill removed; hidden likewise; a clear stroke is
  // recorded, so its collection is
  vars["v:t"] = { id: "v:t", name: "Transparent", variableCollectionId: "c:1", valuesByMode: { m: { r: 1, g: 1, b: 1, a: 0 } } };
  vars["v:u"] = { id: "v:u", name: "transparent", variableCollectionId: "c:2", valuesByMode: { m: { r: 1, g: 1, b: 1, a: 0 } } };
  freshLookups();
  const clearFill = { type: "SOLID", visible: true, opacity: 1, color: { r: 1, g: 1, b: 1 }, boundVariables: { color: alias("v:t") } };
  const filled = { ...layer, strokes: [], fills: [clearFill], boundVariables: { ...layer.boundVariables, fills: [alias("v:t")] } };
  const hid = { ...layer, strokes: [], fills: [{ ...layer.strokes[0], visible: false }], boundVariables: { ...layer.boundVariables, fills: [alias("v:b")] } };
  const clearStroke = { ...layer, strokes: [{ ...clearFill, boundVariables: { color: alias("v:u") } }], boundVariables: { ...layer.boundVariables, strokes: [alias("v:u")] } };
  const [f, h, s] = [await walk(filled, 0), await walk(hid, 0), await walk(clearStroke, 0)];
  ok("a fill that paints nothing, or a hidden one, records neither the fill nor its binding's collection; a clear stroke records both",
    !("fills" in f) && !("collections" in f) && !("fills" in h) && !("collections" in h) && s.strokes[0] === "transparent" && JSON.stringify(s.collections) === JSON.stringify({ transparent: "Shades 2" }), JSON.stringify([f.collections, h.collections, s.collections]));
  // …and likewise an effect: a hidden one, or one under an effect style (whose layers are not recorded), names no
  // collection; a visible one recorded by its values does. A text's range fills are its fills: a clear one names none
  const shadow = (visible) => ({ type: "DROP_SHADOW", visible, color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 1 }, radius: 2, spread: 0, blendMode: "NORMAL", boundVariables: { color: alias("v:b") } });
  const fx = (visible, style) => ({ ...layer, strokes: [], effects: [shadow(visible)], ...(style && { effectStyleId: "S:1" }), boundVariables: { ...layer.boundVariables, effects: [alias("v:b")] } });
  const wasStyle = figma.getStyleByIdAsync;
  figma.getStyleByIdAsync = async (id) => (id === "S:1" ? { id, name: "Elevation/1", type: "EFFECT" } : wasStyle ? wasStyle(id) : null);
  const [hiddenFx, styledFx, shownFx] = [await walk(fx(false), 0), await walk(fx(true, true), 0), await walk(fx(true), 0)];
  figma.getStyleByIdAsync = wasStyle;
  const ranged = { ...layer, strokes: [], fills: [clearFill], boundVariables: { ...layer.boundVariables, textRangeFills: [alias("v:t")] } };
  const r = await walk(ranged, 0);
  ok("…an effect hidden or under a style names no collection, a visible one recorded by its values does; a clear text range fill names none",
    !("collections" in hiddenFx) && !("collections" in styledFx) && JSON.stringify(shownFx.collections) === JSON.stringify({ "Pill Edge": "Shades 2" }) && !("collections" in r),
    JSON.stringify([hiddenFx.collections, styledFx.collections, shownFx.collections, r.collections]));
  // …a blur's bound radius is recorded (`bound.blur`), as a shadow's fields are, so the collection it names is
  const blurFx = await walk({ ...layer, strokes: [], effects: [{ type: "LAYER_BLUR", visible: true, radius: 4, boundVariables: { radius: alias("v:b") } }], boundVariables: { ...layer.boundVariables, effects: [alias("v:b")] } }, 0);
  // covers walk: bound-effect
  ok("…a visible blur with no style whose radius is bound records the binding with its collection, and names that collection",
    JSON.stringify(blurFx.effectLayers) === JSON.stringify([{ type: "LAYER_BLUR", blur: 4, bound: { blur: { collection: "Shades 2", name: "Pill Edge" } } }]) && JSON.stringify(blurFx.collections) === JSON.stringify({ "Pill Edge": "Shades 2" }),
    JSON.stringify([blurFx.effectLayers, blurFx.collections]));
  // …a bound spread whose stored value a colour re-bind zeroed records its variable's value, for the layer's own mode;
  // a stored value that is not 0 is already the drawn one, and a variable that does not resolve leaves the stored 0
  const ring = (spread, sv) => ({ ...layer, strokes: [], effects: [{ ...shadow(true), spread, boundVariables: { color: alias("v:b"), spread: alias(sv) } }], boundVariables: { ...layer.boundVariables, effects: [alias("v:b")] } });
  vars["v:s"] = { id: "v:s", name: "Ring", variableCollectionId: "c:2", valuesByMode: { m: 3 }, resolveForConsumer: () => ({ value: 3 }) };
  vars["v:x"] = { id: "v:x", name: "Ring broken", variableCollectionId: "c:2", valuesByMode: { m: 3 }, resolveForConsumer: () => { throw new Error("gone"); } };
  const [zeroed, kept, broken] = [await walk(ring(0, "v:s"), 0), await walk(ring(2, "v:s"), 0), await walk(ring(0, "v:x"), 0)];
  delete vars["v:s"]; delete vars["v:x"];
  // covers walk: bound-effect
  ok("…a bound spread zeroed by a colour re-bind records its variable's value for the layer; a non-zero one and an unresolved one keep theirs",
    zeroed.effectLayers[0].spread === 3 && zeroed.effects[0] === "DROP_SHADOW:spread" && zeroed.effectLayers[0].bound.spread.name === "Ring" && kept.effectLayers[0].spread === 2 && broken.effectLayers[0].spread === 0 && broken.effects[0] === "DROP_SHADOW:spread",
    JSON.stringify([zeroed.effectLayers, kept.effectLayers, broken.effectLayers]));
  const lostFx = await walk({ ...layer, strokes: [], fills: [], effects: [{ ...shadow(true), boundVariables: { color: alias("v:gone"), radius: alias("v:b") } }, { type: "LAYER_BLUR", visible: true, radius: 4, boundVariables: { radius: alias("v:gone") } }] }, 0);
  // covers walk: bound-effect
  ok("…a binding whose variable Figma does not answer is named by its id, as a paint's is, the ones it answers beside it", JSON.stringify(lostFx.effectLayers.map((e) => e.bound)) === JSON.stringify([{ color: { collection: null, name: "v:gone" }, blur: { collection: "Shades 2", name: "Pill Edge" } }, { blur: { collection: null, name: "v:gone" } }]), JSON.stringify(lostFx.effectLayers));
  // …a text's own size, line height or spacing bound with no text style records no binding, so names no collection
  const typed = await walk({ ...layer, strokes: [], boundVariables: { ...layer.boundVariables, fontSize: [alias("v:b")], lineHeight: [alias("v:b")], letterSpacing: [alias("v:b")] } }, 0);
  ok("…a bound field numberBindings does not record (a text's size, line height, spacing) names no collection", !("collections" in typed), JSON.stringify(typed.collections));
  // …and a text's fills Figma gives as mixed are its range fills: a bound one names its collection
  figma.mixed = Symbol("mixed");
  const mixedText = await walk({ ...layer, strokes: [], fills: figma.mixed, boundVariables: { ...layer.boundVariables, textRangeFills: [alias("v:b")] } }, 0);
  delete figma.mixed;
  ok("…a text whose fills are mixed names the collection of its bound range fills", JSON.stringify(mixedText.collections) === JSON.stringify({ "Pill Edge": "Shades 2" }), JSON.stringify(mixedText.collections));
  Object.assign(figma.variables, was);
  freshLookups();
}
{ // the names keyed as the build keys them, and shared across every collection the tokens read, another library's too
  const DTCG = createRequire(import.meta.url)("../../../tools/tokens/dtcg.js");
  // (the names the shared slug is held to, every script among them: tools/shared/fixtures/slug-corpus.mjs)
  const { all } = await import("../../../tools/shared/fixtures/slug-corpus.mjs");
  const names = ["Pill Edge", "pill-edge", "Colour/textStrong", "Spacing/-1", "a - b/c", "🌮 Weight/Bold", "⛔️ Old/1️⃣", "x.y/Z_2", "Größe/Klein", ...all];
  // (a punctuation-only name is said by the build as it slugs empty: quiet here)
  const loud = console.warn; console.warn = () => {};
  const same = names.every((x) => nameKey(x) === DTCG.pathFor("", x).slice(1).join("."));
  console.warn = loud;
  ok("a name's key is the build's (dtcg.js pathFor, less the collection)", same);
  const shared = sharedOf({ Theme: { values: { Light: { "pill-edge": "#000" }, Dark: { "pill-edge": "#fff", Only: 1 } } }, Lib: { remote: true, values: { Value: { "Pill Edge": "#f00", Other: 2 } } } });
  ok("…and a name two collections the tokens hold share, a remote one's too, is shared; one only one holds is not", JSON.stringify([...shared]) === JSON.stringify(["pill-edge"]));
}

// a scoped headless run (another plugin's, SCOPE set) records a binding's collection as a whole run does: the names
// shared are those every collection the tokens hold shares, another library's too, never the file's own alone
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const vars = { "v:l": { id: "v:l", key: "kl", name: "pill-edge", variableCollectionId: "c:l", remote: false, scopes: [], valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 } } },
    "Lib/v:r": { id: "Lib/v:r", key: "kr", name: "Pill Edge", variableCollectionId: "c:r", remote: true, scopes: [], valuesByMode: { mr: { r: 1, g: 0, b: 0, a: 1 } } } };
  const colls = { "c:l": { id: "c:l", name: "Shades", modes: [{ modeId: "m", name: "Value" }], defaultModeId: "m", variableIds: ["v:l"] },
    "c:r": { id: "c:r", name: "Lib", remote: true, modes: [{ modeId: "mr", name: "Value" }], defaultModeId: "mr", variableIds: ["Lib/v:r"] } };
  const run = async (head, strict = false) => {
    const button = { ...box("Button", "COMPONENT"), id: "1:1", parent: null, fills: [], effects: [], strokeWeight: 1,
      strokes: [{ type: "SOLID", visible: true, opacity: 1, color: { r: 1, g: 0, b: 0 }, boundVariables: { color: alias("Lib/v:r") } }],
      componentPropertyDefinitions: {}, findAll: () => [], findAllWithCriteria: () => [] };
    const page = { type: "PAGE", id: "0:1", name: "❖ Button", children: [button], loadAsync: async () => {}, findAll: (f) => [button].filter(f), findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [button] : []) };
    button.parent = page;
    const root = { name: "Lib file", children: [page], getPluginData: () => "", findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [button] : []) };
    const ff = { root, fileKey: "K", currentPage: page, loadAllPagesAsync: async () => {}, skipInvisibleInstanceChildren: false, getNodeByIdAsync: async (id) => (id === button.id ? button : null),
      variables: { getLocalVariablesAsync: async () => [vars["v:l"]], getLocalVariableCollectionsAsync: async () => [colls["c:l"]], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => colls[id] || null },
      getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
    // (strict: a scoped run reads no style, so none is served)
    if (strict) for (const k of ['getLocalTextStylesAsync', 'getLocalPaintStylesAsync', 'getLocalEffectStylesAsync']) ff[k] = async () => { throw new Error(`a scoped run read styles (${k})`); };
    return vm.runInContext("(async () => { const __html__ = undefined; " + head + "\n" + src + "\nreturn __headless(); })()", vm.createContext({ figma: ff, __html__: "<ui/>", console, setTimeout, clearTimeout }));
  };
  const recorded = (r) => JSON.stringify(r.components).match(/"collections":\{[^}]*\}/g);
  const scoped = await run('const SCOPE = ["1:1"];', true);
  ok("a scoped headless run records the collection of a name another library's collection shares with the file's, reading names alone (no style)", JSON.stringify(recorded(scoped)) === JSON.stringify(['"collections":{"Pill Edge":"Lib"}']), JSON.stringify(scoped.components));
  const whole = await run('const FULL = true;');
  ok("…the same as a whole run records", JSON.stringify(recorded(whole)) === JSON.stringify(recorded(scoped)), JSON.stringify(whole.components));
  // handed the names the stored tokens share (names.mjs sharedOf, the plugin's own sharedOf in the build's keys)
  const { sharedOf: storedShared } = await import("../../../tools/tokens/names.mjs");
  const shared = storedShared(whole.tokens.collections);
  const handed = await run(`const SCOPE = ["1:1"]; const SHARED = ${JSON.stringify(shared)};`, true);
  ok("…and the same handed SHARED from the stored snapshot's collections, which the plugin's sharedOf agrees with", JSON.stringify(shared) === '["pill-edge"]' && JSON.stringify([...sharedOf(whole.tokens.collections)]) === JSON.stringify(shared) && JSON.stringify(recorded(handed)) === JSON.stringify(recorded(scoped)), JSON.stringify(handed.components));
}
{ // the walk's own fallback (no tokens read, no SHARED) counts collections by name, as sharedOf joins them
  const vars = { "v:fa": { id: "v:fa", name: "pill-edge", variableCollectionId: "c:f1" }, "v:fb": { id: "v:fb", name: "pill-edge", variableCollectionId: "c:f2" } };
  const colls = { "c:f1": { id: "c:f1", name: "Shades", modes: [] }, "c:f2": { id: "c:f2", name: "Shades", modes: [] } };
  const was = { ...figma.variables };
  Object.assign(figma.variables, { getVariableByIdAsync: async (id) => vars[id] || null, getLocalVariablesAsync: async () => Object.values(vars), getVariableCollectionByIdAsync: async (id) => colls[id] || null });
  freshLookups();
  const layer = { ...box("Pill", "FRAME"), strokes: [{ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v:fb" } } }], strokeWeight: 1 };
  const w = await walk(layer, 0);
  ok("the walk's fallback counts two collections of one name as one, as sharedOf does: no collection recorded", !("collections" in w), JSON.stringify(w));
  Object.assign(figma.variables, was);
  freshLookups();
}

// a collection lookup Figma never answers is given up, as a variable's is, and counted: the walk never hangs on it
{
  const fast = (f) => setTimeout(f, 0);
  const vars = { "v:h": { id: "v:h", name: "pill-edge", variableCollectionId: "c:hang" } };
  const fh = { variables: { getVariableByIdAsync: async (id) => vars[id] || null, getLocalVariablesAsync: async () => [], getLocalVariableCollectionsAsync: async () => [], getVariableCollectionByIdAsync: () => new Promise(() => {}) }, getStyleByIdAsync: async () => null };
  const c = vm.createContext({ figma: fh, console, setTimeout: fast, clearTimeout });
  const { walk: w, freshLookups: fresh } = vm.runInContext(src + "\n;({ walk, freshLookups })", c);
  fresh(); vm.runInContext('sharedNames = new Set(["pill-edge"])', c);
  const layer = { ...box("Pill", "FRAME"), strokes: [{ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v:h" } } }], strokeWeight: 1 };
  const got = await Promise.race([w(layer, 0), new Promise((r) => setTimeout(() => r("hung"), 2000))]);
  ok("a collection lookup Figma never answers is given up and counted, the layer recorded without it", got !== "hung" && !("collections" in got) && vm.runInContext("unanswered", c) === 1 && vm.runInContext('missed.has("c:hang")', c), JSON.stringify(got));
}

// 2026-11-29: a flipped copy off the variant's size, or with sizing modes the
// variant does not have, could not re-hug what the boolean left. The stand-in
// models one reading of figma-fact:resize-pins-fixed-sizing, which is
// unchecked: it pins only on an actual size change, and setting an axis back
// to AUTO takes the content's size on it; a flip then hides content.
// sizedLike sets the modes back either way, so the plugin rests on neither.
{
  const standIn = (layoutMode, w, h, content) => ({ layoutMode, width: w, height: h, content: { ...content }, modes: { primary: "FIXED", counter: "AUTO" }, resized: 0,
    get main() { return this.layoutMode === "HORIZONTAL" ? "width" : "height"; }, get cross() { return this.layoutMode === "HORIZONTAL" ? "height" : "width"; },
    hug(axis) { this[axis] = this.content[axis]; },
    get primaryAxisSizingMode() { return this.modes.primary; }, set primaryAxisSizingMode(m) { this.modes.primary = m; if (m === "AUTO") this.hug(this.main); },
    get counterAxisSizingMode() { return this.modes.counter; }, set counterAxisSizingMode(m) { this.modes.counter = m; if (m === "AUTO") this.hug(this.cross); },
    resize(a, b) { this.resized++; if (a === this.width && b === this.height) return; this.width = a; this.height = b; this.modes.primary = "FIXED"; this.modes.counter = "FIXED"; },
    flip(axis, less) { this.content[axis] -= less; for (const [m, ax] of [["primary", this.main], ["counter", this.cross]]) if (this.modes[m] === "AUTO") this.hug(ax); } });
  // a row 96 wide by its own width (fixed), 40 high by its content (hugging), its instance widened to 300 by a fill-width parent
  const row = { width: 96, height: 40, layoutMode: "HORIZONTAL", primaryAxisSizingMode: "FIXED", counterAxisSizingMode: "AUTO" };
  const wide = standIn("HORIZONTAL", 300, 40, { width: 96, height: 40 }); sizedLike(wide, row); wide.flip("height", 16);
  ok("a widened row is resized to its component's width, and still hugs its height after a flip hides content", wide.width === 96 && wide.height === 24 && wide.counterAxisSizingMode === "AUTO", JSON.stringify(wide));
  // a column 360 wide by its own width (fixed, its counter axis), 104 high by its content (hugging, its primary), widened to 1440
  const col = { width: 360, height: 104, layoutMode: "VERTICAL", primaryAxisSizingMode: "AUTO", counterAxisSizingMode: "FIXED" };
  const tall = standIn("VERTICAL", 1440, 104, { width: 360, height: 104 }); tall.modes = { primary: "AUTO", counter: "FIXED" }; sizedLike(tall, col); tall.flip("height", -20);
  ok("a widened column is resized to its component's width, and re-hugs 20 taller after a flip shows content", tall.width === 360 && tall.height === 124 && tall.primaryAxisSizingMode === "AUTO", JSON.stringify(tall));
  // without sizedLike, the same resize pins the column at 104 whatever the flip shows
  const pinned = standIn("VERTICAL", 1440, 104, { width: 360, height: 104 }); pinned.modes = { primary: "AUTO", counter: "FIXED" }; pinned.resize(360, 104); pinned.flip("height", -20);
  ok("…where a plain resize would have pinned it at 104", pinned.height === 104);
  // at its component's size already: not resized, hugging as it was
  const same = standIn("VERTICAL", 360, 104, { width: 360, height: 104 }); same.modes = { primary: "AUTO", counter: "FIXED" }; sizedLike(same, col); same.flip("height", -20);
  ok("an instance already at its component's size is not resized, and re-hugs after a flip", same.resized === 0 && same.height === 124);
  // at its component's size but somehow fixed on the axis the component hugs: not resized, its sizing set back, so it
  // re-hugs after a flip whatever resize() would have done
  const stuck = standIn("VERTICAL", 360, 104, { width: 360, height: 104 }); stuck.modes = { primary: "FIXED", counter: "FIXED" }; sizedLike(stuck, col); stuck.flip("height", -20);
  ok("a same-size instance fixed where its component hugs is not resized, its sizing set to the component's", stuck.resized === 0 && stuck.primaryAxisSizingMode === "AUTO" && stuck.height === 124, JSON.stringify(stuck));
  const plain = standIn("NONE", 300, 40, { width: 96, height: 40 }); sizedLike(plain, { width: 96, height: 40, layoutMode: "NONE" });
  ok("one with no auto layout is resized to its component's size", plain.width === 96 && plain.height === 40);
}
{ // the file's settings, as the router sends them (projects.cjs fileSettings); unsent, a name read is a guess, said
  const S = vm.runInContext(src + "\n;({ isIconPage, isGraphicPage, darkModeOf, sectionRole, guessed, SECTIONS, set: (x) => { fileSettings = x; } })", vm.createContext({ figma, console, setTimeout, clearTimeout }));
  const house = JSON.parse(readFileSync(fileURLToPath(new URL("../../../standards/audit-settings.json", import.meta.url)), "utf8"))["audit-defaults"].pages;
  ok("unsent, a screens file's sections follow the plugin's own rule, a divider any page of dashes and spaces as before", S.SECTIONS.dividerPage === "^[-\\s]+$" && S.SECTIONS.screenSectionMember === house.screenSectionMember
    && S.sectionRole("---") === "divider" && S.sectionRole("- -") === "divider" && S.sectionRole("-- Main screens") === "member" && S.sectionRole("Onboarding") === "header");
  const page = (name) => ({ name });
  const theme = { name: "Colour", modes: [{ name: "Light", modeId: "1" }, { name: "Dark", modeId: "2" }, { name: "Dark contrast", modeId: "3" }] };
  ok("unsent, an Icons page and a mode named Dark are taken by name, each said as a guess", S.isIconPage(page("❖ Icons")) && !S.isGraphicPage(page("Icons")) && S.darkModeOf(theme).modeId === "2"
    && [...S.guessed].some((x) => /iconPages: ❖ Icons taken by its name/.test(x)) && [...S.guessed].some((x) => /darkModes: Colour's Dark taken by its name/.test(x)));
  S.guessed.clear();
  ok("a collection with no mode named Dark gives no dark previews, said with the setting to add", S.darkModeOf({ name: "M", modes: [{ name: "Light", modeId: "1" }, { name: "Dark contrast", modeId: "3" }] }) === null && [...S.guessed].some((x) => /no mode named Dark.*colorScheme\.dark/.test(x)));
  S.set({ iconPages: "^Glyphs$", darkModes: { Colour: "Dark contrast" }, dividerPage: "^=+$", screenSectionMember: "^>" });
  S.guessed.clear();
  ok("sent, the project's own are used and nothing is guessed", S.isIconPage(page("Glyphs")) && !S.isIconPage(page("Icons")) && S.darkModeOf(theme).modeId === "3"
    && S.sectionRole("===") === "divider" && S.sectionRole("> Main") === "member" && S.sectionRole("---") === "header" && S.guessed.size === 0);
  S.set({ darkModes: { Colour: "Midnight" } });
  ok("a dark mode the settings name that the collection lacks gives no dark previews, said", S.darkModeOf(theme) === null && [...S.guessed].some((x) => /Colour has no mode Midnight/.test(x)));
}
{ // whether strokes take room is the auto layout's setting, recorded on every frame laid out with it on, stroked or not:
  // a frame with no stroke of its own lays its stroked children out by it (a divider's line 1 down in a frame 1 high)
  const al = (on, extra = {}) => walk({ ...box("Rule", "FRAME"), layoutMode: "VERTICAL", strokesIncludedInLayout: on, ...extra }, 1);
  // covers walk: strokes-in-layout
  ok("an auto layout frame with no stroke records strokes in its layout where it includes them, and not where it does not",
    (await al(true)).strokesInLayout === true && !("strokesInLayout" in (await al(false))));
  ok("…a frame no auto layout lays out records none, and a stroked one records its setting either way",
    !("strokesInLayout" in (await walk({ ...box("Free", "FRAME"), strokesIncludedInLayout: true }, 1)))
    && (await al(false, { strokes: [{ type: "SOLID", visible: true, color: { r: 0, g: 0, b: 0 } }], strokeWeight: 1, strokeAlign: "INSIDE" })).strokesInLayout === false);
}
{ // an instance whose component exposes nested instances is walked inside whether or not something in it was overridden, so
  // each exposed one is recorded as exposed: a library's instance carrying a same-value override and a drawing's carrying
  // none read the same (a menu's items, 0.106.0); one exposing none and overriding nothing still walks nothing
  const kbd = () => ({ ...box("Shortcut", "INSTANCE"), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [], isExposedInstance: true, exposedInstances: [] });
  const item = (exposing) => { const k = kbd(); return { ...box("Item", "INSTANCE", [box("Content", "FRAME", [box("Label", "TEXT"), k])]), getMainComponentAsync: async () => null, componentProperties: {}, overrides: [], exposedInstances: exposing ? [k] : [] }; };
  const on = await walk(item(true), 1), off = await walk(item(false), 1);
  const shortcut = on.children && on.children[0] && (on.children[0].children || []).find((c) => c.name === "Shortcut");
  // covers walk: nested-instance
  ok("an instance exposing a nested instance is walked inside with no override, the exposed one recorded so", !!shortcut && shortcut.exposed === true && !("children" in shortcut), JSON.stringify(on));
  ok("…one exposing none, with no override, walks nothing, and neither records overrides it does not have", !("children" in off) && !("overrides" in on) && !("overrides" in off));
}
{ // 0.121.0: an instance whose props flip more than one boolean off its component's defaults is walked inside, overrides or
  // none: the store walks a set's booleans one flipped at a time, so no variant it keeps holds its layers (a menu's rows
  // showing their avatar and caption); one flipping a single boolean, or none, walks nothing (its flipped variant is kept)
  const defs = { "Show avatar#1:0": { type: "BOOLEAN", defaultValue: false }, "Show caption#1:1": { type: "BOOLEAN", defaultValue: false }, "Label#1:2": { type: "TEXT", defaultValue: "Label" }, "Show icon#1:3": { type: "BOOLEAN", defaultValue: true } };
  const main = { type: "COMPONENT", name: "Row", id: "9:1", parent: null, key: "k", componentPropertyDefinitions: defs };
  const row = (avatar, caption, icon = true) => ({ ...box("Row", "INSTANCE", [box("Content", "FRAME", [box("Label", "TEXT")])]), getMainComponentAsync: async () => main, overrides: [], exposedInstances: [],
    componentProperties: { "Show avatar#1:0": { type: "BOOLEAN", value: avatar }, "Show caption#1:1": { type: "BOOLEAN", value: caption }, "Label#1:2": { type: "TEXT", value: "Label" }, "Show icon#1:3": { type: "BOOLEAN", value: icon } } });
  const [two, one, none, off] = [await walk(row(true, true), 1), await walk(row(true, false), 1), await walk(row(false, false), 1), await walk(row(true, false, false), 1)];
  // covers walk: nested-instance
  ok("an instance flipping two booleans off its component's defaults is walked inside, with no override", Array.isArray(two.children) && two.children[0].name === "Content" && !("overrides" in two), JSON.stringify(two));
  ok("…one flipping a single boolean, or none, walks nothing", !("children" in one) && !("children" in none), JSON.stringify([one, none]));
  ok("…a boolean set false off a true default counts as a flip", Array.isArray(off.children), JSON.stringify(off));
}
{ // 0.124.0: an instance whose main lives in another library is walked inside, override or none: no snapshot of this
  // library holds that main, so its layers were read from nowhere (a flag's icon, a page layout's logo)
  const inst = (remote) => ({ ...box("Flag", "INSTANCE", [box("Icon", "FRAME", [box("Glyph", "VECTOR")])]), getMainComponentAsync: async () => ({ type: "COMPONENT", name: "Flag", id: "9:2", parent: null, key: "kf", remote, componentPropertyDefinitions: {} }), overrides: [], exposedInstances: [], componentProperties: {} });
  const [far, near] = [await walk(inst(true), 1), await walk(inst(false), 1)];
  // covers walk: nested-instance
  ok("an instance of another library's component is walked inside, with no override", Array.isArray(far.children) && far.children[0].name === "Icon" && !("overrides" in far), JSON.stringify(far));
  ok("…one of this library's own, no override, walks nothing (its own snapshot holds the main)", !("children" in near), JSON.stringify(near));
  ok("…and the one walked for that alone is marked foreign, so the store tells an earlier snapshot apart by it", far.foreign === true && !("foreign" in near));
  // 0.130.9: a drawing places the library's own components as remote mains (it is drawn into another file than the
  // library), so a reading of a drawing (WHOLE_AT given) opens one for being remote only where the library recorded its
  // layers: a library's chevron icon, bare in its own walk, read with its glyph in the drawing (four components, 2026-12-11)
  readAs("Flag", {});
  const drawnBare = await walk(inst(true), 1);
  readAs("Flag", { Flag: "" });
  const drawnOpen = await walk(inst(true), 1);
  readAs("", null);
  ok("…in a reading of a drawing, another file's main is opened only where the library recorded its layers", !("children" in drawnBare) && Array.isArray(drawnOpen.children), JSON.stringify([drawnBare, drawnOpen]));
  // (bounded: past the run's budget of layers walked for that alone one is left bare and said, never cut silently; and a
  // main whose remote flag Figma will not read is said too)
  const small = vm.runInContext(src.replace("const FOREIGN_BUDGET = 50000;", "const FOREIGN_BUDGET = 2;") + "\n;({ walk, said: () => unreadable })", vm.createContext({ figma, console, setTimeout, clearTimeout }));
  const a1 = await small.walk(inst(true), 1), a2 = await small.walk(inst(true), 1);
  ok("…past the budget one is left bare and said in unreadable", Array.isArray(a1.children) && !("children" in a2) && small.said().some((x) => x.name === "Flag" && /left bare/.test(x.reason)), JSON.stringify(small.said()));
  const thrown = { ...inst(true), getMainComponentAsync: async () => ({ type: "COMPONENT", name: "Odd", id: "9:3", parent: null, key: "ko", get remote() { throw new Error("not readable"); }, componentPropertyDefinitions: {} }) };
  const wr = vm.runInContext(src + "\n;({ walk, said: () => unreadable })", vm.createContext({ figma, console, setTimeout, clearTimeout }));
  const odd = await wr.walk(thrown, 1);
  ok("…a remote flag Figma refuses is said, the instance left as overrides make it", !("children" in odd) && wr.said().some((x) => x.name === "Odd" && /not readable/.test(x.reason)), JSON.stringify(wr.said()));
}
{ // 0.130.0: an instance holding a nested instance of another variant than its main's copy is walked inside, no override
  // listing it: Figma lists such a switch in no `overrides` (figma-fact:nested-variant-not-in-overrides), and the walk
  // read a multi-select dropdown's menu with its main's single-select items
  const single = { type: "COMPONENT", name: "Type=Single", id: "5:1", parent: null, key: "ks", componentPropertyDefinitions: {} };
  const multi = { type: "COMPONENT", name: "Type=Multi", id: "5:2", parent: null, key: "km", componentPropertyDefinitions: {} };
  const at = (b, id, name, type, children = []) => ({ ...box(name, type, children), id });
  const itemOf = (id, m) => ({ ...at(box, id, "Item", "INSTANCE", [at(box, id + ";1:1", "Check", "FRAME")]), getMainComponentAsync: async () => m, overrides: [], exposedInstances: [], componentProperties: {} });
  // the menu's main: a list frame holding two items of the single-select variant
  const menuMain = { ...at(box, "6:1", "Menu", "COMPONENT", [at(box, "6:2", "List", "FRAME", [itemOf("6:3", single), itemOf("6:4", single)])]), parent: null, key: "kmenu", componentPropertyDefinitions: {} };
  const menu = (second) => ({ ...at(box, "7:1", "Menu", "INSTANCE", [at(box, "I7:1;6:2", "List", "FRAME", [itemOf("I7:1;6:3", single), itemOf("I7:1;6:4", second)])]),
    getMainComponentAsync: async () => menuMain, overrides: [], exposedInstances: [], componentProperties: {} });
  const [swapped, same] = [await walk(menu(multi), 1), await walk(menu(single), 1)];
  // covers walk: nested-instance
  ok("an instance whose nested item is another variant than its main's copy is walked inside, no override listing it", Array.isArray(swapped.children) && swapped.children[0].children[1].instanceOf === "Type=Multi" && !("overrides" in swapped), JSON.stringify(swapped));
  ok("…one whose nested items are its main's own variants walks nothing", !("children" in same), JSON.stringify(same));
  // (a nested instance with no counterpart in the main, a slot's content, is not compared)
  const slotted = { ...menu(single), children: [at(box, "I7:1;6:2", "List", "FRAME", [itemOf("I7:1;6:3", single), itemOf("9:9", multi)])] };
  ok("…nor one whose other-variant item has no counterpart in the main", !("children" in await walk(slotted, 1)));
  // 0.130.1: an item its instance's own instance-swap property sets is that prop's, recorded in props: not compared
  const bound = (it) => ({ ...it, componentPropertyReferences: { mainComponent: "Item#1:9" } });
  const byProp = { ...menu(single), componentProperties: { "Item#1:9": { type: "INSTANCE_SWAP", value: "5:2" } },
    children: [at(box, "I7:1;6:2", "List", "FRAME", [itemOf("I7:1;6:3", single), bound(itemOf("I7:1;6:4", multi))])] };
  ok("…nor one whose other-variant item the instance's own swap property sets (its props say it)", !("children" in await walk(byProp, 1)), JSON.stringify(await walk(byProp, 1)));
  // (a reference to a property the instance does not have, a nested instance's own, is still compared)
  const other = { ...byProp, componentProperties: {} };
  ok("…while a swap bound to a property not the instance's own is still walked inside", Array.isArray((await walk(other, 1)).children));
  // 0.130.3 (review, probed live): the swapped instance is not compared, its own layers are, against the component the
  // property chose: a variant switched inside it is in no props and no overrides (an icon slot at its default, X1, and
  // one swapped to X2, each with its dot switched to V=B inside)
  const dotA = { type: "COMPONENT", name: "V=A", id: "5:7", parent: null, key: "kda", componentPropertyDefinitions: {} };
  const dotB = { type: "COMPONENT", name: "V=B", id: "5:8", parent: null, key: "kdb", componentPropertyDefinitions: {} };
  const dot = (id, m) => ({ ...at(box, id, "Dot", "INSTANCE"), getMainComponentAsync: async () => m, overrides: [], exposedInstances: [], componentProperties: {} });
  const X2 = { ...at(box, "4:5", "X2", "COMPONENT", [dot("4:6", dotA)]), parent: null, key: "kx2", componentPropertyDefinitions: {} };
  const X1 = { ...at(box, "4:3", "X1", "COMPONENT", [dot("4:4", dotA)]), parent: null, key: "kx1", componentPropertyDefinitions: {} };
  const xOf = (id, m, d) => ({ ...at(box, id, "Icon", "INSTANCE", [d]), getMainComponentAsync: async () => m, overrides: [], exposedInstances: [], componentProperties: {}, componentPropertyReferences: { mainComponent: "Icon#1:2" } });
  const hostMain = { ...at(box, "4:7", "Host", "COMPONENT", [xOf("4:8", X1, dot("I4:8;4:4", dotA))]), parent: null, key: "khost", componentPropertyDefinitions: {} };
  const host = (m, d) => ({ ...at(box, "4:9", "Host", "INSTANCE", [xOf("I4:9;4:8", m, d)]), getMainComponentAsync: async () => hostMain, overrides: [], exposedInstances: [], componentProperties: { "Icon#1:2": { type: "INSTANCE_SWAP", value: m.id } } });
  ok("…while inside one its swap property sets, at its default, a variant switched is found", Array.isArray((await walk(host(X1, dot("I4:9;4:8;4:4", dotB)), 1)).children));
  ok("…and inside one swapped to another component, against that component's own layers", Array.isArray((await walk(host(X2, dot("I4:9;4:8;4:6", dotB)), 1)).children));
  ok("…one whose insides are the chosen component's own walks nothing", !("children" in await walk(host(X2, dot("I4:9;4:8;4:6", dotA)), 1)) && !("children" in await walk(host(X1, dot("I4:9;4:8;4:4", dotA)), 1)));
  // 0.142.0: one whose own swap property is off its component's default is walked inside, so the swapped part's own
  // drawing, what Figma states on that node (here its clip, off where its target's root clips), is recorded on it; at its
  // default, and with nothing else changed, it walks nothing (a derive took the part's styling from the swapped-out walk)
  const X3 = { ...X2, id: "4:10", key: "kx3", clips: undefined, clipsContent: true };
  const hostSet = { ...hostMain, componentPropertyDefinitions: { "Icon#1:2": { type: "INSTANCE_SWAP", defaultValue: X1.id } } };
  const hostAt = (m, own) => ({ ...host(m, dot("I4:9;4:8;4:6", dotA)), getMainComponentAsync: async () => hostSet,
    children: [{ ...xOf("I4:9;4:8", m, dot("I4:9;4:8;4:6", dotA)), clipsContent: own }] });
  const [off, at0] = [await walk(hostAt(X3, false), 1), await walk(hostAt(X1, false), 1)];
  // covers walk: nested-instance
  ok("…one whose swap property is off its default records the swapped part's own drawing, its clip off where its target's root clips", Array.isArray(off.children) && off.children[0].name === "Icon" && !("clips" in off.children[0]) && (await walk(hostAt(X3, true), 1)).children[0].clips === true, JSON.stringify(off));
  ok("…and at its default walks nothing", !("children" in at0), JSON.stringify(at0));
  // (0.142.1, review) the default is its variant's own: a variant placing X3 where the set's default says X1, an instance
  // of it keeping X3, walks nothing (a set states one defaultValue; every instance of that variant read off it)
  const variantX3 = { ...hostSet, children: [xOf("4:8", X3, dot("I4:8;4:6", dotA))] };
  const ofVariant = await walk({ ...hostAt(X3, false), getMainComponentAsync: async () => variantX3 }, 1);
  // covers walk: nested-instance
  ok("…one at its own variant's swap, off its set's default, walks nothing", !("children" in ofVariant), JSON.stringify(ofVariant));
  // (review, 0.142.0) another library's one, opened for its swap alone, spends the run's foreign budget: past it, left
  // bare and said; never marked foreign (a reader takes a foreign layer as a container)
  const farSet = { ...hostSet, remote: true };
  const farAt = () => ({ ...hostAt(X3, false), getMainComponentAsync: async () => farSet });
  const tiny = vm.runInContext(src.replace("const FOREIGN_BUDGET = 50000;", "const FOREIGN_BUDGET = 1;") + "\n;({ walk, said: () => unreadable })", vm.createContext({ figma, console, setTimeout, clearTimeout }));
  const [s1, s2] = [await tiny.walk(farAt(), 1), await tiny.walk(farAt(), 1)];
  ok("…another library's one opened for its swap alone spends the foreign budget, left bare and said past it, never marked foreign", Array.isArray(s1.children) && !("foreign" in s1) && !("children" in s2) && tiny.said().some((x) => /left bare/.test(x.reason)), JSON.stringify([s1, s2, tiny.said()]));
}
{ // a vector whose corners differ reads its radius as mixed, and has no per-corner fields: each vertex's own radius is
  // recorded from its vector network, by its place, so a drawing rounds the same corners (an arrow's tip, 0.107.0)
  const net = { vertices: [{ x: 7.5, y: 0, cornerRadius: 2 }, { x: 15, y: 9, cornerRadius: 0 }, { x: 0, y: 9 }], segments: [], regions: [] };
  const arrow = await walk({ ...box("Carat", "VECTOR"), cornerRadius: Symbol("mixed"), vectorNetwork: net }, 1);
  const even = await walk({ ...box("Carat", "VECTOR"), cornerRadius: 3, vectorNetwork: net }, 1);
  // covers walk: radius-uniform
  ok("a vector of mixed corners records each rounded vertex's radius at its place, and still says its radius is mixed",
    JSON.stringify(arrow.vertexRadii) === "[[7.5,0,2]]" && arrow.radius === "mixed" && !("vertexRadii" in even) && even.radius === 3, JSON.stringify(arrow));
}
// 0.109.0: a style's name is asked once a run (a screen names a few styles on thousands of layers), asked again the
// next run; and each Figma call the walk waits on is tallied by kind, `[count, ms]`, for `_meta.timing`
{
  const wasStyle = figma.getStyleByIdAsync; let asked = 0;
  figma.getStyleByIdAsync = async (id) => { asked++; return { id, name: "Surface/raised" }; };
  freshLookups();
  const before = (timingNow().style || [0])[0];
  const styled = { name: "s", type: "RECTANGLE", width: 4, height: 4, x: 0, y: 0, fills: [], strokes: [], fillStyleId: "S:memo", boundVariables: {} };
  const [x, y] = [await walk(styled, 1), await walk(styled, 1)];
  const once = asked;
  freshLookups(); await walk(styled, 1);
  figma.getStyleByIdAsync = wasStyle;
  // covers walk: fill-style
  ok("a style's name is asked once a run, and again in the next; each walk still records it",
    x.fillStyle === "Surface/raised" && y.fillStyle === "Surface/raised" && once === 1 && asked === 2, JSON.stringify({ once, asked }));
  ok("…and each ask is tallied under its kind, a count and its ms", timingNow().style[0] === before + 2 && typeof timingNow().style[1] === "number");
}

// 0.114.0 (F4c): a text's decoration face, paragraph indent, wrap style and hanging settings, each read from Figma's own
// default (probed on a fresh text node, 2026-12-05: NONE with style/offset/thickness/colour/skipInk all null; once underlined
// SOLID, {unit AUTO}, {unit AUTO}, {value AUTO}, true; paragraphIndent 0; textWrapStyle AUTO; hangingPunctuation and hangingList false)
{
  const txt = (x = {}) => ({ name: "Link", type: "TEXT", width: 30, height: 16, x: 0, y: 0, characters: "Link", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 12, fontName: { family: "Inter", style: "Regular" }, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PIXELS", value: 0 }, boundVariables: {}, textDecoration: "NONE", textDecorationStyle: null, textDecorationOffset: null, textDecorationThickness: null, textDecorationColor: null, textDecorationSkipInk: null, paragraphIndent: 0, textWrapStyle: "AUTO", hangingPunctuation: false, hangingList: false, ...x });
  const und = { textDecoration: "UNDERLINE", textDecorationStyle: "SOLID", textDecorationOffset: { unit: "AUTO" }, textDecorationThickness: { unit: "AUTO" }, textDecorationColor: { value: "AUTO" }, textDecorationSkipInk: true };
  const plain = await walk(txt(), 1), dflt = await walk(txt(und), 1);
  const keys = ["textDecorationStyle", "textDecorationOffset", "textDecorationThickness", "textDecorationColor", "textDecorationSkipInk", "paragraphIndent", "textWrapStyle", "hangingPunctuation", "hangingList"];
  // covers walk: decoration-underline
  ok("a text at Figma's defaults records none of the new fields, underlined or not", keys.every((k) => !(k in plain) && !(k in dflt)) && dflt.textDecoration === "UNDERLINE", JSON.stringify(dflt));
  const set = await walk(txt({ ...und, textDecorationStyle: "WAVY", textDecorationOffset: { unit: "PIXELS", value: 3 }, textDecorationThickness: { unit: "PERCENT", value: 8 }, textDecorationColor: { value: { type: "SOLID", color: { r: 1, g: 0, b: 0 } } }, textDecorationSkipInk: false, paragraphIndent: 12.004, textWrapStyle: "BALANCE", hangingPunctuation: true, hangingList: true }), 1);
  // covers walk: decoration-style decoration-offset decoration-thickness decoration-color decoration-skip-ink
  ok("a decoration's own style, offset, thickness, colour and skipped ink are recorded", set.textDecorationStyle === "WAVY" && set.textDecorationOffset === "3px" && set.textDecorationThickness === "8%" && set.textDecorationColor === "#ff0000" && set.textDecorationSkipInk === false, JSON.stringify(set));
  // covers walk: paragraph-indent hanging-punctuation hanging-list wrap-balance
  ok("…a paragraph indent, the hanging settings and a balanced wrap too", set.paragraphIndent === 12 && set.hangingPunctuation === true && set.hangingList === true && set.textWrapStyle === "BALANCE", JSON.stringify(set));
  const faceOnly = { textDecorationStyle: "WAVY", textDecorationOffset: { unit: "PIXELS", value: 3 }, textDecorationThickness: { unit: "PIXELS", value: 2 }, textDecorationColor: { value: { type: "SOLID", color: { r: 1, g: 0, b: 0 } } }, textDecorationSkipInk: false };
  const none = await walk(txt(faceOnly), 1);
  // covers walk: decoration-style decoration-offset decoration-thickness decoration-color decoration-skip-ink
  ok("a text with no decoration records no decoration face, whatever its face fields hold", ["textDecorationStyle", "textDecorationOffset", "textDecorationThickness", "textDecorationColor", "textDecorationSkipInk"].every((k) => !(k in none)), JSON.stringify(none));
  // covers walk: wrap-pretty
  ok("…and a pretty wrap", (await walk(txt({ textWrapStyle: "PRETTY" }), 1)).textWrapStyle === "PRETTY");
  ok("…none of them left unrecorded", unrecorded(txt({ paragraphIndent: 12, textWrapStyle: "BALANCE", hangingPunctuation: true, hangingList: true }), set).length === 0);
}

// 0.138.0 (S2 F46): a text with list spacing records whether it holds a list for it to space, from its segments' list
// options (TextListOptions ORDERED | UNORDERED | NONE): the one type all hold, MIXED where they differ, none where unread
{
  const txt = (x = {}) => ({ name: "Label", type: "TEXT", width: 30, height: 16, x: 0, y: 0, characters: "Label", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 12, fontName: { family: "Inter", style: "Regular" }, lineHeight: { unit: "AUTO" }, letterSpacing: { unit: "PIXELS", value: 0 }, listSpacing: 8, ...x });
  const segs = (...types) => (f) => (f.includes("listOptions") ? types.map((type, i) => ({ start: i, end: i + 1, listOptions: type === undefined ? undefined : { type } })) : []);
  const none = await walk(txt({ getStyledTextSegments: segs("NONE") }), 1);
  // covers walk: list-spacing
  ok("a text with list spacing and no list records listType NONE beside the spacing", none.listSpacing === 8 && none.listType === "NONE", JSON.stringify(none));
  ok("…a bulleted one UNORDERED", (await walk(txt({ getStyledTextSegments: segs("UNORDERED", "UNORDERED") }), 1)).listType === "UNORDERED");
  ok("…segments of two types MIXED", (await walk(txt({ getStyledTextSegments: segs("NONE", "ORDERED") }), 1)).listType === "MIXED");
  ok("…a segment that names no type, none", !("listType" in (await walk(txt({ getStyledTextSegments: segs("NONE", undefined) }), 1))));
  ok("…and a text with no list spacing reads no list options", !("listType" in (await walk(txt({ listSpacing: 0, getStyledTextSegments: segs("NONE") }), 1))));
}
{ // code run inside Figma with no window of its own (the Bridge, the cloud) waits on no timer alone: a Figma window out
  // of sight fires chained timers once a minute (Chromium's intensive wake-up throttling), and 75 pauses of 50 ms held a
  // library's tokens read past ten minutes (2026-12-07). A timer racing an answer (a deadline) only fires late; one
  // awaited by itself stops the run. Every file whose code Figma runs is read, so no tool brings it back.
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const { execFileSync } = await import("node:child_process");
  // (read whole: the plugins, the scripts run in Figma; read for the code they send: every tool or script that builds
  // Figma code in a string, all its template literals (a fragment joined into a body need not name figma), and
  // to-figma's RUNTIME, sent as its source. What is left is Node's, whose timers no window holds; code sent in a plain
  // quoted string is not read, and none sends any)
  const ls = (...g) => execFileSync("git", ["ls-files", ...g], { cwd: root, encoding: "utf8" }).split("\n").filter((f) => f && !/(^|\/)test-|\/tests?\/|fixtures/.test(f));
  const whole = ls("plugins/*/code.js", "skills/*/scripts/*.js", "skills/*/scanner/*.js", "tools/skill-evals/*.js", "tools/tokens/*.js");
  const senders = ls("tools/*.mjs", "tools/**/*.mjs", "skills/**/*.mjs").filter((f) => /figma\./.test(readFileSync(root + f, "utf8")));
  const files = [...whole, ...senders];
  // (each template literal's text, nested ones included: a scanner, since a call's body holds templates in its ${})
  let scanning = "";
  const templates = (t) => {
    const out = [], stack = [], open = []; let i = 0, cur = null;
    const code = () => stack[stack.length - 1] !== "`";
    while (i < t.length) {
      const c = t[i], d = t[i + 1];
      if (code()) {
        if (c === "/" && d === "/") { i = t.indexOf("\n", i); if (i < 0) break; continue; }
        if (c === "/" && d === "*") { i = t.indexOf("*/", i + 2) + 2; if (i < 2) break; continue; }
        // (a regex literal, where a slash follows an operator or a bracket, skipped whole: one holding a backtick)
        if (c === "/" && /(^|[(,=:[!&|?{};]|\breturn)\s*$/.test(t.slice(Math.max(0, i - 12), i))) {
          let cls = false; i++;
          while (i < t.length && t[i] !== "\n" && (cls || t[i] !== "/")) { if (t[i] === "\\") i++; else if (t[i] === "[") cls = true; else if (t[i] === "]") cls = false; i++; }
          i++; continue;
        }
        if (c === "'" || c === '"') { i++; while (i < t.length && t[i] !== c && t[i] !== "\n") i += t[i] === "\\" ? 2 : 1; i++; continue; }
        if (c === "`") { stack.push("`"); out.push(cur = []); open.push(cur); i++; continue; }
        if (stack.length && c === "{") { stack.push("{"); i++; continue; }
        if (stack.length && c === "}") { stack.pop(); i++; continue; }
        i++; continue;
      }
      if (c === "\\") { cur.push(c, d); i += 2; continue; }
      // (a nested template closed: the one around it takes up its own text again)
      if (c === "`") { stack.pop(); open.pop(); cur = open[open.length - 1] || null; i++; continue; }
      if (c === "$" && d === "{") { stack.push("${"); i += 2; continue; }
      cur.push(c); i++;
    }
    // (every template closed and every brace: a backtick the scanner misread, in a regex literal, would swallow the rest)
    assert.ok(!stack.length, "the template scanner read a sender to its end: " + stack.join("") + " " + scanning);
    return out.map((x) => x.join("")).join("\n");
  };
  const figmaSide = (f) => { scanning = f; const t = readFileSync(root + f, "utf8"); if (whole.includes(f)) return t; const a = f.endsWith("to-figma.mjs") ? t.indexOf("\nconst RUNTIME = ") : -1; assert.ok(!f.endsWith("to-figma.mjs") || a > 0, "to-figma's RUNTIME"); return (a > 0 ? t.slice(a, t.indexOf("\n};", a)) + "\n" : "") + templates(t); };
  // (a sleep however spelled: a promise around a timer, a helper named for waiting, a frame)
  const SLEEP = /await\s+new\s+Promise\s*\(\s*(?:\(?\s*\w*\s*\)?\s*=>|function)[^;]*?setTimeout|await\s+(?:sleep|nap|delay|wait|pause)\s*\(|await\s+new\s+Promise\s*\(\s*requestAnimationFrame/;
  // (over the whole text, a sleep split over lines included; one where a window shows it, under !HEADLESS, is the window's)
  const bare = files.flatMap((f) => { const t = figmaSide(f); return [...t.matchAll(new RegExp(SLEEP.source, "g"))]
    .filter((m) => !/!HEADLESS\)\s*$/.test(t.slice(Math.max(0, m.index - 20), m.index))).map((m) => f + ":" + t.slice(0, m.index).split("\n").length); });
  ok("code Figma runs headless awaits no timer by itself (" + files.length + " files read)", files.length > 5 && !bare.length, bare.join(", "));
}
// 2026-12-08: a remote collection Figma holds in two versions under one key (an older of 2 modes, the published one of 9
// holding the older's mode ids): Figma set a drawn icon's helper mode on the older's id and painted it by the later one;
// the walk named it by the older, "selected" where the library's own reads "primary", or none for an id only the later holds.
{
  const was = figma.variables.getVariableCollectionByIdAsync;
  const old = { id: "L/13500:10", key: "L", name: "Helper", remote: true, modes: [{ modeId: "a", name: "default" }, { modeId: "b", name: "selected" }], defaultModeId: "a", variableIds: [] };
  const later = { id: "L/18658:5", key: "L", name: "Helper", remote: true, modes: [{ modeId: "a", name: "default" }, { modeId: "b", name: "primary" }, { modeId: "c", name: "danger" }], defaultModeId: "a", variableIds: [] };
  const cols = { [old.id]: old, [later.id]: later };
  figma.variables.getVariableCollectionByIdAsync = async (id) => cols[id] || null;
  const layer = (name, modes) => ({ ...row(null), name, layoutMode: "NONE", explicitVariableModes: modes });
  const frame = { ...row(null), name: "Set", children: [layer("A", { [old.id]: "b" }), layer("B", { [old.id]: "c" }), layer("C", { [later.id]: "b" })] };
  const t = await walk(frame, 0);
  laterModeVersions();
  const [a, b, c] = t.children;
  ok("a mode on an older version of a remote collection is named by the later version of its key the walk met, as Figma paints it", JSON.stringify(a.modes) === JSON.stringify({ Helper: "primary" }), JSON.stringify(a.modes));
  ok("…one only the later version holds is named, not left out", JSON.stringify(b.modes) === JSON.stringify({ Helper: "danger" }), JSON.stringify(b.modes));
  // covers walk: explicit-mode
  ok("…and one on the later version stays as it was", JSON.stringify(c.modes) === JSON.stringify({ Helper: "primary" }), JSON.stringify(c.modes));
  cols["M/1:1"] = { ...old, id: "M/1:1", key: "M" };
  const alone = await walk({ ...row(null), name: "Alone", children: [layer("D", { "M/1:1": "b" })] }, 0);
  laterModeVersions();
  ok("…while one of a key the walk met in no later version keeps its own name", JSON.stringify(alone.children[0].modes) === JSON.stringify({ Helper: "selected" }), JSON.stringify(alone.children[0].modes));
  // (one walk's own versions only: a later walk that met only the older keeps the older's name, whatever ran before)
  const after = await walk({ ...row(null), name: "After", children: [layer("E", { [old.id]: "b" })] }, 0);
  laterModeVersions();
  ok("…a walk never names a mode by a version only an earlier walk met", JSON.stringify(after.children[0].modes) === JSON.stringify({ Helper: "selected" }), JSON.stringify(after.children[0].modes));
  // (2026-12-10: a reader of a drawing hands in the versions the library's own component sets modes on, MODE_COPIES: a
  // drawing whose every mode Figma kept on the older is named by them, one the older does not hold included)
  copiesAre([later]);
  const handed = await walk({ ...row(null), name: "Handed", children: [layer("H", { [old.id]: "c" }), layer("I", { [old.id]: "b" })] }, 0);
  laterModeVersions();
  copiesAre([]);
  ok("…and by a version the reader hands in (MODE_COPIES), the walk having met no other", JSON.stringify(handed.children.map((x) => x.modes)) === JSON.stringify([{ Helper: "danger" }, { Helper: "primary" }]), JSON.stringify(handed.children.map((x) => x.modes)));
  // (its place among the layer's modes kept)
  cols["T/1"] = { id: "T/1", key: "T", name: "Theme", remote: false, modes: [{ modeId: "t", name: "Dark" }], defaultModeId: "t", variableIds: [] };
  const kept = await walk({ ...row(null), name: "Kept", children: [layer("F", { [old.id]: "b", "T/1": "t" }), layer("G", { [later.id]: "c" })] }, 0);
  laterModeVersions();
  ok("…renamed in its place among the layer's modes", JSON.stringify(kept.children[0].modes) === JSON.stringify({ Helper: "primary", Theme: "Dark" }), JSON.stringify(kept.children[0].modes));
  // (through a library run: a set's variants, renamed once the set is walked)
  const vnt = (id, name, modes) => ({ ...row(null), type: "COMPONENT", id, name, layoutMode: "NONE", children: [layer("Glyph", modes)] });
  const set = { type: "COMPONENT_SET", name: "Button", id: "7:1", width: 100, height: 40, x: 0, y: 0, children: [vnt("7:2", "Kind=A", { [old.id]: "b" }), vnt("7:3", "Kind=B", { [later.id]: "c" })],
    componentPropertyDefinitions: { Kind: { type: "VARIANT", defaultValue: "A", variantOptions: ["A", "B"] } } };
  for (const v of set.children) v.parent = set;
  const pg = { type: "PAGE", id: "page:B", name: "Button", children: [set] }; set.parent = pg; pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type));
  const rootWas = figma.root; figma.root = { children: [pg] };
  const [lib] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  figma.root = rootWas;
  const va = lib && lib.variants.find((t) => t.name === "Kind=A");
  ok("…and in a library run, a set's variant is named by the later version another of its variants sets", va && JSON.stringify(va.children[0].modes) === JSON.stringify({ Helper: "primary" }), JSON.stringify(va && va.children[0]));
  figma.variables.getVariableCollectionByIdAsync = was;
}
// 0.134.0, report c1c8926b: an instance left bare whose main is one of the library's own icons records the one colour its
// main's glyph is painted in (`glyph`): the store keeps no spec of an icon page's components, so a holder's icon colour
// was measured nowhere. None for a main on another page (its own spec holds it), one painting two colours, or one opened.
{
  const solid = (r, g, b) => ({ type: "SOLID", visible: true, opacity: 1, color: { r, g, b } });
  const vec = (name, fills, strokes = []) => ({ ...box(name, "VECTOR"), fills, strokes, strokeWeight: 1 });
  const main = (id, page, kids) => ({ id, key: "k" + id, name: "Size=20", remote: false, type: "COMPONENT", fills: [solid(1, 1, 1)], children: kids, parent: { type: "COMPONENT_SET", name: "chevron-down", key: "set" + id, parent: { type: "PAGE", name: page } } });
  const placed = (mc, overrides = []) => ({ ...box("chevron-down", "INSTANCE", [vec("Vector", [solid(0, 0, 0)])]), id: "I1:" + mc.id, componentProperties: { Size: { type: "VARIANT", value: "20" } }, overrides, getMainComponentAsync: async () => mc });
  const icon = main("20:1", "\u2756 Icon", [{ ...box("Frame", "FRAME"), children: [vec("Vector", [solid(0, 0, 0)]), vec("Vector 2", [], [solid(0, 0, 0)])] }]);
  const bare = await walk(placed(icon), 1);
  // covers walk: nested-instance
  ok("a bare instance of the library's own icon records the one colour its main paints, the main's own root fill aside", bare.glyph === "#000000" && !bare.children, JSON.stringify(bare));
  const two = await walk(placed(main("20:2", "\u2756 Icon", [vec("A", [solid(0, 0, 0)]), vec("B", [solid(1, 0, 0)])])), 1);
  ok("…none where its main paints two colours", !("glyph" in two), JSON.stringify(two));
  const hidden = await walk(placed(main("20:3", "\u2756 Icon", [vec("A", [solid(0, 0, 0)]), { ...vec("B", [solid(1, 0, 0)]), visible: false }])), 1);
  ok("…a hidden layer's paint is no colour it draws", hidden.glyph === "#000000", JSON.stringify(hidden));
  const elsewhere = await walk(placed(main("20:4", "Button", [vec("A", [solid(0, 0, 0)])])), 1);
  ok("…none where the main is on a component page, whose own spec holds it", !("glyph" in elsewhere), JSON.stringify(elsewhere));
  const opened = await walk(placed(icon, [{ id: "I1:20:1", overriddenFields: ["fills"] }]), 1);
  ok("…none where the instance is walked open, its glyph's own fill recorded", !("glyph" in opened) && Array.isArray(opened.children), JSON.stringify(opened));
  // (review: as Figma draws it, and only a colour a glyph's color can say)
  const grad = { type: "GRADIENT_LINEAR", visible: true, opacity: 1, gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 } }], gradientTransform: [[1, 0, 0], [0, 1, 0]] };
  const graded = await walk(placed(main("20:5", "\u2756 Icon", [vec("A", [grad])])), 1);
  ok("…none where its main paints a gradient, which no one colour says", !("glyph" in graded), JSON.stringify(graded));
  const bool = { ...box("Union", "BOOLEAN_OPERATION", [vec("A", [solid(1, 0, 0)]), vec("B", [solid(0, 1, 0)])]), fills: [solid(0, 0, 0)], strokes: [] };
  const unioned = await walk(placed(main("20:6", "\u2756 Icon", [bool])), 1);
  ok("…a boolean operation by its own paint, never its operands'", unioned.glyph === "#000000", JSON.stringify(unioned));
  const masked = await walk(placed(main("20:7", "\u2756 Icon", [{ ...vec("Mask", [solid(1, 1, 1)]), isMask: true }, vec("A", [solid(0, 0, 0)])])), 1);
  ok("…a mask's paint is none it draws", masked.glyph === "#000000", JSON.stringify(masked));
  const mixedText = await walk(placed(main("20:8", "\u2756 Icon", [vec("A", [solid(0, 0, 0)]), { ...box("T", "TEXT"), fills: Symbol("mixed") }])), 1);
  ok("…none where a layer's fills are mixed", !("glyph" in mixedText), JSON.stringify(mixedText));
  // (0.136.0: whether it is at its set's own defaults, Figma's defaultValue on every variant prop: what a mark stating no
  // props draws; said only where it holds)
  const atSet = (dflt) => { const m = main("20:15" + dflt, "\u2756 Icon", [vec("A", [solid(0, 0, 0)])]); m.parent.componentPropertyDefinitions = { Size: { type: "VARIANT", defaultValue: dflt, variantOptions: ["16", "20"] } }; return m; };
  const atDefault = await walk(placed(atSet("20")), 1), offDefault = await walk(placed(atSet("16")), 1);
  ok("…and says it is at its set's defaults only where every variant prop is Figma's defaultValue", atDefault.glyphAtDefault === true && !("glyphAtDefault" in offDefault) && !("glyphAtDefault" in bare), JSON.stringify([atDefault, offDefault]));
  // (no guesses: a colour drawn thinned or blended is not the colour its paint names)
  const thinPaint = await walk(placed(main("20:11", "\u2756 Icon", [vec("A", [{ ...solid(0, 0, 0), opacity: 0.5 }])])), 1);
  const thinLayer = await walk(placed(main("20:12", "\u2756 Icon", [{ ...vec("A", [solid(0, 0, 0)]), opacity: 0.5 }])), 1);
  const blended = await walk(placed(main("20:13", "\u2756 Icon", [{ ...vec("A", [solid(0, 0, 0)]), blendMode: "MULTIPLY" }])), 1);
  ok("…none where a paint or a layer is drawn below full opacity, or blended", !("glyph" in thinPaint) && !("glyph" in thinLayer) && !("glyph" in blended), JSON.stringify([thinPaint, thinLayer, blended]));
  const sides = await walk(placed(main("20:14", "\u2756 Icon", [{ ...vec("A", [solid(0, 0, 0)], [solid(1, 0, 0)]), strokeWeight: Symbol("mixed"), strokeTopWeight: 0, strokeRightWeight: 0, strokeBottomWeight: 0, strokeLeftWeight: 0 }])), 1);
  ok("…a stroke of no width on every side is no colour it draws", sides.glyph === "#000000", JSON.stringify(sides));
  // (no guesses: one name bound from two collections that share it is no one token, never the first met)
  const was = { ...figma.variables };
  const v = (id, cid) => ({ id, name: "Icon/strong", variableCollectionId: cid, resolvedType: "COLOR", valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 } } });
  figma.variables.getLocalVariablesAsync = async () => [v("V1", "C1"), v("V2", "C2")];
  figma.variables.getLocalVariableCollectionsAsync = async () => [{ id: "C1", name: "Brand", modes: [{ modeId: "m", name: "M" }], variableIds: ["V1"] }, { id: "C2", name: "Core", modes: [{ modeId: "m", name: "M" }], variableIds: ["V2"] }];
  const bound = (id) => ({ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id } } });
  freshLookups();
  const one = await walk(placed(main("20:9", "\u2756 Icon", [vec("A", [bound("V1")])])), 1);
  ok("…a name another collection holds too is recorded with its collection", one.glyph === "Icon/strong" && one.glyphCollection === "Brand", JSON.stringify(one));
  const twoCols = await walk(placed(main("20:10", "\u2756 Icon", [vec("A", [bound("V1")]), vec("B", [bound("V2")])])), 1);
  ok("…none where its layers bind that name from two collections", !("glyph" in twoCols), JSON.stringify(twoCols));
  Object.assign(figma.variables, was); freshLookups();
}
// 0.135.0: the facts a translator had to guess, recorded beside the names (the no-guess rule: a translator reads a value
// or says it is missing). Each with a fake node; each failed on the base (0.135.0).
{
  const was = { v: figma.variables.getVariableByIdAsync, c: figma.variables.getVariableCollectionByIdAsync, n: figma.getNodeByIdAsync, root: figma.root };
  const V = (id, name, col) => ({ id, name, key: "key-" + id, scopes: [], remote: false, variableCollectionId: col, valuesByMode: { m: 1 } });
  const vars = { "v134:pad": V("v134:pad", "Space/8", "c134:a"), "v134:fill": V("v134:fill", "Brand", "c134:a"), "v134:fill2": V("v134:fill2", "Brand", "c134:b"),
    "v134:stop": V("v134:stop", "Fade", "c134:a"), "v134:fx": V("v134:fx", "Shadow/ink", "c134:a"), "v134:ring": V("v134:ring", "Ring", "c134:a"), "v134:corner": V("v134:corner", "Radius/4", "c134:a") };
  const cols = { "c134:a": { id: "c134:a", key: "ck-a", name: "Theme", remote: false, modes: [{ modeId: "m:light", name: "Light" }, { modeId: "m:dark", name: "Dark" }], defaultModeId: "m:light", variableIds: [] } };
  figma.variables.getVariableByIdAsync = async (id) => vars[id] || was.v(id);
  figma.variables.getVariableCollectionByIdAsync = async (id) => cols[id] || was.c(id);
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const paint = (id) => ({ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(id) } });
  // a variant binding a padding, a fill, a gradient stop and a shadow's colour; a second variant a same-named fill of another collection
  const leaf = (id, name, extra = {}) => ({ ...box(name, "FRAME"), id, ...extra });
  const shadow = { type: "DROP_SHADOW", visible: true, blendMode: "MULTIPLY", showShadowBehindNode: true, offset: { x: 0, y: 2 }, radius: 4, spread: 0, color: { r: 0, g: 0, b: 0, a: 0.2 }, boundVariables: { color: alias("v134:fx") } };
  const grad = { type: "GRADIENT_LINEAR", visible: true, opacity: 1, gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: alias("v134:stop") } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 } }] };
  const vA = { ...leaf("8:2", "Kind=A"), type: "COMPONENT", boundVariables: { paddingLeft: alias("v134:pad") }, children: [leaf("8:4", "Fill", { fills: [paint("v134:fill")] }), leaf("8:5", "Glow", { fills: [grad], effects: [shadow] })] };
  const vB = { ...leaf("8:3", "Kind=B"), type: "COMPONENT", children: [leaf("8:6", "Fill", { fills: [paint("v134:fill2")] })] };
  // the swap prop's default, a variant of an icon set
  const iconSet = { id: "9:1", key: "set-key-icon", type: "COMPONENT_SET", name: "Icon", children: [] };
  const star = { id: "9:2", key: "key-star", type: "COMPONENT", name: "Glyph=Star", parent: iconSet }; iconSet.children.push(star);
  const set = { type: "COMPONENT_SET", name: "Tile", id: "8:1", key: "set-key-tile", width: 100, height: 40, x: 0, y: 0, children: [vA, vB],
    fills: [paint("v134:ring")], dashPattern: [10, 5], cornerRadius: 5, boundVariables: { topLeftRadius: alias("v134:corner"), topRightRadius: alias("v134:corner"), bottomRightRadius: alias("v134:corner"), bottomLeftRadius: alias("v134:corner") },
    componentPropertyDefinitions: { Kind: { type: "VARIANT", defaultValue: "A", variantOptions: ["A", "B"] }, "Icon#3:1": { type: "INSTANCE_SWAP", defaultValue: "9:2" } } };
  for (const v of set.children) v.parent = set;
  const pg = { type: "PAGE", id: "page:T", name: "Tile", children: [set] }; set.parent = pg; pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type));
  figma.root = { children: [pg] };
  figma.getNodeByIdAsync = async (id) => (id === "9:2" ? star : findById(id));
  const [lib] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  const tv = (lib && lib.variables) || {};
  ok("a set's spec records each variable its walks name, by id, key and collection's id", JSON.stringify(tv["Space/8"]) === JSON.stringify({ id: "v134:pad", key: "key-v134:pad", collectionId: "c134:a" }) && tv.Fade && tv.Fade.key === "key-v134:stop" && tv["Shadow/ink"] && tv["Shadow/ink"].id === "v134:fx", JSON.stringify(tv));
  ok("…a name two variables answer to lists both, never one picked", Array.isArray(tv.Brand) && tv.Brand.map((x) => x.collectionId).join() === "c134:a,c134:b", JSON.stringify(tv.Brand));
  ok("…and the set's own bindings among them", tv.Ring && tv.Ring.id === "v134:ring" && tv["Radius/4"] && tv["Radius/4"].id === "v134:corner", JSON.stringify(tv));
  ok("a component set records its fills, dash and corners, and every binding of its own, as a frame does", lib && JSON.stringify(lib.set.fills) === '["Ring"]' && JSON.stringify(lib.set.dashed) === "[10,5]" && lib.set.radius === 5 && lib.set.bindings && lib.set.bindings.radius === "Radius/4", JSON.stringify(lib && lib.set));
  ok("an instance swap's default is recorded by name and by its key, its set's key and its variant", lib && JSON.stringify(lib.swapDefaults) === JSON.stringify({ Icon: { name: "Icon", id: "9:2", key: "key-star", setKey: "set-key-icon", variant: "Glyph=Star" } }), JSON.stringify(lib && lib.swapDefaults));
  const va = lib && lib.variants.find((t) => t.name === "Kind=A");
  ok("each layer records its node id", va && va.id === "8:2" && va.children.map((c) => c.id).join() === "8:4,8:5", JSON.stringify(va));
  const fx = va && va.children[1].effectLayers && va.children[1].effectLayers[0];
  ok("a layer's shadow records its blend mode and whether it shows behind the layer", fx && fx.blendMode === "MULTIPLY" && fx.showShadowBehindNode === true, JSON.stringify(fx));
  ok("…its bound colour by name, the id in the set's table, not on the layer", fx && JSON.stringify(fx.bound.color) === JSON.stringify({ collection: "Theme", name: "Shadow/ink" }), JSON.stringify(fx && fx.bound));
  // a screen's root holds its table, its own bindings included; a library run's trees hold none
  vm.runInContext("walkWhole = true", ctx);
  const screen = await walk({ ...leaf("1:50", "Home"), fills: [paint("v134:ring")], children: [leaf("1:51", "Card", { boundVariables: { paddingLeft: alias("v134:pad") } })] }, 0);
  vm.runInContext("walkWhole = false", ctx);
  ok("a screen's tree records at its root each variable its layers name, its root's own included", screen.variables && screen.variables.Ring && screen.variables.Ring.id === "v134:ring" && screen.variables["Space/8"] && screen.variables["Space/8"].key === "key-v134:pad" && !("variables" in screen.children[0]), JSON.stringify(screen.variables));
  ok("…and a library run's variant trees none", va && !("variables" in va));
  // an instance's swap by name and by key; a layer inside it by Figma's own address
  const mainOf = { id: "9:7", key: "key-btn", name: "Button", parent: { type: "PAGE", name: "Button" } };
  const inst = { ...leaf("5:1", "Button", { type: "INSTANCE" }), type: "INSTANCE", overrides: [{ id: "I5:1;7:3", overriddenFields: ["characters"] }], exposedInstances: [], scaleFactor: 1.5,
    componentProperties: { "Icon#3:1": { type: "INSTANCE_SWAP", value: "9:2" }, "Gone#3:2": { type: "INSTANCE_SWAP", value: "404:1" } }, getMainComponentAsync: async () => mainOf,
    children: [leaf("I5:1;7:3", "Label")] };
  const ib = await walk(inst, 1);
  ok("an instance swap records the component's key, its set's key and its variant beside the set's name", ib.props.Icon === "Icon" && !!ib.swaps && JSON.stringify(ib.swaps.Icon) === JSON.stringify({ id: "9:2", key: "key-star", setKey: "set-key-icon", variant: "Glyph=Star" }), JSON.stringify({ props: ib.props, swaps: ib.swaps }));
  ok("…one Figma does not find keeps its raw id as its name, and no key is made up", ib.props.Gone === "404:1" && !!ib.swaps && !("Gone" in ib.swaps));
  ok("…an instance scaled with the scale tool records its factor; one at 1 none", ib.scaleFactor === 1.5 && !("scaleFactor" in (await walk({ ...inst, scaleFactor: 1 }, 1))));
  ok("…and a layer inside it records Figma's address, whose last segment is its id in the main component", ib.children && ib.children[0].id === "I5:1;7:3", JSON.stringify(ib.children));
  // a layer's modes by collection and mode id
  vm.runInContext("freshLookups()", ctx);
  const moded = await walk({ ...leaf("6:1", "Small"), explicitVariableModes: { "c134:a": "m:dark" } }, 1);
  ok("a layer set to a mode records the collection's and the mode's ids beside their names", JSON.stringify(moded.modes) === '{"Theme":"Dark"}' && JSON.stringify(moded.modeIds) === '{"c134:a":"m:dark"}', JSON.stringify(moded));
  // export settings
  const exp = await walk({ ...leaf("6:2", "Logo"), exportSettings: [{ format: "PNG", suffix: "@2x", constraint: { type: "SCALE", value: 2 } }, { format: "SVG" }] }, 1);
  ok("a layer's export settings are recorded, each format with its constraint and suffix", JSON.stringify(exp.exports) === JSON.stringify([{ format: "PNG", constraint: "SCALE", value: 2, suffix: "@2x" }, { format: "SVG" }]), JSON.stringify(exp.exports));
  Object.assign(figma.variables, { getVariableByIdAsync: was.v, getVariableCollectionByIdAsync: was.c }); figma.getNodeByIdAsync = was.n; figma.root = was.root;
}
// 0.137.0: a text property's default and the slot layers each slot property is, as Figma keeps them (the no-guess rule:
// a contract took the default from a layer's words and the slot's property from the layer's name). Each failed on 0.135.0.
{
  const was = { root: figma.root, n: figma.getNodeByIdAsync };
  const slot = (id, name, ref) => ({ ...box(name, "SLOT"), id, componentPropertyReferences: { slotContentId: ref } });
  const text = (id, name, words, ref) => ({ ...box(name, "TEXT"), id, characters: words, componentPropertyReferences: { characters: ref } });
  const vA = { ...box("Size=sm", "COMPONENT"), id: "8:12", children: [text("8:14", "Label", "Go", "Label#4:1"), slot("8:15", "Items", "Content#4:2")] };
  const vB = { ...box("Size=lg", "COMPONENT"), id: "8:13", children: [text("8:16", "Label", "Go", "Label#4:1"), slot("8:17", "Items", "Content#4:2")] };
  const set = { type: "COMPONENT_SET", name: "Panel", id: "8:11", width: 100, height: 40, x: 0, y: 0, children: [vA, vB],
    componentPropertyDefinitions: { Size: { type: "VARIANT", defaultValue: "sm", variantOptions: ["sm", "lg"] }, "Label#4:1": { type: "TEXT", defaultValue: "Continue" }, "Content#4:2": { type: "SLOT", description: "" }, "Bound#4:3": { type: "TEXT", defaultValue: { type: "VARIABLE_ALIAS", id: "v:1" } } } };
  for (const v of set.children) v.parent = set;
  const pg = { type: "PAGE", id: "page:P", name: "Panel", children: [set] }; set.parent = pg; pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type));
  figma.root = { children: [pg] }; figma.getNodeByIdAsync = findById;
  const [lib] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
  ok("a text property's default is recorded as Figma keeps it, never the words its layer holds; one bound to a variable is not", lib && JSON.stringify(lib.textDefaults) === JSON.stringify({ Label: "Continue" }), JSON.stringify(lib && lib.textDefaults));
  ok("…and a slot property names the slot layers it is, by the layer's slotContentId, never by the layer's name", lib && lib.slots && lib.slots.Content && JSON.stringify(lib.slots.Content.layers) === JSON.stringify([["Items"]]) && !("variants" in lib.slots.Content), JSON.stringify(lib && lib.slots));
  // (review L3) its variants where only some hold the layer, a layer per variant, several per property, an unbound slot,
  // and a slot inside a placed instance, whose reference is that instance's component's, never this set's
  { const inst = { ...box("Nested", "INSTANCE"), id: "8:30", overrides: [], exposedInstances: [], componentProperties: {}, getMainComponentAsync: async () => ({ id: "3:0", key: "key-nested", name: "Nested", parent: { type: "PAGE", name: "Nested" } }), children: [slot("I8:30;3:1", "Inner", "Content#4:2")] };
    const wA = { ...box("Size=sm", "COMPONENT"), id: "8:22", children: [slot("8:24", "Items", "Content#4:2"), slot("8:25", "Aside", "Extra#4:4"), inst] };
    const wB = { ...box("Size=lg", "COMPONENT"), id: "8:23", children: [slot("8:26", "Body", "Content#4:2"), slot("8:27", "Foot", "Content#4:2")] };
    const set2 = { type: "COMPONENT_SET", name: "Sheet", id: "8:21", width: 100, height: 40, x: 0, y: 0, children: [wA, wB],
      componentPropertyDefinitions: { Size: { type: "VARIANT", defaultValue: "sm", variantOptions: ["sm", "lg"] }, "Content#4:2": { type: "SLOT", description: "" }, "Extra#4:4": { type: "SLOT", description: "" }, "Spare#4:5": { type: "SLOT", description: "" } } };
    for (const v of set2.children) v.parent = set2;
    const pg2 = { type: "PAGE", id: "page:S", name: "Sheet", children: [set2] }; set2.parent = pg2; pg2.findAll = (f) => pg2.children.filter(f); pg2.findAllWithCriteria = ({ types }) => pg2.children.filter((n) => types.includes(n.type));
    figma.root = { children: [pg2] };
    const [sheet] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] });
    const S = (sheet && sheet.slots) || {};
    ok("…a slot property names each layer it is, several where several are, with the variants each is in where not all", S.Content && JSON.stringify(S.Content.layers) === JSON.stringify([["Items"], ["Body"], ["Foot"]]) && JSON.stringify(S.Content.layerVariants) === JSON.stringify([["Size=sm"], ["Size=lg"], ["Size=lg"]]), JSON.stringify(S.Content));
    ok("…one in some variants only says them", S.Extra && JSON.stringify(S.Extra.layers) === JSON.stringify([["Aside"]]) && JSON.stringify(S.Extra.variants) === JSON.stringify(["Size=sm"]), JSON.stringify(S.Extra));
    ok("…a slot no layer references records an empty list, so it reads unbound, not unread", S.Spare && Array.isArray(S.Spare.layers) && S.Spare.layers.length === 0, JSON.stringify(S.Spare));
    ok("…and a slot inside a placed instance is no layer of this set's property", !JSON.stringify(S).includes("Inner"), JSON.stringify(S)); }
  figma.root = was.root; figma.getNodeByIdAsync = was.n;
}
// 0.135.0 (review): in a flipped tree, slot content inside a nested instance is named by the component's address, which
// keeps the slot (`I<host>;<slot>;<item>`); the live instance's leaves it out (`I<root>;<host>;<item>`), and read as text
// it named no layer
{
  const at = (id, name, type, kids = []) => { const n = { ...box(name, type, kids), id }; for (const k of kids) k.parent = n; return n; };
  const item = at("I9:1;5:6;7:8", "Item", "FRAME", [at("I9:1;5:6;7:9", "Text", "FRAME")]);
  const slot = at("I9:1;5:6;7:1", "Content", "SLOT", [item]);
  const host = { ...at("I9:1;5:6", "Drawer", "INSTANCE", [slot, at("I9:1;5:6;7:2", "Label", "FRAME")]), overrides: [], componentProperties: {}, exposedInstances: [],
    getMainComponentAsync: async () => ({ id: "7:0", key: "k7", name: "Drawer", parent: { type: "PAGE", name: "Drawer" } }) };
  for (const k of host.children) k.parent = host;
  const root = { ...at("9:1", "Panel", "INSTANCE", [host]), overrides: [{ id: "I9:1;5:6;7:8", overriddenFields: ["visible"] }] };
  host.parent = root;
  const t = await flippedWalk(root, { id: "1:1", type: "COMPONENT", name: "Panel", children: [] });
  const ids = (x) => [x.id, ...(x.children || []).flatMap(ids)];
  ok("a flipped tree names slot content in a nested instance by the component's address, its slot kept", ids(t).join() === "1:1,5:6,I5:6;7:1,I5:6;7:1;7:8,I5:6;7:1;7:9,I5:6;7:2", ids(t).join());
}
// 0.135.0: the tokens record each collection's id and key and each mode's id, and a style's binding its variable's id,
// key and collection's id beside its name
{
  const coll = (id, name, modes, variableIds, extra = {}) => ({ id, key: "ck-" + id, name, modes, defaultModeId: modes[0].modeId, variableIds, isExtension: false, ...extra });
  const theme = coll("T1", "Theme", [{ name: "Light", modeId: "t-l" }, { name: "Dark", modeId: "t-d" }], ["v1"]);
  const one = coll("s1", "Space", [{ name: "M", modeId: "a-m" }], ["va"], { remote: true }), two = coll("s2", "Space", [{ name: "N", modeId: "b-n" }], ["vb"], { remote: true });
  const v = (id, name, col, values, extra = {}) => ({ id, name, key: "k" + id, scopes: [], variableCollectionId: col, valuesByMode: values, ...extra });
  const vars = { v1: v("v1", "Ink", "T1", { "t-l": 1, "t-d": 2 }), va: v("va", "pad/a", "s1", { "a-m": 1 }, { remote: true }), vb: v("vb", "pad/b", "s2", { "b-n": 2 }, { remote: true }) };
  const comp = { type: "COMPONENT", name: "Box", parent: null, boundVariables: { paddingLeft: { type: "VARIABLE_ALIAS", id: "va" }, itemSpacing: { type: "VARIABLE_ALIAS", id: "vb" } }, children: [] };
  const page = { type: "PAGE", name: "Page", children: [comp], findAll: () => [comp], findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [comp] : []) };
  const style = { type: "TEXT", name: "Body", key: "ts1", fontName: { family: "Inter", style: "Regular" }, fontSize: 16, lineHeight: { unit: "PIXELS", value: 24 }, letterSpacing: { unit: "PIXELS", value: 0 }, boundVariables: { fontSize: { type: "VARIABLE_ALIAS", id: "v1" } } };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [vars.v1], getLocalVariableCollectionsAsync: async () => [theme], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ T1: theme, s1: one, s2: two })[id] || null },
    getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", c);
  const th = t.collections.Theme, sp = t.collections.Space;
  ok("a collection records its id, its key and each mode's id beside the names", th.id === "T1" && th.key === "ck-T1" && JSON.stringify(th.modeIds) === '{"Light":"t-l","Dark":"t-d"}', JSON.stringify(th));
  ok("…one joined from two of one name records the first's id, the other's among its copies, and each mode's id", sp && sp.id === "s1" && JSON.stringify(sp.copies) === '["s2"]' && JSON.stringify(sp.modeIds) === '{"M":"a-m","N":"b-n"}', JSON.stringify(sp));
  const tb = await vm.runInContext("textStyleBindings", c)(style);
  ok("a text style's binding records its variable's id, key and collection's id beside the names", !!tb && JSON.stringify(tb.fontSize) === JSON.stringify({ collection: "Theme", name: "Ink", id: "v1", key: "kv1", collectionId: "T1" }), JSON.stringify(tb));
  const fxs = await vm.runInContext("effectLayer", c)({ type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", showShadowBehindNode: false, offset: { x: 0, y: 1 }, radius: 2, spread: 0, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v1" } } });
  ok("…and an effect style's, with its shadow's blend mode and showing behind recorded either way", !!fxs.bound && JSON.stringify(fxs.bound.color) === JSON.stringify({ collection: "Theme", name: "Ink", id: "v1", key: "kv1", collectionId: "T1" }) && fxs.blendMode === "NORMAL" && fxs.showShadowBehindNode === false, JSON.stringify(fxs));
  // (another library's collection of a local one's name: each binding names it as its entry and a composed colour's part do, entryName)
  const twin = coll("T9", "Theme", [{ name: "Light", modeId: "r-l" }], ["vr"], { remote: true });
  vars.vr = v("vr", "Ink", "T9", { "r-l": 3 }, { remote: true });
  const near = vm.createContext({ figma: { ...ff, variables: { ...ff.variables, getVariableCollectionByIdAsync: async (id) => ({ T1: theme, T9: twin })[id] || null } }, console, setTimeout, clearTimeout });
  await vm.runInContext(src + "\n;0", near);
  const far = (field) => ({ [field]: { type: "VARIABLE_ALIAS", id: "vr" } }), blur = { type: "LAYER_BLUR", visible: true, radius: 2, boundVariables: far("radius") };
  const says = [(await vm.runInContext("textStyleBindings", near)({ ...style, boundVariables: far("fontSize") })).fontSize, (await vm.runInContext("effectLayer", near)(blur)).bound.blur, (await vm.runInContext("effectLayer", near)(blur, { id: "n" })).bound.blur, (await vm.runInContext("textStyleBindings", near)(style)).fontSize].map((b) => b.collection);
  ok("a text style's, an effect style's and a layer's effect binding each name another library's collection of a local one's name apart", says.join() === "Theme (remote),Theme (remote),Theme (remote),Theme", says.join());
  // 0.149.0: a paint style says its own binding too, and a text style keeps the id of one Figma does not answer
  const to = (id) => ({ type: "VARIABLE_ALIAS", id }), ink = (id) => ({ type: "SOLID", color: { r: 0, g: 0, b: 0 }, opacity: 1, ...(id && { boundVariables: { color: to(id) } }) });
  const stop = (position, id) => ({ position, color: { r: 0, g: 0, b: 0, a: 1 }, ...(id && { boundVariables: { color: to(id) } }) });
  const painted = [{ name: "Far", paints: [{ ...ink("v1"), visible: false }, ink("vr")] }, { name: "Fade", paints: [{ type: "GRADIENT_LINEAR", opacity: 1, gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [stop(0), stop(1, "v1")] }] }, { name: "Lost", paints: [ink("v-gone")] }, { name: "Plain", paints: [ink()] }];
  const pc = vm.createContext({ figma: { ...ff, getLocalPaintStylesAsync: async () => painted, variables: { ...ff.variables, getVariableCollectionByIdAsync: async (id) => ({ T1: theme, T9: twin })[id] || null } }, console, setTimeout, clearTimeout });
  const ps = (await vm.runInContext(src + "\n;collectTokens()", pc)).paintStyles;
  ok("a paint style says each bound solid's and stop's variable, its collection as its entry is named, by where it is among the stored paints; one unanswered by its id, one of none nothing", JSON.stringify(ps.map((x) => x.bound)) === JSON.stringify([
    { "paints.0.color": { collection: "Theme (remote)", name: "Ink", id: "vr", key: "kvr", collectionId: "T9" } }, { "paints.0.stops.1.color": { collection: "Theme", name: "Ink", id: "v1", key: "kv1", collectionId: "T1" } }, { "paints.0.color": { collection: null, name: "v-gone" } }, {}]), JSON.stringify(ps));
  ok("…and its paints read as they did", JSON.stringify(ps.map((x) => x.paints[0].color || x.paints[0].stops.map((y) => y.color).join())) === JSON.stringify(["Ink", "#000000,Ink", "v-gone", "#000000"]), JSON.stringify(ps));
  const lost = await vm.runInContext("textStyleBindings", near)({ ...style, boundVariables: { fontSize: to("v-gone") } });
  ok("a text style's variable Figma does not answer is named by its id, as an effect's is, never read as bound to nothing", JSON.stringify(lost) === JSON.stringify({ fontSize: { collection: null, name: "v-gone" } }), JSON.stringify(lost));
}
// 0.139.0: another library's components the library places are walked after its own pages, marked remote, with their key,
// those met inside them too, each key once; a call given no `remote` walks none and leaves what it met; a reading of a
// drawing notes none (the atlassian and carbon copies: 21 and 8 placed keys no library the project reads held, 2026-12-15)
{
  const inst = (name, main, kids = []) => ({ ...box(name, "INSTANCE", kids), getMainComponentAsync: async () => main, overrides: [], exposedInstances: [], componentProperties: {} });
  const dot = { type: "COMPONENT", name: "Dot", id: "9:20", key: "kd", remote: true, parent: null, width: 4, height: 4, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children: [], componentPropertyDefinitions: {} };
  const ringSet = { type: "COMPONENT_SET", name: "Focus ring", id: "9:10", key: "kr", remote: true, parent: null, width: 40, height: 20, boundVariables: {}, componentPropertyDefinitions: { State: { type: "VARIANT", defaultValue: "On", variantOptions: ["On"] } }, description: "A ring." };
  const ringOn = { ...box("State=On", "COMPONENT", [inst("Dot", dot)]), id: "9:11", key: "kr-on", remote: true, parent: ringSet, componentPropertyDefinitions: {} };
  ringSet.children = [ringOn]; ringSet.defaultVariant = ringOn;
  // (the same key lent at a later version: another id, read once)
  const ringAgain = { ...ringSet, id: "9:30", children: [] };
  const card = { ...box("Card", "COMPONENT", [inst("Ring", ringOn), inst("Ring 2", { type: "COMPONENT", name: "State=On", id: "9:31", key: "kr-on", remote: true, parent: ringAgain })]), id: "1:1", componentPropertyDefinitions: {} };
  const page = { type: "PAGE", id: "p1", name: "Card", children: [card] }; card.parent = page;
  page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type));
  const nodes = { "1:1": card, "9:10": ringSet, "9:20": dot, "9:30": ringAgain };
  const ff = { ...figma, root: { children: [page] }, getNodeByIdAsync: async (id) => nodes[id] || null };
  const run = vm.runInContext(src + "\n;({ collectComponents, readAs: (at) => { wholeAt = at; }, met: () => [...remoteMet], walked: () => remoteWalked })", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }));
  const whole = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], remote: [] });
  const ring = whole.find((c) => c.name === "Focus ring"), d = whole.find((c) => c.name === "Dot");
  ok("a snapshot's run walks another library's component it places after its own pages, on the page Another library, marked remote, with its key, variants, props and description", whole.map((c) => c.name).join() === "Card,Focus ring,Dot" && ring.remote === true && ring.page === "Another library" && ring.key === "kr" && ring.variants.length === 1 && JSON.stringify(ring.props) === '{"State":["On"]}' && ring.description === "A ring." && !("remote" in whole[0]), JSON.stringify(whole.map((c) => [c.name, c.page, c.key, c.remote])));
  ok("…one met inside it too, and a key lent twice read once, the first met", d.remote === true && d.key === "kd" && whole.filter((c) => c.key === "kr").length === 1 && JSON.stringify(run.walked()) === '["kr","kd"]', JSON.stringify(run.walked()));
  const part = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(["1:1"]), pages: { test: () => true } });
  ok("a call given no `remote` (a part, a reader) walks none of them and leaves what it met", part.map((c) => c.name).join() === "Card" && JSON.stringify(run.met()) === '[["kr",{"id":"9:10","remote":true}]]' && !run.walked().length, JSON.stringify(run.met()));
  const last = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], scope: new Set(), pages: { test: () => false }, remote: [["kr", { id: "9:10", remote: true }], ["kd", { id: "9:20", remote: true }]], remoteDone: ["kr"] });
  ok("…and the last call, given what the parts met and what was walked already, walks the rest", last.map((c) => c.name).join() === "Dot" && JSON.stringify(run.walked()) === '["kd"]', JSON.stringify(last.map((c) => c.name)));
  run.readAs(new Map());
  const drawn = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], remote: [] });
  ok("…a reading of a drawing, where every library component is remote, notes none", drawn.map((c) => c.name).join() === "Card", JSON.stringify(drawn.map((c) => c.name)));
  // (a lent main whose read leaves a lookup unanswered is left unread and said, its lookups taken back: never the reason
  // the library's own snapshot is refused; 2 of 216 lent mains of one copy, 2026-12-15)
  const hung = { type: "COMPONENT", name: "Slow", id: "9:40", key: "ks", remote: true, parent: null, width: 4, height: 4, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, componentPropertyDefinitions: {},
    children: [{ ...inst("Inner", null), getMainComponentAsync: () => new Promise(() => {}) }] };
  const slow = vm.runInContext(src.replace("const VARIABLE_WAIT = 5000;", "const VARIABLE_WAIT = 20;") + "\n;({ collectComponents, said: () => [unanswered, unread.length, unreadable] })", vm.createContext({ figma: { ...ff, getNodeByIdAsync: async (id) => (id === "9:40" ? hung : nodes[id] || null) }, console, setTimeout, clearTimeout }));
  const shots = [];
  const left = await slow.collectComponents({ withIcons: false, previews: shots, darkModes: async () => [], scope: new Set(), pages: { test: () => false }, remote: [["ks", { id: "9:40", remote: true }], ["kd", { id: "9:20", remote: true }]] });
  const [lost, lostList, why] = slow.said();
  ok("…one whose read leaves a lookup unanswered is left unread and said, its lookups taken back, the rest read", left.map((c) => c.name).join() === "Dot" && lost === 0 && lostList === 0 && why.some((x) => x.name === "Slow" && x.page === "Another library" && /left unread: 1 lookup/.test(x.reason)), JSON.stringify([left.map((c) => c.name), lost, why]));
  // (its preview taken back with it: none of a component the snapshot does not hold)
  const shot = { exportAsync: async () => new Uint8Array([1]) };
  const pics = vm.runInContext(src.replace("const VARIABLE_WAIT = 5000;", "const VARIABLE_WAIT = 20;") + "\n;({ collectComponents })", vm.createContext({ figma: { ...ff, base64Encode: () => "AQ==", getNodeByIdAsync: async (id) => (id === "9:40" ? { ...hung, ...shot } : id === "9:20" ? { ...dot, ...shot } : nodes[id] || null) }, console, setTimeout, clearTimeout }));
  const shown = [];
  const kept = await pics.collectComponents({ withIcons: true, previews: shown, darkModes: async () => [], scope: new Set(), pages: { test: () => false }, remote: [["ks", { id: "9:40", remote: true }], ["kd", { id: "9:20", remote: true }]] });
  ok("…and its preview with it, the rest's kept", kept.map((c) => c.name).join() === "Dot" && shown.map((g) => g.name).join() === "Dot", JSON.stringify([kept.map((c) => c.name), shown.map((g) => g.name)]));
}
// 0.141.0: a main deleted from the file but kept for the instances still placed (no parent, not remote, on no page) is
// walked the same way, on the page Deleted from the file, marked orphan, never remote: by its key, by its id where it has
// none (one library copy placed 16 such mains, a 63-variant Select menu among them, read as unstored, 2026-12-18)
{
  const inst = (name, main) => ({ ...box(name, "INSTANCE", []), getMainComponentAsync: async () => main, overrides: [], exposedInstances: [], componentProperties: {} });
  const menuSet = { type: "COMPONENT_SET", name: "Select menu", id: "29:1", key: "km", remote: false, parent: null, width: 40, height: 20, boundVariables: {}, componentPropertyDefinitions: { Size: { type: "VARIANT", defaultValue: "S", variantOptions: ["S"] } } };
  const menuS = { ...box("Size=S", "COMPONENT", []), id: "29:2", key: "km-s", remote: false, parent: menuSet, componentPropertyDefinitions: {} };
  menuSet.children = [menuS]; menuSet.defaultVariant = menuS;
  const draft = { type: "COMPONENT", name: "Draft", id: "29:9", remote: false, parent: null, width: 4, height: 4, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children: [], componentPropertyDefinitions: {} };
  const field = { ...box("Field", "COMPONENT", [inst("Menu", menuS), inst("Draft", draft)]), id: "1:1", componentPropertyDefinitions: {} };
  const page = { type: "PAGE", id: "p1", name: "Field", children: [field] }; field.parent = page;
  page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((n) => types.includes(n.type));
  const nodes = { "1:1": field, "29:1": menuSet, "29:9": draft };
  const ff = { ...figma, root: { children: [page] }, getNodeByIdAsync: async (id) => nodes[id] || null };
  const run = vm.runInContext(src + "\n;({ collectComponents, met: () => [...remoteMet], walked: () => remoteWalked })", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }));
  const whole = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], remote: [] });
  const menu = whole.find((c) => c.name === "Select menu"), d = whole.find((c) => c.name === "Draft");
  ok("a snapshot's run walks a main deleted from the file that it places after its own pages, on the page Deleted from the file, marked orphan, never remote, with its key and variants", whole.map((c) => c.name).join() === "Field,Select menu,Draft" && menu.orphan === true && !("remote" in menu) && menu.page === "Deleted from the file" && menu.key === "km" && menu.variants.length === 1, JSON.stringify(whole.map((c) => [c.name, c.page, c.orphan, c.remote])));
  ok("…one that never had a key noted by its id", d.orphan === true && d.page === "Deleted from the file" && JSON.stringify(run.walked()) === '["km","29:9"]', JSON.stringify(run.walked()));
}
// (review of 0.141.0: deleted is no page above it, so a main inside a frame or section deleted with it is walked too, a
// live main on a page of its own is never noted, nor one on a page this call does not walk; a part call (remote null)
// notes what it met and walks none; a deleted main whose read throws is said in unreadable, never the snapshot's end, and
// one met but gone says the page Deleted from the file)
{
  const inst = (name, main) => ({ ...box(name, "INSTANCE", []), getMainComponentAsync: async () => main, overrides: [], exposedInstances: [], componentProperties: {} });
  const main = (name, id, key, parent) => ({ type: "COMPONENT", name, id, ...(key ? { key } : {}), remote: false, parent, width: 4, height: 4, x: 0, y: 0, layoutMode: "NONE", boundVariables: {}, children: [], componentPropertyDefinitions: {} });
  const goneFrame = { type: "FRAME", name: "Old", id: "40:0", parent: null };
  const inFrame = main("Inside", "40:1", "kin", goneFrame);
  const icons = { type: "PAGE", id: "p2", name: "Parts", children: [] };
  const live = main("Live", "41:1", "klive", icons); icons.children = [live];
  const broken = main("Broken", "42:1", "kbroken", null);
  Object.defineProperty(broken, "children", { get() { throw new Error("Figma refused it"); } });
  const field = { ...box("Field", "COMPONENT", [inst("A", inFrame), inst("B", live), inst("C", broken), inst("D", main("Gone", "43:1", null, null))]), id: "1:1", componentPropertyDefinitions: {} };
  const page = { type: "PAGE", id: "p1", name: "Field", children: [field] }; field.parent = page;
  for (const pg of [page, icons]) { pg.findAll = (f) => pg.children.filter(f); pg.findAllWithCriteria = ({ types }) => pg.children.filter((n) => types.includes(n.type)); }
  const nodes = { "1:1": field, "40:1": inFrame, "41:1": live, "42:1": broken };
  const ff = { ...figma, root: { children: [page, icons] }, getNodeByIdAsync: async (id) => nodes[id] || null };
  const mk = () => vm.runInContext(src + "\n;({ collectComponents, met: () => [...remoteMet], said: () => unreadable })", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }));
  const part = mk();
  await part.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], pages: /^Field$/ });
  ok("a main inside a frame deleted with it is noted as deleted, a live one on a page this call does not walk is not, and a part call walks none", JSON.stringify(part.met().map(([k]) => k)) === '["kin","kbroken","43:1"]', JSON.stringify(part.met()));
  const run = mk();
  const whole = await run.collectComponents({ withIcons: false, previews: [], darkModes: async () => [], remote: [] });
  const said = run.said();
  ok("…a snapshot's run walks the one in the deleted frame as deleted, the live one once on its own page, never deleted", whole.find((c) => c.name === "Inside")?.orphan === true && whole.filter((c) => /Live$/.test(c.name)).length === 1 && !whole.find((c) => /Live$/.test(c.name)).orphan, JSON.stringify(whole.map((c) => [c.name, c.page, c.orphan])));
  ok("…a deleted main whose read throws is said in unreadable on the page Deleted from the file and left out, the run carried on", !whole.some((c) => c.name === "Broken") && said.some((x) => x.name === "Broken" && x.page === "Deleted from the file" && /deleted component left unread: Figma refused it/.test(x.reason)), JSON.stringify(said));
  ok("…one met but gone says the page Deleted from the file", said.some((x) => x.name === "43:1" && x.page === "Deleted from the file"), JSON.stringify(said));
}
// The capabilities the walk reads, one row each: [id, the layer that states it, what its record holds, by path; undefined:
// no such field]. A row's Figma property and values are its capability's own (capabilities.json, `figma`), its page there
// the source of what is expected, said where a row fails; a value the row adds is said beside it. Each layer is walked twice.
{
  const caps = new Map();
  const collect = (x) => { if (!x || typeof x !== "object") return; if (x.id && "figma" in x) caps.set(x.id, x); else Object.values(x).forEach(collect); };
  collect(JSON.parse(readFileSync(fileURLToPath(new URL("../../../tools/component-contract/capabilities.json", import.meta.url)), "utf8")));
  // (each row's Figma words with the field that takes them; none, a number or a structure, is walked once as the row makes it)
  const stated = (id) => { const { figma, rows } = caps.get(id), named = rows.flatMap(([f]) => (f && typeof f === "object" ? Object.entries(f).map(([p, v]) => [v, p]) : [[f, figma[0]?.field]])).filter(([v]) => typeof v === "string"); return named.length ? [...new Map(named.map((x) => [x.join(), x])).values()] : [[]]; };
  const at = (o, path) => path.split(".").reduce((x, k) => (x === undefined || x === null ? undefined : x[k]), o);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const black = { r: 0, g: 0, b: 0 }, white = { r: 1, g: 1, b: 1 }, red = { r: 1, g: 0, b: 0 };
  const paint = (color, more) => ({ type: "SOLID", visible: true, opacity: 1, blendMode: "NORMAL", color, ...more });
  const layer = (more) => ({ ...box("Part", "FRAME"), ...more });
  const flow = (more) => ({ ...row(null, "NO_WRAP"), ...more });
  const inside = (parent, more) => { const c = layer(more); parent.children = [c]; c.parent = parent; return parent; };
  const grid = (more) => flow({ layoutMode: "GRID", gridColumnCount: 3, gridRowCount: 2, gridColumnGap: 0, gridRowGap: 0, gridColumnSizes: [], gridRowSizes: [], ...more });
  const cell = { gridRowAnchorIndex: 0, gridColumnAnchorIndex: 0, gridRowSpan: 1, gridColumnSpan: 1, gridChildHorizontalAlign: "AUTO", gridChildVerticalAlign: "AUTO" };
  const words = (more) => ({ ...box("Words", "TEXT"), characters: "One two", textStyleId: "", textAlignHorizontal: "LEFT", textAlignVertical: "TOP", fontSize: 16, fontName: { family: "Inter", style: "Regular" }, ...more });
  const stroked = (more) => layer({ strokes: [paint(red)], strokeWeight: 2, strokeAlign: "INSIDE", ...more });
  // (the identity transform runs a gradient left to right: CSS 90deg, "to right", MDN linear-gradient())
  const gradient = (type, more) => ({ type, visible: true, opacity: 1, blendMode: "NORMAL", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { ...black, a: 1 } }, { position: 1, color: { ...white, a: 1 } }], ...more });
  const stops = [{ position: 0, color: "#000000" }, { position: 1, color: "#ffffff" }];
  const shadow = (more) => ({ type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { ...black, a: 0.25 }, offset: { x: 1, y: 2 }, radius: 4, spread: 3, showShadowBehindNode: false, ...more });
  // (black at a quarter, CSS Color 4's rgb(r g b / a))
  const cast = { "effectLayers.0.type": "DROP_SHADOW", "effectLayers.0.x": 1, "effectLayers.0.y": 2, "effectLayers.0.blur": 4, "effectLayers.0.spread": 3, "effectLayers.0.color": "rgb(0 0 0 / 0.25)" };
  const wasVariable = figma.variables.getVariableByIdAsync;
  figma.variables.getVariableByIdAsync = async (id) => (id === "V:stop" ? { id, name: "Accent", key: "k-stop", variableCollectionId: "C:stop", resolvedType: "COLOR", valuesByMode: {} } : null);
  const rows = [
    // covers walk: layout-none
    ["layout-none", (v, p) => inside(layer({ [p]: v }), { x: 12, y: 7 }), () => ({ layout: undefined, "children.0.x": 12, "children.0.y": 7 })],
    // covers walk: grid-track-sizes
    ["grid-track-sizes", () => grid({ gridColumnSizes: [{ type: "FIXED", value: 80 }, { type: "FLEX", value: 2 }, { type: "HUG" }], gridRowSizes: [{ type: "FIXED", value: 40 }, { type: "HUG" }] }),
      () => ({ "grid.columnSizes": [{ type: "FIXED", value: 80 }, { type: "FLEX", value: 2 }, { type: "HUG" }], "grid.rowSizes": [{ type: "FIXED", value: 40 }, { type: "HUG" }] })],
    // covers walk: grid-child-span
    ["grid-child-span", () => inside(grid(), { ...cell, gridRowSpan: 2, gridColumnSpan: 3 }), () => ({ "children.0.cell.rowSpan": 2, "children.0.cell.columnSpan": 3 })],
    // (AUTO is Figma's default alignment, left out)
    // covers walk: grid-child-align
    ["grid-child-align", (v) => inside(grid(), { ...cell, gridChildHorizontalAlign: v, gridChildVerticalAlign: "MAX" }), (v) => ({ "children.0.cell.alignX": v === "AUTO" ? undefined : v, "children.0.cell.alignY": "MAX" })],
    // covers walk: item-spacing-auto
    ["item-spacing-auto", (v, p) => flow({ [p]: v }), (v) => ({ align: v + "/MIN" })],
    // covers walk: main-align-start-center-end
    ["main-align-start-center-end", (v, p) => flow({ [p]: v }), (v) => ({ align: v + "/MIN" })],
    // covers walk: main-align-space-evenly
    ["main-align-space-evenly", (v, p) => flow({ [p]: v }), (v) => ({ align: v + "/MIN" })],
    // covers walk: main-align-space-around
    ["main-align-space-around", (v, p) => flow({ [p]: v }), (v) => ({ align: v + "/MIN" })],
    // covers walk: cross-align
    ["cross-align", (v, p) => flow({ [p]: v }), (v) => ({ align: "MIN/" + v })],
    // covers walk: cross-align-baseline
    ["cross-align-baseline", (v, p) => flow({ [p]: v }), (v) => ({ align: "MIN/" + v })],
    // covers walk: wrap
    ["wrap", (v, p) => flow({ [p]: v }), (v) => ({ wrap: v === "WRAP" })],
    // covers walk: negative-gap
    ["negative-gap", () => flow({ itemSpacing: -8 }), () => ({ gap: -8 })],
    // covers walk: size-fill-main
    ["size-fill-main", () => inside(flow(), { layoutSizingHorizontal: "FILL", layoutSizingVertical: "FIXED", layoutGrow: 1 }), () => ({ "children.0.sizing": "FILL/FIXED" })],
    // (a STRETCH layer of a row reads layoutSizingVertical FILL, the capability's own words for it)
    // covers walk: size-fill-cross
    ["size-fill-cross", (v, p) => inside(flow(), { [p]: v, layoutSizingHorizontal: "FIXED", layoutSizingVertical: "FILL" }), () => ({ "children.0.sizing": "FIXED/FILL" })],
    // covers walk: max-width
    ["max-width", () => layer({ maxWidth: 320, maxHeight: 90, minWidth: null, minHeight: null }), () => ({ maxWidth: 320, maxHeight: 90 })],
    // covers walk: fill-in-grid
    ["fill-in-grid", () => inside(grid(), { ...cell, layoutSizingHorizontal: "FILL", layoutSizingVertical: "FILL" }), () => ({ "children.0.sizing": "FILL/FILL", "children.0.cell.row": 0 })],
    // covers walk: text-autoresize-width-height
    ["text-autoresize-width-height", (v, p) => words({ [p]: v }), (v) => ({ textAutoResize: v })],
    // covers walk: text-autoresize-height
    ["text-autoresize-height", (v, p) => words({ [p]: v }), (v) => ({ textAutoResize: v })],
    // covers walk: text-autoresize-none
    ["text-autoresize-none", (v, p) => words({ [p]: v }), (v) => ({ textAutoResize: v })],
    // covers walk: text-autoresize-truncate
    ["text-autoresize-truncate", (v, p) => words({ [p]: v }), (v) => ({ textAutoResize: v })],
    // covers walk: absolute-in-auto-layout
    ["absolute-in-auto-layout", (v, p) => inside(flow(), { [p]: v, x: 5, y: 6 }), () => ({ "children.0.absolute": true, "children.0.x": 5, "children.0.y": 6 })],
    // covers walk: position-xy
    ["position-xy", () => inside(layer(), { x: -3, y: 21 }), () => ({ "children.0.x": -3, "children.0.y": 21 })],
    // (pinned left and top is Figma's default, left out where both are: said here beside an axis that is not)
    // covers walk: constraint-min
    ["constraint-min", (v) => inside(layer(), { constraints: { horizontal: v, vertical: "MAX" } }), (v) => ({ "children.0.constraints": v + "/MAX" })],
    // covers walk: constraint-max
    ["constraint-max", (v) => inside(layer(), { constraints: { horizontal: v, vertical: v } }), (v) => ({ "children.0.constraints": v + "/" + v })],
    // covers walk: constraint-center
    ["constraint-center", (v) => inside(layer(), { constraints: { horizontal: v, vertical: v } }), (v) => ({ "children.0.constraints": v + "/" + v })],
    // covers walk: constraint-scale
    ["constraint-scale", (v) => inside(layer(), { constraints: { horizontal: v, vertical: v } }), (v) => ({ "children.0.constraints": v + "/" + v })],
    // covers walk: clips-content
    ["clips-content", () => layer({ clipsContent: true }), () => ({ clips: true })],
    // covers walk: instance-scale
    ["instance-scale", () => ({ ...box("Placed", "INSTANCE"), scaleFactor: 1.5, getMainComponentAsync: async () => null, componentProperties: {}, overrides: [] }), () => ({ scaleFactor: 1.5 })],
    // covers walk: fill-solid
    ["fill-solid", () => layer({ fills: [paint(red)] }), () => ({ fills: ["#ff0000"] })],
    // covers walk: fill-linear
    ["fill-linear", (v) => layer({ fills: [gradient(v)] }), (v) => ({ "fills.0.type": v, "fills.0.angle": 90, "fills.0.stops": stops })],
    // covers walk: fill-radial
    ["fill-radial", (v) => layer({ fills: [gradient(v)] }), (v) => ({ "fills.0.type": v, "fills.0.transform": [[1, 0, 0], [0, 1, 0]], "fills.0.stops": stops })],
    // covers walk: fill-angular
    ["fill-angular", (v) => layer({ fills: [gradient(v)] }), (v) => ({ "fills.0.type": v, "fills.0.transform": [[1, 0, 0], [0, 1, 0]], "fills.0.stops": stops })],
    // covers walk: fill-diamond
    ["fill-diamond", (v) => layer({ fills: [gradient(v)] }), (v) => ({ "fills.0.type": v, "fills.0.transform": [[1, 0, 0], [0, 1, 0]], "fills.0.stops": stops })],
    // covers walk: fill-image-fill
    ["fill-image-fill", (v, p) => layer({ fills: [{ type: "IMAGE", visible: true, opacity: 1, imageHash: "h", [p]: v }] }), (v) => ({ fills: ["IMAGE:" + v] })],
    // covers walk: fill-image-fit
    ["fill-image-fit", (v, p) => layer({ fills: [{ type: "IMAGE", visible: true, opacity: 1, imageHash: "h", [p]: v }] }), (v) => ({ fills: ["IMAGE:" + v] })],
    // covers walk: fill-multiple
    ["fill-multiple", () => layer({ fills: [paint(red), paint(white)] }), () => ({ fills: ["#ff0000", "#ffffff"] })],
    // covers walk: fill-visible
    ["fill-visible", () => layer({ fills: [paint(red, { visible: false }), paint(white)] }), () => ({ fills: ["#ffffff"] })],
    // covers walk: text-fill
    ["text-fill", () => words({ fills: [paint(red)] }), () => ({ fills: ["#ff0000"] })],
    // covers walk: bound-gradient-stop
    ["bound-gradient-stop", () => layer({ fills: [gradient("GRADIENT_LINEAR", { gradientStops: [{ position: 0, color: { ...black, a: 1 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "V:stop" } } }, { position: 1, color: { ...white, a: 1 } }] })] }),
      () => ({ "fills.0.stops": [{ position: 0, color: "Accent" }, { position: 1, color: "#ffffff" }] })],
    // covers walk: stroke-center
    ["stroke-center", (v, p) => stroked({ [p]: v }), (v) => ({ strokeAlign: v })],
    // covers walk: stroke-outside
    ["stroke-outside", (v, p) => stroked({ [p]: v }), (v) => ({ strokeAlign: v })],
    // covers walk: stroke-weight
    ["stroke-weight", () => stroked({ strokeWeight: 3 }), () => ({ strokeSides: [3, 3, 3, 3] })],
    // covers walk: stroke-solid
    ["stroke-solid", () => stroked(), () => ({ strokes: ["#ff0000"] })],
    // covers walk: stroke-dash
    ["stroke-dash", () => stroked({ dashPattern: [6, 2] }), () => ({ dashed: [6, 2] })],
    // covers walk: stroke-multiple
    ["stroke-multiple", () => stroked({ strokes: [paint(red), paint(white)] }), () => ({ strokes: ["#ff0000", "#ffffff"] })],
    // covers walk: drop-shadow
    ["drop-shadow", () => layer({ effects: [shadow()] }), () => ({ effects: ["DROP_SHADOW:spread"], ...cast })],
    // covers walk: shadow-multiple
    ["shadow-multiple", () => layer({ effects: [shadow(), shadow({ radius: 9 })] }), () => ({ ...cast, "effectLayers.1.blur": 9, "effectLayers.2": undefined })],
    // covers walk: shadow-behind-node
    ["shadow-behind-node", () => layer({ effects: [shadow({ showShadowBehindNode: true })] }), () => ({ ...cast, "effectLayers.0.showShadowBehindNode": true })],
    // covers walk: shadow-blend
    ["shadow-blend", () => layer({ effects: [shadow({ blendMode: "MULTIPLY" })] }), () => ({ ...cast, "effectLayers.0.blendMode": "MULTIPLY" })],
    // covers walk: shadow-on-text
    ["shadow-on-text", () => words({ effects: [shadow()] }), () => ({ type: "TEXT", ...cast })],
    // covers walk: shadow-on-vector
    ["shadow-on-vector", () => ({ ...box("Glyph", "VECTOR"), effects: [shadow()] }), () => ({ type: "VECTOR", ...cast })],
    // covers walk: background-blur
    ["background-blur", () => layer({ effects: [{ type: "BACKGROUND_BLUR", visible: true, radius: 12, blurType: "NORMAL" }] }), () => ({ effects: ["BACKGROUND_BLUR"], "effectLayers.0.type": "BACKGROUND_BLUR", "effectLayers.0.blur": 12 })],
    // covers walk: opacity
    ["opacity", () => layer({ opacity: 0.4 }), () => ({ opacity: 0.4 })],
    // covers walk: blend-plus-lighter
    ["blend-plus-lighter", (v, p) => layer({ [p]: v }), (v) => ({ blendMode: v })],
    // covers walk: blend-plus-darker
    ["blend-plus-darker", (v, p) => layer({ [p]: v }), (v) => ({ blendMode: v })],
    // (top left, top right, bottom right, bottom left: the order of CSS's border-radius, MDN)
    // covers walk: radius-per-corner
    ["radius-per-corner", () => layer({ cornerRadius: Symbol("mixed"), topLeftRadius: 1, topRightRadius: 2, bottomRightRadius: 3, bottomLeftRadius: 4 }), () => ({ radius: [1, 2, 3, 4] })],
    // covers walk: corner-smoothing
    ["corner-smoothing", () => layer({ cornerRadius: 8, cornerSmoothing: 0.6 }), () => ({ radius: 8, smoothing: 0.6 })],
    // covers walk: radius-full
    ["radius-full", () => layer({ cornerRadius: 9999 }), () => ({ radius: 9999 })],
    // covers walk: line-height-px
    ["line-height-px", (v, p) => words({ lineHeight: { [p]: v, value: 24 } }), () => ({ lineHeight: "24" })],
    // covers walk: line-height-percent
    ["line-height-percent", (v, p) => words({ lineHeight: { [p]: v, value: 150 } }), () => ({ lineHeight: "150%" })],
    // covers walk: letter-spacing-px
    ["letter-spacing-px", (v, p) => words({ letterSpacing: { [p]: v, value: 0.5 } }), () => ({ letterSpacing: "0.5" })],
    // covers walk: letter-spacing-percent
    ["letter-spacing-percent", (v, p) => words({ letterSpacing: { [p]: v, value: -2 } }), () => ({ letterSpacing: "-2%" })],
    // covers walk: align-left-center-right
    ["align-left-center-right", (v, p) => words({ [p]: v }), (v) => ({ textAlign: v })],
    // covers walk: align-justified
    ["align-justified", (v, p) => words({ [p]: v }), (v) => ({ textAlign: v })],
    // (TOP is Figma's default, left out)
    // covers walk: align-vertical
    ["align-vertical", (v, p) => words({ [p]: v }), (v) => ({ textAlignVertical: v === "TOP" ? undefined : v })],
    // covers walk: truncation-ending
    ["truncation-ending", (v, p) => words({ [p]: v }), (v) => ({ truncate: v })],
    // covers walk: max-lines
    ["max-lines", () => words({ textTruncation: "ENDING", maxLines: 3 }), () => ({ truncate: "ENDING", maxLines: 3 })],
    // covers walk: case-upper
    ["case-upper", (v, p) => words({ [p]: v }), (v) => ({ textCase: v, text: "One two" })],
    // covers walk: case-lower
    ["case-lower", (v, p) => words({ [p]: v }), (v) => ({ textCase: v, text: "One two" })],
    // covers walk: case-title
    ["case-title", (v, p) => words({ [p]: v }), (v) => ({ textCase: v, text: "One two" })],
    // covers walk: case-small-caps
    ["case-small-caps", (v, p) => words({ [p]: v }), (v) => ({ textCase: v, text: "One two" })],
    // covers walk: case-small-caps-forced
    ["case-small-caps-forced", (v, p) => words({ [p]: v }), (v) => ({ textCase: v, text: "One two" })],
    // covers walk: decoration-strikethrough
    ["decoration-strikethrough", (v, p) => words({ [p]: v }), (v) => ({ textDecoration: v })],
    // covers walk: paragraph-spacing
    ["paragraph-spacing", () => words({ paragraphSpacing: 12 }), () => ({ paragraphSpacing: 12 })],
    // covers walk: auto-layout-frame
    ["auto-layout-frame", () => flow({ paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 4 }), () => ({ type: "FRAME", layout: "HORIZONTAL", pad: [1, 2, 3, 4], gap: 8 })],
    // covers walk: group
    ["group", () => { const g = box("Pair", "GROUP", [box("One", "FRAME"), box("Two", "FRAME")]); delete g.layoutMode; return g; }, () => ({ type: "GROUP", layout: undefined, "children.0.name": "One", "children.1.name": "Two" })],
    // (a hidden layer is not drawn, so not walked; the place of the one after it still counts it)
    // covers walk: hidden-layer
    ["hidden-layer", () => layer({ children: [box("Off", "FRAME", [], false), box("On", "FRAME")] }), () => ({ "children.0.name": "On", "children.0.index": 1, "children.1": undefined })],
  ];
  for (const [id, make, expected] of rows) {
    const wrong = [];
    for (const [v, prop] of stated(id)) {
      const got = await walk(make(v, prop), 0), again = await walk(make(v, prop), 0);
      if (!same(got, again)) wrong.push(`${v || id}: two walks of one layer differ`);
      for (const [path, want] of Object.entries(expected(v))) if (!same(at(got, path), want)) wrong.push(`${v || id}: ${path} is ${JSON.stringify(at(got, path))}, not ${JSON.stringify(want)}`);
    }
    ok(`the walk records ${id} (${JSON.stringify(caps.get(id).figma)})`, !wrong.length, wrong.join("\n") + "\n" + caps.get(id).source);
  }
  figma.variables.getVariableByIdAsync = wasVariable;

  // A set of variants, one a state: each kept under its own name with what it alone draws. The states' names are their
  // capabilities' ids', and the walk reads none of them for its meaning.
  const states = Object.fromEntries(["state-hover", "state-pressed", "state-focus", "state-disabled", "state-checked"].map((id) => [id, id[6].toUpperCase() + id.slice(7)]));
  const names = ["Rest", ...Object.values(states)], shade = (i) => ({ r: i / 5, g: 0, b: 0 });
  const readSet = async () => {
    const set = { type: "COMPONENT_SET", name: "Chip", id: "90:1", width: 100, height: 40, boundVariables: {}, componentPropertyDefinitions: { State: { type: "VARIANT", defaultValue: "Rest", variantOptions: names } },
      children: names.map((s, i) => ({ ...box("State=" + s, "COMPONENT", [{ ...box(s === states["state-hover"] ? "Mark on" : "Mark", "FRAME"), id: `90:${i + 20}` }]), id: `90:${i + 2}`, fills: [paint(shade(i))], componentPropertyDefinitions: {} })) };
    for (const c of set.children) c.parent = set;
    const page = { type: "PAGE", name: "Chip", children: [set] };
    set.parent = page; page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((x) => types.includes(x.type));
    figma.root = { children: [page] };
    freshLookups();
    return (await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }))[0];
  };
  const chip = await readSet(), again = await readSet();
  ok("a set read twice records the same", same(chip, again));
  // covers walk: variant
  ok("a set records its variant property's options, and each variant by its value", same(chip.props.State, names) && same(chip.variants.map((v) => v.name), names.map((s) => "State=" + s)), JSON.stringify(chip));
  // (red at i fifths, i × 51 in hex)
  const drawn = (id) => { const i = names.indexOf(states[id]); return same((chip.variants.find((v) => v.name === "State=" + states[id]) || {}).fills, ["#" + (i * 51).toString(16).padStart(2, "0") + "0000"]); };
  // covers walk: state-hover state-pressed state-focus state-disabled state-checked
  ok("a state drawn as a variant is recorded with the fill it alone has", Object.keys(states).every(drawn), JSON.stringify(chip.variants));
  // covers walk: pointer-name
  ok("a layer a pointer state renames is recorded by its name there, and by the rest's at rest, one place in both", same(chip.variants.slice(0, 2).map((v) => [v.children.length, v.children[0].name, v.children[0].index]), [[1, "Mark", 0], [1, "Mark on", 0]]), JSON.stringify(chip.variants.slice(0, 2)));

  // The variables: a value is Figma's own (VariableValue: a string, a number, a MotionEasing), and so are its scopes, its
  // code names and whether publishing hides it.
  const coll = { id: "C:1", name: "Base", key: "kc", modes: [{ modeId: "m", name: "Only" }], defaultModeId: "m", variableIds: ["V:1", "V:2", "V:3"], hiddenFromPublishing: false };
  const variable = (id, name, resolvedType, value, more) => ({ id, name, key: "k" + id, resolvedType, scopes: [], variableCollectionId: "C:1", valuesByMode: { m: value }, hiddenFromPublishing: false, codeSyntax: {}, description: "", ...more });
  const vars = [variable("V:1", "Face", "STRING", "Inter", { scopes: ["FONT_FAMILY", "TEXT_CONTENT"], codeSyntax: { WEB: "--face", ANDROID: "face", iOS: "Face" }, hiddenFromPublishing: true }),
    variable("V:2", "Ease", "EASING", { type: "EASE_OUT" }), variable("V:3", "Time", "TIMING", 0.2)];
  const readVars = async () => {
    const ff = { root: { name: "Lib", children: [{ type: "PAGE", name: "P", children: [], findAll: () => [], findAllWithCriteria: () => [] }], getPluginData: () => "", findAllWithCriteria: () => [] }, fileKey: "K",
      variables: { getLocalVariablesAsync: async () => vars, getLocalVariableCollectionsAsync: async () => [coll], getVariableByIdAsync: async (id) => vars.find((v) => v.id === id) || null, getVariableCollectionByIdAsync: async () => coll },
      getLocalTextStylesAsync: async () => [], getLocalPaintStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [], getStyleByIdAsync: async () => null };
    return (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }))).collections.Base;
  };
  const base = await readVars();
  ok("a collection read twice records the same", same(base, await readVars()));
  // covers walk: var-string
  ok("a STRING variable keeps its words", at(base, "values.Only.Face") === "Inter", JSON.stringify(base));
  // covers walk: var-easing-timing
  ok("an EASING variable keeps its curve and a TIMING one its number", same(at(base, "values.Only.Ease"), { type: "EASE_OUT" }) && at(base, "values.Only.Time") === 0.2, JSON.stringify(base));
  // covers walk: var-scopes
  ok("a variable keeps its scopes", same(at(base, "scopes.Face"), ["FONT_FAMILY", "TEXT_CONTENT"]), JSON.stringify(base));
  // covers walk: var-code-syntax
  ok("a variable keeps its name in code, a platform each", same(at(base, "codeSyntax.Face"), { WEB: "--face", ANDROID: "face", iOS: "Face" }), JSON.stringify(base));
  // covers walk: var-hidden
  ok("a variable hidden from publishing is said, and no other", same(base.hidden, ["Face"]), JSON.stringify(base));
}
// 0.145.0: twelve facts of a layer the walk dropped, each under Figma's own name and value (@figma/plugin-typings 1.142.0),
// and none on a layer that lacks it: every absence below is a layer Figma gives at its default, or with no such property
{
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ink = [{ type: "SOLID", visible: true, color: { r: 0, g: 0, b: 0 } }], mixed = Symbol("mixed");
  const on = (extra, type = "FRAME") => walk({ ...box("Layer", type), ...extra }, 1);
  const words = (extra) => ({ ...box("Words", "TEXT"), characters: "Read more", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 14, fontName: { family: "Inter", style: "Regular" }, ...extra });
  const gridOf = async (extra) => (await walk({ ...row(null, "NO_WRAP"), layoutMode: "GRID", gridColumnCount: 2, gridRowCount: 1, gridColumnGap: 0, gridRowGap: 0, gridColumnSizes: [], gridRowSizes: [], ...extra }, 1)).grid;
  const auto = await gridOf({ gridAutoTracks: "ROWS", gridItemsPositioning: "ROW_AUTO_FLOW" }), plain = await gridOf({ gridAutoTracks: "NONE", gridItemsPositioning: "MANUAL" });
  // covers walk: grid-auto-tracks
  ok("a grid that adds its own rows says so; one that does not, or an API that does not say, records nothing", auto.gridAutoTracks === "ROWS" && !("gridAutoTracks" in plain) && !("gridAutoTracks" in await gridOf({})), JSON.stringify(auto));
  // covers walk: grid-auto-flow
  ok("a grid whose layers flow into its cells says so; one placed by hand records nothing", auto.gridItemsPositioning === "ROW_AUTO_FLOW" && !("gridItemsPositioning" in plain) && !("gridItemsPositioning" in await gridOf({})), JSON.stringify(auto));

  const lines = async (v, wrap) => (await walk({ ...row(null, wrap), counterAxisAlignContent: v }, 1)).counterAxisAlignContent;
  // covers walk: align-content
  ok("wrapped lines spread over the frame are recorded; at AUTO, or where nothing wraps, nothing is", await lines("SPACE_BETWEEN") === "SPACE_BETWEEN" && await lines("AUTO") === undefined && await lines("SPACE_BETWEEN", "NO_WRAP") === undefined && await lines(undefined) === undefined);

  // covers walk: aspect-ratio
  ok("a locked ratio is recorded, and none on a layer with none", eq((await on({ targetAspectRatio: { x: 16, y: 9 } })).targetAspectRatio, { x: 16, y: 9 }) && !("targetAspectRatio" in await on({ targetAspectRatio: null })));

  // (4 is Figma's default: its REST API gives strokeMiterAngle "By default this is 28.96 degrees", figma/rest-api-spec
  // api_types.ts, and an SVG miter limit is 1 / sin(angle / 2))
  const miter = async (v, strokes = ink) => (await on({ strokes, strokeMiterLimit: v }, "VECTOR")).strokeMiterLimit;
  // covers walk: stroke-miter
  ok("a stroke's miter limit is recorded off Figma's default, never where no stroke is drawn", Math.round(1 / Math.sin((28.96 / 2) * Math.PI / 180)) === 4 && await miter(10) === 10 && await miter(1.5) === 1.5 && await miter(4) === undefined && await miter(10, []) === undefined);

  const was = figma.getStyleByIdAsync;
  figma.getStyleByIdAsync = async (id) => (id === "S:line" ? { id, name: "Border/default", type: "PAINT", remote: false } : null);
  const styled = await on({ strokes: ink, strokeStyleId: "S:line" }), lost = { ...box("Layer", "FRAME"), strokes: ink, strokeStyleId: "S:gone" }, lostRead = await walk(lost, 1);
  figma.getStyleByIdAsync = was;
  // covers walk: stroke-style
  ok("a stroke's colour style is recorded by name; one Figma does not give is said unread, and no style is no field", styled.strokeStyle === "Border/default" && !("strokeStyle" in await on({ strokes: ink, strokeStyleId: "" })) && !("strokeStyle" in lostRead) && eq(unrecorded(lost, lostRead), ["Layer.strokeStyleId"]), JSON.stringify([styled, lostRead, unrecorded(lost, lostRead)]));

  const custom = { widthProfile: "CUSTOM", variableWidthPoints: [{ position: 0, width: 0.25 }, { position: 1, width: 1 }] };
  const wide = async (v, strokes = ink) => (await on({ strokes, variableWidthStrokeProperties: v }, "VECTOR")).variableWidthStrokeProperties;
  // covers walk: stroke-variable-width
  ok("a stroke whose width varies keeps its profile and points", eq(await wide(custom), custom) && eq(await wide({ widthProfile: "WEDGE" }), { widthProfile: "WEDGE" }) && await wide(null) === undefined && await wide(custom, []) === undefined);

  const masks = await Promise.all(["ALPHA", "VECTOR", "LUMINANCE"].map((maskType) => on({ isMask: true, maskType })));
  const unmasked = await on({ isMask: false, maskType: "LUMINANCE" });
  // covers walk: mask
  ok("a mask says which kind it is; a layer that masks nothing says neither", eq(masks.map((m) => [m.mask, m.maskType]), [[true, "ALPHA"], [true, "VECTOR"], [true, "LUMINANCE"]]) && !("mask" in unmasked) && !("maskType" in unmasked) && !("maskType" in await on({ isMask: true })));

  const columns = { pattern: "COLUMNS", alignment: "STRETCH", gutterSize: 16, count: 12, offset: 24, visible: true, color: { r: 1, g: 0, b: 0, a: 0.1 } }, squares = { pattern: "GRID", sectionSize: 8, visible: false };
  // covers walk: layout-grids
  ok("a frame's layout grids are recorded as Figma lists them, hidden ones too, and an empty list is none", eq((await on({ layoutGrids: [columns, squares] })).layoutGrids, [columns, squares]) && !("layoutGrids" in await on({ layoutGrids: [] })));
  ok("…an Auto count, Infinity in Figma, survives being stored as JSON", eq(JSON.parse(JSON.stringify((await on({ layoutGrids: [{ ...columns, count: Infinity }] })).layoutGrids))[0].count, "Infinity"));

  const text = (extra) => walk(words(extra), 1);
  // covers walk: leading-trim
  ok("a text trimmed to its capitals says so", (await text({ leadingTrim: "CAP_HEIGHT" })).leadingTrim === "CAP_HEIGHT" && !("leadingTrim" in await text({ leadingTrim: "NONE" })));
  // covers walk: opentype
  ok("a text's OpenType features off their default are recorded, on or off", eq((await text({ openTypeFeatures: { CALT: false, TNUM: true } })).openTypeFeatures, { CALT: false, TNUM: true }) && !("openTypeFeatures" in await text({ openTypeFeatures: {} })));
  // covers walk: hyperlink
  ok("a text's link is recorded, a web address or a layer", eq((await text({ hyperlink: { type: "URL", value: "https://example.com/" } })).hyperlink, { type: "URL", value: "https://example.com/" }) && eq((await text({ hyperlink: { type: "NODE", value: "1:2" } })).hyperlink, { type: "NODE", value: "1:2" }) && !("hyperlink" in await text({ hyperlink: null })));
  const parts = words({ leadingTrim: mixed, openTypeFeatures: mixed, hyperlink: mixed }), read = await walk(parts, 1);
  ok("…and where parts of a text differ in one of the three, it is said unread, never one part's value", !("leadingTrim" in read) && !("openTypeFeatures" in read) && !("hyperlink" in read) && eq(unrecorded(parts, read), ["Words.leadingTrim", "Words.openTypeFeatures", "Words.hyperlink"]), JSON.stringify(unrecorded(parts, read)));
}
// 0.145.0: what a paint, an effect, a text, a prototype and an instance say that the walk dropped, each under Figma's own name
// and value (@figma/plugin-typings 1.142.0). A paint stays its one word while that says all of it. Each layer is walked twice.
{
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), mixed = Symbol("mixed"), black = { r: 0, g: 0, b: 0 }, half = { ...black, a: 0.5 };
  const twice = async (make) => { const a = await walk(make(), 1), b = await walk(make(), 1); assert.ok(eq(a, b), "two walks of one layer differ"); return a; };
  const on = (extra, type = "FRAME") => twice(() => ({ ...box("Layer", type), ...extra }));
  const said = async (extra, type = "FRAME") => { const l = { ...box("Layer", type), ...extra }; return unrecorded(l, await walk(l, 1)); };
  const paints = async (...fills) => (await on({ fills: fills.map((p) => ({ visible: true, opacity: 1, blendMode: "NORMAL", ...p })) })).fills;
  const wasVariable = figma.variables.getVariableByIdAsync;
  figma.variables.getVariableByIdAsync = async (id) => (/^V:/.test(id) ? { id, name: id.slice(2), key: id, variableCollectionId: "C:t", resolvedType: "COLOR", valuesByMode: { m: { r: 0, g: 0, b: 0, a: 1 } } } : null);
  const ink = { type: "SOLID", color: black, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "V:Ink" } } }, image = { type: "IMAGE", scaleMode: "FILL", imageHash: "h" };
  const ramp = (bound) => ({ type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { ...black, a: 1 }, ...(bound && { boundVariables: ink.boundVariables }) }, { position: 1, color: { ...black, a: 1 } }] });

  const [thinInk, thinImage, thinRamp, folded, plainRamp] = await paints({ ...ink, opacity: 0.4 }, { ...image, opacity: 0.4 }, { ...ramp(true), opacity: 0.4 }, { type: "SOLID", color: black, opacity: 0.4 }, { ...ramp(false), opacity: 0.4 });
  // covers walk: fill-opacity
  ok("a paint's opacity is kept where no colour holds it, an image's and a gradient's with a bound stop; an unbound colour holds it itself, and a bound one's is its variable's (figma-fact:bound-paint-opacity-is-its-variables)", thinInk === "Ink" && eq(thinImage, { type: "IMAGE", scaleMode: "FILL", opacity: 0.4 })
    && thinRamp.opacity === 0.4 && eq(thinRamp.stops.map((s) => s.color), ["Ink", "#000000"]) && folded === "rgb(0 0 0 / 0.4)" && !("opacity" in plainRamp) && plainRamp.stops[0].color === "rgb(0 0 0 / 0.4)", JSON.stringify([thinInk, thinImage, thinRamp, folded, plainRamp]));
  ok("…and a paint at full opacity is its one word, as before", eq(await paints(ink, image, { type: "SOLID", color: black }), ["Ink", "IMAGE:FILL", "#000000"]));
  // covers walk: fill-blend
  ok("a paint's own blend mode is kept, on a colour, an image and a gradient", eq((await paints({ ...ink, blendMode: "MULTIPLY" }, { ...image, blendMode: "SCREEN" }, { ...ramp(false), blendMode: "OVERLAY" })).map((p) => [p.type, p.color, p.blendMode]), [["SOLID", "Ink", "MULTIPLY"], ["IMAGE", undefined, "SCREEN"], ["GRADIENT_LINEAR", undefined, "OVERLAY"]]));
  ok("…on a stroke too", eq((await on({ strokes: [{ type: "SOLID", color: black, blendMode: "HUE" }], strokeWeight: 1 })).strokes, [{ type: "SOLID", color: "#000000", blendMode: "HUE" }]));

  // (the modes as the typings list them; PASS_THROUGH is what Figma gives a layer, the walk's DEFAULTS and rest-walk.mjs)
  const modes = "NORMAL DARKEN MULTIPLY COLOR_BURN LIGHTEN SCREEN COLOR_DODGE OVERLAY SOFT_LIGHT HARD_LIGHT DIFFERENCE EXCLUSION HUE SATURATION COLOR LUMINOSITY".split(" ");
  const blends = []; for (const blendMode of modes) blends.push((await on({ blendMode })).blendMode);
  // covers walk: blend-pass-through
  ok("a layer that passes its blending through leaves no word, and one set to Normal, which draws differently, says so", !("blendMode" in await on({ blendMode: "PASS_THROUGH" })) && (await on({ blendMode: "NORMAL" })).blendMode === "NORMAL" && eq(await said({ blendMode: "NORMAL" }), []));
  // (a layer with no word is one that passes through in a reading of 0.145.0 or later, and says nothing in an earlier one:
  // the reading carries its walk's release, `_meta.plugin`, and tools/snapshot/spec.cjs's releaseOf and versionLess read it)
  const { releaseOf, versionLess } = createRequire(import.meta.url)("../../../tools/snapshot/spec.cjs"), saysBlend = (plugin) => !versionLess(releaseOf({ _meta: { plugin } }) || "0", "0.145.0");
  ok("a reading by an earlier walk, which dropped Normal, is told from one with nothing to record by the release it carries", saysBlend(VERSION) && !saysBlend("0.144.1") && !saysBlend(undefined));
  // covers walk: blend-standard
  ok("each of the 16 blend modes CSS shares is recorded by its name", modes.length === 16 && eq(blends, modes), blends.join());

  const crop = [[0.5, 0, 0.25], [0, 0.4, 0.1]];
  // covers walk: fill-image-crop
  ok("a cropped image keeps the part it shows; one whose crop Figma does not give stays its word", eq(await paints({ ...image, scaleMode: "CROP", imageTransform: crop }, { ...image, scaleMode: "CROP" }), [{ type: "IMAGE", scaleMode: "CROP", imageTransform: crop }, "IMAGE:CROP"]));
  // covers walk: fill-image-tile
  ok("a tiled image keeps its scale", eq(await paints({ ...image, scaleMode: "TILE", scalingFactor: 0.5 }, { ...image, scaleMode: "TILE" }), [{ type: "IMAGE", scaleMode: "TILE", scalingFactor: 0.5 }, "IMAGE:TILE"]));
  // covers walk: image-filters image-filters-no-css
  ok("an image's filters off 0 are kept, and none where all are 0", eq(await paints({ ...image, filters: { exposure: 0.2, contrast: 0, tint: -1 } }, { ...image, filters: { exposure: 0 } }), [{ type: "IMAGE", scaleMode: "FILL", filters: { exposure: 0.2, tint: -1 } }, "IMAGE:FILL"]));
  const video = { type: "VIDEO", scaleMode: "FIT", videoHash: "v" };
  // covers walk: fill-video
  ok("a video keeps how it fits its box, and its filters are said unread", eq(await paints(video), [{ type: "VIDEO", scaleMode: "FIT" }]) && eq(await said({ fills: [{ ...video, filters: { tint: 1 } }] }), ["Layer.fills.filters"]) && eq(await said({ fills: [video] }), []));
  const pattern = { type: "PATTERN", sourceNodeId: "9:9", tileType: "HORIZONTAL_HEXAGONAL", scalingFactor: 0.5, spacing: { x: 4, y: 8 }, horizontalAlignment: "CENTER", verticalAlignment: "START" };
  // covers walk: fill-pattern
  ok("a pattern keeps its tiling, scale, spacing and alignment, and the layer it repeats is said unread", eq(await paints(pattern), [{ type: "PATTERN", tileType: "HORIZONTAL_HEXAGONAL", scalingFactor: 0.5, spacing: { x: 4, y: 8 }, horizontalAlignment: "CENTER", verticalAlignment: "START" }]) && eq(await said({ fills: [pattern] }), ["Layer.fills.sourceNodeId"]));
  // covers walk: fill-shader
  ok("a shader is recorded as one, and which and how it is set are said unread", eq(await paints({ type: "SHADER", id: "s1" }), ["SHADER"]) && eq(await said({ fills: [{ type: "SHADER", id: "s1", properties: { a: 1 } }] }), ["Layer.fills.id", "Layer.fills.properties"]));

  const wasRoot = figma.root, green = { type: "SOLID", color: { r: 0, g: 1, b: 0.25 } }, profile = async (documentColorProfile) => { figma.root = { children: [], documentColorProfile }; const p = await paints(green, { ...green, opacity: 0.5 }); figma.root = wasRoot; return p; };
  // covers walk: color-space
  ok("a colour of a Display P3 file says its space; one of an sRGB file, or of one older than profiles, is as before", eq(await profile("DISPLAY_P3"), ["color(display-p3 0 1 0.25)", "color(display-p3 0 1 0.25 / 0.5)"]) && eq(await profile("SRGB"), ["#00ff40", "rgb(0 255 64 / 0.5)"]) && eq(await profile("LEGACY"), await profile("SRGB")));

  const effect = async (e) => (await on({ effects: [{ visible: true, ...e }] })).effectLayers[0];
  // covers walk: progressive-blur
  ok("a progressive blur keeps where it starts, at what blur, and where it ends; an even one is as before", eq(await effect({ type: "LAYER_BLUR", blurType: "PROGRESSIVE", radius: 8, startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }), { type: "LAYER_BLUR", blur: 8, blurType: "PROGRESSIVE", startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } })
    && eq(await effect({ type: "LAYER_BLUR", blurType: "NORMAL", radius: 8 }), { type: "LAYER_BLUR", blur: 8 }));
  const noise = { type: "NOISE", color: half, blendMode: "NORMAL", noiseSize: 2, density: 0.5 };
  // covers walk: noise
  ok("a noise keeps its kind, size, density and colours, a size that differs by axis as both", eq(await effect({ ...noise, noiseType: "MONOTONE", noiseSizeVector: { x: 2, y: 2 } }), { type: "NOISE", noiseType: "MONOTONE", noiseSize: 2, density: 0.5, color: "rgb(0 0 0 / 0.5)", blendMode: "NORMAL" })
    && (await effect({ ...noise, noiseType: "DUOTONE", secondaryColor: { r: 1, g: 1, b: 1, a: 1 } })).secondaryColor === "#ffffff" && (await effect({ ...noise, noiseType: "MULTITONE", opacity: 0.3 })).opacity === 0.3 && eq((await effect({ ...noise, noiseSizeVector: { x: 2, y: 3 } })).noiseSize, { x: 2, y: 3 }));
  // covers walk: texture
  ok("a texture keeps its size, blur and whether it is cut to the shape, either way", eq(await effect({ type: "TEXTURE", noiseSize: 3, radius: 6, clipToShape: false }), { type: "TEXTURE", blur: 6, noiseSize: 3, clipToShape: false }));
  // covers walk: glass
  ok("a glass keeps its light, refraction, depth, dispersion and blur", eq(await effect({ type: "GLASS", lightIntensity: 0.7, lightAngle: 45, refraction: 0.2, depth: 10, dispersion: 0, radius: 5 }), { type: "GLASS", blur: 5, lightIntensity: 0.7, lightAngle: 45, refraction: 0.2, depth: 10, dispersion: 0 }));
  // covers walk: shader-effect
  ok("a shader effect is recorded as one, and which it is said unread", eq(await effect({ type: "SHADER", id: "s2" }), { type: "SHADER" }) && eq(await said({ effects: [{ type: "SHADER", visible: true, id: "s2" }] }), ["Layer.effects.id"]));

  const words = (extra) => ({ ...box("Words", "TEXT"), characters: "Read more", textStyleId: "", textAlignHorizontal: "LEFT", fontSize: 14, fontName: { family: "Inter", style: "Regular" }, ...extra });
  const text = (extra) => twice(() => words(extra));
  // covers walk: font-weight
  ok("a text with no style says its weight as a number beside its face's name; one whose weight Figma does not give says none", (await text({ fontWeight: 600 })).fontWeight === 600 && !("fontWeight" in await text({})));
  const runs = [{ start: 0, end: 4, fontSize: 20, fontName: { family: "Inter", style: "Bold" }, fontWeight: 700, hyperlink: null }, { start: 4, end: 9, fontSize: 14, fontName: { family: "Inter", style: "Regular" }, fontWeight: 400, hyperlink: { type: "URL", value: "https://example.com/" } }];
  const cut = (list) => (keys) => list.map((r) => Object.fromEntries(["start", "end", ...keys].map((k) => [k, r[k]])));
  const two = { fontSize: mixed, fontName: mixed, fontWeight: mixed, hyperlink: mixed, getStyledTextSegments: cut(runs) }, parts = await text(two);
  // covers walk: mixed-ranges
  ok("a text whose parts differ keeps each part with what it alone has, its link too, and nothing is said unread", eq(parts.styledTextSegments, [{ start: 0, end: 4, fontSize: 20, fontFamily: "Inter", fontStyle: "Bold", fontWeight: 700 }, { start: 4, end: 9, fontSize: 14, fontFamily: "Inter", fontStyle: "Regular", fontWeight: 400, hyperlink: { type: "URL", value: "https://example.com/" } }]) && !("fontSize" in parts) && eq(unrecorded(words(two), parts), []), JSON.stringify([parts, unrecorded(words(two), parts)]));
  ok("…and one face Figma reads as mixed, its parts all alike, is no list of parts", !("styledTextSegments" in await text({ fontName: mixed, getStyledTextSegments: cut(runs.map((r) => ({ ...r, fontName: runs[0].fontName }))) })));

  const fields = "fontFamily fontSize fontWeight lineHeight letterSpacing paragraphSpacing paragraphIndent".split(" "), alias = (name) => [{ type: "VARIABLE_ALIAS", id: "V:" + name }];
  const bound = { boundVariables: Object.fromEntries(fields.map((k) => [k, alias("Type " + k)])) };
  // covers walk: bound-text-fields
  ok("a text's own bound fields are recorded by their variables' names, a face's style apart from its weight", eq((await text(bound)).bindings, Object.fromEntries(fields.map((k) => [k, "Type " + k]))) && eq((await text({ boundVariables: { fontStyle: alias("Bold") } })).bindings, { fontStyle: "Bold" }) && !("bindings" in await text({})), JSON.stringify((await text(bound)).bindings));
  const split = words({ boundVariables: { fontSize: [...alias("One"), ...alias("Two")] } }), splitRead = await walk(split, 1);
  ok("…and one bound to two variables in two parts is said unread, never one of them", !("bindings" in splitRead) && eq(unrecorded(split, splitRead), ["Words.boundVariables.fontSize"]), JSON.stringify(unrecorded(split, splitRead)));

  const partly = words({ boundVariables: { fontSize: alias("One") }, getStyledTextSegments: () => [{ boundVariables: { fontSize: alias("One")[0] } }, { boundVariables: {} }] }), partlyRead = await walk(partly, 1);
  ok("…and one bound in a part alone, which Figma lists as the whole text's (figma-fact:part-bound-reads-as-bound), is said unread too", !("bindings" in partlyRead) && eq(unrecorded(partly, partlyRead), ["Words.boundVariables.fontSize"]), JSON.stringify([partlyRead, unrecorded(partly, partlyRead)]));
  // a variable font's axes, as Figma states them (FontName.variationSettings), on the text and on each of its parts; one the
  // family has and Figma leaves out (figma-fact:axes-beside-the-style-name) is null: no value stated
  const face = (variationSettings, more) => ({ family: "Inter", style: "Regular", ...more, variationSettings });
  const slanted = words({ fontName: mixed, getStyledTextSegments: cut([0, -10].map((slnt, i) => ({ start: i, end: i + 1, fontName: face({ slnt }) }))) }), slantedRead = await walk(slanted, 1);
  // covers walk: css-font-variation
  ok("parts that differ in a font axis alone each say their own, and nothing is said unread", eq((slantedRead.styledTextSegments || []).map((r) => r.variationSettings), [{ slnt: 0 }, { slnt: -10 }]) && eq(unrecorded(slanted, slantedRead), []), JSON.stringify([slantedRead, unrecorded(slanted, slantedRead)]));
  const oneFace = async (variationSettings, more) => { const n = words({ fontName: face(variationSettings), ...more }), o = await walk(n, 1); return [o.variationSettings, unrecorded(n, o)]; };
  ok("a text says every axis Figma states, in one order whatever Figma's, a styled one too; a static font's says none", eq([await oneFace({ wght: 400, slnt: -10 }), await oneFace({ slnt: -10 }, { textStyleId: "S:1" }), await oneFace({}), await oneFace(undefined)], [[{ slnt: -10, wght: 400 }, []], [{ slnt: -10 }, []], [undefined, []], [undefined, []]]), JSON.stringify([await oneFace({ wght: 400, slnt: -10 }), await oneFace({ slnt: -10 }, { textStyleId: "S:1" })]));
  ok("…and so does one face Figma reads as mixed", eq((await text({ fontName: mixed, getStyledTextSegments: cut([{ start: 0, end: 9, fontName: face({ slnt: -10 }) }]) })).variationSettings, { slnt: -10 }));
  { const was = figma.getFontFamilyVariationAxes; figma.getFontFamilyVariationAxes = (f) => { if (f === "Gone") throw new Error("unknown family"); return f === "Inter" ? ["opsz", "slnt", "wght"] : null; };
    try { ok("…an axis its family has and Figma states no value of is null, never a default; a family Figma does not know adds none", eq([(await oneFace({ slnt: 0, wght: 400 }))[0], (await oneFace({ slnt: 0 }, { fontName: face({ slnt: 0 }, { family: "Gone" }) }))[0]], [{ opsz: null, slnt: 0, wght: 400 }, { slnt: 0 }])); }
    finally { if (was) figma.getFontFamilyVariationAxes = was; else delete figma.getFontFamilyVariationAxes; } }

  // covers walk: css-fixed
  ok("a frame says how many of its layers stay put while it scrolls, and nothing where none does", (await on({ numberOfFixedChildren: 2 })).numberOfFixedChildren === 2 && !("numberOfFixedChildren" in await on({ numberOfFixedChildren: 0 })));
  // (constraints are read only of a layer no auto layout places, so one that stays put in an auto layout's flow lost its end)
  const stays = async (extra, frame) => {
    const f = { ...box("Screen"), layoutMode: "VERTICAL", numberOfFixedChildren: 1, ...frame }, l = { ...box("Bar"), id: "8:2", constraints: { horizontal: "STRETCH", vertical: "MAX" }, ...extra };
    f.children = [{ ...box("Body"), id: "8:1" }, l]; for (const c of f.children) c.parent = f;
    const o = await walk(l, 1); return [o.constraints, unrecorded(l, o)];
  };
  ok("a layer that stays put while its auto layout scrolls has the end it is pinned to named unread, where the walk does not record it", eq(await stays({}), [undefined, ["Bar.constraints"]]), JSON.stringify(await stays({})));
  ok("…recorded where it is placed by hand, and nothing said of one that scrolls or is pinned top left", eq([await stays({ layoutPositioning: "ABSOLUTE" }), await stays({}, { layoutMode: "NONE" }), await stays({}, { numberOfFixedChildren: 0 }), await stays({ constraints: { horizontal: "MIN", vertical: "MIN" } })], [["STRETCH/MAX", []], ["STRETCH/MAX", []], [undefined, []], [undefined, []]]));
  const pinned = { ...box("Screen"), numberOfFixedChildren: 2, overflowDirection: "VERTICAL", children: [["Body"], ["Bar"], ["Ghost", false]].map(([n, v = true], i) => ({ ...box(n, "FRAME", [], v), id: "8:" + i })) };
  for (const c of pinned.children) c.parent = pinned;
  // covers walk: css-fixed
  ok("the layers that stay put are the last ones, a hidden one counted, each marked itself", eq((await walk(pinned, 1)).children.map((c) => [c.name, c.scrollBehavior]), [["Body", undefined], ["Bar", "FIXED"]]));
  // (an instance's hidden layers are handed over only while the flag is off: the ids are read then, the mark never moved)
  {
    const inst = { ...box("Screen", "INSTANCE"), id: "8:9", numberOfFixedChildren: 2, overflowDirection: "VERTICAL" }, all = [["Body"], ["Bar"], ["Ghost", false]].map(([n, v = true], i) => ({ ...box(n, "FRAME", [], v), id: "I8:9;" + i, parent: inst }));
    Object.defineProperty(inst, "children", { get: () => (figma.skipInvisibleInstanceChildren ? all.filter((c) => c.visible) : all) });
    const was = figma.skipInvisibleInstanceChildren; figma.skipInvisibleInstanceChildren = true;
    const marks = []; for (const c of inst.children) { const o = await walk(c, 1, undefined, true); marks.push([c.name, o.scrollBehavior, unrecorded(c, o)]); }
    const kept = figma.skipInvisibleInstanceChildren;
    inst.numberOfFixedChildren = 4; const lost = await walk(all[0], 1, undefined, true), said4 = unrecorded(all[0], lost);
    figma.skipInvisibleInstanceChildren = was;
    // covers walk: css-fixed
    ok("a hidden layer that stays put inside an instance leaves the mark on the right one, found by its id, and the flag as it was", eq(marks, [["Body", undefined, []], ["Bar", "FIXED", []]]) && kept === true, JSON.stringify(marks));
    ok("…and where the frame counts more than it hands over, which ones is said unread", !("scrollBehavior" in lost) && eq(said4, ["Body.scrollBehavior"]), JSON.stringify([lost.scrollBehavior, said4]));
  }
  const scrolls = { overflowDirection: "VERTICAL", numberOfFixedChildren: 0 };
  ok("a scrolling auto layout's count of 0 is said unread, and no other 0 is", eq([await said({ ...scrolls, layoutMode: "VERTICAL" }), await said({ ...scrolls, layoutMode: "NONE" }), await said({ layoutMode: "VERTICAL", numberOfFixedChildren: 0 })], [["Layer.numberOfFixedChildren"], [], []]));
  // (sticky is in REST's answer alone, HasLayoutTrait's scrollBehavior: no property of @figma/plugin-typings 1.142.0 says it)
  const holds = async (extra) => { const n = { ...box("Screen"), overflowDirection: "VERTICAL", layoutMode: "NONE", children: [{ ...box("Head"), id: "8:1" }, { ...box("Body"), id: "8:2" }], ...extra }; for (const c of n.children) c.parent = n; return unrecorded(n, await walk(n, 1)); };
  ok("whether a scrolling frame's layers stick, which the plugin cannot read, is said once for the frame, and not where it does not scroll, holds nothing or REST says it", eq([await holds({}), await holds({ overflowDirection: "NONE" }), await holds({ children: [] }), await holds({ fixedChildrenStated: true })], [["Screen.children.scrollBehavior"], [], [], []]), JSON.stringify(await holds({})));
  // covers walk: bound-gradient-stop
  const fade = await walk({ ...box("Fade"), fills: [{ type: "GRADIENT_LINEAR", visible: true, opacity: 1, gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: "VARIABLE_ALIAS", id: "v:gone" } } }, { position: 1, color: { r: 1, g: 1, b: 1, a: 1 } }] }] }, 0);
  ok("a gradient's stop bound to a variable Figma does not answer is named by its id, as a paint is, never its value as if none were bound", eq(fade.fills[0].stops.map((x) => x.color), ["v:gone", "#ffffff"]), JSON.stringify(fade.fills));
  // (Figma's own layers have neither of REST's two words: not in @figma/plugin-typings 1.142.0, and none on a live layer)
  const strict = (n) => new Proxy(n, { get: (o, k) => { if (k === "scrollBehavior" || k === "fixedChildrenStated") throw new Error(`no such property '${k}'`); return o[k]; } });
  const live = strict({ ...box("Screen"), overflowDirection: "VERTICAL", layoutMode: "NONE", numberOfFixedChildren: 1 }); live.children = ["Body", "Bar"].map((n, i) => strict({ ...box(n), id: "8:" + i, parent: live }));
  const read = await walk(live, 1).then((o) => [o.children.map((c) => c.scrollBehavior), unrecorded(live, o)], String);
  // covers walk: css-fixed
  ok("a layer of Figma's own is never asked for the words REST alone has: which stay put is read from the count, whether one sticks said unread", eq(read, [[undefined, "FIXED"], ["Screen.children.scrollBehavior"]]), JSON.stringify(read));
  // covers walk: css-overflow-scroll
  ok("a frame says which way it scrolls, and nothing where it does not", eq(await Promise.all(["HORIZONTAL", "VERTICAL", "BOTH", "NONE"].map(async (overflowDirection) => (await on({ overflowDirection })).overflowDirection)), ["HORIZONTAL", "VERTICAL", "BOTH", undefined]));

  const documented = async (documentationLinks) => {
    const c = { ...box("Chip", "COMPONENT"), id: "95:1", description: "Filters a list.", documentationLinks, componentPropertyDefinitions: {} }, page = { type: "PAGE", name: "Chip", children: [c] };
    c.parent = page; page.findAll = (f) => page.children.filter(f); page.findAllWithCriteria = ({ types }) => page.children.filter((x) => types.includes(x.type));
    figma.root = { children: [page] }; freshLookups();
    const [read] = await collectComponents({ withIcons: false, previews: [], darkModes: async () => [] }); figma.root = wasRoot; return read;
  };
  const linked = await documented([{ uri: "https://example.com/chip" }]);
  // covers walk: description
  ok("a component keeps its description and its documentation links, none where it has none", linked.description === "Filters a list." && eq(linked.documentationLinks, [{ uri: "https://example.com/chip" }]) && !("documentationLinks" in await documented([])), JSON.stringify(linked));

  const go = { type: "NODE", destinationId: "4:4", navigation: "NAVIGATE", transition: { type: "DISSOLVE", easing: { type: "EASE_OUT" }, duration: 0.3 }, preserveScrollPosition: false }, reactions = [{ trigger: { type: "ON_CLICK" }, action: go, actions: [go] }, { trigger: { type: "AFTER_TIMEOUT", timeout: 2 }, actions: [{ type: "BACK" }] }];
  const { destinationId, ...kept } = go;
  // covers walk: reactions
  ok("a layer's prototype reactions keep their trigger and what they do, and the layer one leads to is said unread", eq((await on({ reactions })).reactions, [{ trigger: { type: "ON_CLICK" }, actions: [kept] }, { trigger: { type: "AFTER_TIMEOUT", timeout: 2 }, actions: [{ type: "BACK" }] }]) && eq(await said({ reactions }), ["Layer.reactions.destinationId"]) && eq(await said({ reactions: [reactions[1]] }), []) && !("reactions" in await on({ reactions: [] })), JSON.stringify([(await on({ reactions })).reactions, await said({ reactions })]));

  // what a pattern repeats and a reaction leads to, by a component's key or a layer's path, never an id (0.146.0)
  {
    const { layerPaths } = await import("../../../tools/snapshot/spec.cjs");
    const lay = (id, name, children = [], extra) => { const n = { ...box(name, "FRAME", children), id, ...extra }; for (const c of children) c.parent = n; return n; };
    const inner = lay("907:6", "Dot"), nest = lay("907:5", "Icon", [inner], { type: "INSTANCE" }), second = lay("907:4", "Dot"), group = lay("907:2", "Group", [lay("907:3", "Dot"), lay("907:9", "Dot", [], { visible: false }), second]), user = lay("907:7", "User");
    const comp = lay("907:1", "Card", [group, nest, user], { type: "COMPONENT", key: "card" }), other = lay("906:1", "Else", [lay("906:2", "Far")], { type: "COMPONENT", key: "else" });
    const set = { ...box("Tile", "COMPONENT_SET"), id: "905:1", key: "tiles" }, variant = { ...box("Size=S", "COMPONENT"), id: "905:2", key: "v", parent: set };
    const all = Object.fromEntries([comp, group, second, nest, inner, other, other.children[0], set, variant].map((n) => [n.id, n])), was = [figma.getNodeByIdAsync, figma.variables.getVariableCollectionByIdAsync];
    figma.getNodeByIdAsync = async (id) => all[id] || null;
    figma.variables.getVariableCollectionByIdAsync = async (id) => (id === "C:look" ? { id, name: "Look", modes: [{ modeId: "m:2", name: "Night" }] } : null);
    const read = async (extra) => { Object.assign(user, { fills: [], reactions: [], ...extra }); const o = await walk(user, 1); return [o, unrecorded(user, o)]; };
    const from = async (sourceNodeId) => { const [o, u] = await read({ fills: [{ ...pattern, visible: true, sourceNodeId }] }); return [o.fills[0].source, u]; };
    const want = [["907:4", { layer: "Group > Dot#2" }], ["906:1", { component: "else" }], ["905:2", { component: "tiles", variant: "Size=S" }], ["905:1", { component: "tiles" }], ["906:2", undefined], ["907:6", undefined], ["0:0", undefined]];
    // covers walk: fill-pattern
    for (const [id, source] of want) ok(`a pattern's source ${id} is ${source ? JSON.stringify(source) : "neither, and said unread"}`, eq(await from(id), [source, source ? [] : ["User.fills.sourceNodeId"]]), JSON.stringify(await from(id)));
    ok("…its path by spec.cjs's own layerPaths, letter for letter, never a second rule", src.includes("\n" + layerPaths.toString() + "\n"));
    // covers walk: reactions
    for (const [id, destination] of want) { const [o, u] = await read({ reactions: [{ trigger: null, actions: [{ type: "NODE", destinationId: id, navigation: "NAVIGATE" }] }] }), act = o.reactions[0].actions[0]; ok(`a reaction to ${id} names it the same way, or says it unread`, eq([act.destination, u], [destination, destination ? [] : ["User.reactions.destinationId"]]) && !("destinationId" in act), JSON.stringify([act, u])); }
    const [sets, unsaid] = await read({ reactions: [{ trigger: null, actions: [{ type: "SET_VARIABLE", variableId: "V:Open", variableValue: { type: "VARIABLE_ALIAS", value: { type: "VARIABLE_ALIAS", id: "V:Shut" } } }, { type: "SET_VARIABLE_MODE", variableCollectionId: "C:look", variableModeId: "m:2" }, { type: "NODE", destinationId: null, navigation: "NAVIGATE" }] }] });
    ok("a reaction's variables, collection and mode are named, and one that leads nowhere says so", eq([sets.reactions[0].actions, unsaid], [[{ type: "SET_VARIABLE", variable: "Open", variableValue: { type: "VARIABLE_ALIAS", value: { type: "VARIABLE_ALIAS", variable: "Shut" } } }, { type: "SET_VARIABLE_MODE", collection: "Look", mode: "Night" }, { type: "NODE", destination: null, navigation: "NAVIGATE" }], []]), JSON.stringify([sets.reactions, unsaid]));
    [figma.getNodeByIdAsync, figma.variables.getVariableCollectionByIdAsync] = was;
  }
  // covers walk: fill-visible
  ok("a fill switched off is kept apart from those painted, with its place in the list, and nothing where none is", await (async () => { const o = await on({ fills: [{ ...ink, visible: false }, { type: "SOLID", visible: true, color: black }] }); return eq(o.hiddenFills, [{ at: 0, paint: "Ink" }]) && o.fills.length === 1 && !("hiddenFills" in await on({ fills: [{ type: "SOLID", visible: true, color: black }] })); })());

  const solid = { type: "SOLID", visible: true, color: black }, placed = (own, main) => on({ componentProperties: {}, overrides: [], strokeWeight: 2, ...own, getMainComponentAsync: async () => ({ ...box("Chip", "COMPONENT"), id: "96:1", parent: { type: "PAGE", name: "Chip" }, ...main }) }, "INSTANCE");
  const emptied = await placed({ fills: [], strokes: [] }, { fills: [solid], strokes: [solid] }), hidden = await placed({ fills: [{ ...solid, visible: false }], strokes: [{ ...solid, visible: false }] }, { fills: [solid], strokes: [solid] }), bare = await placed({ fills: [], strokes: [] }, { fills: [], strokes: [] });
  // covers walk: instance-cleared
  ok("an instance that empties or hides its component's fill and stroke says it has none, its weights kept; one whose component has none says nothing", [emptied, hidden].every((o) => eq(o.fills, []) && eq(o.strokes, []) && eq(o.strokeSides, [2, 2, 2, 2])) && !("fills" in bare) && !("strokes" in bare), JSON.stringify([emptied, hidden, bare]));
  figma.variables.getVariableByIdAsync = wasVariable;
}
console.log(n + "/" + n + " passed");
