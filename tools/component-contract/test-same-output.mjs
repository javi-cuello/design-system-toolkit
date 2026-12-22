#!/usr/bin/env node
/*
 * node tools/component-contract/test-same-output.mjs — the same design gives the same code, and the same code the same
 * design, on any machine and any day (toolkit-standard §D 23). Each converter of the round trip that works on files alone
 * runs twice over the repo's own fixtures, in two worlds that differ in everything that must not matter (the clock, the
 * time zone, the locale, the order a folder is listed in, the working directory: fixtures/same-output-world.mjs), and
 * every file it writes is compared byte for byte. Nothing is left out of the compare. A random number or a network call,
 * caught by the converter or not, is red. Offline, no browser, no project.
 *
 * What it proves is bounded by its fixtures: an order only a larger library shows is not seen. What needs a browser or
 * Figma is named at the end of every run (UNCOVERED), never passed over.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TOOLS = path.dirname(HERE);
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'same-output-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
fs.mkdirSync(path.join(TMP, 'none')); // projects-path: a root with no project, so none is read

let n = 0, turn = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}\n${why}`); console.log(`ok  ${name}`); };

const WORLDS = { a: { TZ: 'UTC', LC_ALL: 'en_US.UTF-8' }, b: { TZ: 'Pacific/Kiritimati', LC_ALL: 'tr_TR.UTF-8' } };
const filesUnder = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(dir, path.join(f.parentPath, f.name))).sort();

/* One converter in one world: { files: { path: bytes }, failed, asked }. `tool` is the component-contract folder run. */
async function run(world, converter, tool) {
  const base = path.join(TMP, `${++turn}`, world === 'b' ? 'elsewhere' : ''), out = path.join(base, 'out'), cwd = path.join(base, 'cwd'), asked = path.join(base, 'asked');
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(cwd); fs.writeFileSync(asked, '');
  const env = { ...process.env, ...WORLDS[world], TOOLKIT_PROJECTS_ROOT: path.join(TMP, 'none'), SAME_OUTPUT_WORLD: world, SAME_OUTPUT_ASKED: asked,
    NODE_OPTIONS: `--import ${pathToFileURL(path.join(HERE, 'fixtures/same-output-world.mjs')).href}` };
  let said = '';
  const failed = await new Promise((done) => {
    const p = spawn(process.execPath, [path.join(tool, 'fixtures/same-output-run.mjs'), out, converter], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { said += d; });
    p.on('close', (code) => done(code ? said.slice(-1500) : ''));
  });
  return { failed, asked: fs.readFileSync(asked, 'utf8').trim(), files: Object.fromEntries(filesUnder(out).map((f) => [f, fs.readFileSync(path.join(out, f))])) };
}

/* What differs between the two worlds, or what the converter asked outside: '' where nothing. */
async function differs(converter, tool = HERE) {
  const [a, b] = await Promise.all(['a', 'b'].map((w) => run(w, converter, tool)));
  const asked = [...new Set(`${a.asked}\n${b.asked}`.split('\n').filter(Boolean))];
  if (asked.length) return `asked for ${asked.join(', ')}`;
  if (a.failed || b.failed) return `did not run: ${a.failed || b.failed}`;
  const names = [...new Set([...Object.keys(a.files), ...Object.keys(b.files)])];
  if (!names.length) return 'wrote nothing';
  return names.filter((f) => !a.files[f] || !b.files[f] || !a.files[f].equals(b.files[f])).map((f) => {
    if (!a.files[f] || !b.files[f]) return `${f}: written in one world alone`;
    const [x, y] = [a.files[f], b.files[f]], at = x.findIndex((v, i) => v !== y[i]);
    return `${f}, byte ${at < 0 ? x.length : at}: ${JSON.stringify(x.subarray(Math.max(0, at - 60), at + 60).toString())} against ${JSON.stringify(y.subarray(Math.max(0, at - 60), at + 60).toString())}`;
  }).join('\n');
}

