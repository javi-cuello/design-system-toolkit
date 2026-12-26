// The scanner's facts from a stored snapshot (scripts/from-snapshot.mjs), on a hand-made store in the store's own
// shape: each of the adapter's rules has a layer here that a reading without it gets wrong.
//   node skills/figma-components-audit/tests/test-from-snapshot.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { factsFromSnapshot, auditStored, loadCheckFacts, UNSEEN, plainNote } from "../scripts/from-snapshot.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(here, "fixtures", "stored-slice.json"), "utf8"));
let failed = 0, passed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}
const fresh = () => JSON.parse(JSON.stringify(FX));
const input = (fx) => ({ pages: fx.tokens._meta.sources.K1.pages, specs: fx.specs, tokens: fx.tokens, fileKey: fx.fileKey });
const keys = (out) => out.audited.flatMap((e) => e.candidates.map((c) => e.set + " | " + c.key));
const stored = (fx = fresh()) => auditStored(input(fx), fx.settings.tokens, fx.settings.optionOrder);
// a paint in each combination of its collections' modes, and the modes it has a colour in
const byMode = ({ cols, inModes }) => Object.fromEntries(Object.entries(cols).reduce((all, [c, { modes }]) => all.flatMap((x) => modes.map((m) => ({ ...x, [c]: m }))), [{}]).map((m) => [Object.values(m).join(", "), inModes(m)]));
const modesOf = (paint) => Object.entries(byMode(paint)).filter(([, c]) => !c.unread).map(([m]) => m);
const setOf = (facts, name) => facts.pages.flatMap((p) => p.sets).find((s) => s.name === name);

let out = await stored();
expect("the stored slice raises only its one real finding", keys(out), ["_Label | properties|single-option|Size"]);
expect("a stored run claims the families checkFacts ran", out.ran, ["naming", "structure", "properties", "metadata", "tokens", "accessibility", "states", "schema", "annotations"]);
expect("and names the families it cannot see", out.unseen, UNSEEN);
expect("a stored run says no time of its own: the same store gives the same output on any day", "at" in out, false);
expect("and names each check it dropped, on the component it was dropped from", [out.unstated.gaps.filter((g) => g.kind === "check").map((g) => g.at), out.unstated.assisted], [["Icon button | structure|overlay|State layer"], {}]);
// per fact: what one layer's store entry does not say is named at that layer, and nothing is written for it
{ const fx = fresh(), v = fx.specs[0].variants[0], at = "Button | " + v.name + " | /";
  v.fills = ["Opacity/loading"]; v.strokes = ["No/such", { type: "GRADIENT_LINEAR", stops: [] }, "IMAGE:FILL"];
  fx.specs[2].page = "Elsewhere";
  fx.specs[1].variants[0].children[0].props = { Size: "xl" };
  const f = factsFromSnapshot(input(fx)), b = setOf(f.facts, "Button").children[0], said = f.unstated.gaps.map((g) => g.kind + " " + g.at);
  expect("a bound paint whose colour the tokens do not hold is a gap, never black", [b.fills, b.strokes.map((p) => p.type)], [[{ type: "Opacity/loading", visible: true }], ["No/such", "GRADIENT_LINEAR", "IMAGE"]]);
  expect("…named at its layer, a gradient or an image not", said.filter((x) => x.includes("colour")), ["fill colour " + at, "stroke colour " + at]);
  expect("a component stored under a page the file does not list is a gap", said.filter((x) => x.startsWith("page ")), ["page " + (fx.specs[2].figmaName || fx.specs[2].name)]);
  const i = setOf(f.facts, fx.specs[1].name).children[0].children[0];
  expect("an instance whose values fit no stored variant is a gap, never the first variant", [said.filter((x) => x.startsWith("variant ")).length, i.children], [1, undefined]); }
{ const fx = fresh(), v = fx.specs[0].variants[0]; v.effects = ["DROP_SHADOW:spread"];
  v.children.push({ name: "Star", type: "INSTANCE", w: 1, h: 1, instanceOf: "Glyph / Star", instanceOfId: "x:1", instanceOfKey: "k" });
  for (const s of fx.tokens.textStyles) s.weight = "Poster";
  const f = factsFromSnapshot(input(fx));
  expect("a value taken by a rule is under assisted: a spread's size, another library's set name", [f.unstated.assisted["shadow spread"], f.unstated.assisted["set name"]], [["Button | " + v.name + " | /"], ["Glyph / Star"]]);
  expect("a weight no name gives is a gap, and another library's icon is none: no check asks how many variants it has", [...new Set(f.unstated.gaps.map((g) => g.kind))].sort(), ["font weight"]);
  v.children[v.children.length - 1].overrides = ["characters"];
  expect("the variant count is a gap only where a check asks for it: on the instance whose text is overridden", factsFromSnapshot(input(fx)).unstated.gaps.filter((g) => g.kind === "variant count").map((g) => g.at), ["Button | " + v.name + " | /Star"]);
  { const last = v.children[v.children.length - 1], asked = async (count) => { const { instanceOfVariants, ...was } = last; v.children[v.children.length - 1] = count === undefined ? was : { ...was, instanceOfVariants: count };
      const r = await auditStored(input(fx)); return [r.unstated.gaps.some((g) => g.kind === "variant count"), JSON.stringify(r).includes("an instance of Glyph, so the text is lost")]; };
    expect("…and none where the store counts them: a set of several is judged as the live run judges it, a set of one passes", [await asked(3), await asked(1), await asked()], [[false, true], [false, false], [true, false]]); }
  // the scanner stops at an instance: the same icon drawn inside another component's instance is never asked about
  const star = v.children.pop(); v.children.push({ name: "Part", type: "INSTANCE", w: 2, h: 2, instanceOf: "Part", children: [star] });
  expect("…never on one nested in another instance, where no check looks", factsFromSnapshot(input(fx)).unstated.gaps.filter((g) => g.kind === "variant count").map((g) => g.at), []);
  const read = (w) => { for (const s of fx.tokens.textStyles) s.weight = w; const g = factsFromSnapshot(input(fx)); return [g.unstated.gaps.some((x) => x.kind === "font weight"), JSON.stringify(g.facts).match(/"fontWeight":(\d+)/)?.[1]]; };
  expect("a weight is read by the one table, a slanted face by its weight", ["Demi Bold", "Bold Italic", "Italic"].map(read), [[false, "600"], [false, "700"], [false, "400"]]); }
