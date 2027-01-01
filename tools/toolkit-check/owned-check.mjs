#!/usr/bin/env node
/*
 * A job the toolkit owns is called, never written again here.
 *
 *   node tools/toolkit-check/owned-check.mjs --repo <path>
 *   … --count --root <path>    the owned names and refused files written again in that toolkit tree, of all that tree's
 *                              own list has (toolkit-standard §D 0)
 *
 * Every repo's own check runs this, so the answer arrives before a push
 * rather than in an audit months later. It reads `owned.json` — the jobs, the
 * module that does each, the files a repo must not have and the names that
 * only exist because someone re-implemented one — and fails naming the job and
 * what to call instead.
 *
 * A definition is a finding; a use is not. A repo that takes a name from the
 * toolkit (`const { parseColour } = require(…toolkit…)`) is doing exactly what
 * this asks, and aliasing it locally is still a use.
 *
 * Written after an audit found about twenty pieces of one loop written twice
 * across two repos, each side carrying fixes the other lacked. The rule that
 * prevents it (code-standard 59) is a habit; this is the half that does not
 * depend on anybody remembering.
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// counts less (2026-12-25, C1): a generated block may hold another now, the mode slug's, which the older reader took for a block with the wrong end and read whole as typed by hand
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { walkRepo } from '../shared/walk.mjs';
import { blankGenerated } from '../../skills/figma-plugin-creator/scripts/conformance.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOLKIT = resolve(HERE, '..', '..');
const arg = (flag, fallback) => { const i = process.argv.indexOf(flag); return i === -1 ? fallback : process.argv[i + 1]; };
const COUNT = counting();
const repo = countRoot(arg('--repo', process.cwd()));
// another tree of the toolkit holds the owners at their own paths
const OWNERS = COUNT ? repo : TOOLKIT;
const LIST = 'tools/toolkit-check/owned.json';
const { owned } = JSON.parse(readFileSync(COUNT ? join(repo, LIST) : join(HERE, 'owned.json'), 'utf8'));

const files = walkRepo(repo, ['.js', '.mjs', '.cjs', '.ts'], { reject: (_, name) => /\.(test|stories)\./.test(name) });

// each file is read once, not once per job, and only one that defines an owned name is read further; one a build swapped
// out between the walk and this read is no definition (the docs site rebuilds beside this check)
// (the name is looked at, never taken: "a function" ending a comment took the next line's `const` as its name, and the
// name that const defines was missed)
const definedIn = (text) => [...text.matchAll(/(?:function|const|let|var)\s+(?=(\w+))/g)].map((m) => m[1]);
const NAMES = new Set(owned.flatMap((entry) => entry.names || []));
const definers = [];
for (const file of files) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; continue; }
  const defined = new Set(definedIn(text).filter((n) => NAMES.has(n)));
  if (!defined.size) continue;
  // The names this file takes from the toolkit: used, not re-implemented. A project names the toolkit in the path;
  // a file inside the toolkit takes an owner by a relative path, which counts once it resolves into the toolkit
  // (without it, every module that imported an owner and handed its code on was flagged as defining it)
  const toolkitPath = (spec) => /toolkit|skills\/|\/snapshot\//.test(spec) || (/^['"`]?\.\.?\//.test(spec) && resolve(dirname(file), spec.replace(/^['"`]|['"`]$/g, '')).startsWith(OWNERS + '/'));
  const imported = new Set();
  for (const m of text.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=\s*(?:await\s+)?(?:require|import)\s*\(([^)]*)\)/g)) {
    if (!toolkitPath(m[2].trim())) continue;
    for (const part of m[1].split(',')) imported.add(part.split(':')[0].trim());
  }
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]*)['"]/g)) {
    if (!toolkitPath(m[2].trim())) continue;
    for (const part of m[1].split(',')) imported.add(part.split(/\s+as\s+/)[0].trim());
  }
  // A whole module taken under one name (`const store = require(…toolkit…)`,
  // `import * as V from …`) is a use too, and what a wrapper calls through.
  for (const m of text.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+)?(?:require|import)\s*\(([^)]*)\)/g)) {
    if (toolkitPath(m[2].trim())) imported.add(m[1]);
  }
  for (const m of text.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s*['"]([^'"]*)['"]/g)) {
    if (toolkitPath(m[2].trim())) imported.add(m[1]);
  }
  // A sync-generated block (`/* <name> generated start … <name> generated end */`) is the owner's code copied in,
  // where a file can import nothing (a Figma plugin's main file), and its sync's --check fails on a copy that differs
  // from the owner (toolkit-standard §D 23): a use, not a second implementation. Only a block conformance.mjs's
  // GENERATORS names is blanked, so a hand-typed marker hides nothing and a definition outside a block still counts.
  const own = blankGenerated(text);
  definers.push({ file, defined, imported, own });
}

const findings = [];
for (const entry of owned) {
  for (const f of entry.files || []) {
    if (existsSync(join(repo, f)) && statSync(join(repo, f)).isFile()) {
      findings.push([entry.job, `${f} exists — that job is ${entry.module}`, f, f]);
    }
  }
  for (const { file, defined, imported, own } of definers) {
    // The owner is not a duplicate of itself. Without this the check could
    // never be pointed at the toolkit — where every owner lives — so the one
    // gate for "one job, one owner" ran everywhere except the repo that holds
    // the owners. Run there the first time, it printed 23 findings: 21 owners
    // flagging themselves and 2 real third copies nobody had seen.
    const rel = relative(repo, file);
    if ((entry.owners || []).some((o) => rel.startsWith(o))) continue;
    for (const name of entry.names || []) {
      if (!defined.has(name) || imported.has(name)) continue;
      const defines = new RegExp(`(?:^|\\n)[^\\n]*(?:export\\s+)?(?:async\\s+)?(?:function\\s+${name}\\b|(?:const|let|var)\\s+${name}\\s*=)[^\\n]*`, 'g');
      for (const m of own.matchAll(defines)) {
        // A wrapper over the toolkit's own is a use: a project may name its
        // tolerance or its paths around a shared part, and often should.
        const body = own.slice(m.index, own.indexOf('\n\n', m.index) + 1 || m.index + 400);
        if ([...imported].some((i) => new RegExp(`\\b${i}\\b`).test(body))) continue;
        findings.push([entry.job, `${relative(repo, file)} defines \`${name}\` — call ${entry.module}`, name, relative(repo, file)]);
      }
    }
  }
}

