#!/usr/bin/env node
// measure.mjs: its steps, their order and logs, what stops a project, its exit, its options. Every step is stubbed: no
// eval runs. Run: node tools/component-contract/test-measure.mjs
import { sourceOf } from './source-of.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stepsOf, measureAll, optionsOf, LEGS, STAGE, pinTree, runStep, strictState, strictDiff, waitQueue, baseRefusalIn, pinAfterQueue, strictOfLedgers, settingsBehind, settingsLine } from './measure.mjs';
import { legArgs, roundArgs, stepFailed } from './eval.mjs';
import { ledgers } from '../shared/status.mjs';
import { always } from '../shared/fixtures/answers.mjs';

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

// the settings a copy is measured without (report 0b70feeb)
{ const main = { repo: '/a', draw: { scratch: 'k' }, _notes: 'n', components: { rootWidth: 'fill', elements: { a: 1 } }, modes: ['x', 'y'] };
  ok('settingsBehind: each setting main records that the copy lacks or differs in, by its path; its location, scratch file and notes aside, one only the copy has none', settingsBehind({ repo: '/b', components: { elements: { a: 2 }, own: 1 }, modes: ['x', 'y'] }, main).join() === 'components.rootWidth (lacks it),components.elements.a (differs)' && settingsBehind(main, main).length === 0 && settingsBehind({}, main).join() === 'components (lacks it),modes (lacks it)');
  ok('…an aside only at the top or a library\'s: such a key deeper is a setting\'s own', settingsBehind({ components: { rootWidth: {} }, libraries: { l: { _n: 1 } } }, { components: { rootWidth: { _Item: 'fill', repo: 'x' } }, libraries: { l: { _n: 2, repo: '/a', tokens: 1 } } }).join() === 'components.rootWidth._Item (lacks it),components.rootWidth.repo (lacks it),libraries.l.tokens (lacks it)');
  const doc = path.join(tmp, 'design-system-context.md'), md = (o) => `# x\n\n\`\`\`json audit-settings\n${JSON.stringify(o)}\n\`\`\`\n`, was = process.env.TOOLKIT_PROJECTS_ROOT;
  fs.writeFileSync(doc, md({ components: {} })); process.env.TOOLKIT_PROJECTS_ROOT = '/copies';
  const P = { ...createRequire(import.meta.url)('../snapshot/projects.cjs'), layout: () => (process.env.TOOLKIT_PROJECTS_ROOT ? {} : { doc: '/own/design-system-context.md' }) };
  const l = settingsLine(P, 'lib-a', doc, () => md(main));
  const doc2 = path.join(tmp, 'keyed.md'); fs.writeFileSync(doc2, md({ libraries: { K1: { components: { rootWidth: { other: 'fill' } } } } }));
  const keyed = settingsLine(P, 'lib-a', doc2, () => md({ libraries: { K1: { components: { rootWidth: { 'held-thing': 'fill', other: 'hug' } } } } }));
  ok('settingsLine: a setting keyed by component names its setting alone, never the component; a layout that throws is said; a block that does not parse, without its text', keyed === 'lib-a measured with 1 audit setting not as its own origin/main records them: components.rootWidth (differs)' && /not compared .*: broken$/.test(settingsLine({ ...P, layout: () => { throw new Error('broken'); } }, 'lib-a', doc)) && / does not parse$/.test(settingsLine(P, 'lib-a', doc, () => md({}).replace('{}', '{"held-thing": fill}'))), String(keyed));
  const byName = settingsLine(P, 'lib-a', doc, () => md({ components: {}, frameworkComponents: { 'held-thing': 'x' }, libraries: { K1: { newSection: { 'held-two': 1 } } } }));
  const oneKey = path.join(tmp, 'one-key.md'); fs.writeFileSync(oneKey, md({ frameworkComponents: {}, libraries: { K1: { newSection: {} } } }));
  const named = settingsLine(P, 'lib-a', oneKey, () => md({ frameworkComponents: { 'held-thing': 'x' }, libraries: { K1: { newSection: { 'held-two': 1 } } } }));
  ok('settingsLine: a section that may be keyed by component is said alone, whole or in part, under a library too, never the component', named === 'lib-a measured with 2 audit settings not as its own origin/main records them: frameworkComponents (differs), newSection (differs)' && /: frameworkComponents \(lacks it\), a library \(lacks it\)$/.test(byName) && !/held-/.test(named + byName), `${named}\n${byName}`);
  ok('settingsLine: said against the project\'s own under the default root, the copies\' root put back; the same, nothing; unreadable, said; none of that name, nothing', l === 'lib-a measured with 3 audit settings not as its own origin/main records them: components.rootWidth (lacks it), components.elements (lacks it), modes (lacks it)' && process.env.TOOLKIT_PROJECTS_ROOT === '/copies'
    && settingsLine(P, 'lib-a', doc, () => md({ components: {} })) === null && /^lib-a audit settings not compared .*: no ref$/.test(settingsLine(P, 'lib-a', doc, () => { throw new Error('no ref'); })) && settingsLine({ ...P, layout: () => ({ error: 'none' }) }, 'lib-a', doc) === null, String(l));
  if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }

// the run: projects side by side, a project's steps in turn, a done.log line per step
// (a fake status.mjs meets for one project: its row and whether its shares meet the bar; `bar(p, n)` says it for the
// project's nth ask)
const meetsFake = (bar = always(false), asked = []) => async (p) => { const n = asked.filter((x) => x === p).length; asked.push(p); const b = bar(p, n);
  return { ok: b && n > 0, rows: [[p, b ? '96% / 97%' : '80% / 90%', b ? '95% / 95%' : '85% / 85%', '0', '0', b && n > 0 ? 'pass' : b ? 'not read twice the same (eval.mjs --self --twice): x' : 'panel low, held-out low']], bars: [b], under: [!b] }; };
const go = async (projects, rcOf = () => 0, opts = {}) => {
  // (falls and the base check are their own cases': off unless a case gives strictOf or baseRefusal)
  const out = fs.mkdtempSync(path.join(tmp, 'out-')), ran = [], said = [], events = [];
  let live = 0, most = 0;
  const run = async (args, log) => { live++; most = Math.max(most, live); ran.push({ args, log }); events.push(`start ${path.basename(log, '.log')}`);
    await new Promise((r) => setTimeout(r, opts.ms ? opts.ms(log) : 5)); live--; events.push(`end ${path.basename(log, '.log')}`); if (opts.logOf) fs.writeFileSync(log, opts.logOf(log)); return rcOf(args); };
  // (the guard on a run of several is its own cases': off unless a case asks for it)
  const rc = await measureAll({ root: '/r', projects, legs: opts.legs || ['self-twice', 'second'], jobs: 4, out, anyway: opts.anyway ?? true }, { layout: opts.layout || ((p) => where(p)), refusal: opts.refusal || (() => null), run,
    stale: opts.stale, strictOf: opts.strictOf, baseRefusal: opts.baseRefusal, meetsOf: opts.meetsOf || meetsFake(), say: (l) => { said.push(l); events.push(`say ${l}`); }, now: () => new Date(2026, 11, 18, 9, 5) });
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
{ const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], meetsOf: async (p) => ({ ok: false, rows: [[p, '96% / 97%', '95% / 95%', '1', '0', 'not checked, stale']], bars: [true], unchecked: ['self: no Chrome version'] }) });
  ok('measureAll (2): inputs that could not be checked are named with why, not only as stale', t.said.includes(`measure: lib-a ${STAGE} exit: not met: not checked, stale (today's inputs: self: no Chrome version) (panel 96% / 97%, held-out 95% / 95%)`), t.said.join('\n')); }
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
{ const m = fs.readFileSync(new URL('./measure.mjs', import.meta.url), 'utf8'), e = sourceOf('eval.mjs');
  // a guard on the source, not a behaviour test: the stepFailed identity check above is that
  ok('measure.mjs and eval.mjs runAll read stepFailed, neither spelling rc 2 again', /import \{[^}]*\bstepFailed\b[^}]*\} from '\.\/eval\.mjs'/.test(m) && !/fails: 2|rc >= 2|rc < 2/.test(m) && !/rc < 2|rc >= 2/.test(e.replace(/export const stepFailed = \(rc\) => rc >= 2;/, '')));
  const st = stepsOf('lib-a', where('lib-a'), ['self-twice'], 4);
  ok('stepsOf: derive, legs and round fail as stepFailed does; the token build at 1 too', st.filter((x) => x.name !== 'tokens').every((x) => x.failed === stepFailed) && st[1].failed(1) && !st[1].failed(0)); }

// the guard is trial.cjs's own, the one eval's writing modes run
const src = fs.readFileSync(new URL('./measure.mjs', import.meta.url), 'utf8');
ok('the CLI refuses through trial.cjs labelRefusal, never a guard of its own', /labelRefusal\b.*=\s*req\('\.\.\/shared\/trial\.cjs'\)/.test(src) && /refusal: labelRefusal/.test(src) && typeof createRequire(import.meta.url)('../shared/trial.cjs').labelRefusal === 'function');

