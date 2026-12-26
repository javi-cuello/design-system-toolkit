// Runs the session probes in scripts/probes.js in node, against plain objects
// shaped like the Figma nodes they read. No Figma, no install.
//   node skills/figma-components-audit/tests/test-probes.mjs
//
// The probes over a node are tested here, and FCA.discover against a stand-in
// `figma`. The other live calls (FCA.locate, FCA.nameSpaces, FCA.detachedScan, FCA.sweepSchema, FCA.fix.*)
// need `figma` and are syntax-checked only — `node --check` below, and loading
// the file at all parses every one of them.
// FCA.composedFrame is FCA.composedFindings, tested here, given getMainComponentAsync. FCA.fix.bindVariable and
// FCA.fix.gridLayout also run here, against stand-in nodes.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, "..", "scripts", "probes.js");
const FCA = createRequire(import.meta.url)(file);

let failed = 0, passed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}
const node = (type, name, extra) => Object.assign({ id: "0:" + name, type, name, visible: true }, extra || {});
const text = (name, extra) => node("TEXT", name, extra);
const set = (name, defs, children) => ({ id: "0:" + name, type: "COMPONENT_SET", name, componentPropertyDefinitions: defs, children });
const axis = (options, defaultValue) => ({ type: "VARIANT", variantOptions: options, defaultValue: defaultValue || options[0] });

// ---- the load protocol: syntax, hash, comment stripping ----------------
execFileSync(process.execPath, ["--check", file]);
passed++;
const factory = globalThis.__FCA_PROBES_FACTORY.toString();
expect("the hash ignores comments and whitespace, so a paste stripped of both still matches",
  FCA.srcHash(FCA.stripComments(factory).replace(/\n\s*/g, "\n")), FCA.srcHash(factory));
expect("and a changed token changes it", FCA.srcHash(factory.replace("d > 6", "d > 7")) === FCA.srcHash(factory), false);
expect("the stripped factory still parses", typeof new Function("return (" + FCA.stripComments(factory) + ")")(), "function");
const tricky = 'const a = "http://x"; // gone\nconst r = /a\\/\\/b[/*]/g; /* gone */ const t = `u//${ {b:1}.b }/*k*/`; x = 4 / 2 / 1;';
expect("strings, regexes and templates keep their // and /*, comments go",
  FCA.stripComments(tricky).replace(/\s+/g, " ").trim(),
  'const a = "http://x"; const r = /a\\/\\/b[/*]/g; const t = `u//${ {b:1}.b }/*k*/`; x = 4 / 2 / 1;');
const printed = execFileSync(process.execPath, [file]).toString();
expect("node scripts/probes.js prints the hash a paste must report", printed.split(/\s+/)[0], FCA.srcHash(factory));

// ---- §0.5 discovery halves ---------------------------------------------
expect("numeric scales keep only the numeric groups",
  Object.keys(FCA.numericScales(["Spacing/8", "Radius/4", "Colour/Text/strong", "Font size/12"])), ["Spacing", "Radius", "Font size"]);
expect("colour roles are the first two segments, sorted and unique",
  FCA.colourRoles(["Colour/Text/strong", "Colour/Text/soft", "Colour/Background/x", "Spacing/8"]), ["Colour/Background", "Colour/Text"]);
expect("only a default collection name is a finding",
  [FCA.isDefaultCollectionName("Collection 2"), FCA.isDefaultCollectionName("Semantic")], [true, false]);

// ---- §1 schema -----------------------------------------------------------
const OPTS = { stateAxis: "State", states: ["Rest", "Focus", "Hover", "Press"], disabledAxis: "Disabled", firstAxis: "Breakpoint" };
let defs = { Size: axis(["md"]), State: axis(["Rest", "Hover"]), Breakpoint: axis(["Desktop", "Mobile"]), Disabled: axis(["True", "False"], "False") };
expect("schema: a single-option axis; axis order and default-first are the scanner's",
  FCA.schemaFindings(defs, OPTS), [
    'axis "Size" has a single option ("md") — no choice offered; leftover or deliberately staged?',
  ]);
{ const set = (name, on) => ({ type: "COMPONENT_SET", name, children: [], componentPropertyDefinitions: on }), own = { ...OPTS, stateAxes: { Caption: "Phase", Tag: null } };
  expect("a component's own state axis is the one its probes read; null, it has none",
    [FCA.stateCoverage(set("Caption", { Phase: axis(["Rest", "Hover"]) }), ["Rest", "Focus"], own).missing, FCA.stateCoverage(set("Tag", { State: axis(["Rest"]) }), ["Rest"], own).missing, FCA.schema(set("Tag", { State: axis(["Hover", "Odd"]) }), own).findings, FCA.schema(set("Card", { State: axis(["Rest", "Odd"]) }), own).findings.length],
    [["Focus"], ["Rest"], [], 1]); }
defs = { State: axis(["Hover", "Rest", "Loading"]) };
expect("schema: vocabulary, and order among the known options only",
  FCA.schemaFindings(defs, OPTS), ["State has non-standard options: Loading", "State options out of canonical order"]);
expect("schema: a known order beside an unknown option is not out of order",
  FCA.schemaFindings({ State: axis(["Rest", "Loading", "Hover"]) }, OPTS), ["State has non-standard options: Loading"]);
expect("schema: no project vocabulary, no state or axis-order findings (negative)",
  FCA.schemaFindings({ Size: axis(["sm", "md"]), State: axis(["Hover", "Rest"]) }, {}), []);

// ---- §2 property naming ------------------------------------------------
expect("property naming: only Figma's default swap name; case is the scanner's", FCA.propertyNamingFindings({
  "Label#0:1": { type: "TEXT" }, "Label text#0:2": { type: "TEXT" }, "Instance#0:3": { type: "INSTANCE_SWAP" },
  "Icon (Danger)#0:4": { type: "INSTANCE_SWAP" }, "Show Icon#0:5": { type: "BOOLEAN" },
}, { propertyCase: "sentence" }), ['SWAP prop "Instance" has a default name — give it a descriptive name']);
expect("property naming: with no case setting, only Figma's default swap name is raised", FCA.propertyNamingFindings({
  "Label#0:1": { type: "TEXT" }, "Instance#0:3": { type: "INSTANCE_SWAP" }, "Show Icon#0:5": { type: "BOOLEAN" },
}, {}), ['SWAP prop "Instance" has a default name — give it a descriptive name']);

