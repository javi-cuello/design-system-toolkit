#!/usr/bin/env node
/* reader-times.mjs: a change that makes a shared reader much slower than the base's is red with both figures, one that does not is not, and no changed reader costs no reading (report ec03a773). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scratchRepo } from '../shared/scratch-repo.mjs';
import { ok, passed } from '../shared/fixtures/checks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), at = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-times-test-'));
try {
  const s = scratchRepo(at), readers = Object.fromEntries(['strip', 'module-names', 'import-closure'].map((n) => [`tools/shared/${n}.mjs`, fs.readFileSync(path.join(ROOT, 'tools/shared', `${n}.mjs`), 'utf8')])), strip = readers['tools/shared/strip.mjs'];
  s.git('init', '-q', '-b', 'main');
  for (const [f, text] of Object.entries(readers)) s.put(f, text);
  for (let i = 0; i < 40; i++) s.put(`tools/many/m${i}.mjs`, strip);
  s.git('add', '-A'); s.git('commit', '-qm', 'base');
  const base = s.git('rev-parse', 'HEAD'), body = 'export function code(src, { blank = false, keep = false } = {}) {';
  // (the command itself, a process a case: one process keeps the first copy of a module it loads)
  const run = (from = base) => { const c = spawnSync(process.execPath, [path.join(ROOT, 'tools/toolkit-check/reader-times.mjs'), '--root', at, ...(from ? ['--base', from] : [])], { encoding: 'utf8', env: { ...process.env, TOOLKIT_CHECK_BASE: undefined } }), lines = c.stdout.trim().split('\n'); return { status: c.status, red: lines.filter((l) => l.startsWith('RED  ')).map((l) => l.slice(5)), said: lines.filter((l) => !l.startsWith('RED  ')), err: c.stderr.slice(0, 400) }; };
  ok('the reader slowed below is the one strip.mjs has', strip.split(body).length === 2, () => 'its first line moved: name it here again');
  let got = run();
  ok('no reader changed: nothing is timed', got.status === 0 && got.red.length === 0 && got.said.join() === 'no shared reader changed: nothing timed', () => JSON.stringify(got));
  s.put('tools/shared/strip.mjs', `${strip}// a word more\n`); got = run();
  ok('a reader changed and as quick is timed, and passes; so are those that read through it', got.status === 0 && got.red.length === 0 && got.said.map((l) => l.split(':')[0]).join() === 'strip.mjs code,strip.mjs stripComments,strip.mjs regexes,module-names.mjs moduleNames,import-closure.mjs importClosure' && got.said.every((l) => /: \d+\.\d\d s over 43 files, \d+\.\d\d s at [0-9a-f]{9}$/.test(l)), () => JSON.stringify(got));
  // (each file read four times over: slow by what it does, never by a clock)
  s.put('tools/shared/strip.mjs', strip.replace(body, 'export function code(src, o = {}) { let r; for (let i = 0; i < 4; i++) r = once(src, o); return r; }\nfunction once(src, { blank = false, keep = false } = {}) {')); got = run();
  ok('a reader four times as slow is red, with both figures', got.status === 1 && got.red.some((l) => /^strip\.mjs code: \d+\.\d\d s over 43 files, \d+\.\d\d s at [0-9a-f]{9}: over /.test(l)), () => JSON.stringify(got));
  const one = 'export function regexes(src) {', late = strip.replace(one, 'export function regexes(src) { let r; for (let i = 0; i < 4; i++) r = once(src); return r; }\nfunction once(src) {');
  const slow = fs.readFileSync(path.join(at, 'tools/shared/strip.mjs'), 'utf8'); s.put('tools/shared/strip.mjs', late); got = run();
  ok('each function a reader gives is timed by itself', late !== strip && got.red.length === 1 && got.red[0].startsWith('strip.mjs regexes: '), () => JSON.stringify(got));
  s.put('tools/shared/strip.mjs', strip.replace('export function regexes(', 'export function literals(')); got = run();
  ok('a reader gone from its file is red by name, never a crash', got.status === 1 && got.red.length === 1 && /^strip\.mjs regexes: gone from tools\/shared\/strip\.mjs/.test(got.red[0]) && !got.err, () => JSON.stringify(got));
  s.put('tools/shared/strip.mjs', `${strip}\nthrow new Error('broken on load');\n`); got = run();
  ok('one that cannot be loaded says why', got.status === 1 && got.red.some((l) => /^strip\.mjs code: could not be run: broken on load$/.test(l)) && !got.err, () => JSON.stringify(got));
  s.put('tools/shared/strip.mjs', slow);
  s.git('add', '-A'); s.git('commit', '-qm', 'slow'); got = run();
  ok('committed or not', got.red.some((l) => l.startsWith('strip.mjs code: ')), () => JSON.stringify(got));
  got = run('0123456789012345678901234567890123456789');
  ok('a base git cannot read is red, never passed over', got.red.length === 1 && /could not be taken out/.test(got.red[0]), () => JSON.stringify(got));
  s.git('rm', '-q', '--cached', 'tools/shared/import-closure.mjs'); s.git('commit', '-qm', 'one fewer'); s.put('tools/shared/strip.mjs', strip); got = run(s.git('rev-parse', 'HEAD'));
  ok('a reader the base lacks is said to be new', got.said.includes('import-closure.mjs importClosure: new, nothing to hold it to'), () => JSON.stringify(got));
  s.git('branch', '-m', 'other'); got = run(null);
  ok('no main to hold it to: said, and a step not run (77), never a pass', got.status === 77 && /nothing timed/.test(got.said.join()), () => JSON.stringify(got));
} finally { fs.rmSync(at, { recursive: true, force: true }); }
passed();
