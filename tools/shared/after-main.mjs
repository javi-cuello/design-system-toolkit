#!/usr/bin/env node
/*
 * bin/after-main — the Mac's job at main's tip (plan wow, W1.9). The door (.github/workflows/door.yml) merges a piece on
 * GitHub, where the steps that read this Mac's projects and libraries cannot run (bin/check's `mac` mark, MAC_STEPS); this
 * runs them on main after the merge.
 *
 *   bin/after-main
 *   (it runs main's tip's own code: a checkout whose tree is not the tip's re-runs itself from a tree at the tip, once,
 *   with AFTER_MAIN_AT_TIP=1 set, which also skips that re-run by hand)
 *
 * Under the measuring lock (lock.mjs, as bin/land takes it), it fetches origin and runs `bin/check --mac --no-fix` at
 * origin/main's tip in a temporary worktree (check-cache.mjs atCommit, always removed), judged from the last green tag's
 * commit (TOOLKIT_CHECK_BASE: at the tip, its merge base with origin/main is the tip itself, so every gate would compare
 * the tip to itself; gate-base.mjs checkBase); with no green tag on main (a fresh clone, a fork) it judges from the tip's
 * first parent, said. It lets the lock go, then runs the round
 * trip's m1 suite (tools/round-trip/tests/m1-button.mjs) in a worktree of its own: it needs the Figma bridge, its owner
 * holds it red, and it never gates, so its result is printed and nothing more. It prints a table of each step not green,
 * and m1's. Only where bin/check said green (mac) with nothing failed, skipped or warned, on a tip the door made, does it tag the tip green/<UTC time> on
 * origin (green-tags.cjs pushGreen, bin/land's own); on a red it files a report (bin/report open) naming the commits
 * since the last green tag, or joins its own report while that is open (--same). A tip already tagged green is said and
 * left. bin/ship starts it, detached, when its piece merges; a merge made without bin/ship is covered by the next run. A tip
 * the door did not make is said to owe the door's steps, and is not tagged.
 * Exit 0 tagged (or already green), 1 red, 2 neither (a step skipped or warned, or it could not run).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { render } from './status.mjs';
import { hold, release } from './lock.mjs';
import { mainOf, temp } from './worktree.mjs';
import { atCommit } from './check-cache.mjs';
import { summaryNames } from './check-summary.mjs';
import { rederive } from './land-projects.mjs';
import { events, fold, settling } from '../claude-hooks/reports.mjs';

const require = createRequire(import.meta.url);
const { GREEN, onDefault, pushGreen } = require('./green-tags.cjs');
const { gitIn, quietGit, fetchTimeoutMs } = require('./quiet-git.cjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const M1 = 'tools/round-trip/tests/m1-button.mjs';
const M1_MS = 20 * 60 * 1000; // chosen (2026-12-31): a bound, not a measure; it never gates, and runs outside the lock

/* The rows as a box-drawn table under 80 columns, no cell cut: { step, result, gated }. */
export const table = (rows) => {
  const head = ['Step', 'Result', 'Gates'], cells = rows.map((r) => [r.step, r.result, r.gated ? 'yes' : 'no']);
  return render(head, cells, 79, [2], cells);
};
/* The steps a run's closing summary (bin/check-lib.sh green, summary, warned) lists under its last line matching `head`. */
const listedIn = (tail, head) => {
  const l = String(tail || '').split('\n'), at = l.findLastIndex((x) => head.test(x));
  if (at < 0) return [];
  const rest = l.slice(at + 1), end = rest.findIndex((x) => !/^ {2}- /.test(x));
  return rest.slice(0, end < 0 ? undefined : end).map((x) => x.slice(4));
};
/* Whether the tip is tagged, from bin/check --mac's exit and last lines: { tag, red, short, warned }, red its failed
   steps (check-summary.mjs summaryNames), short those skipped, warned those red the same at the last green (project-red.mjs):
   still reds on the commit a project would pin, so never tagged. `owed`: what nothing ran on it at all (doorOwed). */