// ---- §3.4 wrap row gap -------------------------------------------------
const wrap = (name, extra) => node("FRAME", name, Object.assign({ layoutMode: "HORIZONTAL", layoutWrap: "WRAP", counterAxisSpacing: 8, boundVariables: {} }, extra));
let s = set("Chips", {}, [node("COMPONENT", "Size=md", { children: [
  wrap("Row"), wrap("Bound", { boundVariables: { counterAxisSpacing: { id: "v" } } }),
  wrap("Grid", { layoutMode: "GRID" }), node("INSTANCE", "Nested", { children: [wrap("Inside")] }),
] })]);
expect("wrap row gap: fires on an unbound wrap gap only — not bound, not GRID, not inside an instance",
  FCA.wrapRowGaps(s).findings.map((f) => f.layer), ["Row"]);

// ---- §3.5b anatomy -----------------------------------------------------
s = set("Dialog", {}, [
  node("COMPONENT", "Size=md", { children: [node("FRAME", "Header"), node("SLOT", "Body"), node("FRAME", "Footer")] }),
  node("COMPONENT", "Size=sm", { children: [node("FRAME", "Header"), node("FRAME", "Content")] }),
]);
expect("anatomy: slot name and parts come from the caller",
  FCA.anatomy(s, { slotName: "Content slot", parts: ["Header", "Footer"] }).map((r) => r.findings),
  [['SLOT named "Body" (expected "Content slot")'], ["no native SLOT — open content area should be a SLOT, not a plain frame", "no Footer frame"]]);

// ---- §3.5d state coverage ----------------------------------------------
expect("state coverage: what the archetype expects and the set lacks",
  FCA.stateCoverage(set("B", { State: axis(["Rest", "Hover"]), Disabled: axis(["False", "True"]) }, []), ["Rest", "Focus", "Hover", "Press"], OPTS),
  { set: "B", present: ["Rest", "Hover"], missing: ["Focus", "Press"], hasDisabledAxis: true });
expect("state coverage: a set without the disabled axis says so (negative)",
  FCA.stateCoverage(set("C", { State: axis(["Rest"]) }, []), ["Rest"], OPTS).hasDisabledAxis, false);

// ---- §3.6 metadata -----------------------------------------------------
// The findings are audit.js's (test-audit.mjs); the probe only lists.
expect("metadata: lists which properties carry a description, and raises nothing itself",
  (({ props, findings }) => [props.map((p) => p.name + ":" + p.hasDescription), findings])(FCA.metadata(Object.assign(set("Tag", { Size: axis(["sm"]) }, []), { description: "" }))),
  [["Size:false"], undefined]);

// ---- §3.7a focus ring --------------------------------------------------
const ring = (w) => ({ strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 1 } }], strokeTopWeight: w, strokeRightWeight: w, strokeBottomWeight: w, strokeLeftWeight: w });
s = set("Button", {}, [
  node("COMPONENT", "Size=md, State=Rest"), node("COMPONENT", "Size=md, State=Focus"),
  node("COMPONENT", "Size=sm, State=Rest", ring(0)), node("COMPONENT", "Size=sm, State=Focus", ring(2)),
]);
expect("focus: a Focus identical to its Rest sibling fires, one with a ring does not",
  FCA.focusRings(s, { stateAxis: "State", focus: "Focus", rest: "Rest" }).findings.map((f) => f.variant), ["Size=md, State=Focus"]);
expect("focus: a rest no variant has is no pass: skipped, in words", (({ skip, findings }) => [typeof skip, findings])(FCA.focusRings(s, { stateAxis: "State", focus: "Focus", rest: "Idle" })), ["string", undefined]);
expect("focus: one with no rest sibling beside one judged is said", FCA.focusRings(set("Chip", {}, [node("COMPONENT", "Size=md, State=Rest"), node("COMPONENT", "Size=md, State=Focus", ring(2)), node("COMPONENT", "Size=lg, State=Focus", ring(2))]), { stateAxis: "State", focus: "Focus", rest: "Rest" }).unmatched, ["Size=lg, State=Focus"]);
expect("focus: no state words, no verdict (negative)", typeof FCA.focusRings(s, {}).skip, "string");

// ---- §3.7b text size: audit.js's accessibility|small-text (tests/test-audit.mjs) --
expect("target size and contrast are audit.js's alone: probes.js has no second engine",
  [typeof FCA.sizes, typeof FCA.contrast, typeof FCA.contrastRatio, typeof FCA.luminance, typeof FCA.textSizes], ["undefined", "undefined", "undefined", "undefined", "undefined"]);

const VARS = {
  sem: { variableCollectionId: "c-sem", valuesByMode: { "m-l": { type: "VARIABLE_ALIAS", id: "pal" }, "m-d": { type: "VARIABLE_ALIAS", id: "pal" } } },
  pal: { variableCollectionId: "c-pal", valuesByMode: { "p-l": { r: 1, g: 1, b: 1, a: 1 }, "p-d": { r: 0, g: 0, b: 0, a: 0.05 } } },
};
const COLLS = { "c-sem": { modes: [{ name: "Light", modeId: "m-l" }, { name: "Dark", modeId: "m-d" }] },
                "c-pal": { modes: [{ name: "Light", modeId: "p-l" }, { name: "Dark", modeId: "p-d" }] } };
const api = { variable: async (id) => VARS[id] || null, collection: async (id) => COLLS[id] || null };
expect("resolve: an alias is followed BY MODE NAME, not into the target's first mode, and alpha survives",
  await FCA.resolveInMode("sem", "Dark", api), { r: 0, g: 0, b: 0, a: 0.05 });
expect("resolve: a missing variable is undefined, not a throw", await FCA.resolveInMode("nope", "Dark", api), undefined);
// a target with no mode of that name is read at its default mode in Figma, not its first
const COLLS2 = { ...COLLS, "c-pal": { defaultModeId: "p-d", modes: [{ name: "Blue", modeId: "p-l" }, { name: "Base", modeId: "p-d" }] } };
expect("resolve: a target lacking the mode reads its default mode, not its first, and says so",
  await FCA.resolveInMode("sem", "Dark", { ...api, collection: async (id) => COLLS2[id] || null }), { r: 0, g: 0, b: 0, a: 0.05, defaulted: ["c-pal: Base"] });
expect("resolve: ...a mode the variable's own collection lacks is said too, and a collection of one mode, which has no other, is not",
  [await FCA.resolveInMode("sem", "Sepia", { ...api, collection: async (id) => ({ ...COLLS[id], name: id === "c-sem" ? "Semantic" : "Palette", ...(id === "c-pal" && { modes: [{ name: "Value", modeId: "p-l" }] }) }) })], [{ r: 1, g: 1, b: 1, a: 1, defaulted: ["Semantic: Light"] }]);
expect("resolve: ...and a value that is no colour comes with it",
  await FCA.resolveInMode("gap", "Dark", { variable: async () => ({ variableCollectionId: "c", valuesByMode: { d: 8 } }), collection: async () => ({ name: "Space", defaultModeId: "d", modes: [{ name: "Wide", modeId: "w" }, { name: "Base", modeId: "d" }] }) }), { value: 8, defaulted: ["Space: Base"] });

