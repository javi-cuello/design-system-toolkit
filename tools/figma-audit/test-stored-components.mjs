// The components audit filed from a stored snapshot (stored-components.mjs → rows.mjs), on the skill's stored slice.
//   node tools/figma-audit/test-stored-components.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { storedComponentsPayload, fileStoredComponents, watchStore, ORIGIN } from "./stored-components.mjs";
import { applyRows } from "./rows.mjs";
import { findingOf } from "./stages.mjs";
const store = createRequire(import.meta.url)("../snapshot/store.cjs");

const here = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(here, "..", "..", "skills", "figma-components-audit", "tests", "fixtures", "stored-slice.json"), "utf8"));
let failed = 0, passed = 0;
function expect(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) passed++; else { failed++; console.log("FAIL " + name + "\n  got  " + JSON.stringify(got) + "\n  want " + JSON.stringify(want)); }
}
const NOW = "2026-12-04T12:00:00.000Z";
const settings = { tokens: FX.settings.tokens, optionOrder: FX.settings.optionOrder };
const p = await storedComponentsPayload({ specs: FX.specs, tokens: FX.tokens, fileKey: "K1", settings });

expect("the payload is the components audit's own, unjudged, a full run that names what it cannot see",
  [p.owner, p.origin, p.full, !!p.exhaustive, p.target, p.unseen.includes("structure|hidden")], ["figma-components-audit", ORIGIN, true, false, undefined, true]);
expect("its scope is every stored set, and its findings the scanner's candidates", [p.scope, p.findings.map((f) => f.where + " | " + f.key)],
  [["Button", "Icon button", "Spinner", "_Label"], ["_Label | properties|single-option|Size"]]);
expect("a finding carries the row's fields, its bucket from the skill's buckets.json", Object.keys(p.findings[0]).sort(),
  ["bucket", "check", "fix", "key", "node", "rec", "rule", "sev", "where"]);
expect("…mapped as a session's run maps it (stages.mjs findingOf), so `visible` no longer flips between the two",
  p.findings[0], findingOf({ set: "_Label", id: "4:1" }, { text: p.findings[0].check, key: p.findings[0].key, rule: p.findings[0].rule, sev: "warning", advice: p.findings[0].rec[0], visible: true },
    JSON.parse(readFileSync(join(here, "..", "..", "skills", "figma-project-audit", "scripts", "stages.json"), "utf8")).stages.find((x) => x.id === "components"),
    { rulesFile: JSON.parse(readFileSync(join(here, "..", "..", "skills", "figma-components-audit", "scanner", "buckets.json"), "utf8")) }));
expect("it says what the store holds of each set: the Icon layer hidden by default is not in it", [p.held.Button.includes("/Content/Label"), p.held.Button.includes("/Icon")], [true, false]);
expect("it carries no measures, so the live audit's stay the library's", "measures" in p, false);

// Filed into a record holding the live audit's rows
const rec = { rows: {}, libraries: { K1: { name: "Lib", metrics: {} } } };
const live = (where, key, rule, check) => ({ where, key, rule, check, fix: [check], rec: ["Fix it."] });
applyRows(rec, { owner: "figma-components-audit", fileKey: "K1", origin: "page-audit", full: false, findings: [
  live("Button", "structure|hidden|/Icon", "structure", "Icon is hidden in every variant"),
  live("Button", "states|State=Hover", "states", "State=Hover looks identical to its Rest sibling"),
  live("_Label", "properties|single-option|Size", "properties", 'Axis "Size" has one option ("md")'),
] }, NOW);
const out = applyRows(rec, p, NOW);
const by = (k) => Object.values(rec.rows).find((r) => r.key === k);
expect("a row the store still raises stays open, on the live row (no target)", [by("properties|single-option|Size").done, Object.keys(rec.rows).length], [false, 3]);
expect("a row it no longer raises closes", by("states|State=Hover").done, true);
expect("a row under an unseen family stays open", by("structure|hidden|/Icon").done, false);
expect("the writer accepted the payload whole", [out.refused || null, out.closed], [null, 1]);
{ const r2 = { rows: {} };
  const o2 = applyRows(r2, p, NOW);
  expect("into a record with no row for it, it creates none: a new finding waits for a judged run", [Object.keys(r2.rows).length, o2.waiting], [0, 1]); }

