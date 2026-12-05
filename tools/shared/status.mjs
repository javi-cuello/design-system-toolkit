#!/usr/bin/env node
/*
 * tools/shared/status.mjs — a staged plan's three status tables, printed from stored files only (toolkit-standard §D 5,
 * §D 17): the plan (its stage table, its "Current stage:" line and that stage's fronts, read by claude-hooks/stages.mjs)
 * and each project's rounds ledger (`<home>/round-trip/rounds.jsonl`, component-contract REFERENCE.md "The rounds
 * ledger"). Nothing is measured here: a stage whose measure has no stored source says "not measured", never a number.
 *
 *   bin/status [--plan <file>]               Table 0 (every stage: progress, change since the last run, measure, oldest
 *                                            reading), Table 1 (the current stage's fronts), Table 2 (each project with
 *                                            a ledger × leg, total, stale)
 *   bin/status --exit <stage> --sweep "<counts>" [--plan <file>]   runs that stage's exit command (the first
 *                                            `backticked` text in its Exit cell) from the toolkit's root and logs its
 *                                            exit code with the exit sweep's counts by kind (stages.mjs logExit; §D 28),
 *                                            refused without them; the plan gate holds a stage done only on a logged 0;
 *                                            an exit that passes while a tracked JSON line in the toolkit still names
 *                                            "stage <id>" is logged 1, the lines named (waiversNaming)
 *
 * The plan is the session's (state-dir.mjs planPath, by CLAUDE_CODE_SESSION_ID) unless --plan names one. Projects are
 * the default projects root's, and TOOLKIT_PROJECTS_ROOT's too where it names another (only it, for a test's root
 * under the temp folder), each with a ledger. The last run's percentages are kept in the state folder for ▲/▼.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stateDir, planPath } from '../claude-hooks/state-dir.mjs';
import { CURRENT, currentStages, stageRows, exitCommand, logExit } from '../claude-hooks/stages.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { homes, root, defaultRoot } = createRequire(import.meta.url)('../snapshot/projects.cjs');
export const LEGS = ['figma', 'self', 'second', 'browser'];
/* The stages whose measure the ledger holds: which legs, and which count. Every other stage is "not measured" until its
   own stored source exists (coverage.mjs, the battery, the land log). */
export const MEASURES = {
  S1: { legs: ['figma'], count: 'same', label: 'Figma leg same' },
  S2: { legs: ['self', 'second'], count: 'strictly', label: 'self+second strict' },
  S2b: { legs: ['browser'], count: 'same', label: 'browser leg same' },
};
const WIDTH = 79; // every table line under 80 columns: the maintainer's rule for tables in a reply

/* A box-drawn table no wider than `max`: the widest column is cut (…) until it fits. */
export function render(head, rows, max = WIDTH) {
  const len = (s) => [...String(s)].length, cut = (s, w) => (len(s) > w ? [...String(s)].slice(0, w - 1).join('') + '…' : String(s));
  const w = head.map((h, i) => Math.max(len(h), ...rows.map((r) => len(r[i]))));
  while (w.reduce((a, b) => a + b, 0) + 3 * w.length + 1 > max) { const i = w.indexOf(Math.max(...w)); if (w[i] <= 4) break; w[i]--; }
  const line = (l, m, r) => l + w.map((x) => '─'.repeat(x + 2)).join(m) + r;
  // padded by what is shown (code points), as the widths were counted: padEnd counts UTF-16 units
  const row = (r) => '│' + r.map((c, i) => { const t = cut(c, w[i]); return ` ${t}${' '.repeat(w[i] - len(t))} `; }).join('│') + '│';
  return [line('┌', '┬', '┐'), row(head), line('├', '┼', '┤'), rows.map(row).join('\n' + line('├', '┼', '┤') + '\n'), line('└', '┴', '┘')].filter(Boolean).join('\n');
}
export const bar = (pct, n = 10) => { pct = Math.min(100, Math.max(0, pct)); const f = Math.round((pct / 100) * n); return '█'.repeat(f) + '░'.repeat(n - f) + ` ${String(pct).padStart(3)}%`; };

