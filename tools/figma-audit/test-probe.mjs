import assert from 'node:assert/strict';
import { probe } from './probe.mjs';
import { gives } from '../shared/fixtures/answers.mjs';

const world = (o = {}) => ({
  service: () => ('svc' in o ? o.svc : { port: 9300, pid: 7 }),
  listeners: () => o.listeners || ['7'],
  servicePids: () => o.servicePids || [],
  status: async () => ({ files: [{ fileKey: o.file || 'F' }] }),
  own: o.own || false,
  exec: async (svc, f, code) => o.own && code.startsWith('const OWN = true;') ? { instances: 'ok', font: 1, library: "not needed: this is the library's own file, whose components the drawing takes from it" } : (code === 'return 1' ? (o.hang ? new Promise(() => {}) : 1) : o.inFile instanceof Error ? Promise.reject(o.inFile) : (o.inFile || { instances: 'ok', font: 3, library: 40 })),
});
const run = async (o) => (await probe('lib', 'F', world(o))).map((x) => `${x.skipped ? 'skip' : x.ok ? 'ok' : 'FAIL'} ${x.check}${x.ok ? '' : `: ${x.said}`}`);
const last = async (o) => (await run(o)).at(-1);

assert.deepEqual(await run({}), ['ok service', 'ok port', 'ok connected', 'ok answers', 'ok instances', 'ok library'], 'a healthy bridge passes every check');
assert.match(await last({ svc: null }), /FAIL service: no docs service running for lib/);
assert.match(await last({ listeners: ['7', '99'] }), /FAIL port: mode 4: another process \(99\)/, 'a second listener on the port is the clash');
assert.match(await last({ file: 'G' }), /FAIL connected: mode 1: F is not connected to the service on port 9300 \(connected: G\): open the file in Figma and run the Desktop Bridge plugin in it/);
// the keys the caller lends through the cloud reach the in-file check as LENT, never in the library's own file
{ const sent = [];
  let lentAsked = null;
  const w = (own) => ({ ...world({ own }), own, keys: own ? [] : [['A', true], ['B', false], ['C', true]], lend: async (f, list, exec) => { lentAsked = [f, list, await exec('return 7', 1000)]; return { lent: { A: { id: '1:175' } }, missing: [] }; }, exec: async (svc, f, code) => { sent.push(code); return code === 'return 1' ? 1 : code === 'return 7' ? 7 : { instances: 'ok', font: 1, library: 5 }; } });
  await probe('lib', 'F', w(false));
  assert.ok(sent.some((c) => c.startsWith('const KEYS = [["A",true],["B",false],["C",true]];\nconst LENT = {"A":{"id":"1:175"}};')), 'the lent keys go in with the keys');
  assert.deepEqual(lentAsked, ['F', [{ key: 'A' }, { key: 'B' }], 7], 'only the two keys the check imports are lent, its alive check through the bridge on this file');
  sent.length = 0; await probe('lib', 'F', w(true));
  assert.ok(!sent.some((c) => c.includes('const LENT')), 'nothing lent in the library\'s own file'); }
// each call says what it does in that file, and the door lets it by for that kind alone: a plain read says none
{ const { sendRefusal } = await import('../component-contract/draw-target.mjs'), said = [], facts = () => ({ registered: new Set(['F', 'G']), unread: [], toolkitLibraries: new Set() });
  const w = { ...world(), keys: [['A', true]], fresh: () => ({ styles: [['S', 'style']], components: [] }), status: async () => ({ files: [{ fileKey: 'F' }, { fileKey: 'G' }] }), lend: async (f, list, exec) => { await exec('figma.createPage()', 1000, { does: 'reads' }); return { lent: {} }; },
    exec: async (svc, f, code, ms, says) => { said.push([code, says, sendRefusal(f, { does: 'reads', ...says, code, facts })]); return code === 'return 1' ? 1 : code.includes('let offline = null') ? 'imports' : { instances: 'ok', font: 3, library: { unreachable: 'Unable to establish connection to Figma', keys: [['A', true]] } }; } };
  await probe('lib', 'F', w);
  const [trivial, lent, inFile, elsewhere] = said;
  assert.equal(said.length, 4, 'the trivial call, the lend, the in-file checks and another file asked');
  assert.deepEqual([(trivial[1] || {}).leaves, trivial[2]], [undefined, null], 'the trivial call is a plain read');
  assert.match(lent[2] || '', /its code may write: figma\.createPage/, 'a call of the lend is judged by its own code, no kind lent to it');
  assert.equal(inFile[2] || elsewhere[2], null); assert.equal(inFile[1].leaves, 'probe'); assert.equal(elsewhere[1].leaves, 'import');
  assert.ok(said.every(([, s]) => !['snapshot', 'dry-run', 'screens-scan'].includes(s && s.leaves)), 'the probe makes no page, and names no kind that does'); }