// (a mode is found as modes.cjs pairs two collections' modes: by its slug, the exact name first)
{ const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8"), slugIn = (s) => new Function(/const modeSlug=[\s\S]*?\/g,""\); \};\n/.exec(s)[0] + "return modeSlug;")();
  const { slug } = createRequire(import.meta.url)("../../../tools/tokens/modes.cjs"), names = ["Dark", "dark", "High contrast", "highContrast", "high-contrast", "-1", "- 1", "ÉTÉ", "🌮 Dark", "Default - 2", "!"];
  const mine = slugIn(src("../scripts/probes.js"));
  expect("resolve: the probes' slug of a mode answers as tools/tokens/modes.cjs's", names.map((n) => mine(n)), names.map((n) => slug(n) || ""));
  const two = { variable: async () => ({ variableCollectionId: "c", valuesByMode: { a: 1, b: 2, c: 3 } }), collection: async () => ({ name: "T", defaultModeId: "a", modes: [{ name: "Light", modeId: "a" }, { name: "high contrast", modeId: "b" }, { name: "High-contrast", modeId: "c" }] }) };
  expect("resolve: a mode is found whatever its case and separators, its exact name first", [await FCA.resolveInMode("v", "LIGHT", two), await FCA.resolveInMode("v", "High-contrast", two), await FCA.resolveInMode("v", "Dim", two)], [1, 3, { value: 1, defaulted: ["T: Light"] }]);
  expect("resolve: ...and of two modes a name fits alike neither is guessed: the default one, both said", await FCA.resolveInMode("v", "HighContrast", two), { value: 1, defaulted: ["T: Light (HighContrast fits high contrast and High-contrast)"] }); }

// ---- §3.8 text coverage ------------------------------------------------
s = set("Card", {}, [node("COMPONENT", "Size=md", { children: [
  text("Title", { characters: "Hello", componentPropertyReferences: { characters: "Title text#0:1" }, textAutoResize: "HEIGHT" }),
  text("Body", { characters: "Lorem ipsum" }),
  text("Clip", { characters: "Fixed", componentPropertyReferences: { characters: "Clip text#0:2" }, textAutoResize: "NONE" }),
  node("SLOT", "Content slot", { children: [text("Placeholder", { characters: "Drop here" })] }),
  node("INSTANCE", "Badge", { children: [text("Count", { characters: "3" })] }),
] })]);
const tc = FCA.textCoverage(s);
expect("text coverage: one walk, both lists; slot and instance text excluded",
  [tc.missing.map((x) => x.layer), tc.overflow.map((x) => x.layer)], [["Body"], ["Clip"]]);

// ---- §3.8c naming case -------------------------------------------------
expect("case shape: a segment that does not start with a letter has none",
  ["9-source", "soft", "Background", "SemiBold", "WCAG", "iOS"].map(FCA.caseShape), [null, "lower", "initial-cap", "camel-inner", "upper", "mixed"]);
const cls = FCA.classifyNameSpaces([
  { space: "variables: Type", names: ["Heading/md-medium/size", "Heading/lg-bold/size", "Body/sm-regular/size"] },
  { space: "variables: Palette", names: ["Palette/Blue/9-source", "Palette/Red/9-source", "Utils/white"] },
  { space: "components", names: ["Switch", "switch", "Button", "Card", "chevron-down"] },
]);
expect("case: depths are not pooled, digits are not evidence; a minority is reported, and a split is figma-foundations-audit's, not here",
  cls.map((r) => [r.space, r.splits, Object.keys(r.minorities)]),
  [["components", undefined, ["leaf:lower"]]]);

// ---- §3.9 detached candidates ------------------------------------------
const prefixes = new Set(["❖", "🚧"]);
expect("detached: component-prefixed pages and the cover are not candidates",
  ["❖ Buttons", "🚧 Draft", "Cover", "Examples"].map((p) => FCA.isCandidatePage(p, prefixes, ["Cover"])), [false, false, false, true]);
expect("detached: with no exempt pages in the settings, a cover page is a candidate like any other",
  FCA.isCandidatePage("Cover", prefixes), true);
expect("detached: a frame named like a component is a suspect",
  FCA.detachedSuspects("Examples", [node("FRAME", "Button"), node("FRAME", "Layout")], new Set(["Button"])).map((x) => x.name), ["Button"]);

// ---- §3.10a disabled paints --------------------------------------------
const MIXED = Symbol("mixed");
s = set("Field", {}, [node("COMPONENT", "State=Rest", { fills: [{ type: "SOLID", visible: false }], children: [
  text("Rich", { fills: MIXED }), node("FRAME", "Box", { effects: [{ type: "DROP_SHADOW", visible: true }, { type: "DROP_SHADOW", visible: false }] }),
  node("INSTANCE", "Nested", { children: [node("FRAME", "Inside", { fills: [{ type: "SOLID", visible: false }] })] }),
] })]);
expect("disabled paints: found per prop and index, a figma.mixed fill neither throws nor loses them, an instance is never entered",
  FCA.disabledPaints(s).findings.map((f) => f.layer + "." + f.prop + "[" + f.index + "]"), ["State=Rest.fills[0]", "Box.effects[1]"]);

// ---- §3.10d orphans ----------------------------------------------------
const inst = (name, main) => node("INSTANCE", name, { getMainComponentAsync: async () => main });
const imported = [];
const importByKey = async (k) => { imported.push(k); if (k === "dead") throw new Error("gone"); };
s = set("Menu", {}, [node("COMPONENT", "Size=md", { children: [
  inst("Local", { parent: {} }), inst("Detached", { parent: null }), inst("Missing", null),
  inst("Remote", { parent: null, key: "ok" }), inst("Remote2", { parent: null, key: "ok" }),
  inst("Dead", { parent: null, key: "dead" }), inst("Dead2", { parent: null, key: "dead" }),
] })]);
const orph = await FCA.orphans(s, importByKey);
expect("orphans: a keyless parentless main and an unresolvable one are orphans; a healthy remote is not; a dead key is",
  orph.orphans.map((o) => o.layer).sort(), ["Dead", "Dead2", "Detached", "Missing"]);
expect("orphans: each remote key is verified once, and a failure retried once", imported.sort(), ["dead", "dead", "ok"]);
let flakyCalls = 0;
const flaky = await FCA.orphans(set("Menu", {}, [node("COMPONENT", "Size=md", { children: [inst("Flaky", { parent: null, key: "flaky" })] })]),
  async () => { if (flakyCalls++ === 0) throw new Error("timeout"); });
expect("orphans: a key that fails once and resolves on the retry is not an orphan", [flaky.orphans.length, flakyCalls], [0, 2]);

