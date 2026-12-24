#!/usr/bin/env node
// tools/project-check/validate.mjs over a throwaway repo: what it says of a stored component the target cannot draw,
// what it refuses to call a pass, and that it needs no node on the PATH and leaves nothing in the temp folder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VALIDATE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'validate.mjs');
let n = 0;
const ok = (name, cond, out = '') => { n++; assert.ok(cond, `${name}\n${out}`); console.log('ok', name); };
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'validate-')));
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
const repo = path.join(root, 'demo'), temp = path.join(root, 'temp'), doc = path.join(repo, 'context.md');
fs.mkdirSync(repo); fs.mkdirSync(temp);
fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ project: 'demo', paths: { components: 'components' } }));
const context = (target) => fs.writeFileSync(doc, '# Demo\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'abc', roles: ['components', 'tokens'] } } })
  + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { abc: { name: 'Demo', ...(target && { codeTarget: target }) } } }) + '\n```\n');
const run = (...a) => { const r = spawnSync(process.execPath, [VALIDATE, '--repo', repo, ...a], { encoding: 'utf8', env: { ...process.env, PATH: '', TMPDIR: temp } }); return { ...r, out: r.stdout + r.stderr }; };

context('web');
let r = run('--context', doc);
ok('a repo with no stored specs exits 2 and says it is no pass', r.status === 2 && /no stored component specs/.test(r.stderr), r.out);

const store = (name, variant) => { const dir = path.join(repo, 'components', name.toLowerCase()); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify({ name, props: {}, variants: [variant] })); };
const box = (blendMode) => ({ type: 'COMPONENT', name: 'Default', w: 40, h: 20, sizing: 'FIXED/FIXED', children: [{ type: 'RECTANGLE', name: 'Glow', w: 40, h: 20, ...(blendMode && { blendMode }) }] });
store('Badge', box('LINEAR_BURN'));
store('Chip', box(null));
r = run('--context', doc);
ok('a layer the web cannot draw is a decision named by component and layer, and never a failure', r.status === 0 && /1 decision for the designer/.test(r.stdout) && /Badge › Glow — .*LINEAR_BURN/.test(r.stdout) && /2 component\(s\)/.test(r.stdout), r.out);
ok('…with no node on the PATH, the engine running under the one that runs it', !/ENOENT|engine failed/.test(r.out), r.out);
r = run('--context', doc, 'chip');
ok('one component asked for is the one read', r.status === 0 && /nothing the target cannot draw as designed, 1 component\(s\)/.test(r.stdout), r.out);
r = run('--context', doc, 'gone');
ok('a component nobody stored exits 2, named', r.status === 2 && /no spec read .* for "gone"/.test(r.stderr), r.out);
context(null);
r = run('--context', doc);
ok('with no code target recorded nothing is validated, and it says so', r.status === 0 && /no codeTarget recorded .* nothing validated/.test(r.stdout), r.out);
ok('no run leaves a file in the temp folder', fs.readdirSync(temp).join() === '', fs.readdirSync(temp).join());
console.log(`${n} passed`);