/* The projects with a rounds ledger, each with the last panel line per leg: a held-out line (`set`) left out, a line
   under an older definition than the leg's newest left out (two definitions never compare), and a draw's line
   (`at: 'draw'`) over fewer components than the leg's last round line left out (a few named components redrawn are not
   the library's reading). */
export function ledgers() {
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  const tmp = real(os.tmpdir()), r = real(root());
  const roots = r === tmp || r.startsWith(tmp + path.sep) ? [r] : [...new Set([real(defaultRoot()), r])];
  const out = [];
  for (const at of roots) for (const h of homes(at)) {
    let text; try { text = fs.readFileSync(path.join(h.home, 'round-trip', 'rounds.jsonl'), 'utf8'); } catch { continue; }
    const lines = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x && !x.set && LEGS.includes(x.leg));
    const newest = {}, last = {}, round = {};
    for (const x of lines) newest[x.leg] = Math.max(newest[x.leg] ?? -Infinity, Number(x.definition) || 0);
    for (const x of lines) {
      if ((Number(x.definition) || 0) < newest[x.leg]) continue;
      if (x.at === 'draw' && round[x.leg] && x.of < round[x.leg].of) continue;
      if (!x.at) round[x.leg] = x;
      last[x.leg] = x;
    }
    out.push({ label: h.name, last });
  }
  return out;
}
// a leg is read where its last line measured something with its inputs checked; a stale reading counts as not the same
const read = (x, count = 'same') => !!x && x.measured > 0 && Number.isFinite(x[count]) && !(Array.isArray(x.unchecked) && x.unchecked.length);

/* One stage's measure from the ledgers: { pct, label, at } or null (not measured). */
export function measure(id, all) {
  const m = MEASURES[id];
  if (!m) return null;
  let num = 0, den = 0, got = 0, oldest = null;
  for (const p of all) for (const leg of m.legs) {
    const x = p.last[leg];
    if (!read(x, m.count)) continue;
    num += x[m.count]; den += x.of; got++;
    if (!oldest || x.date < oldest) oldest = x.date;
  }
  if (!den) return null;
  return { pct: Math.round((100 * num) / den), label: `${m.label}, ${got}/${all.length * m.legs.length} read`, at: String(oldest).slice(0, 10) };
}

