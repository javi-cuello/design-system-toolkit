#!/usr/bin/env node
/*
 * How many converters give other bytes when one thing that must not matter changes (toolkit-standard §D 0, principle B):
 *   node tools/component-contract/same-output.mjs --count --by again|place|order [--root <dir>] [--items]
 *     again   run a second time, on another day, from another folder
 *     place   under another locale and time zone
 *     order   with every folder listed backwards
 * Every entry of tools/toolkit-check/translators.json is an item, run over the repo's own fixtures in world a and in
 * world b with that one change (fixtures/same-output-one.mjs), every file it writes compared byte for byte. Bad: one
 * that differs, fails, writes nothing, asks for a random number or the network, or that no fixture runs: a converter
 * not run is not known to be the same. The plain count says each bad one's why above the number.
 *
 * test-same-output.mjs holds the round trip's eight to all the changes at once and is what a land refuses on; this says
 * which change, for every converter. Bounded by the fixtures: an order only a larger library shows is not seen. Not
 * opened: a page read in a browser (from-code.mjs), a drawing made inside Figma (to-figma.mjs), and a clock a converter
 * reads in another program than node.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUTSIDE = path.join(HERE, 'fixtures', 'same-output-outside.mjs');
const LIST = 'tools/toolkit-check/translators.json', OWN = 'tools/component-contract/', RUNNER = `${OWN}fixtures/same-output-run.mjs`;
export const CHANGES = ['again', 'place', 'order'];
export const HOME = { TZ: 'UTC', LC_ALL: 'en_US.UTF-8' }, AWAY = { TZ: 'Pacific/Kiritimati', LC_ALL: 'tr_TR.UTF-8' };

/* What runs a converter: this folder's by the tree's own runner, another by the one beside it. */
const argsFor = (root, converter, out) => (converter.startsWith(OWN) ? [path.join(root, RUNNER), out, converter.slice(OWN.length)] : [OUTSIDE, out, root, converter]);
const filesUnder = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(dir, path.join(f.parentPath, f.name))).sort();

/* One converter's run, `args` handed to node with `preload` ahead of it, in folders of its own under `base` → { files:
   Map(path → bytes), failed: '' or what it said, asked: what it wanted of the world outside }. test-same-output.mjs's too. */
export async function runIn(base, args, preload, env) {
  const out = path.join(base, 'out'), cwd = path.join(base, 'cwd'), asked = path.join(base, 'asked'), none = path.join(base, 'none');
  for (const d of [out, cwd, none]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(asked, '');
  let said = '';
  const failed = await new Promise((done) => {
    const p = spawn(process.execPath, args(out), { cwd, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env, TOOLKIT_PROJECTS_ROOT: none, SAME_OUTPUT_ASKED: asked, NODE_OPTIONS: `--import ${pathToFileURL(preload).href}` } }); // projects-path: a root with no project, so none is read
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { said += d; });
    p.on('error', (e) => done(e.message));
    p.on('close', (code) => done(code === 0 ? '' : said.trim().slice(-1500) || `exit ${code}`));
  });
  return { failed, asked: [...new Set(fs.readFileSync(asked, 'utf8').split('\n').filter(Boolean))], files: new Map(filesUnder(out).map((f) => [f, fs.readFileSync(path.join(out, f))])) };
}

/* Why two runs are not known to be the same; '' where they are. */
export function differing(a, b) {
  const asked = [...new Set([...a.asked, ...b.asked])];
  if (asked.length) return `asked for ${asked.join(', ')}`;
  if (a.failed || b.failed) return `did not run: ${a.failed || b.failed}`;
  const names = [...new Set([...a.files.keys(), ...b.files.keys()])].sort();
  if (!names.length) return 'wrote nothing';
  return names.filter((f) => !a.files.get(f) || !b.files.get(f) || !a.files.get(f).equals(b.files.get(f))).map((f) => {
    const x = a.files.get(f), y = b.files.get(f);
    if (!x || !y) return `${f}: written once of two`;
    const i = x.findIndex((v, k) => v !== y[k]), at = i < 0 ? x.length : i, cut = (z) => JSON.stringify(z.subarray(Math.max(0, at - 60), at + 60).toString());
    return `${f}, byte ${at}: ${cut(x)} against ${cut(y)}`;
  }).join('\n');
}

/* Why a converter is not known to be the same under a change; '' where it is. */
export async function notSame(root, converter, change, tmp) {
  const at = (w) => path.join(tmp, converter.replace(/\W+/g, '-'), w), again = change === 'again', first = at('one');
  const run = (base, changed) => runIn(base, (out) => argsFor(root, converter, out), path.join(HERE, 'fixtures/same-output-one.mjs'), { ...(changed && change === 'place' ? AWAY : HOME), SAME_OUTPUT_WORLD: changed ? 'b' : 'a', SAME_OUTPUT_CHANGE: change });
  // (another day and another folder are the second run's own; under the other two the clock stands still and the folder is
  // the same, or a time in the output would be said to be the locale's doing)
  const a = await run(first, false);
  if (!again) fs.rmSync(first, { recursive: true, force: true });
  return differing(a, await run(again ? at('two') : first, true));
}

export async function readSame(root, change, { only = null } = {}) {
  const all = JSON.parse(fs.readFileSync(path.join(root, LIST), 'utf8')).translators.map((t) => t.path).filter((p) => !only || only.includes(p));
  if (!all.length) throw new Error(`${LIST} lists no converter: nothing was counted`);
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'same-output-')));
  const items = new Array(all.length), queue = all.map((p, i) => [p, i]);
  try {
    await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.availableParallelism() - 2)) }, async () => {
      for (let next; (next = queue.shift());) {
        const [p, i] = next, why = await notSame(root, p, change, tmp);
        items[i] = { file: p, bad: why ? 1 : 0, why: /no run for |RUNS\[name\] is not a function/.test(why) ? 'no fixture runs it' : why };
      }
    }));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const change = process.argv[process.argv.indexOf('--by') + 1];
  if (!counting() || !process.argv.includes('--by') || !CHANGES.includes(change)) { console.error(`usage: same-output.mjs --count --by ${CHANGES.join('|')} [--root <dir>] [--items]`); process.exit(2); }
  const items = await readSame(countRoot(path.join(HERE, '../..')), change);
  if (!process.argv.includes('--items')) for (const i of items) if (i.bad) console.log(`${i.file}: ${i.why}`);
  sayCount(items.map(({ why, ...i }) => i));
}
