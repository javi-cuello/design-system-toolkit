// Runs the foundations checks in node against fixture facts, with no Figma.
// The scanner body returns checkFacts when `figma` is not in scope.
//   node skills/figma-foundations-audit/tests/test-foundations.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "scripts", "foundations.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const checkFacts = await new AsyncFunction(src)();

let failed = 0, passed = 0;
const texts = (r) => r.audited.flatMap((e) => e.candidates.map((c) => c.rule + ": " + c.text));
// Every candidate, both halves. `text` is the state, `advice` the instruction;
// they are separate fields and a check that fills only one is a defect the
// board renders as its own fallback sentence.
const cands = (r) => r.audited.flatMap((e) => e.candidates);
const advice = (r, part) => cands(r).filter((c) => (c.advice || "").includes(part)).map((c) => c.advice);
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}

const T = {
  sectionHeader: "^❖ [A-Z][A-Z &]*$", pageMarker: "^\\S+\\s+", pinnedLast: ["❖ DEPRECATED"],
  excludeSections: ["❖ DEPRECATED"], groupSeparator: " / ", familySeparator: " - ", internalPrefix: "_", dividerPage: "^\\s*-+\\s*$", statusMarker: "🚧"
};
const pages = (...names) => names.map((name) => ({ name }));
const comp = (name, page, parents = [], inScope = true) => ({ name, id: "0:" + name.length, page, parents, inScope });

// Page order
let r = checkFacts({ pages: pages("Cover", "❖ ACTIONS", "❖ Button", "🟠 Icon button", "---", "❖ INPUTS", "❖ Text input", "❖ Combobox", "---", "❖ DEPRECATED", "❖ Zeta", "❖ Alpha"), components: [] }, T);
expect("a swapped pair is one finding, whatever the markers; the pinned, excluded section is not ordered",
  texts(r), ["page-order: In INPUTS, Combobox comes after Text input, out of alphabetical order, so a reader hunts for it"]);

// A page several places out of position names where it belongs, not the
// neighbour it is behind — the real case: moving it above the neighbour left
// it still out of order, and the next run raised the same page again.
r = checkFacts({ pages: pages("❖ NAVIGATION", "❖ Pagination", "❖ Sidebar (Primary)", "❖ Sidebar (Secondary)", "❖ Side navigation", "❖ Stepper"), components: [] }, T);
expect("a page names the first page it sorts before, not the one it trails",
  texts(r), ["page-order: In NAVIGATION, Side navigation comes after Sidebar (Primary), out of alphabetical order, so a reader hunts for it"]);
expect("and the advice names the same destination",
  r.audited[0].candidates[0].advice.startsWith("In Figma: drag the Side navigation page above Sidebar (Primary) inside NAVIGATION."), true);
// Following the old advice literally — one place up — left it still out of
// order, which is how this was found.
r = checkFacts({ pages: pages("❖ NAVIGATION", "❖ Pagination", "❖ Sidebar (Primary)", "❖ Side navigation", "❖ Sidebar (Secondary)", "❖ Stepper"), components: [] }, T);
expect("moving it one place still raises, naming the position it has not reached",
  texts(r), ["page-order: In NAVIGATION, Side navigation comes after Sidebar (Primary), out of alphabetical order, so a reader hunts for it"]);
r = checkFacts({ pages: pages("❖ NAVIGATION", "❖ Pagination", "❖ Side navigation", "❖ Sidebar (Primary)", "❖ Sidebar (Secondary)", "❖ Stepper"), components: [] }, T);
expect("and the destination this check names is one that silences it", texts(r), []);

// The category loop had the same defect as the page loop and kept it 25 lines
// above the fix, because no project's section list is out of order.
r = checkFacts({ pages: pages("❖ DATA", "❖ a", "❖ FEEDBACK", "❖ b", "❖ INPUTS", "❖ c", "❖ ACTIONS", "❖ d"), components: [] }, T);
expect("a category names the first category it sorts before, not the one it trails",
  texts(r), ["page-order: Category ACTIONS comes after DATA, out of alphabetical order, so readers and everything presenting the file in page order look for it in the wrong place"]);
expect("and its advice names the same destination",
  advice(r, "section above").map((a) => a.match(/above ([A-Z]+) in the page list/)[1]), ["DATA"]);
r = checkFacts({ pages: pages("❖ ACTIONS", "❖ d", "❖ DATA", "❖ a", "❖ FEEDBACK", "❖ b", "❖ INPUTS", "❖ c"), components: [] }, T);
expect("and moving it there silences the check", texts(r), []);

// A part may extend its parent's name with the GROUP separator, not only the
// family one. Accepting just one told a component that starts with its
// parent's full name that it does not carry it.
r = checkFacts({ pages: [], components: [
  comp("_File explorer - Section / L1", "P"),
  comp("_File explorer - Section / L2", "P", ["_File explorer - Section / L1"]),
  comp("_File explorer - Section - Item / L1", "P", ["_File explorer - Section / L1"])
] }, T);
expect("a slash-group member that extends its parent's name carries it",
  texts(r).filter((t) => t.includes("does not carry its name")), []);

r = checkFacts({ pages: pages("❖ INPUTS", "❖ Combobox", "❖ ACTIONS", "❖ Button", "❖ DEPRECATED", "❖ OVERLAYS", "❖ Dialog"), components: [] }, T);
expect("each page-order finding is credited to its own section", r.audited.map((e) => e.page), ["❖ ACTIONS", "❖ OVERLAYS"]);
expect("categories run alphabetically, and nothing follows the pinned-last one",
  texts(r), ["page-order: Category ACTIONS comes after INPUTS, out of alphabetical order, so readers and everything presenting the file in page order look for it in the wrong place",
             "page-order: Category OVERLAYS comes after DEPRECATED, which the project pins last, so it reads as pinned too"]);

// Two pinned categories run in the recorded order, after everything else.
{
  const T2 = Object.assign({}, T, { pinnedLast: ["❖ AUXILIARY", "❖ DEPRECATED"], excludeSections: [] });
  r = checkFacts({ pages: pages("❖ ACTIONS", "❖ Button", "❖ DEPRECATED", "❖ Old", "❖ AUXILIARY", "❖ Helper"), components: [] }, T2);
  expect("pinned categories out of their recorded order are raised, keyed by the category",
    cands(r).filter((c) => c.key && c.key.startsWith("page-order|pinned|")).map((c) => c.key), ["page-order|pinned|❖ AUXILIARY"]);
  r = checkFacts({ pages: pages("❖ ACTIONS", "❖ Button", "❖ AUXILIARY", "❖ Helper", "❖ DEPRECATED", "❖ Old"), components: [] }, T2);
  expect("and in the recorded order they are silent", texts(r), []);
}

r = checkFacts({ pages: pages("❖ INPUTS", "❖ Text input", "❖ Combobox"), components: [] }, { });
expect("no header pattern recorded: page order is skipped, not guessed", texts(r), []);

// Case and separators
r = checkFacts({ pages: [], components: [comp("Switch", "a"), comp("switch", "b"), comp("Switch 2", "c")] }, T);
expect("names differing only in case", texts(r), ["naming: two components differ only in case: Switch · switch"]);

r = checkFacts({ pages: [], components: [{ ...comp("_Row item", "a"), id: "1:1" }, { ...comp("_Row item", "a"), id: "2:2" }, comp("_Row item 2", "a")] }, T);
expect("two components of one name", texts(r), ["naming: two components share one name: _Row item (1:1, 2:2)"]);

r = checkFacts({ pages: [], components: [comp("Column/Default", "t"), comp("Cell / Default", "t"), comp("Menu item / Expanded", "m")] }, T);
expect("a bare slash beside the recorded separator", texts(r), ["naming: Grouped with a bare \"/\" where this project writes \" / \", so Figma files the component in a folder nobody intended"]);

r = checkFacts({ pages: [], components: [comp("Column/Default", "t")] }, { familySeparator: " - " });
expect("no group separator recorded: the separator check is skipped", texts(r), []);

// Parent prefix
r = checkFacts({ pages: [], components: [
  comp("Empty state", "Empty state"), comp("_Thumbnail", "Empty state", ["Empty state"]),
  comp("Tabs", "Tabs"), comp("Tabs - Item", "Tabs", ["Tabs"]),
  comp("_Checkbox control", "Aux", ["Checkbox", "Checkbox group - Item"]),
  comp("Date picker", "Date picker"), comp("Calendar", "Calendar", ["Date picker"]),
  comp("Column/Default", "Table", ["Table"]), comp("Column/Action", "Table", ["Table"]),
  comp("_Header", "Table", ["Column/Default", "Column/Action"]),
  comp("_Breadcrumb - Item", "Breadcrumb", ["Breadcrumb"]), comp("_Breadcrumb - Item - Button", "Breadcrumb", ["_Breadcrumb - Item"])
] }, T);
expect("a part used by one parent and lacking its name; members of one grouped set count once; multi-parent parts and public components are exempt",
  texts(r).filter((t) => t.includes("does not carry its name")),
  ["naming: Used only inside Empty state but does not carry its name, so it sorts away from Empty state and reads as a component anyone may place",
   "naming: Used only inside Column but does not carry its name, so it sorts away from Column and reads as a component anyone may place"]);
// figma-standard rule 13: a leading status marker is a status, not part of the name. Left
// on, it hid the privacy mark, and every 🚧 part read as not carrying its parent.
const r24 = checkFacts({ pages: [], components: [
  comp("🚧 Card", "Card"), comp("🚧 _Card - Header", "Card", ["🚧 Card"]),
  comp("🚧 Slider", "Slider"), comp("🚧 _Thumb", "Slider", ["🚧 Slider"])
] }, T);
expect("a 🚧 part that carries its parent's name once the marker is set aside is not flagged, and one that does not still is",
  texts(r24).filter((t) => t.includes("does not carry its name")),
  ["naming: Used only inside 🚧 Slider but does not carry its name, so it sorts away from 🚧 Slider and reads as a component anyone may place"]);
