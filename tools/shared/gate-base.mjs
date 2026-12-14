/*
 * tools/shared/gate-base.mjs — whether a branch began before a gate landed: predates(repo, marker, tip = 'HEAD') is
 * true when the commit the branch at `tip` left origin/main from (their merge base) lacks `marker`, the gate's own file.
 * A gate added to work already in flight warns on such a branch instead of refusing, so a branch begun under the old
 * rules is not stranded; every branch begun after the gate landed is held to it. False, so the gate refuses, where git
 * cannot say (no origin/main, no merge base). Read by the land's Knowledge: scan (tools/toolkit-check/knowledge-unread.mjs)
 * and the Rules: commit check (tools/claude-hooks/rules-read.mjs). Written 2026-12-13.
 */
import { spawnSync } from 'node:child_process';

export function predates(repo, marker, tip = 'HEAD') {
  const g = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  const base = g('merge-base', 'refs/remotes/origin/main', tip);
  if (base.status !== 0 || !base.stdout.trim()) return false;
  return g('cat-file', '-e', `${base.stdout.trim()}:${marker}`).status !== 0;
}
