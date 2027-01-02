/*
 * The change log's history: that a backfill reads the repository a project
 * actually keeps its snapshot in, that it names the file where the routing
 * can only mean one, and that it follows a project folder renamed in git.
 *
 * Each case fixes a defect found on 2026-09-23 against 130 commits of a real
 * repo-hosted project, where the backfill had been answering "0 entries from
 * 0 commits" and writing nothing.
 *
 *   node --test test-changes.cjs
 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const store = require('./store.cjs');
const contract = require('./projects.cjs');
const { atRev, snapshotCommits } = require('./at-rev.cjs');

/*
 * A stand-in projects root holding one project, `sample`: with grades, a change log of one entry stamping "a property
 * removed" prop-removed on chip and grading those changes; with null, no log. The suite's own root is one whose stamp no
 * grade gives, so nothing here reads a real project (each one's log is its own state, check-stamps.cjs's warning).
 */
function standIn(grades) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stamps-')); // projects-path: the run's own root
  process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'sample', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# Sample\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'KEY1', id: 'doc1', roles: ['components'] } } }) + '\n```\n');
  if (grades) store.writeChanges(path.join(home, 'snapshot', 'changes.json'), [{ at: '2026-10-01T10:00:00.000Z', file: 'KEY1',
    components: { added: [], removed: [], changed: ['chip'], detail: { chip: [{ what: 'a property removed', rule: 'prop-removed' }] } }, grade: { level: grades.length ? 'BREAKING' : 'NONE', changes: grades } }]);
  return root;
}
const STAND_IN = standIn([]);
process.env.TOOLKIT_PROJECTS_ROOT = STAND_IN;

/*
 * A project whose snapshot lives in its OWN git repo, at paths its
 * snapshot.config.json gives — the shape the reader used to be blind to.
 * Returns the layout every caller takes, plus the revisions committed.
 */
function repoProject({ files, states }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'changes-'));
  const repo = path.join(root, 'site');
  const projects = path.join(root, 'projects', 'demo');
  fs.mkdirSync(path.join(repo, 'design'), { recursive: true });
  fs.mkdirSync(projects, { recursive: true });
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({
    toolkit: root, project: 'demo',
    paths: { tokens: 'design/figma.json', components: 'src/ds', index: 'design/index.json', changes: 'design/changes.json' },
  }));
  fs.writeFileSync(path.join(projects, 'design-system-context.md'),
    '```json snapshot-routing\n' + JSON.stringify({ repo, files }) + '\n```\n');
  const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'test');
  const revs = [];
  for (const state of states) {
    for (const [folder, spec] of Object.entries(state.specs || {})) {
      fs.mkdirSync(path.join(repo, 'src', 'ds', folder), { recursive: true });
      fs.writeFileSync(path.join(repo, 'src', 'ds', folder, 'figma.json'), JSON.stringify(spec));
      // A code repo keeps a component's markup beside its spec; only the spec is one.
      fs.writeFileSync(path.join(repo, 'src', 'ds', folder, `${folder}.css`), '/* not a spec */');
    }
    fs.writeFileSync(path.join(repo, 'design', 'figma.json'), JSON.stringify(state.tokens));
    if (state.index) fs.writeFileSync(path.join(repo, 'design', 'index.json'), JSON.stringify(state.index));
    git('add', '-A');
    // A state may say when it was committed: a live entry is graded across
    // the commits around its time, so a test of that needs the times fixed.
    if (state.date) execFileSync('git', ['commit', '-q', '-m', state.message || 'snapshot'], { cwd: repo, stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_DATE: state.date, GIT_COMMITTER_DATE: state.date } });
    else git('commit', '-q', '-m', state.message || 'snapshot');
    revs.push(git('rev-parse', '--short', 'HEAD').trim());
  }
  return { root, repo, where: contract.layout(path.join(root, 'projects'), 'demo'), revs };
}

const TOKENS = { _meta: { file: 'UI library', fileKey: 'LIBKEY', snapshot: '2026-09-01' }, collections: {}, textStyles: [], paintStyles: [], effects: [] };
const spec = (name, extra = {}) => ({ name, default: { name, type: 'COMPONENT', ...extra } });

test('the snapshot is read from the repository the project keeps it in', () => {
  const { where, revs } = repoProject({
    files: { library: { key: 'LIBKEY', id: 'libid' } },
    states: [
      { specs: { button: spec('Button') }, tokens: TOKENS },
      { specs: { button: spec('Button', { width: 40 }), tag: spec('Tag'), 'botón': spec('Botón') }, tokens: TOKENS },
    ],
  });
  // The reader used to join `projects/<label>/snapshot` onto the toolkit, find
  // nothing, and say so to nobody: no commits, no specs, and an empty log
  // written over a real history.
  const commits = snapshotCommits(where);
  assert.equal(commits.length, 2, 'both commits touched the snapshot');
  assert.deepEqual(commits.map((c) => c.rev), revs);

  const first = atRev(where, revs[0]);
  assert.deepEqual(Object.keys(first.specs), ['button'], 'the spec at the first revision');
  assert.ok(first.tokens, 'and its tokens');
  const second = atRev(where, revs[1]);
  assert.deepEqual(Object.keys(second.specs).sort(), ['botón', 'button', 'tag'], 'the second revision adds two, one with a letter outside ASCII in its name');
  assert.equal(second.specs.button.default.width, 40, 'read at that revision, not from disk');

  const live = atRev(where, 'WORKTREE');
  assert.deepEqual(Object.keys(live.specs).sort(), ['botón', 'button', 'tag'], 'and the working tree reads the same folders');
  assert.equal(store.diff({ tokens: second.tokens, specs: second.specs }, { tokens: live.tokens, specs: live.specs }).components.changed.length, 0,
    'a clean tree differs from its own HEAD in nothing');
});

