#!/usr/bin/env node
/* node tools/component-contract/test-to-figma-tokens.mjs — a run of the variables writer (to-figma-tokens.mjs) in the
   stand-in Figma: what a failed run leaves, what is said before a write, a second run, and the command's refusals. What
   each kind of variable is drawn as is test-to-figma.mjs's. The command runs over made-up projects in the temp folder,
   under a preload that ends it, saying STARTED, at the first program, connection or unknown fetch: nothing reaches Figma. */
import { sendRefusal } from './draw-target.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fakeFigma } from './offline-figma.mjs';
import { noFacts } from './fixtures/drawn-offline.mjs';
import { heard } from './fixtures/cases.mjs';
import * as W from './to-figma-tokens.mjs';
import { file } from './fixtures/token-file.mjs';

let n = 0; const failed = [];
const ok = async (name, fn) => { try { await fn(); n++; console.log(`ok ${name}`); } catch (e) { failed.push(name); console.log(`FAIL ${name}\n${e.message}`); } };
const execIn = (f) => (code) => new Function('figma', `return (async () => { ${code} })()`)(f.figma);
const stateOf = async (f) => JSON.stringify([await f.figma.variables.getLocalVariableCollectionsAsync(), await f.figma.variables.getLocalVariablesAsync()]);
const edited = (f) => { const x = structuredClone(file); f(x.collections); return x; };

