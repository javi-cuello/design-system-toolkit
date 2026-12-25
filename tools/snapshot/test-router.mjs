#!/usr/bin/env node
// What the snapshot chain must get right, walked against real files, real
// projects and a real server. Run: node test-router.mjs
//
// Every case here is a way a snapshot could land in the wrong repo, be lost,
// or be reported as something it was not — which is the whole reason any of
// this exists. Before the router, whichever receiver happened to be listening
// wrote whatever was snapshotted.

import assert from 'node:assert';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { mock } from 'node:test';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import contract from './projects.cjs';
import owns from './owns.cjs';
import { notBuilt } from '../shared/built.mjs';
import { freePort } from '../shared/free-port.mjs';

// Deliveries are timed on the machine (deliver.cjs RUNS); a test's go to a scratch file, never the real one.
process.env.TOOLKIT_SNAPSHOT_RUNS = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-runs-')), 'runs.json');
// The payloads the routers it starts keep (router.mjs KEEP) go to the run's own folder: the machine's is cleared and
// pruned by every other run of this suite, which emptied it under a test's count (2026-12-04).
process.env.TOOLKIT_ROUTER_KEEP = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-kept-'));

const { identify, projects, route, routing, assetOf, rolesOfFile } = contract;
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* This machine's pairing code, for the routers the suite starts: a file of
   the suite's own, never the user's ~/.toolkit/pairing-code. */
const PAIRING_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-pairing-'));
const PAIRING = path.join(PAIRING_DIR, 'pairing-code');
const CODE = 'suite-pairing-code-0123';
fs.writeFileSync(PAIRING, CODE + '\n', { mode: 0o600 });
process.on('exit', () => fs.rmSync(PAIRING_DIR, { recursive: true, force: true }));
const paired = (url) => url + (url.includes('?') ? '&' : '?') + 'code=' + CODE;

/*
 * A world of projects on disk: each one a context document naming its files
 * and its repo, and a repo whose snapshot.config.json names one step after
 * each kind, which records that it ran. `exit` makes that step a required one
 * that fails, to act out a crash.
 */
const roots = [];
process.on('exit', () => { for (const r of roots) fs.rmSync(r, { recursive: true, force: true }); });
function world(specs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-world-'));
  roots.push(root);
  const made = [];
  for (const spec of specs) {
    const { name, files, exit = 0, step = null } = spec;
    const repo = path.join(root, 'repos', name);
    fs.mkdirSync(repo, { recursive: true });
    const log = path.join(repo, 'handled.txt');
    const after = (kind) => [{ label: 'recorded', run: step || `echo ${kind} >> handled.txt; exit ${exit}`, required: true }];
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'),
      JSON.stringify({ toolkit: root, project: name, after: { library: after('library'), screens: after('screens') } }));
    const docDir = path.join(root, 'projects', name);
    fs.mkdirSync(docDir, { recursive: true });
    fs.writeFileSync(path.join(docDir, 'design-system-context.md'),
      `# ${name}\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files }, null, 2)}\n\`\`\`\n`);
    made.push({ name, repo, log, files, doc: path.join(docDir, 'design-system-context.md') });
  }
  return { root, projectsDir: path.join(root, 'projects'), made };
}

const two = () => world([
  { name: 'alpha', files: { library: { key: 'KEYA', id: 'IDA' }, screens: { key: 'SKEYA', id: 'SIDA' } } },
  { name: 'beta', files: { library: { key: 'KEYB', id: 'IDB' }, screens: { key: 'SKEYB', id: 'SIDB' } } },
]);

/* The smallest payloads payload.cjs accepts: the router refuses anything
   less before routing, so these carry the shape and nothing else. */
const tokensOf = (id, extra = {}) => ({
  _meta: { file: 'UI library', fileId: id, snapshot: '2026-09-18' },
  collections: { Base: { modes: ['Mode 1'], values: { 'Mode 1': { 'Spacing/4': 4 } }, alias: {} } },
  textStyles: [], paintStyles: [], effects: [], ...extra,
});
const lib = (id, extra = {}) => ({ tokens: tokensOf(id, extra.tokens), components: extra.components || [], icons: [], iconSets: [] });
const scr = (id, screens = [{ section: null, page: 'Page', frame: '<Page> 1-1 - Main', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: { name: '<Page> 1-1 - Main', type: 'FRAME', w: 100 } }]) => ({ _meta: { fileId: id }, screens });

/* One server, driven over HTTP, so what is tested is the thing that runs. */
async function serving(projectsDir, body) {
  const port = await freePort();
  // SNAPSHOT_QUIET: the router would otherwise spawn the describer after a library write, and the suite must not call an API.
  const server = spawn('node', [path.join(HERE, 'router.mjs'), '--projects', projectsDir, '--port', String(port)],
    { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SNAPSHOT_QUIET: '1', TOOLKIT_UNCLAIMED: `${projectsDir}-unclaimed`, TOOLKIT_PAIRING: PAIRING } });
  let banner = '', errors = '';
  server.stderr.on('data', (c) => { errors += c; });
  await new Promise((done, fail) => {
    server.stdout.on('data', (c) => { banner += c; if (banner.includes('In Figma')) done(); });
    server.on('close', () => fail(new Error(`the router exited: ${banner}${errors}`)));
    setTimeout(() => fail(new Error(`the router never started: ${banner}`)), 8000);
  });
  const post = (url, payload) => fetch(`http://127.0.0.1:${port}${paired(url)}`, { method: 'POST', body: JSON.stringify(payload) });
  try { return await body({ post, port, banner }); } finally { server.kill(); }
}

test('forked, the router exits when its parent goes; run plainly, it stays up', async () => {
  const { fork } = await import('node:child_process');
  const { projectsDir } = two();
  const env = { ...process.env, SNAPSHOT_QUIET: '1', TOOLKIT_UNCLAIMED: `${projectsDir}-unclaimed`, TOOLKIT_PAIRING: PAIRING };
  const args = (port) => ['--projects', projectsDir, '--port', String(port)];
  const child = fork(path.join(HERE, 'router.mjs'), args(await freePort()), { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env });
  const exited = new Promise((done) => child.on('exit', (code) => done(code)));
  child.disconnect();
  const code = await Promise.race([exited, new Promise((r) => setTimeout(() => r('still running'), 8000))]);
  if (code === 'still running') child.kill();
  assert.equal(code, 0, 'an orphaned router would keep its port from the next one');
  const plain = spawn('node', [path.join(HERE, 'router.mjs'), ...args(await freePort())], { stdio: ['ignore', 'pipe', 'pipe'], env });
  let banner = '';
  await new Promise((done, fail) => { plain.stdout.on('data', (c) => { banner += c; if (banner.includes('In Figma')) done(); }); setTimeout(() => fail(new Error(`never started: ${banner}`)), 8000); });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(plain.exitCode, null, 'with no channel there is no parent to follow');
  plain.kill();
});

test('only the plugin and local tools reach the router: a web page, a look-alike host and a rebound Host are refused, and no answer names a project', async () => {
  const { projectsDir } = two();
  const http = await import('node:http');
  const ask = (port, headers, method = 'GET') => new Promise((done, fail) => {
    const r = http.request({ host: '127.0.0.1', port, path: '/', method, headers }, (res) => { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => done({ status: res.statusCode, body: b, cors: res.headers['access-control-allow-origin'] })); });
    r.on('error', fail); r.end(method === 'POST' ? '{}' : undefined);
  });
  await serving(projectsDir, async ({ port }) => {
    const local = await ask(port, {});
    assert.equal(local.status, 200, 'a local tool, with no Origin');
    assert.equal(typeof JSON.parse(local.body).projects, 'number', 'a count, never the names');
    const plugin = await ask(port, { Origin: 'null' });
    assert.equal(plugin.status, 200); assert.equal(plugin.cors, 'null');
    assert.equal((await ask(port, { Origin: 'https://www.figma.com' })).status, 200);
    for (const origin of ['https://evil.example', 'https://evilfigma.com', 'https://figma.com.evil.example']) {
      const r = await ask(port, { Origin: origin });
      assert.equal(r.status, 403, origin); assert.equal(r.cors, undefined, `${origin} gets no CORS`);
      assert.equal((await ask(port, { Origin: origin }, 'POST')).status, 403, `${origin} cannot post`);
    }
    assert.equal((await ask(port, { Host: `attacker.example:${port}` })).status, 403, 'a rebound DNS name');
  });
});

test('only the paired plugin may post or ask about a file: no code, a wrong code or a code from a page writes nothing, keeps nothing and says where the code is', async () => {
  const { projectsDir, made } = two();
  await serving(projectsDir, async ({ port }) => {
    const at = `http://127.0.0.1:${port}`;
    const unclaimed = `${projectsDir}-unclaimed`;
    for (const q of ['', '?code=', '?code=wrong', `?code=${CODE.slice(0, -1)}`, `?code=${CODE}x`]) {
      // a library no project claims: the one a page would use to fill the unclaimed folder
      const stranger = await fetch(`${at}/library${q}`, { method: 'POST', headers: { Origin: 'null' }, body: JSON.stringify(lib('STRANGER')) });
      assert.equal(stranger.status, 401, `posted with ${q || 'no code'}`);
      assert.match(await stranger.text(), /not paired.*node .*pairing\.cjs/, 'the refusal names the command that prints the code');
      assert.equal((await fetch(`${at}/library${q}`, { method: 'POST', body: JSON.stringify(lib('IDA')) })).status, 401, `a claimed library, ${q || 'no code'}`);
      const asked = await fetch(`${at}/?file=KEYA${q ? '&' + q.slice(1) : ''}`, { headers: { Origin: 'null' } });
      assert.equal(asked.status, 401);
      const said = await asked.json();
      assert.equal(said.paired, false); assert.equal(said.kind, undefined, 'no kind told');
    }
    assert.ok(!fs.existsSync(unclaimed) || !fs.readdirSync(unclaimed).length, 'nothing kept to make a project of');
    assert.ok(!fs.existsSync(made[0].log), 'no after-snapshot step ran');
    // the bare question stays open: the plugin asks it before it has a code, and it names nothing
    assert.equal((await fetch(at, { headers: { Origin: 'null' } })).status, 200);
    // and with the code, the same post is routed and written
    assert.equal((await fetch(`${at}${paired('/library')}`, { method: 'POST', headers: { Origin: 'null' }, body: JSON.stringify(lib('IDA')) })).status, 200);
    { const said = await (await fetch(`${at}/${paired('?file=KEYA')}`)).json(); assert.equal(said.kind, 'library'); assert.equal(said.asset, false, 'a file no project lists as an asset library is not one'); assert.equal(said.roles, undefined, 'a block that says no roles sends none: the window keeps its general sentence and the switch'); }
  });
});

test('the pairing code is made once, for this user alone, and printed by its command', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pairing-made-'));
  const file = path.join(dir, 'nested', 'pairing-code');
  const run = () => execFileSync('node', [path.join(HERE, 'pairing.cjs')], { env: { ...process.env, TOOLKIT_PAIRING: file }, encoding: 'utf8' }).trim();
  const first = run();
  assert.ok(first.length >= 16, `a code worth guessing at: ${first}`);
  assert.equal(run(), first, 'the same code every time it is asked for');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600, 'readable by this user only');
  assert.equal(fs.statSync(path.dirname(file)).mode & 0o777, 0o700);
  fs.chmodSync(file, 0o644);
  run();
  assert.equal(fs.statSync(file).mode & 0o777, 0o600, 'a file others could read is narrowed before use');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the login agent logs where only this user reads, never the shared temp folder', () => {
  const install = fs.readFileSync(path.join(HERE, '..', '..', 'install.sh'), 'utf8');
  for (const plist of [path.join(HERE, '..', 'service', 'com.toolkit.plist')]) {
    const text = fs.readFileSync(plist, 'utf8');
    assert.doesNotMatch(text, /<string>\/tmp\//, `${path.basename(plist)} logs to /tmp`);
    const logs = [...text.matchAll(/<key>Standard(?:Out|Error)Path<\/key>\s*<string>([^<]+)<\/string>/g)].map((m) => m[1]);
    assert.equal(logs.length, 2, path.basename(plist));
    assert.ok(logs.every((l) => l.startsWith('LOGS/')), `${path.basename(plist)}: ${logs.join(', ')}`);
  }
  assert.match(install, /logs="\$HOME\/Library\/Logs\/toolkit"/);
  assert.match(install, /chmod 700 "\$logs"/, 'a folder only this user reads');
  assert.match(install, /-e "s\|LOGS\|\$logs\|g"/, 'install.sh fills it in');
});

test('a project is discovered by its context document; one without a block claims nothing', () => {
  const { projectsDir, root } = two();
  fs.mkdirSync(path.join(root, 'projects', 'half-done'), { recursive: true });
  fs.writeFileSync(path.join(root, 'projects', 'half-done', 'design-system-context.md'), '# nothing machine-readable yet\n');
  const { list, errors } = projects(projectsDir);
  assert.deepEqual(list.map((p) => p.name).sort(), ['alpha', 'beta']);
  /* Silence about it, too: a project part-way through setup is not an error,
     it just does not claim anything yet. */
  assert.deepEqual(errors, []);
});

test('a routing block that is not valid JSON is reported, never skipped in silence', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-bad-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '```json snapshot-routing\n{ not json\n```\n');
  assert.match(routing(doc).error, /not valid JSON/);
  fs.mkdirSync(path.join(dir, 'projects', 'broken'), { recursive: true });
  fs.copyFileSync(doc, path.join(dir, 'projects', 'broken', 'design-system-context.md'));
  assert.match(projects(path.join(dir, 'projects')).errors[0], /not valid JSON/);
});

test('a file is an asset library only where its project lists it with the icons role and not components', () => {
  const list = [
    { name: 'a', files: { library: [{ key: 'ICONS', id: 'IDI', roles: ['icons'] }, { key: 'COMP', id: 'IDC', roles: ['components', 'icons'] }, { key: 'BARE', id: 'IDN' }] } },
  ];
  assert.equal(assetOf(list, ['ICONS']), true);
  assert.equal(assetOf(list, ['x', 'IDI']), true, 'by its id too');
  assert.equal(assetOf(list, ['COMP']), false, 'a components library with icons is not one');
  assert.equal(assetOf(list, ['BARE']), false, 'a file with no roles is not one');
  assert.equal(assetOf(list, ['NONE']), false);
});

test("a library's roles reach the plugin's window: what it takes, and icons only where its block says icons", () => {
  const list = [
    { name: 'a', files: { library: [{ key: 'FOUND', id: 'IDF', roles: ['tokens'] }, { key: 'COMP', roles: ['components', 'icons'] }, { key: 'BARE' }, { key: 'ODD', roles: ['tokens', 'nope'] }] } },
  ];
  assert.deepEqual(rolesOfFile(list, ['FOUND']), ['tokens'], 'a Foundations file: tokens alone, no icons row');
  assert.deepEqual(rolesOfFile(list, ['x', 'IDF']), ['tokens'], 'by its id too');
  assert.deepEqual(rolesOfFile(list, ['COMP']), ['components', 'icons']);
  assert.equal(rolesOfFile(list, ['BARE']), null, 'no roles said: the general sentence stays');
  assert.equal(rolesOfFile(list, ['NONE']), null);
  assert.deepEqual(rolesOfFile(list, ['ODD']), ['tokens'], 'a role the toolkit does not know is not passed on');
});

test("either of a file's two names addresses it, and the routes do not cross", () => {
  const { projectsDir } = two();
  const { list } = projects(projectsDir);
  assert.equal(route(list, 'library', 'KEYA').project.name, 'alpha');
  assert.equal(route(list, 'library', 'IDA').project.name, 'alpha');
  assert.equal(route(list, 'screens', 'SIDB').project.name, 'beta');
  /* A screens id offered on the library route belongs to nobody: two files,
     two routes, and they are not interchangeable. */
  assert.match(route(list, 'library', 'SIDA').error, /no project lists this file/);
  assert.equal(identify(lib('IDA')), 'IDA');
  assert.equal(identify(scr('SIDA')), 'SIDA');
  assert.equal(identify({}), null);
});

test('an unknown id and a missing id are refused, and say what to do', () => {
  const { projectsDir } = two();
  const { list } = projects(projectsDir);
  const r = route(list, 'library', 'STRANGER'), unknown = r.error;
  assert.match(unknown, /no project lists this file as its library.*"STRANGER"/);
  assert.doesNotMatch(unknown, /alpha/, 'the plugin is not shown the other projects');
  assert.match(r.detail, /alpha KEYA \/ IDA/, 'the router log is');
  assert.match(unknown, /snapshot-routing block/);
  assert.ok(route(list, 'library', 'NEWKEY', 'fNEW').error.includes('{"key":"NEWKEY","id":"fNEW"}'), 'a run that sends both names is told to add both');
  assert.ok(route(list, 'library', 'NEWKEY').error.includes('{"key":"NEWKEY"}'), 'a run that sends only the key is told to add it as the key');
  assert.ok(route(list, 'library', 'fOLD', 'fOLD').error.includes('{"id":"fOLD"}'), 'a run before 0.67.0 sends only the id');
  const bare = [{ name: 'old', files: { library: { id: 'fBARE' } } }];
  assert.ok(route(bare, 'library', 'BAREKEY', 'fBARE').error.includes('{"key":"BAREKEY","id":"fBARE"}') && /only if this is that file, not a duplicate/.test(route(bare, 'library', 'BAREKEY', 'fBARE').error), 'an entry routed by id alone is the file, not its original: told to add the key beside it');
  assert.ok(route(list, 'library', 'NEWKEY', 'IDA').error.includes('{"key":"NEWKEY"}'), "a copy is never told to add its original's id");
  assert.match(route(list, 'library', null).error, /too old \(before 0\.17\.0\)/);
});

test('two projects claiming one id is refused, naming both', () => {
  const { projectsDir, made } = two();
  const doc = made[1].doc;
  fs.writeFileSync(doc, fs.readFileSync(doc, 'utf8').replace('"IDB"', '"IDA"'));
  const { list } = projects(projectsDir);
  assert.match(route(list, 'library', 'IDA').error, /alpha and beta both list this file/);
});

test('an icon page\'s components are addressable: names joined to the page they sit on', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  // An icon page is exported as SVGs and gets no component spec, so its
  // names in `owns.icons` and the page in `owns.iconPage` are all a reader
  // has. Before plugin 0.35.0 the page was not recorded and a library
  // audited from its snapshot saw 40 of 69 components with no way to name
  // the 29 it lacked.
  const placed = { _meta: { sources: {
    A: { file: 'UI library', owns: { icons: ['plus', 'search'], iconPage: '\u2756 Icon' } },
    B: { file: 'Mobile', owns: { icons: [] } },
  } } };
  const r = store.iconComponents(placed);
  assert.deepEqual(r.icons, [{ name: 'plus', page: '\u2756 Icon' }, { name: 'search', page: '\u2756 Icon' }]);
  assert.deepEqual(r.unplaced, [], 'a source with no icons is not unplaced, it simply has none');
  const older = { _meta: { sources: { A: { file: 'UI library', owns: { icons: ['plus', 'search'] } } } } };
  const o = store.iconComponents(older);
  assert.deepEqual(o.icons, [], 'an older store places nothing');
  assert.deepEqual(o.unplaced, [{ file: 'UI library', icons: 2 }], 'and says whose icons it could not place, rather than passing over them');
});

test('a second table in the rulings section is not a table of rulings', () => {
  // §6 holds the rulings table and, on one project, fourteen narrative
  // sections after it — one of which ends in a routing table. Every row of it
  // was served to the dashboard and the audit judge as a project ruling
  // (`{date: "Route", scope: "Accepts only"}`), and worse: the dashboard
  // appends a new ruling after the LAST row it walked, so a ruling recorded
  // from the page would have been written into the middle of that table.
  const md = [
    '## 6 \u00b7 Rulings log',
    '',
    '| Date | Scope | Ruling | Why | Decided by |',
    '|---|---|---|---|---|',
    '| 2026-09-01 | Web | **A real ruling** | because | Maintainer |',
    '',
    '### 2026-09-02 \u2014 a narrative section, which \u00a76 also holds',
    '',
    '| Route | Accepts only | Recorded in |',
    '|---|---|---|',
    '| `/library` | `KEY` (UI library) | the routing block |',
    '',
  ].join('\n');
  const rulings = contract.rulingsOf(md);
  assert.equal(rulings.length, 1, 'one table of rulings, one ruling');
  assert.equal(rulings[0].date, '2026-09-01');
  assert.equal(rulings[0].why, 'because', 'the Why column travels with the ruling: a dashboard ruling names its component there');
  let last = -1;
  contract.walkRulings(md.split('\n'), (i) => { last = i; });
  assert.equal(md.split('\n')[last], '| 2026-09-01 | Web | **A real ruling** | because | Maintainer |',
    'and a new ruling would be appended under the rulings table, not under the other one');
});

test('the decision log may carry the two optional columns, and reads as before', () => {
  const md = ['## 6 · Rulings log', '', '| Date | Scope | Ruling | Why | Decided by | Confirms or overrides | Checked by |', '|---|---|---|---|---|---|---|',
    '| 2026-11-11 | Product | Screens say Absences | one word | Maintainer | | |',
    '| 2026-11-12 | Pattern | Tables sort in the headers | x | Maintainer | overrides `knowledge/ui/patterns/tables.md` | eval add-employee |', ''].join('\n');
  const r = contract.rulingsOf(md);
  assert.deepEqual(r.map((x) => [x.date, x.scope, x.text, x.why]), [['2026-11-11', 'Product', 'Screens say Absences', 'one word'], ['2026-11-12', 'Pattern', 'Tables sort in the headers', 'x']]);
  const old = md.replace('| 2026-11-11 | Product | Screens say Absences | one word | Maintainer | | |',
    '| 2026-08-04 | Web | Five cells, as before | because | Maintainer |\n| 2026-11-11 | Product | ~~Screens say Absences~~ | retired 2026-11-12: gone | Maintainer | | |');
  assert.deepEqual(contract.rulingsOf(old).map((x) => x.text), ['Five cells, as before', 'Tables sort in the headers'],
    'a five-cell row under the wider header reads, and a struck one is skipped');
});

test('the server writes each payload into the right repo and runs that repo\'s steps', async () => {
  const { projectsDir, made } = two();
  await serving(projectsDir, async ({ post }) => {
    assert.equal((await post('/library', lib('IDB'))).status, 200);
    assert.equal((await post('/screens', scr('SIDA'))).status, 200);
    const stranger = await post('/library', lib('NOBODYS'));
    assert.equal(stranger.status, 409);
    assert.match(await stranger.text(), /no project lists this file.*with the code [A-Z0-9]{6}: this snapshot is kept/);
    const screens = await post('/screens', scr('NOBODYSSCREENS'));
    assert.equal(screens.status, 409);
    assert.doesNotMatch(await screens.text(), /with the code/, 'a screens file no project claims is refused, not kept');
  });
  // kept, for the contract editor to make a project of; a screens file is not
  const kept = fs.readdirSync(`${projectsDir}-unclaimed`).filter((f) => !f.endsWith('.meta.json'));
  assert.equal(kept.length, 1, 'a library no project claims is kept, once');
  assert.match(kept[0], /^[A-Z2-9]{6}\.json$/, 'under its one-time code, not its id');
  assert.equal(fs.statSync(`${projectsDir}-unclaimed`).mode & 0o777, 0o700, "the folder is this user's alone");
  assert.equal(fs.statSync(path.join(`${projectsDir}-unclaimed`, kept[0])).mode & 0o777, 0o600, 'and so is each snapshot in it');
  const [alpha, beta] = made;
  assert.equal(fs.readFileSync(beta.log, 'utf8').trim(), 'library');
  assert.equal(fs.readFileSync(alpha.log, 'utf8').trim(), 'screens');
  assert.ok(fs.existsSync(path.join(beta.repo, 'tokens.json')), "beta's library was written in beta's repo");
  assert.ok(fs.existsSync(path.join(alpha.repo, 'screens/page--main/figma.json')), "alpha's screen was written in alpha's repo");
  /* One payload each: the stranger reached neither of them. */
  assert.ok(!fs.existsSync(path.join(alpha.repo, 'tokens.json')));
});

test('a kept snapshot: the five newest, none past a day, none oversized, never in a folder others may read', () => {
  // in a process of its own: the folder is read from the environment when projects.cjs loads
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-')), at = path.join(dir, 'kept');
  try {
    const run = (js) => execFileSync(process.execPath, ['-e', `const p = require(${JSON.stringify(path.join(HERE, 'projects.cjs'))}); const fs = require('fs'); const lib = (id) => ({ tokens: { _meta: { fileId: id } } }); ${js}`], { env: { ...process.env, TOOLKIT_UNCLAIMED: at }, encoding: 'utf8' }).trim();
    const codes = run(`console.log(JSON.stringify(Array.from({ length: 7 }, (_, i) => p.keepUnclaimed(lib('f' + i)))))`);
    const left = JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.code)))`));
    assert.equal(left.length, 5, 'the five newest are kept');
    assert.ok(left.includes(JSON.parse(codes)[6]), 'the one just kept among them');
    assert.deepEqual(JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.id).sort()))`)), ['f2', 'f3', 'f4', 'f5', 'f6'], 'and the two oldest are the ones gone');
    // one kept within the file system's clock tick of the others (here: theirs set ahead of the clock) is still the newest
    const ahead = Date.now() / 1000 + 10;
    for (const u of fs.readdirSync(at).filter((x) => /^[A-Z0-9]{6}\.json$/.test(x))) fs.utimesSync(path.join(at, u), ahead, ahead);
    const tied = run(`console.log(p.keepUnclaimed(lib('f7')))`);
    assert.equal(JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.code)))`))[0], tied, 'one kept in the same tick as the others is the newest, never the one ordered last');
    for (const u of fs.readdirSync(at).filter((x) => /^[A-Z0-9]{6}\.json$/.test(x))) { const now = Date.now() / 1000; fs.utimesSync(path.join(at, u), now, now); }
    // (read again: the tied ones were pruned in no set order, so the earlier list may name one gone)
    const one = path.join(at, `${JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.code)))`))[0]}.json`), old = (Date.now() - 25 * 3600 * 1000) / 1000;
    fs.utimesSync(one, old, old);
    assert.equal(JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.code)))`)).length, 4, 'one past a day is not offered');
    assert.ok(!fs.existsSync(one), 'and is removed');
    assert.match(run(`try { p.keepUnclaimed({ tokens: { _meta: { fileId: 'big' } }, pad: 'x'.repeat(257 * 1024 * 1024) }); } catch (e) { console.log(e.message); }`), /not kept/, 'one over 256 MB is not kept');
    fs.chmodSync(at, 0o755);
    assert.match(run(`try { p.keepUnclaimed(lib('g')); } catch (e) { console.log(e.message); }`), /not this user's alone/, 'a folder others may read is not written into, and says why');
    assert.equal(run(`console.log(p.unclaimed().length)`), '0', 'nor read');
    fs.rmSync(at, { recursive: true, force: true });
    assert.equal(run(`console.log(p.unclaimed().length)`), '0', 'a folder not there holds none, and says so without throwing');
    // a code drawn twice: the second snapshot draws again rather than write over the first
    const draws = run(`const c = require('node:crypto'); const seq = [...Array(12).fill(0), ...Array(6).fill(1)]; c.randomInt = () => seq.shift() ?? 2; console.log(JSON.stringify([p.keepUnclaimed(lib('one')), p.keepUnclaimed(lib('two'))]))`);
    assert.deepEqual(JSON.parse(draws), ['AAAAAA', 'BBBBBB'], 'a code another kept snapshot has is drawn again');
    assert.deepEqual(JSON.parse(run(`console.log(JSON.stringify(p.unclaimed().map((u) => u.id).sort()))`)), ['one', 'two'], 'and both are kept');
    // a copy carries its original's id: kept under its own key
    const roots = path.join(dir, 'projects'), home = path.join(roots, 'orig', 'figma-design-system');
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), '```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'ORIGKEY0001', id: 'fORIG' } } }) + '\n```\n');
    const copied = execFileSync(process.execPath, ['-e', `const p = require(${JSON.stringify(path.join(HERE, 'projects.cjs'))}); p.keepUnclaimed({ tokens: { _meta: { fileKey: 'COPYKEY0001', fileId: 'fORIG' } } }); console.log(JSON.stringify(p.unclaimed()[0]))`], { env: { ...process.env, TOOLKIT_UNCLAIMED: at, TOOLKIT_PROJECTS_ROOT: roots }, encoding: 'utf8' });
    assert.equal(JSON.parse(copied).id, 'COPYKEY0001', "a copy's id another project claims is dropped, so a project can be made of it");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the answer is the OUTCOME: a refusal is 409, a failed required step is 500', async () => {
  const { projectsDir } = world([
    { name: 'refuser', files: { screens: { id: 'R' } } },
    { name: 'crasher', files: { library: { id: 'C' } }, exit: 1 },
  ]);
  await serving(projectsDir, async ({ post }) => {
    /* Figma only reads the status, so this is what the person pressing the
       button is told. It used to be 200 the moment the payload arrived. A
       plugin older than 0.7.2 sends no ready status: writing would let every
       draft in, so the store refuses. */
    assert.equal((await post('/screens', scr('R', [{ page: 'P', frame: 'F', id: '1', tree: { name: 'F', type: 'FRAME' } }]))).status, 409);
    assert.equal((await post('/library', lib('C'))).status, 500);
    assert.equal((await post('/nonsense', lib('C'))).status, 404);
  });
});

test('a step that outlives its bound is stopped and said, though a child that left it still holds its output', async () => {
  // (the child leaves the step's group, so the kill never reaches it and its pipe stays open)
  const { projectsDir, made: [p] } = world([{ name: 'held', files: { library: { id: 'H' } },
    step: `node -e "const c = require('child_process').spawn('sleep', ['120'], { detached: true, stdio: 'inherit' }); require('fs').writeFileSync('held.pid', String(c.pid)); c.unref()"; sleep 120` }]);
  process.env.TOOLKIT_AFTER_STEPS_MS = '3000';
  try {
    await serving(projectsDir, async ({ post }) => {
      const t = Date.now(), r = await post('/library', lib('H')), said = await r.text();
      assert.equal(r.status, 500, said);
      assert.match(said, /the required step "recorded" failed: stopped after 3 s/);
      assert.ok(Date.now() - t < 60000, 'the delivery waited for the child');
    });
  } finally {
    delete process.env.TOOLKIT_AFTER_STEPS_MS;
    try { process.kill(Number(fs.readFileSync(path.join(p.repo, 'held.pid'), 'utf8'))); } catch { /* never started */ }
  }
});

test('a step ends with the process that delivers, and one stopped after it printed says it was stopped', async () => {
  const { projectsDir, made: [p] } = world([{ name: 'ended', files: { library: { id: 'E' } }, step: 'echo building; echo $$ > step.pid; sleep 120' }]);
  const pidIn = () => { try { return Number(fs.readFileSync(path.join(p.repo, 'step.pid'), 'utf8')) || 0; } catch { return 0; } };
  const until = async (is) => { for (const t = Date.now(); !is() && Date.now() - t < 30000;) await new Promise((r) => setTimeout(r, 50)); return is(); };
  // (the router stopped while the step runs, by a signal, as `serving` ends it)
  await serving(projectsDir, async ({ post }) => { post('/library', lib('E')).catch(() => { /* its answer goes with the router */ }); assert.ok(await until(pidIn), 'the step began'); });
  const pid = pidIn(); assert.ok(await until(() => { try { return !process.kill(pid, 0); } catch { return true; } }), 'the step outlived the router that ran it');
  process.env.TOOLKIT_AFTER_STEPS_MS = '2000';
  try { await serving(projectsDir, async ({ post }) => { const said = await (await post('/library', lib('E'))).text(); assert.match(said, /the required step "recorded" failed: stopped after 2 s/); }); } finally { delete process.env.TOOLKIT_AFTER_STEPS_MS; }
});

test('a step\'s label is read as text, never as a pattern', async () => {
  const { createRequire } = await import('node:module');
  const { runSteps } = createRequire(import.meta.url)('./after-steps.cjs'), firsts = [];
  await runSteps([{ label: 'C++ build', run: 'echo "C++ build: 3 made"' }, { label: 'a(b', run: 'echo done' }], os.tmpdir(), { after: (s, r) => firsts.push(r.first) });
  assert.deepEqual(firsts, ['3 made', 'done']);
});

test('a step stopped for its time is no pass, though its shell had ended well and left a child running', async () => {
  const { createRequire } = await import('node:module');
  const { runSteps } = createRequire(import.meta.url)('./after-steps.cjs'), whys = [];
  process.env.TOOLKIT_AFTER_STEPS_MS = '1500';
  try { const red = await runSteps([{ label: 'build', run: 'echo built; sleep 60 &', required: true }], os.tmpdir(), { after: (s, r) => whys.push([r.status === 0, r.why]) }); assert.ok(red, 'the step passed'); } finally { delete process.env.TOOLKIT_AFTER_STEPS_MS; }
  assert.deepEqual(whys, [[false, 'stopped after 2 s, the time its steps had left']]);
});

test('deliveries to one project are serialised, and two projects still run at once', async () => {
  const { root } = world([]);
  const made = [];
  for (const name of ['slow', 'other']) {
    const repo = path.join(root, 'repos', name);
    fs.mkdirSync(repo, { recursive: true });
    const log = path.join(repo, 'handled.txt');
    /* A step that records when it starts and when it stops, so an overlap is visible. */
    const step = [{ label: 'slow', run: 'echo in >> handled.txt; sleep 1; echo out >> handled.txt' }];
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: root, project: name, after: { library: step, screens: step } }));
    const docDir = path.join(root, 'projects', name);
    fs.mkdirSync(docDir, { recursive: true });
    fs.writeFileSync(path.join(docDir, 'design-system-context.md'),
      `\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: { id: `${name}-lib` }, screens: { id: `${name}-scr` } } })}\n\`\`\`\n`);
    made.push({ name, log });
  }
  /* Two projects in parallel, measured against this machine in the same run: one project's delivery alone, then one
     each of two projects at once. At once they take about one delivery's time, never two: well under twice the
     single run. A fixed number of seconds failed lands on a loaded machine (2026-12-02); this ratio holds on any. */
  let single, pair;
  await serving(path.join(root, 'projects'), async ({ post }) => {
    // (one delivery first, untimed: a router's first loads its modules and reads the projects, which the pair never pays)
    await post('/library', lib('other-lib'));
    let t = Date.now();
    await post('/library', lib('other-lib'));
    single = Date.now() - t;
    t = Date.now();
    await Promise.all([post('/library', lib('slow-lib')), post('/library', lib('other-lib'))]);
    pair = Date.now() - t;
    await Promise.all([post('/library', lib('slow-lib')), post('/screens', scr('slow-scr'))]);
  });
  assert.ok(pair < 1.5 * single, `the other project waited its turn: two projects at once took ${pair} ms, one alone ${single} ms`);
  const lines = fs.readFileSync(made[0].log, 'utf8').trim().split('\n');
  assert.equal(lines.length, 6, "each of slow's payloads ran");
  /* in, out, in, out — never in, in: one at a time over one repo's files. */
  assert.deepEqual(lines, ['in', 'out', 'in', 'out', 'in', 'out']);
});

test('the payload it routed is kept, newest three per project and kind', async () => {
  const { projectsDir } = two();
  const keep = process.env.TOOLKIT_ROUTER_KEEP;
  const mine = () => (fs.existsSync(keep) ? fs.readdirSync(keep).filter((f) => f.startsWith('beta-library-')) : []);
  for (const f of mine()) fs.rmSync(path.join(keep, f), { force: true });
  await serving(projectsDir, async ({ post }) => {
    for (let i = 0; i < 4; i++) await post('/library', lib('IDB', { tokens: { n: i } }));
  });
  assert.equal(mine().length, 3);
  const newest = mine().sort().pop();
  assert.ok(JSON.parse(fs.readFileSync(path.join(keep, newest), 'utf8')).tokens);
});

