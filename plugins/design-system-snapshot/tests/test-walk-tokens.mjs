#!/usr/bin/env node
// node plugins/design-system-snapshot/tests/test-walk-tokens.mjs — what the snapshot records of a library's variables: each
// collection's modes and default, where an alias leads, and collections that share a name or a key; over walk-bench.mjs.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { ctx, noLayers, noneAsync, ok, passed, box } from "./walk-bench.mjs";
import { gives } from "../../../tools/shared/fixtures/answers.mjs";
const src = readFileSync(fileURLToPath(new URL("../code.js", import.meta.url)), "utf8");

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
  const page = { type: "PAGE", name: "Page", children: [], findAll: noLayers, findAllWithCriteria: noLayers };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
    variables: { getLocalVariablesAsync: noneAsync, getLocalVariableCollectionsAsync: async () => [theme, prim], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ Theme: theme, Primitives: prim })[id] || null },
    getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async () => null };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", c);
  // covers walk: var-modes
  ok("a collection records its default mode by name, not its first", t.collections.Theme.defaultMode === "Base" && t.collections.Primitives.defaultMode === "Two");
  // covers walk: var-alias
  // (0.151.0: the value stays, the default mode's, and beside it where it was read. Figma gives 1 on a layer that sets
  // Primitives to One, plugin-api.d.ts resolveForConsumer "the selected modes of each collection in the alias chain")
  const to = t.collections.Theme.aliasTo, grey = { id: "v2", collection: "Primitives", collectionId: "Primitives", modeId: "p-2", modes: 2, further: [] };
  ok("…and an alias into a collection without the mode reads its default mode, and says which variable, collection and mode it read", t.collections.Theme.values.Alt.Fg === 2 && t.collections.Theme.values.Base.Fg === 2 && JSON.stringify(to) === JSON.stringify({ Alt: { Fg: grey }, Base: { Fg: grey } }), JSON.stringify(to));
  // what a reader does with it: the entry whose id it names, the layer's mode there, the alias's name in it
  const onLayer = (modeId) => { const e = Object.values(t.collections).find((x) => x.id === to.Alt.Fg.collectionId); return e.values[e.modes.find((m) => e.modeIds[m] === modeId)][t.collections.Theme.alias.Alt.Fg]; };
  ok("…so a layer's own mode of that collection gives the value Figma draws there", onLayer("p-1") === 1 && onLayer("p-2") === 2);
  // (a mode is found as tools/tokens/modes.cjs pairs two collections' modes: the exact name first, else its slug)
  { const slugIn = vm.runInContext(src + "\n;modeSlug", vm.createContext({ figma: ff, console, setTimeout, clearTimeout })), { slug } = createRequire(import.meta.url)("../../../tools/tokens/modes.cjs");
    const names = ["Dark", "dark", "High contrast", "highContrast", "high-contrast", "-1", "- 1", "ÉTÉ", "🌮 Dark", "Default - 2", "Dark\uFE0F mode", "Dark \u{E0101}", "Da\u200Drk", "A\u180Bb", "!"];
    ok("the walk's slug of a mode answers as tools/tokens/modes.cjs's", JSON.stringify(names.map((n) => slugIn(n))) === JSON.stringify(names.map((n) => slug(n) || "")));
    const led = async (asked, held) => { const a = coll("Theme", [{ name: asked, modeId: "t-a" }], "t-a", ["v1"]), b = coll("Primitives", held.map((name, i) => ({ name, modeId: "p-" + (i + 1) })), "p-1", ["v2"]);
      vars.v2.valuesByMode = Object.fromEntries(held.map((_, i) => ["p-" + (i + 1), i + 1]));
      const [got, said] = await vm.runInContext(src + "\n;collectTokens().then((t) => [t.collections, boundUnread()])", vm.createContext({ figma: { ...ff, variables: { ...ff.variables, getLocalVariableCollectionsAsync: async () => [a, b], getVariableCollectionByIdAsync: async (id) => ({ Theme: a, Primitives: b })[id] || null } }, console, setTimeout, clearTimeout }));
      return [got.Theme.values[asked].Fg, got.Theme.aliasTo[asked].Fg.modeId, said.filter((x) => /mode/.test(x.name)).map((x) => [x.name, x.reason])]; };
    const all = [await led("HighContrast", ["Day", "High contrast"]), await led("dark", ["Day", "Dark"]), await led("High-contrast", ["Day", "high contrast", "High-contrast"]), await led("Dim", ["Day", "Night"])];
    ok("…an alias is read in the target's mode of that name whatever its case and separators, the exact name first", JSON.stringify(all) === JSON.stringify([[2, "p-2", []], [2, "p-2", []], [3, "p-3", []], [1, "p-1", []]]), JSON.stringify(all));
    const alike = await led("HighContrast", ["Day", "high contrast", "High-contrast"]);
    ok("…and of two modes the name fits alike neither is guessed: the default one's value, and both said, once", alike[0] === 1 && alike[1] === "p-1" && alike[2].length === 1 && /Primitives's mode HighContrast/.test(alike[2][0][0]) && /high contrast and High-contrast/.test(alike[2][0][1]), JSON.stringify(alike));
    vars.v2.valuesByMode = { "p-1": 1, "p-2": 2 }; }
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
  vars.c3.valuesByMode = { "p-1": link("r0"), "p-2": link("c0") };
  const led = (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: near, console, setTimeout, clearTimeout }))).collections.Primitives.aliasTo;
  ok("…and so does an alias: two variables of one name, each told by its collection and mode", JSON.stringify([led.One.Typed, led.Two.Typed]) === JSON.stringify([{ id: "r0", collection: "Primitives (remote)", collectionId: "Twin", modeId: "p-1", modes: 2, further: [] }, { id: "c0", collection: "Primitives", collectionId: "Primitives", modeId: "p-2", modes: 2, further: [] }]), JSON.stringify(led));
  ok("…and a part of another library's collection under a local one's name says which, as that collection's entry is named", JSON.stringify([apart.One.Both.color, apart.One.Both.opacity, apart.Two.Both.color]) === JSON.stringify([{ variable: "Teal", collection: "Primitives (remote)" }, by("Grey"), by("Teal")]), JSON.stringify(apart));
}

