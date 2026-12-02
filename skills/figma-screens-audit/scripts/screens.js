// figma-screens-audit — scripts/screens.js
// The Screens stage: each screen of a product file read by the composed-frame walk (figma-components-audit's
// FCA.composedFrame, handed in as FCA), and turned into candidates for Claude to judge. The body of a function of FCA;
// it returns its parts, so a runner walks the open file and a test calls the pure half on stand-in results.
//
//   pages()          the pages that hold screens: a page with no component of its own (a library's pages hold
//                    components, and their doc frames are not screens)
//   hasScreens()     whether any such page holds a screen (the stage's `screens` fact)
//   walk()           every screen on those pages, walked: [{ screen, id, page, result }]
//   candidatesOf(s)  one walked screen's candidates, in the audit's shape: { set, id, page, candidates: [...] }
//   run()            walk, then candidates for every screen with any: { audited, screens, pages }

// a list of layers is cut here, the count of the rest kept, so one screen's row stays readable
const LIST = 8;
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const listOf = (items) => items.slice(0, LIST).join("; ") + (items.length > LIST ? "; and " + (items.length - LIST) + " more" : "");
const SEV_ORDER = { error: 0, warning: 1, review: 2 };

async function pages() {
  await figma.loadAllPagesAsync();
  return figma.root.children.filter((p) => p.findAllWithCriteria({ types: ["COMPONENT", "COMPONENT_SET"] }).length === 0);
}

async function hasScreens() {
  return (await pages()).some((p) => FCA.screensIn(p.children).length > 0);
}

async function walk() {
  const out = [];
  // instance children Figma hides are never read: the walk skips hidden layers anyway, and this keeps a large file quick
  const was = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = true;
  try {
    for (const page of await pages())
      for (const s of FCA.screensIn(page.children)) out.push({ screen: s.name, id: s.id, page: page.name, result: await FCA.composedFrame(s) });
  } finally { figma.skipInvisibleInstanceChildren = was; }
  return out;
}

// One screen's candidates. A kind of defect is one candidate per screen, listing its layers; a component with
// guidelines in its description is one usage candidate, carrying them with what the screen shows of its use.
function candidatesOf({ screen, id, page, result }) {
  const f = result.findings || [];
  const out = [];
  const add = (rule, sev, hits, what, cost, advice) => {
    if (!hits.length) return;
    out.push({ sev, rule, key: rule + "|" + id, text: plural(hits.length, what[0], what[1]) + " on " + screen + ": " + listOf(hits) + ". " + cost, advice });
  };
  // a whole screen detached from a template was meant to be; a frame only named like a component may be the designer's own
  add("screen-detached", "warning", f.filter((x) => x.kind === "detached" && x.by === "figma" && !x.root).map((x) => x.path),
    ["detached copy of a component", "detached copies of components"], "Library updates never reach them.",
    "Swap each for an instance of its component, then set the same properties and overrides.");
  add("screen-orphan", "error", f.filter((x) => x.kind === "orphan").map((x) => x.path),
    ["instance whose component is missing", "instances whose component is missing"], "They no longer follow any library.",
    "Swap each for the library's current component.");
  add("screen-raw", "warning", f.filter((x) => x.kind === "raw" && x.type !== "TEXT").map((x) => x.path + " (" + x.type.toLowerCase() + ")"),
    ["layer drawn by hand", "layers drawn by hand"], "The library does not own them, so a change to it misses them.",
    "Use the library's component for each, or add the drawing to the library if it is new.");
  add("screen-text", "warning", f.filter((x) => x.kind === "raw" && x.type === "TEXT" && !x.styled).map((x) => x.path),
    ["text without a text style", "texts without a text style"], "A type change in the library misses them.",
    "Apply the library's text style each one is meant to be.");
  add("screen-unbound", "warning", f.filter((x) => x.kind === "unbound").map((x) => x.path + " " + x.prop),
    ["value not bound to a token", "values not bound to tokens"], "A theme or token change misses them.",
    "Bind each to its token: a colour variable or style, a spacing or radius variable.");
  const uses = Object.entries(result.uses || {});
  const placed = (name, u) => name + " ×" + u.count;
  for (const [name, u] of uses) {
    const g = FCA.guidelines(u.description);
    if (!g.usage.length && !g.dont.length) continue;
    const variants = Object.entries(u.variants || {}).map(([v, n]) => v + " ×" + n);
    const others = uses.filter(([n]) => n !== name).map(([n, x]) => placed(n, x));
    out.push({
      sev: "review", rule: "screen-usage", key: "screen-usage|" + id + "|" + name,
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

async function run() {
  const walked = await walk();
  return { audited: walked.map(candidatesOf).filter((s) => s.candidates.length), screens: walked.length, pages: new Set(walked.map((s) => s.page)).size };
}

return { pages, hasScreens, walk, candidatesOf, run };
