// @runs: tools/figma-audit/server.mjs, its snapshot watch: the components scan re-run from the stored snapshot.
/*
 * A components library's audit from its stored snapshot: the payload the
 * record's writer takes (rows.mjs applyRows), built from the specs and tokens
 * the store holds. The skill's own adapter builds the scanner's facts
 * (skills/figma-components-audit/scripts/from-snapshot.mjs); this only shapes
 * its candidates into findings the way every runner does (audit-session.mjs).
 *
 * RAW CANDIDATES, NO JUDGE. The dashboard's Audit and a session pass the
 * scanner's candidates through a judgement against the project's rulings; this
 * files them as the scanner raised them, which is what `origin` says on a row
 * it mints. A full run, so a finding no longer raised closes, except under the
 * families the store cannot see (`unseen`, which the writer holds). No
 * measures: the store keeps no hidden layer, so its counts are not the file's,
 * and the live audit's stay the library's.
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { bucketFor } from "./stages.mjs";

const TOOLKIT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ORIGIN = "snapshot (unjudged)";

/**
 * `{ specs, tokens, fileKey, settings }` → the applyRows payload, or null
 * when the store holds nothing of this file to scan (an empty full run would
 * close every row). `specs` are resolved; `settings` the library's audit
 * settings (`tokens`, `optionOrder`).
 */
export async function storedComponentsPayload({ specs, tokens, fileKey, settings = {} }) {
  const pages = (((tokens || {})._meta || {}).sources || {})[fileKey]?.pages || ((tokens || {})._meta || {}).pages || [];
  if (!specs || !specs.length || !pages.length) return null;
  const { auditStored } = await import(join(TOOLKIT, "skills", "figma-components-audit", "scripts", "from-snapshot.mjs"));
  const scan = await auditStored({ pages, specs, tokens, fileKey }, settings.tokens || {}, settings.optionOrder || {});
  if (!scan.audited.length) return null;
  const stages = JSON.parse(readFileSync(join(TOOLKIT, "skills", "figma-project-audit", "scripts", "stages.json"), "utf8"));
  const stage = (stages.stages || stages).find((s) => s.id === "components");
  const rulesFile = JSON.parse(readFileSync(join(TOOLKIT, stage.buckets.from), "utf8"));
  const findings = scan.audited.flatMap((e) => e.candidates.map((c) => ({
    where: e.set, node: e.id || null, check: c.text, key: c.key, rule: c.rule, bucket: bucketFor(stage, c.rule, { rulesFile }),
    sev: c.sev === "error" ? "error" : c.sev === "preference" ? "pref" : "warn", visible: !!c.visible, fix: [c.text], rec: [c.advice] })));
  // A targeted or partial scan returns no measures, and closes nothing (as audit-session.mjs). Never `exhaustive`:
  // the store has no spec for an icon page's components, so a row on one is not a row on a component that is gone.
  return { owner: "figma-components-audit", fileKey, origin: ORIGIN, unjudged: true, full: !!scan.measures,
    scope: scan.audited.map((e) => e.set), ran: scan.ran, unseen: scan.unseen, findings };
}
