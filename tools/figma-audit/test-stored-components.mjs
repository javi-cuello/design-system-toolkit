// The components audit filed from a stored snapshot (stored-components.mjs → rows.mjs), on the skill's stored slice.
//   node tools/figma-audit/test-stored-components.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { storedComponentsPayload, ORIGIN } from "./stored-components.mjs";
import { applyRows } from "./rows.mjs";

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
  ["bucket", "check", "fix", "key", "node", "rec", "rule", "sev", "visible", "where"]);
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
  applyRows(r2, Object.assign({}, p, { findings: p.findings }), NOW);
  expect("a row it mints says it is unjudged", Object.values(r2.rows)[0].origin, ORIGIN); }

expect("a store with nothing of this file files nothing, never an empty full run",
  await storedComponentsPayload({ specs: [], tokens: FX.tokens, fileKey: "K1", settings }), null);

console.log((failed ? "FAIL" : "pass") + " — " + passed + " of " + (passed + failed) + " assertions");
process.exit(failed ? 1 : 0);
