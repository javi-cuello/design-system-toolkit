// figma-screens-audit — scripts/screens.js
// The Screens stage: each screen of a product file read by the composed-frame walk (figma-components-audit's
// FCA.composedFrame, handed in as FCA), and turned into candidates for the agent to judge. The body of a function of FCA;
// it returns its parts, so a runner walks the open file and a test calls the pure half on stand-in results.
//
//   pages(exempt)    the pages that hold screens: none in a library (a file with a component page: its other pages
//                    are its cover and docs), else every page but those `exempt` names (the project's exemptPages)
//   hasScreens(ex)   whether any such page holds a screen (the stage's `screens` fact), stopping at the first
//   covered(sel)     the screens a selection covers, as nodes: a selected screen, the screen a selected layer sits in,
//                    every screen in a selected section
//   selected(sel, exempt) of those, the ones this audit walks: { screens: [{ id, name }], dropped: [names on a page
//                    it does not read] }; none in a library, so a selected docs frame there scopes nothing
//   walk(exempt, only, sources) every screen on those pages (only those ids, when given), walked, what comes from outside
//                    the source library judged against `sources` (its published keys, { components, variables, styles }
//                    as arrays; none: only what is the file's own): { walked: [{ screen, id, page, pageId, result }], failed: [{ screen, id }] }
//   candidatesOf(s)  one walked screen's candidates, in the audit's shape: { set, id, page, candidates: [...] }
//   run(exempt, only, sources) walk, then candidates for every screen with any: { audited, screens, names, pages, failed }

// a list of layers is cut here, the count of the rest kept, so one screen's row stays readable
const LIST = 8;
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const listOf = (items) => items.slice(0, LIST).join("; ") + (items.length > LIST ? "; and " + (items.length - LIST) + " more" : "");
const SEV_ORDER = { error: 0, warning: 1, review: 2 };

// a component page holds a component or set at its top, or in a section there; one made inside a screen does not count
const holdsComponents = (nodes) => nodes.some((c) => c.type === "COMPONENT" || c.type === "COMPONENT_SET" || (c.type === "SECTION" && holdsComponents(c.children || [])));