test('one library in the routing names the specs a revision predating the index left unattributed', () => {
  const { root, where, revs } = repoProject({
    files: { library: { key: 'LIBKEY', id: 'libid' } },
    states: [
      { specs: { button: spec('Button') }, tokens: TOKENS },                      // no index yet
      { specs: { button: spec('Button', { width: 40 }) }, tokens: TOKENS },        // still none
      { specs: { button: spec('Button', { width: 48 }) }, tokens: TOKENS, index: { components: { button: { file: 'LIBKEY' } } } },
    ],
  });
  const out = path.join(root, 'preview.json');
  execFileSync(process.execPath, [path.join(__dirname, 'backfill-changes.cjs'), 'demo', '--out', out, '--projects', path.join(root, 'projects')],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const entries = JSON.parse(fs.readFileSync(out, 'utf8'));

  assert.ok(entries.length >= 2, `history was read: ${entries.length} entries from ${revs.length} commits`);
  assert.deepEqual([...new Set(entries.map((e) => e.file))], ['LIBKEY'],
    'every entry names the one library the routing knows, none says "all files"');
  assert.equal(entries.filter((e) => e.note).length, 0, 'so no entry carries the unattributable note');
  // The false pair the note used to hide: on the day the index arrived, every
  // spec left "all files" and joined the library, which the differ reads as a
  // removal and an addition of the whole system.
  assert.equal(entries.filter((e) => e.components.removed.length).length, 0, 'and nothing is reported as removed');
});



test('a project renamed in git is still read at revisions from before the rename', () => {
  // Project B sat in a folder under its organisation's name until 30 Sep 2026; reading its
  // earlier revisions at the new path found nothing, and a week of its log
  // could not be graded.
  const { repo, where } = repoProject({ files: { library: { key: 'LIBKEY', id: 'libid' } }, states: [] });
  const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  fs.mkdirSync(path.join(repo, 'el diseño de antes'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'el diseño de antes', 'figma.json'), JSON.stringify(TOKENS));
  fs.writeFileSync(path.join(repo, 'el diseño de antes', 'index.json'), JSON.stringify({ components: {} }));
  git('add', '-A'); git('commit', '-q', '-m', 'before the rename');
  const before = git('rev-parse', '--short', 'HEAD').trim();
  fs.rmSync(path.join(repo, 'design'), { recursive: true, force: true });   // the fixture's empty folder would take the move inside it
  git('mv', 'el diseño de antes', 'design'); git('commit', '-q', '-m', 'renamed');
  assert.ok(atRev(where, before).tokens, 'the token file is found under the folder it had then');
  assert.ok(snapshotCommits(where).some((c) => c.rev === before), 'the commit before the rename is in the history');
});

test('a snapshot appends to the change log without cutting the backfilled history', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'changes-')), 'changes.json');
  const entry = (i) => ({ at: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z`, tokens: { added: [`t${i}`], removed: [], changed: [] }, components: { added: [], removed: [], changed: [] } });
  store.writeChanges(file, Array.from({ length: 60 }, (_, i) => entry(i)));
  assert.ok(store.recordChanges(file, entry(60)));
  const log = store.readChanges(file);
  assert.equal(log.length, 61, 'the oldest backfilled entries are kept');
  assert.deepEqual(log[0].tokens.added, ['t0']);
});

/*
 * --grades-only and --regrade over a log whose entries span commits made
 * since they were written. Review of 2 October 2026, round 2: a worktree pair
 * was graded against the worktree of the day it was regraded (R4), and a live
 * entry the router had graded could not be regraded at all (R3).
 */
const C = (h) => require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h }] });
function graded() {
  const { root, repo, where, revs } = repoProject({
    files: { library: { key: 'LIBKEY', id: 'libid' } },
    states: [
      { specs: { chip: C(20) }, tokens: TOKENS, index: { components: { chip: { file: 'LIBKEY' } } }, date: '2026-09-01T10:00:00Z' },
      { specs: { chip: C(24) }, tokens: TOKENS, index: { components: { chip: { file: 'LIBKEY' } } }, date: '2026-09-02T10:00:00Z' },
      { specs: { chip: C(24), tag: spec('Tag') }, tokens: TOKENS, index: { components: { chip: { file: 'LIBKEY' }, tag: { file: 'LIBKEY' } } }, date: '2026-09-03T10:00:00Z' },
    ],
  });
  // …and the worktree has moved on again since the last commit
  fs.mkdirSync(path.join(repo, 'src', 'ds', 'pill'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'src', 'ds', 'pill', 'figma.json'), JSON.stringify(spec('Pill')));
  const none = { added: [], removed: [], changed: [] };
  const log = [
    // a backfilled worktree pair, written on 1 Sep when the worktree held what revs[1] committed
    { at: '2026-09-01T12:00:00Z', file: 'LIBKEY', via: 'backfill', from: revs[0], to: 'WORKTREE', tokens: none, components: { ...none, changed: ['chip'] } },
    // a live entry the router graded at the moment, with a grade a later fix of the grader no longer gives
    { at: '2026-09-01T13:00:00Z', file: 'LIBKEY', tokens: none, components: { ...none, changed: ['chip'] },
      grade: { level: 'BREAKING', figma: 'major', code: 'major', changes: [{ rule: 'layer-removed', subject: 'chip', figma: 'major', code: 'minor', what: 'a layer removed — Icon' }] } },
    // a live entry the backfill graded against the worktree before any later commit existed
    { at: '2026-09-02T12:00:00Z', file: 'LIBKEY', tokens: none, components: { ...none, added: ['tag'] },
      grade: { level: 'BREAKING', figma: 'major', code: 'major', from: revs[1], to: 'WORKTREE', changes: [{ rule: 'component-removed', subject: 'tag', figma: 'major', code: 'major', what: 'stale' }] } },
    // a live entry nobody has graded, after the last commit
    { at: '2026-09-03T13:00:00Z', file: 'LIBKEY', tokens: none, components: { ...none, added: ['pill'] } },
  ];
  store.writeChanges(where.paths.changes, log);
  const run = (...flags) => execFileSync(process.execPath, [path.join(__dirname, 'backfill-changes.cjs'), 'demo', '--grades-only', '--write', ...flags, '--projects', path.join(root, 'projects')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return { where, revs, run, read: () => store.readChanges(where.paths.changes) };
}
const rules = (o) => (o.grade ? o.grade.changes.map((c) => `${c.rule}:${c.subject}`).sort() : []);

test('a worktree pair is graded to the first snapshot commit after its start, not to today\'s worktree', () => {
  const { run, read } = graded();
  run();
  const [wt] = read();
  assert.deepEqual(rules(wt), ['size-changed:chip'], 'the pair it drew, not the Tag and Pill added since');
});

test('a grade taken against the worktree is taken again once a later commit exists', () => {
  const { run, read, revs } = graded();
  run();
  const third = read()[2];
  assert.deepEqual(rules(third), ['component-added:tag']);
  assert.deepEqual([third.grade.from, third.grade.to], [revs[1], revs[2]], 'stamped with the commit it now ends at');
});

test('the producer stamps an after-the-fact grade with the revisions it was taken across', () => {
  const { run, read, revs } = graded();
  run();
  const fourth = read()[3];
  assert.deepEqual(rules(fourth), ['component-added:pill']);
  assert.deepEqual([fourth.grade.from, fourth.grade.to], [revs[2], 'WORKTREE'],
    'the stamp the dashboard reads to file nothing from it (breaking.mjs)');
});

// review of report bf60b4b6: a revision with no token file (at-rev reads its tokens as null) neither stops a regrade
// nor is graded; the entries beside it still are
test('--regrade over a revision with no token file goes on, and grades what it can', () => {
  const { run, read, where } = graded();
  const repo = path.dirname(path.dirname(where.paths.changes));
  const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const log = read();
  fs.rmSync(path.join(repo, 'design', 'figma.json'));
  git('add', '-A');
  execFileSync('git', ['commit', '-q', '-m', 'tokens gone'], { cwd: repo, stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_DATE: '2026-09-04T10:00:00Z', GIT_COMMITTER_DATE: '2026-09-04T10:00:00Z' } });
  store.writeChanges(where.paths.changes, [...log, { at: '2026-09-04T12:00:00Z', file: 'LIBKEY', tokens: { added: [], removed: [], changed: [] }, components: { added: ['pill'], removed: [], changed: [] } }]);
  run('--regrade');
  const after = read();
  assert.deepEqual(rules(after[2]), ['component-added:tag'], 'the entries beside it are graded');
  assert.ok(!after[4].grade, `the pair with no token file is not graded: ${JSON.stringify(after[4].grade)}`);
});

test('--regrade takes a grade the router made again, and leaves it a live grade', () => {
  const { run, read } = graded();
  run();
  assert.deepEqual(rules(read()[1]), ['layer-removed:chip'], 'without --regrade the router\'s grade stands');
  run('--regrade');
  const second = read()[1];
  assert.deepEqual(rules(second), ['size-changed:chip'], 'the grade the grader gives now');
  assert.equal(second.grade.from, undefined, 'still the router\'s entry: what it raises is filed as before');
  assert.ok(second.grade.regraded, 'and says it was regraded, and across what');
});

test('a subject two live writes touched between the same two commits keeps the grade it was given', () => {
  // The commits around Project B's 1 October entry also hold the 30 September
  // write, and both touched the sidebar: across that window the two cannot be
  // told apart, and a regrade gave each the other's changes (a removal of
  // 30 September's filed under 1 October as a fresh major).
  const { run, read, where } = graded();
  const log = read();
  const none = { added: [], removed: [], changed: [] };
  log.splice(2, 0, { at: '2026-09-01T14:00:00Z', file: 'LIBKEY', tokens: none, components: { ...none, changed: ['chip'] },
    grade: { level: 'minor', figma: 'minor', code: 'minor', changes: [{ rule: 'values-changed', subject: 'chip', figma: 'minor', code: 'minor', what: 'its values moved' }] } });
  store.writeChanges(where.paths.changes, log);
  run('--regrade');
  const [, first, second] = read();
  assert.deepEqual(rules(first), ['layer-removed:chip'], 'the router\'s grade of a shared subject stands');
  assert.deepEqual(rules(second), ['values-changed:chip'], 'on both entries');
});

test('a worktree pair regraded to its next commit says it ends there', () => {
  const { run, read, revs } = graded();
  run();
  assert.equal(read()[0].to, revs[1], 'not "WORKTREE": the grade was taken across this commit (review of 2 October 2026, round 3)');
});

test('--regrade takes the lists and notes from the replay that grades them, and no note keeps a rule its grade does not carry', () => {
  // Round 3, S2 and S12: lists from one differ and a grade from another, and
  // notes stamped by their wording. The router's entry here says a layer was
  // removed and added, the detector says the layer was renamed.
  const { run, read, where } = graded();
  const log = read();
  log[1].components.detail = { chip: [{ what: 'Layer Icon', before: 'present', after: 'removed', rule: 'layer-removed' }] };
  log[1].components.added = ['ghost'];
  store.writeChanges(where.paths.changes, log);
  run('--regrade');
  const e = read()[1];
  assert.deepEqual([e.components.added, e.components.changed], [[], ['chip']], 'the lists the replay gives');
  assert.ok(!e.components.detail.chip.some((n) => n.rule === 'layer-removed'), 'the note the replay does not give is gone');
  for (const o of read()) {
    const has = new Set(((o.grade && o.grade.changes) || []).map((x) => `${x.rule}:${x.subject}`));
    for (const [f, ns] of Object.entries((o.components && o.components.detail) || {})) for (const n of ns) if (n.rule) assert.ok(has.has(`${n.rule}:${f}`), `${o.at} ${f}: ${n.what} stamped ${n.rule}, and the grade has no such change`);
  }
});

test('a re-keyed file\'s revisions pair across its former keys', () => {
  // Project A's files moved to new keys on 29 September 2026; the index at
  // every earlier revision names the old ones, which the routing no longer
  // carries. Paired by file, every component left one key and arrived under
  // the other: 116 "new component" on 29 September (round 3, S3).
  const { root, where, revs } = repoProject({
    files: { library: { key: 'NEWKEY', id: 'libid' } },
    states: [
      { specs: { chip: C(20), tag: spec('Tag') }, tokens: TOKENS, index: { components: { chip: { file: 'OLDKEY' }, tag: { file: 'OLDKEY' } } }, date: '2026-09-01T10:00:00Z' },
      { specs: { chip: C(24), tag: spec('Tag') }, tokens: TOKENS, index: { components: { chip: { file: 'NEWKEY' }, tag: { file: 'NEWKEY' } } }, date: '2026-09-02T10:00:00Z' },
    ],
  });
  const none = { added: [], removed: [], changed: [] };
  store.writeChanges(where.paths.changes, [
    { at: '2026-09-01T12:00:00Z', file: 'libid', tokens: none, components: { ...none, changed: ['chip'] } },
  ]);
  const bin = path.join(__dirname, 'backfill-changes.cjs'), P = ['--projects', path.join(root, 'projects')];
  execFileSync(process.execPath, [bin, 'demo', '--grades-only', '--write', ...P], { stdio: 'ignore' });
  assert.deepEqual(rules(store.readChanges(where.paths.changes)[0]), ['size-changed:chip'], 'the live entry: a resize, not two components added');
  const out = path.join(root, 'pairs.json');
  execFileSync(process.execPath, [bin, 'demo', '--out', out, ...P], { stdio: 'ignore' });
  const pair = JSON.parse(fs.readFileSync(out, 'utf8')).find((e) => e.from === revs[0]);
  assert.deepEqual([pair.file, pair.components.added, pair.components.removed, pair.components.changed], ['NEWKEY', [], [], ['chip']], 'the backfilled pair: one file, one change');
});

test('tokens a live entry logged in a window are not logged again by the backfilled pair', () => {
  // Project B's 22 September token majors were said twice: under the Web
  // components pair, which carries the tokens with its first file group, and
  // under Foundations, where the router logged them (round 3, S14).
  const tok = (v) => ({ ...TOKENS, collections: { Base: { modes: ['M'], values: { M: { 'Space/4': v } } } } });
  const { root, where, revs } = repoProject({
    files: { library: [{ key: 'LIBKEY', id: 'libid' }, { key: 'VARKEY', id: 'varid' }] },
    states: [
      { specs: { chip: C(20) }, tokens: tok(4), index: { components: { chip: { file: 'LIBKEY' } } }, date: '2026-09-01T10:00:00Z' },
      { specs: { chip: C(24) }, tokens: tok(8), index: { components: { chip: { file: 'LIBKEY' } } }, date: '2026-09-02T10:00:00Z' },
    ],
  });
  const none = { added: [], removed: [], changed: [] };
  store.writeChanges(where.paths.changes, [
    { at: '2026-09-01T12:00:00Z', file: 'VARKEY', tokens: { ...none, changed: ['Space/4'] }, components: none },
    { at: '2026-09-02T10:00:00+00:00', file: 'LIBKEY', via: 'backfill', from: revs[0], to: revs[1], tokens: { ...none, changed: ['Space/4'] }, components: { ...none, changed: ['chip'] } },
  ]);
  execFileSync(process.execPath, [path.join(__dirname, 'backfill-changes.cjs'), 'demo', '--grades-only', '--regrade', '--write', '--projects', path.join(root, 'projects')], { stdio: 'ignore' });
  const [live, pair] = store.readChanges(where.paths.changes);
  assert.deepEqual(rules(live), ['token-value:tokens'], 'the live entry keeps the token change');
  assert.deepEqual([rules(pair), pair.tokens.changed], [['size-changed:chip'], []], 'the pair says it once, not again');
});

/*
 * The stored logs themselves, check-stamps.cjs: every note stamped with a rule has a graded change of that rule on its
 * subject in the same entry. It reads each project's own log, so bin/check runs it on the real projects as a warning;
 * here it runs on stand-in roots, and this suite reads no project (STAND_IN, set at the top, is a root whose one
 * project's log is stamped with no grade: a project read slipped back in goes red at once).
 */
test('the stamp check names a stamped note with no graded change as its project\'s problem, never this suite\'s red', () => {
  const script = path.join(__dirname, 'check-stamps.cjs');
  const run = (root) => spawnSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  const none = run(path.join(STAND_IN, 'sample', 'no-projects-here'));
  assert.ok(none.status === 0 && /^skip: no project is registered/m.test(none.stdout), 'no project: a skip, said: ' + none.stdout);
  const noLog = run(standIn(null));
  assert.ok(noLog.status === 0 && /^skip: no change log yet in sample/m.test(noLog.stdout), 'no log yet: said, not counted: ' + noLog.stdout);
  const good = run(standIn([{ rule: 'prop-removed', subject: 'chip' }]));
  assert.ok(good.status === 0 && /sample: 1 stamped notes, 0 with no graded change/.test(good.stdout), 'a stamp with its graded change passes: ' + good.stdout);
  const off = run(STAND_IN);
  assert.ok(off.status === 1 && /^sample 2026-10-01T10:00:00.000Z chip: "a property removed" stamped prop-removed, with no graded change/m.test(off.stdout), 'a stamp with no grade is named: ' + off.stdout);
  const unstamped = standIn([]);
  store.writeChanges(path.join(unstamped, 'sample', 'figma-design-system', 'snapshot', 'changes.json'), [{ at: '2026-10-01T10:00:00.000Z', file: 'KEY1', components: { added: [], removed: [], changed: [] } }]);
  const nothing = run(unstamped);
  assert.ok(nothing.status === 1 && /1 logs read and no stamped note in any, so nothing was compared/.test(nothing.stdout), 'logs with no stamp compared nothing: said: ' + nothing.stdout);
  const lost = standIn(null);
  fs.writeFileSync(path.join(lost, 'sample', 'figma-design-system', 'design-system-context.md'), '# Sample\n\n```json project\n{"phase": "bogus"}\n```\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'KEY1', id: 'doc1', roles: ['components'] } } }) + '\n```\n');
  const unresolved = run(lost);
  assert.ok(unresolved.status === 1 && /^sample: its layout does not resolve/m.test(unresolved.stdout), 'a layout that does not resolve is named: ' + unresolved.stdout);
});