// falls (report 57317848): a unit strict by the last completed measure and not now is said, and fails the run
{ const nsd = { name: 'd', rows: 2, left: 0, assisted: 0, unsaid: ['text-width'] };
  const line = (date, strictly, read, notStrict, more = {}) => ({ date, commit: 'c', library: 'lib-a', strictly, of: Object.keys(read).length, read, notStrict, ...more });
  const st = strictState({ self: line('d1', 3, { a: 1, b: 1, c: 1, d: 1 }, [nsd]), figma: line('d1', 1, { a: 1 }, []) }, { self: { date: 'd1', commit: 'c', strictly: 5, of: 6, set: 'held-out' } });
  ok('strictState: per stage leg, the strict units its ledger line read (read less notStrict); the held-out set by count, never named; other legs left out',
    JSON.stringify(st.self.strict) === '["a","b","c"]' && /rows 2 .*unsaid text-width 1/.test(st.self.notStrict.d) && st['self held-out'].strict === null && st['self held-out'].strictly === 5 && !st.figma, JSON.stringify(st));
  ok('strictState: a line whose read less notStrict is not its strict count is held by count alone', strictState({ self: line('d1', 2, { a: 1, b: 1, c: 1 }, []) }).self.strict === null);
  ok('strictState: an untagged line (strictly null) gives nothing', !strictState({ self: line('d1', null, { a: 1 }, []) }).self);
  const heldRead = Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((c) => [c, 1]));
  const before = strictState({ self: line('d1', 3, { a: 1, b: 1, c: 1, d: 1 }, [nsd]), second: line('d1', 2, { a: 1, b: 1 }, []) }, { self: { date: 'd1', commit: 'c', strictly: 5, of: 6, read: heldRead, strictSet: ['h1', 'h2', 'h3', 'h4', 'h5'] } });
  const now = strictState({ self: line('d2', 3, { a: 1, b: 1, c: 1, d: 1 }, [{ ...nsd, name: 'b' }]), second: line('d1', 2, { a: 1, b: 1 }, []) }, { self: { date: 'd2', commit: 'c', strictly: 4, of: 6, read: heldRead, strictSet: ['h1', 'h2', 'h3', 'h4'] } });
  const d = strictDiff('lib-a', before, now);
  ok('strictDiff: each unit strict last time and not now is a fall, with why; each strict now and not then a rise; the held-out set by count',
    d.lines.includes('fall: lib-a self: b left strict (rows 2 · left 0 · assisted 0 · unsaid text-width 1)') && d.lines.includes('rise: lib-a self: d now strict (was rows 2 · left 0 · assisted 0 · unsaid text-width 1)')
    && d.lines.includes('fall: lib-a self held-out: strictly 5 → 4 of 6 (a held-out unit is never named)') && JSON.stringify(d.falls) === '["lib-a self b","lib-a self held-out 1"]' && d.lines.length === 4, JSON.stringify(d));
  const same = strictDiff('lib-a', before, before);
  ok('strictDiff: a leg whose line is the same one (no new line written) says so on one line, never a fall', same.lines.length === 3 && !same.falls.length
    && same.lines.includes('not compared: lib-a self: no strict reading now (last d1 c: strictly 3 of 4)'));
  // (4) a leg with no line before it is said, never compared nor skipped
  { const none = strictDiff('lib-a', {}, now), one = strictDiff('lib-a', strictState({ self: line('d1', 3, { a: 1, b: 1, c: 1, d: 1 }, [nsd]) }), strictState({ self: line('d2', 3, { a: 1, b: 1, c: 1, d: 1 }, [nsd]), second: line('d2', 2, { a: 1, b: 1 }, []) }));
    ok('strictDiff (4): a leg with no line before is one not compared line, no fall', none.lines.length === 3 && none.lines.every((l) => l.startsWith('not compared: ')) && !none.falls.length && !none.lines.some((l) => /h\d/.test(l)) && one.lines.join() === 'not compared: lib-a second: no strict reading before (now strictly 2 of 2)', JSON.stringify([none, one])); }
  { let n = 0; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => (n++ ? now : strictOfLedgers('lib-a', [])) });
    ok('measureAll (4): a project with no ledger before its first round has each leg said as not compared, rc 0', t.rc === 0 && t.said.filter((l) => l.startsWith('not compared: lib-a ')).length === 3, t.said.join('\n')); }
  // (1) a unit renamed or removed is not read now: said by count alone (it may be the held-out set's now), never a fall; one read and not strict stays a fall
  const gone = strictDiff('lib-a', before, strictState({ self: line('d2', 1, { a: 1 }, []), second: line('d1', 2, { a: 1, b: 1 }, []) }, { self: { date: 'd1', commit: 'c', strictly: 5, of: 6 } }));
  ok('strictDiff (1): units strict last time and not read now are one line by count, never a fall',
    gone.lines.includes('not read now: lib-a self: 2 units strict last time') && !gone.falls.length && !gone.lines.some((l) => l.startsWith('fall:')), JSON.stringify(gone));
  const mixed = strictDiff('lib-a', before, strictState({ self: line('d2', 1, { a: 1, b: 1 }, [{ ...nsd, name: 'b' }]) }, { self: { date: 'd1', commit: 'c', strictly: 5, of: 6 } }));
  ok('strictDiff (1): beside one not read, a unit read and no longer strict stays a fall',
    mixed.lines.includes('not read now: lib-a self: 1 unit strict last time') && JSON.stringify(mixed.falls) === '["lib-a self b"]', JSON.stringify(mixed));
  { let n = 0; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => (n++ ? strictState({ self: line('d2', 1, { a: 1 }, []), second: line('d1', 2, { a: 1, b: 1 }, []) }, { self: { date: 'd1', commit: 'c', strictly: 5, of: 6 } }) : before) });
    ok('measureAll (1): a renamed or removed unit is said, and the run exits 0', t.rc === 0 && t.said.includes('not read now: lib-a self: 2 units strict last time') && /^measure: no step failed: /.test(t.said.at(-1)), t.said.join('\n')); }
  // (report 5c5e4b06) a held-out unit not read now is no fall either, said by count, never named; one read and not strict stays one
  { const held = (date, strictly, read, notStrict) => strictState({}, { second: line(date, strictly, read, notStrict) }), all = held('d1', 3, { u1: 1, u2: 1, u3: 1 }, []);
    const cut = strictDiff('lib-a', all, held('d2', 1, { u1: 1 }, [])), both = strictDiff('lib-a', all, held('d2', 1, { u1: 1, u2: 1 }, [{ ...nsd, name: 'u2' }]));
    ok('strictDiff (held-out): units not read now are said by count, never a fall and never named', cut.lines.join() === 'not read now: lib-a second held-out: 2 units strict last time (a held-out unit is never named)' && !cut.falls.length, JSON.stringify(cut));
    ok('strictDiff (held-out): beside one not read, one read and no longer strict is a fall of one', JSON.stringify(both.falls) === '["lib-a second held-out 1"]' && both.lines.includes('fall: lib-a second held-out: strictly 2 → 1 of 2 (a held-out unit is never named)') && !both.lines.some((l) => /u[123]/.test(l)), JSON.stringify(both)); }
  // (report 5c5e4b06) a leg eval stopped after three failures: the run fails, no round taken over it, no share said
  { const t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], logOf: (log) => (log.endsWith('lib-a-second.log') ? 'x: not read — Error: no browser\nthree failures in a row: stopped\n' : 'fine\n') });
    ok('measureAll: a leg stopped after three failures fails the run, its round and share left out, the other project whole', t.rc === 1 && !t.ran.some((r) => r.log.endsWith('lib-a-round.log')) && t.ran.some((r) => r.log.endsWith('lib-b-round.log'))
      && t.said.some((l) => l.startsWith('measure: lib-a second stopped after three failures in a row')) && !t.said.some((l) => /^measure: lib-a \S+ (read once|exit)/.test(l)) && t.said.some((l) => /^measure: lib-b \S+ (read once|exit)/.test(l)), t.said.join('\n')); }
  // (2026-12-21) a held-out line as reportRoundLines writes it, its strictSet and no notStrict: compared by set, counts alone said
  { const held = (date, set, read, more = { strictSet: set }) => strictState({}, { self: { date, commit: 'c', strictly: set.length, of: 4, set: 'held-out', read: Object.fromEntries(read.map((c) => [c, 1])), ...more } });
    const all = ['u1', 'u2', 'u3', 'u4'], b = held('d1', ['u1', 'u2', 'u3'], all), unnamed = (x) => ![...x.lines, ...x.falls].some((l) => /u[1-4]/.test(l));
    const cut = strictDiff('lib-a', b, held('d2', ['u1'], ['u1', 'u4'])), swap = strictDiff('lib-a', b, held('d2', ['u2', 'u3', 'u4'], all));
    ok('strictDiff (held-out): beside a unit not strict, units not read now are no fall', cut.lines.join() === 'not read now: lib-a self held-out: 2 units strict last time (a held-out unit is never named)' && !cut.falls.length, JSON.stringify(cut));
    ok('strictDiff (held-out): one unit falling while another rises is a fall and a rise, neither named', JSON.stringify(swap.falls) === '["lib-a self held-out 1"]' && swap.lines.filter((l) => /^(fall|rise): /.test(l)).length === 2 && swap.lines.some((l) => /^fall: .* 1 left strict/.test(l)) && unnamed(swap), JSON.stringify(swap));
    // a line written before the field: which units were strict is not known, so said; a fall only where the counts alone prove one
    const old = held('d1', ['u1', 'u2', 'u3'], all, {}), oldCut = strictDiff('lib-a', old, held('d2', ['u1'], ['u1', 'u4'])), oldSame = strictDiff('lib-a', old, held('d2', ['u2', 'u3', 'u4'], all)), sure = strictDiff('lib-a', old, held('d2', ['u1'], all));
    ok('strictDiff (held-out): against a line that does not say which units were strict, that is said, never a fall guessed nor silence', [oldCut, oldSame].every((x) => x.lines.length === 1 && /^not told apart: lib-a self held-out: /.test(x.lines[0]) && !x.falls.length && unnamed(x)), JSON.stringify([oldCut, oldSame]));
    ok('strictDiff (held-out): every unit read both times and fewer strict is a fall whichever they are', JSON.stringify(sure.falls) === '["lib-a self held-out at least 2"]' && unnamed(sure), JSON.stringify(sure)); }
  // each unit's state now against its state at the last line of the same definition that knew it; panel and held-out alike
  { const L = (date, strict, stale, not, more = {}) => ({ date, commit: 'c', strictly: strict.length, of: 4, definition: 2, read: Object.fromEntries([...strict, ...stale, ...not].map((c) => [c, 1])), strictSet: strict, staleSet: stale, stale: stale.length, ...more });
    const diff = (set, was, x) => { const st = (l) => (set ? strictState({}, { self: l }) : strictState({ self: l })); return strictDiff('lib-a', st(was), st([...was, x])); };
    for (const set of [null, 'held-out']) { const at = `lib-a self${set ? ' held-out' : ''}`, hid = (x) => !set || ![...x.lines, ...x.falls].some((l) => /\bu\d/.test(l)), one = set ? `${at} 1` : `${at} u1`;
      const back = diff(set, [L('d1', ['u1', 'u2'], [], []), L('d2', ['u2'], [], [])], L('d3', ['u2'], [], ['u1']));
      ok(`strictDiff (${set || 'panel'}): strict, then refused, then read not strict is a fall`, JSON.stringify(back.falls) === JSON.stringify([one]) && hid(back), JSON.stringify(back));
      const held = diff(set, [L('d1', ['u1', 'u2'], [], []), L('d2', [], ['u1', 'u2'], [], { unchecked: ['no build'] })], L('d3', ['u2'], [], ['u1']));
      ok(`strictDiff (${set || 'panel'}): strict, then unchecked, then read not strict is a fall`, JSON.stringify(held.falls) === JSON.stringify([one]) && hid(held), JSON.stringify(held));
      const stale = diff(set, [L('d1', ['u1', 'u2'], [], [])], L('d2', ['u2'], ['u1'], [])), all = diff(set, [L('d1', ['u1', 'u2'], [], [])], L('d2', [], ['u1', 'u2'], [], { unchecked: ['no build'] }));
      ok(`strictDiff (${set || 'panel'}): units stale or unchecked now are not known: said with their count, never a fall`, !stale.falls.length && !all.falls.length && stale.lines.length === 1 && stale.lines[0].startsWith(`not read now: ${at}: 1 unit strict last time, 1 stale`) && all.lines.length === 1 && all.lines[0].startsWith(`not read now: ${at}: 2 units strict last time, 2 stale`) && hid(stale) && hid(all), JSON.stringify([stale, all]));
      const fixed = diff(set, [L('d1', ['u1', 'u2'], [], []), L('d2', ['u2'], ['u1'], [])], L('d3', ['u1', 'u2'], [], []));
      ok(`strictDiff (${set || 'panel'}): strict, then stale, then strict again moved nothing`, !fixed.lines.length, JSON.stringify(fixed));
      const def = diff(set, [L('d1', ['u1', 'u2'], [], [])], L('d2', ['u2'], [], ['u1'], { definition: 3 }));
      ok(`strictDiff (${set || 'panel'}): lines of two definitions are not compared, and that is said`, !def.falls.length && def.lines.length === 1 && def.lines[0].startsWith(`not compared: ${at}: read under definition 3, last under 2`) && hid(def), JSON.stringify(def));
      const past = diff(set, [L('d1', ['u1'], [], []), L('d2', [], [], ['u1'], { definition: 1 })], L('d3', [], [], ['u1']));
      ok(`strictDiff (${set || 'panel'}): the last line of the same definition is the base, past one of another`, past.falls.length === 1, JSON.stringify(past)); }
    // (1) a unit's state now is the last new line's that knew it: a round that left it stale takes back no fall, one that read it strict does
    for (const set of [null, 'held-out']) { const at = `lib-a self${set ? ' held-out' : ''}`, st = (l) => (set ? strictState({}, { self: l }) : strictState({ self: l })), d1 = L('d1', ['u1', 'u2'], [], []), d2 = L('d2', ['u2'], [], ['u1']);
      const twice = async (d3) => { let n = 0; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], meetsOf: meetsFake(() => true), strictOf: async () => st([d1, d2, d3].slice(0, ++n)) }); return { ...t, n }; };
      for (const [how, d3] of [['stale', L('d3', ['u2'], ['u1'], [])], ['refused', L('d3', ['u2'], [], [])]]) { const t = await twice(d3);
        ok(`measureAll (1, ${set || 'panel'}): fallen in the first round, ${how} in the second is a fall, exit 1`, t.n === 3 && t.rc === 1 && t.said.filter((l) => l.startsWith(`fall: ${at}: `)).length === 1 && /; 1 fell from strict: /.test(t.said.at(-1)) && (!set || !t.said.some((l) => /\bu\d/.test(l))), t.said.join('\n'));
        ok(`strictDiff (1, ${set || 'panel'}): the next run holds it to the round that read it not strict, so says no second fall`, !strictDiff('lib-a', st([d1, d2, d3]), st([d1, d2, d3, L('d4', ['u2'], [], ['u1'])])).lines.length); }
      const back = await twice(L('d3', ['u1', 'u2'], [], []));
      ok(`measureAll (1, ${set || 'panel'}): fallen in the first round, strict again in the second is no fall`, back.n === 3 && back.rc === 0 && !/fell from strict/.test(back.said.at(-1)), back.said.join('\n')); }
    // a line written before strictSet: counted only over the units it read, so new strict units hide no fall
    const old = (date, strictly, read) => ({ date, commit: 'c', strictly, of: 6, definition: 2, stale: 0, read: Object.fromEntries(read.map((c) => [c, 1])) }), four = ['u1', 'u2', 'u3', 'u4'];
    const grew = diff('held-out', [old('d1', 3, four)], L('d2', ['u1', 'u5', 'u6'], [], ['u2', 'u3', 'u4']));
    ok('strictDiff (held-out): against a line that does not say which, units it never read offset no fall', JSON.stringify(grew.falls) === '["lib-a self held-out at least 2"]', JSON.stringify(grew));
    const since = diff('held-out', [old('d1', 3, four), L('d2', ['u1'], [], [])], L('d3', ['u1'], [], ['u2', 'u3', 'u4']));
    ok('strictDiff (held-out): and is still held to for the units a later, shorter line did not read', JSON.stringify(since.falls) === '["lib-a self held-out at least 2"]', JSON.stringify(since));
    const told = diff('held-out', [old('d1', 3, four), L('d2', ['u1'], [], ['u2', 'u3', 'u4'])], L('d3', ['u1'], [], ['u2', 'u3', 'u4']));
    ok('strictDiff (held-out): a fall a later line knew is not said again', !told.lines.length, JSON.stringify(told));
    // (2) such a line takes back what was known of the units it read: which of them were strict in it is not known
    const back = diff('held-out', [L('d1', ['u1', 'u2', 'u3'], [], []), old('d2', 2, ['u1', 'u2', 'u3'])], L('d3', ['u1', 'u2'], [], ['u3']));
    ok('strictDiff (2, held-out): a fall that line may already hold is not said as a new one', !back.falls.length && back.lines.length === 1 && back.lines[0].startsWith('not told apart: '), JSON.stringify(back));
    const more = diff('held-out', [L('d1', ['u1', 'u2', 'u3'], [], []), old('d2', 2, ['u1', 'u2', 'u3'])], L('d3', ['u1'], [], ['u2', 'u3']));
    ok('strictDiff (2, held-out): and one its count proves still is', JSON.stringify(more.falls) === '["lib-a self held-out at least 1"]', JSON.stringify(more));
    // the base read from the ledger itself, by status.mjs ledgers(): every line, older definitions too, a partial one left out
    const lroot = path.join(tmp, 'ledgers'), home = path.join(lroot, 'lib-a', 'figma-design-system'); fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true }); fs.writeFileSync(path.join(home, 'design-system-context.md'), '# context\n');
    fs.writeFileSync(path.join(home, 'round-trip', 'rounds.jsonl'), [{ leg: 'self', ...L('d0', ['u1'], [], [], { definition: 1 }) }, { leg: 'self', ...L('d1', ['u1'], [], []) }, { leg: 'self', set: 'held-out', ...L('d1', ['u9'], [], []) }, { leg: 'self', partial: true, ...L('d2', [], [], ['u1']) }].map((x) => JSON.stringify(x)).join('\n') + '\ntorn\n');
    const wasRoot = process.env.TOOLKIT_PROJECTS_ROOT; process.env.TOOLKIT_PROJECTS_ROOT = lroot;
    const st = strictOfLedgers('lib-a', ledgers(), ledgers({ set: 'held-out' })); if (wasRoot === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = wasRoot;
    ok('strictOfLedgers: every whole line of the ledger, an older definition\'s too, panel and held-out apart', !!st.self && st.self.at === 'd1 c' && st.self.lines.length === 2 && st.self.lines[0].definition === 1 && st['self held-out'].strictly === 1 && st['self held-out'].lines.length === 1, JSON.stringify(st)); }
  // (2026-12-21) one or two units not read, never three in a row: the leg is said with the count, its round and share left out
  { const legs = { legs: ['self', 'second'] }, unread = (n) => (log) => (log.endsWith('lib-a-self.log') ? n : 'x: 0 differing\n');
    const t = await go(['lib-a', 'lib-b'], () => 0, { ...legs, logOf: unread('hid-1: not read — Error: no browser\nok: 3 read\nhid-2: not read — Error: no browser\n') });
    ok('measureAll: a leg with units not read fails the run, the count said and no unit named, no round or share over it', t.rc === 1 && t.said.some((l) => /^measure: lib-a self: 2 units not read/.test(l)) && !t.said.some((l) => /hid-/.test(l)) && !t.ran.some((r) => r.log.endsWith('lib-a-round.log'))
      && !t.said.some((l) => /^measure: lib-a \S+ (read once|exit)/.test(l)) && t.said.some((l) => /^measure: lib-b \S+ (read once|exit)/.test(l)), t.said.join('\n'));
    // a component refused as a finding is the same at every measure: the round is taken, the share never said as the whole set's
    const r = await go(['lib-a'], () => 0, { ...legs, logOf: (log) => (log.endsWith('-self.log') ? 'hid-1: not read — no face [refused: fonts]\n' : log.endsWith('-second.log') ? 'hid-1: not read — no first reading\n' : 'fine\n') });
    ok('measureAll: a unit refused as a finding is said by count and the share said short of the whole set, its second leg no failure', r.rc === 0 && r.ran.some((x) => x.log.endsWith('-round.log')) && r.said.some((l) => /read once: .*not the whole set's: 1 unit refused, not read/.test(l)) && !r.said.some((l) => /hid-/.test(l)), r.said.join('\n'));
    const f = await go(['lib-a'], () => 0, { ...legs, logOf: () => 'x: 3 differing\n  not strict: x · rows 3\n' });
    ok('measureAll: a unit read with findings is a unit read', f.rc === 0 && !f.said.some((l) => /not read/.test(l)), f.said.join('\n')); }
  // (2026-12-21) a reused --out: a step's log is its own run's alone, never an old failure line's
  { const log = path.join(tmp, 'reused.log'); fs.writeFileSync(log, 'three failures in a row: stopped\n'); await runStep(tmp)(['-e', 'console.log("fine")'], log);
    ok('runStep: a step\'s log starts empty', fs.readFileSync(log, 'utf8') === 'fine\n', fs.readFileSync(log, 'utf8')); }
  // (6) a leg in the last measure with no strict line now is said, not skipped
  const legGone = strictDiff('lib-a', before, strictState({ self: line('d2', 3, { a: 1, b: 1, c: 1, d: 1 }, [nsd]) }, { self: { date: 'd2', commit: 'c', strictly: 5, of: 6 } }));
  ok('strictDiff (6): a leg in the last line and missing now is said, never skipped unsaid', legGone.lines.includes('not compared: lib-a second: no strict reading now (last d1 c: strictly 2 of 2)') && !legGone.falls.length, JSON.stringify(legGone));
  // (5) a project found in several ledgers under the root: said, never null with falls skipped unsaid
  { let thrown = ''; try { strictOfLedgers('lib-a', [{ home: '/x/a', last: {} }, { home: '/y/a', last: {} }]); } catch (e) { thrown = e.message; }
    ok('strictOfLedgers (5): found in several ledgers throws, naming them', /found in 2 ledgers \(\/x\/a, \/y\/a\)/.test(thrown) && !Object.keys(strictOfLedgers('lib-a', [])).length, thrown);
    const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => strictOfLedgers('lib-a', [{ home: '/x/a', last: {} }, { home: '/y/a', last: {} }]) });
    ok('measureAll (5): a project in several ledgers is said, falls not read', t.said.some((l) => /^measure: lib-a strict units not read: found in 2 ledgers/.test(l)), t.said.join('\n')); }
  // the run: the ledger read before the first step and after each round; a fall said, in done.log, and the run fails
  { let n = 0; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => (n++ ? now : before) });
    ok('measureAll falls: a fall and a rise said after the round, into done.log too; any fall fails the run, its last line naming each',
      t.rc === 1 && t.said.includes('fall: lib-a self: b left strict (rows 2 · left 0 · assisted 0 · unsaid text-width 1)') && t.said.some((l) => l.startsWith('rise: lib-a self: d now strict'))
      && t.done.some((l) => l.endsWith('fall: lib-a self: b left strict (rows 2 · left 0 · assisted 0 · unsaid text-width 1)'))
      && /^measure: no step failed; 2 fell from strict: lib-a self b, lib-a self held-out 1: /.test(t.said.at(-1)) && t.events.findIndex((e) => e.startsWith('say fall:')) > t.events.indexOf('end lib-a-round'), t.said.join('\n')); }
  { let n = 0; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => (n++ ? strictState({ self: line('d2', 4, { a: 1, b: 1, c: 1, d: 1 }, []) }) : before) });
    ok('measureAll falls: rises alone fail nothing', t.rc === 0 && t.said.some((l) => l.startsWith('rise: lib-a self: d now strict')) && !t.said.some((l) => l.startsWith('fall:')) && /^measure: no step failed: /.test(t.said.at(-1)), t.said.join('\n')); }
  { const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], strictOf: async () => { throw new Error('no ledger'); } });
    ok('measureAll falls: a ledger that cannot be read is said, and fails nothing', t.rc === 0 && t.said.includes('measure: lib-a strict units not read: no ledger'), t.said.join('\n')); }
  { let n = 0; const t = await go(['lib-a'], (args) => (args.includes('--round') ? 2 : 0), { legs: ['self', 'second'], strictOf: async () => (n++ ? now : before) });
    ok('measureAll falls: a round that failed is not compared', n === 1 && !t.said.some((l) => l.startsWith('fall:')), t.said.join('\n')); } }

