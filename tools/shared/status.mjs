#!/usr/bin/env node
/*
 * tools/shared/status.mjs — a staged plan's status tables, printed from stored files only (toolkit-standard §D 5,
 * §D 17): the plan (its stage table, its "Current stage:" line and that stage's fronts, read by claude-hooks/stages.mjs)
 * and each project's rounds ledger (`<home>/round-trip/rounds.jsonl`, component-contract REFERENCE.md "The rounds
 * ledger"). Nothing is measured here: a stage whose measure has no stored source says "not measured", never a number.
 *
 *   bin/status [--plan <file>]               Table 0 (every stage: progress, change since the last run, measure, oldest
 *                                            reading; and, where the table orders its stages, rank, blocked-by, unblocks;
 *                                            the current stage "unvalidated" until its re-validation is written), Table 1 (the current stage's fronts), Table 2 (each project with
 *                                            a ledger × leg, total, stale), Table 3 (a current stage with a target: its exit
 *                                            count per project × set × leg, its previous reading, the move and a bar), under the train's one line (train.mjs summaryLine); first, any wait for the
 *                                            measuring lock past ten minutes, with its holder (lock.mjs longWaits)
 *   node tools/shared/status.mjs --meets S1|S2 --projects <label,label…> [--root <path>]   a stage's exit from the ledgers, no plan: exit 0
 *                                            only when each project's panel AND held-out set read at the stage's target
 *                                            (MEASURES), nothing stale by today's inputs (eval.mjs --figma-stale) and
 *                                            nothing owed, and no report open on the tools its legs run (legTools) that is
 *                                            neither settled nor held (a hold for a later stage counts at any age), each named; else 1, each project's shares printed, a missing reading
 *                                            "not measured" (never a pass); not met, a last line names the projects
 *                                            under the bar as the blocker a whole-stage re-measure waits on
 *   node tools/shared/status.mjs --meets S3 --projects <label,label…> [--root <path>]   S3's first gate: exit 0 only when each
 *                                            project's ledger holds a whole accessibility line (leg `a11y`) for its panel, and
 *                                            for its held-out set where it keeps one: none stale, by today's inputs
 *                                            too, every component measured, the static gates run on each
 *                                            (static-gates.mjs withBytes); else 1, each lacking one named. No
 *                                            finding is judged here: the land refuses a gained one (reading-gate.mjs)
 *   bin/status --due                          the reports this session still has to handle before its checkout (reports.mjs
 *                                            due): claimed by it, or routed to its name with no one on it; exit 1 when any
 *   bin/status --counts <stage>                each of the stage's criteria: its start (phases.json), and the toolkit sample's
 *                                            number at the first land that logged one and at the newest, or the command that
 *                                            reads it (land-counts.mjs); exit 1, each named, while one has no start or the
 *                                            newest land did not log it
 *   bin/status --machines                     each registered project's origin: its wip/* branches holding commits its main
 *                                            lacks (machines.mjs), a private project named by its alias (privacy.cjs
 *                                            aliasOf), never its label; exit 0 at none, 1 with any, 2 when an origin was
 *                                            not read and none is listed
 *   bin/status --exit <stage> --sweep "<counts>" [--plan <file>]   runs that stage's exit command (the first
 *                                            `backticked` text in its Exit cell) from the toolkit's root and logs its
 *                                            exit code with the exit sweep's counts by kind (stages.mjs logExit; §D 28),
 *                                            refused without them; the plan gate holds a stage done only on a logged 0;
 *                                            an exit that passes while a tracked JSON line in the toolkit still names
 *                                            "stage <id>" is logged 1, the lines named (waiversNaming); refused, nothing
 *                                            run, while the stage's own lines settle a gap with no source cited (§D 10),
 *                                            or while the plan holds no review of the stage's work that answers every
 *                                            principle and covers its last commit, or answers "met" where one of the
 *                                            principle's numbers is not 0, or an item a principle counts is worse than at the
 *                                            stage's start, or was not measured then or now
 *                                            (principlesReview; §D 0), or a statement of the round trip (coverage.json
 *                                            `mission`) that the stage claims is not shown true, or one an earlier exit logged
 *                                            true is now said false or has lost a test (statementsOf), or while the plan holds no exit
 *                                            sweep: one full read, for each area a reader whose own report says what the plan does, then a
 *                                            short read of all that came after it, clean at the stage's last
 *                                            commit (sweepOf). Where the plan closes the stage's list of reports (stages.mjs stageList),
 *                                            only those on it refuse the exit; the others are printed, and counted on the log's line. A stage whose exit is
 *                                            already logged 0 is not asked again; after a logged 0 it names the checkout owed.
 *                                            Where the plan owns a list left for later (it stands in plans/<plan>/, or its Source line names that folder,
 *                                            which holds later.md), that list's stored reading is printed and refuses the exit
 *                                            while an item is past its count and not put off, a signal went unread, or the
 *                                            reading is missing or predates the toolkit's HEAD or the last commit to later.md (state-dir.mjs laterList);
 *                                            nothing is run to read that list, and one git cannot date refuses too
 *   bin/status --checkout <stage>[,<stage>] [--plan <file>]   what the stages' work left behind (phase-checkout.mjs): eight
 *                                            lines, each clean, left by name, carried to a stage still to run, or "not read".
 *                                            Clean, with each stage's exit logged 0, it is recorded beside the exits
 *                                            (stages.mjs logCheckout), and the stages that need them may open. Exit 0
 *                                            clean, 1 something left or an exit not logged, 2 a line not read
 *
 *   bin/status --progress [--plan <file>]    the plan's phases or work items (its "## Progress" lines), and under them the milestones
 *                                            of the phase in work, where it has any (claude-hooks/progress.mjs progressOf): what the hooks ask a session to show the person (claude-hooks/progress.mjs);
 *                                            exit 2 with no rows, or with a line there it could not read
 *
 * The plan is the session's (state-dir.mjs planPath, by CLAUDE_CODE_SESSION_ID) unless --plan names one. Projects are
 * the default projects root's, every registered root's (as --meets reads them), and TOOLKIT_PROJECTS_ROOT's too where it
 * names another (only it, for a test's root under the temp folder), each with a ledger. A stage takes a ledger measure
 * only where its Measure cell names eval, the ledger's writer. ▲/▼ is against each leg's previous ledger reading.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { planPath, plansDir, laterList, laterShown } from '../claude-hooks/state-dir.mjs';
import { shown, currentSection, currentStages, stageRows, exitCommand, logExit, logCheckout, tornExits, exitsFile, stagesToRun, planTitle, stageOrder, orderWarning, loggedExits, cellOf, stageText, samePlan, noteCurrent, revalidationGaps, openingGaps, stageList, recordTree, REPORTS_SHAPE, OFF_SHAPE, PROGRESS_SHAPE } from '../claude-hooks/stages.mjs';
import { progressOf, sourceOf, drawnText, TABLE_HEAD, MILESTONE_HEAD } from '../claude-hooks/progress.mjs';
import { EXIT_ANSWER, REASON, reviewBlock, readReview, errorLine, SWEEP, SWEPT, SWEPT_BY, LEFT_BY, sweepFaults, sweepReads, principleList, principleAnswers, principleGaps, openStages, heldStage, NO_LIST } from '../claude-hooks/moves.mjs';
import { LINES } from '../claude-hooks/gates.mjs';
import { TRAILER, linesOf, sessionNamed, sessionsOf, signedOf, unnamed } from './phase-checkout.mjs';
import { listOf, counts, worse, against, oneStore, calledThen } from '../toolkit-check/principles.mjs';
import { keyOf } from './count.mjs';
import { importClosure } from './import-closure.mjs';
import { unread } from './phases.mjs';
import { openAmong, storeUnread, storePath, lines as reportLines } from '../claude-hooks/reports.mjs';
import { unresearched } from '../claude-hooks/loose-ends.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { homes, homeIn, root, defaultRoot, registeredRoots } = createRequire(import.meta.url)('../snapshot/projects.cjs');
export const LEGS = ['figma', 'self', 'second', 'browser'];
/* What a stage's legs run: the tools' folders, and each file outside them the readers import, but for the lock and the
   worktrees, which a run needs and no reading rests on. An open report on any of it may be a false reading, so --meets
   is not met over it (a stage was called met with 31 open, one a false green found two hours later: 2026-12-22). */
export const LEG_TOOLS = ['tools/component-contract', 'tools/parity', 'tools/snapshot', 'tools/tokens', 'plugins/design-system-snapshot'];
export function legTools() {
  const at = (f) => path.join(TOOLKIT, f), readers = ['from-code', 'to-code', 'to-figma', 'oracle-figma'].map((f) => at(`tools/component-contract/${f}.mjs`));
  const files = importClosure(readers, new Set(['lock', 'worktree'].map((f) => at(`tools/shared/${f}.mjs`)))).map((f) => path.relative(TOOLKIT, f));
  return [...LEG_TOOLS, ...files.filter((f) => !LEG_TOOLS.some((t) => f.startsWith(`${t}/`)))];
}
/* The stages whose measure the ledger holds: which legs, and which count. Every other stage is "not measured" until its
   own stored source exists (coverage.mjs, the battery, the land log). */
export const MEASURES = {
  // (S1's exit counts the library tier: Figma-refused rows set aside, each by its figma-fact, the strict share shown
  // beside it: the person's ruling of 2026-12-08, the plan's Rulings; a ledger line from before set-asides were
  // recorded has none, so its set-aside share is its strict one)
  S1: { legs: ['figma'], count: 'setAside', strict: 'same', label: 'Figma leg same', target: 95 },
  // (S2's exit counts the same apart from named gaps (eval.mjs isSameApartFromGaps: rows generator-unsaid or of a row kind
  // NAMED_GAPS sets aside (none today), of a fixed kind list, no guess), the strict share and the gaps by kind shown beside it: the person's ruling of 2026-12-15,
  // the plan's Rulings, "S2's tier", as S1's; a ledger line from before the tier was recorded has none, so its tier share
  // is its strict one. And it holds each self reading to have read the same twice: eval.mjs --self --twice, the plan's
  // measure "eval --self --twice": a measure that does not repeat is no measure)
  S2: { legs: ['self', 'second'], count: 'apartFromGaps', strict: 'strictly', gaps: 'gapsByKind', restated: true, label: 'self+second tier', target: 95, repeats: true },
  S2b: { legs: ['browser'], count: 'same', label: 'browser leg same' },
};
const WIDTH = 79; // every table line under 80 columns: the maintainer's rule for tables in a reply

/* The columns a text takes in a terminal: two for a wide character (East Asian, an emoji), none for a mark on the one before it. */
const WIDE = /\p{Emoji_Presentation}|\uFE0F|[\u1100-\u115F\u2E80-\u303E\u3041-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6\u{20000}-\u{3FFFD}]/u, letters = new Intl.Segmenter();
const lettersOf = (s) => [...letters.segment(String(s))].map((x) => x.segment);
const columns = (s) => lettersOf(s).reduce((n, c) => n + (WIDE.test(c) ? 2 : /^[\p{M}\p{Cf}]+$/u.test(c) ? 0 : 1), 0);
/* A cell's text over as many lines as its column asks, broken at spaces, a longer word where it must be. A nested row's lines stand under its name. */
function folded(text, w) {
  const out = [], under = String(text).startsWith('└ ') ? '  ' : '';
  let line = '';
  const next = () => { out.push(line); line = under; };
  for (const word of String(text).split(' ')) {
    if (line.trim() && columns(`${line} ${word}`) > w) next(); else if (line.trim()) line += ' ';
    for (const c of lettersOf(word)) { if (columns(line + c) > w) next(); line += c; }
  }
  return [...out, line];
}
/* A box-drawn table no wider than `max`: the widest column not `kept` (by index) is cut (…) until it fits.
   `wide`, every row the widths are taken from, makes two tables one width. With it no cell is cut: a long one goes on over more lines. */
