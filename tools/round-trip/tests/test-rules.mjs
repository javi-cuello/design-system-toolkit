#!/usr/bin/env node
/* Testing rules.mjs on hand-made fake tools (fixtures-rules.mjs): each run in a fresh git repository in the temp folder, removed
   after. The sound tool holds every rule; each plant, laid over it and committed, is refused with exit 1, naming only its
   rule. Exit 0 when every fake is judged as it should be. Written by the test's hand. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SOUND, PLANTS } from './fixtures-rules.mjs';
import { WORD } from './rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RULES = path.join(HERE, 'rules.mjs');
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); };

/* A fresh repository holding the sound tool in one commit, the plant (if any) in a second: { root, code, out }. */
function run(plant, o = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-rules-'));
  try {
    const tool = path.join(root, 'tools', 'round-trip');
    const m2 = () => { fs.mkdirSync(path.join(tool, 'tests'), { recursive: true }); fs.writeFileSync(path.join(tool, 'tests', 'm2-button.mjs'), '// the first test\n'); git(root, 'add', '.'); git(root, 'commit', '-qm', 'the first test'); };
    /* writes a map of path → text under the tool */
    const lay = (files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(tool, f)), { recursive: true }); fs.writeFileSync(path.join(tool, f), text); } };
    git(root, 'init', '-q');
    if (!o.toolFirst) m2();
    lay(SOUND);
    git(root, 'add', '.'); git(root, 'commit', '-qm', 'the sound tool');
    if (o.toolFirst) m2();
    if (plant) { lay(PLANTS[plant]); git(root, 'add', '.'); git(root, 'commit', '-qm', `plant ${plant}`); }
    /* a fake project's label, kept in a temp list passed the way the toolkit's check reads the real one (TOOLKIT_PROJECTS_ROOT), so no
       run hangs on this machine's list; o.labels: 'empty' leaves the list empty, 'gone' points at no folder */
    const labels = path.join(root, 'labels');
    if (o.labels !== 'gone') fs.mkdirSync(labels);
    if (!o.labels) { const h = path.join(labels, 'zebrafish', 'figma-design-system'); fs.mkdirSync(h, { recursive: true }); fs.writeFileSync(path.join(h, 'design-system-context.md'), '# fake\n'); }
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: labels };
    /* the stores of facts the table cites, outside the tool as in the toolkit; o.noStore leaves the browser's out */
    const store = path.join(root, 'tools', 'component-contract'); fs.mkdirSync(store, { recursive: true });
    fs.writeFileSync(path.join(store, 'figma-facts.json'), JSON.stringify({ facts: [{ id: 'sound-ring', fact: 'a fake fact' }] }));
    if (!o.noStore) fs.writeFileSync(path.join(store, 'browser-facts.json'), JSON.stringify({ facts: [] }));
    /* a tool file that cannot be read (a link to nothing) makes rules.mjs crash */
    if (o.broken) fs.symlinkSync(path.join(root, 'nowhere.mjs'), path.join(tool, 'write', 'broken.mjs'));
    /* o.pnpm: React installed by pnpm at the tool's root, node_modules/react a link into node_modules/.pnpm; o.hide: lodash
       imported from write/node_modules/x/ and from a folder linked in as write/more/, each code the scan must not pass over */
    if (o.pnpm) { const real = path.join(tool, 'node_modules', '.pnpm', 'react@19.0.0', 'node_modules', 'react'); fs.mkdirSync(real, { recursive: true }); fs.writeFileSync(path.join(real, 'index.js'), "require('lodash');\n"); fs.symlinkSync(real, path.join(tool, 'node_modules', 'react'), 'dir'); }
    if (o.hide === 'node_modules') lay({ 'write/node_modules/x/index.mjs': "import _ from 'lodash';\n" });
    /* o.hide 'root-import' and 'dot-import': a writer imports, by a relative path inside the tool, code the walk leaves unread */
    if (o.hide === 'root-import') lay({ 'node_modules/x.mjs': "import _ from 'lodash';\n", 'write/peek.mjs': "import x from '../node_modules/x.mjs';\n" });
    if (o.hide === 'dot-import') lay({ 'write/.x/a.mjs': "import _ from 'lodash';\n", 'write/peek.mjs': "import a from './.x/a.mjs';\n" });
    if (o.hide === 'link') { const away = path.join(root, 'away'); fs.mkdirSync(away); fs.writeFileSync(path.join(away, 'index.mjs'), "import _ from 'lodash';\n"); fs.symlinkSync(away, path.join(tool, 'write', 'more'), 'dir'); }
    /* o.noNames: rules.mjs copied beside no names.json, so its read of the case names fails */
    let rules = RULES;
    if (o.noNames) { const t = path.join(root, 'copy', 'tests'); fs.mkdirSync(t, { recursive: true }); for (const f of ['rules.mjs', 'outside.mjs']) fs.copyFileSync(path.join(HERE, f), path.join(t, f)); rules = path.join(t, 'rules.mjs'); const s = path.join(root, 'shared'); fs.mkdirSync(s); for (const f of ['module-names.mjs', 'strip.mjs']) fs.copyFileSync(path.join(HERE, '..', '..', 'shared', f), path.join(s, f)); }
    const r = spawnSync(process.execPath, [rules, '--root', root, ...(o.milestone ? ['--milestone', o.milestone] : [])], { encoding: 'utf8', env });
    return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