export function decide(code, tail, owed = []) {
  const red = summaryNames(tail), short = [...listedIn(tail, /skipped \(could not run here\):$/), ...owed], warned = listedIn(tail, /red on a project's own data, .*warned:$/);
  if (code !== 0 && !red.length) red.push(`bin/check --mac exited ${code}`);
  if (!red.length && !/^green \(mac\)/m.test(String(tail || ''))) short.push('bin/check --mac printed no green (mac) line');
  return { tag: !red.length && !short.length && !warned.length, red, short, warned };
}
/* What a tip the door did not make owes: the steps the door runs, which the Mac's job leaves to it. The door signs every
   commit it makes, and moves main to one only once its parts proved that tree (.github/workflows/door/join.mjs,
   close.mjs). One merged on GitHub's page or pushed by hand may have been proved by nobody, and one bin/land landed by
   its own tag alone. The door's next piece is proved as a whole tree, so its tag covers this one. */
export const doorOwed = (repo, tip) => (gitIn(repo, 'log', '-1', '--format=%cn <%ce>', tip) === 'door <door@localhost>' ? [] : ['the steps the door runs: this tip did not come through it']);
/* What the tip is judged from: the last green tag on main ({ tag, sha }, onDefault), else, where main holds none (a
   fresh clone, a fork, tags pruned), the tip's first parent, main just before the merge, said: { tag, sha, said }. */
export const judgedFrom = (last, parent) => (last ? { ...last, said: '' }
  : { tag: 'the tip\'s first parent', sha: parent, said: `no green tag on main, so judged from the tip's first parent, ${String(parent).slice(0, 10)}` });
/* What its report expects, the line its open report is found again by (openReport). */
export const EXPECTED = 'every step bin/check marks mac passes at main\'s tip';
/* Its own report still open in `reports` (reports.mjs fold), by its expected line: the id, or null. */
export const openReport = (reports) => [...reports.values()].find((r) => r.status === 'open' && r.expected === EXPECTED)?.id || null;
/* bin/report's arguments for a red at `tip`: its failed steps and each commit since `last` ({ tag, sha }), `log` being
   `git log --format='%h %s' <last>..<tip>`; `same` its open report, joined, else a new one. */
export function reportArgs({ tip, last, log, red, same }) {
  const commits = String(log).split('\n').filter(Boolean).join('; ');
  return ['open', '--where', 'bin/check', '--repro', `bin/after-main (bin/check --mac in a worktree at ${tip.slice(0, 10)})`,
    '--expected', EXPECTED, '--actual', `failed: ${red.join(', ')}; commits since the last green tag (${last.tag}..${tip.slice(0, 10)}): ${commits}`,
    '--impact', 'wrong', ...(same ? ['--same', same] : ['--new'])];
}

/* `cmd` run in `cwd`, its output printed as it comes and kept: { code, out }. */
const run = (cmd, args, cwd, { timeout = 0 } = {}) => new Promise((resolve) => {
  let out = '';
  const c = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  const t = timeout ? setTimeout(() => c.kill('SIGTERM'), timeout) : null;
  for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { process.stdout.write(d); out += d; });
  c.on('error', (e) => { out += e.message; });
  c.on('close', (code) => { clearTimeout(t); resolve({ code: code ?? 1, out }); });
});

/* What it fetches: main and the green tags, the two it reads. Never every tag: the door's door-live and door-next move
   (.github/workflows/door/turn.mjs), and a plain `fetch --tags` refuses to clobber a moved tag, exits 1, and ran nothing
   on W1.9's first live run (2027-01-01). A green tag never moves, so its refspec needs no force. */
export const fetchArgs = () => ['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main', `refs/tags/${GREEN}*:refs/tags/${GREEN}*`];

/* Whether the tree at `root` differs from main's `tip`, anywhere: what the job runs (its imports, bin/check, bin/report,
   the check's own tools) is the tree's, so a main checkout nobody pulled runs old code at a new tip (report ae382b47);
   the tip's own is run in its place. The whole tree, never a list of the job's folders, which goes out of step. */
/* The projects' contracts re-derived for what merged since the last green (land-projects.mjs rederive, bin/land's own
   until W1.12 removes it): run in a tree at the tip, with the lock let go, whatever the check said, as a merge is main
   already. Best effort: a crash is said, never the job's failure. `re` is the tests' stand-in. */
export async function rederiveAfter(dir, base, tip, re = rederive) {
  const say = (l) => console.log(`after-main: ${l}`);
  try { return await re(dir, base, tip, say); } catch (e) { const l = `contracts not re-derived: ${e.message.split('\n')[0]}`; say(l); return [l]; }
}

export const staleAt = (root, tip) => spawnSync('git', ['-C', root, 'diff', '--quiet', tip], { stdio: 'ignore' }).status !== 0;

