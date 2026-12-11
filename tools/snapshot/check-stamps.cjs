#!/usr/bin/env node
/*
 * Does every note stamped with a rule in every project's change log have a graded change of that rule on its subject
 * in the same entry? The stamps were first made from the notes' wording, and 1,468 of them named a change the
 * detector does not give (round 3, S2).
 *
 *   node tools/snapshot/check-stamps.cjs     exit 0: every stamp has its graded change; 1: a problem, each on its own line
 *
 * It reads each project's stored change log, its own state (a layout that does not resolve, a log with stamps no grade
 * gives), so bin/check runs it as a warning, never a failure: one project's state never blocks a toolkit land
 * (toolkit-standard §D 6). test-changes.cjs runs this script on a fixture root. TOOLKIT_PROJECTS_ROOT moves the root,
 * as for every contract read.
 */
'use strict';
const fs = require('node:fs');
const store = require('./store.cjs');
const contract = require('./projects.cjs');

function checkProjects() {
  const list = contract.projects().list;
  const out = { lines: [], problems: [], skips: [], logs: 0, stamped: 0 };
  // no project at all (a fresh clone, CI): nothing to read, said as a skip, never a pass
  if (!list.length) { out.skips.push('no project is registered, so no change log was read'); return out; }
  const noLog = [];
  for (const p of list) {
    const w = contract.layout(null, p.name);
    // a layout that does not resolve is a problem; a project with no change log yet is said, and not counted
    if (!w || w.error || !w.paths) { out.problems.push(`${p.name}: its layout does not resolve${w && w.error ? ` (${w.error})` : ''}`); continue; }
    if (!fs.existsSync(w.paths.changes)) { noLog.push(p.name); continue; }
    out.logs++;
    let stamped = 0, bad = 0;
    for (const o of store.readChanges(w.paths.changes)) {
      const has = new Set(((o.grade && o.grade.changes) || []).map((x) => `${x.rule}\u0000${x.subject}`));
      const c = o.components || {};
      const notes = [...Object.entries(c.detail || {}).flatMap(([f, ns]) => (ns || []).map((n) => [f, n])), ...(c.renamed || []).flatMap((r) => (r.notes || []).map((n) => [r.folder, n]))];
      for (const [f, n] of notes) {
        if (!n || !n.rule) continue;
        stamped++;
        if (!has.has(`${n.rule}\u0000${f}`) && ++bad <= 10) out.problems.push(`${p.name} ${o.at} ${f}: "${n.what}" stamped ${n.rule}, with no graded change of that rule`);
      }
    }
    if (bad > 10) out.problems.push(`${p.name}: and ${bad - 10} more stamped notes with no graded change of their rule`);
    out.lines.push(`   ${p.name}: ${stamped} stamped notes, ${bad} with no graded change`);
    out.stamped += stamped;
  }
  // a run that read logs and found no stamp compared nothing: said as a problem, never a pass
  if (out.logs && !out.stamped) out.problems.push(`${out.logs} logs read and no stamped note in any, so nothing was compared`);
  if (noLog.length) out.skips.push(`no change log yet in ${noLog.join(', ')}`);
  return out;
}

module.exports = { checkProjects };

if (require.main === module) {
  const r = checkProjects();
  for (const l of r.lines) console.log(l);
  for (const s of r.skips) console.log('skip: ' + s);
  for (const p of r.problems) console.log(p);
  console.log(`${r.logs} logs read, ${r.stamped} stamped notes, ${r.problems.length} problems`);
  process.exit(r.problems.length ? 1 : 0);
}