test('snapshot-standard 11: both loopback stacks answer, and no other address does', async () => {
  const { projectsDir } = two();
  await serving(projectsDir, async ({ port }) => {
    const v4 = await fetch(`http://127.0.0.1:${port}/`).then((r) => r.status, (e) => e.cause?.code || e.message);
    const v6 = await fetch(`http://[::1]:${port}/`).then((r) => r.status, (e) => e.cause?.code || e.message);
    assert.equal(typeof v4, 'number', `127.0.0.1 did not answer: ${v4}`);
    assert.equal(typeof v6, 'number', `::1 did not answer: ${v6}`);
    // a machine address beyond loopback must be refused: the router is not on the network
    const lan = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal);
    if (lan) assert.equal(await fetch(`http://${lan.address}:${port}/`).then(() => 'answered', (e) => e.cause?.code), 'ECONNREFUSED');
  });
});

test('a body past the largest a snapshot is is refused, and the plugin is told so, nothing written', async () => {
  const { projectsDir } = two();
  await serving(projectsDir, async ({ port }) => {
    const big = Buffer.alloc(257 * 1024 * 1024, 32);
    const r = await fetch(`http://127.0.0.1:${port}${paired('/library')}`, { method: 'POST', body: big }).then(async (x) => [x.status, await x.text()], (e) => [e.cause?.code || e.message, '']);
    assert.equal(r[0], 413, `answered ${r[0]}`);
    assert.match(r[1], /at most 256 MB/);
  });
});

test('snapshot-standard 12: a step\'s detail goes to .snapshot-logs, newest five kept, and the answer carries its first line only', async () => {
  const { projectsDir, made } = world([{ name: 'gamma', files: { library: { key: 'KEYG', id: 'IDG' } }, step: 'echo "recorded: one line"; for i in $(seq 1 40); do echo "detail $i"; done' }]);
  let last = '';
  await serving(projectsDir, async ({ post }) => {
    for (let i = 0; i < 7; i++) { const r = await post('/library', lib('IDG', { tokens: { n: i } })); last = await r.text(); await new Promise((d) => setTimeout(d, 5)); }
  });
  const logs = path.join(made[0].repo, '.snapshot-logs');
  const kept = fs.readdirSync(logs).filter((f) => f.startsWith('library-steps-'));
  assert.equal(kept.length, 5);
  assert.match(fs.readFileSync(path.join(logs, kept.sort().pop()), 'utf8'), /detail 40/);
  assert.ok(!/detail 40/.test(last), 'the detail stayed out of the answer');
  assert.equal(fs.readFileSync(path.join(logs, '.gitignore'), 'utf8'), '*\n', 'the folder keeps itself out of the project\'s git');
});

test('snapshot-standard 13: an unidentified payload after an identified one is refused, never given the last one\'s file', async () => {
  const { projectsDir, made } = two();
  await serving(projectsDir, async ({ post }) => {
    assert.equal((await post('/library', lib('IDB'))).status, 200);
    const before = fs.readFileSync(path.join(made[1].repo, 'tokens.json'), 'utf8');
    const bare = lib('IDB'); delete bare.tokens._meta.fileId;
    const r = await post('/library', bare);
    assert.ok(r.status >= 400, `an unidentified payload was accepted (${r.status})`);
    assert.equal(fs.readFileSync(path.join(made[1].repo, 'tokens.json'), 'utf8'), before);
    assert.ok(!fs.existsSync(path.join(made[0].repo, 'tokens.json')));
  });
});

test('every project with a repo gets the toolkit\'s stored-state checks after its own steps: the validator on a library, the parity gates on both', async () => {
  const { createRequire } = await import('node:module');
  const { toolkitSteps } = createRequire(import.meta.url)('./deliver.cjs');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'steps-'));
  const labels = (kind, config) => toolkitSteps(kind, { repo }, config).map((s) => s.label).join(',');
  fs.mkdirSync(path.join(repo, 'src/ds'), { recursive: true });
  assert.equal(labels('library', { paths: { components: 'src/ds' }, parity: {} }), 'validate,parity gates');
  assert.equal(labels('screens', { paths: { components: 'src/ds' }, parity: {} }), 'parity gates');
  assert.equal(labels('library', {}), '', 'no components stored: nothing to validate');
  // the canonical layout, with no `paths` said, is validated too
  fs.mkdirSync(path.join(repo, 'components'));
  assert.equal(labels('library', {}), 'validate');
  fs.rmSync(repo, { recursive: true, force: true });
  assert.equal(toolkitSteps('library', { repo: null }, { parity: {} }).length, 0);
});

test('ADDING A PROJECT: a third one routes without touching anything that exists', async () => {
  /*
   * The question this whole design has to answer. A new project is a context
   * document with a routing block and a repo with a snapshot.config.json —
   * nothing is registered, nothing else is edited, and no existing project
   * changes behaviour because it arrived.
   */
  const { projectsDir, root, made } = two();
  await serving(projectsDir, async ({ post, banner }) => {
    assert.match(banner, /2 project\(s\)/);
    assert.equal((await post('/library', lib('IDNEW'))).status, 409);
  });

  const name = 'newcomer';
  const repo = path.join(root, 'repos', name);
  fs.mkdirSync(repo, { recursive: true });
  const log = path.join(repo, 'handled.txt');
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: root, project: name, after: { library: [{ label: 'recorded', run: 'echo library >> handled.txt' }] } }));
  const docDir = path.join(root, 'projects', name);
  fs.mkdirSync(docDir, { recursive: true });
  fs.writeFileSync(path.join(docDir, 'design-system-context.md'),
    `\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: { id: 'IDNEW' }, screens: { id: 'SIDNEW' } } })}\n\`\`\`\n`);

  await serving(projectsDir, async ({ post, banner }) => {
    assert.match(banner, /3 project\(s\)/);
    assert.equal((await post('/library', lib('IDNEW'))).status, 200);
    /* And the two that were already there are untouched by its arrival. */
    assert.equal((await post('/library', lib('IDA'))).status, 200);
    assert.equal((await post('/screens', scr('SIDB'))).status, 200);
  });
  assert.equal(fs.readFileSync(log, 'utf8').trim(), 'library');
  assert.equal(fs.readFileSync(made[0].log, 'utf8').trim().split('\n').length, 1);
  assert.equal(fs.readFileSync(made[1].log, 'utf8').trim().split('\n').length, 1);

  // A config every READER refuses must not be a config the WRITER accepts:
  // deliver parsed the file itself and swallowed the error, so a repo missing
  // `toolkit`/`project` had its snapshot written at the default layout while
  // the docs site, the tracker and the dashboard all reported the error.
  fs.writeFileSync(path.join(repo, 'snapshot.config.json'), '{ "project": "newcomer" }');
  const before = fs.existsSync(path.join(repo, 'design')) ? fs.readdirSync(path.join(repo, 'design')).length : 0;
  await serving(projectsDir, async ({ post }) => {
    const res = await post('/library', lib('IDNEW'));
    assert.equal(res.status, 409, 'a config naming no toolkit is refused, not written at the default layout');
    // The plugin is told the cause and the fix, not sent to the router's output.
    const said = await res.text();
    assert.match(said, /setup is broken: .*toolkit/);
    assert.doesNotMatch(said, /see the router/);
  });
  const after = fs.existsSync(path.join(repo, 'design')) ? fs.readdirSync(path.join(repo, 'design')).length : 0;
  assert.equal(after, before, 'nothing was written');
});

test('--pin without a Figma token keeps the stored stamps, and a config every reader refuses is refused', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const store = req('./store.cjs'), { repin } = req('./deliver.cjs');
  const { projectsDir, made } = two();
  const project = projects(projectsDir).list.find((p) => p.name === 'alpha');
  const P = store.paths(made[0].repo, contract.locate(made[0].repo).paths);
  const stamp = { id: '42', at: '2026-09-30', label: 'Release' };
  fs.mkdirSync(path.dirname(P.tokens), { recursive: true });
  fs.writeFileSync(P.tokens, JSON.stringify({ _meta: { version: stamp } }));
  fs.writeFileSync(P.index, JSON.stringify({ screens: { Home: { version: stamp } } }));
  const saved = process.env.FIGMA_TOKEN, savedFile = process.env.FIGMA_TOKEN_FILE;
  delete process.env.FIGMA_TOKEN;
  process.env.FIGMA_TOKEN_FILE = path.join(made[0].repo, 'no-token-here');
  try {
    // pin() resolves undefined without a token, and `|| null` wrote that over
    // every stamp: a re-pin with no way to read a release erased the releases.
    assert.equal(await repin(project), 'skipped');
    assert.deepEqual(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.version, stamp);
    assert.deepEqual(JSON.parse(fs.readFileSync(P.index, 'utf8')).screens.Home.version, stamp);
    fs.writeFileSync(path.join(made[0].repo, 'snapshot.config.json'), '{ "project": "alpha" }');
    assert.equal(await repin(project), 'refused');
  } finally { if (saved !== undefined) process.env.FIGMA_TOKEN = saved; if (savedFile !== undefined) process.env.FIGMA_TOKEN_FILE = savedFile; else delete process.env.FIGMA_TOKEN_FILE; }
});

/* Figma as version.cjs reads it, per file key: each file's last publish, and a
   version list whose one named version sits on the second page. */
function fakeFigma(published, edited = '2026-10-01') {
  const seen = [];
  const json = (body) => ({ json: async () => body });
  const fake = async (url) => {
    const u = new URL(url); seen.push(u.pathname + u.search);
    const [, , , key, what] = u.pathname.split('/');
    if (what === 'components') return json({ meta: { components: [{ updated_at: published[key] }] } });
    if (what === 'styles') return json({ meta: { styles: [] } });
    if (u.searchParams.get('before')) return json({ versions: [{ id: `${key}-named`, label: 'Release', created_at: '2026-01-01' }], pagination: {} });
    return json({ versions: Array.from({ length: 50 }, (_, i) => ({ id: `${key}-${i}`, label: null, created_at: typeof edited === 'function' ? edited() : edited })), pagination: { next_page: `https://api.figma.com/v1/files/${key}/versions?page_size=50&before=1` } });
  };
  return { fake, seen };
}

