#!/usr/bin/env node
/*
 * Every file that turns a design, a contract or code into another form is declared (toolkit-standard §D 15).
 *
 *   node tools/toolkit-check/translators.mjs             what is declared and what each owes; exit 1 on a wrong registry
 *   node tools/toolkit-check/translators.mjs --strict    exit 1 while anything is owed
 *   … --root <dir>                                       another tree (the tests' fixtures)
 *
 * Candidates are the tracked scripts named to-*, from-* or derive*, and the scripts a SKILL.md names. Each is an
 * entry of translators.json or in its `not` list with a reason. A translator neither rule finds is declared by hand.
 */
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve, posix } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGISTRY = 'tools/toolkit-check/translators.json';
const SOURCES = ['design', 'library', 'contract', 'code'];
const skipped = (f) => /(^|\/)(fixtures|tests|node_modules)\//.test(f) || /^test-/.test(posix.basename(f));

/* The tracked files that look like translators. */
export function candidates(root, files) {
  const tracked = new Set(files), found = new Set();
  for (const f of files) if (/^(to-|from-|derive)[^/]*\.(mjs|cjs|js|py)$/.test(posix.basename(f))) found.add(f);
  for (const skill of files.filter((f) => /^skills\/[^/]+\/SKILL\.md$/.test(f))) {
    const dir = posix.dirname(skill);
    for (const [name] of readFileSync(join(root, skill), 'utf8').matchAll(/[\w@./-]+\.(?:mjs|cjs|js|py)\b/g)) {
      const hits = [posix.join(dir, name), posix.normalize(name)].filter((x) => tracked.has(x)).slice(0, 1);
      // a bare name is every file of the skill that has it
      if (!hits.length && !name.includes('/')) hits.push(...files.filter((f) => f.startsWith(dir + '/') && posix.basename(f) === name));
      for (const h of hits) found.add(h);
    }
  }
  return [...found].filter((f) => !skipped(f)).sort();
}

/* → { wrong: [text], owed: [{ path, owed }], translators, found } */
export function check(root) {
  const files = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);
  const tracked = new Set(files);
  const { translators, not } = JSON.parse(readFileSync(join(root, REGISTRY), 'utf8'));
  const wrong = [], owed = [], seen = new Set();
  const declare = (path) => {
    if (seen.has(path)) wrong.push(`${path}: declared twice`);
    seen.add(path);
    if (!tracked.has(path)) wrong.push(`${path}: declared, but the file is gone`);
  };
  for (const e of translators) {
    declare(e.path);
    if (!e.turns || !e.sources?.length || e.sources.some((s) => !SOURCES.includes(s))) wrong.push(`${e.path}: needs \`turns\`, and \`sources\` from ${SOURCES.join(', ')}`);
    if (!e.count && !e.owed) wrong.push(`${e.path}: neither a count nor what it owes`);
    const tests = e.gapTests || {};
    for (const s of e.sources || []) if (!tests[s] && !e.owed) wrong.push(`${e.path}: no gap test for its ${s} source, and nothing owed`);
    for (const [source, test] of Object.entries(tests)) {
      const cut = test.indexOf('#'), file = test.slice(0, cut), name = test.slice(cut + 1);
      if (!e.sources?.includes(source)) wrong.push(`${e.path}: a gap test for ${source}, which is not one of its sources`);
      if (cut < 1 || !name) wrong.push(`${e.path}: the gap test "${test}" is not <test file>#<case name>`);
      else if (!tracked.has(file)) wrong.push(`${e.path}: its gap test's file is gone: ${file}`);
      // a quote inside the case's own string is escaped there
      else if (!readFileSync(join(root, file), 'utf8').replace(/\\(['"`])/g, '$1').includes(name)) wrong.push(`${e.path}: ${file} has no case "${name}"`);
    }
    if (e.owed) owed.push({ path: e.path, owed: e.owed });
  }
  for (const group of not) {
    if (!group.reason) wrong.push(`${(group.paths || []).join(', ')}: in \`not\` with no reason`);
    for (const path of group.paths) declare(path);
  }
  const found = candidates(root, files);
  for (const f of found) if (!seen.has(f)) wrong.push(`${f}: looks like a translator; declare it in ${REGISTRY}, or put it in \`not\` with why`);
  return { wrong, owed, translators, found };
}

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const at = process.argv.indexOf('--root');
  const { wrong, owed, translators } = check(at < 0 ? resolve(fileURLToPath(import.meta.url), '../../..') : resolve(process.argv[at + 1]));
  for (const o of owed) console.log(`owed  ${o.path}: ${o.owed}`);
  for (const w of wrong) console.error(`wrong  ${w}`);
  const bad = new Set(wrong.map((w) => w.split(': ')[0]));
  console.log(`${translators.filter((t) => !bad.has(t.path)).length}/${new Set([...translators.map((t) => t.path), ...bad]).size} declared, ${owed.length} owed`);
  process.exitCode = wrong.length || (process.argv.includes('--strict') && owed.length) ? 1 : 0;
}