export function render(head, rows, max = WIDTH, kept = [], wide = null) {
  const len = columns, cut = (s, w) => { const all = lettersOf(s); if (len(s) <= w) return String(s); while (len(all.join('')) > w - 1) all.pop(); return `${all.join('')}…`; };
  const w = head.map((h, i) => Math.max(len(h), ...(wide || rows).map((r) => len(r[i]))));
  while (w.reduce((a, b) => a + b, 0) + 3 * w.length + 1 > max) { const free = w.map((x, i) => (kept.includes(i) ? -1 : x)), i = free.indexOf(Math.max(...free)); if (w[i] <= 4) break; w[i]--; }
  const line = (l, m, r) => l + w.map((x) => '─'.repeat(x + 2)).join(m) + r;
  // padded by the columns it takes, as the widths were counted: padEnd counts UTF-16 units
  const drawn = (r) => '│' + r.map((t, i) => ` ${t}${' '.repeat(w[i] - len(t))} `).join('│') + '│';
  const row = (r) => { const cells = r.map((c, i) => (wide ? folded(c, w[i]) : [cut(c, w[i])])); return Array.from({ length: Math.max(...cells.map((c) => c.length)) }, (_, k) => drawn(cells.map((c) => c[k] || ''))).join('\n'); };
  return [line('┌', '┬', '┐'), row(head), line('├', '┼', '┤'), rows.map(row).join('\n' + line('├', '┼', '┤') + '\n'), line('└', '┴', '┘')].filter(Boolean).join('\n');
}
/* A line of prose under a table, broken at spaces into lines under 80 columns, the rest indented. */
export const wrap = (text, max = WIDTH) => {
  const out = [];
  let line = '';
  for (const word of String(text).split(' ')) {
    if (line && [...`${line} ${word}`].length > max) { out.push(line); line = `  ${word}`; } else line = line ? `${line} ${word}` : word;
  }
  return [...out, line].join('\n');
};
// (floored, the cells and the number: a share under a whole-number target never shows it, 94.96 is 94%, and a full bar is 100%)
export const bar = (pct, n = 10) => { pct = Math.min(100, Math.max(0, pct)); const f = Math.floor((pct / 100) * n + 1e-9); return '█'.repeat(f) + '░'.repeat(n - f) + ` ${String(Math.floor(pct + 1e-9)).padStart(3)}%`; };
/* The progress tables: the plan's phases, and under them, as wide, the milestones of the one in work, where it has any. */
export function progressTables(rows, milestones = []) {
  const drawn = (r) => [r.item, r.done || '', r.pct === null ? '' : bar(r.pct).replace(/ +/, ' '), r.waits].map(drawnText), sets = [[TABLE_HEAD, rows], [MILESTONE_HEAD, milestones]].filter(([, x]) => x.length).map(([head, x]) => [head, x.map(drawn)]);
  return sets.map(([head, x]) => render(head, x, WIDTH, [1, 2], [...sets.map(([h]) => h), ...sets.flatMap(([, x]) => x)])).join('\n\n');
}

/* The projects with a rounds ledger, each with the last panel line per leg: a held-out line (`set`) left out, a line
   under an older definition than the leg's newest left out (two definitions never compare), and a draw's line
   (`at: 'draw'`) over fewer components than the leg's last round line left out (a few named components redrawn are not
   the library's reading); `prev` holds, per leg, the line before `last` by the same rules (what it moved from); `lines` every line
   that is the set's reading, oldest first, older definitions and draws included (measure.mjs strictOfLedgers). `{ set: 'held-out' }` reads the held-out set's lines instead, by the same rules; `{ registered: true }`
   adds the roots registered in round-trip-roots (the outside libraries), not read for the tables. `legs`: the lines read. */
export function ledgers({ set, registered, legs = LEGS } = {}) {
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  const tmp = real(os.tmpdir()), r = real(root());
  const roots = r === tmp || r.startsWith(tmp + path.sep) ? [r] : [...new Set([real(defaultRoot()), r, ...(registered ? registeredRoots().map(real) : [])])];
  const out = [];
  // (a project a run points at a worktree, TOOLKIT_WORKTREE, is read from that worktree's home, as projects.cjs lists it: the
  // main checkout's older ledger was judged in its place, report 48dce84c)
  for (const at of roots) for (const h0 of homes(at)) {
    const h = { ...h0, home: homeIn(h0.name, h0.home) };
    let text; try { text = fs.readFileSync(path.join(h.home, 'round-trip', 'rounds.jsonl'), 'utf8'); } catch { continue; }
    const lines = text.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((x) => x && (set ? x.set === set : !x.set) && legs.includes(x.leg) && !x.partial);
    // a held-out set's size is the floor for its lines: the set's own record (--make-held-out's list) where there is one, else the most
    // components any of its lines measured; a later redraw of a few is never the set's reading
    let floor = 0;
    if (set) { try { floor = JSON.parse(fs.readFileSync(path.join(h.home, 'round-trip', 'held-out.json'), 'utf8')).components.length; } catch { floor = Math.max(0, ...lines.map((x) => Number(x.of) || 0)); } }
    const kept = set ? lines.filter((x) => !(x.of < floor)) : lines, newest = {}, last = {}, prev = {}, round = {};
    for (const x of lines) newest[x.leg] = Math.max(newest[x.leg] ?? -Infinity, Number(x.definition) || 0);
    for (const x of kept) {
      if ((Number(x.definition) || 0) < newest[x.leg]) continue;
      if (x.at === 'draw' && round[x.leg] && x.of < round[x.leg].of) continue;
      if (!x.at) round[x.leg] = x;
      // (the reading before the last, by the same rules: what the last one moved from)
      if (last[x.leg]) prev[x.leg] = last[x.leg];
      last[x.leg] = x;
    }
    out.push({ label: h.name, last, prev, lines: kept, home: h.home, root: at });
  }
  return out;
}
// a leg is read where its last line measured something with its inputs checked; a stale reading counts as not the same
// (a tier's count a line from before it was recorded lacks reads as the stricter count it stands beside)
const BELOW = { setAside: 'same', apartFromGaps: 'strictly' };
const valueOf = (x, count) => (count in BELOW && !Number.isFinite(x[count]) ? x[BELOW[count]] : x[count]);
const read = (x, count = 'same') => !!x && x.measured > 0 && Number.isFinite(valueOf(x, count)) && !(Array.isArray(x.unchecked) && x.unchecked.length);
/* One ledger line's share under stage `id`'s exit count: { n, of, pct, pass }, pct floored to a tenth (94.96 shows 94.9) and
   pass exact against the target (94.9% fails 95), or null where the line is not read. What --meets judges each leg and
   set by, and what bin/status shows per project, set and leg: one formula. */
export function legShare(id, x) {
  const m = MEASURES[id];
  if (!m || !read(x, m.count)) return null;
  const n = valueOf(x, m.count);
  return { n, of: x.of, pct: Math.floor((1000 * n) / x.of) / 10, pass: !!m.target && 100 * n >= m.target * x.of };
}

/* One stage's measure from the ledgers: { pct, label, at } or null (not measured). A stage with a target is its weakest
   leg × set (panel, and the held-out set's `held`) over every project, by legShare: --meets holds each alone to the
   target, so a pooled share would show a stage met where one leg is not; one without a target is pooled. */
export function measure(id, all, held = []) {
  const m = MEASURES[id];
  if (!m) return null;
  if (m.target) {
    let low = null, got = 0, oldest = null;
    for (const [set, ps] of [['panel', all], ['held-out', held]]) for (const p of ps) for (const leg of m.legs) {
      const s = legShare(id, p.last[leg]);
      if (!s) continue;
      got++;
      if (!low || s.pct < low.pct) low = { pct: s.pct, at: `${p.label} ${set === 'panel' ? '' : 'held-out '}${leg}` };
      if (!oldest || p.last[leg].date < oldest) oldest = p.last[leg].date;
    }
    if (!low) return null;
    return { pct: low.pct, label: `${low.at} lowest, ${got} read`, at: String(oldest).slice(0, 10) };
  }
  let num = 0, den = 0, got = 0, oldest = null;
  for (const p of all) for (const leg of m.legs) {
    const x = p.last[leg];
    if (!read(x, m.count)) continue;
    num += valueOf(x, m.count); den += x.of; got++;
    if (!oldest || x.date < oldest) oldest = x.date;
  }
  if (!den) return null;
  return { pct: Math.round((100 * num) / den), label: `${m.label}, ${got}/${all.length * m.legs.length} read`, at: String(oldest).slice(0, 10) };
}

/* Why today's inputs were not checked for the sets a ledger has a line for (null the panel, or 'held-out'), or null:
   staleNow's error, what it could not compute, or a set its answer does not hold (a library whose contracts are gone
   answers `sets: []`), which nobody judged and is never read as none stale. */
const uncheckedOf = (today, keys) => {
  if (!today || today.error || today.unchecked) return today && (today.error || today.unchecked);
  const gone = keys.filter((key) => !(today.sets || []).some((s) => (s.set || null) === key));
  return gone.length ? `the answer holds no ${gone.map((key) => (key ? `${key} set` : 'panel')).join(' and no ')}` : null;
};
/* A stage's exit from the ledgers: each named project's panel and held-out readings of the stage's legs, all at or over
   the stage's `target` percent (exact, never rounded up: 94.9% fails), nothing stale and nothing owed. A project, a set
   or a leg with no reading is "not measured", never a pass. Stale is judged by today's inputs, not the count a line froze
   when it was written: `staleNow(project, legs)` (the CLI's: eval.mjs --stale-today, every project's asked at once by staleAll, staleToday, the rule a report and
   --check read) → { sets: [{ set, stale: { '<leg> <component>': why }, unread?, unrepeated? }], unchecked } or { error };
   a set's stale count is the more of the two, and inputs that could not be checked fail it. A component of a set with no
   reading today (`unread`) fails it, a line's `of` counting only what was read; under a stage that `repeats`, so does a
   self reading not seen read the same twice (`unrepeated`). A line that still `owes` its base a component (eval.mjs
   roundFlips: flipped, or not drawn) fails it too, the components named. Without `staleNow`, the lines' own counts.
   → { ok, rows: [[project, panel, held-out, stale, owed, verdict]], bars: [shares at the target, per project], under:
   [both shares read, fresh by today's inputs and under the target, per project: what blocks a whole-stage re-measure] } */
