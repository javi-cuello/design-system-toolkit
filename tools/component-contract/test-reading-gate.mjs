#!/usr/bin/env node
// tools/component-contract/reading-gate.mjs: the land's gate on the self and second legs. Its parts (the components
// accepted, a fall, what a project gives a reading), then the gate live in a copy of the toolkit as its own repo, its
// reader stood in for by an eval.mjs that reads a count per component without Chrome: a change to it that raises a
// count is refused until a commit names it by alias, and a land over one base reads the base once.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acceptedOf, fallsOf, inputsOf, READER } from './reading-gate.mjs';
import { codeFiles } from './offline-figma.mjs';

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reading-gate-test-')));
// (the alias key and the roots file, the test's own, never this machine's)
process.env.TOOLKIT_ALIAS_KEY_FILE = path.join(R, 'alias-key');
const { aliasOf } = await import('./offline-figma.mjs');

{ // the parts
  const home = path.join(R, 'parts');
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  ok('no accepted file: no reading to hold', acceptedOf(home) === null);
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0, b: 2 }, figma: { a: 0 } }));
  ok('a self leg accepted with no second: not judged', acceptedOf(home) === null);
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { a: 0, b: 2 }, second: { a: 0, c: 1 }, browser: { z: 3 } }));
  const a = acceptedOf(home);
  ok('both legs accepted: the components of either, the browser leg left out', JSON.stringify(a.components) === '["a","b","c"]' && !a.accepted.browser, a);
  const f = fallsOf({ self: { a: 0, b: 2 }, second: { a: 0, c: 1 } }, { self: { a: 1, b: 1 }, second: { a: 0 } }, a.accepted);
  ok('a fall: a count that rose, or a reading the base measured and HEAD does not; one that fell is none', JSON.stringify(f) === JSON.stringify([{ leg: 'self', component: 'a', was: 0, now: 1 }, { leg: 'second', component: 'c', was: 1, now: null }]), f);
  ok('…and a component the base did not measure is none either', fallsOf({ self: {} }, { self: { a: 4 } }, { self: { a: 0 } }).length === 0);
  const x = inputsOf(home);
  fs.writeFileSync(path.join(home, 'round-trip', 'self.json'), '{}');
  ok('the inputs leave the readings out: a reading written changes nothing', inputsOf(home) === x);
  fs.writeFileSync(path.join(home, 'context.md'), '# x\n');
  ok('…and any other file moves them', inputsOf(home) !== x);
  // (two copies of one project, each routing to the folder it was made into, as trial.cjs copy writes them)
  const copies = ['one', 'two'].map((k) => { const d = path.join(R, 'copies', k); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'context.md'), `"repo": "${d}/p"\n`); return d; });
  ok('two copies of one project, each naming its own folder, give the same inputs: the base\'s counts are found again', inputsOf(copies[0]) === inputsOf(copies[1]));
  ok('the self legs\' code holds the reader and the measure, not the Figma gate\'s own module', codeFiles(HERE, READER).some((p) => p.endsWith('/from-code.mjs')) && codeFiles(HERE, READER).some((p) => p.endsWith('/to-markup.mjs')) && !codeFiles(HERE, READER).some((p) => p.endsWith('/offline-figma.mjs')));
}