// another library's component alone may hold a slash in its name: what the instance records tells it from a set's variant
// (`beside`: another instance of the same spec states its types, so the walk that took the spec records them; the store's own release does not say so)
{ const asked = (more, beside) => { const fx = fresh(), v = fx.specs[0].variants[0]; fx.tokens._meta.sources.K1.plugin = "0.153.0";
    if (beside) v.children.push({ name: "Chip", type: "INSTANCE", w: 1, h: 1, instanceOf: "Chip", instanceOfId: "x:2", instanceOfKey: "c", propTypes: { "Label#0:1000": "TEXT" } });
    v.children.push({ name: "Star", type: "INSTANCE", w: 1, h: 1, instanceOf: "Icons / Star", instanceOfId: "x:1", instanceOfKey: "k", overrides: ["characters"], ...more });
    const { unstated: u } = factsFromSnapshot(input(fx)); return [u.gaps.some((g) => g.kind === "variant count"), !!u.assisted["set name"]]; }, cell = { instanceOf: "Icons / Star / Size=lg" };
  expect("a slash in the name of another library's component alone is no set: its types name no variant, or the snapshot counts none",
    [asked({ propTypes: { "Label#0:1000": "TEXT" } }), asked({}, true), asked({ ...cell, instanceOfVariants: 4 })], [[false, false], [false, false], [false, false]]);
  expect("…and a set's variant where a type says so, or an older or failed read leaves the name to tell", [asked({ ...cell, propTypes: { Size: "VARIANT" } }), asked({}), asked({ unread: { instanceOfVariants: "late" } }, true)], [[true, false], [true, true], [true, true]]);
  expect("…an older spec kept in a store since taken by a newer walk included", asked(cell), [true, true]); }
// one main placed twice, once by a spec of an older walk: what the newer says of it is not lost to the order they come in
{ const fx = fresh(), star = { name: "Star", type: "INSTANCE", w: 1, h: 1, instanceOf: "Glyph / Size=lg", instanceOfId: "x:1", instanceOfKey: "k", overrides: ["characters"] };
  fx.specs[0].variants[0].children.push(star); (fx.specs[1].variants[0].children ||= []).push({ ...star, instanceOfVariants: 3 });
  const { facts } = factsFromSnapshot(input(fx)), kids = [0, 1].map((i) => setOf(facts, fx.specs[i].figmaName || fx.specs[i].name).children[0].children.at(-1));
  expect("a main an older walk placed first does not hide the count a newer instance of it records", kids.map((k) => k.mainComponent.parent.children.length), [0, 3]); }
{ const fx = fresh(), v = fx.specs[0].variants[0]; v.children.push({ name: "Star", type: "INSTANCE", w: 1, h: 1, instanceOf: "Icons / Star / Size=lg", instanceOfId: "x:1", instanceOfKey: "k", instanceOfVariants: 2 });
  const { parent, name } = setOf(factsFromSnapshot(input(fx)).facts, "Button").children[0].children.at(-1).mainComponent;
  expect("a set whose own name holds a slash is named whole, its variant after it", [parent.name, name], ["Icons / Star", "Size=lg"]); }
{ const fx = fresh(), s = fx.specs[0], said = (scales) => { const f = factsFromSnapshot(input(fx), {}, scales); return [setOf(f.facts, "Button").componentPropertyDefinitions.Selected?.defaultValue, f.unstated.gaps.filter((g) => g.kind === "default variant").map((g) => g.at)]; };
  s.props.Selected = ["False", "True"]; for (const v of s.variants) v.name = v.name.replace(/^(State=\w+)/, "$1, Selected=False"); s.defaultVariant = s.variants[0].name;
  const known = said(); delete s.defaultVariant;
  expect("a set's default that the store does not hold is a gap where the order of a True/False axis asks for it, never its first variant's", [known, said(), said({ Selected: ["False", "True"] })], [["False", []], [undefined, ["Button"]], [undefined, []]]); }
{ const fx = fresh(), placed = fx.specs[1].variants[0].children[0], label = fx.specs.find((x) => x.id === placed.instanceOfId);
  label.variants.push({ ...label.variants[0], name: "Size=lg" });
  Object.assign(placed, { props: { Size: "words" }, propValues: { Size: "lg", "Size#0:1000": "words" } });
  expect("an axis that shares its name with another property is read by its own key", setOf(factsFromSnapshot(input(fx)).facts, fx.specs[1].name).children[0].children[0].mainComponent.name, "Size=lg"); }
{ const fx = fresh(), v = fx.specs[1].variants[0], placed = v.children[0], path = (fx.specs[1].figmaName || fx.specs[1].name) + " | " + v.name + " | /";
  v.children.push({ ...placed, name: "Second" });
  placed.props = v.children.at(-1).props = {};
  const label = fx.specs.find((x) => x.id === placed.instanceOfId || (x.variants || []).some((y) => y.id === placed.instanceOfId));
  label.variants.push({ ...label.variants[0], name: "Size=lg" });
  const layers = [path + placed.name, path + "Second"];
  expect("an instance that records no variant values takes the first one, marked at every layer that places it", factsFromSnapshot(input(fx)).unstated.assisted.variant, layers);
  placed.props = v.children.at(-1).props = { Size: "xl" };
  expect("…and one no variant fits is a gap at every layer that places it", factsFromSnapshot(input(fx)).unstated.gaps.filter((g) => g.kind === "variant").map((g) => g.at), layers); }
{ const fx = fresh(), v = fx.specs[0].variants[0]; v.fills = "mixed";
  const f = factsFromSnapshot(input(fx));
  expect("paints the store calls only mixed are a gap, and no paint is written", [setOf(f.facts, "Button").children[0].fills, f.unstated.gaps.map((g) => g.kind)], [undefined, ["fill colour"]]); }
