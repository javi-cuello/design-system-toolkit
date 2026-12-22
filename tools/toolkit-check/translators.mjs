#!/usr/bin/env node
/*
 * Every file that turns a design, a contract or code into another form is declared (toolkit-standard §D 15).
 *
 *   node tools/toolkit-check/translators.mjs             what is declared and what each owes; exit 1 on a wrong registry
 *   node tools/toolkit-check/translators.mjs --strict    exit 1 while anything is owed
 *   … --count untruths                                   the translators owing a named untruth, of all (toolkit-standard §D 0)
 *   … --count gaps                                       what is owed of a count, its one shape and a gap test per source, of all three over every translator
 *   … --root <dir>                                       another tree (the tests' fixtures)
 *
 * Candidates are the tracked scripts named to-*, from-* or derive*, and the scripts a SKILL.md names. Each is an
 * entry of translators.json or in its `not` list with a reason. A translator neither rule finds is declared by hand,
 * and says so (`byHand`). `owed` is an object: `count`, a source with no gap test, or a named untruth (`invents`).
 */
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve, posix } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, sayCount } from '../shared/count.mjs';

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
      // a bare name is every file of the skill that has it, else every file of tools/ that has it
      const named = (under) => files.filter((f) => f.startsWith(under) && posix.basename(f) === name);
      if (!hits.length && !name.includes('/')) { const own = named(dir + '/'); hits.push(...(own.length ? own : named('tools/'))); }
      for (const h of hits) found.add(h);
    }
  }
  return [...found].filter((f) => !skipped(f)).sort();
}