// the base (report 57317848): before each step, the pinned tree asked as eval's guard asks; a move stops the run at once
{ let n = 0; const t = await go(['lib-a', 'lib-b'], () => 0, { legs: ['self', 'second'], ms: (log) => (log.includes('/lib-b-') ? 1 : 30), baseRefusal: (p) => (++n > 3 ? `refused: this toolkit checkout (HEAD) is behind origin/main, and ${p} is a real project` : null) });
  const moved = t.said.filter((l) => /^measure: stopped before/.test(l));
  ok('measureAll base: a move found before a step stops every chain at once, in one line; no step runs after it, the run fails and says so',
    t.rc === 1 && moved.length === 1 && /^measure: stopped before lib-[ab] \S+: the base moved: refused: this toolkit checkout \(HEAD\) is behind origin\/main/.test(moved[0]) && t.ran.length === 3
    && t.done.some((l) => /skipped: the base moved/.test(l)) && /^measure: a step failed \(the base moved\): /.test(t.said.at(-1)) && !t.said.some((l) => /read once/.test(l)), `${t.ran.length}\n${t.done.join('\n')}\n${t.said.join('\n')}`); }
{ const asked = []; const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], stale: always([]), baseRefusal: (p) => { asked.push(p); return null; } });
  ok('measureAll base: asked before each step that runs, never a skipped one; none moved, nothing stops', t.rc === 0 && asked.length === 4 && t.ran.length === 4, `${asked.length} ${t.ran.length}`); }