async function pages(exempt) {
  await figma.loadAllPagesAsync();
  const all = figma.root.children;
  if (all.some((p) => holdsComponents(p.children))) return [];
  return all.filter((p) => !(exempt || []).includes(p.name));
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
async function walk(exempt, only, sources) {
  const walked = [], failed = [], ownOf = new Map(), mainNodes = new Map(), mainCache = new Map(), lookups = new Map(), keep = only && only.length ? new Set(only) : null;
  const sets = {};
  for (const k of ["components", "variables", "styles"]) if (sources && Array.isArray(sources[k])) sets[k] = new Set(sources[k]);
  const k = "skipInvisibleInstanceChildren", was = figma[k];
  figma[k] = false;
  try {
    for (const page of await pages(exempt))
      for (const s of FCA.screensIn(page.children)) {
        if (keep && !keep.has(s.id)) continue;
        // read before the walk: a node removed mid-run throws on any read, its name included
        const screen = s.name, id = s.id;
        try { walked.push({ screen, id, page: page.name, pageId: page.id, result: await FCA.composedFrame(s, undefined, { ownOf, mainNodes, mainCache, lookups, sources: sets, overrides: OVERRIDES }) }); }
        catch (e) { failed.push({ screen, id }); }
      }
  } finally { figma[k] = was; }
  return { walked, failed };
}

// One screen's candidates. A kind of defect is one candidate per screen, listing its layers; a component with
// guidelines in its description is one usage candidate, carrying them with what the screen shows of its use.
function candidatesOf({ screen, id, page, result }) {
  const f = result.findings || [];
  const out = [];
  // each defect row names its layers (up to eight) and carries every one's node id, so a fix reaches them all
  const add = (rule, sev, found, label, what, cost, advice) => {
    if (!found.length) return;
    const hits = found.map(label);
    out.push({ sev, rule, key: rule + "|" + id, text: plural(hits.length, what[0], what[1]) + " on " + screen + ": " + listOf(hits) + ". " + cost, advice, nodes: found.map((x) => x.id).filter(Boolean) });
  };
  // a whole screen detached from a template was meant to be; a frame only named like a component may be the designer's own
  add("screen-detached", "warning", f.filter((x) => x.kind === "detached" && x.by === "figma" && !x.root), (x) => x.path,
    ["detached copy of a component", "detached copies of components"], "Library updates never reach them.",
    "Swap each for an instance of its component, then set the same properties and overrides.");
  add("screen-orphan", "error", f.filter((x) => x.kind === "orphan"), (x) => x.path,
    ["instance whose component is missing", "instances whose component is missing"], "They no longer follow any library.",
    "Swap each for the library's current component.");
  // a group only holds layers, which are judged on their own; the shapes are what was drawn
  add("screen-raw", "warning", f.filter((x) => x.kind === "raw" && x.type !== "TEXT" && x.type !== "GROUP"), (x) => x.path + " (" + x.type.toLowerCase() + ")",
    ["layer drawn by hand", "layers drawn by hand"], "The library does not own them, so a change to it misses them.",
    "Use the library's component for each, or add the drawing to the library if it is new.");
  add("screen-text", "warning", f.filter((x) => x.kind === "raw" && x.type === "TEXT" && !x.styled), (x) => x.path,
    ["text without a text style", "texts without a text style"], "A type change in the library misses them.",
    "Apply the library's text style each one is meant to be.");
  // what a screen takes from outside its source library (report aab05a29): the file's own, then another library's
  const from = (x) => x.path + " (" + x.what + " " + x.name + ")";
  add("screen-local", "warning", f.filter((x) => x.kind === "local"), from,
    ["part that is the file's own", "parts that are the file's own"], "The library does not own them, so its changes miss them.",
    "Swap each for the source library's component, variable or text style of the same purpose, or add it to the library if it is new.");
  add("screen-foreign", "warning", f.filter((x) => x.kind === "foreign"), from,
    ["part from another library", "parts from another library"], "The source library does not own them, so its changes miss them.",
    "Swap each for the source library's own, or make that library a source if it is one. A part the source has since unpublished reads as another library's too: swap it for what replaced it.");
  // a change inside a placed component that none of its props sets (OVERRIDES, the test the screens draw keeps to): a
  // slot's content is the screen's own, never one
  add("screen-override", "warning", f.filter((x) => x.kind === "override"), (x) => x.path + (x.layer ? " > " + x.layer : "") + ": " + x.fields.join(", ") + ", not a prop",
    ["change inside a placed component that no property sets", "changes inside placed components that no property sets"], "A library update to those layers no longer reaches them.",
    "Reset each change to its component's, or make it through a property; where screens need it, add that property or a variant to the library.");
  add("screen-unbound", "warning", f.filter((x) => x.kind === "unbound"), (x) => x.path + " " + x.prop,
    ["value not bound to a token", "values not bound to tokens"], "A theme or token change misses them.",
    "Bind each to its token: a colour variable or style, a spacing or radius variable.");
  // in key order, so two components of one name keep their numbers from screen to screen and run to run
  const keys = Object.keys(result.uses || {}).sort(), uses = keys.map((k) => result.uses[k]);
  // two components of one name are told apart by a count, so neither row reads as the other's
  const named = (u) => u.name + (uses.filter((x) => x.name === u.name).length > 1 ? " #" + (uses.filter((x) => x.name === u.name).indexOf(u) + 1) : "");
  for (const u of uses) {
    const name = named(u);
    // each description read on its own, so one variant's heading never claims the next one's prose
    const parts = (u.descriptions || []).map(FCA.guidelines);
    const g = { usage: [...new Set(parts.flatMap((x) => x.usage))], dont: [...new Set(parts.flatMap((x) => x.dont))] };
    if (!g.usage.length && !g.dont.length) continue;
    const variants = Object.entries(u.variants || {}).map(([v, n]) => v + " ×" + n);
    const others = uses.filter((x) => x !== u).map((x) => named(x) + " ×" + x.count);
    out.push({
      sev: "review", rule: "screen-usage", key: "screen-usage|" + id + "|" + keys[uses.indexOf(u)],
      text: name + " is placed " + plural(u.count, "time", "times") + " on " + screen + (variants.length ? " (" + variants.join(", ") + ")" : "") + "."
        + (g.usage.length ? " Its description's Usage: " + g.usage.join("; ") + "." : "")
        + (g.dont.length ? " Its Don't: " + g.dont.join("; ") + "." : "")
        + (others.length ? " Also on the screen: " + listOf(others) + "." : ""),
      advice: "Keep this row only where the counts, variants or neighbours show one of these lines broken, and name the line.",
    });
  }
  out.sort((a, b) => SEV_ORDER[a.sev] - SEV_ORDER[b.sev]);
  return { set: screen, id, page, candidates: out };
}

async function run(exempt, only, sources) {
  const { walked, failed } = await walk(exempt, only, sources);
  return { audited: walked.map(candidatesOf).filter((s) => s.candidates.length), screens: walked.length, names: walked.map((s) => s.screen), pages: new Set(walked.map((s) => s.pageId)).size, failed };
}

return { pages, hasScreens, covered, selected, walk, candidatesOf, run };