expect("a store with nothing of this file files nothing, never an empty full run",
  await storedComponentsPayload({ specs: [], tokens: FX.tokens, fileKey: "K1", settings }), null);

// What the run could not read is kept beside the rows, never lost on the way (toolkit-standard §D 15)
{ const U = { gaps: [{ at: "Button", kind: "variant", why: "not stored" }, { at: "_Label | x", kind: "check", why: "not kept" }], assisted: { parent: ["Spinner"] } };
  expect("the payload carries what the scan could not read", [Array.isArray(p.unstated && p.unstated.gaps), typeof (p.unstated && p.unstated.assisted)], [true, "object"]);
  const r3 = { rows: {}, libraries: { K1: { name: "Lib" } } }, o3 = applyRows(r3, { ...p, unstated: U }, NOW);
  expect("the record keeps it on its library, under the owner that filed it, and the answer counts it", [r3.libraries.K1.unstated, o3.gaps], [{ "figma-components-audit": { origin: ORIGIN, ...U } }, 2]);
  applyRows(r3, { owner: "figma-foundations-audit", target: "tokens", fileKey: "K1", findings: [] }, NOW);
  expect("a run that says nothing of its reading leaves it", r3.libraries.K1.unstated["figma-components-audit"].gaps.length, 2);
  const o4 = applyRows(r3, { ...p, unstated: { gaps: [], assisted: {} } }, NOW);
  expect("the next run's reading replaces it, none included", [r3.libraries.K1.unstated["figma-components-audit"].gaps, o4.gaps], [[], 0]);
  applyRows(r3, { ...p, unstated: U }, NOW); applyRows(r3, { ...p, scope: ["Button"], unstated: undefined }, NOW);
  expect("a full run of some sets that says nothing of its reading leaves them", r3.libraries.K1.unstated["figma-components-audit"].gaps.length, 2);
  for (const no of [{ scope: undefined }, { ran: undefined }, { full: false }, { scope: [] }]) applyRows(r3, { ...p, exhaustive: true, ...no, unstated: undefined }, NOW);
  expect("one refused as full, or that read nothing, leaves them too", r3.libraries.K1.unstated["figma-components-audit"].gaps.length, 2);
  applyRows(r3, { ...p, exhaustive: true, unstated: undefined }, NOW);
  expect("a run over the whole file that says nothing of its reading clears an older run's gaps", r3.libraries.K1.unstated, {});
  let refused = null; try { applyRows(r3, { ...p, unstated: ["a"] }, NOW); } catch (e) { refused = e.message; }
  expect("one with no list of gaps is refused", /unstated/.test(refused || ""), true); }