// a text painted in parts, as the store records it since its 0.131.0: every part is read
{ const read = async (second, extra) => { const fx = fresh(), v = fx.specs[0].variants[0], bg = "Colour/Bg/default";
    v.fills = [bg]; v.children.push({ name: "Count", type: "TEXT", w: 40, h: 20, x: 0, y: 0, text: "12 of 40", textStyle: "literal", fontSize: 14, fontFamily: "Inter", fontStyle: "Regular",
      fillRanges: [{ start: 0, end: 2, fills: ["#000000"] }, { start: 2, end: 8, fills: [second] }], ...extra });
    const f = factsFromSnapshot(input(fx)), n = setOf(f.facts, "Button").children[0].children.at(-1), out = await stored(fx);
    return { runs: (n.fillRuns || []).map((x) => [x.characters, x.fills.length, !!x.boundVariables.fills]), gaps: f.unstated.gaps.map((g) => g.kind + " " + g.at.split(" | ").pop()), keys: keys(out).filter((k) => /Count/.test(k)) }; };
  const pale = await read("#ffffff");
  expect("a text stored in parts gives each part its words and paints, and no gap", [pale.runs, pale.gaps], [[["12", 1, false], [" of 40", 1, false]], []]);
  expect("…and a part no one can read is raised from the store", pale.keys.includes("Button | accessibility|contrast|/Count"), true);
  expect("…a part whose colour the tokens do not hold is a gap at that text", (await read("No/such")).gaps, ["fill colour /Count"]);
  expect("a text whose size the store does not say is a gap", (await read("#ffffff", { fontSize: undefined })).gaps, ["font size /Count"]); }