// 0.155.0: an alias says which collections of several modes its value crosses after the first: none, and the value holds in any mode there
{
  const coll = (id, n, ids) => ({ id, name: id, modes: Array.from({ length: n }, (_, i) => ({ name: `${id} ${i}`, modeId: `${id}-${i}` })), defaultModeId: `${id}-0`, variableIds: ids, isExtension: false });
  const cols = { Part: coll("Part", 1, ["a", "b"]), Mid: coll("Mid", 1, ["m", "l"]), Theme: coll("Theme", 2, ["t"]) }, link = (id) => ({ type: "VARIABLE_ALIAS", id });
  const v = (id, c, valuesByMode) => ({ id, name: id, key: `k${id}`, scopes: [], resolvedType: "FLOAT", variableCollectionId: c, valuesByMode });
  const vars = { a: v("a", "Part", { "Part-0": link("m") }), b: v("b", "Part", { "Part-0": link("l") }), m: v("m", "Mid", { "Mid-0": link("t") }), l: v("l", "Mid", { "Mid-0": 4 }), t: v("t", "Theme", { "Theme-0": 1, "Theme-1": 2 }) };
  const page = { type: "PAGE", name: "Page", children: [], findAll: noLayers, findAllWithCriteria: noLayers };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
    variables: { getLocalVariablesAsync: noneAsync, getLocalVariableCollectionsAsync: async () => Object.values(cols), getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => cols[id] || null },
    getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async () => null };
  const at = () => vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout })).then((t) => t.collections.Part.aliasTo["Part 0"]);
  const led = await at();
  // covers walk: var-alias
  ok("an alias says the collections of several modes its value crosses after the first, and none where the chain ends there", JSON.stringify([led.a.modes, led.a.further, led.b.modes, led.b.further]) === JSON.stringify([1, ["Theme"], 1, []]), JSON.stringify(led));
  delete vars.t;
  ok("…and says nothing of it where Figma does not give the chain's next variable", !("further" in (await at()).a));
}

