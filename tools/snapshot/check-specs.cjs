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

/* Whether a stored contract is what its spec derives, with what a person typed into it that no reading says (stated.mjs). */
const isDerived = (stored, derived) => { if (same(stored, derived)) return true; const r = require('../component-contract/stated.mjs').rederived(stored, derived); return !r.conflicts.length && same(stored, r.contract); };

/* `only` (folder names) checks those folders alone, each held to every name the store holds as in a full run; `contracts`
   asks only whether each contract.json is what its spec derives today (no round trip, no rebuild of every variant):
   eval.mjs's staleContracts, which read the whole check for one of its findings, a third of a measure's run (2026-11-28). */
function checkSpecs(dir, { only = null, contracts = false } = {}) {
  // `stale`: each folder whose contract.json is not what its spec derives, with its line in `bad` (againstBase's)
  const bad = [], stale = [], core = [];
  // `core`: the findings a --contracts run makes too, each also in `bad` (what againstBase keeps for land to reuse)
  const both = (l) => { bad.push(l); core.push(l); };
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
    if ((onDisk.variants || []).length > 1 && !('default' in onDisk)) { both(`${d}: stored in full, not as default + deltas — snapshot again`); continue; }
    // A spec that cannot be read at all is a finding about that spec, not the
    // end of the run: the next one may be the one that explains it.
    let resolved;
    try { resolved = resolve(onDisk); } catch (e) { both(`${d}: ${e.message}`); continue; }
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
    try { derived = contract.derive(onDisk, known, optionsOf(d)); } catch (e) { both(`${d}: no contract can be derived — ${e.message}`); continue; }
    if (!fs.existsSync(cf)) both(`${d}: no contract.json beside the spec — snapshot again, or node tools/component-contract/write.cjs`);
    else if (!isDerived(JSON.parse(fs.readFileSync(cf, 'utf8')), derived)) { const line = `${d}: contract.json is not what the spec derives — snapshot again, or node tools/component-contract/write.cjs`; both(line); stale.push({ folder: d, line }); }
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
  return { specs, variants, full, bad, stale, core };
}

/* A toolkit change that moves derive.cjs moves what every project's contract.json should hold, and a project's files
   move only as the toolkit's output (toolkit-standard §D 2): bin/land re-derives them after its push
   (land-projects.mjs rederive). So a land's check holds a project's contracts to the change's derive or to its base's: `rederive` lists
   each folder whose contract.json is what the base's own derive makes of its spec (each compared, never inferred from
   a check that said nothing) and not what this tree's derive makes: the files the land rewrites. One that is neither
   stays in `bad`, named as origin/main's derive's where that made it (a branch to rebase), else as a hand edit, a
   store left stale or contracts pushed ahead of the land; so does every other finding, and a base that cannot be read
   leaves them all red. The base's tools and standards are taken out once per commit, kept by sha
   (TOOLKIT_CHECK_SPECS_CACHE, else the temp folder), and its derive and deriveOptionsFor run in one child for every
   store asked of, under this tree's projects root. Each reading, bin/check's full one included, is kept for six hours
   by everything it read (this tree's derive inputs and this file, the base, the projects root, the store's files and
   what its derive options read beside it), and a --contracts reading takes a kept one: land's re-derive after its
   push reuses its check's, where the check ran on that store.
   2026-12-01: projects re-derived by hand and pushed before their land turned every other session's land red. */