// ---- §0.5 discover: local collections are allowed keys -----------------
globalThis.figma = {
  teamLibrary: {
    getAvailableLibraryVariableCollectionsAsync: async () => [{ libraryName: "Lib", name: "Semantic", key: "k-lib" }],
    getVariablesInLibraryCollectionAsync: async () => [{ name: "Spacing/4" }],
  },
  variables: {
    getLocalVariableCollectionsAsync: async () => [{ name: "Local tokens", key: "k-local", variableIds: ["v1"] }],
    getVariableByIdAsync: async () => ({ name: "Radius/2" }),
  },
};
delete globalThis.__fcaLibraries;
expect("discover: allowedKeys holds the library's keys and this file's local collection keys, labelled local",
  (await FCA.discover()).allowedKeys, { "k-lib": "Lib :: Semantic", "k-local": "local :: Local tokens" });
// A default-named stray is a finding, not an allowed source; a remote collection is a library's, never relabelled local.
globalThis.figma.variables.getLocalVariableCollectionsAsync = async () => [
  { name: "Local tokens", key: "k-local", variableIds: ["v1"] },
  { name: "Collection 1", key: "k-stray", variableIds: ["v1"] },
  { name: "Semantic", key: "k-lib", remote: true, variableIds: ["v1"] },
];
const d2 = await FCA.discover();
expect("discover: a default-named collection and a remote collection are not allowed as local",
  d2.allowedKeys, { "k-lib": "Lib :: Semantic", "k-local": "local :: Local tokens" });
expect("discover: the default-named stray is still listed and flagged",
  d2.localCollections.filter((c) => c.defaultName).map((c) => c.name), ["Collection 1"]);
// The libraries are read once a run, kept in globalThis between calls; a slow or failing read is said, never thrown,
// and the local collections are still read (a screen walk ended four times on an 8-second lookup, 2026-12-12)
{
  let asked = 0;
  delete globalThis.__fcaLibraries;
  globalThis.figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync = async () => { asked++; throw new Error("Unable to establish connection to Figma after 10 seconds"); };
  const d3 = await FCA.discover();
  const d4 = await FCA.discover();
  expect("discover: a library read that fails is said (unread), never thrown, the local collections still read, and asked once a run",
    { unread: /could not be read.*10 seconds/.test(d3.unread || ""), local: d3.allowedKeys["k-local"], asked, again: !!d4.unread }, { unread: true, local: "local :: Local tokens", asked: 1, again: true });
  delete globalThis.__fcaLibraries;
  globalThis.figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync = () => new Promise(() => {});
  const slow = await FCA.libraries(50);
  expect("libraries: a read with no answer in time is said, never waited on", /no answer in/.test(slow.unread || ""), true);
  delete globalThis.__fcaLibraries;
}
delete globalThis.figma;

