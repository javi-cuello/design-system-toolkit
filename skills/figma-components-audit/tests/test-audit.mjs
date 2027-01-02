// Runs the components scanner's checks in node against captured facts, with
// no Figma. The scanner body returns checkFacts when `figma` is not in scope.
//   node skills/figma-components-audit/tests/test-audit.mjs
//
// The fixture is a slice of one real 120-set web library — eight sets, every
// node the walk visits, only the properties the rules read — dumped through
// the bridge on 2026-09-22 and renumbered to illustrative ids. Its expected
// findings are the ones the same scanner raised LIVE on that file the same
// day, so the first case pins the seam to a real run; the rest mutate a copy
// to reach the sites a clean library never fires.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import modesOf from "../../../tools/tokens/modes.cjs";
const { axisKey } = modesOf;

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "scanner", "audit.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const checkFacts = await new AsyncFunction(src)();
const FX = JSON.parse(readFileSync(join(here, "fixtures", "library-slice.json"), "utf8"));

let failed = 0, passed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}
const fresh = () => JSON.parse(JSON.stringify(FX));
const run = (fx, opts = {}) => checkFacts({ pages: fx.pages }, opts.tokens || fx.settings.tokens, opts.scales || fx.settings.optionOrder,
  opts.targets || [], async (id) => (id in fx.vars ? fx.vars[id] : null), fx.file);
// Findings as "set | sev rule | text", the e.g. list cut off after the counts.
const rows = (r, set) => r.audited.filter((e) => !set || e.set === set)
  .flatMap((e) => e.candidates.map((c) => e.set + " | " + c.sev + " " + c.rule + " | " + c.text.replace(/ — e\.g\. .*$/, "")));
// The same rows, picked by what a finding is about. A filter on the sentence
// passes vacuously the day the sentence is reworded; a key does not move.
const keyed = (r, set, re) => r.audited.filter((e) => !set || e.set === set)
  .flatMap((e) => e.candidates.filter((c) => re.test(c.key)).map((c) => e.set + " | " + c.sev + " " + c.rule + " | " + c.text.replace(/ — e\.g\. .*$/, "")));
const find = (fx, name) => { for (const p of fx.pages) for (const s of p.sets) if (s.name === name) return s; throw new Error(name); };
const descend = (n, f) => { f(n); if (n.type !== "INSTANCE") for (const c of n.children || []) descend(c, f); };
const paint = (r, g, b) => [{ type: "SOLID", visible: true, opacity: 1, color: { r, g, b } }];
const leaf = (type, name, extra) => Object.assign({ id: "0:0", type, name, visible: true, fills: [], strokes: [], effects: [], opacity: 1, boundVariables: {} }, extra);

// ---- The slice reproduces the live run --------------------------------
let r = await run(fresh());
// Three of the six rows the scanner raised live that day were false — the
// path named the spinner in Loading variants, the chevron in empty inputs, an
// icon that stands alone in Icon-only variants (A83) — and are not expected.
expect("the eight sets raise what the scanner raised live on 2026-09-22, and nothing else", rows(r), [
  'Progress bar | error properties | "Percent" ignores a boolean property in 1 of 3 variants, so setting the property on an instance leaves those unchanged',
  '_Upload area - File item | error properties | "Texts > Error message > Caption" ignores a text property in 1 of 2 variants, so setting the property on an instance leaves those unchanged',
  'Password input | error properties | "Field > Value" ignores a text property in 7 of 14 variants, so setting the property on an instance leaves those unchanged',
]);
expect("a full scan's measures count the walk, and the file facts pass through", r.measures,
  { sets: 8, variants: 183, described: 8, nodes: 1124, groups: 0, hidden: 0, bound: 6479, unbound: 0,
    autoNamed: 0, layers: 574, named: 574, frames: 514, staticFrames: 0, framesAuto: 514, guidable: 0, guided: 0, contrastTotal: 0, contrastPass: 0, coverage: 100,
    collections: 1, variables: 1, modes: "Expanded/Collapsed", pages: 12, textStyles: 0, effectStyles: 0 });
expect("the return shape is the scanner's", Object.keys(r), ["audited", "measures", "ran", "settings", "at"]);
const own = (notes) => (notes || []).filter((x) => !/^(pageSurfaces (unset|not found)|KBLOCKS not given)/.test(x));
expect("a run says which rule families it could exercise", r.ran, ["naming", "structure", "properties", "metadata", "tokens", "accessibility", "states", "schema", "annotations"]);
r = await run(fresh(), { tokens: { componentPages: FX.settings.tokens.componentPages }, scales: {} });
expect("without a state axis or a recorded scale, the state and order checks are not claimed", r.ran, ["naming", "structure", "properties", "metadata", "tokens", "accessibility", "annotations"]);

// ---- Scope ------------------------------------------------------------
r = await run(fresh(), { targets: ["Chip", "Progress bar"] });
expect("a scoped run audits the named sets only", r.audited.map((e) => e.set), ["Chip", "Progress bar"]);
expect("and returns no measures, because a partial count is not a library measure", r.measures, null);
// report d2f987af: a one-component audit still owes its Coverage line, so the scoped sets are measured apart, labelled
expect("a scoped run measures its own sets apart, labelled with its scope",
  r.scopeMeasures && [r.scopeMeasures.scope, r.scopeMeasures.sets, r.scopeMeasures.coverage, "collections" in r.scopeMeasures],
  ["2 of 8 components on the pages read: Chip, Progress bar", 2, 100, false]);
expect("a full run carries no scoped measures", (await run(fresh())).scopeMeasures, undefined);
r = await run(fresh(), { targets: ["No such set"] });
expect("a scope naming nothing that exists audits nothing", r.audited, []);

// ---- Every finding site, on a mutated copy ----------------------------
// Chip has one variant frame and one text; the plants below each reach one
// site. TOKENS gains the spacing scale and the text role so those branches
// run, and the page filter keeps the section pages it is given.
let fx = fresh();
const tokens = Object.assign({ spacing: [0, 4, 8, 12, 16], textRole: "Text" }, fx.settings.tokens);
fx.pages.find((p) => p.name === "❖ Chip").name = "❖ Chip ";
const chip = find(fx, "Chip"), v0 = chip.children[0];
const vid = Object.keys(fx.vars)[0];
v0.paddingLeft = 13; delete v0.boundVariables.paddingLeft;
v0.paddingRight = 8; delete v0.boundVariables.paddingRight;
v0.itemSpacing = 5; delete v0.boundVariables.itemSpacing; v0.primaryAxisAlignItems = "MIN";
v0.topLeftRadius = 3; delete v0.boundVariables.topLeftRadius;
v0.fills = paint(1, 0, 0); delete v0.boundVariables.fills;
v0.strokes = paint(0, 0, 0); delete v0.boundVariables.strokes; delete v0.boundVariables.strokeWeight;
for (const k of ["strokeTopWeight", "strokeBottomWeight", "strokeLeftWeight", "strokeRightWeight"]) { v0[k] = 1; delete v0.boundVariables[k]; }
let label; descend(v0, (n) => { if (n.type === "TEXT" && !label) label = n; });
label.textStyleId = ""; for (const k of ["fontFamily", "fontSize", "fontStyle"]) delete label.boundVariables[k];
v0.children.push(leaf("FRAME", "Frame 12", { children: [] }));
v0.children.push(leaf("RECTANGLE", "Ghost", { visible: false }));
v0.children.push(leaf("GROUP", "Bundle", { children: [] }));
v0.children.push(leaf("RECTANGLE", "Swatch", { fills: paint(0, 0, 1), boundVariables: { fills: [{ type: "VARIABLE_ALIAS", id: vid }] } }));
v0.children.push(leaf("TEXT", "Caption", { textStyleId: "S:0", fills: paint(0, 0, 1),
  boundVariables: { fills: [{ type: "VARIABLE_ALIAS", id: vid }], fontFamily: { type: "VARIABLE_ALIAS", id: vid }, fontSize: { type: "VARIABLE_ALIAS", id: vid }, fontStyle: { type: "VARIABLE_ALIAS", id: vid } } }));
chip.description = "   ";
chip.name = "Chip  x ";
chip.componentPropertyDefinitions["Ghost#0:99"] = { type: "BOOLEAN" };
// Button - CTA carries the State axis: reverse its options, clone Rest into
// Hover, and turn one Rest frame into a grid with a raw row gap.
const btn = find(fx, "Button - CTA");
btn.componentPropertyDefinitions.State.variantOptions = [...btn.componentPropertyDefinitions.State.variantOptions].reverse();
const rest = btn.children.find((x) => x.name.includes("State=Rest"));
const grid = rest.children[0]; grid.layoutMode = "GRID"; grid.gridRowGap = 4; delete grid.boundVariables.gridRowGap; grid.name = " Grid  frame";
const hover = btn.children.find((x) => x.name === rest.name.replace("State=Rest", "State=Hover"));
hover.children = JSON.parse(JSON.stringify(rest.children));
for (const k of ["fills", "strokes", "effects", "opacity", "visible"]) hover[k] = JSON.parse(JSON.stringify(rest[k]));
fx.vars[vid] = { name: "Effects/Shadow/Blur/16", collection: "Primitive" };
r = await run(fx, { tokens });
expect("every finding site fires once, where it was planted", rows(r, "Chip  x ").concat(rows(r, "Button - CTA"), rows(r, "❖ Chip ")), [
  'Chip  x  | error tokens | ' + v0.name + ' has a raw right padding of 8 (on the spacing scale), so a change to the spacing tokens never reaches it',
  'Chip  x  | error tokens | ' + v0.name + ' has a raw left padding of 13 (off the spacing scale; nearest step 12), so a change to the spacing tokens never reaches it',
  'Chip  x  | error tokens | ' + v0.name + ' has a raw gap of 5 (off the spacing scale; nearest step 4), so a change to the spacing tokens never reaches it',
  'Chip  x  | error tokens | ' + v0.name + ' has a raw top-left radius of 3, so a change to the radius tokens never reaches it',
  'Chip  x  | error tokens | ' + v0.name + " has a raw fill colour, so it ignores the theme's modes and every colour change made in the library",
  'Chip  x  | error tokens | ' + v0.name + " has a raw stroke colour, so it ignores the theme's modes and every colour change made in the library",
  'Chip  x  | error tokens | ' + v0.name + ' has an unbound stroke weight (top, bottom, left, right), so a change to the stroke tokens never reaches it',
  'Chip  x  | error tokens | Label has no text style, so a change to the type tokens never reaches it',
  'Chip  x  | error tokens | Label has an unbound font family, so a change to the type tokens never reaches it',
  'Chip  x  | error tokens | Label has an unbound font size, so a change to the type tokens never reaches it',
  'Chip  x  | error tokens | Label has an unbound font weight, so a change to the type tokens never reaches it',
  'Chip  x  | warning naming | "Frame 12" keeps the name Figma gave it, so the layers panel, Dev Mode and code generated from the file say nothing about what it is',
  'Chip  x  | hygiene structure | "Ghost" is hidden in every variant and no property shows it, so it ships in every instance and nobody can turn it on',
  'Chip  x  | warning structure | "Bundle" is a group, so it cannot hold auto layout, padding or a fill, and it resizes by scaling what it holds',
  "Chip  x  | warning tokens | Swatch takes its fill from Primitive/Effects/Shadow/Blur/16, outside Semantic, so it skips the theme's colour roles and misses a change made there",
  "Chip  x  | warning tokens | Caption takes its fill from Primitive/Effects/Shadow/Blur/16, outside Semantic, so it skips the theme's colour roles and misses a change made there",
  'Chip  x  | warning tokens | Caption is text coloured with Effects/Shadow/Blur/16, not a Text colour, so a change to text colours passes it by and nothing promises its contrast',
  'Chip  x  | error properties | Property "Ghost" is declared but no layer uses it, so the component will not publish while it exists',
  'Chip  x  | error metadata | No description, so people and agents reading the library cannot tell what the component is for',
  'Chip  x  | error naming | Component name "Chip  x " has a space at its start or end, which nobody sees on the canvas and which doubles the component in exports and code',
  'Chip  x  | warning naming | Component name "Chip  x " has a double space, which nobody sees on the canvas and which breaks search and anything matching the component by name',
  'Button - CTA | error tokens |  Grid  frame has a raw row gap of 4, so a change to the spacing tokens never reaches it — also Size=Large, Role=Primary, Disabled=False, State=Hover',
  'Button - CTA | warning naming | Layer " Grid  frame" has a space at its start or end, which nobody sees in the layers panel and which breaks anything matching the layer by name — also Size=Large, Role=Primary, Disabled=False, State=Hover',
  'Button - CTA | hygiene naming | Layer " Grid  frame" has a double space, which nobody sees in the layers panel and which breaks anything matching the layer by name — also Size=Large, Role=Primary, Disabled=False, State=Hover',
  'Button - CTA | error states | ' + hover.name + ' looks identical to its Rest sibling, so people get no sign the component is in that state',
  'Button - CTA | warning schema | State lists Loading · Press · Hover · Focus · Rest, out of the recorded order Rest · Focus · Hover · Press · Loading, so its picker reads differently from every other component with State',
  '❖ Chip  | warning naming | Page name "❖ Chip " has a space at its start or end, which nobody sees in the page list and which breaks anything matching the page by name',
]);
expect("the token measures count the planted raw values, not the deduped rows", [r.measures.unbound, r.measures.groups, r.measures.hidden], [12, 1, 1]);
// Every finding says what it is about, so the row writer can find it again
// after its wording changes. Path-keyed where a layer is the subject.
const allCands = r.audited.flatMap((e) => e.candidates);
expect("every candidate carries a key", allCands.filter((c) => !c.key).map((c) => c.text), []);
// And both halves (design-standard rule 10): what goes wrong, and the fix.
// Asserted as fields, so a check added without its fix fails here instead of
// shipping a row that tells the reader to "fix it in Figma".
expect("every candidate carries advice, and the advice is not the finding restated",
  allCands.filter((c) => !c.advice || !String(c.advice).trim() || c.advice === c.text).map((c) => c.key), []);
expect("a token key names the property and the layer path, not the wording",
  allCands.filter((c) => c.text.startsWith(v0.name + " has a raw left padding of 13")).map((c) => c.key), ["tokens|paddingLeft|/"]);
expect("a property key names the property, not the sentence about it",
  r.audited.find((e) => e.set === "Chip  x ").candidates.filter((c) => c.rule === "properties").map((c) => c.key), ["properties|unused|Ghost"]);
expect("a wired key carries the layer's identity and kind, never its counts",
  r.audited.find((e) => e.set === "Password input").candidates.map((c) => c.key), ["properties|wired|characters|Field > Value|TEXT"]);

// ---- A list of semantic collections admits each of them ---------------
r = await run(fx, { tokens: Object.assign({}, tokens, { semantic: [tokens.semantic, "Primitive"] }) });
expect("a fill from any listed semantic collection is not raised",
  keyed(r, "Chip  x ", /^tokens\|fill-collection\|/), []);

// ---- A missing rule skips its check ------------------------------------
r = await run(fx, { tokens: { componentPages: tokens.componentPages }, scales: {} });
const t = rows(r, "Chip  x ").concat(rows(r, "Button - CTA"));
const tk = keyed(r, "Chip  x ", /./).concat(keyed(r, "Button - CTA", /./));
expect("no spacing scale: raw padding is raised without an on/off-scale verdict", keyed(r, "Chip  x ", /^tokens\|padding/).map((x) => x.split("| ")[2]),
  [v0.name + " has a raw right padding of 8, so a change to the spacing tokens never reaches it", v0.name + " has a raw left padding of 13, so a change to the spacing tokens never reaches it"]);
for (const empty of [[], "4, 8", ["{px, from pass-c-scales.mjs}"], [4, NaN]]) {
  const e = await run(fx, { tokens: { componentPages: tokens.componentPages, spacing: empty, radius: empty }, scales: {} });
  expect("an empty or malformed scale is no scale: the verdict is skipped, never a throw — " + JSON.stringify(empty), keyed(e, "Chip  x ", /^tokens\|padding/).map((x) => x.split("| ")[2]),
    [v0.name + " has a raw right padding of 8, so a change to the spacing tokens never reaches it", v0.name + " has a raw left padding of 13, so a change to the spacing tokens never reaches it"]);
  expect("an invalid scale is said in settings, each key by name — " + JSON.stringify(empty), own(e.settings), ["tokens.spacing ignored (not a list of numbers)", "tokens.radius ignored (not a list of numbers)"]);
}
expect("an absent scale is a rule not stated, never an invalid one", own((await run(fx, { tokens: { componentPages: tokens.componentPages }, scales: {} })).settings), []);
expect("no semantic collection, no text role, no state axis, no scale: those checks stay silent",
  keyed(r, "Chip  x ", /^(tokens\|(fill-collection|text-role)|states\||schema\|order\|)/).concat(keyed(r, "Button - CTA", /^(tokens\|(fill-collection|text-role)|states\||schema\|order\|)/)), []);

// ---- The walk stops at an instance ------------------------------------
fx = fresh();
let inst; descend(find(fx, "Chip").children[0], (n) => { if (n.type === "INSTANCE" && !inst) inst = n; });
inst.children = [leaf("RECTANGLE", "Rectangle 7", { fills: paint(1, 0, 0), textStyleId: "" })];
r = await run(fx);
expect("a raw fill and a default name inside an instance are the main component's, not this set's", rows(r, "Chip"), []);

// ---- The page filter is a rule -----------------------------------------
fx = fresh();
r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { componentPages: "^❖ Chip$" }) });
expect("componentPages narrows the walk to matching pages", r.audited.map((e) => e.set), ["Chip"]);
r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { excludeSections: ["🔷 INPUTS"] }) });
expect("an excluded section drops every page after its header", r.audited.map((e) => e.set), ["Button - CTA", "Menu button", "Chip", "Progress bar"]);

// ---- A layer's identity is its path and what it is (A83) ---------------
// Three genuine misses, each the same layer in every variant it exists in.
fx = fresh();
let stripped = 0;
for (const v of find(fx, "Button - CTA").children) if (v.name.includes("Size=Small"))
  descend(v, (n) => { if (n.type === "TEXT" && n.componentPropertyReferences && n.componentPropertyReferences.characters) { delete n.componentPropertyReferences.characters; stripped++; } });
let forgot = 0;
for (const v of find(fx, "Autocomplete input").children) if (v.name.includes("Value=True") && v.name.includes("State=Focus")) {
  const ic = v.children.find((c) => c.name === "Field").children.find((c) => c.name === "Icon container");
  if (ic.componentPropertyReferences && ic.componentPropertyReferences.visible) { delete ic.componentPropertyReferences.visible; forgot++; }
}
let wrapped = 0;
for (const v of find(fx, "Tab bar - Tab item").children) {
  const content = v.children.find((c) => c.name === "Content"); if (!content) continue;
  const ic = content.children.find((c) => c.name === "Icon container"); if (!ic) continue;
  const ref = ic.componentPropertyReferences && ic.componentPropertyReferences.visible; if (!ref) continue;
  delete ic.componentPropertyReferences.visible; wrapped++;
  ic.type = "FRAME"; ic.boundVariables = {};
  ic.children = [leaf("INSTANCE", "Icon", { componentPropertyReferences: wrapped <= 6 ? { visible: ref } : {}, children: [leaf("VECTOR", "Vector")] })];
}
expect("the plants took", [stripped, forgot, wrapped], [15, 2, 10]);
r = await run(fx);
expect("a layer that is the same in every variant still fires when some forget it", keyed(r, null, /^properties\|wired\|/).map((x) => x.replace(/, so setting the property on an instance leaves those unchanged$/, "")), [
  'Button - CTA | error properties | "Main container > Content > Label container > Label" ignores a text property in 15 of 45 variants',
  'Progress bar | error properties | "Percent" ignores a boolean property in 1 of 3 variants',
  'Autocomplete input | error properties | "Field > Icon container" ignores a boolean property in 2 of 7 variants',
  '_Upload area - File item | error properties | "Texts > Error message > Caption" ignores a text property in 1 of 2 variants',
  'Password input | error properties | "Field > Value" ignores a text property in 7 of 14 variants',
  'Tab bar - Tab item | error properties | "Content > Icon container > Icon" ignores a boolean property in 4 of 10 variants',
]);