// a name two collections hold is the one the layer records, and with none recorded it is neither
{ const fx = fresh(), v = fx.specs[0].variants[0], at = "Button | " + v.name + " | /", bg = "Colour/Bg/default", C = fx.tokens.collections;
  C.Primitives.values.Value[bg] = "#ff0000";
  C.Semantic.values.Light["Opacity/loading"] = C.Semantic.values.Dark["Opacity/loading"] = 0.5;
  v.children.push({ name: "Veil", type: "RECTANGLE", w: 1, h: 1, x: 0, y: 0, opacity: 0, bindings: { opacity: "Opacity/loading" } });
  const T = { ...fx.settings.tokens, pageSurfaces: [bg] };
  const read = (collections) => { if (collections) v.collections = collections; else delete v.collections;
    const f = factsFromSnapshot(input(fx), T); return { f, fill: setOf(f.facts, "Button").children[0].fills[0], said: f.unstated.gaps.map((g) => g.kind + " " + g.at) }; };
  const none = read(null);
  expect("a paint whose name two collections hold, with none recorded, is a gap, never the first collection's colour", [none.fill, none.said.includes("fill colour " + at)], [{ type: bg, visible: true }, true]);
  expect("…its reason names both collections", none.f.unstated.gaps.find((g) => g.at === at)?.why, "`" + bg + "` is in the collections Semantic and Primitives, and the store does not say which this is");
  expect("…and the one a layer records is taken", [read({ [bg]: "Primitives" }).fill.color, read({ [bg]: "Primitives" }).said.includes("fill colour " + at)], [{ r: 1, g: 0, b: 0 }, false]);
  expect("…one recorded that the tokens do not hold is no other collection's", read({ [bg]: "Elsewhere" }).fill, { type: bg, visible: true });
  expect("a layer at opacity 0 through such a name is a gap", none.said.includes("opacity " + at + "Veil"), true);
  const zero = await none.f.resolveVar("Opacity/loading");
  expect("…and resolveVar keeps its name with no collection, and never calls it zero", [zero.name, zero.collection, zero.zero], ["Opacity/loading", null, false]);
  C.Semantic.values.Light["Opacity/loading"] = C.Semantic.values.Dark["Opacity/loading"] = 0;
  const off = read(null); C.Primitives.values.Value["Opacity/loading"] = 0;
  expect("…save where every collection holds it at 0 in every mode: then it is zero whichever it is, and no gap", [(await off.f.resolveVar("Opacity/loading")).zero, off.said.includes("opacity " + at + "Veil")], [true, false]);
  expect("a page surface two collections hold is a gap, and no surface", [none.f.file.surfaces, none.f.file.surfacesShared, none.said.filter((x) => x.startsWith("page surface"))], [[], [{ name: bg, collections: ["Semantic", "Primitives"] }], ["page surface " + bg]]);
  expect("…and so is one the tokens do not hold", factsFromSnapshot(input(fresh()), { pageSurfaces: ["No/such"] }).unstated.gaps.map((g) => g.kind + " " + g.at), ["page surface No/such"]);
  const page = (primitive, light) => { const y = fresh(), K = y.tokens.collections; K.Primitives.values.Value[bg] = primitive; K.Semantic.values.Light[bg] = light; const r = factsFromSnapshot(input(y), { pageSurfaces: [bg] }); return [r.file.surfaces.map((s) => modesOf(s.colours).join("/")), r.unstated.gaps.filter((g) => g.kind === "page surface").map((g) => g.why)]; };
  expect("…a number of the same name is no surface, so the one colour is", page(8, "#ffffff"), [["Light/Dark"], []]);
  expect("…a value that cannot be read may be a colour, so the name is in both collections and neither is taken", page(null, "#ffffff"), [[], ["`" + bg + "` is in the collections Semantic and Primitives, and the store does not say which this is"]]);
  { const z = fresh(), K = z.tokens.collections, all = (m) => Object.fromEntries(["Light", "Dark"].map((k) => [k, m])); K.Semantic.values.Light[bg] = K.Semantic.values.Dark[bg] = "#ffffff";
    K.Hues = { id: "C:Hues", modes: ["Dark", "Dim"], defaultMode: "Dark", values: { Dark: { ink: "#000000" }, Dim: { ink: "#111111" } }, alias: {}, aliasTo: {} };
    K.Part = { id: "C:Part", modes: ["Light", "Dark"], defaultMode: "Light", values: all({ [bg]: "#eeeeee" }), alias: all({ [bg]: "ink" }), aliasTo: all({ [bg]: { id: "v", collection: "Gone", collectionId: "C:Gone", modeId: "1:0", modes: 2 } }) };
    expect("…and so is one whose colour the store holds but cannot settle in any mode", factsFromSnapshot(input(z), { pageSurfaces: [bg] }).file.surfaces.length, 0); }
  { const z = fresh(); delete z.tokens.collections.Semantic.values.Dark[bg];
    expect("…a mode that lacks the name says so to the scan, which says it", byMode(factsFromSnapshot(input(z), { pageSurfaces: [bg] }).file.surfaces[0].colours).Dark, { unread: bg + ", which has no value in Semantic's Dark" }); }
  expect("…a mode whose colour cannot be read leaves the others measured", page(8, null), [["Dark"], []]);
  const y = fresh(); y.tokens.collections.Semantic.values.Light[bg] = y.tokens.collections.Semantic.values.Dark[bg] = null;
  expect("…and with none in any mode, a gap and no surface", ((r) => [r.file.surfaces, r.unstated.gaps.filter((g) => g.kind === "page surface").length])(factsFromSnapshot(input(y), { pageSurfaces: [bg] })), [[], 1]); }

// Rule 1: only COMPONENT variants
const F = factsFromSnapshot(input(fresh()));
expect("rule 1: a FRAME rendering with a boolean on is not a variant", setOf(F.facts, "Button").children.map((v) => v.name), ["State=Rest", "State=Hover", "State=Loading"]);
{ const fx = fresh(); for (const v of fx.specs[0].variants) v.type = "COMPONENT";
  expect("…read as variants, they raise a state that renders nothing", keys(await stored(fx)).filter((k) => k.includes("states|")), ["Button | states|State=Hover, Show icon=True", "Button | states|gap|Show icon=True"]); }

// Rule 2: findAll, for a layer at opacity 0 through a variable 0 in every mode
expect("rule 2: each variant answers findAll", setOf(F.facts, "Button").children.every((v) => typeof v.findAll === "function"), true);
{ const checkFacts = await loadCheckFacts(), f = factsFromSnapshot(input(fresh()));
  for (const v of setOf(f.facts, "Button").children) delete v.findAll;
  const r = await checkFacts(f.facts, FX.settings.tokens, FX.settings.optionOrder, [], f.resolveVar, f.file);
  expect("…and without it the label hidden under the spinner is judged by its own opacity, 0 in every mode: not shown, so no contrast",
    r.audited.flatMap((e) => e.candidates.map((c) => c.key)).filter((k) => k.startsWith("accessibility|contrast")), []); }
expect("resolveVar says a variable that is 0 in every mode is zero", await F.resolveVar("Opacity/loading"), { name: "Opacity/loading", collection: "Primitives", collectionId: "Primitives", key: null, zero: true });

