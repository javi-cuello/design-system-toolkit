#!/usr/bin/env node
// measure.mjs: its steps, their order and logs, what stops a project, its exit, its options. Every step is stubbed: no
// eval runs. Run: node tools/component-contract/test-measure.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stepsOf, measureAll, optionsOf, LEGS, STAGE, pinTree, runStep } from './measure.mjs';
import { legArgs, roundArgs, stepFailed } from './eval.mjs';

let failed = 0;
const ok = (name, cond, detail = '') => { if (!cond) { failed++; console.log(`FAIL ${name}${detail ? `\n  ${detail}` : ''}`); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-measure-'));
const where = (p, repo = true) => ({ repo: repo ? `/r/${p}` : null, paths: { components: `/r/${p}/figma-design-system/snapshot/components` } });

// the steps: derive, tokens, each leg as eval spells it, then the round
const s = stepsOf('lib-a', where('lib-a'), ['self-twice', 'second'], 4);
ok('stepsOf: derive, tokens, self twice, second, round, in that order', s.map((x) => x.name).join() === 'derive,tokens,self-twice,second,round', JSON.stringify(s));
ok('stepsOf: derive writes the project\'s components folder; tokens build its repo', s[0].args.at(-1) === '/r/lib-a/figma-design-system/snapshot/components' && /write\.cjs$/.test(s[0].args[0]) && s[1].args.join(' ').endsWith('build.mjs --repo /r/lib-a') && s[0].prep && s[1].prep);
ok('stepsOf: each leg and the round are eval.mjs\'s own arguments (legArgs, roundArgs), read in full, never --changed',
  JSON.stringify(s[2].args.slice(1)) === JSON.stringify(legArgs('lib-a', 'self', 4, '--twice')) && JSON.stringify(s[3].args.slice(1)) === JSON.stringify(legArgs('lib-a', 'second', 4))
  && JSON.stringify(s[4].args.slice(1)) === JSON.stringify(roundArgs('lib-a')) && /eval\.mjs$/.test(s[2].args[0]) && !s.some((x) => (x.args || []).includes('--changed')) && !s[2].prep,
  JSON.stringify(s.map((x) => x.args)));
ok('stepsOf: the self leg twice on the panel and the held-out set, --jobs given', s[2].args.join(' ').includes('--project lib-a --self --panel --held-out --twice --jobs 4'), s[2].args.join(' '));
ok('stepsOf: a project with no repo has its token build said skipped', stepsOf('p', where('p', false), ['second'], 2)[1].skip && stepsOf('p', where('p', false), ['second'], 2).length === 4);

// the run: projects side by side, a project's steps in turn, a done.log line per step
// (a fake status.mjs meets for one project: its row and whether its shares meet the bar; `bar(p, n)` says it for the
// project's nth ask)
const meetsFake = (bar = () => false, asked = []) => async (p) => { const n = asked.filter((x) => x === p).length; asked.push(p); const b = bar(p, n);
  return { ok: b && n > 0, rows: [[p, b ? '96% / 97%' : '80% / 90%', b ? '95% / 95%' : '85% / 85%', '0', '0', b && n > 0 ? 'pass' : b ? 'not read twice the same (eval.mjs --self --twice): x' : 'panel low, held-out low']], bars: [b], under: [!b] }; };
const go = async (projects, rcOf = () => 0, opts = {}) => {
  const out = fs.mkdtempSync(path.join(tmp, 'out-')), ran = [], said = [], events = [];
  let live = 0, most = 0;
  const run = async (args, log) => { live++; most = Math.max(most, live); ran.push({ args, log }); events.push(`start ${path.basename(log, '.log')}`);
    await new Promise((r) => setTimeout(r, opts.ms ? opts.ms(log) : 5)); live--; events.push(`end ${path.basename(log, '.log')}`); return rcOf(args); };
  // (the guard on a run of several is its own cases': off unless a case asks for it)
  const rc = await measureAll({ root: '/r', projects, legs: opts.legs || ['self-twice', 'second'], jobs: 4, out, anyway: opts.anyway ?? true }, { layout: opts.layout || ((p) => where(p)), refusal: opts.refusal || (() => null), run,
    stale: opts.stale, meetsOf: opts.meetsOf || meetsFake(), say: (l) => { said.push(l); events.push(`say ${l}`); }, now: () => new Date(2026, 11, 18, 9, 5) });
  const done = fs.existsSync(path.join(out, 'done.log')) ? fs.readFileSync(path.join(out, 'done.log'), 'utf8').trim().split('\n') : [];
  return { rc, ran, said, done, out, most, events };
};
const a = await go(['lib-a', 'lib-b']);
ok('measureAll: every step of each project run, its output to <out>/<project>-<step>.log', a.rc === 0 && a.ran.length === 10 && a.ran.every((r) => path.dirname(r.log) === a.out) && a.ran.some((r) => path.basename(r.log) === 'lib-b-self-twice.log'), JSON.stringify(a.ran.map((r) => r.log)));
ok('measureAll: the projects run side by side, each one\'s steps in turn', a.most === 2 && ['lib-a', 'lib-b'].every((p) => a.ran.filter((r) => r.log.includes(`/${p}-`)).map((r) => path.basename(r.log, '.log').slice(p.length + 1)).join() === 'derive,tokens,self-twice,second,round'));
ok('measureAll: done.log has a line per step, with its rc and seconds, a line per project\'s share, and ends all done', a.done.length === 13 && /^== 09:05 lib-a derive rc 0 \d+s$/.test(a.done[0]) && a.done.at(-1) === '== all done 09:05', a.done.join('\n'));

// (1) each library its own pipeline: lib-b's chain and its share never wait on lib-a's slower legs
{ const asked = [], t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], ms: (log) => (log.includes('/lib-a-') ? 40 : 2), meetsOf: meetsFake(() => false, asked) });
  const at = (e) => t.events.findIndex((x) => x.startsWith(e)), share = at(`say measure: lib-b ${STAGE} read once:`);
  ok('measureAll (1): a library\'s share (status.mjs --meets for it) is printed the moment its round ends, before a slower library\'s legs end',
    share > at('end lib-b-round') && share < at('end lib-a-self') && at('end lib-a-self') > 0 && asked.join() === 'lib-b,lib-a', t.events.join('\n'));
  ok('measureAll (1): the share line names the stage, each set\'s legs and the verdict, in done.log too',
    t.said.includes(`measure: lib-b ${STAGE} read once: panel 80% / 90%, held-out 85% / 85%; under the bar (panel low, held-out low)`) && t.done.some((l) => l.endsWith(`lib-b ${STAGE} read once: panel 80% / 90%, held-out 85% / 85%; under the bar (panel low, held-out low)`)), t.said.join('\n'));
  ok('measureAll (1): read once by default: no self leg read twice where the bar is not met', !t.ran.some((r) => r.args.includes('--twice')) && t.ran.length === 10, JSON.stringify(t.ran.map((r) => r.log))); }
{ const t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], stale: (p) => (p === 'lib-a' ? ['button'] : []) });
  ok('measureAll (1): derive runs only where a contract is stale, else said skipped', t.ran.some((r) => r.log.endsWith('/lib-a-derive.log')) && !t.ran.some((r) => r.log.endsWith('/lib-b-derive.log'))
    && t.done.includes('== 09:05 lib-b derive skipped: every contract is what its spec derives') && t.done.some((l) => /lib-a derive rc 0/.test(l)), t.done.join('\n')); }

