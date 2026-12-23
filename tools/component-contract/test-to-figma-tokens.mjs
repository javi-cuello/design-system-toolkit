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
import * as W from './to-figma-tokens.mjs';

let n = 0; const failed = [];
const ok = async (name, fn) => { try { await fn(); n++; console.log(`ok ${name}`); } catch (e) { failed.push(name); console.log(`FAIL ${name}\n${e.message}`); } };
const execIn = (f) => (code) => new Function('figma', `return (async () => { ${code} })()`)(f.figma);
const stateOf = async (f) => JSON.stringify([await f.figma.variables.getLocalVariableCollectionsAsync(), await f.figma.variables.getLocalVariablesAsync()]);
const file = { collections: {
  Roles: { modes: ['Light', 'Dark'], defaultMode: 'Light', types: { Text: 'COLOR' }, values: { Light: { Text: '#ff000080' }, Dark: { Text: '#00ff00' } }, alias: { Light: { Text: 'Red' } }, scopes: { Text: ['TEXT_FILL', 'SHAPE_FILL'] }, codeSyntax: { Text: { WEB: 'var(--text)' } }, descriptions: { Text: 'Words.' } },
  Base: { modes: ['Value'], defaultMode: 'Value', types: { Red: 'COLOR', Gap: 'FLOAT', Fast: 'TIMING' }, values: { Value: { Red: '#ff000080', Gap: 8, Fast: 0.2 } }, hidden: ['Red'] } } };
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
  const f = fakeFigma({}), said = [];
  const c = await execIn(f)(W.compareCode(file));
  assert.deepEqual(c, { added: ['Roles/Text', 'Base/Red', 'Base/Gap', 'Base/Fast'], differs: [], fileOnly: [], same: [] });
  assert.equal(await W.drawTokens(execIn(f), file, { say: (x) => said.push(x) }), null); assert.equal(await stateOf(f), '[[],[]]');
  let before = null;
  // (each call says what it does there, or neither door sends it: draw-target.mjs sendRefusal)
  const does = [], left = [], telling = (code, say) => { left.push(say.leaves); does.push([say.does, sendRefusal('SCRATCH', { ...say, code, facts: () => ({ registered: new Set(), unread: [], toolkitLibraries: new Set() }) })]); return execIn(f)(code); };
  const done = await W.drawTokens(telling, file, { run: true, say: async () => { before = stateOf(f); } });
  assert.deepEqual(does, [['reads', null], ['writes', null]]);
  // (what it says it leaves is what its code leaves: the deadline's own names, and no import, which it never makes)
  assert.doesNotMatch(W.compareCode(file), /import\w*Async/); assert.doesNotMatch(left[0], /import/); for (const k of ['__due', '__wake', '__after', '__bounded']) assert.ok(left[0].includes(k), k);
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
  const untyped = edited((x) => { delete x.Base.types.Gap; }), said = [];
  assert.deepEqual((await execIn(f)(W.compareCode(untyped))).fileOnly, []);
  for (const run of [false, true]) { said.length = 0; await W.drawTokens(execIn(f), untyped, { run, say: (x) => said.push(x) }); assert.equal(said.join('\n').split('? Base/Gap [type] not stated').length, 2, `the token file's own gap is said once, run ${run}`); }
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

const R = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-tokens-'));
try {
  const projects = path.join(R, 'projects');
  for (const [label, lib, scratch] of [['good', 'GOODLIB', 'GOODSCRATCH'], ['bare', 'BARELIB', null], ['inplace', 'INLIB', 'INLIB'], ['branched', 'BRANCHEDLIB', 'ABRANCH'], ['kitted', 'KITTEDLIB', 'PUBLISHEDKIT']]) {
    const home = path.join(projects, label, 'figma-design-system'); fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(path.join(home, 'design-system-context.md'), `# ${label}\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { [lib]: { name: label, ...(scratch && { draw: { scratch } }) } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: lib, roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
  }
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
  const run = (...args) => { const r = spawnSync(process.execPath, ['--import', stop, fileURLToPath(new URL('./to-figma-tokens.mjs', import.meta.url)), tokens, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: projects, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'cloud', FIGMA_TOKEN: 'none' } }); return { status: r.status, said: r.stdout + r.stderr }; };
  const into = (label, key, mode = '--run') => run(mode, '--project', label, '--into', key);
  await ok('the command refuses a library, another file, a branch, a published kit and a project with no scratch file, with nothing started', () => {
    for (const mode of ['--run', '--compare']) for (const [label, key, re] of [['good', 'GOODLIB', /GOODLIB is not its scratch file/], ['good', 'UNKNOWN', /UNKNOWN is not its scratch file/], ['bare', 'BARELIB', /no draw\.scratch/], ['inplace', 'INLIB', /the project's own library/], ['branched', 'ABRANCH', /is a branch of/], ['kitted', 'PUBLISHEDKIT', /is a published library/]]) {
      const r = into(label, key, mode); assert.equal(r.status, 2, r.said); assert.match(r.said, re); assert.match(r.said, /^refused: /m); assert.doesNotMatch(r.said, /STARTED/);
    }
  });
  await ok('control: into the scratch file it goes on, to the session it draws through', () => assert.match(into('good', 'GOODSCRATCH').said, /STARTED/));
  await ok('a call with half its flags is refused, and one with none prints the code', () => {
    for (const args of [['--run'], ['--run', '--project', 'good'], ['--project', 'good', '--into', 'GOODSCRATCH'], ['--run', '--compare', '--project', 'good', '--into', 'GOODSCRATCH']]) { const r = run(...args); assert.equal(r.status, 2, r.said); assert.match(r.said, /usage/); }
    assert.equal(run().said, `${W.tokensCode(file)}\n`);
  });
} finally { fs.rmSync(R, { recursive: true, force: true }); }

if (failed.length) { console.log(`\n${failed.length} FAILED: ${failed.join('; ')}`); process.exit(1); }
console.log(`${n} passed`);