if (COUNT) {
  // a name lives where its owner defines it, so one cut from the list while its owner still has it is told from one that
  // went with it; one its owner no longer defines lives in the list alone, and may leave it
  const owns = (entry, rel) => (entry.owners || []).some((o) => rel.startsWith(o)), items = new Map();
  for (const entry of owned) {
    const home = (entry.owners || []).find((o) => existsSync(join(repo, o))) || entry.owners?.[0] || LIST;
    for (const name of entry.names || []) {
      const at = definers.find((d) => d.defined.has(name) && owns(entry, relative(repo, d.file)));
      items.set(name, at ? { file: relative(repo, at.file), id: name, text: name, bad: 0 } : { file: LIST, id: name, text: `"${name}"`, bad: 0 });
    }
    for (const f of entry.files || []) items.set(f, { file: home, id: f, bad: 0 });
  }
  // (an item lives where its owner has it; its faults are where it is written again, so each says so: `at`, count.mjs)
  for (const [, , what, where] of findings) { const i = items.get(what); i.bad++; i.at = [...(i.at || []), where]; }
  await sayCount([...items.values()]);
  process.exit(0);
}
if (!findings.length) {
  console.log(`shared: ${owned.length} job(s) the toolkit owns, none re-implemented here`);
  process.exit(0);
}
console.log(`shared: ${findings.length} finding(s) — a job the toolkit owns is written again in this repo`);
for (const [job, what] of findings) console.log(`  [${job}] ${what}`);
console.log('  A fix that is not about this project belongs in the toolkit, in the same change (code-standard 59).');
process.exit(1);