await ok('a run that fails half way leaves none of what it made, and says so', async () => {
  const f = fakeFigma({}), make = f.figma.variables.createVariableCollection; let made = 0;
  f.figma.variables.createVariableCollection = (name) => { if (++made === 2) throw new Error('the file is read-only'); return make(name); };
  await assert.rejects(execIn(f)(W.tokensCode(file)), /the file is read-only; nothing it made is left/);
  assert.equal(made, 2); assert.equal(await stateOf(f), '[[],[]]');
});
await ok('a failed run whose own removal is refused names what it left, and still removes the rest', async () => {
  const f = fakeFigma({}), make = f.figma.variables.createVariableCollection;
  f.figma.variables.createVariableCollection = (name) => { const c = make(name); if (name === 'Roles') c.remove = () => { throw new Error('locked'); }; else c.renameMode = () => { throw new Error('dropped'); }; return c; };
  await assert.rejects(execIn(f)(W.tokensCode(file)), /dropped; left half made, to delete by hand: Roles \(locked\)/);
  assert.deepEqual((await f.figma.variables.getLocalVariableCollectionsAsync()).map((c) => c.name), ['Roles']);
});
await ok('the comparison names what a run would add, before it writes, and writes nothing', async () => {
  const f = fakeFigma({}), { said, say } = heard();
  const c = await execIn(f)(W.compareCode(file));
  assert.deepEqual(c, { added: ['Roles/Text', 'Base/Red', 'Base/Gap', 'Base/Fast'], differs: [], fileOnly: [], same: [] });
  assert.equal(await W.drawTokens(execIn(f), file, { say }), null); assert.equal(await stateOf(f), '[[],[]]');
  let before = null;
  // (each call says what it does there, or neither door sends it: draw-target.mjs sendRefusal)
  const does = [], left = [], telling = (code, say) => { left.push(say.leaves); does.push([say.does, sendRefusal('SCRATCH', { ...say, code, facts: noFacts })]); return execIn(f)(code); };
  const done = await W.drawTokens(telling, file, { run: true, say: async () => { before = stateOf(f); } });
  assert.deepEqual(does, [['reads', null], ['writes', null]]);
  // (it is sent as a wait, whose kind lists the deadline's own names alone, and its code makes no import)
  assert.doesNotMatch(W.compareCode(file), /import\w*Async/); assert.equal(left[0], 'wait');
  assert.equal(await before, '[[],[]]'); assert.deepEqual(done.made, ['Roles', 'Base']); assert.match(said[0], /^adds 4:\n {2}\+ Roles\/Text/);
});
await ok('the same run twice changes nothing the second time, and the comparison finds every variable the same, 32-bit floats too', async () => {
  const f = fakeFigma({}); await execIn(f)(W.tokensCode(file));
  for (const v of await f.figma.variables.getLocalVariablesAsync()) for (const [m, x] of Object.entries(v.valuesByMode)) v.valuesByMode[m] = typeof x === 'number' ? Math.fround(x) : x && 'r' in x ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, Math.fround(y)])) : x;
  const before = await stateOf(f);
  assert.deepEqual(await execIn(f)(W.compareCode(file)), { added: [], differs: [], fileOnly: [], same: ['Roles/Text', 'Base/Red', 'Base/Gap', 'Base/Fast'] });
  assert.deepEqual((await execIn(f)(W.tokensCode(file))).made, []); assert.equal(await stateOf(f), before);
});
await ok('what the file holds and the token file lacks is said, never all the same: a collection, a mode, a variable and a fact of one', async () => {
  const f = fakeFigma({}); await execIn(f)(W.tokensCode(file));
  const less = edited((c) => { c.Roles.modes = ['Light']; delete c.Roles.values.Dark; delete c.Base.types.Gap; delete c.Base.values.Value.Gap; delete c.Roles.scopes; delete c.Roles.codeSyntax; delete c.Roles.descriptions; delete c.Base.hidden; });
  const c = await execIn(f)(W.compareCode(less)), lines = c.fileOnly.map((d) => `${d.at} [${d.field}] ${d.has}`);
  assert.deepEqual(lines, ['Roles [mode] Dark', 'Roles/Text [scopes] ["SHAPE_FILL","TEXT_FILL"]', 'Roles/Text [code-syntax WEB] "var(--text)"', 'Roles/Text [description] "Words."', 'Base/Red [hidden] true', 'Base/Gap [variable] FLOAT']);
  assert.deepEqual([c.differs, c.same], [[], ['Base/Fast']]);
  assert.match(W.changeSaid(c), /in the file only, left alone 6 \(the token file states none of it\):\n {2}= Roles \[mode\] Dark/);
  const whole = await execIn(f)(W.compareCode(edited((x) => { delete x.Base; x.Roles.alias = {}; })));
  assert.deepEqual(whole.fileOnly, [{ at: 'Base', field: 'collection', has: '3 variable(s)' }]);
  // (one the token file names and the plan could not draw is no variable of the file's alone: its gap says it)
  const untyped = edited((x) => { delete x.Base.types.Gap; }), { said, say } = heard();
  assert.deepEqual((await execIn(f)(W.compareCode(untyped))).fileOnly, []);
  for (const run of [false, true]) { said.length = 0; await W.drawTokens(execIn(f), untyped, { run, say }); assert.equal(said.join('\n').split('? Base/Gap [type] not stated').length, 2, `the token file's own gap is said once, run ${run}`); }
  assert.match(said.join('\n'), /\? Base \[collection\] the file has one of that name: left as it is/);
});
await ok('what the file holds otherwise is said, old and new, and a run leaves it', async () => {
  const f = fakeFigma({}); await execIn(f)(W.tokensCode(file)); const before = await stateOf(f);
  const now = edited((c) => {
    c.Base.values.Value.Gap = 12; c.Base.types.New = 'FLOAT'; c.Base.values.Value.New = 1; c.Roles.values.Light.Text = '#0000ff'; c.Roles.alias = {}; c.Roles.values.Dark.Text = '#00ff01';
    c.Roles.scopes.Text = ['TEXT_FILL']; c.Roles.codeSyntax.Text.WEB = 'var(--words)'; c.Roles.descriptions.Text = 'Body.'; c.Base.hidden = ['Red', 'Fast']; c.Roles.modes.push('Dim'); c.Roles.values.Dim = { Text: '#111111' };
  });
  const c = await execIn(f)(W.compareCode(now)), lines = c.differs.map((d) => `${d.at} [${d.field}] ${d.has} -> ${d.states}`);
  assert.deepEqual(lines, ['Roles [mode] none -> Dim', 'Roles/Text [Light] -> Base/Red -> #0000ffff', 'Roles/Text [Dark] #00ff00ff -> #00ff01ff', 'Roles/Text [scopes] ["SHAPE_FILL","TEXT_FILL"] -> ["TEXT_FILL"]', 'Roles/Text [code-syntax WEB] "var(--text)" -> "var(--words)"', 'Roles/Text [description] "Words." -> "Body."', 'Base/Gap [Value] 8 -> 12', 'Base/Fast [hidden] false -> true', 'Base/New [variable] none -> FLOAT']);
  assert.deepEqual(c.same, ['Base/Red']); await execIn(f)(W.tokensCode(now)); assert.equal(await stateOf(f), before);
});