// ---- The four the prose walk had, and the collection key (2.12.1) ------
// Nearest step, the mechanism-sized padding, a text role on a shape, the
// shorthand-only stroke weight, and a binding from a collection outside the
// allowed keys. Each plant fires once; each neighbour beside it must not.
{
  const alias = (id) => ({ type: "VARIABLE_ALIAS", id });
  const stroke = [{ type: "SOLID", visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 } }];
  const v = leaf("COMPONENT", "Size=md", { layoutMode: "HORIZONTAL", paddingTop: 96, paddingBottom: 12, paddingLeft: 0, paddingRight: 0,
    itemSpacing: 0, topLeftRadius: 6, children: [
      leaf("RECTANGLE", "Dot", { fills: paint(0, 0, 0), boundVariables: { fills: [alias("good")] } }),
      leaf("TEXT", "Label", { textStyleId: "S:1", fills: paint(0, 0, 0), boundVariables: { fills: [alias("good")], fontFamily: alias("good"), fontSize: alias("good"), fontWeight: alias("good") } }), // a numeric weight binding is a binding
      leaf("VECTOR", "Check", { strokes: stroke, strokeWeight: 1.5, boundVariables: { strokes: [alias("good")] } }),
      leaf("VECTOR", "Tick", { strokes: stroke, strokeWeight: 1.5, boundVariables: { strokes: [alias("good")], strokeWeight: alias("good") } }),
      leaf("FRAME", "Leak", { fills: paint(0, 0, 0), boundVariables: { fills: [alias("bad")] } }),
    ] });
  const set = { id: "0:1", type: "COMPONENT_SET", name: "Probe", description: "A probe set for new token rules.", componentPropertyDefinitions: { Size: { type: "VARIANT", variantOptions: ["md"] } }, children: [v] };
  const vars = { good: { name: "Colour/Text/strong", collection: "Semantic", key: "k-good" }, bad: { name: "Colour/Background/x", collection: "Other", key: "k-bad" } };
  const T = { spacing: [0, 4, 8, 16, 32], radius: [0, 4, 8], textRole: "Text", allowedKeys: ["k-good"], mechanismPadding: 80 };
  const go = (t) => checkFacts({ pages: [{ name: "Page", id: "0:0", sets: [set] }] }, t, {}, [], async (id) => vars[id] || null, FX.file);
  const tok = async (t) => rows(await go(t)).filter((x) => x.includes(" tokens | "));
  expect("the scale note names the nearest step, a big off-scale padding is a review, a shape on a text role and a shorthand-only stroke weight fire, and a foreign collection key fires", await tok(T), [
    "Probe | review tokens | Size=md has a raw top padding of 96 (off the spacing scale; nearest step 32), which may drive a fill (a progress bar or slider) rather than space anything",
    "Probe | error tokens | Size=md has a raw bottom padding of 12 (off the spacing scale; nearest step 8), so a change to the spacing tokens never reaches it",
    // the scale has a 0 step, so the unbound zero gap is raw too (report ce9e24cb)
    "Probe | error tokens | Size=md has a raw gap of 0 (on the spacing scale), so a change to the spacing tokens never reaches it",
    "Probe | error tokens | Size=md has a raw top-left radius of 6 (off the radius scale; nearest step 4), so a change to the radius tokens never reaches it",
    "Probe | warning tokens | Dot (rectangle) is coloured with Colour/Text/strong, a Text colour, so a change meant for text recolours this shape too",
    "Probe | error tokens | Check (vector) has an unbound stroke weight of 1.5, so a change to the stroke tokens never reaches it",
    "Probe | warning tokens | Leak binds its fill to Other/Colour/Background/x, from a library this project does not use, so it changes or breaks when that library does",
  ]);
  expect("and the advice names the step to bind, or asks the mechanism question",
    (await go(T)).audited[0].candidates.filter((c) => /^tokens\|padding/.test(c.key)).map((c) => c.advice), [
    "If the padding drives a fill, record it as a mechanism; if it spaces content, bind it to a spacing variable.",
    "Bind the bottom padding to the nearest spacing step, 8, or record why it is 12."]);
  expect("the mechanism question is the settings' threshold: without mechanismPadding a big off-scale padding is a defect",
    (await tok({ ...T, mechanismPadding: undefined })).filter((x) => / top padding /.test(x)),
    ["Probe | error tokens | Size=md has a raw top padding of 96 (off the spacing scale; nearest step 32), so a change to the spacing tokens never reaches it"]);
  expect("without the settings, none of the new notes or checks runs (negative)", await tok({}), [
    "Probe | error tokens | Size=md has a raw top padding of 96, so a change to the spacing tokens never reaches it",
    "Probe | error tokens | Size=md has a raw bottom padding of 12, so a change to the spacing tokens never reaches it",
    "Probe | error tokens | Size=md has a raw top-left radius of 6, so a change to the radius tokens never reaches it",
    "Probe | error tokens | Check (vector) has an unbound stroke weight of 1.5, so a change to the stroke tokens never reaches it",
  ]);
}

// ---- The collection-key check over the real slice (2.13.1) ------------
// The slice's variables carry collection keys, so the control run can fire:
// all four keys allowed raises nothing new; the Semantic key left out makes
// the slice's own Semantic bindings off-library, and only those. Without keys
// on the slice's variables the second half could not fire.
{
  const allKeys = ["k-semantic", "k-primitive-base", "k-primitive", "k-components"];
  const withKeys = (k) => ({ tokens: Object.assign({}, FX.settings.tokens, { allowedKeys: k }) });
  const offLib = (r) => keyed(r, null, /^tokens\|off-library\|/);
  expect("over the real slice with every collection key allowed, nothing beyond the three known rows",
    rows(await run(fresh(), withKeys(allKeys))).length, 3);
  const planted = offLib(await run(fresh(), withKeys(allKeys.slice(1))));
  expect("with the Semantic key not allowed, the slice's real Semantic bindings fire off-library, and nothing else does",
    planted.length > 0 && planted.every((x) => x.includes(" to Semantic/")), true);
}

