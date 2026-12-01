#!/usr/bin/env node
/*
 * Every component spec on disk is in the compact shape and round-trips.
 *
 *   node check-specs.cjs <components dir>
 *
 * The fixtures beside spec.cjs prove the rules; this proves the library. A
 * tree shape no fixture imagined arrives the first time a designer draws one,
 * and it arrives already written — so the file that would corrupt every diff
 * is on disk before anyone notices.
 *
 * Three assertions, which two projects had written as two checks: the spec is
 * stored as one default plus deltas (a writer that skipped compact leaves a
 * correct file and an unreadable diff); resolving and compacting reproduces
 * the file byte for byte, so the writer and the reader are one pair; and the
 * resolved trees survive a second round trip, so the deltas mean what they
 * say. One caught a shape the other would not have.
 */
const fs = require('fs');
const path = require('path');
const { compact, resolve } = require('./spec.cjs');
const contract = require('../component-contract/derive.cjs');
const { deriveOptionsFor } = require('./projects.cjs');

const canon = (o) => (Array.isArray(o) ? o.map(canon)
  : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, canon(o[k])])) : o);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

/* `only` (folder names) checks those folders alone, each held to every name the store holds as in a full run; `contracts`
   asks only whether each contract.json is what its spec derives today (no round trip, no rebuild of every variant):
   eval.mjs's staleContracts, which read the whole check for one of its findings, a third of a measure's run (2026-11-28). */
function checkSpecs(dir, { only = null, contracts = false } = {}) {
  const bad = [];
  let specs = 0, variants = 0, full = 0;
  const dirs = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
  // the names an instance can resolve to, as the store derives them (graph.cjs nameOf)
  const known = dirs.map((d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, d, 'figma.json'), 'utf8')).name; } catch { return null; } }).filter(Boolean);
  // the project's state axis and pointer states, as the snapshot router derives under them (deliver.cjs)
  const optionsOf = deriveOptionsFor(dir);
  for (const d of only ? dirs.filter((x) => only.includes(x)) : dirs) {
    const file = path.join(dir, d, 'figma.json');
    if (!fs.existsSync(file)) continue;
    const onDisk = JSON.parse(fs.readFileSync(file, 'utf8'));
    specs++;
    if ((onDisk.variants || []).length > 1 && !('default' in onDisk)) { bad.push(`${d}: stored in full, not as default + deltas — snapshot again`); continue; }
    // A spec that cannot be read at all is a finding about that spec, not the
    // end of the run: the next one may be the one that explains it.
    let resolved;
    try { resolved = resolve(onDisk); } catch (e) { bad.push(`${d}: ${e.message}`); continue; }
    variants += resolved.variants.length;
    full += 1 + (onDisk.variants || []).filter((v) => !('delta' in v)).length;
    if (!contracts && !same(compact(resolved), onDisk)) bad.push(`${d}: resolve → compact does not reproduce the file`);
    else if (!contracts && !same(resolve(compact(resolved)), resolved)) bad.push(`${d}: the resolved trees do not survive a second round trip`);
    // two variants of one name are one combination of props, which Figma marks as conflicting and a contract keyed by
    // props holds once: said by name and place, the library's to rename, whether or not a contract can be derived
    if (!contracts) {
      const at = (v) => (v.place ? `${v.place.x},${v.place.y}` : `#${resolved.variants.indexOf(v) + 1}`);
      const byName = new Map();
      for (const v of resolved.variants) byName.set(v.name, [...(byName.get(v.name) || []), v]);
      for (const [name, vs] of byName) if (vs.length > 1) bad.push(`${d}: ${vs.length} variants named "${name}" (at ${vs.map(at).join(' and ')}): Figma marks their props as conflicting and a contract holds one; the library's to rename one`);
    }
    // the contract beside it is what tools/component-contract derives from it, and rebuilds every variant
    const cf = path.join(dir, d, 'contract.json');
    let derived;
    try { derived = contract.derive(onDisk, known, optionsOf(d)); } catch (e) { bad.push(`${d}: no contract can be derived — ${e.message}`); continue; }
    if (!fs.existsSync(cf)) bad.push(`${d}: no contract.json beside the spec — snapshot again, or node tools/component-contract/write.cjs`);
    else if (!same(JSON.parse(fs.readFileSync(cf, 'utf8')), derived)) bad.push(`${d}: contract.json is not what the spec derives — snapshot again, or node tools/component-contract/write.cjs`);
    // (and whether what the spec derives rebuilds every variant, whatever the file beside it holds: a stale file never
    // hides a contract that cannot rebuild, 2026-12-01)
    if (!contracts) {
      // (a combination no walked tree measures, selfCheck's `unmeasured: ` lines, said on a line of its own: a failure,
      // never counted among the variants the contract does not rebuild)
      const all = contract.selfCheck(onDisk, derived, known, optionsOf(d)), gap = all.filter((x) => x.startsWith('unmeasured: ')), off = all.filter((x) => !x.startsWith('unmeasured: '));
      if (off.length) bad.push(`${d}: the contract does not rebuild ${off.length} variant(s), first ${off[0]}`);
      if (gap.length) bad.push(`${d}: unmeasured: ${gap.length} combination(s) no walked tree measures, first ${gap[0].slice('unmeasured: '.length)}`);
    }
  }
  return { specs, variants, full, bad };
}