test('a text\'s own face is named in a designer\'s words', () => {
  const of = (fontFamily, fontStyle) => ({ tokens: TOKENS, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', text: 'Hi', textStyle: 'literal', fontSize: 14, fontFamily, fontStyle }] }] }) } });
  const said = JSON.stringify(store.diff(of('Inter', 'Regular'), of('Roboto', 'Bold')).components.detail.chip);
  assert.ok(said.includes('font family') && said.includes('font style') && !/fontFamily|fontStyle/.test(said), said);
  const beside = (textCase, textDecoration, paragraphSpacing) => { const x = of('Inter', 'Regular'); x.specs.chip = require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', text: 'Hi', textStyle: 'literal', fontSize: 14, textCase, textDecoration, paragraphSpacing }] }] }); return x; };
  const also = JSON.stringify(store.diff(beside('UPPER', 'UNDERLINE', 4), beside('LOWER', 'STRIKETHROUGH', 8)).components.detail.chip);
  assert.ok(!/textCase|textDecoration|paragraphSpacing/.test(also) && also.includes('text case'), also);
});

// 2026-11-23: snapshot 0.83.0 says each layer's place among all its parent's children, hidden ones counted (`index`),
// for the contract. A layer added before it moves every later one's, and a hidden one added moves them with nothing
// drawn changed: the place is how a reader orders layers, never a change of its own, as the detector read before it.
test('a layer\'s place among its parent\'s children (index) is no change of its own', () => {
  const of = (kids) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin: '0.83.0' } }, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, children: kids }] }) } });
  const label = (index) => ({ name: 'Label', type: 'TEXT', text: 'Hi', textStyle: 'literal', index });
  const before = of([label(0)]), after = of([label(2)]);
  const g = store.grade(before, after), d = store.diff(before, after);
  assert.deepStrictEqual(rules({ grade: g }).filter((r) => r.startsWith('values-changed')), [], JSON.stringify(g.changes));
  assert.ok(!JSON.stringify(d.components.detail.chip || []).includes('index'), JSON.stringify(d.components.detail.chip));
  assert.ok(!d.components.changed.includes('chip'), JSON.stringify(d.components));
  // …and a value beside it still is
  const moved = store.grade(of([label(0)]), of([{ ...label(2), text: 'Ho' }]));
  assert.ok(rules({ grade: moved }).includes('values-changed:chip'), JSON.stringify(moved.changes));
});

