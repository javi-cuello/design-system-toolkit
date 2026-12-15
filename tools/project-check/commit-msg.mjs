#!/usr/bin/env node
/*
 * tools/project-check/commit-msg.mjs — the commit hook every project hands its commit messages to (report dfd8ec88).
 * A project's .githooks/commit-msg is a shim init.mjs writes beside the pre-push one. It holds the message being made
 * to the trailers the push gate holds every commit to (loop.mjs: `Toolkit:`, and `Knowledge:` for a commit touching
 * interface files), with the gate's own words, while the commit can still be fixed by editing its message: found only
 * at push, under later commits, a bad trailer needed a rebase and a force push, which auto mode refuses (2026-12-11, six
 * commands run by hand for three trailers). A commit touching only `check.exempt` paths, a merge, and a fixup or squash
 * commit are let through, as the push gate lets them.
 *
 *   node tools/project-check/commit-msg.mjs <message file> [<repo>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { handOff } from './pin.mjs';
// a project's pinned toolkit reads its messages (PS4), before any other toolkit module of this checkout is loaded
const MAIN = !!process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })();
if (MAIN) await handOff(process.argv[3] ? path.resolve(process.argv[3]) : null, 'tools/project-check/commit-msg.mjs');
const { where, pages } = await import('./loop.mjs');
const { uiFile } = await import('../shared/knowledge.mjs');

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/* The message's trailers, as git reads them: the last paragraph's `Key: value` lines (git interpret-trailers --parse). */
export function trailersOf(message) {
  let out = '';
  try { out = execFileSync('git', ['interpret-trailers', '--parse'], { input: message, encoding: 'utf8' }); } catch { return []; }
  return out.split('\n').map((l) => /^([A-Za-z-]+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => ({ key: m[1], value: m[2].trim() }));
}

/* What is wrong with a commit message for the files it stages, in the push gate's words; none for a message that
   needs no trailer (only exempt paths staged, a merge, a fixup or squash). */
export function messageProblems(message, staged, { exempt = [], toolkit = TOOLKIT, merging = false } = {}) {
  const body = String(message).split('\n').filter((l) => !l.startsWith('#')).join('\n');
  if (merging || /^(fixup|squash|amend)! /.test(body)) return [];
  const own = staged.filter((f) => !exempt.some((e) => f.startsWith(e)));
  if (staged.length && !own.length) return [];
  const t = trailersOf(body), out = [];
  const above = (key) => new RegExp(`^${key}:`, 'm').test(body);
  const toolkitValues = t.filter((x) => x.key === 'Toolkit').map((x) => x.value);
  if (!toolkitValues.length) out.push(above('Toolkit') ? 'a Toolkit: line git does not read as a trailer: trailers are the message\'s last paragraph, so join it to the Co-Authored-By block' : 'no Toolkit: trailer: add "Toolkit: report <id>" (a gap filed with bin/report), the toolkit file the lesson went to, or "Toolkit: none — <why nothing here helps another project>"');
  for (const v of toolkitValues) { const bad = where(v, toolkit); if (bad) out.push(`Toolkit: ${bad}`); }
  if (own.some((f) => uiFile(f))) {
    const kv = t.filter((x) => x.key === 'Knowledge').map((x) => x.value);
    if (!kv.length) out.push(above('Knowledge') ? 'a Knowledge: line git does not read as a trailer: join it to the trailers, the message\'s last paragraph' : 'touches interface files and has no Knowledge: trailer: add "Knowledge: <knowledge page>[, <page>…]" or "Knowledge: none — <why no page bears on it>"');
    for (const v of kv) { const bad = pages(v, toolkit); if (bad) out.push(`Knowledge: ${bad}`); }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [file, repoArg] = process.argv.slice(2);
  const REPO = path.resolve(repoArg || '.');
  const git = (args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const config = createRequire(import.meta.url)('../shared/repo-config.cjs').repoConfig(REPO, 'commit-msg');
  const exempt = (config.check && config.check.exempt) || [];
  const staged = git(['diff', '--cached', '--name-only']).split('\n').filter(Boolean);
  const gitDir = path.resolve(REPO, git(['rev-parse', '--git-dir']).trim());
  const bad = messageProblems(fs.readFileSync(file, 'utf8'), staged, { exempt, merging: fs.existsSync(path.join(gitDir, 'MERGE_HEAD')) });
  if (bad.length) { process.stderr.write(`commit refused (the push gate's trailers, toolkit-standard §D 13):\n${bad.map((b) => `  ${b}`).join('\n')}\n  edit the message and commit again\n`); process.exit(1); }
}