// the gate, live: a copy of the toolkit as its own repo; its eval.mjs stood in for by one that "reads" each accepted
// component as its accepted count plus BIAS (written into the project's round-trip folder, as a reading is) and
// measures what it read. A project p under the default root (the folder the copy sits in), its own git repo.
{
  const repo = path.join(R, 'tk');
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(HERE, '..', '..', d), path.join(repo, d), { recursive: true, filter: (s) => !s.includes(`${path.sep}node_modules`) });
  const evalFile = path.join(repo, 'tools', 'component-contract', 'eval.mjs');
  const stub = (bias) => `import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
export const BIAS = ${bias};
const req = createRequire(import.meta.url);
const file = (where) => path.join(where.projectDir, 'round-trip', 'read.json');
export async function todayOf() { return {}; }
export function measure(where) { return { legs: JSON.parse(fs.readFileSync(file(where), 'utf8')) }; }
export const counts = (legs) => legs;
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  // (SLOW: a reading that starts a child writing later, then hangs: the gate must stop both)
  if (process.env.SLOW) { (await import('node:child_process')).spawn(process.execPath, ['-e', \`setTimeout(() => require('fs').writeFileSync(\${JSON.stringify(process.env.SLOW)}, 'late'), 3000)\`], { stdio: 'ignore' }); await new Promise(() => setInterval(() => {}, 1000)); }
  const a = process.argv.slice(2), leg = a.includes('--self') ? 'self' : 'second', where = req('../snapshot/projects.cjs').layout(null, a[a.indexOf('--project') + 1]);
  const acc = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'accepted.json'), 'utf8'));
  let was = {}; try { was = JSON.parse(fs.readFileSync(file(where), 'utf8')); } catch {}
  was[leg] = Object.fromEntries(Object.entries(acc[leg]).map(([c, k]) => [c, k + BIAS]));
  fs.writeFileSync(file(where), JSON.stringify(was));
}
`;
  fs.writeFileSync(evalFile, stub(0));
  const home = path.join(R, 'p', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# p\n');
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), JSON.stringify({ self: { box: 0, rule: 2 }, second: { box: 0, rule: 2 } }));
  const pgit = (...a) => spawnSync('git', ['-C', path.join(R, 'p'), '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  pgit('init', '-q', '-b', 'main'); pgit('add', '.'); pgit('commit', '-qm', 'p');
  const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-q', '-b', 'work');
  const cache = path.join(R, 'cache');
  const env = { ...process.env, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_READING_GATE_CACHE: cache, TOOLKIT_ALIAS_KEY_FILE: process.env.TOOLKIT_ALIAS_KEY_FILE };
  delete env.TOOLKIT_PROJECTS_ROOT;
  const gate = (more = {}) => spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'reading-gate.mjs'), '--check-registered'], { encoding: 'utf8', env: { ...env, ...more } });
  const said = (r) => r.stdout + r.stderr;
  const untouched = () => pgit('status', '--porcelain').stdout === '' && !fs.existsSync(path.join(home, 'round-trip', 'read.json'));

  fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'README.md'), '\nA line.\n'); git('commit', '-qam', 'docs');
  const unrelated = gate();
  ok('an unrelated land: the self legs\' code is its base\'s, so nothing is read and it passes', unrelated.status === 0 && /the self legs' code is its base's/.test(unrelated.stdout) && !fs.existsSync(cache), said(unrelated));

  // (a public root, registered and marked: its library q, accepted on both legs, is held by its panel and the offline
  // drawing, never read here)
  const pub = path.join(R, 'public');
  fs.cpSync(path.join(R, 'p'), path.join(pub, 'q'), { recursive: true });
  fs.writeFileSync(path.join(pub, '.round-trip-public'), '');
  fs.writeFileSync(env.TOOLKIT_ROUND_TRIP_ROOTS, `${pub}\n`);
  fs.appendFileSync(evalFile, '\n// a note the reader never runs\n'); git('commit', '-qam', 'a note');
  const same = gate();
  ok('only the private roots\' projects are judged: a public root\'s library is not read', /for 1 of 1 project\(s\)/.test(same.stdout) && !same.stdout.includes(aliasOf('q')) && !/^q:/m.test(same.stdout), said(same));
  ok('a land that touches the reader and reads the same passes, the base read', same.status === 0 && new RegExp(`^${aliasOf('p')}: every accepted self and second reading as at the base \\(2, .*the base's read\\)`, 'm').test(same.stdout), said(same));
  ok('…its lines name the project by its alias, never its label', !/^p:/m.test(same.stdout) && !/ p\//.test(same.stdout), said(same));
  ok('…and the project\'s own tree is untouched: every reading went into a copy', untouched(), pgit('status', '--porcelain').stdout);
  const twice = gate();
  ok('the next land over that base and those inputs reuses the base\'s counts, reading only its own', twice.status === 0 && /the base's counts reused/.test(twice.stdout), said(twice));

  fs.writeFileSync(evalFile, stub(1)); git('commit', '-qam', 'every reading one row more');
  const fell = gate();
  ok('a land whose reader raises an accepted count is refused, naming each leg and component', fell.status === 1 && /this change moves 4 accepted reading\(s\), 4 not named/.test(fell.stdout) && /self box: 0 → 1/.test(fell.stdout) && /second rule: 2 → 3/.test(fell.stdout), said(fell));
  ok('…the trailer it suggests names the project by its alias', fell.stdout.includes(`Reading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: <why>`), said(fell));
  git('commit', '-q', '--amend', '-m', 'every reading one row more\n\nReading: p/box, p/rule: the reader now reads one more row');
  const labelled = gate();
  ok('…a trailer naming it by its label is refused, pointing to its alias, and excuses nothing', labelled.status === 1 && new RegExp(`^refused: Reading: p/box, p/rule: .*named by its alias, ${aliasOf('p')}, never its label`, 'm').test(labelled.stdout), said(labelled));
  git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box: the reader now reads one more row`);
  const half = gate();
  ok('…one naming a single component excuses it alone', half.status === 1 && /4 accepted reading\(s\), 2 not named/.test(half.stdout) && /self box: 0 → 1, as the change says/.test(half.stdout), said(half));
  git('commit', '-q', '--amend', '-m', `every reading one row more\n\nReading: ${aliasOf('p')}/box, ${aliasOf('p')}/rule: the reader now reads one more row`);
  const meant = gate();
  ok('…and with every moved component named with why, it passes, the falls still printed', meant.status === 0 && /second rule: 2 → 3, as the change says/.test(meant.stdout) && /the base's counts reused/.test(meant.stdout), said(meant));
  ok('…the project untouched throughout', untouched());
  const late = path.join(R, 'late');
  const slow = gate({ SLOW: late, TOOLKIT_READING_GATE_TIMEOUT_S: '1' });
  await new Promise((r) => setTimeout(r, 4000));
  ok('a reading past its time is a skip that says so, and is stopped with every process it started', slow.status === 77 && /^skip: .*reading took over 1 s and was stopped/m.test(slow.stdout) && !fs.existsSync(late), said(slow) + (fs.existsSync(late) ? ' (a child wrote after the stop)' : ''));
  fs.rmSync(R, { recursive: true, force: true });
}
console.log(`${n} passed`);
