/* phases.mjs: a phase's target is fixed before its work starts; and the clash list is data every entry of which is settled. */
import { checkBase } from './gate-base.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { lockProblems, unread, overLimit } from './phases.mjs';
import { DEFINITION_VERSION, NAMED_GAPS } from '../component-contract/eval-compare.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let n = 0;
const ok = (name, cond, got) => { if (!cond) { console.error(`FAIL ${name}`, got === undefined ? '' : JSON.stringify(got)); process.exitCode = 1; } else n++; };
const code = { definition: 5, namedGaps: ['g'] }, crit = (more = {}) => ({ id: 'share', says: 's', over: 'the five', read: 'node x', start: 90, target: { atLeast: 95 }, ...more });
const faults = (more = {}) => ({ ...crit(), id: 'axe', target: { bad: 0 }, limits: { lib: 3 }, ...more });
const phase = (more = {}, ...criteria) => ({ P: { opened: '2026-01-01', definition: 5, namedGaps: ['g'], criteria: criteria.length ? criteria : [crit(), faults()], ...more } });
const only = (got, re) => got.length === 1 && re.test(got[0]);

ok('a record that stands is not refused', !lockProblems(phase(), phase(), code).length);
ok('a target loosened after the phase opened is refused', only(lockProblems(phase({}, crit({ target: { atLeast: 90 } }), faults()), phase(), code), /loosened/));
ok('…a fault count too', only(lockProblems(phase({}, crit(), faults({ target: { bad: 2 } })), phase(), code), /loosened/));
ok('…one made harder is not', !lockProblems(phase({}, crit({ target: { atLeast: 98 } }), faults()), phase(), code).length);
ok('…"none worse" may become a count of faults, never the other way', !lockProblems(phase({}, crit(), faults()), phase({}, crit(), faults({ target: { worse: 0 } })), code).length && only(lockProblems(phase({}, crit(), faults({ target: { worse: 0 } })), phase(), code), /loosened/));
ok('a criterion removed, counted over less, or left with no command is refused', only(lockProblems(phase({}, crit()), phase(), code), /removed/)
  && only(lockProblems(phase({}, crit({ over: 'three' }), faults()), phase(), code), /counted over/) && only(lockProblems(phase({}, crit({ read: null, step: 'x' }), faults()), phase(), code), /no command reads it/));
ok('a phase does not open with a criterion nothing reads, though a step would build it, and one not opened may', only(lockProblems(phase({}, crit(), crit({ id: 'later', read: null, step: 'x' })), null, code), /^P later: no command reads it/)
  && !lockProblems(phase({ opened: undefined }, crit({ read: null, step: 'x' })), null, code).length);
ok('a limit may fall and never rise', !lockProblems(phase({}, crit(), faults({ limits: { lib: 1 } })), phase(), code).length && only(lockProblems(phase({}, crit(), faults({ limits: { lib: 4 } })), phase(), code), /limit rose/));
ok('new work is added without moving a target', !lockProblems(phase({}, crit(), faults(), crit({ id: 'new' })), phase(), code).length);
ok('a new way of counting is refused until every library is recounted', only(lockProblems(phase(), phase(), { ...code, definition: 6 }), /recount/));
const recount = (was, now) => phase({ recount: { from: 5, to: 6, was, now } });
ok('…and both numbers must meet the bar', !lockProblems(recount({ a: 96 }, { a: 97 }), phase(), { ...code, definition: 6 }).length && only(lockProblems(recount({ a: 90 }, { a: 100 }), phase(), { ...code, definition: 6 }), /under 95%/)
  && only(lockProblems(recount({ a: 96, b: 96 }, { a: 96 }), phase(), { ...code, definition: 6 }), /recount/));
ok('a gap no longer set aside counts stricter, and stands', !lockProblems(phase(), phase(), { ...code, namedGaps: [] }).length);
ok('a new kind of gap set aside is refused', only(lockProblems(phase(), phase(), { ...code, namedGaps: ['g', 'h'] }), /set aside/));
ok('an exit names each criterion nothing reads', unread(phase({}, crit(), crit({ id: 'bytes', read: null, step: 'build it' })).P).join() === 'bytes: no command reads it (build it)');
const o = overLimit({ a: 2, b: 5, c: 1 }, { a: 3, b: 5 });
ok('a library with more unanswered states than its limit is refused, one not counted is said', o.over.length === 1 && /^a: 3/.test(o.over[0]) && o.unread.join() === 'c', o);

const own = lockProblems(read('tools/component-contract/phases.json'), null, { definition: DEFINITION_VERSION, namedGaps: Object.keys(NAMED_GAPS) });
ok('the toolkit\'s own record stands', !own.length, own);

// the clash list: what Figma and code cannot both say, each with one rule, who decides it and where that is read
const clashes = read('tools/component-contract/clashes.json'), STATUS = ['held', 'differs', 'missing', 'untested', 'unknown', 'n/a'], BY = /platform|setting|person/;
const wrong = clashes.filter((c) => !c.id || !c.clash || !c.rule || !BY.test(c.decidedBy || '') || !/^https:\/\//.test(c.source || '') || !STATUS.includes(c.status) || (!['held', 'n/a'].includes(c.status) && !/^S\d/.test(c.stage || ''))).map((c) => c.id);
ok('every clash has a rule, who decides it, a source, where it stands and, while open, the stage that settles it', !wrong.length, wrong);
ok('each is there once', new Set(clashes.map((c) => c.id)).size === clashes.length);
const files = (t) => [...String(t || '').matchAll(/[\w./-]*test-[\w-]+\.(?:mjs|cjs|js)/g)].map((m) => m[0]), at = (f) => (['tools/component-contract', 'tools/parity', 'tools/snapshot', 'tools/shared', 'tools'].map((d) => `${d}/${f}`)).some((p) => fs.existsSync(path.join(ROOT, p)));
const bare = clashes.filter((c) => c.status === 'held' && !(files(c.test).length && files(c.test).every(at))).map((c) => `${c.id}: ${c.test || 'no test'}`);
ok('one called held names a test that exists', !bare.length, bare);
// --check judges main's record from the run's base (gate-base.mjs checkBase, its one owner): where checkBase says a
// TOOLKIT_CHECK_BASE judges nothing (at main's own tip, a value that is not a commit) it fails and says so, never reading
// origin/main's record instead; on a branch the value is ignored
const noBase = spawnSync(process.execPath, [path.join(ROOT, 'tools/shared/phases.mjs'), '--check'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_CHECK_BASE: 'no-such-commit' } });
const said = checkBase(ROOT, { given: 'no-such-commit' }).bad;
ok('--check follows checkBase on a TOOLKIT_CHECK_BASE that is not a commit', said ? noBase.status === 1 && noBase.stderr.includes(said) : !/not a commit/.test(noBase.stderr), noBase.stderr);
console.log(`${n} passed`);