async function main() {
  const repo = mainOf(ROOT); // (the main checkout: its origin, its tags, its bin/report)
  if (!process.env.AFTER_MAIN_AT_TIP) { // (once: the tip's own copy runs with it set, and fetches again itself)
    const f = quietGit(repo, fetchArgs(), { ms: fetchTimeoutMs() }), tip = f.status === 0 ? gitIn(repo, 'rev-parse', 'origin/main') : '';
    if (tip && staleAt(ROOT, tip)) {
      console.log(`after-main: this checkout's code is not main's tip's (${tip.slice(0, 10)}): the tip's own runs`);
      const wt = temp(repo, tip);
      try {
        const c = spawnSync(process.execPath, [path.join(wt.dir, 'tools/shared/after-main.mjs')], { stdio: 'inherit', env: { ...process.env, AFTER_MAIN_AT_TIP: '1' } });
        if (c.error) console.log(`after-main: the tip's own could not start (${c.error.message}): nothing run`);
        return c.status ?? 2;
      } finally { wt.remove(); }
    }
  }
  await hold('bin/after-main', { first: true });
  let verdict, last, tip;
  try {
    const f = quietGit(repo, fetchArgs(), { ms: fetchTimeoutMs() });
    if (f.status !== 0) { console.log(`after-main: origin could not be fetched (${f.why}): nothing run`); return 2; }
    tip = gitIn(repo, 'rev-parse', 'origin/main'); last = onDefault(repo, GREEN);
    if (last && last.sha === tip) { console.log(`after-main: ${tip.slice(0, 10)} is green already (${last.tag})`); return 0; }
    if (!last) {
      let parent = ''; try { parent = gitIn(repo, 'rev-parse', '--verify', '-q', `${tip}^1`); } catch { /* a root commit */ }
      if (!parent) { console.log(`after-main: no green tag on main, and ${tip.slice(0, 10)} has no parent to judge it from: nothing run, nothing tagged`); return 2; }
      last = judgedFrom(null, parent); console.log(`after-main: ${last.said}`);
    }
    console.log(`after-main: bin/check --mac at main's tip, ${tip.slice(0, 10)}, judged from ${last.tag} (${last.sha.slice(0, 10)})`);
    process.env.TOOLKIT_CHECK_BASE = last.sha;
    const got = {}, code = await atCommit(repo, tip, ['--mac'], got);
    verdict = decide(code, got.tail, doorOwed(repo, tip));
  } finally { release(); } // (m1 never gates: it runs with the lock let go)
  const rows = [...verdict.red.map((step) => ({ step, result: 'FAIL', gated: true })), ...verdict.short.map((step) => ({ step, result: 'skip', gated: true })),
    ...verdict.warned.map((step) => ({ step, result: 'warn', gated: true }))];
  if (!rows.length) rows.push({ step: 'bin/check --mac', result: 'green', gated: true });
  const wt = temp(repo, tip);
  try {
    await rederiveAfter(wt.dir, last.sha, tip);
    const m = await run('node', [M1], wt.dir, { timeout: M1_MS });
    rows.push({ step: 'round trip m1 (needs the bridge)', result: m.out.split('\n').find((l) => l.startsWith('m1 button:')) || `exited ${m.code}`, gated: false });
  } finally { wt.remove(); }
  console.log(table(rows));
  if (verdict.tag) {
    const p = pushGreen(repo, tip);
    console.log(p.ok ? `after-main: ${tip.slice(0, 10)} tagged ${p.tag}` : `after-main: ${p.tag} not pushed (${p.why}): git push origin ${tip}:refs/tags/${p.tag}`);
    return p.ok ? 0 : 2;
  }
  if (!verdict.red.length) {
    console.log(`after-main: no tag:${verdict.short.length ? ` not run here: ${verdict.short.join(', ')};` : ''}${verdict.warned.length ? ` red the same at ${last.tag} (a project's own data): ${verdict.warned.join(', ')}` : ''}`);
    return 2;
  }
  const log = gitIn(repo, 'log', '--format=%h %s', `${last.sha}..${tip}`);
  const same = openReport(fold(events(), settling(repo)));
  const r = await run(path.join(ROOT, 'bin', 'report'), reportArgs({ tip, last, log, red: verdict.red, same }), repo); // (the tip's own, as the rest of the job)
  if (r.code !== 0) console.log(`after-main: the report could not be filed (exit ${r.code})`);
  return 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv.length > 2) { console.error('usage: bin/after-main'); process.exit(2); }
  main().then((code) => process.exit(code), (e) => { console.error(`after-main: could not run: ${e.message}`); process.exit(2); });
}
