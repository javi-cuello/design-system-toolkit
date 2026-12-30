#!/usr/bin/env node
/* The round trip's stage 0 exit (tests/README.md). `exit.mjs <n> [button|alert]` runs tests/m<n>-<kind>.mjs and passes on
   its exit code and output: 0 holds, 1 does not, 2 could not run. With no argument it is the stage exit: 0 only when
   milestones 1 to 7 hold for the button and the alert and milestone 8's one joint test holds (`exit.mjs 8`, tests/m8.mjs).
   A milestone with no written test does not hold, and says so. Every run is written by this file to <plan>/runs.tsv
   (time, milestone, kind, commit, "handed in" or "own", exit code); `--handed-in`, given by the test's hand on a frozen
   commit, marks it handed in, and a dirty tree refuses it; it also writes a hash of tests/, this file and every module they run through (import-closure.mjs) to <plan>/tests.sha, and every
   other run is red while tests/ differs from it or it is missing. Each test runs at most 10 minutes, then is red, "timed out".
   `--marks` prints the ids a piece's "moves:" may name (toolkit-wow W1.13); `--cases <n> [kind]` runs milestone n over every
   known case of tests/cases/ and says each mark as "holds on N of M cases". Every run writes each mark's verdict on each
   case to <plan>/marks.tsv, and a mark that held on a case at the last handed-in run and does not now turns the run red.
   A milestone's test runs even when the plan's rules or the tests' hash are red, so the whole trip is seen each time.
   Written by the test's hand; the builder never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PLAN, HOME, keepFile } from './tests/plan-folder.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { OUTSIDE, PACKAGES, MOVERS, packageJson, tree } from './tests/outside.mjs';
import { ownCase } from './tests/roles.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const KINDS = ['button', 'alert'];
const MILESTONES = [1, 2, 3, 4, 5, 6, 7, 8];

/* The plan's own check runs before each milestone's test (the round trip's masterplan: its looked-before-building rule and the rest it holds):
   check-rules.py in the plan folder (tests/plan-folder.mjs). It is not in the toolkit, which is public,
   because what it reads names the trials. */
const RULES = path.join(PLAN, 'check-rules.py');
function lookedFile(n, kind) { return path.join(PLAN, 'looked', `S0-M${n}-${kind}.md`); }

/* What check-rules.py does not check, kept here: a looked line's `:line` lies within its file (check-rules reads only that
   the file exists). Each source a line opens with: { line, file, lines }. */
function places(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = /^- (?:old code|trials|outside|read by lot): (\/\S+?)(?::([\d,-]+))?(?: — |$)/.exec(line);
    if (m) out.push({ line: line.trim(), file: m[1], lines: (m[2] || '').split(/[,-]/).filter(Boolean).map(Number) });
  }
  return out;
}
function pastEnd(n, kind) {
  const f = lookedFile(n, kind);
  if (!fs.existsSync(f)) return [];
  const gone = [];
  for (const p of places(fs.readFileSync(f, 'utf8'))) {
    if (!p.lines.length || !fs.existsSync(p.file) || fs.statSync(p.file).isDirectory()) continue;
    const count = fs.readFileSync(p.file, 'utf8').split('\n').length;
    const past = p.lines.filter((l) => l < 1 || l > count);
    if (past.length) gone.push(`${path.basename(f)}: ${p.file}: line ${past[0]} is beyond its ${count} lines`);
  }
  return gone;
}
/* check-rules.py, then the lines it leaves unchecked: null when both hold, else { code, out }. */
function rulesRed(n, kind) {
  if (!fs.existsSync(RULES)) return { code: 2, out: `m${n} ${kind}: could not run: the plan is not on this machine (${RULES})` };
  const r = spawnSync('python3', [RULES, '--tree', ROOT, String(n), kind], { env: CLEAN, encoding: 'utf8' });
  const said = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (r.error || r.status === 2) return { code: 2, out: `m${n} ${kind}: could not run check-rules.py: ${r.error ? r.error.message : said}` };
  const gone = pastEnd(n, kind);
  if (r.status === 0 && !gone.length) return null;
  const lines = [r.status === 0 ? '' : said, ...gone.map((g) => `  ${g}`)].filter(Boolean).join('\n');
  return { code: 1, out: `m${n} ${kind}: the plan's rules are not kept (${RULES})\n${lines}` };
}