// two collections hold Red at one value; the alias is recorded to the second
const twins = (led, more = {}) => edited((c) => {
  c.Base.id = 'C:1'; Object.assign(c, { Twin: { ...structuredClone(c.Base), id: 'C:2', copies: ['C:3'], ...more } });
  if (led) c.Roles.aliasTo = { Light: { Text: { id: 'V:9', collectionId: 'C:2', ...led } } };
});
const linked = (plan) => plan.collections.find((c) => c.name === 'Roles').variables[0].values.Light.alias;
const aliasGaps = (plan) => plan.gaps.filter((g) => g.kind === 'alias').map((g) => `${g.at}: ${g.why}`);
await ok('an alias is drawn to the variable the token file records by id, where two collections hold its name at one value', async () => {
  const f = fakeFigma({}), done = await execIn(f)(W.tokensCode(twins({})));
  const cols = await f.figma.variables.getLocalVariableCollectionsAsync(), vars = await f.figma.variables.getLocalVariablesAsync();
  const text = vars.find((v) => v.name === 'Text'), to = vars.find((v) => v.id === text.valuesByMode[cols.find((c) => c.name === 'Roles').modes[0].modeId].id);
  assert.equal(to && cols.find((c) => c.id === to.variableCollectionId).name, 'Twin');
  assert.deepEqual(done.unstated, { gaps: [], assisted: {} });
  assert.deepEqual(linked(W.tokensPlan(twins({ collectionId: 'C:3' }))), ['Twin', 'Red'], 'the id of a copy joined in is its entry');
});
await ok('a recorded target this file does not hold is a gap, never the variable of its name', () => {
  const none = (tokenFile, why) => { const p = W.tokensPlan(tokenFile); assert.equal(linked(p), undefined); assert.deepEqual([aliasGaps(p), p.assisted], [[`Roles/Text in Light: of Red, ${why}: drawn as its value`], {}]); };
  none(edited((c) => { c.Roles.aliasTo = { Light: { Text: { id: 'V:9', collection: 'Elsewhere', collectionId: 'C:9' } } }; }), 'whose collection (Elsewhere) this snapshot holds no entry of');
  none(twins({}, { values: { Value: { Gap: 8 } } }), 'whose collection (C:2) this snapshot holds no such variable of');
  none(twins({ id: 'VariableID:k-other/1:2' }, { keys: { Red: 'k-red' } }), "another library's than the one Twin holds");
  none(edited((c) => { c.Roles.aliasTo = { Light: {} }; }), 'whose collection this snapshot does not record, though it records others');
});
await ok('an alias a token file records by name alone is marked, and said as a count with names', async () => {
  assert.deepEqual(W.tokensPlan(file).assisted, { 'alias-by-name': ['Roles/Text'] });
  const many = edited((c) => { for (let i = 1; i < 8; i++) { c.Roles.types[`T${i}`] = 'COLOR'; c.Roles.values.Light[`T${i}`] = '#ff000080'; c.Roles.values.Dark[`T${i}`] = '#00ff00'; c.Roles.alias.Light[`T${i}`] = 'Red'; } });
  const { said, say } = heard(); await W.drawTokens(execIn(fakeFigma({})), many, { say });
  assert.deepEqual(said.join('\n').split('\n').filter((l) => l.includes('alias-by-name')), ['  assisted [alias-by-name] 8: Roles/Text, Roles/T1, Roles/T2, Roles/T3, Roles/T4 and 3 more']);
  assert.deepEqual([linked(W.tokensPlan(twins(null))), W.tokensPlan(twins(null)).assisted], [undefined, {}], 'two of the name at the value: neither is taken');
});
await ok('values in a mode the collection does not list are named, and a listed mode with none is as before', () => {
  const p = W.tokensPlan(edited((c) => { c.Base.values.Old = { Gone: 3 }; c.Base.types.Gone = 'FLOAT'; c.Roles.modes.push('Dim'); }));
  assert.deepEqual(p.gaps.map((g) => `${g.at} [${g.kind}]`), ['Roles/Text in Dim [value]', 'Base in Old [mode]', 'Base/Gone in Value [value]']);
  assert.ok(p.named.Base.includes('Gone'), 'one the token file names is not the file alone');
});