// no service: the one fix its caller names (eval.mjs --draw: the run that starts one), else where the README says
assert.match((await probe('lib', 'F', { ...world({ svc: null }), serviceFix: 'draw through eval.mjs --projects lib --draw' })).at(-1).said, /^no docs service running for lib: draw through eval\.mjs --projects lib --draw$/, 'the caller\'s one fix is said');
assert.match(await last({ inFile: { instances: 'gone', font: 1, library: 1 } }), /FAIL instances: mode 5/, 'a layer inside an instance gone by id is the degraded plugin');
assert.match(await last({ inFile: new Error('Execution timed out after 40000ms') }), /FAIL library: mode 3/, 'the in-file checks timing out is the stalled library API');
assert.match(await last({ inFile: new Error('wrong_file_not_open') }), /FAIL library: the in-file checks failed: wrong_file_not_open/, 'any other error is said as it is, never as mode 3');
assert.match(await last({ inFile: { instances: 'ok', font: 1, library: { error: 'component not published' } } }), /FAIL library: a library component did not import \(component not published\)/, 'an import refused is not a stall');
assert.match(await last({ inFile: { instances: { error: 'node does not exist' }, font: 1, library: 1 } }), /FAIL instances: mode 5\?/, 'reading inside an instance throwing points at the degraded plugin');
assert.deepEqual(await run({ listeners: ['7', '8'], servicePids: [8] }), ['ok service', 'ok port', 'ok connected', 'ok answers', 'ok instances', 'ok library'], 'the service\'s own --watch child listening is the service');
const t0 = Date.now();
assert.match(await last({ hang: true }), /FAIL answers: mode 1: a trivial call: no answer in 12 s/, 'a call that never answers is given up on, never waited for');
// (it gives up at its 12 s bound, never waits on: under a loaded land the rest of the run adds seconds, so the margin is wide)
assert.ok(Date.now() - t0 < 30000);
assert.deepEqual(await run({ inFile: { instances: 'none on this page', font: 2, library: 'no library instance on this page' } }), ['ok service', 'ok port', 'ok connected', 'ok answers', 'skip instances', 'skip library'], 'nothing to check is said as skipped, neither failed nor passed');
// the library's own file: the bridge is told so, and the import is not asked (a stray other-library instance on the
// page would otherwise fail a drawing that never imports)
assert.deepEqual(await run({ own: true, inFile: { instances: 'ok', font: 1, library: { error: 'not published' } } }), ['ok service', 'ok port', 'ok connected', 'ok answers', 'ok instances', 'skip library'], 'in the library\'s own file the import is not asked');
// Figma's plugin parser refuses the text "import (" anywhere in the code, a comment too ("possible import expression
// rejected"), so the code sent to the file never holds it
{ const { IN_FILE } = await import('./probe.mjs'); assert.ok(!/\bimport\s*\(/.test(IN_FILE), 'the in-file code holds no text Figma reads as an import'); }
// the instance read: in the library's own file only its own components' instances, and the first of three that reads
// back passes (one whose insides are another library's can fail alone), run as Figma runs it
{
  const { IN_FILE } = await import('./probe.mjs');
  const inst = (remote, reads, key) => ({ children: [].concat(reads).map((id) => typeof id === 'string' ? { id } : id), getMainComponentAsync: async () => ({ remote, key }) });
  const errors = { throws: 'Unable to establish connection to Figma', other: 'node does not exist', near: 'No connection to Figma' };
  const run2 = async (own, insts, importThrows = null) => {
    const figma = { currentPage: { findAllWithCriteria: () => insts }, getNodeByIdAsync: async (id) => { if (errors[id]) throw new Error(errors[id]); return id === 'ok' ? {} : null; }, loadFontAsync: async () => {}, importComponentByKeyAsync: async (key) => { const t = typeof importThrows === 'function' ? importThrows(key) : importThrows; if (t) throw new Error(t); } };
    return new (async () => {}).constructor('figma', (own ? 'const OWN = true;\n' : '') + IN_FILE)(figma);
  };
  const runIn = async (own, insts) => (await run2(own, insts)).instances;
  assert.equal(await runIn(true, [inst(true, 'throws'), inst(false, 'throws'), inst(false, 'ok')]), 'ok', 'a later own instance that reads back passes');
  // an own instance's insides that Figma answers "Unable to establish connection" for: an id it cannot find (issue #133),
  // mode 5, never Figma's servers down; outside the own file the same is still unreachable (carbon's tab, 2026-12-07)
  assert.equal(await runIn(true, [inst(false, 'throws')]), 'gone', "an own instance's insides unread with the connection error: mode 5");
  assert.equal(await runIn(true, [inst(true, 'ok')]), "none of this file's own on this page", 'another library\'s instance is not read in the own file');
  assert.deepEqual(await runIn(false, [inst(false, 'other'), inst(false, 'other'), inst(false, 'other'), inst(false, 'ok')]), { error: 'node does not exist' }, 'three that fail are a failure, the fourth not tried');
  assert.equal(await runIn(false, [inst(false, 'gone')]), 'gone', 'an instance whose insides are gone by id is still mode 5');
  // a connection error is Figma failing to fetch remote insides from its servers, not the degraded plugin
  assert.deepEqual(await runIn(false, [inst(false, 'throws'), inst(false, 'throws'), inst(false, 'throws'), inst(false, 'ok')]), { unreachable: errors.throws }, 'only connection errors: unreachable, the fourth not tried');
  assert.equal(await runIn(false, [inst(false, 'throws'), inst(false, 'gone')]), 'gone', 'a connection error and a null read: mode 5');
  assert.deepEqual(await runIn(false, [inst(false, 'throws'), inst(false, 'other')]), { error: errors.other }, 'a connection error and another throw: a failure');
  assert.deepEqual(await runIn(false, [inst(false, 'near')]), { error: errors.near }, 'only Figma\'s own connection error is excused');
  assert.equal(await runIn(false, [inst(false, [{ id: 'throws', type: 'INSTANCE' }, { id: 'ok', type: 'TEXT' }])]), 'ok', 'the first child that is not an instance is the one read');
  assert.deepEqual((await run2(false, [inst(true, 'ok')], errors.throws)).library.unreachable, errors.throws, 'an import that cannot reach Figma\'s servers is unreachable');
  assert.equal(await runIn(false, [inst(false, 'gone'), inst(false, 'other')]), 'gone', 'a null read and another throw: mode 5');
  // a lookup that never answers (Figma's desktop app, an instance's layer, carbon 2026-12-08): bounded (READ_MS here,
  // 11 s in Figma), counted, two ending the step, never the whole check held to its timeout and said as mode 3
  {
    const fast = async (own, insts, pre = '') => new (async () => {}).constructor('figma', 'const READ_MS = 30;\n' + pre + (own ? 'const OWN = true;\n' : '') + IN_FILE)({ currentPage: { findAllWithCriteria: () => insts }, getNodeByIdAsync: async (id) => { if (id === 'hangs') return new Promise(() => {}); if (errors[id]) throw new Error(errors[id]); return id === 'ok' ? {} : id === 'lent' ? { key: 'A' } : null; }, loadFontAsync: async () => {}, importComponentByKeyAsync: async () => ({}), importComponentSetByKeyAsync: async () => new Promise(() => {}) });
    for (const own of [true, false]) {
      const r = await fast(own, [inst(false, 'hangs'), inst(false, 'hangs'), inst(false, 'ok')]);
      assert.deepEqual(r.instances, { unanswered: 2 }, `two reads that never answer end the step (own ${own})`);
      assert.ok(r.font !== undefined && r.library !== undefined, `and the font and library steps still run (own ${own})`);
      assert.equal((await fast(own, [inst(false, 'hangs'), inst(false, 'ok')])).instances, 'ok', `a hung read, then one that reads back: ok (own ${own})`);
      assert.equal((await fast(own, [inst(false, 'hangs'), inst(false, 'gone')])).instances, 'gone', `a hung read and a null read: mode 5 (own ${own})`);
    }
    assert.deepEqual((await fast(false, [inst(false, 'hangs'), inst(false, 'other')])).instances, { error: errors.other }, 'a hung read and another throw: the throw');
    assert.deepEqual((await fast(false, [inst(false, 'hangs'), inst(false, 'throws')])).instances, { unreachable: errors.throws, unanswered: 1 }, 'a hung read and a connection error: unreachable, the hang counted');
    const hangsMain = { children: [{ id: 'ok' }], getMainComponentAsync: () => new Promise(() => {}) };
    assert.deepEqual((await fast(true, [hangsMain, hangsMain, inst(false, 'ok')])).instances, { unanswered: 2 }, 'a main lookup that never answers is bounded too');
    // the lent id's lookup is bounded as well: one past it falls to the import (a set here, which hangs: so a lent id answering returns first)
    assert.equal(typeof (await fast(false, [], 'const KEYS = [["A", false]];\nconst LENT = {"A":{"id":"hangs"}};\n')).library, 'number', 'a lent lookup that never answers falls to the import');
    const said = async (own) => (await probe('lib', 'F', { ...world({ inFile: { instances: { unanswered: 2 }, font: 1, library: 1 } }), own })).find((o) => o.check === 'instances');
    assert.ok((await said(false)).skipped && /never answered in 11 s.*the import below decides/.test((await said(false)).said), 'said as not checked, the import deciding');
    assert.ok((await said(true)).skipped && /the draw goes on/.test((await said(true)).said) && !/import below/.test((await said(true)).said), "in the library's own file: no import claimed");
  }
  // in the own file, a main lookup Figma does not answer is an instance of a library this account cannot see (issue
  // #133's error), never Figma's servers down: passed over, as another library's instance is (carbon refused, 2026-12-07)
  const lookupFails = { children: [{ id: 'ok' }], getMainComponentAsync: async () => { throw new Error(errors.throws); } };
  assert.equal(await runIn(true, [lookupFails, inst(false, 'ok')]), 'ok', 'an unanswered lookup is passed over, a later own instance read');
  assert.equal(await runIn(true, [lookupFails]), "none of this file's own on this page", 'only unanswered lookups in the own file: none of its own, never unreachable');
  // every unanswered lookup waits Figma's 10 s, so each counts toward the three tries: never 200 waits
  {
    let asked = 0;
    const slowLookup = (kid = 'throws') => () => ({ children: [{ id: kid }], getMainComponentAsync: async () => { asked++; throw new Error(errors.throws); } });
    assert.equal(await runIn(true, Array.from({ length: 6 }, slowLookup())), "none of this file's own on this page", 'six unanswered lookups in the own file: none of its own');
    assert.ok(asked <= 3, `unanswered lookups in the own file wait at most three times (waited ${asked})`);
    // two unanswered lookups leave the third try to a read of an own instance, which a degraded plugin fails
    assert.equal(await runIn(true, [lookupFails, lookupFails, inst(false, 'gone')]), 'gone', 'two unanswered lookups, then an own instance\'s null read: mode 5');
    asked = 0;
    // (children that read back: the instance step waits on nothing, and does not look up mains outside the own file)
    assert.deepEqual((await run2(false, Array.from({ length: 6 }, slowLookup('ok')))).library.unreachable, errors.throws, 'unanswered lookups in the library step: unreachable');
    assert.ok(asked <= 3, `unanswered lookups in the library step wait at most three times (waited ${asked})`);
    // one count of waits for both steps: three unanswered reads leave the library step none, so it calls nothing
    let calls = 0;
    const spent = await run2(false, [inst(false, 'throws'), inst(false, 'throws'), inst(false, 'throws'), ...[0, 1].map((i) => ({ ...inst(true, 'ok', 'r' + i), getMainComponentAsync: async () => { calls++; return { remote: true, key: 'r' + i }; } }))], () => { calls++; return null; });
    assert.equal(calls, 0, 'three waits spent by the instance step: the library step makes no call');
    assert.equal(spent.library.unreachable, errors.throws, 'and says unreachable');
    let imported = 0;
    const lib = await run2(false, Array.from({ length: 6 }, (_, i) => inst(true, 'ok', 'k' + i)), () => { imported++; return errors.throws; });
    assert.ok(imported <= 3 && lib.library.unreachable, `unanswered imports wait at most three times (waited ${imported})`);
  }
  // the library step: an unreachable import beside a refused one still fails; one followed by a success is the time
  const byKey = { a: errors.throws, b: 'component not published' };
  assert.match((await run2(false, [inst(true, 'ok', 'a'), inst(true, 'ok', 'b')], (k) => byKey[k])).library.error || '', /none imported: component not published/, 'an unreachable import beside a refused one still fails');
  assert.equal(typeof (await run2(false, [inst(true, 'ok', 'a'), inst(true, 'ok', 'c')], (k) => byKey[k])).library, 'number', 'an unreachable import then one that imports: the time');
}
// the probe's reading: Figma's servers out of reach, for an instance's insides or an import, is no draw: every library
// import of the draw would wait out its bound and the first component outran its nine minutes (2026-12-04). It fails,
// naming the cause and the one fix, never as mode 5 or a stalled API; the file named by its name where the bridge gives it
{
  const down = { status: async () => ({ files: [{ fileKey: 'F', fileName: 'Scratch' }] }) };
  { const ownGone = (await probe('lib', 'F', { ...world({ inFile: { instances: 'gone', font: 1, library: 'not needed' } }), own: true })).find((o) => o.check === 'instances');
    assert.ok(ownGone.ok && ownGone.skipped && /draw goes on/.test(ownGone.said), "in the library's own file, mode 5 on the page left open is said and does not block the draw"); }
  // a layer on the page left open that met the connection error is no outage (#133: Figma says it of an id it cannot
  // find): said, never blocking; the import decides (carbon's and a project's connected files were refused, 2026-12-07)
  const said = (await probe('lib', 'F', { ...world({ inFile: { instances: { unreachable: 'Unable to establish connection to Figma after 10 seconds' }, font: 1, library: 1 } }), ...down })).find((o) => o.check === 'instances');
  assert.ok(said.ok && said.skipped && /the import below decides/.test(said.said), 'unreadable insides on the page left open: said, the draw not blocked');
  const after = (await probe('lib', 'F', { ...world({ inFile: { instances: { unreachable: 'Unable to establish connection to Figma' }, font: 1, library: 1 } }), ...down })).at(-1);
  assert.ok(after.ok && after.check === 'library', '…and the import step still runs and decides');
  const lib = (await probe('lib', 'F', world({ inFile: { instances: 'ok', font: 1, library: { unreachable: 'Unable to establish connection to Figma' } } }))).at(-1);
  assert.ok(!lib.ok && lib.check === 'library' && lib.unreachable, 'an unreachable import fails the probe');
}
// an unreachable import says only what was seen: the same keys are imported in the other open files. One that imports
// there puts it in this file's plugin tab; only every file failing is Figma's servers (one tab's imports had stopped
// answering with the network fine, and the probe said "Figma can't reach its servers", 2026-12-07)
{
  const OFF = 'Unable to establish connection to Figma';
  const asked = [];
  const across = (others, { keys = [['A', true]] } = {}) => ({
    ...world({}),
    status: async () => ({ files: [{ fileKey: 'F', fileName: 'Scratch' }, ...Object.keys(others).map((k) => ({ fileKey: k, fileName: 'File ' + k }))] }),
    exec: async (svc, f, code) => { if (code === 'return 1') return 1; if (f === 'F') return { instances: 'ok', font: 1, library: { unreachable: OFF, keys } }; asked.push(f + ':' + code.split('\n')[0]); const a = others[f]; return a instanceof Error ? Promise.reject(a) : a; },
  });
  const said = async (others, o) => (await probe('lib', 'F', across(others, o))).at(-1);
  const fine = await said({ G: 'imports', H: { offline: OFF } });
  assert.ok(!fine.ok && fine.unreachable && fine.said === `imports in Scratch are not answering (${OFF}); File G imports fine: close and reopen the Desktop Bridge plugin in Scratch`, `another file importing: this file's imports, never the servers (${fine.said})`);
  assert.ok(asked.includes('G:const KEYS = [["A",true]];'), 'the other file is asked the same keys');
  const all = await said({ G: { offline: OFF }, H: { offline: OFF } });
  assert.equal(all.said, `imports in every open file (Scratch, File G, File H) met "${OFF}": Figma can't reach its servers; reopen the Figma app, then run the bridge in Scratch`, 'every open file failing: the servers');
  const alone = await said({});
  assert.ok(alone.said.startsWith(`imports in Scratch are not answering (${OFF}); no other open file to compare:`) && !/can't reach its servers/.test(alone.said), 'no other file open: no outage claimed');
  const mixed = await said({ G: { offline: OFF }, H: new Error('an import: no answer in 27 s') });
  assert.ok(/no other open file imported to compare \(File G: Unable.*; File H: an import: no answer in 27 s\)/.test(mixed.said) && !/can't reach its servers/.test(mixed.said), `one file failing and one silent: no outage claimed (${mixed.said})`);
  asked.length = 0;
  const nokeys = await said({ G: 'imports' }, { keys: [] });
  assert.ok(asked.length === 0 && /no import was asked here to repeat in another file/.test(nokeys.said), 'no key tried here: nothing asked elsewhere, said so');
  // the code sent to the other file, run as Figma runs it
  const { ELSEWHERE } = await import('./probe.mjs');
  const runE = (answer) => new (async () => {}).constructor('figma', 'const KEYS = [["A", true], ["B", false]];\n' + ELSEWHERE)({ importComponentSetByKeyAsync: async (k) => { const a = answer(k); if (a) throw new Error(a); }, importComponentByKeyAsync: async (k) => { const a = answer(k); if (a) throw new Error(a); } });
  assert.equal(await runE((k) => (k === 'A' ? OFF : null)), 'imports', 'a key that imports elsewhere: imports');
  assert.deepEqual(await runE(() => OFF), { offline: OFF }, 'every key meeting the error elsewhere: offline');
  assert.deepEqual(await runE((k) => (k === 'A' ? OFF : 'not published')), { error: 'not published' }, 'another refusal elsewhere: said as it is');
  assert.ok(!/\bimport\s*\(/.test(ELSEWHERE), 'the code sent elsewhere holds no text Figma reads as an import');
}
// (2026-12-11) each failure names its cause, so the route chooser (to-figma.mjs chooseRoute) reads a field, never the
// prose: 'plugin' (the bridge's own, which the cloud does not share), 'servers' (Figma's servers out of reach from every
// open file), 'library' (an import the library refused)
{
  const OFF = 'Unable to establish connection to Figma';
  const causeOf = async (o) => (await probe('lib', 'F', world(o))).find((x) => !x.ok);
  const plugin = [{ svc: null }, { listeners: ['7', '99'] }, { file: 'G' }, { hang: true }, { inFile: { instances: 'gone', font: 1, library: 1 } }, { inFile: new Error('Execution timed out after 65000ms') }, { inFile: new Error('wrong_file_not_open') }, { inFile: { instances: 'ok', font: { error: 'no Inter' }, library: 1 } }];
  for (const o of plugin) assert.equal((await causeOf(o)).cause, 'plugin', `the bridge's own failure: ${JSON.stringify(o)}`);
  assert.equal((await causeOf({ inFile: { instances: 'ok', font: 1, library: { error: 'component not published' } } })).cause, 'library', 'an import refused is the library\'s');
  const across = (others) => ({ ...world({}), status: async () => ({ files: [{ fileKey: 'F' }, ...Object.keys(others).map((k) => ({ fileKey: k }))] }),
    exec: async (svc, f, code) => (code === 'return 1' ? 1 : f === 'F' ? { instances: 'ok', font: 1, library: { unreachable: OFF, keys: [['A', true]] } } : others[f]) });
  assert.equal((await probe('lib', 'F', across({ G: { offline: OFF } }))).at(-1).cause, 'servers', 'every open file offline: the servers');
  assert.equal((await probe('lib', 'F', across({ G: 'imports' }))).at(-1).cause, 'plugin', 'another file importing: this file\'s plugin');
  assert.equal((await probe('lib', 'F', across({}))).at(-1).cause, 'plugin', 'no other file to compare: no outage proven, the plugin');
}
// the code sent to the file parses as Figma reads it, an async function body (it is a template, so a quote escaped
// in the source arrives unescaped)
{ const { IN_FILE } = await import('./probe.mjs'); const AsyncFunction = (async () => {}).constructor; assert.doesNotThrow(() => new AsyncFunction('const OWN = true;\n' + IN_FILE), 'the in-file code parses'); }
// bin/audit probes through the trivial call only: it draws nothing and imports nothing, so the in-file checks are not run
assert.deepEqual((await probe('lib', 'F', world({ inFile: new Error('never asked') }), { through: 'answers' })).map((x) => x.check), ['service', 'port', 'connected', 'answers'], 'through answers stops after the trivial call');
// the library step imports the library's own keys from its stored snapshot, with a budget of its own: the page left open
// decides nothing (a project's drawing file was refused as Figma's servers down after the page's reads spent the three
// waits, no import ever asked, 2026-12-07)
{
  const { IN_FILE, keysOf } = await import('./probe.mjs');
  const OFF = 'Unable to establish connection to Figma after 10 seconds';
  const page = Array.from({ length: 4 }, () => ({ children: [{ id: 'x' }], getMainComponentAsync: async () => { throw new Error(OFF); } }));
  const runK = async (keys, answer) => {
    const asked = [];
    const imp = (kind) => async (key) => { asked.push(kind + ':' + key); const a = answer(key); if (a) throw new Error(a); return {}; };
    const figma = { currentPage: { findAllWithCriteria: () => page }, getNodeByIdAsync: async () => { throw new Error(OFF); }, loadFontAsync: async () => {}, importComponentByKeyAsync: imp('c'), importComponentSetByKeyAsync: imp('s') };
    const r = await new (async () => {}).constructor('figma', `const KEYS = ${JSON.stringify(keys)};\n` + IN_FILE)(figma);
    return { r, asked };
  };
  const ok = await runK([['A', true], ['B', false]], () => null);
  assert.equal(typeof ok.r.library, 'number', "a key that imports passes, though the page's reads spent every wait");
  assert.deepEqual(ok.asked, ['s:A'], 'a set key is imported as a set, and the first that imports ends the step');
  const second = await runK([['A', true], ['B', false]], (k) => (k === 'A' ? OFF : null));
  assert.equal(typeof second.r.library, 'number', 'the second key tried where the first met the connection error');
  assert.deepEqual(second.asked, ['s:A', 'c:B'], 'a component key is imported as a component');
  assert.deepEqual((await runK([['A', true], ['B', false]], () => OFF)).r.library, { unreachable: OFF, keys: [['A', true], ['B', false]] }, 'only connection errors on every key: unreachable');
  assert.match((await runK([['A', true]], () => 'not published')).r.library.error, /none of the library's own keys imported: not published/, 'another refusal is said as it is');
  // a key the cloud lent (LENT) is read by its id, never imported here: the desktop app's imports can all stall while a
  // lookup by id answers (2026-12-07)
  { const asked = [];
    const hang = (kind) => (key) => { asked.push(kind + ':' + key); return new Promise(() => {}); };
    const figma = { currentPage: { findAllWithCriteria: () => [] }, getNodeByIdAsync: async (id) => (id === '1:175' ? { key: 'A' } : null), loadFontAsync: async () => {}, importComponentByKeyAsync: hang('c'), importComponentSetByKeyAsync: hang('s') };
    const r = await new (async () => {}).constructor('figma', 'const KEYS = [["A", true]];\nconst LENT = {"A":{"id":"1:175"}};\n' + IN_FILE)(figma);
    assert.equal(typeof r.library, 'number', 'a lent key read by its id passes the library step');
    assert.deepEqual(asked, [], 'and no import is asked of the bridge'); }
  // a lent id whose node is another key's (or gone) is not taken: the key is imported, as without one
  { const asked = [];
    const figma = { currentPage: { findAllWithCriteria: () => [] }, getNodeByIdAsync: async (id) => (id === '1:175' ? { key: 'OTHER' } : null), loadFontAsync: async () => {}, importComponentByKeyAsync: async (k) => { asked.push('c:' + k); return {}; }, importComponentSetByKeyAsync: async (k) => { asked.push('s:' + k); return {}; } };
    const r = await new (async () => {}).constructor('figma', 'const KEYS = [["A", true]];\nconst LENT = {"A":{"id":"1:175"}};\n' + IN_FILE)(figma);
    assert.equal(typeof r.library, 'number', 'the import passes the library step');
    assert.deepEqual(asked, ['s:A'], 'a lent id of another key falls to the import'); }
  // the keys: a set's key or a component's, at most two, by folder name, none hidden from publishing nor lacking a key
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-keys-'));
  const put = (f, j) => { fs.mkdirSync(path.join(d, f)); fs.writeFileSync(path.join(d, f, 'figma.json'), JSON.stringify(j)); };
  put('a', { name: '_Hidden', key: 'h' }); put('b', { name: 'Avatar', key: 'k1', set: { w: 1 } }); put('c', { name: 'Badge' }); put('d', { name: 'Card', key: 'k2' }); put('e', { name: 'Chip', key: 'k3' });
  assert.deepEqual(keysOf(d), [['k1', true], ['k2', false]]);
  assert.deepEqual(keysOf(path.join(d, 'none')), [], 'no stored snapshot: no keys, the page instances as before');
  fs.rmSync(d, { recursive: true, force: true });
}
// (2026-12-11) the library step imports a style and a component not yet in this file: the check passed a scratch file
// whose two keys were lent (read by id, no import asked of the bridge) while the draw's own imports of text styles and a
// component never answered (one screen 208 s against 3 s an hour before). Figma's docs say nothing of a key imported
// twice being served from the file's copy, so the check imports keys the file was never given: none lent, none an
// earlier probe imported (kept on the file's root, 'probe-imported'), each import bounded
{
  const { IN_FILE, ELSEWHERE, freshOf, keysOf } = await import('./probe.mjs');
  const OFF = 'Unable to establish connection to Figma after 10 seconds';
  const runF = async (fresh, answer = () => null, had = null) => {
    const asked = [], data = { 'probe-imported': had ? JSON.stringify(had) : '' };
    const imp = (kind) => (key) => { asked.push(kind + ':' + key); const a = answer(key); if (a === 'hang') return new Promise(() => {}); if (a) return Promise.reject(new Error(a)); return Promise.resolve({ id: '1:1', key }); };
    const figma = { root: { getSharedPluginData: (ns, k) => data[k] || '', setSharedPluginData: (ns, k, v) => { data[k] = v; } }, currentPage: { findAllWithCriteria: () => [] }, getNodeByIdAsync: async () => null, loadFontAsync: async () => {}, importComponentByKeyAsync: imp('c'), importComponentSetByKeyAsync: imp('s'), importStyleByKeyAsync: imp('t') };
    const r = await new (async () => {}).constructor('figma', `const READ_MS = 30;\nconst KEYS = [["L", false]];\nconst FRESH = ${JSON.stringify(fresh)};\n` + IN_FILE)(figma);
    return { r: r.fresh, asked, had: JSON.parse(data['probe-imported'] || '[]') };
  };
  const F = { styles: [['s1', 'style'], ['s2', 'style']], components: [['c1', true], ['c2', false]] };
  const ok = await runF(F);
  assert.equal(typeof ok.r.ms, 'number', 'a style and a component imported: the time');
  assert.deepEqual(ok.asked, ['c:L', 't:s1', 's:c1'], 'one style imported as a style, one set key as a set');
  assert.deepEqual(ok.had, ['s1', 'c1'], 'what it imported is kept on the file, never imported as fresh again');
  const next = await runF(F, () => null, ['s1', 'c1']);
  assert.deepEqual(next.asked.slice(1), ['t:s2', 'c:c2'], 'the next probe takes keys no earlier probe imported');
  const spent = await runF(F, () => null, ['s1', 's2', 'c1', 'c2']);
  assert.deepEqual(spent.r.cached, ['s1', 'c1'], 'every key imported before: the first asked again, said as possibly the file\'s copy');
  const late = await runF(F, (k) => (k === 's1' ? 'hang' : null));
  assert.deepEqual(late.r.unanswered, ['style s1'], 'a fresh import past its bound is unanswered');
  assert.ok(!late.asked.includes('t:s2'), 'and no second style is waited on');
  const off = await runF(F, (k) => (k === 'c1' ? OFF : null));
  assert.deepEqual([off.r.unreachable, off.r.keys], [OFF, [['c1', true]]], 'the connection error: unreachable, with the key to ask elsewhere');
  // (the library step not passing: nothing fresh asked, so an outage's waits never push the check past its 65 s)
  const notAsked = await runF(F, (k) => (k === 'L' ? OFF : null));
  assert.deepEqual([notAsked.r, notAsked.asked], ['not asked: the library step did not pass', ['c:L']], 'the library step unreachable: nothing fresh asked');
  const refused = await runF(F, (k) => (/^s/.test(k) ? 'Style not found' : null));
  assert.match(refused.r.error, /Style not found/, 'every style refused: a refusal');
  assert.deepEqual((await runF(F, (k) => (k === 's1' ? 'Style not found' : null))).asked.slice(1), ['t:s1', 't:s2', 's:c1'], 'one refused, the next tried');
  // the probe's reading of it: unanswered is the plugin's (the cloud draws instead), a refusal the library's, the
  // connection error asked in the other open files as before, a style imported there as a style
  const verdict = async (fresh, extra = {}) => (await probe('lib', 'F', { ...world({ inFile: { instances: 'ok', font: 1, library: 5, fresh } }), ...extra })).at(-1);
  const hung = await verdict({ unanswered: ['style s1'] });
  // (report 5977a55f: one fresh key never answering, the keys the file holds answering, passes with a warning: the run
  // draws on the bridge what it can and names the rest, never refused whole)
  assert.ok(hung.ok && hung.warn && !hung.cause && /an import of a library key not yet in this file never answered \(style s1\) in 11 s.*drawn on the bridge/.test(hung.said), `unanswered fresh import: passed, warned (${hung.said})`);
  { const { chooseRoute } = await import('../shared/figma-route.mjs');
    assert.deepEqual(chooseRoute({}, [{ check: 'service', ok: true }, hung]), { route: 'bridge' }, 'a warning keeps the bridge: drawn there, never refused nor sent to the cloud'); }
  assert.equal((await verdict({ error: 'Style not found' })).cause, 'library', 'a fresh key refused: the library');
  assert.ok((await verdict({ unreachable: OFF, keys: [['s1', 'style']] })).unreachable, 'the connection error: unreachable, asked elsewhere');
  const passed = await verdict({ ms: 40 });
  assert.ok(passed.ok && !passed.skipped && /a style and a component not yet in this file imported in 40 ms/.test(passed.said), passed.said);
  assert.ok(/may be the file's own copy/.test((await verdict({ ms: 4, cached: ['s1'] })).said), 'a key imported before is said so');
  const runE = (answer) => new (async () => {}).constructor('figma', 'const KEYS = [["S", "style"]];\n' + ELSEWHERE)({ importStyleByKeyAsync: async (k) => { const a = answer(k); if (a) throw new Error(a); }, importComponentByKeyAsync: async () => { throw new Error('a component asked'); } });
  assert.equal(await runE(() => null), 'imports', 'a style key elsewhere is imported as a style');
  // the keys sent: from the snapshot's styles and components, none lent into this file (its cache, or this run's)
  { const sent = [];
    const w = { ...world({}), keys: [['A', false]], fresh: (f) => (f === 'F' ? { styles: [['s1', 'style'], ['A2', 'style']], components: [['A', false], ['c9', true]] } : null), lend: async () => ({ lent: { A2: { id: '1:2' } } }), exec: async (svc, f, code) => { sent.push(code); return code === 'return 1' ? 1 : { instances: 'ok', font: 1, library: 5, fresh: { ms: 1 } }; } };
    await probe('lib', 'F', w);
    assert.ok(sent.some((c) => c.includes('const FRESH = {"styles":[["s1","style"]],"components":[["c9",true]]};')), 'lent keys and the checked keys are never fresh'); }
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-fresh-')), comps = path.join(d, 'components');
  fs.mkdirSync(comps);
  for (const [f, j] of [['a', { name: 'Avatar', key: 'k1' }], ['b', { name: 'Badge', key: 'k2', set: {} }], ['c', { name: '_Base', key: 'k3' }]]) { fs.mkdirSync(path.join(comps, f)); fs.writeFileSync(path.join(comps, f, 'figma.json'), JSON.stringify(j)); }
  fs.writeFileSync(path.join(d, 'tokens.json'), JSON.stringify({ collections: { R: { keys: { 'Label/size': 'vh' }, hidden: ['Label/size'] } }, textStyles: [{ name: 'Body', key: 't1' }, { name: 'Head' }, { name: '_Hidden', key: 't0' }, { name: 'Label', key: 'tb', bound: { fontSize: { key: 'vh' } } }], paintStyles: [{ name: 'Fill', key: 'p1' }] }));
  const lent = path.join(d, 'lent.json'); fs.writeFileSync(lent, JSON.stringify({ k1: { id: '1:1', at: Date.now() } }));
  assert.deepEqual(freshOf({ components: comps, tokens: path.join(d, 'tokens.json') }, lent), { styles: [['t1', 'style'], ['p1', 'style']], components: [['k2', true]] }, 'styles text then paint, none hidden from publishing nor binding a hidden variable (report 74af6cbe), components from the snapshot, a lent one left out');
  assert.deepEqual(freshOf({ components: path.join(d, 'none'), tokens: path.join(d, 'none.json') }, lent), { styles: [], components: [] }, 'no snapshot: none');
  assert.deepEqual(keysOf(comps, 5), [['k1', false], ['k2', true]], 'keysOf takes a count');
  fs.rmSync(d, { recursive: true, force: true });
}
// serviceOf, the service the probe checks (reports ff6f737e, d77b81fa): a service holding the file answers whatever folder
// it serves; a project pointed at a worktree (TOOLKIT_WORKTREE) finds its main home's; none started while one holds the
// file; none holding it, the project's dashboard started on demand, or its failure said as the one fix
{ const { serviceOf } = await import('./probe.mjs');
  const where = { label: 'lib', audit: '/p/lib/figma-design-system/audit', port: 9300 };
  const wt = { label: 'lib', audit: '/wt/lib/figma-design-system/audit', port: 9300 };
  const homes = () => [{ name: 'lib', home: '/p/lib/figma-design-system' }];
  const own = { pid: 1, port: 9300, data: where.audit, server: null };
  const other = { pid: 2, port: 9301, data: '/p/other/figma-design-system/audit', server: null };
  const run = { pid: 3, port: 9302, data: '/runs/x', server: null };
  const holding = (...ports) => async (s) => ports.includes(s.port);
  const none = async () => null;
  const started = [];
  const ensure = async (dir, o) => { started.push([dir, o.fileKey, o.borrow]); return { ...own, started: true }; };
  const at = (w, o) => { const env = { ...(o.env || {}) }; return serviceOf(w, 'F', { homes, ensure, connected: none, holds: holding(), ...o, env }).then((s) => ({ s, env })); };
  let r = await at(where, { env: { TOOLKIT_BRIDGE_PORT: '9302' }, list: () => [own, run], holds: holding(9300) });
  assert.equal(r.s.port, 9302, "a run's port named: its service, whatever the project's own holds");
  r = await at(where, { list: () => [own, other], holds: holding(9300), connected: gives(other) });
  assert.ok(r.s === own && !r.env.TOOLKIT_BRIDGE_PORT, "the project's own, holding the file, before any other, nothing pinned");
  r = await at(where, { list: () => [own, other], connected: gives(other) });
  assert.ok(r.s.port === 9301 && r.s.borrowed && r.env.TOOLKIT_BRIDGE_PORT === '9301' && !started.length, 'the file connected to another service: that one borrowed, its port pinned for the drawing, none started');
  r = await at(wt, { list: () => [own], holds: holding(9300) });
  assert.ok(r.s === own && r.env.TOOLKIT_BRIDGE_PORT === '9300', "under TOOLKIT_WORKTREE: the main home's service found, its port pinned (the drawing matches the worktree's folder)");
  r = await at(where, { list: () => [own] });
  assert.ok(r.s === own && !started.length, "none holding the file: the project's own, never a second started (its connected check names the file to open)");
  r = await at(wt, { list: () => [] });
  assert.deepEqual([r.s.started, started], [true, [['/p/lib/figma-design-system/audit', 'F', true]]], "none running: the project's dashboard started on demand, for the main home's folder, asked to borrow first");
  started.length = 0;
  r = await at({ ...where, port: null }, { list: () => [] });
  assert.ok(r.s === null && !started.length, 'a project with no port of its own: none started, the caller\'s fix said');
  r = await at(wt, { list: () => [own], connected: async () => { throw new Error('asked'); }, borrow: false });
  assert.equal(r.s, null, 'borrow off (bin/audit): the project\'s own by its folder alone, no other asked');
  // (the default holds: another checkout's service on the project's folder, holding the file, is not the project's own:
  // this checkout's connected one is borrowed, never the other pinned)
  { const http = await import('node:http');
    const srv = http.createServer((q, res) => res.end(JSON.stringify({ files: [{ fileKey: 'F' }] })));
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const theirs = { pid: 4, port: srv.address().port, data: where.audit, server: '/another/checkout/tools/figma-audit/server.mjs' };
    const env = {};
    const got = await serviceOf(where, 'F', { env, homes, ensure, list: () => [theirs], connected: gives(other) });
    srv.close();
    assert.ok(got.port === 9301 && got.borrowed && env.TOOLKIT_BRIDGE_PORT === '9301', `another checkout's service on the folder is not taken as holding the file: ${JSON.stringify(got)}`); }
  const why = (await probe('lib', 'F', { ...world({}), service: async () => { throw new Error('the dashboards service is not running to start one: launchctl bootstrap gui/501 x.plist'); } })).at(-1);
  assert.match(why.said, /^no docs service running for lib: the dashboards service is not running to start one: launchctl bootstrap/, 'a service that could not be started says its own fix');
  const lent = (await probe('lib', 'F', { ...world({}), service: async (f) => ({ port: 9301, pid: 7, data: '/elsewhere', borrowed: f === 'F' }) }))[0];
  assert.match(lent.said, /^port 9301, which F is connected to \(it serves \/elsewhere\)$/, 'a borrowed service is said as such, asked by the file');
}
// a fitness check past its time stops its run (report d4c0f1e1): the service gives the run its deadline
// (globalThis.__toolkitDeadline, server.mjs), and a font load or an import that never answers (the stalled library API,
// mode 3) is given up 5 s before it, so the code ends in Figma within its call's time, its run mark cleared, and a retry
// is never refused by the check's own run still going (the file "busy with run 9", 2026-12-15)
{
  const { IN_FILE } = await import('./probe.mjs');
  const never = () => new Promise(() => {});
  const inst = (key) => ({ children: [{ id: 'ok' }], getMainComponentAsync: async () => ({ remote: true, key }) });
  const timed = async (pre, figma, insts = []) => {
    globalThis.__toolkitDeadline = Date.now() + 5300;
    const t0 = Date.now();
    try { const r = await new (async () => {}).constructor('figma', 'const READ_MS = 30;\n' + pre + IN_FILE)({ currentPage: { findAllWithCriteria: () => insts }, getNodeByIdAsync: async () => ({}), root: { getSharedPluginData: () => '', setSharedPluginData: () => {} }, ...figma }); return { r, ms: Date.now() - t0 }; }
    finally { delete globalThis.__toolkitDeadline; }
  };
  const font = await timed('', { loadFontAsync: never, importComponentByKeyAsync: async () => ({}) }, [inst('k')]);
  assert.ok(font.ms < 2000 && font.r.font && font.r.font.unanswered, `a font load that never answers ends by the deadline: ${JSON.stringify(font)}`);
  const keys = await timed('const KEYS = [["A", true], ["B", false]];\n', { loadFontAsync: async () => {}, importComponentSetByKeyAsync: never, importComponentByKeyAsync: never });
  assert.ok(keys.ms < 2000 && keys.r.library && keys.r.library.unanswered, `the library's own keys whose imports never answer end by the deadline: ${JSON.stringify(keys)}`);
  const page = await timed('', { loadFontAsync: async () => {}, importComponentByKeyAsync: never }, [inst('k')]);
  assert.ok(page.ms < 2000 && page.r.library && page.r.library.unanswered, `a page's library import that never answers ends by the deadline: ${JSON.stringify(page)}`);
  const main = await timed('', { loadFontAsync: async () => {}, importComponentByKeyAsync: async () => ({}) }, [{ children: [{ id: 'ok' }], getMainComponentAsync: never }]);
  assert.ok(main.ms < 2000 && main.r.library && main.r.library.unanswered, `a page's main lookup that never answers ends by the deadline: ${JSON.stringify(main)}`);
  { const { ELSEWHERE } = await import('./probe.mjs');
    globalThis.__toolkitDeadline = Date.now() + 5300; const t0 = Date.now();
    let r; try { r = await new (async () => {}).constructor('figma', 'const KEYS = [["A", true]];\n' + ELSEWHERE)({ importComponentSetByKeyAsync: never }); } finally { delete globalThis.__toolkitDeadline; }
    assert.ok(Date.now() - t0 < 2000 && r && /never answered/.test(r.error), `another file's import that never answers ends by the deadline: ${JSON.stringify(r)}`); }
  // read by the probe: a font that never answered is the stalled library API, the bridge's own (cause 'plugin'), refused;
  // an import that never answered, the font loaded, passes with a warning, the draw retrying it (report f3468c9b)
  { const said = (await probe('lib', 'F', world({ inFile: { instances: 'ok', font: { unanswered: 'the font load' }, library: 'not asked' } }))).at(-1);
    assert.ok(!said.ok && said.check === 'library' && said.cause === 'plugin' && /^mode 3: the font load never answered/.test(said.said), `an unanswered font is mode 3: ${JSON.stringify(said)}`); }
  { const said = (await probe('lib', 'F', world({ inFile: { instances: 'ok', font: 1, library: { unanswered: ['component A'] } } }))).at(-1);
    assert.ok(said.ok && said.warn && !said.cause && /component A never answered in 11 s: drawn on the bridge/.test(said.said), `an unanswered import alone passes with a warning: ${JSON.stringify(said)}`); }
  // (no deadline: each call has its own bound, so an import that never answers ends at its bound, the font said loaded,
  // never the whole check held to the service's 70 s)
  { const t0 = Date.now();
    const r = await new (async () => {}).constructor('figma', 'const READ_MS = 30;\nconst KEYS = [["A", true]];\n' + IN_FILE)({ currentPage: { findAllWithCriteria: () => [] }, getNodeByIdAsync: async () => ({}), root: { getSharedPluginData: () => '', setSharedPluginData: () => {} }, loadFontAsync: async () => {}, importComponentSetByKeyAsync: never });
    assert.ok(Date.now() - t0 < 2000 && typeof r.font === 'number' && r.library && r.library.unanswered, `an import that never answers ends at its own bound, the font loaded: ${JSON.stringify(r)}`);
    const f = await new (async () => {}).constructor('figma', 'const READ_MS = 30;\n' + IN_FILE)({ currentPage: { findAllWithCriteria: () => [] }, loadFontAsync: never });
    assert.deepEqual(f.font, { unanswered: 'the font load' }, 'a font load that never answers ends at its own bound'); }
}
// (report 5977a55f, review: a check passed with a warning is said by every consumer of the probe, never passed silently:
// each file that runs probe() says figma-route.mjs warnings of what it returned)
{ const fs = await import('node:fs'), path = await import('node:path'), { execFileSync } = await import('node:child_process');
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const files = execFileSync('git', ['-C', root, 'ls-files', '*.mjs'], { encoding: 'utf8' }).split('\n').filter((f) => f && !/(^|\/)test-[^/]+$/.test(f) && f !== 'tools/figma-audit/probe.mjs');
  const consumers = files.filter((f) => { const t = fs.readFileSync(path.join(root, f), 'utf8'); return /(figma-audit|\.)\/probe\.mjs'/.test(t) && /\bprobe\(/.test(t) && /\{[^}]*\bprobe\b[^}]*\}\s*=\s*await import\('[^']*probe\.mjs'\)/.test(t); });
  assert.ok(consumers.length >= 2, `the probe's consumers found (${consumers.join(', ')})`);
  const silent = consumers.filter((f) => !/\bwarnings\(/.test(fs.readFileSync(path.join(root, f), 'utf8')));
  assert.deepEqual(silent, [], `every probe consumer says the checks passed with a warning (figma-route.mjs warnings): ${silent.join(', ')} does not`); }
console.log('probe: 118 passed');