test('each library file a project routes is pinned to its own publish and checked against it, not the first file\'s', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver, pinned, repin } = req('./deliver.cjs');
  const { projectsDir, made } = world([{ name: 'multi', files: { library: [{ key: 'KEYT', id: 'IDT', name: 'Tokens' }, { key: 'KEYC', id: 'IDC', name: 'Components' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'multi');
  const published = { KEYT: '2026-10-01T00:00:00Z', KEYC: '2026-10-20T00:00:00Z' };
  const { fake } = fakeFigma(published);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  const quiet = { say: () => {}, under: () => {} };
  try {
    const withKey = (key, id) => { const p = lib(id); p.tokens._meta.fileKey = key; return p; };
    assert.equal((await deliver(project, 'library', withKey('KEYC', 'IDC'), quiet)).result, 'written');
    assert.equal((await deliver(project, 'library', withKey('KEYT', 'IDT'), quiet)).result, 'written');
    const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
    const sources = JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources;
    assert.equal(sources.KEYC.version.at, published.KEYC, 'the components file carries its own publish');
    assert.equal(sources.KEYT.version.at, published.KEYT);
    // and the newest version id when the snapshot arrived: the snapshot is at or after it (oracle-figma reads it pinned)
    assert.deepEqual(sources.KEYC.atOrAfter, { id: 'KEYC-0', at: '2026-10-01' });
    assert.deepEqual(sources.KEYT.atOrAfter, { id: 'KEYT-0', at: '2026-10-01' });
    assert.deepEqual((await pinned(project)).stale, [], 'both files at their release');
    published.KEYC = '2026-10-29T00:00:00Z';
    assert.deepEqual((await pinned(project)).stale.map((l) => l.split(':')[0]), ['library "Components"'], 'only the file that moved is stale');
    assert.equal(await repin(project), 'written');
    assert.equal(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources.KEYC.version.at, published.KEYC);
    assert.deepEqual((await pinned(project)).stale, []);
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

test('a library that moved to a new key leaves its old source behind in a project that also routes a Screens file', async () => {
  // One project's library was duplicated to a new key (2026-12-10); its old source stayed in the store, because the
  // Screens file was counted among the files that must report into the library's sources, which it never does. The
  // docs then read the old file's page list, filed none of its pages, and every build of the site failed.
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver } = req('./deliver.cjs');
  const store = req('./store.cjs');
  const { projectsDir, made } = world([{ name: 'rekeyed', files: { library: { key: 'KNEW', id: 'INEW' }, screens: { key: 'SK', id: 'SI' } } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'rekeyed');
  const P = store.paths(made[0].repo, contract.locate(made[0].repo).paths);
  const old = lib('IOLD'); old.tokens._meta.fileKey = 'KOLD';
  store.writeLibrary(old, P, { ids: ['KOLD', 'IOLD'], files: [['KOLD', 'IOLD']] });
  const { fake } = fakeFigma({ KNEW: '2026-12-10T00:00:00Z' });
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  try {
    const now = lib('INEW'); now.tokens._meta.fileKey = 'KNEW';
    assert.equal((await deliver(project, 'library', now, { say: () => {}, under: () => {} })).result, 'written');
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources), ['KNEW'], 'only the routed library is a source');
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

test('a snapshot whose newest version Figma will not give is still written, with no atOrAfter recorded', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver } = req('./deliver.cjs');
  const { projectsDir, made } = world([{ name: 'nonewest', files: { library: [{ key: 'KEYN', id: 'IDN', name: 'Lib' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'nonewest');
  const { fake } = fakeFigma({ KEYN: '2026-10-01T00:00:00Z' });
  // the one request for the newest version fails; the release's still answers
  const failing = async (url) => { if (new URL(url).searchParams.get('page_size') === '1') throw new Error('offline'); return fake(url); };
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = failing; process.env.FIGMA_TOKEN = 'test';
  const said = [];
  try {
    const p = lib('IDN'); p.tokens._meta.fileKey = 'KEYN';
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
    const src = JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources.KEYN;
    assert.ok(src, 'the file\'s entry is written');
    assert.equal(src.atOrAfter, undefined, 'no version recorded that Figma did not give');
    assert.ok(said.some((l) => /newest version unavailable/.test(l)), 'and said so');
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

test('a version Figma saved after the last delivery of a file is named: its edits may not be in the snapshot', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver, pinned } = req('./deliver.cjs');
  const { projectsDir } = world([{ name: 'late', files: { library: [{ key: 'KEYL', id: 'IDL', name: 'UI' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'late');
  let edited = '2026-09-01T00:00:00Z';
  const { fake } = fakeFigma({ KEYL: '2026-10-20T00:00:00Z' }, () => edited);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN, runs: process.env.TOOLKIT_SNAPSHOT_RUNS };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  process.env.TOOLKIT_SNAPSHOT_RUNS = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'runs-')), 'runs.json');
  try {
    assert.deepEqual((await pinned(project)).notes, [], 'never delivered: no time to compare, nothing said');
    const p = lib('IDL'); p.tokens._meta.fileKey = 'KEYL';
    assert.equal((await deliver(project, 'library', p, { say: () => {}, under: () => {} })).result, 'written');
    const at = JSON.parse(fs.readFileSync(process.env.TOOLKIT_SNAPSHOT_RUNS, 'utf8')).KEYL;
    assert.ok(at && !Number.isNaN(Date.parse(at)), 'the delivery is timed, outside the repo');
    edited = '2026-10-25T00:00:00Z';
    assert.deepEqual((await pinned(project)).notes, [], 'saved before the delivery: in it');
    edited = '2999-01-01T00:00:00Z';
    const r = await pinned(project);
    assert.deepEqual(r.stale, [], 'still at its release, so not stale');
    assert.equal(r.notes.length, 1);
    assert.match(r.notes[0], /^library: Figma saved a version at 2999-01-01T00:00:00Z, after its last snapshot here \(.+\); edits in it may not be in the snapshot — if one was meant for code, publish and snapshot again/);
  } finally {
    globalThis.fetch = saved.fetch;
    for (const [k, v] of [['FIGMA_TOKEN', saved.token], ['TOOLKIT_SNAPSHOT_RUNS', saved.runs]]) if (v !== undefined) process.env[k] = v; else delete process.env[k];
  }
});

test('a store written before per-file stamps reads the top one for its first routed file, whichever wrote last, and each screens file is checked on its own', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { pinned } = req('./deliver.cjs');
  const published = { KEYT: '2026-10-01T00:00:00Z', KEYC: '2026-10-20T00:00:00Z' };
  const { fake } = fakeFigma(published);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  const stamp = (key) => ({ id: published[key], at: published[key], label: 'published' });
  const store = (made, meta, screens = {}) => {
    const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
    fs.mkdirSync(path.dirname(P.tokens), { recursive: true });
    fs.writeFileSync(P.tokens, JSON.stringify({ _meta: meta }));
    fs.writeFileSync(P.index, JSON.stringify({ screens }));
  };
  try {
    const one = world([{ name: 'one', files: { library: { key: 'KEYT', id: 'IDT' } } }]);
    store(one.made, { fileKey: 'KEYT', version: stamp('KEYT'), sources: { KEYT: { at: '2026-10-02' } } });
    assert.deepEqual((await pinned(projects(one.projectsDir).list[0])).stale, [], 'one file: the top stamp is its own');
    const several = world([{ name: 'several', files: {
      library: [{ key: 'KEYT', id: 'IDT', name: 'Tokens' }, { key: 'KEYC', id: 'IDC', name: 'Components' }],
      screens: [{ key: 'KEYS1', id: 'S1', name: 'App' }, { key: 'KEYS2', id: 'S2', name: 'Web' }] } }]);
    store(several.made, { fileKey: 'KEYC', version: stamp('KEYT'), sources: { KEYT: { at: '2026-10-02' }, KEYC: { at: '2026-10-21' } } },
      { KEYS1: { version: { id: 'KEYS1-named' }, snapshotAt: '2026-10-02' }, S2: { version: { id: 'old' }, snapshotAt: '2026-10-02' } });
    const stale = (await pinned(projects(several.projectsDir).list[0])).stale;
    assert.deepEqual(stale.map((l) => l.split(':')[0]), ['library "Components"', 'screens "Web"'], 'the first routed file reads the top stamp (the old pin read its release) though Components wrote last; the other file and the screens file behind are named');
    assert.match(stale[0], /unpinned/);
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

// report 811703aa: a snapshot writes a temporary page and Figma saves it as a version; a save made during the run is no
// edit after the release, so only saves from before the run began count
test('the edit after a release is read from saves before the run began, never the run\'s own', async () => {
  const { createRequire } = await import('node:module');
  const { released } = createRequire(import.meta.url)('./version.cjs');
  const saved = globalThis.fetch;
  const json = (body) => ({ json: async () => body });
  const history = (versions) => async (url) => { const what = new URL(url).pathname.split('/')[4]; return what === 'components' ? json({ meta: { components: [{ updated_at: '2026-12-11T22:00:00Z' }] } }) : what === 'styles' ? json({ meta: { styles: [] } }) : json({ versions, pagination: {} }); };
  try {
    // (the publish at 22:00, the run begins 22:02:56, Figma saves its page at 22:03:13)
    globalThis.fetch = history([{ id: 'v2', created_at: '2026-12-11T22:03:13Z' }, { id: 'v1', created_at: '2026-11-30T10:00:00Z' }]);
    assert.equal((await released('KEYV', 'published', 't')).editedSince, '2026-12-11T22:03:13Z', 'with no start, the newest save counts, as before');
    assert.equal((await released('KEYV', 'published', 't', { before: '2026-12-11T22:02:56Z' })).editedSince, null, 'the run\'s own save is no edit after the release');
    // (a person's edit saved before the run is still said)
    globalThis.fetch = history([{ id: 'v3', created_at: '2026-12-11T22:03:13Z' }, { id: 'v2', created_at: '2026-12-11T22:01:00Z' }]);
    assert.equal((await released('KEYV', 'published', 't', { before: '2026-12-11T22:02:56Z' })).editedSince, '2026-12-11T22:01:00Z');
  } finally { globalThis.fetch = saved; }
});

// a publish that only removed a component moves no date, so --pinned read the snapshot before it as current
test('--pinned: a publish that only removed something asks for the snapshot again; the same lists do not', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url), { deliver, pinned } = req('./deliver.cjs');
  const { projectsDir } = world([{ name: 'removed', files: { library: [{ key: 'KEYR', id: 'IDR', name: 'Lib' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'removed'), saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  const listing = (components) => { globalThis.fetch = async (url) => { const what = new URL(url).pathname.split('/')[4]; return { json: async () => (what === 'components' ? { meta: { components } } : what === 'styles' ? { meta: { styles: [] } } : { versions: [{ id: 'v1', created_at: '2026-12-01' }], pagination: {} }) }; }; };
  const A = { key: 'a', updated_at: '2026-12-01' }, B = { key: 'b', updated_at: '2026-12-09' };
  process.env.FIGMA_TOKEN = 'test';
  try {
    listing([A, B]);
    const p = lib('IDR'); p.tokens._meta.fileKey = 'KEYR';
    assert.equal((await deliver(project, 'library', p, { say: () => {}, under: () => {} })).result, 'written');
    assert.deepEqual((await pinned(project)).stale, [], 'the same lists: current');
    listing([B]);
    assert.match((await pinned(project)).stale.join(), /^library: .*removed something.*snapshot again$/);
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

test('publishedOf: a publish that only removed something is another one, whatever was removed; the same lists in any order are the same', async () => {
  const { createRequire } = await import('node:module');
  const { publishedOf } = createRequire(import.meta.url)('./version.cjs');
  const saved = globalThis.fetch, c = (key, updated_at) => ({ key, updated_at });
  const at = async (components, styles) => { globalThis.fetch = async (url) => ({ json: async () => ({ meta: new URL(url).pathname.endsWith('/styles') ? { styles } : { components } }) }); return (await publishedOf(['LIBP'], 't')).LIBP.id; };
  try {
    const A = c('a', '2026-12-01'), B = c('b', '2026-12-09'), S = c('s', '2026-12-03'), was = await at([A, B], [S]);
    assert.ok(was);
    assert.notEqual(await at([B], [S]), was, 'an older component removed, the newest kept');
    assert.notEqual(await at([A, B], []), was, 'a style removed');
    assert.notEqual(await at([A, c('b', '2026-12-10')], [S]), was, 'one published again');
    assert.equal(await at([B, A], [S]), was, 'the same lists, given in another order');
  } finally { globalThis.fetch = saved; }
});

// a library whose lists are empty is never published, said so; a list Figma refuses is a refusal, said once as
// "unavailable" and never as "never published": the store's line said "never published, or the token cannot read it" of
// both (2026-12-15: three libraries' versions, components, component_sets and styles all answered 200 with 0 entries)
test('never published is the empty lists alone; a refused list is said as a refusal, the stored stamp kept', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { released } = req('./version.cjs');
  const { deliver, pinned, repin } = req('./deliver.cjs');
  const json = (body) => ({ json: async () => body });
  const empty = async (url) => { const what = new URL(url).pathname.split('/')[4]; return what === 'components' ? json({ meta: { components: [] } }) : what === 'styles' ? json({ meta: { styles: [] } }) : json({ versions: [{ id: 'v1', created_at: '2026-12-01' }], pagination: {} }); };
  const refusing = async (url) => (new URL(url).pathname.split('/')[4] === 'components' ? json({ status: 403, error: true, message: 'Invalid scope(s): library_content:read' }) : empty(url));
  const { projectsDir, made } = world([{ name: 'unpublished', files: { library: [{ key: 'KEYU', id: 'IDU', name: 'Lib' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'unpublished');
  const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  process.env.FIGMA_TOKEN = 'test';
  try {
    globalThis.fetch = empty;
    assert.equal(await released('KEYU', 'published', 't'), null, 'both lists empty: never published');
    const said = [];
    const p = lib('IDU'); p.tokens._meta.fileKey = 'KEYU';
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    assert.deepEqual(said.filter((l) => l.startsWith('pinned')), ['pinned: never published (the file lists no published component or style)']);
    assert.deepEqual((await pinned(project)).stale, ['library: never published (the file lists no published component or style)'], '--pinned says it in the same words');
    globalThis.fetch = refusing;
    await assert.rejects(released('KEYU', 'published', 't'), /Figma refused the file's published components \(403: Invalid scope\(s\): library_content:read\)/);
    said.length = 0;
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    const pins = said.filter((l) => l.startsWith('pinned'));
    assert.ok(pins.length === 1 && /^pinned: unavailable: Figma refused the file's published components \(403/.test(pins[0]), `a refusal said once, never as never published: ${pins.join(' | ')}`);
    assert.match((await pinned(project)).stale.join(), /library: Figma refused the file's published components \(403/, '--pinned says the refusal, not never published');
    // a repin refused keeps the stamp the store holds
    const t = JSON.parse(fs.readFileSync(P.tokens, 'utf8')); const stamp = { id: 'x', at: '2026-11-01', label: 'published' }; t._meta.version = stamp; t._meta.sources.KEYU.version = stamp; fs.writeFileSync(P.tokens, JSON.stringify(t));
    assert.equal(await repin(project), 'written');
    const after = JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta;
    assert.deepEqual([after.version, after.sources.KEYU.version], [stamp, stamp], 'a refused repin nulls no stamp');
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

// 2026-12-15: a placed component no library the project reads holds is asked of Figma's REST API by its key once the
// contracts are written, and the answer kept per key for to-markup to say (two community libraries' copies: an
// organisation's set 403 "no permission to view", a copy's own unpublished set 404 for both kinds)
test('each placed component no library holds is asked by its key, and Figma\'s cause recorded: 403, 404 or its file', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver } = req('./deliver.cjs');
  const { componentOrigin } = req('./version.cjs');
  const json = (status, body) => ({ status, json: async () => body });
  const answers = { 'component_sets/KSET': [403, { status: 403, error: true, message: "You don't have permission to view this component set." }],
    'components/KLOCAL': [404, { status: 404, error: true, message: 'Component not found.' }],
    'component_sets/KFOUND': [200, { meta: { key: 'KFOUND', file_key: 'FILEB', name: 'Logo', containing_frame: {} } }] };
  const asked = [];
  const fake = async (url) => {
    const u = new URL(url), [, , what, key] = u.pathname.split('/');
    if (what === 'component_sets' || what === 'components') { asked.push(`${what}/${key}`); const a = answers[`${what}/${key}`] || [404, { status: 404, message: 'not found' }]; return json(...a); }
    const part = u.pathname.split('/')[4];
    return part === 'components' ? json(200, { meta: { components: [{ updated_at: '2026-12-01' }] } }) : part === 'styles' ? json(200, { meta: { styles: [] } }) : json(200, { versions: [{ id: 'v1', created_at: '2026-12-01' }], pagination: {} });
  };
  const inst = (name, key) => ({ name, type: 'INSTANCE', instanceOf: name, instanceOfKey: key });
  const bar = { name: 'Bar', id: '1:1', page: 'Bars', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', w: 80, h: 40, children: [inst('Focus ring', 'KSET'), inst('Resizer', 'KLOCAL'), inst('Logo', 'KFOUND')] }] };
  const { projectsDir, made } = world([{ name: 'placed', files: { library: [{ key: 'KEYP', id: 'IDP', name: 'Lib' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'placed');
  const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  try {
    assert.deepEqual(await componentOrigin('KSET', 't'), { status: 403 }, 'a set no one here may view');
    assert.deepEqual(await componentOrigin('KLOCAL', 't'), { status: 404 }, 'neither kind has it');
    assert.deepEqual(await componentOrigin('KFOUND', 't'), { status: 200, file: 'FILEB', name: 'Logo' }, 'found: its file');
    globalThis.fetch = async () => json(403, { status: 403, err: 'Invalid token' });
    assert.match((await componentOrigin('K', 't')).refused, /refused the token \(403: Invalid token\)/, 'a refusal of the token is the token\'s, never the library\'s');
    globalThis.fetch = fake; asked.length = 0;
    const p = lib('IDP', { components: [bar] }); p.tokens._meta.fileKey = 'KEYP';
    const said = [];
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    assert.deepEqual(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.unreadKeys, { KFOUND: { status: 200, file: 'FILEB' }, KLOCAL: { status: 404 }, KSET: { status: 403 } });
    assert.ok(said.includes('unread: 3 placed component key(s) no library the project reads holds, each with Figma\'s cause recorded'), said.join(' | '));
    assert.deepEqual(asked, ['component_sets/KFOUND', 'component_sets/KLOCAL', 'components/KLOCAL', 'component_sets/KSET'], 'each key once, a set asked first');
    // (a key the record answers is never asked again: the ask took 19 s a delivery, 2026-12-15)
    asked.length = 0; said.length = 0;
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    assert.deepEqual(asked, [], 'a delivery asks no key the record answers');
    assert.equal(Object.keys(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.unreadKeys).length, 3, 'its answers kept');
    // a delivery the token is refused on leaves the last record, said (a key the record has no answer for asked)
    bar.variants[0].children.push(inst('Badge', 'KNEW'));
    globalThis.fetch = async (url) => (/component/.test(new URL(url).pathname.split('/')[2]) ? json(403, { status: 403, err: 'Invalid token' }) : fake(url));
    said.length = 0;
    assert.equal((await deliver(project, 'library', p, { say: (l, t) => said.push(`${l}: ${t}`), under: () => {} })).result, 'written');
    assert.equal(Object.keys(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.unreadKeys).length, 3, 'the last record kept');
    assert.ok(said.some((l) => /^unread: the cause .* is unrecorded: Figma's REST API refused the token/.test(l)), said.join(' | '));
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

// 0.139.0: another library's components a library places arrive walked, marked remote with their key: each stored beside
// the library's own under a name of its own, its index entry saying remote, its key and the file that read it (no file
// key: none is known), and a placer resolves to it by key, so its key is no longer asked as unread (the atlassian and
// carbon copies' 21 and 8 keys, 2026-12-15)
test('another library\'s components are stored marked remote, named apart where a folder is taken, and placers resolve to them by key', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { deliver } = req('./deliver.cjs');
  const { remoteKept } = req('./store.cjs');
  const local = { name: 'Resizer', id: '1:2', page: 'Utilities', props: {}, variants: [] }, ring = { name: 'Focus ring', id: '9:1', key: 'KRING', remote: true, page: 'Another library', props: {}, variants: [] };
  const twin = { name: 'Resizer', id: '9:2', key: 'KRESIZE1', remote: true, page: 'Another library', props: {}, variants: [] }, icon = { name: 'Close', id: '9:3', key: 'KCLOSE', remote: true, page: 'Another library', props: {}, variants: [] };
  const held = { name: 'Logo', id: '9:4', key: 'KLOGO', remote: true, page: 'Another library', props: {}, variants: [] };
  const r = remoteKept([local, ring, twin, icon, held], { icons: new Set(['Close']), held: new Set(['KLOGO']) });
  assert.deepEqual(r.components.map((c) => [c.name, c.figmaName || null]), [['Resizer', null], ['Focus ring', null], ['Resizer (remote KRESIZ)', 'Resizer']], 'a folder another holds: named apart by its key, its Figma name kept; the rest as they are');
  assert.deepEqual(r.passed, ["Close — the project's own icon by its name", "Logo — another routed file's own component, by its key"]);
  // (a folder another file's stored component holds: renamed off it too, never written over it delivery after delivery)
  assert.deepEqual(remoteKept([ring], { taken: new Set(['focus-ring']), folder: (n) => n.toLowerCase().replace(/ /g, '-') }).components.map((c) => [c.name, c.figmaName]), [['Focus ring (remote KRING)', 'Focus ring']], 'another file\'s folder: named apart');
  // (0.141.0: a main deleted from the file but still placed, `orphan`, named apart the same way as deleted, by its key,
  // else its id; one the project's icons name passed over; one of a free folder kept as it is)
  const gone = { name: 'Resizer', id: '8:1', key: 'KOLDRESIZE', orphan: true, page: 'Deleted from the file', props: {}, variants: [] };
  const keyless = { name: 'Resizer', id: '8:22', orphan: true, page: 'Deleted from the file', props: {}, variants: [] };
  const lone = { name: 'Tag', id: '8:3', key: 'KTAG', orphan: true, page: 'Deleted from the file', props: {}, variants: [] };
  const o = remoteKept([local, gone, keyless, lone, { ...icon, remote: undefined, orphan: true }], { icons: new Set(['Close']) });
  assert.deepEqual(o.components.map((c) => [c.name, c.figmaName || null]), [['Resizer', null], ['Resizer (deleted KOLDRE)', 'Resizer'], ['Resizer (deleted 8:22)', 'Resizer'], ['Tag', null]], 'a deleted main: named apart as deleted, by its key, else its id');
  assert.deepEqual(o.passed, ["Close — the project's own icon by its name"]);
  // through a delivery: stored, indexed, and resolved by key
  const json = (status, body) => ({ status, json: async () => body });
  const asked = [];
  const fake = async (url) => {
    const u = new URL(url), [, , what, key] = u.pathname.split('/');
    if (what === 'component_sets' || what === 'components') { asked.push(key); return json(403, { status: 403, message: "You don't have permission to view this component set." }); }
    const part = u.pathname.split('/')[4];
    return part === 'components' ? json(200, { meta: { components: [{ updated_at: '2026-12-01' }] } }) : part === 'styles' ? json(200, { meta: { styles: [] } }) : json(200, { versions: [{ id: 'v1', created_at: '2026-12-01' }], pagination: {} });
  };
  const leaf = (name) => ({ name, type: 'COMPONENT', w: 10, h: 10, children: [] });
  const bar = { name: 'Bar', id: '1:1', page: 'Bars', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', w: 80, h: 40, children: [{ name: 'Focus ring', type: 'INSTANCE', instanceOf: 'Focus ring', instanceOfKey: 'KRING' }, { name: 'Handle', type: 'INSTANCE', instanceOf: 'Resizer', instanceOfKey: 'KRESIZE1' }, { name: 'Spinner', type: 'INSTANCE', instanceOf: 'Spinner', instanceOfKey: 'KGONE' }] }] };
  const { projectsDir, made } = world([{ name: 'lent', files: { library: [{ key: 'KEYL', id: 'IDL', name: 'Lib' }] } }]);
  const project = projects(projectsDir).list.find((p) => p.name === 'lent');
  const P = req('./store.cjs').paths(made[0].repo, contract.locate(made[0].repo).paths);
  const saved = { fetch: globalThis.fetch, token: process.env.FIGMA_TOKEN };
  globalThis.fetch = fake; process.env.FIGMA_TOKEN = 'test';
  try {
    const png = Buffer.from('x').toString('base64');
    // (a preview of a component this file does not write, another library's passed over: never written)
    const p = { ...lib('IDL', { components: [bar, { ...local, variants: [leaf('Resizer')] }, { ...ring, variants: [leaf('Focus ring')] }, { ...twin, variants: [leaf('Resizer')] }, { ...gone, variants: [leaf('Resizer')] }] }), previews: [{ name: 'Focus ring', w: 1, h: 1, png }, { name: 'Logo', w: 1, h: 1, png }] }; p.tokens._meta.fileKey = 'KEYL';
    assert.equal((await deliver(project, 'library', p, { say: () => {}, under: () => {} })).result, 'written');
    const index = JSON.parse(fs.readFileSync(P.index, 'utf8')).components;
    const entry = Object.values(index).find((e) => e.name === 'Focus ring');
    assert.deepEqual(entry, { name: 'Focus ring', page: 'Another library', remote: true, key: 'KRING', via: 'KEYL' }, 'marked remote, its key and the file that read it, no file');
    assert.ok(Object.values(index).some((e) => e.name === 'Resizer (remote KRESIZ)' && e.remote) && Object.values(index).some((e) => e.name === 'Resizer' && e.file === 'KEYL'), JSON.stringify(index));
    // (a deleted main is the file's own: filed under it, on its own page, never marked remote)
    assert.deepEqual(Object.values(index).find((e) => e.name === 'Resizer (deleted KOLDRE)'), { name: 'Resizer (deleted KOLDRE)', page: 'Deleted from the file', file: 'KEYL' }, JSON.stringify(index));
    const spec = JSON.parse(fs.readFileSync(path.join(P.components, Object.keys(index).find((s) => index[s].name === 'Focus ring'), 'figma.json'), 'utf8'));
    assert.ok(spec.remote === true && spec.key === 'KRING', 'its spec says remote, with its key');
    assert.deepEqual(asked, ['KGONE'], 'only the key no stored component holds is asked: the two lent ones resolve by key');
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.unreadKeys), ['KGONE']);
    assert.deepEqual(fs.readdirSync(P.previews).sort(), ['focus-ring.png'], 'only a preview of a folder this file writes');
    // a delivery that no longer places it removes it, as a component of the library's own
    const q = lib('IDL', { components: [{ ...bar, variants: [{ ...bar.variants[0], children: [] }] }] }); q.tokens._meta.fileKey = 'KEYL';
    assert.equal((await deliver(project, 'library', q, { say: () => {}, under: () => {} })).result, 'written');
    assert.ok(!Object.values(JSON.parse(fs.readFileSync(P.index, 'utf8')).components).some((e) => e.remote || e.page === 'Deleted from the file'), 'gone with its placer');
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.token !== undefined) process.env.FIGMA_TOKEN = saved.token; else delete process.env.FIGMA_TOKEN;
  }
});

test('a named version behind a full page of autosaves is found, and a Figma that never answers times out', async () => {
  const { createRequire } = await import('node:module');
  const { released } = createRequire(import.meta.url)('./version.cjs');
  const { fake, seen } = fakeFigma({});
  const saved = globalThis.fetch;
  try {
    globalThis.fetch = fake;
    assert.equal((await released('KEYS', 'named', 't')).id, 'KEYS-named', 'the second page is read');
    assert.equal(seen.length, 2);
    // never answers, until the read gives up
    globalThis.fetch = (url, { signal }) => new Promise((_, fail) => signal.addEventListener('abort', () => fail(signal.reason)));
    await assert.rejects(released('KEYS', 'named', 't', { timeout: 50 }), /did not answer within/);
    // headers in time, the body not: a timeout, never "not JSON"
    globalThis.fetch = async () => ({ json: async () => { throw new DOMException('late', 'TimeoutError'); } });
    await assert.rejects(released('KEYS', 'named', 't', { timeout: 50 }), /did not answer within/);
    // a 404 is also a file the token's account cannot open: said, not a bare "Not found"
    globalThis.fetch = async () => ({ json: async () => ({ status: 404, err: 'Not found' }) });
    await assert.rejects(released('KEYS', 'published', 't'), /account cannot open the file/);
    // a 429 is sent again after its Retry-After (0: half a second), its body let go; then read as any answer
    const sent = [], cancelled = [];
    globalThis.fetch = async (url, { signal }) => { sent.push([url, signal]); return sent.length === 1 ? { status: 429, headers: { get: (k) => (k === 'retry-after' ? '0' : null) }, body: { cancel: async () => { cancelled.push(url); } } } : { status: 200, json: async () => ({ versions: [{ id: 'v1', created_at: '2026-11-30T00:00:00Z' }] }) }; };
    const { newest } = createRequire(import.meta.url)('./version.cjs');
    assert.deepEqual(await newest('KEYS', 't'), { id: 'v1', at: '2026-11-30T00:00:00Z' });
    assert.equal(sent.length, 2, 'the 429 sent again'); assert.equal(cancelled.length, 1, "the 429's body cancelled");
    assert.notEqual(sent[0][1], sent[1][1], 'each send its own time limit');
    // one that asks for days is said, with the path it read, never waited
    globalThis.fetch = async () => ({ status: 429, headers: { get: (k) => (k === 'retry-after' ? '86400' : null) } });
    await assert.rejects(newest('KEYS', 't'), /429 reading \/v1\/files\/KEYS\/versions: rate limited; Figma asks for 24 h/);
    // a tight budget, since deliveries queue behind it: 31 s asked is said, not waited; one retry, then said
    const n429 = []; globalThis.fetch = async (url) => { n429.push(url); return { status: 429, headers: { get: (k) => (k === 'retry-after' ? String(n429.length === 1 ? 31 : 0) : null) } }; };
    await assert.rejects(newest('KEYS', 't'), /Figma asks for 1 min/); assert.equal(n429.length, 1, 'over 30 s: never waited');
    globalThis.fetch = async (url) => { n429.push(url); return { status: 429, headers: { get: (k) => (k === 'retry-after' ? '0' : null) } }; };
    n429.length = 0;
    await assert.rejects(newest('KEYS', 't'), /still after 1 wait$/); assert.equal(n429.length, 2, 'one retry, two sends');
  } finally { globalThis.fetch = saved; }
});

test('a token comes from the environment, else the project\'s command, else the machine\'s one file, else none', async () => {
  const { createRequire } = await import('node:module');
  const { tokenFor } = createRequire(import.meta.url)('./version.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tok-'));
  const saved = process.env.FIGMA_TOKEN, savedFile = process.env.FIGMA_TOKEN_FILE;
  delete process.env.FIGMA_TOKEN;
  process.env.FIGMA_TOKEN_FILE = path.join(dir, 'token');
  try {
    assert.equal(tokenFor(dir, {}), null);
    fs.writeFileSync(path.join(dir, 'token'), 'from-file\n');
    assert.equal(tokenFor(dir, {}), 'from-file');
    assert.equal(tokenFor(dir, { figmaToken: 'echo from-command' }), 'from-command');
    { // a command that gives no token, and a config that cannot be read, are said before the machine's own token is used
      const told = [], err = mock.method(console, 'error', (l) => told.push(l)), config = path.join(dir, 'snapshot.config.json');
      try {
        assert.equal(tokenFor(dir, { figmaToken: 'false' }), 'from-file'); assert.match(told.join('\n'), /figmaToken command .* failed \(exit 1\): this machine's own Figma token is used/);
        assert.equal(tokenFor(dir, { figmaToken: 'exit 3; echo secret' }), 'from-file'); assert.equal(tokenFor(dir, { figmaToken: 'true' }), 'from-file'); tokenFor(dir, { figmaToken: 'true' });
        assert.equal(told.length, 3, 'each said once'); assert.match(told[2], /answered nothing/); assert.doesNotMatch(told.join(), /secret/);
        // (a caller that hands over no config: the project's own command is read, not passed over)
        fs.writeFileSync(config, JSON.stringify({ figmaToken: 'echo from-config' })); for (const given of [{}, undefined, null]) assert.equal(tokenFor(dir, given), 'from-config');
        fs.writeFileSync(config, '{'); assert.equal(tokenFor(dir, {}), 'from-file'); assert.match(told[3], /not known \(.*not valid JSON/);
      } finally { err.mock.restore(); fs.rmSync(config, { force: true }); }
    }
    process.env.FIGMA_TOKEN = 'from-env';
    assert.equal(tokenFor(dir, { figmaToken: 'echo from-command' }), 'from-env');
    // (a token no header can carry comes back whole in fetch's own error: it is none, and what is said does not hold it)
    const said = mock.method(console, 'error', () => {});
    try { process.env.FIGMA_TOKEN = 'one\ntwo'; assert.equal(tokenFor(dir, {}), null); } finally { said.mock.restore(); }
    // (nor by a script run on its own)
    for (const [file, ...args] of [['version.cjs', 'KEY', 'named'], ['../../skills/design-system-research/scripts/reference-kits.mjs']]) {
      const r = spawnSync(process.execPath, [path.join(import.meta.dirname, file), ...args], { encoding: 'utf8', env: { ...process.env, FIGMA_TOKEN: 'sec\nret', FIGMA_REFERENCE_FOLDER: '1' } });
      assert.ok(r.status !== 0 && /set it again with bin\/set-key/.test(r.stderr) && !/sec|ret\b/.test(r.stdout + r.stderr), file + r.stderr);
    }
    const [{ arguments: [line] }, ...more] = said.mock.calls; assert.ok(!more.length && !/one|two/.test(line), line);
  } finally {
    if (saved !== undefined) process.env.FIGMA_TOKEN = saved; else delete process.env.FIGMA_TOKEN;
    if (savedFile !== undefined) process.env.FIGMA_TOKEN_FILE = savedFile; else delete process.env.FIGMA_TOKEN_FILE;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a project added while the router is RUNNING is picked up, with no restart', async () => {
  const { projectsDir, root } = two();
  await serving(projectsDir, async ({ post }) => {
    assert.equal((await post('/library', lib('IDLATE'))).status, 409);
    const repo = path.join(root, 'repos', 'latecomer');
    fs.mkdirSync(repo, { recursive: true });
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: root, project: 'latecomer' }));
    const docDir = path.join(root, 'projects', 'latecomer');
    fs.mkdirSync(docDir, { recursive: true });
    fs.writeFileSync(path.join(docDir, 'design-system-context.md'),
      `\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: { id: 'IDLATE' } } })}\n\`\`\`\n`);
    assert.equal((await post('/library', lib('IDLATE'))).status, 200);
  });
});

test('a malformed payload is refused before anything is written', async () => {
  const { projectsDir, made } = two();
  await serving(projectsDir, async ({ post }) => {
    const broken = lib('IDA');
    delete broken.tokens.collections;
    const res = await post('/library', broken);
    assert.equal(res.status, 400);
    assert.match(await res.text(), /tokens\.collections/);
  });
  assert.equal(fs.existsSync(made[0].log), false, 'no step ran');
  assert.equal(fs.existsSync(path.join(made[0].repo, 'tokens.json')), false, 'and nothing was written');
});

test('a snapshot with a lookup Figma left unanswered is refused, and nothing is written', async () => {
  const { projectsDir, made } = two();
  await serving(projectsDir, async ({ post }) => {
    const res = await post('/library', lib('IDA', { tokens: { _meta: { file: 'UI library', fileId: 'IDA', snapshot: '2026-09-18', variablesUnanswered: 2 } } }));
    assert.equal(res.status, 409);
    assert.match(await res.text(), /2 lookup\(s\).*went unanswered.*nothing was written/);
    // named where the plugin lists them, with the set that needed each, one never asked said so, the rest counted
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `VariableID:1:${i}`, kind: 'variable', ...(i === 0 && { at: 'Buttons / Button' }), ...(i === 1 && { notAsked: true }) }));
    const named = await post('/library', lib('IDA', { tokens: { _meta: { file: 'UI library', fileId: 'IDA', snapshot: '2026-09-18', variablesUnanswered: 9, unansweredLookups: many } } }));
    assert.equal(named.status, 409);
    assert.match(await named.text(), /9 lookup\(s\).*unanswered in Figma \(variable VariableID:1:0 in Buttons \/ Button; variable VariableID:1:1 \(not asked\);.*VariableID:1:4; and 4 more\)/);
    // a token the REST API refused is named as the cause, with the scope to make it again with, never Figma's app
    const scoped = await post('/library', lib('IDA', { tokens: { _meta: { file: 'UI library', fileId: 'IDA', snapshot: '2026-09-18', variablesUnanswered: 1, restRefused: "Figma's REST API refused the token (403: Invalid scope)" } } }));
    assert.equal(scoped.status, 409);
    const said = await scoped.text();
    assert.match(said, /refused the token \(403: Invalid scope\); make the key again with library_assets:read/);
    assert.doesNotMatch(said, /once Figma answers/);
  });
  assert.equal(fs.existsSync(made[0].log), false, 'no step ran');
  assert.equal(fs.existsSync(path.join(made[0].repo, 'tokens.json')), false, 'and nothing was written');
});

test('a snapshot with a font measure cut short is refused; a refused snapshot leaves what is stored as it was, byte for byte', async () => {
  const { projectsDir, made } = two();
  // (every file in the repo, the delivery's step logs too: a refusal writes no log either, so none is left out)
  const files = (dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile()).sort().map((f) => [f, fs.readFileSync(path.join(dir, f), 'base64')]);
  await serving(projectsDir, async ({ post }) => {
    assert.equal((await post('/library', lib('IDA'))).status, 200);
    const before = JSON.stringify(files(made[0].repo));
    assert.ok(before.includes('tokens.json'), 'a first snapshot is stored');
    const meta = (extra) => ({ tokens: { _meta: { file: 'UI library', fileId: 'IDA', snapshot: '2026-09-19', ...extra } } });
    const cut = await post('/library', lib('IDA', meta({ lineHeightsTimedOut: 1 })));
    assert.equal(cut.status, 409);
    assert.match(await cut.text(), /1 text style\(s\) had their Auto line height cut short.*nothing was written/);
    assert.equal((await post('/library', lib('IDA', meta({ variablesUnanswered: 1 })))).status, 409);
    assert.equal(JSON.stringify(files(made[0].repo)), before, 'neither refusal changed a stored byte');
  });
});

test('DESIGN-ONLY: a project with no repo is stored in its own toolkit folder, and a second file merges', async () => {
  const { projectsDir } = world([]);
  const docDir = path.join(projectsDir, 'studio');
  fs.mkdirSync(docDir, { recursive: true });
  fs.writeFileSync(path.join(docDir, 'design-system-context.md'),
    '# studio\n\n```json project\n{ "name": "Studio", "phase": "design" }\n```\n\n```json snapshot-routing\n' +
    JSON.stringify({ files: { library: [{ id: 'CORE' }, { id: 'COMPS' }, { id: 'MOBILE', platform: 'mobile' }] } }) + '\n```\n');
  const node = (name) => ({ name, type: 'COMPONENT', w: 10, h: 10 });
  const button = { name: 'Button', id: '1:1', page: '🚧 Button', description: '## Usage\n- One per view', props: { Size: ['sm'] }, variants: [node('Size=sm')] };
  await serving(projectsDir, async ({ post }) => {
    assert.equal((await post('/library', lib('CORE', { tokens: { textStyles: [{ name: 'Body', family: 'Inter', size: 16, lineHeight: 1.5 }], collections: { Base: { modes: ['Mode 1'], values: { 'Mode 1': { 'Spacing/4': 4 } }, alias: {} }, Colour: { modes: ['Light'], values: { Light: { ink: 1 } }, alias: {} } } } }))).status, 200);
    const comps = lib('COMPS', { components: [button] });
    comps.tokens._meta.pages = ['Cover', '---', '🔷 ACTIONS', '🚧 Button'];
    comps.tokens._meta.pageComponents = [0, 0, null, 1];
    // and the collections of another library its components bind (plugin 0.80.0): the core file's, and one no file here sends
    comps.tokens.collections = { Local: { modes: ['Mode 1'], values: { 'Mode 1': { x: 1 } }, alias: {} },
      Colour: { modes: ['Light'], values: { Light: { ink: 2 } }, alias: {}, remote: true }, Space: { modes: ['Mode 1'], values: { 'Mode 1': { s: 4 } }, alias: {}, remote: true } };
    comps.previews = [{ name: 'Button', w: 10, h: 10, png: Buffer.from('png').toString('base64'), dark: Buffer.from('drk').toString('base64'),
      anatomy: { w: 12, h: 12, png: Buffer.from('ana').toString('base64'), parts: [{ name: 'Label', type: 'text', x: 2, y: 2, w: 8, h: 8 }] },
      variants: [{ name: 'Product=Alpha', png: Buffer.from('aca').toString('base64'), dark: Buffer.from('acd').toString('base64') }] }];
    comps.icons = [{ name: 'check', size: 16, svg: '<svg/>', fill: 'Colour/Icon/strong', variables: [{ name: 'Colour/Icon/strong', id: 'V:9', key: 'kv', collectionId: 'C:9' }] }];
    comps.iconGroups = { check: 'Accessibility' };
    comps.iconDescriptions = { check: 'done, tick' };
    // the core file's text style, which the components file's text uses: sent as another library's (plugin 0.78.0)
    comps.tokens.textStyles = [{ name: 'Body', remote: true, family: 'Inter', size: 14, lineHeight: 1.5 }];
    // and another library's effect style its components use (plugin 0.91.0), one no file here sends
    comps.tokens.effects = [{ name: 'Raised', remote: true, layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#0000001a' }] }];
    assert.equal((await post('/library', comps)).status, 200);
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.dark.png')), 'a dark render lands beside the light one');
    const ana = JSON.parse(fs.readFileSync(path.join(docDir, 'snapshot/previews/button.anatomy.json'), 'utf8'));
    assert.deepEqual(ana, { w: 12, h: 12, parts: [{ name: 'Label', type: 'text', x: 2, y: 2, w: 8, h: 8 }] }, 'the parts of an anatomy land beside its render, without the image inlined');
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.anatomy.png')));
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.variant-product-alpha.png')), "an asset library's variant lands as a render of its own");
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.variant-product-alpha.dark.png')), 'and its dark render beside it');
    const owned = (id) => JSON.parse(fs.readFileSync(path.join(docDir, 'snapshot/tokens.json'), 'utf8'))._meta.sources[id].owns;
    assert.deepEqual(owned('COMPS').iconGroups, { check: 'Accessibility' }, "each icon's group is kept with the file that sent it");
    assert.deepEqual(owned('COMPS').iconDescriptions, { check: 'done, tick' }, 'and its description');
    assert.deepEqual(owned('COMPS').iconColours, { check: 'Colour/Icon/strong' }, 'and the variable its glyph is painted with');
    assert.deepEqual(owned('COMPS').iconVariables, { check: [{ name: 'Colour/Icon/strong', id: 'V:9', key: 'kv', collectionId: 'C:9' }] }, 'by its id, key and collection too');
    assert.deepEqual(owned('COMPS').textStyles, [], "another library's style the components file sends is not its own");
    assert.deepEqual([owned('COMPS').effects, owned('COMPS').remoteEffects], [[], ['Raised']], "nor another library's effect style, which is listed as that library's");
    assert.ok(JSON.parse(fs.readFileSync(path.join(docDir, 'snapshot/tokens.json'), 'utf8')).effects.some((x) => x.name === 'Raised'), 'and shown where no file owns it');
    assert.equal(JSON.parse(fs.readFileSync(path.join(docDir, 'snapshot/tokens.json'), 'utf8')).textStyles.find((x) => x.name === 'Body').size, 16, "nor shown over the copy of the file that owns it");
    const stored = JSON.parse(fs.readFileSync(path.join(docDir, 'snapshot/tokens.json'), 'utf8'));
    assert.deepEqual([owned('COMPS').collections, owned('COMPS').remoteCollections], [['Local'], ['Colour', 'Space']], "another library's collections the components file sends are not its own");
    assert.deepEqual([stored.collections.Colour.values.Light.ink, stored.collections.Space.values['Mode 1'].s], [1, 4], 'shown where no file owns them, never over the owner\'s copy');
    // A mobile library draws its own Button: it must land beside the web one, not over it,
    // and must not prune the web file's preview.
    const mobile = lib('MOBILE', { components: [{ ...button, id: '9:9', description: 'Mobile button' }] });
    mobile.tokens.collections = {};
    mobile.previews = [{ name: 'Button', w: 10, h: 10, png: Buffer.from('mob').toString('base64') }];
    mobile.icons = [{ name: 'bell', size: 16, svg: '<svg/>' }];
    assert.equal((await post('/library', mobile)).status, 200);
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.dark.png')), "another file does not prune this file's dark render");
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/previews/button.variant-product-alpha.png')), "nor its variant renders");
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/icons/check-16.svg')), "another file's icons do not erase this file's");
    // The library lost its dark mode: its own stale dark render goes. It also
    // swapped its icon: its own old one goes, the mobile file's stays.
    delete comps.previews[0].dark;
    delete comps.previews[0].anatomy;
    delete comps.previews[0].variants;
    comps.icons = [{ name: 'star', size: 16, svg: '<svg/>' }];
    assert.equal((await post('/library', comps)).status, 200);
    assert.ok(!fs.existsSync(path.join(docDir, 'snapshot/icons/check-16.svg')), "a file's own dropped icon is pruned");
    assert.ok(fs.existsSync(path.join(docDir, 'snapshot/icons/bell-16.svg')), "another file's icon is not");
    assert.ok(!fs.existsSync(path.join(docDir, 'snapshot/previews/button.dark.png')), 'a dark render the library no longer sends is pruned');
    assert.ok(!fs.existsSync(path.join(docDir, 'snapshot/previews/button.anatomy.json')), 'so is an anatomy it no longer sends');
    assert.ok(!fs.existsSync(path.join(docDir, 'snapshot/previews/button.variant-product-alpha.png')), 'and a variant render');
    assert.ok(!fs.existsSync(path.join(docDir, 'snapshot/previews/button.variant-product-alpha.dark.png')), 'and its dark render');
    assert.deepEqual(owned('COMPS').iconGroups, { check: 'Accessibility' }, 'a run that sends no groups keeps the last ones');
  });
  const store = path.join(docDir, 'snapshot');
  const tokens = JSON.parse(fs.readFileSync(path.join(store, 'tokens.json'), 'utf8'));
  assert.deepEqual(Object.keys(tokens.collections).sort(), ['Base', 'Colour', 'Local', 'Space'], "the components file did not erase the core file's collections");
  assert.equal(tokens.textStyles.length, 1, "nor its text styles");
  assert.deepEqual(Object.keys(tokens._meta.sources).sort(), ['COMPS', 'CORE', 'MOBILE'], 'every file is recorded as a source, the first included');
  assert.deepEqual(tokens._meta.sources.COMPS.pages, ['Cover', '---', '🔷 ACTIONS', '🚧 Button'], "each file's page list stays with that file, not overwritten by the next file");
  assert.deepEqual(tokens._meta.sources.COMPS.pageComponents, [0, 0, null, 1], 'and how many components each page holds, an unread page null');
  const spec = JSON.parse(fs.readFileSync(path.join(store, 'components/button/figma.json'), 'utf8'));
  assert.equal(spec.description, '## Usage\n- One per view');
  assert.ok(spec.default, 'stored compacted');
  assert.ok(fs.existsSync(path.join(store, 'previews/button.png')));
  const mob = JSON.parse(fs.readFileSync(path.join(store, 'components/mobile-button/figma.json'), 'utf8'));
  assert.equal(mob.platform, 'mobile');
  assert.equal(mob.description, 'Mobile button');
  assert.equal(JSON.parse(fs.readFileSync(path.join(store, 'components/button/figma.json'), 'utf8')).description, '## Usage\n- One per view', 'the web Button is untouched');
  assert.ok(fs.existsSync(path.join(store, 'previews/mobile-button.png')));
  assert.ok(fs.existsSync(path.join(store, 'previews/button.png')), "the mobile file did not prune the web file's preview");
  const changes = JSON.parse(fs.readFileSync(path.join(store, 'changes.json'), 'utf8'));
  assert.deepEqual(changes.at(-2).components.added, ['button']);
  assert.deepEqual(changes.at(-1).components.added, ['mobile-button']);
  /*
   * An entry names its file by IDENTITY, never by the name it carried that
   * day. Logged by name, one rename splits a file's history into two: Project A's
   * log held "02. Web library" from the router and "03. Web library"
   * from a backfill run minutes apart, and the Changes page drew a chip for
   * each. The reader resolves the name, and resolves a name a pre-identity
   * log recorded back onto the same file, so both group as one.
   */
  assert.deepEqual(changes.map((c) => c.file).sort(), ['COMPS', 'MOBILE'], 'the change log names each file by its identity, not its display name');
  const ident = (f) => contract.fileIdent([{ key: 'COMPS', id: 'comps-id' }], f, tokens._meta.sources);
  assert.equal(ident('comps-id'), 'COMPS', 'the id and the key are one file');
  // Every file in this fixture is called "UI library", and a name two files
  // share identifies neither: it stands as it is rather than being folded
  // onto whichever source was read first.
  assert.equal(ident(tokens._meta.sources.COMPS.file), tokens._meta.sources.COMPS.file, 'a display name two files share resolves to no file');
  assert.equal(contract.fileIdent([{ key: 'COMPS', id: 'comps-id' }], 'Mobile', { COMPS: { file: 'Mobile' } }), 'COMPS',
               'a name only one source carries is that source, so a log written before identities still groups');
  assert.equal(contract.fileLabel({ routes: [{ key: 'COMPS', id: 'comps-id' }], sources: tokens._meta.sources }, 'comps-id'),
               tokens._meta.sources.COMPS.file, 'and the reader names it as the store does now');
  const { layout } = contract;
  const where = layout(projectsDir, 'studio');
  assert.equal(where.name, 'Studio');
  assert.equal(where.phase, 'design');
  assert.equal(where.paths.tokens, path.join(store, 'tokens.json'));
});

test('a character split across two chunks of the body arrives whole', async () => {
  const { projectsDir, made } = two();
  const bytes = Buffer.from(JSON.stringify(lib('IDA', { tokens: { _meta: { file: '🔷 UI library', fileId: 'IDA', snapshot: '2026-09-19' } } })));
  const at = bytes.indexOf(Buffer.from('🔷')) + 2; // mid-character
  await serving(projectsDir, async ({ port }) => {
    const status = await new Promise((done, fail) => {
      const req = http.request({ host: '127.0.0.1', port, path: paired('/library'), method: 'POST', headers: { 'content-length': bytes.length } },
        (res) => { res.resume(); done(res.statusCode); });
      req.on('error', fail);
      req.write(bytes.subarray(0, at));
      setTimeout(() => req.end(bytes.subarray(at)), 50);
    });
    assert.equal(status, 200);
  });
  const got = JSON.parse(fs.readFileSync(path.join(made[0].repo, 'tokens.json'), 'utf8'));
  assert.equal(got._meta.file, '🔷 UI library');
});

test('a page marker is read anywhere before the name, the leftmost winning', () => {
  const m = { '🚧': 'Work in progress', '❖': 'Ready' };
  assert.equal(contract.status('↘︎  ❖ Logos (Used so far)', m)?.marker, '❖');
  assert.equal(contract.status('🚧 ❖ Tabs', m)?.marker, '🚧');
  assert.equal(contract.status('Tabs ❖', m), null);
});

test('what a run left unrecorded is stored beside its own file and said, and goes when a later run records it, a library or a screens file', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unstated-'));
  const P = store.paths(dir);
  const take = (id, unrecorded) => { const p = lib(id); if (unrecorded) p.tokens._meta.unrecorded = unrecorded; return store.writeLibrary(p, P, { ids: [id] }); };
  const counted = () => Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources).map(([k, v]) => [k, v.unstated && v.unstated.gaps.map((g) => g.at)]));
  const said = take('A', ['Icon.strokeCap']);
  assert.match(said.lines.find((l) => l.label === 'not recorded').text, /^1 fact.*Icon\.strokeCap/, 'said in the run');
  assert.match(take('A', Array.from({ length: 40 }, (_, i) => `L${i}.x`)).lines.find((l) => l.label === 'not recorded').text, /^40 or more fact/, 'a list the plugin cut at 40 is no exact count');
  take('A', ['Icon.strokeCap']);
  assert.ok(!take('B').lines.some((l) => l.label === 'not recorded'), 'a whole reading says nothing');
  assert.deepEqual(counted(), { A: ['Icon.strokeCap'], B: undefined }, 'each file keeps its own count');
  take('A');
  assert.deepEqual(counted(), { A: undefined, B: undefined }, 'a later run that records it clears it');
  const post = (unrecorded) => { const p = scr('S'); if (unrecorded) p._meta.unrecorded = unrecorded; store.writeScreens(p, P); return JSON.parse(fs.readFileSync(P.index, 'utf8')).screens.S.unstated; };
  assert.deepEqual(post(['Row.blur']).gaps.map((g) => g.at), ['Row.blur'], 'a screens file, in the index');
  assert.equal(post(), undefined, 'and cleared too');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: addressed by section, page and name without its prefix or numbers; the prefix is the section; a name the taxonomy refuses, or two frames on one folder or one number, refuse the snapshot; a renamed frame moves; a frame no longer ready stays', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
  const frame = (section, page, name, ready = true, id = `${section}:${page}:${name}`) => ({ section, page, frame: name, id, devStatus: ready ? { type: 'READY_FOR_DEV' } : null, ...(ready && { tree: { name, type: 'FRAME', w: 100 } }) });
  const post = (fileId, screens, states) => store.writeScreens({ _meta: { fileId }, screens }, P, { states });
  // Two sections each with a "-- Main screens" drawing "2-1 - List": the
  // case the page-name scheme dropped both of.
  post('A', [frame('PROJECTS', '-- Main screens', '<Projects> 2-1 - List'), frame('TEAMS', '-- Main screens', '<Teams> 2-1 - List'), frame('PROJECTS', '-- Main screens', '<Projects> 3-3 - Rename dialog - Error 2'), frame('SIDEBAR', 'SIDEBAR', '<Sidebar> 1-1 - Sidebar'), frame(null, 'Login', '<Login> 1-1 - Login - Expired')]);
  assert.deepEqual(fs.readdirSync(P.screens).sort(), ['login--login-expired', 'projects--main-screens--list', 'projects--main-screens--rename-dialog-error-2', 'sidebar--sidebar', 'teams--main-screens--list']);
  const refused = (screens, states) => { const r = post('B', screens, states); return r.refused ? r.lines.find((l) => l.label === 'misnamed').detail : null; };
  assert.match(refused([frame('S', 'P', '1-1 - List')])[0], /not "<Section> <flow>-<step>.*e\.g\. "<S> 3-3/, 'no prefix: refused, with the name it should have');
  assert.match(refused([frame('S', 'P', '<S> List')])[0], /not "<Section>/, 'no numbers: refused');
  assert.match(refused([frame('TEAMS', '-- Main screens', '<Projects> 1-1 - List')])[0], /starts <Projects> but sits in TEAMS: rename it <Teams>/, 'a prefix not its section (a frame moved, not renamed): refused');
  assert.equal(refused([frame(null, '-- Pool', '<Pool> 1-1 - List')]), null, 'with no section, the prefix is the page');
  assert.match(refused([frame('S', 'P', '<S> 1-1 - new project')])[0], /capital/, 'a lowercase screen: refused');
  assert.match(refused([frame('S', 'P', '<S> 1-1 - List - Opened')])[0], /"Opened" is not a state/, 'a state off the list: refused');
  assert.equal(refused([frame('S', 'P', '<S> 1-1 - List - Opened')], ['Opened']), null, 'and admitted once the project adds it');
  assert.match(refused([frame('S', 'P', '<S> 1-1 - List - Error - Empty')])[0], /one state at most/);
  assert.match(refused([frame('S', 'P', '<S> 1-1 - List'), frame('S', 'P', '<S> 2-1 - List', true, 'x')])[0], /same screen and state as <S> 1-1 - List/, 'one folder twice on a page: refused');
  assert.match(refused([frame('S', 'P', '<S> 2-1 - Company'), frame('S', 'P', '<S> 2-1 - Company - Error')])[0], /same number/, 'one number twice on a page: refused');
  assert.ok(!fs.existsSync(path.join(P.screens, 'company')), 'a refused snapshot writes nothing');
  assert.match(store.writeScreens({ _meta: { fileId: 'B' }, screens: [{ page: 'P', frame: '<P> 1-1 - List', id: 'y', devStatus: { type: 'READY_FOR_DEV' }, tree: { name: 'L', type: 'FRAME', w: 1 } }] }, P).refused, /too old \(before 0\.57\.0\)/, 'a plugin that sends no section: refused');
  const again = post('A', [frame('PROJECTS', '-- Main screens', '<Projects> 2-1 - Projects', true, 'PROJECTS:-- Main screens:<Projects> 2-1 - List'), frame('TEAMS', '-- Main screens', '<Teams> 2-1 - List', false)]);
  assert.ok(fs.existsSync(path.join(P.screens, 'projects--main-screens--projects')), 'a renamed frame takes its new folder');
  assert.ok(!fs.existsSync(path.join(P.screens, 'projects--main-screens--list')), 'and its old folder goes: one node, one screen');
  assert.ok(again.lines.some((l) => l.label === 'changed' && l.detail.some((d) => d === 'renamed: projects--main-screens--list → projects--main-screens--projects')), 'the rename is named as one');
  assert.ok(fs.existsSync(path.join(P.screens, 'teams--main-screens--list')), 'a frame back in draft stays on disk');
  assert.ok(again.lines.some((l) => l.label === 'no longer ready' && /teams--main-screens--list/.test(l.text)), 'and is named');
  assert.equal(store.writeScreens({ _meta: { fileId: 'A' }, screens: [frame('X', 'X', 'Draft', false)] }, P).refused.includes('none of the 1 frames'), true, 'nothing marked ready: refused, nothing emptied');
  // A designer's annotation is listed when new or changed, and counted after.
  const noted = (text) => { const f = frame('NOTES', '-- Main screens', '<Notes> 1-1 - Menu'); f.tree.children = [{ name: 'Account', type: 'FRAME', notes: [{ text, category: 'Development' }] }]; return f; };
  const first = post('C', [noted('Read-only with one account.')]).lines.find((l) => l.label === 'notes');
  assert.deepEqual(first.detail, ['notes--main-screens--menu · Account: [Development] Read-only with one account.'], 'a new note is listed whole, with its layer and category');
  assert.match(post('C', [noted('Read-only with one account.')]).lines.find((l) => l.label === 'notes').text, /1 annotated layer\(s\) on 1 screen\(s\), none new/, 'an unchanged note is counted, not listed');
  assert.equal(post('C', [noted('Switches accounts.')]).lines.find((l) => l.label === 'notes').detail.length, 1, 'a changed note is listed again');
  const inherited = frame('NOTES', '-- Main screens', '<Notes> 1-1 - Menu'); inherited.tree.children = [{ name: 'Header', type: 'FRAME', notes: [{ text: 'Only global actions.', category: 'Development', from: 'Components/Screen' }] }];
  assert.ok(post('C', [inherited]).lines.find((l) => l.label === 'notes').detail.some((d) => d.endsWith('Header: [Development] Only global actions. — from Components/Screen')), "a note read from the component says which one");
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: frames stored under the document id are the same file once the key arrives with it (plugin 0.67.0)', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fold-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
  const frame = (name) => ({ section: 'S', page: 'P', frame: name, id: '9:9', devStatus: { type: 'READY_FOR_DEV' }, tree: { name, type: 'FRAME', w: 1 } });
  store.writeScreens({ _meta: { fileId: 'fid' }, screens: [frame('<S> 1-1 - List')] }, P);
  const copy = store.writeScreens({ _meta: { fileId: 'fid', fileKey: 'COPY' }, screens: [frame('<S> 1-1 - Copy')] }, P);
  assert.ok(fs.existsSync(path.join(P.screens, 's--p--list')) && !copy.lines.some((l) => l.label === 'changed' && l.detail.some((d) => /renamed/.test(d))), "a duplicate carrying the id takes none of the original's frames");
  const r = store.writeScreens({ _meta: { fileId: 'fid', fileKey: 'KEY' }, screens: [frame('<S> 1-1 - Projects')] }, P, { ids: ['KEY', 'fid'] });
  const index = JSON.parse(fs.readFileSync(P.index, 'utf8'));
  assert.deepEqual(Object.keys(index.assets.screens).sort(), ['COPY', 'KEY'], "the routed file's records under its key, the copy's apart");
  assert.ok(!index.screens.fid);
  assert.ok(r.lines.some((l) => l.label === 'changed' && l.detail.some((d) => /renamed: s--p--list → s--p--projects/.test(d))), 'a frame renamed across the change is still one frame');
  assert.ok(!fs.existsSync(path.join(P.screens, 's--p--list')), 'and its old folder goes');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: the index holds the release that walked each one, a screen no longer ready its own', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'walks-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
  const frame = (name, id) => ({ section: 'S', page: 'P', frame: name, id, devStatus: { type: 'READY_FOR_DEV' }, tree: { name, type: 'FRAME', w: 1 } });
  const post = (plugin, ...screens) => store.writeScreens({ _meta: { fileId: 'W', plugin }, screens }, P), read = () => store.screenWalks(JSON.parse(fs.readFileSync(P.index, 'utf8')));
  post('0.81.0', frame('<S> 1-1 - List', '1:1'), frame('<S> 1-2 - Card', '1:2'));
  const was = fs.readFileSync(path.join(P.screens, 's--p--list', 'figma.json'), 'utf8');
  post('0.154.0', frame('<S> 1-1 - List', '1:1'));
  assert.deepEqual(read(), { 's--p--card': '0.81.0', 's--p--list': '0.154.0' });
  assert.equal(fs.readFileSync(path.join(P.screens, 's--p--list', 'figma.json'), 'utf8'), was, 'a new release alone is no edit of the screen');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: what 0.135.0 began recording beside the names is no edit on a frame walked before it; between two 0.135.0 frames it is one', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'look-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
  const fx = (extra) => [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000033', ...extra }];
  const card = (extra, shadow) => ({ name: 'Card', type: 'INSTANCE', w: 10, h: 10, instanceOf: 'Card', props: { Icon: 'Star' }, effect: 'literal', effects: ['DROP_SHADOW'], effectLayers: fx(shadow), ...extra });
  const newer = { id: 'I1:2;3:4', modeIds: { 'c:1': 'm:1' }, swaps: { Icon: { id: '9:2', key: 'k' } }, exports: [{ format: 'SVG' }], scaleFactor: 1.5 };
  const tree = (root, kid) => ({ name: 'List', type: 'FRAME', w: 100, ...root, children: [kid] });
  const post = (t) => store.writeScreens({ _meta: { fileId: 'L' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: t }] }, P);
  const edited = (r) => r.lines.some((l) => l.label === 'changed' && / [1-9]\d* edited/.test(l.text));
  post(tree({}, card({}, {})));
  const first = post(tree({ id: '1:1', variables: { Ink: { id: 'v:1', key: 'k1', collectionId: 'c:1' } } }, card(newer, { blendMode: 'NORMAL', showShadowBehindNode: false })));
  assert.ok(!edited(first), `a 0.133.0 frame re-taken by 0.135.0 is no edit: ${JSON.stringify(first.lines.filter((l) => l.label === 'changed'))}`);
  const again = post(tree({ id: '1:1' }, card({ ...newer, scaleFactor: 2 }, { blendMode: 'MULTIPLY', showShadowBehindNode: false })));
  assert.ok(edited(again), 'between two 0.135.0 frames a scale factor and a blend mode moved are an edit');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: a frame\'s picture records the figma.json it shows; one older than its figma.json is said stale, never shown as the design (report 689ed294)', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const { encodePng, png } = await import('../parity/shots.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'picture-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
  const picture = (w) => ({ scale: w / 100, data: encodePng(w, w, Buffer.alloc(w * w * 3, 0x80)).toString('base64') });
  const post = (h, image) => store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: { name: 'List', type: 'FRAME', w: 100, h }, ...(image && { image }) }] }, P);
  const folder = path.join(P.screens, 's--p--list');
  const pictures = () => fs.readdirSync(folder).filter((f) => f.startsWith('reference@')).sort();
  post(100, picture(4));
  assert.equal(store.readScreen(P.screens, 's--p--list').reference.stale, false, 'taken with its frame: current');
  assert.equal(png(fs.readFileSync(path.join(folder, pictures()[0]))).width, 4, 'the recorded picture still decodes');
  // a retake that brings no picture (an export the run did not make; a figma.json from another checkout is the same at read)
  const r = post(120, null);
  const warned = r.lines.find((l) => l.label === 'warning' && /picture/.test(l.text));
  assert.ok(warned && warned.detail.includes('s--p--list'), `the retake names the frame whose picture is now older than it: ${JSON.stringify(r.lines)}`);
  assert.equal(store.readScreen(P.screens, 's--p--list').reference.stale, true, 'a picture older than its figma.json is stale');
  // a retake at another scale: the new picture, current, and the old one gone, never read in its place
  post(120, picture(2));
  const small = `reference@${0.02}x.png`;
  assert.deepEqual(pictures(), [small], 'one picture a frame, the one taken with it');
  assert.equal(store.readScreen(P.screens, 's--p--list').reference.stale, false);
  // a picture from before pictures recorded their figma.json: not known, never called current
  fs.writeFileSync(path.join(folder, small), encodePng(2, 2, Buffer.alloc(12)));
  assert.equal(store.readScreen(P.screens, 's--p--list').reference.stale, null, 'no record: not known');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('screens: a bound name the library no longer has is warned of; a raw colour with an alpha is not a name', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stale-'));
  const P = { screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null, tokens: path.join(dir, 'tokens.json') };
  fs.writeFileSync(P.tokens, JSON.stringify({ collections: { Semantic: { values: { Light: { 'Surface/Default': '#fff' } } } } }));
  const tree = { name: 'Crop', type: 'FRAME', w: 100, strokes: ['Surface/Default'], children: [{ name: 'Corner', type: 'RECTANGLE', strokes: ['rgb(255 255 255 / 0.8)'] }, { name: 'Edge', type: 'RECTANGLE', fills: ['Surface/Gone'] }] };
  const r = store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - Crop', id: 'c', devStatus: { type: 'READY_FOR_DEV' }, tree }] }, P);
  const warned = r.lines.find((l) => l.label === 'warning' && /no longer has/.test(l.text));
  assert.deepEqual(warned.detail, ['Surface/Gone — s--p--crop'], 'only the missing name; the corner\'s rgb( / 0.8) is a value, not a binding');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('components: two of a file\'s components under one name are both kept, the second under a suffix of its key that stays put on every retake', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'twice-')));
  const v = (n) => ({ name: n, type: 'COMPONENT', w: 10, h: 10 });
  const flush = { name: 'Tracker', id: '1:1', key: '7399cc05c8', page: 'A', props: { Flush: ['True'] }, variants: [v('Flush=True')] };
  const icon = { name: 'Tracker', id: '2:2', key: 'CB77c0020f', page: 'A', props: { Icon: ['Right'] }, variants: [v('Icon=Right')] };
  const read = (f) => JSON.parse(fs.readFileSync(path.join(P.components, f, 'figma.json'), 'utf8'));
  const r = store.writeLibrary(lib('T', { components: [flush, icon] }), P);
  assert.equal(r.lines.find((l) => l.label === 'warning' && /share/.test(l.text)), undefined, 'no warning: nothing is dropped');
  const said = r.lines.find((l) => l.label === 'components' && /share a name/.test(l.text));
  assert.ok(said && said.detail.length === 1 && /2:2/.test(said.detail[0]) && /tracker-cb77c0/.test(said.detail[0]), `the suffixed one is said, with its id and folder: ${JSON.stringify(r.lines)}`);
  assert.equal(read('tracker').id, '1:1', 'the first walked keeps the folder its name makes');
  assert.equal(read('tracker-cb77c0').id, '2:2', 'the second is kept, under six characters of its own key');
  assert.ok(fs.existsSync(path.join(P.components, 'tracker-cb77c0', 'contract.json')), 'and gets its own contract');
  // a retake that walks them the other way round: each stays where it was, so no folder moves
  store.writeLibrary(lib('T', { components: [icon, flush] }), P);
  assert.equal(read('tracker').id, '1:1', 'the folder the store already filed a set under is kept, whatever the walk meets first');
  assert.equal(read('tracker-cb77c0').id, '2:2', 'the same set, the same suffix');
  assert.deepEqual(fs.readdirSync(P.components).sort(), ['tracker', 'tracker-cb77c0']);
  // the namesake leaves the library: the suffixed set keeps its folder, sticky by key, never renamed to the bare one
  const alone = store.writeLibrary(lib('T', { components: [icon] }), P);
  assert.deepEqual(fs.readdirSync(P.components).sort(), ['tracker-cb77c0'], 'the set that stayed keeps its folder; the one that left is pruned');
  // (review 2026-12-15: not said as sharing a name, as no other holds the bare folder)
  assert.ok(!alone.lines.some((l) => /share a name/.test(l.text)), JSON.stringify(alone.lines));
  assert.equal(read('tracker-cb77c0').id, '2:2');
  // it comes back: it takes the bare folder no one holds, and the one that stayed still keeps its own
  store.writeLibrary(lib('T', { components: [icon, flush] }), P);
  assert.equal(read('tracker').id, '1:1', 'a returning set takes the bare folder no stored set holds');
  assert.equal(read('tracker-cb77c0').id, '2:2', 'and the sticky one stays put');
  // a rename still moves a folder: the key is kept, the name's folder is not
  store.writeLibrary(lib('T', { components: [flush, { ...icon, name: 'Tracker icon' }] }), P);
  assert.equal(read('tracker-icon').id, '2:2', 'a renamed set moves to its new name\'s folder');
  assert.ok(!fs.existsSync(path.join(P.components, 'tracker-cb77c0')), 'and leaves the suffixed one');
  assert.equal(store.clashSuffixOf('tracker-cb77c0', 'Tracker'), 'cb77c0');
  assert.equal(store.clashSuffixOf('tracker', 'Tracker'), null);
});

test('components: keyless twins suffixed by id stay put when the bare one leaves', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'twice-')));
  const v = (n) => ({ name: n, type: 'COMPONENT', w: 10, h: 10 });
  const a = { name: 'B', id: '1:1', page: 'A', props: {}, variants: [v('B')] }, b = { name: 'B', id: '2:2', page: 'A', props: {}, variants: [v('B')] };
  store.writeLibrary(lib('T', { components: [a, b] }), P);
  assert.deepEqual(fs.readdirSync(P.components).sort(), ['b', 'b-2-2']);
  store.writeLibrary(lib('T', { components: [b] }), P);
  assert.deepEqual(fs.readdirSync(P.components).sort(), ['b-2-2'], 'an id-suffixed folder is sticky too');
});

test('components: a key suffix never lands on another name\'s folder', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const v = (n) => ({ name: n, type: 'COMPONENT', w: 10, h: 10 });
  // a set of key ab12cd… named Tag beside one named `Tag ab12cd`: three folders, none written over
  const Q = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'twice-')));
  const t1 = { name: 'Tag', id: '1:1', key: 'ff0000', page: 'A', props: {}, variants: [v('Tag')] }, t2 = { name: 'Tag', id: '2:2', key: 'ab12cd99', page: 'A', props: {}, variants: [v('Tag')] }, t3 = { name: 'Tag ab12cd', id: '3:3', key: 'cc', page: 'A', props: {}, variants: [v('Tag ab12cd')] };
  store.writeLibrary(lib('T', { components: [t1, t2, t3] }), Q);
  const ids = fs.readdirSync(Q.components).sort().map((f) => [f, JSON.parse(fs.readFileSync(path.join(Q.components, f, 'figma.json'), 'utf8')).id]);
  assert.equal(ids.length, 3, JSON.stringify(ids));
  assert.deepEqual(ids.map(([, id]) => id).sort(), ['1:1', '2:2', '3:3']);
});

test('previews: two sets of one name each get their own preview by key, so one failed export never files the other\'s under it', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'twice-previews-')));
  const v = (n) => ({ name: n, type: 'COMPONENT', w: 10, h: 10 });
  const flush = { name: 'Tracker', id: '1:1', key: '7399cc05c8', page: 'A', props: { Flush: ['True'] }, variants: [v('Flush=True')] };
  const icon = { name: 'Tracker', id: '2:2', key: 'CB77c0020f', page: 'A', props: { Icon: ['Right'] }, variants: [v('Icon=Right')] };
  const png = (t) => Buffer.from(t).toString('base64');
  // the first set's export failed: only the second's preview is sent, carrying its key
  store.writeLibrary({ ...lib('T', { components: [flush, icon] }), previews: [{ name: 'Tracker', key: 'CB77c0020f', id: '2:2', w: 1, h: 1, png: png('icon') }] }, P);
  assert.deepEqual(fs.readdirSync(P.previews), ['tracker-cb77c0.png'], 'the preview lands under the set its key names, never its namesake');
  // one carrying only its node id is matched by that
  store.writeLibrary({ ...lib('T', { components: [flush, icon] }), previews: [{ name: 'Tracker', id: '2:2', w: 1, h: 1, png: png('icon') }, { name: 'Tracker', id: '1:1', w: 1, h: 1, png: png('flush') }] }, P);
  assert.equal(fs.readFileSync(path.join(P.previews, 'tracker.png'), 'utf8'), 'flush', 'by node id where it carries no key');
  assert.equal(fs.readFileSync(path.join(P.previews, 'tracker-cb77c0.png'), 'utf8'), 'icon');
  const { library } = createRequire(import.meta.url)('./payload.cjs');
  assert.ok(library({ ...lib('T', { components: [flush] }), previews: [{ name: 'Tracker', key: 7, w: 1, h: 1, png: 'x' }] }).some((e) => /previews\[0\]/.test(e)), 'a key that is not a string is refused');
});

test('components: a component placing one of two of one name is held to the set its key names, never the namesake the name finds', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const P = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'twice-placed-')));
  const set = (id, key, prop, value, w) => ({ name: '_Row item', id, key, page: 'A', props: { [prop]: [value] }, variants: [{ name: `${prop}=${value}`, type: 'COMPONENT', w, h: 10, sizing: 'FIXED/FIXED', fills: ['C/x'] }] });
  const flush = set('1:1', 'k-flush', 'Flush', 'True', 40), icon = set('2:2', 'k-icon', 'Icon', 'Right', 80);
  const list = { name: 'List', id: '3:3', key: 'k-list', page: 'A', props: { Size: ['md'] }, variants: [{ name: 'Size=md', type: 'COMPONENT', w: 80, h: 10, children: [{ name: '_Row item', type: 'INSTANCE', instanceOf: '_Row item / Icon=Right', instanceOfKey: 'k-icon', instanceOfId: '2:2', props: { Icon: 'Right' }, w: 80, h: 10, sizing: 'FIXED/FIXED', fills: ['C/x'] }] }] };
  store.writeLibrary(lib('T', { components: [flush, icon, list] }), P);
  const c = JSON.parse(fs.readFileSync(path.join(P.components, 'list', 'contract.json'), 'utf8'));
  const placed = Object.values(c.anatomy).find((e) => e.kind === 'instance');
  assert.equal(placed.key, 'k-icon', 'the contract records the key it places');
  const { placedOf, contractLibrary } = await import('../component-contract/layers.mjs');
  const pairs = fs.readdirSync(P.components).sort().map((f) => [f, JSON.parse(fs.readFileSync(path.join(P.components, f, 'contract.json'), 'utf8'))]);
  const library = contractLibrary(pairs);
  assert.equal(Object.values(library).length, 3, 'both of one name held in the library, neither lost');
  assert.equal(placedOf(library, placed).folder, 'row-item-kicon', 'the placer resolves to the set its key names');
  assert.equal(placedOf(library, { component: '_Row item', key: 'k-flush' }).folder, 'row-item', 'and its namesake by its own');
  // the markup imports that set from its own folder, under a name its namesake does not export
  const { toReact } = await import('../component-contract/to-markup.mjs');
  const naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const code = toReact(library.List, 'list', { naming, library });
  const own = (f) => toReact(Object.values(library).find((x) => x.folder === f), f, { naming, library });
  assert.match(code, /import \{ RowItemKicon \} from '\.\.\/row-item-kicon\/row-item-kicon';/, `the placer imports the set its key names: ${code.split('\n').filter((l) => l.startsWith('import')).join(' | ')}`);
  assert.doesNotMatch(code, /from '\.\.\/row-item\/row-item'/, 'never its namesake');
  assert.match(own('row-item-kicon'), /export function RowItemKicon\b/, 'which exports that name');
  assert.match(own('row-item'), /export function RowItem\b/, 'while the set its name files keeps the name it always had');
  // a re-derive from the store holds the instance to the same set
  const { checkSpecs } = createRequire(import.meta.url)('./check-specs.cjs');
  assert.deepEqual(checkSpecs(P.components).bad, [], 'every stored contract is what the store re-derives');
});

test('a store no project registers is re-derived as the store wrote it: its instances held to what it holds, a twin of one folder kept apart', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const store = req('./store.cjs'), { checkSpecs } = req('./check-specs.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loose-'));
  const P = store.paths(dir);
  const chip = (id, label) => ({ name: 'Chip', id, page: 'A', props: { Size: ['sm', 'md'] }, variants: [{ name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10, children: [{ name: label, type: 'TEXT', text: 'x', w: 5, h: 5 }] }, { name: 'Size=md', type: 'COMPONENT', w: 20, h: 10, children: [{ name: label, type: 'TEXT', text: 'x', w: 5, h: 5 }] }] });
  const row = { name: 'Row', id: '3:3', page: 'A', props: { Size: ['sm', 'md'] }, variants: ['sm', 'md'].map((sz) => ({ name: `Size=${sz}`, type: 'COMPONENT', w: 40, h: 10, children: [{ name: 'Chip', type: 'INSTANCE', instanceOf: `.Chip / Size=${sz}`, w: 10, h: 10, children: [{ name: 'Other', type: 'TEXT', text: 'x', w: 5, h: 5 }] }] })) };
  const twin = { ...chip('2:2', 'Other'), name: '.Chip' };
  store.writeLibrary(lib('L', { components: [chip('1:1', 'Label'), twin, row] }), P);
  const r = checkSpecs(P.components);
  assert.deepEqual(r.bad, [], 'every stored contract is what the store re-derives');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a delivery derives under the token build stored beside it, as a re-derive does: another collection\'s binding the build writes per collection is kept', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const store = req('./store.cjs'), { checkSpecs } = req('./check-specs.cjs'), { dtcgOf } = req('./projects.cjs');
  const { writeDtcg } = await import('../tokens/from-snapshot.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'held-'));
  const P = store.paths(dir);
  // (two collections hold one name at other values: the build writes it per collection)
  const collections = { Color: { modes: ['Light'], values: { Light: { 'surface/overlay': '#ffffff' } }, alias: {} }, 'New color': { modes: ['Light'], values: { Light: { 'surface/overlay': '#000000' } }, alias: {} } };
  writeDtcg({ collections }, dtcgOf(P));
  const dialog = { name: 'Dialog', id: '1:1', page: 'A', props: {}, variants: [{ name: 'Dialog', type: 'COMPONENT', w: 10, h: 10, fills: ['surface/overlay'], collections: { 'surface/overlay': 'Color' } }] };
  const host = { name: 'Host', id: '2:2', page: 'A', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', w: 20, h: 20, layout: 'VERTICAL', children: [{ name: 'Dialog', type: 'INSTANCE', instanceOf: 'Dialog', w: 10, h: 10, fills: ['surface/overlay'], collections: { 'surface/overlay': 'New color' } }] }] };
  store.writeLibrary(lib('L', { tokens: { collections }, components: [dialog, host] }), P);
  const stored = JSON.parse(fs.readFileSync(path.join(P.components, 'host', 'contract.json'), 'utf8'));
  assert.equal((stored.anatomy.dialog || {}).background, 'surface/overlay', 'the placed dialog\'s fill from the other collection is its own override');
  assert.deepEqual(checkSpecs(P.components).bad, [], 'and a re-derive from the store, and its self-check, make the same contract');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the file whose copy the store shows is the one that wrote last, and a tie names no one', () => {
  const sources = (seqs) => Object.fromEntries(Object.entries(seqs).map(([f, seq]) => [f, { owns: { collections: ['A'], textStyles: [] }, ...(seq && { seq }) }]));
  assert.equal(owns.writerOf(sources({ f: 1, g: 2, h: 0 }), 'collections', 'A'), 'g');
  assert.equal(owns.writerOf(sources({ f: 0 }), 'collections', 'A'), 'f', 'one owner alone, written before the count');
  assert.equal(owns.writerOf(sources({ f: 0, g: 0 }), 'collections', 'A'), null, 'two written before the count: neither is said to be shown');
  assert.equal(owns.writerOf(sources({ f: 1 }), 'textStyles', 'A'), null, 'a kind it owns none of');
});

test('tokens: a same-named collection or style from another source is warned of, never one from this file under another identity', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const fresh = () => store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'clash-')));
  const own = (id, coll, extra = {}) => { const l = lib(id, { tokens: extra }); l.tokens.collections = { [coll]: { modes: ['Mode 1'], values: { 'Mode 1': { x: 1 } }, alias: {} } }; return l; };
  const clashes = (r) => r.lines.filter((l) => l.label === 'warning' && /share a name/.test(l.text));
  let P = fresh();
  store.writeLibrary(own('A', 'Core'), P);
  assert.equal(clashes(store.writeLibrary(own('A', 'Core'), P)).length, 0, 'a re-snapshot of the same file is no clash with itself');
  P = fresh();
  store.writeLibrary(own('DOC', 'Core'), P);
  const keyed = own('DOC', 'Core'); keyed.tokens._meta.fileKey = 'KEY';
  assert.equal(clashes(store.writeLibrary(keyed, P)).length, 0, 'nor is the same file arriving under its other id (an unpacked download, no routing ids)');
  P = fresh();
  store.writeLibrary(own('OLD', 'Core'), P, { ids: ['OLD'], files: [['OLD']] });
  assert.equal(clashes(store.writeLibrary(own('NEW', 'Core'), P, { ids: ['NEW'], files: [['NEW']] })).length, 0, 'nor a moved file, whose old key nothing routes any more');
  P = fresh();
  const ts = (name) => ({ name, family: 'Inter', size: 16, lineHeight: 1.5 });
  const styles = { textStyles: [ts('Body')], paintStyles: [{ name: 'Brand', paints: [] }], effects: [{ name: 'Raised', layers: [] }] };
  store.writeLibrary(own('X', 'Shared', styles), P);
  const said = clashes(store.writeLibrary(own('Y', 'Shared', styles), P));
  for (const [noun, name] of [['collection', 'Shared'], ['text style', 'Body'], ['paint style', 'Brand'], ['effect style', 'Raised']])
    assert.ok(said.some((l) => new RegExp(noun).test(l.text) && l.detail.some((d) => d.startsWith(name + ' — also owned by '))), `a ${noun} another source owns under the same name is warned of`);
  // Y wrote Shared last, so the shown copy is Y's and X's is kept under `shared`.
  let t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.ok(t.shared && t.shared.collections.Shared && t.shared.collections.Shared.X, "the other source's copy of a shared name is kept under shared, by source");
  assert.deepEqual(Object.keys(t.shared.collections.Shared), ['X'], "and the last writer's own copy is not kept twice");
  for (const [k, name] of [['textStyles', 'Body'], ['paintStyles', 'Brand'], ['effects', 'Raised']])
    assert.ok(t.shared[k] && t.shared[k][name] && t.shared[k][name].X, `a ${k} entry two sources name alike keeps the other's copy too`);
  // Y drops it: X's copy takes its place, never Y's deleted values served as X's.
  store.writeLibrary(own('Y', 'Mine'), P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.ok('Shared' in t.collections && 'Mine' in t.collections && !t.shared, "a name the last writer drops shows the other source's kept copy, and shared empties");
  assert.deepEqual([t.textStyles, t.paintStyles, t.effects].map((l) => l.map((x) => x.name)), [['Body'], ['Brand'], ['Raised']], "and a style the last writer drops shows the other's kept copy, not nothing");
  const back = own('X', 'Shared'); back.tokens.collections.Shared.values['Mode 1'] = { x: 2 };
  store.writeLibrary(back, P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.equal(t.collections.Shared.values['Mode 1'].x, 2, "and the other source's next snapshot restores it with its own values");
  // A copy another source wrote after this file is that source's: this file dropping the name leaves it.
  P = fresh();
  const at = (l, d) => ((l.tokens._meta.snapshot = d), l);
  // all on one day, as a multi-file library is snapshotted: write order, not the day, decides
  store.writeLibrary(at(own('X', 'Shared'), '2026-09-18'), P);
  const y = at(own('Y', 'Shared'), '2026-09-18'); y.tokens.collections.Shared.values['Mode 1'] = { x: 7 };
  store.writeLibrary(y, P);
  store.writeLibrary(at(own('X', 'Mine'), '2026-09-18'), P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.equal(t.collections.Shared && t.collections.Shared.values['Mode 1'].x, 7, "a file that did not write a shared name last dropping it leaves the other's copy");
  // Each copy is its own source's values, and a rewrite of the same content moves nothing.
  P = fresh();
  const v = (l, x) => ((l.tokens.collections.Shared.values['Mode 1'] = { x }), l);
  store.writeLibrary(v(own('X', 'Shared'), 3), P);
  store.writeLibrary(v(own('Y', 'Shared'), 4), P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.equal(t.collections.Shared.values['Mode 1'].x, 4, "the shown copy is the last writer's values");
  assert.equal(t.shared.collections.Shared.X.values['Mode 1'].x, 3, "and the kept copy is the other source's own values");
  const raw = fs.readFileSync(P.tokens, 'utf8');
  store.writeLibrary(v(own('Y', 'Shared'), 4), P);
  assert.equal(fs.readFileSync(P.tokens, 'utf8'), raw, 'the same content written again leaves the file byte for byte');
  store.writeLibrary(v(own('X', 'Shared'), 3), P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.equal(t.collections.Shared.values['Mode 1'].x, 3, 'the other source writing again shows its copy');
  assert.equal(t.shared.collections.Shared.Y.values['Mode 1'].x, 4, "and keeps the one it replaced as that source's");
  // A writer that moved (no routed file claims it) gives way to the live source's copy.
  P = fresh();
  store.writeLibrary(v(own('X', 'Shared'), 3), P, { ids: ['X'], files: [['X'], ['OLD']] });
  store.writeLibrary(v(own('OLD', 'Shared'), 9), P, { ids: ['OLD'], files: [['X'], ['OLD']] });
  store.writeLibrary(own('NEW', 'Other'), P, { ids: ['NEW'], files: [['X'], ['NEW']] });
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.equal(t.collections.Shared.values['Mode 1'].x, 3, "a moved file's copy of a shared name is replaced by the live source's kept one");
  assert.ok(!t.shared, 'and nothing of the moved file is kept');
  // A moved writer with no live copy kept (a store from before `shared`): its copy goes,
  // never shown, nor later kept, as the live owner's (2026-11-01 review).
  const coll = (x) => ({ Colors: { modes: ['Mode 1'], values: { 'Mode 1': { x } }, alias: {} } });
  const inc = (file, collections) => ({ _meta: { file, fileId: file, snapshot: '2026-11-01' }, collections, textStyles: [], paintStyles: [], effects: [] });
  const legacy = { _meta: { sources: { A: { file: 'FA', owns: { collections: ['Colors'] } }, X: { file: 'FX', seq: 5, owns: { collections: ['Colors'] } } } }, collections: coll('X'), textStyles: [], paintStyles: [], effects: [] };
  let m = store.mergeTokens(legacy, inc('C', { Other: coll('C').Colors }), { ref: 'C', orphan: (k) => k === 'X' });
  assert.ok(!('Colors' in m.collections), "a moved writer's copy with none kept for the live owner goes");
  m = store.mergeTokens(m, inc('D', coll('D')), { ref: 'D' });
  assert.ok(!m.shared, "so a later write never keeps the moved file's values as the live owner's");
});

// Tokens that alias another collection's, as the plugin writes them: `alias` the name led to, `aliasTo` its collection by
// id, and beside them the value of the one mode it was read at (Theme's default, Light).
const aliasing = async () => {
  const { createRequire } = await import('node:module');
  const { valueOf, readToken } = createRequire(import.meta.url)('./tokens.cjs');
  const leads = (id, name, to, [collection, modes, further]) => ({ id: `C:${id}`, modes: ['Value'], defaultMode: 'Value', values: { Value: { [name]: '#111' } }, alias: { Value: { [name]: to } },
    aliasTo: { Value: { [name]: { id: 'v', collection, collectionId: `C:${collection}`, modeId: '1:0', modes, ...(further && { further }) } } } });
  const Theme = { id: 'C:Theme', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { ink: '#111' }, Dark: { ink: '#eee' } }, alias: {}, aliasTo: {} };
  const store = (more) => ({ collections: { Theme, Part: leads('Part', 'label', 'ink', ['Theme', 2]), Screen: leads('Screen', 'title', 'label', ['Part', 1]), ...more } });
  return { valueOf, readToken, leads, store, each: (name) => ['light', 'dark', undefined, { Theme: 'Dark', default: 'Light' }].map((mode) => valueOf(store(), name, mode)) };
};

test('tokens: a pointer into a collection of two modes is read there, in the mode asked for', async () => {
  const { valueOf, readToken, store, each } = await aliasing();
  assert.deepEqual(each('label'), ['#111', '#eee', '#111', '#eee'], "light, dark, no mode asked, and a layer's own mode of the collection led to");
  assert.match(readToken(store(), 'label', 'sepia').unread, /ink.*no collection has a mode named sepia/, 'a mode no collection has is unread there too');
  assert.equal(valueOf(store({ Other: { id: 'C:Other', modes: ['Value'], values: { Value: { ink: '#f0f' } } } }), 'label', 'dark'), '#eee', 'a name another collection holds too is read in the one led to');
});

test('tokens: a mode is found by its exact name, else its slug as the token build pairs two collections\' modes, and of two alike neither is guessed', async () => {
  const { readToken, valueAt, modeOf } = (await import('node:module')).createRequire(import.meta.url)('./tokens.cjs');
  const t = pointing({ Part: ['Day', { Day: { label: '>Theme.ink' }, HighContrast: { label: '>Theme.ink' } }], Theme: ['day', { day: { ink: '#111' }, 'High contrast': { ink: '#eee' } }] });
  assert.deepEqual(['Day', 'HighContrast'].map((m) => valueAt(t, 'Part', m, 'label').value), ['#111', '#eee']);
  const alike = { collections: { T: { modes: ['Day', 'high contrast', 'High-contrast'], defaultMode: 'Day', values: { Day: { a: 1 }, 'high contrast': { a: 2 }, 'High-contrast': { a: 3 } } } } };
  assert.deepEqual([readToken(alike, 'a', 'High-contrast').value, readToken(alike, 'a', 'DAY').value, modeOf(alike.collections.T, 'HighContrast')], [3, 1, undefined]);
  assert.match(readToken(alike, 'a', 'HighContrast').unread, /a, for which T has two modes HighContrast may be, high contrast and High-contrast/);
  // (a collection moved by its axis mate's mode: two of its own that fit it were passed over for its default, unsaid)
  const mates = { collections: { A: { modes: ['Day', 'Night', 'night '], defaultMode: 'Day', values: { Day: { a: 1 }, Night: { a: 2 }, 'night ': { a: 3 } }, alias: { Night: { a: 'b' } }, aliasTo: { Night: { a: { id: 'v', collection: 'B', collectionId: 'C:B', modes: 3 } } } }, B: { id: 'C:B', modes: ['Day', 'NIGHT', 'night-'], defaultMode: 'Day', values: { Day: { b: 4 }, NIGHT: { b: 5 }, 'night-': { b: 6 } } } } };
  assert.match(valueAt(mates, 'A', 'Night', 'a').unread || '', /B has two modes Night may be, NIGHT and night-/);
  assert.equal(readToken({ collections: { T: { modes: ['Dark', 'dark'], values: { Dark: { a: 1 }, dark: { a: 2 } } } } }, 'a', 'dark').value, 2, 'the exact name, never the first that fits');
});

test('tokens: an alias to an alias is followed to its end, and a circle of them ends unread', async () => {
  const { readToken, leads, each } = await aliasing();
  assert.deepEqual(each('title'), ['#111', '#eee', '#111', '#eee']);
  assert.match(readToken({ collections: { A: leads('A', 'a', 'b', ['B', 1]), B: leads('B', 'b', 'a', ['A', 1]) } }, 'a', 'dark').unread, /aliases itself/);
});

test('tokens: an alias into a collection of several modes the snapshot does not hold is unread, never its stored value', async () => {
  const { readToken, leads, store } = await aliasing();
  const read = (to, led) => readToken(store({ Part: leads('Part', 'label', to, led) }), 'label', 'dark');
  assert.deepEqual(read('ink', ['Brand', 2]), { unread: 'label, which aliases ink, whose collection (Brand) this snapshot holds no entry of', among: ['Part'] }, 'said, with the collections that hold it');
  assert.match(read('gone', ['Theme', 2]).unread, /Theme.*no such variable/, 'a held collection without the variable');
  assert.match(read('ink', ['Brand', undefined]).unread, /no entry/, 'one that states no mode count, as plugin 0.151.0 wrote it');
  assert.deepEqual(read('ink', ['Palette', 1, []]), { value: '#111' }, 'one of a single mode where the chain ends has one value, the one stored');
  assert.match(read('mid', ['Palette', 1, ['Theme']]).unread, /no entry/, 'one of a single mode whose own alias goes on to one of two');
  assert.match(read('mid', ['Palette', 1]).unread, /no entry of, nor says where it leads from there \(plugin 0\.155\.0 does/, 'and one a store from before says no further of: unread, with the way to know');
});

test('tokens: an alias into a collection not held, from one with modes of its own, has the value stored under the mode asked', async () => {
  const { readToken } = await aliasing();
  const both = (x) => ({ Light: { label: x }, Dark: { label: x } }), led = { id: 'v', collection: 'Brand', collectionId: 'C:Brand', modeId: '1:0', modes: 2, further: [] };
  const Part = { id: 'C:Part', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { label: '#fff' }, Dark: { label: '#000' } }, alias: both('ink'), aliasTo: both(led) };
  const read = (mode) => readToken({ collections: { Part } }, 'label', mode);
  assert.deepEqual([read('light'), read('dark'), read({ Part: 'Dark', Brand: 'dark' })], [{ value: '#fff' }, { value: '#000' }, { value: '#000' }]);
  assert.match(read({ Part: 'Dark', Brand: 'Light', default: 'Dark' }).unread, /no entry/, 'the layer takes the other mode of the one led to: its value is not here');
  led.further = ['Base'];
  assert.deepEqual([read('dark').value, read({ Base: 'Light', default: 'Dark' }).value], ['#000', undefined], 'nor where it takes the other mode of one further on');
  delete led.further;
  assert.deepEqual([read('dark').value, read({ Base: 'Light', default: 'Dark' }).value], ['#000', undefined], 'which a store from before 0.155.0 cannot name: every mode asked is that one, or it is unread');
  assert.equal(read({ Part: 'Dark', Brand: 'Dark' }).value, undefined, 'one the layer names no mode for takes its own default, which is not known to be that one');
});

/* Collections by name, each `[default mode, { mode: { name: value, or '>Collection.name', an alias } }]`, as plugin 0.155.0 stores them. */
const pointing = (cols) => ({ collections: Object.fromEntries(Object.entries(cols).map(([c, [defaultMode, held]]) => {
  const values = {}, alias = {}, aliasTo = {};
  for (const [m, vals] of Object.entries(held)) for (const [n, v] of Object.entries(vals)) {
    const led = /^>([^.]+)\.(.+)$/.exec(v);
    (values[m] ||= {})[n] = led ? 'stored' : v;
    if (led) { (alias[m] ||= {})[n] = led[2]; (aliasTo[m] ||= {})[n] = { id: 'v', collection: led[1], collectionId: `C:${led[1]}`, modeId: '1:0', modes: cols[led[1]] ? Object.keys(cols[led[1]][1]).length : 2, further: [] }; }
  }
  return [c, { id: `C:${c}`, modes: Object.keys(held), defaultMode, values, alias, aliasTo }];
})) });

test('the token files are whole when loaded again, as the router loads them for each snapshot', () => {
  for (const first of ['tools/tokens/names.mjs', 'tools/system-mcp/validate.mjs', 'skills/figma-components-audit/scripts/from-snapshot.mjs', 'skills/figma-screens-repair/scripts/offers.mjs']) {
  const again = `const at = process.argv[1] + 'tools/', need = (f) => require(at + f);
    need('component-contract/derive.cjs'); need('snapshot/tokens.cjs');
    for (const k of Object.keys(require.cache)) if (k.startsWith(at)) delete require.cache[k];
    import(process.argv[1] + ${JSON.stringify(first)}).then(() => {
    const V = (x) => ({ V: { a: x } }), to = { id: 'v', collection: 'B', collectionId: 'C:B', modes: 1, further: [] };
    console.log(need('tokens/from-snapshot.mjs').toDtcgSnapshot({ collections: { A: { modes: ['V'], values: V(1), alias: V('b'), aliasTo: V(to) } } }).collections.length); });`;
  const r = spawnSync(process.execPath, ['-e', again, fileURLToPath(new URL('../../', import.meta.url))], { encoding: 'utf8' });
  assert.deepEqual([r.status, r.stdout.trim(), /circular dependency/.test(r.stderr)], [0, '1', false], `${first}: ${r.stderr}`);
  }
});

test('tokens: a value at rest is read with every collection in its own default, where its mode asked by name moves the others', async () => {
  const { atRest, valueAt, valueUnder, reachOf, unreadNote } = (await import('node:module')).createRequire(import.meta.url)('./tokens.cjs');
  const t = pointing({ Part: ['Light', { Light: { label: '>Hues.ink' }, Dark: { label: '>Hues.ink' } }], Hues: ['Dark', { Dark: { ink: '#000' }, Light: { ink: '#fff' } }] });
  assert.deepEqual(atRest(t), { Part: 'Light', Hues: 'Dark' });
  assert.deepEqual([valueAt(t, 'Part', 'Light', 'label', atRest(t)).value, valueAt(t, 'Part', 'Light', 'label').value], ['#000', '#fff']);
  assert.deepEqual(atRest(undefined), {});
  // (what could not be read is counted as it was read: at rest here, the mode Light holds none)
  const half = pointing({ Part: ['Light', { Light: { label: '>Hues.ink' }, Dark: { label: '>Hues.ink' } }], Hues: ['Dark', { Dark: { ink: '#000' }, Light: {} }] }), counts = (c, m) => c === 'Part' && m === 'Light';
  assert.equal(unreadNote(half, { counts, modes: atRest(half) }), null);
  assert.match(unreadNote(half, { counts }), /ink/);
  // (and the mode a value is read in moves its collection's axis: one missing there is counted, whatever the rest is)
  const gap = pointing({ Part: ['Light', { Light: { label: '>Hues.ink' }, Dark: { label: '>Hues.ink' } }], Hues: ['Light', { Light: { ink: '#fff' }, Dark: {} }] });
  assert.match(unreadNote(gap, { modes: atRest(gap) }), /^1 of 3 token values could not be read/);
  // (two modes of a collection fit the one asked, and give two values: neither is taken for it)
  const torn = pointing({ Semantic: ['Light', { Light: {}, DARK: {} }], Part: ['V', { V: { label: '>Hues.ink' } }], Hues: ['Day', { Day: { ink: '#111' }, Dark: { ink: '#222' }, 'dark ': { ink: '#333' } }] });
  assert.match(valueUnder(torn, 'Part', 'label', ['Semantic', 'DARK']).unread, /label, for which Hues has two modes DARK may be, Dark and dark /);
  // (a name no collection holds, in a store too old to say whose it is)
  const old = (to) => ({ collections: { Part: { modes: ['V', 'W'], values: { V: { a: 1 }, W: { a: 1 } }, alias: { V: { a: to } } }, Mid: { modes: ['V', 'W'], values: { V: { b: 1 }, W: { b: 2 } } } } });
  assert.deepEqual([reachOf(old('nobody'), 'Part', 'a').gone, reachOf(old('b'), 'Part', 'a').gone], [true, undefined]);
});

test('tokens: a collection asked in a mode is read through the others of its axis in that mode, and through one of another axis in its default', async () => {
  const { valueAt, everyValue, reachOf, unreadNote } = (await import('node:module')).createRequire(import.meta.url)('./tokens.cjs');
  const two = (l, d) => ['Light', { Light: l, Dark: d }];
  const t = pointing({ Primitives: two({ grey: '#111' }, { grey: '#eee' }), Semantic: two({ ink: '>Primitives.grey' }, { ink: '>Primitives.grey' }) });
  assert.deepEqual([valueAt(t, 'Semantic', 'Light', 'ink'), valueAt(t, 'Semantic', 'Dark', 'ink')], [{ value: '#111' }, { value: '#eee' }]);
  assert.deepEqual(valueAt(t, 'Semantic', 'Dark', 'ink', { Primitives: 'Light' }), { value: '#111' }, 'the mode the caller hands governs');
  assert.deepEqual(everyValue(t, 'Semantic', 'ink', 'Dark'), { values: ['#eee'], unread: null }, 'no page shows Semantic in Dark over Primitives in Light');
  assert.deepEqual([reachOf(t, 'Semantic', 'ink'), reachOf(t, 'Semantic', 'ink', { Semantic: 'dark' }).through], [{ through: ['Semantic', 'Primitives'], unread: null }, ['Primitives']]);
  // (one mode set by its slugs, whatever case, spacing or order Figma's names have)
  const spelt = pointing({ P: ['light mode', { 'light mode': { grey: '#111' }, 'dark mode': { grey: '#eee' } }], S: ['Light-Mode', { 'Dark-Mode': { ink: '>P.grey' }, 'Light-Mode': { ink: '>P.grey' } }] });
  assert.deepEqual(valueAt(spelt, 'S', 'Dark-Mode', 'ink'), { value: '#eee' });
  // (through a collection of one mode between them, and a mode handed for one of another axis moving that whole axis)
  const far = pointing({ P: two({ grey: '#111' }, { grey: '#eee' }), Mid: ['Value', { Value: { mid: '>P.grey' } }], S: two({ ink: '>Mid.mid' }, { ink: '>Mid.mid' }), Size: ['Big', { Big: { edge: '>S.ink' }, Small: { edge: '>S.ink' } }] });
  assert.deepEqual([valueAt(far, 'S', 'Dark', 'ink'), valueAt(far, 'Size', 'Small', 'edge'), valueAt(far, 'Size', 'Small', 'edge', { S: 'Dark' })], [{ value: '#eee' }, { value: '#111' }, { value: '#eee' }]);
  assert.deepEqual(everyValue(far, 'Size', 'edge', 'Small').values, ['#111', '#eee'], 'an axis nobody set is read in each of its modes');
  // (a mode's name in a collection with others beside it: no axis of the two, and no one's to say which it is in, unless it gives the same or the caller says)
  const wider = (grey, ink) => pointing({ P: ['Light', { Light: { grey: '#fff' }, Dark: { grey }, HC: { grey: '#f00' } }], S: two({ ink: '>P.grey', plain: '#111' }, { ink, plain: '#111' }) });
  assert.deepEqual(valueAt(wider('#000', '>P.grey'), 'S', 'Dark', 'ink'), { unread: 'ink, whose value in Dark is another where P, which has other modes beside, is in its Dark too' });
  assert.deepEqual([valueAt(wider('#000', '>P.grey'), 'S', 'Dark', 'ink', { P: 'Dark' }), valueAt(wider('#000', '>P.grey'), 'S', 'Dark', 'ink', { P: 'Light' })], [{ value: '#000' }, { value: '#fff' }]);
  assert.deepEqual([valueAt(wider('#fff', '>P.grey'), 'S', 'Dark', 'ink'), valueAt(wider('#000', '#eee'), 'S', 'Dark', 'ink'), valueAt(wider('#000', '>P.grey'), 'S', 'Dark', 'plain')], [{ value: '#fff' }, { value: '#eee' }, { value: '#111' }]);
  assert.deepEqual(valueAt(pointing({ P: ['Dark', { Dark: { grey: '#000' }, Light: { grey: '#fff' } }], S: ['Light', { Light: { ink: '>P.grey' } }] }), 'S', 'Light', 'ink'), { value: '#000' }, 'the one mode of a collection is nobody\'s choice');
  // (two of its modes the name fits: either may be the one, so neither is passed over for its default)
  const twin = pointing({ P: ['Light', { Light: { grey: '#fff' }, 'Dark ': { grey: '#000' }, DARK: { grey: '#111' } }], S: two({ ink: '>P.grey' }, { ink: '>P.grey' }) });
  assert.match(valueAt(twin, 'S', 'Dark', 'ink').unread || '', /^ink, whose value in Dark is another where P, which has other modes beside, is in its /);
  // (two such collections, one leading to the other: neither alone says so)
  const three = (o) => ['Light', { Light: o.l, Dark: o.d, HC: o.h }];
  const pair = pointing({ Q: three({ l: { q: '#fff' }, d: { q: '#000' }, h: { q: '#fff' } }), P: three({ l: { p: '#fff' }, d: { p: '>Q.q' }, h: { p: '#fff' } }), S: two({ a: '>P.p' }, { a: '>P.p' }) });
  assert.match(valueAt(pair, 'S', 'Dark', 'a').unread || '', /^a, whose value in Dark is another where Q and P, which have other modes beside, are in theirs of that name too$/);
  assert.deepEqual(valueAt(pair, 'S', 'Dark', 'a', { P: 'Dark', Q: 'Dark' }), { value: '#000' });
  // (what a walk counts as unread is what it asks for)
  const gone = pointing({ S: two({ ink: '>Gone.grey', wide: '>Gone.wide', plain: '#111' }, { ink: '>Gone.grey', wide: '>Gone.wide', plain: '#111' }) });
  assert.match(unreadNote(gone), /^4 of 6 token values /);
  assert.match(unreadNote(gone, { counts: (c, mode, name) => mode === 'Light' && name !== 'wide', what: 'colour' }), /^1 of 2 colour values /);
});

test('tokens: every value of a pointed token, or why one is not known, by each reader that walks them', async () => {
  const { leads, store } = await aliasing();
  const { everyValue, reachOf, valueAt, unreadNote } = (await import('node:module')).createRequire(import.meta.url)('./tokens.cjs');
  assert.deepEqual(everyValue(store(), 'Screen', 'title'), { values: ['#111', '#eee'], unread: null });
  assert.deepEqual(reachOf(store(), 'Part', 'label'), { through: ['Theme'], unread: null }, 'a collection of one mode is none to set');
  assert.equal(unreadNote(store()), null, 'nothing to say where every value is read');
  const gap = store({ Theme: { id: 'C:Theme', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { ink: '#111' }, Dark: {} }, alias: {}, aliasTo: {} } });
  const why = "ink, which has no value in Theme's Dark";
  assert.deepEqual(everyValue(gap, 'Part', 'label'), { values: ['#111'], unread: `label, which aliases ${why}` }, 'the target lacks a value in one mode');
  assert.deepEqual(everyValue(gap, 'Screen', 'title').unread, `title, which aliases label, which aliases ${why}`, 'and so one alias further');
  const Own = { modes: ['A', 'B'], values: { A: { x: 1 }, B: {} } };
  assert.deepEqual(valueAt({ collections: { Own } }, 'Own', 'B', 'x'), { unread: "x, which has no value in Own's B" });
  // (a store of plugin 0.152 to 0.154 says how many modes the collection led to has, and none further: how many are not read, and what reads them)
  const old = { collections: { Part: leads('Part', 'label', 'ink', ['Brand', 1]), Other: { modes: ['Value'], values: { Value: { plain: 1 } } } } };
  assert.match(reachOf(old, 'Part', 'label').unread, /^label, which aliases ink, .*: its other modes are not known$/);
  assert.match(unreadNote(old), /^1 of 2 token values could not be read from this snapshot \(label, which aliases ink.*\): the library needs a new snapshot, by plugin 0\.155\.0 or later$/);
  assert.match(unreadNote({ collections: { Part: leads('Part', 'label', 'ink', ['Brand', 2, []]) } }), /^1 of 1 [^:]*$/, 'one a new snapshot would not settle asks for none');
});

test('tokens: the canonical shape, and a style a file deletes is gone from the store, while another file\'s stays', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const { valueOf, readToken, homesOf } = createRequire(import.meta.url)('./tokens.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokens-'));
  const P = store.paths(dir);
  const ts = (name) => ({ name, family: 'Inter', size: 16, lineHeight: 1.5 });
  const core = lib('CORE', { tokens: { textStyles: [ts('Body'), ts('Caption')], global: { legacy: 1 } } });
  core.tokens.collections = { Semantic: { modes: ['Light', 'Dark'], values: { Light: { fg: '#000' }, Dark: { fg: '#fff' } }, alias: {} } };
  store.writeLibrary(core, P);
  store.writeLibrary(lib('COMPS', { tokens: { textStyles: [ts('Label')] } }), P);
  let t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.deepEqual(Object.keys(t), ['_meta', 'collections', 'textStyles', 'paintStyles', 'effects'], 'no convenience keys: the design, under its own names');
  assert.equal(valueOf(t, 'fg', 'dark'), '#fff', 'a value by name and mode, the mode matched without case');
  assert.equal(valueOf(t, 'constructor', 'dark'), undefined, 'a name the values do not hold is no token, though every object answers to it');
  const two = { collections: { A: { modes: ['Light mode', 'Dark mode'], values: { 'Light mode': { edge: '#111', pad: 4 }, 'Dark mode': { edge: '#eee', pad: 4 } } }, B: { modes: ['Value'], values: { Value: { edge: '#00f', pad: 4 } } } } };
  assert.equal(valueOf(two, 'edge', 'dark mode', 'B'), '#00f', 'a name two collections hold is read in the one the layer is bound to, not the first');
  assert.equal(valueOf(two, 'edge', 'dark mode', 'A'), '#eee');
  assert.match(readToken(two, 'edge', 'dark mode').unread, /A and B/, 'with none recorded and two values it is unread, and says so');
  assert.match(readToken(two, 'edge', 'dark mode', ['A', 'B']).unread, /A and B/, 'and so where one layer binds it from both');
  assert.equal(valueOf(two, 'pad', 'dark mode'), 4, 'two collections that agree leave nothing to guess');
  assert.match(readToken(two, 'edge', 'dark', 'A').unread, /no collection has a mode named dark/, 'a mode the file does not have is unread, never the default mode');
  assert.equal(valueOf(two, 'edge', 'dark', 'B'), '#00f', 'while a value every mode gives is read');
  assert.equal(valueOf(two, 'edge', undefined, 'A'), '#111', 'and no mode asked is the default one');
  assert.match(readToken(two, 'edge', undefined, 'C').unread, /C does not hold/);
  const line = (from) => ({ border: { color: 'edge' }, ...(from && { collections: { edge: from } }) });
  const home = (c) => homesOf(c)('edge');
  assert.deepEqual(home({ anatomy: { root: line('A'), b: line('A') } }), ['A'], 'a component whose layers all bind a name from one collection reads it there');
  assert.equal(home({ anatomy: { root: line('A'), b: line() } }), undefined, "one layer's record never answers for a layer that records none");
  assert.equal(valueOf(two, 'edge', 'dark mode', home({ anatomy: { root: line('A') }, variants: [{ add: { b: line('B') } }] })), undefined, 'layers that bind it from two collections settle no one value');
  assert.deepEqual(home({ anatomy: { root: { color: 'x' } }, variants: [{ set: { 'root.border.color': 'edge', 'root.collections': { edge: 'B' } } }] }), ['B'], "a variant's change is read with the collection it states");
  assert.deepEqual(home({ anatomy: { root: line('A') }, variants: [{ set: { 'root.background': 'edge' } }] }), ['A'], '…or with the one its layer already records');
  assert.equal(home({ anatomy: { root: line('A') }, variants: [{ set: { 'other.background': 'edge' } }] }), undefined, 'and never with another layer\'s');
  const brand = { collections: { Brand: { modes: ['Accent', 'Light'], defaultMode: 'Light', values: { 'Accent': { s: 1 }, Light: { s: 2 } } }, Contrast: { modes: ['High contrast'], values: {} } } };
  assert.equal(valueOf(brand, 's', 'high contrast'), 2, 'a mode only another collection has reads this one at its default mode, not its first');
  core.tokens.textStyles = [ts('Body')];
  store.writeLibrary(core, P);
  t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.deepEqual(t.textStyles.map((x) => x.name).sort(), ['Body', 'Label'], "the core file's deleted Caption is gone; the components file's Label stays");
  const stamp = t._meta.snapshotAt;
  const days = JSON.stringify(Object.values(t._meta.sources).map((x) => [x.at, x.seq]));
  // taken again another day, the same design: neither the stamp nor the day each file was taken moves (toolkit-standard §D 23)
  const day = core.tokens._meta.snapshot;
  core.tokens._meta.snapshot = '2099-01-01';
  store.writeLibrary(core, P, { now: new Date(Date.now() + 60000) });
  core.tokens._meta.snapshot = day;
  const again = JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta;
  assert.equal(again.snapshotAt, stamp, 'nothing moved, so neither does the stamp');
  assert.equal(JSON.stringify(Object.values(again.sources).map((x) => [x.at, x.seq])), days, 'nor the day each file was taken, nor its place in the write order');
  // Two sets under one name: one file on disk, one entry in _meta.icons, and
  // the count says 198 where the page holds 199, as one icon page did.
  const dupes = lib('ICONS');
  dupes.iconSets = ['check', 'calendar-cog', 'calendar-cog'];
  dupes.icons = [{ name: 'calendar-cog', size: 24, svg: '<svg/>' }];
  const said = store.writeLibrary(dupes, P).lines;
  assert.ok(said.some((l) => l.label === 'icons' && /named twice/.test(l.text) && /calendar-cog/.test(l.text)), 'a name carried by two icon sets is reported, not silently deduped');
  assert.ok(!store.writeLibrary(lib('ICONS2'), P).lines.some((l) => /named twice/.test(l.text)), 'and a file with no duplicate says nothing');
  // Two sets of one name sent with their keys (plugin 0.140.0): two files, each under a suffix of its set's key, neither
  // glyph written over the other and neither taking the bare name; a name held once keeps today's file; owns.iconFiles
  // maps each key to its file, and a run with export off keeps the map as it keeps the files.
  const keyed = lib('ICONS3');
  keyed.iconSets = ['check', 'calendar-cog', 'calendar-cog'];
  keyed.icons = [{ name: 'check', size: 24, key: 'k0check', svg: '<svg id="check"/>' }, { name: 'calendar-cog', size: 24, key: 'AAA111zz', svg: '<svg id="first"/>' }, { name: 'calendar-cog', size: 24, key: 'BBB222zz', svg: '<svg id="second"/>' }];
  const P3 = store.paths(fs.mkdtempSync(path.join(os.tmpdir(), 'icons-keyed-')));
  const keyedSaid = store.writeLibrary(keyed, P3).lines;
  const iconDir = fs.readdirSync(P3.icons);
  assert.ok(iconDir.includes('calendar-cog-aaa111-24.svg') && iconDir.includes('calendar-cog-bbb222-24.svg') && !iconDir.includes('calendar-cog-24.svg'), `both glyphs of one name kept, each under its key's suffix: ${iconDir}`);
  assert.match(fs.readFileSync(path.join(P3.icons, 'calendar-cog-aaa111-24.svg'), 'utf8'), /first/);
  assert.match(fs.readFileSync(path.join(P3.icons, 'calendar-cog-bbb222-24.svg'), 'utf8'), /second/);
  assert.ok(iconDir.includes('check-24.svg'), 'a name held once keeps its file name');
  assert.ok(keyedSaid.some((l) => l.label === 'icons' && /kept apart by key/.test(l.text) && /calendar-cog/.test(l.text)), 'the pair is said kept apart');
  const ownsOf3 = () => Object.values(JSON.parse(fs.readFileSync(P3.tokens, 'utf8'))._meta.sources).find((x) => x.owns && x.owns.iconFiles && x.owns.iconFiles.k0check).owns;
  assert.deepEqual(ownsOf3().iconFiles, { k0check: { 24: 'check-24.svg' }, AAA111zz: { 24: 'calendar-cog-aaa111-24.svg' }, BBB222zz: { 24: 'calendar-cog-bbb222-24.svg' } }, 'each key mapped to its file');
  store.writeLibrary({ ...keyed, icons: [] }, P3);
  assert.equal(ownsOf3().iconFiles.BBB222zz[24], 'calendar-cog-bbb222-24.svg', 'export off: the map stays, as the files do');
  assert.deepEqual(store.iconFilesOf([{ name: 'a b', size: 16, key: 'x1' }, { name: 'a b', size: 16, key: 'x2' }]).files, ['a-b-x1-16.svg', 'a-b-x2-16.svg'], 'the suffix is the key\'s, as foldersOf cuts it');
  // Collections merge by name: a second file's `Base` replaces the first's in the one copy the store keeps.
  const clash = store.writeLibrary(lib('OTHER'), P).lines.find((l) => l.label === 'warning' && /share a name/.test(l.text));
  assert.ok(clash && clash.detail.some((d) => /^Base — also owned by /.test(d)), "a collection another source owns under the same name is reported, not silently replaced");
  const alone = lib('LONE'); alone.tokens.collections = { Lone: { modes: ['Mode 1'], values: { 'Mode 1': {} }, alias: {} } };
  assert.ok(!store.writeLibrary(alone, P).lines.some((l) => /share a name/.test(l.text)), 'and a collection no other source owns says nothing');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('one file is one source in the store, whichever of its identities a run carried', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sources-'));
  const P = store.paths(dir);
  const pages = (n) => ({ pages: ['Cover', 'ACTIONS', ...Array.from({ length: n }, (_, i) => 'Page ' + i)] });
  // A UI run sends the document id; a headless run sends the key and a
  // different document id. The route pairs the key with the UI run's id.
  const ui = lib('doc-ui', { tokens: { _meta: { file: 'Web', fileId: 'doc-ui', snapshot: '2026-09-22', ...pages(3) } } });
  store.writeLibrary(ui, P, { ids: ['KEY', 'doc-ui'] });
  const headless = lib('doc-headless', { tokens: { _meta: { file: 'Web', fileKey: 'KEY', fileId: 'doc-headless', snapshot: '2026-09-23', ...pages(4) } } });
  store.writeLibrary(headless, P, { ids: ['KEY', 'doc-ui'] });
  store.writeLibrary(lib('OTHER', { tokens: { _meta: { file: 'Icons', fileId: 'OTHER', snapshot: '2026-09-23', ...pages(1) } } }), P);
  const sources = JSON.parse(fs.readFileSync(P.tokens, 'utf8'))._meta.sources;
  assert.deepEqual(Object.keys(sources).sort(), ['KEY', 'OTHER'], 'the web library once, under the identity the index uses; the other file untouched');
  assert.equal(sources.KEY.pages.length, 6, 'and its page list is the newer run\'s');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('asked about a file, the router says which kind its routing records, so the plugin need not guess', async () => {
  const { projectsDir } = two();
  await serving(projectsDir, async ({ port }) => {
    const kind = async (q) => (await (await fetch(`http://127.0.0.1:${port}/${q ? paired(q) : ''}`)).json()).kind;
    assert.equal(await kind('?file=SIDB'), 'screens', 'a screens file, by its id');
    assert.equal(await kind('?file=nope&file=KEYA'), 'library', 'any of the ids the plugin sends');
    assert.equal(await kind('?file=NOBODYS'), null, 'a file nobody claims is left to the plugin');
    assert.equal(await kind(''), null);
  });
});

test('"Update audit": the router says audit only for a project with an audit service, and records an unticked box with the delivery', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const { projectsDir, made } = two();
  // alpha's project block names the port its audit service serves on; beta's names none
  fs.appendFileSync(made[0].doc, '\n```json project\n{ "name": "Alpha", "port": 9229 }\n```\n');
  const index = () => JSON.parse(fs.readFileSync(store.paths(made[0].repo).index, 'utf8'));
  await serving(projectsDir, async ({ post, port }) => {
    const said = async (q) => (await fetch(`http://127.0.0.1:${port}/${paired(q)}`)).json();
    assert.equal((await said('?file=KEYA')).audit, true, 'a library of a project with a port');
    assert.equal((await said('?file=SIDA')).audit, true, 'and its screens file');
    assert.equal('audit' in (await said('?file=KEYB')), false, 'a project with no port is told nothing');
    assert.equal('audit' in (await said('?file=NOBODYS')), false, 'nor is a file nobody claims');
    assert.equal('audit' in (await said('')), false, 'nor the bare question');
    assert.equal((await post('/library?audit=0', lib('IDA'))).status, 200);
    assert.deepEqual(index()._meta, { audit: false }, 'unticked: recorded at the head of index.json');
    assert.equal(Object.keys(index())[0], '_meta');
    assert.equal((await post('/library', lib('IDA'))).status, 200);
    assert.equal('_meta' in index(), false, 'ticked: no flag, the earlier one removed');
    assert.equal((await post('/screens?audit=0', scr('SIDA'))).status, 200);
    assert.equal(index()._meta.audit, false, 'a screens delivery records it the same way');
    assert.equal((await post('/screens?audit=1', scr('SIDA'))).status, 200);
    assert.equal('_meta' in index(), false, 'any value but 0 is ticked');
  });
});

test('a file is one file under either of its ids: a payload under the key prunes what an earlier one stored under the document id', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ids-'));
  const P = store.paths(dir);
  const c = (name, id) => ({ name, id, page: '❖ Page', description: '', props: {}, variants: [{ name, type: 'COMPONENT', w: 10, h: 10 }] });
  // A plugin run from the UI has no fileKey: the first snapshot arrives under the document id.
  store.writeLibrary(lib('DOCID', { components: [c('Button', '1:1'), c('Chip', '1:2')] }), P, { ids: ['KEY', 'DOCID'] });
  assert.ok(fs.existsSync(path.join(P.components, 'chip', 'figma.json')));
  // The same file through the bridge carries its key. Chip is gone from the library.
  const viaBridge = lib('DOCID', { components: [c('Button', '1:1')] }); viaBridge.tokens._meta.fileKey = 'KEY';
  const lines = store.writeLibrary(viaBridge, P, { ids: ['KEY', 'DOCID'] }).lines;
  assert.ok(!fs.existsSync(path.join(P.components, 'chip')), 'the dropped spec is pruned, not kept as another file\'s');
  const index = JSON.parse(fs.readFileSync(P.index, 'utf8'));
  assert.deepEqual(Object.keys(index.components), ['button']);
  assert.equal(index.components.button.file, 'KEY', 'the index converges on the routing key');
  // Without the routing pair the store cannot know the two ids are one file, which is the defect: eight ghosts survived a fresh snapshot.
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ids-'));
  const P2 = store.paths(dir2);
  store.writeLibrary(lib('DOCID', { components: [c('Button', '1:1'), c('Chip', '1:2')] }), P2);
  const again = lib('DOCID', { components: [c('Button', '1:1')] }); again.tokens._meta.fileKey = 'KEY';
  store.writeLibrary(again, P2);
  assert.ok(fs.existsSync(path.join(P2.components, 'chip', 'figma.json')), 'without the pair, the old id reads as another file and the ghost stays');
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(dir2, { recursive: true, force: true });
});

test('files that move to new keys: what only the old keys own goes, once every routed file has reported', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'moved-'));
  const P = store.paths(dir);
  const c = (name, id) => ({ name, id, page: '❖ Page', description: '', props: {}, variants: [{ name, type: 'COMPONENT', w: 10, h: 10 }] });
  const ts = (name) => ({ name, family: 'Inter', size: 16, lineHeight: 1.5 });
  const core = (key, styles) => { const p = lib('IC', { tokens: { textStyles: styles.map(ts) }, components: [c('Logo', '9:1')] }); p.tokens._meta.fileKey = key; p.icons = [{ name: 'check', size: 16, svg: '<svg/>' }]; return p; };
  const comps = (key, names) => { const p = lib('IW', { components: names.map((n, i) => c(n, '1:' + i)) }); p.tokens.collections = { Local: p.tokens.collections.Base }; p.tokens._meta.fileKey = key; return p; };
  // Before: both files routed under their old keys.
  const before = [['KC', 'IC'], ['KW', 'IW']];
  store.writeLibrary(core('KC', ['Body', 'Old']), P, { ids: before[0], files: before });
  store.writeLibrary(comps('KW', ['Button', 'Chip']), P, { ids: before[1], files: before });
  // Both files are duplicated to new keys; the stamped ids come with them. Chip and Old are gone.
  const after = [['KC2', 'IC'], ['KW2', 'IW']];
  const movedSaid = store.writeLibrary(comps('KW2', ['Button']), P, { ids: after[1], files: after });
  assert.ok(!movedSaid.lines.some((l) => /share a name/.test(l.text)), 'a moved file is not warned of as sharing a name with itself, before routing has settled');
  assert.ok(fs.existsSync(path.join(P.components, 'logo', 'figma.json')), 'until Core reports under its new key, nothing it owned is judged');
  store.writeLibrary(core('KC2', ['Body']), P, { ids: after[0], files: after });
  const index = JSON.parse(fs.readFileSync(P.index, 'utf8'));
  const t = JSON.parse(fs.readFileSync(P.tokens, 'utf8'));
  assert.deepEqual(Object.keys(index.components).sort(), ['button', 'logo'], 'the component only the old key had is gone from the index');
  assert.ok(!fs.existsSync(path.join(P.components, 'chip')), 'and its spec folder with it');
  assert.deepEqual(Object.keys(t._meta.sources).sort(), ['KC2', 'KW2'], 'one source per file, under its new key');
  assert.deepEqual(t.textStyles.map((x) => x.name), ['Body'], 'a style only the old key owned is gone');
  assert.deepEqual(Object.keys(index.assets.icons), ['KC2'], 'and so is its icon list');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a spec the library dropped: an unbuilt folder goes, one with code stays and is named, a folder without a spec is not ours', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'specs-'));
  const put = (d, files) => { fs.mkdirSync(path.join(dir, d)); for (const f of files) fs.writeFileSync(path.join(dir, d, f), f === 'figma.json' ? '{"name":"x"}' : ''); };
  put('button', ['figma.json', 'button.php']);   // renamed in Figma, built
  put('chip', ['figma.json']);                   // dropped, never built
  put('icon', ['icon.php']);                     // never had a spec
  put('card', ['figma.json']);                   // still in the library
  const r = store.pruneSpecs(dir, new Set(['card']));
  assert.deepEqual(r.removed, ['chip']);
  assert.deepEqual(r.kept, ['button']);
  assert.ok(fs.existsSync(path.join(dir, 'button', 'figma.json')) && fs.existsSync(path.join(dir, 'icon')) && !fs.existsSync(path.join(dir, 'chip')));
  assert.deepEqual(Object.keys(r.before).sort(), ['button', 'chip']);
});

test('a changed component says which fields moved: description, bindings and a renamed layer are three labels', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const tree = (label, bind) => ({ name: 'Size=sm', type: 'COMPONENT', children: [{ name: label, type: 'TEXT', bindings: { fill: bind } }] });
  const mk = (over) => spec.compact({ name: 'Button', id: '1:1', description: 'A button', props: { Size: ['sm'] }, variants: [tree('Label', 'Text/strong')], ...over });
  const before = { tokens: t(), specs: { button: mk({}) } };
  const one = (over) => store.diff(before, { tokens: t(), specs: { button: mk(over) } }).components;
  assert.deepEqual(one({ description: 'A button, respelled' }).fields.button, ['description'], 'a respelled description is that and nothing else');
  assert.deepEqual(one({ variants: [tree('Label', 'Text/weak')] }).fields.button, ['bindings'], 'a rebound token is a binding change');
  assert.deepEqual(one({ variants: [tree('Text', 'Text/strong')] }).fields.button, ['layers'], 'a renamed layer is a layer change');
  const three = store.diff(before, { tokens: t(), specs: { button: mk({ description: 'x', variants: [tree('Text', 'Text/weak')] }) } }).components;
  assert.deepEqual(three.fields.button, ['description', 'layers'], 'a renamed layer hides its own binding: the path no longer pairs');
  assert.equal(three.total, 1);
  assert.deepEqual(one({}).changed, [], 'and an identical spec is not changed at all');
  // …and said for a reader: the layer, the field, both values.
  const rich = (radius, label, bind, extra = []) => ({ name: 'Size=sm', type: 'COMPONENT', w: 100, h: 40, children: [{ name: 'Tab item', type: 'FRAME', radius, bindings: { fill: bind }, children: [{ name: label, type: 'TEXT' }] }, ...extra] });
  const said = store.diff({ tokens: t(), specs: { button: mk({ variants: [rich(0, 'Label', 'Text/strong')] }) } },
                          { tokens: t(), specs: { button: mk({ description: 'A button, revised', props: { Size: ['sm'], Overflow: ['Left', 'Right'] }, variants: [rich(8, 'Label', 'Text/weak', [{ name: 'Overflow', type: 'FRAME' }]), { name: 'Overflow=Left', type: 'COMPONENT', w: 1, h: 1, children: [] }] }) } }).components;
  assert.deepEqual(said.detail.button, [
    { what: 'Description', before: 'A button', after: 'A button, revised', rule: 'docs' },
    { what: 'Property Overflow', before: 'none', after: 'Left, Right', rule: 'prop-added' },
    { what: 'Variants', before: '1', after: '2', rule: 'prop-added' },
    { what: 'Layer Overflow', before: 'none', after: 'added', rule: 'layer-added' },
    { what: 'Tab item: fill', before: 'Text/strong', after: 'Text/weak', rule: 'values-changed' },
    { what: 'Tab item: corner radius', before: '0', after: '8', rule: 'values-changed' },
  ], 'each change is a subject with both values, for a before/after table, stamped with the rule of the change it belongs to');
  // A token respelled across a component is one line, not one per layer.
  // Two as bindings, one as a paint name on the node: the plugin stores paints by token name, and both are the same event.
  const respell = (pre) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', bindings: { fill: `${pre}/Bg/A` } }, { name: 'B', type: 'FRAME', bindings: { fill: `${pre}/Bg/B` } }, { name: 'C', type: 'FRAME', fills: [`${pre}/Bg/C`] }] });
  const r2 = store.diff({ tokens: t(), specs: { button: mk({ variants: [respell('Colour')] }) } }, { tokens: t(), specs: { button: mk({ variants: [respell('Color')] }) } }).components;
  assert.deepEqual(r2.detail.button.map(({ items, ...n }) => n), [{ what: 'Tokens renamed (3 bindings)', before: 'Colour/…', after: 'Color/…', rule: 'values-changed' }]);
  // …and keeps each binding it stands for, whole, for the reader who opens it
  assert.deepEqual(r2.detail.button[0].items.map((i) => `${i.what} ${i.before} > ${i.after}`), ['A: fill Colour/Bg/A > Color/Bg/A', 'B: fill Colour/Bg/B > Color/Bg/B', 'C: fill Colour/Bg/C > Color/Bg/C']);
  // A field the old spec never carried anywhere is the plugin's new field, not a design change.
  const plain = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME' }] };
  const withEffects = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', effects: ['DROP_SHADOW'] }] };
  const r3 = store.diff({ tokens: t(), specs: { button: mk({ variants: [plain] }) } }, { tokens: t(), specs: { button: mk({ variants: [withEffects] }) } }).components;
  assert.deepEqual(r3.detail.button, [], 'a field arriving with a newer plugin is not listed as a change');
  assert.deepEqual(r3.changed, ['button'], 'but the component still counts as changed');
  // (2026-11-23: only a vector's outline and paths, the fields 0.85.0 and 0.86.0 began recording, arrive uncounted: a
  // library's first rotation across a release is counted changed, as the same edit within one release is)
  const turned = (rotation) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', ...(rotation ? { rotation } : {}) }] });
  const plugged = (plugin) => ({ ...t(), _meta: { ...(t()._meta || {}), plugin } });
  assert.deepEqual(store.diff({ tokens: plugged('0.84.0'), specs: { dot: mk({ variants: [turned()] }) } }, { tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned(45)] }) } }).components.changed, ['dot'], 'a first rotation across a release is a change');
  assert.deepEqual(store.diff({ tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned()] }) } }, { tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned(45)] }) } }).components.changed, ['dot'], 'as within one release');
  // …and the grade says nothing moved either: it said "its values moved" with no note to show which
  const g3 = store.grade({ tokens: t(), specs: { button: mk({ variants: [plain] }) } }, { tokens: t(), specs: { button: mk({ variants: [withEffects] }) } });
  assert.deepEqual(g3.changes, [], 'a field arriving with a newer plugin is not graded as a change');
  // Round 4 of the 2026-10-02 review: the absence rule cannot tell a field the
  // plugin began to record from one the library began to use, so where both
  // snapshots were taken by one plugin release (`_meta.plugin`, 0.49.3 on) every
  // field counts: the first shadow a library draws is a change, with its note.
  const stamped = (specs, sources) => ({ tokens: { ...t(), _meta: { ...(t()._meta || {}), plugin: '0.49.3', ...(sources && { sources }) } }, specs });
  const g4 = store.grade(stamped({ button: mk({ variants: [plain] }) }), stamped({ button: mk({ variants: [withEffects] }) }));
  assert.deepEqual(g4.changes.map((c) => c.rule), ['values-changed'], 'the same change between two snapshots of one plugin release is graded');
  const d4 = store.diff(stamped({ button: mk({ variants: [plain] }) }), stamped({ button: mk({ variants: [withEffects] }) })).components;
  assert.equal(d4.detail.button.length, 1, '…with its note');
  // …and the grade is read off the notes: a paint said longer (IMAGE → IMAGE:FIT)
  // is no note, so no grade, where specFields counted it as values moved.
  const img = (v) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', fills: [v] }] });
  const g5 = store.grade(stamped({ button: mk({ variants: [img('IMAGE')] }) }), stamped({ button: mk({ variants: [img('IMAGE:FIT')] }) }));
  assert.deepEqual(g5.changes, [], 'a paint said longer is not a change the grade reports without a note');
  // a node's first binding of a field known nowhere, by one release: a change with a note
  const bound = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', radius: 8, bindings: { radius: 'Radius/8' } }] };
  const unbound = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', radius: 8 }] };
  const g6 = store.grade(stamped({ button: mk({ variants: [unbound] }) }), stamped({ button: mk({ variants: [bound] }) }));
  const d6 = store.diff(stamped({ button: mk({ variants: [unbound] }) }), stamped({ button: mk({ variants: [bound] }) })).components;
  assert.ok(g6.changes.some((c) => c.rule === 'values-changed') && d6.detail.button.some((n) => n.rule === 'values-changed'), 'a first binding by one release is graded, with its note');
  // …but the stamp is every source's, not the last writer's: a two-file project
  // whose library was taken by an older release than its screens file keeps
  // the absence rule, whatever `_meta.plugin` says (review round 4, M3).
  const mixed = { A: { file: 'Library', plugin: '0.49.1' }, B: { file: 'Screens', plugin: '0.49.3' } };
  const g7 = store.grade(stamped({ button: mk({ variants: [plain] }) }, mixed), stamped({ button: mk({ variants: [withEffects] }) }, mixed));
  assert.deepEqual(g7.changes, [], 'a pair with files taken by different releases keeps the absence rule');
  const oneRelease = { A: { file: 'Library', plugin: '0.49.3' }, B: { file: 'Screens', plugin: '0.49.3' } };
  const g8 = store.grade(stamped({ button: mk({ variants: [plain] }) }, oneRelease), stamped({ button: mk({ variants: [withEffects] }) }, oneRelease));
  assert.deepEqual(g8.changes.map((c) => c.rule), ['values-changed'], 'every file by one release on both sides: every field counts');
  // A nested set renamed re-points every instance layer; three or more moving from one set name to another are one line.
  const cal = (setName) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: ['Day', 'Day#2', 'Day#3'].map((n) => ({ name: n, type: 'INSTANCE', instanceOf: `${setName} / Selected=False` })) });
  const r4 = store.diff({ tokens: t(), specs: { calendar: mk({ variants: [cal('Date picker/_Single day')] }) } }, { tokens: t(), specs: { calendar: mk({ variants: [cal('_Date picker - Single day')] }) } }).components;
  assert.deepEqual(r4.detail.calendar.map(({ items, ...n }) => n), [{ what: 'Nested component renamed (3 layers)', before: 'Date picker/_Single day', after: '_Date picker - Single day' }]);
  assert.equal(r4.detail.calendar[0].items.length, 3, 'the collapsed note keeps each layer it stands for');
  // A value the plugin began to record in more detail is the same value, not a change.
  const pic = (fill) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'Photo', type: 'RECTANGLE', fills: [fill] }] });
  assert.deepEqual(store.diff({ tokens: t(), specs: { avatar: mk({ variants: [pic('image')] }) } }, { tokens: t(), specs: { avatar: mk({ variants: [pic('IMAGE:FILL')] }) } }).components.detail.avatar, []);
  // A slot change has no value to show; the note says so without pretending to.
  const slotted = (slots) => mk({ slots, variants: [plain] });
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slotted(['a']) } }, { tokens: t(), specs: { button: slotted(['a', 'b']) } }).components.detail.button, [{ what: 'Slot settings', before: '', after: 'changed' }]);
  // A slot field a newer plugin began to record (0.69.0's `preferredNames`) is not a change across releases,
  // and is one between two snapshots of one release; a recorded field that moved is one either way.
  const slot = (extra) => slotted({ Content: { settings: {}, preferred: ['k1'], ...extra } });
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slot({}) } }, { tokens: t(), specs: { button: slot({ preferredNames: ['Card'] }) } }).components.detail.button, [], 'a slot field arriving with a newer plugin is not listed as a change');
  assert.equal(store.diff(stamped({ button: slot({}) }), stamped({ button: slot({ preferredNames: ['Card'] }) })).components.detail.button.length, 1, '…and is, by one release');
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slot({ preferredNames: ['Card'] }) } }, { tokens: t(), specs: { button: slot({ preferredNames: ['Card'], preferredTypes: ['COMPONENT'] }) } }).components.detail.button, [], '…nor 0.105.0\'s `preferredTypes`');
  assert.equal(store.diff({ tokens: t(), specs: { button: slot({}) } }, { tokens: t(), specs: { button: slot({ preferred: ['k2'], preferredNames: ['Card'] }) } }).components.detail.button.length, 1, '…and a recorded field that moved is a change');
  const bare = slotted({ Content: {} });
  assert.equal(store.diff({ tokens: t(), specs: { button: bare } }, { tokens: t(), specs: { button: slotted({ Content: { preferred: ['k1'], preferredNames: ['Card'] } }) } }).components.detail.button.length, 1, '…and preferred values a slot gains for the first time are a change');
  assert.equal(store.diff({ tokens: t(), specs: { button: bare } }, { tokens: t(), specs: { button: slotted({ Content: { settings: { maxChildren: 2 } } }) } }).components.detail.button.length, 1, '…and so are settings it gains');
});

