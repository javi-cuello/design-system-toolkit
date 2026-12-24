#!/usr/bin/env node
// tools/project-check/check.mjs: a project on the canonical layout, saying nothing
// in `paths`, is held by the gates that read its stored specs, not skipped
// for want of a setting (2026-10-05: the gate asked for `paths.components`).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// a copy of the docs site's api/ shipped beside the code is the built site's, by content (2026-12-24,
// report 0dbc56f7: a project's copy went stale and nothing said so)
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agent-copy-')));
  const code = path.join(dir, 'code'), home = path.join(dir, 'projects', 'acme', 'figma-design-system'), copy = path.join(code, 'agent', 'api');
  const fixture = path.join(HERE, '../system-mcp/fixtures/site/api');
  fs.mkdirSync(code); fs.cpSync(fixture, path.join(home, 'site', 'api'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n' + JSON.stringify({ repo: code, files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n');
  spawnSync('git', ['-C', code, 'init', '-q']);
  // the project's own files are the fixture's knowledge, until a decision is added
  const known = path.join(home, 'site', 'api', 'knowledge.json'), projectDoc = path.join(home, 'design-system-context.md');
  fs.writeFileSync(known, JSON.stringify(createRequire(import.meta.url)('../shared/project-knowledge.cjs').read(home, projectDoc)));
  const gate = (check) => {
    fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ check }));
    const out = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } }).stdout.split('\n');
    const at = out.findIndex((l) => l.startsWith('the shipped copy of the docs data')), end = out.findIndex((l, i) => i > at && /^\S/.test(l));
    return at < 0 ? '' : out.slice(at, end).join('\n');
  };
  const set = { agentCopy: 'agent' }, json = (f) => JSON.parse(fs.readFileSync(path.join(copy, f), 'utf8')), put = (f, v) => fs.writeFileSync(path.join(copy, f), JSON.stringify(v, null, 2));
  try {
    fs.cpSync(path.join(home, 'site', 'api'), copy, { recursive: true });
    const index = json('index.json');
    // the store the fixture's site was built from
    const store = (at, log) => { fs.writeFileSync(path.join(code, 'tokens.json'), JSON.stringify({ _meta: { snapshotAt: at } })); fs.writeFileSync(path.join(code, 'changes.json'), JSON.stringify(log)); };
    const log = json('changes.json');
    store(index.snapshot.at, log);
    // the copy's own written hash still says it is current: the files are what is read
    put('changes.json', []); fs.rmSync(path.join(copy, 'tokens.json')); put('old.json', {});
    const red = gate(set);
    assert.match(red, /RED .*3 file\(s\)/, `a stale shipped copy of the docs data is RED naming its files\n${red}`);
    for (const l of [/agent\/api\/changes\.json: differs/, /agent\/api\/tokens\.json: missing/, /agent\/api\/old\.json: not in the built site/]) assert.match(red, l);
    // the command it prints is the one that makes it green
    const cmd = red.match(/Refresh it: (.*)/)[1];
    assert.equal(spawnSync('sh', ['-c', cmd]).status, 0, cmd);
    assert.match(gate(set), /\bok\b/, 'refreshed by its own command');
    put('index.json', { ...index, snapshot: { ...index.snapshot, at: '2020-01-01T00:00:00.000Z', commit: null } });
    assert.match(gate(set), /\bok\b/, 'only where the data came from, and its indenting, differ');
    // a copy equal to a site that is itself behind: by the tokens' date, or by a components snapshot the change log alone records
    store('2030-01-01T00:00:00.000Z', log);
    assert.match(gate(set), /RED .*the built site is not of the stored snapshot/, 'a site built before the last snapshot is no measure of the shipped copy');
    store(index.snapshot.at, [...log, { at: '2030-01-01T00:00:00.000Z' }]);
    assert.match(gate(set), /RED .*their change logs differ/);
    // (the store writes its keys in another order: the same log)
    store(index.snapshot.at, log.map((e) => Object.fromEntries(Object.entries(e).reverse())));
    assert.match(gate(set), /\bok\b/);
    fs.writeFileSync(path.join(home, 'product-context.md'), '# Acme\n\nA shop.\n');
    assert.match(gate(set), /RED .*older than the project's product file, decisions or guidance/, 'a site built before a decision is no measure of the copy');
    fs.rmSync(path.join(home, 'product-context.md'));
    // a file that cannot be read is this gate's red, and the gates after it still answer
    const builtLog = path.join(home, 'site', 'api', 'changes.json'), whole = fs.readFileSync(builtLog);
    fs.writeFileSync(builtLog, '{');
    assert.match(gate(set), /RED[\s\S]*could not finish: .*JSON/);
    fs.writeFileSync(builtLog, whole);
    assert.match(gate({ agentCopy: true }), /RED[\s\S]*could not finish/, 'a setting of the wrong kind');
    fs.rmSync(copy, { recursive: true });
    assert.match(gate(set), /RED .*no agent\/api in the repo[\s\S]*rsync/, 'a copy named and not there');
    assert.match(gate({}), /not applicable/, 'a project that ships no copy');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a stale shipped copy of the docs data is RED naming its files');
}

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-'));
fs.mkdirSync(path.join(repo, 'components/tag'), { recursive: true });
fs.writeFileSync(path.join(repo, 'snapshot.config.json'), '{}');
spawnSync('git', ['-C', repo, 'init', '-q']);
const plan = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', repo, '--plan'], { encoding: 'utf8' }).stdout;
fs.rmSync(repo, { recursive: true, force: true });
assert.match(plan, /component specs resolve and compact to themselves\s+runs/, plan);
console.log('ok a default-layout project\'s stored specs are checked');
// the validate gate cannot know which code is the system's own: it asks, rather than reading the system as a copy of itself
assert.match(plan, /changed code uses the system's components and tokens\s+RED — not run: no `check.validate.system`/, plan);
console.log('ok the validate gate asks where the system\'s own code is');
// a Sass entry carrying sass-entry.mjs's markers is held by the gate in any project, scaffolded or not: a component
// folder added without its list is RED, the list regenerated is ok, an entry with no markers is not applicable
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sass-entry-')));
  const { BEGIN, END } = await import('../../skills/frontend-build/scripts/sass-entry.mjs');
  const ds = path.join(dir, 'assets/ds');
  for (const n of ['badge', 'tag']) { fs.mkdirSync(path.join(ds, 'components', n), { recursive: true }); fs.writeFileSync(path.join(ds, 'components', n, `_${n}.sass`), '.x\n  color: red\n'); }
  const entry = path.join(ds, 'index.sass');
  fs.writeFileSync(entry, `@use "sass:meta"\n@layer components\n  ${BEGIN}\n  @include meta.load-css("components/badge/badge")\n  ${END}\n`);
  fs.writeFileSync(path.join(dir, 'snapshot.config.json'), '{}');
  spawnSync('git', ['-C', dir, 'init', '-q']); spawnSync('git', ['-C', dir, 'add', '.']);
  const row = () => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', dir, '--plan'], { encoding: 'utf8' }).stdout.split('\n').find((l) => /each Sass entry lists exactly its component folders/.test(l)) || '(no row)';
  try {
    assert.match(row(), /RED \(\d+s\) — 1 entry list\(s\) not what their component folders generate/);
    spawnSync(process.execPath, [path.join(HERE, '../../skills/frontend-build/scripts/sass-entry.mjs'), entry]);
    assert.match(row(), /ok \(\d+s\)$/);
    // review, 2026-12-17: a correct CRLF entry is ok; a begin marker with no end names the end marker; a tracked path
    // named like a Sass file that is a symlinked folder is no entry, never a crash; a git that cannot list is RED
    const good = fs.readFileSync(entry, 'utf8');
    fs.writeFileSync(entry, good.replace(/\n/g, '\r\n'));
    assert.match(row(), /ok \(\d+s\)$/, 'a CRLF entry its folders generate is ok');
    fs.symlinkSync(path.join(ds, 'components'), path.join(dir, 'linked.scss'));
    spawnSync('git', ['-C', dir, 'add', 'linked.scss']);
    assert.match(row(), /ok \(\d+s\)$/, 'a tracked symlinked folder named .scss is no entry');
    fs.writeFileSync(entry, good.replace(`  ${END}\n`, ''));
    const all = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', dir, '--plan'], { encoding: 'utf8' }).stdout;
    assert.match(row(), /RED/); assert.ok(all.includes(END), `the end marker is named: ${all}`);
    fs.renameSync(path.join(dir, '.git'), path.join(dir, '.git-off'));
    assert.match(row(), /RED .*git could not list the Sass files/, 'a git that cannot list the files is RED');
    fs.renameSync(path.join(dir, '.git-off'), path.join(dir, '.git'));
    // a tracked Sass file that cannot be read stops this gate, not the run: the gates after it still answer
    fs.chmodSync(entry, 0);
    const shut = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', dir, '--plan'], { encoding: 'utf8' }).stdout;
    fs.chmodSync(entry, 0o644);
    assert.match(shut, /each Sass entry lists exactly its component folders\s+RED — could not finish: EACCES[\s\S]*a check's verdict reaches whoever runs it/, shut);
    fs.writeFileSync(entry, '@use "sass:meta"\n');
    assert.match(row(), /not applicable: no Sass entry with the generated components list/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a marked Sass entry missing a component folder is RED in any project, regenerated it is ok, unmarked not applicable');
}
// a copy upgrade-notices judges (TOOLKIT_JUDGED_COPY) has no pre-push hook and no upstream, facts of the live checkout:
// its hook gate and the four that count a branch's commits are not applicable there, never RED, or every copy reads red at
// every tag (a project's own fact missing stays RED); a project's own run still holds them
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-'));
  fs.writeFileSync(path.join(dir, 'snapshot.config.json'), '{}');
  spawnSync('git', ['-C', dir, 'init', '-q']);
  const gate = (name, env) => (spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', dir, '--plan'], { encoding: 'utf8', env: { ...process.env, ...env } }).stdout.split('\n').find((l) => l.startsWith(name)) || '');
  const VALIDATE = 'changed code uses the system\'s components and tokens';
  const COUNTED = ['every commit says where its lesson went', 'every interface commit names the knowledge it followed', 'no loose end added on this branch'];
  try {
    assert.match(gate('a push runs this check', {}), /RED .*no pre-push hook/);
    for (const name of COUNTED) assert.match(gate(name, {}), /RED — not run/, name);
    for (const name of ['a push runs this check', ...COUNTED]) assert.match(gate(name, { TOOLKIT_JUDGED_COPY: '1' }), /not applicable: a copy upgrade-notices judges/, name);
    // (the variable inherited by a live project's push, or by a run on a branch with an upstream, exempts nothing)
    assert.match(gate('a push runs this check', { TOOLKIT_JUDGED_COPY: '1', GIT_PUSHING: '1' }), /RED/);
    assert.doesNotMatch(gate(COUNTED[0], { TOOLKIT_JUDGED_COPY: '1', CHECK_BASE: 'HEAD' }), /not applicable/);
    // (what the system's own code is, a project states: one that does not is red in its copy too)
    assert.match(gate(VALIDATE, { TOOLKIT_JUDGED_COPY: '1' }), /RED — not run: no `check\.validate\.system`/);
    fs.writeFileSync(path.join(dir, 'snapshot.config.json'), JSON.stringify({ check: { validate: { system: ['ui/'] } } }));
    assert.match(gate(VALIDATE, {}), /RED — not run: no upstream branch/);
    assert.match(gate(VALIDATE, { TOOLKIT_JUDGED_COPY: '1' }), /not applicable: a copy upgrade-notices judges/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a judged copy\'s hook gate and those that count its commits are not applicable, a project\'s own are held');
}
// a repo whose pushes run the check but whose green pushes get no project-green tag (no reference-transaction hook
// handing them to tag-green.mjs) is warned by its own check, never RED: a missing tag skips no gate
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'taghook-'));
  fs.writeFileSync(path.join(dir, 'snapshot.config.json'), '{}');
  spawnSync('git', ['-C', dir, 'init', '-q']);
  spawnSync('git', ['-C', dir, 'config', 'core.hooksPath', '.githooks']);
  fs.mkdirSync(path.join(dir, '.githooks'));
  fs.writeFileSync(path.join(dir, '.githooks', 'pre-push'), '#!/bin/sh\nnode tools/project-check/pre-push.mjs "$REPO"\n', { mode: 0o755 });
  const out = () => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', dir, '--plan'], { encoding: 'utf8' }).stdout;
  try {
    const before = out();
    assert.match(before, /warn no reference-transaction hook[^\n]*tag-green\.mjs[^\n]*init\.mjs/);
    assert.doesNotMatch(before.split('\n').find((l) => l.startsWith('a push runs this check')) || '', /RED/);
    fs.writeFileSync(path.join(dir, '.githooks', 'reference-transaction'), '#!/bin/sh\nnode tools/project-check/tag-green.mjs "$REPO"\n', { mode: 0o755 });
    assert.doesNotMatch(out(), /no reference-transaction hook/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a project whose green pushes get no project-green tag is warned by its own check, never RED');
}

// the validate gate run: a finding is RED, a §6 ruling naming its file and value waives it, and a base
// git cannot read is RED, never an empty push read as green (59ba678e)
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'validate-')));
  const code = path.join(dir, 'code'), home = path.join(dir, 'projects', 'acme', 'figma-design-system');
  fs.mkdirSync(code); fs.mkdirSync(home, { recursive: true });
  fs.cpSync(path.join(HERE, '../system-mcp/fixtures/site'), path.join(home, 'site'), { recursive: true });
  const context = (ruling) => fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n'
    + JSON.stringify({ repo: code, files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } })
    + '\n```\n\n## 6. Rulings log\n\n| Date | Scope | Ruling | Why |\n|---|---|---|---|\n' + (ruling ? `| 2026-11-05 | \`validate\` | ${ruling} | test |\n` : ''));
  const git = (...a) => spawnSync('git', ['-C', code, ...a], { encoding: 'utf8' }).stdout.trim();
  git('init', '-q'); git('config', 'user.email', 'check@localhost'); git('config', 'user.name', 'check');
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ check: { validate: { system: ['lib/'] } } }));
  git('add', '.'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  fs.mkdirSync(path.join(code, 'src')); fs.writeFileSync(path.join(code, 'src/a.css'), '.a { color: #ff0000; }\n');
  git('add', '.'); git('commit', '-qm', 'change');
  const gate = (CHECK_BASE) => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects'), CHECK_BASE } })
    .stdout.split('\n').find((l) => l.startsWith('changed code uses')) || '';
  try {
    context('');
    assert.match(gate(base), /RED .*1 finding/, 'a raw colour is a finding');
    context('`src/a.css` keeps `#ff00` for print');
    assert.match(gate(base), /RED .*1 finding/, 'a ruling naming part of the value waives nothing');
    context('`src/a.css` keeps `#ff0000` for print');
    assert.match(gate(base), /\bok\b/, 'a ruling naming the file and the value waives it');
    assert.match(gate('f'.repeat(40)), /RED .*git could not read/, 'an unreadable base is RED');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok the validate gate: a finding is RED, a ruling naming it waives it, an unreadable base is RED');
}
// a code-only project ("design": "none"): every gate that reads a snapshot or Figma says not applicable,
// neither ok nor RED; the code gates still run; the same project with a design is held as before
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nodesign-')));
  const code = path.join(dir, 'code'), home = path.join(dir, 'projects', 'tracker', 'figma-design-system');
  fs.mkdirSync(code); fs.mkdirSync(home, { recursive: true });
  spawnSync('git', ['-C', code, 'init', '-q']);
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ toolkit: path.join(HERE, '../..'), project: 'tracker' }));
  const context = (block) => fs.writeFileSync(path.join(home, 'design-system-context.md'), `# tracker\n\n\`\`\`json project\n${JSON.stringify(block)}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo: code, files: {} })}\n\`\`\`\n`);
  const plan = () => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } }).stdout;
  const FIGMA = [/the front-end standard holds/, /each component's stylesheet is its contract/, /a component read back from code or Figma/, /component specs resolve/, /the snapshot is at the published library/, /changed code uses the system's components/, /parity: every gate/];
  try {
    context({ name: 'Tracker', phase: 'build', design: 'none' });
    let out = plan();
    for (const g of FIGMA) assert.match(out.split('\n').find((l) => g.test(l)) || '', /not applicable: no design/, out);
    assert.match(out, /no job the toolkit owns is written again here\s+runs/, out);
    assert.doesNotMatch(out.split('\n').filter((l) => /not applicable/.test(l)).join('\n'), /RED|\bok\b/, out);
    fs.mkdirSync(path.join(code, 'bin')); fs.writeFileSync(path.join(code, 'bin/tokens'), '#!/bin/sh\n');
    assert.match(plan(), /the front-end standard holds\s+runs/, 'with a bin/tokens the tokens gate runs');
    context({ name: 'Tracker', phase: 'build' });
    out = plan();
    // (the fixture has no Sass entry and ships no copy of the docs data: those two alone are not applicable, each for its own reason)
    assert.ok(!out.split('\n').some((l) => /not applicable/.test(l) && !/not applicable: (no Sass entry with the generated components list|no copy of the docs site's api is shipped .*)$/.test(l)), out);
    assert.match(out, /component specs resolve and compact to themselves\s+RED — not run: no stored components/, out);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a code-only project: the snapshot and Figma gates are not applicable, the code gates run; with a design, unchanged');
}
// a project its context document says is in its design phase (no code yet): the gates that read code say not
// applicable, the snapshot and Figma gates still hold; a context document with no project block is held as before
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nocode-')));
  const code = path.join(dir, 'code'), home = path.join(dir, 'projects', 'studio', 'figma-design-system');
  fs.mkdirSync(code); fs.mkdirSync(home, { recursive: true });
  spawnSync('git', ['-C', code, 'init', '-q']);
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ toolkit: path.join(HERE, '../..'), project: 'studio' }));
  const context = (block) => fs.writeFileSync(path.join(home, 'design-system-context.md'), `# studio\n\n${block ? `\`\`\`json project\n${JSON.stringify(block)}\n\`\`\`\n\n` : ''}\`\`\`json snapshot-routing\n${JSON.stringify({ repo: code, files: {} })}\n\`\`\`\n`);
  const plan = () => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } }).stdout;
  const CODE = [/the stylesheet rules/, /the front-end standard holds/, /each component's stylesheet is its contract/, /changed code uses/, /parity: every gate/, /the markup keeps its structural contract/, /axe: WCAG/, /nothing is drawn outside its box/];
  const row = (out, g) => out.split('\n').find((l) => g.test(l)) || '';
  try {
    context({ name: 'Studio', phase: 'design' });
    let out = plan();
    for (const g of CODE) assert.match(row(out, g), /not applicable: no code yet/, out);
    assert.doesNotMatch(row(out, /component specs resolve/), /not applicable/, out);
    assert.doesNotMatch(row(out, /the snapshot is at the published library/), /not applicable/, out);
    fs.mkdirSync(path.join(code, 'bin')); fs.writeFileSync(path.join(code, 'bin/tokens'), '#!/bin/sh\n');
    assert.match(row(plan(), /the front-end standard holds/), /runs/, 'with a bin/tokens the tokens gate runs');
    fs.rmSync(path.join(code, 'bin'), { recursive: true });
    context(null);
    out = plan();
    for (const g of CODE) assert.doesNotMatch(row(out, g), /not applicable/, out);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a project said to be in its design phase: the code gates are not applicable, the snapshot gates hold; no project block, held as before');
}
// an archived project (no longer designed or built): every gate that reads Figma, a snapshot, a reading or code says
// not applicable, a bin/tokens or a parity config notwithstanding; the commit-hygiene gates still run
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archived-')));
  const code = path.join(dir, 'code'), home = path.join(dir, 'projects', 'studio', 'figma-design-system');
  fs.mkdirSync(path.join(code, 'bin'), { recursive: true }); fs.mkdirSync(home, { recursive: true });
  spawnSync('git', ['-C', code, 'init', '-q']);
  fs.writeFileSync(path.join(code, 'bin/tokens'), '#!/bin/sh\n');
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ toolkit: path.join(HERE, '../..'), project: 'studio', styles: {}, parity: { pages: {} }, paths: { componentStyles: 'c' } }));
  fs.writeFileSync(path.join(home, 'design-system-context.md'), `# studio\n\n\`\`\`json project\n${JSON.stringify({ name: 'Studio', phase: 'archived' })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo: code, files: {} })}\n\`\`\`\n`);
  const out = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') } }).stdout;
  const row = (g) => out.split('\n').find((l) => g.test(l)) || '';
  try {
    for (const g of [/the stylesheet rules/, /the front-end standard holds/, /each component's stylesheet is its contract/, /a component read back/, /component specs resolve/, /the snapshot is at the published library/, /changed code uses/, /parity: every gate/, /the markup keeps its structural contract/, /axe: WCAG/, /nothing is drawn outside its box/]) {
      assert.match(row(g), /not applicable: archived/, out);
    }
    for (const g of [/no job the toolkit owns/, /every commit says where its lesson went/, /every interface commit names/, /no loose end added/, /a push runs this check/, /a check's verdict reaches/]) {
      assert.doesNotMatch(row(g), /not applicable/, out);
      assert.ok(row(g), `${g} is listed: ${out}`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok an archived project: the Figma, snapshot, reading and code gates are not applicable, the commit-hygiene gates run');
}
// a git worktree of a project is that project, measured in the worktree: its home, its repo and its
// commits, never the main checkout's (22 Nov: a project's worktrees read "not a registered project")
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'worktree-')));
  const code = path.join(dir, 'projects', 'acme'), home = path.join(code, 'figma-design-system');
  const remote = path.join(dir, 'origin.git'), wt = path.join(code, '.claude', 'worktrees', 'w');
  const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
  fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# acme\n\n```json snapshot-routing\n'
    + JSON.stringify({ repo: code, files: { library: [{ key: 'KEYA', id: 'IDA', roles: ['components', 'tokens'] }] } }) + '\n```\n');
  fs.writeFileSync(path.join(home, 'round-trip', 'accepted.json'), '{}');
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), JSON.stringify({ toolkit: path.join(HERE, '../..'), project: 'acme', check: { validate: { system: ['lib/'] } }, parity: { baseline: { dir: 'measured' } }, paths: { tokens: 'tokens.json' } }));
  fs.writeFileSync(path.join(code, '.gitignore'), '.claude/\nmeasured/\n');
  fs.mkdirSync(path.join(code, 'measured', 'accepted'), { recursive: true }); fs.writeFileSync(path.join(code, 'measured', 'accepted', 'components.json'), '{"a":1}');
  git(dir, 'init', '-q', '--bare', remote);
  git(code, 'init', '-q', '-b', 'main'); git(code, 'config', 'user.email', 'check@localhost'); git(code, 'config', 'user.name', 'check');
  git(code, 'add', '.'); git(code, 'commit', '-qm', 'base'); git(code, 'remote', 'add', 'origin', remote); git(code, 'push', '-q', '-u', 'origin', 'main');
  git(code, 'worktree', 'add', '-q', '--no-track', '-b', 'work', wt, 'origin/main');
  // the worktree differs from the main checkout in one thing a gate reads
  fs.rmSync(path.join(wt, 'figma-design-system', 'round-trip', 'accepted.json'));
  const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(dir, 'projects') };
  const plan = (repo) => spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', repo, '--plan'], { encoding: 'utf8', env }).stdout;
  const line = (out, g) => out.split('\n').find((l) => g.test(l)) || '';
  try {
    const main = plan(code), work = plan(wt);
    assert.ok(!fs.existsSync(path.join(wt, 'measured', 'accepted')), '--plan copies nothing');
    spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', wt, '--no-browser'], { encoding: 'utf8', env, timeout: 120000 });
    assert.match(line(main, /a component read back/), /runs/, main);
    // --quick runs what --plan would, but not the gates that measure: the push runs them (2026-11-26: a project
    // with no quick check made the plan gate ask agents for the full one they may not run)
    const quick = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan', '--quick'], { encoding: 'utf8', env }).stdout;
    assert.match(line(quick, /a component read back/), /skipped \(--quick/, quick);
    assert.match(line(quick, /^parity:/), /skipped \(--quick/, quick);
    assert.match(line(quick, /no job the toolkit owns/), /runs/, quick);
    // and a real --quick run, not a plan: the measuring gates are skipped, the others run
    const real = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--quick'], { encoding: 'utf8', env, timeout: 120000 }).stdout;
    assert.match(line(real, /a component read back/), /skipped \(--quick/, real);
    assert.match(line(real, /^parity:/), /skipped \(--quick/, real);
    assert.match(line(real, /no job the toolkit owns/), /\bok\b|RED/, real);
    console.log('ok --quick skips the gates that measure, and only those');
    assert.doesNotMatch(work, /not a registered project/, work);
    assert.match(line(work, /a component read back/), /no accepted round-trip counts/, 'the worktree is measured, not the main checkout\n' + work);
    assert.equal(fs.readFileSync(path.join(wt, 'measured', 'accepted', 'components.json'), 'utf8'), '{"a":1}', 'a worktree starts from the main checkout\'s accepted measurements');
    assert.equal(git(wt, 'rev-parse', '--abbrev-ref', '@{u}').status !== 0, true, 'the worktree\'s branch has no upstream');
    assert.doesNotMatch(work, /no upstream branch/, 'a branch with no upstream counts from origin\'s default branch\n' + work);
    // a main checkout keeps its old verdict, even with a worktree value inherited from a parent process
    git(code, 'checkout', '-q', '-b', 'local');
    const inherited = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8', env: { ...env, TOOLKIT_WORKTREE: `acme=${wt}` } }).stdout;
    assert.match(inherited, /no upstream branch/, 'a main checkout on a branch with no upstream does not fall back\n' + inherited);
    assert.match(line(inherited, /a component read back/), /runs/, 'an inherited value does not point a main checkout at the worktree');
    git(code, 'checkout', '-q', 'main'); git(code, 'branch', '-qD', 'local');
    // the built docs site exists in the main checkout only: a worktree reads it while its project folder matches
    fs.mkdirSync(path.join(home, 'site', 'api'), { recursive: true }); fs.writeFileSync(path.join(home, 'site', 'api', 'index.json'), '{}');
    fs.writeFileSync(path.join(code, '.gitignore'), '.claude/\nfigma-design-system/site/\n'); git(code, 'commit', '-qam', 'ignore the site'); git(code, 'push', '-q', 'origin', 'main');
    git(wt, 'checkout', '-q', 'figma-design-system'); git(wt, 'merge', '-q', '--ff-only', 'origin/main');
    assert.match(line(plan(code), /changed code uses/), /\bok\b|runs/, 'the main checkout reads its build');
    assert.match(line(plan(wt), /changed code uses/), /\bok\b|runs/, 'a worktree whose folder matches reads the main checkout\'s build');
    fs.writeFileSync(path.join(wt, 'figma-design-system', 'design-system-context.md'), fs.readFileSync(path.join(home, 'design-system-context.md'), 'utf8') + '\nchanged\n');
    assert.match(line(plan(wt), /changed code uses/), /no built docs site/, 'a worktree that changed its folder does not');
    git(wt, 'checkout', '-q', 'figma-design-system');
    assert.match(line(plan(wt), /changed code uses/), /\bok\b|runs/, 'restored, it reads the build again');
    fs.writeFileSync(path.join(wt, 'tokens.json'), '{}'); git(wt, 'add', 'tokens.json'); git(wt, 'commit', '-qm', 'tokens');
    assert.match(line(plan(wt), /changed code uses/), /no built docs site/, 'a worktree that changed the snapshot\'s store does not');
    const seen = spawnSync(process.execPath, ['-e', `const c=require(${JSON.stringify(path.join(HERE, '../snapshot/projects.cjs'))});const l=c.layout(null,'acme');console.log(l.projectDir+'|'+l.repo)`], // not-shared: calls layout() only, which writes nothing
      { encoding: 'utf8', env: { ...env, TOOLKIT_WORKTREE: `acme=${wt}` } }).stdout.trim();
    assert.equal(seen, `${path.join(wt, 'figma-design-system')}|${wt}`, 'under TOOLKIT_WORKTREE a tool resolves the project to the worktree');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a worktree of a project runs its gates, measured in the worktree');
}
// a project's own check reads the loose ends its branch adds (toolkit-standard §D 10), as the toolkit's bin/check does:
// a silent catch a commit adds is RED, a clean branch is ok (the whole-work review of 2026-12-14: only the toolkit read them)
{
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'loose-')));
  const code = path.join(dir, 'code'), remote = path.join(dir, 'origin.git');
  const git = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8' });
  fs.mkdirSync(code);
  git(dir, 'init', '-q', '--bare', '-b', 'main', remote);
  git(code, 'init', '-q', '-b', 'main'); git(code, 'config', 'user.email', 'check@localhost'); git(code, 'config', 'user.name', 'check');
  fs.writeFileSync(path.join(code, 'snapshot.config.json'), '{}');
  git(code, 'add', '.'); git(code, 'commit', '-qm', 'base'); git(code, 'remote', 'add', 'origin', remote); git(code, 'push', '-q', '-u', 'origin', 'main');
  const gate = () => { const out = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--repo', code, '--plan'], { encoding: 'utf8' }).stdout; return [out.split('\n').find((l) => l.startsWith('no loose end added')) || '', out]; };
  try {
    assert.match(gate()[0], /\bok\b/, gate()[1]);
    // (the catch written in two pieces, so this file itself adds no silent catch to the toolkit's own scan)
    fs.writeFileSync(path.join(code, 'a.mjs'), 'try { f(); } catch {' + '}\n');
    git(code, 'add', 'a.mjs'); git(code, 'commit', '-qm', 'a silent catch');
    const [l, out] = gate();
    assert.match(l, /RED .*1 loose end/, out);
    assert.match(out, /empty-catch: [0-9a-f]{8} a\.mjs:1/, out);
    fs.writeFileSync(path.join(code, 'a.mjs'), 'try { f(); } catch { /* gone already */ }\n');
    git(code, 'commit', '-qam', 'the catch says why');
    assert.match(gate()[0], /RED/, 'the commit that added it is still on the branch');
    git(code, 'push', '-q', 'origin', 'main');
    assert.match(gate()[0], /\bok\b/, 'pushed, nothing is added since the upstream');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('ok a project\'s own check refuses the loose ends its branch adds');
}
console.log('7/7 passed');