// ---- §3.13 a composed frame ---------------------------------------------
{
  const alias = { type: "VARIABLE_ALIAS", id: "v" };
  const solid = (bound, extra) => ({ type: "SOLID", visible: true, ...(bound ? { boundVariables: { color: alias } } : {}), ...extra });
  const frame = (id, name, extra, children) => ({ id, type: "FRAME", name, visible: true, layoutMode: "VERTICAL", itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, fills: [], strokes: [], boundVariables: {}, children: children || [], ...extra });
  const n = (id, type, name, extra) => ({ id, type, name, visible: true, ...extra });
  // a main component: findAll lists its nodes' ids
  const main = (name, ids, extra) => ({ name, parent: { type: "PAGE" }, key: "k", findAll: () => (ids || []).map((id) => ({ id })), ...extra });
  const inst = (id, name, m, children) => n(id, "INSTANCE", name, { main: m, children: children || [] });
  const btn = inst("I1:1;20:2", "Button", main("Size=md", [], { parent: { type: "COMPONENT_SET", name: "Button" } }), [inst("I1:1;20:2;5:1", "Icon", null)]);
  const ghost = inst("I1:1;20:3", "Ghost", null);
  const gone = inst("I1:1;20:4", "Gone", main("Gone", [], { parent: null, key: "" }));
  // a card the composer placed, with something put in its own slot
  const card = inst("I1:1;20:5", "Card", main("Card", ["30:1", "30:2"]), [n("I1:1;20:5;30:1", "SLOT", "Body", { children: [n("I1:1;20:5;30:2", "TEXT", "Card default"), n("I1:1;20:5;40:1", "TEXT", "Card copy")] })]);
  const slotted = frame("I1:1;20:1", "Section", { itemSpacing: 16, boundVariables: { itemSpacing: alias } }, [
    btn, ghost, gone, card,
    n("I1:1;20:6", "TEXT", "Loose copy"),
    n("I1:1;20:7", "RECTANGLE", "Hidden bar", { visible: false }),
    frame("I1:1;20:8", "Panel", { paddingTop: 12, itemSpacing: 8, fills: [solid(true), solid(false), solid(false, { opacity: 0 })], strokes: [solid(false)], strokeStyleId: "S:1" }),
    frame("I1:1;20:9", "Button", {}),
    frame("I1:1;20:10", "Spread", { primaryAxisAlignItems: "SPACE_BETWEEN", itemSpacing: 40 }),
    frame("I1:1;20:11", "Wrap", { layoutWrap: "WRAP", counterAxisSpacing: 12 }),
    frame("I1:1;20:12", "Wrap between", { layoutWrap: "WRAP", counterAxisSpacing: 12, counterAxisAlignContent: "SPACE_BETWEEN" }),
    frame("I1:1;20:13", "Row", { layoutMode: "HORIZONTAL", counterAxisSpacing: 12 }),
    frame("I1:1;20:14", "Grid", { layoutMode: "GRID", itemSpacing: 9, gridRowGap: 16, gridColumnGap: 16, boundVariables: { gridColumnGap: alias } }),
    frame("I1:1;20:15", "Free", { layoutMode: "NONE", itemSpacing: 10, paddingTop: 8, topLeftRadius: 4, fills: [{ type: "IMAGE", visible: true }] }),
    n("I1:1;20:16", "GROUP", "Bunch", { children: [inst("I1:1;20:17", "Grouped", null)] }),
  ]);
  const template = inst("1:1", "Page", main("Page", ["10:1", "10:2", "10:3"]), [
    frame("I1:1;10:1", "Library frame", { itemSpacing: 7 }, [n("I1:1;10:1;9:9", "TEXT", "Library text"), inst("I1:1;10:1;9:8", "Library icon", null)]),
    n("I1:1;10:2", "SLOT", "Content slot", { children: [n("I1:1;10:3", "TEXT", "Default placeholder"), slotted] }),
    n("I1:1;10:4", "SLOT", "Hidden slot", { visible: false, children: [n("I1:1;50:1", "TEXT", "Hidden content")] }),
  ]);
  const r = await FCA.composedFindings(template, async (x) => x.main);
  expect("composed: only what was put in a slot is read, at any depth; each defect by its full path",
    r.findings.map((f) => f.kind + " " + f.path + (f.prop ? " " + f.prop : "")).sort(), [
      "detached Page / Content slot / Section / Button",
      "orphan Page / Content slot / Section / Bunch / Grouped",
      "orphan Page / Content slot / Section / Ghost",
      "orphan Page / Content slot / Section / Gone",
      "raw Page / Content slot / Section / Bunch",
      "raw Page / Content slot / Section / Card / Body / Card copy",
      "raw Page / Content slot / Section / Loose copy",
      "unbound Page / Content slot / Section / Free topLeftRadius",
      "unbound Page / Content slot / Section / Grid gridRowGap",
      "unbound Page / Content slot / Section / Panel fills[1]",
      "unbound Page / Content slot / Section / Panel itemSpacing",
      "unbound Page / Content slot / Section / Panel paddingTop",
      "unbound Page / Content slot / Section / Wrap counterAxisSpacing",
    ]);
  expect("composed: placed instances are counted, never the library's own (the icon inside Button, the template's)", r.instances, 6);
  const bare = await FCA.composedFindings(frame("2:1", "Card", { fills: [solid(false)] }, [inst("2:2", "Card", main("Card"))]), async (x) => x.main);
  expect("composed: a plain root frame is read itself, and is never its own detached copy", bare.findings.map((f) => f.kind + " " + f.path + " " + f.prop), ["unbound Card fills[0]"]);
  // (a divider drawn wholly in tokens, its stroke and weight bound, follows the system: never drawn by hand; one with a
  // raw stroke, an unbound weight, or a picture is; the screens copy, 2026-12-14: three such dividers flagged)
  const line = (id, name, extra) => n(id, "VECTOR", name, { fills: [], strokes: [solid(true)], strokeWeight: 1, boundVariables: { strokeWeight: alias }, ...extra });
  const shapes = await FCA.composedFindings(frame("4:1", "Screen", {}, [line("4:2", "Divider"), line("4:3", "Raw divider", { strokes: [solid(false)] }), line("4:4", "Loose weight", { boundVariables: {} }),
    n("4:5", "RECTANGLE", "Photo", { fills: [{ type: "IMAGE", visible: true }] }), n("4:6", "RECTANGLE", "Swatch", { fills: [solid(true)] })]), async (x) => x.main);
  expect("composed: a shape drawn wholly in tokens is not drawn by hand; a raw stroke, a loose weight or a picture is",
    shapes.findings.filter((f) => f.kind === "raw").map((f) => f.path).sort(), ["Screen / Loose weight", "Screen / Photo", "Screen / Raw divider"]);
  const sec = await FCA.composedFindings(n("3:1", "SECTION", "Flow", { children: [inst("3:2", "Lost", null)] }), async (x) => x.main);
  expect("composed: a section root is read through", sec.findings.map((f) => f.kind + " " + f.path), ["orphan Flow / Lost"]);
  const counted = await FCA.composedFindings(frame("5:1", "Screen", { itemSpacing: 8, paddingTop: 0, fills: [solid(true), solid(false), { type: "IMAGE", visible: true }], fillStyleId: "" }, [
    n("5:2", "TEXT", "Styled", { textStyleId: "S:2" }), n("5:3", "TEXT", "Plain", { textStyleId: "" }), n("5:4", "TEXT", "Mixed", { textStyleId: Symbol("mixed") }),
    frame("5:5", "Was a card", { detachedInfo: { type: "library", componentKey: "k" } }), frame("5:6", "Card", { detachedInfo: { type: "local", componentId: "9:9" } }), inst("5:7", "Card", main("Card")),
  ]), async (x) => x.main);
  expect("composed: what was judged is counted, bound or not; zero values and images are not",
    counted.checked, { values: 1, paints: 2, texts: 3 });
  const keyed = await FCA.composedFindings(frame("7:1", "Screen", {}, [inst("7:2", "A", { ...main("Button"), key: "kb" }), inst("7:3", "B", { ...main("Button"), key: "kb" }), inst("7:4", "C", { ...main("Card"), key: "kc" }), inst("7:5", "D", null)]), async (x) => x.main);
  expect("composed: placed instances are counted by their main's key; an orphan has none", keyed.keys, { kb: 2, kc: 1 });
  const set = { type: "COMPONENT_SET", name: "Button", description: "Usage\nOne per screen\n\nDon't\n- Two primaries side by side" };
  const used = await FCA.composedFindings(frame("8:1", "Screen", {}, [inst("8:2", "A", { ...main("Variant=Primary"), parent: set }), inst("8:3", "B", { ...main("Variant=Primary"), parent: set }),
    inst("8:4", "C", { ...main("Variant=Ghost"), parent: set }), inst("8:5", "D", { ...main("Badge"), description: "Use for counts" }), inst("8:6", "E", null)]), async (x) => x.main);
  expect("composed: what was placed is counted by its set, with its variants and the description its guidelines are in; an orphan is not",
    Object.values(used.uses), [{ name: "Button", count: 3, variants: { "Variant=Primary": 2, "Variant=Ghost": 1 }, descriptions: [set.description] }, { name: "Badge", count: 1, variants: {}, descriptions: ["Use for counts"] }]);
  const twins = await FCA.composedFindings(frame("8:7", "Screen", {}, [inst("8:8", "A", { ...main("Button"), key: "lib" }), inst("8:9", "B", { ...main("Button"), key: "local" })]), async (x) => x.main);
  const bare2 = await FCA.composedFindings(frame("0:8010", "Screen", {}, [inst("0:8011", "A", { ...main("Size=S"), description: "Don't\nX", parent: { type: "COMPONENT_SET", name: "Chip", description: "" } })]), async (x) => x.main);
  expect("composed: a set with no description takes its variant's", Object.values(bare2.uses).map((u) => u.descriptions), [["Don't\nX"]]);
  const chip = { type: "COMPONENT_SET", name: "Chip", description: "", children: [{ id: "v:M" }, { id: "v:S" }, { id: "v:L" }] };
  const chipUses = async (order) => Object.values((await FCA.composedFindings(frame("0:8012", "Screen", {}, order.map((v, i) => inst("8:1" + (3 + i), "C" + i, { ...main(v.name), id: "v:" + v.name.slice(5), description: v.d, parent: chip }))), async (x) => x.main)).uses).map((u) => u.descriptions);
  const S = { name: "Size=S", d: "Don't\nX" }, L = { name: "Size=L", d: "" }, M = { name: "Size=M", d: "Usage\nY" };
  expect("composed: with no set description, each placed variant's apart, in the set's order whatever order they are met", [await chipUses([L, S, M]), await chipUses([S, L, M])], [[["Usage\nY", "Don't\nX"]], [["Usage\nY", "Don't\nX"]]]);
  expect("composed: two components of one name stay apart, keyed by the component", Object.entries(twins.uses).map(([k, u]) => k + " " + u.name + " " + u.count), ["lib Button 1", "local Button 1"]);
  let reads = 0; const shared = { ...main("Card"), id: "m:1", findAll: () => { reads++; return []; } }, ownOf = new Map();
  for (const id of ["10:1", "10:2"]) await FCA.composedFindings(frame(id, "Screen", {}, [inst(id + "a", "A", shared), inst(id + "b", "B", shared)]), async (x) => x.main, undefined, { ownOf });
  expect("composed: a main's layers are read once across the frames that share a map", reads, 1);
  expect("guidelines: a heading alone on its line opens its section, a closing heading ends it unread, a bullet is dropped",
    FCA.guidelines("Lead line\nUsage:\nOne per screen\nBehaviour\nOpens a menu\nDon\u2019t\n\u2022 Two primaries"), { usage: ["One per screen"], dont: ["Two primaries"] });
  expect("guidelines: no description, none", FCA.guidelines(undefined), { usage: [], dont: [] });
  expect("screens: frames and placed instances at the top or in a section; hidden ones, components and loose layers are not",
    FCA.screensIn([frame("9:1", "Home", {}), n("9:2", "SECTION", "Flow", { children: [inst("9:3", "Checkout", null), frame("9:4", "Old", { visible: false })] }), n("9:5", "COMPONENT", "Button"), n("9:6", "TEXT", "Note")]).map((x) => x.name),
    ["Home", "Checkout"]);
  expect("composed: a raw text says whether it carries a text style; a mixed one does",
    counted.findings.filter((f) => f.type === "TEXT").map((f) => f.path + " " + f.styled), ["Screen / Styled true", "Screen / Plain false", "Screen / Mixed true"]);
  expect("composed: a frame Figma marks as detached is detached, named like a component or not, and only once",
    counted.findings.filter((f) => f.kind === "detached").map((f) => f.path + " " + f.by), ["Screen / Was a card figma", "Screen / Card figma"]);
  const fromTemplate = await FCA.composedFindings(frame("6:1", "Screen", { detachedInfo: { type: "library", componentKey: "t" } }, [frame("6:2", "Card", {}), inst("6:3", "Card", main("Card"))]), async (x) => x.main);
  expect("composed: a root detached from a template says root; a frame matched by name says name",
    fromTemplate.findings.filter((f) => f.kind === "detached").map((f) => f.path + " " + f.by + " " + !!f.root), ["Screen figma true", "Screen / Card name false"]);
  const withData = (d) => frame("4:1", "Screen", { getSharedPluginData: (ns, k) => (ns === "fca" && k === "receipt" ? d : "") }, []);
  const kinds = async (d, opts) => (await FCA.composedFindings(withData(d), async (x) => x.main, null, opts)).findings.map((f) => f.kind);
  expect("composed: with receipt asked, a frame with none, a broken one, or one naming no reference is a finding; one naming its reference is clean; unasked, nothing",
    [await kinds("", { receipt: true }), await kinds("{bad", { receipt: true }), await kinds('{"components":[]}', { receipt: true }), await kinds('{"reference":"<Screens> 1-1 - Table"}', { receipt: true }), await kinds("", {})],
    [["no-receipt"], ["no-receipt"], ["no-reference"], [], []]);
}