// (2) one read meets the bar: the self leg read twice, the second leg and the round again, then the exit verdict
{ const asked = [], t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], meetsOf: meetsFake((p) => p === 'lib-a', asked) });
  const steps = (p) => t.ran.filter((r) => r.log.includes(`/${p}-`)).map((r) => path.basename(r.log, '.log').slice(p.length + 1)).join();
  ok('measureAll (2): one read at the bar: the self leg read twice, then the second leg and the round again, in turn', steps('lib-a') === 'derive,tokens,self,second,round,self-twice,second-twice,round-twice' && steps('lib-b') === 'derive,tokens,self,second,round', `${steps('lib-a')} | ${steps('lib-b')}`);
  const tw = t.ran.find((r) => r.log.endsWith('/lib-a-self-twice.log')), st = t.ran.find((r) => r.log.endsWith('/lib-a-second-twice.log')), rt = t.ran.find((r) => r.log.endsWith('/lib-a-round-twice.log'));
  ok('measureAll (2): the second pass is eval.mjs\'s own self --twice, second and round arguments', tw && JSON.stringify(tw.args.slice(1)) === JSON.stringify(legArgs('lib-a', 'self', 4, '--twice')) && st && JSON.stringify(st.args.slice(1)) === JSON.stringify(legArgs('lib-a', 'second', 4)) && rt && JSON.stringify(rt.args.slice(1)) === JSON.stringify(roundArgs('lib-a')), JSON.stringify([tw, rt]));
  ok('measureAll (2): the bar met is said, then the exit verdict once its round again ends; under the bar, no verdict',
    t.said.includes(`measure: lib-a ${STAGE} read once: panel 96% / 97%, held-out 95% / 95%; at the bar: the self leg read twice, the second leg and the round again`)
    && t.said.includes(`measure: lib-a ${STAGE} exit: met (panel 96% / 97%, held-out 95% / 95%)`) && !t.said.some((l) => l.includes(`lib-b ${STAGE} exit`)) && asked.filter((x) => x === 'lib-a').length === 2 && asked.filter((x) => x === 'lib-b').length === 1
    && t.done.some((l) => l.endsWith(`lib-a ${STAGE} exit: met (panel 96% / 97%, held-out 95% / 95%)`)), t.said.join('\n')); }
{ const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], meetsOf: async (p) => ({ ok: false, rows: [[p, '96% / 97%', '95% / 95%', '1', '0', 'stale']], bars: [true] }) });
  ok('measureAll (2): the exit verdict not met says why', t.said.includes(`measure: lib-a ${STAGE} exit: not met: stale (panel 96% / 97%, held-out 95% / 95%)`), t.said.join('\n')); }
{ const t = await go(['lib-a'], (args) => (args.includes('--second') ? 2 : 0), { legs: ['self', 'second'], meetsOf: meetsFake(() => true) });
  ok('measureAll (2): a failed leg reads no share and no second pass', t.rc === 1 && !t.said.some((l) => /read once|exit:/.test(l)) && !t.ran.some((r) => r.args.includes('--twice')), t.said.join('\n')); }
{ const t = await go(['lib-a'], () => 0, { meetsOf: async (p) => ({ ok: true, rows: [[p, '96% / 97%', '95% / 95%', '0', '0', 'pass']], bars: [true] }) });
  ok('measureAll (2): --legs self-twice reads twice up front: the verdict follows its round, nothing read again', t.said.includes(`measure: lib-a ${STAGE} exit: met (panel 96% / 97%, held-out 95% / 95%)`) && t.ran.length === 5, t.said.join('\n')); }
{ const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], meetsOf: async () => { throw new Error('no ledger'); } });
  ok('measureAll: a share that cannot be read is said, the run not failed by it', t.rc === 0 && t.said.includes(`measure: lib-a ${STAGE} not read: no ledger`), t.said.join('\n')); }

