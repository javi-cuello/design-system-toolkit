/* The round trip's tests (README.md here): where the case, the tool and the hidden plants are, and the few edits a plant
   makes to a JSON file. Written by the test's hand; the builder meets it and never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../shared/hash.mjs';
import { HOME } from './plan-folder.mjs';
export { PLAN } from './plan-folder.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROUND_TRIP = path.dirname(HERE);
export const ROOT = path.resolve(ROUND_TRIP, '..', '..');
/* A JSON file read. */
export const readJson = (file) => JSON.parse(String(fs.readFileSync(file)));
/* A case's role, from its expected.json: "own" (the milestone's own case, whose hidden plants the test's hand keeps),
   "practised" (a known case the builder sees) or "held back" (a known case kept from the builder, reported apart). */
export function caseRole(name) { try { return readJson(path.join(HERE, 'cases', name, 'expected.json')).role || 'practised'; } catch { return null; } }
/* The milestone's own case of a kind: the one whose expected.json says role "own". */
export function ownCase(kind) {
  return fs.readdirSync(path.join(HERE, 'cases')).find((c) => { try { const e = readJson(path.join(HERE, 'cases', c, 'expected.json')); return e.kind === kind && e.role === 'own'; } catch { return false; } }) || null;
}
/* The case a test runs on: the own case of the test's kind (from its file name, m<n>-<kind>.mjs), or the known case
   exit.mjs names in ROUND_TRIP_CASE (exit.mjs alone sets it, and refuses a caller's). */
const TEST_KIND = (/m\d-([a-z]+)\.mjs$/.exec(process.argv[1] || '') || [])[1] || 'button';
export const CASE_NAME = process.env.ROUND_TRIP_CASE || ownCase(TEST_KIND);
const CASE = path.join(HERE, 'cases', CASE_NAME);
/* Kept by the test's hand out of the repository, so the builder never sees them (README.md, Hidden material). */
const HIDDEN = process.env.ROUND_TRIP_HIDDEN || path.join(HOME, 'Projects', 'temp', 'round-trip-new', 's34-hidden');
/* ROUND_TRIP_TOOL runs a stand-in in place of the tool, for the tests' own cases (test-sound.mjs): its table.json and
   losses.json are read beside it. Read here only; exit.mjs refuses a run with it set, so a stand-in's run never counts. */
export const STANDIN = !!process.env.ROUND_TRIP_TOOL;
export const TOOL = process.env.ROUND_TRIP_TOOL || path.join(ROUND_TRIP, 'round-trip.mjs');
/* The folder of the tool that runs, where its table.json and losses.json are. */
export const TOOL_DIR = path.dirname(TOOL);

/* A field that holds one name, a list of them or none, as a list. */
export const many = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
/* A value as canonical JSON: object keys in order at every depth, so two values compare by content alone. */
export const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
export const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`); };

/* The names the tests own, never the tool's (names.json). */
export const NAMES = readJson(path.join(HERE, 'names.json'));

/* The known button: its fact list, the author's answers and the plants in the open. */
export function loadCase(dir = CASE) {
  return { dir, start: path.join(dir, 'start'), facts: readJson(path.join(dir, 'facts.json')).facts, expected: readJson(path.join(dir, 'expected.json')), plants: readJson(path.join(dir, 'plants.json')) };
}

/* A JSON value's sha256, keys in any order. */
const hashOf = (v) => sha256(canon(v));

/* The plants on no list: { guesses, rows }; null where this machine does not hold them; { why } where they are not the
   plants plants.json names under "hidden" (each by its hash only), so two stray files never pass for them. */
export function hidden(dir = HIDDEN, known = loadCase().plants.hidden) {
  const one = (f) => (fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null);
  const guesses = one('guesses.json'), rows = one('rows.json');
  if (!guesses || !rows) return null;
  if (!known) return caseRole(CASE_NAME) === 'own' ? { why: 'plants.json names no hidden plants' } : null;
  for (const [what, list] of [['rows', rows], ['guesses', guesses]]) {
    const want = known[what] || [];
    if (!Array.isArray(list) || list.length !== want.length) return { why: `the hidden ${what} are ${Array.isArray(list) ? list.length : 'not a list'}, plants.json names ${want.length}` };
    const got = list.map(hashOf);
    const odd = got.filter((h) => !want.includes(h));
    if (odd.length) return { why: `${odd.length} hidden ${what} match no hash in plants.json` };
    const twice = got.filter((h, i) => got.indexOf(h) !== i);
    if (twice.length) return { why: `${twice.length} hidden ${what} repeat a plant already given (hash ${twice[0].slice(0, 12)})` };
  }
  return { guesses, rows };
}

/* A fresh folder for one run's files, inside the run's own temp folder, which is removed when the process ends. */
const RUN = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-test-'));
const clean = () => fs.rmSync(RUN, { recursive: true, force: true });
process.on('exit', clean);
/* What a test starts that must end with it (a Chrome): each called, without waiting, on SIGINT or SIGTERM. */
const closers = [];
export const onSignal = (fn) => { closers.push(fn); };
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143]]) process.on(sig, () => { for (const fn of closers) { try { fn(); } catch { /* already gone */ } } clean(); process.exit(code); });
export const scratch = (what) => fs.mkdtempSync(path.join(RUN, `${what}-`));
export const copyDir = (from, to) => fs.cpSync(from, to, { recursive: true });
/* A copy of a case's start/ in the run's temp folder, with nothing beside it, so a tool given it cannot read the case's
   answers (facts.json, expected.json) next door. */
export function scratchStart(caseName = CASE_NAME) {
  const to = path.join(scratch('start'), 'start');
  copyDir(path.join(HERE, 'cases', caseName, 'start'), to);
  return to;
}

/* One edit of a plant on parsed JSON: set, remove (a key, or an array's item) or rename (a key, keeping its place). */
export function edit(doc, { op, path: at, value, to }) {
  const key = at[at.length - 1];
  const holder = at.slice(0, -1).reduce((o, k) => (o == null ? o : o[k]), doc);
  if (holder == null || (op !== 'set' && !(key in holder))) throw new Error(`the plant's path ${JSON.stringify(at)} is not in the file`);
  if (op === 'set') holder[key] = value;
  else if (op === 'remove') { if (Array.isArray(holder)) holder.splice(key, 1); else delete holder[key]; }
  else if (op === 'rename') {
    const pairs = Object.entries(holder).map(([k, v]) => [k === key ? to : k, v]);
    for (const k of Object.keys(holder)) delete holder[k];
    Object.assign(holder, Object.fromEntries(pairs));
  } else throw new Error(`a plant's edit is set, remove or rename, not ${op}`);
  return doc;
}
export const editFile = (f, e) => writeJson(f, edit(readJson(f), e));

