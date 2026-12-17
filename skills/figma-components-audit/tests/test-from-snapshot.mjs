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
const setOf = (facts, name) => facts.pages.flatMap((p) => p.sets).find((s) => s.name === name);

let out = await stored();
expect("the stored slice raises only its one real finding", keys(out), ["_Label | properties|single-option|Size"]);
expect("a stored run claims the families checkFacts ran", out.ran, ["naming", "structure", "properties", "metadata", "tokens", "accessibility", "states", "schema", "annotations"]);
expect("and names the families it cannot see", out.unseen, UNSEEN);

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
  expect("…without it the label hidden under the spinner is judged as text on its surface",
    r.audited.flatMap((e) => e.candidates.map((c) => c.key)).filter((k) => k.startsWith("accessibility|contrast")), ["accessibility|contrast|/Content/Label"]); }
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
  expect("resolveVar gives a colour token's every mode", Object.keys((await f.resolveVar("Colour/Icon/faint")).colours), ["Light", "Dark"]);
  expect("the page surfaces the settings name, in every mode, and the KB's component pages reach the scan",
    [f.file.surfaces.map((x) => x.name + ":" + Object.keys(x.colours).join("/")), "checkbox" in (f.file.kb || {})], [["Colour/Bg/default:Light/Dark"], true]); }

// Rule 3: a property the links name counts as used
expect("rule 3: the set carries the properties its links name", setOf(F.facts, "Button").linked, ["Show icon", "Label"]);
{ const fx = fresh(); fx.specs[0].links = { Label: fx.specs[0].links.Label };
  expect("…without it, the boolean whose layer is hidden by default reads as unused", keys(await stored(fx)).filter((k) => k.includes("unused")), ["Button | properties|unused|Show icon"]); }
expect("a layer's reference comes from the links, by its path", setOf(F.facts, "Button").children[0].children[0].children[0].componentPropertyReferences, { characters: "Label" });

// Rule 4: an instance the store did not walk takes the stored main's variant's children
const lab = setOf(F.facts, "Icon button").children[0].children[0];
expect("rule 4: an unwalked instance holds its main's layers", lab.children.map((c) => c.type + " " + c.name), ["TEXT Label"]);
expect("…and its main is the stored set's variant", [lab.mainComponent.name, lab.mainComponent.parent.name, lab.mainComponent.parent.children.length], ["Size=md", "_Label", 1]);
{ const fx = fresh(), checkFacts = await loadCheckFacts(), raw = async (specs) => { const f = factsFromSnapshot({ ...input(fx), specs });
    const r = await checkFacts(f.facts, FX.settings.tokens, FX.settings.optionOrder, [], f.resolveVar, f.file);
    return r.audited.flatMap((e) => e.candidates.map((c) => e.set + " | " + c.key)).filter((k) => k.includes("accessibility|name")); };
  expect("…without the main's layers, an icon button whose label is a part reads as having no name",
    [await raw(fx.specs), await raw(fx.specs.filter((s) => s.name !== "_Label"))], [[], ["Icon button | accessibility|name"]]); }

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
// figma-standard rule 40: the name is the set's Label TEXT property or its visible text, both stored, so the store runs it
expect("accessibility|name reads only stored facts, so it is not unseen", UNSEEN.includes("accessibility|name"), false);
{ const named = async (props) => { const fx = fresh(); fx.specs = fx.specs.filter((s) => s.name !== "_Label");
    Object.assign(fx.specs.find((s) => s.name === "Icon button").props, props);
    const r = await auditStored(input(fx), { ...fx.settings.tokens, nameProp: "Label" }, fx.settings.optionOrder);
    return r.audited.flatMap((e) => e.candidates.map((c) => e.set + " | " + c.key)).filter((k) => k.includes("accessibility|name")); };
  expect("an icon button with no visible text and no Label property is raised from the store; one with a Label TEXT property is not, nor one with a Caption",
    [await named({}), await named({ Label: "TEXT" }), await named({ Caption: "TEXT" })],
    [["Icon button | accessibility|name"], [], ["Icon button | accessibility|name"]]); }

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
