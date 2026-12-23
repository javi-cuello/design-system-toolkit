#!/usr/bin/env node
/*
 * Every file that turns a design, a contract or code into another form is declared (toolkit-standard §D 15).
 *
 *   node tools/toolkit-check/translators.mjs             what is declared and what each owes; exit 1 on a wrong registry
 *   node tools/toolkit-check/translators.mjs --strict    exit 1 while anything is owed
 *   … --count untruths                                   the named untruths owed, beside every translator and those paid (toolkit-standard §D 0)
 *   … --count gaps                                       the counts, one shapes and gap tests per source owed, of all three over every translator
 *   … --root <dir>                                       another tree (the tests' fixtures)
 *
 * Candidates are the tracked scripts named to-*, from-*, derive*, generate-* or *-to-*, and the scripts a SKILL.md names. Each is an
 * entry of translators.json or in its `not` list with a reason. A translator neither rule finds is declared by hand,
 * and says so (`byHand`). `owed` is an object: `count`, `shape`, a source with no gap test, or a named untruth
 * (`invents`). `paid` names, for a `shape` or an untruth no longer owed, the test that shows it gone.
 *
 * Each converter of the round trip (ROUND_TRIP) also names the case that proves the same input gives the same output
 * (`sameOutput`, toolkit-standard §D 23): never owed, so one with none fails.
 *
 * Debts only shrink: a key an entry does not owe on origin/main fails, and so does a new converter that owes anything
 * (one moved to another path is new there). With no registry on origin/main to read, the run says "not compared".
 */
import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve, posix } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const REGISTRY = 'tools/toolkit-check/translators.json';
const ROUND_TRIP = 'tools/component-contract/';
const SOURCES = ['design', 'library', 'contract', 'code'];
const skipped = (f) => /(^|\/)(fixtures|tests|node_modules)\//.test(f) || /^test-/.test(posix.basename(f));