// 2026-11-30: snapshot 0.100.6 records a blur's bound radius in effectLayers (`bound`) and drops a layer's `collections`
// for bindings the walk records nowhere (a text's own size, line height or spacing). A first re-snapshot by it, against
// one an older release took, grades neither as restyled; a blur bound newly under one release still is.
test('a blur\'s binding first recorded, and a collection the walk stopped naming, are no change of their own', () => {
  const of = (plugin, blur, collections, text = 'Hi') => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, effect: 'literal', effects: ['LAYER_BLUR'], effectLayers: [blur], children: [{ name: 'Label', type: 'TEXT', text, textStyle: 'literal', fontSize: 14, bindings: {}, ...(collections && { collections }) }] }] }) } });
  const plain = { type: 'LAYER_BLUR', blur: 4 }, bound = { ...plain, bound: { blur: { collection: 'Blur', name: 'Blur/4' } } };
  const values = (g) => rules({ grade: g }).filter((r) => r.startsWith('values-changed'));
  const g = store.grade(of('0.100.5', plain, { 'Font/Size': 'Type 1' }), of('0.100.6', bound, null));
  assert.deepStrictEqual(values(g), [], JSON.stringify(g.changes));
  // (each alone too)
  assert.deepStrictEqual(values(store.grade(of('0.100.5', plain, null), of('0.100.6', bound, null))), []);
  assert.deepStrictEqual(values(store.grade(of('0.100.5', plain, { 'Font/Size': 'Type 1' }), of('0.100.6', plain, null))), []);
  // (a component whose only change is a collection no longer named is not listed as changed: nothing to show)
  assert.ok(!store.diff(of('0.100.5', plain, { 'Font/Size': 'Type 1' }), of('0.100.6', plain, null)).components.changed.includes('chip'));
  // …the same blur bound newly between two snapshots of one release is a change
  assert.ok(values(store.grade(of('0.100.6', plain, null), of('0.100.6', bound, null))).includes('values-changed:chip'));
  // …and a value beside them still is
  assert.ok(values(store.grade(of('0.100.5', plain, { 'Font/Size': 'Type 1' }), of('0.100.6', bound, null, 'Ho'))).includes('values-changed:chip'));
});

// …but a name both sides name under different collections is a rebind to a same-named variable: a change, said by name,
// and the component listed as changed (review of 2026-11-30)
test('a binding moved to a same-named variable in another collection is a change, said by its name', () => {
  const of = (collections) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin: '0.100.6' } }, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, fills: ['Surface/Default'], collections }] }) } });
  const before = of({ 'Surface/Default': 'Brand A' }), after = of({ 'Surface/Default': 'Brand B' });
  const g = store.grade(before, after), d = store.diff(before, after);
  assert.ok(rules({ grade: g }).includes('values-changed:chip'), JSON.stringify(g.changes));
  assert.ok(d.components.changed.includes('chip'), JSON.stringify(d.components));
  const n = (d.components.detail.chip || []).find((x) => /variable collections/.test(x.what));
  assert.ok(n && n.before === 'Surface/Default: Brand A' && n.after === 'Surface/Default: Brand B', JSON.stringify(d.components.detail.chip));
  assert.ok(d.components.fields.chip.includes('values'), JSON.stringify(d.components.fields.chip));
});

// …and a snapshot two files fed, each stamped at or after 0.100.6 (a mixed pair): its oldest stamp is its release, so a
// blur bound newly is still a change; one file older than 0.100.6 makes it the record said longer
test('a mixed pair reads the oldest stamp among its files as its release', () => {
  const of = (stamps, blur) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin: stamps[0], sources: Object.fromEntries(stamps.map((p, i) => [`F${i}`, { file: `File ${i}`, plugin: p }])) } }, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, effect: 'literal', effects: ['LAYER_BLUR'], effectLayers: [blur] }] }) } });
  const plain = { type: 'LAYER_BLUR', blur: 4 }, bound = { ...plain, bound: { blur: { collection: 'Blur', name: 'Blur/4' } } };
  const values = (g) => rules({ grade: g }).filter((r) => r.startsWith('values-changed'));
  assert.ok(values(store.grade(of(['0.100.6', '0.101.0'], plain), of(['0.101.0'], bound))).includes('values-changed:chip'));
  assert.deepStrictEqual(values(store.grade(of(['0.100.5', '0.101.0'], plain), of(['0.101.0'], bound))), []);
});

// 2026-11-30: what a walk release began recording is no change on the first snapshot it takes (alignReleases): an
// instance's layers for a hidden, renamed or re-propped layer inside it (0.101.0), a rotation that rounds to none no
// longer recorded and a set's auto layout recorded (0.102.0); a snapshot already taken by those releases still says them
test('a walk release\'s first arrivals are no change; after it, they are', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, kids, set) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, ...(set && { set }), variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: kids }, { name: 'Type=B', type: 'COMPONENT', w: 40, h: 20, children: kids }] }) } });
  const bare = { name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: {} };
  const opened = { ...bare, overrides: ['visible'], children: [{ name: 'Glyph', type: 'VECTOR', w: 16, h: 16 }] };
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  assert.ok(quiet(of('0.100.5', [bare]), of('0.101.0', [opened])), 'an instance opened by 0.101.0 is no change from 0.100.5');
  assert.ok(!quiet(of('0.101.0', [bare]), of('0.101.0', [opened])), 'between two 0.101.0 snapshots it is one');
  const nought = { name: 'Mark', type: 'FRAME', w: 8, h: 8, rotation: 0, visual: { x: 0, y: 0, w: 8, h: 8 } }, plain = { name: 'Mark', type: 'FRAME', w: 8, h: 8 };
  assert.ok(quiet(of('0.101.0', [nought]), of('0.102.0', [plain])), 'a rotation 0 no longer recorded by 0.102.0 is no change');
  assert.ok(!quiet(of('0.102.0', [{ ...plain, rotation: 90 }]), of('0.102.0', [plain])), 'a real rotation gone is one');
  const laid = { w: 240, h: 120, layout: 'VERTICAL', pad: [20, 20, 20, 20], gap: 0, wrap: false, align: 'MIN/MIN', sizing: 'FIXED/HUG' };
  assert.ok(quiet(of('0.101.0', [plain], { w: 240, h: 120 }), of('0.102.0', [plain], laid)), 'a set\'s layout first recorded by 0.102.0 is no change');
  const moved = store.diff(of('0.102.0', [plain], laid), of('0.102.0', [plain], { ...laid, gap: 8 }));
  assert.ok(moved.components.changed.includes('chip') && JSON.stringify(moved.components.detail.chip).includes('"what":"Set"'), JSON.stringify(moved.components));
});

