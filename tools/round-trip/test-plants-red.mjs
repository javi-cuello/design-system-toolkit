#!/usr/bin/env node
/* Mark 2d run whole (tests/m2-button.mjs) on the sound stand-in with one plant each, one case per fault the swap-4
   review found in the judge (reports d44cd68a, 7b6523b9, 8ddffaa0): each case is red on a judge that misses its plant and
   passes on one that names it. It imports nothing of the tests, so it runs the same on any judge the folder holds, and
   it first holds the unplanted stand-in to 2d, so a plant's red is the plant's own. Kept outside tests/, whose every file
   the tests' hash reads. Run: node tools/round-trip/test-plants-red.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TESTS = path.join(HERE, 'tests'), STANDIN = path.join(TESTS, 'fixtures', 'sound-tool', 'round-trip.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-plants-red-'));

/* A table plant: a copy of the stand-in holding the table it plants, the cases linked beside it. */
const tablePlant = (name) => {
  const dir = path.join(tmp, name, 'fixtures', 'sound-tool');
  fs.cpSync(path.dirname(STANDIN), dir, { recursive: true });
  fs.symlinkSync(path.join(TESTS, 'cases'), path.join(tmp, name, 'cases'));
  const r = spawnSync(process.execPath, [STANDIN, 'table', '--out', path.join(dir, 'table.json')], { env: { ...process.env, ROUND_TRIP_PLANT: name }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`the stand-in wrote no table for the plant ${name}: ${r.stdout}${r.stderr}`);
  return { ROUND_TRIP_PLANT: name, ROUND_TRIP_TOOL: path.join(dir, 'round-trip.mjs') };
};

/* [case name, env, the parts mark 2d's line must hold] */
const cases = [
  ['the unplanted stand-in holds mark 2d', {}, null],
  ['a row naming the Figma field of the other axis fails mark 2d', tablePlant('axis'), ['across: names height (height), yet in left-to-right horizontal inline-size moves width']],
  ['an unmarked field pairs only when its own value comes back', { ROUND_TRIP_PLANT: 'const' }, ['textsize: names fontSize, yet contract.json#/facts/', ' moves with no field whose own value came back']],
  ['a field the test cannot move is told as not measured', { ROUND_TRIP_PLANT: 'unmovable' }, ['not checked: textsize: names fontSize, which the test cannot move in figma.json, so whether ', ' with it was not measured']],
];

const runOne = (extra) => new Promise((done) => {
  const env = { ...process.env, ROUND_TRIP_TOOL: STANDIN, ROUND_TRIP_HIDDEN: path.join(tmp, 'no-hidden'), ...extra };
  delete env.ROUND_TRIP_PROJECT;
  if (!extra.ROUND_TRIP_PLANT) delete env.ROUND_TRIP_PLANT;
  const child = spawn(process.execPath, [path.join(TESTS, 'm2-button.mjs')], { env });
  let out = '';
  child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
  const cap = setTimeout(() => child.kill('SIGKILL'), 300000);
  child.on('close', (status) => { clearTimeout(cap); done({ status, out }); });
});

const results = new Array(cases.length);
let next = 0, failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < cases.length) { const i = next++; results[i] = await runOne(cases[i][1]); } }));
cases.forEach(([name, , want], i) => {
  const { status, out } = results[i], line = out.split('\n').find((l) => l.startsWith('2d ')) ?? '', said = line.replace(/^[^:]*: /, '');
  const why = ![0, 1].includes(status) ? `m2-button.mjs exited ${status}` : !line ? 'no line for mark 2d'
    : want ? (want.every((w) => said.includes(w)) ? '' : `2d said "${said.slice(0, 240)}"`)
    : (/: holds$/.test(line) ? '' : `2d said "${said.slice(0, 240)}"`);
  if (why) { failed++; console.log(`${name}: ${why}`); } else console.log(`ok ${name}`);
});
/* Report d681539f: REFERENCE.md's mark 2d tells the side and axis check m2-button.mjs makes, where it said none was made. */
const reference = fs.readFileSync(path.join(TESTS, 'REFERENCE.md'), 'utf8'), told = 'REFERENCE.md tells the side and axis check of mark 2d';
cases.push([told]);
if (reference.includes("It does check each row's side and axis") && !reference.includes('nor which physical-')) console.log(`ok ${told}`);
else { failed++; console.log(`${told}: its mark 2d still says no side is checked, or never says one is`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `test-plants-red: ${failed} of ${cases.length} failed` : `test-plants-red: ${cases.length} of ${cases.length} hold`);
process.exit(failed ? 1 : 0);