// figma-standard rule 9 since 2026-10-07: a family and its part are joined by a space, and
// a family with its own category drops the family word from its members.
const T23 = Object.assign({}, T, { familySeparator: " " });
const r23 = checkFacts({ pages: pages("❖ INPUTS", "❖ Card", "❖ TABLES", "❖ Table", "❖ Toolbar"), components: [
  comp("Card", "❖ Card"), comp("_Card header", "❖ Card", ["Card"]), comp("_Badge", "❖ Card", ["Card"]),
  comp("Table", "❖ Table"), comp("Cell / Fill", "❖ Table", ["Column"]), comp("_Grip", "❖ Table", ["Table"]),
  comp("List", "❖ Card"), comp("List group", "❖ Card", ["List"]), comp("_List item", "❖ Card", ["List group"])
] }, T23);
expect("space-joined parts carry their family, which may be a leading run of the parent (List item inside List group); a TABLES member may drop the family word; a part elsewhere without it is still flagged",
  texts(r23).filter((t) => t.includes("does not carry its name")),
  ["naming: Used only inside Card but does not carry its name, so it sorts away from Card and reads as a component anyone may place"]);
// A category the data cannot pair by plural is named in familyCategories.
{
  const facts = { pages: pages("❖ INPUTS", "❖ GRIDS", "❖ Table", "❖ Toolbar"), components: [
    comp("Table", "❖ Table"), comp("Cell / Fill", "❖ Table", ["Column"]), comp("_Grip", "❖ Table", ["Table"])] };
  const flagged = (t) => texts(checkFacts(facts, t)).filter((x) => x.includes("does not carry its name")).length;
  expect("a category the data cannot pair is exempt only when familyCategories names it", [flagged(T23), flagged(Object.assign({}, T23, { familyCategories: ["GRIDS"] }))], [1, 0]);
}
// figma-standard rule 14: deprecation marked with the page marker, the name prefix and the category.
const T26 = Object.assign({}, T, { deprecatedPagePrefix: "🚫", deprecatedNamePrefix: "[🚫 DEPRECATED] - ", deprecatedCategory: "DEPRECATED" });
const r26 = checkFacts({ pages: pages("❖ INPUTS", "❖ Text input", "❖ DEPRECATED", "🚫 Side nav", "❖ Old tag"), components: [
  comp("Text input", "❖ Text input"),
  comp("[🚫 DEPRECATED] - Side nav", "🚫 Side nav"), comp("Side nav item", "🚫 Side nav"),
  comp("_[DEPRECATED] Feedback tag", "❖ Old tag")
] }, T26);
expect("figma-standard rule 14: a part on a deprecated page without the prefix, a name marked deprecated another way, and a deprecated-category page without the marker",
  texts(r26).filter((t) => t.startsWith("deprecation")),
  ['deprecation: Page "❖ Old tag" sits in the DEPRECATED category without the 🚫 marker, so it reads as current',
   "deprecation: Sits on a deprecated page without the deprecation prefix, so people placing it are not told it is leaving",
   "deprecation: Marked deprecated without the house prefix, so a search or filter for deprecated components misses it"]);
// The proposed name is the INSTRUCTION, not the state. It sat inside `text`,
// so the board's question column asked "…figma-standard rule 9 would call it X" and its
// recommendation column said "Decide how to handle it."
expect("and the name it proposes is in the advice, not in the state",
  advice(r, "or say why it stands on its own").map((a) => a.match(/rename it to "([^"]+)"/)[1]),
  ["_Empty state - Thumbnail", "_Column - Header"]);

// A part and its parent usually share a family, and pasting the two names
// together proposed `Table - Column - Table - Header / Fill`. The finding was
// right; the rename was unusable, which is worse than none — it reads as the
// answer. Found live on one registered project's web library.
r = checkFacts({ pages: [], components: [
  comp("Table - Column", "Table"),
  comp("Table - Header / Fill", "Table", ["Table - Column"]),
  comp("Sidebar (Secondary) - Section", "Nav"),
  comp("Sidebar (Secondary) - Item", "Nav", ["Sidebar (Secondary) - Section"]),
  comp("Dialog", "Overlay"), comp("Footer", "Overlay", ["Dialog"])
] }, T);
expect("the proposed name drops the family the part already shares with its parent",
  advice(r, "or say why it stands on its own").map((a) => a.match(/rename it to "([^"]+)"/)[1]),
  ["Table - Column - Header / Fill", "Sidebar (Secondary) - Section - Item", "Dialog - Footer"]);