// The WCAG checks from a stored snapshot: each colour token's every mode, the page surfaces, the KB's component pages
{ const fx = fresh();
  fx.tokens.collections.Semantic.values.Light["Colour/Icon/faint"] = "#333333"; fx.tokens.collections.Semantic.values.Dark["Colour/Icon/faint"] = "#111111";
  fx.specs[0].variants[0].children[0].children.push({ name: "Glyph", type: "VECTOR", w: 16, h: 16, x: 0, y: 0, fills: ["Colour/Icon/faint"] });
  delete fx.specs[0].props.State;   // not interactive, so its icon is not a label's repeat (an interactive set's icon beside its label is skipped)
  const T = Object.assign({}, fx.settings.tokens, { nonTextContrast: 3, pageSurfaces: ["Colour/Bg/default"] });
  const r = await auditStored(input(fx), T, fx.settings.optionOrder);
  expect("a stored icon token that passes in Light and fails in Dark is raised, naming the mode",
    r.audited.flatMap((e) => e.candidates.filter((c) => /^accessibility\|non-text\|/.test(c.key)).map((c) => e.set + " | " + c.text.replace(/, so .*/, ""))),
    ['Button | Icon "Glyph" has 1.1:1 contrast against its surface in Dark, below the 3:1 non-text minimum (WCAG 1.4.11)']);
  const f = factsFromSnapshot(input(fx), T);
  expect("resolveVar gives a colour token's every mode", modesOf((await f.resolveVar("Colour/Icon/faint")).colours), ["Light", "Dark"]);
  expect("the page surfaces the settings name, in every mode, and the KB's component pages reach the scan",
    [f.file.surfaces.map((x) => x.name + ":" + modesOf(x.colours).join("/")), "checkbox" in (f.file.kb || {})], [["Colour/Bg/default:Light/Dark"], true]); }

// Rule 3: a property the links name counts as used
expect("rule 3: the set carries the properties its links name", setOf(F.facts, "Button").linked, ["Show icon", "Label"]);
{ const fx = fresh(); fx.specs[0].links = { Label: fx.specs[0].links.Label };
  expect("…without it, the boolean whose layer is hidden by default reads as unused", keys(await stored(fx)).filter((k) => k.includes("unused")), ["Button | properties|unused|Show icon"]); }
expect("a layer's reference comes from the links, by its path", setOf(F.facts, "Button").children[0].children[0].children[0].componentPropertyReferences, { characters: "Label" });

// Rule 4: an instance the store did not walk takes the stored main's variant's children
const lab = setOf(F.facts, "Icon button").children[0].children[0];
expect("rule 4: an unwalked instance holds its main's layers", lab.children.map((c) => c.type + " " + c.name), ["TEXT Label"]);
expect("…and its main is the stored set's variant", [lab.mainComponent.name, lab.mainComponent.parent.name, lab.mainComponent.parent.children.length], ["Size=md", "_Label", 1]);
// Unseen: a finding under a family the store cannot see is never raised from it
{ const checkFacts = await loadCheckFacts(), f = factsFromSnapshot(input(fresh()));
  const raw = await checkFacts(f.facts, FX.settings.tokens, FX.settings.optionOrder, [], f.resolveVar, f.file);
  expect("the store keeps no lock, so the raw scan reads the overlay as unlocked", raw.audited.flatMap((e) => e.candidates.map((c) => c.key)).filter((k) => k.startsWith("structure|overlay")), ["structure|overlay|State layer"]);
  expect("…and the stored run drops it, since its family is unseen", keys(out).filter((k) => k.includes("overlay")), []); }

// Tokens: bindings by name, a styled text's font bindings from its style, the file's local counts
const label = setOf(F.facts, "Button").children[0].children[0].children[0];
expect("a styled text takes its style's font bindings", Object.keys(label.boundVariables).sort(), ["fills", "fontFamily", "fontSize", "fontStyle"]);
expect("a bound fill's colour is the token's, in the default mode", label.fills[0].color, { r: 17 / 255, g: 17 / 255, b: 17 / 255 });
expect("the file counts only the tokens it owns, as the live scan does", [F.file.collections.length, F.file.variables, F.file.textStyles, F.file.effectStyles, F.file.pages], [1, 1, 0, 0, 4]);
{ const g = factsFromSnapshot({ ...input(fresh()), specs: [Object.assign(fresh().specs[0], { variants: [Object.assign(fresh().specs[0].variants[0], { modes: { Semantic: "Dark" } })] })] });
  expect("a layer set to a mode reads its bound colours in that mode", setOf(g.facts, "Button").children[0].fills[0].color, { r: 0, g: 0, b: 0 }); }
