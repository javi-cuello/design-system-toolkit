#!/usr/bin/env node
/* What a reading opened of the toolkit's tree (opened-files.cjs, loaded before its code): node test-opened-files.mjs */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOK = fileURLToPath(new URL('./opened-files.cjs', import.meta.url));
let n = 0, bad = 0;
const ok = (name, pass, got) => { n++; if (!pass) bad++; console.log(`${pass ? 'ok' : 'FAIL'} ${name}${pass ? '' : `: ${JSON.stringify(got)}`}`); };
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'opened-')), tree = path.join(R, 'tree'), log = path.join(R, 'log');
try {
  for (const f of ['tools/a.json', 'tools/b.json', 'tools/c.json', 'tools/d.json', 'tools/e.cjs', 'tools/deep/in/f.json', 'tools/data.json']) { fs.mkdirSync(path.dirname(path.join(tree, f)), { recursive: true }); fs.writeFileSync(path.join(tree, f), f.endsWith('.cjs') ? 'module.exports = 5;\n' : `{"at":"${f}"}`); }
  fs.writeFileSync(path.join(R, 'outside.json'), '{}');
  const run = (body, env = { TOOLKIT_OPENED: log, TOOLKIT_OPENED_UNDER: tree }) => {
    fs.writeFileSync(log, ''); fs.writeFileSync(path.join(tree, 'run.mjs'), body);
    const r = spawnSync(process.execPath, [path.join(tree, 'run.mjs')], { encoding: 'utf8', cwd: tree, env: { ...process.env, NODE_OPTIONS: `--require ${JSON.stringify(HOOK)}`, ...env } });
    return { said: r.stdout.trim(), err: r.stderr, opened: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : null };
  };
  const one = run(`import fs, { readFileSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module';
    console.log(JSON.parse(readFileSync('tools/a.json', 'utf8')).at, JSON.parse(await readFile(new URL('./tools/b.json', import.meta.url), 'utf8')).at, createRequire(import.meta.url)('./tools/e.cjs'));
    fs.closeSync(fs.openSync('tools/c.json')); await new Promise((d) => fs.createReadStream('tools/d.json').on('data', () => {}).on('close', d)); fs.readFileSync('../outside.json'); readFileSync('tools/a.json');`);
  ok('each way a file is opened is written once, by its path in the tree, and answers as it did', one.said === 'tools/a.json tools/b.json 5' && ['started', 'tools/a.json', 'tools/b.json', 'tools/c.json', 'tools/d.json', 'tools/e.cjs'].every((f) => one.opened.filter((x) => x === f).length === 1), one);
  ok('…one outside the tree is not', !one.opened.some((f) => /outside/.test(f)), one.opened);
  const lists = run('import { readdirSync } from \'node:fs\'; console.log(readdirSync(\'tools\').length, readdirSync(\'tools/deep\', { recursive: true }).length);');
  ok('a folder listed is written with its slash, to the bottom or not', lists.said === '7 2' && lists.opened.includes('tools/') && lists.opened.includes('tools/deep/'), lists);
  const WAYS = [["fs.readFileSync(A)", ''], ["fs.closeSync(fs.openSync(A))", ''], ["await new Promise((d) => fs.readFile(A, d))", ''], ["await new Promise((d) => fs.open(A, (e, f) => fs.close(f, d)))", ''], ["fs.copyFileSync(A, Z)", ''], ["await new Promise((d) => fs.copyFile(A, Z, d))", ''], ["await fs.promises.readFile(A)", ''], ["await (await fs.promises.open(A)).close()", ''], ["await fs.promises.copyFile(A, Z)", ''],
    ["fs.readdirSync(D)", '/'], ["await new Promise((d) => fs.readdir(D, d))", '/'], ["fs.opendirSync(D).closeSync()", '/'], ["await new Promise((d) => fs.opendir(D, (e, x) => x.close(d)))", '/'], ["fs.cpSync(D, Z + 'd', { recursive: true })", '/'], ["await new Promise((d) => fs.cp(D, Z + 'e', { recursive: true }, d))", '/'], ["await fs.promises.readdir(D)", '/'], ["await (await fs.promises.opendir(D)).close()", '/'], ["await fs.promises.cp(D, Z + 'f', { recursive: true })", '/']];
  const missed = WAYS.filter(([way, end]) => { const r = run(`import fs from 'node:fs'; const A = 'tools/a.json', D = 'tools/deep', Z = ${JSON.stringify(path.join(R, 'z'))}; ${way};`); return r.err || !r.opened.includes(end ? 'tools/deep/' : 'tools/a.json'); }).map(([way]) => way);
  ok('no way of opening a file or listing a folder goes unwritten', missed.length === 0, missed);
  const child = run('import { execFileSync } from \'node:child_process\'; execFileSync(process.execPath, [\'-e\', "require(\'fs\').readFileSync(\'tools/data.json\')"]);');
  ok('a node process it starts writes its own', child.opened.includes('tools/data.json') && child.opened.filter((x) => x === 'started').length === 2, child);
  const thrown = run('import fs from \'node:fs\'; try { fs.readFileSync(\'tools/none.json\'); } catch (e) { console.log(e.code); }');
  ok('a file that is not there still throws as it did', thrown.said === 'ENOENT', thrown);
  const gone = run('import fs from \'node:fs\'; fs.rmSync(process.env.TOOLKIT_OPENED); console.log(JSON.parse(fs.readFileSync(\'tools/a.json\')).at);', undefined);
  ok('a process that outlives its reading, the log gone, goes on and makes none', gone.said === 'tools/a.json' && !gone.err && gone.opened === null, gone);
  const full = run('import fs from \'node:fs\'; for (let i = 3; i < 64; i++) try { if (fs.fstatSync(i).isFile()) fs.closeSync(i); } catch (e) { if (e.code !== \'EBADF\') throw e; } console.log(JSON.parse(fs.readFileSync(\'tools/a.json\')).at);');
  ok('a line that cannot be written stops nothing, and leaves no record to be taken as whole', full.said === 'tools/a.json' && !full.err && full.opened === null, full);
  const off = run('console.log(1)', { TOOLKIT_OPENED: '', TOOLKIT_OPENED_UNDER: '' });
  ok('with no file named to write to it does nothing', off.said === '1' && off.opened.length === 0 && !off.err, off);
} finally { fs.rmSync(R, { recursive: true, force: true }); }
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