// ---- reference screens built on a template --------------------------------
{
  const page = { type: "PAGE", name: "Screens" }, other = { type: "PAGE", name: "Archive" };
  const section = { type: "SECTION", name: "Flows", parent: page };
  const top = (id, name, parent, extra) => ({ id, type: "FRAME", name, parent: parent || page, ...extra });
  const set = { type: "COMPONENT_SET", name: "Screen" };
  set.children = [{ type: "COMPONENT", name: "Fixed=True", parent: set }, { type: "COMPONENT", name: "Fixed=False", parent: set }];
  const comp = { type: "COMPONENT", name: "Card", parent: { type: "COMPONENT_SET", parent: page } };
  const host = { type: "INSTANCE", parent: top("8:5", "Host screen") };
  const placed = {
    "Fixed=True": [{ id: "9:1", parent: top("8:1", "B settings") }, { id: "9:2", parent: { type: "FRAME", parent: comp } },
      { id: "9:5", parent: top("8:4", "In a section", section) }, { id: "9:6", parent: top("8:6", "Hidden", page, { visible: false }) },
      { id: "9:8", parent: top("8:8", "A prototype", page, { getSharedPluginData: () => '{"reference":"B settings"}' }) }],
    "Fixed=False": [{ id: "9:3", parent: { type: "FRAME", parent: top("8:2", "A table") } }, { id: "9:4", parent: { type: "INSTANCE", parent: top("8:3", "Nested") } },
      { id: "9:7", parent: { type: "SLOT", parent: host } }, { id: "9:9", parent: top("8:9", "Old", other) }, { id: "0:9010", visible: false, parent: top("0:8010", "Self hidden") },
      { id: "0:9011", parent: top("0:8011", "In a hidden section", { type: "SECTION", visible: false, parent: page }) }],
  };
  const rows = await FCA.referenceList(set.children[0], async (v) => placed[v.name]);
  expect("references: a variant reads its whole set; screens under a page or a section, and in another instance's slot; never inside a component, an instance's own drawing, or hidden; prototypes last",
    rows.map((r) => r.frame + " " + r.id + " " + r.page + (r.composed ? " composed" : "")),
    ["Old 9:9 Archive", "A table 9:3 Screens", "B settings 9:1 Screens", "Host screen 9:7 Screens", "In a section 9:5 Screens", "A prototype 9:8 Screens composed"]);
}

// ---- §3.10f fixed text -------------------------------------------------
const al = { layoutMode: "VERTICAL" };
s = set("Row", {}, [node("COMPONENT", "Size=md", { children: [
  text("Fixed", { textAutoResize: "NONE", parent: al, height: 20, characters: "abc" }),
  text("Hugs", { textAutoResize: "WIDTH_AND_HEIGHT", layoutSizingVertical: "FIXED", parent: al }),
  text("Fill", { textAutoResize: "NONE", layoutSizingVertical: "FILL", parent: al }),
  text("Trunc", { textAutoResize: "NONE", textTruncation: "ENDING", parent: al }),
] })]);
expect("fixed text: textAutoResize alone decides; FILL and truncation are exempt; FIXED sizing on a hugging node is not",
  FCA.fixedText(s).findings.map((f) => f.layer), ["Fixed"]);