const plants = [
  { plant: 'rule-1', rule: 1, said: /the writer write\/css\.mjs imports the reader read\/css\.mjs/ },
  { plant: 'rule-3-browser', rule: 3, said: /the drawer draw\/figma\.mjs asks a browser: \.\.\/\.\.\/shared\/cdp\.mjs/ },
  { plant: 'rule-3-exception', rule: 3, said: /write\/css\.mjs:1: a contract value worked with a number, under no exception/ },
  { plant: 'rule-3-number', rule: 3, said: /write\/css\.mjs:2: exception 4 is not one translate-not-measure\.md §3 numbers/ },
  { plant: 'rule-9', rule: 9, said: /write\/css\.mjs:2: names a case \(GoButton\)/ },
  { plant: 'rule-10', rule: 10, said: /touches both the tool \(write\/css\.mjs\) and tests\/m1-fake\.mjs/ },
  { plant: 'order-10', cases: null, rule: 10, o: { toolFirst: true }, said: /write\/css\.mjs first committed in \w+, not after tests\/m2-button\.mjs/ },
  { plant: 'label-9', rule: 9, said: /write\/css\.mjs:2: names a project \(its label\)/ },
  { plant: 'rule-21', rule: 21, said: /shared\/words\.mjs imports lodash/ },
  { plant: 'rule-21-old', rule: 21, said: /shared\/words\.mjs imports \.\.\/\.\.\/component-contract\/words\.mjs, outside/ },
  { plant: 'rule-21-require', rule: 21, said: /shared\/words\.mjs imports lodash/ },
  { plant: 'rule-21-alias', rule: 21, said: /shared\/words\.mjs imports lodash/ },
  { plant: 'rule-21-alias-passed', rule: 21, said: /shared\/words\.mjs imports a module named at run time: createRequire\(import\.meta\.url\);/ },
  { plant: 'rule-3-string', rule: 3, said: /write\/css\.mjs:1: a contract value worked with a number, under no exception/ },
  { plant: 'rule-21-dynamic', rule: 21, said: /shared\/words\.mjs imports a module named at run time: import\(name\)/ },
  { plant: 'rule-21-package', rule: 21, said: /package\.json depends on lodash/ },
  { plant: 'rule-3-uncited', rule: '3f', said: /table\.json: the row ring declares exception 3, so rests on what Figma or the browser does, and cites no fact/ },
  { plant: 'rule-3-gone', rule: '3f', said: /table\.json: the row ring cites figma-fact[:]no-such-fact, which tools\/component-contract\/figma-facts\.json does not hold/ },
  { plant: 'rule-17', rule: 17, said: /compare\.mjs:2: takes or compares a picture \(screenshot\)/ },
  { plant: 'rule-17-judge', rule: 17, said: /tests\/judge\.mjs:2: takes or compares a picture \(captureScreenshot\)/ },
  { plant: 'rule-21-data-code', rule: 21, said: /shared\/words\.mjs imports @webref\/css, outside/ },
  { plant: 'rule-21-resolve-reassigned', rule: 21, said: /shared\/words\.cjs imports a module named at run time: require;/ },
  { plant: 'rule-21-resolve-destructured', rule: 21, said: /shared\/words\.cjs imports a module named at run time: require\];/ },
  { plant: 'rule-21-node-module-load', rule: 21, said: /shared\/words\.mjs imports a module named at run time: node:module beyond createRequire/ },
  { plant: 'rule-21-builtin-module', rule: 21, said: /shared\/words\.mjs imports a module named at run time: getBuiltinModule/ },
  { plant: 'rule-21-escaped-name', rule: 21, said: /shared\/words\.cjs imports a module named at run time: a name written with a \\u escape/ },
  { plant: 'rule-21-data-alias', rule: 21, said: /package\.json depends on @webref\/css at npm:lodash@4, not an exact registry version/ },
  { plant: 'rule-21-data-climb', rule: 21, said: /shared\/words\.mjs imports @webref\/css\/\.\.\/\.\.\/lodash\/package\.json, outside/ },
  { plant: 'rule-21-node-module-template', rule: 21, said: /shared\/words\.mjs imports a module named at run time: node:module beyond createRequire/ },
  { plant: 'rule-21-resolve-library', rule: 21, said: /shared\/words\.mjs imports lodash, outside/ },
  { plant: 'rule-17-bridge-picture', rule: 17, said: /tools\/figma-audit\/services\.mjs:2: takes or compares a picture \(exportAsync\)/ },
  { plant: 'rule-17-other-figma-audit', rule: 17, said: /tests\/judge\.mjs imports \.\.\/\.\.\/figma-audit\/audit\.mjs, not a module that reads values/ },
  { plant: 'rule-17-library', rule: 17, said: /tests\/judge\.mjs imports odiff-bin, not a module that reads values/ },
];