// (report ccaf5c15: a colour that points into another collection, whose modes are its own)
{ const led = (modes, gone, mates) => { const fx = fresh(), K = fx.tokens.collections, bg = "Colour/Part/ink", v = fx.specs[0].variants[0];
    K.Hues = { id: "C:Hues", modes: ["Dark", "Light"], defaultMode: "Dark", values: { Dark: { ink: "#000000" }, Light: { ink: "#ffffff" } }, alias: {}, aliasTo: {} };
    K.Part = { id: "C:Part", modes: ["Light"], defaultMode: "Light", values: { Light: { [bg]: "#ffffff" } }, alias: { Light: { [bg]: "ink" } }, aliasTo: { Light: { [bg]: { id: "v", collection: "Hues", collectionId: "C:Hues", modeId: "1:0", modes: 2 } } } };
    if (gone) delete K.Hues;
    if (mates) for (const f of ["values", "alias", "aliasTo"]) K.Part[f].Dark = K.Part[f].Light;
    if (mates) K.Part.modes = ["Dark", "Light"];
    v.children[0].fills = [bg]; if (modes) v.modes = modes;
    return factsFromSnapshot(input(fx), { pageSurfaces: [bg] }); };
  const inkOf = (r) => setOf(r.facts, "Button").children[0].children[0].fills[0].color;
  expect("a colour that points into another collection is read in that one's mode, the default or the layer's", [inkOf(led()), inkOf(led({ Hues: "Light" }))], [{ r: 0, g: 0, b: 0 }, { r: 1, g: 1, b: 1 }]);
  expect("...a layer set in one collection's mode leaves the others in their own, two of one theme too", [inkOf(led({ Part: "Light" }, false, true)), inkOf(led({ Part: "Light", Hues: "Light" }, false, true))], [{ r: 0, g: 0, b: 0 }, { r: 1, g: 1, b: 1 }]);
  expect("...and a page surface in each mode that moves it", Object.fromEntries(Object.entries(byMode(led().file.surfaces[0].colours)).map(([m, c]) => [m, c.r])), { Dark: 0, Light: 1 });
  expect("...one the store does not settle is a gap, never the stored colour", [inkOf(led(null, true)), led(null, true).unstated.gaps.some((g) => g.kind === "fill colour" && /aliases ink/.test(g.why)), led(null, true).unstated.gaps.some((g) => g.kind === "variable value" && /Colour\/Part\/ink/.test(g.at))], [undefined, true, true]); }
// (at rest every collection is in its own default: Part's, Light, is not Hues's, whose default is Dark; an older store read the
// alias in Hues's Light, so there the value nobody set a mode for is not the one it keeps)
{ const rests = (old) => { const fx = fresh(), K = fx.tokens.collections, bg = "Colour/Part/ink", way = { [bg]: "ink" }, led = { [bg]: { id: "v", collection: "Hues", collectionId: "C:Hues", modeId: "1:0", modes: 2, further: [] } }, v = fx.specs[0].variants[0];
    K.Hues = { id: "C:Hues", modes: ["Dark", "Light"], defaultMode: "Dark", values: { Dark: { ink: "#000000" }, Light: { ink: "#ffffff" } }, alias: {}, ...(!old && { aliasTo: {} }) };
    K.Part = { id: "C:Part", modes: ["Light", "Dark"], defaultMode: "Light", values: { Light: { [bg]: "#ffffff" }, Dark: { [bg]: "#000000" } }, alias: { Light: way, Dark: way }, ...(!old && { aliasTo: { Light: led, Dark: led } }) };
    v.children[0].fills = [bg];
    const r = factsFromSnapshot(input(fx));
    return [(setOf(r.facts, "Button").children[0].children[0].fills[0].color || {}).r, r.unstated.gaps.filter((g) => ["variable value", "fill colour"].includes(g.kind)).map((g) => [g.kind, /does not say whose/.test(g.why)])]; };
  expect("a colour nobody set a mode for is read with each collection in its own default, not in the mode its own is named after", rests(false), [0, []]);
  expect("...and an older store, which kept the one of that name, says it is not known", rests(true), [undefined, [["fill colour", true], ["variable value", true]]]); }
// (the same layer in a stored run: its colour in every mode, the collections it pins in the mode each is set to)
{ const fx = fresh(), K = fx.tokens.collections, n = "Colour/Part/ink", to = (collection) => ({ id: "v", collection, collectionId: "C:" + collection, modeId: "1:0", modes: 2 });
  const each = (f) => ({ Compact: f, Wide: f });
  K.Hues = { id: "C:Hues", modes: ["Light", "Dark"], defaultMode: "Light", values: { Light: { ink: "#333333" }, Dark: { ink: "#eeeeee" } }, alias: {}, aliasTo: {} };
  K.Part = { id: "C:Part", modes: ["Compact", "Wide"], defaultMode: "Compact", values: { Compact: { [n]: "#333333", raw: "#000000" }, Wide: { [n]: "#333333", raw: "#ffffff" } }, alias: each({ [n]: "ink" }), aliasTo: each({ [n]: to("Hues") }) };
  const f = factsFromSnapshot(input(fx));
  const seen = async (name, pins) => { const t = await f.resolveVar(name, pins); return Object.fromEntries(Object.entries(byMode(t.colours)).map(([m, c]) => [m, c.unread || Math.round(c.r * 255)])); };
  expect("a stored colour is given in its collection's modes and in those of the one it points into", await seen(n), { "Compact, Light": 51, "Compact, Dark": 238, "Wide, Light": 51, "Wide, Dark": 238 });
  expect("...with that one pinned, in its mode alone", [await seen(n, { Hues: "Dark" }), await seen(n, { Hues: "Light" })], [{ Compact: 238, Wide: 238 }, { Compact: 51, Wide: 51 }]);
  expect("...with only its own pinned, still in the other's modes", await seen(n, { Part: "Wide" }), { Light: 51, Dark: 238 });
  expect("...and a colour that points nowhere, in the mode its collection is pinned to", await seen("raw", { Part: "Wide" }), { "": 255 });
  K.Brand = { id: "C:Brand", extends: "Hues", modes: ["Light", "Dark"], defaultMode: "Light", values: { Light: {}, Dark: {} }, alias: {}, aliasTo: {} };
  expect("...and in a mode of a collection that extends one it is read through, not known and said why; one that extends no such one changes nothing", [Object.values(await seen(n, { Brand: "Dark" })).every((x) => /a mode of Brand, an extended collection/.test(x)), await seen("raw", { Brand: "Dark" })], [true, { Compact: 0, Wide: 255 }]);
  delete K.Brand;
  K.Part.values = { Compact: { ...K.Part.values.Compact, dim: 100 }, Wide: { ...K.Part.values.Wide, dim: 0 } };
  const dim = factsFromSnapshot(input(fx)), numbers = async (pins) => byMode((await dim.resolveVar("dim", pins, true)).numbers);
  expect("a stored number is given in its modes where one is asked for, 0 too, a pinned one alone", [await numbers(), await numbers({ Part: "Wide" }), "numbers" in (await dim.resolveVar("dim"))], [{ Compact: 100, Wide: 0 }, { "": 0 }, false]);
  // (it moves in the other collection in one of its own modes alone; and there to one the store does not hold)
  K.Part.values.Wide.half = "#333333"; K.Part.values.Compact.half = "#000000"; K.Part.alias = { Compact: {}, Wide: { half: "ink" } }; K.Part.aliasTo = { Compact: {}, Wide: { half: to("Hues") } };
  expect("...one led on in one mode alone, in every combination", await factsFromSnapshot(input(fx)).resolveVar("half").then((t) => Object.values(byMode(t.colours)).map((c) => Math.round(c.r * 255))), [0, 0, 51, 238]);
  K.Part.aliasTo.Wide.half = { id: "g", collection: "Gone", collectionId: "C:Gone", modeId: "9:0", modes: 2 };
  expect("...and one led to a collection the store does not hold says its other modes are not known", /^half, which aliases ink, .*: its other modes are not known$/.test((await factsFromSnapshot(input(fx)).resolveVar("half")).colours.more), true); }