export function meets(id, projects, panelLedgers, heldLedgers, root = null, { staleNow = null } = {}) {
  const m = MEASURES[id];
  if (!m?.target) throw new Error(`stage ${id} has no target in MEASURES`);
  const found = (label) => foundIn(panelLedgers, label, root);
  const of = (all, home, leg) => all.find((p) => p.home === home)?.last[leg];
  const staleOf = (xs) => xs.reduce((a, x) => a + (x?.stale || 0), 0);
  // (each leg its own share, each held to the target: pooled, a leg at 100% carried one under it; shown leg by leg)
  const share = (xs) => { if (!xs.every((x) => read(x, m.count))) return null; const each = xs.map((x) => legShare(id, x));
    return { pct: Math.min(...each.map((e) => e.pct)), shown: each.map((e) => `${e.pct}%`).join(' / '), pass: each.every((e) => e.pass) }; };
  const rows = projects.map((label) => {
    const at = found(label);
    // a label under several roots is never picked by file order: --root says which
    if (at.length > 1) return { row: [label, 'not measured', 'not measured', '0', '0', `found under ${at.length} roots (${at.map((p) => p.root).join(', ')})`], pass: false };
    const home = at[0]?.home, pa = m.legs.map((leg) => of(panelLedgers, home, leg)), pb = m.legs.map((leg) => of(heldLedgers, home, leg));
    const a = share(pa), b = share(pb);
    // the held-out set is read under the panel's definition, or the two shares are not comparable
    const older = !!a && !!b && pb.some((x, i) => (Number(x.definition) || 0) !== (Number(pa[i].definition) || 0));
    // (stale by today's inputs where they are asked, never fewer than the line froze)
    const today = at[0] && staleNow ? staleNow(at[0], m.legs) : null;
    const nowOf = (set) => Object.keys(((today?.sets || []).find((s) => (s.set || null) === set) || {}).stale || {}).length;
    const unchecked = uncheckedOf(today, [[pa, null], [pb, 'held-out']].filter(([xs]) => xs.some(Boolean)).map(([, set]) => set));
    const stale = Math.max(staleOf(pa), nowOf(null)) + Math.max(staleOf(pb), nowOf('held-out'));
    const owed = [...new Set([...pa, ...pb].flatMap((x) => (Array.isArray(x?.owed) ? x.owed : [])))].sort();
    const listOf = (field) => [...new Set((today?.sets || []).flatMap((s) => (Array.isArray(s[field]) ? s[field] : Object.keys(s[field] || {}))))].sort();
    const unread = listOf('unread'), unrepeated = m.repeats ? listOf('unrepeated') : [];
    // (under a stage that repeats, each line holds the readings judged today: every reading it counted (`read`, by its own
    // key) is the one there now, and none there now is left out of it; a line that names none is bound to nothing)
    const unbound = !m.repeats || !today || today.error ? [] : [...new Set(m.legs.flatMap((leg, i) => [[pa[i], null], [pb[i], 'held-out']].flatMap(([x, set]) => {
      if (!x) return [];
      const now = Object.fromEntries(Object.entries(((today.sets || []).find((s) => (s.set || null) === set) || {}).readings || {}).filter(([k]) => k.startsWith(`${leg} `)).map(([k, v]) => [k.slice(leg.length + 1), v]));
      if (!x.read || typeof x.read !== 'object') return [`${leg}${set ? ` ${set}` : ''}: its line names no readings`];
      return [...new Set([...Object.keys(x.read), ...Object.keys(now)])].filter((c) => !x.read[c] || x.read[c] !== now[c]).map((c) => `${leg} ${c}`);
    })))].sort();
    const pass = !!a && !!b && a.pass && b.pass && !stale && !older && !owed.length && !unchecked && !unread.length && !unrepeated.length && !unbound.length;
    // (inputs not checked come first: a self or second reading they would have judged is then counted stale, which is no finding)
    const why = [unchecked && 'not checked', !a && 'no panel', !b && 'no held-out', a && !a.pass && 'panel low', b && !b.pass && 'held-out low', older && 'held-out on another definition', stale && 'stale', owed.length && `owes ${owed.join(', ')}`,
      unread.length && `not read today: ${unread.join(', ')}`, unrepeated.length && `not read twice the same (eval.mjs --self --twice): ${unrepeated.join(', ')}`,
      unbound.length && `read since its round line (eval.mjs --panel --held-out --diff --round): ${unbound.join(', ')}`].filter(Boolean).join(', ');
    // (the strict share beside the gated one, leg by leg, where the stage keeps both: where it differs, and always where
    // the stage also lists its gaps)
    const strictOf = (xs, got) => { if (!m.strict || !got || !xs.every((x) => read(x, m.strict))) return '';
      const shown = xs.map((x) => `${Math.floor((1000 * x[m.strict]) / x.of) / 10}%`).join(' / ');
      return shown === got.shown && !m.gaps ? '' : ` (strict ${shown})`; };
    // (and the gaps the gated count sets aside, by kind, over the stage's legs: a line under the table per project)
    const gapsOf = (xs) => { const by = {}; for (const x of xs) for (const [k, n] of Object.entries((x && x[m.gaps]) || {})) by[k] = (by[k] || 0) + n;
      const l = Object.entries(by).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)); return l.length ? l.map(([k, n]) => `${k} ${n}`).join(', ') : 'none'; };
    const note = m.gaps && (a || b) ? `${label}, named gaps set aside: panel ${a ? gapsOf(pa) : 'not measured'}; held-out ${b ? gapsOf(pb) : 'not measured'}` : null;
    // (and the units whose parts were compared by their share of a parent of another size, eval-causes.mjs restatedIn: in the
    // share, so said beside it, per set and leg)
    const moved = (xs) => m.legs.map((leg, i) => { const r = xs[i] && xs[i].restated; return `${leg} ${!r ? 'not recorded' : r.units ? `${r.units}, up to ${r.px}px` : 'none'}`; }).join(' / ');
    const restated = m.restated && (a || b) ? `${label}, units compared by their share of a parent of another size (no source bounds the difference, so each is counted here and in no share): panel ${moved(pa)}; held-out ${moved(pb)}` : null;
    const notes = [note, restated, unchecked && `${label}, today's inputs not checked (${unchecked}): its Stale count is not today's, read it again`].filter(Boolean);
    return { row: [label, a ? `${a.shown}${strictOf(pa, a)}` : 'not measured', b ? `${b.shown}${strictOf(pb, b)}` : 'not measured', String(stale), String(owed.length), pass ? 'pass' : why], pass, notes, unchecked, bar: !!a && !!b && a.pass && b.pass,
      // (under: both shares read, fresh by today's inputs (nothing stale, unread, unchecked or read since its round line),
      // and under the target; a stale or unread one is the re-measure's to read, never a blocker of it)
      under: !!a && !!b && !(a.pass && b.pass) && !stale && !unchecked && !unread.length && !unbound.length };
  });
  // (`unchecked`: per project, why today's inputs could not be checked, or null)
  // (`bars`: per project, its panel and held-out shares at the target, whatever else fails it: measure.mjs reads the
  // self leg twice on it)
  return { ok: rows.length > 0 && rows.every((r) => r.pass), target: m.target, rows: rows.map((r) => r.row), notes: rows.flatMap((r) => r.notes || []), unchecked: rows.map((r) => r.unchecked || null), bars: rows.map((r) => !!r.bar), under: rows.map((r) => !!r.under) };
}
/* What blocks a stage not met, from meets' result: the projects whose fresh reading is under the bar (meets `under`),
   the line naming them, else ''. One not measured, stale or unread is no blocker of a re-measure: reading it is the remedy. */
export const underBar = (r) => { const ps = r.rows.filter((row, i) => r.under[i]).map((row) => row[0]);
  return ps.length ? `\nblocked by ${ps.join(', ')}, under the bar: a whole-stage re-measure waits on their fronts (measure.mjs refuses it; one alone, --projects <it>, runs)` : ''; };
/* S3's first gate, off the ledgers' accessibility lines (`panel`, `held`: ledgers read with `legs: ['a11y']`): what each
   project lacks, by name, a held-out set where it keeps one (held-out.json) included. A set's line is whole only with no
   reading stale, every component of the set measured and in its `quality`, and the static gates run on each (its `bytes`,
   none in `notRun` or `missing`: static-gates.mjs withBytes); and the self readings it was counted on are none stale or
   unread by today's inputs, asked as meets asks them (`staleNow(project, ['self'])`), each component of the set today on
   the line and each reading it names (`read`) the one there now. A component is counted, never named: one may be held out. → [line], none where all have theirs. */
export function lacksQuality(projects, panel, held, root = null, { staleNow = null } = {}) {
  return projects.flatMap((label) => {
    const at = foundIn(panel, label, root);
    if (at.length !== 1) return [at.length ? `${label}: found under ${at.length} roots (${at.map((p) => p.root).join(', ')}): name one with --root` : `${label}: no rounds ledger`];
    const { home, last } = at[0], keeps = fs.existsSync(path.join(home, 'round-trip', 'held-out.json'));
    const sets = [['panel', last.a11y, null], ...(keeps ? [['held-out set', held.find((p) => p.home === home)?.last.a11y, 'held-out']] : [])];
    const none = sets.filter(([, x]) => !x).map(([set]) => set), bare = sets.filter(([, x]) => x && !x.bytes).map(([set]) => set);
    const today = staleNow ? staleNow(at[0], ['self']) : null, unchecked = uncheckedOf(today, sets.filter(([, x]) => x).map(([, , key]) => key));
    const part = sets.filter(([, x]) => x).flatMap(([set, x, key]) => {
      const on = Object.keys(x.quality || {}), now = (today?.sets || []).find((s) => (s.set || null) === key), n = (o) => Object.keys(o || {}).length;
      const without = x.bytes ? on.filter((c) => !x.bytes[c]).length : 0, unrun = new Set([...Object.keys(x.notRun || {}), ...Object.keys(x.missing || {})]).size;
      const off = ((now && now.names) || []).filter((c) => !on.includes(c)).length;
      // (as meets binds a leg's line: the reading each component was judged on is the one there now)
      const moved = now?.readings && x.read ? on.filter((c) => !x.read[c] || x.read[c] !== now.readings[`self ${c}`]).length : 0;
      const why = [x.stale !== 0 && `${x.stale ?? 'an unsaid number of'} stale`, !(x.of > 0 && x.measured === x.of && on.length === x.of) && `${Math.min(x.measured ?? 0, on.length)} of ${x.of ?? 'an unsaid number'} measured`,
        without && `${without} with no static gates`, unrun && `${unrun} a static gate did not run on`, n(now?.stale) && `${n(now.stale)} stale by today's inputs`, n(now?.unread) && `${n(now.unread)} not read today`, now?.readings && !x.read && 'it names no readings', moved && `${moved} read since`, off && `${off} of the set today not on it`].filter(Boolean);
      return why.length ? [`${label}: the accessibility line of its ${set} is not whole: ${why.join(', ')}`] : [];
    });
    return [none.length && `${label}: no accessibility line for its ${none.join(' and ')}`, bare.length && `${label}: no static gates on the accessibility line of its ${bare.join(' and ')}`, ...part, unchecked && `${label}: today's inputs not checked (${unchecked})`].filter(Boolean);
  });
}
/* The ledgers of `label` meets reads, under `root` where one is named: more than one is refused there, never picked. */
export function foundIn(panelLedgers, label, root = null) {
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  return panelLedgers.filter((p) => p.label === label && (!root || real(p.root) === real(root)));
}
/* Today's stale, unread and unrepeated readings of a project's ledger sets on `legs`, asked of eval.mjs --stale-today
   under the project's own root (its last stdout line, JSON), or { error }. */
const staleAsk = (p, legs) => [process.execPath, [path.join(TOOLKIT, 'tools', 'component-contract', 'eval.mjs'), '--project', p.label, '--stale-today', '--legs', legs.join(',')], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: p.root }, maxBuffer: 1 << 26 }];
const staleSaid = (r) => {
  const last = String(r.stdout || '').trim().split('\n').pop();
  if (r.status !== 0) return { error: `eval.mjs --stale-today exit ${r.status ?? r.error?.message}: ${String(r.stderr || '').trim().split('\n').pop() || 'no reason given'}` };
  try { return JSON.parse(last); } catch { return { error: `eval.mjs --stale-today said no JSON (${last.slice(0, 80)})` }; }
};
export function staleNow(p, legs, run = spawnSync) { return staleSaid(run(...staleAsk(p, legs))); }
/* staleNow of every project in `ps` at once, each its own process: { project → its answer }, what the CLI hands meets.
   One after another, five took 16 min (2026-12-17), each a single core's work. */
export async function staleAll(ps, legs, run = spawnCollected) {
  const got = await Promise.all(ps.map((p) => run(...staleAsk(p, legs)).then(staleSaid)));
  return new Map(ps.map((p, i) => [p, got[i]]));
}
// (spawnSync's { status, stdout, stderr, error }, without blocking: what staleAll and bin/train ready run each ask with;
// `timeout` ms, where given, kills it and answers an error, as spawnSync's does)
export const spawnCollected = (bin, args, { env, cwd, timeout } = {}) => new Promise((resolve) => {
  const c = spawn(bin, args, { env, cwd, stdio: ['ignore', 'pipe', 'pipe'] }), out = [], err = [];
  const timer = timeout ? setTimeout(() => { c.kill('SIGKILL'); resolve({ status: null, error: Object.assign(new Error(`did not finish in ${Math.round(timeout / 1000)} s, killed`), { code: 'ETIMEDOUT' }), stdout: '', stderr: '' }); }, timeout) : null;
  c.stdout.on('data', (d) => out.push(d)); c.stderr.on('data', (d) => err.push(d));
  c.on('error', (error) => { clearTimeout(timer); resolve({ status: null, error, stdout: '', stderr: '' }); });
  c.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') }); });
});