// a variable of another library (Far), reached by an import alone: Text is its alias, Mix a colour at an opacity made of it
const farther = edited((c) => {
  c.Far = { remote: true, modes: ['Value'], types: { Blue: 'COLOR' }, values: { Value: { Blue: '#0000ff' } }, keys: { Blue: 'k-blue' } };
  c.Roles.alias = { Light: { Text: 'Blue' } }; c.Roles.values.Light.Text = '#0000ff';
  c.Roles.types.Mix = 'COLOR'; for (const m of ['Light', 'Dark']) c.Roles.values[m].Mix = { color: { variable: 'Blue', collection: 'Far' }, opacity: 0.5 };
});
const drawnFar = async (importing, wait) => { const f = fakeFigma({}), asked = []; f.figma.variables.importVariableByKeyAsync = (key) => { asked.push(key); return importing(key); };
  const done = await execIn(f)(W.tokensCode(farther, wait)), vars = await f.figma.variables.getLocalVariablesAsync(), id = (await f.figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.name === 'Roles').modes[0].modeId;
  return { asked, gaps: done.unstated.gaps.map((g) => `${g.at} [${g.kind}] ${g.why}`), value: (n) => vars.find((v) => v.name === n).valuesByMode[id] }; };
await ok('control: a variable whose library answers is imported once, and what is made of it holds it', async () => {
  const r = await drawnFar(async (key) => ({ id: 'V:far', key, name: 'Blue' })); assert.deepEqual([r.asked, r.gaps], [['k-blue'], []]); assert.equal(r.value('Text').id, 'V:far'); assert.equal(r.value('Mix').color.id, 'V:far');
});
for (const [name, importing, why] of [['refused', async () => { throw new Error('no such key'); }, 'no such key'], ['never answered', () => new Promise(() => {}), 'no answer in 0.05 s']]) await ok(`a library's variable whose import is ${name} is a gap: its alias drawn as its value, a colour made of it left, both said`, async () => {
  const r = await drawnFar(importing, 50);
  assert.deepEqual(r.gaps, [`Far/Blue [import] its library's variable would not import: ${why}`, 'Roles/Text in Light [alias] of Far/Blue, which is not reached: drawn as its value', ...['Light', 'Dark'].map((m) => `Roles/Mix in ${m} [value] made of Far/Blue, not reached: left at Figma's own`)]);
  assert.equal(W.isAlias(r.value('Text')), false); assert.equal(r.value('Text').b, 1);
});

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-tokens-'));
try {
  const projects = path.join(R, 'projects');
  for (const [label, lib, scratch] of [['good', 'GOODLIB', 'GOODSCRATCH'], ['bare', 'BARELIB', null], ['inplace', 'INLIB', 'INLIB'], ['branched', 'BRANCHEDLIB', 'ABRANCH'], ['kitted', 'KITTEDLIB', 'PUBLISHEDKIT']]) {
    const home = path.join(projects, label, 'figma-design-system'); fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [lib]: { name: label, ...(scratch && { draw: { scratch } }) } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: lib, roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  }
  // (a home of its own, with the Figma plugin in it: a runner has none installed, and the command refuses without one)
  const home = path.join(R, 'home'), plugin = path.join(home, '.claude/plugins/cache/any/figma/1.0.0'); fs.mkdirSync(plugin, { recursive: true });
  fs.writeFileSync(path.join(plugin, '.mcp.json'), JSON.stringify({ mcpServers: { figma: { type: 'http', url: 'https://figma.invalid/mcp' } } }));
  const stop = path.join(R, 'stop.mjs'), tokens = path.join(R, 'tokens.json');
  fs.writeFileSync(tokens, JSON.stringify(file)); fs.writeFileSync(path.join(R, 'roots'), '');
  fs.writeFileSync(stop, `import cp from 'node:child_process'; import net from 'node:net'; import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';
const stopAt = (what) => { fs.writeSync(2, 'STARTED ' + what + '\\n'); process.exit(99); };
for (const k of ['spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork']) { const real = cp[k]; cp[k] = (cmd, ...a) => (cmd === 'git' ? real(cmd, ...a) : stopAt(cmd)); }
net.Socket.prototype.connect = () => stopAt('a connection');
globalThis.fetch = async (u) => { const [, key, rest] = /\\/files\\/(\\w+)(.*)$/.exec(String(u)) || []; if (!key) return stopAt('a fetch of ' + u);
  return new Response(JSON.stringify(/^\\/versions/.test(rest) ? { versions: [] } : /^\\/(components|styles)/.test(rest) ? { meta: { components: /^PUBLISHED/.test(key) ? [{ updated_at: '2026-01-02' }] : [], styles: [] } } : { document: {}, ...(/BRANCH$/.test(key) && { mainFileKey: 'GOODLIB' }) })); };
syncBuiltinESMExports();
`);
  const run = (...args) => { const r = spawnSync(process.execPath, ['--import', stop, fileURLToPath(new URL('./to-figma-tokens.mjs', import.meta.url)), tokens, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, HOME: home, TOOLKIT_PROJECTS_ROOT: projects, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'cloud', FIGMA_TOKEN: 'none' } }); return { status: r.status, said: r.stdout + r.stderr }; };
  const into = (label, key, mode = '--run') => run(mode, '--project', label, '--into', key);
  await ok('the command refuses a library, another file, a branch, a published kit and a project with no scratch file, with nothing started', () => {
    for (const mode of ['--run', '--compare']) for (const [label, key, re] of [['good', 'GOODLIB', /GOODLIB is not its scratch file/], ['good', 'UNKNOWN', /UNKNOWN is not its scratch file/], ['bare', 'BARELIB', /no draw\.scratch/], ['inplace', 'INLIB', /the project's own library/], ['branched', 'ABRANCH', /is a branch of/], ['kitted', 'PUBLISHEDKIT', /is a published library/]]) {
      const r = into(label, key, mode); assert.equal(r.status, 2, r.said); assert.match(r.said, re); assert.match(r.said, /^refused: /m); assert.doesNotMatch(r.said, /STARTED/);
    }
  });
  await ok('control: into the scratch file it goes on, to the session it draws through', () => assert.match(into('good', 'GOODSCRATCH').said, /STARTED/));
  await ok('through the cloud a file a project registers is refused before the session, its parts having nothing to clear them; a caller that clears them goes on', () => {
    // (the toolkit's own copy of a public library, drawn in place: the one registered file the gates before this let by)
    fs.writeFileSync(path.join(projects, '.round-trip-public'), ''); fs.writeFileSync(path.join(R, 'roots'), `${projects}\n`);
    try {
      const no = into('inplace', 'INLIB'); assert.equal(no.status, 2, no.said); assert.match(no.said, /^refused: INLIB is a project's own registered file, and the cloud would keep its parts there/m); assert.doesNotMatch(no.said, /STARTED/);
      process.env.TOOLKIT_CLEARS_KEPT = 'eval'; assert.match(into('inplace', 'INLIB').said, /STARTED/);
    } finally { delete process.env.TOOLKIT_CLEARS_KEPT; fs.rmSync(path.join(projects, '.round-trip-public')); fs.writeFileSync(path.join(R, 'roots'), ''); }
  });
  await ok('a call with half its flags is refused, and one with none prints the code', () => {
    for (const args of [['--run'], ['--run', '--project', 'good'], ['--project', 'good', '--into', 'GOODSCRATCH'], ['--run', '--compare', '--project', 'good', '--into', 'GOODSCRATCH']]) { const r = run(...args); assert.equal(r.status, 2, r.said); assert.match(r.said, /usage/); }
    assert.equal(run().said, `${W.tokensCode(file)}\n`);
  });
} finally { fs.rmSync(R, { recursive: true, force: true }); }

if (failed.length) { console.log(`\n${failed.length} FAILED: ${failed.join('; ')}`); process.exit(1); }
console.log(`${n} passed`);