/* Whether a test file holds the case's whole name as one quoted string (a quote inside it is escaped there). */
const hasCase = (text, name) => ["'", '"', '`'].some((q) => text.replace(/\\(['"`])/g, '$1').includes(q + name + q));

/* A skill that translates (one with a translator in its folder, or listed in `skills`) says in its SKILL.md where its
   gaps are, and has a case for a missing fact (skill-standard §A clause M). A fenced example or a comment says nothing. */
function skillsWrong(root, translators, listed) {
  const own = new Set(translators.map((e) => /^skills\/([^/]+)\//.exec(e.path)?.[1]).filter(Boolean)), wrong = [];
  const read = (f) => { try { return readFileSync(join(root, f), 'utf8').replace(/^(```|~~~)[^]*?^\1/gm, '').replace(/<!--[^]*?-->/g, ''); } catch { return null; } };
  for (const e of listed) if (own.has(e.skill)) wrong.push(`skills/${e.skill}: listed in \`skills\`, but it has a translator of its own`);
  for (const { skill, turns, says = 'unstated' } of [...[...own].map((skill) => ({ skill, turns: true })), ...listed]) {
    const text = read(`skills/${skill}/SKILL.md`);
    if (text === null) { wrong.push(`skills/${skill}: a translating skill with no SKILL.md`); continue; }
    if (!turns) wrong.push(`skills/${skill}: needs \`turns\``);
    if (!text.includes(says)) wrong.push(`skills/${skill}: its SKILL.md never says where a missing fact is named ("${says}")`);
    if (!/^## \S+ · \[M\] A missing fact is a gap/m.test(read(`skills/${skill}/tests/cases.md`) || '')) wrong.push(`skills/${skill}: no case "[M] A missing fact is a gap"`);
  }
  return wrong;
}

/* → { wrong: [text], owed: [{ path, owed: { key: text } }], translators, found } */
export function check(root) {
  const files = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);
  const tracked = new Set(files);
  const { translators, not = [], skills = [] } = JSON.parse(readFileSync(join(root, REGISTRY), 'utf8'));
  const wrong = [], owed = [], seen = new Set(), found = candidates(root, files);
  const declare = (path) => {
    if (seen.has(path)) wrong.push(`${path}: declared twice`);
    seen.add(path);
    if (!tracked.has(path)) wrong.push(`${path}: declared, but the file is gone`);
  };
  for (const e of translators) {
    declare(e.path);
    if (!e.turns || !e.sources?.length || e.sources.some((s) => !SOURCES.includes(s))) wrong.push(`${e.path}: needs \`turns\`, and \`sources\` from ${SOURCES.join(', ')}`);
    if (!!e.byHand === found.includes(e.path)) wrong.push(e.byHand ? `${e.path}: \`byHand\`, but discovery finds it` : `${e.path}: no discovery rule finds it; mark it \`byHand\``);
    const tests = e.gapTests || {};
    let debt = e.owed ?? {};
    if (typeof debt !== 'object' || Array.isArray(debt) || Object.values(debt).some((v) => typeof v !== 'string' || !v)) wrong.push(`${e.path}: \`owed\` is an object, what is owed → what is missing`), debt = {};
    if (!e.count && !debt.count) wrong.push(`${e.path}: neither a count nor \`owed.count\``);
    if (e.count && debt.count) wrong.push(`${e.path}: owes a count it has`);
    for (const s of e.sources || []) if (!tests[s] && !debt[s]) wrong.push(`${e.path}: no gap test for its ${s} source, and no \`owed.${s}\``);
    for (const s of SOURCES) if (debt[s] && (tests[s] || !e.sources?.includes(s))) wrong.push(`${e.path}: owes a gap test for ${s}, which it ${tests[s] ? 'has' : 'does not read'}`);
    for (const [source, test] of Object.entries(tests)) {
      const cut = test.indexOf('#'), file = test.slice(0, cut), name = test.slice(cut + 1);
      if (!e.sources?.includes(source)) wrong.push(`${e.path}: a gap test for ${source}, which is not one of its sources`);
      if (cut < 1 || !name) wrong.push(`${e.path}: the gap test "${test}" is not <test file>#<case name>`);
      else if (!tracked.has(file)) wrong.push(`${e.path}: its gap test's file is gone: ${file}`);
      else if (!/^test-[^/]*\.(mjs|js|cjs)$/.test(posix.basename(file))) wrong.push(`${e.path}: its gap test's file is no test file: ${file}`);
      else if (!hasCase(readFileSync(join(root, file), 'utf8'), name)) wrong.push(`${e.path}: ${file} has no case "${name}"`);
    }
    if (Object.keys(debt).length) owed.push({ path: e.path, owed: debt });
  }
  for (const group of not) {
    if (!group.reason) wrong.push(`${(group.paths || []).join(', ')}: in \`not\` with no reason`);
    for (const path of group.paths) declare(path);
  }
  wrong.push(...skillsWrong(root, translators, skills));
  for (const f of found) if (!seen.has(f)) wrong.push(`${f}: looks like a translator; declare it in ${REGISTRY}, or put it in \`not\` with why`);
  return { wrong, owed, translators, found };
}

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const at = process.argv.indexOf('--root');
  const { wrong, owed, translators } = check(at < 0 ? resolve(fileURLToPath(import.meta.url), '../../..') : resolve(process.argv[at + 1]));
  const counted = process.argv[process.argv.indexOf('--count') + 1], untruth = (k) => k !== 'count' && k !== 'shape' && !SOURCES.includes(k);
  if (counting()) {
    if (counted === 'untruths') sayCount(owed.filter((o) => Object.keys(o.owed).some(untruth)).length, translators.length);
    else if (counted === 'gaps') sayCount(owed.flatMap((o) => Object.keys(o.owed)).filter((k) => !untruth(k)).length, translators.reduce((a, t) => a + 2 + t.sources.length, 0));
    else { console.error('translators: --count takes untruths or gaps'); process.exit(2); }
    process.exit(0);
  }
  for (const o of owed) for (const [key, text] of Object.entries(o.owed)) console.log(`owed  ${o.path}: ${key}: ${text}`);
  for (const w of wrong) console.error(`wrong  ${w}`);
  const bad = new Set(wrong.map((w) => w.split(': ')[0]));
  console.log(`${translators.filter((t) => !bad.has(t.path)).length}/${new Set([...translators.map((t) => t.path), ...bad]).size} declared, ${owed.length} owed`);
  process.exitCode = wrong.length || (process.argv.includes('--strict') && owed.length) ? 1 : 0;
}
