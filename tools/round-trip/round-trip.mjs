#!/usr/bin/env node
/* The round trip's one entry (the interface the builder must meet, in the tests' REFERENCE.md). Exit 0 done, 1 refused, 2 broken.
   A refusal prints each fault on its own line: `<file>: <JSON pointer>: <why>`. Built so far: take, check, facts
   (stage-0-m2-button.md step 3) and table (step 4); the other verbs check the contract, then say they are not built. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, save } from './contract.mjs';
import { take } from './take.mjs';
import { tableFaults } from './table.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERBS = ['take', 'check', 'facts', 'write', 'read', 'make', 'draw', 'table'];

function args(argv) {
  const out = { pos: [], opt: {} };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out.opt[argv[i].slice(2)] = argv[++i];
    else out.pos.push(argv[i]);
  }
  return out;
}
const refuse = (lines) => { console.log(lines.join('\n')); return 1; };
const broken = (why) => { console.log(`round-trip: ${why}`); return 2; };

function tableRows(opt) {
  const f = opt.table ? path.resolve(opt.table) : path.join(HERE, 'table.json');
  return JSON.parse(fs.readFileSync(f, 'utf8')).rows;
}

function main(argv) {
  const [verb, ...rest] = argv;
  const { pos, opt } = args(rest);
  if (!VERBS.includes(verb)) return broken(`the verb is one of ${VERBS.join(', ')}, not ${JSON.stringify(verb)}`);
  if (verb === 'take') {
    if (!pos[0] || !opt.out) return broken('take <start> --out <dir>');
    const rows = tableRows(opt);
    const wrong = tableFaults(rows);
    if (wrong.length) return refuse(wrong);
    const r = take(path.resolve(pos[0]), rows);
    /* A told line is said and the take goes on; a question stops it and writes nothing, the verb done (exit 0) until the
       person answers in the start; a fault refuses. */
    if (r.faults.length) return refuse([...r.faults, ...r.asked, ...r.unknown, ...r.told]);
    if (r.asked.length) { console.log([...r.asked, ...r.told].join('\n')); return 0; }
    save(path.resolve(opt.out), r.facts);
    if (r.unknown.length) return refuse([...r.unknown, ...r.told]);
    if (r.told.length) console.log(r.told.join('\n'));
    return 0;
  }
  if (verb === 'table') {
    const bad = tableFaults(tableRows(opt));
    return bad.length ? refuse(bad) : 0;
  }
  if (!pos[0]) return broken(`${verb} <dir>`);
  const c = load(path.resolve(pos[0]));
  if (c.faults) return refuse(c.faults);
  if (verb === 'check') return 0;
  if (verb === 'facts') { console.log(JSON.stringify({ facts: c.doc.facts.filter((f) => f.kind !== 'unknown' && f.kind !== 'icon') })); return 0; }
  return broken(`${verb} is not built yet`);
}

process.exitCode = main(process.argv.slice(2));