test('a rename is one event, paired by the node id the spec keeps, never by name', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const mk = (name, id, desc = '') => spec.compact({ name, id, description: desc, props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  const d = store.diff({ tokens: t(), specs: { 'table-context-flyover-item': mk('Table - Context flyover - Item', '9:1'), chip: mk('Chip', '9:2') } },
                       { tokens: t(), specs: { 'table-context-flyover-section-item': mk('Table - Context flyover - Section - Item', '9:1'), badge: mk('Badge', '9:3') } });
  assert.deepEqual(d.components.renamed, [{ from: 'Table - Context flyover - Item', to: 'Table - Context flyover - Section - Item', id: '9:1', folder: 'table-context-flyover-section-item' }]);
  assert.deepEqual([d.components.added, d.components.removed], [['badge'], ['chip']], 'what is not a rename stays an add and a remove');
  // A rename that also changed something says what, and a renamed spec with no id is not paired.
  const e = store.diff({ tokens: t(), specs: { a: mk('A', '1:1') } }, { tokens: t(), specs: { b: mk('B', '1:1', 'now described') } });
  assert.deepEqual(e.components.renamed[0].fields, ['description']);
  const f = store.diff({ tokens: t(), specs: { a: mk('A', null) } }, { tokens: t(), specs: { b: mk('B', null) } });
  assert.deepEqual([f.components.renamed, f.components.added, f.components.removed], [[], ['b'], ['a']]);
});

test('one detector: the change log and the grade name the same change the same way', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const tokens = (vals) => ({ collections: { Semantic: { modes: ['Light'], values: { Light: vals } } }, textStyles: [], effects: [] });
  const v = (name, kids) => ({ name, type: 'COMPONENT', w: 80, h: 40, children: kids.map((k) => ({ name: k, type: 'TEXT' })) });
  const button = (kids, props) => spec.compact({ name: 'Button', id: '1:1', props, variants: [v('Size=sm', kids)] });
  const before = { tokens: tokens({ fg: '#000' }), specs: { button: button(['Label'], { Size: ['sm'], Label: 'TEXT' }) } };
  const after = { tokens: tokens({ text: '#000' }), specs: { button: button(['Title'], { Size: ['sm'], Text: 'TEXT' }) } };
  const d = store.diff(before, after), g = store.grade(before, after);
  const notes = d.components.detail.button.map((n) => `${n.what}|${n.before}|${n.after}`);
  // a renamed layer: one note saying so, never "added" beside "removed", and the grade's layer-renamed
  assert.ok(notes.includes('Layer Label|present|renamed to Title') && !notes.some((n) => /^Layer .*\|(added|removed)$/.test(n)));
  assert.ok(g.changes.some((c) => c.rule === 'layer-renamed') && !g.changes.some((c) => c.rule === 'layer-added' || c.rule === 'layer-removed'));
  // a renamed property: one note, and the grade's prop-renamed
  assert.ok(notes.includes('Property renamed|Label|Text') && g.changes.some((c) => c.rule === 'prop-renamed'));
  // a renamed token: the log's renamed list, not an add and a remove, and the grade's token-renamed
  assert.deepEqual([d.tokens.renamed, d.tokens.added, d.tokens.removed], [['fg → text'], [], []]);
  assert.ok(g.changes.some((c) => c.rule === 'token-renamed'));
  // every change carries its group from the one table, and the roll-up words it once
  assert.ok(g.changes.every((c) => c.group === store.GRADE_RULES[c.rule][2]));
  assert.deepEqual(store.gradeOf(g.changes), { figma: 'patch', code: 'major', audience: 'code', label: 'Breaking for code' });
});

