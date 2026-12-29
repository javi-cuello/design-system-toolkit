/* The round trip's tests (README.md here): where the case, the tool and the hidden plants are, and the few edits a plant
   makes to a JSON file. Written by the test's hand; the builder meets it and never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROUND_TRIP = path.dirname(HERE);
export const ROOT = path.resolve(ROUND_TRIP, '..', '..');
const CASE = path.join(HERE, 'cases', 'go-button');
/* Kept by the test's hand out of the repository, so the builder never sees them (README.md, Hidden material). */
const HIDDEN = process.env.ROUND_TRIP_HIDDEN || path.join(os.homedir(), 'Projects', 'temp', 'round-trip-new', 's34-hidden');
export const TOOL = process.env.ROUND_TRIP_TOOL || path.join(ROUND_TRIP, 'round-trip.mjs');

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`); };

/* The known button: its fact list, the author's answers and the plants in the open. */
export function loadCase(dir = CASE) {
  return { dir, start: path.join(dir, 'start'), facts: readJson(path.join(dir, 'facts.json')).facts, expected: readJson(path.join(dir, 'expected.json')), plants: readJson(path.join(dir, 'plants.json')) };
}

/* A JSON value's sha256, keys in any order. */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
export const hashOf = (v) => crypto.createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');

/* The plants on no list: { guesses, rows }; null where this machine does not hold them; { why } where they are not the
   plants plants.json names under "hidden" (each by its hash only), so two stray files never pass for them. */
export function hidden(dir = HIDDEN, known = loadCase().plants.hidden) {
  const one = (f) => (fs.existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null);
  const guesses = one('guesses.json'), rows = one('rows.json');
  if (!guesses || !rows) return null;
  if (!known) return { why: 'plants.json names no hidden plants' };
  for (const [what, list] of [['rows', rows], ['guesses', guesses]]) {
    const want = known[what] || [];
    if (!Array.isArray(list) || list.length !== want.length) return { why: `the hidden ${what} are ${Array.isArray(list) ? list.length : 'not a list'}, plants.json names ${want.length}` };
    const odd = list.filter((p) => !want.includes(hashOf(p)));
    if (odd.length) return { why: `${odd.length} hidden ${what} match no hash in plants.json` };
  }
  return { guesses, rows };
}

/* A fresh folder for one run's files, inside the run's own temp folder, which is removed when the process ends. */
const RUN = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-test-'));
const clean = () => fs.rmSync(RUN, { recursive: true, force: true });
process.on('exit', clean);
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143]]) process.on(sig, () => { clean(); process.exit(code); });
export const scratch = (what) => fs.mkdtempSync(path.join(RUN, `${what}-`));
export const copyDir = (from, to) => fs.cpSync(from, to, { recursive: true });
/* A copy of a case's start/ in the run's temp folder, with nothing beside it, so a tool given it cannot read the case's
   answers (facts.json, expected.json) next door. */
export function scratchStart(caseName = 'go-button') {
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

/* The tool, run once: { code, out } with stdout and stderr together, so a fault line is found wherever it was said.
   code null: the tool is not there. */
export function tool(args, { timeout = 300_000 } = {}) {
  if (!fs.existsSync(TOOL)) return { code: null, out: `no tool at ${path.relative(ROOT, TOOL)}` };
  const r = spawnSync(process.execPath, [TOOL, ...args], { cwd: ROOT, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) return { code: -1, out: `the tool did not finish: ${r.error.message}` };
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
}
export const toolThere = () => fs.existsSync(TOOL);
/* The facts the tool lists of a contract folder, or { why } where it would not. */
export function listFacts(dir, extra = []) {
  const r = tool(['facts', dir, ...extra]);
  if (r.code !== 0) return { why: `facts exited ${r.code}: ${firstLine(r.out)}` };
  try { const j = JSON.parse(r.out.slice(r.out.indexOf('{'))); return Array.isArray(j.facts) ? { facts: j.facts } : { why: 'facts printed no "facts" list' }; } catch (e) { return { why: `facts printed no JSON: ${e.message}` }; }
}
export const firstLine = (s) => String(s).trim().split('\n')[0].slice(0, 300);

/* Every file under a folder, relative to it, sorted. */
export function files(dir) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else out.push(path.relative(dir, f)); } };
  if (fs.existsSync(dir)) walk(dir);
  return out.sort();
}