// 2026-11-30 (review): the arrivals are gated on the earlier side's release as knownFor reads it (olderThan): never
// between two snapshots one release took, and in a snapshot two files fed by that component's own file where the
// index names it, else the oldest file's; a mixed pair is not read as a snapshot from before releases were recorded
test('a walk release\'s arrivals: none between one release\'s snapshots, a mixed pair by the component\'s file', () => {
  const { compact } = require('./spec.cjs');
  const spec = (kids) => compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: kids }] });
  const one = (plugin, kids) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: spec(kids) } });
  const nought = { name: 'Mark', type: 'FRAME', w: 8, h: 8, rotation: 0, visual: { x: 0, y: 0, w: 8, h: 8 } };
  const g = store.grade(one('0.101.0', [nought]), one('0.101.0', [nought]));
  assert.strictEqual(g.level, null, JSON.stringify(g.changes));
  const mixed = (stamps, kids, index = true) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin: stamps.b, sources: { a: { plugin: stamps.a }, b: { plugin: stamps.b } } } }, specs: { chip: spec(kids) }, ...(index && { index: { components: { chip: { name: 'Chip', file: 'b' } } } }) });
  const glyph = (visible) => ({ name: 'Glyph', type: 'VECTOR', w: 16, h: 16, ...(visible === false && { visible: false }) });
  const opened = (kids) => ({ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: {}, overrides: ['visible'], children: kids });
  const same = store.grade(mixed({ a: '0.101.0', b: '0.102.0' }, [opened([glyph()])]), mixed({ a: '0.101.0', b: '0.102.0' }, [opened([glyph()])]));
  assert.strictEqual(same.level, null, `no layer removed invented: ${JSON.stringify(same.changes)}`);
  const hid = store.diff(mixed({ a: '0.100.5', b: '0.101.0' }, [opened([glyph(), { name: 'Dot', type: 'FRAME', w: 2, h: 2 }])]), mixed({ a: '0.100.5', b: '0.101.0' }, [opened([glyph()])]));
  assert.ok(hid.components.changed.includes('chip'), `a real change in the newer file's component is said: ${JSON.stringify(hid.components)}`);
  const unnamed = store.diff(mixed({ a: '0.100.5', b: '0.101.0' }, [{ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: {} }], false), mixed({ a: '0.101.0', b: '0.101.0' }, [opened([glyph()])], false));
  assert.ok(!unnamed.components.changed.includes('chip'), `with no index, each side's oldest file's release: ${JSON.stringify(unnamed.components)}`);
  const still = store.diff(mixed({ a: '0.100.5', b: '0.101.0' }, [{ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: {} }], false), mixed({ a: '0.100.5', b: '0.101.0' }, [opened([glyph()])], false));
  assert.ok(still.components.changed.includes('chip'), `…and where the later side's oldest is older too, nothing is taken for an arrival: ${JSON.stringify(still.components)}`);
});

// 2026-11-30 (third review): a step holds only where the component's file was walked before the release on the earlier
// side and at or past it on the later; and the live write reads the earlier side's file from the index as it stood
// before the write, so a component moved to another file is gated by the file it came from
test('a walk release\'s arrival: both sides\' releases read, and a moved component by the file it came from', () => {
  const { compact } = require('./spec.cjs');
  const nought = { name: 'Mark', type: 'FRAME', w: 8, h: 8, rotation: 0, visual: { x: 0, y: 0, w: 8, h: 8 } };
  const side = (sources) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin: sources.b, sources: Object.fromEntries(Object.entries(sources).map(([f, plugin]) => [f, { plugin }])) } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [nought] }] }) }, index: { components: { chip: { name: 'Chip', file: 'a' } } } });
  const g = store.grade(side({ a: '0.101.0', b: '0.100.5' }), side({ a: '0.101.0', b: '0.101.0' }));
  assert.strictEqual(g.level, null, `one release on the component's file both sides: ${JSON.stringify(g.changes)}`);
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'moved-')));
  const lib = (id, plugin, components) => ({ tokens: { ...TOKENS, _meta: { file: `UI ${id}`, fileId: id, snapshot: '2026-09-18', plugin }, collections: {} }, components, icons: [], iconSets: [] });
  const bare = { name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: {} };
  const opened = { ...bare, overrides: ['visible'], children: [{ name: 'Glyph', type: 'VECTOR', w: 16, h: 16 }] };
  const chip = (kid) => ({ name: 'Chip', id: '1:1', page: 'A', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20, children: [kid] }] });
  const tag = { name: 'Tag', id: '2:2', page: 'B', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 20 }] };
  const files = [['A'], ['B']];
  store.writeLibrary(lib('A', '0.100.5', [chip(bare)]), P, { ids: ['A'], files });
  store.writeLibrary(lib('B', '0.101.0', [tag]), P, { ids: ['B'], files });
  store.writeLibrary(lib('B', '0.101.0', [tag, chip(opened)]), P, { ids: ['B'], files });
  // (and each contract is written under the release that walked its file, as write.cjs reads it from the stored tokens)
  assert.match(((JSON.parse(fs.readFileSync(path.join(P.components, 'tag', 'contract.json'), 'utf8')).unstated || { gaps: [] }).gaps.find((x) => x.kind === 'walk-release') || {}).why || '', /^walked at 0\.101\.0,/);
  const last = JSON.parse(fs.readFileSync(P.changes, 'utf8')).at(-1);
  assert.ok(!(last.components.changed || []).includes('chip'), `a component moved from a 0.100.5 file to a 0.101.0 one gains no layer: ${JSON.stringify(last.components)}`);
});

// 2026-12-01 (review): two more walk releases' first arrivals are no change: an instance exposing nested instances walked
// inside with no override (0.106.0), and strokes taking room on a frame with no stroke (0.104.0); a snapshot already taken
// by those releases still says them
test('a walk release\'s arrivals: an exposing instance\'s layers (0.106.0), strokes in layout on an unstroked frame (0.104.0)', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, kids) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: kids }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const bare = { name: 'Item', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Item', props: {} };
  const walked = { ...bare, children: [{ name: 'Shortcut', type: 'INSTANCE', w: 8, h: 8, instanceOf: 'Kbd', props: {}, exposed: true }] };
  assert.ok(quiet(of('0.105.0', [bare]), of('0.106.0', [walked])), 'an exposing instance walked by 0.106.0 is no change from 0.105.0');
  assert.ok(!quiet(of('0.106.0', [bare]), of('0.106.0', [walked])), 'between two 0.106.0 snapshots it is one');
  const hid = store.diff(of('0.105.0', [{ ...bare, overrides: ['fills'], children: [{ name: 'Dot', type: 'FRAME', w: 2, h: 2 }] }]), of('0.106.0', [{ ...bare, overrides: ['fills'], children: [] }]));
  assert.ok(hid.components.changed.includes('chip'), `an instance with overrides keeps its layers: ${JSON.stringify(hid.components)}`);
  const line = { name: 'Line', type: 'FRAME', w: 40, h: 1, strokes: ['Border'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: true };
  const frame = (extra) => ({ name: 'Divider', type: 'FRAME', w: 40, h: 1, layout: 'VERTICAL', ...extra, children: [line] });
  assert.ok(quiet(of('0.103.0', [frame()]), of('0.104.0', [frame({ strokesInLayout: true })])), 'strokes in layout on an unstroked frame, first recorded by 0.104.0, is no change');
  assert.ok(!quiet(of('0.104.0', [frame()]), of('0.104.0', [frame({ strokesInLayout: true })])), 'between two 0.104.0 snapshots it is one');
  assert.ok(!quiet(of('0.103.0', [{ ...line, strokesInLayout: false }]), of('0.104.0', [line])), 'on a stroked node it was always recorded, so a change there is said');
});


// 2026-12-05 (F4c): 0.114.0 records a text's decoration face, indent, wrap and hanging settings; a 0.113 snapshot re-taken
// by 0.114.0 says none of them as added
test('a walk release\'s arrival: a text\'s decoration face, indent, wrap and hanging settings (0.114.0)', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, text) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', w: 20, h: 12, text: 'Hi', textStyle: 'literal', textDecoration: 'UNDERLINE', ...text }] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const face = { textDecorationStyle: 'WAVY', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false, paragraphIndent: 12, textWrapStyle: 'BALANCE', hangingPunctuation: true, hangingList: true };
  assert.ok(quiet(of('0.113.0', {}), of('0.114.0', face)), 'a face first recorded by 0.114.0 is no change from 0.113.0');
  assert.ok(!quiet(of('0.114.0', {}), of('0.114.0', face)), 'between two 0.114.0 snapshots it is one');
});

