// node tools/toolkit-check/test-owned-check.mjs — a job the toolkit owns is called, never written again.
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readItems } from '../shared/count.mjs';
import { ok, passed } from '../shared/fixtures/checks.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOLKIT = join(HERE, '..', '..');
const run = (repo) => { try { return execFileSync(process.execPath, [join(HERE, 'owned-check.mjs'), '--repo', repo], { encoding: 'utf8' }); } catch (e) { return String(e.stdout) + 'EXIT ' + e.status; } };
const repoWith = (root, files) => { const d = mkdtempSync(join(root, '.owned-test-')); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); } return d; };

const made = [];
try {
  // a project that writes the colour parser again
  const own = repoWith(tmpdir(), { 'src/colour.mjs': 'export function parseColour(s) { return null; }\n' });
  made.push(own);
  ok('a project that defines an owned name fails, naming what to call', /defines `parseColour`/.test(run(own)) && /EXIT 1/.test(run(own)));
  // a project that takes it from the toolkit
  const uses = repoWith(tmpdir(), { 'src/colour.mjs': "import { parseColour } from '/x/toolkit/tools/parity/values.mjs';\nexport const read = (s) => parseColour(s);\n" });
  made.push(uses);
  ok('a project that imports it from the toolkit passes', !/EXIT/.test(run(uses)));
  // a module inside the toolkit that imports the owner by a relative path and hands its code on (a plugin's code)
  const inside = repoWith(join(TOOLKIT, 'tools'), { 'x/draw.mjs': "import { parseColour } from '../../parity/values.mjs';\nexport const code = () => `const parseColour = ${parseColour.toString()};`;\n" });
  made.push(inside);
  ok('a toolkit module that imports the owner by a relative path is a use, not a copy', !/EXIT/.test(run(inside)));
  // the same relative path from outside the toolkit is the project's own module
  const outside = repoWith(tmpdir(), { 'x/draw.mjs': "import { parseColour } from '../../parity/values.mjs';\nconst parseColour = 1;\n" });
  made.push(outside);
  ok('a relative path that does not reach the toolkit is no use of it', /EXIT 1/.test(run(outside)));
  // a sync-generated block (a plugin's main file imports nothing, so the owner is copied in and --check holds the copy
  // to it) is a use; a definition beside the block is still a copy
  const gen = repoWith(tmpdir(), { 'plugin/code.js': '/* audit-lite generated start — written by sync.mjs */\nfunction parseColour(s) { return null; }\n/* audit-lite generated end */\n' });
  made.push(gen);
  ok('a definition inside a sync-generated block is the owner copied in, not a copy', !/EXIT/.test(run(gen)));
  const beside = repoWith(tmpdir(), { 'plugin/code.js': '/* audit-lite generated start */\nconst x = 1;\n/* audit-lite generated end */\nfunction parseColour(s) { return null; }\n' });
  made.push(beside);
  ok('…and one outside the block still fails', /defines `parseColour`/.test(run(beside)) && /EXIT 1/.test(run(beside)));
  // only a block a known generator writes (conformance.mjs GENERATORS, each run with --check by check.sh) is a use
  const typed = repoWith(tmpdir(), { 'plugin/code.js': '/* mine generated start */\nfunction parseColour(s) { return null; }\n/* mine generated end */\n' });
  made.push(typed);
  ok('(refused) a hand-typed marker no generator writes hides nothing: the definition in it is a copy', /defines `parseColour`/.test(run(typed)) && /EXIT 1/.test(run(typed)));
  const mixed = repoWith(tmpdir(), { 'plugin/code.js': '/* audit-lite generated start */\nfunction parseColour(s) { return null; }\n/* adoption-score generated end */\n' });
  made.push(mixed);
  ok('(refused) a start and an end that name two generators are no block: the definition is a copy', /defines `parseColour`/.test(run(mixed)) && /EXIT 1/.test(run(mixed)));
  // a comment ending in a keyword took the next line's `const` as the name, so the definition after it was missed
  const worded = repoWith(tmpdir(), { 'src/colour.mjs': '// a function\nconst parseColour = (s) => null;\n' });
  made.push(worded);
  ok('a definition under a comment that ends in "function" fails', /defines `parseColour`/.test(run(worded)) && /EXIT 1/.test(run(worded)));
  // --count reads the list of the tree it counts, one item a name, each where its owner defines it
  const LIST = 'tools/toolkit-check/owned.json', owned = (names) => JSON.stringify({ owned: [{ job: 'a job', module: 'lib/a.mjs', names, files: ['old.js'], owners: ['lib/'] }] });
  const items = (repo) => readItems(execFileSync(process.execPath, [join(HERE, 'owned-check.mjs'), '--count', '--items', '--root', repo], { encoding: 'utf8' })).map((i) => `${i.id} ${i.file} ${i.text ?? '-'} ${i.bad}`).join();
  const tree = repoWith(tmpdir(), { [LIST]: owned(['readIt', 'goneIt']), 'lib/a.mjs': 'export function readIt() {}\n', 'b.mjs': 'export function readIt() {}\n', 'old.js': '' });
  made.push(tree);
  ok('--count: a name written again and a file kept out are bad items, a name its owner lost is the list\'s alone', items(tree) === `readIt lib/a.mjs readIt 1,goneIt ${LIST} "goneIt" 0,old.js lib/ - 1`, items(tree));
  { const at = readItems(execFileSync(process.execPath, [join(HERE, 'owned-check.mjs'), '--count', '--items', '--root', tree], { encoding: 'utf8' })).map((i) => `${i.id} ${i.at ?? '-'}`).join();
    ok('--count: a bad item says where its faults are, the copy, not its owner\'s file (report 4d56d03d)', at === 'readIt b.mjs,goneIt -,old.js old.js', at); }
} finally { for (const d of made) rmSync(d, { recursive: true, force: true }); }
passed();
