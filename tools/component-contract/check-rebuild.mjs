#!/usr/bin/env node
/*
 * Does each stored contract's stylesheet rebuild every variant it draws, and, on a fixed sample, does the check that
 * checks each case once find what checking every combination on its own finds?
 *
 *   node tools/component-contract/check-rebuild.mjs <components dir>     exit 0: every contract rebuilds; 1: one does
 *                                                                        not (or does not parse), each on its own line
 *
 * It reads one project's stored contracts, the project's own state, so bin/check runs it per project (s_rebuild) and a
 * red is judged against main's toolkit over the same store (project_bad): the same red there is the project's, a
 * warning naming it; red only here is this change's. One project's contract never turns test-to-code.mjs, and so every
 * toolkit land, red (toolkit-standard §D 6); test-to-code.mjs runs this script on stand-in stores.
 * A contract that crashes the rebuild or does not parse is a problem named, never "not read" and then a skip
 * (review, 2026-10-31).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { rulesOf, combinations, selfCheck, HOUSE } from './to-code.mjs';

const require = createRequire(import.meta.url);
const projects = require('../snapshot/projects.cjs');
// chosen 2026-12-11: the largest component whose every combination a rebuild check walks in seconds; a larger one is sampled by the round trip, not here
const EACH_MAX = 256;
const said = (list) => new Set(list.map((o) => JSON.stringify([o.when, o.part, o.property, o.want, o.got, o.except || null])));

/* One store: { stored, sampled, problems } */
export function checkStore(dir) {
  const out = { stored: 0, sampled: 0, problems: [] };
  const files = fs.readdirSync(dir).map((f) => [f, path.join(dir, f, 'contract.json')]).filter(([, file]) => fs.existsSync(file));
  const all = [];
  for (const [f, file] of files) {
    // (one that parses to no object, a half-written file, is named as one that does not parse: never a crash of the whole check)
    try { const c = JSON.parse(fs.readFileSync(file, 'utf8')); if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('not an object'); all.push([f, c]); } catch (e) { out.stored++; out.problems.push(`${f}: its contract does not parse (${e.message})`); }
  }
  // (each under its library's settings, recorded as officials(where).of records it)
  const settingsOf = projects.librarySettingsFor(dir);
  for (const [f, c] of all) projects.recordSettings(c, settingsOf(f));
  // (with the project's own components as the mains it places: an override inside one is checked as the sheet writes it)
  const mains = require('./derive.cjs').byComponentName(all.map(([, c]) => c));
  // and on a fixed sample, the check that checks each case once against every combination checked on its own, each
  // given the contract's rules less one (so both have something to find): the twenty with the most variants whose
  // combinations stay few enough to check one by one, and every twentieth of the rest by name
  const few = all.filter(([, c]) => { try { return combinations(c).length <= EACH_MAX; } catch { return false; } }).sort((x, y) => (y[1].variants || []).length - (x[1].variants || []).length || (x[0] < y[0] ? -1 : 1));
  const sample = new Set([...few.slice(0, 20), ...few.slice(20).sort((x, y) => (x[0] < y[0] ? -1 : 1)).filter((_, i) => i % 20 === 0)].map(([f]) => f));
  for (const [f, c] of all) {
    out.stored++;
    try {
      const { rules } = rulesOf(c, mains, settingsOf(f));
      if (selfCheck(c, rules, mains, settingsOf(f)).length) out.problems.push(`${f}: not rebuilt: its stylesheet does not rebuild every variant it draws`);
      if (!sample.has(f)) continue;
      out.sampled++;
      const less = rules.filter((_, i) => i !== Math.floor(rules.length / 2));
      const once = said(selfCheck(c, less, mains)), each = said(selfCheck(c, less, mains, HOUSE, null, { each: true }));
      if (once.size !== each.size || [...each].some((x) => !once.has(x))) out.problems.push(`${f}: checked once differs from each`);
    } catch (e) { out.problems.push(`${f}: the rebuild crashed (${String(e && e.message || e).split('\n')[0]})`); }
  }
  return out;
}

const self = (() => { try { return fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(process.argv[1]); } catch { return false; } })();
if (self) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) { console.error('usage: node tools/component-contract/check-rebuild.mjs <components dir>'); process.exit(2); }
  const r = checkStore(dir);
  for (const p of r.problems) console.log(p);
  if (!r.stored) console.log('skip: no stored contract in this store');
  else if (!r.sampled) console.log(`skip: none of the ${r.stored} stored contracts is small enough to check every combination of`);
  console.log(`${r.stored} contracts, ${r.sampled} sampled, ${r.problems.length} problems`);
  process.exit(r.problems.length ? 1 : 0);
}
