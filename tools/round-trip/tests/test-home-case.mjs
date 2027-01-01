#!/usr/bin/env node
/* test-sound.mjs's case "exit.mjs keeps its plan folder when HOME is moved" judged as code (report 1c0f360b): it must
   hold for a sound exit.mjs whatever the plan's state, and fail for one whose row is another run's or that follows the
   moved HOME. test-sound.mjs runs from a mirror of the repository (links, save three files) where exit.mjs and
   tests/plan-folder.mjs are stand-ins (fixtures/home-case/exit-standin.mjs, and the plan folder written here), and the user record's home is one too (a preload, as
   test-sound.mjs reads that home from os.userInfo()): folders in this run's temp folder, the plan folder under its
   Projects, never the real plan or home. test-sound.mjs and the runs it started are stopped once the case has printed.
   Run: node tools/round-trip/tests/test-home-case.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../..'), STANDINS = path.join(HERE, 'fixtures', 'home-case');
const CASE = 'exit.mjs keeps its plan folder when HOME is moved';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-home-case-'));

/* The mirror: each level links every entry of the repository's folder but the next level down and the files copied in. */
const levels = [['', 'tools'], ['tools', 'round-trip'], ['tools/round-trip', 'tests'], ['tools/round-trip/tests', null]];
const copied = { 'tools/round-trip/exit.mjs': path.join(STANDINS, 'exit-standin.mjs'), 'tools/round-trip/tests/test-sound.mjs': path.join(HERE, 'test-sound.mjs') };
for (const [rel, next] of levels) {
  fs.mkdirSync(path.join(T, 'repo', rel), { recursive: true });
  for (const e of fs.readdirSync(path.join(ROOT, rel))) if (e !== next && !(path.join(rel, e) in copied) && path.join(rel, e) !== 'tools/round-trip/tests/plan-folder.mjs') fs.symlinkSync(path.join(ROOT, rel, e), path.join(T, 'repo', rel, e));
}
for (const [to, from] of Object.entries(copied)) fs.copyFileSync(from, path.join(T, 'repo', to));
/* tests/plan-folder.mjs as test-sound.mjs and the exit.mjs stand-in take it: the plan folder this run names, never the
   real plan (case.mjs and runtime.mjs, links, still take the real one's other names). */
fs.writeFileSync(path.join(T, 'repo/tools/round-trip/tests/plan-folder.mjs'), 'export const PLAN = process.env.PLANTED_PLAN;\n');
fs.mkdirSync(path.join(T, 'home', 'Projects', 'temp', 'plan'), { recursive: true });

/* test-sound.mjs's line for the case under one state of exit.mjs: stopped once it has printed. */
const caseLine = (state) => new Promise((done) => {
  const env = { ...process.env, PLANTED_EXIT: state, PLANTED_HOME: path.join(T, 'home'), PLANTED_PLAN: path.join(T, 'home', 'Projects', 'temp', 'plan'), TMPDIR: fs.mkdtempSync(path.join(T, `${state}-`)) };
  for (const k of ['ROUND_TRIP_TOOL', 'ROUND_TRIP_PLAN', 'ROUND_TRIP_HIDDEN', 'ROUND_TRIP_KEEP_QUESTIONS', 'TOOLKIT_PROJECTS_ROOT', 'NODE_OPTIONS', 'GIT_DIR', 'GIT_WORK_TREE']) delete env[k];
  const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(STANDINS, 'user-record.mjs')).href, path.join(T, 'repo/tools/round-trip/tests/test-sound.mjs')], { env, detached: true });
  let out = '', line = null;
  /* test-sound.mjs and every run it started, as one process group: none is left running once the case has printed. */
  const stop = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } };
  const look = (d) => { out += d; line = out.split('\n').find((l) => l.includes(CASE) && /^(ok|NOT): /.test(l)) ?? null; if (line) stop(); };
  child.stdout.on('data', look); child.stderr.on('data', (d) => { out += d; });
  const cap = setTimeout(stop, 120000);
  child.on('close', () => { clearTimeout(cap); done(line ?? `(no line for the case: ${out.trim().split('\n').slice(-3).join(' | ')})`); });
});

/* [case name, exit.mjs's state, whether test-sound.mjs's case must hold] */
const cases = [
  ['the HOME case holds for a sound exit.mjs while the plan rules are kept', 'kept', true],
  ['the HOME case holds for a sound exit.mjs while the plan rules are not kept', 'unkept', true],
  ['the HOME case fails when only another run logs a row in its window', 'foreign', false],
  ['the HOME case fails for an exit.mjs that follows the moved HOME', 'home', false],
];
let failed = 0;
for (const [name, state, holds] of cases) {
  const line = await caseLine(state), ok = holds ? line.startsWith('ok: ') : line.startsWith('NOT: ');
  if (ok) console.log(`ok ${name}`); else { failed++; console.log(`${name}: test-sound said ${line.slice(0, 300)}`); }
}
fs.rmSync(T, { recursive: true, force: true });
console.log(failed ? `test-home-case: ${failed} of ${cases.length} failed` : `test-home-case: ${cases.length} of ${cases.length} hold`);
process.exit(failed ? 1 : 0);