test('a token change carries its values: before and after per mode, aliases named, a retarget to the same value still a change', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const col = (bg, alias) => ({ collections: { Semantic: { modes: ['Light'], values: { Light: { bg, fg: '#000' } }, alias: { Light: { bg: alias } } } }, textStyles: [], effects: [] });
  let g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: col('#f5f5f5', 'Gray/1') });
  const moved = g.changes.find((c) => c.rule === 'token-value');
  assert.deepEqual(moved.values, [{ name: 'bg', mode: 'Light', before: { value: '#fff', alias: 'White/base' }, after: { value: '#f5f5f5', alias: 'Gray/1' } }]);
  g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: col('#fff', 'Paper/base') });
  assert.ok(g.changes.some((c) => c.rule === 'token-value' && c.values[0].after.alias === 'Paper/base'), 'an alias retargeted to the same value is a change');
  const more = col('#fff', 'White/base'); more.collections.Semantic.values.Light.accent = '#06f';
  g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: more });
  assert.deepEqual(g.changes.find((c) => c.rule === 'token-added').values, [{ name: 'accent', mode: 'Light', after: { value: '#06f' } }]);
});

test('a change is graded per audience: what loses a consumer\'s work is major for Figma, what renames an interface is major for code', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const tokens = (over = {}) => ({ collections: { Semantic: { modes: ['Light', 'Dark'], values: { Light: { 'bg': '#fff', 'fg': '#000' }, Dark: { 'bg': '#000', 'fg': '#fff' } } } }, textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24 }], effects: [], ...over });
  const v = (name, kids, extra = {}) => ({ name, type: 'COMPONENT', w: 80, h: 40, ...extra, children: kids.map((k) => (typeof k === 'string' ? { name: k, type: 'TEXT' } : k)) });
  const button = (variants, props = { Size: ['sm', 'md'], Label: 'TEXT' }, over = {}) => spec.compact({ name: 'Button', id: '1:1', props, variants, ...over });
  const base = { tokens: tokens(), specs: { button: button([v('Size=sm', ['Label']), v('Size=md', ['Label'])]) } };
  const rule = (g, r) => g.changes.find((c) => c.rule === r);
  const only = (g) => g.changes.map((c) => c.rule).sort().join();
  const T = (t) => store.grade(base, { ...base, tokens: t }), C = (sp) => store.grade(base, { ...base, specs: { button: sp } });

  assert.equal(store.grade(null, { tokens: tokens() }).level, 'first');
  assert.equal(store.grade(base, base).level, null);

  // tokens. A moved value is minor for both: the output moves with it.
  let t = tokens(); t.collections.Semantic.values.Dark.bg = '#111';
  let g = T(t); assert.equal(only(g), 'token-value'); assert.equal(g.level, 'minor');
  // a removal is major for both; a rename (same value in every mode) is a patch for Figma and major for code
  t = tokens(); delete t.collections.Semantic.values.Light.fg; delete t.collections.Semantic.values.Dark.fg;
  g = T(t); assert.equal(only(g), 'token-removed'); assert.deepEqual([g.figma, g.code, g.level], ['major', 'major', 'BREAKING']);
  t = tokens(); for (const m of ['Light', 'Dark']) { t.collections.Semantic.values[m].text = t.collections.Semantic.values[m].fg; delete t.collections.Semantic.values[m].fg; }
  g = T(t); assert.equal(only(g), 'token-renamed'); assert.deepEqual([g.figma, g.code], ['patch', 'major']); assert.match(rule(g, 'token-renamed').what, /fg → text/);
  // a mode removed falls back silently in Figma: major; added: minor; renamed with the same values: patch / major
  t = tokens(); t.collections.Semantic.modes = ['Light']; delete t.collections.Semantic.values.Dark;
  assert.equal(only(T(t)), 'mode-removed');
  t = tokens(); t.collections.Semantic.modes.push('Contrast'); t.collections.Semantic.values.Contrast = {};
  assert.equal(only(T(t)), 'mode-added');
  t = tokens(); t.collections.Semantic.modes = ['Light', 'Night']; t.collections.Semantic.values.Night = t.collections.Semantic.values.Dark; delete t.collections.Semantic.values.Dark;
  g = T(t); assert.equal(only(g), 'mode-renamed'); assert.deepEqual([g.figma, g.code], ['patch', 'major']);
  // a new default mode moves every frame set to none in Figma and the code's base (:root); a default first recorded is no change
  const defaulted = (m) => { const x = tokens(); x.collections.Semantic.defaultMode = m; return x; };
  g = store.grade({ ...base, tokens: defaulted('Light') }, { ...base, tokens: defaulted('Dark') });
  assert.equal(only(g), 'mode-default'); assert.deepEqual([g.figma, g.code], ['minor', 'major']); assert.match(rule(g, 'mode-default').what, /Light → Dark/);
  assert.equal(T(defaulted('Light')).level, null, 'an older snapshot without one is not a change');
  assert.deepEqual(store.diff({ ...base, tokens: defaulted('Light') }, { ...base, tokens: defaulted('Dark') }).tokens.changed, ['default mode Semantic: Light → Dark']);
  // a collection renamed keeps its tokens: one event, a patch for Figma
  t = tokens(); t.collections = { 'Semantic colour': t.collections.Semantic };
  g = T(t); assert.deepEqual([only(g), g.figma, g.code], ['collection-renamed', 'patch', 'major']);
  // a value that changes kind is a retype, not a move
  t = tokens(); t.collections.Semantic.values.Light.bg = 4; assert.equal(only(T(t)), 'token-retyped');
  // styles: removed, renamed (same body), changed
  assert.equal(only(T(tokens({ textStyles: [] }))), 'style-removed');
  assert.equal(only(T(tokens({ textStyles: [{ name: 'Body/md', fontSize: 16, lineHeight: 24 }] }))), 'style-renamed');
  g = T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 20 }] })); assert.equal(only(g), 'style-changed'); assert.match(g.minor[0], /lineHeight 24 → 20/);
  // a style's case and decoration recorded for the first time are unknown before, whatever they are: no change, and a
  // rename with one side unrecorded is still a rename; recorded on both sides, a change is one
  assert.equal(T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'ORIGINAL', textDecoration: 'NONE' }] })).level, null);
  assert.equal(T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] })).level, null);
  assert.equal(only(T(tokens({ textStyles: [{ name: 'Body/md', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] }))), 'style-renamed');
  { const was = tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'ORIGINAL' }] }), now = tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] });
    assert.match(store.grade({ ...base, tokens: was }, { ...base, tokens: now }).minor[0], /textCase ORIGINAL → UPPER/); }

  // components, each change the Figma test of 2026-10-01 settled
  g = C(button([v('Size=sm', ['Label'])], { Size: ['sm'], Label: 'TEXT' }));
  assert.ok(rule(g, 'option-removed') && g.level === 'BREAKING');
  g = C(button([v('Size=sm', ['Label']), v('Size=lg', ['Label'])], { Size: ['sm', 'lg'], Label: 'TEXT' }));
  assert.deepEqual([only(g), g.figma, g.code], ['option-renamed', 'patch', 'major']);
  g = C(button([v('Scale=sm', ['Label']), v('Scale=md', ['Label'])], { Scale: ['sm', 'md'], Label: 'TEXT' }));
  assert.equal(rule(g, 'axis-renamed').figma, 'patch');
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'] }));
  assert.deepEqual([only(g), g.figma], ['prop-removed', 'major']);
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Text: 'TEXT' }));
  assert.deepEqual([only(g), g.figma, g.code], ['prop-renamed', 'patch', 'major']);
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Label: 'BOOLEAN' }));
  assert.deepEqual([only(g), g.figma], ['prop-retyped', 'major']);
  const slotted = { ...base, specs: { button: button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Label: 'TEXT', Body: 'SLOT' }) } };
  g = store.grade(slotted, base); assert.equal(only(g), 'slot-removed'); assert.match(g.breaking[0], /loses what was put in it/);
  // layers: renamed (same parent, same type) and moved (same name, new parent) are a patch for Figma
  g = C(button([v('Size=sm', ['Title']), v('Size=md', ['Title'])]));
  assert.deepEqual([only(g), g.figma, g.code], ['layer-renamed', 'patch', 'minor']);
  const wrapped = (n) => v(n, [{ name: 'Wrap', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT' }] }]);
  g = C(button([wrapped('Size=sm'), wrapped('Size=md')]));
  assert.ok(rule(g, 'layer-renamed') && /Label moved/.test(rule(g, 'layer-renamed').what) && rule(g, 'layer-added') && !rule(g, 'layer-removed'));
  g = C(button([v('Size=sm', []), v('Size=md', [])]));
  assert.deepEqual([only(g), g.figma], ['layer-removed', 'major']);
  // a nested instance pointed at another variant drops its overrides; a set renamed under the same key does not
  const withIcon = (k, name) => button([v('Size=sm', ['Label', { name: 'Icon', type: 'INSTANCE', instanceOf: name, instanceOfKey: k }]), v('Size=md', ['Label'])]);
  const iconBase = { ...base, specs: { button: withIcon('k-circle', 'Icon / Shape=Circle') } };
  g = store.grade(iconBase, { ...base, specs: { button: withIcon('k-square', 'Icon / Shape=Square') } });
  assert.deepEqual([only(g), g.figma], ['nested-repointed', 'major']);
  g = store.grade(iconBase, { ...base, specs: { button: withIcon('k-circle', 'Glyph / Shape=Circle') } });
  assert.equal(rule(g, 'nested-repointed'), undefined);
  // a nested set whose own name holds " / " is resolved against the known
  // names, not cut at the first slash: `Table - Cell / Fill` renamed
  // `Table - Cell / Filled` is a set renamed, with keys or without
  const cell = (set, k) => spec.compact({ name: set, id: k || set, props: {}, variants: [v('Size=md', [])] });
  const table = (set, k) => button([v('Size=sm', ['Label', { name: 'Cell', type: 'INSTANCE', instanceOf: `${set} / Size=md`, ...(k ? { instanceOfKey: k } : {}) }]), v('Size=md', ['Label'])]);
  for (const k of ['k-cell', undefined]) {
    const side = (set) => ({ ...base, specs: { button: table(set, k), cell: cell(set, '9:9') } });
    g = store.grade(side('Table - Cell / Fill'), side('Table - Cell / Filled'));
    assert.equal(rule(g, 'nested-repointed'), undefined, `a nested set renamed is no re-pointing (${k ? 'keys' : 'no keys'})`);
    const d = store.diff(side('Table - Cell / Fill'), side('Table - Cell / Filled')).components.detail.button || [];
    assert.ok(d.some((n) => /Nested component renamed/.test(n.what) && n.before === 'Table - Cell / Fill' && n.after === 'Table - Cell / Filled'), `the rename is noted (${k ? 'keys' : 'no keys'})`);
  }
  // a size change is major for Figma (fixed layouts), a paint is minor
  g = C(button([v('Size=sm', ['Label'], { h: 44 }), v('Size=md', ['Label'])]));
  assert.deepEqual([only(g), g.figma, g.code], ['size-changed', 'major', 'minor']);
  // (a paint that moved, not one the plugin recorded for the first time, which is no change)
  const filled = (f) => ({ ...base, specs: { button: button([v('Size=sm', ['Label'], { fills: [f] }), v('Size=md', ['Label'])]) } });
  g = store.grade(filled('Colour/y'), filled('Colour/x'));
  assert.equal(only(g), 'values-changed');
  // components by id: a rename is one event, not a removal and an addition
  g = store.grade(base, { ...base, specs: { 'button-primary': button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { name: 'Button primary' }) } });
  assert.deepEqual([only(g), g.figma], ['component-renamed', 'patch']);
  g = store.grade(base, { ...base, specs: {} }); assert.equal(only(g), 'component-removed');
  // marked deprecated (the word in its name or page) is Deprecated, not a rename
  g = store.grade(base, { ...base, specs: { 'deprecated-button': button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { name: '[DEPRECATED] Button' }) } });
  assert.deepEqual([only(g), g.figma, g.code, g.changes[0].group], ['component-deprecated', 'minor', 'minor', 'Deprecated']);
  // a description alone is a patch; the lines print by level
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { description: 'A button.' }));
  assert.deepEqual([only(g), g.level], ['docs', 'patch']);
  assert.deepEqual(store.gradeLines(g), ['patch: button: its description or page changed']);
  // every rule a change can carry is in the one table
  for (const c of g.changes) assert.ok(store.GRADE_RULES[c.rule]);
});