/* The tracked files that look like translators. */
export function candidates(root, files) {
  const tracked = new Set(files), found = new Set();
  for (const f of files) if (/^(to-|from-|derive|generate-|[^/]+-to-)[^/]*\.(mjs|cjs|jsx?|tsx?|py)$/.test(posix.basename(f))) found.add(f);
  for (const skill of files.filter((f) => /^skills\/[^/]+\/SKILL\.md$/.test(f))) {
    const dir = posix.dirname(skill);
    for (const [name] of readFileSync(join(root, skill), 'utf8').matchAll(/[\w@./-]+\.(?:mjs|cjs|jsx?|tsx?|py)\b/g)) {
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

/* A named untruth is any debt that is not one of the measured ones. */
const untruth = (k) => k !== 'count' && k !== 'shape' && !SOURCES.includes(k);

/* The registry as origin/main has it, or null where git has none to show. */
function onMain(root) {
  let text;
  try { text = execFileSync('git', ['-C', root, 'show', `origin/main:${REGISTRY}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
  return JSON.parse(text);
}

/* The debts `now` has and `was` has not, each said. */
function debtsAdded(now, was) {
  const before = new Map(was.map((e) => [e.path, e.owed || {}]));
  return now.flatMap(({ path, owed }) => Object.keys(owed).filter((k) => !Object.hasOwn(before.get(path) || {}, k))
    .map((k) => (before.has(path) ? `${path}: owes \`${k}\`, which it does not on origin/main: pay it, a debt is never added` : `${path}: new, and owes \`${k}\`: a new converter owes nothing`)));
}

/* → { wrong: [text], owed: [{ path, owed: { key: text } }], translators, found, compared: whether origin/main's debts were read } */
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
  // a case an entry names, `<test file>#<case name>`, exists: a test file git tracks, holding the case by its whole name
  const named = (path, what, test) => {
    const cut = test.indexOf('#'), file = test.slice(0, cut), name = test.slice(cut + 1);
    if (cut < 1 || !name) wrong.push(`${path}: the ${what} "${test}" is not <test file>#<case name>`);
    else if (!tracked.has(file)) wrong.push(`${path}: its ${what}'s file is gone: ${file}`);
    else if (!/^test-[^/]*\.(mjs|js|cjs)$/.test(posix.basename(file))) wrong.push(`${path}: its ${what}'s file is no test file: ${file}`);
    else if (!hasCase(readFileSync(join(root, file), 'utf8'), name)) wrong.push(`${path}: ${file} has no case "${name}"`);
  };
  for (const e of translators) {
    declare(e.path);
    if (!e.turns || !e.sources?.length || e.sources.some((s) => !SOURCES.includes(s))) wrong.push(`${e.path}: needs \`turns\`, and \`sources\` from ${SOURCES.join(', ')}`);
    if (!!e.byHand === found.includes(e.path)) wrong.push(e.byHand ? `${e.path}: \`byHand\`, but discovery finds it` : `${e.path}: no discovery rule finds it; mark it \`byHand\``);
    const tests = e.gapTests || {}, paid = e.paid || {};
    let debt = e.owed ?? {};
    if (typeof debt !== 'object' || Array.isArray(debt) || Object.values(debt).some((v) => typeof v !== 'string' || !v)) wrong.push(`${e.path}: \`owed\` is an object, what is owed → what is missing`), debt = {};
    if (!e.count && !debt.count) wrong.push(`${e.path}: neither a count nor \`owed.count\``);
    if (e.count && debt.count) wrong.push(`${e.path}: owes a count it has`);
    if (e.count && !debt.shape && !paid.shape) wrong.push(`${e.path}: has a count and says nothing of its shape: owe it (\`owed.shape\`) or name the test that shows it (\`paid.shape\`)`);
    for (const k of Object.keys(paid)) if (debt[k] || (k !== 'shape' && !untruth(k))) wrong.push(`${e.path}: \`paid.${k}\` ${debt[k] ? 'is still owed' : 'is a count or a gap test, named in its own field'}`);
    for (const s of e.sources || []) if (!tests[s] && !debt[s]) wrong.push(`${e.path}: no gap test for its ${s} source, and no \`owed.${s}\``);
    for (const s of SOURCES) if (debt[s] && (tests[s] || !e.sources?.includes(s))) wrong.push(`${e.path}: owes a gap test for ${s}, which it ${tests[s] ? 'has' : 'does not read'}`);
    for (const source of Object.keys(tests)) if (!e.sources?.includes(source)) wrong.push(`${e.path}: a gap test for ${source}, which is not one of its sources`);
    for (const [kind, test] of [...Object.values(tests).map((t) => ['gap test', t]), ...Object.entries(paid).map(([k, t]) => [`\`paid.${k}\` test`, t])]) {
      named(e.path, kind, test);
    }
    if (e.sameOutput) named(e.path, 'same-output case', e.sameOutput);
    else if (e.path.startsWith(ROUND_TRIP)) wrong.push(`${e.path}: names no case that proves the same input gives the same output (\`sameOutput\`, tools/component-contract/test-same-output.mjs)`);
    if (Object.keys(debt).length) owed.push({ path: e.path, owed: debt });
  }
  for (const group of not) {
    if (!group.reason) wrong.push(`${(group.paths || []).join(', ')}: in \`not\` with no reason`);
    for (const path of group.paths) declare(path);
  }
  wrong.push(...skillsWrong(root, translators, skills));
  for (const f of found) if (!seen.has(f)) wrong.push(`${f}: looks like a translator; declare it in ${REGISTRY}, or put it in \`not\` with why`);
  const main = onMain(root);
  if (main) wrong.push(...debtsAdded(owed, main.translators));
  return { wrong, owed, translators, found, compared: !!main };
}

/* What `--count` reads: each translator, and each thing it owes or has paid. A debt taken off with no test named is an
   item gone while its file is there, which principles.mjs refuses. */
export function items(translators, which) {
  return translators.flatMap(({ path: file, sources, owed = {}, paid = {} }) => {
    const item = (what, bad) => ({ file, what, bad: bad ? 1 : 0 });
    if (which === 'untruths') return [{ file, bad: 0 }, ...[...new Set([...Object.keys(owed), ...Object.keys(paid)])].filter(untruth).map((k) => item(k, owed[k]))];
    return [item('count', owed.count), item('shape', !paid.shape), ...sources.map((s) => item(s, owed[s]))];
  });
}

const isMain = (() => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const root = countRoot(resolve(fileURLToPath(import.meta.url), '../../..'));
  if (counting()) {
    const which = process.argv[process.argv.indexOf('--count') + 1];
    if (!['untruths', 'gaps'].includes(which)) { console.error('translators: --count takes untruths or gaps'); process.exit(2); }
    await sayCount(items(JSON.parse(readFileSync(join(root, REGISTRY), 'utf8')).translators, which));
    process.exit(0);
  }
  const { wrong, owed, translators, compared } = check(root);
  for (const o of owed) for (const [key, text] of Object.entries(o.owed)) console.log(`owed  ${o.path}: ${key}: ${text}`);
  for (const w of wrong) console.error(`wrong  ${w}`);
  console.log(compared ? 'debts compared with origin/main' : 'debts not compared: no registry on origin/main to read');
  const bad = new Set(wrong.map((w) => w.split(': ')[0]));
  console.log(`${translators.filter((t) => !bad.has(t.path)).length}/${new Set([...translators.map((t) => t.path), ...bad]).size} declared, ${owed.length} owed`);
  process.exitCode = wrong.length || (process.argv.includes('--strict') && owed.length) ? 1 : 0;
}
