// figma-screens-audit — scripts/screens.js
// The Screens stage: each screen of a product file read by the composed-frame walk (figma-components-audit's
// FCA.composedFrame, handed in as FCA), and turned into candidates for the agent to judge. The body of a function of FCA
// and W (tools/shared/screens-walk.js: the pages, the walk, the judge, shared with figma-screens-repair); it returns its
// parts and W's, so a runner walks the open file and a test calls the pure half on stand-in results.
//
//   candidatesOf(s)  one walked screen's candidates, in the audit's shape: { set, id, page, candidates: [...] }
//   distinctOf(walked) the changes inside placed components as distinct changes (component, layer, field, from → to),
//                    each with its instance and screen counts: { changes, stale, counts }
//   missingLibraries(exempt, only, sources, walked) what the screens still use from a library not available to the
//                    file: { collections, components, unread? } with counts; components (the walk's `foreign`) only given `sources`
//   missingRows(found) those as the audit's rows (screen-missing-library)
//   run(exempt, only, sources, go) walk, then candidates for every screen with any: { audited, screens, names, pages, failed, distinct }

// a list of layers is cut here, the count of the rest kept, so one screen's row stays readable
const LIST = 8;
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const listOf = (items) => items.slice(0, LIST).join("; ") + (items.length > LIST ? "; and " + (items.length - LIST) + " more" : "");
const SEV_ORDER = { error: 0, warning: 1, review: 2 };