/* A toolkit change that moves derive.cjs moves what every project's contract.json should hold, and a project's files
   move only as the toolkit's output (toolkit-standard §D 2): bin/land re-derives them after its push (land.mjs
   rederive). So a land's check holds a project's contracts to the change's derive or to its base's: `rederive` lists
   each folder whose contract.json is what the base's derive made of its spec and not what this tree's derive makes,
   the files the land rewrites; one that is neither (a hand edit, a store left stale, contracts pushed ahead of the
   land) stays in `bad`, as does every other finding. The base's derive runs from its own tools and standards, taken
   out with git archive, over the same folder under this tree's projects root. 2026-12-01: projects re-derived by hand
   and pushed before their land turned every other session's land red. */
const TOOLKIT = path.join(__dirname, '..', '..');
const STALE = /^(.+?): contract\.json is not what the spec derives/;
function againstBase(dir, base, { contracts = false, repo = TOOLKIT } = {}) {
  const r = checkSpecs(dir, { contracts });
  const stale = r.bad.map((b) => STALE.exec(b)).filter(Boolean).map((m) => m[1]);
  if (!stale.length) return { ...r, rederive: [] };
  const { execFileSync, spawnSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'check-specs-base-'));
  let then = null, why = null;
  try {
    const tar = path.join(tmp, 'base.tar');
    execFileSync('git', ['-C', repo, 'archive', `--output=${tar}`, base, 'tools', 'standards'], { stdio: 'ignore' });
    execFileSync('tar', ['-xf', tar, '-C', tmp], { stdio: 'ignore' });
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: require('./projects.cjs').root() };
    const code = 'const r = require(process.argv[1]).checkSpecs(process.argv[2], { contracts: true, only: JSON.parse(process.argv[3]) }); process.stdout.write(JSON.stringify(r.bad));';
    const c = spawnSync(process.execPath, ['-e', code, path.join(tmp, 'tools', 'snapshot', 'check-specs.cjs'), path.resolve(dir), JSON.stringify(stale)], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
    try { then = JSON.parse(c.stdout); } catch { why = (c.stderr || '').trim().split('\n').pop() || 'it gave no answer'; }
  } catch { why = 'git archive refused it'; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  if (!then) return { ...r, rederive: [], bad: [...r.bad, `the base ${base} could not be read (${why}): every contract not what this tree's derive makes stays red`] };
  // (an older base's check-specs may run whole: only its contract findings are read)
  const offThen = new Set(then.filter((b) => / contract\.json is not what the spec derives| no contract can be derived| no contract\.json beside/.test(b)).map((b) => b.split(': ')[0]));
  const rederive = stale.filter((d) => !offThen.has(d));
  const bad = r.bad.filter((b) => { const m = STALE.exec(b); return !m || offThen.has(m[1]); })
    .map((b) => { const m = STALE.exec(b); return m ? `${m[1]}: contract.json is what neither this tree's derive nor its base's (${base.slice(0, 9)}) makes of the spec: a hand edit, a store left stale, or contracts pushed ahead of the land; snapshot again, or node tools/component-contract/write.cjs` : b; });
  return { ...r, rederive, bad };
}

module.exports = { checkSpecs, againstBase };

if (require.main === module) {
  // --against <base>: the land's reading (againstBase); --json gives { specs, rederive, bad } for land.mjs, and
  // --contracts asks only of the contracts, as its post-push re-derive does
  const [dir, ...rest] = process.argv.slice(2);
  const opt = (k) => { const i = rest.indexOf(k); return i < 0 ? null : rest[i + 1]; };
  if (!dir || (rest.includes('--against') && !opt('--against'))) { console.error('usage: check-specs.cjs <components dir> [--against <base rev> [--label <project>] [--contracts] [--json]]'); process.exit(2); }
  const base = opt('--against');
  const { specs, variants, full, bad, rederive = [] } = base ? againstBase(path.resolve(dir), base, { contracts: rest.includes('--contracts') }) : checkSpecs(path.resolve(dir));
  if (rest.includes('--json')) { console.log(JSON.stringify({ specs, rederive, bad })); process.exit(!specs || bad.length ? 1 : 0); }
  console.log(`${specs} specs, ${variants} variants, ${full} full trees, the rest deltas`);
  if (rederive.length) console.log(`  re-derived at land: ${opt('--label') ? `${opt('--label')}: ` : ''}${rederive.join(', ')}`);
  // nothing read is not clean (code-standard 30): an empty or missing folder passed as "0 specs" (2026-10-31)
  if (!specs) { console.log(`  no spec in ${path.resolve(dir)}: nothing was checked`); process.exit(1); }
  if (bad.length) { console.log('  ' + bad.join('\n  ')); process.exit(1); }
}
