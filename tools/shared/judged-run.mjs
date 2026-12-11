#!/usr/bin/env node
/*
 * tools/shared/judged-run.mjs — a check's command run over a project as a land judges it (trial.cjs judgedAt): where a
 * session left one of the project's repos off its default branch, over a copy taken at that branch's tip
 * (copy({ judged: true }), TOOLKIT_PROJECTS_ROOT pointed at it), each judged repo said in a line first; on its default
 * branch, the command as given, the project read in place. bin/check's page structure, system MCP and contract editor
 * steps run through it, as the stored specs, offline Figma and reading gate steps already judge (report c9464d93: those
 * three still read a project in place, so a side branch a session left could fail every land).
 *
 *   node tools/shared/judged-run.mjs <label> [--site <dir>] -- <command> [args…]
 *
 * --site: an argument `{site}` in the command is the project's built docs site: <dir> (the live one) where the project
 * is judged in place, else one built from the judged copy by the docs site's build.mjs into a throwaway folder.
 * Exit: the command's; 77 (skip: said) where the copy cannot be made, 1 where its site does not build (said).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const T = createRequire(import.meta.url)('./trial.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2), dash = args.indexOf('--');
const label = args[0], si = args.indexOf('--site'), liveSite = si >= 0 && si < dash ? args[si + 1] : null;
const cmd = dash >= 0 ? args.slice(dash + 1) : [];
if (!label || label.startsWith('-') || !cmd.length) { console.error('usage: node tools/shared/judged-run.mjs <label> [--site <dir>] -- <command> [args…]'); process.exit(2); }

const env = { ...process.env };
let site = liveSite;
if (T.offDefault(label).length) {
  const into = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'judged-run-')));
  const built = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'judged-site-')));
  // (the copy, and a site built from it, removed on every way out a signal leaves)
  process.on('exit', () => { for (const d of [into, built]) fs.rmSync(d, { recursive: true, force: true }); });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(130));
  let c;
  // (a copy that cannot be made is a skip, said, as the stored specs, offline Figma and reading gate take it: a project a
  // session is setting up on a side branch, its context document not on the default branch yet, fails no land)
  try { c = T.copy(label, { into, judged: true }); } catch (e) { console.log(`skip: ${label} not taken at its default branch: ${e.message}`); process.exit(77); }
  const notes = c.judged.map((j) => `${label}: ${T.judgedNote(j)}`);
  for (const l of notes) console.log(l);
  env.TOOLKIT_PROJECTS_ROOT = c.root;
  // (a worktree override would point the project back at a checkout; the copy's commit is said by the tools that say one)
  delete env.TOOLKIT_WORKTREE;
  env.TOOLKIT_JUDGED = notes.join('; ');
  if (liveSite !== null) {
    site = built;
    const docs = path.join(HERE, '..', 'docs-site');
    const b = spawnSync(process.execPath, [path.join(docs, 'build.mjs')], { cwd: docs, encoding: 'utf8', env: { ...env, DOCS_PROJECT: label, DOCS_OUT: site } });
    if (b.status !== 0) {
      console.log(`${label}: its site does not build from the judged copy (exit ${b.status}):`);
      for (const l of `${b.stdout}\n${b.stderr}`.split('\n').filter((l) => l.trim()).slice(-12)) console.log(`  ${l}`);
      process.exit(1);
    }
  }
}
const r = spawnSync(cmd[0], cmd.slice(1).map((a) => (a === '{site}' && site !== null ? site : a)), { stdio: 'inherit', env });
process.exitCode = r.status === null ? 1 : r.status;