// 2026-12-12 (S2 F46): 0.138.0 records a list-spaced text's list type; a 0.137 snapshot re-taken by 0.138.0 says it not
// as added
test('a walk release\'s arrival: a list-spaced text\'s list type (0.138.0)', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, text) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', w: 20, h: 12, text: 'Hi', textStyle: 'literal', listSpacing: 8, ...text }] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  assert.ok(quiet(of('0.137.0', {}), of('0.138.0', { listType: 'NONE' })), 'a list type first recorded by 0.138.0 is no change from 0.137.0');
  assert.ok(!quiet(of('0.138.0', { listType: 'NONE' }), of('0.138.0', { listType: 'UNORDERED' })), 'between two 0.138.0 snapshots it is one');
});

// 2026-12-23: 0.151.0 records every override of an instance, where the walk kept the first eight, and an alias's target
test('a walk release\'s arrival: an instance\'s overrides past the eighth, and where an alias leads (0.151.0)', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, overrides) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Row', type: 'INSTANCE', w: 20, h: 12, instanceOf: 'Row', props: {}, overrides, children: [] }] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const eight = Array(8).fill('fills'), nine = [...eight, 'strokes'];
  assert.ok(quiet(of('0.150.1', eight), of('0.151.0', nine)), 'a ninth override first recorded by 0.151.0 is no change from 0.150.1');
  assert.ok(!quiet(of('0.151.0', eight), of('0.151.0', nine)), 'between two 0.151.0 snapshots it is one');
  assert.ok(!quiet(of('0.150.1', eight.slice(1)), of('0.151.0', eight)), 'an eighth where the earlier walk recorded seven was no cut: a change');
  assert.ok(!quiet(of('0.150.1', eight), of('0.151.0', ['opacity', ...nine])), 'eight that are not the later list\'s first are a change');
  const led = (aliasTo) => ({ tokens: { ...TOKENS, collections: { Theme: { modes: ['A'], values: { A: { bg: 1 } }, alias: { A: { bg: 'g' } }, ...(aliasTo && { aliasTo }) } } }, specs: {} });
  assert.strictEqual(store.grade(led(), led({ A: { bg: { id: 'v', collection: 'Ramp', collectionId: 'c', modeId: 'm' } } })).level, null, 'where an alias leads, first recorded, is no change');
});

// 2026-12-07: 0.122.0 keeps a vector's paths up to 12 000 characters (1 000 before); a 0.118 snapshot re-taken by 0.122.0
// says none of the paths it could not keep as added, and one past the old cap that changes is still said
test('a walk release\'s arrival: a vector\'s paths past the old cap (0.122.0)', () => {
  const { compact } = require('./spec.cjs');
  const of = (plugin, vec) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Mark', type: 'VECTOR', w: 16, h: 16, outline: 'abcd1234', ...vec }] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const long = { paths: [{ windingRule: 'NONZERO', data: 'M 0 0' + ' L 1.25 2.5'.repeat(200) + ' Z' }] };
  const small = { paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 0 L 8 8 Z' }] };
  assert.ok(quiet(of('0.118.1', {}), of('0.122.0', long)), 'paths past the old cap, first kept by 0.122.0, are no change from 0.118.1');
  assert.ok(!quiet(of('0.122.0', {}), of('0.122.0', long)), 'between two 0.122.0 snapshots they are one');
  // (the case a stored library meets: another vector's short paths make the field known on both sides)
  const two = (plugin, vec) => { const x = of(plugin, vec); x.specs.chip = compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Mark', type: 'VECTOR', w: 16, h: 16, outline: 'abcd1234', ...vec }, { name: 'Dot', type: 'VECTOR', w: 8, h: 8, outline: 'ef567890', ...small }] }] }); return x; };
  assert.ok(quiet(two('0.118.1', {}), two('0.122.0', long)), 'beside a vector whose short paths were always kept, the long ones are still no change');
  assert.ok(!quiet(two('0.118.1', {}), two('0.122.0', { paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 4 0 Z' }] })), 'a short path where none was, under the old cap, is said');
});

// 2026-12-07: 0.108.0 records a set's own stroke, minimum and maximum, and no longer reads a plugin's data as an override;
// a 0.107 snapshot re-taken by 0.116.0 (one library's: 125 components said restyled) says neither as changed
test('a walk release\'s arrival: a set\'s own stroke and a plugin\'s data (0.108.0)', () => {
  const { compact } = require('./spec.cjs');
  const icon = (ov, kids) => ({ name: 'Icon', type: 'INSTANCE', w: 24, h: 24, instanceOf: 'Star', props: {}, ...(ov && { overrides: ov }), ...(kids && { children: [{ name: 'Glyph', type: 'VECTOR', w: 20, h: 20 }] }) });
  const of = (plugin, set, ic) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: { ...compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [ic] }] }), set } } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const plain = { w: 120, h: 40 }, stroked = { ...plain, strokes: ['#9747ff'], strokeSides: 1, strokeAlign: 'INSIDE', strokesInLayout: false, minWidth: 10 };
  assert.ok(quiet(of('0.107.0', plain, icon()), of('0.108.0', stroked, icon())), 'a set\'s stroke first recorded by 0.108.0 is no change from 0.107.0');
  assert.ok(!quiet(of('0.108.0', plain, icon()), of('0.108.0', stroked, icon())), 'between two 0.108.0 snapshots it is one');
  assert.ok(!quiet(of('0.107.0', { ...plain, strokes: ['#000000'] }, icon()), of('0.108.0', stroked, icon())), 'a stroke the earlier set recorded is still compared');
  assert.ok(quiet(of('0.107.0', plain, icon(['fills,pluginData', 'fills'])), of('0.116.0', plain, icon(['fills', 'fills']))), 'pluginData out of an instance\'s overrides is no change');
  assert.ok(quiet(of('0.107.0', plain, icon(['name,pluginData'], true)), of('0.116.0', plain, icon())), '…and an instance walked only for it, its layers too');
  assert.ok(!quiet(of('0.108.0', plain, icon(['name,pluginData'], true)), of('0.116.0', plain, icon())), 'between two 0.108.0+ snapshots a change is said');
  assert.ok(!quiet(of('0.107.0', plain, icon(['fills,pluginData'], true)), of('0.116.0', plain, icon(['fills,opacity'], true))), 'an override the later gained is still said');
  assert.ok(quiet(of('0.107.0', plain, icon(['name,pluginData', 'fillStyleId,fills'], true)), of('0.116.0', plain, icon(['fillStyleId,fills'], true))), '…an own entry that held only the data beside its name is no change where the later dropped it');
  assert.ok(!quiet(of('0.107.0', plain, icon(['name', 'fillStyleId,fills'], true)), of('0.116.0', plain, icon(['fillStyleId,fills'], true))), '…one that never held the data still is');
  assert.ok(!quiet(of('0.107.0', plain, icon(['pluginData', 'visible'], true)), of('0.116.0', plain, icon())), '…and a layer\'s own entry beside one that held only the data is said, the later recording none (review round 1)');
});

// 2026-12-07: Figma writes one description's markdown differently in its desktop app and its cloud, and hands an
// instance's props in another order; one library's re-snapshot through the cloud said 47 descriptions and 2 carousels changed
test('a description written differently by Figma, and an instance\'s props in another order, are no change', () => {
  const { compact } = require('./spec.cjs');
  const of = (description, props) => ({ tokens: TOKENS, specs: { chip: { ...compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Item', type: 'INSTANCE', w: 8, h: 8, instanceOf: 'Item', props }] }] }), description } } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const p = { Label: 'A', 'Show icon': false };
  assert.ok(quiet(of('Use it.\n\n- One\n- Two  and more', p), of('Use it. \n\n1. One\n2. Two and more\n\n', p)), 'list markers, space runs and closing blank lines');
  assert.ok(!quiet(of('Use it.\n\n- One', p), of('Use it.\n\n- Once', p)), 'a word is a change');
  assert.ok(!quiet(of('Use it. One', p), of('Use it.\nOne', p)), 'a line break is a change');
  assert.ok(quiet(of('x', p), of('x', { 'Show icon': false, Label: 'A' })), 'an instance\'s props in another order');
  assert.ok(!quiet(of('x', p), of('x', { 'Show icon': true, Label: 'A' })), 'a prop\'s value is a change');
  assert.ok(!quiet(of('2026. was a year', p), of('2027. was a year', p)), 'a year opening a line is a word (review round 1)');
  assert.ok(!quiet(of('- a\n  - b', p), of('- a\n    - b', p)), 'a nested item\'s depth is a change');
  // (review round 1: a second variant stored as a delta, and a description said otherwise beside a layer moved in place)
  const two = (description, props, at) => ({ tokens: TOKENS, specs: { chip: { ...compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Dot', type: 'FRAME', w: 2, h: 2, index: 0 }, { name: 'Item', type: 'INSTANCE', w: 8, h: 8, instanceOf: 'Item', props: { Label: 'B', 'Show icon': true } }] }, { name: 'Type=B', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Dot', type: 'FRAME', w: 2, h: 2, index: at }, { name: 'Item', type: 'INSTANCE', w: 8, h: 8, instanceOf: 'Item', props }] }] }), description } } });
  assert.ok(quiet(two('x', p, 0), two('x', { 'Show icon': false, Label: 'A' }, 0)), 'props in another order in a variant stored as a delta');
  assert.ok(quiet(two('- a', p, 0), two('1. a', p, 1)), 'a description said otherwise beside a layer\'s place moved');
});