/* One source by lot, for the test's hand to open and confirm (the masterplan's looked-before-building rule; check-rules.py asks for the verdict line, not
   which source): seeded by today's date, the milestone and kind. */
function lot(n, kind) {
  const f = lookedFile(n, kind);
  if (!fs.existsSync(f)) return { code: 1, out: `m${n} ${kind}: no ${f}` };
  const all = places(fs.readFileSync(f, 'utf8')).filter((p) => !p.line.startsWith('- read by lot'));
  if (!all.length) return { code: 1, out: `m${n} ${kind}: the looked file names no source` };
  const date = new Date().toISOString().slice(0, 10);
  let h = 2166136261;
  for (const ch of `${date} m${n} ${kind}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const p = all[h % all.length];
  return { code: 0, out: `lot ${date} m${n} ${kind}: ${p.file}${p.lines.length ? `, lines ${p.lines.join(', ')}` : ''}\n  claim: ${p.line}` };
}

/* The tests as handed in: a sha256 of every file under tests/, this file, and every module the tests and this file run
   through (tools/shared/import-closure.mjs, each relative import followed), and the toolkit's files they read by path
   (tests/outside.mjs), and the package.json of each package the tests load (outside.mjs's PACKAGES), or "<name>: absent"
   when it is not installed, by path and bytes (dotfiles such as .DS_Store aside), written with the list of files it
   covers to <plan>/tests.sha by the test's hand's `--handed-in` run and compared on every other, so a builder's edit to
   any of them turns every milestone red. The tool's own files are left out: the builder edits them. A hand-in that moves
   the hash needs a written swap in misses.md, "swap: <old> → <new>, cause: <the one cause>" (the first 12 hex of each;
   "none" for a hash never written). */
const TESTS = path.join(HERE, 'tests');
/* What every child of a counted run is given, built here and nothing passed through: a fixed PATH (node's own folder, then
   the system's), the home from the user record, the system's temp folder, and the scratch project's name. A variable set
   by the caller (HOME, NODE_OPTIONS, CHROME, any ROUND_TRIP_ or TOOLKIT_ one) never reaches a test. */
const CLEAN = Object.fromEntries(Object.entries({ PATH: [path.dirname(process.execPath), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':'),
  HOME, TMPDIR: os.tmpdir(), ROUND_TRIP_PROJECT: process.env.ROUND_TRIP_PROJECT }).filter(([, v]) => v));
const SHA = path.join(PLAN, 'tests.sha');
/* What would hide from the tests' hash under a folder (tests/ by default): a link to a folder or a node_modules folder (outside.mjs, tree). */
export const testsHidden = (dir = TESTS) => tree(dir).hidden;
/* Every file of a package's folder, its own node_modules included: any module of it a test loads is in the hash. */
function filesUnder(d) { return fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)); }
function hashed() {
  const out = tree(TESTS).files.map((f) => path.join(TESTS, f));
  const entries = [...out.filter((f) => /\.(m?js|cjs)$/.test(f)), path.join(HERE, 'exit.mjs')];
  const tool = (f) => f.startsWith(HERE + path.sep) && !f.startsWith(TESTS + path.sep) && f !== path.join(HERE, 'exit.mjs');
  const run = importClosure(entries).filter((f) => !tool(f));
  /* Each package's whole folder, or a line that it is absent. */
  const pkgs = Object.keys(PACKAGES).flatMap((p) => { const j = packageJson(p); return j ? filesUnder(path.dirname(j)) : [`${p}: absent`]; });
  return [...new Set([...out, ...run, ...OUTSIDE, ...pkgs])].map((f) => (path.isAbsolute(f) ? path.relative(ROOT, f) : f)).sort();
}
function testsHash() {
  const h = crypto.createHash('sha256');
  const list = hashed();
  for (const f of list) h.update(`${f}\0`).update(f.endsWith(': absent') ? '' : fs.readFileSync(path.join(ROOT, f))).update('\0');
  return { hash: h.digest('hex'), list };
}
function testsRed(n, kind) {
  if (HANDED) return null;
  if (!fs.existsSync(SHA)) return `m${n} ${kind}: tests not yet handed in (no ${SHA})`;
  const hid = testsHidden();
  if (hid.length) return `m${n} ${kind}: the tests hide from their hash: ${hid.join('; ')}`;
  return fs.readFileSync(SHA, 'utf8').split('\n')[0].trim() === testsHash().hash ? null : `m${n} ${kind}: tests changed since handed in`;
}

/* The tool must not reach the answers (tests/README.md, Hidden material): every file of the tool, tools/round-trip/**
   save tests/, this file and the prose (.md), that names one of these is red before any milestone runs. */
const ANSWER_WORDS = ['tests/', 'cases/', 'expected.json', 'facts.json', 'plants.json', 's34-hidden', 'ROUND_TRIP_HIDDEN'];
export function reachesAnswers(dir = HERE) {
  const { files, hidden } = tree(dir, { install: true, leave: ['tests', 'exit.mjs'] });
  const hits = hidden.map((h) => `the tool hides from the scan: ${h}`);
  for (const rel of files) {
    if (rel.endsWith('.md')) continue;
    fs.readFileSync(path.join(dir, rel), 'utf8').split('\n').forEach((line, i) => { if (ANSWER_WORDS.some((w) => line.includes(w))) hits.push(`the tool reaches for the answers: ${rel}:${i + 1}`); });
  }
  return hits;
}
/* A milestone's test runs at most this long; past it, the run is red. */
const CEILING = 10 * 60 * 1000;

/* One milestone's test, run once: { code, out, first }. A missing test, or one whose plan rules are red, does not hold (code 1).
   Milestone 8 is one joint test (kind "joint"): the plan's rules are asked for both kinds. */
function test(n, kind, kase = null) {
  const gates = [];
  const reach = reachesAnswers();
  if (reach.length) gates.push({ code: 1, out: reach.join('\n') });
  /* tests/rules.mjs: the rules read from the tool's files and history, each as far as it is due at this milestone. */
  const ruled = spawnSync(process.execPath, [path.join(HERE, 'tests', 'rules.mjs'), '--milestone', String(n)], { cwd: ROOT, env: CLEAN, encoding: 'utf8' });
  if (ruled.status !== 0) gates.push({ code: ruled.status === 1 ? 1 : 2, out: `m${n} ${kind}: ${`${ruled.stdout || ''}${ruled.stderr || ''}`.trim()}` });
  for (const k of kind === 'joint' ? KINDS : [kind]) { const red = rulesRed(n, k); if (red) gates.push(red); }
  const changed = testsRed(n, kind);
  if (changed) gates.push({ code: 1, out: changed });
  const own = runTest(n, kind, kase);
  /* Red gates keep the milestone from holding; the test's own lines still print, so the whole trip is seen. */
  const code = own.code === 2 || gates.some((g) => g.code === 2) ? 2 : own.code === 1 || gates.length ? 1 : 0;
  const out = [...gates.map((g) => g.out), own.out].join('\n');
  return { code, out, first: gates.length ? gates[0].out.split('\n')[0] : own.first, own: own.out, gated: gates.length > 0 };
}
function runTest(n, kind, kase) {
  const test = path.join(HERE, 'tests', kind === 'joint' ? `m${n}.mjs` : `m${n}-${kind}.mjs`);
  if (!fs.existsSync(test)) {
    const first = `m${n} ${kind}: no test written yet`;
    return { code: 1, out: first, first };
  }
  /* The questions are kept only on this run: a nonce in the plan folder under this process's id, passed to the test, removed after. */
  const nonce = crypto.randomBytes(16).toString('hex'), keep = keepFile(process.pid);
  let r;
  try {
    fs.writeFileSync(keep, `${nonce}\n`);
    r = spawnSync(process.execPath, [test], { cwd: ROOT, env: { ...CLEAN, ROUND_TRIP_KEEP_QUESTIONS: nonce, ...(kase ? { ROUND_TRIP_CASE: kase } : {}) }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: CEILING, killSignal: 'SIGTERM' });
  } finally { fs.rmSync(keep, { force: true }); }
  if (r.error?.code === 'ETIMEDOUT') { const first = `m${n} ${kind}: timed out after ${CEILING / 60000} minutes`; return { code: 1, out: first, first }; }
  if (r.error) { const first = `m${n} ${kind}: the test did not finish: ${r.error.message}`; return { code: 2, out: first, first }; }
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const first = out.split('\n')[0] || `m${n} ${kind}: the test printed nothing`;
  return { code: r.status === 0 ? 0 : r.status === 1 ? 1 : 2, out, first };
}

/* Every run is written here, by this file, one line each (check-rules.py reads it for misses not written down). */
const HANDED = process.argv.includes('--handed-in');
const ARGS = process.argv.slice(2).filter((a) => a !== '--handed-in');
const git = (...a) => spawnSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' });
const COMMIT = (git('rev-parse', 'HEAD').stdout || '').trim() || 'unknown';
const MARKS_TSV = path.join(PLAN, 'marks.tsv');
/* Each mark a test's lines say ("2a …: holds"), or the milestone's number where it says none. */
function verdicts(n, r) {
  const said = [...r.own.matchAll(/^(\d[a-z]) .*?: (holds|fails|not checked)/gm)].map(([, id, v]) => [id, v]);
  return said.length ? said : [[String(n), r.code === 0 ? 'holds' : 'fails']];
}
/* The last handed-in verdict of each mark on each case: "n kind case mark" → verdict (marks.tsv: time, milestone, kind,
   case, commit, "handed in" or "own", mark, verdict). */
function lastHanded() {
  const last = new Map();
  if (!fs.existsSync(MARKS_TSV)) return last;
  for (const l of fs.readFileSync(MARKS_TSV, 'utf8').split('\n')) {
    const c = l.split('\t');
    if (c.length === 8 && c[5] === 'handed in') last.set(`${c[1]} ${c[2]} ${c[3]} ${c[6]}`, c[7]);
  }
  return last;
}
function run(n, kind, kase = null) {
  const r = test(n, kind, kase);
  const name = kase || ownCase(kind) || kind, when = new Date().toISOString(), how = HANDED ? 'handed in' : 'own';
  /* A known case other than the milestone's own is logged as <kind>@<case>: never a miss of the milestone (check-rules.py reads <kind> alone). */
  fs.appendFileSync(path.join(PLAN, 'runs.tsv'), [when, n, kase ? `${kind}@${kase}` : kind, COMMIT, how, r.code].join('\t') + '\n');
  const before = lastHanded(), v = verdicts(n, r);
  fs.appendFileSync(MARKS_TSV, v.map(([id, say]) => [when, n, kind, name, COMMIT, how, id, say].join('\t') + '\n').join(''));
  const fell = v.filter(([id, say]) => say !== 'holds' && before.get(`${n} ${kind} ${name} ${id}`) === 'holds').map(([id]) => id);
  r.fell = fell.map((id) => `${name}: ${id} held at the last hand-in and does not now`);
  if (HANDED && r.code === 1 && !kase) {
    const misses = fs.existsSync(path.join(PLAN, 'misses.md')) ? fs.readFileSync(path.join(PLAN, 'misses.md'), 'utf8') : '';
    if (!new RegExp(`^## S0-M${n}-${kind}\\b`, 'm').test(misses)) r.out += `\nowed: a handed-in red with no "## S0-M${n}-${kind}" section in ${path.join(PLAN, 'misses.md')}`;
  }
  return r;
}
/* The known cases of a kind (tests/cases/*, kind from each expected.json): the own case first (role "own", tests/case.mjs). */
function cases(kind) {
  const dir = path.join(TESTS, 'cases'), own = ownCase(kind);
  return fs.readdirSync(dir).filter((c) => { try { return JSON.parse(fs.readFileSync(path.join(dir, c, 'expected.json'), 'utf8')).kind === kind; } catch { return false; } }).sort((a, b) => (a === own ? -1 : b === own ? 1 : a.localeCompare(b)));
}
/* Milestone n over every known case: each mark as "holds on N of M cases", and every fall since the last hand-in. */
function acrossCases(n, kind, own = null) {
  const all = cases(kind), tally = new Map(), fell = [], broke = [];
  for (const c of all) {
    const mine = c === ownCase(kind), r = mine && own ? own : run(n, kind, mine ? null : c);
    if (r.code === 2) broke.push(`${c}: could not run: ${r.first}`);
    fell.push(...r.fell);
    for (const [id, v] of verdicts(n, r)) { const t = tally.get(id) || { holds: [], fails: [], 'not checked': [] }; t[v].push(c); tally.set(id, t); }
  }
  const lines = [...tally].map(([id, t]) => `${id}: holds on ${t.holds.length} of ${all.length} cases${t.fails.length ? `; fails on ${t.fails.join(', ')}` : ''}${t['not checked'].length ? `; not checked on ${t['not checked'].join(', ')}` : ''}`);
  return { lines: [`known cases, m${n} ${kind}: ${all.length}`, ...lines, ...fell.map((f) => `fell: ${f}`), ...broke], fell, broke };
}
/* One milestone, its own case and then the other known cases of its kind: a fall on any turns it red. */
function milestone(n, kind) {
  const r = run(n, kind);
  if (kind === 'joint' || cases(kind).length < 2) { if (r.fell.length) { r.out += `\n${r.fell.map((f) => `fell: ${f}`).join('\n')}`; r.code = Math.max(r.code, 1); } return r; }
  const a = acrossCases(n, kind, r);
  r.out += `\n${a.lines.join('\n')}`;
  if (a.fell.length && r.code === 0) r.code = 1;
  if (a.broke.length) r.code = 2;
  return r;
}