// The watch's filing: a scratch store, an in-memory record
{
  const dir = mkdtempSync(join(tmpdir(), "stored-components-"));
  const snap = join(dir, "snapshot"), comps = join(snap, "components");
  for (const sp of FX.specs) { mkdirSync(join(comps, sp.id.replace(":", "-")), { recursive: true }); writeFileSync(join(comps, sp.id.replace(":", "-"), "figma.json"), JSON.stringify(sp)); }
  const index = (meta) => JSON.stringify(Object.assign({ components: Object.fromEntries(FX.specs.map((sp) => [sp.id.replace(":", "-"), { name: sp.name, page: sp.page, file: "K1" }])) }, meta ? { _meta: meta } : {}));
  writeFileSync(join(snap, "index.json"), index());
  writeFileSync(join(snap, "tokens.json"), JSON.stringify(FX.tokens));
  const P = { index: join(snap, "index.json"), tokens: join(snap, "tokens.json"), components: comps };
  const records = {}, lines = [];
  let chain = Promise.resolve();
  const io = (over = {}) => Object.assign({ records: [{ key: "K2", roles: ["components"] }, { key: "K1", roles: ["components"] }, { key: "T", roles: ["tokens"] }],
    settings: () => settings, readSpec: store.readSpec, inOrder: (k, fn) => { const run = chain.then(fn); chain = run.catch(() => {}); return run; }, applyRows: async (d, pl) => applyRows(d, pl, NOW),
    readData: async (k) => records[k] || (records[k] = { rows: {} }), writeData: async () => {}, log: (l) => lines.push(l) }, over);
  records.K1 = { rows: {} };
  applyRows(records.K1, { owner: "figma-components-audit", fileKey: "K1", full: false, findings: [live("Button", "states|State=Hover", "states", "State=Hover looks identical")] }, NOW);
  // K2 fails on its own, K1 still files (K2 first, so a throw that escaped would stop K1)
  const r1 = await fileStoredComponents(P, io({ settings: (k) => { if (k === "K2") throw new Error("K2's settings are unreadable"); return settings; } }));
  expect("each components library is filed on its own; one failing stops only itself", r1.map((x) => [x.key, x.out ? "filed" : x.error || x.skipped]),
    [["K2", "K2's settings are unreadable"], ["K1", "filed"]]);
  expect("the watch's line says how many facts the store lacks", lines.some((l) => /facts? the store could not give/.test(l)), true);
  expect("…and the run closed K1's stale row", Object.values(records.K1.rows)[0].done, true);
  // the store is read inside the record's queue: a delivery that lands while a run waits is the one filed
  lines.length = 0;
  let release; const gate = new Promise((res) => (release = res));
  chain = gate;
  const pending = fileStoredComponents(P, io({ records: [{ key: "K1", roles: ["components"] }] }));
  writeFileSync(P.index, index({ audit: false }));
  release(); const r2 = await pending;
  expect("the store is read when the record's turn comes, never before: the newer delivery is what is filed", r2[0].skipped, "no audit asked");
  expect("a delivery that asked for no audit is skipped, said in one line", lines.filter((l) => /asked for no audit/.test(l)).length, 1);
  writeFileSync(P.index, index({ audit: true }));
  expect("…and one that asks for it, or says nothing, runs", [(await fileStoredComponents(P, io({ records: [{ key: "K1", roles: ["components"] }] })))[0].out ? "filed" : "not"], ["filed"]);
  // the watch: a store folder made after the service started is still watched
  const later = join(dir, "later");
  let fired = 0;
  const stop = watchStore(later, ["tokens.json"], () => fired++);
  // no fixed timer: the watch registers with the OS a moment after watch() returns, and a folder made before that is an event
  // the parent's watch never sees (seen under load). So the folder is made and removed again every 100 ms until the watch
  // fires, then the file written every 100 ms until the folder's own watch fires, each bounded at 15 s
  const until = async (done, step) => { for (let i = 0, end = Date.now() + 15000; !done() && Date.now() < end; i++) { step(i); await new Promise((r) => setTimeout(r, 100)); } };
  await until(() => fired >= 1, () => { rmSync(later, { recursive: true, force: true }); mkdirSync(later); });
  // (writing stopped, the count is read after a settle window: a folder that fires twice for one appearance shows as 2)
  const settle = () => new Promise((r) => setTimeout(r, 600));
  await settle();
  const seen = fired; fired = 0;
  await until(() => fired >= 1, (i) => writeFileSync(join(later, "tokens.json"), `{"n":${i}}`));
  stop();
  expect("a store folder made after the watch began is watched once it appears, and fires once for it", [seen, fired >= 1], [1, true]);
  rmSync(dir, { recursive: true, force: true });
}

console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