const TOOLKIT = path.join(__dirname, '..', '..');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
// (its own folder under the temp folder, never the measuring lock's: steps beside each other share it safely, a base
// tree taken out by rename and a kept reading that does not parse read again)
const specsCache = () => process.env.TOOLKIT_CHECK_SPECS_CACHE || path.join(require('os').tmpdir(), 'toolkit-check-specs');
const DAY = 24 * 3600 * 1000, KEPT = 6 * 3600 * 1000; // KEPT: a kept reading is reused for 6 h, chosen, no measure recorded
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }).trim();
const isSha = (x) => /^[0-9a-f]{40}$/.test(x || '');
const shaOf = (repo, rev) => { if (isSha(rev)) return rev; try { return run('git', ['-C', repo, 'rev-parse', '--verify', '-q', `${rev}^{commit}`]); } catch { return null; } };
const sha1 = (x) => crypto.createHash('sha1').update(x).digest('hex');
function prune(dir, keep) {
  let names = []; try { names = fs.readdirSync(dir); } catch { return; }
  for (const n of names) { const p = path.join(dir, n); try { if (p !== keep && fs.statSync(p).mtimeMs < Date.now() - DAY) fs.rmSync(p, { recursive: true, force: true }); } catch { /* gone */ } }
}

/* The files this tree's derive reads, relative to the toolkit: derive.cjs's import closure (projects.cjs, whose
   deriveOptionsFor every writer reads, among them) and the standards' settings files (read by path, not import).
   land-projects.mjs asks the landed tree for them (--inputs) to know whether a landing moved a contract, and names them. */
function deriveInputs(top = TOOLKIT) {
  const { importClosure } = require('../shared/import-closure.mjs');
  const entries = [path.join(top, 'tools', 'component-contract', 'derive.cjs')];
  let settings = []; try { settings = fs.readdirSync(path.join(top, 'standards')).filter((f) => f.endsWith('.json')).map((f) => path.join(top, 'standards', f)); } catch { /* none */ }
  return [...new Set([...importClosure(entries), ...settings])].map((f) => path.relative(top, f)).sort();
}

/* A commit's tools and standards, taken out once and kept by its sha; a day unused, removed. */
function treeAt(repo, sha) {
  const root = path.join(specsCache(), 'trees'), dir = path.join(root, sha);
  if (fs.existsSync(path.join(dir, '.whole'))) { try { fs.utimesSync(dir, new Date(), new Date()); } catch { /* read-only */ } return dir; }
  fs.mkdirSync(root, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(root, `.${sha.slice(0, 9)}-`));
  try {
    const tar = path.join(tmp, 'base.tar');
    run('git', ['-C', repo, 'archive', `--output=${tar}`, sha, 'tools', 'standards']);
    run('tar', ['-xf', tar, '-C', tmp]);
    fs.rmSync(tar);
    fs.writeFileSync(path.join(tmp, '.whole'), '');
    // (another run that took it out first keeps its copy)
    try { fs.renameSync(tmp, dir); } catch { fs.rmSync(tmp, { recursive: true, force: true }); }
  } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
  prune(root, dir);
  return dir;
}

/* What a commit's own derive makes of the named folders of each store, { [dir]: { [folder]: contract | { __error } } },
   in one child, or { why } when it cannot be had. */
const AT_DERIVE = `const fs = require('fs'), path = require('path');
const [tree, wanted, out] = process.argv.slice(1);
const { derive } = require(path.join(tree, 'tools', 'component-contract', 'derive.cjs'));
const { deriveOptionsFor } = require(path.join(tree, 'tools', 'snapshot', 'projects.cjs'));
const res = {};
for (const [dir, folders] of Object.entries(JSON.parse(wanted))) {
  const names = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const known = names.map((d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, d, 'figma.json'), 'utf8')).name; } catch { return null; } }).filter(Boolean);
  const optionsOf = deriveOptionsFor(dir);
  res[dir] = {};
  for (const d of folders) { try { res[dir][d] = derive(JSON.parse(fs.readFileSync(path.join(dir, d, 'figma.json'), 'utf8')), known, optionsOf(d)); } catch (e) { res[dir][d] = { __error: String(e && e.message) }; } }
}
fs.writeFileSync(out, JSON.stringify(res));`;
function derivedAt(repo, sha, wanted) {
  const ms = +process.env.TOOLKIT_DERIVE_AT_MS || 600000; // (the variable is the tests')
  let tree; try { tree = treeAt(repo, sha); } catch (e) { return { why: `git archive refused it: ${String(e.stderr || e.message).trim().split('\n').pop()}` }; }
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'check-specs-at-')), out = path.join(tmp, 'derived.json');
  try {
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: require('./projects.cjs').root() };
    const c = spawnSync(process.execPath, ['-e', AT_DERIVE, tree, JSON.stringify(wanted), out], { encoding: 'utf8', env, timeout: ms, maxBuffer: 1 << 26 });
    try { return { derived: JSON.parse(fs.readFileSync(out, 'utf8')) }; } catch { return { why: c.error ? (c.error.code === 'ETIMEDOUT' ? `its derive ran over ${ms / 1000} s and was stopped` : c.error.message) : (c.stderr || '').trim().split('\n').pop() || 'its derive gave no answer' }; }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/* Everything a store's contracts are derived from, on disk, and where: the projects root they are resolved under, each
   folder's spec and contract, and what deriveOptionsFor reads beside them (projects.cjs storeLibraries: the context
   document, the store's index, its tokens and their dtcg files; a store no project registers, the tokens.json and
   dtcg/ beside it). */