test('pairing from evidence: renamed siblings, a recreated component, a token that only shares a value (review of 2 October 2026)', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const only = (g) => g.changes.map((c) => c.rule).sort().join();

  // Project B, 1 October: five items of one component in a slot, renamed
  // together. Every one keeps its instance key, so every override survives;
  // it was graded five layer removals, a false major.
  const item = (name, kids, key = '16de1dd5f3') => ({ name, type: 'INSTANCE', instanceOf: 'Section - Item / Selected=False', instanceOfKey: key, ...(kids ? { children: kids } : {}) });
  const section = (names, kids, key) => spec.compact({ name: 'Section', id: '1:2', props: {}, variants: [{ name: 'Expanded=True', type: 'COMPONENT', w: 240, h: 200, children: [
    { name: 'Section header', type: 'INSTANCE', instanceOf: 'Section - Header / State=Rest', instanceOfKey: '6b5e10ba6f' },
    { name: 'Items slot', type: 'SLOT', children: names.map((n) => item(n, kids, key)) }] }] });
  const five = (n) => Array(5).fill(n);
  let g = store.grade({ tokens: t(), specs: { s: section(five('Sidebar (Secondary) - Section - Item')) } }, { tokens: t(), specs: { s: section(five('Item')) } });
  assert.equal(only(g), 'layer-renamed', 'five renamed siblings of one key are five renames');
  assert.deepEqual([g.figma, g.code], ['patch', 'minor']);
  // …and their own children follow them, said nowhere: their paths moved with the parent
  const kids = [{ name: 'Content', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT' }] }];
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item'), kids) } }, { tokens: t(), specs: { s: section(five('Item'), kids) } });
  assert.equal(only(g), 'layer-renamed');
  // counts that do not match pair nothing, and another component's instances never pair
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item')) } }, { tokens: t(), specs: { s: section(Array(4).fill('Item')) } });
  assert.ok(g.changes.some((c) => c.rule === 'layer-removed'));
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item')) } }, { tokens: t(), specs: { s: section(five('Item'), undefined, 'ffff') } });
  assert.ok(g.changes.some((c) => c.rule === 'layer-removed'), 'a different component in their place is a removal');

  // A component deleted and recreated under its old name has a new node id:
  // its placed instances are orphaned. The folder used to win, and graded it a layer added.
  const mk = (id) => spec.compact({ name: 'Chip', id, props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { chip: mk('9:1') } }, { tokens: t(), specs: { chip: mk('9:7') } });
  assert.equal(only(g), 'component-added,component-removed');
  g = store.grade({ tokens: t(), specs: { chip: mk('9:1') } }, { tokens: t(), specs: { chip: mk('9:1') } });
  assert.equal(g.level, null, 'the same id is the same component');

  // A token rename respells one segment; two names that share only a value are a removal and an addition.
  const col = (vals) => ({ ...t(), collections: { Space: { modes: ['Default'], values: { Default: vals } } } });
  g = store.grade({ tokens: col({ 'a/old': 8 }) }, { tokens: col({ 'b/new': 8 }) });
  assert.equal(only(g), 'token-added,token-removed');
  g = store.grade({ tokens: col({ 'Space/old': 8 }) }, { tokens: col({ 'Space/new': 8 }) });
  assert.equal(only(g), 'token-renamed');
  // two tokens of one value, each respelled in one segment, are two renames, not an ambiguity
  g = store.grade({ tokens: col({ 'Colour/a': 8, 'Colour/b': 8 }) }, { tokens: col({ 'Color/a': 8, 'Color/b': 8 }) });
  assert.equal(only(g), 'token-renamed'); assert.match(g.changes[0].what, /: 2 —/);

  // Deprecated is the word, not the stem.
  const named = (name) => spec.compact({ name, id: '5:5', props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { notice: named('Notice') } }, { tokens: t(), specs: { 'deprecation-notice': named('Deprecation notice') } });
  assert.equal(only(g), 'component-renamed');

  // A resize does not swallow a fill that moved beside it; a resize alone is one change.
  const box = (h, fill, ch) => spec.compact({ name: 'Box', id: '6:6', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 80, h, ...(fill ? { fills: [fill] } : {}), children: [{ name: 'Body', type: 'FRAME', w: 80, h: ch }] }] });
  g = store.grade({ tokens: t(), specs: { box: box(40, '#fff', 30) } }, { tokens: t(), specs: { box: box(48, '#000', 38) } });
  assert.equal(only(g), 'size-changed,values-changed');
  g = store.grade({ tokens: t(), specs: { box: box(40, '#fff', 30) } }, { tokens: t(), specs: { box: box(48, '#fff', 38) } });
  assert.equal(only(g), 'size-changed', 'the heights a resize moves down the tree are the resize');

  // Each note carries the rule of its change, so a layer removed and a layer
  // added on one day are joined to their own changes, not both to the first.
  const lay = (kids) => spec.compact({ name: 'Box', id: '6:6', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', children: kids }] });
  const d = store.diff({ tokens: t(), specs: { box: lay([{ name: 'Icon', type: 'INSTANCE', instanceOfKey: 'k1' }]) } },
                       { tokens: t(), specs: { box: lay([{ name: 'Badge', type: 'TEXT' }]) } });
  assert.deepEqual(d.components.detail.box.map((n) => `${n.what}|${n.rule}`), ['Layer Badge|layer-added', 'Layer Icon|layer-removed']);

  // Round 2 (R7): the group rule pairs instances by their key. Plain layers
  // have none, and two frames out and two in under one parent are a removal
  // and an addition: `[Icon, Badge]` replaced by `[Divider, Spacer]` was
  // graded a rename, a patch, and the major was lost.
  const plain = (names) => lay(names.map((name) => ({ name, type: 'FRAME' })));
  g = store.grade({ tokens: t(), specs: { box: plain(['Icon', 'Badge']) } }, { tokens: t(), specs: { box: plain(['Divider', 'Spacer']) } });
  assert.equal(only(g), 'layer-added,layer-removed', 'plain siblings are never paired as a group');
  // …while instances from a spec that predates keys still are, by their
  // variant: Project B's 21 September renames (`Table/Column` → `Table - Column`).
  const old = (set, names) => lay(names.map((name) => ({ name, type: 'INSTANCE', instanceOf: `${set} / Hug=False` })));
  g = store.grade({ tokens: t(), specs: { box: old('Table/Column', ['Column', 'Column#2']) } }, { tokens: t(), specs: { box: old('Table - Column', ['Table - Column', 'Table - Column#2']) } });
  assert.equal(only(g), 'layer-renamed', 'key-less instances of one variant renamed together are renames');

  // Round 2 (R11): a variant set collapsed to its one surviving component
  // keeps the folder and changes node id — the set's id goes, the variant's
  // stays, and the instances already point at the variant. Not a recreate:
  // Project B's `sidebar-primary-section`, 22 September 2026 (1:12446 → 1:12447).
  const set = spec.compact({ name: 'Section', id: '1:12446', props: { Expanded: ['True', 'False'] }, variants: [{ name: 'Expanded=True', type: 'COMPONENT' }, { name: 'Expanded=False', type: 'COMPONENT' }] });
  const single = spec.compact({ name: 'Section', id: '1:12447', props: {}, variants: [{ name: 'Section', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { section: set } }, { tokens: t(), specs: { section: single } });
  assert.ok(!g.changes.some((c) => /^component-(added|removed)$/.test(c.rule)), 'a set and a single component under one folder pair by the folder');
  assert.ok(g.changes.some((c) => c.rule === 'prop-removed'), 'and the axis it lost is the removal it is');
});

test('a library snapshot writes each component\'s contract beside its spec, and a dropped unbuilt component goes with it', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
  const P = store.paths(dir);
  const tag = (name, id) => ({ name, id, page: 'P', description: '', props: { Size: ['Large', 'Small'] }, variants: [
    { name: 'Size=Large', type: 'COMPONENT', w: 10, h: 10, children: [] }, { name: 'Size=Small', type: 'COMPONENT', w: 8, h: 8, children: [] }] });
  store.writeLibrary(lib('L', { components: [tag('Tag', '1:1'), tag('Chip', '1:2')] }), P);
  const c = JSON.parse(fs.readFileSync(path.join(P.components, 'tag', 'contract.json'), 'utf8'));
  assert.equal(c.component, 'Tag');
  assert.deepEqual(c.props.size.values, ['large', 'small']);
  store.writeLibrary(lib('L', { components: [tag('Tag', '1:1')] }), P);
  assert.ok(!fs.existsSync(path.join(P.components, 'chip')), 'a spec and its contract are not code: the folder goes');
  // a spec no contract can be derived from leaves no old contract to be read as current
  const derive = createRequire(import.meta.url)('../component-contract/derive.cjs');
  const real = derive.derive;
  derive.derive = () => { throw new Error('cannot'); };
  let said;
  try { said = store.writeLibrary(lib('L', { components: [tag('Tag', '1:1')] }), P).lines; } finally { derive.derive = real; }
  assert.ok(!fs.existsSync(path.join(P.components, 'tag', 'contract.json')), 'the stale contract is gone');
  assert.ok(said.some((l) => (l.detail || []).some((d) => /no contract derived — tag/.test(d))), 'and the snapshot says so');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('snapshot-standard 18: a project block naming an unknown phase is refused, and says which phases exist', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "phase": "launch" }\n```\n');
  const p = contract.project(doc);
  assert.ok(p.error && /names phase "launch"/.test(p.error) && contract.PHASES.every((ph) => p.error.includes(ph)), p.error);
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "phase": "design" }\n```\n');
  assert.ok(!contract.project(doc).error, 'a known phase is accepted');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('snapshot-standard 18: phase archived is accepted and stated, with or without a design', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "phase": "archived" }\n```\n');
  const p = contract.project(doc);
  assert.ok(!p.error && p.phase === 'archived' && p.phaseStated === 'archived', JSON.stringify(p));
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "phase": "archived", "design": "none" }\n```\n');
  assert.ok(!contract.project(doc).error, 'an archived code-only project is accepted');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('snapshot-standard 18: an archived project\'s store is listed as a note, so no land re-derives it and no check reads it', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'archived-stores-'));
  for (const [label, phase] of [['live', 'build'], ['shelf', 'archived']]) {
    const h = path.join(rootDir, label, contract.HOME);
    fs.mkdirSync(path.join(h, 'snapshot', 'components'), { recursive: true });
    fs.writeFileSync(path.join(h, 'design-system-context.md'), `# x\n\n\`\`\`json project\n${JSON.stringify({ name: label, phase })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: {} })}\n\`\`\`\n`);
  }
  try {
    const out = execFileSync(process.execPath, [path.join(HERE, 'projects.cjs'), 'stores'], { env: { ...process.env, TOOLKIT_PROJECTS_ROOT: rootDir }, encoding: 'utf8' });
    const line = (l) => out.split('\n').find((x) => x.startsWith(`${l}\t`)) || '';
    assert.ok(path.isAbsolute(line('live').split('\t')[1]), out);
    assert.match(line('shelf'), /^shelf\tarchived \(its context document's phase\): not checked or re-derived$/, out);
  } finally { fs.rmSync(rootDir, { recursive: true, force: true }); }
});

test('snapshot-standard 18: code is worked on in build and maintenance only, never in design or archived', () => {
  assert.deepEqual(contract.PHASES.filter(contract.coded), ['build', 'maintenance']);
});

test('snapshot-standard 18: a code-only project ("design": "none") is listed and says so; another value, or phase design, is refused', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nodesign-'));
  const doc = (label, block) => { const h = path.join(rootDir, label, contract.HOME); fs.mkdirSync(h, { recursive: true }); fs.writeFileSync(path.join(h, 'design-system-context.md'), `# x\n\n\`\`\`json project\n${JSON.stringify(block)}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo: path.join(rootDir, label), files: {} })}\n\`\`\`\n`); return path.join(h, 'design-system-context.md'); };
  const before = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = rootDir;
  try {
    doc('tracker', { name: 'Tracker', phase: 'build', design: 'none' });
    doc('acme', { name: 'Acme', phase: 'build' });
    const { list, errors } = contract.projects();
    assert.deepEqual(errors, []);
    assert.equal(list.find((p) => p.name === 'tracker').design, 'none', 'a code-only project is listed');
    assert.equal(list.find((p) => p.name === 'acme').design, 'figma', 'a project with a design is unchanged');
    assert.ok(/names design "figma-ish"/.test(contract.project(doc('x', { name: 'X', phase: 'build', design: 'figma-ish' })).error || ''));
    assert.ok(/phase is build, maintenance or archived/.test(contract.project(doc('y', { name: 'Y', design: 'none' })).error || ''), 'no design and no code is refused');
  } finally {
    if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before;
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('a project is found at <root>/<label>/figma-design-system, its label the repo folder', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'homes-'));
  const home = path.join(rootDir, 'acme-web', contract.HOME);
  fs.mkdirSync(home, { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json project\n{ "name": "Acme" }\n```\n');
  fs.mkdirSync(path.join(rootDir, 'not-a-project'));
  const before = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = rootDir;
  try {
    assert.equal(contract.homeOf('acme-web'), home);
    assert.ok(!contract.homes().some((h) => h.name === 'not-a-project'), 'a repo without the folder is not a project');
    const second = path.join(rootDir, 'acme-web-feature');
    try {
      fs.mkdirSync(path.join(second, contract.HOME), { recursive: true });
      fs.writeFileSync(path.join(second, contract.HOME, 'design-system-context.md'), '# x\n\n```json project\n{ "name": "Acme" }\n```\n');
      fs.writeFileSync(path.join(second, '.git'), `gitdir: ${path.join(rootDir, 'acme-web', '.git', 'worktrees', 'acme-web-feature')}\n`);
      assert.ok(!contract.homes().some((h) => h.name === 'acme-web-feature'), 'a linked git worktree of a project beside it is a second checkout, never a second project claiming the same files');
      fs.writeFileSync(path.join(second, '.git'), 'gitdir: ../acme-web/.git/worktrees/acme-web-feature\n');
      assert.ok(!contract.homes().some((h) => h.name === 'acme-web-feature'), 'and so with a relative gitdir');
      fs.writeFileSync(path.join(second, '.git'), `gitdir: ${path.join(os.tmpdir(), 'elsewhere', 'acme', '.git', 'worktrees', 'acme-web-feature')}\n`);
      assert.ok(contract.homes().some((h) => h.name === 'acme-web-feature'), 'a worktree of a repo kept outside the projects root is still a project');
      fs.writeFileSync(path.join(second, '.git'), 'gitdir: ../.git/modules/x\n');
      assert.ok(contract.homes().some((h) => h.name === 'acme-web-feature'), 'a .git file of another kind (a submodule) is not taken for a worktree');
    } finally { fs.rmSync(second, { recursive: true, force: true }); }
    assert.equal(contract.homes().find((h) => h.name === 'acme-web').home, home);
    assert.equal(contract.labelOf(home), 'acme-web');
    const w = contract.layout(null, 'acme-web');
    assert.equal(w.audit, path.join(home, 'audit'));
    assert.equal(w.site, path.join(home, 'site'));
    assert.equal(w.parity, path.join(home, 'parity'));
    assert.equal(w.paths.components, path.join(home, 'snapshot', 'components'));
  } finally {
    if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before;
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('a repo of several design systems: one home per figma-design-system/<system>/, labelled <repo>-<system>', () => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'homes-'));
  const doc = '# x\n\n```json project\n{ "name": "X", "phase": "design" }\n```\n';
  const sys = (s) => path.join(rootDir, 'brand', contract.HOME, s);
  for (const s of ['alpha', 'beta']) { fs.mkdirSync(sys(s), { recursive: true }); fs.writeFileSync(path.join(sys(s), 'design-system-context.md'), doc); }
  fs.mkdirSync(path.join(sys('notes')), { recursive: true });
  const before = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = rootDir;
  try {
    assert.deepEqual(contract.homes().map((h) => h.name), ['brand-alpha', 'brand-beta'], 'a subfolder with no context document is not a system');
    assert.equal(contract.homeOf('brand-beta'), sys('beta'));
    assert.equal(contract.labelOf(sys('alpha')), 'brand-alpha');
    assert.equal(contract.repoDirOf(sys('alpha')), path.join(rootDir, 'brand'));
    fs.mkdirSync(path.join(rootDir, 'brand-alpha', contract.HOME), { recursive: true });
    fs.writeFileSync(path.join(rootDir, 'brand-alpha', contract.HOME, 'design-system-context.md'), doc);
    assert.equal(contract.homes().filter((h) => h.name === 'brand-alpha').length, 1, 'a repo named like a system is one label, not two');
    fs.rmSync(path.join(rootDir, 'brand-alpha'), { recursive: true });
    assert.deepEqual(contract.siblings('brand-alpha').map((h) => h.name), ['brand-alpha', 'brand-beta']);
    assert.equal(contract.layout(null, 'brand-alpha').site, path.join(sys('alpha'), 'site'));
    assert.ok(/holds design systems/.test(contract.create('brand', { library: 'ABCDEFGHIJKL' }).error || ''), 'no document at the top of a repo of systems');
  } finally {
    if (before === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = before;
    fs.rmSync(rootDir, { recursive: true, force: true });
  }
});

test('validatorStates: one library\'s state axis and options by file key; none where it records none or libraries disagree', () => {
  const ctx = { libraries: { A: { tokens: { stateAxis: 'State' }, optionOrder: { State: ['Rest', 'Hover'] } }, B: { tokens: {}, optionOrder: {} } } };
  assert.deepEqual(contract.validatorStates(ctx, 'A'), { axis: 'State', options: ['Rest', 'Hover'] });
  assert.equal(contract.validatorStates(ctx, 'B'), null);
  // (a component with its own axis, or none, beside it: report 1611dec2)
  const own = { libraries: { A: { tokens: { stateAxis: 'State', stateAxes: { Caption: 'States', Tag: null } }, optionOrder: { State: ['Rest', 'Hover'], States: ['Rest'] } }, B: { tokens: { stateAxes: { Chip: 'Phase' } } } } };
  assert.deepEqual(contract.validatorStates(own, 'A'), { axis: 'State', options: ['Rest', 'Hover'], own: { Caption: { axis: 'States', options: ['Rest'] }, Tag: null } });
  assert.deepEqual(contract.validatorStates(own, 'B'), { axis: null, options: null, own: { Chip: { axis: 'Phase', options: null } } });
  assert.equal(contract.validatorStates(ctx), null);
});

test('a project block naming a port outside the bridge range is refused; one inside it reaches the layout', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'port-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "port": 8080 }\n```\n');
  assert.ok(/names port 8080/.test(contract.project(doc).error || ''));
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "port": 9229 }\n```\n');
  assert.equal(contract.project(doc).port, 9229);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the contract editor\'s port: the project block\'s editorPort, else the editor\'s default; a bad one, or the docs site\'s own, is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'editor-port-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "port": 9229 }\n```\n');
  assert.equal(contract.project(doc).editorPort, contract.EDITOR_PORT);
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "port": 9229, "editorPort": 9251 }\n```\n');
  assert.equal(contract.project(doc).editorPort, 9251);
  for (const bad of ['"9251"', '80', '9229', '9231']) {
    fs.writeFileSync(doc, `# x\n\n\`\`\`json project\n{ "name": "X", "port": 9229, "editorPort": ${bad} }\n\`\`\`\n`);
    assert.ok(/names editorPort/.test(contract.project(doc).error || ''), bad);
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a project block naming an unknown publish mode is refused; a known one reaches the layout', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "publish": "everyone" }\n```\n');
  assert.ok(/names publish "everyone"/.test(contract.project(doc).error || ''));
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X", "publish": "password" }\n```\n');
  assert.equal(contract.project(doc).publish, 'password');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X" }\n```\n');
  assert.equal(contract.project(doc).publish, null, 'absent: nothing is published');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('figma-standard rule 11: the default marker legend is the project\'s own settings, not the house markers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'legend-'));
  const doc = path.join(dir, 'design-system-context.md');
  const settings = { libraries: { K: { name: 'Lib', tokens: { statusMarker: '◐', finishedMarker: '●' } } } };
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X" }\n```\n\n```json snapshot-routing\n{ "files": { "library": { "key": "K", "roles": ["components"] } } }\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  const p = contract.project(doc);
  assert.deepEqual([p.markers, p.done], [{ '◐': 'In progress', '●': 'Finished' }, ['●']]);
  assert.equal(contract.status('◐ Slider', p.markers).label, 'In progress');
  fs.writeFileSync(doc, '# x\n\n```json project\n{ "name": "X" }\n```\n');
  assert.deepEqual(contract.project(doc).markers, contract.MARKERS, 'a project with no settings reads the house legend');
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a components folder whose library's settings no context document gives takes the house's, and says so by name", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'house-said-')), home = path.join(root, 'p');
  fs.mkdirSync(path.join(home, 'snapshot', 'components'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'A', roles: ['components'] }, { key: 'B', roles: ['components'] }] } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } } } }\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' }, stray: { file: 'Z' } } }));
  const said = [], was = console.warn;
  console.warn = (...a) => said.push(a.join(' '));
  try {
    const of = contract.librarySettingsFor(path.join(home, 'snapshot', 'components'), root);
    assert.equal(of('chip').stateAxis, 'Mode', "a folder of a routed library takes that library's settings");
    assert.deepEqual(said, []);
    assert.equal(of('stray').stateAxis, 'State', "one the routing does not hold takes the house's");
    assert.ok(said.some((x) => /stray is in no components library/.test(x)), said.join('\n'));
    contract.deriveOptionsFor(path.join(home, 'snapshot', 'components'), root)('stray');
    assert.ok(said.some((x) => /library Z has no components library/.test(x)), said.join('\n'));
    contract.librarySettingsFor(path.join(root, 'loose'), root);
    assert.ok(said.some((x) => /no project's context document stores .*loose/.test(x)), said.join('\n'));
  } finally { console.warn = was; fs.rmSync(root, { recursive: true, force: true }); }
});