// (a snapshot of before plugin 0.151.0 says an alias's name and not its collection: one held by a collection of several modes moves
// unseen, so its colour is known only at rest; one held by collections of one mode alone is the value stored)
{ const fx = fresh(), K = fx.tokens.collections, each = (f) => ({ Compact: f, Wide: f });
  K.Hues = { id: "C:Hues", modes: ["Light", "Dark"], defaultMode: "Light", values: { Light: { ink: "#333333", deep: "#333333" }, Dark: { ink: "#eeeeee", deep: "#eeeeee" } }, alias: {} };
  K.Raw = { id: "C:Raw", modes: ["Value"], values: { Value: { grey: "#333333", led: "#333333" } }, alias: { Value: { led: "deep" } } };
  K.Old = { id: "C:Old", modes: ["Compact", "Wide"], defaultMode: "Compact", values: each({ moves: "#333333", rests: "#333333", far: "#333333", lost: "#333333" }), alias: each({ moves: "ink", rests: "grey", far: "led", lost: "nobody" }) };
  K.Mate = { id: "C:Mate", modes: ["Dark", "Light"], defaultMode: "Light", values: { Light: { mate: "#333333" }, Dark: { mate: "#eeeeee" } }, alias: { Light: { mate: "ink" }, Dark: { mate: "ink" } } };
  const said = async (n) => { const c = (await factsFromSnapshot(input(fx)).resolveVar(n)).colours, at = (m) => { const x = c.inModes({ Old: "Compact", Hues: "Light", Mate: "Light", ...m }); return x.unread ? /does not say whose/.test(x.unread) : "known"; };
    return [at({}), at({ Old: "Wide" }), at({ Hues: "Dark", Mate: "Dark" }), Object.keys(c.cols).sort().join()]; };
  expect("an alias an older snapshot says no collection for is known where every collection it may lead to gives its value, and else said, straight or through another",
    [await said("moves"), await said("far"), await said("rests")], [["known", "known", true, "Hues,Old"], ["known", "known", true, "Hues,Old"], ["known", "known", "known", "Old"]]);
  expect("...one to a variable not held is known only at rest, and one to a collection of its own axis in every mode", [await said("lost"), (await said("mate")).slice(0, 3)], [["known", true, "known", "Old"], ["known", "known", "known"]]); }
// (a layer's own mode of the collection the alias may lead to: as unknown as the page's, and said, never the value stored at rest)
{ const old = (modes, name = "moves", way = name) => { const fx = fresh(), K = fx.tokens.collections, v = fx.specs[0].variants[0], each = (f) => ({ Compact: f, Wide: f });
    K.Hues = { id: "C:Hues", modes: ["Light", "Dark"], defaultMode: "Light", values: { Light: { ink: "#333333", dim: 0 }, Dark: { ink: "#eeeeee", dim: 100 } }, alias: {} };
    K.Raw = { id: "C:Raw", modes: ["Value"], values: { Value: { grey: "#333333", led: "#333333" } }, alias: { Value: { led: "ink" } } };
    K.Old = { id: "C:Old", modes: ["Compact", "Wide"], defaultMode: "Compact", values: each({ moves: "#333333", far: "#333333", rests: "#333333", fade: 0 }), alias: each({ moves: "ink", far: "led", rests: "grey", fade: "dim" }) };
    v.children[0].fills = [way]; if (modes) v.modes = modes;
    return factsFromSnapshot(input(fx)); };
  const pinned = async (name, pins) => { const c = (await old(null).resolveVar(name, pins)).colours.inModes({ Old: "Compact", Hues: "Light" }); return c.unread ? /does not say whose/.test(c.unread) : "known"; };
  expect("an older snapshot's alias under a layer's own mode is known where that is the one Figma read it in, straight or through another, and else said", [await pinned("moves", { Hues: "Dark" }), await pinned("far", { Hues: "Dark" }), await pinned("moves", { Hues: "Light" }), await pinned("rests", { Hues: "Dark" })], [true, true, "known", "known"]);
  const fill = (modes, name) => { const r = old(modes, name); return [(setOf(r.facts, "Button").children[0].children[0].fills[0].color || {}).r, r.unstated.gaps.filter((g) => g.kind === "fill colour").map((g) => /does not say whose/.test(g.why))]; };
  expect("...and the layer's own paint is a gap there, never the colour stored at rest", [fill({ Hues: "Dark" }, "moves"), fill({ Hues: "Dark" }, "far"), fill({ Hues: "Light" }, "moves"), fill(null, "moves")], [[undefined, [true]], [undefined, [true]], [0.2, []], [0.2, []]]);
  expect("...nor is one stored 0 in every mode zero where the collection it may lead to holds another", (await old(null).resolveVar("fade")).zero, false); }