// (3) the refusal's own text said; "the base moved" only for the behind-origin one
{ const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], baseRefusal: () => 'refused: lib-a has no trial copy here' });
  ok('measureAll base (3): a refusal not behind origin is said in its own text, never as the base moved',
    t.rc === 1 && t.said.includes('measure: stopped before lib-a derive: the pinned guard refused: refused: lib-a has no trial copy here') && !t.said.some((l) => /base moved/.test(l)) && !t.done.some((l) => /base moved/.test(l)) && !t.ran.length, t.said.join('\n')); }
// (7, 2) the pinned tree's own trial.cjs, asked in a process from that tree; a crash said and stops as a refusal does
{ const tree = (body) => { const d = fs.mkdtempSync(path.join(tmp, 'tree-')); fs.mkdirSync(path.join(d, 'tools', 'shared'), { recursive: true }); fs.writeFileSync(path.join(d, 'tools', 'shared', 'trial.cjs'), body); return d; };
  const refusing = tree("exports.labelRefusal = (p) => `refused in ${require('fs').realpathSync(process.cwd())} under ${process.env.TOOLKIT_PROJECTS_ROOT}: ${p}`;"), allowing = tree('exports.labelRefusal = () => null;'), crashing = tree("exports.labelRefusal = () => { throw new Error('guard broke'); };");
  ok('baseRefusalIn (7): the pinned tree\'s own trial.cjs labelRefusal, in a process from that tree under the root', baseRefusalIn(refusing, '/r')('lib-a') === `refused in ${fs.realpathSync(refusing)} under /r: lib-a` && baseRefusalIn(allowing, '/r')('lib-a') === null);
  const why = baseRefusalIn(crashing, '/r')('lib-a');
  ok('baseRefusalIn (2): a guard child that crashes is said, never null', /^the pinned tree's guard did not answer \(exit 1\): .*guard broke/.test(why || ''), String(why));
  const t = await go(['lib-a'], () => 0, { legs: ['self', 'second'], baseRefusal: baseRefusalIn(crashing, '/r') });
  ok('measureAll base (2): a crashed guard stops the run before any step, said on a line', t.rc === 1 && !t.ran.length && t.said.some((l) => /^measure: stopped before lib-a derive: the pinned guard failed: the pinned tree's guard did not answer/.test(l)), t.said.join('\n')); }

// the land queue: waited on before the tree is pinned, polled with a cap
{ const said = [], slept = []; let n = 0;
  const r = await waitQueue(() => (n++ < 2 ? [{ branch: 'worktree-x', sha: 'abcdef123456', at: 0 }] : []), { say: (l) => said.push(l), sleep: async (ms) => { slept.push(ms); }, every: 10, cap: 100 });
  ok('waitQueue: queued lands said once, by branch, then polled until the queue is empty', r === true && slept.length === 2 && said.length === 2 && /^measure: waits on bin\/land's queue \(worktree-x abcdef12\)/.test(said[0]) && /queue drained/.test(said[1]), said.join('\n')); }
{ const said = []; let t = 0;
  const r = await waitQueue(() => [{ branch: 'worktree-x', sha: 'abcdef123456', at: 0 }], { say: (l) => said.push(l), sleep: async (ms) => { t += ms; }, every: 10, cap: 35, now: () => t });
  ok('waitQueue: past its cap it goes on, said (the base check before each step stops it at a move)', r === false && t >= 35 && t <= 45 && /still queued after/.test(said.at(-1)), said.join('\n')); }
{ const said = []; const r = await waitQueue(() => [], { say: (l) => said.push(l), sleep: async () => { throw new Error('slept'); } });
  ok('waitQueue: an empty queue waits for nothing and says nothing', r === true && !said.length); }
// (4) an entry whose bin/land is gone is skipped, said once; one alive, or with no pid, is waited on
{ const said = [], slept = []; let n = 0;
  const r = await waitQueue(() => [{ branch: 'worktree-dead', sha: 'deadbeef0000', at: 0, pid: 999999 }, ...(n++ < 1 ? [{ branch: 'worktree-live', sha: 'abcdef123456', at: 1, pid: 42 }] : [])],
    { say: (l) => said.push(l), sleep: async (ms) => { slept.push(ms); }, every: 10, cap: 50, now: () => slept.length * 10, alive: (pid) => pid === 42 });
  ok('waitQueue (4): an entry whose pid is not alive is skipped, said once; a live one waited on', r === true && slept.length === 1 && said.filter((l) => /skips bin\/land's queue entry worktree-dead deadbeef: its bin\/land \(pid 999999\) is gone/.test(l)).length === 1 && said.some((l) => /waits on bin\/land's queue \(worktree-live abcdef12\)/.test(l)), said.join('\n')); }
{ const said = [], slept = [];
  const r = await waitQueue(() => [{ branch: 'worktree-dead', sha: 'deadbeef0000', at: 0, pid: 999999 }], { say: (l) => said.push(l), sleep: async (ms) => { slept.push(ms); }, every: 10, cap: 50, now: () => slept.length * 10, alive: always(false) });
  ok('waitQueue (4): a queue of dead entries alone waits for nothing (never the full hour)', r === true && !slept.length, said.join('\n'));
  let polls = 0; const r2 = await waitQueue(() => (polls++ < 1 ? [{ branch: 'worktree-old', sha: 'abcdef123456', at: 0 }] : []), { say: () => {}, sleep: async () => {}, every: 10, alive: always(false) });
  ok('waitQueue (4): an entry with no pid (queued before entries carried it) is waited on', r2 === true && polls === 2); }
ok('pidAlive (4): the liveness worktree.mjs sweeps by, this process alive', (await import('../shared/worktree.mjs')).pidAlive(process.pid) === true);
// (7) the tree pinned only after the queue is waited on, and no wait where a label is unknown
{ const ev = [], q = () => { ev.push('queued'); return []; };
  const t = await pinAfterQueue(true, q, () => { ev.push('pin'); return 'tree'; }, async (queued) => { ev.push('wait'); queued(); });
  ok('pinAfterQueue (7): the queue waited on, then the tree pinned', t === 'tree' && ev.join() === 'wait,queued,pin', ev.join());
  ev.length = 0; await pinAfterQueue(false, q, () => { ev.push('pin'); }, async () => { ev.push('wait'); });
  ok('pinAfterQueue (7): a label unknown: no wait, pinned (and refused) at once', ev.join() === 'pin', ev.join()); }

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
