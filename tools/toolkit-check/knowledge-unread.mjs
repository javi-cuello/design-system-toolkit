#!/usr/bin/env node
// The toolkit's commits that touch an interface file it ships (tools/claude-hooks/standards-read.mjs `toolkitUi`: the docs
// site, a plugin's panel, a scaffold a skill ships; never a fixture) and do not name the knowledge pages they followed in a
// Knowledge: trailer, or say "none" without naming the page judged not to apply: node knowledge-unread.mjs <git rev-list
// arguments…>, run in the toolkit checkout. One "<sha> <subject> — <why>" line each; nothing where every one names its
// pages. Exits 2, saying why on stderr, where the commits could not be read. Projects have had this since 2026-10-20
// (tools/project-check/loop.mjs `unread`, their push's knowledge gate); the toolkit's own interface work, which §D 21
// names, had no check until 2026-12-13. Run through messages-check.sh, the one entry bin/check, bin/land and the pre-push
// hook call. A branch begun before the scan landed (tools/shared/gate-base.mjs) is warned on stderr, not refused.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unread } from '../project-check/loop.mjs';
import { toolkitUi } from '../claude-hooks/standards-read.mjs';
import { predates } from '../shared/gate-base.mjs';

let repo;
try { repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
catch (e) { console.error(`not in a git checkout: ${String(e.stderr || e.message).trim()}`); process.exit(2); }
// pages are looked up in the toolkit this script is part of, the checkout itself when run from it
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bad = unread(repo, process.argv.slice(2), [], TOOLKIT, { ui: toolkitUi, namedNone: true });
if (bad.length && !bad[0].sha) { console.error(bad[0].why); process.exit(2); }
const list = bad.map((b) => `${b.sha} ${b.subject.slice(0, 60)} — ${b.why}`);
// a branch begun before this scan landed (gate-base.mjs) is warned on stderr, never refused: its tip, the range's newest
let tip = '';
try { tip = execFileSync('git', ['rev-list', '-1', ...process.argv.slice(2)], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* no tip: refused as ever */ }
if (list.length && tip && predates(repo, 'tools/toolkit-check/knowledge-unread.mjs', tip)) {
  console.error(`warning: this branch began before the toolkit's Knowledge: scan landed, so these commits are let through; from now on a commit touching a toolkit interface file names its pages ("Knowledge: <page>", or "Knowledge: none — <why>" naming the page judged not to apply), and one without is refused once this branch has landed:\n${list.map((l) => `  ${l}`).join('\n')}`);
} else for (const l of list) console.log(l);
