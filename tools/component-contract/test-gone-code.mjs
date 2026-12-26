#!/usr/bin/env node
/*
 * node tools/component-contract/test-gone-code.mjs [--count] — the code generated for a component that Figma renames or
 * deletes does not stay silently. A made-up library is delivered (store.cjs writeLibrary, the call deliver.cjs makes),
 * its stylesheets (to-code) and markup and stories (to-markup) generated into a scratch repo, and the library delivered
 * again with one component deleted and one renamed (the same key, a new name). The store keeps both old folders, as
 * code sits beside their specs (pruneSpecs); goneFolders names them, and the generators then remove what they
 * generated there and write the renamed one's under its new name, while a file written by hand is never touched and
 * is named by --check with its fix. --check is red before the generators run, red after on the hand-written files
 * alone, and green once a person has moved or deleted them.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const store = require('../snapshot/store.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));

let n = 0;
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); if (!process.argv.includes('--count')) console.log('ok', name); };

/* ---- a made-up library: Tag stays, Chip is renamed Pill (its key kept), Badge is deleted ---- */
const label = { name: 'Label', type: 'TEXT', text: 'Label', fills: ['Ink'], sizing: 'HUG/HUG' };
const variant = (size) => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', children: [label] });
const component = (name, id, key) => ({ name, id, key, page: name, props: { Size: ['Large', 'Small'] }, variants: [variant('Large'), variant('Small')] });
const lib = (components) => ({ components, icons: [], tokens: { _meta: { file: 'Made-up kit', fileKey: 'f1' }, collections: {}, textStyles: [], paintStyles: [], effects: [] } });

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'gone-code-'));
const config = { paths: { components: 'components', componentStyles: 'styles' }, framework: 'react', styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } };
fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify(config));
const P = store.paths(repo, config.paths);
const deliver = (components) => { const r = store.writeLibrary(lib(components), P, { ids: ['f1'], files: [['f1']] }); if (r.refused) throw new Error(r.refused); return r; };
const run = (tool, ...a) => spawnSync(process.execPath, [path.join(HERE, tool), '--repo', repo, ...a], { encoding: 'utf8' });
const at = path.join.bind(path, repo);
const has = (...p) => fs.existsSync(at(...p));
const read = (...p) => fs.readFileSync(at(...p), 'utf8');

