/*
 * tools/shared/gate-base.mjs — whether a branch began before a gate landed: predates(repo, marker, tip = 'HEAD') is
 * true when the commit the branch at `tip` left origin/main from (their merge base) lacks `marker`, the gate's own file.
 * A gate added to work already in flight warns on such a branch instead of refusing, so a branch begun under the old
 * rules is not stranded; every branch begun after the gate landed is held to it. False, so the gate refuses, where git
 * cannot say (no origin/main, no merge base). Read by the land's Knowledge: scan (tools/toolkit-check/knowledge-unread.mjs)
 * and the Rules: commit check (tools/claude-hooks/rules-read.mjs). Written 2026-12-13. checkBase(repo): the base a
 * bin/check run judges its tree from, TOOLKIT_CHECK_BASE narrowed to it (2026-12-31).
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function predates(repo, marker, tip = 'HEAD') {
  const g = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  const base = g('merge-base', 'refs/remotes/origin/main', tip);
  if (base.status !== 0 || !base.stdout.trim()) return false;
  return g('cat-file', '-e', `${base.stdout.trim()}:${marker}`).status !== 0;
}

/* The base a bin/check run judges its tree from, its one owner: { base, bad }. The usual base is the merge base of `tip`
   with the first of `mains` git knows (origin/main, then main). TOOLKIT_CHECK_BASE is read only where the usual base is
   the tip itself, a tree at main's own tip (bin/after-main, naming the last green commit); anywhere else it is ignored,
   so a branch can neither name its own tip nor an older main commit and have its reds excused. A tree with uncommitted files
   ignores it too. There, a value set but empty, not a commit, the tip itself, or no ancestor of it judges nothing: base null, `bad` says why, and the step fails, never skips or passes. Unset with no main
   to read: base null and bad null, the caller's own skip as before. Read by bin/check (s_specs, through `--check-base`),
   offline-figma.mjs baseOf (the offline Figma step and the reading gate), phases.mjs --check, check-cache.mjs
   judgedKey, project-red.mjs and trial.cjs defaultBase. */
export function checkBase(repo, { tip = 'HEAD', mains = ['origin/main', 'main'], given = process.env.TOOLKIT_CHECK_BASE } = {}) {
  const g = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : ''; };
  let usual = '';
  for (const m of mains) if ((usual = g('merge-base', tip, m))) break;
  // (read only at main's own tip: elsewhere a branch could name its tip, or an older main commit, and excuse its reds)
  // (and only on a clean tree: an older base would excuse a red in uncommitted files at the tip)
  const head = g('rev-parse', tip);
  if (given === undefined || !usual || usual !== head || g('status', '--porcelain')) return { base: usual || null, bad: null };
  const at = /^[^-]/.test(given) ? g('rev-parse', '--verify', '-q', `${given}^{commit}`) : '';
  if (!at) return { base: null, bad: `TOOLKIT_CHECK_BASE=${given} is not a commit here: nothing judged` };
  if (at === head) return { base: null, bad: `TOOLKIT_CHECK_BASE=${given} is the tip itself, which would compare it with itself: nothing judged` };
  return g('merge-base', at, usual) === at ? { base: at, bad: null } : { base: null, bad: `TOOLKIT_CHECK_BASE=${given} is no ancestor of ${tip}: nothing judged` };
}

// node tools/shared/gate-base.mjs --check-base: the base printed (empty where there is none), exit 0; a TOOLKIT_CHECK_BASE
// that judges nothing said, exit 1 (bin/check's s_specs fails on it)
if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] !== '--check-base' || process.argv.length > 3) { console.error('usage: node tools/shared/gate-base.mjs --check-base'); process.exit(2); }
  const { base, bad } = checkBase(process.cwd());
  if (bad) { console.log(bad); process.exit(1); }
  console.log(base || '');
}
