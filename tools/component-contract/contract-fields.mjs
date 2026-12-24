#!/usr/bin/env node
/*
 * contract-fields.json made again, from what derive.cjs writes over its own cases and css.mjs reads besides over
 * test-to-code.mjs's (test-coverage.mjs holds the file to it). Apart from coverage.mjs, which only reads the file: this
 * runs a suite that opens Chrome, and coverage.mjs --check opens none.
 *
 *   node tools/component-contract/contract-fields.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJson } from './coverage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/* contract-fields.json's text: the contract's shape is written down nowhere as data, and derive.cjs is what writes it, so
   the fields are the ones it writes over its own cases (test-contract.mjs and test-contract-facts.mjs, watched by fixtures/contract-fields.cjs). A
   field no case shows is not in it, and a red case gives no list. A contract from code or by hand holds fields derive never
   writes: those are `read`, each one css.mjs writes other CSS without, over the cases of test-to-code.mjs, test-to-code-facts.mjs and test-to-code-states.mjs (the same fixture,
   given derive's list). */
export function contractFieldsJson() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-fields-')), out = path.join(dir, 'fields.json');
  const one = (suite, env) => {
    const r = spawnSync(process.execPath, ['-r', path.join(HERE, 'fixtures/contract-fields.cjs'), path.join(HERE, suite)], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CONTRACT_FIELDS_OUT: out, ...env } });
    if (r.status !== 0) throw new Error(`${suite} is red, so it says no list: ${`${r.stdout}${r.stderr}`.slice(-600)}`);
    return readJson(out);
  };
  // (a tool's cases are in several suites, so its fields are all of theirs together)
  const over = (suites, env) => {
    const all = suites.map((s) => one(s, env)), places = [...new Set(all.flatMap(Object.keys))].sort();
    return Object.fromEntries(places.map((p) => [p, [...new Set(all.flatMap((o) => o[p] || []))].sort()]));
  };
  const lines = (o) => Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  try {
    const fields = over(['test-contract.mjs', 'test-contract-facts.mjs']), read = over(['test-to-code.mjs', 'test-to-code-facts.mjs', 'test-to-code-states.mjs'], { CONTRACT_FIELDS_KNOWN: JSON.stringify(fields) });
    return `{\n"source": "by place: fields, what derive.cjs writes over test-contract.mjs's cases; read, what css.mjs writes CSS from besides, over test-to-code.mjs's. contract-fields.mjs, never by hand",\n"heldBy": ${JSON.stringify('tools/component-contract/test-coverage.mjs "contract-fields.json is what derive writes over its own cases"')},\n"fields": {\n${lines(fields)}\n},\n"read": {\n${lines(read)}\n}\n}\n`;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) fs.writeFileSync(path.join(HERE, 'contract-fields.json'), contractFieldsJson());