// the last run's percentages, per plan file: { <plan path>: { <stage>: pct } }, only the stages measured then
const lastFile = () => path.join(stateDir(), 'toolkit-status-last.json');
export function tables(text, all = ledgers(), before = {}) {
  const now = {}, t0 = stageRows(text).map((r) => {
    const m = measure(r.id, all);
    if (!m) return [r.id, 'not measured', '–', Object.entries(r.cells).find(([h]) => /^measure\b/i.test(h))?.[1] || '', '–'];
    now[r.id] = m.pct;
    const d = before[r.id] === undefined ? '–' : m.pct > before[r.id] ? `▲${m.pct - before[r.id]}` : m.pct < before[r.id] ? `▼${before[r.id] - m.pct}` : '0';
    return [r.id, bar(m.pct), d, m.label, m.at];
  });
  const cur = currentStages(text)[0];
  // the current stage's fronts: its "- F<n> …" lines, up to the next heading
  const after = cur ? text.slice(text.search(new RegExp(CURRENT, 'im'))) : '';
  const body = after.split('\n').slice(1), end = body.findIndex((l) => /^#/.test(l));
  const t1 = (end < 0 ? body : body.slice(0, end)).map((l) => l.match(/^\s*[-*]\s+\**(F\d+[a-z]?)\b\**[\s:]*(.*)/)).filter(Boolean).map((m) => [m[1], m[2]]);
  const t2 = all.map((p) => {
    // a leg never read is "–"; one whose last reading was stale is "unmeasured", never its old number
    const cells = LEGS.map((leg) => (read(p.last[leg]) ? `${p.last[leg].same}/${p.last[leg].of}` : p.last[leg] ? 'unmeasured' : '–'));
    const got = LEGS.map((leg) => p.last[leg]).filter((x) => read(x));
    const of = got.reduce((a, x) => a + x.of, 0), same = got.reduce((a, x) => a + x.same, 0);
    const stale = LEGS.reduce((a, leg) => a + (p.last[leg]?.stale || 0), 0);
    return [p.label, ...cells, of ? `${Math.round((100 * same) / of)}%` : '–', String(stale)];
  });
  const out = [
    `Table 0 · stages (current: ${cur || 'none'})`, render(['Stage', 'Bar + %', '▲▼', 'Measure', 'At'], t0),
    `Table 1 · ${cur || 'no current stage'}: fronts`, render(['Front', 'What'], t1.length ? t1 : [['–', 'none listed under the current stage']]),
    'Table 2 · projects × legs (last panel reading)', render(['Project', 'Figma', 'self', 'second', 'browser', 'total', 'stale'], t2.length ? t2 : [['none', '', '', '', '', '', '']]),
  ].join('\n');
  return { out, now };
}

/* The tracked JSON lines in `root` that still name `stage` ("stage S4b", any case, a whole word, so S4 never matches
   S4b; "stage S4.1" or "S4-b" do read as S4): a waiver left for a stage that closes outlives it (round-trip's S0 sweep,
   2026-12-05: waivers naming a closed stage). Repo-wide, so stage ids in tracked files are unique across the repo's
   staged plans (§D 28). A grep that fails is thrown, never read as none. */
export function waiversNaming(stage, root) {
  const r = spawnSync('git', ['-C', root, 'grep', '-n', '-i', '-w', '-F', `stage ${stage}`, '--', '*.json'], { encoding: 'utf8' });
  if (r.status === 1) return [];
  if (r.status !== 0) throw new Error(`git grep for "stage ${stage}" failed in ${root}: ${String(r.stderr || r.error?.message || r.status).trim()}`);
  return r.stdout.split('\n').filter(Boolean);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const session = process.env.CLAUDE_CODE_SESSION_ID, file = opt('--plan') || (session ? planPath(session) : null);
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { console.error(`status: no plan to read (${file || 'no --plan and no CLAUDE_CODE_SESSION_ID'})`); process.exit(2); }
  const stage = opt('--exit');
  if (a.includes('--exit')) {
    const row = stageRows(text).find((r) => r.id === stage), cmd = exitCommand(row);
    if (!row) { console.error(`status: the plan's stage table has no row ${stage}`); process.exit(2); }
    if (!cmd) { console.error(`status: ${stage}'s Exit cell names no command in backticks: write the command there first`); process.exit(2); }
    const sweep = opt('--sweep');
    if (!sweep || sweep.startsWith('--')) { console.error(`status: --sweep "<counts by kind>" is required: the exit sweep's counts, e.g. --sweep "6 hacks, 11 loose ends" (or "none found"), go on the exit's log line (§D 28)`); process.exit(2); }
    const r = spawnSync('sh', ['-c', cmd], { cwd: TOOLKIT, stdio: 'inherit' });
    let code = r.status ?? 1;
    let left = [];
    // TOOLKIT_STATUS_WAIVERS_ROOT moves where the waivers are read, for the tests only
    try { left = code === 0 ? waiversNaming(stage, process.env.TOOLKIT_STATUS_WAIVERS_ROOT || TOOLKIT) : []; } catch (e) { console.error(`status: ${e.message}`); code = 1; }
    if (left.length) { console.error(`status: ${stage}'s exit passed, but ${left.length} waiver(s) still name "stage ${stage}": build each or move it to a later stage\n${left.slice(0, 20).map((l) => `  ${l}`).join('\n')}`); code = 1; }
    logExit({ stage, code, at: new Date().toISOString(), command: cmd, plan: path.resolve(file), sweep });
    console.log(`status: ${stage} exit ${code} (${cmd}), logged`);
    process.exit(code);
  }
  const key = path.resolve(file);
  let all = {}; try { all = JSON.parse(fs.readFileSync(lastFile(), 'utf8')); } catch { /* the first run */ }
  if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
  const before = all[key] && typeof all[key] === 'object' ? all[key] : {};
  const { out, now } = tables(text, ledgers(), before);
  console.log(out);
  try { fs.writeFileSync(lastFile(), JSON.stringify({ ...all, [key]: now })); } catch { /* read-only: no change shown next time */ }
}