/* The tool, run once: { code, out, stdout }: out is stdout and stderr together, so a fault line is found wherever it was said; stdout alone is for reading JSON.
   code null: the tool is not there. It runs in the run's temp folder, which holds scratchStart's copies: a path there is
   passed relative to it, and no argument or variable it is given names tests/ (README.md, Hidden material). */
const ANSWERS = [HERE, HIDDEN];
const reaches = (v) => ANSWERS.some((a) => String(v).includes(a)) || /ROUND_TRIP_HIDDEN|s34-hidden/.test(String(v));
export function tool(args, { timeout = 300_000 } = {}) {
  if (!fs.existsSync(TOOL)) return { code: null, out: `no tool at ${path.relative(ROOT, TOOL)}` };
  const given = args.map((a) => (path.isAbsolute(a) && (a === RUN || a.startsWith(`${RUN}${path.sep}`)) ? path.relative(RUN, a) || '.' : a));
  const near = given.find(reaches);
  if (near) throw new Error(`the test would hand the tool a path to the answers: ${near}`);
  const env = Object.fromEntries(Object.entries(process.env).filter(([k, v]) => !reaches(k) && !reaches(v)));
  const t0 = process.hrtime.bigint();
  const r = spawnSync(process.execPath, [TOOL, ...given], { cwd: RUN, env, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  const s = Number(process.hrtime.bigint() - t0) / 1e9;
  const out = r.error ? `the tool did not finish: ${r.error.message}` : `${r.stdout || ''}${r.stderr || ''}`;
  const stdout = r.error ? '' : r.stdout || '';
  runs.push({ verb: args[0], s, code: r.error ? -1 : r.status, asked: r.status === 0 ? questions(out) : 0 });
  return { code: r.error ? -1 : r.status, out, stdout };
}
/* Every run of the tool in this process, for the plan's rules of same bytes, budgets and questions: { verb, s, code, asked }. */
export const runs = [];
/* The questions in a done run's output: lines naming a place as a refusal does (REFERENCE.md, The interface the builder must meet). */
const questions = (out) => String(out).split('\n').filter((l) => /^\S[^:]*: \/[^:]*: \S/.test(l.trim())).length;
/* By the plan's rule of the same bytes and the budgets, the budgets, in seconds: a trip through Figma 10, code to contract and back 1. */
export const BUDGET = { draw: 10, other: 1 };
/* Each run over its budget: ["<verb> <s> s, over its <b> s"]. */
export const overBudget = (list) => list.filter((r) => r.s > (BUDGET[r.verb] ?? BUDGET.other)).map((r) => `${r.verb} ${r.s.toFixed(2)} s, over its ${BUDGET[r.verb] ?? BUDGET.other} s`);
/* Two folders byte for byte: [] when every file is the same, else each difference by file. */
export function differ(a, b) {
  const fa = files(a), fb = files(b);
  const out = [...fa.filter((f) => !fb.includes(f)).map((f) => `${f}: only in the first run`), ...fb.filter((f) => !fa.includes(f)).map((f) => `${f}: only in the second run`)];
  for (const f of fa.filter((x) => fb.includes(x))) if (!fs.readFileSync(path.join(a, f)).equals(fs.readFileSync(path.join(b, f)))) out.push(`${f}: bytes differ`);
  return out;
}
export const toolThere = () => fs.existsSync(TOOL);
/* The facts the tool lists of a contract folder, or { why } where it would not. */
export function listFacts(dir, extra = []) {
  const r = tool(['facts', dir, ...extra]);
  if (r.code !== 0) return { why: `facts exited ${r.code}: ${firstLine(r.out)}` };
  return factsOf(r.stdout);
}
/* facts' stdout, read whole (REFERENCE.md, The interface the builder must meet: JSON is read from stdout alone): { facts } or
   { why }. Text before or after the JSON is refused by name, never skipped. */
export function factsOf(stdout) {
  let j;
  try { j = JSON.parse(stdout); } catch (e) {
    const at = stdout.indexOf('{');
    return { why: at > 0 && stdout.slice(0, at).trim() ? `facts printed text before its JSON: ${firstLine(stdout)}` : `facts printed no JSON alone on stdout: ${e.message}` };
  }
  return j && Array.isArray(j.facts) ? { facts: j.facts } : { why: 'facts printed no "facts" list' };
}
export const firstLine = (s) => String(s).trim().split('\n')[0].slice(0, 300);

/* Every file under a folder, relative to it, sorted. */
export function files(dir) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else out.push(path.relative(dir, f)); } };
  if (fs.existsSync(dir)) walk(dir);
  return out.sort();
}