try {
  deliver([component('Tag', '1:1', 'aaa'), component('Chip', '2:1', 'bbb'), component('Badge', '3:1', 'ccc')]);
  for (const t of ['to-code.mjs', 'to-markup.mjs']) { const r = run(t); if (r.status) throw new Error(`${t}: ${r.stderr}`); }
  if (!['chip', 'badge', 'tag'].every((f) => has('components', f, `${f}.tsx`) && has('styles', `${f}.css`))) throw new Error(`the first generation wrote no code: ${fs.readdirSync(at('components'))}`);
  // the project's own code: a test beside each, and Badge's sheet taken over (its banner out, the file the project's)
  fs.writeFileSync(at('components', 'chip', 'chip.test.tsx'), '// written by hand\n');
  fs.writeFileSync(at('components', 'badge', 'badge.test.tsx'), '// written by hand\n');
  const ownSheet = read('styles', 'badge.css').split('\n').slice(1).join('\n');
  fs.writeFileSync(at('styles', 'badge.css'), ownSheet);

  // Figma renames Chip to Pill (its key kept) and deletes Badge; the next snapshot is delivered
  deliver([component('Tag', '1:1', 'aaa'), component('Pill', '2:1', 'bbb')]);
  const gone = store.goneFolders(P);
  ok('the store keeps the old folders, code beside them, and names each gone one with where it went (by its key)',
    JSON.stringify(gone) === JSON.stringify([{ folder: 'badge', to: null }, { folder: 'chip', to: 'pill' }]), JSON.stringify(gone));

  // before the generators run: --check is red on both, naming each orphan and its fix
  const codeBefore = run('to-code.mjs', '--check'), markupBefore = run('to-markup.mjs', '--check');
  ok('before: to-code --check is red, naming the renamed sheet the generator removes and the hand-written one to delete',
    codeBefore.status === 1 && /chip\.css was generated and its component is renamed, now pill: to-code removes it/.test(codeBefore.stderr) && /badge\.css is hand-written and its component is deleted from the library: delete it/.test(codeBefore.stderr), codeBefore.stderr);
  ok('before: to-markup --check is red, naming the generated files left in both gone folders and the hand-written tests',
    markupBefore.status === 1 && /components\/chip\/chip\.tsx was generated and its component is renamed, now pill: to-markup removes it/.test(markupBefore.stderr)
      && /components\/badge\/badge\.stories\.tsx was generated and its component is deleted/.test(markupBefore.stderr)
      && /components\/chip\/chip\.test\.tsx is hand-written and its component is renamed, now pill: move it into components\/pill/.test(markupBefore.stderr)
      && /components\/badge\/badge\.test\.tsx is hand-written and its component is deleted from the library: delete it/.test(markupBefore.stderr), markupBefore.stderr);

  // (report 00a4563b: a sheet of a component's name that to-code did not write, a person's or another tool's)
  const tagSheet = read('styles', 'tag.css'); fs.writeFileSync(at('styles', 'tag.css'), '.mine { color: red }\n');
  fs.writeFileSync(at('styles', 'pill.css'), '.mine { color: red }\n');
  const over = run('to-code.mjs'), overCheck = run('to-code.mjs', '--check');
  ok('a sheet to-code did not write is never replaced: each refused by name, with what to do, nothing written, and --check says the same',
    [over, overCheck].every((r) => r.status === 1 && ['tag', 'pill'].every((f) => r.stderr.includes(`${f}.css is there already, and to-code did not write it`))) && read('styles', 'tag.css') === '.mine { color: red }\n' && has('styles', 'chip.css'), over.stderr + overCheck.stderr);
  fs.rmSync(at('styles', 'pill.css'));
  fs.writeFileSync(at('styles', 'tag.css'), tagSheet);

  const code = run('to-code.mjs'), markup = run('to-markup.mjs');
  // (the scenario cell figma:rename-code names this test in coverage.json)
  ok('a component renamed in Figma: its generated code moves to the new name, hand-written code is named with its fix',
    code.status === 0 && markup.status === 0
      && !has('styles', 'chip.css') && read('styles', 'pill.css').includes("toolkit's to-code")
      && ['chip.tsx', 'chip.stories.tsx', 'parity.mjs'].every((f) => !has('components', 'chip', f))
      && ['pill.tsx', 'pill.stories.tsx', 'parity.mjs'].every((f) => has('components', 'pill', f))
      && read('components', 'chip', 'chip.test.tsx') === '// written by hand\n'
      && /kept {2}components\/chip\/chip\.test\.tsx is hand-written and its component is renamed, now pill: move it into components\/pill/.test(markup.stdout),
    `${code.stdout}${code.stderr}\n${markup.stdout}${markup.stderr}\n${fs.readdirSync(at('components', 'chip'))}`);
  // (the scenario cell figma:delete-code names this test in coverage.json)
  ok('a component deleted in Figma: its generated code goes, hand-written code is named, not touched',
    ['badge.tsx', 'badge.stories.tsx', 'parity.mjs'].every((f) => !has('components', 'badge', f))
      && read('components', 'badge', 'badge.test.tsx') === '// written by hand\n' && read('styles', 'badge.css') === ownSheet
      && /kept {2}badge\.css is hand-written and its component is deleted from the library: delete it/.test(code.stdout)
      && /kept {2}components\/badge\/badge\.test\.tsx is hand-written/.test(markup.stdout),
    `${code.stdout}\n${markup.stdout}\n${fs.readdirSync(at('components', 'badge'))}`);
  ok('the component that stayed keeps its code as it was generated', has('styles', 'tag.css') && has('components', 'tag', 'tag.tsx'));

  // after the generators: red on the hand-written files alone
  const codeMid = run('to-code.mjs', '--check'), markupMid = run('to-markup.mjs', '--check');
  ok('after the generators: --check is still red, on the hand-written files alone',
    codeMid.status === 1 && !/generated/.test(codeMid.stderr) && /badge\.css is hand-written/.test(codeMid.stderr)
      && markupMid.status === 1 && !/was generated/.test(markupMid.stderr) && /chip\.test\.tsx is hand-written/.test(markupMid.stderr) && /badge\.test\.tsx is hand-written/.test(markupMid.stderr),
    `${codeMid.stderr}\n${markupMid.stderr}`);

  // the person acts on what --check named: the renamed one's test moved, the deleted one's code removed
  fs.renameSync(at('components', 'chip', 'chip.test.tsx'), at('components', 'pill', 'pill.test.tsx'));
  fs.rmSync(at('components', 'badge', 'badge.test.tsx'));
  fs.rmSync(at('styles', 'badge.css'));
  const codeAfter = run('to-code.mjs', '--check'), markupAfter = run('to-markup.mjs', '--check');
  ok('after the person moved and deleted what --check named: both checks are green', codeAfter.status === 0 && markupAfter.status === 0, `${codeAfter.stderr}\n${markupAfter.stderr}`);
  const again = run('to-markup.mjs');
  ok('and the next generation removes the gone folders left with only the store\'s record (its own rule, pruneSpecs)',
    again.status === 0 && !has('components', 'chip') && !has('components', 'badge') && has('components', 'pill', 'pill.test.tsx') && store.goneFolders(P).length === 0,
    `${again.stdout}${again.stderr}\n${fs.readdirSync(at('components'))}`);

  // (the file of the project's icons, shared by the components that take one by name: left by the last one that did, it was
  // neither removed nor named; a person's own of that name is theirs)
  const BANNER = read('components', 'tag', 'tag.tsx').split('\n').find((l) => l.includes("toolkit's to-markup"));
  fs.writeFileSync(at('components', 'own-icons.tsx'), `${BANNER}\n`);
  const iconsBefore = run('to-markup.mjs', '--check'), one = run('to-markup.mjs', 'tag'), kept = has('components', 'own-icons.tsx'), iconsRun = run('to-markup.mjs'), iconsAfter = run('to-markup.mjs', '--check');
  ok('the project\'s icons file no component takes one from: --check names it, a whole run removes it, a run of one component leaves it',
    iconsBefore.status === 1 && /components\/own-icons\.tsx was generated and no component takes one of the project's icons by name: to-markup removes it/.test(iconsBefore.stderr) && one.status === 0 && kept
      && iconsRun.status === 0 && /removed components\/own-icons\.tsx: no component takes/.test(iconsRun.stdout) && !has('components', 'own-icons.tsx') && iconsAfter.status === 0, `${iconsBefore.stderr}\n${iconsRun.stdout}${iconsRun.stderr}\n${iconsAfter.stderr}`);
  fs.writeFileSync(at('components', 'own-icons.tsx'), '// written by hand\n');
  ok('…and one written by hand is the project\'s own: not named, not removed', run('to-markup.mjs', '--check').status === 0 && run('to-markup.mjs').status === 0 && has('components', 'own-icons.tsx'));

  // a store with no index judges nothing: no folder is called gone
  fs.rmSync(P.index);
  ok('a store with no index names no folder gone', store.goneFolders(P).length === 0);
} finally { fs.rmSync(repo, { recursive: true, force: true }); }

if (process.argv.includes('--count')) console.log(`count gone-code ${n}`); else console.log(`${n}/${n} passed`);