{ const t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], stale: (p) => { if (p === 'lib-a') throw new Error('bad store'); return []; }, meetsOf: meetsFake(() => false) });
  ok('measureAll: one project that throws stops alone, said; the other runs its chain whole', t.rc === 1 && t.said.includes('measure: lib-a stopped: bad store') && t.said.some((l) => /lib-b .*read once/.test(l)), t.said.join('\n')); }

{ const t = await go(['lib-a', 'lib-b'], (args) => { if (args.includes('lib-a') && args.includes('--second')) throw new Error('reader died'); return 0; }, { legs: ['self', 'second'], meetsOf: meetsFake(() => false) });
  ok('measureAll: a step that throws mid-chain, after another ran, stops its project alone; the other finishes, the run fails', t.rc === 1 && t.said.includes('measure: lib-a stopped: reader died') && t.said.some((l) => /lib-b .*read once/.test(l)), t.said.join('\n')); }

const b = await go(['lib-a', 'lib-b'], (args) => (args.includes('lib-a') && args.includes('--second') ? 2 : 0));
ok('measureAll: a leg that ends 2 fails the run, which still runs the round', b.rc === 1 && b.done.includes('== 09:05 lib-a round rc 0 0s') && b.ran.length === 10, b.done.join('\n'));
const f = await go(['lib-a'], (args) => (args.includes('--second') || args.includes('--round') ? 1 : 0));
ok('measureAll: an eval step\'s 1 is its findings (runAll\'s rule): said, the run not failed', f.rc === 0 && f.done.includes('== 09:05 lib-a second rc 1 0s (measured, with findings)') && f.done.includes('== 09:05 lib-a round rc 1 0s (measured, with findings)'), f.done.join('\n'));
const g = await go(['lib-a'], (args) => (/write\.cjs$/.test(args[0]) ? 1 : 0));
ok('measureAll: a derive ending 1 (a component not derived) is said, and the project measured on', g.rc === 0 && g.ran.length === 5 && /lib-a derive rc 1 0s \(derived, a component or more not/.test(g.done[0]), g.done.join('\n'));
const h = await go(['lib-a'], (args) => (/write\.cjs$/.test(args[0]) ? 2 : 0));
ok('measureAll: a derive ending 2 stops the project', h.rc === 1 && h.ran.length === 1 && h.done.filter((l) => /skipped: derive ended 2/.test(l)).length === 4, h.done.join('\n'));

const c = await go(['lib-a', 'lib-b'], (args) => (args.includes('/r/lib-a') ? 1 : 0));
ok('measureAll: a failed token build stops that project only, even at 1 (out of date or refused), each step after it said skipped', c.rc === 1 && c.ran.filter((r) => r.log.includes('/lib-a-')).length === 2
  && c.done.filter((l) => /lib-a (self-twice|second|round) skipped: tokens ended 1/.test(l)).length === 3 && c.ran.filter((r) => r.log.includes('/lib-b-')).length === 5, c.done.join('\n'));

const d = await go(['lib-a', 'nope'], () => 0, { layout: (p) => (p === 'nope' ? { error: 'no context document for nope' } : where(p)) });
ok('measureAll: an unknown label is refused, named, before any step: exit 2, no out folder written', d.rc === 2 && !d.ran.length && d.said.join() === 'no context document for nope' && !d.done.length);
const e = await go(['lib-a'], () => 0, { refusal: (p) => `refused: ${p} is a real project` });
ok('measureAll: a project this checkout may not write is refused, before any step', e.rc === 2 && !e.ran.length && /refused: lib-a/.test(e.said[0]));

// the guard: a run of several refused, before any step, while one project's last reading is under the bar
{ const t = await go(['lib-a', 'lib-b'], () => 0, { anyway: false, meetsOf: meetsFake((p) => p === 'lib-a') });
  ok('measureAll guard: two projects, one under the bar by its last reading: refused, exit 2, before any step, no out folder, the project named with its share and why',
    t.rc === 2 && !t.ran.length && !t.done.length && t.said[0].startsWith('measure: waits on lib-b: a whole-stage re-measure waits on their fronts') && !t.said[0].includes('lib-a')
    && t.said.includes('  lib-b: panel 80% / 90%, held-out 85% / 85%; panel low, held-out low') && /--projects lib-b\) is allowed; --anyway/.test(t.said.at(-1)), t.said.join('\n')); }
{ const t = await go(['lib-b'], () => 0, { anyway: false, legs: ['self', 'second'], meetsOf: meetsFake(() => false) });
  ok('measureAll guard: one project under the bar runs (a one-project run is allowed)', t.rc === 0 && t.ran.length === 5, t.said.join('\n')); }
{ const t = await go(['lib-a', 'lib-b'], () => 0, { anyway: true, legs: ['self', 'second'], meetsOf: meetsFake(() => false) });
  ok('measureAll guard: --anyway runs them all though both are under the bar', t.rc === 0 && t.ran.length === 10 && !t.said.some((l) => /waits on/.test(l)), t.said.join('\n')); }
{ const fails = new Set(), meetsOf = async (p) => { if (p === 'lib-a' && !fails.has(p)) { fails.add(p); throw new Error('no ledger'); } return { ok: false, rows: [[p, 'not measured', 'not measured', '0', '0', 'no panel, no held-out']], bars: [false] }; };
  const t = await go(['lib-a', 'lib-b'], () => 0, { anyway: false, legs: ['self', 'second'], meetsOf });
  ok('measureAll guard: a last reading that cannot be read, or none yet, blocks nothing', t.rc === 0 && t.ran.length === 10 && !t.said.some((l) => /waits on/.test(l)), t.said.join('\n')); }