// Under the house's space join, the proposal is rule 9's: the page's component and the part's own name.
r = checkFacts({ pages: [], components: [comp("Card", "❖ Card"), comp("_Card section header", "❖ Card", ["Card"]), comp("_Media / Wide", "❖ Card", ["Card"])] }, Object.assign({}, T, { familySeparator: " ", pageMarker: "^\\S+\\s+" }));
expect("figma-standard rule 9: the proposed name is the documented component plus the part's own name, a sibling suffix kept",
  advice(r, "or say why it stands on its own").map((a) => a.match(/rename it to "([^"]+)"/)[1]), ["_Card media / Wide"]);

// A part on a page of its own: the page documents the part, so taking that
// page's component for the family proposed `_Success message message` — the
// part's name doubled, its parent's missing. Reported from a project 2026-12-04.
{
  const TS = Object.assign({}, T, { familySeparator: " " });
  const facts = { pages: pages("❖ INPUTS", "❖ Text input", "❖ Success message"), components: [
    comp("Text input", "❖ Text input"),
    comp("_Success message", "❖ Success message", ["Text input"]),
    comp("_Text input label", "❖ Success message", ["Text input"]),
    comp("_Hint", "❖ Success message", ["Text input", "Select"]),
    comp("_Status icon / Error", "❖ Text input", ["Text input"])] };
  expect("a part on its own page takes its parent's name and its own whole name, sentence case; one already carrying it and one with two parents raise nothing",
    advice(checkFacts(facts, TS), "or say why it stands on its own").map((a) => a.match(/rename it to "([^"]+)"/)[1]),
    ["_Text input success message", "_Text input status icon / Error"]);
  expect("and under a ` - ` join the same part takes the parent, the separator and its name as written",
    advice(checkFacts(facts, T), "or say why it stands on its own").map((a) => a.match(/rename it to "([^"]+)"/)[1]),
    ["_Text input - Success message", "_Text input - Label", "_Text input - Status icon / Error"]);
}

// Nothing left after the shared run means the part IS a prefix of its parent,
// so it carries the name by any reading and there is no finding to make.
r = checkFacts({ pages: [], components: [
  comp("Table - Column", "Table"), comp("Table", "Table", ["Table - Column"])
] }, T);
expect("a part that is a prefix of its parent raises nothing",
  texts(r).filter((t) => t.includes("does not carry its name")), []);

// A part named for its parent, with the privacy mark and nothing else, already
// carries the parent's name — the rename this proposed was `_Dialog - Dialog`.
r = checkFacts({ pages: [], components: [
  { name: "Dialog", id: "d", page: "P", parents: [] },
  { name: "_Dialog", id: "e", page: "P", parents: ["Dialog"] },
  { name: "_Modal", id: "f", page: "P", parents: ["Dialog"] },
] }, T);
expect("a part whose name IS its parent's carries it; a differently named one does not",
  texts(r).filter((t) => t.includes("does not carry its name")),
  ["naming: Used only inside Dialog but does not carry its name, so it sorts away from Dialog and reads as a component anyone may place"]);

r = checkFacts({ pages: [], components: [comp("_Thumbnail", "E", ["Empty state"])] }, { groupSeparator: " / " });
expect("no family separator recorded: the prefix check is skipped", texts(r).filter((t) => t.includes("does not carry its name")), []);

// Scope
r = checkFacts({ pages: [], components: [comp("Switch", "a", [], false), comp("switch", "b", [], false)] }, T);
expect("components outside the audit's scope raise nothing", texts(r), []);

// ---- the snapshot path ------------------------------------------------
// The same facts, built from stored specs instead of a live file. The live
// gather was a second reader of what the store already held (toolkit-standard
// §D 5); these assert the adapter produces what checkFacts expects, including
// the parent walk's one real trap: a child of a child must not be credited to
// its grandparent.
const { factsFromSnapshot } = await import("../scripts/from-snapshot.mjs");
const inst = (name, of, children) => ({ name, type: "INSTANCE", instanceOf: of, children: children || [] });
const snap = {
  pages: ["Cover", "\u2756 INPUTS", "Text input", "Icon", "\u2756 DEPRECATED", "Old thing"],
  specs: [
    { name: "Text input", id: "1:1", page: "Text input", variants: [
      { name: "State=Rest", type: "COMPONENT", children: [
        inst("Leading", "Icon / Size=16", [inst("Glyph", "Glyph / Size=16")]),
      ] } ] },
    { name: "Icon", id: "2:2", page: "Icon", variants: [{ name: "Size=16", type: "COMPONENT", children: [] }] },
    { name: "Glyph", id: "3:3", page: "Icon", variants: [{ name: "Size=16", type: "COMPONENT", children: [] }] },
    { name: "Old thing", id: "4:4", page: "Old thing", variants: [{ name: "Default", type: "COMPONENT", children: [] }] },
  ],
};
const ST = { sectionHeader: "^\u2756 [A-Z][A-Z &]*$", excludeSections: ["\u2756 DEPRECATED"] };
const { facts, unstated } = factsFromSnapshot(snap, ST);
expect("every page in the file's order, components keyed to their page",
  [facts.pages.length, facts.components.map((c) => c.name).join()],
  [6, "Text input,Icon,Glyph,Old thing"]);
expect("a section the project excludes puts its components out of scope",
  facts.components.filter((c) => !c.inScope).map((c) => c.name), ["Old thing"]);
expect("a direct child gets its parent; a child of a child does not get the grandparent",
  [facts.components.find((c) => c.name === "Icon").parents, facts.components.find((c) => c.name === "Glyph").parents],
  [["Text input"], []]);
// (the Icon's parent was taken by its name: these specs record no key and no id)
expect("a page no component reaches is named, not silently clean", [unstated.gaps.map((g) => g.kind + " " + g.at), unstated.assisted], [["page Cover", "page \u2756 INPUTS", "page \u2756 DEPRECATED"], { parent: ["Icon"] }]);
{ const counted = (of) => factsFromSnapshot({ ...snap, pageComponents: snap.pages.map((n) => of[n]) }, ST).unstated.gaps.filter((g) => g.kind === "page").map((g) => g.at + ": " + g.why);
  expect("a page the store counts no component on is empty, and no gap; one it counts some on, or could not count, is named",
    counted({ Cover: 0, "\u2756 INPUTS": 2, "\u2756 DEPRECATED": null }), ["\u2756 INPUTS: none of its 2 components reached the store", "\u2756 DEPRECATED: no component on it reached the store"]); }

// The store namespaces a component whose name does not start with its page's:
// `cursor` on the Graphic page is stored `Graphic/cursor`. Read as the name,
// that is a bare slash the designer never wrote — six false findings against
// one real library, disproved by a live run of the same file.
const ns = factsFromSnapshot({ pages: ["\u2756 Graphic"], specs: [
  { name: "Graphic/cursor", figmaName: "cursor", id: "5:5", page: "\u2756 Graphic", variants: [] },
  { name: "Graphic/earth", id: "6:6", page: "\u2756 Graphic", variants: [] },
  { name: "Tag", id: "7:7", page: "\u2756 Graphic", variants: [] },
] }, {});
expect("figmaName settles it; without one the prefix is stripped and the name is flagged unsettled",
  [ns.facts.components.map((c) => c.name).join(), ns.unstated.assisted],
  ["cursor,earth,Tag", { name: ["Graphic/earth"] }]);
const two = factsFromSnapshot({ pages: ["A"], specs: [
  { name: "Badge", id: "9:1", page: "A", variants: [] }, { name: "Badge", id: "9:2", page: "A", variants: [] },
  { name: "Card", id: "9:3", page: "A", variants: [{ name: "Default", type: "COMPONENT", children: [inst("Mark", "Badge / Size=1"), inst("Lost", null)] }] },
] }, {});
expect("a placed part whose component cannot be told is a gap, never a parent credited to one of two",
  [two.unstated.gaps.map((g) => g.kind + " " + g.at), two.facts.components.flatMap((c) => c.parents)],
  [["parent Card > Badge", "parent Card > Lost"], []]);
expect("neither reaches the rules as a bare slash",
  texts(checkFacts(ns.facts, { groupSeparator: " / " })).filter((t) => t.includes("bare")), []);

// An icon page's components have no stored spec — the page is exported as
// SVGs — so they arrive as names and a page. Without them one library's audit
// saw 40 of its 69 components and could not say which 29 were missing.
const ic = factsFromSnapshot({
  pages: ["\u2756 Icon", "\u2756 Button"],
  specs: [{ name: "Button", id: "8:8", page: "\u2756 Button", variants: [
    { name: "Size=md", type: "COMPONENT", children: [inst("Icon", "Icon/plus / Size=20")] } ] }],
  icons: [{ name: "plus", page: "\u2756 Icon" }, { name: "search", page: "\u2756 Icon" }],
}, {});
expect("icons join the components, on their own page",
  ic.facts.components.map((c) => [c.name, c.page]),
  [["Button", "\u2756 Button"], ["plus", "\u2756 Icon"], ["search", "\u2756 Icon"]]);
expect("a consumer naming an icon the way the store namespaces it still credits the parent",
  ic.facts.components.find((c) => c.name === "plus").parents, ["Button"]);
expect("an icon nothing uses keeps no parent", ic.facts.components.find((c) => c.name === "search").parents, []);
expect("and checkFacts reads the adapter's facts unchanged",
  texts(checkFacts(facts, ST)).length >= 0, true);

// ---- resolving an instance to its component ----------------------------
// Both of these were measured against two real stored libraries before they
// were fixed, and both are about reading a NAME where the store has a fact.
{
  const { factsFromSnapshot } = await import('../scripts/from-snapshot.mjs');

  // A component may have a " / " in its own name. Cutting at the first one
  // takes half the name and the instance resolves to nothing: 42 stored
  // components across two projects are named this way, and one library lost
  // 447 of its 4,873 edges to it.
  const nested = factsFromSnapshot({
    pages: ['Page'],
    specs: [
      { name: 'Table - Cell / Fill', page: 'Page', variants: [{ name: 'v', children: [] }] },
      { name: 'Table - Cell', page: 'Page', variants: [{ name: 'v', children: [] }] },
      { name: 'Table', page: 'Page', variants: [{ name: 'v', children: [
        { type: 'INSTANCE', name: 'Cell', instanceOf: 'Table - Cell / Fill / Size=md', children: [] }] }] },
    ],
  }, {});
  const cell = nested.facts.components.find((c) => c.name === 'Table - Cell / Fill');
  const shorter = nested.facts.components.find((c) => c.name === 'Table - Cell');
  expect('the longest stored name wins, so a component with a slash in its name resolves',
    [cell.parents, shorter.parents], [['Table'], []]);

  // A name two stored specs both claim cannot say which was placed. One
  // project defines Button, Avatar, Badge and twelve more in both its web and
  // its mobile library, and keeping the last credited every one of them to
  // whichever was read second.
  const collide = factsFromSnapshot({
    pages: ['Page'],
    specs: [
      { name: 'Button', page: 'Page', variants: [{ name: 'v', children: [] }] },
      { name: 'Button', page: 'Page', variants: [{ name: 'v', children: [] }] },
      { name: 'Toolbar', page: 'Page', variants: [{ name: 'v', children: [
        { type: 'INSTANCE', name: 'Button', instanceOf: 'Button / Size=md', children: [] }] }] },
    ],
  }, {});
  expect('an ambiguous name is credited to neither, rather than to the last one read',
    collide.facts.components.filter((c) => c.name === 'Button').map((c) => c.parents), [[], []]);
}

/*
 * EVERY check emits both halves — asserted as a field, never as wording.
 *
 * `advice` was added to the callers and not to `push`'s signature, so it was
 * a seventh argument to a function of six and every one was silently
 * dropped. Nothing failed: the candidates were well formed, the rows filed,
 * and the board rendered its own fallback on every foundations row for four
 * versions while the skill said in writing that every check emitted advice.
 *
 * This asserts the shape over a run that trips all four checks at once, so a
 * check added later without advice fails here rather than shipping a row
 * that reads "Decide how to handle it."
 */
{
  const all = await checkFacts({
    pages: pages("❖ INPUTS", "01 Select", "00 Button", "❖ DEPRECATED", "❖ ALERTS", "01 Toast"),
    components: [
      comp("Card/Header", "01 Select"),              // bare separator
      comp("card/header", "01 Select"),              // case collision with it
      comp("Parent", "01 Select"),
      comp("_Bit", "01 Select", ["Parent"]),         // figma-standard rule 9
    ],
  }, T);
  const every = cands(all);
  expect("the fixture trips every check", every.length > 3, true);
  expect("and not one candidate is missing its advice",
    every.filter((c) => !c.advice || !String(c.advice).trim()).map((c) => c.rule + ": " + c.text), []);
  expect("the advice is an instruction, never a repeat of the state",
    every.filter((c) => String(c.advice).trim() === String(c.text).trim()), []);
  expect("every rule that fired is represented",
    [...new Set(every.map((c) => c.rule))].sort(), ["naming", "page-order"]);
}

/*
 * A run says what it READ, and which checks ran.
 *
 * Every check here is gated on a setting from the project's context document.
 * A document missing one makes its check vanish without a word — and the
 * caller files with `full: true`, which is allowed to close the rows it no
 * longer raises. So a check that silently did not run closed its own rows
 * with "a full run no longer raises this", while the thing it checks was
 * still wrong. The reach is what bounds that close; `ran`/`notRun` is what
 * makes the absence sayable.
 */
{
  const facts = { pages: pages("❖ INPUTS", "01 Select"),
                  components: [comp("Card/Header", "01 Select"), comp("Parent", "01 Select"), comp("_Bit", "01 Select", ["Parent"])] };

  const full = await checkFacts(facts, T);
  expect("a run names the page list and every component it was given",
    full.reach, ["Page list", "Card/Header", "Parent", "_Bit"]);
  expect("and every check ran", [full.ran.sort(), full.notRun], [["page-order", "parent-name", "separator", "status-marker"], ["deprecation", "mode-pin", "page-template", "category-name", "detached"]]);
  // a name that departs from a naming preference works; it is filed as one, never as a defect
  expect("a bare slash and a part without its parent's name are preferences",
    full.audited.flatMap((e) => e.candidates).filter((c) => /^naming\|(separator|parent-name)/.test(c.key)).map((c) => c.key.split("|")[1] + " " + c.sev).sort(),
    ["parent-name preference", "separator preference"]);

  // The context document is missing `groupSeparator`: the separator check
  // cannot run, and used to vanish in silence.
  const { groupSeparator, ...partial } = T;
  const some = await checkFacts(facts, partial);
  expect("a check gated on a missing setting is reported, not implied",
    [some.ran.sort(), some.notRun], [["page-order", "parent-name", "status-marker"], ["separator", "deprecation", "mode-pin", "page-template", "category-name", "detached"]]);

  // A project that HAS a separator but does not group with a slash has
  // nothing for this check to look at — which is not the same as not
  // running it, and used to be reported as "the context document does not
  // carry the setting", which was false of a document that carries it.
  const dotted = await checkFacts(facts, { ...T, groupSeparator: " . " });
  expect("a check whose subject the project does not have is 'not applicable', not 'not run'",
    [dotted.notRun, dotted.notApplicable], [["deprecation", "mode-pin", "page-template", "category-name", "detached"], ["separator"]]);
  expect("and it raises nothing, which is why silence had to be sayable",
    texts(some).filter((t) => t.includes("bare")), []);

  // A scan that read nothing names nothing, so the caller's close is empty.
  const nothing = await checkFacts({ pages: [], components: [] }, T);
  expect("a run that read no component still names only the page list", nothing.reach, ["Page list"]);
}

/*
 * The parent relation comes from whoever owns it, when they have it.
 *
 * "Which component is placed inside which" is one relation with one owner,
 * `tools/snapshot/graph.cjs`, which resolves by the key the
 * plugin recorded and falls back to the node id. A skill may not require it,
 * so it takes the relation as INPUT — which graph.cjs's header said this file
 * did, while it re-derived the relation from display names instead. The two
 * disagree on 40 of 196 components in one real library (84 credited
 * against 94).
 *
 * The name walk stays as the fallback, and `parentsFrom` says which ran, so
 * nobody has to assume it was the stronger one.
 */
{
  const snap = {
    pages: ['❖ Card'],
    specs: [
      { name: 'Card', page: '❖ Card', variants: [{ name: 'v', children: [
        { type: 'INSTANCE', name: 'Bit', instanceOf: '_Bit / Size=md', children: [] }] }] },
      { name: '_Bit', page: '❖ Card', variants: [{ name: 'v', children: [] }] },
    ],
  };

  const walked = factsFromSnapshot(snap, T);
  expect('with nothing supplied it walks the names, and says so', walked.parentsFrom, 'names');
  expect('and marks each part so credited', walked.unstated.assisted.parent, ['_Bit']);
  expect('and finds the parent that way',
    walked.facts.components.find((c) => c.name === '_Bit').parents, ['Card']);

  // The owner's answer, which need not agree with the name walk — here it
  // credits a parent the names could not have reached.
  const supplied = factsFromSnapshot(snap, T, { parents: { '_Bit': ['Toolbar'] } });
  expect('a supplied relation is used as given', supplied.parentsFrom, 'given');
  expect('and nothing is marked as taken by name', supplied.unstated.assisted, {});
  expect('and the name walk does not run beside it',
    supplied.facts.components.find((c) => c.name === '_Bit').parents, ['Toolbar']);
  expect('a component the caller said nothing about gets no parents',
    supplied.facts.components.find((c) => c.name === 'Card').parents, []);
}

// An instance records the key and the id of the component it is of: those say which, and a name only where neither is stored.
{
  const at = (name, instanceOf, more) => ({ type: 'INSTANCE', name, instanceOf, children: [], ...more });
  const run = (specs, icons = []) => factsFromSnapshot({ pages: ['P'], specs: specs.map((s) => ({ page: 'P', variants: [], ...s })), icons }, T);
  const credits = (r) => r.facts.components.map((c) => [c.id || c.name, c.parents]);
  const card = (...children) => ({ name: 'Card', id: '1:1', key: 'card', file: 'web', variants: [{ name: 'v', children }] });
  const web = { name: 'Badge', id: '2:1', key: 'badge-web', file: 'web' }, app = { name: 'Badge', id: '2:2', key: 'badge-app', file: 'app' };
  const keyed = run([card(at('Mark', 'Badge', { instanceOfKey: 'badge-app' })), web, app]);
  expect('a recorded key says which of two components of one name is placed: no gap, nothing taken by name',
    [credits(keyed), keyed.unstated, keyed.parentsFrom], [[['1:1', []], ['2:1', []], ['2:2', ['Card']]], { gaps: [], assisted: {} }, 'recorded']);
  const placer = run([{ name: 'Card', id: '1:0', key: 'other', file: 'app' }, { ...card(at('Mark', 'Badge', { instanceOfKey: 'badge-web' })) }, { ...web, name: 'Card' }]);
  expect('…and one placed in a component that shares its name is credited all the same', credits(placer)[2], ['2:1', ['Card']]);
  const byId = run([card(at('Mark', 'Badge', { instanceOfId: '2:1' })), web, { ...app, id: '2:1' }]);
  expect('with no key stored, the id says it, within the one file ids belong to', [byId.facts.components.map((c) => c.parents), byId.unstated], [[[], ['Card'], []], { gaps: [], assisted: {} }]);
  const unfiled = run([{ ...card(at('Mark', 'Badge', { instanceOfId: '2:1' })), file: undefined }, { ...web, key: null, file: undefined }, { ...app, key: null, id: '2:1', file: undefined }]);
  expect('…an id two components hold, their files not said, names neither', [unfiled.facts.components.flatMap((c) => c.parents), unfiled.unstated.gaps.length], [[], 1]);
  const else_ = run([card(at('Mark', 'Badge', { instanceOfKey: 'from-elsewhere', instanceOfId: '2:1' })), web]);
  expect('a component stored under another key is not the one placed, whatever its name and id', [credits(else_)[1], else_.unstated], [['2:1', []], { gaps: [], assisted: {} }]);
  const both = run([card(at('Mark', 'Badge', { instanceOfKey: 'badge-web' }), at('Mark', 'Tag', { instanceOfKey: 'tag' })), web, { name: 'Tag', id: '3:1', key: 'tag', file: 'web' }]);
  expect('two layers of one name in one variant are both read', credits(both).slice(1), [['2:1', ['Card']], ['3:1', ['Card']]]);
  const glyph = run([card(at('Icon', 'Icon/plus', { instanceOfKey: 'plus' }))], [{ name: 'Icon/plus', page: 'P' }]);
  expect('an icon stored with no key is still found by its name, and marked so', [credits(glyph)[1], glyph.unstated.assisted, glyph.parentsFrom], [['Icon/plus', ['Card']], { parent: ['Icon/plus'] }, 'names']);
}

// Every finding says what it is about, for the row writer.
{
  const rr = checkFacts({ pages: pages("❖ INPUTS", "❖ Combobox", "❖ ACTIONS", "❖ Button"), components: [comp("_A - B / C", "P", ["_A - B"])] }, T);
  const all = cands(rr);
  expect("every foundations candidate carries a key", all.filter((c) => !c.key).length === 0 && all.length > 0, true);
  expect("a page-order key names the category, not the sentence", all.filter((c) => c.rule === "page-order").map((c) => c.key), ["page-order|category|ACTIONS"]);
}


/* ---- Mode pins (1.13.0) ------------------------------------------------
 * Written from a live library: three generations of one collection were
 * pinned at once (`[Brand C, Brand B]` ×64, `[Brand A, Brand B]` ×25,
 * `[Light, Dark]` ×22) and rendered without error, which is why nothing had
 * caught it. A second check — "the collection's library provides no
 * variables", for pins left by a retired library — was written, run, and
 * dropped: it could not tell a retired collection from a hidden primitives
 * tier, and reported three false findings out of four.
 */
{
  const pin = (o) => Object.assign({ page: "P", node: "Frame", id: "1:1", collectionId: "C1",
    collection: "04. Brand", modes: ["Light", "Dark"], mode: "Light", isExtension: false, theme: true,
    inComponent: false, shadowed: false, current: false }, o);
  const cands = (r) => r.audited.flatMap((e) => e.candidates).filter((c) => c.rule === "mode-pin");

  const gens = checkFacts({ pages: [], components: [], pins: [
    pin({ collectionId: "old", modes: ["Brand A", "Brand B"], mode: "Brand A", theme: false }),
    pin({ collectionId: "mid", modes: ["Brand C", "Brand B"], mode: "Brand C", theme: false, node: "B" }),
    pin({ collectionId: "now", modes: ["Light", "Dark"], mode: "Light", node: "C" }),
  ] }, {});
  const g = cands(gens);
  expect("several collections of one name pinned at once is reported, naming each generation",
    [g.length, /3 generations/.test(g[0].text), /Brand A, Brand B/.test(g[0].text), !!g[0].advice],
    [1, true, true, true]);

  /*
   * Severity comes from what the stale pin actually costs, which a screenshot
   * taught: the first live finding was an `Examples` frame pinned to a mode
   * its collection no longer had, rendering perfectly, because the frames
   * inside it re-pin the current collection and the nearest pin wins.
   */
  expect("furniture whose inner frames re-pin the collection is tidy-up, not a defect",
    cands(checkFacts({ pages: [], components: [], pins: [
      pin({ collectionId: "old", modes: ["Brand A"], mode: "Brand A", theme: false, shadowed: true }),
      pin({ collectionId: "now", modes: ["Light", "Dark"], mode: "Light", node: "C", current: true }),
    ] }, {}))[0].sev, "review");
  expect("furniture with nothing re-pinning it shows a default nobody chose",
    cands(checkFacts({ pages: [], components: [], pins: [
      pin({ collectionId: "old", modes: ["Brand A"], mode: "Brand A", theme: false }),
      pin({ collectionId: "now", modes: ["Light", "Dark"], mode: "Light", node: "C" }),
    ] }, {}))[0].sev, "warning");
  expect("a stale pin inside a component is an error, because the component itself resolves wrongly",
    cands(checkFacts({ pages: [], components: [], pins: [
      pin({ collectionId: "old", modes: ["Brand A"], mode: "Brand A", theme: false, inComponent: true }),
      pin({ collectionId: "now", modes: ["Light", "Dark"], mode: "Light", node: "C" }),
    ] }, {}))[0].sev, "error");

  const one = checkFacts({ pages: [], components: [], pins: [pin({}), pin({ node: "B" })] }, {});
  expect("one generation, however many frames pin it, raises nothing", cands(one).length, 0);

  const brandOnly = checkFacts({ pages: [], components: [], pins: [
    pin({ collection: "Brand B", collectionId: "X", isExtension: true, theme: false }),
  ] }, {});
  const b = cands(brandOnly);
  expect("a brand pinned with no theme beside it is a question, not a defect",
    [b.length, b[0].sev, /without pinning a theme/.test(b[0].text)], [1, "review", true]);

  const paired = checkFacts({ pages: [], components: [], pins: [
    pin({ collection: "Brand B", collectionId: "X", isExtension: true, theme: false }),
    pin({ collection: "03. Semantic", collectionId: "S", theme: true }),
  ] }, {});
  expect("a brand and a theme pinned on the same frame raises nothing, and the check reports it ran",
    [cands(paired).length, paired.ran.includes("mode-pin"), paired.ran.includes("mode-pin:clean")], [0, true, true]);

  const noPins = checkFacts({ pages: [], components: [] }, {});
  expect("no pins gathered means the check did not run, never that the file is clean",
    [noPins.ran.includes("mode-pin"), noPins.notRun.includes("mode-pin")], [false, true]);
}

// ---- figma-standard rule 13: in-progress pages and their components ----------
{
  const r13 = (comps) => texts(checkFacts({ pages: [], components: comps }, T)).filter((x) => /in-progress page|not in progress/.test(x));
  expect("figma-standard rule 13: a component on a 🚧 page without the marker is raised, and one with it (before or after _) is not",
    r13([comp("Time input", "🚧 Time input"), comp("🚧 Time input picker", "🚧 Time input"), comp("_🚧 Time input item", "🚧 Time input")]),
    ["naming: Time input sits on an in-progress page and does not carry 🚧, so people placing it take it for finished"]);
  expect("a private part with the marker before its _ is raised: Figma publishes it",
    texts(checkFacts({ pages: [], components: [comp("🚧 _Time input picker", "🚧 Time input")] }, T)).filter((x) => /publishes/.test(x)),
    ["naming: 🚧 _Time input picker puts 🚧 before _, so Figma publishes this private part"]);
  expect("and so is a private part with the deprecation prefix before its _",
    texts(checkFacts({ pages: [], components: [comp("[🚫 DEPRECATED] - _Old item", "🚫 Old"), comp("_[🚫 DEPRECATED] - Old row", "🚫 Old")] }, Object.assign({}, T, { deprecatedNamePrefix: "[🚫 DEPRECATED] - ", deprecatedPagePrefix: "🚫" }))).filter((x) => /deprecation/.test(x)),
    ["deprecation: Puts the deprecation prefix before _, so Figma publishes this private part"]);
  expect("and a marked component on a finished page is raised",
    r13([comp("🚧 Button", "❖ Button")]), ["naming: 🚧 Button carries 🚧 on a page that is not in progress, so people avoid a component that may be finished"]);
}

// ---- figma-standard rule 15: the component-page template --------------------
{
  const TT = Object.assign({}, T, { pageSections: ["Examples", "Component", "Parts", "Properties", "Matrix"], pageSectionComponent: "Section header", matrixSection: "Matrix" });
  const tpl = (page, sections, primaryAxes, blocks = false) => ({ page, sections, primaryAxes, blocks });
  const run = (templates) => texts(checkFacts({ pages: [], components: [], templates }, TT)).filter((x) => x.startsWith("page-template"));
  expect("figma-standard rule 15: a page in template order, with a Matrix for a primary that has axes, raises nothing",
    run([tpl("❖ Button", ["Examples", "Component", "Properties", "Matrix"], true), tpl("❖ Divider", ["Examples", "Component", "Properties"], false)]), []);
  expect("sections out of order are raised",
    run([tpl("❖ Button", ["Component", "Examples", "Properties", "Matrix"], true)]), ["page-template: ❖ Button's sections run Component · Examples · Properties · Matrix, out of the template's order Examples · Component · Properties · Matrix, so a reader looks for a section where it is not"]);
  expect("a Matrix missing for a primary with axes, and one present for a primary with none, are raised",
    run([tpl("❖ Button", ["Examples", "Component", "Properties"], true), tpl("❖ Divider", ["Examples", "Component", "Matrix"], false)]),
    ["page-template: ❖ Button has no Matrix though its primary component has variant axes or booleans, so nobody can see every combination side by side", "page-template: ❖ Divider has a Matrix, but its primary component has nothing to permute, so the section repeats a single item"]);
  expect("a page with no section cards is raised; a building-block page is exempt",
    run([tpl("❖ Chip", [], true), tpl("❖ _Row", [], true, true)]), ["page-template: ❖ Chip has none of the template's sections (Examples · Component · Parts · Properties · Matrix), so a reader finds nothing where every other page puts it"]);
  expect("without pageSections in the settings, the template check does not run, and says so",
    checkFacts({ pages: [], components: [], templates: [tpl("❖ Chip", [], true)] }, T).notRun.includes("page-template"), true);
}


// The tokens library and the icon library, from the stored snapshot (library.mjs).
{
  const { tokenChecks, iconChecks, namesUsed } = await import("../scripts/library.mjs");
  const col = (values, extra = {}) => ({ modes: ["Value"], values: { Value: values }, alias: { Value: extra.alias || {} }, descriptions: extra.descriptions || {}, hidden: extra.hidden || [] });
  const tokens = {
    _meta: { sources: { T: { owns: { collections: ["Primitives", "Semantic"], textStyles: ["Body", "Caption"], effects: ["Raised"] } }, C: { owns: { collections: ["Local"] } } } },
    collections: {
      Primitives: col({ "Grey/1": "#eee", "Grey/2": "#ccc", "Size/4": 4, "Size/8": 8 }, { hidden: ["Grey/1", "Grey/2"], descriptions: { "Size/4": "Small gaps", "Size/8": "Caption text" } }),
      Semantic: col({ "Text/Base/base": 0, "Text/Base/soft": 0, "Text/Primary/base": 0, "Text/Primary/soft": 0, "Text/Brand/base": 0, "Text/brand/Base": 0, "Icon/x": 0, "Icon/Big/y": 0 },
        { alias: { "Text/Base/base": "Grey/1" }, descriptions: { "Text/Base/base": "Body copy" } }),
      Local: col({ "Only/here": 0 }),
    },
    textStyles: [{ name: "Body", bound: { fontFamily: { name: "f" }, fontSize: { name: "Size/4" }, fontWeight: { name: "w" } }, authored: { letterSpacing: { unit: "PIXELS", value: 0 } } },
      { name: "Caption", bound: { fontFamily: { name: "f" }, fontSize: { name: "Size/8" }, fontWeight: { name: "w" }, lineHeight: { name: "l" } }, authored: { letterSpacing: { unit: "PERCENT", value: 2 } } }],
    effects: [{ name: "Raised", layers: [{ bound: { color: { name: "c" }, x: {}, y: {}, blur: {}, spread: {} } }] }],
  };
  const late = { modes: ["A", "B"], values: { A: { "Pad/a": 4 }, B: { "Pad/a": 6, "Pad/b": 8 } }, alias: {}, descriptions: { "Pad/a": "Tight" }, hidden: [] };
  expect("a token only a later mode holds is asked for its description", (tokenChecks({ tokens: { _meta: { sources: { T: { owns: { collections: ["Late"] } } } }, collections: { Late: late }, textStyles: [], effects: [] }, source: "T", used: null }).findings.find((f) => f.rule === "tokens-description") || {}).check, "1 published token has no description, so people and agents picking a token cannot tell it from its neighbours");
  const used = namesUsed([{ fills: ["Text/Base/base"], textStyle: "Body", children: [{ gap: "Text/Primary/base" }] }]);
  const r = tokenChecks({ tokens, source: "T", used });
  const by = (rule) => r.findings.filter((f) => f.rule === rule);
  // The names a row covers, after the sentence that says what is wrong with them.
  const names = (f) => f.fix[0].slice(f.check.length + 2);
  expect("tokens: an undescribed published token is raised per collection; a hidden one owes none",
    by("tokens-description").map((f) => f.where + ": " + f.check), ["Semantic: 7 published tokens have no description, so people and agents picking a token cannot tell it from its neighbours"]);
  expect("and a row states the problem before the names it covers, never the names alone",
    r.findings.every((f) => f.fix[0].startsWith(f.check + ": ")), true);
  expect("tokens: a token no component, style or used token reaches is unused; an alias target and a style's binding are used, the style used by a component or not (Caption, case F27)",
    by("tokens-unused").map((f) => f.where + ": " + names(f)), ["Primitives: Grey/2.", "Semantic: Text/Base/soft, Text/Primary/soft, Text/Brand/base, Text/brand/Base, Icon/x, Icon/Big/y."]);
  expect("tokens: a style field Figma can bind and the style leaves loose is raised, one row per field",
    by("tokens-style-binding").map((f) => f.where + " " + f.key.split("|")[2]), ["Text styles lineHeight", "Text styles letterSpacing"]);
  expect("tokens: letter spacing in percent may stay unbound, since Figma binds it only as px; in px it is raised",
    by("tokens-style-binding").filter((f) => f.key.split("|")[2] === "letterSpacing").map(names), ["Body."]);
  expect("tokens: two names that differ only in case are an error",
    by("tokens-naming").map((f) => f.sev + " " + f.check), ["error Text/Brand/base and Text/brand/Base differ only in case or separator, so code exports them as one name and one overwrites the other"]);
  expect("tokens: a group holding tokens and groups, and a sibling group missing a common leaf, are one structure row",
    by("tokens-structure").map((f) => f.where + ": " + names(f)), ["Semantic: Icon holds both tokens (x) and groups, Text/brand has no base, which most of its siblings have."]);
  expect("tokens: a collection another file owns is not this library's", r.findings.some((f) => f.where === "Local"), false);
  expect("tokens: nothing stored from the file, nothing ran", tokenChecks({ tokens, source: "nope" }).ran, []);

  const icons = { _meta: { sources: { I: { owns: { iconSizes: { plus: [16, 20, 24], minus: [16, 20, 24], spark: [16, 24], "AI symbol": [16, 20, 24] }, unboundIcons: ["spark@16"] } } } } };
  const ic = iconChecks({ tokens: icons, source: "I", names: ["plus", "minus", "spark"] });
  expect("icons: a set missing a size most sets have, an unbound paint and a name the icon set lacks are raised",
    ic.findings.map((f) => f.rule + ": " + f.fix[0].slice(f.check.length + 2)), ["icons-sizes: spark (no 20).", "icons-fill: spark@16.", "icons-name: AI symbol."]);
  expect("icons: with no icon set named and no paints stored, only the size check runs",
    iconChecks({ tokens: { _meta: { sources: { I: { owns: { iconSizes: { plus: [16] } } } } } }, source: "I" }).ran, ["icons-sizes"]);
}

// Live and stored are one view (case F28): the snapshot plugin's facts mode, through liveView, gives the
// findings the store's tokens.json of the same payload gives, because both derive it with owns.cjs. Each path
// is built from its own real input: the stored one from tokens.json and the components libraries' specs
// (namesUsed, as the snapshot watch builds it), the live one from the facts as the plugin returns them, with
// who uses the tokens decided by the file's roles (selfUsedOf). Never one hand-fed Set given to both.
{
  const { tokenChecks, iconChecks, liveView, liveChecks, liveApplies, namesUsed, selfUsedOf, watchTargets, liveMeasures } = await import("../scripts/library.mjs");
  const { createRequire } = await import("node:module");
  const store = createRequire(import.meta.url)("../../../tools/snapshot/store.cjs");
  const col = (values, extra = {}) => ({ modes: ["Light", "Dark"], values: { Light: values, Dark: values }, alias: { Light: extra.alias || {}, Dark: extra.alias || {} }, descriptions: extra.descriptions || {}, ...(extra.hidden && { hidden: extra.hidden }), ...(extra.remote && { remote: true }) });
  const unusedNames = (r) => r.findings.filter((f) => f.rule === "tokens-unused").map((f) => f.fix[0]).join(" ");
  // values in Figma's own (unsorted) order: the store sorts them, and the live view must too, or a row's list reads differently
  const payload = {
    _meta: { file: "Lib", fileKey: "K", snapshot: "2026-11-21", plugin: "0.81.2", pages: ["❖ Icons"] },
    collections: {
      Primitives: col({ "Size/8": 8, "Grey/2": "#ccc", "Grey/1": "#eee", "Size/4": 4 }, { hidden: ["Grey/1"], descriptions: { "Size/4": "Small gaps" } }),
      Semantic: col({ "Text/soft": 0, "Text/base": 0, "Text/Base": 0, "Icon/x": 0, "Icon/Big/y": 0 }, { alias: { "Text/base": "Grey/1" } }),
      Remote: col({ "Elsewhere/1": 0 }, { remote: true }),
    },
    textStyles: [{ name: "Body", bound: { fontFamily: { name: "f" }, fontSize: { name: "Size/4" } }, authored: { letterSpacing: { unit: "PIXELS", value: 0 } } },
      { name: "Theirs", remote: true, bound: {}, authored: {} }],
    paintStyles: [],
    effects: [{ name: "Raised", layers: [{ bound: { color: { name: "c" } } }] }],
  };
  // Icon/x is bound by nothing but the plus icon's glyph: the facts' `used` leaves the icon page out, as the stored specs do
  const icons = [{ name: "plus", size: 24, unbound: 0, fill: "Icon/x" }, { name: "plus", size: 16, unbound: 0 }, { name: "spark", size: 16, unbound: 2 }, { name: "minus", size: 16, unbound: 0 }, { name: "minus", size: 24, unbound: 0 }];
  const facts = { tokens: payload, icons, iconSets: ["plus", "spark", "minus"], iconPage: "❖ Icons", used: [{ name: "Size/8" }, { name: "Text/soft" }], components: 3 };
  const stored = store.mergeTokens(null, payload, { iconSets: facts.iconSets, iconPage: facts.iconPage, icons, ref: "K" });
  const live = liveView(facts, "K");
  // the stored path's own input: the specs of the file's components, as the snapshot watch reads them
  const specsK = [{ name: "Button", fills: ["Text/soft"], layout: { gap: "Size/8" } }];
  const t1 = tokenChecks({ tokens: stored, source: "K", used: namesUsed(specsK) });
  const t2 = liveChecks(facts, "K", { selfUsed: selfUsedOf([{ key: "K", roles: ["tokens", "components", "icons"] }], "K") }).tokens;
  expect("live and stored, one file its tokens' own user: the tokens checks find the same rows, each from its own input", t2, t1);
  expect("…and they found something to compare, the unused check among it", t1.findings.length > 3 && t1.ran.includes("tokens-unused") && /Grey\/2/.test(unusedNames(t1)), true);
  expect("a token only an icon's glyph is painted with is used, on both paths", [/Icon\/x/.test(unusedNames(t1)), /Icon\/x/.test(unusedNames(t2))], [false, false]);
  const i1 = iconChecks({ tokens: stored, source: "K", names: ["plus", "minus"] }), i2 = iconChecks({ tokens: live, source: "K", names: ["plus", "minus"] });
  expect("live and stored: the icon checks find the same rows from one payload", i2, i1);
  expect("…and they found something to compare", i1.findings.map((f) => f.rule), ["icons-sizes", "icons-fill", "icons-name"]);
  expect("live and stored: the owned names are one derivation", live._meta.sources.K.owns, (({ seq, ...o }) => o)(stored._meta.sources.K.owns));

  // Two files: T holds the tokens (and a few documentation components of its own), C the components that bind them.
  // The store reads C's specs and finds Text/soft and Text/base used; a live run on T cannot see C, so it runs no unused check.
  const payloadT = { ...payload, _meta: { ...payload._meta, fileKey: "T" } };
  const factsT = { ...facts, tokens: payloadT, used: [{ name: "Size/8" }], components: 2 };
  const payloadC = { _meta: { file: "Web", fileKey: "C", snapshot: "2026-11-21", plugin: "0.81.2", pages: [] }, collections: { Semantic: { ...payload.collections.Semantic, remote: true } }, textStyles: [], paintStyles: [], effects: [] };
  const storedTC = store.mergeTokens(store.mergeTokens(null, payloadT, { iconSets: facts.iconSets, iconPage: facts.iconPage, icons, ref: "T" }), payloadC, { ref: "C" });
  const specsC = [{ name: "Field", fills: ["Text/soft"], text: { color: "Text/base" } }];
  const s2 = tokenChecks({ tokens: storedTC, source: "T", used: namesUsed(specsC) });
  const l2 = liveChecks(factsT, "T", { selfUsed: selfUsedOf([{ key: "T", roles: ["tokens", "icons"] }, { key: "C", roles: ["components"] }], "T") }).tokens;
  expect("two files, stored: the components library's specs make Text/soft and Text/base used", s2.ran.includes("tokens-unused") && !/Text\/soft/.test(unusedNames(s2)), true);
  expect("two files, live on the tokens file: no unused check, and every other row the store's",
    [l2.ran.includes("tokens-unused"), l2.findings], [false, s2.findings.filter((f) => f.rule !== "tokens-unused")]);
  // (planted) deciding by the file's own components, as 0.81 did, raises what the other file uses
  expect("(planted) a tokens file's own documentation components taken for its users raise Text/soft, which C binds",
    /Text\/soft/.test(unusedNames(liveChecks(factsT, "T", { selfUsed: true }).tokens)), true);

  // Each live stage applies where the file has what it reads, and nowhere else.
  expect("liveApplies: tokens where the file owns a collection or style, icons where it has an icon page", liveApplies(facts), { tokens: true, icons: true });
  const bare = { tokens: { collections: { Remote: payload.collections.Remote }, textStyles: [payload.textStyles[1]], effects: [] }, icons: [], iconSets: [], iconPage: null, used: [], components: 4 };
  expect("liveApplies: another library's collections and styles do not make a tokens library, and no icon page is no icons stage", liveApplies(bare), { tokens: false, icons: false });
  expect("liveChecks: a stage that does not apply is null, never an empty run that would close rows", liveChecks(bare, "K"), { tokens: null, icons: null });
  // A run's measures for a file with no component set (case F31): what the tokens and icons stages read, own tokens only
  expect("liveMeasures: a file's own collections, variables and styles, and the icon sets and variants on its icon page",
    liveMeasures(facts), { collections: 2, variables: 9, textStyles: 1, effectStyles: 1, iconSets: 3, icons: 5 });
  expect("liveMeasures: another library's collections and styles count for nothing, and no icon page gives no icon count, never 0",
    liveMeasures(bare), { collections: 0, variables: 0, textStyles: 0, effectStyles: 0 });
  const rec = (key, ...roles) => ({ key, roles });
  expect("selfUsedOf: a file is its tokens' only user with both the tokens and the components role and no other components library",
    [selfUsedOf([rec("K", "tokens", "components")], "K"), selfUsedOf([rec("K", "tokens")], "K"), selfUsedOf([rec("K", "components")], "K"), selfUsedOf(null, "K"),
     selfUsedOf([rec("K", "tokens", "components"), rec("W", "components")], "K"), selfUsedOf([rec("K", "tokens", "components"), rec("I", "icons")], "K")],
    [true, false, false, false, false, true]);
  expect("liveChecks: without selfUsed, who uses the tokens is not known, so no unused check runs and nothing it would close is touched",
    [liveChecks(facts, "K").tokens.ran.includes("tokens-unused"), liveChecks(facts, "K").tokens.findings.some((f) => f.rule === "tokens-unused")], [false, false]);

  const cut = liveChecks({ ...facts, unreadable: [{ name: "Card", reason: "Figma did not give the main component of 1 instance(s)" }] }, "K", { selfUsed: true }).tokens, whole = liveChecks(facts, "K", { selfUsed: true }).tokens;
  expect("liveChecks: where a binding could not be read, no token is called unused, and every other row stands",
    [cut.ran.includes("tokens-unused"), cut.findings, cut.unreadable.length, whole.ran.includes("tokens-unused"), "unreadable" in whole], [false, whole.findings.filter((f) => f.rule !== "tokens-unused"), 1, true, false]);
  const other = liveChecks({ ...facts, unreadable: [{ name: "Card", reason: "x" }] }, "K").tokens;
  expect("liveChecks: each reason the unused check did not run is given by itself", [other.unreadable.length, other.usedElsewhere, cut.usedElsewhere, whole.usedElsewhere], [1, true, undefined, undefined]);

  // A components library with one local collection of its own, beside a tokens library (two projects'
  // components files): selfUsedOf is false for it, so its live run checks no unused token; the snapshot watch must.
  const payloadW = { _meta: { file: "Web", fileKey: "W", snapshot: "2026-11-21", plugin: "0.81.2", pages: [] },
    collections: { Local: col({ "Card/pad": 8, "Card/gap": 4 }) }, textStyles: [], paintStyles: [], effects: [] };
  const storedTW = store.mergeTokens(store.mergeTokens(null, payloadT, { iconSets: facts.iconSets, iconPage: facts.iconPage, icons, ref: "T" }), payloadW, { ref: "W" });
  const recsTW = [rec("T", "tokens", "icons"), rec("W", "components"), rec("X", "components")];
  expect("watchTargets: the tokens checks for a components-only library whose stored source owns a collection; a tokens library as before; nothing for one that owns nothing",
    recsTW.map((r) => watchTargets(r, storedTW)), [["tokens", "icons"], ["tokens"], []]);
  const wRun = tokenChecks({ tokens: storedTW, source: "W", used: namesUsed([{ name: "Card", layout: { gap: "Card/gap" } }]) });
  expect("…and the run the watch then makes on it checks its unused tokens: Card/pad, which no component binds",
    [selfUsedOf(recsTW, "W"), wRun.ran.includes("tokens-unused"), /Card\/pad/.test(unusedNames(wRun)), /Card\/gap/.test(unusedNames(wRun))], [false, true, true, false]);
}

// A use reaches the variable it names, never its namesake in another collection (report ca2ef576, case F37).
{
  const { tokenChecks, liveChecks, namesUsed } = await import("../scripts/library.mjs");
  const col = (n, values, more = {}) => ({ id: `VariableCollectionId:${n}:1`, key: `lib${n}`, modes: ["V"], values: { V: values }, alias: { V: {} }, keys: Object.fromEntries(Object.keys(values).map((k) => [k, `${n}-${k}`])), descriptions: {}, ...more });
  const led = (n) => ({ id: `VariableID:${n}:9`, collection: n === 1 ? "Old" : "New", collectionId: `VariableCollectionId:${n}:1` });
  // Old and New both hold `ink`; Use/text aliases New's, and Card binds Use/text
  const store = (use, more = {}) => ({ _meta: { sources: { T: { plugin: "0.151.0", owns: { collections: ["Old", "New", "Use"] } } } },
    collections: { Old: col(1, { ink: 1 }), New: col(2, { ink: 2 }), Use: col(3, { text: 2 }, use) }, textStyles: [], effects: [], ...more });
  const card = namesUsed([{ name: "Card", fills: ["text"] }]);
  const read = (tokens, used = card) => { const r = tokenChecks({ tokens, source: "T", used }); return [r.findings.filter((f) => f.rule === "tokens-unused").map((f) => `${f.where}: ${f.fix[0].slice(f.check.length + 2)}`), r.unstated]; };
  const alias = { alias: { V: { text: "ink" } } };
  expect("an alias reaches the variable its recorded collection holds, and its namesake in another collection is unused",
    read(store({ ...alias, aliasTo: { V: { text: led(2) } } })), [["Old: ink."], undefined]);
  expect("an alias an older snapshot names alone reaches every variable of the name, and the run says which were kept so",
    read(store(alias)), [[], { gaps: [], assisted: { use: ["Old/ink", "New/ink"] } }]);
  expect("a component reaches the variable its spec records by key, and its namesake in another collection is unused",
    read(store({}), namesUsed([{ name: "Card", fills: ["ink", "text"], variables: { ink: { id: "VariableID:2:9", key: "2-ink", collectionId: "VariableCollectionId:2:1" }, text: { id: "VariableID:3:9", key: "3-text", collectionId: "VariableCollectionId:3:1" } } }])), [["Old: ink."], undefined]);
  expect("a style reaches the variable of the collection its binding names, and its namesake in another collection is unused",
    read(store({}, { textStyles: [{ name: "Body", bound: { fontSize: { collection: "New", name: "ink" } } }] })), [["Old: ink."], undefined]);
  const twin = store({ ...alias, aliasTo: { V: { text: led(2) } } }); twin.collections.Old.keys.ink = "2-ink";
  expect("a variable two collections hold under one key is one variable, used in both", read(twin), [[], undefined]);
  expect("a live file follows an alias by the same record", liveChecks({ tokens: store({ ...alias, aliasTo: { V: { text: led(2) } } }), icons: [], iconSets: [], used: [{ name: "text" }], components: 1 }, "T", { selfUsed: true }).tokens.findings.filter((f) => f.rule === "tokens-unused").map((f) => f.where), ["Old"]);

  // What a live file binds, and what an icon glyph is painted with, says which variable too (report 8ddb1a5f, case F38).
  const ink = (n) => ({ name: "ink", id: `VariableID:${n}:9`, key: `${n}-ink`, collectionId: `VariableCollectionId:${n}:1` }), text = { name: "text", id: "VariableID:3:9", key: "3-text", collectionId: "VariableCollectionId:3:1" };
  const unusedIn = (r) => r.findings.filter((f) => f.rule === "tokens-unused").map((f) => f.where);
  const liveOn = (used, icons = []) => { const r = liveChecks({ tokens: store({}), icons, iconSets: [...new Set(icons.map((i) => i.name))], iconPage: "Icons", used, components: 1 }, "T", { selfUsed: true }).tokens; return [unusedIn(r), r.unstated]; };
  expect("a live component reaches the variable it binds, and its namesake in another collection is unused", liveOn([ink(2), text]), [["Old"], undefined]);
  expect("a live file whose components bind both of two namesakes uses both", liveOn([ink(1), ink(2), text]), [[], undefined]);
  const glyph = (name, size, ...variables) => ({ name, size, unbound: 0, ...(variables.length && { fill: variables[0].name, variables }) });
  expect("an icon glyph reaches the variable it is painted with, and its namesake in another collection is unused", liveOn([text], [glyph("plus", 16, ink(2))]), [["Old"], undefined]);
  expect("two icon sets of one name painted with two variables use both, and so does one glyph of two colours",
    [liveOn([text], [glyph("plus", 16, ink(1)), glyph("plus", 16, ink(2))]), liveOn([], [glyph("plus", 16, ink(2), text)])], [[[], undefined], [["Old"], undefined]]);
  const both = store({}); both.collections.Old.keys.ink = "2-ink";
  expect("a variable two collections hold under one key is used in both by a live use, with nothing said to be kept by its name",
    [liveChecks({ tokens: both, icons: [], iconSets: [], used: [ink(2), text], components: 1 }, "T", { selfUsed: true }).tokens].map((r) => [unusedIn(r), r.unstated]), [[[], undefined]]);
  expect("a use recorded under the name a variable had before reaches it by its key", liveOn([{ ...ink(2), name: "ink old" }, ink(1), text]), [[], undefined]);
  expect("…and never a namesake that took that name since", liveOn([{ ...ink(2), name: "text" }, ink(1)]), [["Use"], undefined]);
  const bare = (id) => [glyph("plus", 16, { name: id, id })];
  expect("an icon variable Figma gave no name for is reached by the key its id holds", liveOn([ink(1), text], bare("VariableID:2-ink/2:9")), [[], undefined]);
  expect("…and one whose id holds no key is said, since a token called unused may be it", liveOn([ink(1), text], bare("VariableID:2:9")), [["New"], { gaps: [{ at: "plus", kind: "token", why: "the icon binds VariableID:2:9, which Figma gave no name for, so a token called unused may be the one it binds" }], assisted: {} }]);
  const binds = (...ids) => namesUsed([{ name: "Card", fills: ["text", ...ids], shadow: { name: "text", id: "VariableID:3:9" }, variables: { text } }]);
  expect("a stored component binding a variable Figma gave no name for reaches it by the key its id holds", read(store({}), binds("VariableID:1-ink/1:9")), [["New: ink."], undefined]);
  expect("…and one whose id holds no key the library knows is said, by the component that binds it", read(store({}), binds("VariableID:2:9"))[1], { gaps: [{ at: "Card", kind: "token", why: "the component binds VariableID:2:9, which Figma gave no name for, so a token called unused may be the one it binds" }], assisted: {} });
  const styled = (name) => read(store({}, { textStyles: [{ name: "Body", bound: { fontSize: { collection: null, name } } }] }), namesUsed([{ name: "Card", fills: ["text"], variables: { text } }]));
  expect("a style binding a variable Figma gave no name for reaches it by its key, or is said", [styled("VariableID:1-ink/1:9"), styled("VariableID:2:9")[1].gaps.map((g) => `${g.at}: ${g.why.slice(0, 36)}`)], [[["New: ink."], undefined], ["Body: the text style binds VariableID:2:9,"]]);
  const shared = store({ alias: { V: { text: "ink" } }, aliasTo: { V: { text: { id: "VariableID:2-ink/2:9" } } } }); shared.collections.Old.keys.ink = "2-ink";
  expect("an alias to a published variable that two collections hold under one key is used in both, with nothing kept by its name", read(shared), [[], undefined]);
  const older = store({}); older._meta.sources.T.owns.iconColours = { plus: "ink" };
  expect("a store that kept an icon colour by its name alone keeps every namesake, and says so", read(older, namesUsed([{ name: "Card", fills: ["text"], variables: { text } }])), [[], { gaps: [], assisted: { use: ["Old/ink", "New/ink"] } }]);
  older._meta.sources.T.owns.iconColours = { plus: "VariableID:2:9" };
  expect("…and one that kept only an id is said by the icon that binds it", read(older, namesUsed([{ name: "Card", fills: ["text"], variables: { text } }]))[1].gaps.map((g) => `${g.at}: ${g.why.slice(0, 29)}`), ["plus: the icon binds VariableID:2:9"]);
}

// Report f01da68f: the run hands on each component it read by its id, so a row follows a component drawn again.
{
  const res = await checkFacts({ pages: pages("❖ INPUTS", "01 Select"), components: [{ ...comp("Select", "01 Select"), id: "4:1" }, { ...comp("Old", "01 Select"), id: "4:2" }, { ...comp("Bare", "01 Select"), id: undefined }] }, T);
  expect("report f01da68f: the result names every component read by its id, and one with no id is left out", res.nodes, { "4:1": "Select", "4:2": "Old" });
}

// Report 8d9d5981: rows file under "naming" while `ran` names checks, so a full run closed no fixed status-marker
// row. Filed as audit-session files it (full, exhaustive, ran: rules, unseen), the fixed row closes; an unrun check's row stays.
{
  const { applyRows } = await import(join(here, "../../../tools/figma-audit/rows.mjs"));
  const OWNER = "figma-foundations-audit";
  const asFindings = (res) => res.audited.flatMap((e) => e.candidates.map((c) => ({ where: e.set, node: e.id || null, check: c.text, key: c.key, rule: c.rule,
    sev: c.sev === "error" ? "error" : c.sev === "preference" ? "pref" : "warn", fix: [c.text], rec: [c.advice] })));
  const file = (record, res) => applyRows(record, { owner: OWNER, fileKey: "K", full: true, exhaustive: true, scope: res.reach, ran: res.rules, unseen: res.unseen, findings: asFindings(res) });
  const before = await checkFacts({ pages: pages("❖ NAVIGATION", "🚧 Primary sidebar"), components: [comp("Primary sidebar", "🚧 Primary sidebar")] }, T);
  const record = {};
  file(record, before);
  const open = () => Object.values(record.rows).filter((r) => !r.done && /^status-marker\|/.test(r.key)).length;
  const after = await checkFacts({ pages: pages("❖ NAVIGATION", "🚧 Primary sidebar"), components: [comp("🚧 Primary sidebar", "🚧 Primary sidebar")] }, T);
  const { statusMarker, ...noMarker } = T;
  const unrun = await checkFacts({ pages: pages("❖ NAVIGATION", "🚧 Primary sidebar"), components: [comp("Primary sidebar", "🚧 Primary sidebar")] }, noMarker);
  const kept = JSON.parse(JSON.stringify(record));
  file(kept, unrun);
  const keptOpen = Object.values(kept.rows).filter((r) => !r.done && /^status-marker\|/.test(r.key)).length;
  file(record, after);
  expect("report 8d9d5981: a status-marker row closes once its component is renamed, and stays when the check did not run",
    [before.rules.includes("naming"), unrun.unseen.includes("status-marker"), keptOpen, open()], [true, true, 1, 0]);
  // a case pair is keyed: in a project with no familySeparator (parent-name unrun, unseen "naming|parent-name") it still
  // closes once fixed; and a row filed before it had a key is the same row, not a second one
  const { familySeparator, ...noFamily } = T;
  const pair = { pages: pages("❖ INPUTS", "01 Select"), components: [comp("Select", "01 Select"), comp("select", "01 Select")] };
  const r1 = await checkFacts(pair, noFamily);
  const rec2 = {};
  applyRows(rec2, { owner: OWNER, fileKey: "K", findings: asFindings(r1).map(({ key, ...f }) => f) });
  file(rec2, r1);
  const pairRows = () => Object.values(rec2.rows).filter((r) => /differ only in case/.test(r.check));
  const sameRow = pairRows().length;
  file(rec2, await checkFacts({ pages: pair.pages, components: [comp("Select", "01 Select"), comp("Select field", "01 Select")] }, noFamily));
  expect("a case pair carries a key, is one row with the keyless row filed before, and closes when fixed though parent-name did not run",
    [r1.unseen.includes("naming|parent-name"), sameRow, pairRows().filter((r) => !r.done).length], [true, 1, 0]);
}

// ---- figma-standard rule 12: a category's name comes from the reference vocabulary or the project's own record --
{
  const root = join(here, "..", "..", ".."), house = JSON.parse(readFileSync(join(root, "standards", "audit-settings.json"), "utf8"))["audit-defaults"].pages.referenceCategories;
  const T12 = Object.assign({}, T, { referenceCategories: house, pinnedLast: ["❖ AUXILIARY", "❖ DEPRECATED"], excludeSections: ["❖ DRAFTS"] });
  const heads = pages("❖ ACTIONS", "❖ BUTTONS", "❖ DATA & DISPLAY", "❖ DATA DISPLAY", "❖ DRAFTS", "❖ AUXILIARY", "❖ DEPRECATED");
  const named = (T0) => cands(checkFacts({ pages: heads, components: [] }, T0)).filter((c) => /^naming\|category\|/.test(c.key)).map((c) => c.sev + " " + c.key);
  expect("figma-standard rule 12: a category in neither the vocabulary nor the project's record is a preference; one in the list, one pinned and one left out of the audit are not",
    named(T12), ["preference naming|category|BUTTONS", "preference naming|category|DATA DISPLAY"]);
  expect("…and one the project records as its own is not", named(Object.assign({}, T12, { ownCategories: ["Buttons", "DATA DISPLAY"] })), []);
  const none = checkFacts({ pages: heads, components: [] }, T);
  expect("without the vocabulary in the settings the check is named not run, and its rows stay as they are", [none.notRun.includes("category-name"), none.unseen.includes("naming|category")], [true, true]);
  const rule = readFileSync(join(root, "standards", "figma-standard.md"), "utf8").match(/^12\. \*\*Category-name reference vocabulary\*\*: ([^.]*)\./m)[1];
  expect("the rule's words are the setting's", [...rule.matchAll(/`([^`]+)`/g)].map((m) => m[1]), house);
}

// ---- figma-standard rule 27: a frame Figma marks as detached, outside the component pages --
{
  const at = (page, name, extra) => Object.assign({ page, name, id: "0:1", within: false }, extra);
  const T27 = Object.assign({}, T, { componentPages: "^❖" });
  const facts = (detached) => ({ pages: pages("Cover", "❖ ACTIONS", "❖ Button", "Examples", "❖ DEPRECATED", "Old"), components: [comp("Button", "❖ Button")], detached });
  const found = (r) => cands(r).filter((c) => c.rule === "detached").map((c) => c.key + " | " + c.text);
  const r27 = checkFacts(facts([at("Examples", "Button"), at("Examples", "Card"), at("❖ Button", "Icon"), at("Cover", "Part", { within: true }), at("Old", "Button")]), T27);
  expect("figma-standard rule 27: detached copies on a page that is no component page are one finding, named; one on a component page, one inside a component and one in a section left out of the audit are not",
    found(r27), ["detached|Examples | 2 frames on Examples are detached copies of components (Button; Card), so no later change to the component reaches them"]);
  expect("…a page that holds components is a component page where the settings name none", found(checkFacts(facts([at("❖ Button", "Icon"), at("Examples", "Card")]), Object.assign({}, T, { componentPages: undefined }))).length, 1);
  const unread = checkFacts(facts(undefined), T27);
  expect("a run that could not read the marks says the check did not run", [unread.notRun.includes("detached"), checkFacts(facts([]), T27).ran.includes("detached")], [true, true]);

  // the live half: the marks gathered off a stand-in file
  const node = (type, name, children = [], extra = {}) => { const n = Object.assign({ type, name, id: "0:" + name, children, loadAsync: async () => {},
    findAllWithCriteria({ types }) { const out = []; const go = (x) => x.children.forEach((c) => { if (types.includes(c.type)) out.push(c); go(c); }); go(this); return out; } }, extra); for (const c of children) c.parent = n; return n; };
  const gone = { detachedInfo: { type: "local", componentId: "0:2" } };
  const root = node("DOCUMENT", "File", [node("PAGE", "Examples", [node("FRAME", "Board", [node("FRAME", "Button", [], gone), node("FRAME", "Drawn here"), node("INSTANCE", "Card", [node("FRAME", "Inner", [], gone)])])]), node("PAGE", "❖ Button", [node("COMPONENT", "Button", [node("FRAME", "Icon", [], gone)])])]);
  const all = []; (function go(n) { all.push(n); n.children.forEach(go); })(root);
  const figma = { root, fileKey: "K", loadAllPagesAsync: async () => {}, getNodeByIdAsync: async (id) => all.find((n) => n.id === id && n.type === "COMPONENT") || null };
  const live = await new AsyncFunction("figma", "TOKENS", src)(figma, T27);
  expect("live: Figma's own mark is read, never inside a placed instance or a component", found(live), ["detached|Examples | 1 frame on Examples is a detached copy of a component (Button), so no later change to the component reaches it"]);
}

// The house pageMarker is Unicode: "❖ États" sorts as États, not as "tats" (an ASCII class ate the É).
expect("the house page marker keeps an accented first letter",
  texts(checkFacts({ pages: pages("❖ INPUTS", "❖ États", "❖ Mono"), components: [] }, Object.assign({}, T, { pageMarker: "^[^\\p{L}\\p{N}_]+" }))).filter((x) => x.startsWith("page-order")), []);

console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
