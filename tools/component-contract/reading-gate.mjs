#!/usr/bin/env node
/*
 * tools/component-contract/reading-gate.mjs — the land's gate on the self and second legs: a toolkit change cannot move a
 * project's accepted self or second reading unsaid. 2026-12-02: a land moved two projects' accepted readings and
 * nothing at land time said so; the offline Figma gate (offline-figma.mjs) covers the Figma leg's drawing, this one
 * the two legs that read the toolkit's own rendering back (eval.mjs --self, --second).
 *
 * For each project with accepted self and second readings under a private root (projects.cjs privateRoots: the
 * projects people own; a public root's libraries are held by their panels and the offline drawing): where
 * the self legs' code (READER: eval.mjs's and from-code.mjs's import closure and the house settings they read, by git
 * blob id) is its base's, nothing can move and nothing runs. Otherwise the project is copied into the temp folder
 * (trial.cjs copy: a land writes nothing into a project's tree), its accepted components read on both legs and
 * measured by the working tree's eval.mjs, and the same done by the base's own eval.mjs (its tools and standards taken
 * out once with git archive, on a copy of its own). The base's counts are cached by the base's reader code, what the
 * project gives it (every file of the copy but its readings) and the Chrome major, so lands over one base read it
 * once. The read cache (read-cache.mjs) is shared by both sides, so only what the change moves reaches Chrome. One
 * reading runs at a time (PARALLEL), and the gate says each project's time and the whole.
 *
 * Red (1) where a component accepted on a leg counts more rows than at the base, or is measured at the base and not
 * here, and no commit since the base names it in a trailer `Reading: <library>/<component>[, …]: <why>` (offline-figma
 * shapeExcuses, one grammar with Figma-shape), naming the project by its alias (offline-figma aliasOf), never its
 * label. The project hears it at its next session's start (claude-hooks/reports.mjs readingsMoved). 77 where nothing
 * could be judged, each skip said.
 *
 *   node tools/component-contract/reading-gate.mjs --check-registered
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { TOOLKIT, codeFiles, codeKey, keyAt, baseOf, closureAt, sameKey, sentence, writeWhole, shapeExcuses, aliasOf } from './offline-figma.mjs';
import { acceptedFile, readHeldOut } from './panel.mjs';
import { lockDir, slots } from '../shared/lock.mjs';
import { chromeMajor } from '../shared/cdp.mjs';

const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
// (which roots are private: projects.cjs owns the rule)
const { privateRoots } = req('../snapshot/projects.cjs');

/* The self legs' code: what eval.mjs (its measure) and from-code.mjs (the reading) run through, and the house settings
   selfInputs reads by path, not import. offline-figma.mjs and this gate left out: eval.mjs reaches them only for their
   own routes. */
export const READER = { entries: ['eval.mjs', 'from-code.mjs'], skip: ['offline-figma.mjs', 'reading-gate.mjs'], also: ['../../standards/audit-settings.json', '../../standards/naming-preferences.json'] };
export const LEGS = ['self', 'second'];

/* The components a project accepted on both legs' counts, or null where it holds none on either. */
export function acceptedOf(home) {
  let a; try { a = JSON.parse(fs.readFileSync(acceptedFile(home), 'utf8')); } catch { return null; }
  if (!LEGS.every((l) => Object.keys(a[l] || {}).length)) return null;
  return { accepted: Object.fromEntries(LEGS.map((l) => [l, a[l]])), components: [...new Set(LEGS.flatMap((l) => Object.keys(a[l])))].sort() };
}

/* What a project gives a reading, hashed: every file of its copy, by path and bytes, but its readings and what an
   accept writes (round-trip/ and parity/from-code/, which the legs rewrite). The folder the copy was made into is
   read as one name wherever a file says it (the context document's routing points at the copy), so two copies of
   one project hash alike. */
export function inputsOf(dir, into = dir) {
  const h = createHash('sha1'), at = Buffer.from(into);
  const bytes = (f) => { const b = fs.readFileSync(f); return b.includes(at) ? Buffer.from(b.toString('latin1').split(into).join('<copy>'), 'latin1') : b; };
  const walk = (d, rel) => {
    let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)); } catch { return; }
    for (const e of es) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (e.name !== 'round-trip' && !/(^|\/)parity\/from-code$/.test(r)) walk(path.join(d, e.name), r); continue; }
      if (e.isFile()) h.update(r).update('\0').update(bytes(path.join(d, e.name))).update('\0');
    }
  };
  walk(dir, '');
  return h.digest('hex');
}

