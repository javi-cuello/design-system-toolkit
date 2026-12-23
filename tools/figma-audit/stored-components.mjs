// @runs: tools/figma-audit/server.mjs, its snapshot watch: the components scan re-run from the stored snapshot.
/*
 * A components library's audit from its stored snapshot: the payload the
 * record's writer takes (rows.mjs applyRows), built from the specs and tokens
 * the store holds, and the watch's filing of it. The skill's own adapter
 * builds the scanner's facts (skills/figma-components-audit/scripts/from-snapshot.mjs);
 * this shapes its candidates into findings with the one mapping every runner
 * uses (stages.mjs findingOf).
 *
 * RAW CANDIDATES, NO JUDGE. The dashboard's Audit and a session pass the
 * scanner's candidates through a judgement against the project's rulings; this
 * does not, and says so (`unjudged`). So it updates and closes the rows a
 * judged run filed but never creates one: a new finding waits for a judged
 * run, since the judge may drop it. A full run, so a finding no longer raised
 * closes, except under the families the store cannot see (`unseen`) and on a
 * layer the store does not hold (`held`): the writer holds both. No measures:
 * the store keeps no hidden layer, so its counts are not the file's, and the
 * live audit's stay the library's.
 */
import { readFileSync, existsSync, watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { findingOf } from "./stages.mjs";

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
  const findings = scan.audited.flatMap((e) => e.candidates.map((c) => findingOf(e, c, stage, { rulesFile })));
  // A targeted or partial scan returns no measures, and closes nothing (as audit-session.mjs). Never `exhaustive`:
  // the store has no spec for an icon page's components, so a row on one is not a row on a component that is gone.
  return { owner: "figma-components-audit", fileKey, origin: ORIGIN, unjudged: true, full: !!scan.measures,
    scope: scan.audited.map((e) => e.set), ran: scan.ran, unseen: scan.unseen, held: scan.held, unstated: scan.unstated, findings };
}

/**
 * The watch's run: each routed components library, from the store, into its
 * record. `paths` the project's store paths (index, tokens, components);
 * `io` the service's record access: { records, settings, language, readSpec,
 * inOrder, readData, writeData, applyRows, log }.
 *
 * Each library is read and filed inside its record's queue, so two deliveries
 * close together file in order and the older store is never filed last; one
 * library failing stops only itself. A delivery that asked for no audit
 * (the store's index says `_meta.audit: false`, the plugin's "Update audit"
 * box left off) is skipped, said in one line.
 */
export async function fileStoredComponents(paths, io) {
  const P = paths || {};
  if (!P.index || !existsSync(P.index) || !P.tokens || !existsSync(P.tokens)) return [];
  const done = [];
  for (const r of io.records.filter((x) => (x.roles || []).includes("components"))) {
    try {
      await io.inOrder(r.key, async () => {
        const index = JSON.parse(await readFile(P.index, "utf8"));
        if (index._meta && index._meta.audit === false) { io.log(`the last delivery asked for no audit; ${r.key} not re-audited from the store`); done.push({ key: r.key, skipped: "no audit asked" }); return; }
        const tokens = JSON.parse(await readFile(P.tokens, "utf8"));
        const specs = Object.entries(index.components || {}).filter(([, e]) => e.file === r.key).map(([folder]) => io.readSpec(P.components, folder)).filter(Boolean);
        const payload = await storedComponentsPayload({ specs, tokens, fileKey: r.key, settings: io.settings(r.key) });
        if (!payload) { io.log(`nothing stored from ${r.key} yet`); done.push({ key: r.key, skipped: "nothing stored" }); return; }
        if (io.language) payload.language = io.language;
        const data = await io.readData(r.key);
        const out = await io.applyRows(data, payload);
        await io.writeData(data, r.key);
        io.log(`${payload.findings.length} raised from the store, ${out.updated} kept, ${out.closed} closed, ${out.waiting || 0} waiting for a judged run, ${out.gaps} fact${out.gaps === 1 ? "" : "s"} the store could not give, for ${r.key}`);
        done.push({ key: r.key, out });
      });
    } catch (e) { io.log(`${r.key}: ${e.message}`, true); done.push({ key: r.key, error: e.message }); }
  }
  return done;
}

/**
 * Calls `fire` when one of `names` changes in `dir`, `dir` included when it
 * does not exist yet: its parent is watched until it appears (a project's
 * first delivery makes the store's folder after the service started).
 * Returns a function that stops every watch it made.
 */
export function watchStore(dir, names, fire) {
  const want = new Set(names.map((n) => basename(n)));
  let w = null, waiting = null;
  const attach = () => { w = watch(dir, (_, name) => { if (want.has(String(name))) fire(); }); };
  if (existsSync(dir)) attach();
  else if (existsSync(dirname(dir))) {
    waiting = watch(dirname(dir), (_, name) => {
      if (w || String(name) !== basename(dir) || !existsSync(dir)) return;
      waiting.close(); waiting = null; attach(); fire();
    });
  }
  return () => { if (w) w.close(); if (waiting) waiting.close(); };
}