let bad = 0;
const sound = run(null);
if (sound.code === 0 && !/no tool files yet/.test(sound.out)) console.log('sound tool: holds');
else { bad++; console.log(`sound tool: exit ${sound.code}\n${sound.out}`); }
for (const p of plants) {
  const r = run(p.cases === null ? null : p.plant, p.o);
  const faults = r.out.split('\n').map((l) => l.trim()).filter((l) => /^(no reader reached|no browser asked|facts cited|no name in the tool|tests first|values decide|node and tools only) \(\d+\):/.test(l) && !/: holds/.test(l));
  const only = faults.length > 0 && faults.every((l) => l.startsWith(`${WORD[p.rule]}:`));
  if (r.code === 1 && only && faults.some((l) => p.said.test(l))) console.log(`${p.plant}: refused: ${faults[0]}`);
  else { bad++; console.log(`${p.plant}: NOT refused alone (exit ${r.code})\n${r.out}`); }
}
/* A judging test may reach Figma through the bridge's client, tools/figma-audit/services.mjs, when it takes no picture. */
{
  const r = run('rule-17-bridge', { milestone: '1' });
  if (r.code === 0 && /values decide \(17\): holds/.test(r.out)) console.log('rule-17-bridge: the bridge\'s client holds');
  else { bad++; console.log(`rule-17-bridge: exit ${r.code}\n${r.out}`); }
}
/* A project list that cannot be read, or reads empty, is not checked, exit 2, never a pass, and prints no label. */
for (const [how, said] of [['empty', /no name in the tool \(9\): not checked: the project list is empty/], ['gone', /no name in the tool \(9\): not checked: the projects root is not on this machine/]]) {
  const r = run(null, { labels: how });
  if (r.code === 2 && said.test(r.out) && !/zebrafish/.test(r.out)) console.log(`project list ${how}: not checked, exit 2`);
  else { bad++; console.log(`project list ${how}: exit ${r.code}\n${r.out}`); }
}
/* A store of facts that cannot be read is "could not run", exit 2, never a pass. */
{
  const r = run(null, { noStore: true });
  if (r.code === 2 && /facts cited \(3\): not checked: tools\/component-contract\/browser-facts\.json could not be read/.test(r.out)) console.log('a store of facts unread: could not run, exit 2');
  else { bad++; console.log(`a store of facts unread: exit ${r.code}\n${r.out}`); }
}
/* A check not yet due at the milestone asked is left out by name (enforced.md's From): at milestone 2, a planted breach of
   rule 17, due from 1, passes and says so; at milestone 1 it is refused. */
{
  const at2 = run('rule-17', { milestone: '2' }), at1 = run('rule-17', { milestone: '1' });
  if (at2.code === 0 && /values decide \(17\): not due before milestone 1/.test(at2.out) && at1.code === 1 && /values decide \(17\): compare\.mjs:2/.test(at1.out)) console.log('a check not yet due: left out at milestone 2, refused at 1');
  else { bad++; console.log(`a check not yet due: exit ${at2.code} at 2, ${at1.code} at 1\n${at2.out}\n${at1.out}`); }
}
/* A crash is "could not run", exit 2, never read as a breach. */
{
  const r = run(null, { broken: true });
  if (r.code === 2 && /^rules: could not run/m.test(r.out) && /crashed:/.test(r.out)) console.log('a crash: could not run, exit 2');
  else { bad++; console.log(`a crash: exit ${r.code}\n${r.out}`); }
}
/* An installed package is not the tool's code: pnpm's node_modules at the tool's root is not walked. A node_modules folder
   anywhere else, or a link to a folder, would hide code from the rules: each is named, exit 1. */
{
  const r = run(null, { pnpm: true });
  if (r.code === 0 && !/no tool files yet/.test(r.out)) console.log("pnpm's node_modules: not walked, the sound tool holds");
  else { bad++; console.log(`pnpm's node_modules: exit ${r.code}\n${r.out}`); }
}
for (const [hide, said] of [['node_modules', /write\/node_modules: a node_modules folder below the root, not walked/], ['link', /write\/more: a link to a folder, not walked/], ['root-import', /write\/peek\.mjs imports \.\.\/node_modules\/x\.mjs, a file inside the tool the rules do not read/], ['dot-import', /write\/peek\.mjs imports \.\/\.x\/a\.mjs, a file inside the tool the rules do not read/]]) {
  const r = run(null, { pnpm: true, hide });
  if (r.code === 1 && said.test(r.out)) console.log(`hidden by ${hide}: named: ${r.out.split('\n').find((l) => said.test(l)).trim()}`);
  else { bad++; console.log(`hidden by ${hide}: exit ${r.code}\n${r.out}`); }
}
/* names.json that cannot be read is "could not run", exit 2, never a crash read as a breach. */
{
  const r = run(null, { noNames: true });
  if (r.code === 2 && /^rules: could not run/m.test(r.out) && /no name in the tool \(9\): not checked: names\.json could not be read/.test(r.out)) console.log('names.json unread: could not run, exit 2');
  else { bad++; console.log(`names.json unread: exit ${r.code}\n${r.out}`); }
}
/* Today's tree: no tool yet, so every rule says so and exits 0. */
const today = spawnSync(process.execPath, [RULES], { encoding: 'utf8' });
const tool = fs.readdirSync(path.dirname(HERE)).some((f) => !['tests', 'exit.mjs'].includes(f) && !f.endsWith('.md'));
if (tool) console.log('today: the tool has files; "no tool files yet" not checked');
else if (today.status === 0 && (today.stdout.match(/^ +.+ \(\d+\): not checked: no tool files yet$/gm) || []).length === 7 && /^rules: not checked: no tool files yet$/m.test(today.stdout)) console.log('today: no tool files yet, for each of the seven checks');
else { bad++; console.log(`today: exit ${today.status}\n${today.stdout}`); }
console.log(bad ? `test-rules: ${bad} fake(s) misjudged` : `test-rules: the sound tool holds; ${plants.length} plants each refused, naming their rule`);
process.exitCode = bad ? 1 : 0;