/* Where a fall is: per leg, each component accepted on it that the base measured and HEAD counts more rows on, or does
   not measure. [{ leg, component, was, now }] (now null: not measured). */
export function fallsOf(base, now, accepted) {
  const out = [];
  for (const leg of LEGS) for (const c of Object.keys(accepted[leg] || {}).sort()) {
    const b = (base[leg] || {})[c], n = (now[leg] || {})[c];
    if (b === undefined) continue;
    if (n === undefined || n > b) out.push({ leg, component: c, was: b, now: n ?? null });
  }
  return out;
}

/* The measure a side's code makes of the readings in its copy: a module run by node from the side's own tools, so the
   base's counts are the base's eval.mjs's. */
const RUNNER = `import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const [evalFile, label, only, out] = process.argv.slice(2);
const E = await import(pathToFileURL(evalFile).href);
const where = createRequire(evalFile)('../snapshot/projects.cjs').layout(null, label);
if (where.error) throw new Error(where.error);
const names = only.split(',');
const today = await E.todayOf(label, where, names, () => {});
const m = E.measure(where, names, today, { legs: ${JSON.stringify(LEGS)} });
const c = E.counts(m.legs);
fs.writeFileSync(out, JSON.stringify(Object.fromEntries(${JSON.stringify(LEGS)}.map((l) => [l, c[l] || {}]))));
`;
export const TIMEOUT = () => Number(process.env.TOOLKIT_READING_GATE_TIMEOUT_S) || 900;
export const JOBS = () => Number(process.env.TOOLKIT_READING_GATE_JOBS) || 4;

/* One side's counts: its eval.mjs reads the components on each leg into the copy under `root`, then measures them.
   { counts } | { error }. `tools`: the side's tools folder. The lock dir and the read cache are the working tree's, so
   a base taken out into the temp folder shares both. */
/* A node run, stopped with every process it started (its own group) once past `timeout`: a reading stopped alone left
   its from-code children writing into a copy after the gate had removed it. */
const run = (args, { env, timeout }) => new Promise((done) => {
  const c = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  let out = '', err = '', over = false;
  c.stdout.on('data', (d) => { out += d; if (out.length > 1 << 20) out = out.slice(-(1 << 19)); });
  c.stderr.on('data', (d) => { err += d; if (err.length > 1 << 20) err = err.slice(-(1 << 19)); });
  const t = setTimeout(() => { over = true; try { process.kill(-c.pid, 'SIGTERM'); } catch { c.kill('SIGTERM'); } }, timeout);
  c.on('close', (status) => { clearTimeout(t); done({ status, over, stdout: out, stderr: err }); });
});
export async function readSide(tools, root, label, components, { work }) {
  const evalFile = path.join(tools, 'component-contract', 'eval.mjs');
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_LOCK_DIR: lockDir() }; // not-shared: the same lock and read cache as the working tree's, named for a base taken out of git, never moved
  const t0 = Date.now(), left = () => Math.max(1, TIMEOUT() * 1000 - (Date.now() - t0));
  for (const leg of LEGS) {
    const r = await run([evalFile, '--project', label, `--${leg}`, '--jobs', String(JOBS()), ...components], { env, timeout: left() });
    if (r.over) return { error: `its ${leg} reading took over ${TIMEOUT()} s and was stopped`, slow: true };
    // (1: a component not read, a finding its count says; 2 or more: the run broke)
    if (r.status == null || r.status >= 2) return { error: `its ${leg} reading broke: ${sentence(r.stderr || r.stdout)}` };
  }
  const runner = path.join(work, 'measure.mjs'), out = path.join(work, `counts-${process.hrtime.bigint()}.json`);
  if (!fs.existsSync(runner)) fs.writeFileSync(runner, RUNNER); // not-shared: the gate's own temp folder
  const r = await run([runner, evalFile, label, components.join(','), out], { env, timeout: left() });
  try { return { counts: JSON.parse(fs.readFileSync(out, 'utf8')) }; } catch { return { error: `it could not be measured: ${sentence(r.stderr || r.stdout)}` }; }
}

/* The base's counts cached by content: its reader code, the project and its inputs, the Chrome major.
   TOOLKIT_READING_GATE_CACHE moves it (a test's). */