// 0.103.0: the file's own lists are read once a run, by the tokens, the names collections share, a layer's collections
// and each lookup alike; a new run reads them again
{
  const coll = (id, variableIds) => ({ id, name: id === "c1" ? "Shades" : "Shades 2", modes: [{ name: "Base", modeId: "m" }], defaultModeId: "m", variableIds, isExtension: false });
  const one = coll("c1", ["v1"]), two = coll("c2", ["v2"]);
  const vars = { v1: { id: "v1", name: "pill-edge", key: "k1", scopes: [], variableCollectionId: "c1", valuesByMode: { m: 1 } }, v2: { id: "v2", name: "pill-edge", key: "k2", scopes: [], variableCollectionId: "c2", valuesByMode: { m: 2 } } };
  const calls = { vars: 0, cols: 0, byId: 0 };
  const page = { type: "PAGE", name: "Page", children: [], findAll: noLayers, findAllWithCriteria: noLayers };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => (calls.vars++, Object.values(vars)), getLocalVariableCollectionsAsync: async () => (calls.cols++, [one, two]), getVariableByIdAsync: async (id) => (calls.byId++, vars[id] || null), getVariableCollectionByIdAsync: async (id) => (calls.byId++, ({ c1: one, c2: two })[id] || null) },
    getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async () => null };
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
  const drawing = { type: "PAGE", name: "Round trip · Box", children: [], findAll: noLayers, findAllWithCriteria: () => { throw new Error("searched a drawing page"); } };
  const ff = { root: { name: "Lib", children: [page, drawing], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
    variables: { getLocalVariablesAsync: noneAsync, getLocalVariableCollectionsAsync: noneAsync, getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ s1: one, s2: two, s3: three })[id] || null },
    getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async (id) => (id === "S:e1" ? shadow : null) };
  const c = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", c);
  const sp = t.collections.Space;
  ok("two other libraries' collections under one name are both kept, the first bound first even when bound again after the second: the second's variables join, by mode name whatever its case, a name both hold counted once", !!sp && sp.values.M["pad/a"] === 1 && sp.values.M["pad/b"] === 2 && sp.values.N["pad/b"] === 5 && sp.modes.join() === "M,N" && t._meta.collectionCounts.Space === 4);
  vars.ve = v("ve", "pad/e", "s2", { "b-m": { type: "VARIABLE_ALIAS", id: "vd" }, "b-n": 6 }); two.variableIds.push("ve");
  const joinedTo = (await vm.runInContext(src + "\n;collectTokens()", vm.createContext({ figma: ff, console, setTimeout, clearTimeout }))).collections.Space;
  ok("…and a joined variable's alias keeps where it leads, in the mode it is one", JSON.stringify([joinedTo.alias, joinedTo.aliasTo]) === JSON.stringify([{ M: { "pad/e": "pad/d" }, N: {} }, { M: { "pad/e": { id: "vd", collection: "Space", collectionId: "s3", modeId: "c-m", modes: 1, further: [] } }, N: {} }]), JSON.stringify([joinedTo.alias, joinedTo.aliasTo]));
  two.variableIds.pop();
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
  const comp = { type: "COMPONENT", name: "Box", parent: null, ...bound, findAll: noLayers };
  const page = { type: "PAGE", name: "Page", children: [comp], findAll: () => [comp], findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? [comp] : []) };
  const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
    variables: { getLocalVariablesAsync: async () => [vars.vl], getLocalVariableCollectionsAsync: async () => [local], getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => ({ L1: local, R1: far, R2: nav })[id] || null },
    getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async () => null };
  // (a name both hold, bound from the remote's: recorded under the entry's name, as the tokens hold it)
  const dupL = v("vdl", "gap", local, { "l-1": 1 }), dupR = v("vdr", "gap", far, { "r-1": { type: "VARIABLE_ALIAS", id: "vr" } });
  bound.boundVariables.itemSpacing = { type: "VARIABLE_ALIAS", id: "vdr" };
  // (a local name that only slugs like the remote's `⚠️ Space025`: two variables to a binding, so the remote's stays)
  vars.vsl = v("vsl", "Space025", local, { "l-1": 2 }); local.variableIds.push("vsl");
  vars.vdl = dupL; vars.vdr = dupR; local.variableIds.push("vdl"); far.variableIds.push("vdr"); ff.variables.getLocalVariablesAsync = async () => [vars.vl, dupL, vars.vsl];
  const ctx = vm.createContext({ figma: ff, console, setTimeout, clearTimeout });
  const t = await vm.runInContext(src + "\n;collectTokens()", ctx);
  const sp0 = t.collections.Spacing;
  const rec = await vm.runInContext("bindingCollections", ctx)({ type: "FRAME", boundVariables: { itemSpacing: { type: "VARIABLE_ALIAS", id: "vdr" } } });
  ok("…a name both hold is one variable to a binding: stored once, in the local's, so no binding records a collection for it and the build renames nothing", rec === null && "gap" in sp0.values["Mode 1"] && !("gap" in t.collections["Spacing (remote)"].values["Mode 1"]), JSON.stringify(rec));
  ok("…nor does what it aliased stay behind it", JSON.stringify([t.collections["Spacing (remote)"].alias, t.collections["Spacing (remote)"].aliasTo]) === JSON.stringify([{ "Mode 1": {} }, { "Mode 1": {} }]), JSON.stringify(t.collections["Spacing (remote)"]));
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
    const bind = (name, id) => ({ type: "COMPONENT", name, parent: null, boundVariables: { fills: [a(id)] }, findAll: noLayers });
    const comps = [bind("Old", "VariableID:kborder/16382:635"), bind("New", "VariableID:kborder/30077:3"), bind("Swatch", "VariableID:kn300/2242:47"), bind("Icon", "VariableID:kborder/10000:2")];
    if (flip) comps.reverse();
    const cols = Object.fromEntries([base, oldC, newC, helper].map((c) => [c.id, c]));
    const page = { type: "PAGE", name: "Page", children: comps, findAll: () => comps, findAllWithCriteria: ({ types }) => (types.includes("COMPONENT") ? comps : []) };
    const ff = { root: { name: "Lib", children: [page], getPluginData: () => "", findAllWithCriteria: noLayers }, fileKey: "K",
      variables: { getLocalVariablesAsync: noneAsync, getLocalVariableCollectionsAsync: noneAsync, getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => cols[id] || null },
      getLocalTextStylesAsync: noneAsync, getLocalPaintStylesAsync: noneAsync, getLocalEffectStylesAsync: noneAsync, getStyleByIdAsync: async () => null };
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

passed();
