#!/usr/bin/env node
/*
 * Does every project's audit record hold a row for each major its change log's live grades raise?
 *
 *   node tools/figma-audit/check-breaking.mjs     exit 0: every record matches; 1: a mismatch, each on its own line
 *
 * The invariant `breaking.mjs` `unmatched` states, run over the projects' own data. It reads a project's live state,
 * so bin/check runs it as a warning, never a failure: a project that empties its audit record (a reset its maintainer
 * asked for) is behind until the service files its majors again, and that never blocks a toolkit land (report
 * 915ff0e1, 2026-12-04; toolkit-standard §D 6). test-breaking.mjs runs this script on a fixture root.
 * TOOLKIT_PROJECTS_ROOT moves the root, as for every contract read.
 */
import { createRequire } from "node:module";
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { breakingFindings, unmatched, libOfFor, OWNER } from "./breaking.mjs";

const contract = createRequire(import.meta.url)("../snapshot/projects.cjs");

export function compareProjects() {
  const list = contract.projects().list;
  const out = { lines: [], problems: [], skips: [], read: 0, compared: 0, projects: list.length };
  // no project at all (a fresh clone, CI): nothing to compare, said as a skip, never a pass
  if (!list.length) { out.skips.push("no project is registered, so no filed rows were compared with stored grades"); return out; }
  const noLog = [], noRecord = [], archived = [];
  for (const p of list) {
    const where = contract.layout(null, p.name);
    // an archived project (snapshot-standard 18) is no longer designed or built: a row it lacks is owed to nobody
    if (where && where.phaseStated === "archived") { archived.push(p.name); continue; }
    // a layout that does not resolve is a problem; a project with no change log yet is said, and not counted
    if (!where || where.error || !where.paths) { out.problems.push(`${p.name}: its layout does not resolve${where && where.error ? ` (${where.error})` : ""}`); continue; }
    if (!existsSync(where.paths.changes)) { noLog.push(p.name); continue; }
    // A project with no audit folder at all keeps no record (its audits are reported in the session only): said,
    // like no log. One whose folder is there but holds no record it can read is a problem below.
    const recs = contract.auditRecords(where);
    if (!recs.length || !existsSync(dirname(recs[0].path))) { noRecord.push(p.name); continue; }
    const records = new Map();
    for (const r of recs) if (existsSync(r.path)) records.set(r.key, JSON.parse(readFileSync(r.path, "utf8")));
    // A project whose records were not read compares nothing and would pass (round 3, S14): so each says what it
    // compared, and one that read no record is a problem.
    if (!records.size) out.problems.push(`${p.name}: no audit record read, so nothing was compared`);
    const log = JSON.parse(readFileSync(where.paths.changes, "utf8"));
    const lo = libOfFor(contract.entries(where.files && where.files.library), [...records.keys()].map((key) => ({ key })));
    const rows = [...records.values()].flatMap((r) => Object.values(r.rows || {}).filter((x) => x && x.owner === OWNER)).length;
    const code = contract.coded(where.phase);
    const raised = [...breakingFindings(log, { libOf: lo, code }).values()].flat().length;
    out.lines.push(`${p.name}: ${rows} router rows, ${raised} majors raised by live grades`);
    out.compared += rows + raised;
    out.problems.push(...unmatched(log, records, { libOf: lo, code }).map((m) => `${p.name}: ${m}`));
    out.read++;
  }
  if (out.read && !out.compared) out.problems.push(`${out.read} logs read and no row or raised major in any, so nothing was compared`);
  if (archived.length) out.skips.push(`archived, so its rows were not compared: ${archived.join(", ")}`);
  if (noLog.length) out.skips.push(`no change log yet in ${noLog.join(", ")}, so its rows were not compared`);
  if (noRecord.length) out.skips.push(`no audit record on disk in ${noRecord.join(", ")}, so nothing filed was compared`);
  return out;
}

const self = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (self) {
  const r = compareProjects();
  for (const l of r.lines) console.log(l);
  for (const s of r.skips) console.log("skip: " + s);
  for (const p of r.problems) console.log(p);
  if (r.projects) console.log(`${r.read} logs read, ${r.compared} rows and raised majors compared, ${r.problems.length} mismatched`);
  process.exit(r.problems.length ? 1 : 0);
}