// One screen's candidates. A kind of defect is one candidate per screen, listing its layers; a component with
// guidelines in its description is one usage candidate, carrying them with what the screen shows of its use.
function candidatesOf({ screen, id, page, result, lost }) {
  const f = result.findings || [];
  const out = [];
  // (the judge's reset would drop what the screen placed in a slot of a nested component: what it drops, and sizes
  // around it, are not judged; the repair reverts the rest one by one, without a reset)
  if (lost) out.push({ sev: "warning", rule: "screen-reset-drops", key: "screen-reset-drops|" + id, text: "On " + screen + ", " + lost + ". Changes inside that content, and sizes and places on the screen, are not judged.",
    advice: "figma-screens-repair reverts this screen's other changes one by one, without a reset, and leaves the content and its listed touches as they are.", nodes: [] });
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
  // (each field with the main's value and the screen's, where they were read: a change is a value that differs; one
  // that could not be compared is counted in the row, never listed as one)
  const unread = f.filter((x) => x.kind === "override-unread").reduce((k, x) => k + x.fields.length, 0);
  const where = (x) => x.path + (x.layer ? " > " + x.layer : "");
  add("screen-override", "warning", f.filter((x) => x.kind === "override"), (x) => where(x) + ": " + x.fields.map((k) => k + (x.values && x.values[k] ? " (" + x.values[k][0] + " → " + x.values[k][1] + ")" : "")).join(", ") + ", not a prop",
    ["change inside a placed component that no property sets", "changes inside placed components that no property sets"], "A library update to those layers no longer reaches them." + (unread ? " " + plural(unread, "other listed change", "other listed changes") + " could not be judged by Figma's reset, so " + (unread === 1 ? "it is" : "they are") + " left out." : ""),
    "figma-screens-repair reverts each to what the component and its props give, and reports it, on the person's go. Where screens need the change, add a property or a variant to the library first.");
  // (listed fields Figma's own reset leaves as they are)
  add("screen-stale-override", "warning", f.filter((x) => x.kind === "stale"), (x) => where(x) + ": " + x.fields.join(", "),
    ["instance whose changes are all the same as its component's", "instances whose changes are all the same as their component's"],
    "Figma still lists those fields as changed, so a library update to them no longer reaches them.",
    "figma-screens-repair makes the same reset on the screen and reads it back; nothing it shows changes. A dry run comes first.");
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

// The changes inside placed components counted as distinct changes (OVERRIDES.distinctCount, the repair's counter
// too): `changes` (no property sets them) and `stale` (listed, the same as the component's, the repair's to reset).
function distinctOf(walked) {
  const changes = [], stale = [];
  for (const w of walked || []) for (const f of (w.result && w.result.findings) || []) {
    if (f.kind === "override") for (const fl of f.fields) { const v = (f.values || {})[fl] || ["?", "?"]; changes.push({ component: f.component, layer: f.layer, field: fl, from: v[0], to: v[1], screen: w.id }); }
    else if (f.kind === "stale") for (const c of f.changes || []) stale.push({ component: f.component, layer: c.layer, field: c.field, from: c.value, to: c.value, screen: w.id });
  }
  const c = OVERRIDES.distinctCount(changes), st = OVERRIDES.distinctCount(stale);
  const total = (xs) => xs.reduce((n, x) => n + x.instances, 0);
  return { changes: c, stale: st, counts: { changes: c.length, changeInstances: total(c), stale: st.length, staleInstances: total(st) } };
}

// Missing libraries, as Figma's Manage libraries shows them for the file: a library the screens still use that is not
// available to the file (typically a duplicate of the published library, which publishes nothing). Variables: one whose
// collection is none of the available libraries' collections, bound on a screen's layers (instances' own layers
// included), never one reached only through a library style (a published style holding a hidden variable is normal,
// and Figma carries it: the user, 2026-12-12); figma-variable-audit checks each component's links by key, this counts
// what the screens bind. Components: the walk's own `foreign` findings (one rule, FCA.composedFindings), counted by
// component, so only where the caller gave the source library's keys (`sources`, a session's --library).
// the components the walked screens place from another library, by name, with their uses: summed across parts by name
function foreignOf(walked) {
  const byName = {};
  for (const w of walked || []) for (const f of (w.result && w.result.findings) || []) if (f.kind === "foreign" && f.what === "component") byName[f.name] = (byName[f.name] || 0) + 1;
  return byName;
}
// `foreign`, given, is those counts from the parts of a run made one screen a call (session.mjs --file)
async function missingLibraries(exempt, only, sources, walked, foreign) {
  const byName = Object.entries(foreign || foreignOf(walked));
  const components = sources && Array.isArray(sources.components) ? byName.map(([name, uses]) => ({ name, uses })).sort((a, b) => b.uses - a.uses) : null;
  // (the run's one read of the available libraries, FCA.libraries: a failure is said, never thrown)
  const got = await FCA.libraries(undefined, figma);
  if (got.unread) return { unread: got.unread, collections: [], components };
  const collections = new Map((got.collections || []).map((c) => [c.key, c]));
  const aliases = (x, out = []) => { if (Array.isArray(x)) x.forEach((y) => aliases(y, out)); else if (x && typeof x === "object") { if (x.type === "VARIABLE_ALIAS" && typeof x.id === "string") out.push(x.id); else Object.values(x).forEach((y) => aliases(y, out)); } return out; };
  const bound = new Map(), keep = only && only.length ? new Set(only) : null;
  const was = figma.skipInvisibleInstanceChildren;
  figma.skipInvisibleInstanceChildren = false;
  try {
    for (const page of await W.pages(exempt)) for (const s of FCA.screensIn(page.children)) {
      if (keep && !keep.has(s.id)) continue;
      const stack = [s];
      while (stack.length) {
        const x = stack.pop();
        let bv = null; try { bv = x.boundVariables; } catch (e) { bv = null; }
        if (bv) for (const vid of aliases(bv)) bound.set(vid, (bound.get(vid) || 0) + 1);
        for (const c of x.children || []) stack.push(c);
      }
    }
  } finally { figma.skipInvisibleInstanceChildren = was; }
  const byCollection = new Map();
  for (const [vid, uses] of bound) {
    let v = null; try { v = await figma.variables.getVariableByIdAsync(vid); } catch (e) { v = null; }
    if (!v || v.remote === false) continue;
    let c = null; try { c = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId); } catch (e) { c = null; }
    if (c && collections.has(c.key)) continue;
    const name = (c && c.name) || "(a collection no longer readable)", key = (c && c.key) || v.variableCollectionId;
    if (!byCollection.has(key)) byCollection.set(key, { collection: name, variables: 0, uses: 0 });
    const g = byCollection.get(key); g.variables++; g.uses += uses;
  }
  return { collections: [...byCollection.values()].sort((a, b) => b.uses - a.uses), components };
}