// (a front landed since: its reading stale by today's inputs, under the bar; meets' `under` false, `bars` false)
{ const meetsOf = async (p) => (p === 'lib-a' ? { ok: false, rows: [[p, '80% / 90%', '85% / 85%', '2', '0', 'panel low, held-out low, stale']], bars: [false], under: [false] }
    : { ok: false, rows: [[p, '96% / 97%', '95% / 95%', '0', '0', 'not read twice the same']], bars: [true], under: [false] });
  const t = await go(['lib-a', 'lib-b'], () => 0, { anyway: false, legs: ['self', 'second'], meetsOf });
  ok('measureAll guard: a reading under the bar but stale or unread since a front landed blocks nothing (the re-measure reads it)', t.rc === 0 && t.ran.length >= 10 && !t.said.some((l) => /waits on/.test(l)), t.said.join('\n')); }
{ const t = await go(['lib-a', 'lib-b'], () => 0, { anyway: false, legs: ['self', 'second'], meetsOf: meetsFake(() => true) });
  ok('measureAll guard: control, every project at the bar runs them all', t.rc === 0 && !t.said.some((l) => /waits on/.test(l)) && t.ran.some((r) => r.log.endsWith('/lib-b-round.log')), t.said.join('\n')); }
ok('optionsOf: --anyway is taken, else off', optionsOf({ root: 'r', projects: 'a,b', rest: ['--anyway'] }).anyway === true && optionsOf({ root: 'r', projects: 'a,b' }).anyway === false);