function storePrint(at) {
  // (by its real path: one store reached through a link is one reading)
  const dir = (() => { try { return fs.realpathSync(at); } catch { return at; } })();
  const projects = require('./projects.cjs');
  const h = crypto.createHash('sha1');
  h.update(String(projects.root()));
  const add = (f) => { h.update(f || '\0nothing'); try { h.update(fs.readFileSync(f)); } catch { h.update('\0none'); } };
  const addDir = (d) => { let names = []; try { names = fs.readdirSync(d).sort(); } catch { h.update(`${d}\0none`); } for (const n of names) add(path.join(d, n)); };
  for (const d of fs.readdirSync(dir).sort()) for (const f of ['figma.json', 'contract.json']) add(path.join(dir, d, f));
  let of = null; try { of = projects.storeLibraries(at); } catch { /* read as unregistered */ }
  if (of) { add(of.doc); add(of.index); add(of.snapshotTokens); if (of.dtcg) addDir(of.dtcg); }
  else { add(path.join(dir, '..', 'tokens.json')); addDir(path.join(dir, '..', 'dtcg')); }
  return h.digest('hex');
}

const STALE_WHY = (folder, base) => `${folder}: contract.json is what neither this tree's derive nor its base's (${base.slice(0, 9)}) makes of the spec: a hand edit, a store left stale, or contracts pushed ahead of the land; snapshot again, or node tools/component-contract/write.cjs`;
const MAIN_WHY = (folder) => `${folder}: contract.json was made by origin/main's derive, not this change's base's: rebase on origin/main`;
/* `dirs`, one store or an array of them ({ [dir]: result } then); `main`, the commit whose derive names a contract a
   rebase would settle (origin/main). */