// 2026-12-07: 0.115.0 records, in a flipped tree, the nested instances its component exposes (Figma says so only on the
// component's own layer); a 0.114 snapshot re-taken by 0.115.0 says none of them as changed, and an unflipped one still does
test('a walk release\'s arrival: a flipped tree\'s exposed instances (0.115.0)', () => {
  const { compact } = require('./spec.cjs');
  const fab = (exposed) => ({ name: 'FAB', type: 'INSTANCE', w: 56, h: 56, instanceOf: 'FAB', props: {}, ...(exposed && { exposed: true }) });
  const of = (plugin, base, flip) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { rail: compact({ name: 'Rail', id: '1:1', props: { 'Show Menu': 'BOOLEAN' },
    variants: [{ name: 'Items=3', type: 'COMPONENT', w: 80, h: 400, children: [fab(base)] }, { name: 'Items=3, Show Menu=False', type: 'FRAME', w: 80, h: 400, children: [fab(flip)] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('rail'); };
  assert.ok(quiet(of('0.114.1', true, false), of('0.115.0', true, true)), 'a flipped tree\'s exposure first recorded by 0.115.0 is no change from 0.114.1');
  assert.ok(!quiet(of('0.115.0', true, false), of('0.115.0', true, true)), 'between two 0.115.0 snapshots it is one');
  assert.ok(!quiet(of('0.114.1', false, false), of('0.115.0', true, true)), 'an unflipped variant\'s exposure is still one');
  assert.ok(quiet(of('0.114.1', true, true), of('0.115.0', true, true)), 'one the earlier already recorded (deep in a nested instance, before 0.115.0) stays, no change (review round 1)');
});

// 2026-12-08 (report 620b9a28): 0.121.0 walks inside an instance whose props flip more than one boolean, override or none;
// a 0.120 snapshot re-taken by 0.121.0 says none of its layers as added, and one already walked before stays as it was
test('a walk release\'s arrival: an instance flipping several booleans (0.121.0)', () => {
  const { compact } = require('./spec.cjs');
  const row = (kids, ov) => ({ name: 'Row', type: 'INSTANCE', w: 200, h: 40, instanceOf: 'Row', props: { 'Show avatar': true, 'Show caption': true }, ...(ov && { overrides: ov }), ...(kids && { children: [{ name: 'Content', type: 'FRAME', w: 200, h: kids }] }) });
  const of = (plugin, r) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { menu: compact({ name: 'Menu', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 200, h: 80, children: [r] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('menu'); };
  assert.ok(quiet(of('0.120.0', row()), of('0.121.0', row(40))), 'layers first recorded by 0.121.0 are no change from 0.120.0');
  assert.ok(!quiet(of('0.121.0', row()), of('0.121.0', row(40))), 'between two 0.121.0 snapshots they are one');
  assert.ok(!quiet(of('0.120.0', row(30, ['fills'])), of('0.121.0', row(40, ['fills']))), 'an overridden instance walked before still says its change');
});

// 2026-12-10: 0.130.0 walks inside an instance holding a nested instance of another variant than its main's copy, which no
// override lists; a 0.129 snapshot re-taken by 0.130.0 says none of its layers as added
test('a walk release\'s arrival: an instance holding another variant than its main\'s copy (0.130.0)', () => {
  const { compact } = require('./spec.cjs');
  const menu = (kids, ov) => ({ name: 'Menu', type: 'INSTANCE', w: 200, h: 80, instanceOf: 'Menu', ...(ov && { overrides: ov }), ...(kids && { children: [{ name: 'Item', type: 'INSTANCE', instanceOf: 'Item / Type=Multi', w: 200, h: kids }] }) });
  const of = (plugin, r) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { dropdown: compact({ name: 'Dropdown', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 200, h: 120, children: [r] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('dropdown'); };
  assert.ok(quiet(of('0.129.0', menu()), of('0.130.0', menu(40))), 'layers first recorded by 0.130.0 are no change from 0.129.0');
  assert.ok(!quiet(of('0.130.0', menu()), of('0.130.0', menu(40))), 'between two 0.130.0 snapshots they are one');
  assert.ok(!quiet(of('0.129.0', menu(30, ['fills'])), of('0.130.0', menu(40, ['fills']))), 'an overridden instance walked before still says its change');
});

// 2026-12-12: 0.135.0 records beside what a walk said the ids, keys and settings a translator had to guess: each layer's
// id, its modes' ids, its swaps' keys, its export settings and an instance's scale factor, a shadow's blend mode and
// showing behind, a set's fills, dash, corners and every binding of its own, a spec's table of variables and its swaps'
// defaults, and a style's binding's ids; a 0.133 snapshot re-taken by 0.135.0 says none of them as changed
test('a walk release\'s arrival: ids, keys and settings recorded beside the names (0.135.0)', () => {
  const { compact } = require('./spec.cjs');
  const shadow = (extra) => ({ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000033', ...extra });
  const kid = (extra = {}, fx = {}) => ({ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', props: { Glyph: 'Star' }, effect: 'literal', effects: ['DROP_SHADOW'], effectLayers: [shadow(fx)], ...extra });
  const newer = { id: 'I1:2;3:4', modeIds: { 'c:1': 'm:1' }, swaps: { Glyph: { id: '9:2', key: 'k' } }, exports: [{ format: 'SVG' }], scaleFactor: 1.5 };
  const of = (plugin, k, set, top = {}) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { chip: { ...compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [k] }] }), set, ...top } } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('chip'); };
  const plain = { w: 120, h: 40, bindings: { strokeWeight: ['B', 'B', 'B', 'B'] } }, looked = { ...plain, fills: ['Surface'], dashed: [10, 5], radius: 5, bindings: { strokeWeight: ['B', 'B', 'B', 'B'], radius: 'R' } };
  const tables = { variables: { Surface: { id: 'v:1', key: 'k1', collectionId: 'c:1' } }, swapDefaults: { Glyph: { name: 'Icon', id: '9:2' } } };
  assert.ok(quiet(of('0.133.0', kid(), plain), of('0.135.0', kid(newer, { blendMode: 'NORMAL', showShadowBehindNode: false }), looked, tables)), 'all of it first recorded by 0.135.0 is no change from 0.133.0');
  assert.ok(!quiet(of('0.135.0', kid(), plain), of('0.135.0', kid({}, { blendMode: 'MULTIPLY' }), plain)), 'between two 0.135.0 snapshots a shadow\'s blend mode is a change');
  assert.ok(!quiet(of('0.135.0', kid(), plain), of('0.135.0', kid(), looked)), '…and a set\'s fills');
  assert.ok(!quiet(of('0.133.0', kid(), { ...plain, radius: 4 }), of('0.135.0', kid(), looked)), 'a field the earlier set recorded is still compared');
  // a style's binding with its ids, and an effect style's shadow with its blend mode, are no style changed
  const styles = (bound, layer) => ({ ...TOKENS, textStyles: [{ name: 'Body', key: 's1', size: 16, bound }], effects: [{ name: 'Raised', key: 'e1', layers: [layer] }] });
  const facts = store.diff({ tokens: styles({ fontSize: { collection: 'Type', name: 'Size/16' } }, shadow()), specs: {} }, { tokens: styles({ fontSize: { collection: 'Type', name: 'Size/16', id: 'v:9', key: 'k9', collectionId: 'c:9' } }, shadow({ blendMode: 'NORMAL', showShadowBehindNode: false })), specs: {} });
  assert.ok(!JSON.stringify(facts).includes('style-changed') && !JSON.stringify(facts).includes('Raised'), `a style's ids and a shadow's blend mode first recorded are no style changed: ${JSON.stringify(facts.tokens || facts).slice(0, 400)}`);
  const moved = store.diff({ tokens: styles({ fontSize: { collection: 'Type', name: 'Size/16', id: 'v:9' } }, shadow({ blendMode: 'NORMAL' })), specs: {} }, { tokens: styles({ fontSize: { collection: 'Type', name: 'Size/16', id: 'v:8' } }, shadow({ blendMode: 'MULTIPLY' })), specs: {} });
  assert.ok(JSON.stringify(moved).includes('Body') && JSON.stringify(moved).includes('Raised'), `…both recorded and changed, each is: ${JSON.stringify(moved).slice(0, 400)}`);
});

// 2026-12-12: DEFAULTS_RELEASE (spec.cjs) records a text property's default and the slot layers each slot property is; a
// 0.135 snapshot re-taken by it says neither as changed, and between two of its snapshots each is one
test('a walk release\'s arrival: a text default and a slot\'s layers (DEFAULTS_RELEASE)', () => {
  const { compact, DEFAULTS_RELEASE: R } = require('./spec.cjs');
  const of = (plugin, extra = {}, slot = {}) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { panel: { ...compact({ name: 'Panel', id: '1:1', props: { Label: 'TEXT', Content: 'SLOT' }, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Content', type: 'SLOT', w: 40, h: 20 }] }] }), slots: { Content: { description: '', ...slot } }, ...extra } } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('panel'); };
  const now = { textDefaults: { Label: 'Go' } }, layers = { layers: [['Content']] };
  assert.ok(quiet(of('0.135.0'), of(R, now, layers)), 'a text default and a slot\'s layers first recorded by the release are no change from 0.135.0');
  assert.ok(!quiet(of(R, now, layers), of(R, now, { layers: [['Body']] })), 'between two of its snapshots a slot\'s layers are a change');
  assert.ok(!quiet(of(R, now, layers), of(R, { textDefaults: { Label: 'Continue' } }, layers)), '…and a text default');
  assert.ok(!quiet(of('0.135.0', {}, { description: 'a' }), of(R, now, { description: 'b', ...layers })), 'a slot field the earlier walk recorded is still compared');
  assert.ok(store.ARRIVALS.includes(R), 'the release is an arrival: a contract carries what it records, so a library walked before it is behind');
});

// 2026-12-08: 0.124.0 walks inside an instance whose main lives in another library, override or none; a 0.123 snapshot
// re-taken by 0.124.0 says none of its layers as added
test('a walk release\'s arrival: an instance of another library\'s component (0.124.0)', () => {
  const { compact } = require('./spec.cjs');
  const flag = (kids, ov, mark = !ov) => ({ name: 'Flag', type: 'INSTANCE', w: 24, h: 16, instanceOf: 'Flag', ...(ov && { overrides: ov }), ...(kids && { children: [{ name: 'Icon', type: 'FRAME', w: kids, h: 16 }], ...(mark && { foreign: true }) }) });
  const of = (plugin, r) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { picker: compact({ name: 'Picker', id: '1:1', props: {}, variants: [{ name: 'Type=A', type: 'COMPONENT', w: 200, h: 40, children: [r] }] }) } });
  const quiet = (before, after) => { const g = store.grade(before, after), d = store.diff(before, after); return g.level === null && !d.components.changed.includes('picker'); };
  assert.ok(quiet(of('0.123.0', flag()), of('0.124.0', flag(24))), 'layers first recorded by 0.124.0 are no change from 0.123.0');
  assert.ok(!quiet(of('0.124.0', flag()), of('0.124.0', flag(24))), 'between two 0.124.0 snapshots they are one');
  assert.ok(!quiet(of('0.123.0', flag(20, ['fills'])), of('0.124.0', flag(24, ['fills']))), 'an overridden instance walked before still says its change');
  assert.ok(!quiet(of('0.123.0', flag()), of('0.124.0', flag(24, null, false))), 'one not marked foreign (a flip walked it, an earlier release missed it) is a change');
});

// 2026-12-04 (report bf60b4b6): 0.111.0 walks a flipped tree live, no longer through a detach, which gave its nested
// instances size and name overrides their component's layers do not hold, and the walk went inside for them; one
// library's first 0.111.0 snapshot graded nine components breaking for layers removed that Figma never changed. Across
// such a pair the flipped trees' vanished nested layers and overrides are the record changing, and the log says so; a
// layer removed from an unflipped variant, or from a flipped tree between two live walks, is still breaking.
test('a walk release\'s arrival: flipped trees read live (0.111.0) lose detach-made layers with no change, nothing else', () => {
  const { compact } = require('./spec.cjs');
  const box = { name: 'Box', type: 'FRAME', w: 16, h: 16 };
  const check = (overrides, kids) => ({ name: 'Checkbox', type: 'INSTANCE', w: 24, h: 24, instanceOf: 'Checkbox', props: {}, ...(overrides && { overrides }), ...(kids && { children: kids }) });
  const of = (plugin, base, flip) => ({ tokens: { ...TOKENS, _meta: { ...TOKENS._meta, plugin } }, specs: { field: compact({ name: 'Checkbox field', id: '1:1', props: { 'Show description': 'BOOLEAN' },
    variants: [{ name: 'State=Rest', type: 'COMPONENT', w: 300, h: 24, children: base }, { name: 'State=Rest, Show description=True', type: 'FRAME', w: 300, h: 40, children: flip }] }) } });
  const detached = [check(['height,name,width', 'fills'], [box])], live = [check(['fills'], [box])], bare = [check()], plain = [check()];
  const g = store.grade(of('0.110.0', plain, [check(['height,width'], [box])]), of('0.111.0', plain, bare));
  assert.strictEqual(g.level, null, `a detach's layers gone from a flipped tree are no change: ${JSON.stringify(g.changes)}`);
  const kept = store.grade(of('0.110.0', plain, detached), of('0.111.0', plain, live));
  assert.strictEqual(kept.level, null, `…nor a detach's overrides beside one the component holds: ${JSON.stringify(kept.changes)}`);
  const said = store.diff(of('0.110.0', [check(), { name: 'Hint', type: 'TEXT', w: 10, h: 10 }], detached), of('0.111.0', [check(), { name: 'Hint', type: 'TEXT', w: 12, h: 10 }], live));
  assert.ok(JSON.stringify(said.components.detail.field || []).includes('read through a detach'), `the log says why: ${JSON.stringify(said.components)}`);
  const unflipped = store.grade(of('0.110.0', [check(['fills'], [box])], bare), of('0.111.0', [check(['fills'], [])], bare));
  assert.strictEqual(unflipped.level, 'BREAKING', `a layer removed from an unflipped variant is breaking: ${JSON.stringify(unflipped.changes)}`);
  const newer = store.grade(of('0.111.0', plain, [check(['fills'], [box])]), of('0.112.0', plain, bare));
  assert.strictEqual(newer.level, 'BREAKING', `between two live walks a flipped tree's layer removed is breaking: ${JSON.stringify(newer.changes)}`);
  const gained = store.grade(of('0.110.0', plain, [check(['fills'], [box])]), of('0.111.0', plain, [check(['fills', 'strokes'], [])]));
  assert.strictEqual(gained.level, 'BREAKING', `an override the later side gained is never taken for the record: ${JSON.stringify(gained.changes)}`);
});

test('a retake that only adds digits to a size or a point is no change; a hundredth-scale move is one (0.127.0 stores six decimals)', () => {
  const of = (w, x, kidW) => ({ tokens: TOKENS, specs: { chip: require('./spec.cjs').compact({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w, h: 20, children: [{ name: 'Label', type: 'FRAME', w: kidW, h: 12, x, y: 4 }] }] }) } });
  const same = store.grade(of(33.78, 18.66, 10), of(33.7768, 18.6640625, 10.001));
  assert.equal(same.changes.length, 0, `digits only: ${JSON.stringify(same.changes)}`);
  const moved = store.grade(of(33.78, 18.66, 10), of(33.7, 18.66, 10));
  assert.ok(moved.changes.some((c) => c.rule === 'size-changed'), `33.78 to 33.70 is a resize: ${JSON.stringify(moved.changes)}`);
  const shifted = store.grade(of(33.78, 18.66, 10), of(33.78, 18.7, 10));
  assert.ok(shifted.changes.length > 0, 'a point 0.04 off is a change');
});