export const cacheDir = () => process.env.TOOLKIT_READING_GATE_CACHE || path.join(os.homedir(), '.toolkit', 'reading-gate');
const sha = (x) => createHash('sha1').update(x).digest('hex');

/* `f` with TOOLKIT_PROJECTS_ROOT at `root` (null: the default), put back after: synchronous only, so a task running
   beside it never sees another's root. */
const underRoot = (root, f) => {
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  if (root) process.env.TOOLKIT_PROJECTS_ROOT = root; else delete process.env.TOOLKIT_PROJECTS_ROOT;
  try { return f(); } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
};

/* One project judged: copied twice into the run's temp folder (trial.cjs copy), the base's counts from the cache or its own read,
   this change's read, and the falls. Its lines, kept to be said together: { lines, judged, failed }. */
async function judgeProject({ root, label, name, acc, excused }, { base, baseCode, baseTools, work, limit }) {
  const lines = [], t = Date.now(), dir = path.join(work, sha(`${root}\0${label}`).slice(0, 12)), headRoot = path.join(dir, 'head'), baseRoot = path.join(dir, 'base');
  const copyInto = (into) => { try { underRoot(root, () => req('../shared/trial.cjs').copy(label, { into })); return null; } catch (e) { return `skip: ${name}: it cannot be copied to read (${sentence(e.message)})`; } };
  // (its copies gone once judged: a library's previews run to hundreds of megabytes)
  try { return await judgeCopied(); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  async function judgeCopied() {
    const no = copyInto(headRoot);
    if (no) return { lines: [no] };
    const inputs = inputsOf(headRoot, headRoot);
    const key = path.join(cacheDir(), `${sha(JSON.stringify([Object.entries(baseCode).sort(), label, inputs, chromeMajor()]))}.json`);
    let was = null; try { was = JSON.parse(fs.readFileSync(key, 'utf8')); } catch { /* read below */ }
    const cached = !!was;
    // (the base and this change read side by side: one slot each, the read cache shared)
    const [b, now] = await Promise.all([
      was ? null : (async () => {
        // (a copy of its own: the copy's routing names the folder it was copied into)
        const n = copyInto(baseRoot);
        if (n) return { error: n.replace(/^skip: [^:]+: /, '') };
        const tools = await baseTools();
        return limit(() => readSide(tools, baseRoot, label, acc.components, { work }));
      })(),
      limit(() => readSide(path.join(TOOLKIT, 'tools'), headRoot, label, acc.components, { work })),
    ]);
    if (b && b.error) return { lines: [`skip: ${name}: the base (${base.slice(0, 9)}): ${b.error}`] };
    if (b) { was = b.counts; writeWhole(key, JSON.stringify(was)); }
    // (one stopped for its time is not judged, said; one that broke is this change's to answer)
  if (now.error && now.slow) return { lines: [`skip: ${name}: this change's reading: ${now.error}`] };
  if (now.error) return { lines: [`${name}: this change's reading failed: ${now.error}`], failed: true };
    const falls = fallsOf(was, now.counts, acc.accepted);
    const took = `${((Date.now() - t) / 1000).toFixed(1)}s, the base's ${cached ? 'counts reused' : 'read'}`;
    if (!falls.length) return { judged: true, lines: [`${name}: every accepted self and second reading as at the base (${acc.components.length}, ${took})`] };
    const unsaid = falls.filter((f) => !excused.has(`${label}/${f.component}`));
    lines.push(`${name}: this change moves ${falls.length} accepted reading(s), ${unsaid.length} not named in a Reading trailer (${took}):`);
    for (const f of falls) { const why = excused.get(`${label}/${f.component}`); lines.push(`  ${f.leg} ${f.component}: ${f.was} → ${f.now ?? 'not measured'}${why ? `, as the change says: ${why}` : ''}`); }
    if (unsaid.length) lines.push(`  the trailer, where each is meant: Reading: ${[...new Set(unsaid.map((f) => `${name}/${f.component}`))].join(', ')}: <why>`);
    return { judged: true, failed: unsaid.length > 0, lines };
  }
}

/* At most `n` of the calls run at once, the rest queued in order. */
export function limiter(n) {
  let running = 0;
  const waiting = [];
  const next = () => { if (running >= n || !waiting.length) return; running++; const { f, ok, no } = waiting.shift(); f().then(ok, no).finally(() => { running--; next(); }); };
  return (f) => new Promise((ok, no) => { waiting.push({ f, ok, no }); next(); });
}
/* The whole gate: 0 nothing moved unsaid, 1 something did, 77 none judged. Every project of every root judged, its
   two sides (the base's, this change's) each one reading, one reading at a time: a reading runs JOBS components at
   once, a lock slot's four cores, and two side by side were slower than one after the other (2026-12-03, base cached,
   read cache warm, load ~10: 200 s and 186 s against 161 s and 149 s). TOOLKIT_READING_GATE_PARALLEL sets it, at most
   the lock's slots (lock.mjs slots()). */
export const PARALLEL = () => Math.min(slots(), Number(process.env.TOOLKIT_READING_GATE_PARALLEL) || 1);
export async function checkRegistered({ repo = TOOLKIT, mains = undefined, say = console.log } = {}) {
  const projects = req('../snapshot/projects.cjs');
  const base = baseOf(repo, mains);
  if (!base) { say('skip: no base to measure this change from (no origin/main or main)'); return 77; }
  const head = codeKey(repo, codeFiles(HERE, READER));
  if (sameKey(head, keyAt(repo, base, Object.keys(head)))) { say(`the self legs' code is its base's (${base.slice(0, 9)}): no reading can move`); return 0; }
  const baseCode = closureAt(repo, base, READER);
  if (!baseCode) { say(`skip: the base (${base.slice(0, 9)}) has no self legs to read`); return 77; }
  const t0 = Date.now(), tasks = [];
  // (the private roots only: the projects people own. A public root's libraries are held by their panels and the
  // offline drawing, and a cold read of one ran past 900 s)
  for (const root of privateRoots()) {
    if (!fs.existsSync(root)) { say(`skip: ${root} (registered in round-trip-roots) is not there`); continue; }
    underRoot(root, () => {
      const labels = projects.homes().filter((h) => acceptedOf(h.home)).map((h) => h.name);
      if (!labels.length) return;
      // (a private project is named by its alias, never its label)
      const aliases = new Map(labels.map((l) => [aliasOf(l), l])), named = (l) => aliasOf(l);
      const { excused, refused } = shapeExcuses(repo, base, (lib) => { const w = projects.layout(null, lib); return w.error ? [] : readHeldOut(w.projectDir); }, (lib) => aliases.get(lib) || lib, (lib) => labels.includes(lib), 'Reading');
      for (const r of refused) say(`refused: ${r}`);
      for (const label of labels) tasks.push({ root, label, name: named(label), acc: acceptedOf(projects.layout(null, label).projectDir), excused });
    });
  }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-'));
  // (the base's tools and standards taken out once, when a project first needs them)
  let taken = null;
  const baseTools = () => (taken ||= (async () => {
    const tar = path.join(work, 'base.tar'), to = path.join(work, 'base-code');
    execFileSync('git', ['-C', repo, 'archive', `--output=${tar}`, base, 'tools', 'standards'], { stdio: 'ignore' });
    fs.mkdirSync(to);
    execFileSync('tar', ['-xf', tar, '-C', to], { stdio: 'ignore' });
    return path.join(to, 'tools');
  })());
  let judged = 0, failed = false;
  try {
    const limit = limiter(PARALLEL());
    await Promise.all(tasks.map(async (task) => {
      const r = await judgeProject(task, { base, baseCode, baseTools, work, limit });
      for (const l of r.lines) say(l);
      if (r.judged) judged++;
      if (r.failed) failed = true;
    }));
  } finally { fs.rmSync(work, { recursive: true, force: true }); }
  say(`self and second legs: ${((Date.now() - t0) / 1000).toFixed(1)}s for ${judged} of ${tasks.length} project(s), ${PARALLEL()} reading(s) at a time`);
  if (failed) { say('a reading moved: for each change above that is meant, the commit that makes it says so in a trailer line "Reading: <library>/<component>[, …]: <why>", a private library named by its alias (p-…)'); return 1; }
  if (!judged) { say('skip: no project with accepted self and second readings could be judged here'); return 77; }
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] !== '--check-registered' || process.argv.length > 3) { console.error('usage: reading-gate.mjs --check-registered'); process.exit(2); }
  process.exit(await checkRegistered());
}
