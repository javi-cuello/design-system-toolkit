// tools/toolkit-check/route-callers.mjs: a read of the route setting outside its owner is a hit; asking the owner, an
// assignment for a run's children, a comment, a string and a test are not.
//   node tools/toolkit-check/test-route-callers.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { routeCallers } from './route-callers.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-callers-'));
try {
  const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  put('tools/a.mjs', "if (process.env.TOOLKIT_DRAW_ROUTE === 'cloud') go();\n");
  put('tools/b.mjs', "process.env.TOOLKIT_DRAW_ROUTE = 'cloud';\n// reads TOOLKIT_DRAW_ROUTE in prose\nconst s = 'process.env.TOOLKIT_DRAW_ROUTE';\nconst r = drawRoute();\n");
  put('tools/shared/figma-route.mjs', 'const r = env.TOOLKIT_DRAW_ROUTE || "bridge";\n');
  put('tools/test-c.mjs', "if (process.env.TOOLKIT_DRAW_ROUTE) x();\n");
  execFileSync('git', ['-C', dir, 'init', '-q']); execFileSync('git', ['-C', dir, 'add', '-A']);
  const hits = routeCallers(dir);
  assert.deepEqual(hits.map((h) => `${h.file}:${h.line}`), ['tools/a.mjs:1'], JSON.stringify(hits));
  console.log('pass — a read outside the owner is the one hit; an assignment, prose, a string, the owner and a test are not');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
