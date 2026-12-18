#!/usr/bin/env node
// integrate-read.mjs on a made-up toolkit tree whose eval.mjs prints set counts, a made-up project and base logs: each
// component's count held to its base, a rise (or no count now, other combinations, a failed step) exit 1, a base that
// cannot be compared exit 2, and --bisect naming the commit that first rose.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { differ, compare, readAt, specsOf, baseProblems } from './integrate-read.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-integrate-read-')));
let n = 0; const ok = (name, cond, more = '') => { n++; assert.ok(cond, `${name}${more ? `\n${more}` : ''}`); };
const git = (dir, ...a) => { const r = spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const said = (c, k, at = 2) => `${c}: ${c}: 2 props, 3 elements, 1 variant layers; self-check nothing left unread to check; 0 tie(s); against Figma at ${at} combinations: 4 same token, 0 same on screen, ${k} differ; props 1 of 1 without a finding`;

// differ: the component's own first line, never a neighbour whose name it starts or a regex in its name
{ const log = [said('tag-x', 9), said('tag', 3), said('tag', 7), said('a.b', 1)].join('\n');
  ok('differ: the component\'s first line, its whole name, and its combinations', differ(log, 'tag').n === 3 && differ(log, 'tag').at === 2 && differ(log, 'tag-x').n === 9);
  ok('differ: a name read literally, not as a pattern', differ(log, 'a.b').n === 1 && differ(log, 'aXb') === null);
  ok('differ: none in the log is null', differ(log, 'gone') === null && differ('', 'tag') === null); }

// compare: a rise, a fall, no base ("?", holds nothing) and no count now (a rise)
{ const base = { self: said('a', 2) + '\n' + said('b', 5), second: said('a', 1) };
  const now = { self: said('a', 3) + '\n' + said('b', 4) + '\n' + said('c', 1), second: said('a', 1) + '\n' + said('c', 0) };
  const rows = compare('p', ['a', 'b', 'c'], (l) => base[l], (l) => now[l]);
  const r = (c, leg) => rows.find((x) => x.component === c && x.leg === leg);
  ok('compare: a count above its base rose', r('a', 'self').rose && r('a', 'self').before === 2 && r('a', 'self').after === 3);
  ok('compare: equal or fewer did not', !r('a', 'second').rose && !r('b', 'self').rose);
  ok('compare: no base holds nothing', r('c', 'self').before === null && !r('c', 'self').rose);
  ok('compare: no count now is a rise', r('b', 'second').after === null && r('b', 'second').rose);
  const fewer = compare('p', ['a'], () => said('a', 5, 4), () => said('a', 2, 3))[0];
  ok('compare: a count at another number of combinations is a rise, however it moved', fewer.rose && JSON.stringify(fewer.at) === '[4,3]');
  ok('compare: a failed step makes each row a rise', compare('p', ['a'], () => said('a', 5), () => said('a', 2), 'derive').every((x) => x.rose && x.failed === 'derive')); }
ok('specsOf: <project>=<component,…>', JSON.stringify(specsOf(['p=a,b', 'q=c'])) === JSON.stringify([{ project: 'p', components: ['a', 'b'] }, { project: 'q', components: ['c'] }]));

// a made-up toolkit tree: its derive and tokens do nothing, its eval prints the counts in counts.json for the leg asked
const tree = path.join(tmp, 'tree');
fs.mkdirSync(path.join(tree, 'tools', 'component-contract'), { recursive: true }); fs.mkdirSync(path.join(tree, 'tools', 'tokens'), { recursive: true });
fs.writeFileSync(path.join(tree, 'tools', 'component-contract', 'write.cjs'), 'process.exit(0)\n');
fs.writeFileSync(path.join(tree, 'tools', 'tokens', 'build.mjs'), 'process.exit(0)\n');
fs.writeFileSync(path.join(tree, 'tools', 'component-contract', 'eval.mjs'), `import fs from 'node:fs';
const a = process.argv.slice(2), leg = a.includes('--self') ? 'self' : 'second', counts = JSON.parse(fs.readFileSync(new URL('../../counts.json', import.meta.url), 'utf8'))[leg];
if (!process.env.TOOLKIT_PROJECTS_ROOT) process.exit(3);
const comps = a.filter((x, i) => !x.startsWith('-') && !['--project', '--jobs'].includes(a[i - 1]));
for (const c of comps) if (c in counts) console.log(\`\${c}: \${c}: against Figma at 2 combinations: 0 same token, 0 same on screen, \${counts[c]} differ\`);
`);
const counts = (self, second) => { fs.writeFileSync(path.join(tree, 'counts.json'), JSON.stringify({ self, second })); git(tree, 'add', '-A'); git(tree, 'commit', '-q', '-m', `counts ${JSON.stringify(self)}`); return git(tree, 'rev-parse', 'HEAD'); };
git(tmp, 'init', '-q', tree);
const c0 = counts({ btn: 4, tile: 2 }, { btn: 1, tile: 0 });

// the base logs, as a measure leaves them
const base = path.join(tmp, 'base'); fs.mkdirSync(base);
fs.writeFileSync(path.join(base, 'lib-z-selftwice.log'), [said('btn', 4), said('tile', 2), said('btn', 9)].join('\n'));
fs.writeFileSync(path.join(base, 'lib-z-second.log'), [said('btn', 1), said('tile', 0)].join('\n'));
ok('baseProblems: none where each leg has a log and each component a count', baseProblems(base, [{ project: 'lib-z', components: ['btn', 'tile'] }]).length === 0);
{ const lacks = baseProblems(base, [{ project: 'lib-z', components: ['btn', 'gone'] }, { project: 'lib-y', components: ['btn'] }]);
  ok('baseProblems: a component without a count, a project without logs', lacks.some((l) => /no self count for gone/.test(l)) && lacks.some((l) => /no lib-y-second\.log/.test(l)) && lacks.some((l) => /no lib-y-self\.log or lib-y-selftwice\.log/.test(l)), lacks.join('\n')); }

// readAt with a stand-in copy: the steps run from the tree under the copy's root, logs kept per sha
{ const out = path.join(tmp, 'out-a'), copies = [], lines = [];
  const copy = (label, { into }) => { copies.push([label, into]); fs.mkdirSync(path.join(into, label, 'home'), { recursive: true }); fs.writeFileSync(path.join(into, label, 'snapshot.config.json'), JSON.stringify({ toolkitPin: 'a'.repeat(40), other: 1 })); return { dest: path.join(into, label), at: () => path.join(into, label, 'home') }; }; // not-shared: into is the run's folder under the temp out
  const got = readAt(tree, [{ project: 'lib-z', components: ['btn', 'tile'] }], { base, out, copy, home: () => '/real/home', say: (l) => lines.push(l) });
  const sha = c0.slice(0, got.sha.length);
  ok('readAt: copied into the run\'s own folder under its sha', copies.length === 1 && copies[0][1] === path.join(out, got.sha, 'root') && got.sha === sha, JSON.stringify(copies));
  ok('readAt: "<sha> <project> <component> <leg> before → after", no rise at the base\'s counts', lines.includes(`${sha} lib-z btn self 4 → 4`) && lines.includes(`${sha} lib-z tile second 0 → 0`) && !got.rows.some((r) => r.rose), lines.join('\n'));
  ok('readAt: each step\'s log kept', ['derive', 'tokens', 'self', 'second'].every((s) => fs.existsSync(path.join(out, got.sha, `lib-z-${s}.log`))));
  const cfg = JSON.parse(fs.readFileSync(path.join(out, got.sha, 'root', 'lib-z', 'snapshot.config.json'), 'utf8'));
  ok('readAt: the copy\'s toolkit pin cleared, the rest kept, so the tree\'s own token build runs', !cfg.toolkitPin && cfg.other === 1, JSON.stringify(cfg));
  const said2 = [], run = (bin, args, o) => (args[0].endsWith('write.cjs') ? { status: 1, stdout: '', stderr: 'broken' } : spawnSync(bin, args, o));
  const bad = readAt(tree, [{ project: 'lib-z', components: ['btn'] }], { base, out: path.join(tmp, 'out-b'), copy, home: () => '/real/home', run, say: (l) => said2.push(l) });
  ok('readAt: a failed derive is said and makes its rows a rise, never a "no rise" over the copy\'s old contracts', bad.rows.every((r) => r.rose) && said2.some((l) => / lib-z derive: exit 1 /.test(l)) && said2.some((l) => / lib-z btn self 4 → 4 \(derive failed\)$/.test(l)), said2.join('\n')); }

// the CLI on a real trial copy of a made-up project: a rise exits 1, and --bisect names the commit that first rose
const root = path.join(tmp, 'projects');
const proj = path.join(root, 'lib-z');
fs.mkdirSync(path.join(proj, 'figma-design-system', 'snapshot', 'components'), { recursive: true });
fs.writeFileSync(path.join(proj, 'figma-design-system', 'design-system-context.md'), '# context\n');
fs.writeFileSync(path.join(proj, 'figma-design-system', 'snapshot', 'components', '.keep'), '');
git(tmp, 'init', '-q', proj); git(proj, 'add', '-A'); git(proj, 'commit', '-q', '-m', 'project');
const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'integrate-read.mjs'), '--tree', tree, '--base', base, '--root', root, '--out', path.join(tmp, 'runs'), ...a, ...(a.some((x) => x.includes('=')) ? [] : ['lib-z=btn,tile'])], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
const nobase = cli('lib-z=btn,gone');
ok('CLI: a base without a count for a component is refused before reading, exit 2', nobase.status === 2 && /no self count for gone/.test(nobase.stderr) && !fs.existsSync(path.join(tmp, 'runs')), nobase.stdout + nobase.stderr);
const same = cli();
ok('CLI: no rise exits 0', same.status === 0 && / lib-z btn self 4 → 4$/m.test(same.stdout), same.stdout + same.stderr);
ok('CLI: the trial copy kept per run', fs.readdirSync(path.join(tmp, 'runs')).length === 1 && fs.existsSync(path.join(tmp, 'runs', fs.readdirSync(path.join(tmp, 'runs'))[0], c0.slice(0, 7), 'root', 'lib-z', 'figma-design-system', 'design-system-context.md')), same.stdout);
const c1 = counts({ btn: 3, tile: 2 }, { btn: 1, tile: 0 });
const c2 = counts({ btn: 3, tile: 5 }, { btn: 1, tile: 0 });
counts({ btn: 3, tile: 6 }, { btn: 2, tile: 0 });
const rose = cli();
ok('CLI: a rise exits 1, the count said', rose.status === 1 && / lib-z tile self 2 → 6$/m.test(rose.stdout) && / lib-z btn second 1 → 2$/m.test(rose.stdout), rose.stdout + rose.stderr);
const b = cli('--bisect', '--onto', c0);
ok('CLI --bisect: the first commit after --onto whose count rose, oldest first', b.status === 1 && b.stdout.includes(`first rise at ${c2.slice(0, 12)}: counts`) && b.stdout.includes(`${c1.slice(0, 7)} lib-z btn self 4 → 3`) && !b.stdout.includes(' 2 → 6'), b.stdout + b.stderr);
ok('CLI --bisect: its worktrees removed', !git(tree, 'worktree', 'list').includes('wt-'));
ok('CLI: usage refused, exit 2', spawnSync(process.execPath, [path.join(HERE, 'integrate-read.mjs'), '--tree', tree], { encoding: 'utf8' }).status === 2);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`test-integrate-read: ${n} passed`);
