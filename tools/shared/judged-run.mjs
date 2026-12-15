#!/usr/bin/env node
/*
 * tools/shared/judged-run.mjs — a check's command run over a project as a land judges it (trial.cjs judgedAt): where a
 * session left one of the project's repos off its default branch, over a copy taken at that branch's tip
 * (copy({ judged: true }), TOOLKIT_PROJECTS_ROOT pointed at it), each judged repo said in a line first; on its default
 * branch, the command as given, the project read in place. bin/check's page structure, system MCP and contract editor
 * steps run through it, as the stored specs, offline Figma and reading gate steps already judge (report c9464d93: those
 * three still read a project in place, so a side branch a session left could fail every land).
 *
 *   node tools/shared/judged-run.mjs <label> [--site <dir> | --build-site] -- <command> [args…]
 *
 * --site: an argument `{site}` in the command is the project's built docs site: <dir> (the live one) where the project
 * is judged in place, else one built from the judged copy by the docs site's build.mjs into a throwaway folder.
 * --build-site: `{site}` is always one built so, from the project as it is read (a land's frozen copy holds no built
 * site: the site is built, never committed, so bin/check's system MCP step builds one rather than skip). A site that does
 * not build is then a skip, said (77): the page structure step builds the same site and its red is that step's to judge,
 * never said twice.
 * Exit: the command's; 77 (skip: said) where the copy cannot be made, or (--build-site) its site does not build; 1 where
 * its site does not build otherwise (said).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const T = createRequire(import.meta.url)('./trial.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2), dash = args.indexOf('--');
const label = args[0], si = args.indexOf('--site'), liveSite = si >= 0 && si < dash ? args[si + 1] : null;
const build = args.indexOf('--build-site') >= 0 && args.indexOf('--build-site') < dash;
const cmd = dash >= 0 ? args.slice(dash + 1) : [];
if (!label || label.startsWith('-') || !cmd.length) { console.error('usage: node tools/shared/judged-run.mjs <label> [--site <dir> | --build-site] -- <command> [args…]'); process.exit(2); }

const env = { ...process.env };
let site = liveSite;
/* A folder of this run's own, under the frozen copies' folder (trial.cjs judgedDir), named for its pid: removed on every
   way out a signal leaves, and by the next freeze's sweep once its pid is gone, where a step's ceiling SIGKILLed it
   before that (PS2 re-review: a site built in the temp folder was left there). */
const own = (what) => { fs.mkdirSync(T.judgedDir(), { recursive: true }); return fs.realpathSync(fs.mkdtempSync(path.join(T.judgedDir(), `run-${process.pid}-${what}-`))); };
if (T.offDefault(label).length) {
  const into = own('copy'), built = own('site');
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
  env.TOOLKIT_JUDGED = '1';
  if (liveSite !== null || build) buildSite(built);
}
// (read in place, a site built from it all the same where one is asked for: never the live one)
if (build && site === null) buildSite(own('site'), true);
/* The project's site built by the docs site's build.mjs into `into`, under the env the command runs in; exits 1, said, where
   it does not build. */
function buildSite(into, own = false) {
  site = into;
  if (own) { process.on('exit', () => fs.rmSync(into, { recursive: true, force: true })); for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(130)); }
  const docs = path.join(HERE, '..', 'docs-site');
  const b = spawnSync(process.execPath, [path.join(docs, 'build.mjs')], { cwd: docs, encoding: 'utf8', env: { ...env, DOCS_PROJECT: label, DOCS_OUT: site } });
  if (b.status !== 0) {
    console.log(`${build ? 'skip: ' : ''}${label}: its site does not build${own ? '' : ' from the judged copy'} (exit ${b.status})${build ? ', so nothing serves it: the page structure step, which builds it too, judges why' : ''}:`);
    for (const l of `${b.stdout}\n${b.stderr}`.split('\n').filter((l) => l.trim()).slice(-12)) console.log(`  ${l}`);
    process.exit(build ? 77 : 1);
  }
}
const r = spawnSync(cmd[0], cmd.slice(1).map((a) => (a === '{site}' && site !== null ? site : a)), { stdio: 'inherit', env });
process.exitCode = r.status === null ? 1 : r.status;
