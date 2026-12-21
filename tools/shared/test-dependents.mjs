#!/usr/bin/env node
// dependents.mjs: which files read a changed one, and how far, in a scratch repo, then the case it was built for here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dependents } from './dependents.mjs';

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-dependents-')));
try {
  const put = (f, s) => { fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  put('lib/a.cjs', '');
  put('lib/b.mjs', "import a from './a.cjs';\n");
  put('plug/sync.mjs', "require(path.join(ROOT, 'lib/a.cjs'));\n"); // inlined by a script, from the root
  put('plug/tests/test-plug.mjs', "spawnSync('node', [path.join(HERE, '..', 'sync.mjs')]);\n"); // one file of that name: found by it
  put('lib/test-b.mjs', "import './b.mjs';\n");
  put('one/util.mjs', ''); put('two/util.mjs', ''); put('two/c.mjs', "run(path.join(X, 'util.mjs'));\n"); // resolves in its own folder
  put('three/d.mjs', "run(path.join(X, 'util.mjs'));\n"); // two of that name, neither beside it: not guessed
  put('p/scan/audit.js', ''); put('q/scan2/audit.js', ''); put('q/e.mjs', "read(join(P, 'scan', 'audit.js'));\n"); // joined from parts
  put('r/figma.json', ''); put('s/f.mjs', "read(join(X, 'design/figma.json')); read(join(X, 'figma.json'));\n"); // a path of another tree: its last part alone names nothing
  put('bin/check', ''); put('r/g.mjs', "run('sh', join(ROOT, 'bin', 'check'));\n"); // no extension
  put('r/h.mjs', "import '../lib/gone.mjs';\n"); // names a file that was moved away
  put('lib/note.md', "'./a.cjs'\n");
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  git('init', '-q'); git('add', '.');
  const of = (...f) => Object.fromEntries([...dependents(dir, f)].sort());
  assert.deepEqual(of('lib/a.cjs'), { 'lib/b.mjs': 1, 'lib/test-b.mjs': 2, 'plug/sync.mjs': 1, 'plug/tests/test-plug.mjs': 2 });
  assert.deepEqual(of('one/util.mjs'), {});
  assert.deepEqual(of('two/util.mjs'), { 'two/c.mjs': 1 });
  assert.deepEqual(of('p/scan/audit.js'), { 'q/e.mjs': 1 });
  assert.deepEqual(of('q/scan2/audit.js'), {});
  assert.deepEqual(of('r/figma.json'), {});
  assert.deepEqual(of('bin/check'), { 'r/g.mjs': 1 });
  assert.deepEqual(of('lib/gone.mjs', 'lib/new.mjs'), { 'r/h.mjs': 1 });
  assert.equal(of('lib/b.mjs', 'lib/a.cjs')['lib/b.mjs'], undefined, 'a changed file is no dependent');
  assert.equal(dependents(path.join(dir, 'none'), ['lib/a.cjs']).size, 0, 'no repo: none');

  // (report 96bd66ee) the snapshot's projects.cjs, inlined into Audit lite's code by its sync.mjs
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const real = dependents(repo, ['tools/snapshot/projects.cjs']);
  assert.ok(real.get('plugins/audit-lite/tests/test-audit-lite.mjs') <= 2, 'the plugin suite that went red under the lock');
  console.log('dependents: ok');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