// the missing library as the audit's rows: one per collection and per component it still lends the screens
function missingRows(found) {
  // (variables not judged where the libraries cannot be read: said in the run's `libraries`, never a row)
  if (!found) return [];
  const advice = "In Figma, Manage libraries → This file → Swap library, to the published library that holds the same collections and components; the repair does not script it.";
  return [
    ...(found.collections || []).map((c) => ({ sev: "warning", rule: "screen-missing-library", key: "screen-missing-library|collection|" + c.collection,
      text: "The variable collection " + c.collection + " comes from a library not available to this file: " + plural(c.variables, "variable", "variables") + ", bound " + plural(c.uses, "time", "times") + " on the screens.", advice })),
    ...(found.components || []).map((c) => ({ sev: "warning", rule: "screen-missing-library", key: "screen-missing-library|component|" + c.name,
      text: "The component " + c.name + " comes from a library not available to this file: " + plural(c.uses, "instance", "instances") + " on the screens.", advice })),
  ];
}

// One run over the screens. With `part` (one screen a call, session.mjs --file), the file-wide entry for missing
// libraries is left to the run's last call (libraries()), and the part says what that needs and what merges exactly:
// its pages by id, its foreign components by name.
async function run(exempt, only, sources, go, part) {
  const { walked, failed, swept, stopped } = await W.walk(exempt, only, sources, go);
  // (the file as a whole: one entry for what its screens take from a missing library)
  const libs = part ? null : await missingLibraries(exempt, only, sources, walked), missing = part ? [] : missingRows(libs);
  // (asked only where no screen was read: a component page added while the run read says nothing of the screens it read)
  const older = W.unmarked(), library = walked.length || failed.length ? null : await W.asLibrary();
  const audited = walked.map(candidatesOf).filter((s) => s.candidates.length);
  if (missing.length) audited.push({ set: "Missing libraries", id: "", page: "", candidates: missing });
  return { audited, screens: walked.length, names: walked.map((s) => s.screen), screenIds: walked.map((s) => s.id), pages: new Set(walked.map((s) => s.pageId)).size, ...(part && { pageIds: [...new Set(walked.map((s) => s.pageId))], foreign: foreignOf(walked) }), failed, ...(older && { olderPages: older }), ...(library && { notRead: library }), distinct: distinctOf(walked), overrides: stopped ? { stopped } : go ? { judged: true, swept } : { notRun: "the override check writes a throwaway clone of each screen, so it runs only with the person's go for this file" }, libraries: libs ? librariesSaid(libs) : null };
}

// what a run says of the libraries it read: one that could not be, and whether components were judged against sources
const librariesSaid = (libs) => ({ ...(libs.unread && { unread: libs.unread }), components: libs.components !== null });
// The last call of a run made one screen a call: the file-wide entry for what its screens take from a missing library,
// from the parts' foreign components, and what the run says of the libraries. → { entry (or null), libraries, notRead? }
async function libraries(exempt, sources, foreign) {
  const libs = await missingLibraries(exempt, null, sources, [], foreign), missing = missingRows(libs);
  const library = await W.asLibrary();
  return { ...(library && { notRead: library }), entry: missing.length ? { set: "Missing libraries", id: "", page: "", candidates: missing } : null, libraries: librariesSaid(libs) };
}

return { ...W, candidatesOf, distinctOf, missingLibraries, missingRows, run, libraries };
