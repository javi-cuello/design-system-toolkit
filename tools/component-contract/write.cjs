#!/usr/bin/env node
/*
 * Write every component's contract beside its stored spec, the way the
 * snapshot router does on every library snapshot (store.cjs). For a store
 * whose specs predate contracts (after a change to derive.cjs, bin/land runs
 * it over every project once the change is on main: never ahead of it):
 *
 *   node tools/component-contract/write.cjs <components dir> [--only <folder>…]
 *
 * --only writes those folders' contracts alone (bin/land's: the ones a landing
 * re-derives, never a contract the check found neither derive made).
 * Writes only what changed, and says how many; a spec that cannot be
 * derived is named and exits 1. What a person typed into a stored contract
 * that no reading of Figma says (a code-only prop, a Figma-only mark) is kept
 * (stated.mjs rederived); where the drawing now leaves it no place, that
 * contract is left as it is, named with the list, and exits 1.
 */
const fs = require('fs');
const path = require('path');
const { derive } = require('./derive.cjs');
const { rederived } = require('./stated.mjs');
const { deriveOptionsFor, storeLibraries, HOME } = require('../snapshot/projects.cjs');

// a crash is an error (2), never a component not derived (1): measure.mjs tells the two apart by it
process.on('uncaughtException', (e) => { console.error(`write.cjs: ${e && e.stack || e}`); process.exit(2); });
const dir = process.argv[2];
const only = process.argv[3] === '--only' ? new Set(process.argv.slice(4)) : null;
if (!dir || !fs.existsSync(dir) || (process.argv[3] && !only?.size)) { console.error('usage: write.cjs <components dir> [--only <folder>…]'); process.exit(2); }
// a project's store that no project under this projects root registers: derived here, it would take the house's state
// axis and pointer states, not its project's, and every state prop would lose its role. Said, with the root to run under.
const segs = path.resolve(dir).split(path.sep), at = segs.lastIndexOf(HOME);
if (at > 1 && !storeLibraries(dir)) {
  const other = segs.slice(0, at - 1).join(path.sep);
  console.error(`no project under this projects root registers ${dir}: run TOOLKIT_PROJECTS_ROOT=${other} node tools/component-contract/write.cjs ${dir}`);
  process.exit(2);
}
// a toolkit branch writes no real project's contracts (shared/trial.cjs): bin/land's re-derive runs from main
require('../shared/trial.cjs').refuseProjectWrite(path.resolve(dir));
let written = 0, same = 0;
const bad = [], left = [];
// the project's state axis and pointer states, as the snapshot router derives under them
const optionsOf = deriveOptionsFor(dir);
const known = fs.readdirSync(dir).map((d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, d, 'figma.json'), 'utf8')).name; } catch { return null; } }).filter(Boolean);
for (const d of fs.readdirSync(dir).sort()) {
  if (only && !only.has(d)) continue;
  const spec = path.join(dir, d, 'figma.json');
  if (!fs.existsSync(spec)) continue;
  const file = path.join(dir, d, 'contract.json');
  let text;
  try {
    const now = derive(JSON.parse(fs.readFileSync(spec, 'utf8')), known, optionsOf(d));
    let was = null; try { was = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* none stored, or no JSON: nothing of a person's to read */ }
    const r = rederived(was, now);
    if (r.conflicts.length) { bad.push(`${d}: not written, what a person typed into its contract.json has no place in what is drawn now: ${r.conflicts.join('; ')}`); continue; }
    if (r.left.length) left.push(`${d}: ${r.left.join('; ')}`);
    text = JSON.stringify(r.contract, null, 2) + '\n';
  } catch (e) { bad.push(`${d}: ${e.message}`); continue; }
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) { same++; continue; }
  fs.writeFileSync(file, text);
  written++;
}
console.log(`contracts: ${written} written, ${same} unchanged${bad.length ? `, ${bad.length} not derived` : ''}`);
for (const b of bad) console.log(`  ${b}`);
if (left.length) console.log(`not kept, a person's or an older derive's, which nothing tells apart (a project's own goes in its official contract, official.mjs):\n${left.map((l) => `  ${l}`).join('\n')}`);
process.exit(bad.length ? 1 : 0);