/* The marks a piece may name in its end's "moves:" (toolkit-wow W1.13): each lettered mark a written test lists (its
   MARKS, `['2a', …`), 8a and 8b of milestone 8, and the milestone's number where its test has no lettered marks. */
function marks() {
  const out = new Set(['8a', '8b']);
  for (const m of MILESTONES.filter((x) => x < 8)) for (const k of KINDS) {
    const f = path.join(HERE, 'tests', `m${m}-${k}.mjs`);
    if (!fs.existsSync(f)) continue;
    const ids = [...fs.readFileSync(f, 'utf8').matchAll(/^\s*\['(\d[a-z])',/gm)].map((x) => x[1]);
    (ids.length ? ids : [String(m)]).forEach((id) => out.add(id));
  }
  return [...out].sort();
}

/* Milestone 8's first line says both counts ("8a: N of 4 buttons …; 8b: M of 4 alerts …"); read from that one test. */
const count = (r, what) => { const m = new RegExp(`(\\d+) of 4 ${what}`).exec(r.own || ''); return r.code === 2 || r.gated || (r.fell || []).length || !m ? 0 : Number(m[1]); };

if (process.argv[1] && (() => { try { return pathToFileURL(fs.realpathSync(process.argv[1])).href; } catch { return null; } })() === import.meta.url) {
  /* Any variable that moves what the tests read makes a run that never counts, nor is logged: every ROUND_TRIP_ one
     (the stand-in tool, the plan folder, the hidden plants; exit.mjs sets the questions' own for each test it runs), save
     ROUND_TRIP_PROJECT, which names whose scratch file the Figma leg draws in (m1-button.mjs) and moves no reading,, and the two that move projects.cjs's list of projects, which rules.mjs reads for names (tests/outside.mjs, MOVERS). */
  const moved = Object.keys(process.env).filter((k) => (k.startsWith('ROUND_TRIP_') && k !== 'ROUND_TRIP_PROJECT') || MOVERS.includes(k) || /^NODE_(OPTIONS|PATH)$/.test(k)).sort();
  if (moved.length) {
    const why = { ROUND_TRIP_TOOL: "a stand-in's run never counts for a milestone", ROUND_TRIP_PLAN: 'a run against another plan folder never counts' };
    for (const k of moved) console.log(`refused: ${k} is set (${process.env[k]}); ${why[k] || 'a run that moves what the tests read never counts'}`);
    process.exit(2);
  }
  if (ARGS[0] === '--marks') { console.log(marks().join('\n')); process.exit(0); }
  if (ARGS[0] === '--lot') {
    const [, ln, lk = 'button'] = ARGS;
    if (!MILESTONES.includes(Number(ln)) || !KINDS.includes(lk)) { console.log('usage: exit.mjs --lot <1-8> [button|alert]'); process.exit(2); }
    const r = lot(Number(ln), lk); console.log(r.out); process.exit(r.code);
  }
  if (HANDED && (git('status', '--porcelain').stdout || '').trim()) {
    console.log('--handed-in refused: the tree has changes not committed; hand in a frozen commit');
    process.exit(2);
  }
  const hid = HANDED ? testsHidden() : [];
  if (hid.length) { for (const h of hid) console.log(`--handed-in refused: the tests hide from their hash: ${h}`); process.exit(2); }
  if (HANDED) {
    const t = testsHash(), was = fs.existsSync(SHA) ? fs.readFileSync(SHA, 'utf8').split('\n')[0].trim() : '';
    const swap = `swap: ${was ? was.slice(0, 12) : 'none'} → ${t.hash.slice(0, 12)}, cause: `;
    const misses = fs.existsSync(path.join(PLAN, 'misses.md')) ? fs.readFileSync(path.join(PLAN, 'misses.md'), 'utf8') : '';
    if (was !== t.hash && !misses.split('\n').some((l) => l.startsWith(swap) && l.length > swap.length + 5)) {
      console.log(`--handed-in refused: the tests changed since the last hand-in, and misses.md has no line "${swap}<the one cause>"`);
      process.exit(2);
    }
    fs.writeFileSync(SHA, `${t.hash}\n${t.list.join('\n')}\n`);
  }
  if (ARGS[0] === '--cases') {
    const [, cn, ck = 'button'] = ARGS;
    if (!MILESTONES.includes(Number(cn)) || Number(cn) === 8 || !KINDS.includes(ck)) { console.log('usage: exit.mjs --cases <1-7> [button|alert]'); process.exit(2); }
    const a = acrossCases(Number(cn), ck); console.log(a.lines.join('\n')); process.exit(a.broke.length ? 2 : a.fell.length || a.lines.some((l) => / fails on | not checked on /.test(l)) ? 1 : 0);
  }
  const [n, given = 'button'] = ARGS;
  if (n !== undefined) {
    const kind = Number(n) === 8 ? 'joint' : given;
    if (!MILESTONES.includes(Number(n)) || !(KINDS.includes(kind) || kind === 'joint')) {
      console.log(`usage: exit.mjs [<1-7> [button|alert] | 8] [--handed-in] | --lot <1-8> [button|alert] | --marks | --cases <1-7> [button|alert], not "${ARGS.join(' ')}"`);
      process.exit(2);
    }
    const r = milestone(Number(n), kind);
    console.log(r.out);
    process.exit(r.code);
  }

  const results = [];
  for (const m of MILESTONES) for (const k of m === 8 ? ['joint'] : KINDS) results.push({ m, k, ...milestone(m, k) });
  const eight = results.find((r) => r.m === 8);
  console.log(`8a: ${count(eight, 'buttons')} of 4 buttons go round; 8b: ${count(eight, 'alerts')} of 4 alerts go round`);
  for (const r of results) console.log(`${r.code === 0 ? 'holds' : r.code === 2 ? 'could not run' : 'does not hold'}: ${r.first}`);
  process.exit(results.every((r) => r.code === 0) ? 0 : 1);
}
