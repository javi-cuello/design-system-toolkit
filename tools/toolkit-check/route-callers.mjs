#!/usr/bin/env node
/*
 * tools/toolkit-check/route-callers.mjs — the places that choose a route to Figma themselves instead of asking the one
 * owner, tools/shared/figma-route.mjs (report 4067e459, its R3 measure): code that reads TOOLKIT_DRAW_ROUTE from the
 * environment outside the module. Calling drawRoute, chooseRoute or figmaRoute is asking the owner, never a hit; a
 * route set for a run's children (`env.TOOLKIT_DRAW_ROUTE = 'cloud'`, after the owner chose it) is said, not read.
 *   node tools/toolkit-check/route-callers.mjs [--repo <dir>]   lists each file:line; exit 1 while any is left
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const OWNER = 'tools/shared/figma-route.mjs';
// (a read: the setting compared or tested, never one assigned for the children of a run the owner already routed)
const READ = /\bTOOLKIT_DRAW_ROUTE\b(?!\s*=[^=])/;
export function routeCallers(repo) {
  const files = execFileSync('git', ['-C', repo, 'ls-files', '-z', '*.mjs', '*.cjs', '*.js'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const hits = [];
  for (const f of files) {
    if (f === OWNER || /(^|\/)test-[^/]+$/.test(f)) continue;
    let text = ''; try { text = fs.readFileSync(path.join(repo, f), 'utf8'); } catch { continue; /* listed, gone from the disk */ }
    text.split('\n').forEach((l, i) => {
      const code = l.replace(/\/\/.*$|\/\*.*?\*\/|'[^']*'|"[^"]*"|`[^`]*`/g, '');
      if (/process\.env\b|\benv\b/.test(code) && READ.test(code)) hits.push({ file: f, line: i + 1, text: l.trim() });
    });
  }
  return hits;
}

const run = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; /* imported */ } })();
if (run) {
  const i = process.argv.indexOf('--repo');
  const repo = i > 0 ? process.argv[i + 1] : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const hits = routeCallers(repo);
  for (const h of hits) console.log(`${h.file}:${h.line}: ${h.text.slice(0, 140)}`);
  console.log(hits.length ? `${hits.length} place(s) read the route setting themselves: ask ${OWNER} instead` : 'every route to Figma is asked of its one owner');
  process.exitCode = hits.length ? 1 : 0;
}