/* ---- the converters: translators.json names each one's case here (`sameOutput`), and translators.mjs refuses one with none ---- */
for (const [converter, name] of [
  ['derive.cjs', 'derive.cjs: the same specs give the same contracts'],
  ['to-code.mjs', 'to-code.mjs: the same contracts give the same stylesheets'],
  ['css.mjs', 'css.mjs: the same part gives the same declarations'],
  ['to-markup.mjs', 'to-markup.mjs: the same contracts give the same React and Kirby markup'],
  ['to-figma.mjs', 'to-figma.mjs: the same contract gives the same plugin code'],
  ['from-code.mjs', 'from-code.mjs: the same reading gives the same contract for Figma'],
  ['contract-rows.mjs', 'contract-rows.mjs: the same walk gives the same rows'],
  ['rest-walk.mjs', 'rest-walk.mjs: the same REST answer gives the same walk'],
]) { const got = await differs(converter); ok(name, !got, got); }

/* ---- the check can fail: one use of each kind, planted where to-code.mjs writes a sheet, in a copy of this folder ---- */
const copy = path.join(TMP, 'copy', 'tools', 'component-contract');
fs.mkdirSync(path.dirname(copy), { recursive: true });
fs.cpSync(HERE, copy, { recursive: true });
for (const d of fs.readdirSync(TOOLS)) if (d !== 'component-contract') fs.symlinkSync(path.join(TOOLS, d), path.join(TMP, 'copy', 'tools', d));
for (const d of ['standards', 'plugins']) fs.symlinkSync(path.join(TOOLS, '..', d), path.join(TMP, 'copy', d));
const writer = path.join(copy, 'to-code.mjs'), source = fs.readFileSync(writer, 'utf8'), WRITE = 'fs.writeFileSync(path.join(out, f), body);';
assert.equal(source.split(WRITE).length, 2, 'to-code.mjs writes its sheets in one place: the plants go there');
const planted = async (code) => { fs.writeFileSync(writer, source.replace(WRITE, () => `fs.writeFileSync(path.join(out, f), body + (${code}));`)); return differs('to-code.mjs', copy); };
const plainCopy = await planted("''");
ok('the copy with nothing planted is the same in both worlds', !plainCopy, plainCopy);
for (const [name, code, red] of [
  ['a date in the output is seen', 'new Date().toISOString().slice(0, 10)', /\.css, byte/],
  ['…and one read by Date.now', 'Math.floor(Date.now() / 864e5)', /\.css, byte/],
  ['an hour told in the machine\'s time zone is seen', 'new Date(0).getHours()', /\.css, byte/],
  ['a number written in the machine\'s locale is seen', '(1234.5).toLocaleString()', /\.css, byte/],
  ['a compare that names no locale is seen, whatever its words', "['a', 'b'].sort((x, y) => x.localeCompare(y)).join()", /\.css, byte/],
  ['…and a collator that names none', "['a', 'b'].sort(new Intl.Collator().compare).join()", /\.css, byte/],
  ['a folder listed and not sorted is seen', 'fs.readdirSync(dir).join()', /\.css, byte/],
  ['the working directory in the output is seen', 'process.cwd()', /\.css, byte/],
  ['a random number is refused', 'Math.random()', /^asked for Math\.random$/],
  ['a network call is refused, though the converter catches it', "(() => { try { fetch('http://localhost'); return 'sent'; } catch { return ''; } })()", /^asked for the network \(fetch\)$/],
]) { const got = await planted(code); ok(name, red.test(got), got || 'no difference'); }

/* What no run here holds, and why. */
const UNCOVERED = {
  'from-code.mjs': 'the reading of a rendered page, which needs a browser: only what it does with a reading runs here',
  'to-figma.mjs': 'the drawing and its read-back, which happen inside Figma: only the code sent there is compared',
};
for (const [c, why] of Object.entries(UNCOVERED)) console.log(`not covered  ${c}: ${why}`);
console.log(`${n} passed`);
