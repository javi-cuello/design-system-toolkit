#!/usr/bin/env node
/*
 * tools/project-check/tag-green.mjs — a project's reference-transaction hook (its shim, init.mjs's, starts it past
 * green-tags.cjs RT_FILTER: only once a ref change that moved one of origin's branches is committed, with a commit
 * waiting in PENDING). The commit pre-push.mjs found green on a push of the default branch is tagged
 * `project-green/<UTC time>` once refs/remotes/origin/<default> holds it: the push reached origin's default branch,
 * which a dry run, a refused push or a push to another remote never does (PS5). Tagged here first, so this clone's own
 * freeze takes it without a fetch, then on origin, the push bounded by TIMEOUT_MS with git's prompts off: a push that
 * fails or runs over is said, the tag stays here, and the user's push stands (git ignores this hook's exit once
 * committed). Limit: a remote with no fetch refspec keeps no refs/remotes/origin/*, so nothing is tagged there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { handOff } from './pin.mjs';
await handOff(path.resolve(process.argv[2] || '.'), 'tools/project-check/tag-green.mjs'); // a project's pinned toolkit runs it (PS4)

const REPO = path.resolve(process.argv[2] || '.');
const { PROJECT_GREEN, PENDING, tagAt } = createRequire(import.meta.url)('../shared/green-tags.cjs');
const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
/* Thirty seconds: a tag is a few bytes, so a push past it is waiting on a person (an auth prompt) or a dead link. */
const TIMEOUT_MS = Number(process.env.TOOLKIT_TAG_PUSH_TIMEOUT_MS) || 30000;

const pending = path.join(REPO, git('rev-parse', '--git-dir').stdout.trim(), PENDING);
let sha = '';
try { sha = fs.readFileSync(pending, 'utf8').trim(); } catch { process.exit(0); } // (none waits: the shim's check raced a push that took it)
const o = git('symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD');
const def = (o.status === 0 && o.stdout.trim().replace(/^origin\//, '')) || 'main';
// (origin's default branch has it not, yet: another branch or a fetch moved; the commit waits for its push)
if (git('merge-base', '--is-ancestor', sha, `refs/remotes/origin/${def}`).status !== 0) process.exit(0);
fs.rmSync(pending, { force: true });
// (a name is the second it was made in: two green pushes in one second take the next free one, never one name twice)
let tag, t;
for (let i = 0; i < 10; i++) { tag = tagAt(PROJECT_GREEN, new Date(Date.now() + i * 1000)); t = git('tag', tag, sha); if (t.status === 0) break; }
if (t.status !== 0) { console.error(`tag-green: ${tag} could not be made (${(t.stderr || '').trim().split('\n').pop()}): copies stay at the last tag`); process.exit(0); }
const r = spawnSync('git', ['-C', REPO, 'push', '-q', 'origin', `refs/tags/${tag}`], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'], timeout: TIMEOUT_MS, killSignal: 'SIGKILL', env: createRequire(import.meta.url)('../shared/quiet-git.cjs').quietEnv(REPO) });
const why = r.error && r.error.code === 'ETIMEDOUT' ? `timed out after ${TIMEOUT_MS / 1000} s` : r.status === 0 ? '' : (r.stderr || '').trim().split('\n').pop() || `git exited ${r.status}`;
console.error(why ? `tag-green: ${tag} made here, not pushed to origin (${why}): other clones' copies stay at origin's last tag; push it with git push origin refs/tags/${tag}` : `tag-green: green, tagged ${tag} here and on origin`);
process.exit(0);