// (what the scan could not judge in a mode reaches the run's gaps, by the layer it met it on)
{ const lost = async (ink) => { const fx = fresh(), K = fx.tokens.collections, v = fx.specs[0].variants[0], bg = "Colour/Part/bg";
    K.Part = { id: "C:Part", modes: ["Compact", "Wide"], defaultMode: "Compact", values: { Compact: { ink: "#333333", [bg]: "#ffffff" }, Wide: { ink: "#333333", [bg]: "#ffffff" } }, alias: { Compact: {}, Wide: ink ? { ink } : {} }, aliasTo: { Compact: {}, Wide: ink ? { ink: { id: "g", collection: "Gone", collectionId: "C:Gone", modeId: "9:0", modes: 2 } } : {} } };
    v.fills = [bg]; v.children[0].fills = ["ink"];
    return (await stored(fx)).unstated.gaps.filter((g) => g.kind === "contrast").map((g) => [/^Button/.test(g.at), /^ink, which aliases gone/.test(g.why)]); };
  expect("a colour a mode of which the store does not hold is a contrast gap of the run, on its layer, and one it holds is none", [(await lost("gone")).some((x) => x.every(Boolean)), await lost(null)], [true, []]); }
expect("a page with no stored component is still listed, in order", F.facts.pages.map((p) => p.name), ["Cover", "❖ Button", "❖ Icon button", "_Parts"]);
{ const fx = fresh(); fx.specs[2].variants[0].children[0] = { name: "Gone", type: "INSTANCE", w: 1, h: 1, instanceOf: null };
  const f = factsFromSnapshot(input(fx));
  expect("an instance the plugin recorded with no main has none", await setOf(f.facts, "Spinner").children[0].getMainComponentAsync(), null); }

// A note as the live scan reads it: the plain label, so annotations|copied keys agree across a live and a stored run
{ const fx = fresh(); fx.specs[0].variants[0].children[0].notes = [{ text: "The **Value** table, see `Row` and [the spec](https://x.test)" }];
  const f = factsFromSnapshot(input(fx));
  expect("a stored note reaches the scanner as its plain text, not its markdown", setOf(f.facts, "Button").children[0].children[0].annotations, [{ label: "The Value table, see Row and the spec" }]);
  expect("emphasis marks go, a word's own underscores and a bare asterisk stay", [plainNote("_em_ and *em*"), plainNote("snake_case_name"), plainNote("2 * 3 * 4")], ["em and em", "snake_case_name", "2 * 3 * 4"]); }

// Set-level notes are not stored: the check that reads them is unseen, so it is not raised from the store
expect("the set frame's own layout is unseen, so the store never closes its no-autolayout row", UNSEEN.includes("structure|no-autolayout|set"), true);
expect("the family that reads a set's own notes is unseen", UNSEEN.includes("annotations|copied"), true);
// figma-standard rule 40 (S2 H1): an icon-only component's name is its caller's in code, so no run, stored or live, asks
// Figma for it: an icon button with no visible text and no property is not raised from the store
{ const fx = fresh(); fx.specs = fx.specs.filter((s) => s.name !== "_Label");
  const r = await auditStored(input(fx), fx.settings.tokens, fx.settings.optionOrder);
  expect("a stored icon button with no text of its own raises no accessibility|name", r.audited.flatMap((e) => e.candidates.map((c) => c.key)).filter((k) => k.includes("accessibility|name")), []); }

// What the store holds, for the writer's `held`
expect("held lists every layer path a set's variants draw, inside instances too, and which carry a fill",
  [F.held.Button.includes("/"), F.held.Button.includes("/Content/Label"), F.held.Button.includes("/Content/Label|fills"), F.held.Button.includes("/Spinner/Shape"), F.held.Button.includes("/Icon")], [true, true, true, true, false]);

// A148: the store keeps a shadow's spread (`DROP_SHADOW:spread`) and a frame's clip (`clips`), so a stored run raises a
// spread Figma draws nothing for, as the live scan does
{ const fx = fresh(); const content = fx.specs[0].variants[0].children[0];
  content.effects = ["DROP_SHADOW:spread"];
  const raised = keys(await stored(fx)).filter((k) => k.includes("dead-spread"));
  content.clips = true; content.fills = ["Colour/Bg/default"];
  expect("a stored spread on a frame with no fill is raised, and on a filled clipping frame it is not",
    [raised, keys(await stored(fx)).filter((k) => k.includes("dead-spread"))], [["Button | structure|dead-spread|/Content"], []]); }

console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
