// Runs the prose-spacing rule in node with no Figma: the script body returns planStack when `figma` is not in scope.
//   node skills/figma-prose-spacing/tests/test-prose-spacing.mjs
// Two settings shapes, from the two projects that first used the After model (2026-12): sets named by role with a grouped
// map, and sets named by element with a map by heading level.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "scripts", "prose-spacing.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const { planStack } = await new AsyncFunction(src)();

let failed = 0, passed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}

// Role sets, grouped: headings → Heading, text → Text, blocks → "Quote or figure"
const ROLE = { axis: "After", first: "None", after: { display: "Heading", heading: "Heading", lead: "Text", body: "Text", list: "Text", byline: "Text", quote: "Quote or figure", figure: "Quote or figure", embed: "Quote or figure" } };
const ALL4 = ["None", "Heading", "Text", "Quote or figure"];
const r = (set, current, options = ALL4) => ({ name: set, visible: true, set, options, current });

// Element sets, by level: under a heading the gap depends on its level
const EL = { axis: "After", first: "None", after: { h2: "h2", h3: "h3", h4: "h4", p: "Text", ul: "Text", code: "Text" } };
const H23 = ["None", "h2", "h3", "h4", "Text"], H4 = ["None", "h3", "h4", "Text"];
const e = (set, current, options) => ({ name: set, visible: true, set, options: options || (set === "h4" ? H4 : H23), current });

const to = (p) => p.changes.map((c) => `${c.set}:${c.to}`);

// C1: role sets — first child None, text under a heading Heading, a quote under text Text, text under a quote Quote or figure
let p = planStack("Article", [r("display", "Text", ["None", "Text", "Quote or figure"]), r("body", "None"), r("heading", "None"), r("body", "Text"), r("quote", "None"), r("body", "Text")], ROLE);
expect("C1 role sets", to(p), ["display:None", "body:Heading", "heading:Text", "body:Heading", "quote:Text", "body:Quote or figure"]);
expect("C1 no problems", p.problems, []);

// C2: an option the set lacks is the order being wrong, and the instance is left alone
p = planStack("Article", [r("body", "None"), r("lead", "None", ["None", "Heading"])], ROLE);
expect("C2 lead under body", p.problems, ["Article: lead under body needs After=Text, which lead lacks: the order is wrong"]);
expect("C2 nothing changed", to(p), []);

// C3: element sets — level-dependent options, an empty section kept (h3 under h3), a skipped level refused (h4 under h2)
p = planStack("Body", [e("h2", "Text"), e("p", "None"), e("h3", "Text"), e("h3", "Text"), e("ul", "None"), e("h2", "None"), e("h4", "None")], EL);
expect("C3 element sets", to(p), ["h2:None", "p:h2", "h3:h3", "ul:h3", "h2:Text"]);
expect("C3 skipped level", p.problems, ["Body: h4 \"h4\" follows h2, skipping a heading level: the outline goes one level down at a time", "Body: h4 under h2 needs After=h2, which h4 lacks: the order is wrong"]);

// C4: a value already right is not changed; a hidden child is not there; a non-prose child stops the next one
p = planStack("S", [e("h2", "None"), { name: "Divider", visible: false, set: null }, e("p", "h2"), { name: "Image", visible: true, set: null }, e("p", "None"), e("p", "None")], EL);
expect("C4 changes", to(p), ["p:Text"]);
expect("C4 problems", p.problems, ['S: "Image" is not a prose instance', 'S: p "p" left as it is, the layer above is not prose']);

// C5: the axis name comes from the settings
p = planStack("S", [{ name: "x", visible: true, set: "x", options: ["Top", "Under x"], current: "Under x" }, { name: "x", visible: true, set: "x", options: ["Top", "Under x"], current: "Top" }], { axis: "Space above", first: "Top", after: { x: "Under x" } });
expect("C5 own axis", p.changes.map((c) => c.to), ["Top", "Under x"]);

// C6: heading order (the user, 2026-12-11): a heading two levels below the last skips one, said even where the set offers
// the spacing; back up any number of levels is fine; a set's level from the setting's `levels` where its name is no h1-h6
p = planStack("Body", [e("h2", "None"), e("h3", "h2"), e("h4", "h3"), e("h2", "h4", H23)], EL);
expect("C6 in order, then back up two", p.problems, []);
p = planStack("Body", [e("h2", "None"), { name: "Deep", visible: true, set: "h4", options: ["None", "h2", "h3", "h4", "Text"], current: "h2" }], EL);
expect("C6 a skip is said even where the spacing exists", p.problems, ['Body: h4 "Deep" follows h2, skipping a heading level: the outline goes one level down at a time']);
p = planStack("Body", [{ name: "T", visible: true, set: "Title", options: ["None"], current: "None" }, { name: "S", visible: true, set: "Subhead", options: ["Title"], current: "Title" }],
  { axis: "After", first: "None", after: { Title: "Title", Subhead: "Subhead" }, levels: { Title: 1, Subhead: 3 } });
expect("C6 levels from the setting", p.problems, ['Body: Subhead "S" follows Title, skipping a heading level: the outline goes one level down at a time']);

p = planStack("Body", [e("h2", "None"), { name: "Img", visible: true, set: null }, { name: "Hid", visible: false, set: "h3" }, e("h4", "None")], EL);
expect("C6 a skip is held across a non-prose and a hidden child", p.problems.filter((x) => /skipping/.test(x)).length, 1);
p = planStack("Body", [e("h2", "None"), e("h4", "h2", ["None", "h2"])], { ...EL, levels: { h4: 3 } });
expect("C6 levels outrank an h-name", p.problems, []);
// C7: a prose set with no space-above axis: left as it is, still prose to the block below and to the outline
p = planStack("Body", [e("h2", "None"), { name: "Quote", visible: true, set: "quote", noAxis: true, options: [], current: null }, e("p", "None")], { ...EL, after: { ...EL.after, quote: "Text" } });
expect("C7 no axis: nothing set for it, the block below planned from it", to(p), ["p:Text"]);
expect("C7 …and no false 'not prose'", p.problems, []);

console.log(failed ? `${failed} FAILED, ${passed} passed` : `${passed} of ${passed} passed`);
process.exit(failed ? 1 : 0);