function againstBase(dirs, base, { contracts = false, repo = TOOLKIT, main = 'origin/main' } = {}) {
  const list = [].concat(dirs).map((d) => path.resolve(d));
  const baseSha = shaOf(repo, base);
  const inputs = (() => { try { return sha1([...deriveInputs(), 'tools/snapshot/check-specs.cjs'].map((f) => f + '\0' + fs.readFileSync(path.join(TOOLKIT, f), 'utf8')).join('\0')); } catch { return null; } })();
  const memoOf = (dir) => (baseSha && inputs ? path.join(specsCache(), 'results', `${sha1(JSON.stringify([inputs, baseSha, (() => { try { return fs.realpathSync(dir); } catch { return dir; } })(), storePrint(dir)]))}.json`) : null);
  const res = {}, wanted = {};
  for (const dir of list) {
    const memo = memoOf(dir);
    if (memo && contracts) { try { if (fs.statSync(memo).mtimeMs > Date.now() - KEPT) { res[dir] = { ...JSON.parse(fs.readFileSync(memo, 'utf8')), reused: true }; continue; } } catch { /* none kept */ } }
    const r = checkSpecs(dir, { contracts });
    res[dir] = { ...r, rederive: [], memo };
    if (r.stale.length) wanted[dir] = r.stale.map((s) => s.folder);
  }
  const disk = (dir, d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, d, 'contract.json'), 'utf8')); } catch { return undefined; } };
  const made = (at, dir, d) => { const x = at && at[dir] && at[dir][d]; return !!x && !('__error' in x) && isDerived(disk(dir, d), x); };
  const at = Object.keys(wanted).length ? (baseSha ? derivedAt(repo, baseSha, wanted) : { why: `${base} is no commit here` }) : {};
  const rest = {};
  for (const [dir, folders] of Object.entries(wanted)) {
    const r = res[dir];
    if (!at.derived) { r.none = `the base ${base} could not be read (${at.why})`; r.bad.push(`no answer: ${r.none}: every contract not what this tree's derive makes stays red`); continue; }
    r.rederive = folders.filter((d) => made(at.derived, dir, d));
    const left = folders.filter((d) => !r.rederive.includes(d));
    if (left.length) rest[dir] = left;
  }
  // what a rebase would settle, named so: only where origin/main is another commit than the base
  const mainSha = Object.keys(rest).length ? shaOf(repo, main) : null;
  const { derived: byMain, why: unasked } = mainSha && mainSha !== baseSha ? derivedAt(repo, mainSha, rest) : {};
  for (const dir of Object.keys(wanted)) {
    const r = res[dir];
    if (!at.derived) continue;
    const swap = (l) => { const s = r.stale.find((x) => x.line === l); return !s ? l : r.rederive.includes(s.folder) ? null : made(byMain, dir, s.folder) ? MAIN_WHY(s.folder) : STALE_WHY(s.folder, baseSha) + (unasked ? `; no answer from origin/main's derive (${unasked})` : ''); };
    r.bad = r.bad.map(swap).filter(Boolean);
    r.core = r.core.map(swap).filter(Boolean);
  }
  for (const dir of list) {
    const r = res[dir];
    // (kept only when each derive it asked answered: a reading with no answer is never reused)
    if (r.memo && (!wanted[dir] || at.derived) && !(rest[dir] && unasked)) {
      try { fs.mkdirSync(path.dirname(r.memo), { recursive: true }); fs.writeFileSync(r.memo, JSON.stringify({ specs: r.specs, variants: r.variants, full: r.full, rederive: r.rederive, bad: r.core, core: r.core, stale: [] })); prune(path.dirname(r.memo)); } catch { /* kept nowhere: read again next time */ }
    }
    delete r.memo;
  }
  return Array.isArray(dirs) ? res : res[list[0]];
}

/* Each store's contracts re-derived under `base`'s derive, by the base's own write.cjs (the one writer of a contract,
   taken out with its tools, treeAt), into a land's frozen reference copies alone (shared/trial.cjs freeze), which no
   land's push re-derives as it does a live project's (land-projects.mjs rederive), held to the land's base the same way, so a
   derive change landed is never red on them at every land after (PS2). `root`, the frozen root, must lie in the frozen
   copies' folder (trial.cjs judgedDir) and hold every store: anything else is refused, nothing written (a store a
   TOOLKIT_WORKTREE pointed at a live worktree among them). A spec the base cannot derive keeps its contract, for the
   check to say. { written: ['<dir>/<folder>'] } or { why }. */