// ---- §3.10e visibility-only axes ---------------------------------------
const kid = (vis) => [node("RECTANGLE", "Icon", { visible: vis }), node("TEXT", "Label")];
s = set("Chip", {}, [
  node("COMPONENT", "Icon=True, Size=md", { children: kid(true) }), node("COMPONENT", "Icon=False, Size=md", { children: kid(false) }),
  node("COMPONENT", "Icon=True, Size=sm", { children: kid(true) }), node("COMPONENT", "Icon=False, Size=sm", { children: kid(false) }),
]);
expect("visibility axes: an axis whose every pair differs only in visibility is a suspect", Object.keys(FCA.visibilityAxes(s).suspects), ["Icon"]);
s.children[3].children = [node("RECTANGLE", "Icon", { visible: false }), node("FRAME", "Label")];
expect("visibility axes: one pair that differs in more is enough to clear the axis (the prose's code reported it)",
  Object.keys(FCA.visibilityAxes(s).suspects), []);

// ---- §4b-2 references ---------------------------------------------------
expect("refs: the kind follows the type", ["TEXT", "BOOLEAN", "INSTANCE_SWAP", "VARIANT"].map(FCA.refKind), ["characters", "visible", "mainComponent", null]);
expect("refs: merged, never replaced", FCA.mergeRefs({ visible: "Show#0:1" }, "characters", "Label text#0:2"), { visible: "Show#0:1", characters: "Label text#0:2" });

// ---- the live surface exists (syntax only) ------------------------------
expect("live calls are defined", ["locate", "discover", "nameSpaces", "detachedScan", "sweepSchema"].map((k) => typeof FCA[k])
  .concat(["bindVariable", "bindPaint", "addProperty"].map((k) => typeof FCA.fix[k])), Array(8).fill("function"));

// ---- §4a a uniform stroke binds on all four sides -------------------------
{
  const SIDES = ["strokeTopWeight", "strokeBottomWeight", "strokeLeftWeight", "strokeRightWeight"];
  const mk = (t, b, l, r) => ({ name: "Box", strokeTopWeight: t, strokeBottomWeight: b, strokeLeftWeight: l, strokeRightWeight: r, boundVariables: {},
    setBoundVariable(f, v) { this.boundVariables[f] = { id: v.id }; } });
  const nodes = { a: mk(1, 1, 1, 1), b: mk(1, 0, 0, 0) };
  globalThis.figma = { getNodeByIdAsync: async (id) => nodes[id], variables: { getVariableByIdAsync: async (id) => ({ id, name: "Stroke/1" }) } };
  await FCA.fix.bindVariable("a", "strokeTopWeight", "V:1");
  await FCA.fix.bindVariable("b", "strokeTopWeight", "V:1");
  expect("binding one side of a uniform stroke binds all four; a top-only border binds its top alone",
    [SIDES.filter((f) => nodes.a.boundVariables[f]).length, SIDES.filter((f) => nodes.b.boundVariables[f]).length], [4, 1]);
  delete globalThis.figma;
}

// ---- §4f a set's grid layout keeps its option order (report da8c7a09) ----------
// The plan is pure; the write runs against a stand-in grid that throws on an occupied or out-of-bounds cell, flows
// children row-major when the set becomes a grid, and derives each axis's options from the first occurrence in
// row-major order. That derivation is this stand-in's model, unprobed live: the recipe reads the options after
// the write and says when Figma's differ.
{
  const v = (name) => node("COMPONENT", name);
  const mkSet = (names, size, colour) => set("Tile", { Size: axis(size), Colour: axis(colour) }, names.map(v));
  const all = (size, colour) => size.flatMap((s) => colour.map((c) => "Size=" + s + ", Colour=" + c));
  const S = ["sm", "md", "lg"], C = ["Black", "Yellow", "Amber"];
  const plan = FCA.gridPlan(mkSet(all(S, C), S, C), "Size", "Colour");
  expect("the plan puts each variant at its options' places, rows by the row axis, columns by the column axis",
    plan.cells && plan.cells.map((x) => x.row + "," + x.col + " " + x.name).slice(0, 4), ["0,0 Size=sm, Colour=Black", "0,1 Size=sm, Colour=Yellow", "0,2 Size=sm, Colour=Amber", "1,0 Size=md, Colour=Black"]);
  const gap = FCA.gridPlan(mkSet(all(S, C).filter((n) => n !== "Size=sm, Colour=Yellow"), S, C), "Size", "Colour");
  expect("a first row or column missing an option is refused, since Figma would read the options in another order",
    gap.refused, "the first row has no Colour=Yellow, so the grid cannot keep the option order: drag the options into place in the Variants panel instead");
  const third = FCA.gridPlan(set("Tile", { Size: axis(S), Colour: axis(C), State: axis(["Rest", "Hover"]) },
    ["Size=sm, Colour=Black, State=Rest", "Size=sm, Colour=Black, State=Hover"].map(v)), "Size", "Colour");
  expect("two variants in one cell (a third axis) are refused", /^Size=sm, Colour=Black, State=Hover and Size=sm, Colour=Black, State=Rest share one cell/.test(third.refused || ""), true);
  const def = mkSet(all(S, C), S, C); def.defaultVariant = def.children[4];
  expect("a default that is not the first option on both axes is refused: the default is the top-left variant",
    FCA.gridPlan(def, "Size", "Colour").refused, "the default variant Size=md, Colour=Yellow would leave the top-left cell, so the grid cannot keep it");

  // the write, on a stand-in grid
  const gridOf = (s) => {
    const cell = new Map(); const at = (r, c) => r + "," + c;
    const derive = () => { for (const [k, d] of Object.entries(s.componentPropertyDefinitions)) {
      const placed = s.children.slice().sort((a, b) => a.gridRowAnchorIndex - b.gridRowAnchorIndex || a.gridColumnAnchorIndex - b.gridColumnAnchorIndex);
      d.variantOptions = [...new Set(placed.map((x) => FCA.parseVariant(x.name)[k]))]; } };
    const place = (ch, r, c) => { if (r >= s.gridRowCount || c >= s.gridColumnCount) throw new Error("out of bounds");
      const o = cell.get(at(r, c)); if (o && o !== ch) throw new Error("occupied " + at(r, c));
      cell.delete(at(ch.gridRowAnchorIndex, ch.gridColumnAnchorIndex)); cell.set(at(r, c), ch); ch.gridRowAnchorIndex = r; ch.gridColumnAnchorIndex = c; derive(); };
    s.writes = 0; let mode = "NONE";
    Object.defineProperty(s, "layoutMode", { get: () => mode, set: (m) => { mode = m; s.writes++;
      if (m === "GRID") { s.gridRowCount = 1; s.gridColumnCount = s.children.length; s.children.forEach((ch, i) => { ch.gridRowAnchorIndex = -1; place(ch, 0, i); }); } } });
    s.gridAutoTracks = "NONE"; s.gridItemsPositioning = "MANUAL";
    s.reorderRows = ({ fromIndices, insertionIndex }) => { const order = [...Array(s.gridRowCount).keys()];
      const moved = order.filter((i) => fromIndices.includes(i)), rest = order.filter((i) => !fromIndices.includes(i));
      const before = rest.filter((i) => i < insertionIndex), after = rest.filter((i) => i >= insertionIndex), next = [...before, ...moved, ...after];
      const old = new Map(cell); cell.clear(); for (const ch of s.children) { const r = next.indexOf(ch.gridRowAnchorIndex); ch.gridRowAnchorIndex = r; cell.set(at(r, ch.gridColumnAnchorIndex), ch); } derive(); return []; };
    for (const ch of s.children) ch.setGridChildPosition = (r, c) => place(ch, r, c);
    // the top-left variant: before the grid, the one drawn top-left by hand (here the first option on both axes)
    const drawn = s.children.find((x) => x.name === "Size=sm, Colour=Black");
    Object.defineProperty(s, "defaultVariant", { get: () => mode === "GRID" ? s.children.find((x) => x.gridRowAnchorIndex === 0 && x.gridColumnAnchorIndex === 0) : drawn });
    return s;
  };
  // the order Figma had re-derived in the report: options sorted, not as recorded
  const s = gridOf(mkSet(all(S, C).reverse(), S, C));
  s.componentPropertyDefinitions.Size.variantOptions = S.slice(); s.componentPropertyDefinitions.Colour.variantOptions = C.slice();
  globalThis.figma = { getNodeByIdAsync: async () => s };
  const out = await FCA.fix.gridLayout(s.id, "Size", "Colour");
  expect("the grid fix keeps the recorded option order and the default, and places nothing on an occupied cell",
    [out.kept, out.after, out.defaultKept, s.gridRowCount, s.gridColumnCount], [true, { Size: S, Colour: C }, true, 3, 3]);
  const r = gridOf(mkSet(all(S, C).filter((n) => n !== "Size=sm, Colour=Yellow"), S, C));
  globalThis.figma = { getNodeByIdAsync: async () => r };
  const no = await FCA.fix.gridLayout(r.id, "Size", "Colour");
  expect("a refused plan writes nothing", [!!no.refused, r.writes], [true, 0]);
  // a set already a grid whose variant spans two cells is refused, since its cell would overlap the next (the review's point)
  const spanned = mkSet(all(S, C), S, C); spanned.layoutMode = "GRID"; spanned.children[1].gridColumnSpan = 2;
  expect("a variant spanning more than one cell is refused", FCA.gridPlan(spanned, "Size", "Colour").refused,
    "Size=sm, Colour=Yellow spans more than one cell, so it would overlap the cell beside it: set its span to 1 first");
  // a write that throws partway says so, and what it had changed, never a bare error
  const t = gridOf(mkSet(all(S, C), S, C));
  t.children[4].setGridChildPosition = () => { throw new Error("in setGridChildPosition: occupied"); };
  globalThis.figma = { getNodeByIdAsync: async () => t };
  const half = await FCA.fix.gridLayout(t.id, "Size", "Colour");
  expect("a write that throws partway returns the error and that the set is left a grid, to undo by hand",
    [half.error, half.changed], ["in setGridChildPosition: occupied", "the set is now a grid of 4 by 9 with 4 of 9 variants placed: undo it (Cmd+Z) before anything else"]);
  delete globalThis.figma;
}

