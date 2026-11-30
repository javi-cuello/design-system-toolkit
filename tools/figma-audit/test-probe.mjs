import assert from 'node:assert/strict';
import { probe } from './probe.mjs';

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
  const inst = (remote, reads, main = reads) => ({ children: [{ id: reads }], getMainComponentAsync: async () => ({ remote, id: main }) });
  const runIn = async (own, insts) => {
    const figma = { currentPage: { findAllWithCriteria: () => insts }, getNodeByIdAsync: async (id) => { if (id === 'throws') throw new Error('Unable to establish connection to Figma'); if (id === 'other') throw new Error('node does not exist'); return id === 'ok' ? {} : null; }, loadFontAsync: async () => {}, importComponentByKeyAsync: async () => {} };
    return (await new (async () => {}).constructor('figma', (own ? 'const OWN = true;\n' : '') + IN_FILE)(figma)).instances;
  };
  assert.equal(await runIn(true, [inst(true, 'throws'), inst(false, 'throws'), inst(false, 'ok')]), 'ok', 'a later own instance that reads back passes');
  assert.equal(await runIn(true, [inst(true, 'ok')]), "none of this file's own on this page", 'another library\'s instance is not read in the own file');
  assert.deepEqual(await runIn(false, [inst(false, 'other', 'a'), inst(false, 'other', 'b'), inst(false, 'other', 'c'), inst(false, 'ok')]), { error: 'node does not exist' }, 'three that throw otherwise are a failure, the fourth not tried');
  assert.equal(await runIn(false, [inst(false, 'gone')]), 'gone', 'an instance whose insides are gone by id is still mode 5');
  // a connection error is Figma failing to fetch remote insides from its servers, not the degraded plugin: no strike,
  // other instances are tried, one per main component first, and the first that reads back passes
  assert.equal(await runIn(true, [inst(false, 'throws', 'a'), inst(false, 'throws', 'a'), inst(false, 'throws', 'a'), inst(false, 'throws', 'a'), inst(false, 'ok', 'b')]), 'ok', 'connection errors on one component are no strikes: another component reads back');
  assert.deepEqual(await runIn(false, [inst(false, 'throws', 'a'), inst(false, 'throws', 'b')]), { unreachable: 'Unable to establish connection to Figma' }, 'only connection errors: the insides could not be fetched, said apart');
  assert.equal(await runIn(false, [inst(false, 'throws', 'a'), inst(false, 'gone', 'b')]), 'gone', 'a read that returned null is mode 5 whatever else threw');
}
// the probe's reading: unreachable insides are a warning (skipped), never mode 5
{
  const said = (await probe('lib', 'F', world({ inFile: { instances: { unreachable: 'Unable to establish connection to Figma after 10 seconds' }, font: 1, library: 1 } }))).find((x) => x.check === 'instances');
  assert.ok(said.ok && said.skipped, 'unreachable insides do not refuse the draw');
  assert.doesNotMatch(said.said, /mode 5/, 'unreachable insides are not called mode 5');
  assert.match(said.said, /could not be fetched from Figma's servers/);
}
// the in-file part's time, on a stubbed clock: each call advances it by its cost, as a fetch that waits Figma's 10 s
// would; reads stop starting at 20 s, imports at 28 s, so the whole stays under the 40 s the bridge gives it
{
  const { IN_FILE } = await import('./probe.mjs');
  const CONN = 'Unable to establish connection to Figma after 10 seconds';
  const inFile = async (insts, { own = false, read = {}, imp = null, lookup = 0 } = {}) => {
    let now = 0, lookups = 0, reads = 0, imports = 0;
    const clock = { now: () => now };
    const figma = {
      currentPage: { findAllWithCriteria: () => insts },
      getNodeByIdAsync: async (id) => { reads++; const r = read[id] || {}; now += r.cost || 0; if (r.throws) throw new Error(r.throws); return r.gone ? null : {}; },
      loadFontAsync: async () => {},
      importComponentByKeyAsync: async () => { imports++; if (imp) { now += imp.cost || 0; if (imp.throws) throw new Error(imp.throws); } },
    };
    const wrap = insts.map((n) => ({ ...n, getMainComponentAsync: async () => { lookups++; now += lookup; return n.main; } }));
    figma.currentPage.findAllWithCriteria = () => wrap;
    const out = await new (async () => {}).constructor('figma', 'Date', (own ? 'const OWN = true;\n' : '') + IN_FILE)(figma, clock);
    return { out, elapsed: now, lookups, reads, imports };
  };
  const at = (i, kids, main = { remote: true, key: 'k' + i, id: 'm' + i }) => ({ children: kids, main });
  const slow = { cost: 10000, throws: CONN };
  // (1) every read and every import waits 10 s and fails to connect: both are unreachable, said as skips, under 40 s
  {
    const r = await inFile(Array.from({ length: 10 }, (_, i) => at(i, [{ id: 'c' + i, type: 'INSTANCE' }])), { read: Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['c' + i, slow])), imp: slow });
    assert.ok(r.elapsed < 40000, `the in-file part stays under 40 s (took ${r.elapsed / 1000} s)`);
    assert.deepEqual(r.out.instances, { unreachable: CONN }, 'reads that cannot connect are unreachable');
    assert.deepEqual(r.out.library, { unreachable: CONN }, 'an import that cannot connect is unreachable, not a failure');
  }
  // (1) reads that run past 28 s leave no time to import: the library says out of time
  {
    const r = await inFile([0, 1].map((i) => at(i, [{ id: 'c' + i, type: 'INSTANCE' }])), { read: { c0: { cost: 15000, throws: CONN }, c1: { cost: 15000, throws: CONN } } });
    assert.equal(r.out.library, 'out of time', 'no import is started after 28 s');
    assert.equal(r.imports, 0);
  }
  // (2) main lookups stop at 20 distinct mains, and the library step reuses them rather than asking again
  {
    const r = await inFile(Array.from({ length: 30 }, (_, i) => at(i, [{ id: 'ok', type: 'FRAME' }])));
    assert.ok(r.lookups <= 20, `at most 20 main lookups across both steps (made ${r.lookups})`);
    assert.equal(r.out.instances, 'ok');
  }
  // (2) instances there but no read made in time: out of time, never "none on this page"
  {
    const r = await inFile([at(0, [{ id: 'ok', type: 'FRAME' }])], { lookup: 25000 });
    assert.equal(r.out.instances, 'out of time', 'a page with instances but no read in time is out of time');
  }
  // (3) an instance whose first child is a remote instance is read through a child that is not
  {
    const r = await inFile([at(0, [{ id: 'remote', type: 'INSTANCE' }, { id: 'own', type: 'TEXT' }])], { read: { remote: slow } });
    assert.equal(r.out.instances, 'ok', 'the first child that is not an instance is read');
  }
  // (4) only Figma's own connection error is excused: another error naming a connection is a strike
  {
    const r = await inFile([0, 1, 2].map((i) => at(i, [{ id: 'x' + i, type: 'FRAME' }])), { read: { x0: { throws: 'No connection to Figma' }, x1: { throws: 'No connection to Figma' }, x2: { throws: 'No connection to Figma' } } });
    assert.deepEqual(r.out.instances, { error: 'No connection to Figma' }, 'only "Unable to establish connection to Figma" is excused');
  }
  // (5) the in-file code declares no local that shadows a global the plugin may hold
  assert.ok(!/\b(?:let|const|var)\b[^;\n]*\bfetch\b/.test(IN_FILE), 'no local named fetch');
}
// the probe's reading of the library step: unreachable and out of time are skips, never failures
{
  const lib = async (library) => (await probe('lib', 'F', world({ inFile: { instances: 'ok', font: 1, library } }))).find((x) => x.check === 'library');
  const u = await lib({ unreachable: 'Unable to establish connection to Figma' });
  assert.ok(u.ok && u.skipped && /could not reach Figma's servers/.test(u.said), 'an unreachable import is a skip');
  const t = await lib('out of time');
  assert.ok(t.ok && t.skipped && /not checked: out of time/.test(t.said), 'an import out of time is a skip');
}
// the code sent to the file parses as Figma reads it, an async function body (it is a template, so a quote escaped
// in the source arrives unescaped)
{ const { IN_FILE } = await import('./probe.mjs'); const AsyncFunction = (async () => {}).constructor; assert.doesNotThrow(() => new AsyncFunction('const OWN = true;\n' + IN_FILE), 'the in-file code parses'); }
// bin/audit probes through the trivial call only: it draws nothing and imports nothing, so the in-file checks are not run
assert.deepEqual((await probe('lib', 'F', world({ inFile: new Error('never asked') }), { through: 'answers' })).map((x) => x.check), ['service', 'port', 'connected', 'answers'], 'through answers stops after the trivial call');
console.log('probe: 42 passed');