function rederiveAt(dirs, base, { repo = TOOLKIT, root = process.env.TOOLKIT_PROJECTS_ROOT } = {}) {
  const T = require('../shared/trial.cjs');
  if (!root || !T.inside(T.judgedDir(), root) || T.real(root) === T.real(T.judgedDir())) return { why: `refused: ${root || 'no root'} is not a frozen root in ${T.judgedDir()}` };
  const out = dirs.map((x) => path.resolve(x)).filter((d) => !T.inside(root, d));
  if (out.length) return { why: `refused: ${out.join(', ')} lies outside the frozen root ${root}` };
  const sha = shaOf(repo, base);
  if (!sha) return { why: `${base} is no commit here` };
  let tree; try { tree = treeAt(repo, sha); } catch (e) { return { why: `git archive refused it: ${String(e.stderr || e.message).trim().split('\n').pop()}` }; }
  const write = path.join(tree, 'tools', 'component-contract', 'write.cjs');
  if (!fs.existsSync(write)) return { why: `${base} has no component-contract/write.cjs` };
  // (the write guard allowed this one repo alone, the frozen root, which no real project is: trial.cjs TOOLKIT_WRITE_REPO)
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_WRITE_REPO: root };
  delete env.TOOLKIT_WORKTREE; delete env.TOOLKIT_WRITE_PROJECT;
  const written = [];
  for (const dir of dirs.map((x) => path.resolve(x))) {
    // (its run folder swept or removed while it ran, its owner gone: nothing is written into what is no longer there)
    if (process.env.TOOLKIT_REDERIVE_RUN && !fs.existsSync(path.join(process.env.TOOLKIT_REDERIVE_RUN, '.owner'))) return { why: 'its frozen root was removed', over: true };
    const folders = fs.readdirSync(dir).filter((f) => fs.existsSync(path.join(dir, f, 'figma.json'))).sort();
    if (!folders.length) continue;
    const text = (f) => { try { return fs.readFileSync(path.join(dir, f, 'contract.json'), 'utf8'); } catch { return null; } };
    const before = Object.fromEntries(folders.map((f) => [f, text(f)]));
    // (exit 1: a spec it cannot derive, named, its contract kept; anything else is no answer. Stopped, SIGKILL, by the end
    // freeze gives (TOOLKIT_REDERIVE_DEADLINE), before freeze stops this run's whole group, its own children included: a
    // write.cjs stopped alone was left rewriting contract.json in a root freeze returned (PS2 re-review). `over`: ran out of
    // time, which freeze never keeps for its key)
    const end = Number(process.env.TOOLKIT_REDERIVE_DEADLINE) || Date.now() + 600000, left = end - Date.now();
    if (left <= 0) return { why: 'no time was left for its write.cjs', over: true };
    const c = spawnSync(process.execPath, [write, dir], { encoding: 'utf8', env, timeout: left, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
    if (c.error && c.error.code === 'ETIMEDOUT') return { why: `its write.cjs ran over ${Math.round(left / 1000)} s and was stopped`, over: true };
    if (c.status !== 0 && c.status !== 1) return { why: c.error ? c.error.message : `its write.cjs exited ${c.status} (${(c.stderr || c.stdout || '').trim().split('\n').pop()})` };
    for (const f of folders) if (text(f) !== before[f]) written.push(path.join(dir, f));
  }
  return { written };
}

module.exports = { checkSpecs, againstBase, deriveInputs, rederiveAt };

if (require.main === module) (async () => {
  // --against <base>: the land's reading (againstBase), of one store or several; --json gives { [dir]: { specs,
  // rederive, bad, none } } for land-projects.mjs (`none`: why the base's derive gave no answer), and --contracts asks only of
  // the contracts, as its post-push re-derive does.
  // --inputs: the files this tree's derive reads (deriveInputs). --rederive-at <base> <dir>...: rederiveAt, its JSON
  // (trial.cjs freeze runs it as a child, never a require: freeze is no input of the derive).
  const args = process.argv.slice(2), { answer } = require('../shared/output.mjs');
  if (args[0] === '--inputs') { console.log(deriveInputs().join('\n')); process.exit(0); }
  if (args[0] === '--rederive-at' && args[1] && args.length > 2) { await answer(rederiveAt(args.slice(2), args[1])); process.exit(0); }
  const at = args.findIndex((a) => a.startsWith('--'));
  const dirs = at < 0 ? args : args.slice(0, at), rest = at < 0 ? [] : args.slice(at);
  const opt = (k) => { const i = rest.indexOf(k); return i < 0 ? null : rest[i + 1]; };
  const base = opt('--against');
  if (!dirs.length || (rest.includes('--against') && !base) || (dirs.length > 1 && !(base && rest.includes('--json')))) {
    console.error('usage: check-specs.cjs <components dir> [--against <base rev> [--label <project>]]\n       check-specs.cjs <components dir>... --against <base rev> [--contracts] --json\n       check-specs.cjs --inputs\n       check-specs.cjs --rederive-at <base rev> <components dir>...');
    process.exit(2);
  }
  if (rest.includes('--json')) {
    const all = base ? againstBase(dirs, base, { contracts: rest.includes('--contracts') }) : { [path.resolve(dirs[0])]: checkSpecs(path.resolve(dirs[0])) };
    const out = Object.fromEntries(Object.entries(all).map(([d, r]) => [d, { specs: r.specs, rederive: r.rederive || [], bad: r.bad, none: r.none }]));
    await answer(out);
    process.exit(Object.values(out).some((r) => !r.specs || r.bad.length) ? 1 : 0);
  }
  let dir = path.resolve(dirs[0]);
  // (the land's reading, of a project named: the store as a land judges it, trial.cjs judgedAt. A checkout a session left
  // off its default branch is checked at that branch's tip, in a copy routed as the project is, said in a line; its own
  // work on the default branch is checked as it stands)
  // A copy that cannot be made (the project not on its default branch at all) leaves the store checked in place, said:
  // never a new red of its own.
  const label = opt('--label'), T = require('../shared/trial.cjs');
  let judged = base && label && T.offDefault(label).length > 0;
  if (judged) {
    const into = fs.realpathSync(fs.mkdtempSync(path.join(require('os').tmpdir(), 'check-specs-judged-')));
    process.on('exit', () => fs.rmSync(into, { recursive: true, force: true }));
    let c = null; try { c = T.copy(label, { into, judged: true }); } catch (e) { console.log(`  ${label}: not taken at its default branch, checked as checked out (${e.message})`); }
    if (c && !c.at(dir)) { console.log(`  ${label}: ${dir} lies in none of the repos its copy took: checked as checked out`); c = null; }
    if (c) {
      for (const j of c.judged) console.log(`  ${label}: ${T.judgedNote(j)}`);
      dir = c.at(dir);
      process.env.TOOLKIT_PROJECTS_ROOT = c.root;
    } else judged = false;
  }
  const { specs, variants, full, bad, rederive = [] } = base ? againstBase(dir, base) : checkSpecs(dir);
  console.log(`${specs} specs, ${variants} variants, ${full} full trees, the rest deltas`);
  // (land re-derives only a repo on its default branch: a judged one waits until its checkout is back there)
  if (rederive.length) console.log(`  re-derived at land: ${opt('--label') ? `${opt('--label')}: ` : ''}${rederive.join(', ')}${judged ? ', once its checkout is back on its default branch' : ''}`);
  // a repo holding commits its upstream does not is named, never failed: each is its
  // session's to push, bin/land pushing its own re-derives by sha from a worktree
  if (base && !judged) {
    let up = null, n = 0;
    try { up = run('git', ['-C', dir, 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']); n = +run('git', ['-C', dir, 'rev-list', '--count', '@{u}..HEAD']); } catch { /* no repo, or no upstream */ }
    if (up && n) console.log(`  ${opt('--label') || dir}: ${n} commit(s) not on its upstream ${up}: its session's to push`);
  }
  // nothing read is not clean (code-standard 30): an empty or missing folder passed as "0 specs" (2026-10-31)
  if (!specs) { console.log(`  no spec in ${dir}: nothing was checked`); process.exit(1); }
  if (bad.length) { console.log('  ' + bad.join('\n  ')); process.exit(1); }
})();