// every variable and text style a drawn layer takes from another library is named, not a frame's paddings and fills alone
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id }), paint = (id, o) => ({ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, ...(id && { boundVariables: { color: alias(id) } }), ...o });
  globalThis.figma = { variables: { getVariableByIdAsync: async (id) => ({ id, key: id, name: id, remote: true }) }, getStyleByIdAsync: async (id) => ({ id, key: id, name: id, remote: true }) };
  const mixed = Symbol("mixed"), text = (id, o) => ({ id, type: "TEXT", name: "Note", fills: [], strokes: [], textStyleId: "", ...o });
  const root = { id: "1:1", type: "FRAME", name: "Home", fills: [], strokes: [], boundVariables: { minWidth: alias("width"), effects: [alias("shadow")] }, children: [
    text("1:2", { fills: [paint("ink"), paint("hidden", { visible: false })] }),
    text("1:3", { textStyleId: "body", boundVariables: { fontSize: [alias("the style's own")] } }),
    text("1:4", { fills: mixed, textStyleId: mixed, getStyledTextSegments: () => [{ fills: [paint("red")], textStyleId: "strong", boundVariables: { fontSize: alias("strong's own") } }, { fills: [paint("ours")], textStyleId: "", boundVariables: { fontSize: alias("size") } }] }),
    { id: "1:5", type: "VECTOR", name: "Wave", strokes: [], fills: [{ type: "GRADIENT_LINEAR", visible: true, gradientStops: [{ boundVariables: { color: alias("stop") } }] }] },
  ] };
  const named = async (o) => (await FCA.composedFindings(root, async () => null, [], o)).findings.filter((f) => f.kind === "foreign").map((f) => f.id + " " + f.what + " " + f.name).sort();
  expect("a text's colour, a width, an effect, a gradient's stop, each part of a styled text and what a part with no style binds are named; a hidden paint and a style's own binding are not",
    await named({ sources: { variables: new Set(["ours"]), styles: new Set() } }),
    ["1:1 variable shadow", "1:1 variable width", "1:2 variable ink", "1:3 text style body", "1:4 text style strong", "1:4 variable red", "1:4 variable size", "1:5 variable stop"]);
  expect("…and nothing is looked up for a caller that never asks", await named(undefined), []);
  delete globalThis.figma;
}

// one owner: the probes' prop-field map is tools/shared/overrides.mjs PROP_FIELD, key for key (the sandbox cannot import it)
{
  const { PROP_FIELD } = await import(new URL("../../../tools/shared/overrides.mjs", import.meta.url));
  expect("the probes' PROP_FIELD is tools/shared/overrides.mjs's, key for key", Object.entries(FCA.PROP_FIELD).sort(), Object.entries(PROP_FIELD).sort());
  // (each plugin's copy is written by its sync from overrides.mjs itself, never from the probes' copy)
  const fs = await import("node:fs");
  for (const plugin of ["audit-lite", "adoption-score"]) {
    const code = fs.readFileSync(new URL("../../../plugins/" + plugin + "/code.js", import.meta.url), "utf8");
    expect(plugin + " carries the probes' PROP_FIELD as overrides.mjs writes it", (code.match(/FCA\.PROP_FIELD = (\{[^}]*\});/) || [])[1], JSON.stringify(PROP_FIELD));
  }
}
console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
