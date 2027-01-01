/* exit.mjs as test-home-case.mjs needs it: it refuses, logs runs.tsv's real row and prints the real first lines
   (m2-button.mjs's "m2 button: 5 of 6 marks hold", exit.mjs's "the plan's rules are not kept (…)"), in the state
   PLANTED_EXIT names: kept, unkept, foreign (another run's row, none of its own) or home (the plan folder under the moved
   HOME, which test-sound.mjs points at its own temp folder). Copied into test-home-case.mjs's mirror as exit.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PLAN } from './tests/plan-folder.mjs'; // the stand-in test-home-case.mjs writes

const [n, kind] = process.argv.slice(2), state = process.env.PLANTED_EXIT;
for (const k of ['ROUND_TRIP_TOOL', 'ROUND_TRIP_PLAN', 'ROUND_TRIP_HIDDEN', 'ROUND_TRIP_KEEP_QUESTIONS', 'TOOLKIT_PROJECTS_ROOT', 'NODE_OPTIONS'])
  if (process.env[k] !== undefined) { console.log(`m${n} ${kind}: refused: ${k} is set`); process.exit(2); }
const plan = state === 'home' ? path.join(process.env.HOME, 'plan') : PLAN;
const own = (spawnSync('git', ['-C', path.dirname(new URL(import.meta.url).pathname), 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout || '').trim() || 'unknown';
fs.mkdirSync(plan, { recursive: true });
fs.appendFileSync(path.join(plan, 'runs.tsv'), [new Date().toISOString(), n, kind, state === 'foreign' ? 'f'.repeat(40) : own, 'own', 1].join('\t') + '\n');
console.log(state === 'kept' || state === 'foreign' ? `m${n} ${kind}: 5 of 6 marks hold` : `m${n} ${kind}: the plan's rules are not kept (${path.join(plan, 'check-rules.py')})`);
process.exit(1);
