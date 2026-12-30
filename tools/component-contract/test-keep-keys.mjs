#!/usr/bin/env node
/* node tools/component-contract/test-keep-keys.mjs — when eval.mjs --draw keeps a stored drawing and when it draws it again,
   a case for each fact that decides it (eval-draw.mjs whyDrawn, eval-today.mjs publishedMoved and unseenSince, eval-compare.mjs
   drawingMoved, rest-read.mjs nodesStand, version.cjs publishedOf). Made-up components in the temp folder; to-figma and
   Figma's answers are stand-ins. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { draw, placedParts, scratchFor } from './eval-draw.mjs';
import { publishedMoved, publishedNow } from './eval-today.mjs';
import { drawSettings, packWalked } from './to-figma.mjs';
import { nodesStand } from './rest-read.mjs';
import { NS } from '../shared/cloud-draw.mjs';
import { always, keeps } from '../shared/fixtures/answers.mjs';
const { publishedOf } = createRequire(import.meta.url)('../snapshot/version.cjs');

let n = 0; const failed = [];
const ok = async (name, fn) => { const was = process.exitCode; try { await fn(); n++; console.log(`ok ${name}`); } catch (e) { failed.push(name); console.log(`FAIL ${name}\n${e.message}`); } process.exitCode = was; };

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-keys-')), lockWas = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = path.join(R, 'lock');
try {
  const S = drawSettings({ libKey: 'L', lib: {} }), HOLDS = { stands: new Proxy({}, { get: always(true) }), version: 'v1' };
  const SAVES = { newest: '9', named: '5' }, P = (saves = SAVES, id = 'p1') => ({ L: { id, ...(saves && { saves }) } });
  // Card places _Dot, a private part; Tag places none. Drawn once, then asked again with one fact moved
  const root = { root: { kind: 'container' } }, where = { projectDir: R, paths: { components: path.join(R, 'components'), tokens: path.join(R, 'tokens.json') } };
  fs.writeFileSync(where.paths.tokens, JSON.stringify({ collections: {} }));
  for (const [f, component, anatomy] of [['card', 'Card', { ...root, dot: { kind: 'instance', parent: 'root', component: '_Dot' } }], ['dot', '_Dot', root], ['tag', 'Tag', root]]) {
    fs.mkdirSync(path.join(where.paths.components, f), { recursive: true });
    fs.writeFileSync(path.join(where.paths.components, f, 'contract.json'), JSON.stringify({ contract: 1, component, props: {}, anatomy, variants: [] }));
  }
  const file = path.join(R, 'round-trip', 'taken.json'), reading = (f) => path.join(R, 'round-trip', `${f}.roundtrip.json`);
  let runs = [], turn = ''; // (`turn`: what a set drawn again adds to its id, as Figma gives each drawing its own)
  const fake = (args) => {
    const f = args[args.indexOf('--folder') + 1];
    if (args.includes('--lookup')) { fs.writeFileSync(args[args.indexOf('--lookup') + 1], '{}'); return { ok: true, out: 'keys looked up once\n' }; } // not-shared: a stand-in writing where the code under test asks, a temp folder
    if (args.includes('--run')) { runs.push(f); return { ok: true, out: `${f}: drawn in 1.0s\n` }; }
    fs.writeFileSync(reading(f), JSON.stringify({ rows: [], combinations: 1, geometry: [], walked: packWalked({ id: `1:${f}${turn}`, variants: [{ id: `1:${f}${turn}/v` }] }) }));
    return { ok: true, out: `${f} as drawn, against the library's own: the same over 1 combination(s), geometry the same\n` };
  };
  const go = ({ only = ['tag'], into = 'F', ...o } = {}) => { const said = [], log = console.log; console.log = keeps(said); runs = []; try { draw(where, 'x', into, only, { run: fake, settings: S, published: P(), scratch: HOLDS, ...o }); } finally { console.log = log; } return said.join('\n'); };
  const again = (said, why) => { assert.deepEqual(runs, ['tag'], said); assert.match(said, why); };
  // (one fact of Tag's record changed on disk, then asked again)
  const recorded = (edit) => { go({ redraw: true }); const t = JSON.parse(fs.readFileSync(file, 'utf8')); edit(t.figma.tag); fs.writeFileSync(file, JSON.stringify(t)); return go(); };

  await ok('control: nothing moved, and the drawing is kept', () => { go(); const said = go(); assert.deepEqual(runs, []); assert.match(said, /tag: unchanged since/); });
  for (const [name, edit, why] of [
    ['what it would draw changed', (t) => { t.drawnFrom.drawing = 'other'; }, /drawn again, what it would draw changed since: tag/],
    ['the walk changed', (t) => { t.drawnFrom.walk = '0.0.0'; }, /drawn again, the walk changed since: tag/],
    ['it was drawn on the other route', (t) => { t.drawnFrom.route = t.drawnFrom.route === 'cloud' ? 'bridge' : 'cloud'; }, /drawn again, drawn through .*, today's route /],
    ['its lookup in the library went unanswered', (t) => { t.drawnFrom.lookup = '1 key'; }, /drawn again, its lookup in the library file went unanswered \(1 key\)/],
    ['what it drew was never recorded', (t) => { delete t.drawnFrom.drawing; }, /drawn again, taken before its drawing was recorded: tag/],
    ['what it drew could not be computed then', (t) => { delete t.drawnFrom.drawing; t.drawnFrom.drawingUnchecked = 'no tokens'; }, /could not be computed when it was drawn \(no tokens\): tag/],
    ['its contract changed', (t) => { t.hash = 'other'; }, /drawn again, its contract changed since: tag/],
    ['it was drawn into another file', (t) => { t.into = 'G'; }, /drawn again, last drawn into another file \(G\): tag/],
    ['its last drawing was not finished', (t) => { t.kept = true; }, /not finished or not read back: tag/],
  ]) await ok(`drawn again where ${name}`, () => again(recorded(edit), why));
  await ok('drawn again where what it would draw today cannot be computed', () => { go({ redraw: true }); fs.renameSync(where.paths.tokens, `${where.paths.tokens}.off`); try { again(go(), /what it would draw today could not be computed \(no stored tokens/); } finally { fs.renameSync(`${where.paths.tokens}.off`, where.paths.tokens); } });
  await ok('drawn again where its reading kept no walked drawing', () => { go({ redraw: true }); fs.writeFileSync(reading('tag'), JSON.stringify({ rows: [] })); again(go(), /its reading kept no walked drawing: tag/); });
  await ok('drawn again where the file drawn into was not read in this run', () => { go({ redraw: true }); again(go({ scratch: null }), /the file drawn into was not read in this run: tag/); });
  await ok('--redraw keeps none, whatever stands', () => { go(); go(); assert.deepEqual(runs, []); again(go({ redraw: true }), /1 drawn again, --redraw: tag/); });
  // (2026-12-26, an exit review of the scratch stage: the part was drawn again at every run of what places it, and that with it)
  const card = (o = {}) => go({ only: ['card'], ...o }), fresh = () => { go({ only: ['card', 'dot'], redraw: true }); go({ only: ['card', 'dot'] }); assert.deepEqual(runs, [], 'control: both asked for, both kept'); };
  await ok('a private part a component asked for places is kept where it stands unchanged, and what places it', () => { fresh(); const said = card(); assert.deepEqual(runs, [], said); assert.match(said, /^dot: unchanged since/m); assert.match(said, /^card: unchanged since/m); });
  for (const [name, move, why] of [
    ['gone from the file', () => card({ scratch: { stands: { '1:card': true, '1:dot': 'no longer in the file' }, version: 'v1' } }), /drawn again, no longer in the file: dot/],
    ['changed', () => { const t = JSON.parse(fs.readFileSync(file, 'utf8')); t.figma.dot.hash = 'other'; fs.writeFileSync(file, JSON.stringify(t)); return card(); }, /drawn again, its contract changed since: dot/],
    ['last drawn in another file', () => { const t = JSON.parse(fs.readFileSync(file, 'utf8')); t.figma.dot.into = 'G'; fs.writeFileSync(file, JSON.stringify(t)); return card(); }, /drawn again, last drawn into another file \(G\): dot/],
    ['whose last drawing went unanswered', () => { const t = JSON.parse(fs.readFileSync(file, 'utf8')); t.figma.dot.kept = true; fs.writeFileSync(file, JSON.stringify(t)); return card(); }, /not finished or not read back: dot/],
  ]) await ok(`a private part ${name} is drawn, and then what places it`, () => { fresh(); const said = move(); assert.deepEqual(runs, ['dot', 'card'], said); assert.match(said, why); assert.match(said, /it places dot, drawn in this run: card/); });
  // (review, 2026-12-27: the part drawn again by one run, what places it asked for by the next, stayed on the old part)
  const redrawDot = (o = {}) => { fresh(); turn = '+'; try { return go({ only: ['dot'], redraw: true, ...o }); } finally { turn = ''; } };
  await ok('what places a private part another run drew again is drawn, once', () => { redrawDot(); assert.deepEqual(runs, ['dot']); const said = card(); assert.deepEqual(runs, ['card'], said); assert.match(said, /drawn again, it places dot, drawn again since: card/); card(); assert.deepEqual(runs, []); });
  await ok('…and where one run was cut short between the two', () => {
    fresh(); turn = '+'; try { assert.throws(() => go({ only: ['card', 'dot'], redraw: true, run: (a) => { if (a.includes('--run') && a.includes('card')) throw new Error('cut'); return fake(a); } }), /cut/); } finally { turn = ''; }
    const said = go({ only: ['card', 'dot'] }); assert.deepEqual(runs, ['card'], said); assert.match(said, /it places dot, drawn again since: card/); });
  await ok('…and where which drawing of the part it was placed with was never recorded', () => { fresh(); const t = JSON.parse(fs.readFileSync(file, 'utf8')); assert.deepEqual(t.figma.card.parts, { dot: '1:dot' }); assert.equal('parts' in t.figma.dot, false); delete t.figma.card.parts; fs.writeFileSync(file, JSON.stringify(t)); const said = card(); assert.deepEqual(runs, ['card'], said); assert.match(said, /it places dot, and which drawing of it was not recorded: card/); });
  await ok('the file is asked about the private parts a run adds, through private ones alone, and about none it does not place', () => {
    assert.deepEqual(placedParts(where, ['card']), ['dot']); assert.deepEqual(placedParts(where, ['tag']), []); assert.deepEqual(placedParts(where, ['card', 'dot']), []); assert.deepEqual(placedParts(where, []), []);
  });
  await ok('…asked in one read, by the sets drawn, and a part the read did not answer for is drawn again', async () => {
    fresh(); const asked = async (only) => { let ids = []; const back = await scratchFor(where, 'F', only, { token: 't', read: async (o) => { ids = o.sets.map((x) => x.id).sort(); return { stands: Object.fromEntries(ids.map((id) => [id, true])), version: 'v1' }; } }); return [ids.join(), back]; };
    const [ids, scratch] = await asked(['card']); assert.equal(ids, '1:card,1:dot'); card({ scratch }); assert.deepEqual(runs, [], 'both answered for, both kept'); assert.equal((await asked(['tag']))[0], '1:tag');
    const said = card({ scratch: { stands: { '1:card': true }, version: 'v1' } }); assert.deepEqual(runs, ['dot', 'card'], said);
  });
  await ok('a scratch file another project claims stops the run at its first drawing, the last reading put back', () => {
    go({ only: ['card', 'dot', 'tag'], redraw: true }); const was = fs.readFileSync(reading('dot'), 'utf8'), tried = [];
    const said = go({ only: ['card', 'dot', 'tag'], redraw: true, run: (a) => (a.includes('--run') ? (tried.push(a[a.indexOf('--folder') + 1]), { ok: false, out: "refused: F is other's scratch file; draw x into a file of its own\n" }) : fake(a)) });
    assert.deepEqual(tried, ['dot'], said); assert.match(said, /^dot: refused: F is other's scratch file/m); assert.equal(process.exitCode, 1); assert.equal(fs.readFileSync(reading('dot'), 'utf8'), was);
  });

  // the libraries' publishes, those of variables alone too
  await ok('a library published since is drawn again, said with both publishes', () => { go({ redraw: true }); go(); assert.deepEqual(runs, [], 'control: at the same publish, kept'); again(go({ published: P(SAVES, 'p2') }), /library file L was published since \(p1, now p2\): tag/); });
  await ok('a project that names no library file has no publish to hold a drawing to: drawn again, said', () => { go({ redraw: true }); again(go({ published: {} }), /the project names no library file to read a published version of: tag/); });
  await ok('a version named or described in the library since is drawn again: a publish of variables alone adds one', () => {
    go({ redraw: true }); again(go({ published: P({ newest: '10', named: '10' }) }), /library file L has another version named or described since/);
    go({ redraw: true, published: P({ newest: '9', named: null }) }); again(go({ published: P({ newest: '10', named: '10' }) }), /another version named or described since/);
  });
  await ok('a library saved since with no name is kept, and said; one not saved since says nothing of variables', () => {
    go({ redraw: true }); let said = go({ published: P({ newest: '10', named: '5' }) }); assert.deepEqual(runs, []); assert.match(said, /variables alone in library file L would not be seen: it was saved since with no name or description/);
    said = go(); assert.deepEqual(runs, []); assert.doesNotMatch(said, /variables alone/);
  });
  await ok('a version history not read, refused or never recorded is said, never passed over', () => {
    go({ redraw: true }); assert.match(go({ published: P(null) }), /its version history was not read/); assert.match(go({ published: P({ why: 'Figma answered 500' }) }), /could not be read: Figma answered 500/);
    assert.match(recorded((t) => { delete t.saves; }), /was not recorded when this was drawn/); assert.deepEqual(runs, []);
  });
  await ok('the library drawn in place is not held to its own versions, which each draw adds to', () => {
    go({ into: 'L', redraw: true }); const said = go({ into: 'L', published: P({ newest: '10', named: '10' }) }); assert.deepEqual(runs, [], said); assert.doesNotMatch(said, /variables alone/);
    assert.match(publishedMoved({ L: 'p1', M: 'm1' }, { L: { id: 'p1' }, M: { id: 'm1', saves: { newest: '2', named: '2' } } }, { saves: { M: SAVES }, into: 'L' }), /file M has another version/);
  });

  // Figma's own answers, read
  const LISTS = { meta: { components: [{ key: 'a', updated_at: '2026-12-01' }], styles: [] } };
  const historyOf = async (of) => { const was = globalThis.fetch, asked = []; globalThis.fetch = async (u) => { const a = /\/versions/.test(u) ? (asked.push(String(u)), of(String(u))) : LISTS; return Response.json(a); }; try { return { ...(await publishedOf(['L'], 't')).L, asked: asked.length }; } finally { globalThis.fetch = was; } };
  await ok('publishedOf: with a publish, the file\'s newest version and its newest named or described one, on whatever page it is', async () => {
    const page = (u) => (/before=2/.test(u) ? { versions: [{ id: '2', label: null, description: 'New colours' }] } : { versions: [{ id: '4', label: '', description: ' ' }, { id: '3', label: null }], pagination: { next_page: 'https://api.figma.com/v1/files/L/versions?before=2' } });
    assert.deepEqual((await historyOf(page)).saves, { newest: '4', named: '2' });
    assert.deepEqual((await historyOf(() => ({ versions: [{ id: '4', label: 'Release' }] }))).saves, { newest: '4', named: '4' });
    assert.deepEqual((await historyOf(() => ({ versions: [] }))).saves, { newest: null, named: null });
    const away = await historyOf(() => ({ versions: [{ id: '4' }], pagination: { next_page: 'https://elsewhere.invalid/versions' } })); assert.deepEqual([away.saves, away.asked], [{ newest: '4', named: null }, 1], 'the token goes to Figma alone');
  });
  await ok('publishedOf: a history Figma refuses leaves the publish known, and says why', async () => { const no = await historyOf(() => ({ err: 'Invalid token' })); assert.match(no.id, /^2026-12-01 /); assert.deepEqual(no.saves, { why: 'Invalid token' }); });
  await ok('publishedNow: asked with the token the project\'s own command prints', async () => {
    const env = process.env.FIGMA_TOKEN, repo = path.join(R, 'repo'), sent = []; delete process.env.FIGMA_TOKEN; fs.mkdirSync(repo); fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ figmaToken: 'echo project-own' }));
    try { await publishedNow({ ...where, repo }, 'x', { settings: S, read: async (k, t) => { sent.push(t); return { id: 'p' }; } }); } finally { if (env !== undefined) process.env.FIGMA_TOKEN = env; }
    assert.deepEqual(sent, ['project-own']);
  });
  await ok('nodesStand: with no token nothing is asked, and why is said', async () => { let hits = 0; assert.match((await nodesStand({ fileKey: 'F', token: null, sets: [{ id: '1:1', variants: [] }], fetch: async () => { hits++; } })).why, /^no Figma token/); assert.equal(hits, 0); });
  await ok('nodesStand: a set its page records only as an earlier drawing does not stand, and one it records as current does', async () => {
    const fetch = async (u) => new Response(JSON.stringify(/plugin_data/.test(String(u)) ? { version: 'v', document: { children: [{ sharedPluginData: { [NS]: { drawings: JSON.stringify({ by: { Tag: '1:2', Chip: '1:3' }, all: ['1:1', '1:2', '1:3'] }) } } }] } } : { version: 'v', nodes: Object.fromEntries(['1:1', '1:2', '1:3'].map((id) => [id, { document: { id, type: 'COMPONENT' } }])) }));
    const got = await nodesStand({ fileKey: 'F', token: 't', fetch, sets: ['1:1', '1:2', '1:3'].map((id) => ({ id, variants: [id] })) });
    assert.deepEqual(got.stands, { '1:1': 'no longer the drawing its page in the scratch file records', '1:2': true, '1:3': true });
  });
} finally { if (lockWas === undefined) delete process.env.TOOLKIT_LOCK_DIR; else process.env.TOOLKIT_LOCK_DIR = lockWas; fs.rmSync(R, { recursive: true, force: true }); }

if (failed.length) { console.log(`\n${failed.length} FAILED: ${failed.join('; ')}`); process.exit(1); }
console.log(`${n} passed`);