// 2026-12-19: a time picker's nested select base, another library's copy the store keeps under `<name> (remote <key>)`,
// was derived with no settings (its index entry has `via`, no `file`), so drawn under the house's: no token names per
// collection, bare var(--field-contextual) where the build declares --layer-level-field-contextual
test("a component the store keeps from another library is derived under the library that placed it: the index's via, else the project's one library", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-settings-')), home = path.join(root, 'p');
  fs.mkdirSync(path.join(home, 'snapshot', 'components'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'A', roles: ['components'] } } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } } } }\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' }, 'base-remote-44a342': { remote: true, key: 'k', via: 'A' }, bare: {} } }));
  const said = [], was = console.warn;
  console.warn = (...a) => said.push(a.join(' '));
  try {
    const of = contract.deriveOptionsFor(path.join(home, 'snapshot', 'components'), root);
    const settings = contract.librarySettingsFor(path.join(home, 'snapshot', 'components'), root);
    assert.equal((of('base-remote-44a342').settings || {}).stateAxis, 'Mode', "a remote recorded via A takes A's settings");
    assert.equal((of('unindexed-remote-0b4ddb').settings || {}).stateAxis, 'Mode', "one the index does not hold takes the project's one library's");
    // an entry naming no file and no remote: both readers take the one library, as they agree on every folder
    assert.deepEqual([(of('bare').settings || {}).stateAxis, settings('bare').stateAxis], ['Mode', 'Mode']);
    assert.deepEqual(said, []);
  } finally { console.warn = was; fs.rmSync(root, { recursive: true, force: true }); }
});

// 2026-12-23: another library's component has no `file` in the index, so its walk's recorded release was lost
test("the release a walk is recorded at is the one of the file that read the component: its own, or the file that placed another library's", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'walked-at-')), home = path.join(root, 'p'), dir = path.join(home, 'snapshot', 'components');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'A', roles: ['components'] } } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": {} } }\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' }, 'base-remote-44a342': { remote: true, key: 'k', via: 'A' }, late: { file: 'B' }, unread: { file: 'C' }, bare: {} } }));
  fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ _meta: { plugin: '0.100.0', sources: { A: { plugin: '0.100.0' }, B: { plugin: '0.140.0' }, C: {} } } }));
  try { assert.deepEqual(['chip', 'base-remote-44a342', 'late', 'unread', 'bare', 'unindexed'].map(contract.walkedAt(dir, root)), ['0.100.0', '0.100.0', '0.140.0', null, null, null]); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// report 205c4d61: the settings a library is read under say where its snapshot holds a variable named as the CSS keyword
test("the settings name a library's own variable called currentColor, in its own spelling, and say nothing where it holds none", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'keyword-settings-')), home = path.join(root, 'p'), dir = path.join(home, 'snapshot', 'components');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'A', roles: ['components'] } } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } } } }\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' } } }));
  const told = (names) => { fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ collections: { helper: { values: { light: Object.fromEntries(names.map((k) => [k, '#ffffff'])) } } } })); return contract.librarySettingsFor(dir, root)('chip').currentColorToken; };
  try {
    assert.equal(told(['Color/Icon', 'CurrentColor']), 'CurrentColor');
    assert.equal(told(['Color/Icon', 'Color/currentColor']), undefined);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// review of the above (2026-12-19): with two libraries of different settings, a remote takes its via's, by both readers;
// a folder the index does not hold has no one library to fall back on, so takes the house's, said
test("a remote placed by the second of two libraries takes that library's settings, and an unindexed folder with two libraries the house's, said", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-two-')), home = path.join(root, 'p');
  fs.mkdirSync(path.join(home, 'snapshot', 'components'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'A', roles: ['components'] }, { key: 'B', roles: ['components'] }] } }) + '\n```\n\n```json audit-settings\n{ "libraries": { "A": { "variants": { "stateAxis": "Mode" } }, "B": { "variants": { "stateAxis": "Status" } } } }\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: 'A' }, 'base-remote-1': { remote: true, key: 'k', via: 'B' } } }));
  const said = [], was = console.warn;
  console.warn = (...a) => said.push(a.join(' '));
  try {
    const of = contract.deriveOptionsFor(path.join(home, 'snapshot', 'components'), root);
    const settings = contract.librarySettingsFor(path.join(home, 'snapshot', 'components'), root);
    assert.deepEqual([(of('base-remote-1').settings || {}).stateAxis, settings('base-remote-1').stateAxis], ['Status', 'Status'], "a remote recorded via B takes B's settings, by both readers");
    assert.deepEqual(said, []);
    assert.equal(of('unindexed-1').settings, undefined, 'with two libraries, a folder the index does not hold has none');
    assert.ok(said.some((x) => /a component the store index names no library of has no components library/.test(x)), said.join('\n'));
    assert.equal(settings('unindexed-1').stateAxis, 'State', "and is read under the house's");
    assert.ok(said.some((x) => /unindexed-1 is in no components library/.test(x)), said.join('\n'));
  } finally { console.warn = was; fs.rmSync(root, { recursive: true, force: true }); }
});

// 2026-12-17: derive held an instance only to its own file's components, while to-code and to-markup place every
// component the store holds; an icon of another routed file was drawn open, its glyph at a point the code never draws
test("an instance of a component another routed file stores is held to it, by delivery and by every writer alike, and another file's placer derived again when it is delivered", async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs'), { checkSpecs } = createRequire(import.meta.url)('./check-specs.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'held-across-')), home = path.join(root, 'p'), was = process.env.TOOLKIT_PROJECTS_ROOT;
  fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'A', roles: ['components'] }, { key: 'B', roles: ['components'] }] } }) + '\n```\n');
  const P = store.paths(path.join(home, 'snapshot'));
  const glyph = (fill) => ({ name: 'Glyph', type: 'VECTOR', x: 2, y: 2, w: 12, h: 12, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: [fill] });
  const icon = (fill) => ({ name: 'Mark', id: '9:9', key: 'kM', page: 'Icons', props: {}, variants: [{ name: 'Mark', type: 'COMPONENT', w: 16, h: 16, children: [glyph(fill)] }] });
  // (the card recolours the mark's glyph: the walk opens the instance and records its layer)
  const card = { name: 'Card', id: '1:1', key: 'kC', page: 'Card', props: {}, variants: [{ name: 'Card', type: 'COMPONENT', w: 40, h: 40, layout: 'HORIZONTAL', children: [{ name: 'Mark', type: 'INSTANCE', instanceOf: 'Mark', instanceOfKey: 'kM', w: 16, h: 16, sizing: 'FIXED/FIXED', children: [glyph('C/red')] }] }] };
  const read = (f) => JSON.parse(fs.readFileSync(path.join(P.components, f, 'contract.json'), 'utf8'));
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    // the card's file first, the mark's not yet stored: drawn open, as nothing holds it
    store.writeLibrary(lib('A', { components: [card] }), P, { ids: ['A'] });
    assert.deepEqual(read('card').open, { mark: ['Mark#kM'] });
    // the mark's file delivered: the card, another file's placer, derived again and held to it
    const r = store.writeLibrary(lib('B', { components: [icon('C/ink')] }), P, { ids: ['B'] });
    assert.ok(r.lines.some((l) => /derived again/.test(l.text) && l.detail.includes('card')), JSON.stringify(r.lines));
    const c = read('card');
    assert.equal(c.open, undefined, `the mark is held, never drawn open: ${JSON.stringify(c.open)}`);
    assert.deepEqual([c.anatomy['mark/glyph'].absolute, c.anatomy['mark/glyph'].constraints, c.anatomy['mark/glyph'].background], [undefined, undefined, 'C/red'], JSON.stringify(c.anatomy));
    assert.deepEqual(checkSpecs(P.components, { contracts: true }).stale, [], 'every writer derives what the deliveries wrote');
    // the card's file delivered again: held by the delivery itself, as every writer holds it
    store.writeLibrary(lib('A', { components: [card] }), P, { ids: ['A'] });
    assert.equal(read('card').open, undefined);
    assert.deepEqual(checkSpecs(P.components, { contracts: true }).stale, [], 'no contract left stale');
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs.rmSync(root, { recursive: true, force: true }); }
});

// review of the above (2026-12-17): what the delivery holds is what the store keeps; only the placers it moves are derived
// again, each logged under its own file; a name two files share is the placer's own file's
test("a delivery holds its instances to what the store keeps, derives again only the placers it moves, logs them under their own file, and a shared name is the placer's file's", async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs'), { checkSpecs } = createRequire(import.meta.url)('./check-specs.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'held-kept-')), home = path.join(root, 'p'), was = process.env.TOOLKIT_PROJECTS_ROOT;
  fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: ['A', 'B', 'C'].map((key) => ({ key, roles: ['components'] })) } }) + '\n```\n');
  const P = store.paths(path.join(home, 'snapshot'));
  const glyph = (fill) => ({ name: 'Glyph', type: 'VECTOR', x: 2, y: 2, w: 12, h: 12, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: [fill] });
  const main = (name, key, id, fill = 'C/ink') => ({ name, id, key, page: 'P', props: {}, variants: [{ name, type: 'COMPONENT', w: 16, h: 16, children: [glyph(fill)] }] });
  const placer = (name, key, id, of, ofKey) => ({ name, id, key, page: 'P', props: {}, variants: [{ name, type: 'COMPONENT', w: 40, h: 40, layout: 'HORIZONTAL', children: [{ name: of, type: 'INSTANCE', instanceOf: of, ...(ofKey && { instanceOfKey: ofKey }), w: 16, h: 16, sizing: 'FIXED/FIXED', children: [glyph('C/red')] }] }] });
  const read = (f) => JSON.parse(fs.readFileSync(path.join(P.components, f, 'contract.json'), 'utf8'));
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    // a name two files share (Dot, in A and B), placed by name alone: the placer's own file's, by delivery and every writer
    store.writeLibrary(lib('B', { components: [main('Dot', 'kDb', '8:8'), main('Mark', 'kM', '9:9')] }), P, { ids: ['B'] });
    store.writeLibrary(lib('A', { components: [placer('Card', 'kC', '1:1', 'Dot'), main('Dot', 'kDa', '2:2')] }), P, { ids: ['A'] });
    assert.equal(read('card').open, undefined, `held to its own file's Dot: ${JSON.stringify(read('card').open)}`);
    assert.deepEqual(checkSpecs(P.components, { contracts: true }).stale, [], 'every writer holds it to the same Dot');
    // a component of the file Figma could not read this time is kept (unreadable): the delivery's placer still holds it
    store.writeLibrary({ ...lib('A', { components: [placer('Card', 'kC', '1:1', 'Dot')] }), unreadable: [{ name: 'Dot', page: 'P', reason: 'x' }] }, P, { ids: ['A'] });
    assert.equal(read('card').open, undefined, `the kept Dot still holds it: ${JSON.stringify(read('card').open)}`);
    assert.deepEqual(checkSpecs(P.components, { contracts: true }).stale, [], 'no contract stale over a kept component');
    // C's Tile places B's Mark, its Row A's Card; a stamp on Row's contract shows whether B's delivery derived it again
    store.writeLibrary(lib('C', { components: [placer('Tile', 'kT', '3:3', 'Mark', 'kM'), placer('Row', 'kR', '4:4', 'Card', 'kC')] }), P, { ids: ['C'] });
    const cardFile = path.join(P.components, 'row', 'contract.json');
    fs.writeFileSync(cardFile, fs.readFileSync(cardFile, 'utf8').replace('"contract": 1', '"contract": 1, "stamp": 1'));
    fs.writeFileSync(path.join(P.components, 'tile', 'contract.json'), '{}\n');
    const r = store.writeLibrary(lib('B', { components: [main('Dot', 'kDb', '8:8'), main('Mark', 'kM', '9:9')] }), P, { ids: ['B'] });
    assert.ok(/"stamp": 1/.test(fs.readFileSync(cardFile, 'utf8')), 'a placer of none of the delivery\'s components is not derived again');
    assert.equal(read('tile').component, 'Tile', 'the placer of its Mark is');
    assert.deepEqual(r.lines.find((l) => /derived again/.test(l.text)).detail, ['tile']);
    const log = JSON.parse(fs.readFileSync(P.changes, 'utf8')).filter((e) => e.because === 'B');
    assert.deepEqual(log.map((e) => [e.file, e.components.changed]), [['C', ['tile']]], 'logged under its own file');
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; fs.rmSync(root, { recursive: true, force: true }); }
});

test("each contract the loader reads carries its own library's settings: a copy spread from it keeps them, two projects' folders of one name each their own, and JSON shows none", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'carried-')), was = process.env.TOOLKIT_PROJECTS_ROOT;
  const home = (label, key, stateAxis) => {
    const h = path.join(root, label, 'figma-design-system');
    fs.mkdirSync(path.join(h, 'snapshot', 'components', 'chip'), { recursive: true });
    fs.writeFileSync(path.join(h, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key, roles: ['components'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify({ libraries: { [key]: { variants: { stateAxis } } } }) + '\n```\n');
    fs.writeFileSync(path.join(h, 'snapshot', 'index.json'), JSON.stringify({ components: { chip: { file: key } } }));
    fs.writeFileSync(path.join(h, 'snapshot', 'components', 'chip', 'contract.json'), JSON.stringify({ contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }));
  };
  home('p', 'A', 'Mode'); home('q', 'B', 'Look');
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    const { contracts } = await import('../component-contract/official.mjs');
    const chip = (label) => contracts(contract.layout(null, label))[0].contract;
    const p = chip('p'), q = chip('q'), copy = { ...p, folder: 'chip' };
    assert.equal(contract.contractSettings(p).stateAxis, 'Mode');
    assert.equal(contract.contractSettings(q).stateAxis, 'Look', "another project's folder of the same name keeps its own");
    assert.equal(contract.contractSettings(copy).stateAxis, 'Mode', "a loader's copy keeps its library's");
    assert.equal(contract.contractSettings(p).stateAxis, 'Mode', '…read after the other project, still its own');
    assert.ok(!JSON.stringify(copy).includes('Mode'), 'no JSON of a contract shows them');
  } finally {
    if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("the plugin is sent a routed file's own settings: its icon pages, its dark modes, its screens' sections; nothing for a file no project routes", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'file-settings-')), home = path.join(root, 'p');
  fs.mkdirSync(home, { recursive: true });
  const settings = { libraries: { T: { tokens: { modes: { Colour: { colorScheme: { light: 'White', dark: 'Ink' } } } } }, C: { pages: { iconPages: '^Glyphs$' } } } };
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'T', roles: ['tokens'] }, { key: 'C', roles: ['components'] }], screens: [{ key: 'S' }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  try {
    const { list } = contract.projects(root);
    const c = contract.fileSettings(list, ['C']);
    assert.equal(c.iconPages, '^Glyphs$');
    assert.deepEqual(c.darkModes, { Colour: 'Ink' }, "the tokens library's dark mode, as the token build reads it");
    assert.ok(!('graphicPages' in c), 'unsaid, not sent: the plugin reads the name and says it guessed');
    const s = contract.fileSettings(list, ['S']);
    assert.ok(!('dividerPage' in s) && !('screenSectionMember' in s), "unsaid, a screens file's sections are left to the plugin's own rule");
    assert.deepEqual(contract.fileSettings(list, ['Q']), {});
    // a project's own divider, set on its tokens library: a screens file takes it, its project's settings
    const at = (doc) => { fs.writeFileSync(path.join(home, 'design-system-context.md'), doc); return contract.projects(root).list; };
    const doc = fs.readFileSync(path.join(home, 'design-system-context.md'), 'utf8');
    const own = JSON.parse(JSON.stringify(settings)); own.libraries.T.pages = { dividerPage: '^=+$' };
    const withOwn = (x) => doc.replace(/```json audit-settings\n[\s\S]*?\n```/, '```json audit-settings\n' + JSON.stringify(x) + '\n```');
    assert.equal(contract.fileSettings(at(withOwn(own)), ['S']).dividerPage, '^=+$', "a screens file's divider is its project's, set on the tokens library");
    own.libraries.T.pages = { dividerPage: '^(=+$' };
    assert.throws(() => contract.fileSettings(at(withOwn(own)), ['S']), /pages\.dividerPage .* is no regular expression/, 'a pattern that is none is refused by its name');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('snapshot-standard 17: the routing block gives each library its roles, and the audit reads them from there', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roles-'));
  const doc = path.join(dir, 'design-system-context.md');
  const write = (files, settings = { libraries: {} }) => fs.writeFileSync(doc, '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files }) + '\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  write({ library: [{ key: 'T', roles: ['tokens'] }, { key: 'C', roles: ['components'] }, { key: 'I', roles: ['icons'] }, { key: 'X' }] });
  const ctx = contract.auditContext(doc);
  assert.deepEqual(Object.keys(ctx.libraries), ['C'], 'only a components library is scanned');
  assert.equal(ctx.libraries.C.sourceLibrary, 'T', 'its variable source is the tokens library, never written by hand');
  assert.deepEqual(contract.auditRecords({ audit: dir, doc, files: { library: [{ key: 'T' }, { key: 'C' }, { key: 'I' }, { key: 'X' }] } }).map((r) => r.key), ['T', 'C', 'I'], 'every library with a role has a record; one without has none');
  write({ library: [{ key: 'C', roles: ['tokens', 'components'] }] }, { libraries: { Z: { name: 'Stray' } } });
  const stray = contract.auditContext(doc);
  assert.ok(!stray.ok && stray.errors.some((e) => /names Z/.test(e)), 'settings for a library the routing block does not route are an error');
  assert.equal(stray.libraries.C.sourceLibrary, 'C', 'a library that is its own variable source says so with two roles');
  write({ library: [{ key: 'A', roles: ['tokens'] }, { key: 'B', roles: ['tokens'] }, { key: 'C', roles: ['logo'] }] });
  const bad = contract.auditContext(doc).errors;
  assert.ok(bad.some((e) => /both have the role "tokens"/.test(e)) && bad.some((e) => /roles must be a list/.test(e)), bad.join('; '));
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a setting a tool sets is written into its library alone, the rest of the document untouched', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'set-library-'));
  const doc = path.join(dir, 'design-system-context.md');
  fs.writeFileSync(doc, '# x\n\nProse stays.\n\n```json audit-settings\n' + JSON.stringify({ libraries: { A: { name: 'A' }, B: { name: 'B' } } }) + '\n```\n');
  contract.setLibrary(doc, 'A', (lib) => { lib.draw = { scratch: 'abcdefghij12' }; });
  const md = fs.readFileSync(doc, 'utf8');
  const s = JSON.parse(contract.fenced(md, 'audit-settings'));
  assert.deepEqual(s.libraries, { A: { name: 'A', draw: { scratch: 'abcdefghij12' } }, B: { name: 'B' } });
  assert.ok(md.includes('Prose stays.'));
  fs.writeFileSync(doc, '# x\n');
  assert.throws(() => contract.setLibrary(doc, 'A', () => {}), /no audit-settings block/, 'a document with no settings block is said, never invented');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the pinned check reads the routed screens file, not the first one stored (a project moved to a fresh file)', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const { routedScreens } = req('./deliver.cjs'), contract = req('./projects.cjs');
  const index = { screens: { OLDID: { version: { id: 'old' } }, NEWID: { version: { id: 'new' } } } };
  assert.equal(routedScreens(index, { files: { screens: { key: 'NEWKEY', id: 'NEWID' } } }, contract).version.id, 'new');
  assert.equal(routedScreens(index, { files: { screens: { key: 'NONE' } } }, contract), null);
});

test('a project made from a library key is one every tool reads, and a taken label or key is refused', () => {
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-create-'));
  process.env.TOOLKIT_PROJECTS_ROOT = tmp;
  try {
    const KEY = 'NEWKEY0123456789';
    const made = contract.create('qorvane', { library: KEY, id: 'doc-qorvane-1' });
    assert.ok(made.doc && fs.existsSync(made.doc), 'its context document is written');
    const where = contract.layout(null, 'qorvane');
    assert.ok(!where.error, where.error);
    assert.equal(where.figmaKey, KEY, 'its library is the one named');
    assert.equal(contract.route(contract.projects().list, 'library', 'doc-qorvane-1').project.name, 'qorvane', 'and a snapshot of it routes there by the id the plugin stamps');
    assert.ok(contract.auditContext(made.doc).libraries[KEY], 'its settings have the library\'s entry to write to');
    assert.ok(contract.rulingsDocOf(made.doc).endsWith('decisions.md') && contract.appendRuling(fs.readFileSync(contract.rulingsDocOf(made.doc), 'utf8'), 'First', 'Button', '2026-12-04'), 'and its decisions.md beside it, whose log takes the first ruling');
    assert.match(contract.create('qorvane', { library: 'OTHERKEY012345', id: 'doc-2' }).error, /home already/);
    assert.match(contract.create('other', { library: KEY, id: 'doc-2' }).error, /qorvane already claims/);
    assert.match(contract.create('other', { library: 'OTHERKEY012345', id: 'doc-qorvane-1' }).error, /qorvane already claims/);
    assert.match(contract.create('Bad Label', { library: KEY, id: 'doc-2' }).error, /lower case/);
    // (a label the toolkit's own files use would turn their no-project-named check red for every land: PS1)
    assert.match(contract.create('snapshot', { library: 'OTHERKEY012345', id: 'doc-3', toolkit: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..') }).error, /a word the toolkit's own files use/);
    assert.ok(!/a word the toolkit/.test(contract.create('snapshot', { library: 'OTHERKEY012346', id: 'doc-4' }).error || ''), '…never under a temp root, a test\'s, which no land reads');
    assert.match(contract.create('fine', { library: 'figma.com', id: 'doc-2' }).error, /not a Figma file key/);
    assert.match(contract.create('fine', { library: 'OTHERKEY012345', id: 'not an id!' }).error, /not a file id/);
    // the toolkit's own folder, reached through a link to the folder it sits in
    const main = contract.mainOf(path.resolve(HERE, '../..')); // any worktree's main checkout, by projects.cjs's one rule
    const link = path.join(tmp, 'beside-the-toolkit');
    fs.symlinkSync(path.dirname(main), link);
    process.env.TOOLKIT_PROJECTS_ROOT = link;
    // no id, so the key stands for it: the folder check stops it before anything is written
    assert.match(contract.create(path.basename(main), { library: 'OTHERKEY012345' }).error, /toolkit's own folder/);
    process.env.TOOLKIT_PROJECTS_ROOT = tmp;
    fs.unlinkSync(link);
    // a project whose routing cannot be read may claim the file: nothing is made until it can be
    const broken = path.join(process.env.TOOLKIT_PROJECTS_ROOT, 'broken', 'figma-design-system');
    fs.mkdirSync(broken, { recursive: true });
    fs.writeFileSync(path.join(broken, 'design-system-context.md'), '```json snapshot-routing\n{ not json\n```\n');
    assert.match(contract.create('fine', { library: 'OTHERKEY012345', id: 'doc-2' }).error, /cannot be read/);
    assert.ok(!fs.existsSync(path.join(process.env.TOOLKIT_PROJECTS_ROOT, 'fine')), 'and no home is begun');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
    if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
  }
});

test('a module that fails to load is answered, and the router stays up for the next snapshot', async () => {
  // a copy of the tools it loads, so the one being "edited" is not the toolkit's own
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'router-copy-'));
  for (const d of ['snapshot', 'shared', 'component-contract']) fs.cpSync(path.join(HERE, '..', d), path.join(copy, 'tools', d), { recursive: true, filter: notBuilt });
  const { projectsDir } = two();
  const port = await freePort();
  const server = spawn('node', [path.join(copy, 'tools', 'snapshot', 'router.mjs'), '--projects', projectsDir, '--port', String(port)], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SNAPSHOT_QUIET: '1', TOOLKIT_PAIRING: PAIRING } });
  try {
    await new Promise((done, fail) => { let b = ''; server.stdout.on('data', (c) => { b += c; if (b.includes('In Figma')) done(); }); setTimeout(() => fail(new Error(b)), 8000); });
    const store = path.join(copy, 'tools', 'snapshot', 'projects.cjs');
    const was = fs.readFileSync(store, 'utf8');
    fs.appendFileSync(store, '\nthis is not javascript(\n');
    const at = `http://127.0.0.1:${port}`;
    assert.equal((await fetch(`${at}${paired('/library')}`, { method: 'POST', body: JSON.stringify(lib('IDB')) })).status, 500, 'a post is answered');
    assert.equal((await fetch(at)).status, 500, 'and so is the plugin\'s question');
    fs.writeFileSync(store, was);
    assert.equal((await fetch(at)).status, 200, 'and the router is still there once the module loads');
  } finally { server.kill(); fs.rmSync(copy, { recursive: true, force: true }); }
});

test('an icon is stored with its attributes sorted, so the app and the cloud write the same file', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const app = '<svg width="16" height="16" fill="none">\n<path d="M0 0" fill-rule="evenodd" fill="#123456"/>\n</svg>';
  const cloud = '<svg width="16" height="16" fill="none">\n<path fill-rule="evenodd" fill="#123456" d="M0 0"/>\n</svg>';
  assert.equal(store.attrsOrdered(app), store.attrsOrdered(cloud));
  assert.equal(store.attrsOrdered(app), '<svg fill="none" height="16" width="16">\n<path d="M0 0" fill-rule="evenodd" fill="#123456"/>\n</svg>');
});

test('a moved projects root whose context document still names a repo outside it is refused, never read through to the original', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'root-guard-'));
  const doc = path.join(dir, 'p', 'figma-design-system', 'design-system-context.md');
  fs.mkdirSync(path.dirname(doc), { recursive: true });
  const write = (repo) => fs.writeFileSync(doc, '```json snapshot-routing\n' + JSON.stringify({ repo, files: { library: { key: 'k', id: 'i' } } }) + '\n```\n');
  const was = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = dir;
  try {
    const orig = path.join(dir, '..', path.basename(dir) + '-original', 'p');
    fs.mkdirSync(path.join(orig, 'figma-design-system'), { recursive: true });
    fs.writeFileSync(path.join(orig, 'figma-design-system', 'design-system-context.md'), '');
    write(orig);
    assert.match(contract.routing(doc).error || '', /outside TOOLKIT_PROJECTS_ROOT/);
    fs.rmSync(path.join(orig, 'figma-design-system', 'design-system-context.md'));
    fs.mkdirSync(path.join(orig, 'figma-design-system', 'web'));
    fs.writeFileSync(path.join(orig, 'figma-design-system', 'web', 'design-system-context.md'), '');
    assert.match(contract.routing(doc).error || '', /outside TOOLKIT_PROJECTS_ROOT/, 'an original holding several design systems too');
    write(path.join(dir, '..', 'plain-code-repo'));
    assert.equal(contract.routing(doc).error, undefined, 'a code repo kept outside the root is read');
    fs.rmSync(path.dirname(orig), { recursive: true, force: true });
    write(path.join(dir, 'p'));
    assert.equal(contract.routing(doc).repo, path.join(dir, 'p'), 'a repo inside the moved root is read');
  } finally {
    if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// 2026-11-23: snapshot 0.83.0 says each layer's place among all its parent's children (`index`). The first snapshot to
// carry it, and a hidden layer added later, move it with nothing drawn changed: no screen is edited, the release a
// screens file is pinned to does not move, and no component is counted changed (its file is still rewritten).
test('a layer\'s place among its parent\'s children (index) edits no screen and changes no component', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'index-'));
  try {
    const P = { ...store.paths(dir), screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
    const tree = (index) => ({ name: '<S> 1-1 - List', type: 'FRAME', w: 100, children: [{ name: 'Row', type: 'FRAME', w: 100, h: 10, x: 0, y: 0, ...(index == null ? {} : { index }) }] });
    const post = (index) => store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: tree(index) }] }, P);
    post();
    const at = JSON.parse(fs.readFileSync(P.index, 'utf8')).screens.A;
    const r = post(2);
    assert.equal(r.lines.find((l) => l.label === 'changed').text, 'none since the last snapshot', JSON.stringify(r.lines));
    assert.deepEqual(JSON.parse(fs.readFileSync(P.index, 'utf8')).screens.A.hash, at.hash, 'the pinned release does not move');
    const chip = (index) => ({ name: 'Chip', id: '1:1', page: 'A', props: { Size: ['sm'] }, variants: [{ name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10, children: [{ name: 'Label', type: 'TEXT', text: 'x', w: 5, h: 5, ...(index == null ? {} : { index }) }] }] });
    store.writeLibrary(lib('L', { components: [chip()] }), P);
    const w = store.writeLibrary(lib('L', { components: [chip(1)] }), P);
    assert.equal(w.lines.find((l) => l.label === 'components').text, 'none changed', JSON.stringify(w.lines));
    assert.ok(fs.readFileSync(path.join(P.components, 'chip', 'figma.json'), 'utf8').includes('"index"'), 'the file is still written with it');
    const moved = store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: { ...tree(3), children: [{ ...tree(3).children[0], w: 90, fills: ['Red'] }] } }] }, P);
    assert.notEqual(moved.lines.find((l) => l.label === 'changed').text, 'none since the last snapshot', 'a change beside it is still one');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('lastEdit reads the newest version, autosaves included, and says why a file cannot be read', async () => {
  const { createRequire } = await import('node:module');
  const { lastEdit } = createRequire(import.meta.url)('./version.cjs');
  const saved = globalThis.fetch;
  try {
    let asked = '';
    globalThis.fetch = async (url) => { asked = String(url); return { json: async () => ({ versions: [{ created_at: '2026-11-23T18:00:00Z', label: null }] }) }; };
    assert.equal(await lastEdit('K', 't'), '2026-11-23T18:00:00Z');
    assert.match(asked, /\/v1\/files\/K\/versions\?page_size=1$/, 'one version is enough');
    globalThis.fetch = async () => ({ json: async () => ({ versions: [] }) });
    assert.equal(await lastEdit('K', 't'), null, 'no versions: no date, not an error');
    globalThis.fetch = async () => ({ json: async () => ({ status: 404, err: 'Not found' }) });
    await assert.rejects(lastEdit('K', 't'), /account cannot open the file/);
  } finally { globalThis.fetch = saved; }
});

