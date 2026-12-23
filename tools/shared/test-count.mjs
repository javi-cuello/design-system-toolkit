#!/usr/bin/env node
/* count.mjs: a counter's list reaches a slow pipe whole and ahead of its number, however its caller ends (toolkit-standard §D 0). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

let failed = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${name}${cond ? '' : `: ${JSON.stringify(got)}`}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'count-')), LINES = 4000;
// (a reader that starts late: the pipe fills, and what is left of the list waits in the program)
const late = (print, end, ...args) => {
  const file = path.join(dir, 'counter.mjs');
  fs.writeFileSync(file, `import { counting, sayCount } from ${JSON.stringify(new URL('count.mjs', import.meta.url).href)};\nif (!counting()) process.exit(2);\nconst items = Array.from({ length: ${LINES} }, (_, i) => ({ file: 'f' + i, what: 'x'.repeat(80), bad: 1 }));\nif (!process.argv.includes('--items')) for (const i of items) ${print};\n${end ? 'await ' : ''}sayCount(items);\n${end}\n`);
  const r = spawnSync('sh', ['-c', '"$@" | { sleep 0.5; cat; }', 'sh', process.execPath, file, '--count', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  return r.stdout.trimEnd().split('\n');
};
for (const [how, print] of [['console.log', 'console.log(i.file + i.what)'], ['stdout.write', "process.stdout.write(i.file + i.what + '\\n')"]]) for (const [then, end] of [['ends by itself', ''], ['exits at once', 'process.exit(0);']]) {
  const got = late(print, end), at = got.indexOf(`${LINES} of ${LINES}`);
  ok(`listed by ${how}, a caller that ${then}: the list whole, its number last`, got.length === LINES + 1 && at === LINES, { lines: got.length, 'the number is line': at + 1 });
}
const items = late('0', 'process.exit(0);', '--items');
ok('the items, longer than a pipe holds, are whole though the caller exits at once', items.length === 1 && JSON.parse(items[0]).length === LINES, items.length);
fs.rmSync(dir, { recursive: true });
console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exitCode = failed ? 1 : 0;