// the options
const o = optionsOf({ root: 'some/rel', projects: 'a,b' }, new Date(2026, 11, 18, 9, 5), 77);
const kept = path.join(createRequire(import.meta.url)('../snapshot/projects.cjs').defaultRoot(), 'temp');
ok('optionsOf: legs (read once) and jobs defaulted, the root made absolute, the logs under <projects root>/temp, measure-<date>-<time>-<root folder>-<pid>, so two runs in a minute stay apart', o.legs.join() === 'self,second' && o.jobs === 4 && o.root === path.resolve('some/rel') && o.out === path.join(kept, 'measure-2026-12-18-0905-rel-77') && o.projects.join() === 'a,b', JSON.stringify(o));
// (under another home folder too: the kept folder is the projects root's, beside the toolkit, as the trial copies' is)
const away = spawnSync(process.execPath, ['--input-type=module', '-e', `const { optionsOf } = await import(${JSON.stringify(new URL('./measure.mjs', import.meta.url).href)}); console.log(optionsOf({ root: 'r', projects: 'a' }, new Date(2026, 11, 18, 9, 5), 7).out)`], { encoding: 'utf8', env: { ...process.env, HOME: path.join(tmp, 'elsewhere') } });
ok('optionsOf: the default --out is the projects root\'s temp folder whatever the home folder', away.stdout.trim() === path.join(kept, 'measure-2026-12-18-0905-r-7'), `${away.stdout} ${away.stderr}`);
ok('optionsOf: no root, no project, a leg it does not run, jobs not a whole number, or an option it does not take: the usage',
  [{ projects: 'a' }, { root: 'r' }, { root: 'r', projects: ',' }, { root: 'r', projects: 'a', legs: 'browser' }, { root: 'r', projects: 'a', jobs: '0' }].every((x) => /^usage: measure\.mjs/.test(optionsOf(x).error || ''))
  && /^--twice is not an option here\nusage:/.test(optionsOf({ root: 'r', projects: 'a', rest: ['--twice'] }).error));
ok('LEGS: the legs a stage measures, the self leg read once or twice', Object.keys(LEGS).join() === 'self,self-twice,second');
ok('STAGE: the stage whose exit is the self and second legs', STAGE === 'S2');

// a step's failure is eval.mjs stepFailed's, the rule runAll counts by: 1 is findings, 2 or more a failure
ok('stepFailed: 0 and 1 are no failure, 2 and a crash\'s 2 are', !stepFailed(0) && !stepFailed(1) && stepFailed(2) && stepFailed(3));
{ const m = fs.readFileSync(new URL('./measure.mjs', import.meta.url), 'utf8'), e = fs.readFileSync(new URL('./eval.mjs', import.meta.url), 'utf8');
  // a guard on the source, not a behaviour test: the stepFailed identity check above is that
  ok('measure.mjs and eval.mjs runAll read stepFailed, neither spelling rc 2 again', /import \{[^}]*\bstepFailed\b[^}]*\} from '\.\/eval\.mjs'/.test(m) && !/fails: 2|rc >= 2|rc < 2/.test(m) && !/rc < 2|rc >= 2/.test(e.replace(/export const stepFailed = \(rc\) => rc >= 2;/, '')));
  const st = stepsOf('lib-a', where('lib-a'), ['self-twice'], 4);
  ok('stepsOf: derive, legs and round fail as stepFailed does; the token build at 1 too', st.filter((x) => x.name !== 'tokens').every((x) => x.failed === stepFailed) && st[1].failed(1) && !st[1].failed(0)); }

// the guard is trial.cjs's own, the one eval's writing modes run
const src = fs.readFileSync(new URL('./measure.mjs', import.meta.url), 'utf8');
ok('the CLI refuses through trial.cjs labelRefusal, never a guard of its own', /labelRefusal\b.*=\s*req\('\.\.\/shared\/trial\.cjs'\)/.test(src) && /refusal: labelRefusal/.test(src) && typeof createRequire(import.meta.url)('../shared/trial.cjs').labelRefusal === 'function');