// 2026-11-23: snapshot 0.85.0 and 0.86.0 record a vector's outline and paths. The first snapshot to carry them, against
// a stored one that records none, changes no component and edits no screen; an outline that then changes is a change.
test('a vector\'s outline and paths first recorded change no component and edit no screen; a new outline later does', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'outline-'));
  try {
    const P = { ...store.paths(dir), screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
    const dot = (outline) => ({ name: 'Dot', type: 'VECTOR', w: 8, h: 8, x: 0, y: 0, ...(outline ? { outline, paths: [{ windingRule: 'NONE', data: `M 8 4 Z ${outline}` }] } : {}) });
    const chip = (outline) => ({ name: 'Chip', id: '1:1', page: 'A', props: { Size: ['sm'] }, variants: [{ name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10, children: [dot(outline)] }] });
    store.writeLibrary(lib('L', { components: [chip()] }), P);
    const w = store.writeLibrary(lib('L', { components: [chip('a1b2c3d4')] }), P);
    assert.equal(w.lines.find((l) => l.label === 'components').text, 'none changed', JSON.stringify(w.lines));
    assert.deepEqual(store.diff({ tokens: lib('L').tokens, specs: { chip: chip() } }, { tokens: lib('L').tokens, specs: { chip: chip('a1b2c3d4') } }).components.changed, [], 'nor does the change log');
    const again = store.writeLibrary(lib('L', { components: [chip('b2c3d4e5')] }), P);
    assert.notEqual(again.lines.find((l) => l.label === 'components').text, 'none changed', 'a new outline is a change');
    const tree = (outline) => ({ name: '<S> 1-1 - List', type: 'FRAME', w: 100, children: [dot(outline)] });
    const post = (outline) => store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: tree(outline) }] }, P);
    post();
    assert.equal(post('a1b2c3d4').lines.find((l) => l.label === 'changed').text, 'none since the last snapshot');
    assert.notEqual(post('b2c3d4e5').lines.find((l) => l.label === 'changed').text, 'none since the last snapshot', 'a new outline edits the screen');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// 2026-12-23: snapshot 0.153.0 records each instance's property types, the values of two properties of one name, and how
// many variants another library's set has. That count is the other library's, so it never changes this one's component.
test('an instance\'s property types first recorded change no component and edit no screen; a value that then moves does, another library\'s count never', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prop-types-'));
  try {
    const P = { ...store.paths(dir), screens: path.join(dir, 'screens'), index: path.join(dir, 'index.json'), logs: null };
    const icon = (shown, count) => ({ name: 'Icon', type: 'INSTANCE', w: 8, h: 8, x: 0, y: 0, instanceOf: 'Icon', instanceOfKey: 'k-icon', props: { Mark: 'star' },
      ...(count && { propTypes: { 'Mark#1:1': 'BOOLEAN', 'Mark#1:2': 'INSTANCE_SWAP' }, propValues: { 'Mark#1:1': shown, 'Mark#1:2': { name: 'star', key: 'k-star' } }, instanceOfVariants: count }) });
    const chip = (...a) => ({ name: 'Chip', id: '1:1', page: 'A', props: { Size: ['sm'] }, variants: [{ name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10, children: [icon(...a)] }] });
    const wrote = (...a) => store.writeLibrary(lib('L', { components: [chip(...a)] }), P).lines.find((l) => l.label === 'components').text;
    const logged = (a, b) => store.diff({ tokens: lib('L').tokens, specs: { chip: chip(...a) } }, { tokens: lib('L').tokens, specs: { chip: chip(...b) } }).components.changed;
    const post = (...a) => store.writeScreens({ _meta: { fileId: 'A' }, screens: [{ section: 'S', page: 'P', frame: '<S> 1-1 - List', id: '1:1', devStatus: { type: 'READY_FOR_DEV' }, tree: { name: '<S> 1-1 - List', type: 'FRAME', w: 100, children: [icon(...a)] } }] }, P).lines.find((l) => l.label === 'changed').text;
    wrote(); post();
    assert.equal(wrote(true, 3), 'none changed', 'the types arrive');
    assert.deepEqual(logged([], [true, 3]), [], 'nor does the change log say so');
    assert.equal(post(true, 3), 'none since the last snapshot');
    assert.equal(wrote(true, 5), 'none changed', 'the other library gained two variants');
    assert.deepEqual(logged([true, 3], [true, 5]), []);
    assert.equal(post(true, 5), 'none since the last snapshot');
    assert.notEqual(wrote(false, 5), 'none changed', 'the boolean of the two moved');
    assert.deepEqual(logged([true, 5], [false, 5]), ['chip']);
    assert.notEqual(post(false, 5), 'none since the last snapshot');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a round trip\'s drawing page is never the library\'s: its components and frames are dropped on every post, the page named by the one rule the drawing uses', async () => {
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const store = req('./store.cjs'), { drawnPage } = req('./payload.cjs');
  const { drawingPage } = await import('../component-contract/to-figma.mjs');
  const page = drawingPage('Checkbox', true);
  assert.ok(drawnPage(page) && !drawnPage(drawingPage('Checkbox', false)) && !drawnPage('Checkbox'), 'the drawing\'s page is what the store drops, and only it');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-'));
  try {
    const P = store.paths(dir);
    const v = { name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10 };
    const r = store.writeLibrary(lib('L', { components: [{ name: 'Checkbox', id: '1:1', page: 'Checkbox', props: { Size: ['sm'] }, variants: [v] }, { name: `${page}/Checkbox`, id: '2:2', page, props: { Size: ['sm'] }, variants: [v] }] }), P);
    assert.deepEqual(fs.readdirSync(P.components), ['checkbox'], 'only the library\'s own component is written');
    assert.ok(!Object.values(JSON.parse(fs.readFileSync(P.index, 'utf8')).components).some((e) => e.page === page), 'nor indexed');
    assert.ok(r.lines.some((l) => l.label === 'passed over' && /1 component/.test(l.text)), 'and the drop is said');
    const frame = (pg, name, id) => ({ section: null, page: pg, frame: name, id, devStatus: { type: 'READY_FOR_DEV' }, tree: { name, type: 'FRAME', w: 100 } });
    store.writeScreens({ _meta: { fileId: 'S' }, screens: [frame('Login', '<Login> 1-1 - Login', 'a'), frame(page, '<Checkbox> 1-1 - Checkbox', 'b')] }, P);
    assert.deepEqual(fs.readdirSync(P.screens), ['login--login'], 'a screens post drops the drawing page\'s frames too');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a stored component Figma could not read this time is kept as the last snapshot left it: spec, contract, index entry, no removal', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unreadable-kept-'));
  try {
    const P = store.paths(dir);
    const v = { name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10 };
    const comp = (name, id, page) => ({ name, id, page, props: { Size: ['sm'] }, variants: [v] });
    store.writeLibrary(lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox'), comp('Card', '2:2', 'Cards'), comp('Badge', '3:3', 'Badge')] }), P);
    const folder = Object.entries(JSON.parse(fs.readFileSync(P.index, 'utf8')).components).find(([, e]) => e.name === 'Card')[0];
    const spec = fs.readFileSync(path.join(P.components, folder, 'figma.json'), 'utf8');
    const contract = fs.readFileSync(path.join(P.components, folder, 'contract.json'), 'utf8');
    // Card's and Badge's sets in error, each named with its page, as the walk names every set it leaves out
    const r = store.writeLibrary({ ...lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox')] }), unreadable: [{ name: 'Card', page: 'Cards', reason: 'in get_componentPropertyDefinitions: Component set has existing errors' }, { name: 'Badge', page: 'Badge', reason: 'x' }, { name: 'Gone', page: 'Cards', reason: 'x' }] }, P);
    assert.equal(fs.readFileSync(path.join(P.components, folder, 'figma.json'), 'utf8'), spec, 'its spec stays as it was');
    assert.equal(fs.readFileSync(path.join(P.components, folder, 'contract.json'), 'utf8'), contract, 'and its contract');
    const names = Object.values(JSON.parse(fs.readFileSync(P.index, 'utf8')).components).map((e) => e.name).sort();
    assert.deepEqual(names, ['Badge', 'Card', 'Checkbox'], 'the index keeps both');
    const log = fs.existsSync(P.changes) ? fs.readFileSync(P.changes, 'utf8') : '';
    assert.ok(!/component-removed/.test(log), `the change log holds no component-removed: ${log.slice(-400)}`);
    const grade = r.lines.find((l) => l.label === 'grade');
    assert.ok(!grade.detail.some((d) => /removed from the library/.test(d)), `nor does the grade: ${grade.text} ${grade.detail.join(' | ')}`);
    const said = r.lines.find((l) => l.label === 'components').detail;
    assert.ok(said.some((d) => d.startsWith(folder) && /kept from the last snapshot — Figma could not read it/.test(d)), `the keep is said: ${said.join(' | ')}`);
    // the same name on another page is another set: not held by this one's error
    const r2 = store.writeLibrary({ ...lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox')] }), unreadable: [{ name: 'Card', page: 'Elsewhere', reason: 'x' }] }, P);
    assert.ok(!fs.existsSync(path.join(P.components, folder)), 'a set unreadable on another page holds nothing here');
    assert.ok(r2.lines.find((l) => l.label === 'grade').detail.some((d) => /removed from the library/.test(d)), 'and its removal is graded as one');
    // a layer's read, or another library's component left bare, is said with no page: it names no set of this file, so a
    // component of that name the file no longer has is pruned as any other
    const r3 = store.writeLibrary({ ...lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox'), comp('Card', '2:2', 'Cards'), comp('Badge', '3:3', 'Badge')] }) }, P) && store.writeLibrary({ ...lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox'), comp('Card', '2:2', 'Cards')] }), unreadable: [{ name: 'Badge', reason: "another library's component left bare" }] }, P);
    assert.deepEqual(Object.values(JSON.parse(fs.readFileSync(P.index, 'utf8')).components).map((e) => e.name).sort(), ['Card', 'Checkbox'], 'a layer read refused under its name keeps no removed component');
    assert.ok(r3.lines.find((l) => l.label === 'grade').detail.some((d) => /removed from the library/.test(d)), 'and the removal is graded');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a stored spec the index does not list is kept when Figma could not read it, matched by the Figma name its spec records', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unreadable-spec-'));
  try {
    const P = store.paths(dir);
    const v = { name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10 };
    const comp = (name, id, page) => ({ name, id, page, props: { Size: ['sm'] }, variants: [v] });
    store.writeLibrary(lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox'), comp('Utilities/_Gesture', '2:2', 'Utilities')] }), P);
    const index = JSON.parse(fs.readFileSync(P.index, 'utf8'));
    const folder = Object.entries(index.components).find(([, e]) => /_Gesture/.test(e.name))[0];
    delete index.components[folder];
    fs.writeFileSync(P.index, JSON.stringify(index, null, 2));
    const spec = fs.readFileSync(path.join(P.components, folder, 'figma.json'), 'utf8');
    const r = store.writeLibrary({ ...lib('L', { components: [comp('Checkbox', '1:1', 'Checkbox')] }), unreadable: [{ name: '_Gesture', page: 'Utilities', reason: 'in get_componentPropertyDefinitions: Component set has existing errors' }] }, P);
    assert.equal(fs.readFileSync(path.join(P.components, folder, 'figma.json'), 'utf8'), spec, 'its spec stays as it was');
    const grade = r.lines.find((l) => l.label === 'grade');
    assert.ok(!grade.detail.some((d) => /removed from the library/.test(d)), `no removal graded: ${grade.detail.join(' | ')}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a drawing a store already holds is pruned as no library change, and a drawing\'s preview and unreadable set are passed over too', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const { drawingPage } = await import('../component-contract/to-figma.mjs');
  const page = drawingPage('Checkbox', true), name = `${page}/Checkbox`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-held-'));
  try {
    const P = store.paths(dir);
    const v = { name: 'Size=sm', type: 'COMPONENT', w: 10, h: 10 };
    const own = { name: 'Checkbox', id: '1:1', page: 'Checkbox', props: { Size: ['sm'] }, variants: [v] };
    const drawn = { name, id: '2:2', page: 'Checkbox', props: { Size: ['sm'] }, variants: [v] };
    store.writeLibrary(lib('L', { components: [own, drawn] }), P);
    // a store written before the rule: the drawing held under its drawing page
    const folder = fs.readdirSync(P.components).find((d) => d !== 'checkbox');
    const f = path.join(P.components, folder, 'figma.json');
    fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), page }));
    const index = JSON.parse(fs.readFileSync(P.index, 'utf8')); index.components[folder].page = page; fs.writeFileSync(P.index, JSON.stringify(index));
    const png = Buffer.from('x').toString('base64');
    const r = store.writeLibrary({ ...lib('L', { components: [own, { ...drawn, page }] }), previews: [{ name: 'Checkbox', w: 1, h: 1, png }, { name, w: 1, h: 1, png }], unreadable: [{ name: 'Broken', page, reason: 'x' }] }, P);
    assert.deepEqual(fs.readdirSync(P.components), ['checkbox'], 'the held drawing is pruned');
    const grade = r.lines.find((l) => l.label === 'grade');
    assert.ok(!grade.detail.some((d) => /removed from the library/.test(d)), `its prune grades no removal: ${grade.text} ${grade.detail.join(' | ')}`);
    assert.ok(!r.lines.some((l) => l.detail.some((d) => /no longer in the library/.test(d))), 'nor is it said to have left the library');
    assert.deepEqual(fs.readdirSync(P.previews), ['checkbox.png'], 'only the library\'s preview is written');
    assert.ok(!r.lines.some((l) => l.label === 'warning' && /could not read/.test(l.text)), 'a drawing Figma could not read is no warning');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('pointer states and the focus state derive from pseudoClasses, the one owner, unless a project sets them', () => {
  const house = JSON.parse(JSON.stringify(contract.flatSettings({ variants: { pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } }, {})));
  assert.deepStrictEqual(house.pointerStates, ['Focus', 'Hover']);
  assert.strictEqual(house.focusState, 'Focus');
  const own = contract.flatSettings({ variants: { pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } }, { variants: { pseudoClasses: { Kept: ':focus-visible', Held: ':hover' }, pointerStates: ['Held'] } });
  assert.deepStrictEqual(own.pointerStates, ['Held'], 'a project that names its pointer states keeps them');
  assert.strictEqual(own.focusState, 'Kept', "the project's own :focus-visible state is its focus state");
});

test('a pointer state the library lists with no pseudo-class to draw it is said, never mapped by its name', () => {
  const said = [], was = console.warn;
  console.warn = (...a) => said.push(a.join(' '));
  let t;
  try { t = contract.flatSettings({ variants: { pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } }, { variants: { pseudoClasses: { Focus: ':focus-visible', Hover: ':hover', Press: ':active' }, pointerStates: ['Hover', 'pressed', 'focused-ring'] } }); } finally { console.warn = was; }
  // (said by the audit's reader, auditContext, never on every settings load: a tool's one-line error stays one line)
  assert.deepStrictEqual(said, [], 'flatSettings itself says nothing');
  assert.deepStrictEqual(contract.undrawnPointerStates(t), ['pressed', 'focused-ring'], 'one the settings draw is not listed');
});

test('a state value ruled for one component is its own: a press in one, held in another, the library\'s map elsewhere', () => {
  const src = 'https://example.com/x.scss#L1', rule = (pseudo) => ({ 'State=Active': { pseudo, source: src } });
  const t = contract.flatSettings({ variants: { stateAxis: 'State', pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } }, { variants: { stateValues: { Button: rule(':active'), 'Menu item': rule(null) } } });
  const made = (component, figmaValues = ['Enabled', 'Hover', 'Active']) => ({ component, props: { state: { type: 'enum', role: 'interaction', values: figmaValues.map((v) => v.toLowerCase()), figmaValues, pointer: ['hover'] } } });
  const at = (c, s = t) => { const r = contract.recordSettings(c, s); return [r.props.state.pointer, contract.contractSettings(r).pseudoClasses.Active]; };
  assert.deepStrictEqual(at(made('Button')), [['hover', 'active'], ':active']);
  assert.deepStrictEqual(at(made('Menu item')), [['hover'], undefined]);
  assert.deepStrictEqual(at(made('Link')), [['hover'], undefined], 'one left out keeps the library\'s map');
  const wide = { ...t, pseudoClasses: { ...t.pseudoClasses, Active: ':active' }, pointerStates: [...t.pointerStates, 'Active'] };
  assert.deepStrictEqual(at(made('Menu item'), wide), [['hover'], undefined], 'held beats the library\'s own entry');
  assert.strictEqual(contract.componentSettings(t, 'Button'), contract.componentSettings(t, 'Button'), 'one object per component');
  const held = contract.recordSettings(made('Menu item'), t);
  assert.deepStrictEqual(contract.heldStates(held), ['active']);
  const all = (o = {}) => ['Button', 'Menu item'].filter((n) => n !== o.gone).map((n) => [made(n, o.values), o.t || t]);
  assert.deepStrictEqual(contract.stateValuesRefused(all()), []);
  assert.match(contract.stateValuesRefused(all({ gone: 'Menu item' })).join(), /Menu item: the design has no such component/);
  assert.match(contract.stateValuesRefused(all({ values: ['Enabled', 'Pressed'] })).join(), /Button, State=Active: the design has no such value \(Enabled, Pressed\)/);
  const bad = (x) => contract.stateValuesRefused(all({ t: { ...t, stateValues: { Button: x } } })).join();
  assert.match(bad({ 'Mood=Active': { pseudo: ':active', source: src } }), /names no value of its state axis, State/);
  assert.match(bad({ 'State=Active': { pseudo: 'active', source: src } }), /pseudo is one pseudo-class/);
  assert.match(bad({ 'State=Active': { pseudo: ':active' } }), /says no source/);
  // (a value of two halves, a pointer state and an attribute the product holds: each says its own source)
  const both = (source, attribute = '[aria-expanded="true"]') => bad({ 'State=Active': { pseudo: ':hover', attribute, source } });
  assert.strictEqual(both({ pseudo: src, attribute: src }).includes('Button, State=Active'), false);
  assert.match(both(src), /Button, State=Active: says no source for its pseudo, for its attribute/);
  assert.match(both({ pseudo: src }), /says no source for its attribute/);
  assert.match(both({ attribute: src }), /says no source for its pseudo/);
  assert.match(both({ pseudo: src, attribute: src }, 'aria-expanded'), /attribute is one attribute selector/);
  assert.match(both({ pseudo: src, attribute: src }, '[a="b"], .c'), /attribute is one attribute selector/);
  // (a ruling that is no object, a pseudo-class CSS has not (css-values.json, mdn-data's), a field nothing reads: refused in words)
  for (const x of [null, ':hover', [], 3]) {
    assert.match(bad({ 'State=Active': x }), /Button, State=Active: a ruling is an object/);
    assert.match(bad(x), /Button: its rulings are an object/);
    assert.match(contract.stateValuesRefused(all({ t: { ...t, stateValues: x } })).join(), x === null ? /^$/ : /not an object/);
    assert.throws(() => contract.recordSettings(made('Button'), { ...t, stateValues: { Button: { 'State=Active': x } } }), /audit-settings variants\.stateValues: Button, State=Active: a ruling is an object/);
  }
  for (const pseudo of [':hoverr', [':hover'], '::before', ':not()', undefined]) assert.match(bad({ 'State=Active': { pseudo, source: src } }), /pseudo is one pseudo-class/, String(pseudo));
  assert.match(bad({ 'State=Active': { pseudo: ':active', source: src, atribute: '[a]' } }), /atribute: no field of a ruling/);
});

test("a component's own state axis (variants.stateAxes) is the one its rulings, its settings and its refusals are read by", () => {
  const src = 'https://example.com/x.scss#L1', off = { pseudo: null, source: src };
  const set = (variants) => contract.flatSettings({ variants: { stateAxis: 'state', disabledAxis: 'Off', pseudoClasses: { Hover: ':hover' } } }, { variants });
  const made = (component, figma) => ({ component, props: { state: { type: 'enum', figma, role: 'interaction', values: ['rest', 'hover', 'gone'], figmaValues: ['Rest', 'Hover', 'Gone'], pointer: ['hover'] } } });
  const t = set({ stateAxes: { Caption: 'States', Tag: 'State' }, stateValues: { Caption: { 'States=Gone': off }, Tag: { 'State=Gone': { pseudo: ':active', source: src } } } });
  const all = [[made('Caption', 'States'), t], [made('Tag', 'State'), t], [made('Card', 'state'), t]];
  assert.deepStrictEqual(contract.stateValuesRefused(all), []);
  assert.deepStrictEqual(contract.stateAxesRefused(all), []);
  assert.deepStrictEqual(all.map(([c, s]) => { const r = contract.recordSettings(c, s), own = contract.contractSettings(r); return [own.stateAxis, own.axisOrder.at(-1), contract.heldStates(r), r.props.state.pointer]; }),
    [['States', 'States', ['gone'], ['hover']], ['State', 'State', [], ['hover', 'gone']], ['state', 'state', [], ['hover']]]);
  assert.strictEqual(contract.componentSettings(t, 'Card'), t, "one with no axis of its own keeps the library's settings as they are");
  assert.strictEqual(contract.componentSettings(contract.componentSettings(t, 'Tag'), 'Card'), t, 'another component is never read under this one\'s');
  // (a ruling by the library's spelling reaches no component that has its own, and is refused there)
  assert.match(contract.stateValuesRefused([[made('Tag', 'State'), set({ stateAxes: { Tag: 'State' }, stateValues: { Tag: { 'state=Gone': off } } })]]).join(), /^Tag, state=Gone: names no value of its state axis, State$/);
  const every = (key) => { const s = set({ stateAxes: { Tag: 'State' }, stateValues: { '*': { [key]: off } } }); return contract.stateValuesRefused([[made('Tag', 'State'), s]]).join(); };
  assert.strictEqual(every('State=Gone'), '');
  assert.match(every('state=Gone'), /no component of the design has such a value/);
  const no = (stateAxes) => contract.stateAxesRefused([[made('Tag', 'State'), set({ stateAxes })]]).join();
  assert.match(no({ Tagg: 'State' }), /^Tagg: the design has no such component$/);
  assert.match(no({ Tag: 'States' }), /^Tag: the design gives it no property "States" with options \(State\)$/);
  assert.strictEqual(no({ Tag: null }), '');
});

test('a state value ruled for the whole library ("*") is every component\'s that has it, a component\'s own ruling winning', () => {
  const src = 'https://example.com/x.scss#L1', set = (stateValues) => contract.flatSettings({ variants: { stateAxis: 'State', pseudoClasses: { Hover: ':hover' } } }, { variants: { stateValues } });
  const made = (component, figmaValues = ['Enabled', 'Hover', 'Off']) => ({ component, props: { state: { type: 'enum', role: 'interaction', values: figmaValues.map((v) => v.toLowerCase()), figmaValues, pointer: ['hover'] } } });
  const held = (c, t) => contract.heldStates(contract.recordSettings(c, t));
  const t = set({ '*': { 'State=Off': { pseudo: null, source: src } }, Link: { 'State=Off': { pseudo: ':active', source: src } } });
  assert.deepStrictEqual([held(made('Button'), t), held(made('Menu item'), t)], [['off'], ['off']], 'one ruling settles both');
  const link = contract.recordSettings(made('Link'), t);
  assert.deepStrictEqual([contract.heldStates(link), link.props.state.pointer, contract.contractSettings(link).pseudoClasses.Off], [[], ['hover', 'off'], ':active'], 'its own wins');
  // (an exact value, as Figma spells it: another spelling is another value, and one the component has not is not its)
  assert.deepStrictEqual([held(made('Tag', ['Enabled', 'OFF']), t), held(made('Card', ['Enabled', 'Hover']), t)], [[], []]);
  // (what draws a value and what says it is ruled reach it by the one spelling: Hover ruled, a `hover` is neither drawn by
  // the ruling nor said to be ruled, whichever settings it is recorded under; one whose contract keeps no spelling is
  // spelled as a library drawn from it is, Hover)
  const h = set({ '*': { 'State=Hover': { pseudo: ':active', source: src } } }), both = (c, s) => { const r = contract.recordSettings(c, s); return [contract.contractSettings(r).pseudoClasses.Hover, Object.keys(contract.ruledStates(r))]; };
  const low = () => made('Tag', ['Enabled', 'hover']), bare = made('Chip'); delete bare.props.state.figmaValues;
  assert.deepStrictEqual([both(made('Button'), h), both(low(), h), both(low(), contract.componentSettings(h, 'Tag')), both(bare, h)], [[':active', ['hover']], [':hover', []], [':hover', []], [':active', ['hover']]]);
  assert.deepStrictEqual(contract.stateValuesRefused([[bare, h]]), []);
  const no = (every, cs = [made('Button')]) => contract.stateValuesRefused(cs.map((c) => [c, set({ '*': every })])).join('; ');
  assert.strictEqual(no({ 'State=Off': { pseudo: null, source: src } }), '');
  assert.match(no({ 'State=Off': { pseudo: null } }), /^\*, State=Off: says no source$/);
  assert.match(no({ 'State=Gone': { pseudo: null, source: src } }), /^\*, State=Gone: no component of the design has such a value$/);
  // (never a bare word, nor an axis of another name)
  for (const key of ['Off', 'Mood=Off', 'state=Off']) assert.match(no({ [key]: { pseudo: null, source: src } }), /names no value of the state axis, State$/, key);
});

test('a boolean ruled the narrower half of a state is a fold of that state, and one that narrows nothing is refused', () => {
  const src = 'https://example.com/ring.ts#L1', ring = { 'Show ring=True': { pseudo: ':focus-visible', source: src } }, focus = { 'State=Focused': { pseudo: ':focus', source: src } };
  const set = (stateValues) => contract.flatSettings({ variants: { stateAxis: 'State', pseudoClasses: { Hovered: ':hover' } } }, { variants: { stateValues } });
  const made = (component, boolean = 'Show ring', figmaValues = ['Enabled', 'Hovered', 'Focused']) => ({ component, props: { state: { type: 'enum', role: 'interaction', values: figmaValues.map((v) => v.toLowerCase()), figmaValues, pointer: ['hovered'] }, ...(boolean && { showRing: { type: 'boolean', figma: boolean, default: false } }) } });
  const s = contract.componentSettings(set({ '*': { ...focus, ...ring } }), 'Button', made('Button'));
  assert.deepStrictEqual(s.stateFolds, [{ prop: 'showRing', on: true, state: 'focused', value: 'focus-visible', pseudo: ':focus-visible' }]);
  assert.deepStrictEqual([s.pseudoClasses.Focused, s.pseudoClasses['focus-visible']], [':focus', ':focus-visible']);
  assert.strictEqual(contract.componentSettings(set({ '*': { ...focus, ...ring } }), 'Card', made('Card', null)).stateFolds, undefined, 'one without the boolean has none');
  // (two contracts of one name and other props are never answered by one memo)
  const both = set({ '*': { ...focus, ...ring } });
  assert.deepStrictEqual([made('Tag', null), made('Tag')].map((c) => (contract.componentSettings(both, 'Tag', c).stateFolds || []).length), [0, 1]);
  const no = (rules, c = made('Button')) => contract.stateValuesRefused([[c, set({ '*': rules })]]).join('; ');
  assert.strictEqual(no({ ...focus, ...ring }), '');
  assert.match(no({ ...focus, 'Show ring=True': { pseudo: ':focus-visible' } }), /Show ring=True: says no source/);
  assert.match(no({ ...focus, 'Show halo=True': ring['Show ring=True'] }), /names no value of the state axis/, 'no such prop');
  assert.match(no({ ...focus, 'Show ring=Maybe': ring['Show ring=True'] }), /names no value of the state axis/);
  assert.match(no(ring), /no state of the design is ruled :focus, which :focus-visible narrows/);
  assert.match(no({ ...focus, 'Show ring=True': { pseudo: ':active', source: src } }), /a boolean's pseudo narrows a state's/);
  // (under "*", one that has the boolean and no such state keeps it as a prop; ruled for it by name, it is refused)
  const bare = made('Split', 'Show ring', ['Enabled', 'Hovered']), rules = { ...focus, ...ring };
  const two = (own) => { const all = set({ '*': rules, ...own }); return contract.stateValuesRefused([[made('Button'), all], [bare, all]]).join('; '); };
  assert.strictEqual(two({}), '');
  assert.strictEqual(contract.componentSettings(set({ '*': rules }), 'Split', bare).stateFolds, undefined);
  assert.match(two({ Split: ring }), /^Split, Show ring=True: no state of the design is ruled :focus/);
  // (a second boolean ruled the same at one state has no value left to be: said, never dropped)
  const halo = made('Button'); halo.props.halo = { type: 'boolean', figma: 'Show halo', default: false };
  for (const all of [{ '*': { ...focus, ...ring, 'Show halo=True': ring['Show ring=True'] } }, { '*': focus, Button: { ...ring, 'Show halo=True': ring['Show ring=True'] } }])
    assert.match(contract.stateValuesRefused([[halo, set(all)]]).join('; '), /Show halo=True: Button has another boolean ruled :focus-visible at focused/);
  const enumProp = made('Button'); enumProp.props.showRing.type = 'enum';
  assert.match(no({ ...focus, ...ring }, enumProp), /names no value of the state axis/, 'a prop that is no boolean');
});

test('settings say which keys the library stated itself, a value equal to the house\'s among them', () => {
  const house = { variants: { disabledAxis: 'Disabled', pseudoClasses: { Hover: ':hover' } }, components: { minTarget: 24 } };
  assert.deepStrictEqual(contract.flatSettings(house, {}).stated, []);
  assert.deepStrictEqual(contract.flatSettings(house, { variants: { disabledAxis: 'Disabled' }, components: { minTarget: 24 } }).stated.sort(), ['disabledAxis', 'minTarget']);
});

test('a library\'s state rulings are held to its design where its settings load, so every reader is refused alike', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'state-values-')); // projects-path: the run's own root
  try {
    const home = path.join(root, 'sample'), dir = path.join(home, 'snapshot', 'components'), key = 'a'.repeat(40);
    const act = (figmaValues) => JSON.stringify({ component: 'Act', figma: { key }, props: { state: { type: 'enum', role: 'interaction', values: figmaValues.map((v) => v.toLowerCase()), figmaValues } } });
    fs.mkdirSync(path.join(dir, 'act'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'act', 'contract.json'), act(['Enabled', 'Hover']));
    fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { act: { name: 'Act', file: 'LIB1' } } }));
    const load = (stateValues, more = {}) => {
      fs.writeFileSync(path.join(home, 'design-system-context.md'), `# Sample\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { LIB1: { name: 'Sample', variants: { stateAxis: 'State', stateValues, ...more } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'LIB1', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      return contract.librarySettingsFor(dir, root);
    };
    const hover = { pseudo: ':hover', source: 'a.scss#L1' };
    assert.strictEqual(load({ Act: { 'State=Hover': hover } })('act').pseudoClasses.Hover, ':hover');
    assert.throws(() => load({ Act: { 'State=Hover': { source: 'x' } } }), (e) => e.code === 'STATE_VALUES' && /Act, State=Hover: pseudo is one pseudo-class/.test(e.message));
    assert.throws(() => load({ Act: { 'State=Hover': null } }), /Act, State=Hover: a ruling is an object/);
    // (the library's one map too, with rulings or without)
    assert.throws(() => load(undefined, { pseudoClasses: { Hover: ':hoverr', Press: ':active' } }), (e) => e.code === 'STATE_VALUES' && e.message === 'audit-settings variants.pseudoClasses: Hover: ":hoverr" is not one pseudo-class CSS has and that takes no argument (":active")');
    assert.ok(load(undefined, { pseudoClasses: { Hover: ':hover', Focus: ':focus-visible' } }));
    assert.throws(() => load({ Lost: { 'State=Hover': hover } }), /Lost: the design has no such component/);
    assert.throws(() => load({ Act: { 'State=Pressed': hover } }), /Act, State=Pressed: the design has no such value \(Enabled, Hover\)/);
    // (the official contract is the design where the library takes it as its source: official.mjs)
    fs.mkdirSync(path.join(home, 'contracts'));
    fs.writeFileSync(path.join(home, 'contracts', `${key}.json`), act(['Enabled', 'Pressed']));
    assert.ok(load({ Act: { 'State=Pressed': hover } }));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('the project\'s a11yTarget picks the target size and text contrast from the house\'s WCAG levels; a library\'s own minTarget wins', () => {
  const house = JSON.parse(fs.readFileSync(path.join(HERE, '..', '..', 'standards', 'audit-settings.json'), 'utf8'))['audit-defaults'];
  const pick = (t) => [t.a11yTarget, t.a11yLevel, t.minTarget, t.textContrast, t.largeTextContrast];
  assert.deepStrictEqual(pick(contract.flatSettings(house, {})), ['WCAG 2.2 AA', 'AA', 24, 4.5, 3], 'none stated: the house\'s, WCAG 2.2 AA');
  assert.deepStrictEqual(pick(contract.flatSettings(house, {}, {}, '  ')), ['WCAG 2.2 AA', 'AA', 24, 4.5, 3], 'an empty target is none');
  assert.deepStrictEqual(pick(contract.flatSettings(house, {}, {}, 'WCAG 2.2 AAA')), ['WCAG 2.2 AAA', 'AAA', 44, 7, 4.5], 'AAA: 2.5.5 and 1.4.6');
  assert.strictEqual(contract.flatSettings(house, { components: { minTarget: 32 } }, {}, 'WCAG 2.2 AAA').minTarget, 32, 'a library that states minTarget keeps it');
  const a = contract.flatSettings(house, {}, {}, 'WCAG 2.1 A');
  assert.deepStrictEqual(pick(a), ['WCAG 2.1 A', 'A', undefined, undefined, undefined], 'a level the house has no row for runs none of those checks');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-'));
  const doc = path.join(dir, 'design-system-context.md');
  const write = (settings) => fs.writeFileSync(doc, '# x\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: [{ key: 'C', roles: ['tokens', 'components'] }] } }) + '\n```\n\n```json audit-settings\n' + JSON.stringify(settings) + '\n```\n');
  try {
    write({ a11yTarget: 'WCAG 2.2 AAA', libraries: {} });
    const ctx = contract.auditContext(doc);
    assert.deepStrictEqual(pick(ctx.libraries.C.tokens), ['WCAG 2.2 AAA', 'AAA', 44, 7, 4.5], 'the context document\'s top-level a11yTarget reaches every library\'s settings');
    assert.strictEqual(ctx.tokenLibrary.a11yLevel, 'AAA');
    write({ a11yTarget: 'wcag 2.2 aaa', libraries: {} });
    fs.appendFileSync(doc, '\n## Component kinds\n\n| Set | Kind |\n| --- | --- |\n| Toggle | Checkbox |\n');
    assert.deepStrictEqual(contract.auditContext(doc).libraries.C.tokens.componentKinds, { Toggle: { kind: 'checkbox', part: null, name: null, states: [] } }, 'the Component kinds rows reach the settings, read by kb-facts.mjs');
    assert.strictEqual(contract.auditContext(doc).libraries.C.tokens.a11yLevel, 'AAA', 'the level is read in any case');
    write({ a11yTarget: 'WCAG 2.2 gold', libraries: {} });
    assert.ok(contract.auditContext(doc).errors.some((e) => /names no WCAG level/.test(e)), 'a target naming no level is refused, in words');
    write({ a11yTarget: 3, libraries: {} });
    assert.ok(contract.auditContext(doc).errors.some((e) => /a11yTarget is not text/.test(e)), 'a target that is not text is refused');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a project whose pseudo-classes draw no focus keeps the house focus state; one drawn by :focus is its own', () => {
  const house = { variants: { pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } };
  const t = contract.flatSettings(house, { variants: { pseudoClasses: { Hovered: ':hover' } } });
  assert.strictEqual(t.focusState, 'Focus');
  assert.deepStrictEqual(t.pointerStates, ['Hovered']);
  assert.strictEqual(contract.flatSettings(house, { variants: { pseudoClasses: { Ring: ':focus-visible' } } }).focusState, 'Ring');
  assert.strictEqual(contract.flatSettings(house, { variants: { pseudoClasses: { Ring: ':focus' } } }).focusState, 'Ring');
});
