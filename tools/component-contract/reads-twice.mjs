#!/usr/bin/env node
/*
 * How many of the toolkit's own made-up components have code not known to read back the same twice (toolkit-standard
 * §D 0, principle B): every one of tools/contract-editor/sample, read twice through Chrome by eval.mjs --self --twice.
 *
 *   node tools/component-contract/reads-twice.mjs --record [--root <dir>]            read them, and keep the answer
 *   node tools/component-contract/reads-twice.mjs --count [--items] [--root <dir>]   how many are not the same, or not read
 *
 * The count opens no browser: a double reading takes a measuring slot, which a check that runs in seconds cannot wait
 * for. It asks the answer kept beside the read cache under the hash of all it was made from (the reader's code, the
 * sample, Chrome), so a change to any of them, or another machine, is not read until --record runs there: the count
 * then fails, "not recorded here", which principles.mjs says as "not measured": never the last answer, never every one
 * bad, which would hide a new fault behind a base as bad. No file's place is in that hash, so the base's clone, counted by
 * this tree's counter, finds the answer the base's own --record kept.
 * Not opened: a real project's components (eval.mjs --self --twice, which a stage's exit asks for: status.mjs), and a
 * library read in Figma.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { chromeVersion } from '../shared/cdp.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { lockDir } from '../shared/lock.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { face } from './fixtures/face.mjs';

const SELF = fileURLToPath(import.meta.url), OWN = path.join(path.dirname(SELF), '../..'), SAMPLE = 'tools/contract-editor/sample', READER = 'tools/component-contract/eval.mjs';
const filesUnder = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort(byCodePoint);
const componentsOf = (root) => fs.readdirSync(path.join(root, SAMPLE, 'components'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(byCodePoint);

/* Where the answer for this tree, as it is now, is kept: each file by its path in the tree it stands in, the reader and
   the sample in `root`, this script and what it imports in the toolkit that runs it. */
export function keptAt(root, chrome = chromeVersion() || chromeVersion(undefined, 60_000)) { // (asked once more, as cdp.mjs installedChrome: a loaded machine is not another Chrome)
  const h = createHash('sha1').update(JSON.stringify([chrome, process.version]));
  const add = (tree, files) => { for (const f of files) h.update(`\0${path.relative(tree, f)}\0`).update(fs.readFileSync(f)); };
  add(root, [...importClosure([path.join(root, READER)]), ...filesUnder(path.join(root, SAMPLE))]);
  add(OWN, importClosure([SELF]));
  return path.join(lockDir(), 'reads-twice', `${h.digest('hex')}.json`);
}

/* The sample as a project of its own, in the system's temp folder: its files copied, its font one that is served. */
function projectOf(root, home) {
  const repo = path.join(home, 'sample'), own = path.join(repo, 'figma-design-system'), snapshot = path.join(own, 'snapshot');
  const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)); };
  fs.cpSync(path.join(root, SAMPLE), snapshot, { recursive: true });
  const { textStyles } = JSON.parse(fs.readFileSync(path.join(snapshot, 'tokens.json'), 'utf8'));
  const families = [...new Set(textStyles.map((s) => s.family))];
  put(path.join(repo, 'styles', 'fonts.css'), families.map((f, i) => `@font-face { font-family: "${f}"; src: url(${i}.ttf); }\n`).join(''));
  families.forEach((f, i) => put(path.join(repo, 'styles', `${i}.ttf`), face(f)));
  put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n');
  put(path.join(repo, 'snapshot.config.json'), { toolkit: root, project: 'sample', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', stylesheets: ['styles/fonts.css'], graphics: false } });
  const json = (name, x) => `\`\`\`json ${name}\n${JSON.stringify(x)}\n\`\`\`\n`;
  put(path.join(own, 'design-system-context.md'), `# sample\n\n${json('audit-settings', { language: 'en-US', libraries: { K: { name: 'Sample', code: { parity: { tiers: ['Light'] } } } } })}\n${json('snapshot-routing', { repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}`);
}
const twiceBy = (root) => (home) => spawnSync(process.execPath, [path.join(root, READER), '--project', 'sample', '--self', '--twice'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home }, maxBuffer: 1 << 28 });

/* What eval.mjs's double reading said, by component: '' where both were the same, else its words. Null where it did not
   finish, or its number is not that of the components it names. */
export function saidBy(out, components) {
  const total = /read twice: (\d+) of (\d+) the same both times/.exec(out), wrong = Object.fromEntries([...out.matchAll(/^ {2}(\S+): (not read|read differently the second time)$/gm)].map((m) => [m[1], m[2]]));
  if (!total || +total[2] !== components.length || +total[1] !== components.length - Object.keys(wrong).length || Object.keys(wrong).some((c) => !components.includes(c))) return null;
  return Object.fromEntries(components.map((c) => [c, wrong[c] || '']));
}
export function record(root, { read = twiceBy(root), at = new Date().toISOString(), chrome } = {}) {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'reads-twice-'))), file = keptAt(root, chrome);
  try {
    projectOf(root, home);
    const r = read(home), said = saidBy(r.stdout || '', componentsOf(root));
    if (!said) throw new Error(`the double reading did not finish, nothing kept: ${(r.stderr || r.stdout || `exit ${r.status}`).trim().slice(-600)}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.${process.pid}`, JSON.stringify({ at, said })); fs.renameSync(`${file}.${process.pid}`, file);
    return said;
  } finally { fs.rmSync(home, { recursive: true, force: true }); }
}
const UNKNOWN = 'not recorded here: no double reading of this reader, sample and Chrome is kept on this machine: node tools/component-contract/reads-twice.mjs --record [--root <that tree>]';
export function itemsOf(root, chrome) {
  const file = keptAt(root, chrome), kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null, all = componentsOf(root);
  if (!all.length) throw new Error(`${SAMPLE} holds no component: nothing was counted`);
  if (!all.every((c) => c in (kept?.said || {}))) throw new Error(UNKNOWN);
  return all.map((c) => { const why = kept.said[c]; return { file: `${SAMPLE}/components/${c}/contract.json`, bad: why ? 1 : 0, ...(why && { why }) }; });
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === SELF) {
  const root = countRoot(OWN);
  if (process.argv.includes('--record')) record(root);
  else if (!counting()) { console.error('usage: reads-twice.mjs --record | --count [--items] [--root <dir>]'); process.exit(2); }
  let items; try { items = itemsOf(root); } catch (e) { console.error(e.message); process.exit(1); }
  if (!process.argv.includes('--items')) for (const i of items) if (i.bad) console.log(`${i.file}: ${i.why}`);
  sayCount(items);
}