// the CLI: a usage error and an unknown label exit 2, under a root holding no project, nothing written
const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('./measure.mjs', import.meta.url)), ...args], { encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_DIR: path.join(tmp, 'lock') } });
const u = cli('--projects', 'a');
ok('CLI: no root is a usage error, exit 2', u.status === 2 && /usage: measure\.mjs/.test(u.stderr), u.stderr);
const out = path.join(tmp, 'cli-out'), n = cli('--root', path.join(tmp, 'empty-root'), '--projects', 'no-such-lib', '--out', out);
ok('CLI: an unknown label under the root exits 2 before any step, writing nothing', n.status === 2 && !fs.existsSync(out), `${n.status} ${n.stdout} ${n.stderr}`);


// imported under an argv[1] realpath cannot resolve: no CLI run, no throw
const imp = spawnSync(process.execPath, ['--input-type=module', '-e', `process.argv[1] = ${JSON.stringify(path.join(tmp, 'no', 'such'))}; await import(${JSON.stringify(new URL('./measure.mjs', import.meta.url).href)}); console.log('imported')`], { encoding: 'utf8' });
ok('imported with an argv[1] that does not resolve: no throw, no CLI run', imp.status === 0 && imp.stdout.trim() === 'imported', `${imp.status} ${imp.stdout} ${imp.stderr}`);

// a crash in write.cjs is exit 2, never 1 (a component not derived), which measure.mjs would log as findings and go on
const wdir = path.join(tmp, 'crash'); fs.mkdirSync(path.join(wdir, 'x', 'contract.json'), { recursive: true });
fs.copyFileSync(new URL('./fixtures/oracle-figma/figma.json', import.meta.url), path.join(wdir, 'x', 'figma.json'));
const w = spawnSync(process.execPath, [fileURLToPath(new URL('./write.cjs', import.meta.url)), wdir], { encoding: 'utf8' });
ok('write.cjs: a crash (contract.json a folder) exits 2', w.status === 2 && /write\.cjs:/.test(w.stderr), `${w.status} ${w.stdout} ${w.stderr}`);

// one commit for every step (report a3eb3afb): the checkout's HEAD pinned, what is uncommitted named, each step run there
{ const repo = path.join(tmp, 'pin-repo'), g = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  fs.mkdirSync(repo); g('init', '-q'); fs.writeFileSync(path.join(repo, 'a.txt'), '1');
  g('add', 'a.txt'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'one'); fs.writeFileSync(path.join(repo, 'a.txt'), '2');
  const head = g('rev-parse', 'HEAD').stdout.trim(), said = [], made = [];
  const t = pinTree(repo, (l) => said.push(l), (dir, rev) => { made.push([dir, rev]); return { dir: path.join(tmp, 'pinned'), remove() {} }; });
  ok('pinTree: the tree is made of the checkout\'s HEAD, by sha', made.length === 1 && made[0][0] === repo && made[0][1] === head && t.dir === path.join(tmp, 'pinned'), JSON.stringify(made));
  ok('pinTree: an uncommitted path is named as not measured', said.some((l) => /not measured: a\.txt$/.test(l)), said.join('\n'));
  fs.mkdirSync(t.dir); fs.writeFileSync(path.join(t.dir, 'probe.mjs'), 'console.log(process.cwd())');
  const log = path.join(tmp, 'pin.log'), rc = await runStep(tmp, t.dir)(['probe.mjs'], log);
  ok('runStep: a step\'s relative script resolves in the pinned tree, its cwd', rc === 0 && fs.realpathSync(fs.readFileSync(log, 'utf8').trim()) === fs.realpathSync(t.dir), `${rc} ${fs.readFileSync(log, 'utf8')}`);
  ok('the CLI runs every step, the derive check and the verdict from the pinned tree, and stops its children before removing it',
    /runStep\(o\.root, pin\.dir, kids\)/.test(src) && /import\(path\.join\(pin\.dir, 'tools', 'shared', 'status\.mjs'\)\)/.test(src)
    && /E\.staleContracts/.test(src) && /c\.kill\('SIGTERM'\)[^\n]*pin\.remove\(\)/.test(src)); }

fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`test-measure: ${failed} failed`); process.exit(1); }
console.log('test-measure: ok');