// A stage takes the rounds ledger's measure only where its own Measure cell names eval, the ledger's writer: a plan whose
// stages are only called S1 and S2 is no round-trip plan (2026-12-09: a project's plan showed the round trip's 100% and
// 3%). And over every registered root, as --meets reads them: the default root alone read 2 of the round trip's 5.
// A plan whose table orders its stages (stages.mjs stageOrder, §D 28) shows each stage's rank among the unblocked (done,
// or – while blocked), what blocks it and what it unblocks; the reading's date then joins its measure, so the table
// stays under 80 columns. An older plan's table is as before, with orderWarning's line under it.
const moved = (a, b) => (a > b ? `▲${a - b}` : a < b ? `▼${b - a}` : '0');
export function tables(text, all = ledgers({ registered: true }), held = ledgers({ set: 'held-out', registered: true }), { plan = null, exits = loggedExits(), blocks, seen = noteCurrent } = {}) {
  const order = stageOrder(text, plan, exits, ...(blocks ? [blocks] : []));
  // (the move is against each leg's previous reading in the ledger, where it has one: never against the last time this
  // table was printed, which showed 0 on every rerun with nothing measured between)
  const before = all.map((p) => ({ ...p, last: { ...p.last, ...p.prev } })), heldBefore = held.map((p) => ({ ...p, last: { ...p.last, ...p.prev } }));
  const evalMeasured = (r) => /\beval\b/i.test(cellOf(r, 'Measure') || '');
  const t0 = stageRows(text).map((r) => {
    const cell = cellOf(r, 'Measure') || '';
    const m = evalMeasured(r) ? measure(r.id, all, held) : null;
    let row;
    if (!m) row = [r.id, 'not measured', '–', cell, '–'];
    else {
      // (no leg with a reading before its last: nothing moved from, so "–", never a 0 that reads as "held")
      const b = [...all, ...held].some((p) => MEASURES[r.id].legs.some((leg) => read(p.prev?.[leg], MEASURES[r.id].count))) && measure(r.id, before, heldBefore);
      row = [r.id, bar(m.pct), b ? moved(Math.floor(m.pct), Math.floor(b.pct)) : '–', m.label, m.at];
    }
    if (!order.shaped) return row;
    const s = order.stages.find((x) => x.id === r.id);
    const out = [...s.dependents, ...s.outside.map((u) => `${u.kind} ${u.id}`)];
    return [r.id, s.done ? 'done' : s.rank ? String(s.rank) : '–', row[1], row[2], row[4] === '–' ? row[3] : `${row[4].slice(5)} ${row[3]}`, s.blockedBy.join(', ') || '–', out.length ? `${out.length}: ${out.join(', ')}` : '–'];
  });
  const warn = orderWarning(text);
  const cur = currentStages(text)[0];
  // a stage made current owes its re-validation before its first full-size edit (§D 28): shown until it is written
  const rec = cur && plan ? seen(plan, cur) : null, unvalidated = rec ? [...revalidationGaps(text, rec), ...openingGaps(text, rec, plan)] : [];
  // the current stage's fronts: its "- F<n> …" lines, up to the next heading
  const t1 = currentSection(text).split('\n').map((l) => l.match(/^\s*[-*]\s+\**(F\d+[a-z]?)\b\**[\s:]*(.*)/)).filter(Boolean).map((m) => [m[1], m[2]]);
  // a label under more than one root (a trial copy beside the project) is told apart by a mark and its root named under
  // the table: two rows of one name with two numbers read as one project contradicting itself
  const roots = [...new Set(all.map((p) => p.root))], twice = (p) => all.filter((q) => q.label === p.label).length > 1;
  const MARK = '²³⁴⁵⁶⁷⁸⁹', other = roots.slice(1).filter((r) => all.some((p) => p.root === r && twice(p))), mark = (r) => MARK[other.indexOf(r)] || '*';
  const shown = (p) => (other.includes(p.root) && twice(p) ? `${p.label}${mark(p.root)}` : p.label);
  const marked = other.map((r) => wrap(`${mark(r)} under ${r}`));
  // each leg counted as the stage that measures it counts it (MEASURES), never the plain same: S2's self 15/30, not 16
  const countOf = (leg) => Object.values(MEASURES).find((m) => m.legs.includes(leg))?.count || 'same';
  const t2 = all.map((p) => {
    // a leg never read is "–"; one whose last reading was stale is "unmeasured", never its old number
    const cells = LEGS.map((leg) => (read(p.last[leg], countOf(leg)) ? `${valueOf(p.last[leg], countOf(leg))}/${p.last[leg].of}` : p.last[leg] ? 'unmeasured' : '–'));
    const got = LEGS.filter((leg) => read(p.last[leg], countOf(leg)));
    const of = got.reduce((a, leg) => a + p.last[leg].of, 0), same = got.reduce((a, leg) => a + valueOf(p.last[leg], countOf(leg)), 0);
    const stale = LEGS.reduce((a, leg) => a + (p.last[leg]?.stale || 0), 0);
    return [shown(p), ...cells, of ? `${Math.round((100 * same) / of)}%` : '–', String(stale)];
  });
  // the current stage's exit count, per project, set and leg, each against its previous reading: what --meets judges
  // (legShare), not its verdict (stale, owed and repeats are --meets's own); no move where the set's size changed, and
  // the bar floors, so a share short of the target never shows it
  const curRow = cur && stageRows(text).find((r) => r.id === cur), exit = curRow && evalMeasured(curRow) && MEASURES[cur]?.target ? MEASURES[cur] : null;
  const t3 = !exit ? [] : all.flatMap((p) => [['panel', p], ['held-out', held.find((q) => q.home === p.home)]].flatMap(([set, q]) => exit.legs.map((leg) => {
    const x = q?.last[leg], y = q?.prev[leg], a = legShare(cur, x), b = legShare(cur, y);
    if (!x) return null;
    return [shown(p), set, leg, b ? `${b.n}/${b.of}` : y ? 'unmeasured' : '–', a ? `${a.n}/${a.of}` : 'unmeasured', a && b && a.of === b.of ? moved(a.n, b.n) : '–', a ? bar(Math.floor(a.pct)) : '–'];
  }).filter(Boolean)));
  const out = [
    `Table 0 · stages (current: ${cur || 'none'}${unvalidated.length ? ', unvalidated' : ''}${order.shaped ? `, top unblocked: ${order.top || 'none'}` : ''})`,
    order.shaped ? render(['Stage', 'Rank', 'Bar + %', '▲▼', 'Measure', 'Blocked by', 'Unblocks'], t0, WIDTH, [0, 1, 2, 3]) : render(['Stage', 'Bar + %', '▲▼', 'Measure', 'At'], t0),
    ...[warn, ...order.warnings].filter(Boolean).map((w) => wrap(`warning: ${w}`)), ...order.gaps.map((g) => wrap(`order: ${g}`)), ...unvalidated.map((g) => wrap(`unvalidated: ${g}`)), ...(rec ? [wrap(leftOf(text, cur, plan))] : []),
    `Table 1 · ${cur || 'no current stage'}: fronts`, render(['Front', 'What'], t1.length ? t1 : [['–', 'none listed under the current stage']]),
    'Table 2 · projects × legs (last panel reading, each leg by its stage\'s count)', render(['Project', 'Figma', 'self', 'second', 'browser', 'total', 'stale'], t2.length ? t2 : [['none', '', '', '', '', '', '']]), ...marked,
    ...(exit ? [wrap(`Table 3 · ${cur} exit count (${exit.count}, ${exit.target}% each), from the previous reading`),
      render(['Project', 'Set', 'Leg', 'Was', 'Now', '▲▼', 'Bar + %'], t3.length ? t3 : [['none', '', '', '', '', '', '']], WIDTH, [1, 2, 3, 4, 5, 6]),
      ...(t3.length ? marked : []), wrap(`the verdict (stale, owed, read twice): bin/status --meets ${cur} --projects <labels>`)] : []),
  ].join('\n');
  return { out };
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

/* A stage's work reviewed against the principles before its exit (toolkit-standard §D 0; the person, 2026-12-23: "Each
   phase must review work against principles before exiting"): a plan block, one line a principle, judged as the push
   gate judges a review's answers (claude-hooks/moves.mjs). `### Principles review of <stage> at <commit> (<date>)`. */
const reviewHead = (stage, at, date) => `### Principles review of ${stage} at ${at} (${date})`;
/* A stage's review as its checkout reads it: { block, why }, `why` each line of the plan about it that does not read or that refuses. */
async function reviewOf(text, stage, root) {
  const { block, errors } = reviewBlock(text, stage);
  return { block, why: [...errors.map(errorLine), ...(block ? (await statementsOf(block, stage, root, text, principleList())).why : [])] };
}
/* Whether a logged exit is this plan's: by its file, or its title where the file moved. */
const ofPlan = (e, plan, text) => samePlan(e, plan, planTitle(text));
/* When the last of this plan's other stages exited, each by its first logged 0 (one run again moves nothing), or ''.
   `but`: stages left out; `before`: an exit after it is not looked at. */
function lastExit(text, plan, stage, { but = [stage], before = '' } = {}) {
  const first = new Map();
  for (const e of loggedExits()) if (e.code === 0 && !but.includes(e.stage) && !first.has(e.stage) && ofPlan(e, plan, text)) first.set(e.stage, e.at);
  return [...first.values()].filter((at) => !before || at < before).sort().pop() || '';
}
/* The day this machine saw a stage become current: at the path the plan left, where it moved in the middle of it. */
const becameCurrent = (plan, stage) => ((r) => r.began || r.since)(noteCurrent(plan, stage));
/* What main held at a time (ms), as this machine knew it: the reflog of origin/main, or of this tree where there is no such branch. A
   commit's own dates say when it was made, never when it landed: a land replays it first and pushes it after its checks.
   → { sha, from }: '' where the reflog does not reach that far back, and `from`, the first time it holds (0 with none). */
function mainAt(git, ms) {
  const ref = git('rev-parse', '--verify', '--quiet', 'origin/main') ? 'refs/remotes/origin/main' : 'HEAD';
  const kept = git('reflog', 'show', '--date=unix', '--format=%H %gd', ref, '--').split('\n').map((l) => l.match(/^(\w+) .*@\{(\d+)\}$/)).filter(Boolean).map(([, sha, t]) => ({ sha, at: t * 1000 }));
  return { sha: kept.find((k) => k.at <= ms)?.sha || '', from: kept.at(-1)?.at || 0 };
}
/* The commit a stage's work began from: what main held at that last exit (lastExit), so what each exit compares starts where the one before it ended; with none
   logged, on the day the stage became current. By the commits' own dates where the reflog does not reach. `before`: as lastExit's. */
function stageStart(text, plan, stage, git, before = '') {
  const at = lastExit(text, plan, stage, { before }) || (currentStages(text).includes(stage) ? `${becameCurrent(plan, stage)}T00:00:00` : '');
  return at ? mainHeld(git, at) : '';
}
const mainHeld = (git, at) => mainAt(git, Date.parse(at)).sha || git('rev-list', '-1', '--first-parent', `--before=${at}`, 'HEAD');
/* When a plan was first committed in its own git, a rename followed: its file, else the document its Source line names; '' in none. */
const planFirst = (text, plan) => [plan, sourceOf(text) && path.join(plansDir(), sourceOf(text))].filter((f) => f && fs.existsSync(f)).map((f) => fs.realpathSync(f)).map((f) => gitIn(path.dirname(f))('log', '--follow', '--format=%cI', '--', path.basename(f)).split('\n').pop()).find(Boolean) || '';
/* Whose a commit is, by the plan's own sessions (phase-checkout.mjs signedOf), never by the commit that was read: → { by, why }. One no
   session signed is not known to be another's, so it is the stage's; where the plan's sessions cannot be told every one is, and `why` says it. */
function workers(text, plan) {
  try { const not = unnamed(text, plan); if (not) throw new Error(not); const by = signedOf(sessionsOf(text, plan), linesOf(text).signs); return { by: (t) => by(t) !== false, why: [] }; } catch (e) { return { by: null, why: [e.message] }; }
}
/* The commits of a range → [{ sha, said, at: when it was made, its: the stage's (workers), lines }], `lines` the ones it changed, a file's
   added or taken out, whichever is more (as gates.mjs counts them): counted where `sized`. */
const commitsOf = (git, by, range, sized = false) => git.must('log', '--no-merges', `--format=%x01%H%x00%h %s%x00%cI%x00${TRAILER}`, ...(sized ? ['--numstat'] : []), ...range).split('\x01').filter(Boolean).map((c) => {
  const [head, ...files] = c.split('\n'), [sha, said, at, signs] = head.split('\0');
  return { sha, said, at, its: by ? by(signs) : true, lines: files.reduce((n, l) => n + Math.max(...(l.match(/^(\d+)\t(\d+)\t/) || [0, 0, 0]).slice(1).map(Number)), 0) };
});
/* The commits after the reviewed one, the stage's and the other sessions' (commitsOf). */
const unreviewed = (at, git, main, by, sized) => commitsOf(git, by, [`^${at}`, 'HEAD', ...(main ? [main] : [])], sized);
/* The round trip's statements (coverage.json `mission`, coverage.mjs missionAt) at a stage's exit, by the lines a reviewer who
   did not make the work wrote in the principles review, `<id>: true|false|not shown — <who tried what, and what they saw>`:
   true only where the line says so and every row of the statement has a test (that they pass is the land's to show, and the
   review names a landed commit). The review is a closed form: a line of it that is neither a principle's answer nor a
   statement's, one the mission has, or one that is not plain text (a mark strikes out, hides or splits an answer), refuses the exit,
   so none is passed over; notes go under a heading of their own. The stages are those of the plan whose title
   starts as the mission's `plan`, never told by its file, which a next plan may take over: another plan's are asked
   nothing, said where the mission has a stage of that name. A reason is three words or more, the form's own never one; that
   it says what was seen is the reader's to judge. `list`: the principles. → { said, why, held: the ids true, asks: the lines to write } */
async function statementsOf(got, stage, root, text, list) {
  const { missionAt } = await import('../component-contract/coverage.mjs');
  let m; try { m = missionAt(root); } catch (e) { return { said: '', why: [`the round trip's statements do not read: ${e.message.trim().split('\n')[0]}`], held: [], asks: [] }; }
  const its = (title) => !!m.plan && String(title).startsWith(m.plan);
  if (!its(planTitle(text))) return { said: m.stages[stage] ? `the round trip's statements: not asked, ${stage} here being no stage of "${m.plan || 'no plan named'}" (coverage.json, the mission's \`plan\`)` : '', why: readReview(got?.body, { list, statements: [], first: got?.first }).errors.map(errorLine), held: [], asks: [] };
  const claims = m.stages[stage] || [], was = new Set(loggedExits().filter((e) => e.code === 0 && its(e.title)).flatMap((e) => e.statements || []));
  const gone = [...new Set([...claims, ...was])].filter((id) => !m.statements.some((s) => s.id === id));
  const { statements: read, errors: unread } = readReview(got?.body, { list, statements: m.statements.map((s) => s.id), first: got?.first });
  const judged = m.statements.map((s) => {
    // (of two lines the one that is not true counts)
    const mine = read.filter((r) => r.id === s.id), { answer, saw } = mine.find((r) => r.answer !== 'true') || mine[0] || {};
    const lacks = [!answer && 'no line of the review says who tried what, and what they saw', s.state !== 'tested' && `${s.count} have a test${s.state === 'part' ? ', or a waiver owes it one' : ''}`].filter(Boolean);
    return { ...s, said: !!answer, answer: answer === 'true' && lacks.length ? 'not shown' : answer || 'not shown', why: [saw, ...lacks].filter(Boolean).join('; ') };
  });
  const own = judged.filter((s) => claims.includes(s.id) || s.said), rest = judged.filter((s) => !own.includes(s)).map((s) => s.id);
  const rows = stageRows(text).map((r) => r.id), absent = Object.entries(m.stages).filter(([s]) => !rows.includes(s)).map(([s, ids]) => `${s} (${ids.join(', ')})`);
  const asks = judged.filter((s) => claims.includes(s.id)).map((s) => `${s.id}: true|false|not shown — <${REASON}; an agent: ${s.agent}; someone who did not make it: ${s.someoneElse}>`);
  return { asks, held: judged.filter((s) => s.answer === 'true').map((s) => s.id),
    said: [`the round trip's statements, ${stage} claiming ${claims.join(', ') || 'none'}:`, ...own.map((s) => `  ${s.id} ${s.says}: ${s.answer} (${s.why})`), ...(rest.length ? [`  not shown, and not ${stage}'s to show: ${rest.join(', ')}`] : [])].join('\n'),
    why: [...absent.map((s) => `the plan's stage table has no row for ${s}: no exit would ever ask for those statements; write its row, or give them to a stage the plan has (coverage.json, the mission's \`stages\`)`), ...unread.map((e) => `"${e.line}" is a line of the review that reads as no answer (line ${e.n}: ${e.why}): no principle's ("A: met — …") and no statement's, or is not plain text (none of ~ * < >); a note goes under a heading of its own, and an answer is written "<id>: true|false|not shown — <${REASON}>", in three words or more, the id one of ${m.statements.map((s) => s.id).join(', ')}`), ...gone.map((id) => `statement ${id} is not in the mission (coverage.json), and ${claims.includes(id) ? `${stage} claims it` : 'an earlier exit logged it true'}`), ...judged.filter((s) => (claims.includes(s.id) && s.answer !== 'true') || (was.has(s.id) && (s.answer === 'false' || s.state !== 'tested'))).map((s) => `statement ${s.id} is ${s.answer}${was.has(s.id) ? ', and an earlier exit logged it true' : ''}: ${s.why}`)] };
}
/* What is left of the current stage, a line of counts. How many of its criteria are met is left out: no reading is stored by its id. */
function leftOf(text, stage, plan) {
  const tree = recordTree(), l = stageList(text, stage, plan, { tree }), block = reviewBlock(text, stage, SWEEP).block, sweep = block && sweepOf(text, plan, stage, tree);
  const swept = !block ? 'not started' : !sweep.refused ? `closed (${sweep.said})` : !sweep.full.length ? 'full read done' : 'full read not whole';
  return `left of ${stage}: reports ${l.closed ? `${openAmong(l.ids).length} open of ${l.ids.length} listed` : 'not listed, so it cannot exit'}; sweep ${swept}`;
}
/* Why a block of the plan (its principles review, its exit sweep) does not cover the stage's work: `at`, its commit, is not in this
   tree's history, has not landed, or a commit of the stage's work came after it. */
function unlanded(...of) { try { return behind(...of); } catch (e) { if (!(e instanceof UnreadGit)) throw e; return [e.message]; } }
function behind(kind, got, at, git, { by, why: lost }) {
  // (no remote here: this tree's history is all there is)
  const main = git('rev-parse', '--verify', '--quiet', 'origin/main'), late = at && git('merge-base', at, 'HEAD') === at ? unreviewed(at, git, main, by).filter((c) => c.its).map((c) => c.said) : null, why = [...lost];
  if (!main && git('remote')) why.push(`whether its ${kind} is of what landed is not known: origin/main is not here (git fetch origin main)`);
  if (late && main && git('merge-base', at, main) !== at) why.push(`its ${kind} is of ${got.at}, which has not landed: origin/main has it not`);
  if (!late) why.push(`its ${kind} is of ${got.at}, which is no commit of this tree's history (a land rebases: name the landed one)`);
  else if (late.length) why.push(`its ${kind} is stale: ${late.length} commit(s) of its work came after ${got.at}; ${kind === 'sweep' ? 'a fresh reader reads them, on a line of its own under the others, "fixes at <the last>: …"' : `${kind} them, then head the block with the last`}\n${late.slice(0, 5).map((l) => `    ${l}`).join('\n')}${late.length > 5 ? `\n    and ${late.length - 5} more` : ''}`);
  return why;
}
/* A git call that failed where its silence would read as no work. */
class UnreadGit extends Error {}
/* git in `root`: what it said, '' where it failed. */
const gitIn = (root) => {
  const run = (a) => spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return Object.assign((...a) => { const r = run(a); return r.status === 0 ? r.stdout.trim() : ''; }, { must: (...a) => { const r = run(a); if (r.status !== 0) throw new UnreadGit(`git ${a[0]} did not answer, so the work after a read cannot be told: ${(r.stderr || r.error?.message || `it ended ${r.signal || r.status}`).trim().split('\n')[0]}`); return r.stdout.trim(); } });
};
/* When a commit of `root` was made, by its name in a plan. */

const sinceIn = (root) => (at) => gitIn(root)('log', '-1', '--format=%cI', `${at}^{commit}`);
/* Why a full read of `at` is of too little of the stage's work, `began` when its first reader was asked: of none, at or before the
   commit the stage began from; main held work of it by then that is not in it (mainAt), or may have, where the reflog does not reach that
   day; or what came after it is more than it read, which a short read would then take in place of a full one. A round of fixes is never that:
   it is more than what was read and more than a full-size piece (gates.mjs LINES) for each of the `finds` its reads left. Where a stage has
   no start on record, what it read cannot be counted, so more after it than a round of fixes is read again. */
function earlyRead(text, plan, stage, at, began, git, by, finds) {
  // (a stage beside it that exited since, both worked at once, moves no start back over what was read; and a plan first seen
  // here in the middle of its stage has a day on record that is no start of it)
  const before = new Date(began).toISOString(), known = lastExit(text, plan, stage, { before }) || currentStages(text).includes(stage) && ((r) => !r.first || r.began)(noteCurrent(plan, stage));
  const start = known ? stageStart(text, plan, stage, git, before) : '', main = git('rev-parse', '--verify', '--quiet', 'origin/main');
  const after = at ? unreviewed(at, git, main, by, true).filter((c) => c.its) : [], few = (cs) => cs.slice(0, 5).map((c) => `    ${c.said}`).join('\n'), of = `its full read is of ${at.slice(0, 9)}`;
  // (with no work after it there is none a short read would take in its place)
  if (!after.length) return [];
  if (start && !git.must('rev-list', '-1', `${start}..${at}`)) return [`${of}, at or before where ${stage} began (${start.slice(0, 9)}): it read none of its work, ${after.length} commit(s) since`];
  const held = mainAt(git, began), there = new Set(held.sha ? git.must('rev-list', `^${at}`, held.sha).split('\n') : []);
  // (with no reflog of that day: one made since was not there; of one made before, nothing here says)
  const missed = after.filter((c) => (held.sha ? there.has(c.sha) : Date.parse(c.at) < began));
  if (missed.length) return [held.sha ? `${of}, and main held ${missed.length} commit(s) more of ${stage}'s work when its reader was asked: read all of it at once, at the last\n${few(missed)}`
    : `${of}, and whether main held ${missed.length} commit(s) more of ${stage}'s work when its reader was asked (${before}) is not known: this machine's record of main (git reflog) starts ${held.from ? new Date(held.from).toISOString() : 'nowhere'}: read all of it at once, at the last\n${few(missed)}`];
  const lines = (cs) => cs.reduce((n, c) => n + c.lines, 0), more = lines(after);
  if (more <= LINES * Math.max(1, finds)) return [];
  const read = start ? lines(commitsOf(git, by, [at, `^${start}`], true).filter((c) => c.its)) : 0;
  return more > read ? [`${of}, ${start ? `which held ${read} changed line(s) of ${stage}'s work` : `${stage} has no start on record to count what it held from`}, and ${more} came after it, in ${after.length} commit(s): that is no round of fixes, so read all of it at once, at the last\n${few(after)}`] : [];
}
/* A stage's exit sweep (moves.mjs SWEEP) → { refused, full, said, others }: `refused`, why it does not stand, '' where it does: none in the
   plan, one whose last read does not cover its work, a read that does not follow the one before it, or a line whose reader does not
   bear it out; `full`, what is wrong with its full read alone; `said`, what it read, and `others`, the commits other sessions
   made after its last read: no reader was asked for those, so they are counted, and refuse nothing. */
function sweepOf(...of) {
  try { return sweepRead(...of); } catch (e) { if (!(e instanceof UnreadGit)) throw e; return { full: [e.message], said: '', others: 0, refused: `\n  - ${e.message}` }; }
}
function sweepRead(text, plan, stage, root) {
  const git = gitIn(root), sha = (c) => git('rev-parse', '--verify', '--quiet', `${c}^{commit}`);
  const { block: got, errors } = reviewBlock(text, stage, SWEEP), reads = got ? sweepReads(got) : [];
  // (each read's commit comes after the one before it, so the last one landed says they all did)
  const astray = reads.slice(1).map((c, i) => [reads[i], c]).filter(([was, c]) => !sha(was) || git('merge-base', sha(was), sha(c) || 'HEAD') !== sha(was)).map(([was, c]) => `its fixes at ${c} do not follow the read before them: ${was} is no commit before that one here`);
  const whose = workers(text, plan), after = (c) => (sha(c) ? unreviewed(sha(c), git, git('rev-parse', '--verify', '--quiet', 'origin/main'), whose.by) : []), others = got ? after(reads.at(-1)).filter((c) => !c.its).length : 0;
  // (as many as each line says, which sweepFaults holds to its reader's own)
  const finds = got ? [...got.body.matchAll(/: (\d+) left — read by /g)].reduce((n, m) => n + Number(m[1]), 0) : 0;
  const judged = (full) => sweepFaults({ ...got, stage, since: sinceIn(root), full, early: (began) => earlyRead(text, plan, stage, sha(got.at), began, git, whose.by, finds) });
  const why = [...errors.map(errorLine), ...(got ? [...unlanded('sweep', { at: reads.at(-1) }, sha(reads.at(-1)), git, whose), ...astray, ...judged(false)] : [`the plan holds no sweep of ${stage}'s work for hacks and loose ends`])];
  const now = git('rev-parse', '--short=9', git('merge-base', 'HEAD', 'origin/main') || 'HEAD');
  const said = got && `full read at ${got.at}; ${after(got.at).filter((c) => c.its).length} commit(s) of its work after it, in short reads; ${others} commit(s) of other sessions after the last read, in none`;
  return { full: got ? judged(true) : [], said, others, refused: why.length ? `${why.map((w) => `\n  - ${w}`).join('')}\nOne full read: fresh readers, each sent a task that holds "sweep of ${stage} at <commit>" and names its areas, go through all ${stage} put on main and report a line an area, "<area>: clean" or, all on that one line, "<area>: <n> left, <find>; <find>". What they find is fixed and landed. Then a short read: one more fresh reader, sent "sweep of ${stage} at <the last commit> since <the full read's>", the word "fixes" and each find, word for word, reads that diff alone, whatever is in it, and reports "fixes: clean" or "fixes: <n> left, <find>; <find>"; what it finds is fixed and only that diff read again. Write in the plan, under "# Log"${got ? ', in the one block' : ''}, and nothing else before the next heading:\n### ${SWEEP} of ${stage} at ${got?.at || now} (${got?.date || new Date().toLocaleDateString('sv')})\n${SWEPT.map((a) => `${a}: ${SWEPT_BY}`).join('\n')}\n(an area with finds) <area>: ${LEFT_BY}\n(after the full read, where it found anything or a commit came after it) fixes at ${now}: ${SWEPT_BY}` : '' };
}
/* The files commit `x` changed, by the names they have at HEAD: each later rename followed, commit by commit. Read with -z, or git quotes a name that is not ASCII. */
function touchedNow(git, x) {
  const names = new Set(git('show', '-m', '--first-parent', '--format=', '--name-only', '-z', x).split('\0').filter(Boolean));
  const later = git('log', '--reverse', '--topo-order', '--find-renames', '--diff-filter=R', '--name-status', '--format=', '-z', `${x}..HEAD`).split('\0').filter(Boolean);
  for (let i = 0; i < later.length; i += 3) if (names.delete(later[i + 1])) names.add(later[i + 2]);
  return [...names];
}
/* The numbers a review sets at another commit's door (moves.mjs BESIDE) → { excused: { <counter>: [what is printed] }, open: [<counter>], why: each such line that excuses nothing, touched: the files the stage's own commits changed }.
   Facts alone are asked, and what the commit moved is none of them. The number is in `red`, worse than when the stage began. One that was not 0 then (`was`) had something open already: its new faults are let go, save one in a file of `touched`, and it is in `open`, so its letter still says not met, by its report. The commit is on main, and was not when the stage began: at the exit before it, or with none, at the plan's first commit, and never one the numbers' own start (`from`) already held.
   A session that is not the plan's signed it, and the review's one "Its commits:" line does not name it. Whether that line is whole is its reviewer's to answer for. */
function movedBy(beside, text, plan, stage, git, now, red, was, from) {
  const excused = {}, why = [], main = git('rev-parse', '--verify', '--quiet', 'origin/main') || 'HEAD', at = lastExit(text, plan, stage) || planFirst(text, plan), first = at && mainHeld(git, at);
  const full = (x) => git('rev-parse', '--verify', '--quiet', `${x}^{commit}`), within = (x, tip) => !!full(x) && git('merge-base', full(x), tip) === full(x);
  const own = beside.filter((l) => l.startsWith('Its commits:')), its = own.length === 1 && /^Its commits: (none|[0-9a-f]{7,40}(,? [0-9a-f]{7,40})*)$/.test(own[0]) ? own[0].slice(13).match(/\b[0-9a-f]{7,40}\b/g) || [] : null;
  const signer = (sha) => signedOf(sessionsOf(text, plan), linesOf(text).signs)(git('log', '-1', `--format=${TRAILER}`, sha));
  for (const l of beside.filter((x) => !own.includes(x))) {
    const [, id, sha, said] = l.match(/^([A-Z]\d+): moved by ([0-9a-f]{7,40}) — (\S.*)$/) || [], far = its?.find((x) => !within(x, main));
    let no; try {
      no = !id ? 'it is not "<counter>: moved by <sha> — <why it is not this stage\'s>"' : !its ? 'the review has no one line "Its commits: <shas>|none"' : far ? `"Its commits" names ${far}, which is not on main`
        : !red.has(id) ? `${id} is no worse than when ${stage} began` : !within(sha, main) ? `${sha} is not on main` : !first ? `when ${stage} began is not on record: no exit before it, and its plan is in no git` : within(sha, first) || (from && within(sha, from)) ? `${sha} was on main before ${stage} began`
          : signer(sha) !== false ? `${sha} is signed by ${signer(sha) ? 'a session of this plan' : 'no session'}` : its.some((x) => full(x) === full(sha)) ? `${sha} is on its "Its commits" line` : '';
    } catch (e) { no = e.message; }
    if (no) why.push(`"${l}" excuses nothing: ${no}`); else (excused[id] ||= []).push(`${id} is ${now[id].n} of ${now[id].of}, said by the review to be moved by ${sha}, not checked, and not held against ${stage}: ${said}`);
  }
  return { excused, open: Object.keys(excused).filter((id) => was(id) !== 0), why, own, touched: Object.keys(excused).length ? [...new Set((its || []).flatMap((x) => touchedNow(git, x)))] : [] };
}
/* → { said, refused, held }: each principle's numbers at the stage's start and now, and why the exit waits, '' when it does
   not. Read in the tree at `root`. */
async function principlesReview(text, plan, stage, root) {
  const git = gitIn(root);
  const list = principleList(root), why = [], head = git('rev-parse', '--short=9', 'HEAD');
  if (!list.length) return { said: '', refused: ` ${NO_LIST}`, held: [] };
  // the numbers, by this tree's counters, counted once: a "met" is held to them, and they are compared with the start's below
  const numbered = listOf(root), now = await counts(root, { list: numbered, record: [] }); // (a reading not kept is made, as a land's is)
  const { block: got, errors } = reviewBlock(text, stage), at = got && git('rev-parse', '--verify', '--quiet', `${got.at}^{commit}`);
  // the start's, by the same counters, compared item by item as a land's are (principles.mjs)
  const from = stageStart(text, plan, stage, git), told = [];
  let start = null, uncounted = '';
  try { start = from ? await against(root, { at: from, from: 'the start', list: numbered, after: now, tell: (l) => told.push(l), record: [], most: Infinity }) : null; if (from && !start) throw new Error(`no commit ${from}`); } catch (e) { uncounted = e.message.trim().split('\n')[0]; }
  // (a value that is worse, and no other red line of its counter: an item let go, or a count changed, is no value a commit moved)
  const worst = start ? start.bad : worse({}, now, { was: [] }), value = (l) => (l.match(/^([A-Z]\d+): (?:worse, |newly bad: )/) || [])[1];
  const { excused, open, why: unmoved, own, touched } = movedBy(got?.beside || [], text, plan, stage, git, now, new Set(worst.map(value)), (id) => start?.before[id]?.n ?? 'not measured', from);
  told.unshift(...Object.values(excused).flat(), ...own);
  why.push(...errors.map(errorLine), ...unmoved);
  if (!got) why.push(`the plan holds no review of ${stage}'s work against the principles`);
  else {
    why.push(...unlanded('review', got, at, git, workers(text, plan)));
    const gaps = principleGaps(principleAnswers(got.body, list, got.first), { trees: [root], stages: openStages(text, plan, stage), held: heldStage, diff: at ? [from || `${at}^`, at] : null, now, excused: Object.keys(excused).filter((id) => !open.includes(id)) }, list);
    if (gaps.length) why.push(`its review answers ${list.length - gaps.length} of the ${list.length} principles\n${gaps.map((g) => `    ${g.id} · ${g.name}: ${g.why}`).join('\n')}`);
  }
  const mission = await statementsOf(got, stage, root, text, list); why.push(...mission.why);
  const write = why.length > 0;
  if (!from) why.push(`where ${stage} began is not known, so its numbers are compared with nothing: no other stage of this plan has a logged exit, and ${stage} is not its "Current stage:"`);
  if (uncounted) why.push(`the principles' numbers were not counted at its start: ${uncounted}`);
  const n = (c) => c?.n ?? 'not measured', at0 = (id) => (start && !start.was.includes(id) ? 'new' : n(start?.before[id]));
  const how = new Map(numbered.flatMap((p) => p.parts).filter((x) => x.id).map((x) => [x.id, ` (node ${[x.script, ...x.args].join(' ')} --items)`]));
  // (judged by the item's own file, whatever it is called. A file that holds every item of a counter, as bin/check does H3's, makes each of them the stage's: held, never let go)
  const itsOwn = (l) => { const key = l.replace(/^[A-Z]\d+: (?:worse, [^:]*|newly bad): /, ''); return touched.find((f) => f === now[value(l)].items.find((i) => keyOf(i) === key)?.file); };
  for (const l of worst) if (excused[value(l)] && itsOwn(l)) why.push(`${l}: in ${itsOwn(l)}, which a commit on its "Its commits" line changed, so it is ${stage}'s`); else if (excused[value(l)]) told.push(`not held against ${stage}: ${l}`); else why.push(`${l}${how.get(l.split(':')[0]) || ''}`);
  const said = [...numbered.map((p) => `  ${p.id} · ${p.name}: ${p.parts.filter((x) => x.id).map((x) => `${x.id} ${at0(x.id)} → ${n(now[x.id])}`).join(', ') || 'no number: its parts are held by tests, or by nothing yet'}`), ...told.map((l) => `  ${l}`)];
  return { held: mission.held, said: `${stage}'s principles, at its start (${from.slice(0, 9) || 'not known'}) → now (${head}):\n${said.join('\n')}\n${mission.said}`,
    refused: why.length ? `${why.map((w) => `\n  - ${w}`).join('')}${write ? `\nWrite in the plan, under "# Log"${got ? ', in place of the old one' : ''}, a line a principle, each ${EXIT_ANSWER}, in plain text and with nothing else before the next heading:\n${reviewHead(stage, git('rev-parse', '--short=9', git('merge-base', 'HEAD', 'origin/main') || 'HEAD'), new Date().toLocaleDateString('sv'))}\n${[...list.map((p) => `${p.id}: …`), ...mission.asks].join('\n')}\n(where a commit that is not ${stage}'s moved a number) <counter>: moved by <sha on main> — <why it is not ${stage}'s>\n(and with it) Its commits: <every commit on main that holds work of ${stage}, whoever signed it, or none>` : ''}` : '' };
}

/* What the reports say, or exit 2 with why they were not read: a hold whose stage log or plan cannot be read is no verdict. */
const readReports = async (ask) => {
  try { return await ask(); } catch (e) { console.error(`status: the reports were not read, nothing judged: ${e.message}`); process.exit(2); }
};

/* The reports a session still has to handle (reports.mjs due), by its id and, while it runs, its name (lock.mjs
   sessionName): { due, left, note, name }. At a stage's exit and its checkout, `list` is its closed list (stages.mjs stageList): those
   alone are due, whoever has them, and `left` is every other one open in the store, whoever has it or no one. */
async function dueFor(ids, { owner = '', list = null, ...at } = {}) {
  const { due, dueNote } = await import('../claude-hooks/reports.mjs');
  const { nameOf } = await import('./lock.mjs');
  // (a session no longer running has no name: `owner` is what the plan's own Owner line calls it)
  const seen = new Map(); let unread = '', unrouted = '', name = '';
  for (const id of [...new Set(ids.filter(Boolean))]) {
    const its = nameOf(id, process.env.TOOLKIT_SESSIONS_DIR || undefined) || owner;
    name = its || name;
    const d = due(id, { ...at, name: its, fetch: !seen.size });
    for (const r of d.due) seen.set(r.id, r);
    unread ||= d.unread; unrouted ||= d.unrouted;
  }
  if (!list) return { due: [...seen.values()], left: [], note: dueNote({ due: [...seen.values()], unread }), name, unread, unrouted };
  const held = openAmong(list.ids), left = openAmong(null).filter((r) => !held.some((h) => h.id === r.id));
  return { due: held, left, note: listNote(held, at.stage, unread), name, unread, unrouted };
}
/* What a listed report still open asks for: a hold or a hand-over, which free one with no list, free none on it. */
const listNote = (held, stage, unread) => `${held.length} report(s) on ${stage}'s list still to close: fix each with a test and a "Report: <id>" trailer, or close one its repro no longer shows (bin/report close <id> --why "…"). A hold, a triage or a hand-over does not free it; a ruling does, in the plan's head: ${OFF_SHAPE(stage)}\n${reportLines(held).map((l) => `  ${l}`).join('\n')}${unread ? `\n  (settling not read: ${unread}; a settled one may show here)` : ''}`;
/* The open reports a stage does not wait for, all counted: those that block or are wrong are named, and the rest by the command that lists them. */
function leftOpen(stage, left, where = '') {
  const named = left.filter((r) => ['blocks', 'wrong'].includes(r.impact)), rest = left.length - named.length;
  return [`${left.length} open report(s)${where} not on ${stage}'s list stay open, to be fixed after it closes${left.length ? `, ${named.length} of them blocking or wrong` : ''}`, ...reportLines(named).map((l) => `  ${l}`), ...(rest ? [`  and ${rest} more: bin/report list --open`] : [])].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  if (a.includes('--meets')) {
    const id = opt('--meets'), projects = (opt('--projects') || '').split(',').filter(Boolean);
    if (id === 'S3' && projects.length) {
      const legs = ['a11y'], panel = ledgers({ registered: true, legs });
      const today = await staleAll(projects.map((l) => foundIn(panel, l, opt('--root'))).filter((x) => x.length === 1).map((x) => x[0]), ['self']);
      const lacks = lacksQuality(projects, panel, ledgers({ set: 'held-out', registered: true, legs }), opt('--root'), { staleNow: (p) => today.get(p) });
      console.log([...lacks, `S3: ${lacks.length ? `not met, ${new Set(lacks.map((l) => l.split(':')[0])).size} of ${projects.length} project(s) lack a whole accessibility line, the static gates run on it` : 'met, every project named has its accessibility line whole, the static gates run on every component'}; no finding is judged here`].join('\n'));
      process.exit(lacks.length ? 1 : 0);
    }
    if (!MEASURES[id]?.target || !projects.length) { console.error(`status: --meets <${[...Object.keys(MEASURES).filter((k) => MEASURES[k].target), 'S3'].join('|')}> --projects <label,label…>`); process.exit(2); }
    const panel = ledgers({ registered: true }), held = ledgers({ set: 'held-out', registered: true });
    // (each project's today asked at once, before meets reads them: one after another they were the run's whole time)
    const today = await staleAll(projects.map((l) => foundIn(panel, l, opt('--root'))).filter((x) => x.length === 1).map((x) => x[0]), MEASURES[id].legs);
    const r = meets(id, projects, panel, held, opt('--root'), { staleNow: (p) => today.get(p) });
    const { openOn, lines, HOLD } = await import('../claude-hooks/reports.mjs'), exiting = process.env.TOOLKIT_EXIT_STAGE || id;
    // a hold answers here as at the stage's own exit: proven since this plan's last one; with no plan to read, no exit to compare
    const mine = opt('--plan') || process.env.TOOLKIT_EXIT_PLAN || (process.env.CLAUDE_CODE_SESSION_ID ? planPath(process.env.CLAUDE_CODE_SESSION_ID) : ''), since = fs.existsSync(mine) ? Date.parse(lastExit(fs.readFileSync(mine, 'utf8'), mine, id)) || 0 : 0;
    const rep = await readReports(() => openOn(legTools(), { stage: id, since, fetch: true }));
    // (and so does its closed list: the reports not on it are said, and hold nothing)
    const list = fs.existsSync(mine) ? stageList(fs.readFileSync(mine, 'utf8'), exiting, mine) : null;
    if (list?.closed && !list.gaps.length) {
      const on = openAmong(list.ids).map((r) => r.id), left = rep.open.filter((r) => !on.includes(r.id));
      rep.open = rep.open.filter((r) => on.includes(r.id)); console.log(leftOpen(exiting, left, ' on the tools these legs run'));
    }
    const ok = r.ok && !rep.open.length && !rep.unread;
    if (rep.open.length) console.log(`${rep.open.length} report(s) open on the tools these legs run, neither settled nor held (fix it, close it, or hold it: ${HOLD}):\n${lines(rep.open).map((l) => `  ${l}`).join('\n')}`);
    if (rep.unread) console.log(`the reports were not read whole: ${rep.unread}`);
    console.log(`${id} exit: panel and held-out at ${r.target}% or more, nothing stale or unread by today's inputs, nothing owed${MEASURES[id].repeats ? ', every self reading read twice the same' : ''}\n${render(['Project', 'Panel', 'Held-out', 'Stale', 'Owed', 'Verdict'], r.rows)}\n${r.notes.map((l) => wrap(l) + '\n').join('')}${id}: ${ok ? 'met' : 'not met'}${r.ok ? '' : underBar(r)}`);
    process.exit(ok ? 0 : 1);
  }
  if (a.includes('--counts')) {
    const { shown, phasesIn } = await import('./land-counts.mjs'), { historyFile } = await import('./work-metrics.mjs');
    const list = listOf(TOOLKIT), r = shown(phasesIn(TOOLKIT), opt('--counts'), list, historyFile(TOOLKIT), calledThen(TOOLKIT, list));
    console.log(r.lines.join('\n'));
    process.exit(r.code);
  }
  if (a.includes('--machines')) {
    const { machines, report } = await import('./machines.mjs');
    const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
    // (a private root's labels never leave this machine: the review that reads this commits what it says)
    const shown = P.publicRoot(P.root()) ? (n) => n : createRequire(import.meta.url)('./privacy.cjs').aliasOf;
    const r = report(machines(P.repos(), shown, { toolkit: TOOLKIT }));
    console.log(r.lines.join('\n'));
    process.exit(r.code);
  }
  if (a.includes('--progress')) {
    const file = opt('--plan') || (process.env.CLAUDE_CODE_SESSION_ID ? planPath(process.env.CLAUDE_CODE_SESSION_ID) : null);
    let text; try { text = fs.readFileSync(file, 'utf8'); } catch { console.error(`status: no plan to read (${file || 'no --plan and no CLAUDE_CODE_SESSION_ID'})`); process.exit(2); }
    const { rows, milestones, unread, missed } = progressOf(text);
    if (rows.length) console.log(progressTables(rows, milestones));
    if (unread.length || !rows.length) console.error(`status: ${unread.length ? `not read under "## Progress": ${unread.join(' / ')}` : 'the plan\'s head has no rows under "## Progress"'}; write each as "${PROGRESS_SHAPE}"`);
    if (missed.length) console.error(`status: milestones not read: ${missed.join(' / ')}`);
    process.exit(unread.length || missed.length || !rows.length ? 2 : 0);
  }
  const quiet = a.includes('--exit') || a.includes('--checkout'); // (their own answer alone)
  // the train's line above the tables (train.mjs summaryLine): fronts ready, the last batch, the measure, a re-plan due
  if (!quiet && !a.includes('--due')) { try { console.log((await import('./train.mjs')).summaryLine(TOOLKIT)); } catch (e) { console.log(`train: not read (${e.message.split('\n')[0]})`); } }
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  // what this session still has to handle before its checkout (reports.mjs due): exit 1 while any
  if (a.includes('--due')) {
    if (!session) { console.error('status: --due needs CLAUDE_CODE_SESSION_ID: nothing checked'); process.exit(2); }
    const d = await readReports(() => dueFor([session]));
    if (d.due.length) console.log(d.note);
    else console.log(`nothing due${d.name ? ` for ${d.name}` : ''}`);
    // a check that could not read main or the session's name did not run whole: said, and exit 2, never a pass
    for (const w of [d.unread && `settling not read (${d.unread}): settled reports may show as due; report it and stop, do not loop`, d.unrouted].filter(Boolean)) console.error(`status: ${w}`);
    process.exit(d.due.length ? 1 : d.unread || d.unrouted ? 2 : 0);
  }
  // a wait for the measuring lock past ten minutes, named with its holder (lock.mjs longWaits), plan or none: a read held
  // behind others is said while it waits, never found an hour later (2026-12-18)
  if (!quiet) for (const l of (await import('./lock.mjs')).longWaits()) console.log(wrap(l));
  // (the last three days: what a check moved ahead of the queue would save)
  if (!quiet) { const m = await import('./work-metrics.mjs'), now = Date.now() / 1000, l = m.redLine(m.redChecks(m.readHistory(m.historyFile(TOOLKIT)), now - 3 * 86400, now + 1)); if (l) console.log(wrap(l)); }
  const file = opt('--plan') || (session ? planPath(session) : null);
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { console.error(`status: no plan to read (${file || 'no --plan and no CLAUDE_CODE_SESSION_ID'})`); process.exit(2); }
  if (a.includes('--checkout')) {
    // ("S7,S3", "S7, S3" and "S7 S3" are one ask: every word up to the next flag)
    const asked = a.slice(a.indexOf('--checkout') + 1), end = asked.findIndex((w) => w.startsWith('--'));
    const stages = [...new Set((end < 0 ? asked : asked.slice(0, end)).join(',').split(/[\s,]+/).filter(Boolean))], all = stageOrder(text, file, undefined, () => null).stages, no = stages.filter((s) => !all.some((x) => x.id === s));
    if (!stages.length || no.length) { console.error(`status: --checkout <stage>[,<stage>]: ${no.length ? `the plan's stage table has no row ${no.join(', ')}` : 'name a stage'}`); process.exit(2); }
    const { read, judge, trialFolder } = await import('./phase-checkout.mjs');
    const mine = sessionsOf(text, file), nameless = unnamed(text, file);
    if (nameless) { console.error(`status: ${nameless}`); process.exit(2); }
    if (tornExits()) { console.error(`status: ${tornExits()} line(s) of the stage exits log could not be read, and each may be an exit: mend or remove them in ${exitsFile()}`); process.exit(2); }
    // (the plan's own session, once ended, by the name its reports are routed to)
    const owner = (/^Owner:[ \t]*([\w-]+)/m.exec(shown(text)) || [])[1] || '';
    const exited = loggedExits().filter((e) => e.code === 0 && stages.includes(e.stage) && ofPlan(e, file, text));
    // each stage's work began at the exit before its own; closed together, the earliest of them
    const began = stages.map((s) => lastExit(text, file, s, { but: stages, before: exited.find((e) => e.stage === s)?.at }) || (currentStages(text).includes(s) ? `${becameCurrent(file, s)}T00:00:00` : ''));
    const since = Math.min(...began.map((x) => Date.parse(x) || 0)), unlogged = stages.filter((s) => !all.find((x) => x.id === s).done);
    const P = createRequire(import.meta.url)('../snapshot/projects.cjs'), { aliasOf } = createRequire(import.meta.url)('./privacy.cjs');
    const { carried, dropped, signs, unread } = linesOf(text), tree = recordTree();
    if (unread.length) { console.error(wrap(`status: the checkout was not read, nothing recorded: ${unread.map((l) => `"${l}"`).join(', ')} is not written "Carried: <kind> <name> to S<n>: <reason>", "Dropped: <commit>: <reason>" or "Signed: <session> <id>: <reason>"`)); process.exit(2); }
    let r; const left = new Map();
    try {
      // where this plan's leftovers may go: its own stages still to run, and a shared plan's where its table has no such row
      const toRun = new Set([...all.filter((s) => !s.done).map((s) => s.id), ...[...stagesToRun({ shared: true }).keys()].filter((id) => !all.some((s) => s.id === id))]);
      r = judge(await read({ text, stages, sessions: mine, since, exitAt: unlogged.length ? '' : exited.map((e) => e.at).sort().pop() || '', tree, dropped, signs, reviewOf: (t, s) => reviewOf(t, s, tree),
        // (a report held for one of these stages is due, whichever is asked first; and the session running this is asked too, as
        // --exit asks it: what it claimed is this work's)
        due: async () => { const got = []; for (const s of stages) { const list = stageList(text, s, file, { tree }); if (list.closed && storeUnread()) throw new Error(`${storeUnread()}, which may hold a report on ${s}'s list`); if (list.gaps.length) throw new Error(list.gaps.join('; ')); got.push(await dueFor([...new Set([...mine, session])].filter(Boolean), { stage: s, since, owner, list: list.closed && list })); if (list.closed) left.set(s, got.at(-1).left); } return { due: [...new Map(got.flatMap((g) => g.due).map((x) => [x.id, x])).values()], unread: got.map((g) => g.unread).find(Boolean) || '', unrouted: got.map((g) => g.unrouted && `${g.unrouted}, or name an ended session in the plan: "Owner: <name>"`).find(Boolean) || '' }; },
        // (projects.cjs reads a list, a root or a project's folder that cannot be read as none: asked first, so it is said)
        roots: () => { try { fs.readFileSync(P.rootsFile()); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`the list of projects roots: ${e.message}`); } return [...new Set([P.root(), ...P.registeredRoots()])].flatMap((root) => { try { for (const x of fs.readdirSync(root, { withFileTypes: true })) if (x.isDirectory() && fs.readdirSync(path.join(root, x.name)).includes('figma-design-system')) fs.readdirSync(path.join(root, x.name, 'figma-design-system')); } catch (e) { throw new Error(`a projects root: ${e.message}; ${e.code === 'EACCES' ? 'make it readable' : `one no longer kept is a line to remove from ${P.rootsFile()}`}`); } return P.homes(root).map((h) => ({ ...h, root })); }); }, shown: (n, root) => (P.publicRoot(root) ? n : aliasOf(n)), trial: process.env.TOOLKIT_STATUS_WAIVERS_ROOT ? path.join(P.root(), 'temp', 'trial') : trialFolder() }), { carried, toRun, holds: stagesToRun(), closing: stages });
    } catch (e) { console.error(`status: the checkout was not read, nothing recorded: ${e.message}`); process.exit(2); }
    console.log(`${stages.join(', ')} checkout, work of session ${[...mine].map((s) => s.slice(0, 8)).join(', ')} since ${since ? new Date(since).toISOString().slice(0, 16) : 'its start'}\n${render(['Line', 'State'], r.rows.map(([l, state]) => [l, state]))}`);
    // (under the table, whole: a name cut short to fit a cell cannot be acted on)
    for (const [l, state, said] of r.rows) if (said[0] !== '–') console.log(`${l} (${state}):\n${said.map((x) => wrap(`- ${x}`)).join('\n')}`);
    for (const [s, l] of left) console.log(leftOpen(s, l));
    if (r.code) console.log(wrap('Settle each: land, remove, close or push it; or, for a later stage, a plan line "Carried: <kind> <name> to S<n>: <reason>"; a branch\'s commit not wanted, "Dropped: <commit>: <reason>"; a landed commit held by a removed worktree alone, git worktree prune.'));
    if (unlogged.length) console.log(`${unlogged.join(', ')}: exit not logged: nothing recorded`);
    else if (!r.code) { for (const s of stages) logCheckout({ stage: s, at: new Date().toISOString(), plan: path.resolve(file), title: planTitle(text), left: left.get(s)?.length }); console.log(`${stages.join(', ')}: checked out, recorded`); }
    process.exit(r.code || (unlogged.length ? 1 : 0));
  }
  const stage = opt('--exit');
  if (a.includes('--exit')) {
    const row = stageRows(text).find((r) => r.id === stage), cmd = exitCommand(row);
    if (!row) { console.error(`status: the plan's stage table has no row ${stage}`); process.exit(2); }
    if (!cmd) { console.error(`status: ${stage}'s Exit cell names no command in backticks: write the command there first`); process.exit(2); }
    const sweep = opt('--sweep');
    if (!sweep || sweep.startsWith('--')) { console.error(`status: --sweep "<counts by kind>" is required: the exit sweep's counts, e.g. --sweep "6 hacks, 11 loose ends" (or "none found"), go on the exit's log line (§D 28)`); process.exit(2); }
    // a stage does not close over a gap its own lines set aside, name or put to the person with no source cited
    // (toolkit-standard §D 10; the person, 2026-12-15: "implement this on the plan"): its row and its sections
    const unsourced = unresearched(stageText(text, stage));
    if (unsourced.length) { console.error(`status: ${stage}'s exit is refused, nothing logged: ${unsourced.length} line(s) settle a gap with no source cited; research each (the API's docs, the published code, the spec) and cite its URL on the line, or reword it as still open (§D 10)\n${unsourced.slice(0, 20).map((h) => `  line ${h.line} ("${h.phrase}"): ${h.text.slice(0, 120)}`).join('\n')}`); process.exit(2); }
    // the list a plan leaves for later refuses only the exit of the plan that owns it: another plan's is not this stage's to
    // take in or put off, and a land only prints it. Ownership: that folder of plans/ holds later.md, and the plan file
    // stands in it or its head's Source line names it (progress.mjs sourceOf). Nothing is run to read the list (report dc622bcf):
    // its stored reading is read (state-dir.mjs laterList), and refuses while an item is past its count and not put off,
    // while a signal went unread, while there is none, or while it predates what it reads, so an old clean
    // reading cannot pass. A reading is stale only when what it reads changed after it: the toolkit tree's HEAD, and the
    // last commit touching the plan's later.md (its signals). Nothing else in the plan folder counts, so the commit that
    // stores a reading, or a state sync, does not stale it. `when` is to the minute, so a commit in the reading's own
    // minute is not counted after it
    const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
    const owned = [path.relative(real(plansDir()), real(file)), sourceOf(text)].filter((p) => p && p[0] !== '.').map((p) => p.split('/')[0]).find((d) => fs.existsSync(path.join(plansDir(), d, 'later.md')));
    if (owned) {
      const r = laterList(owned), { table } = laterShown(r);
      if (table) console.log(table);
      // (null where git did not answer: a time not known is never an old one)
      const asked = (d, ...a) => { const r = spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; }, ct = (d, ...only) => Number(asked(d, 'log', '-1', '--format=%ct', ...only)) * 1000;
      const at = path.join(plansDir(), owned), head = ct(recordTree(), 'HEAD'), list = asked(at, 'status', '--porcelain', '--', 'later.md') === '' && ct(at, 'HEAD', '--', 'later.md'), newest = Math.max(head, list);
      const local = (ms) => new Date(ms).toLocaleString('sv').slice(0, 16).replace(' ', 'T');
      const why = r.missing ? 'has no stored reading (later-readings.tsv)' : r.unread ? `was last read with a signal unread (${r.unread})` : r.past ? `has ${r.past} item(s) past its count and not put off at its last reading: take each in, or have the person put it off, under its "Taken in, or put off"` : !list ? 'is not saved in git as it stands, so whether its reading covers it is not known: commit it' : !head ? 'is read against the toolkit\'s HEAD, which git did not give' : !(r.at >= Math.floor(newest / 60000) * 60000) ? `was last read at ${r.when}, before the last change it reads, the toolkit's HEAD or later.md's last commit (${local(newest)}), so that reading does not cover it` : '';
      if (why) { console.error(`status: ${stage}'s exit is refused, nothing logged: plans/${owned}/later.md ${why}; then read it again with its later.py, in its owning session`); process.exit(2); }
    }
    // a stage does not close over reports its session left unhandled (reports.mjs due; the maintainer, 2026-12-10): the
    // plan's own session, by the id in its file name
    const tree = recordTree(), list = await readReports(() => stageList(text, stage, file, { tree }));
    if (list.closed && storeUnread()) { console.error(`status: ${stage}'s exit is refused, nothing logged: ${storeUnread()} could not be read, and may hold a report on its list: mend it (${storePath()})`); process.exit(2); }
    if (list.gaps.length) { console.error(`status: ${stage}'s exit is refused, nothing logged: its list of reports\n${list.gaps.map((g) => `  - ${g}`).join('\n')}`); process.exit(2); }
    const d = await readReports(() => dueFor([sessionNamed(file), session], { stage, since: Date.parse(lastExit(text, file, stage)) || 0, list: list.closed && list }));
    if (!list.closed) { console.error(`status: ${stage}'s exit is refused, nothing logged: ${stage} has no closed list of the reports that hold it, so one another session of this plan has would pass unsaid: close it in the plan's head, ${REPORTS_SHAPE(stage)}${d.due.length ? `\n${d.note}` : ''}`); process.exit(2); }
    console.log(leftOpen(stage, d.left));
    // (main unread, a settled report cannot be told from an open one: one on the closed list refuses until it can be)
    if (d.due.length) { console.error(`status: ${stage}'s exit is refused, nothing logged: ${d.note}`); process.exit(2); }
    if (d.unrouted) console.error(`status: ${d.unrouted}`);
    // a phase does not close while one of its own criteria has no command that reads it (phases.mjs; the person, 2026-12-23)
    const kept = path.join(tree, 'tools/component-contract/phases.json'), phases = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : null;
    // (asked of a plan that keeps records, one of its stages holding one: no other's stages are named there)
    const uncounted = phases?.[stage] ? unread(phases[stage]) : phases && stageOrder(text, file).stages.some((s) => phases[s.id]) ? [`${stage}: no record of its criteria`] : [];
    if (uncounted.length) { console.error(`status: ${stage}'s exit is refused, nothing logged: its record (tools/component-contract/phases.json)\n${uncounted.map((l) => `  ${l}`).join('\n')}`); process.exit(2); }
    // (one already exited, by its logged 0, was asked then; one a Deviation lets others pass has been asked nothing)
    let statements, others;
    if (!stageOrder(text, file).stages.find((s) => s.id === stage)?.exited) {
      const putBack = oneStore(); // (a report filed while it counts is not this stage's doing)
      const { said, refused, held } = await principlesReview(text, file, stage, tree).finally(putBack); statements = held;
      if (said) console.log(said);
      const swept = sweepOf(text, file, stage, tree), unswept = swept.refused; others = swept.others;
      if (!unswept) console.log(`${stage}'s sweep: ${swept.said}`);
      if (refused || unswept) { console.error(`status: ${stage}'s exit is refused, nothing logged:${unswept}${refused}`); process.exit(2); }
    }
    // (the plan goes with it: a command that asks for holds, --meets, compares with this plan's last exit)
    const r = spawnSync('sh', ['-c', cmd], { cwd: TOOLKIT, stdio: 'inherit', env: { ...process.env, TOOLKIT_EXIT_PLAN: path.resolve(file), TOOLKIT_EXIT_STAGE: stage } });
    let code = r.status ?? 1;
    let left = [];
    try { left = code === 0 ? waiversNaming(stage, tree) : []; } catch (e) { console.error(`status: ${e.message}`); code = 1; }
    if (left.length) { console.error(`status: ${stage}'s exit passed, but ${left.length} waiver(s) still name "stage ${stage}": build each or move it to a later stage\n${left.slice(0, 20).map((l) => `  ${l}`).join('\n')}`); code = 1; }
    logExit({ stage, code, at: new Date().toISOString(), command: cmd, plan: path.resolve(file), title: planTitle(fs.readFileSync(file, 'utf8')), sweep, others, statements, left: list.closed ? d.left.length : undefined });
    console.log(`status: ${stage} exit ${code} (${cmd}), logged`);
    if (code === 0 && stageOrder(text, file).stages.find((s) => s.id === stage)?.owes) console.log(`status: ${stage} still owes its phase checkout, which the stages that need it wait for: bin/status --checkout ${stage} --plan ${path.resolve(file)}`);
    process.exit(code);
  }
  console.log(tables(text, undefined, undefined, { plan: path.resolve(file) }).out);
}