// ---- Sizes (figma-standard rule 6) ----------------------------------------------
{
  const fx = fresh(); const SC = Object.assign({}, fx.settings.optionOrder, { Size: ["2xl", "xl", "lg", "md", "sm", "xs", "2xs"] });
  const chip = find(fx, "Chip");
  chip.componentPropertyDefinitions["Icon size"] = { type: "VARIANT", variantOptions: ["16", "32"] };
  chip.children.forEach((v, i) => { const o = i % 2 ? "32" : "16"; v.name += ", Icon size=" + o; v.width = 24; v.height = o === "16" ? 16 : 24; if (o === "16") v.width = 16; });
  const sized = (name, h) => { const s = find(fx, name); s.componentPropertyDefinitions = { Size: { type: "VARIANT", variantOptions: ["md"] } }; s.children.forEach((v) => { v.name = "Size=md"; v.height = h; v.width = 80; }); };
  sized("Button - CTA", 40); sized("Menu button", 40); sized("Tab bar - Tab item", 36);
  // the size comparison reads only sets whose KB kind is known (report feba7fb1): the three controls are given one
  const btnKind = { kind: "button", part: null, name: null, states: [] };
  const TK = Object.assign({}, fx.settings.tokens, { sizeAxis: "Size", sizeAxisMatch: "[Ss]ize", sizeShared: true,
    componentKinds: { "Button - CTA": btnKind, "Menu button": btnKind, "Tab bar - Tab item": btnKind } });
  fx.file = Object.assign({}, fx.file, { kb: { button: { kind: "button", parts: [{ part: "button", element: "button", role: "button" }] } } });
  const r27 = await run(fx, { scales: SC, tokens: TK });
  expect("figma-standard rule 6: a size property not named Size, values off the scale, and a numeric size that draws another size",
    rows(r27, "Chip").filter((x) => /size/i.test(x)),
    ['Chip | warning schema | The size property is named "Icon size", not the recorded "Size", so it does not line up with the sizes of other components',
     'Chip | warning schema | Icon size options 16 · 32 are not on the recorded size scale (2xl · xl · lg · md · sm · xs · 2xs), so a size picked here means something different elsewhere',
     'Chip | error schema | Icon size=32 draws 24px, so its name promises a size it does not have']);
  expect("figma-standard rule 6's ideal: the set drawing a size name off the majority height is asked, the others are not",
    r27.audited.flatMap((e) => e.candidates.filter((c) => c.key === "schema|size-shared|md").map((c) => e.set + " | " + c.text)),
    ["Tab bar - Tab item | Size=md is 36px here and 40px in 2 other components, so components of one size do not line up side by side"]);
  // Agnostic: without the size settings no size check runs at all.
  const none = await run(fx, { scales: SC });
  expect("without sizeAxis in the settings, no size finding is raised", rows(none).filter((x) => /size/i.test(x) && /schema/.test(x)), []);
  // The steps a component uses run unbroken: xl, md, sm, 2xs skips lg and xs.
  { const t = find(fx, "Button - CTA"); const opts = ["xl", "md", "sm", "2xs"]; t.componentPropertyDefinitions = { Size: { type: "VARIANT", variantOptions: opts } }; t.children.forEach((v, i) => { v.name = "Size=" + opts[i % 4]; });
    const gap = await run(fx, { scales: SC, tokens: TK });
    expect("figma-standard rule 6: a component's sizes that skip a step are raised, naming the missing steps",
      gap.audited.flatMap((e) => e.candidates.filter((c) => /size-gap/.test(c.key)).map((c) => e.set + " | " + c.text)),
      ["Button - CTA | Size skips lg · xs between xl and 2xs, so people cannot pick a size its neighbours offer"]);
    t.componentPropertyDefinitions.Size.variantOptions = ["lg", "md", "sm", "xs"]; t.children.forEach((v, i) => { v.name = "Size=" + ["lg", "md", "sm", "xs"][i % 4]; });
    const run2 = await run(fx, { scales: SC, tokens: TK });
    expect("and an unbroken run is not", run2.audited.flatMap((e) => e.candidates.filter((c) => /size-gap/.test(c.key))).length, 0); }
  // a chart's Size is its chart's height: a set with no KB kind is left out, never asked to match a control (feba7fb1)
  sized("Progress bar", 312);
  const chart = await run(fx, { scales: SC, tokens: TK });
  expect("a set whose kind the KB does not know is not compared: no size-shared review on it, the controls still compared",
    chart.audited.flatMap((e) => e.candidates.filter((c) => c.key === "schema|size-shared|md").map((c) => e.set)), ["Tab bar - Tab item"]);
  const noShare = await run(fx, { scales: SC, tokens: Object.assign({}, TK, { sizeShared: false }) });
  expect("without sizeShared, the shared-value review is not raised", noShare.audited.flatMap((e) => e.candidates.filter((c) => /size-shared/.test(c.key))).length, 0);
}
// ---- figma-standard rule 1: a True/False axis lists its default first; State last, Disabled before it --
{
  const fx = fresh(); const s = find(fx, "Chip");
  s.componentPropertyDefinitions["Dense"] = { type: "VARIANT", variantOptions: ["True", "False"], defaultValue: "False" };
  s.componentPropertyDefinitions["Wide"] = { type: "VARIANT", variantOptions: ["True", "False"], defaultValue: "True" };
  expect("figma-standard rule 1: a True/False axis whose default is not first is raised; one listing its default first is not",
    keyed(await run(fx), "Chip", /^schema\|bool-default\|/), ["Chip | warning schema | Dense lists True · False, putting its default, False, second, so the picker leads with the option an instance does not start on"]);
  const p = find(fx, "Password input"); const TK = Object.assign({}, fx.settings.tokens, { disabledAxis: "Disabled" });
  const d = p.componentPropertyDefinitions; const reordered = {}; for (const k of ["State", "Hidden", "Disabled", "Validation"]) reordered[k] = d[k]; for (const k of Object.keys(d)) if (!(k in reordered)) reordered[k] = d[k];
  p.componentPropertyDefinitions = reordered;
  expect("and an axis order with State first and Disabled apart from it is raised twice",
    keyed(await run(fx, { tokens: TK }), "Password input", /^schema\|axis-order\|/).length, 2);
}
// ---- figma-standard rule 18: an acronym keeps its capitals in a property name --
{
  const fx = fresh(); const s = find(fx, "Chip");
  for (const k of ["Show AM-PM", "Show AI badge", "Show Badge"]) s.componentPropertyDefinitions[k + "#0:9"] = { type: "BOOLEAN", defaultValue: false };
  const TK = Object.assign({}, fx.settings.tokens, { propertyCase: "sentence" });
  expect("property naming: an acronym keeps its capitals (figma-standard rule 18)",
    keyed(await run(fx, { tokens: TK }), "Chip", /^naming\|prop-case\|/), ['Chip | preference properties | Property "Show Badge" is not in sentence case, so it reads unlike the rest of the properties panel']);
}
// ---- figma-standard rule 38: text set by override on a nested instance with variants --
{
  const fx = fresh(); const s = find(fx, "Chip"); const v = s.children[0];
  const itemSet = { type: "COMPONENT_SET", name: "Tree item", children: [{}, {}] };
  const single = { type: "COMPONENT_SET", name: "Badge", children: [{}] };
  v.children.push(leaf("INSTANCE", "Item", { overrides: [{ id: "0:1", overriddenFields: ["characters"] }], mainComponent: { parent: itemSet }, children: [] }));
  v.children.push(leaf("INSTANCE", "Count", { overrides: [{ id: "0:2", overriddenFields: ["characters"] }], mainComponent: { parent: single }, children: [] }));
  v.children.push(leaf("INSTANCE", "Other", { overrides: [{ id: "0:3", overriddenFields: ["fills"] }], mainComponent: { parent: itemSet }, children: [] }));
  expect("figma-standard rule 38: a text override on a nested instance whose set has variants is raised; one on a single-variant set or a fill override is not",
    keyed(await run(fx), "Chip", /^overrides\|nested-text\|/), ['Chip | review structure | "Item" sets its text, by override or its own property, on an instance of Tree item, so the text is lost whenever that instance switches variant']);
}
// ---- figma-standard rule 34: a layer a sibling variant shows is variant-driven, not dead --
{
  const fx = fresh(); const s = find(fx, "Chip"); const [v0, v1] = s.children;
  v0.children.push(leaf("FRAME", "Spinner", { visible: false, children: [] })); v1.children.push(leaf("FRAME", "Spinner", { visible: true, children: [] }));
  v0.children.push(leaf("FRAME", "Ghost", { visible: false, children: [] })); v1.children.push(leaf("FRAME", "Ghost", { visible: false, children: [] }));
  expect("figma-standard rule 34: a layer hidden in every variant is raised; one a sibling variant shows is not",
    keyed(await run(fx), "Chip", /^structure\|hidden\|/).map((x) => x.split(" | ")[2]), ['"Ghost" is hidden in every variant and no property shows it, so it ships in every instance and nobody can turn it on']);
}
// ---- report ae34839d: a layer wired in some variants is one finding, not also "no property shows it" --
{
  const fx = fresh(); const s = find(fx, "Chip"); const [v0, v1] = s.children;
  const badge = (wired) => leaf("FRAME", "Badge", { id: wired ? "9:1" : "9:2", visible: false, children: [], ...(wired && { componentPropertyReferences: { visible: "Show badge#0:1" } }) });
  v0.children.push(badge(true), leaf("FRAME", "Ghost", { visible: false, children: [] })); v1.children.push(badge(false), leaf("FRAME", "Ghost", { visible: false, children: [] }));
  const said = keyed(await run(fx), "Chip", /^(structure\|hidden|properties\|wired\|visible)\|/).map((x) => x.split(" | ")[2]);
  expect("a hidden layer wired in some variants is raised once, as ignoring its boolean in the others; one wired nowhere is still dead",
    [said.length, said.filter((x) => /^"Badge" ignores a boolean property in 1 of 2/.test(x)).length, said.filter((x) => /^"Ghost" is hidden in every variant/.test(x)).length], [2, 1, 1]);
}
// …and the layer is one finding however alone it sits in the variant that forgot it --
{
  const fx = fresh(); const s = find(fx, "Chip"); const [v0, v1] = s.children;
  const badge = (wired) => leaf("FRAME", "Badge", { visible: false, children: [], ...(wired && { componentPropertyReferences: { visible: "Show badge#0:1" } }) });
  const dot = () => leaf("FRAME", "Dot", { children: [] });
  v0.children.push(leaf("FRAME", "Slot", { children: [badge(true), dot()] })); v1.children.push(leaf("FRAME", "Slot", { children: [badge(false)] }));
  const said = keyed(await run(fx), "Chip", /^(structure\|hidden|properties\|wired\|visible)\|/).map((x) => x.split(" | ")[2]);
  expect("a hidden only child no property shows is the same layer its sibling variant wires: one finding, not two",
    [said.length, /^"Slot > Badge" ignores a boolean property in 1 of 2/.test(said[0])], [1, true]);
}
// ---- report 8d562202: a raw minimum on no step of the scale is bound to its own value, never to the nearest step --
{
  const at = async (v, sizing) => { const fx = fresh(); find(fx, "Chip").children[0].minHeight = v;
    const c = (await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { sizing }) })).audited.find((e) => e.set === "Chip").candidates.find((x) => /^tokens\|minHeight\|/.test(x.key)); return [c.text, c.advice]; };
  const on = await at(48, [32, 40, 48]), off = await at(56, [32, 40, 48]), none = await at(56);
  expect("a raw minimum height on a step binds that step", [/on the sizing scale/.test(on[0]), on[1]], [true, "Bind the minimum height to the sizing variable for 48."]);
  expect("…on no step it binds a size primitive of its own value, or a component token aliasing one", [/on no step of the sizing scale/.test(off[0]), off[1]],
    [true, "Bind the minimum height to a size primitive of 56, or to a component token that aliases one."]);
  expect("…and with no scale recorded the advice names no step", [/scale/.test(none[0]), none[1]], [false, "Bind the minimum height to a sizing variable."]);
}
// ---- figma-standard rule 25: a private part's missing description is hygiene --
{
  const fx = fresh(); const TK = Object.assign({}, fx.settings.tokens, { internalPrefix: "_" });
  const pub = find(fx, "Chip"), priv = find(fx, "_Upload area - File item"); pub.description = ""; priv.description = "";
  const r25 = await run(fx, { tokens: TK });
  expect("figma-standard rule 25: no description is an error on a public component and hygiene on a private part",
    [keyed(r25, "Chip", /^metadata\|description$/).map((x) => x.split(" | ").slice(0, 2).join(" | ")), keyed(r25, "_Upload area - File item", /^metadata\|description$/).map((x) => x.split(" | ").slice(0, 2).join(" | "))],
    [["Chip | error metadata"], ["_Upload area - File item | hygiene metadata"]]);
}
// ---- figma-standard rule 3: Disabled sits immediately after its Rest sibling --
{
  const fx = fresh(); const TK = Object.assign({}, fx.settings.tokens, { disabledAxis: "Disabled" });
  const order = async () => (await run(fx, { tokens: TK })).audited.flatMap((e) => e.candidates.filter((c) => /disabled-order/.test(c.key)).map((c) => e.set + " | " + c.text));
  // The library the slice comes from draws Button - CTA and Menu button with Disabled after Loading: real findings, first seen 2026-10-08.
  const live = await order();
  expect("figma-standard rule 3: the slice's sets that put Disabled last are raised, and Password input, which keeps it beside Rest, is not",
    [live.filter((x) => x.startsWith("Button - CTA")).length, live.filter((x) => x.startsWith("Menu button")).length, live.filter((x) => x.startsWith("Password input")).length], [9, 1, 0]);
  const s = find(fx, "Password input"); const [d] = s.children.splice(1, 1); s.children.splice(3, 0, d);
  expect("and a Disabled variant moved after Hover is raised, naming its sibling",
    (await order()).filter((x) => x.startsWith("Password input")), ["Password input | The Disabled=True variant (Hidden=True, Validation=None) is not immediately after its State=Rest sibling, so the grid no longer pairs each variant with its disabled form"]);
  expect("without disabledAxis in the settings, no order finding is raised",
    (await run(fx)).audited.flatMap((e) => e.candidates.filter((c) => /disabled-order/.test(c.key))).length, 0);
}
// ---- figma-standard rule 2: a disabled component takes no hover and no press --
{
  const fx = fresh(); const TK = Object.assign({}, fx.settings.tokens, { disabledAxis: "Disabled", focusState: "Focus", pointerStates: ["Hover", "Focus"] });
  const pairs = async (tokens) => (await run(fx, { tokens })).audited.flatMap((e) => e.candidates.filter((c) => /^states\|impossible/.test(c.key)).map((c) => [e.set, c.key, c.text, !!c.breaking].join(" | ")));
  expect("figma-standard rule 2: a library that pairs Disabled with Rest alone is silent", await pairs(TK), []);
  const s = find(fx, "Password input"), of = (state) => s.children.find((v) => v.name.includes("State=" + state) && v.name.includes("Disabled=False"));
  for (const state of ["Hover", "Focus"]) of(state).name = of(state).name.replace("Disabled=False", "Disabled=true");
  expect("figma-standard rule 2: a Disabled variant drawn in Hover is a breaking states question naming it; one in Focus, which code may keep focusable, is not",
    (await pairs(TK)).map((x) => x.replace(/ \u2014 e\.g\. .*?(?= \| )/, "")), ["Password input | states|impossible | 1 variant pairs Disabled with Hover, which a disabled component never enters, so the grid documents a combination nobody can reach | true"]);
  expect("without disabledAxis or pointerStates in the settings, no pair is called impossible",
    [await pairs(Object.assign({}, TK, { disabledAxis: undefined })), await pairs(Object.assign({}, TK, { pointerStates: undefined }))], [[], []]);
}
// ---- report b0d24a57: a set laid out as a grid pairs Disabled with Rest by place, not by child order --
{
  const fx = fresh(); const TK = Object.assign({}, fx.settings.tokens, { disabledAxis: "Disabled" });
  const order = async () => (await run(fx, { tokens: TK })).audited.flatMap((e) => e.candidates.filter((c) => /disabled-order/.test(c.key)).map((c) => e.set));
  const s = find(fx, "Password input");
  const vals = (v) => Object.fromEntries(v.name.split(/,\s*/).map((kv) => kv.split("=").map((t) => t.trim())));
  const rowOf = (p) => (p.Disabled === "True" ? "~" + p.State : p.State);
  const others = (p) => Object.keys(p).filter((k) => k !== "Disabled" && k !== "State").sort().map((k) => p[k]).join("|");
  const rows = [...new Set(s.children.map((v) => vals(v).State))];
  const rowKeys = rows.flatMap((r) => [r, "~" + r]);
  const cols = [...new Set(s.children.map((v) => others(vals(v))))];
  // rows by State with the Disabled row right under Rest, columns by the other axes; children listed row by row, as a wrapping grid holds them
  s.children.forEach((v) => { const p = vals(v); v.x = cols.indexOf(others(p)) * 100; v.y = rowKeys.indexOf(rowOf(p)) * 100; });
  s.children.sort((a, b) => a.y - b.y || a.x - b.x);
  expect("a grid in rows by State, each Disabled cell directly under its Rest cell, raises no order finding, whatever the child order",
    [cols.length > 1 && rows.length > 1, (await order()).filter((x) => x === "Password input").length], [true, 0]);
  // a centred wrap with unequal widths: one column's cells a fraction of a pixel apart are still one column
  s.children.forEach((v, n) => { v.x += (n % 2) * 0.6; });
  expect("…and cells within a pixel of each other read as one column",
    (await order()).filter((x) => x === "Password input").length, 0);
  s.children.forEach((v) => { v.x = Math.round(v.x / 100) * 100; });
  const d = s.children.find((v) => vals(v).Disabled === "True"); d.x = (cols.length + 1) * 100;
  expect("and a Disabled cell moved off its Rest sibling's column is raised",
    (await order()).filter((x) => x === "Password input").length, 1);
  // a wrap that carries the Disabled variant, next in child order, to the next row's start still pairs it: the
  // fresh set keeps each Disabled right after its Rest, laid out four to a row in child order (the second Disabled, child 8, starts row 3)
  const fx2 = fresh(), s2 = find(fx2, "Password input");
  s2.children.forEach((v, n) => { v.x = (n % 4) * 100; v.y = Math.floor(n / 4) * 100; });
  const wraps = s2.children.some((v, n) => vals(v).Disabled === "True" && n % 4 === 0);
  const order2 = (await run(fx2, { tokens: TK })).audited.flatMap((e) => e.candidates.filter((c) => /disabled-order/.test(c.key)).map(() => e.set));
  expect("…and a Disabled variant right after its Rest sibling in child order passes when a wrap carries it to the next row's start",
    [wraps, order2.filter((x) => x === "Password input").length], [true, 0]);
}
// ---- The state check follows the recorded state axis, whatever it is called --
{
  const fx = fresh(); const s = find(fx, "Password input");
  const defs = s.componentPropertyDefinitions; defs.Status = defs.State; delete defs.State;
  for (const v of s.children) v.name = v.name.replace("State=", "Status=");
  const restV = s.children.find((v) => /Hidden=True, Validation=None, Disabled=False, Status=Rest/.test(v.name));
  const hoverI = s.children.findIndex((v) => /Hidden=True, Validation=None, Disabled=False, Status=Hover/.test(v.name));
  s.children[hoverI] = Object.assign(JSON.parse(JSON.stringify(restV)), { name: s.children[hoverI].name });
  const SC = Object.assign({}, fx.settings.optionOrder, { Status: fx.settings.optionOrder.State });
  const renamed = await run(fx, { scales: SC, tokens: Object.assign({}, fx.settings.tokens, { stateAxis: "Status" }) });
  // (named for this one component, the library keeping its own; and null, a component with none: report 1611dec2)
  const byName = await run(fx, { scales: SC, tokens: Object.assign({}, fx.settings.tokens, { stateAxes: { "Password input": "Status" } }) });
  expect("…and one the settings name for that component alone gets it too", keyed(byName, "Password input", /^states\|/), keyed(renamed, "Password input", /^states\|/));
  expect("…while one they say has none gets none", keyed(await run(fx, { scales: SC, tokens: Object.assign({}, fx.settings.tokens, { stateAxis: "Status", stateAxes: { "Password input": null } }) }), "Password input", /^states\|/), []);
  expect("a state axis named otherwise still gets the renders-nothing check", keyed(renamed, "Password input", /^states\|/),
    ["Password input | error states | Hidden=True, Validation=None, Disabled=False, Status=Hover looks identical to its Rest sibling, so people get no sign the component is in that state"]);
}
// ---- Property names from the settings (figma-standard rule 21) ----------------------
{
  const fx = fresh();
  const TK = Object.assign({}, fx.settings.tokens, { booleanPrefix: "Show ", textPropertyAvoid: " text", textPropertyExceptions: ["Helper text"], swapAvoid: " swap", propertyCase: "sentence" });
  const named = await run(fx, { tokens: TK });
  expect("a bare boolean and a text property ending in text are raised from the settings",
    keyed(named, "Chip", /^naming\|prop-/),
    ['Chip | preference properties | Text property "Label text" ends in "text", a word the properties panel already shows, so its names read unlike the rest',
     'Chip | preference properties | Boolean property "Icon" does not start with "Show", so it does not read as an on-off switch beside the others']);
  const plain = await run(fx);
  expect("and without those settings no property name is raised", keyed(plain, null, /^naming\|prop-/), []);
  const st = fresh(); const cs = find(st, "Chip");
  cs.componentPropertyDefinitions["AI#0:9001"] = { type: "BOOLEAN", defaultValue: false };
  cs.children.forEach((v) => v.children.push(leaf("FRAME", "AI stroke", { componentPropertyReferences: { visible: "AI#0:9001" } })));
  expect("a bare boolean that switches a style, revealing no text, instance or slot, is not raised (figma-standard rule 21)",
    keyed(await run(st, { tokens: TK }), "Chip", /^naming\|prop-boolean\|AI$/), []);
  // figma-standard rule 21: a state is a bare word; "Has" is for a variant that reflects content
  const ih = fresh(); const hs = find(ih, "Chip");
  Object.assign(hs.componentPropertyDefinitions, {
    "Is open": { type: "VARIANT", variantOptions: ["False", "True"] },
    "Has value": { type: "VARIANT", variantOptions: ["False", "True"] },
    "Has border#0:9002": { type: "BOOLEAN", defaultValue: false },
    "Has badge#0:9003": { type: "BOOLEAN", defaultValue: false } });
  hs.children.forEach((v) => v.children.push(leaf("FRAME", "Border", { componentPropertyReferences: { visible: "Has border#0:9002" } }),
    leaf("INSTANCE", "Badge", { componentPropertyReferences: { visible: "Has badge#0:9003" }, mainComponent: { name: "Badge", parent: null }, children: [] })));
  const ihr = await run(ih, { tokens: TK });
  expect("figma-standard rule 21: \"Is open\" and a style boolean \"Has border\" take the bare word; \"Has value\" on a variant stands",
    [keyed(ihr, "Chip", /^naming\|prop-state\|/), ihr.audited.find((e) => e.set === "Chip").candidates.filter((c) => /^naming\|prop-state\|/.test(c.key)).map((c) => c.advice)],
    [['Chip | preference properties | Property "Is open" starts with "Is", so it reads unlike the bare states beside it (Disabled, Selected, Open)',
      'Chip | preference properties | Property "Has border" starts with "Has", so it reads unlike the bare states beside it (Disabled, Selected, Open)'],
     ['Rename it "Open".', 'Rename it "Border".']]);
  expect("a revealing boolean named \"Has badge\" is told to take Show, without the Has",
    ihr.audited.find((e) => e.set === "Chip").candidates.filter((c) => c.key === "naming|prop-boolean|Has badge").map((c) => c.advice), ['Rename it "Show badge".']);
  expect("and without booleanPrefix neither is raised", keyed(await run(ih), "Chip", /^naming\|prop-(state|boolean)\|/), []);
}
// ---- overlayComponents: an overlay part fills its host, locked --------------------
{
  const fx = fresh(); const s = find(fx, "Chip"); const v = s.children[0]; Object.assign(v, { width: 100, height: 32 });
  const SL = { name: "State layer", parent: null };
  const ok = { mainComponent: SL, locked: true, constraints: { horizontal: "STRETCH", vertical: "STRETCH" }, x: 0, y: 0, width: v.width, height: v.height };
  v.children.push(leaf("INSTANCE", "State layer", ok));
  const TK = Object.assign({}, fx.settings.tokens, { overlayComponents: ["State layer"] });
  expect("overlayComponents: a locked, stretched state layer at 0,0 and its parent's size is not raised",
    keyed(await run(fx, { tokens: TK }), "Chip", /^structure\|overlay\|/), []);
  const b = fresh(); const bv = find(b, "Chip").children[0]; Object.assign(bv, { width: 100, height: 32 });
  bv.children.push(leaf("INSTANCE", "State layer", Object.assign({}, ok, { locked: false, constraints: { horizontal: "SCALE", vertical: "SCALE" }, x: -1, width: bv.width + 4, height: bv.height })));
  const r = keyed(await run(b, { tokens: TK }), "Chip", /^structure\|overlay\|/);
  expect("and one unlocked, scaled, off 0,0 and oversized is raised once, naming each fault", r.length === 1 && /unlocked/.test(r[0]) && /not stretched/.test(r[0]) && /not at 0,0/.test(r[0]) && /not the size of its parent/.test(r[0]), true);
  expect("without overlayComponents nothing is raised", keyed(await run(b), "Chip", /^structure\|overlay\|/), []);
}
// ---- figma-standard rule 32: text contrast against its surface (WCAG 1.4.3) --
{
  const fx = fresh(); const s = find(fx, "Chip"); const v = s.children[0];
  v.children.push(leaf("TEXT", "Pale", { fills: paint(0.8, 0.8, 0.8), fontSize: 14 }));
  v.children.push(leaf("TEXT", "Ink", { fills: paint(0.1, 0.1, 0.1), fontSize: 14 }));
  v.children.push(leaf("TEXT", "Big grey", { fills: paint(0.5, 0.5, 0.5), fontSize: 28 }));
  v.children.push(leaf("FRAME", "Content", { opacity: 0, layoutMode: "HORIZONTAL", children: [leaf("TEXT", "Kept for width", { fills: paint(0.95, 0.95, 0.95), fontSize: 14 })] })); // invisible: not judged
  const r = await run(fx);
  const fb = fresh(); const fv = find(fb, "Chip").children[0];
  fv.children.push(leaf("FRAME", "Content", { opacity: 0, boundVariables: { opacity: { type: "VARIABLE_ALIAS", id: "x" } }, layoutMode: "HORIZONTAL", children: [leaf("TEXT", "Shown in a mode", { fills: paint(0.95, 0.95, 0.95), fontSize: 14 })] }));
  expect("an opacity bound to a variable may show in another mode, so its text is still judged",
    keyed(await run(fb), "Chip", /^accessibility\|contrast\|/).length, 1);
  const ft = fresh(); find(ft, "Chip").children[0].children.push(leaf("TEXT", "Ink in a mode", { opacity: 0, boundVariables: { opacity: { type: "VARIABLE_ALIAS", id: "x" } }, fills: paint(0.1, 0.1, 0.1), fontSize: 14 }));
  expect("a text whose own opacity is bound and 0 here is judged as shown, not blended away to 1:1",
    keyed(await run(ft), "Chip", /^accessibility\|contrast\|/).length, 0);
  expect("figma-standard rule 32: text under 4.5:1 on its opaque surface is raised; dark text and large text over 3:1 are not",
    keyed(r, "Chip", /^accessibility\|contrast\|/), ['Chip | error accessibility | Text "Pale" has 1.3:1 contrast against its surface, below the 4.5:1 minimum, so many people cannot read it, in 1 variant']);
  expect("and the measure counts every text layer judged and every pass", [r.measures.contrastTotal, r.measures.contrastPass], [3, 2]);
  // the minimums are the project's WCAG level's (a11yTarget AAA: 1.4.6, 7:1 and 4.5:1), never the scanner's own
  const aaa = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { textContrast: 7, largeTextContrast: 4.5 }) });
  expect("at an AAA target the large grey text under 4.5:1 is raised too, against the AAA minimum",
    keyed(aaa, "Chip", /^accessibility\|contrast\|/).map((x) => x.replace(/ has .* below the /, " below the ").replace(/, so .*/, "")),
    ['Chip | error accessibility | Text "Pale" below the 7:1 minimum', 'Chip | error accessibility | Text "Big grey" below the 4.5:1 minimum']);
  const none = Object.assign({}, fx.settings.tokens); delete none.textContrast; delete none.largeTextContrast;
  expect("and with no contrast minimum in the settings the check does not run", keyed(await run(fx, { tokens: none }), "Chip", /^accessibility\|contrast\|/), []);
  const d = fresh(); const ds = find(d, "Chip"); ds.children[0].name = "Feedback=Neutral, Disabled=True";
  ds.children[0].children.push(leaf("TEXT", "Pale", { fills: paint(0.8, 0.8, 0.8), fontSize: 14 }));
  expect("disabled text is exempt (WCAG 1.4.3)", rows(await run(d, { tokens: Object.assign({}, d.settings.tokens, { disabledAxis: "Disabled" }) }), "Chip").filter((x) => / accessibility \| Text .* contrast/.test(x)), []);
  const fz = fresh(); const zv = find(fz, "Chip").children[0];
  zv.children.push(leaf("FRAME", "Content", { opacity: 0, boundVariables: { opacity: { type: "VARIABLE_ALIAS", id: "z0" } }, layoutMode: "HORIZONTAL", children: [leaf("TEXT", "Hidden in every mode", { fills: paint(0.95, 0.95, 0.95), fontSize: 14 })] }));
  const all = (n) => [n, ...(n.children || []).flatMap(all)];
  zv.findAll = (f) => all(zv).slice(1).filter(f);
  fz.vars = Object.assign({}, fz.vars, { z0: { name: "State/Loading/opacity", collection: "Semantic", key: "k", zero: true } });
  expect("an opacity bound to a variable that is 0 in every mode hides its text, which is not judged",
    keyed(await run(fz), "Chip", /^accessibility\|contrast\|/).length, 0);
  fz.vars.z0 = Object.assign({}, fz.vars.z0, { zero: false });
  expect("and one that shows in some mode keeps its text judged",
    keyed(await run(fz), "Chip", /^accessibility\|contrast\|/).length, 1);
}
// ---- A text painted in parts is judged part by part ----------------------
{
  const MIXED = Symbol("mixed"), seg = (characters, fill, extra) => Object.assign({ characters, start: 0, end: characters.length, fontSize: 14, fontWeight: 400, fills: fill }, extra);
  const own = (fill, id) => [Object.assign({}, fill[0], { boundVariables: { color: { type: "VARIABLE_ALIAS", id } } })];
  const parts = (name, segs, extra) => leaf("TEXT", name, Object.assign({ fills: MIXED, fontSize: 14, fontWeight: 400, textStyleId: "S:0", getStyledTextSegments: () => segs }, extra));
  const on = (r, layer) => keyed(r, "Chip", /^(accessibility\|contrast|tokens\|(fill|fill-collection|text-role))\|/).filter((x) => x.includes(layer)).map((x) => x.replace(/^Chip \| /, ""));
  const fx = fresh(), v = find(fx, "Chip").children[0], INK = paint(0.1, 0.1, 0.1), PALE = paint(0.8, 0.8, 0.8);
  fx.vars.good = { name: "Text/strong", collection: "Semantic" }; fx.vars.stray = { name: "Grey/200", collection: "Primitive" };
  v.children.push(parts("Count", [seg("12", own(INK, "good")), seg(" of ", PALE), seg("40", PALE)]),
    parts("Total", [seg("12", own(INK, "good")), seg(" of 40", own(INK, "stray"))]),
    parts("Fine", [seg("12", own(INK, "good")), seg(" ", PALE), seg("40", own(INK, "good"))]),
    parts("Sizes", [seg("Big", own(PALE, "good"), { fontSize: 14 })], { fills: own(PALE, "good"), boundVariables: { fills: [{ type: "VARIABLE_ALIAS", id: "good" }] }, fontSize: MIXED }));
  const before = await run(Object.assign(fresh(), {})), r = await run(fx, { tokens: Object.assign({ textRole: "Text" }, fx.settings.tokens) });
  expect("a part of a text with a raw colour is raised once, and so is its low contrast", on(r, "Count"),
    ["error tokens | Count has a raw fill colour, so it ignores the theme's modes and every colour change made in the library",
     'error accessibility | Text "Count" has 1.3:1 contrast against its surface, below the 4.5:1 minimum, so many people cannot read it, in 1 variant']);
  expect("…a part bound outside the semantic colours is raised, its bound neighbour hiding nothing", on(r, "Total").map((x) => x.split(",")[0]),
    ["warning tokens | Total takes its fill from Primitive/Grey/200", "warning tokens | Total is text coloured with Grey/200"]);
  expect("…a part that draws only a space is not judged", on(r, "Fine"), []);
  expect("…a text of mixed sizes with one fill is judged at each size", on(r, "Sizes").length, 1);
  expect("…and each text counts once in the measure, however many parts it has", [r.measures.contrastTotal - before.measures.contrastTotal, r.measures.contrastPass - before.measures.contrastPass], [4, 2]);
}
// ---- The WCAG checks measured in every mode (figma-standard rules 32, 39, 61, 62) --
{
  const rgb = (r, g, b, a = 1) => ({ r, g, b, a });
  const WHITE = rgb(1, 1, 1), BLACK = rgb(0, 0, 0);
  // (a colour of one collection, by its modes: the paint resolveVar and the page surfaces give, its base the first)
  const byMode = (of) => ({ cols: { theme: { modes: Object.keys(of), base: Object.keys(of)[0] } }, inModes: (m) => of[m.theme || Object.keys(of)[0]] });
  const mini = (sets, extra = {}) => ({ pages: [{ name: "❖ A11y", id: "p:1", sets }], vars: extra.vars || {},
    file: Object.assign({ collections: [], variables: 0, pages: 1, textStyles: 0, effectStyles: 0 }, extra.file || {}),
    settings: { tokens: Object.assign({}, FX.settings.tokens, { textContrast: 4.5, largeTextContrast: 3, nonTextContrast: 3, focusWidth: 2, focusState: "Focus",
      pointerStates: ["Focus", "Hover", "Press"], a11yTarget: "WCAG 2.2 AA", a11yLevel: "AA" }, extra.tokens || {}), optionOrder: FX.settings.optionOrder } });
  const variant = (name, children, extra) => leaf("COMPONENT", name, Object.assign({ width: 40, height: 40, layoutMode: "HORIZONTAL", fills: paint(1, 1, 1), children }, extra));
  const aSet = (name, variants, defs = {}, extra = {}) => leaf("COMPONENT_SET", name, Object.assign({ description: "A component drawn for the accessibility tests.", componentPropertyDefinitions: defs, children: variants }, extra));
  const states = (...o) => ({ State: { type: "VARIANT", variantOptions: o } });
  const stroke = (r, g, b, w) => ({ strokes: paint(r, g, b), strokeWeight: w });
  const KBX = { checkbox: { kind: "checkbox", parts: [{ part: "checkbox", element: "input[type=checkbox]", role: "checkbox", name: ["label"], aria: ["aria-describedby"], pseudo: [":checked", ":disabled", ":focus-visible"], keys: ["Space"] }] } };
  const go = async (fx) => run(fx, { tokens: fx.settings.tokens });

  // 1. Non-text contrast (1.4.11): an icon, in every mode; a form control's border
  const bound = (id) => ({ fills: [{ id }] });
  const vars = { "V:bg": { name: "Surface/Default", collection: "Semantic", key: "k", colours: byMode({ Light: WHITE, Dark: rgb(0.08, 0.08, 0.08) }) },
    "V:ic": { name: "Icon/Default", collection: "Semantic", key: "k", colours: byMode({ Light: rgb(0.2, 0.2, 0.2), Dark: rgb(0.25, 0.25, 0.25) }) },
    "V:ic2": { name: "Icon/Strong", collection: "Semantic", key: "k", colours: byMode({ Light: rgb(0.2, 0.2, 0.2), Dark: rgb(0.9, 0.9, 0.9) }) } };
  const glyph = (icon) => mini([aSet("Tag", [variant("Size=Small", [leaf("VECTOR", "Glyph", { width: 16, height: 16, fills: paint(0.2, 0.2, 0.2), boundVariables: bound(icon) }), leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })], { boundVariables: bound("V:bg") })], { Size: { type: "VARIANT", variantOptions: ["Small"] } })], { vars });
  let r = await go(glyph("V:ic"));
  expect("WCAG 1.4.11: an icon that passes in Light and fails in Dark is raised, naming the mode",
    keyed(r, "Tag", /^accessibility\|non-text\|/), ['Tag | review accessibility | Icon "Glyph" has 1.7:1 contrast against its surface in Dark, below the 3:1 non-text minimum (WCAG 1.4.11), so people with low vision may not see it, in 1 variant']);
  expect("and one that passes in both modes is not", keyed(await go(glyph("V:ic2")), "Tag", /^accessibility\|non-text\|/), []);
  const stated = glyph("V:ic"); stated.settings.tokens.stated = ["nonTextContrast"];
  expect("a minimum the project states itself makes it an error", keyed(await go(stated), "Tag", /^accessibility\|non-text\|/).map((x) => x.split(" | ")[1]), ["error accessibility"]);
  const box = (s) => mini([aSet("Checkbox", [variant("State=Rest", [leaf("FRAME", "Box", Object.assign({ width: 16, height: 16, fills: paint(1, 1, 1) }, s))])], states("Rest"))], { file: { kb: KBX } });
  expect("WCAG 1.4.11: a checkbox's pale border on a white box and surface is raised",
    keyed(await go(box(stroke(0.85, 0.85, 0.85, 1))), "Checkbox", /^accessibility\|non-text\|/).map((x) => x.replace(/ has .*/, "")), ['Checkbox | review accessibility | The border of "Box"']);
  expect("and a dark one is not", keyed(await go(box(stroke(0.4, 0.4, 0.4, 1))), "Checkbox", /^accessibility\|non-text\|/), []);
  const noKb = box(stroke(0.85, 0.85, 0.85, 1)); noKb.file.kb = null;
  expect("without the KB's kind a border is not judged: a button's border is not its boundary", keyed(await go(noKb), "Checkbox", /^accessibility\|non-text\|/), []);

  // 2. The focus ring: its contrast (1.4.11) and thickness (2.4.13, AAA)
  const ring = (s, tokens) => mini([aSet("Chip toggle", [variant("State=Rest", [leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })]),
    variant("State=Focus", [leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 }), leaf("FRAME", "Ring", Object.assign({ width: 40, height: 40 }, s))])], states("Rest", "Focus"))], { tokens });
  r = await go(ring(stroke(0.7, 0.8, 1, 1)));
  expect("a pale 1px focus ring is raised for its contrast (WCAG 1.4.11), and its thickness is a note at AA",
    keyed(r, "Chip toggle", /^accessibility\|focus-ring/).map((x) => x.split(" | ")[1] + " " + (x.includes("1.4.11") ? "1.4.11" : "2.4.13")), ["review accessibility 1.4.11", "preference accessibility 2.4.13"]);
  expect("at an AAA target the thin ring is an error", keyed(await go(ring(stroke(0.7, 0.8, 1, 1), { a11yLevel: "AAA", a11yTarget: "WCAG 2.2 AAA" })), "Chip toggle", /^accessibility\|focus-ring-width/).map((x) => x.split(" | ")[1]), ["error accessibility"]);
  expect("and a dark 2px ring is neither", keyed(await go(ring(stroke(0, 0.2, 0.6, 2))), "Chip toggle", /^accessibility\|focus-ring/), []);

  // 3. Colour alone (1.4.1)
  const sel = (extra) => mini([aSet("Filter chip", [variant("State=Rest", [leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14, characters: "Filter" })]),
    variant("State=Selected", [leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14, characters: "Filter" }), ...extra], { fills: paint(0.8, 0.9, 1) })], states("Rest", "Selected"))]);
  expect("WCAG 1.4.1: a Selected state that differs from Rest only in its fill is raised",
    keyed(await go(sel([])), "Filter chip", /^accessibility\|colour-alone$/).map((x) => x.replace(/ only in colour.*/, "")), ["Filter chip | review accessibility | 1 variant differs from Rest"]);
  expect("and one that adds a check mark is not", keyed(await go(sel([leaf("VECTOR", "Check", { width: 12, height: 12, fills: paint(0, 0, 0) })])), "Filter chip", /^accessibility\|colour-alone$/), []);
  const noPointer = sel([]); delete noPointer.settings.tokens.pointerStates;
  expect("without pointerStates the check does not run: a hover is not information", keyed(await go(noPointer), "Filter chip", /^accessibility\|colour-alone$/), []);

  // 4. No surface of its own: measured over the page surfaces the settings name, in every mode, else undetermined
  const link = (text, surfaces) => mini([aSet("Inline link", [variant("Size=Small", [leaf("TEXT", "Label", Object.assign({ fontSize: 14 }, text))], { fills: paint(0, 0, 0).map((p) => Object.assign(p, { opacity: 0.04 })) })], { Size: { type: "VARIANT", variantOptions: ["Small"] } })],
    { vars: { "V:tx": { name: "Text/Link", collection: "Semantic", key: "k", colours: byMode({ Light: rgb(0.1, 0.2, 0.6), Dark: rgb(0.6, 0.75, 1) }) } }, file: { surfaces } });
  const page = [{ name: "Background/Primary", colours: byMode({ Light: WHITE, Dark: BLACK }) }];
  r = await go(link({ fills: paint(0.6, 0.6, 0.6) }, []));
  expect("with no page surface named, text on a translucent root is undetermined, said in settings, never a pass",
    [keyed(r, "Inline link", /^accessibility\|on-page\|/), (r.settings || []).filter((x) => /^pageSurfaces unset/.test(x) && /Inline link/.test(x)).length], [[], 1]);
  r = await go(link({ fills: paint(0.6, 0.6, 0.6) }, page));
  expect("over the page surface it is measured, the translucent root composited, and fails in Light",
    keyed(r, "Inline link", /^accessibility\|on-page\|/).map((x) => x.replace(/ it has .* contrast/, " it has … contrast")), ['Inline link | review accessibility | Text "Label" draws on no surface of its own, and over Background/Primary it has … contrast in Light, below the 4.5:1 minimum (WCAG 1.4.3), in 1 variant']);
  r = await go(link({ fills: paint(0.1, 0.2, 0.6), boundVariables: { fills: [{ id: "V:tx" }] } }, page));
  expect("and a link colour bound to a variable that holds in both modes passes", [keyed(r, "Inline link", /^accessibility\|on-page\|/), (r.settings || []).filter((x) => /Inline link/.test(x))], [[], []]);

  // 5. The Accessibility section against its kind (4.1.2)
  const doc = (lines) => "A box to tick.\n\n## Accessibility\n" + lines.map((l) => "- " + l).join("\n") + "\n\n## Usage\n- In forms.";
  const cb = (description) => mini([aSet("Checkbox", [variant("Checked=False", []), variant("Checked=True", [leaf("VECTOR", "Tick", { width: 12, height: 12, fills: paint(0, 0, 0) })])],
    { Checked: { type: "VARIANT", variantOptions: ["False", "True"] }, "Label#0:1000": { type: "TEXT" } }, { description })], { file: { kb: KBX } });
  r = await go(cb(doc(["Element: `input[type=checkbox]`, role `checkbox` (source: KB checkbox)", "Name: a `label` holding the `Text` text property (source: KB checkbox; WCAG 4.1.2)"])));
  expect("a section with no States line for the checked state the set draws, and a Name line naming a text property the set lacks, are raised",
    keyed(r, "Checkbox", /^accessibility\|section-/).map((x) => x.split(" | ")[2].slice(0, 50)), ["The Accessibility section has no States line for c", "The Accessibility section's Name line points at th"]);
  r = await go(cb(doc(["Element: `input[type=checkbox]`, role `checkbox` (source: KB checkbox)", "Name: a `label` holding the `Label` text property (source: KB checkbox; WCAG 4.1.2)", "States: `Checked`=`True` → `checked` (source: KB checkbox; WCAG 4.1.2)"])));
  expect("and a section that covers them is not", keyed(r, "Checkbox", /^accessibility\|section-/), []);
  expect("a description with no Accessibility section is skipped quietly", keyed(await go(cb("A box to tick.")), "Checkbox", /^accessibility\|section-/), []);
  // a description in the current form cites primary sources, no KB kind: the kind is the set's name's page
  r = await go(cb(doc(["Element: `input[type=checkbox]` (source: WAI-ARIA APG Checkbox; HTML-AAM)", "Name: a `label` holding the `Text` text property (source: WAI-ARIA APG Checkbox; HTML-AAM; WCAG 4.1.2)"])));
  expect("a section citing primary sources only is still judged against the kind its name gives",
    keyed(r, "Checkbox", /^accessibility\|section-/).map((x) => x.split(" | ")[2].slice(0, 50)), ["The Accessibility section has no States line for c", "The Accessibility section's Name line points at th"]);
  // a multi-part kind with no Component kinds row: the part judged is the one the descriptions took (the first keyed),
  // never every part's states at once
  const KBC = { chip: { kind: "chip", parts: [{ part: "filter set", aria: [], pseudo: [], keys: [] }, { part: "filter chip", element: "button", aria: [], pseudo: [":checked", ":focus-visible"], keys: ["Space"] },
    { part: "tag input", element: "input", aria: ["aria-expanded", "aria-invalid"], pseudo: [":focus-visible"], keys: ["Enter"] }] } };
  const chipSet = (kinds) => mini([aSet("Chip", [variant("Validation=None", []), variant("Validation=Error", [])], { Validation: { type: "VARIANT", variantOptions: ["None", "Error"] }, "Label#0:1000": { type: "TEXT" } },
    { description: "A chip.\n\n## Accessibility\n- Element: `button` (source: HTML-AAM)\n- Name: its content, the `Label` text property (source: HTML-AAM; WCAG 4.1.2)" })], { file: { kb: KBC }, tokens: kinds ? { componentKinds: kinds } : {} });
  expect("a multi-part kind with no row is judged on its first keyed part: no States line asked for the tag input's invalid",
    keyed(await go(chipSet(null)), "Chip", /^accessibility\|section-state/), []);
  expect("and a row naming the tag input part is judged on that part",
    keyed(await go(chipSet({ Chip: { kind: "chip", part: "tag input", name: null, states: [] } })), "Chip", /^accessibility\|section-state/).length, 1);
  // Part `none`: the root is only a box, so the part judged is the one its Layers name, never the kind's by its name
  const boxed = (layers) => ({ Chip: { kind: "chip", part: "none", name: null, states: [], ...(layers && { layers }) } });
  expect("a row whose Part is none is judged on the part its Layers name",
    keyed(await go(chipSet(boxed([{ layer: "Box", part: "filter set" }, { layer: "Field", part: "tag input" }]))), "Chip", /^accessibility\|section-state/).length, 1);
  KBC.chip.parts.push({ part: "chip", element: "input", aria: ["aria-invalid"], pseudo: [":focus-visible"], keys: ["Enter"] });
  expect("…and on none where no Layers names one: the kind's own part is not taken for the root", [keyed(await go(chipSet(null)), "Chip", /^accessibility\|section-state/).length, keyed(await go(chipSet(boxed())), "Chip", /^accessibility\|section-state/).length], [1, 0]);
  // a Name line naming a nested part (figma-component-descriptions 1.27.0): raised only when the set no longer has it
  const field = (partName) => mini([aSet("Text input", [variant("State=Rest", partName ? [leaf("INSTANCE", "Label", { mainComponent: { name: partName, key: "k", parent: { type: "PAGE" } }, children: [] })] : [])],
    { State: { type: "VARIANT", variantOptions: ["Rest"] }, "Value#0:1000": { type: "TEXT" } }, { description: "A field.\n\n## Accessibility\n- Element: `input` (source: KB checkbox)\n- Name: a `label` holding the `_Label / Default` part's text (source: KB checkbox; WCAG 4.1.2)" })],
    { file: { kb: KBX }, tokens: { componentKinds: { "Text input": { kind: "checkbox", part: null, name: null, states: [] } } } });
  const partName = async (n) => keyed(await go(field(n)), "Text input", /^accessibility\|section-name/).map((x) => x.split(" | ")[2].slice(0, 60));
  expect("a Name line naming a nested part the set contains is not raised", await partName("_Label / Default"), []);
  expect("and one naming a part the set no longer contains is", await partName("_Caption / Default"), ["The Accessibility section's Name line points at the `_Label "]);
  expect("and a set with no nested part at all is raised too", await partName(null), ["The Accessibility section's Name line points at the `_Label "]);
  const both = field(null); for (const p of both.pages) for (const s of p.sets) if (s.name === "Text input") s.description = s.description.replace("a `label` holding", "the `Caption` text property, or");
  expect("a Name line wrong about a property and a part is two findings, each with its key", (await go(both)).audited.find((e) => e.set === "Text input").candidates.map((x) => x.key).filter((k) => /section-name/.test(k)).sort(), ["accessibility|section-name", "accessibility|section-name-part"]);
  // ---- review round 1 (each failed on the scanner before its fix)
  // opacity: a paint's own and every layer's above it count, never an icon at 38% read as opaque
  const faded = (glyphExtra) => mini([aSet("Tag", [variant("Size=Small", [leaf("VECTOR", "Glyph", Object.assign({ width: 16, height: 16, fills: paint(0.2, 0.2, 0.2), boundVariables: bound("V:ic2") }, glyphExtra)), leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })], { boundVariables: bound("V:bg") })], { Size: { type: "VARIANT", variantOptions: ["Small"] } })], { vars });
  expect("an icon at 38% layer opacity is measured faded, and raised", keyed(await go(faded({ opacity: 0.38 })), "Tag", /^accessibility\|non-text\|/).length, 1);
  expect("…and one whose bound paint is at 38% too", keyed(await go(faded({ fills: paint(0.2, 0.2, 0.2).map((p) => Object.assign(p, { opacity: 0.38 })) })), "Tag", /^accessibility\|non-text\|/).length, 1);
  const layer = mini([aSet("Tag", [variant("Size=Small", [leaf("FRAME", "State layer", { opacity: 0.08, children: [leaf("FRAME", "Tint", { fills: paint(0, 0, 0), children: [leaf("VECTOR", "Glyph", { width: 16, height: 16, fills: paint(1, 1, 1) })] })] }), leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })])], { Size: { type: "VARIANT", variantOptions: ["Small"] } })]);
  expect("a fill under an 8% layer is no opaque surface: what sits on it is composited through", keyed(await go(layer), "Tag", /^accessibility\|non-text\|/).length, 1);
  // a ring drawn past its parent sits on what is outside the parent
  const blue = (extra) => Object.assign({ fills: paint(0, 0.3, 0.8) }, extra);
  const offset = mini([aSet("Chip toggle", [variant("State=Rest", [leaf("FRAME", "Body", blue({ x: 5, y: 5, width: 30, height: 30 }))]),
    variant("State=Focus", [leaf("FRAME", "Body", blue({ x: 5, y: 5, width: 30, height: 30, children: [leaf("FRAME", "Ring", Object.assign({ x: -3, y: -3, width: 36, height: 36 }, stroke(0, 0.3, 0.8, 2)))] }))])], states("Rest", "Focus"))]);
  expect("a ring offset past its blue parent is measured against the white outside it, and passes", keyed(await go(offset), "Chip toggle", /^accessibility\|focus-ring-contrast/), []);
  // disabled by the state axis is exempt as Disabled=True is
  const dis = mini([aSet("Chip toggle", [variant("State=Rest", [leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })]), variant("State=Disabled", [leaf("VECTOR", "Glyph", { width: 16, height: 16, fills: paint(0.9, 0.9, 0.9) })])], states("Rest", "Disabled"))], { tokens: { disabledAxis: "Disabled" } });
  expect("State=Disabled is exempt from non-text contrast", keyed(await go(dis), "Chip toggle", /^accessibility\|non-text\|/), []);
  // an icon beside a text label in an interactive set repeats the label (1.4.11 asks only what is needed to understand)
  const beside = mini([aSet("Chip toggle", [variant("State=Rest", [leaf("VECTOR", "Glyph", { width: 16, height: 16, fills: paint(0.9, 0.9, 0.9) }), leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })])], states("Rest"))]);
  expect("an interactive set's icon beside its text label is skipped", keyed(await go(beside), "Chip toggle", /^accessibility\|non-text\|/), []);
  // page surfaces the file lacks are each named; all unfound is not "unset"
  { const f = link({ fills: paint(0.6, 0.6, 0.6) }, []); f.settings.tokens.pageSurfaces = ["Background/Nope"]; r = await go(f); }
  expect("a page surface the file lacks is named, and the rest said not found, not unset",
    [(r.settings || []).some((x) => /^pageSurfaces: Background\/Nope is no colour variable/.test(x)), (r.settings || []).some((x) => /^pageSurfaces not found: /.test(x)), (r.settings || []).some((x) => /^pageSurfaces unset/.test(x))], [true, true, false]);
  // a private part's text is placed by its parent, so it is not measured over the page
  const priv = link({ fills: paint(0.6, 0.6, 0.6) }, page); priv.pages[0].sets[0].name = "_Inline link"; priv.settings.tokens.internalPrefix = "_";
  expect("a private part's text with no surface of its own is not measured over the page", keyed(await go(priv), "_Inline link", /^accessibility\|on-page\|/), []);
  // the knowledge base missing is said
  expect("a run without the knowledge base's pages says so", ((await go(glyph("V:ic2"))).settings || []).some((x) => /^KBLOCKS not given/.test(x)), true);
  // a target size the library states is its own, an error
  { const fx = fresh(); const ts = find(fx, "Button - CTA"); ts.children[0].width = 20; ts.children[0].height = 20;
    const TK = Object.assign({}, fx.settings.tokens, { focusState: "Focus", minTarget: 24, stated: ["minTarget"] });
    expect("a minTarget the library states itself makes the target finding an error", keyed(await run(fx, { tokens: TK }), "Button - CTA", /^accessibility\|target$/).map((x) => x.split(" | ")[1]), ["error accessibility"]); }
  // a set named as no page, given its kind by the project's Component kinds row, is checked as that kind
  const toggle = (kinds) => mini([aSet("Toggle", [variant("State=Rest", [leaf("FRAME", "Box", Object.assign({ width: 16, height: 16, fills: paint(1, 1, 1) }, stroke(0.85, 0.85, 0.85, 1)))])], states("Rest"))],
    { file: { kb: KBX }, tokens: kinds ? { componentKinds: kinds } : {} });
  expect("a Component kinds row gives a set its kind, as figma-component-descriptions does: Toggle as checkbox has its faint border raised, unnamed it has none",
    [keyed(await go(toggle({ Toggle: { kind: "checkbox", part: null, name: null, states: [] } })), "Toggle", /^accessibility\|non-text\|/).length, keyed(await go(toggle(null)), "Toggle", /^accessibility\|non-text\|/).length], [1, 0]);
}
// the kind rule is tools/shared/kb-facts.mjs slugOf, kindRow, kindOf and kindPart, copied into the scanner (Figma imports nothing)
{
  const kb = readFileSync(join(here, "..", "..", "..", "tools", "shared", "kb-facts.mjs"), "utf8");
  const owned = [kb.match(/^export (const slugOf = .*;)$/m), kb.match(/^export (function kindRow\([\s\S]*?^})$/m), kb.match(/^export (function kindOf\([\s\S]*?^})$/m), kb.match(/^export (function kindPart\([\s\S]*?^})$/m)];
  const flat = (x) => x.replace(/\s+/g, " ");
  expect("the scanner's slugOf, kindRow, kindOf and kindPart are kb-facts.mjs's, character for character", owned.map((m) => !!m && flat(src).includes(flat(m[1]))), [true, true, true, true]);
}
// ---- figma-standard rule 33: a frame that holds layers uses auto layout --
{
  const fx = fresh(); const v = find(fx, "Chip").children[0];
  v.children.push(leaf("FRAME", "Overlay", { layoutMode: "NONE", children: [leaf("RECTANGLE", "Scrim")] }));
  v.children.push(leaf("FRAME", "Spacer", { layoutMode: "NONE", children: [] }));
  const r = await run(fx);
  expect("figma-standard rule 33: a frame holding layers without auto layout is a review; an empty frame is not raised",
    keyed(r, "Chip", /^structure\|no-autolayout\|/), ['Chip | review structure | Frame "Overlay" has no auto layout, so its layers stay where they were drawn when text grows, and code read from the file gets fixed positions']);
}
// ---- figma-standard rule 10: every automatic layer name, not only a frame's --
{
  const fx = fresh(); const v = find(fx, "Chip").children[0];
  v.children.push(leaf("LINE", "Line 3")); v.children.push(leaf("RECTANGLE", "Image"));
  const r = await run(fx);
  expect("figma-standard rule 10: \"Line 3\" is an automatic name; a chosen \"Image\" is not", keyed(r, "Chip", /^naming\|default\|/), ['Chip | warning naming | "Line 3" keeps the name Figma gave it, so the layers panel, Dev Mode and code generated from the file say nothing about what it is']);
  expect("and the measure counts it", r.measures.autoNamed, 1);
}
// ---- figma-standard rule 25: Usage, Don't and Code gen notes; a slot part owes none --
{
  const fx = fresh(); const s = find(fx, "Chip");
  s.description = "A chip filters a list.\n\nUsage\n- Filter results\n\nDon't\n- Use for actions: use a Button";
  fx.pages.find((p) => p.sets.includes(s)).sets.push(leaf("COMPONENT", "Chip - Item", { description: "One option in a chip group.", componentPropertyDefinitions: {}, children: [] }));
  s.children[0].children.push(leaf("SLOT", "Items", { children: [leaf("INSTANCE", "Item", { mainComponent: { name: "Chip - Item", parent: null }, children: [] })] }));
  const TK = Object.assign({}, fx.settings.tokens, { internalPrefix: "_" });
  const r = await run(fx, { tokens: TK });
  expect("figma-standard rule 25: a description with Usage and Don't asks only for Code gen notes",
    keyed(r, "Chip", /^metadata\|guidance/), ["Chip | review metadata | The description has no Code gen notes section, so code generated from the library has to guess how the component is built"]);
  expect("a slot part (its family's name, placed in a SLOT) is audited and asked for no section",
    [r.audited.some((e) => e.set === "Chip - Item"), keyed(r, "Chip - Item", /^metadata\|guidance/)], [true, []]);
  expect("without the private prefix the check does not run", keyed(await run(fx), "Chip", /^metadata\|guidance/), []);
}
// ---- a part is decided by where it is used, not by its name --
{
  const fx = fresh(); const s = find(fx, "Chip");
  const TK = Object.assign({}, fx.settings.tokens, { internalPrefix: "_" });
  const part = (name) => leaf("COMPONENT", name, { description: "A small part that marks one chip in a group of chips.", componentPropertyDefinitions: {}, children: [] });
  const use = (name) => leaf("INSTANCE", name, { mainComponent: { name, parent: null }, children: [] });
  fx.pages.find((p) => p.sets.includes(s)).sets.push(part("Chip preview item"), part("Chip badge"));
  s.children[0].children.push(use("Chip preview item"), use("Chip badge"));
  fx.pages.push({ name: "❖ Card", sets: [leaf("COMPONENT", "Card", { description: "A card.", componentPropertyDefinitions: {}, children: [use("Chip badge")] })] });
  const r = await run(fx, { tokens: TK });
  expect("a part used only inside a component on its own page is audited and owes no section, whatever its name",
    [r.audited.some((e) => e.set === "Chip preview item"), keyed(r, "Chip preview item", /^metadata\|guidance/)], [true, []]);
  expect("a part also used on another page is a component of its own and owes them", keyed(r, "Chip badge", /^metadata\|guidance$/).length, 1);
}
// ---- figma-standard rule 25: a placeholder description (moved from probes.js FCA.metadata) --
{
  const META = { descriptionPlaceholder: "^(todo|tbd|wip|lorem)", minDescription: 12 };
  const desc = async (text, extra) => {
    const fx = fresh(); const s = find(fx, "Button - CTA"); s.description = text; s.descriptionMarkdown = text;
    const r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, extra) });
    return ["metadata|description", "metadata|placeholder"].map((k) => keyed(r, "Button - CTA", new RegExp("^" + k.replace("|", "\\|") + "$")).length);
  };
  expect("a placeholder word, a description under the minimum and the bare name are each a placeholder; an empty one is the empty finding",
    [await desc("TODO later", META), await desc("A small tag", META), await desc("Button - CTA", {}), await desc("", META)], [[0, 1], [0, 1], [0, 1], [1, 0]]);
  expect("without the settings, a placeholder word and a short description pass (negative)",
    [await desc("TODO later", {}), await desc("A small tag", {})], [[0, 0], [0, 0]]);
  const fx = fresh(); const s = find(fx, "Button - CTA"); s.description = s.descriptionMarkdown = "TODO later";
  const r = await run(fx, { tokens: Object.assign({ internalPrefix: "_" }, fx.settings.tokens, META) });
  expect("a placeholder still owes the guidance sections, so the component stays in the guidance count",
    keyed(r, "Button - CTA", /^metadata\|guidance$/).length, 1);
  const p = fresh(); const ps = find(p, "Button - CTA"); ps.name = "_Button - CTA"; ps.description = ps.descriptionMarkdown = "TODO later";
  const pr = await run(p, { tokens: Object.assign({}, p.settings.tokens, META, { internalPrefix: "_" }) });
  expect("a private part's placeholder is hygiene, as its empty description is",
    pr.audited.filter((e) => e.set === "_Button - CTA").flatMap((e) => e.candidates).filter((c) => c.key === "metadata|placeholder").map((c) => c.sev), ["hygiene"]);
}
// ---- figma-standard rules 39, 26 and 40: focus, target size, accessible name --
{
  const fx = fresh(); const s = find(fx, "Button - CTA");
  const TK = Object.assign({}, fx.settings.tokens, { focusState: "Focus", minTarget: 24 });
  let r = await run(fx, { tokens: TK });
  expect("figma-standard rule 39: a state axis that has Focus raises nothing", keyed(r, "Button - CTA", /^accessibility\|focus$/), []);
  s.componentPropertyDefinitions.State.variantOptions = s.componentPropertyDefinitions.State.variantOptions.filter((o) => o !== "Focus");
  r = await run(fx, { tokens: TK });
  expect("and one without Focus is an error (WCAG 2.4.7)", keyed(r, "Button - CTA", /^accessibility\|focus$/).length, 1);
  const t = fresh(); const ts = find(t, "Button - CTA"); ts.children[0].width = 20; ts.children[0].height = 20;
  r = await run(t, { tokens: TK });
  expect("figma-standard rule 26: a variant under the target size is a review naming the smallest (WCAG 2.5.8)",
    keyed(r, "Button - CTA", /^accessibility\|target$/).map((x) => x.replace(/ \(.*\), /, ", ")), ["Button - CTA | review accessibility | 1 variant is under the 24px target, smallest 20\u00d720, so people with a finger or an unsteady hand miss it"]);
  const n = fresh(); const ns = find(n, "Button - CTA");
  for (const k of Object.keys(ns.componentPropertyDefinitions)) if (ns.componentPropertyDefinitions[k].type === "TEXT") delete ns.componentPropertyDefinitions[k];
  const strip = (x) => { if (x.children) x.children = x.children.filter((c) => c.type !== "TEXT").map(strip); return x; };
  ns.children.forEach(strip);
  r = await run(n, { tokens: TK });
  // (S2 H1, report e6110015) figma-standard rule 40: an icon-only component's name is its caller's in code, which the
  // generated type requires; Figma states nothing, so the audit asks it for none (no text, no property, no annotation)
  const unnamed = (x) => rows(x, "Button - CTA").filter((y) => /accessibility \| This interactive component has no text of its own/.test(y)).length;
  expect("figma-standard rule 40: an interactive component with no text and no text property is not asked for a name: its caller gives it in code", unnamed(r), 0);
  ns.componentPropertyDefinitions["Label#0:9009"] = { type: "TEXT", defaultValue: "Label" };
  expect("…nor under a library's old nameProp setting", unnamed(await run(n, { tokens: Object.assign({}, TK, { nameProp: "Label" }) })), 0);
}
// ---- inside nested instances: contrast reads a label part --
{
  const fx = fresh(); const s = find(fx, "Chip"); const v = s.children[0];
  v.children.push(leaf("INSTANCE", "Label part", { children: [leaf("TEXT", "Pale", { fills: paint(0.8, 0.8, 0.8), fontSize: 14 })] }));
  expect("figma-standard rule 32: text inside a nested instance is judged against the component's surface",
    rows(await run(fx), "Chip").filter((x) => /contrast/.test(x)).length, 1);
  // (its accessible-name half retired 2026-12-17: components audit 2.70.0 removed the check, figma-standard rule 40)
}
{
  // figma-standard rule 48, from one live library on 2026-10-15: a square
  // Rest fill painted on the root of Hover and Press buttons only, and a
  // Hover token left in a Press variant. A knob keeping its Rest token in
  // every state is the shape that must stay silent.
  const fx = fresh(); const s = find(fx, "Button - CTA");
  Object.assign(fx.vars, { "V:rest": { name: "Control/Neutral/base-rest", collection: "Semantic", key: "k-semantic" },
    "V:hover": { name: "Control/Neutral/base-hover", collection: "Semantic", key: "k-semantic" } });
  const st = (v) => (v.name.match(/State=([^,]+)/) || [])[1];
  const twin = (v, state) => s.children.find((o) => o.name === v.name.replace("State=" + st(v), "State=" + state));
  const hov = s.children.find((v) => st(v) === "Hover" && twin(v, "Rest") && twin(v, "Press"));
  const restV = twin(hov, "Rest"), press = twin(hov, "Press");
  const bind = (n, id) => { n.boundVariables = Object.assign({}, n.boundVariables, { fills: [{ id }] }); };
  bind(hov, "V:rest");
  bind(press.children[0], "V:hover");
  for (const v of [restV, hov, press]) v.children.push(leaf("FRAME", "Knob", { boundVariables: { fills: [{ id: "V:rest" }] } }));
  const got = keyed(await run(fx), "Button - CTA", /^states\|token\|/);
  expect("figma-standard rule 48: a resting token added in Hover only, and a Hover token in Press, are raised; a knob at rest in every state is not", got, [
    "Button - CTA | warning states | " + hov.name + " binds another state's token ((root) fills → Control/Neutral/base-rest), so it shows the wrong state's colour",
    "Button - CTA | warning states | " + press.name + " binds another state's token (" + press.children[0].name + " fills → Control/Neutral/base-hover), so it shows the wrong state's colour",
  ]);
}
// ---- figma-standard rules 18 and 9: names in sentence case, a part's layer its last word --
{
  const fx = fresh();
  const TK = Object.assign({}, fx.settings.tokens, { propertyCase: "sentence", internalPrefix: "_" });
  expect("figma-standard rule 18: the eight real sets, in sentence case, raise no case finding", keyed(await run(fx, { tokens: TK }), null, /case\|/), []);
  const s = find(fx, "Chip"), v = s.children[0];
  v.children.push(leaf("FRAME", "Leading Icon", { children: [] }), leaf("FRAME", "Show AM-PM", { children: [] }));
  s.componentPropertyDefinitions.Tone = { type: "VARIANT", variantOptions: ["Soft danger", "Bold Danger"] };
  const part = (name) => leaf("COMPONENT", name, { description: "A part.", componentPropertyDefinitions: {}, children: [] });
  const use = (layer, main) => leaf("INSTANCE", layer, { mainComponent: { name: main, parent: null }, children: [] });
  fx.pages.find((p) => p.sets.includes(s)).sets.push(part("_Chip close button"), part("Chip preview item"), part("Data Table"), part("🚧 Primary sidebar"), part("🚧 _Chip menu"), part("_🚧 Chip tray"));
  v.children.push(use("_Chip close button", "_Chip close button"), use("Chip preview item", "Chip preview item"), use("Item 2", "Chip preview item"), use("Button", "_Chip close button"));
  const r = await run(fx, { tokens: TK });
  expect("a layer, an option and a component with a capital inside are preferences; an acronym is not",
    [keyed(r, "Chip", /^naming\|(layer|value)-case\|/), keyed(r, "Data Table", /^naming\|component-case$/).length],
    [['Chip | preference naming | Layer "Leading Icon" is not in sentence case, so it reads unlike the layers beside it and unlike the names code takes from it',
      'Chip | preference properties | Option "Bold Danger" of Tone is not in sentence case, so it reads unlike the other options in the picker'], 1]);
  expect("a status marker or the internal prefix before the name is set aside: sentence case read past it (report 1fe5e25c)",
    [keyed(r, "🚧 Primary sidebar", /^naming\|component-case$/).length, keyed(r, "🚧 _Chip menu", /^naming\|component-case$/).length, keyed(r, "_🚧 Chip tray", /^naming\|component-case$/).length], [0, 0, 0]);
  expect("figma-standard rule 9: a part's layer carrying its whole name is told to take the last word; a numbered copy and a renamed one stand",
    r.audited.find((e) => e.set === "Chip").candidates.filter((c) => /^naming\|part-layer\|/.test(c.key)).map((c) => c.advice),
    ['Rename the layer "Button".', 'Rename the layer "Item".']);
  expect("and without propertyCase no case finding is raised", keyed(await run(fx, { tokens: Object.assign({}, TK, { propertyCase: undefined }) }), null, /case\|/), []);
}
// ---- a variant's own description, out of step with its set's --
{
  const fx = fresh(); const s = find(fx, "Chip");
  expect("a set whose variants hold no description of their own raises nothing", keyed(await run(fx), "Chip", /^metadata\|variant-description$/), []);
  s.children[0].description = s.description;
  expect("a variant holding the set's text raises nothing", keyed(await run(fx), "Chip", /^metadata\|variant-description$/), []);
  s.children[0].description = "An older description.";
  expect("a variant holding other text is a warning",
    keyed(await run(fx), "Chip", /^metadata\|variant-description$/), ["Chip | warning metadata | 1 of " + s.children.length + " variants carry a description that differs from the set's, so whoever reads that variant gets text the set's description does not say"]);
}
// ---- right to left, only with rtlLanguages (figma-standard rule 50) --
{
  // From the 2026-11-04 run on one production library: the filter chip's 12/8
  // padding, a chat bubble's end alignment, and the focus ring that put a
  // 120-variant set in the wrong column when stretched layers were counted.
  const fx = fresh(); const s = find(fx, "Chip"); const v = s.children[0];
  Object.assign(v, { layoutMode: "HORIZONTAL", paddingLeft: 12, paddingRight: 8, width: 100 });
  const ico = (name) => ({ name, parent: null, width: 24, height: 24, children: [leaf("VECTOR", "Vector")] });
  v.children.push(
    leaf("FRAME", "Badge", { layoutPositioning: "ABSOLUTE", constraints: { horizontal: "MIN", vertical: "MIN" } }),
    leaf("FRAME", "Focus ring", { layoutPositioning: "ABSOLUTE", constraints: { horizontal: "STRETCH", vertical: "STRETCH" } }),
    leaf("VECTOR", "Chevron"),
    leaf("FRAME", "Icon left", { layoutMode: "VERTICAL", counterAxisAlignItems: "MAX", children: [] }),
    leaf("FRAME", "Bubble", { topLeftRadius: 12, topRightRadius: 12, bottomLeftRadius: 0, bottomRightRadius: 12 }),
    leaf("FRAME", "Pair", { layoutMode: "NONE", x: 0, y: 0, width: 60, height: 20, children: [
      leaf("TEXT", "One", { x: 0, y: 0, width: 20, height: 20, constraints: { horizontal: "MIN", vertical: "MIN" } }),
      leaf("TEXT", "Two", { x: 30, y: 0, width: 20, height: 20, constraints: { horizontal: "MIN", vertical: "MIN" } })] }),
    leaf("FRAME", "Photo", { layoutMode: "NONE", x: 0, y: 0, width: 32, height: 32, children: [
      leaf("RECTANGLE", "Image", { x: 0, y: 0, width: 32, height: 32, constraints: { horizontal: "STRETCH", vertical: "STRETCH" } }),
      leaf("FRAME", "Dot", { x: 24, y: 0, width: 8, height: 8, constraints: { horizontal: "MAX", vertical: "MIN" } }),
      leaf("RECTANGLE", "Centred", { x: 12, y: 12, width: 8, height: 8, constraints: { horizontal: "MIN", vertical: "MIN" } })] }),
    leaf("INSTANCE", "Arrow", { mainComponent: ico("arrow-right") }),
    // From the first live run: a chevron-down in a select points down in Arabic too,
    // whatever its layer is called.
    leaf("INSTANCE", "Forward", { mainComponent: ico("chevron-down") }),
    leaf("INSTANCE", "Icon", { mainComponent: Object.assign(ico("Direction=Down"), { parent: { type: "COMPONENT_SET", name: "Chevron" } }) }),
    leaf("INSTANCE", "Glyph", { mainComponent: Object.assign(ico("Name=Arrow left"), { parent: { type: "COMPONENT_SET", name: "Icon" } }) }),
    leaf("INSTANCE", "Sort", { mainComponent: ico("arrow_downward") }),
    leaf("INSTANCE", "Play", { mainComponent: ico("chevron-left") }),
    leaf("VECTOR", "Chevron down"),
    leaf("INSTANCE", "chevron-right", { mainComponent: ico("chevron-right"), componentPropertyReferences: { mainComponent: "Icon#0:1002" } }),
    leaf("INSTANCE", "Next", { mainComponent: { name: "Button", parent: null, width: 80, height: 32, children: [leaf("TEXT", "Label")] } }),
    leaf("FRAME", "Ring", { layoutPositioning: "ABSOLUTE", x: -2, width: 104, constraints: { horizontal: "MIN", vertical: "MIN" } }),
    leaf("TEXT", "3 days left", { textStyle: { name: "Body", boundVariables: { fontFamily: { id: "v" } } } }),
    leaf("TEXT", "Tag", { textStyle: { name: "Label", boundVariables: {} }, letterSpacing: { unit: "PERCENT", value: 4 }, textCase: "UPPER" }),
    // tracking on a layer with no text style: the advice selects the layer, never "text style <layer>"
    leaf("TEXT", "Loose", { letterSpacing: { unit: "PIXELS", value: 1 } }),
    leaf("TEXT", "Paragraph", { textStyle: { name: "Body", boundVariables: { fontFamily: { id: "v" } } }, textAlignHorizontal: "LEFT", textAutoResize: "HEIGHT" }),
    leaf("TEXT", "Hugging", { textStyle: { name: "Body", boundVariables: { fontFamily: { id: "v" } } }, textAlignHorizontal: "LEFT", textAutoResize: "WIDTH_AND_HEIGHT" }),
    leaf("FRAME", "Hidden left", { visible: false }),
    leaf("FRAME", "Stack", { layoutMode: "NONE", x: 0, y: 0, width: 100, height: 60, children: [
      leaf("TEXT", "Title", { x: 16, y: 8, width: 40, height: 20, constraints: { horizontal: "MIN", vertical: "MIN" } }),
      leaf("TEXT", "Body", { x: 16, y: 32, width: 50, height: 20, constraints: { horizontal: "MIN", vertical: "MIN" } })] }));
  s.componentPropertyDefinitions["Icon position"] = { type: "VARIANT", variantOptions: ["Left", "Right"], defaultValue: "Left" };
  s.componentPropertyDefinitions["showLeftIcon#0:9009"] = { type: "BOOLEAN", defaultValue: false };
  fx.pages.push({ name: "❖ Icons", id: "0:9000", sets: [
    leaf("COMPONENT", "arrow-left", { width: 24, height: 24, description: "previous", children: [leaf("VECTOR", "Vector")] }),
    Object.assign(leaf("COMPONENT_SET", "Caret", { componentPropertyDefinitions: { Direction: { type: "VARIANT", variantOptions: ["Left", "Right"], defaultValue: "Left" } },
      description: "Right to left: mirrors", children: [leaf("COMPONENT", "Direction=Left", { width: 16, height: 16, children: [leaf("VECTOR", "caret-left")] }), leaf("COMPONENT", "Direction=Right", { width: 16, height: 16, children: [leaf("VECTOR", "caret-right")] })] })),
    leaf("COMPONENT", "arrow-down", { width: 24, height: 24, description: "down", children: [leaf("VECTOR", "Vector")] }),
    leaf("COMPONENT", "heart", { width: 24, height: 24, description: "love", children: [leaf("VECTOR", "Vector")] }),
    leaf("COMPONENT", "chevron-right", { width: 24, height: 24, description: "next\n\nRight to left: mirrors", children: [leaf("VECTOR", "Vector")] })] });
  const TK = Object.assign({}, fx.settings.tokens, { rtlLanguages: ["ar"] });
  const r = await run(fx, { tokens: TK });
  const kinds = r.audited.filter((e) => e.set === "Chip" || e.page === "❖ Icons").flatMap((e) => e.candidates.filter((c) => c.rule === "direction").map((c) => e.set + " " + c.key.split("|")[1])).sort();
  expect("figma-standard rule 50: with rtlLanguages, a pinned layer, a drawn chevron, a side name, uneven padding, end alignment, one-sided corners, an icon with no decision and a set with no Right to left note are raised; a stretched focus ring is not; without it, nothing",
    kinds, ["Chip corners", "Chip end-align", "Chip fixed-icon", "Chip fixed-icon", "Chip fixed-icon", "Chip flat-icon", "Chip font-fixed", "Chip no-autolayout", "Chip note", "Chip padding", "Chip pinned", "Chip pinned", "Chip side-name", "Chip side-option", "Chip side-prop", "Chip text-align", "Chip text-case", "Chip tracking", "Chip tracking", "arrow-left icon-decision"]);
  // By layer, since a count stays the same when one false row replaces a missed one.
  expect("an instance is read by its main and variant first: Forward holding chevron-down is silent, Play holding chevron-left is raised",
    r.audited.find((e) => e.set === "Chip").candidates.filter((c) => /^direction\|fixed-icon/.test(c.key)).map((c) => c.text.split('"')[1]).sort(), ["Arrow", "Glyph", "Play"]);
  expect("an icon set with Direction=Left/Right is audited and asked to rename nothing", [r.audited.some((e) => e.set === "Caret"), keyed(r, "Caret", /^direction\|/)], [true, []]);
  const adv = (re) => r.audited.find((e) => e.set === "Chip").candidates.filter((c) => re.test(c.key)).map((c) => c.advice);
  expect("tracking on a styled layer names its style; on an unstyled one, the layer", adv(/^direction\|tracking/).sort(), ['In text style "Label", bind Letter spacing to a variable that is 0 in the Arabic mode.', 'Select "Loose" (it has no text style), bind Letter spacing to a variable that is 0 in the Arabic mode.']);
  expect("the advice renames a side by role, in its case", adv(/^direction\|side-name/), ['Rename it by role: "Icon leading".']);
  expect("one option row names both renames", adv(/^direction\|side-option/), ['Rename "Left" to "Leading", "Right" to "Trailing", and tell consumers: it is a breaking change.']);
  expect("a camelCase property name is renamed too", adv(/^direction\|side-prop/), ['Rename the property "showLeadingIcon", and tell consumers: it is a breaking change.']);
  expect("the family is said to have run", r.ran.includes("direction"), true);
  expect("the measure counts the sets whose rows reverse", r.measures.rtlSets >= 1, true);
  const TKF = Object.assign({}, TK, { rtlInFigma: true });
  {
    // From the 2026-11-05 overview of one production library: a component
    // needs the variant for anything that mirrors, not only a row; one that
    // only holds such a component is covered by it, at any depth; charts stay,
    // and a recording bar is decided by hand.
    const fz = fresh();
    const set = (id, name, kids, extra) => leaf("COMPONENT_SET", name, Object.assign({ id, componentPropertyDefinitions: {}, description: "",
      children: [leaf("COMPONENT", "Size=md", Object.assign({ id: id + "v", layoutMode: "VERTICAL", width: 100, height: 40, children: kids }, extra || {}))] }));
    const inst = (main) => leaf("INSTANCE", main.name, { mainComponent: Object.assign({}, main.children[0], { parent: { type: "COMPONENT_SET", id: main.id, name: main.name } }) });
    const row = set("9:1", "Row", [leaf("FRAME", "Content", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Icon"), leaf("TEXT", "Label")] })]);
    const padded = set("9:2", "Padded", [leaf("TEXT", "Label")], { paddingLeft: 16, paddingRight: 0 });
    const hidden = set("9:3", "Hidden row", [leaf("FRAME", "Content", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Icon", { visible: false, componentPropertyReferences: { visible: "Show icon#0:1000" } }), leaf("TEXT", "Label")] })]);
    const kept = set("9:9", "Kept hidden", [leaf("FRAME", "Content", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Icon", { visible: false }), leaf("TEXT", "Label")] })]);
    const shell = set("0:9010", "Shell", [Object.assign(inst(row), { visible: false })]);
    const arrow = set("0:9011", "Back link", [leaf("VECTOR", "Arrow left")]);
    const card = set("9:4", "Card", [inst(row)]);
    const page = set("9:5", "Page", [inst(card)]);
    const chart = set("9:6", "Bar chart", [leaf("FRAME", "Bars", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Bar"), leaf("FRAME", "Bar")] })]);
    const media = set("9:7", "Recording bar", [leaf("FRAME", "Controls", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Stop"), leaf("FRAME", "Waves")] })]);
    const plain = set("9:8", "Plain", [leaf("TEXT", "Label", { textAlignHorizontal: "CENTER", textAutoResize: "HEIGHT" })]);
    fz.pages.push({ name: "❖ Verdicts", id: "0:9100", sets: [row, padded, hidden, card, page, chart, media, plain, kept, shell, arrow] });
    const TKV = Object.assign({}, fz.settings.tokens, { rtlLanguages: ["ar"], rtlInFigma: true, rtlStays: ["chart$"], rtlByHand: ["^recording", "("] });
    const rv = (await run(fz, { tokens: TKV })).measures.rtlVerdicts.filter((x) => x.page === "❖ Verdicts");
    expect("rtlVerdicts: a row, uneven padding and a boolean-shown row need the variant; holding one, at any depth, is covered; rtlStays and rtlByHand are kept apart; the rest needs none",
      rv.map((x) => x.set + ": " + x.verdict + (x.by ? " by " + x.by.join(", ") : "")),
      ["Row: variant", "Padded: variant", "Hidden row: variant", "Card: covered by Row", "Page: covered by Card", "Bar chart: stays", "Recording bar: by hand", "Plain: none", "Kept hidden: variant", "Shell: covered by Row", "Back link: variant"]);
    expect("and each verdict says why: a boolean-shown row as such, a row hidden for good as hidden, a drawn arrow as an icon",
      [rv[1].why, rv[2].why, rv[8].why, rv[10].why.includes("a directional icon drawn into the component")],
      [["uneven left and right padding"], ["a row of parts once a boolean shows a hidden one"], ["a row of parts, one of them hidden"], true]);
    const rz = await run(fz, { tokens: TKV });
    expect("a pattern that does not compile is said in settings, never dropped silently", (rz.settings || []).some((x) => /^rtlByHand pattern "\(" ignored/.test(x)), true);
    expect("no-variant is raised for every reason, by-hand is a review, a covered set raises neither",
      ["Padded", "Hidden row", "Card", "Recording bar"].map((n) => keyed(rz, n, /^direction\|(no-variant|by-hand)$/).map((x) => x.split(" | ")[1])),
      [["warning direction"], ["warning direction"], [], ["review direction"]]);
    expect("without rtlInFigma there are no verdicts", (await run(fz, { tokens: Object.assign({}, TKV, { rtlInFigma: false }) })).measures.rtlVerdicts, undefined);
  }
  expect("with rtlInFigma, a set whose row reverses and has no Direction axis is asked for one", keyed(await run(fx, { tokens: TKF }), "Chip", /^direction\|no-variant$/).length, 1);
  s.componentPropertyDefinitions["Direction"] = { type: "VARIANT", variantOptions: ["LTR", "RTL"], defaultValue: "LTR" };
  expect("and a Direction axis with RTL answers it", keyed(await run(fx, { tokens: TKF }), "Chip", /^direction\|no-variant$/), []);
  {
    const fy = fresh(); const t = find(fy, "Chip");
    const mk = (name, kids) => leaf("COMPONENT", name, { layoutMode: "HORIZONTAL", children: kids });
    t.componentPropertyDefinitions = { Direction: { type: "VARIANT", variantOptions: ["LTR", "RTL"], defaultValue: "LTR" } };
    const row = (kids) => leaf("FRAME", "Header", { layoutMode: "HORIZONTAL", children: kids });
    t.children = [Object.assign(mk("Direction=LTR", [leaf("FRAME", "Icon"), leaf("TEXT", "Label", { textAlignHorizontal: "LEFT", textAutoResize: "HEIGHT" }), leaf("FRAME", "Chevron")]), {}),
      mk("Direction=RTL", [leaf("FRAME", "Icon"), leaf("TEXT", "Label", { textAlignHorizontal: "LEFT", textAutoResize: "HEIGHT" }), leaf("FRAME", "Chevron")]),
      leaf("COMPONENT", "Size=lg, Direction=LTR", { layoutMode: "VERTICAL", children: [row([leaf("FRAME", "Avatar"), leaf("TEXT", "Name")])] }),
      leaf("COMPONENT", "Size=lg, Direction=RTL", { layoutMode: "VERTICAL", children: [row([leaf("FRAME", "Avatar"), leaf("TEXT", "Name")])] }),
      mk("Size=sm, Direction=RTL", []),
      mk("Size=xs, Direction=LTR", [leaf("FRAME", "Hidden", { visible: false, layoutMode: "HORIZONTAL", children: [leaf("FRAME", "A"), leaf("FRAME", "B")] }), leaf("FRAME", "Icon"), leaf("TEXT", "Label", { textAlignHorizontal: "LEFT", textAutoResize: "HEIGHT" })]),
      mk("Size=xs, Direction=RTL", [leaf("TEXT", "Label", { textAlignHorizontal: "RIGHT", textAutoResize: "HEIGHT" }), leaf("FRAME", "Icon"), leaf("FRAME", "Hidden", { visible: false, layoutMode: "HORIZONTAL", children: [leaf("FRAME", "A"), leaf("FRAME", "B")] })]),
      mk("Size=xl, Direction=LTR", [leaf("FRAME", "Leading"), leaf("TEXT", "Label")]),
      mk("Size=xl, Direction=RTL", [leaf("TEXT", "Label"), leaf("FRAME", "Trailing")])];
    const ry = await run(fy, { tokens: TKF });
    expect("an RTL twin whose parts are not reversed, or whose wide text stays left, is raised with the exact fix",
      ry.audited.find((e) => e.set === "Chip").candidates.filter((c) => /^direction\|rtl-/.test(c.key)).map((c) => c.advice),
      ['Reorder the layers of "Direction=RTL" to Chevron, Label, Icon.', 'Select "Label" in "Direction=RTL" and set its alignment to right.',
       'Reorder the layers of "Header" in "Size=lg, Direction=RTL" to Name, Avatar.', 'Add the LTR variant matching "Size=sm, Direction=RTL", or remove this RTL one.',
       'Rename or replace the layers of "Size=xl, Direction=RTL" so it holds Label, Leading, the LTR parts reversed.']);
  }
  delete s.componentPropertyDefinitions["Direction"];
  const off = await run(fx);
  expect("and without rtlLanguages no direction finding, run or measure", [off.audited.some((e) => e.candidates.some((c) => c.rule === "direction")), off.ran.includes("direction"), "rtlSets" in off.measures], [false, false, false]);
  s.description = (s.description || "") + "\n\n## Right to left\n- Mirrors: order";
  expect("a Right to left section answers the note", keyed(await run(fx, { tokens: TK }), "Chip", /^direction\|note$/), []);
}
// ---- right to left: names in camelCase, drawings, hidden holders, RTL twins (A134) --
{
  // From the 2026-11-05 audit of 2.40–2.41: each was probed on stand-in nodes first.
  const fz = fresh();
  const set = (id, name, kids, extra) => leaf("COMPONENT_SET", name, Object.assign({ id, componentPropertyDefinitions: {}, description: "",
    children: [leaf("COMPONENT", "Size=md", Object.assign({ id: id + "v", layoutMode: "VERTICAL", width: 100, height: 40, children: kids }, extra || {}))] }));
  const ico = (name) => ({ name, parent: null, width: 24, height: 24, children: [leaf("VECTOR", "Vector")] });
  const row = set("8:1", "Row", [leaf("FRAME", "Content", { layoutMode: "HORIZONTAL", children: [leaf("FRAME", "Icon"), leaf("TEXT", "Label")] })]);
  const holder = set("8:2", "Holder", [leaf("FRAME", "Wrap", { visible: false, layoutMode: "VERTICAL", children: [
    leaf("INSTANCE", "Row", { mainComponent: Object.assign({}, row.children[0], { parent: { type: "COMPONENT_SET", id: "8:1", name: "Row" } }) })] })]);
  const brand = set("8:3", "Brand", [leaf("FRAME", "Logo", { layoutMode: "NONE", x: 0, y: 0, width: 60, height: 20, children: [
    leaf("VECTOR", "L", { x: 0, y: 0, width: 10, height: 20 }), leaf("VECTOR", "o", { x: 12, y: 0, width: 10, height: 20 })] })]);
  const pager = set("8:4", "Pager", [leaf("INSTANCE", "Icon", { mainComponent: ico("ArrowLeft") }), leaf("INSTANCE", "Forward", { mainComponent: ico("ChevronDown") }), leaf("INSTANCE", "Media", { mainComponent: ico("FastForward") })]);
  pager.componentPropertyDefinitions["LeftIcon#0:1001"] = { type: "BOOLEAN", defaultValue: false };
  const tv = (d, pl, pr, al, ta, cr, kids) => leaf("COMPONENT", "Direction=" + d, { layoutMode: "HORIZONTAL", paddingLeft: pl, paddingRight: pr, primaryAxisAlignItems: al, width: 100, height: 40,
    topLeftRadius: cr[0], topRightRadius: cr[1], bottomLeftRadius: cr[2], bottomRightRadius: cr[3], children: kids(ta) });
  const bubble = leaf("COMPONENT_SET", "Bubble", { id: "8:5", description: "", componentPropertyDefinitions: { Direction: { type: "VARIANT", variantOptions: ["LTR", "RTL"], defaultValue: "LTR" } },
    children: [tv("LTR", 12, 8, "MAX", "LEFT", [12, 12, 0, 12], (ta) => [leaf("FRAME", "Icon"), leaf("TEXT", "Label", { textAlignHorizontal: ta, textAutoResize: "HEIGHT" })]),
      tv("RTL", 8, 12, "MIN", "RIGHT", [12, 12, 12, 0], (ta) => [leaf("FRAME", "Icon"), leaf("TEXT", "Label", { textAlignHorizontal: ta, textAutoResize: "HEIGHT" })])] });
  fz.pages.push({ name: "❖ A134", id: "0:9200", sets: [row, holder, brand, pager, bubble] });
  fz.pages.push({ name: "❖ A134 icons", id: "0:9201", sets: [leaf("COMPONENT", "ArrowRight", { width: 24, height: 24, description: "", children: [leaf("VECTOR", "Vector")] })] });
  const rz = await run(fz, { tokens: Object.assign({}, fz.settings.tokens, { rtlLanguages: ["he"], rtlInFigma: true }) });
  const dk = (set) => rz.audited.filter((e) => e.set === set).flatMap((e) => e.candidates.filter((c) => c.rule === "direction").map((c) => c.key));
  expect("a PascalCase name is read as words: Icon holding ArrowLeft is raised, Forward holding ChevronDown and Media holding FastForward are not, LeftIcon is a side, ArrowRight wants a decision",
    [dk("Pager").filter((k) => /fixed-icon|side-prop/.test(k)), dk("ArrowRight")], [["direction|fixed-icon|/Icon", "direction|side-prop|LeftIcon"], ["direction|icon-decision"]]);
  expect("a drawing of shapes side by side is not a row to mirror", dk("Brand"), []);
  const rv = rz.measures.rtlVerdicts.filter((x) => x.page === "❖ A134");
  expect("an instance inside a hidden frame still covers its holder", rv.find((x) => x.set === "Holder"), { set: "Holder", page: "❖ A134", variants: 1, verdict: "covered", why: [], by: ["Row"] });
  const bn = rz.audited.find((e) => e.set === "Bubble").candidates;
  expect("an RTL twin's mirrored sides are not noted beside its LTR twin's: one padding, one corners, one alignment",
    bn.filter((c) => /^direction\|(padding|corners|text-align|end-align)/.test(c.key)).map((c) => c.line),
    ["Bubble: aligned to the trailing side", "Bubble: corners 12 12 12 0 (top leading, top trailing, bottom trailing, bottom leading)", "Text: aligned to the leading side", "Padding: 12 leading, 8 trailing"]);
  {
    // Two siblings of one name: each has its own twin, by its place, from the other end in a row (report 166be39f).
    const fy = fresh();
    const text = (align, o) => leaf("TEXT", "Label", Object.assign({ textAlignHorizontal: align, textAutoResize: "HEIGHT" }, o));
    const line = (...names) => leaf("FRAME", "Line", { layoutMode: "HORIZONTAL", children: names.map((x) => leaf("FRAME", x)) });
    const pair = (id, name, mode, ltr, rtl) => leaf("COMPONENT_SET", name, { id, description: "", componentPropertyDefinitions: { Direction: { type: "VARIANT", variantOptions: ["LTR", "RTL"], defaultValue: "LTR" } },
      children: [["LTR", ltr], ["RTL", rtl]].map(([d, kids]) => leaf("COMPONENT", "Direction=" + d, { layoutMode: mode, width: 100, height: 40, children: kids })) });
    fy.pages.push({ name: "❖ Same names", id: "0:9210", sets: [
      pair("9:1", "Lines", "VERTICAL", [line("Icon", "Text"), line("Icon", "Text")], [line("Icon", "Text"), line("Text", "Icon")]),
      pair("9:2", "Cells", "HORIZONTAL", [text("LEFT"), text("CENTER")], [text("CENTER"), text("RIGHT")]),
      pair("9:3", "Wrong cells", "HORIZONTAL", [text("LEFT"), text("RIGHT")], [text("LEFT"), text("LEFT")]),
      pair("9:5", "Pinned third", "HORIZONTAL", [text("LEFT"), text("RIGHT"), text("LEFT", { layoutPositioning: "ABSOLUTE" }), text("CENTER", { layoutPositioning: "ABSOLUTE" })], [text("LEFT"), text("RIGHT"), text("RIGHT", { layoutPositioning: "ABSOLUTE" }), text("CENTER", { layoutPositioning: "ABSOLUTE" })]),
      pair("9:4", "Hidden one", "VERTICAL", [text("LEFT", { visible: false }), text("LEFT")], [text("LEFT", { visible: false }), text("RIGHT")]),
    ] });
    const ry = await run(fy, { tokens: Object.assign({}, fy.settings.tokens, { rtlLanguages: ["he"], rtlInFigma: true }) });
    const of = (set) => ry.audited.find((e) => e.set === set).candidates.filter((c) => /^direction\|rtl-(order|align|parts)/.test(c.key));
    expect("two siblings of one name are each compared with their own twin, by place, from the other end in a row",
      ["Lines", "Cells", "Wrong cells", "Hidden one", "Pinned third"].map((x) => of(x).map((c) => c.key.replace("|Direction=RTL", ""))),
      [["direction|rtl-order|/Line"], [], ["direction|rtl-align|/Label[2]"], [], []]);
    expect("and the finding says which of them it is", [of("Lines")[0].text, of("Wrong cells")[0].advice].map((x) => /\(1 of 2\)|\(2 of 2\)/.exec(x)?.[0]), ["(1 of 2)", "(2 of 2)"]);
  }
  expect("a twin's finding names the project's language, not Arabic", bn.filter((c) => /^direction\|rtl-order/.test(c.key)).map((c) => /Hebrew mockup/.test(c.text)), [true]);
}
// ---- The checks moved from probes.js on 2026-11-20 ----------------------
{
  const fx = fresh();
  const chip = find(fx, "Chip"), v0 = chip.children[0];
  let text = null; descend(v0, (n) => { if (!text && n.type === "TEXT") text = n; });
  text.textAutoResize = "NONE"; text.layoutSizingVertical = "FIXED";
  v0.strokes[0].visible = false;
  v0.minHeight = 40;
  v0.children.push(leaf("INSTANCE", "Ghost", { getMainComponentAsync: async () => null }));
  chip.componentPropertyDefinitions.Tone = { type: "VARIANT", variantOptions: ["Only"] };
  const ac = find(fx, "Autocomplete input");
  ac.children = ac.children.filter((v) => v.name !== "Value=True, Validation=Error, Menu=True, Disabled=False, State=Focus");
  const page = fx.pages.find((p) => p.sets.includes(chip));
  const glyph = (extra) => leaf("FRAME", "Glyph", Object.assign({ width: 16, height: 16, fills: paint(0, 0, 0) }, extra));
  page.sets.push({ id: "0:9", type: "COMPONENT_SET", name: "Toggle", description: "A toggle.", visible: true, fills: [], strokes: [], effects: [], boundVariables: {},
    componentPropertyDefinitions: { Icon: { type: "VARIANT", variantOptions: ["On", "Off"] } },
    children: [leaf("COMPONENT", "Icon=On", { children: [glyph()] }), leaf("COMPONENT", "Icon=Off", { children: [glyph({ visible: false })] })] });
  page.sets.push({ id: "0:10", type: "COMPONENT_SET", name: "Pick", description: "A pick.", visible: true, fills: [], strokes: [], effects: [], boundVariables: {},
    componentPropertyDefinitions: { Selected: { type: "VARIANT", variantOptions: ["False", "True"] } },
    children: [leaf("COMPONENT", "Selected=False", { children: [glyph({ visible: false })] }), leaf("COMPONENT", "Selected=True", { children: [glyph({ fills: paint(0, 0, 1) })] })] });
  const ring = [{ type: "DROP_SHADOW", visible: true, spread: 1, radius: 0, offset: { x: 0, y: 0 }, color: { r: 0, g: 0, b: 0, a: 1 } }];
  v0.children.push(leaf("FRAME", "Wrap", { effects: ring, clipsContent: true }));
  v0.children.push(leaf("FRAME", "Unclipped", { effects: ring, fills: paint(1, 1, 1) }));
  v0.children.push(leaf("FRAME", "Bound", { effects: [Object.assign({}, ring[0], { spread: 0, boundVariables: { spread: { id: vid } } })], clipsContent: true, fills: [{ type: "SOLID", visible: true, opacity: 0.005, color: { r: 1, g: 1, b: 1 } }] }));
  v0.children.push(leaf("FRAME", "Card", { effects: ring, clipsContent: true, fills: paint(1, 1, 1) }));
  v0.children.push(leaf("RECTANGLE", "Plate", { effects: ring }));
  v0.children.push(leaf("FRAME", "Soft", { effects: [Object.assign({}, ring[0], { spread: 0 })] }));
  v0.children.push(leaf("TEXT", "Caption", { effects: ring, fills: paint(0, 0, 0) }));
  v0.children.push(leaf("ELLIPSE", "Dot", { effects: ring }));
  v0.children.push(leaf("COMPONENT", "Nested", { effects: [Object.assign({}, ring[0], { type: "INNER_SHADOW" })], clipsContent: true }));
  v0.children.push(leaf("FRAME", "Off", { effects: [Object.assign({}, ring[0], { visible: false })] }));
  v0.children.push(leaf("INSTANCE", "Used", { effects: ring, getMainComponentAsync: async () => ({ parent: {}, key: "k" }) }));
  const r2 = await run(fx);
  const ks = (set, re) => r2.audited.filter((e) => e.set === set).flatMap((e) => e.candidates.filter((c) => re.test(c.key)).map((c) => c.key + " " + c.rule + (c.visible ? " visible" : "") + (c.breaking ? " breaking" : "")));
  expect("text fixed in height is one user-visible structure finding", ks("Chip", /^structure\|fixed-text\|/).map((k) => k.replace(/^structure\|fixed-text\|[^ ]* /, "")), ["structure visible"]);
  expect("a switched-off stroke is a structure finding, and a switched-off effect too", ks("Chip", /^structure\|disabled-paint\|/), ["structure|disabled-paint|/|strokes structure", "structure|disabled-paint|/Off|effects structure"]);
  expect("a spread on a frame with no fill, no clip, or a fill under 1% draws nothing: one visible structure finding each; a filled clipping frame, a rectangle and a spread of 0 are fine",
    ks("Chip", /^structure\|dead-spread\|/).filter((k) => !/Caption|Nested/.test(k)), ["structure|dead-spread|/Wrap structure visible", "structure|dead-spread|/Unclipped structure visible", "structure|dead-spread|/Bound structure visible"]);
  const spreadRow = (name) => r2.audited.flatMap((e) => e.candidates).find((c) => c.key === "structure|dead-spread|/" + name);
  expect("…a text layer and an inner shadow on a component with no fill are raised too, each saying why and what to do; an ellipse, a hidden ring and an instance are not",
    [/it is a text layer/.test(spreadRow("Caption").text), /Move the effect onto a filled rectangle/.test(spreadRow("Caption").advice),
     /it has no visible fill/.test(spreadRow("Nested").text), /turn on Clip content/.test(spreadRow("Nested").advice), /Clip content is off/.test(spreadRow("Unclipped").text),
     ["Dot", "Off", "Used"].some((x) => spreadRow(x))], [true, true, true, true, true, false]);
  expect("an instance whose main cannot be resolved is an orphan", ks("Chip", /^structure\|orphan\|/), ["structure|orphan|/Ghost structure"]);
  expect("a raw minimum height asks for a size token, once", ks("Chip", /^tokens\|minHeight\|/), ["tokens|minHeight|/ tokens"]);
  expect("an axis with one option is a breaking properties question", ks("Chip", /^properties\|single-option\|/), ["properties|single-option|Tone properties breaking"]);
  expect("a state the set draws elsewhere but not in one row is a visible states question",
    ks("Autocomplete input", /^states\|gap\|/), ["states|gap|Disabled=False, Menu=False, Validation=Error, Value=True states visible"]);
  expect("an axis that only shows or hides a layer is a breaking boolean question", ks("Toggle", /^properties\|visibility-axis\|/), ["properties|visibility-axis|Icon properties breaking"]);
  expect("an axis that also changes a colour is a real axis, not a boolean", ks("Pick", /^properties\|visibility-axis\|/), []);
  const fx3 = fresh(), pg3 = fx3.pages.find((p) => p.sets.includes(find(fx3, "Chip")));
  const row = (h, hidden) => leaf("FRAME", "Content", { width: 40, height: h, children: [leaf("FRAME", "Label"), glyph(hidden ? { visible: false } : {})] });
  pg3.sets.push({ id: "0:11", type: "COMPONENT_SET", name: "Nested", description: "Nested.", visible: true, fills: [], strokes: [], effects: [], boundVariables: {},
    componentPropertyDefinitions: { Icon: { type: "VARIANT", variantOptions: ["On", "Off"] } },
    children: [leaf("COMPONENT", "Icon=On", { children: [row(40, false)] }), leaf("COMPONENT", "Icon=Off", { children: [row(24, true)] })] });
  const r3 = await run(fx3);
  expect("a layer hidden inside a hug frame that shrinks still marks the axis as a boolean",
    r3.audited.filter((e) => e.set === "Nested").flatMap((e) => e.candidates.filter((c) => /^properties\|visibility-axis\|/.test(c.key)).map((c) => c.key)), ["properties|visibility-axis|Icon"]);
}
// ---- Text under minText (figma-standard rule 26) ----------------------
{
  const fx = fresh();
  descend(find(fx, "Chip"), (n) => { if (n.type === "TEXT") n.fontSize = 10; });
  const tok = Object.assign({}, fx.settings.tokens, { minText: 12 });
  let r = await run(fx, { tokens: tok });
  const small = r.audited.filter((e) => e.set === "Chip").flatMap((e) => e.candidates.filter((c) => /^accessibility\|small-text\|/.test(c.key)));
  expect("text under minText is one row per layer, seen by users, naming the size and the minimum",
    small.map((c) => [c.sev, c.visible, /is 10px in .* under the 12px minimum/.test(c.text)]), small.length ? small.map(() => ["warning", true, true]) : [["warning", true, true]]);
  r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens) });
  expect("without minText the check does not run", keyed(r, "Chip", /^accessibility\|small-text\|/).length, 0);
  const fx2 = fresh();
  descend(find(fx2, "Chip"), (n) => { if (n.type === "TEXT") n.fontSize = 14; });
  r = await run(fx2, { tokens: tok });
  expect("text at or over minText raises nothing", keyed(r, "Chip", /^accessibility\|small-text\|/).length, 0);
}

// ---- A raw colour names the colour variable that holds it ---------------
{
  const advice = async (colours, color, tokens) => {
    const fx = fresh();
    fx.file.colours = colours;
    let done = false;
    descend(find(fx, "Chip"), (n) => { if (!done && n.type !== "TEXT" && n.type !== "INSTANCE" && Array.isArray(n.fills) && n.fills.some((f) => f.type === "SOLID")) {
      n.fills = [{ type: "SOLID", visible: true, opacity: 1, color }]; delete n.boundVariables.fills; done = true; } });
    const r = await run(fx, tokens ? { tokens } : {});
    return r.audited.filter((e) => e.set === "Chip").flatMap((e) => e.candidates.filter((c) => /^tokens\|fill\|/.test(c.key)).map((c) => c.advice))[0];
  };
  const blue = { r: 0, g: 0.4, b: 1 };
  const pal = [{ name: "Background/brand", collection: "Semantic", r: 0, g: 0.4, b: 1, a: 1 }, { name: "blue/600", collection: "Primitives", r: 0, g: 0.4, b: 1, a: 1 }, { name: "Background/danger", collection: "Semantic", r: 0.9, g: 0.1, b: 0.1, a: 1 }];
  expect("an exact colour names the semantic variable holding it", await advice(pal, blue), "Bind the fill to Semantic/Background/brand, which holds this colour (#0066FF).");
  expect("a colour a hand's breadth off names the closest, and asks why it differs", await advice(pal, { r: 0.01, g: 0.41, b: 0.99 }),
    "Bind the fill to Semantic/Background/brand, the closest colour variable to #0369FC, or record why it differs.");
  expect("a colour far from every variable names none, and says so", /^Bind the fill to a colour variable from Semantic\. No colour variable holds #33CC33/.test(await advice(pal, { r: 0.2, g: 0.8, b: 0.2 })), true);
  expect("without the file's colours the advice is the plain one", /^Bind the fill to a colour variable from Semantic\.$/.test(await advice(undefined, blue)), true);
  expect("a colour only a primitive holds is still named, after the semantic collections", await advice([pal[1], pal[2]], blue),
    "Bind the fill to Primitives/blue/600, which holds this colour (#0066FF).");
  expect("with no semantic collection named, any collection's variable is offered",
    /Primitives\/blue\/600|Semantic\/Background\/brand/.test(await advice(pal, blue, Object.assign({}, fresh().settings.tokens, { semantic: undefined }))), true);
}

// ---- A targeted run judges only what it walked ---------------------------
{
  const fx = fresh();
  fx.pages[0].name = " " + fx.pages[0].name;
  const r = await run(fx, { targets: ["Chip"] });
  expect("a targeted run raises no page-name row: the page is the file's, not the set's", keyed(r, null, /^naming\|page-ws/).length, 0);
  expect("nor a size-shared review: a few sets are no majority", keyed(r, null, /^schema\|size-shared\|/).length, 0);
  expect("and the page-name row is the full run's", keyed(await run(fx), null, /^naming\|page-ws/).length, 1);
}

// ---- A Dev Mode note copied from a sibling component (A143) -----------------
{
  const NOTE = "Value table: one row per slice, its value and share.";
  const copied = (r) => keyed(r, null, /^annotations\|copied\|/);
  let fx = fresh();
  const cta = find(fx, "Button - CTA"), menu = find(fx, "Menu button");
  cta.children[0].children[0].annotations = [{ label: NOTE, categoryId: "dev" }];
  menu.children[0].annotations = [{ labelMarkdown: "  value TABLE: one row per slice,\n its value and share. " }];
  let r = await run(fx);
  const got = copied(r);
  expect("the same note, whitespace and case aside, on two components is one review on each", got.map((x) => x.split(" | ").slice(0, 2).join(" | ")),
    ["Button - CTA | review annotations", "Menu button | review annotations"]);
  expect("each names the other component and the layer", [/on "[^"]+" is also on Menu button,/.test(got[0]), /on the variant frame is also on Button - CTA,/.test(got[1])], [true, true]);
  expect("both rows carry one key, so the note is one subject", new Set(r.audited.flatMap((e) => e.candidates.filter((c) => /^annotations\|/.test(c.key)).map((c) => c.key))).size, 1);
  expect("and its rule lands in Decide", JSON.parse(readFileSync(join(here, "..", "scanner", "buckets.json"), "utf8")).b3.includes("annotations"), true);
  // a third component with the note: each row names both others
  const third = find(fx, "Chip"); third.children[0].annotations = [{ label: NOTE }];
  expect("a note on three components names the two others on each", copied(await run(fx)).filter((x) => x.startsWith("Chip |"))[0].includes("is also on Button - CTA, Menu button"), true);
  fx = fresh();
  find(fx, "Button - CTA").annotations = [{ label: NOTE }];
  find(fx, "Menu button").children[0].annotations = [{ label: 'Say "hi" ' + NOTE }];
  find(fx, "Chip").children[0].annotations = [{ label: 'say "HI" ' + NOTE }];
  const set = copied(await run(fx));
  expect("a note on the component set itself is compared too", copied(await run((() => { const f = fresh(); find(f, "Button - CTA").annotations = [{ label: NOTE }]; find(f, "Chip").children[0].annotations = [{ label: NOTE }]; return f; })())).some((x) => /^Button - CTA \|.* on the component set is also on Chip,/.test(x)), true);
  expect("a straight quote in the note is curled, so the quoted note stays one quote", set.some((x) => x.includes("note \"Say \u201Chi\u201D ")), true);
  fx = fresh();
  find(fx, "Button - CTA").children[0].annotations = [{ label: "Value table", labelMarkdown: "**Value** table" }];
  find(fx, "Menu button").children[0].annotations = [{ label: "Value table", labelMarkdown: "Value table" }];
  expect("the plain label is compared, not its markdown, so bold text is the same note", copied(await run(fx)).length, 2);
  // negatives
  fx = fresh();
  {
    // an instance reporting its main component's note: the nested part's note, never a copy
    const main = find(fx, "Chip"), host = find(fx, "Button - CTA").children[0];
    main.children[0].annotations = [{ label: NOTE }];
    const inst = leaf("INSTANCE", "Chip", { mainComponent: main.children[0], annotations: [{ label: NOTE }], children: [] });
    host.children.push(inst);
    expect("an instance reporting its main component's note is not a copy", copied(await run(fx)).length, 0);
    main.children[0].annotations = [];
    inst.mainComponent = Object.assign({}, main.children[0], { parent: { type: "COMPONENT_SET", annotations: [{ label: NOTE }] } });
    expect("nor one reporting its main's set's note", copied(await run(fx)).length, 0);
    inst.annotations = [{ label: "Another spec entirely." }];
    find(fx, "Menu button").children[0].annotations = [{ label: "another  SPEC entirely." }];
    expect("but an instance's own note is compared", copied(await run(fx)).length, 2);
  }
  fx = fresh();
  for (const v of find(fx, "Button - CTA").children) v.annotations = [{ label: NOTE }];
  expect("the same note across one set's variants is not raised: they are one component", copied(await run(fx)).length, 0);
  fx = fresh();
  find(fx, "Button - CTA").children[0].annotations = [{ label: "", properties: [{ type: "width" }] }];
  find(fx, "Menu button").children[0].annotations = [{ properties: [{ type: "width" }] }];
  expect("a note with no text (properties only) is not compared", copied(await run(fx)).length, 0);
  fx = fresh();
  find(fx, "Button - CTA").children[0].annotations = [{ label: NOTE }];
  find(fx, "Menu button").children[0].annotations = [{ label: "Value table: one row per item." }];
  expect("two different notes are not a copy", copied(await run(fx)).length, 0);
  fx = fresh();
  find(fx, "Button - CTA").children[0].annotations = [{ label: NOTE }];
  find(fx, "Menu button").children[0].annotations = [{ label: NOTE }];
  r = await run(fx, { targets: ["Button - CTA", "Menu button"] });
  expect("a targeted run raises none, even with both components in scope", copied(r).length, 0);
  expect("and does not claim the family, so it closes no row", r.ran.includes("annotations"), false);
}

// ---- A component set frame without auto layout (report 92643de8) -----------------
{
  fx = fresh();
  find(fx, "Button - CTA").layoutMode = "NONE";
  find(fx, "Menu button").layoutMode = "GRID";
  find(fx, "Chip").layoutMode = "NONE"; find(fx, "Chip").children.splice(1); // one variant: nothing to arrange
  r = await run(fx);
  expect("a component set frame with no auto layout is raised, suggesting a grid or wrap; a grid set and a one-variant set are not",
    keyed(r, null, /^structure\|no-autolayout\|set$/),
    ["Button - CTA | review structure | The component set has no auto layout, so its variants sit where they were placed by hand and a new variant lands wherever it is dropped"]);
}

// ---- An unbound zero gap (report ce9e24cb) ------------------------------------
// The slice binds all 286 of its zero gaps. One left unbound is raised where the spacing scale has a 0 step, or,
// with no 0 step on the scale, where the library binds most of its zero gaps; neither, and it is not.
{
  const zeroGaps = (r) => keyed(r, "Chip", /^tokens\|itemSpacing\|/).filter((x) => / gap of 0\b/.test(x));
  const plant = () => { const fx = fresh(), v = find(fx, "Chip").children[0];
    v.layoutMode = "HORIZONTAL"; v.primaryAxisAlignItems = "MIN"; v.itemSpacing = 0; delete v.boundVariables.itemSpacing;
    v.children = [leaf("TEXT", "Label", { textStyleId: "S:1" }), leaf("TEXT", "Count", { textStyleId: "S:1" })]; return fx; };
  fx = plant();
  r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { spacing: [0, 4, 8] }) });
  expect("an unbound zero gap is raised where the spacing scale has a 0 step",
    zeroGaps(r), ["Chip | error tokens | " + find(fx, "Chip").children[0].name + " has a raw gap of 0 (on the spacing scale), so a change to the spacing tokens never reaches it"]);
  expect("and its advice binds it to the 0 step", r.audited.find((e) => e.set === "Chip").candidates.find((c) => / gap of 0\b/.test(c.text))?.advice, "Bind the gap to the spacing variable for 0.");
  fx = plant();
  r = await run(fx);
  expect("with no spacing scale, it is raised where the library binds most of its zero gaps (286 of 287)", zeroGaps(r).length, 1);
  expect("and its advice names the binding the others use",
    r.audited.find((e) => e.set === "Chip").candidates.find((c) => / gap of 0\b/.test(c.text))?.advice, "Bind the gap to the variable the library's other zero gaps use.");
  fx = plant();
  for (const p of fx.pages) for (const s of p.sets) descend(s, (n) => { if (n.itemSpacing === 0 && n.boundVariables) delete n.boundVariables.itemSpacing; });
  r = await run(fx, { tokens: Object.assign({}, fx.settings.tokens, { spacing: [4, 8] }) });
  expect("with no 0 step and zero gaps left unbound across the library, it is not", zeroGaps(r), []);
  // the count reads what the walk checks, the variants, never the set frames around them (the review's point)
  const zv = (name, bound, kids) => leaf("COMPONENT", name, { layoutMode: "VERTICAL", primaryAxisAlignItems: "MIN", itemSpacing: 0,
    boundVariables: bound ? { itemSpacing: { type: "VARIABLE_ALIAS", id: "gap0" } } : {}, children: kids || [] });
  const zs = (name, variants) => ({ id: "0:" + name, type: "COMPONENT_SET", name, description: "A probe.", layoutMode: "HORIZONTAL", primaryAxisAlignItems: "MIN",
    itemSpacing: 0, boundVariables: {}, componentPropertyDefinitions: {}, children: variants });
  const raw = zv("Raw", false, [leaf("TEXT", "A", { textStyleId: "S:1" }), leaf("TEXT", "B", { textStyleId: "S:1" })]);
  const zfacts = { pages: [{ name: "Page", id: "0:0", sets: [zs("One", [zv("A", true), zv("B", true), raw]), zs("Two", [zv("C", true)]), zs("Three", [zv("D", true)])] }] };
  r = await checkFacts(zfacts, {}, {}, [], async () => ({ name: "Spacing/0", collection: "Primitive", key: "k" }), FX.file);
  expect("the zero-gap count reads the variants (4 bound, 1 raw), not the three set frames' raw zero gaps",
    keyed(r, "One", /^tokens\|itemSpacing\|/).length, 1);
}

// ---- The live body, through a stand-in `figma` (report bc4aa1cc) -------------
// An import that never settles (figma-fact:import-variable-hangs-without-library) is held to a time: the scan
// returns, and the library it skipped is named in `settings`. The body's setTimeout is handed in firing at once,
// so the test does not wait the 4 s; a real 3 s guard fails the case where the scan never returns.
{
  const realTimeout = setTimeout;
  const live = (fx, figma) => new AsyncFunction("figma", "TARGETS", "SCALES", "TOKENS", "setTimeout", src)(
    figma, [], fx.settings.optionOrder, fx.settings.tokens, (f) => realTimeout(f, 0));
  const figmaOf = (fx, importVariableByKeyAsync) => {
    const pages = fx.pages.map((p) => ({ type: "PAGE", name: p.name, id: "p:" + p.name, children: p.sets, loadAsync: async () => {}, findAllWithCriteria: () => p.sets }));
    return { root: { name: "Library", children: pages }, fileKey: "KEY", loadAllPagesAsync: async () => {},
      getLocalTextStylesAsync: async () => [], getLocalEffectStylesAsync: async () => [],
      variables: { getLocalVariableCollectionsAsync: async () => [], getLocalVariablesAsync: async () => [], getVariableByIdAsync: async () => null,
        getVariableCollectionByIdAsync: async () => null, importVariableByKeyAsync },
      teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => [{ key: "LC", name: "Semantic", libraryName: "Foundations" }],
        getVariablesInLibraryCollectionAsync: async () => [{ key: "a", resolvedType: "COLOR" }, { key: "b", resolvedType: "COLOR" }] } };
  };
  fx = fresh();
  const v = find(fx, "Chip").children[0];
  v.fills = paint(1, 0, 0); delete v.boundVariables.fills;
  const guard = new Promise((res) => realTimeout(() => res("timed out"), 3000));
  r = await Promise.race([live(fx, figmaOf(fx, () => new Promise(() => {}))), guard]);
  expect("a library import that never settles is skipped, and the scan returns", r === "timed out" ? r : "returned", "returned");
  expect("and the skipped library is named in settings",
    ((r && r.settings) || []).filter((x) => /^library Foundations/.test(x)),
    ["library Foundations, collection Semantic: 2 of 2 colour variables had not imported when 4 s passed with none arriving (figma-fact:import-variable-hangs-without-library), so a raw colour's advice names only the colours the file already reaches"]);
  // a page surface the settings name, held by two collections: neither is taken, and the note says so
  const surfacesOf = async (ids, dark) => { const g = figmaOf(fresh(), async (k) => k), x = fresh(); x.settings.tokens = { ...x.settings.tokens, pageSurfaces: ["Bg/page"] };
    const vs = ids.map((id, i) => ({ id, name: "Bg/page", key: id, resolvedType: "COLOR", variableCollectionId: "C" + id, valuesByMode: { m: { r: i, g: i, b: i, a: 1 }, ...(dark ? { d: dark } : {}) } }));
    g.root.children = x.pages.map((p) => ({ type: "PAGE", name: p.name, id: "p:" + p.name, children: p.sets, loadAsync: async () => {}, findAllWithCriteria: () => p.sets }));
    g.variables.getLocalVariablesAsync = async () => vs; g.variables.getVariableByIdAsync = async (id) => vs.find((v) => v.id === id) || null;
    g.variables.getVariableCollectionByIdAsync = async (id) => ({ id, name: "Coll " + id, key: id, defaultModeId: "m", modes: [{ modeId: "m", name: "Light" }, ...(dark ? [{ modeId: "d", name: "Dark" }] : [])] });
    return ((await live(x, g)).settings || []).filter((s) => /^pageSurfaces: Bg|the page surface Bg/.test(s)); };
  expect("a page surface one variable holds is measured over, with nothing said", await surfacesOf(["V:1"]), []);
  expect("…one with no colour in a mode says so, the others measured", await surfacesOf(["V:1"], { type: "VARIABLE_ALIAS", id: "V:gone" }), ["contrast is not judged in every mode: the page surface Bg/page (Bg/page points to a variable this file cannot read)"]);
  expect("…one two collections hold is never the first's, and the note names both", await surfacesOf(["V:1", "V:2"]), ["pageSurfaces: Bg/page is in the collections Coll CV:1 and Coll CV:2, and the settings do not say which, so nothing is measured over it"]);
  // contrast through an alias into another collection, whose modes are its own and which a layer may pin
  { const g = (x) => ({ r: x, g: x, b: x, a: 1 }), to = (id) => ({ type: "VARIABLE_ALIAS", id });
    const STEPS = ["Z1", "Z2", "Z3", "Z4", "Z5", "Z6"];
    const colls = { P: ["Value"], S: ["Compact", "Wide"], H: ["Light", "Dark"], Q: ["Soft", "Loud"], U: ["light", "dark"], D: ["Dark", "Light"], V: ["Light", "Dark", "Contrast"], E: ["Dark", "Light"], N: ["Default", "Compact"], K: ["Default", "Compact", "Wide"], ...Object.fromEntries(STEPS.map((c) => [c, [1, 2, 3, 4].map((i) => c + i)])) }, base = { D: "Light" }; let notes = [], counted = [], texts = [];
    const modes = (c) => colls[c].map((name) => ({ modeId: c + ":" + name, name }));
    const held = { part: ["P", { "P:Value": to("ink") }], sized: ["S", { "S:Compact": to("ink"), "S:Wide": to("ink") }], ink: ["H", { "H:Light": g(0.2), "H:Dark": g(0.9) }],
      both: ["S", { "S:Compact": g(0.1), "S:Wide": to("half") }], half: ["H", { "H:Light": g(0.1), "H:Dark": g(0.9) }], lost: ["S", { "S:Compact": g(0.1), "S:Wide": to("gone") }], cased: ["U", { "U:light": g(0.1), "U:dark": g(0.9) }], paper: ["H", { "H:Light": g(0.95), "H:Dark": g(0.05) }], sheet: ["D", { "D:Light": g(0.95), "D:Dark": g(0.05) }], wide: ["V", { "V:Light": g(0.1), "V:Dark": g(0.9), "V:Contrast": g(0) }],
      far: ["P", { "P:Value": to("mid") }], mid: ["H", { "H:Light": g(0.2), "H:Dark": to("end") }], end: ["Q", { "Q:Soft": g(0.2), "Q:Loud": g(0.9) }],
      either: ["H", { "H:Light": to("end"), "H:Dark": g(0.9) }], night: ["E", { "E:Light": g(0.95), "E:Dark": g(0.05) }],
      dense: ["N", { "N:Default": g(0.1), "N:Compact": g(0.9) }], card: ["K", { "K:Default": g(0.95), "K:Compact": g(0.05), "K:Wide": g(0.95) }],
      // (numbers a mode moves: an opacity, a percent in Figma, and a text's size)
      dim: ["H", { "H:Light": 100, "H:Dark": 30 }], fades: ["P", { "P:Value": to("dim") }], gone0: ["H", { "H:Light": 100, "H:Dark": 0 }], sizes: ["S", { "S:Compact": 14, "S:Wide": 28 }], look: ["H", { "H:Light": 28, "H:Dark": 14 }], pair: ["S", { "S:Compact": g(0.537), "S:Wide": g(0.595) }], pair2: ["S", { "S:Compact": g(0.595), "S:Wide": g(0.537) }], ring: ["S", { "S:Compact": to("ring2"), "S:Wide": to("ring2") }], ring2: ["H", { "H:Light": to("ring"), "H:Dark": g(0) }], own: ["P", { "P:Value": to("own") }], bold: ["Q", { "Q:Soft": 700, "Q:Loud": 400 }], word: ["Q", { "Q:Soft": "Regular", "Q:Loud": "Bold" }], still: ["P", { "P:Value": "Bold" }],
      // (six collections of four modes, each read from the one before: 4,096 combinations; it fails in Z2's third mode)
      ...Object.fromEntries(STEPS.map((c, i) => ["step" + i, [c, Object.fromEntries([1, 2, 3, 4].map((n) => [c + ":" + c + n, i === 1 && n === 3 ? g(0.9) : i < 5 ? to("step" + (i + 1)) : g(0.1)]))]])) };
    const vs = Object.entries(held).map(([id, [c, valuesByMode]]) => ({ id, name: id, key: id, resolvedType: ["dim", "fades", "gone0", "sizes", "look", "bold", "word", "still"].includes(id) ? "FLOAT" : "COLOR", variableCollectionId: c, valuesByMode }));
    const shown = async (id, pins, ground, as = "VECTOR", copies = 1, more = {}) => { const x = fresh(); x.settings.tokens = { ...x.settings.tokens, nonTextContrast: 3 };
      const icon = (n) => leaf(as, "Glyph" + (n || ""), { fontSize: 14, width: 16, height: 16, fills: paint(0.2, 0.2, 0.2), boundVariables: { fills: [to(id)] }, explicitVariableModes: pins || {}, ...more, boundVariables: { fills: [to(id)], ...more.boundVariables } });
      const v = leaf("COMPONENT", "Size=Small", { width: 40, height: 40, layoutMode: "HORIZONTAL", fills: paint(1, 1, 1), ...(ground && { boundVariables: { fills: [to(ground)] } }), children: [...[...Array(copies).keys()].map(icon), leaf("TEXT", "Label", { fills: paint(0, 0, 0), fontSize: 14 })] });
      x.pages = [{ name: "❖ Mark", sets: [leaf("COMPONENT_SET", "Mark", { description: "A probe.", componentPropertyDefinitions: { Size: { type: "VARIANT", variantOptions: ["Small"] } }, children: [v] })] }];
      const f = figmaOf(x, async (k) => k); f.variables.getVariableByIdAsync = async (i) => vs.find((y) => y.id === i) || null;
      f.variables.getVariableCollectionByIdAsync = async (i) => i === "Brand" ? { id: i, name: i, isExtension: true, rootVariableCollectionId: "H", modes: modes("H") } : ({ id: i, name: i, key: i, defaultModeId: base[i] ? i + ":" + base[i] : modes(i)[0].modeId, modes: modes(i) });
      const out = await live(x, f); notes = out.settings || []; counted = [out.measures.contrastTotal, out.measures.contrastPass];
      texts = keyed(out, "Mark", /^accessibility\|contrast\|.*Glyph/); return keyed(out, "Mark", as === "TEXT" ? /^accessibility\|contrast\|.*Glyph/ : /^accessibility\|non-text\|/).map((y) => (/ surface(?: in (.+?))?, below/.exec(y) || [])[1] || "as pinned"); };
    expect("a colour of a one-mode collection is measured in the modes of the one it points into", await shown("part"), ["Dark"]);
    expect("…a layer that pins that one is measured in that mode alone: passing", await shown("part", { H: "H:Light" }), []);
    expect("…and failing", await shown("part", { H: "H:Dark" }), ["as pinned"]);
    expect("…a layer that pins only its own collection is still measured in the other's modes", await shown("sized", { S: "S:Wide" }), ["Dark"]);
    expect("…and both pinned, in neither's", [await shown("sized", { S: "S:Wide", H: "H:Light" }), await shown("sized", { S: "S:Wide", H: "H:Dark" })], [[], ["as pinned"]]);
    expect("…a collection met only in another's second mode is walked where a layer pins that mode", [await shown("far", { H: "H:Dark" }), await shown("far", { H: "H:Dark", Q: "Q:Soft" })], [["Loud"], []]);
    expect("…and unpinned, in every combination of the two", await shown("far"), ["Dark and Loud"]);
    expect("a colour that moves only in one collection's second mode is measured there in every mode of the other", await shown("both"), ["Wide and Dark"]);
    expect("a mode whose colour cannot be read is said, and never judged by another's", [await shown("lost"), notes.some((x) => /^contrast is not judged in every mode: Mark \/ Glyph \(lost points to a variable this file cannot read\)/.test(x))], [[], true]);
    // (over a surface of its own theme, whose modes are spelt otherwise: the two move together)
    expect("two collections of one theme move together, whatever case their modes are in", await shown("cased", null, "paper"), []);
    // (a set of modes that is not the same is another axis, however many names the two have in common)
    expect("two collections with some modes in common and not all are set each on its own, and a mixed miss is raised", await shown("wide", null, "sheet"), ["D: Dark and V: Light, D: Dark and Contrast, D: Light and V: Dark"]);
    expect("…unrelated ones too, a mode's name both have saying whose it is", await shown("dense", null, "card"), ["K: Default and N: Compact, K: Compact and N: Default, Wide and N: Compact"]);
    // (a mode of an extended collection has that one's own values, which the walk does not read: said, never the root's default)
    expect("a layer in a mode of an extended collection is not judged by its root's values, and is said", [await shown("part", { Brand: "H:Dark" }), notes.some((x) => /part is in a mode of Brand, an extended collection/.test(x)), await shown("dense", { Brand: "H:Dark" }), notes.some((x) => /extended/.test(x))], [[], true, ["Compact"], false]);
    expect("…nor a text by its size, or a layer by its opacity, there", [await shown("x", { Brand: "H:Dark" }, null, "TEXT", 1, { fontSize: 28, fontWeight: 400, fills: paint(0.5, 0.5, 0.5), boundVariables: { fills: undefined, fontSize: [to("look")] } }), notes.some((x) => /look is in a mode of Brand/.test(x)), await shown("end", { Q: "Q:Soft", Brand: "H:Dark" }, null, "TEXT", 1, { opacity: 1, boundVariables: { opacity: to("dim") } }), notes.some((x) => /dim is in a mode of Brand/.test(x))], [[], true, [], true]);
    // text on the component's own surface takes the same walk
    expect("text on its own component's surface is measured in every mode of the collections it is read through", [await shown("part", null, null, "TEXT"), counted], [["Dark"], [2, 1]]);
    expect("…and in every combination of them, its surface's too", [await shown("both", null, null, "TEXT"), await shown("dense", null, "card", "TEXT")], [["Wide and Dark"], ["K: Default and N: Compact, K: Compact and N: Default, Wide and N: Compact"]]);
    expect("…and one that passes in them all is not raised", [await shown("ink", { H: "H:Light" }, null, "TEXT"), counted], [[], [2, 2]]);
    // a layer's opacity and a text's size, where a mode moves them: the fault is in that mode alone
    const dims = (id) => ({ opacity: 1, boundVariables: { opacity: to(id) } }), sized = (fontSize, bound, fontWeight = 400) => ({ fontSize, fontWeight, fills: paint(0.5, 0.5, 0.5), boundVariables: { fills: undefined, ...bound } });
    expect("an opacity a mode moves is measured in that mode, straight or through another collection, for text and icon", [await shown("end", { Q: "Q:Soft" }, null, "TEXT", 1, dims("dim")), await shown("end", { Q: "Q:Soft" }, null, "VECTOR", 1, dims("fades")), await shown("end", { Q: "Q:Soft", H: "H:Light" }, null, "TEXT", 1, dims("dim"))], [["Dark"], ["Dark"], []]);
    expect("…and where it is 0 there the layer is not shown, so not judged", await shown("end", { Q: "Q:Soft" }, null, "TEXT", 1, dims("gone0")), []);
    expect("…nor where a pin holds the layer to that mode", await shown("end", { Q: "Q:Soft", H: "H:Dark" }, null, "TEXT", 1, { ...dims("gone0"), opacity: 0 }), []);
    expect("a text that is large in one mode alone is held to the small text's minimum in the other", [await shown("x", null, null, "TEXT", 1, sized(28, { fontSize: [to("sizes")] })), await shown("x", { S: "S:Wide" }, null, "TEXT", 1, sized(28, { fontSize: [to("sizes")] })), await shown("x", null, null, "TEXT", 1, sized(20, { fontWeight: [to("bold")] }, 700))], [["Compact"], [], ["Loud"]]);
    // (each part of a text in parts by the size it is bound to itself, the text having none of its own)
    { const grey = paint(0.5, 0.5, 0.5), part = (bound, size = 28) => ({ characters: "Big", fontSize: size, fontWeight: 400, fontName: { family: "Inter", style: "Regular" }, fills: grey, boundVariables: bound });
      const mixed = (bound, size) => ({ fontSize: Symbol("mixed"), fontName: Symbol("mixed"), fontWeight: 400, fills: grey, boundVariables: { fills: undefined }, getStyledTextSegments: () => [part(bound, size), part({})] });
      expect("a part of a text whose size a mode moves is held to the small text's minimum there; one bound to none, as drawn; a weight that is a word is known where it is the part's own", [await shown("x", null, null, "TEXT", 1, mixed({ fontSize: to("sizes") })), await shown("x", null, null, "TEXT", 1, mixed({})), await shown("x", null, null, "TEXT", 1, mixed({ fontWeight: to("word") }, 20)), notes.filter((x) => /is no number/.test(x)).length], [["Compact"], [], ["Soft"], 1]); }
    expect("…and an opacity whose variable cannot be read is judged as drawn, and said", [await shown("end", { Q: "Q:Soft" }, null, "TEXT", 1, dims("ink")), notes.some((x) => /Mark \/ Glyph \(its opacity is bound to a variable this run cannot read, so/.test(x))], [[], true]);
    expect("…a weight that is a word is said where a mode moves it, and nothing where none does", [await shown("x", null, null, "TEXT", 1, { ...sized(20, { fontWeight: [to("word")] }), fontName: { family: "Inter", style: "Regular" } }), notes.some((x) => /a font weight of Bold is no number/.test(x)), await shown("x", null, null, "TEXT", 1, sized(20, { fontWeight: [to("still")] }, 700)), notes.some((x) => /no number|cannot read, so/.test(x))], [["Soft"], true, [], false]);
    // (Compact: 14px, asked 4.5; Wide: 28px, asked 3. The one said is the one furthest under what is asked of it there, not the lowest ratio)
    const furthest = async (id) => { await shown(id, null, null, "TEXT", 1, { fontSize: 28, fontWeight: 400, boundVariables: { fontSize: [to("sizes")] } }); return texts.map((x) => (/ ([\d.]+:1) contrast.* the ([\d.]+:1)/.exec(x) || [x]).slice(1)); };
    expect("a text whose size and colour both move is said at the mode it misses by most, with that mode's minimum", [await furthest("pair"), await furthest("pair2")], [[["3.5:1", "4.5:1"]], [["2.8:1", "4.5:1"]]]);
    expect("a colour that aliases itself is said, straight or through another, and the mode that leads out of the circle still judged", [await shown("own"), notes.some((x) => /own aliases itself/.test(x)), await shown("ring", null, "paper"), notes.some((x) => /ring aliases itself/.test(x))], [[], true, ["Dark"], true]);
    // the page nobody switched: one axis, its collections resting in two of its modes
    expect("a page nobody switched is measured, each collection in its own default", [await shown("cased", null, "night"), await shown("cased", null, "night", "TEXT")], [["E: Dark with U: light"], ["E: Dark with U: light"]]);
    expect("every mode a colour fails in is named, not the worst alone", [await shown("either"), await shown("either", null, null, "TEXT")], [["Loud, Dark"], ["Loud, Dark"]]);
    expect("past a bound each collection is moved alone, a miss it makes still raised, and the run says so", [await shown("step0"), notes.some((x) => /^contrast is not judged in every mode: Mark \/ Glyph \(its colours have 4096 combinations of modes, over the 1024 judged/.test(x))], [["Z23"], true]);
    await shown("lost", null, null, "VECTOR", 5);
    expect("a colour not known names the first layers it is met in and how many more", notes.filter((x) => /lost points/.test(x)).map((x) => (/mode: (.*?) \(/.exec(x) || [])[1]), ["Mark / Glyph, Mark / Glyph1, Mark / Glyph2 and 2 more"]);
    expect("a variable the run cannot read is judged as drawn, and said", [await shown("nowhere"), notes.some((x) => /Mark \/ Glyph \(it is bound to a variable this run cannot read, so it is judged only as Figma drew it\)/.test(x))], [[], true]);
    expect("…and never against another colour in a mode it was not drawn in", [await shown("part", null, "nowhere"), await shown("part", null, "nowhere", "TEXT"), await shown("part", null, "gone")], [[], [], []]); }
  // which collections move together is the token build's rule, by a copy Figma can hold
  { const copy = new Function(/const modeSlug=[\s\S]*?const axisKey=.*\n/.exec(src)[0] + "return axisKey;")();
    const sets = [["Light", "Dark"], ["dark", "LIGHT"], ["Light", "Dark", "Contrast"], ["Default", "Compact"], ["darkMode", "light mode"], ["Dark-mode", "Light_Mode"], ["5. Responsive: Mobile", "Desktop"], ["-1", "1"], ["- 2", "2"], ["\u26D4\uFE0F Old", "Ne\u200Dw"], ["Cafe\u0301", "\u0422\u0451\u043C\u043D\u0430\u044F"], ["HTMLView", "iOSApp"], ["\uFF21", "\u{10400}"], [" Dark ", "Light"]];
    expect("the scanner's axisKey answers as tools/tokens/modes.cjs's", sets.map(copy), sets.map((x) => axisKey(x))); }
  // a large enabled library whose imports keep arriving, one every 10 ms, past the hold (here 50 ms) in all: slow, not hung
  const slow = (fx, figma) => new AsyncFunction("figma", "TARGETS", "SCALES", "TOKENS", "setTimeout", src)(
    figma, [], fx.settings.optionOrder, fx.settings.tokens, (f) => realTimeout(f, 50));
  const f2 = figmaOf(fx, (() => { let n = 0; return (key) => new Promise((res) => realTimeout(() => res({ id: "V:" + key, name: key, variableCollectionId: "C", valuesByMode: {} }), 10 * ++n)); })());
  f2.teamLibrary.getVariablesInLibraryCollectionAsync = async () => [...Array(12).keys()].map((i) => ({ key: "k" + i, resolvedType: "COLOR" }));
  r = await Promise.race([slow(fx, f2), new Promise((res) => realTimeout(() => res("timed out"), 3000))]);
  expect("a library whose imports keep arriving is slow, not hung: none is skipped", ((r && r.settings) || []).filter((x) => /^library /.test(x)), []);
}

// One key is one row (reports 17562997, a1baaaad): four variants with one unbound stroke shared the key of the
// variant frame, and the record kept the last. Every candidate also says which layer it is about, and its node.
{
  const f = fresh(), chipSet = find(f, "Chip"), vs = chipSet.children.slice(0, 2);
  vs.forEach((v, i) => { v.id = "77:" + i; v.strokes = paint(0, 0, 0); v.boundVariables = {};
    for (const k of ["strokeTopWeight", "strokeBottomWeight", "strokeLeftWeight", "strokeRightWeight"]) v[k] = 1; });
  const deep = leaf("FRAME", "Days", { id: "77:9", layoutMode: "HORIZONTAL", itemSpacing: 7, children: [leaf("TEXT", "A", { characters: "a" }), leaf("TEXT", "B", { characters: "b" })] });
  vs[1].children.push(leaf("FRAME", "Header", { id: "77:8", layoutMode: "VERTICAL", children: [deep] }));
  const out = (await run(f)).audited.find((e) => e.set === "Chip").candidates;
  const stroke = out.filter((c) => c.key === "tokens|strokeWeight|/");
  expect("variants sharing a key are one candidate", stroke.length, 1);
  expect("which names every variant", vs.map((v) => stroke[0].text.includes(v.name)), [true, true]);
  expect("and carries the first one's layer and node", [stroke[0].layer, stroke[0].node], [vs[0].name, "77:0"]);
  const gap = out.find((c) => c.key === "tokens|itemSpacing|/Header/Days");
  expect("a layer's candidate carries its path and its own node", gap && [gap.layer, gap.node], ["Header \u203a Days", "77:9"]);
  const all = (await run(fresh())).audited;
  expect("no set returns two candidates under one key", all.filter((e) => new Set(e.candidates.map((c) => c.key)).size !== e.candidates.length).map((e) => e.set), []);
}

// What the merge must not lose (the review of 2.71.0): the worst severity, the node a finding was really on, a layer's
// other variants, two layers of one name on two paths, and a layer whose own name holds a "/" or a "|".
{
  const f = fresh(), set = find(f, "Chip"), vs = set.children.slice(0, 2), other = vs[1].name;
  const days = (id, gap) => leaf("FRAME", "Days", { id, layoutMode: "HORIZONTAL", itemSpacing: gap, children: [leaf("TEXT", "A", { characters: "a" }), leaf("TEXT", "B", { characters: "b" })] });
  const box = (name, id, kids) => leaf("FRAME", name, { id, layoutMode: "VERTICAL", children: kids });
  vs[0].children.push(box("A", "80:1", [days("80:2", 7)]), box("B", "80:3", [days("80:4", 7)]), box("Odd|a/b", "80:5", [days("80:6", 7)]),
    leaf("FRAME", "Bar", { id: "80:7", layoutMode: "HORIZONTAL", minWidth: 40, boundVariables: { minWidth: { id: "V:any" } }, children: [] }));
  vs[1].children.push(box("A", "81:1", [days("81:2", 7)]), leaf("FRAME", "Bar", { id: "81:7", layoutMode: "HORIZONTAL", minWidth: 40, children: [] }));
  const out = (await run(f)).audited.find((e) => e.set === "Chip").candidates, by = (k) => out.find((c) => c.key === k) || {};
  expect("a nested layer's finding names the other variant it is in", by("tokens|itemSpacing|/A/Days").text.includes(other), true);
  expect("two layers of one name on two paths are two candidates", [by("tokens|itemSpacing|/A/Days").node, by("tokens|itemSpacing|/B/Days").node], ["80:2", "80:4"]);
  expect("a layer named with a / or a | keeps its layer and node", [by("tokens|itemSpacing|/Odd|a/b/Days").layer, by("tokens|itemSpacing|/Odd|a/b/Days").node], ["Odd|a/b \u203a Days", "80:6"]);
  expect("a finding gathered over the variants sits on the first node that has it", [by("tokens|minWidth|/Bar").layer, by("tokens|minWidth|/Bar").node], ["Bar", "81:7"]);
}
{
  // a raw gap over one child is hygiene, over two an error: one key, two severities
  const f = fresh(), set = find(f, "Chip"), row = (id, n) => leaf("FRAME", "Row", { id, layoutMode: "HORIZONTAL", itemSpacing: 7, children: Array.from({ length: n }, (_, i) => leaf("TEXT", "T" + i, { characters: "t" })) });
  set.children[0].children.push(row("82:1", 1)); set.children[1].children.push(row("82:2", 2));
  const c = (await run(f)).audited.find((e) => e.set === "Chip").candidates.find((x) => x.key === "tokens|itemSpacing|/Row");
  expect("the worst severity leads, with its own advice and node", [c.sev, /spaces nothing yet/.test(c.advice), c.node], ["error", false, "82:2"]);
}
{
  const f = fresh(), set = find(f, "Chip"), first = set.children[0];
  set.children = Array.from({ length: 40 }, (_, i) => Object.assign({}, first, { id: "90:" + i, name: "Feedback=N" + i, strokes: paint(0, 0, 0), boundVariables: {}, strokeTopWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, strokeRightWeight: 1 }));
  const c = (await run(f)).audited.find((e) => e.set === "Chip").candidates.find((x) => x.key === "tokens|strokeWeight|/");
  expect("forty variants read as the first and a count", [c.text.includes("the other 39 variants"), c.text.length < 400], [true, true]);
}

console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
