#!/usr/bin/env node
/* Testing the tests' reading legs (README.md, Testing the tests): m1-button.mjs and m2-button.mjs run whole, browser and
   file reading included, against the stand-in tool in fixtures/sound-tool/ (ROUND_TRIP_TOOL, read in case.mjs). On its
   sound answer every leg and mark that can run without Figma holds; with one fault planted in its output (a wrong
   padding, a missing fact) the named leg or mark fails. exit.mjs must refuse a stand-in's run. The hidden plants are
   pointed at a folder that is not there, so 2c and 2f say "not checked" for them. Exit 0 when all is judged as it should
   be. Written by the test's hand. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadLists } from './capabilities.mjs';
import { tokenOf } from './judge.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STANDIN = path.join(HERE, 'fixtures', 'sound-tool', 'round-trip.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-sound-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const env = (extra = {}) => {
  const e = { ...process.env, ROUND_TRIP_TOOL: STANDIN, ROUND_TRIP_HIDDEN: path.join(TMP, 'no-hidden-plants'), ...extra };
  if (!('ROUND_TRIP_PROJECT' in extra)) delete e.ROUND_TRIP_PROJECT;
  return e;
};
const run = (test, extra) => new Promise((done) => {
  const p = spawn(process.execPath, [path.resolve(HERE, test)], { cwd: path.resolve(HERE, '..', '..', '..'), env: env(extra) });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out, line: (start) => out.split('\n').find((l) => l.trim().startsWith(start))?.trim() ?? `(no "${start}" line)` }));
});

let bad = 0;
const want = (ok, said) => { if (!ok) bad++; console.log(`${ok ? 'ok' : 'NOT'}: ${said}`); };

/* exit.mjs refuses a run with the stand-in set, before it writes anything to the plan's runs.tsv. */
{
  const plan = path.join(TMP, 'plan');
  fs.mkdirSync(plan);
  const r = spawnSync(process.execPath, [path.join(HERE, '..', 'exit.mjs'), '1', 'button'], { env: env({ ROUND_TRIP_PLAN: plan }), encoding: 'utf8' });
  want(r.status === 2 && /refused: ROUND_TRIP_TOOL is set/.test(r.stdout) && !fs.existsSync(path.join(plan, 'runs.tsv')), `exit.mjs refuses the stand-in (exit ${r.status}: ${r.stdout.trim().split('\n')[0]}), nothing logged`);
}
/* exit.mjs refuses a run against another plan folder, the stand-in unset, before it writes anything there. */
{
  const plan = path.join(TMP, 'plan-alone');
  fs.mkdirSync(plan);
  const alone = env({ ROUND_TRIP_PLAN: plan });
  delete alone.ROUND_TRIP_TOOL;
  const r = spawnSync(process.execPath, [path.join(HERE, '..', 'exit.mjs'), '1', 'button'], { env: alone, encoding: 'utf8' });
  want(r.status === 2 && /refused: ROUND_TRIP_PLAN is set/.test(r.stdout) && !fs.readdirSync(plan).length, `exit.mjs refuses another plan folder (exit ${r.status}: ${r.stdout.trim().split('\n')[0]}), nothing written`);
}
/* Each variable that moves what the tests read is refused alone, before anything runs: the hidden plants, a hand-set
   questions' nonce and the projects root (exit.mjs, tests/outside.mjs MOVERS); the scratch project's name is not. */
for (const [k, v, refused] of [['ROUND_TRIP_HIDDEN', TMP, true], ['ROUND_TRIP_KEEP_QUESTIONS', '1', true], ['TOOLKIT_PROJECTS_ROOT', TMP, true], ['NODE_OPTIONS', '--no-warnings', true], ['ROUND_TRIP_PROJECT', 'x', false]]) {
  const e = { ...process.env, [k]: v };
  for (const n of ['ROUND_TRIP_TOOL', 'ROUND_TRIP_PLAN', 'ROUND_TRIP_HIDDEN', 'ROUND_TRIP_KEEP_QUESTIONS', 'TOOLKIT_PROJECTS_ROOT', 'NODE_OPTIONS']) if (n !== k) delete e[n];
  const r = spawnSync(process.execPath, [path.join(HERE, '..', 'exit.mjs'), '2', 'button'], { env: e, encoding: 'utf8' });
  const said = new RegExp(`refused: ${k} is set`).test(r.stdout);
  want(refused ? r.status === 2 && said : !said, `exit.mjs ${refused ? 'refuses' : 'takes'} ${k} (exit ${r.status}: ${r.stdout.trim().split('\n')[0]})`);
}
/* HOME set by the caller moves nothing: the plan folder comes from the user record (tests/plan-folder.mjs). Read from
   where the run is logged, whatever the plan's state (swap 6, report 1c0f360b): the rows exit.mjs adds to runs.tsv in
   the folder plan-folder.mjs gives under the same environment, which must lie in the Projects folder of the user record's home, and
   nothing written under the moved HOME. This run's row is the one row whose commit column (exit.mjs's `git -C <root>
   rev-parse HEAD`) is a commit made for this run alone, in a repository under the temporary folder that GIT_DIR points
   exit.mjs's git at (its children run on a clean environment, so only that column follows it): another run logging at
   the same moment writes the toolkit's commit, never this one, and a run that logged nothing fails. */
{
  const e = { ...process.env, HOME: TMP };
  for (const n of ['ROUND_TRIP_TOOL', 'ROUND_TRIP_PLAN', 'ROUND_TRIP_HIDDEN', 'ROUND_TRIP_KEEP_QUESTIONS', 'TOOLKIT_PROJECTS_ROOT', 'NODE_OPTIONS', 'GIT_DIR', 'GIT_WORK_TREE']) delete e[n];
  const repo = path.join(TMP, 'run-commit'), g = (...a) => spawnSync('git', ['-c', 'user.name=test-sound', '-c', 'user.email=test-sound@localhost', '-C', repo, ...a], { env: e, encoding: 'utf8' });
  fs.mkdirSync(repo);
  g('init', '-q');
  g('commit', '-q', '--allow-empty', '-m', `test-sound ${process.pid} ${Date.now()} ${Math.random()}`);
  const stamp = (g('rev-parse', 'HEAD').stdout || '').trim();
  e.GIT_DIR = path.join(repo, '.git');
  const where = spawnSync(process.execPath, ['--input-type=module', '-e', `import { PLAN } from ${JSON.stringify(pathToFileURL(path.join(HERE, 'plan-folder.mjs')).href)}; console.log(PLAN);`], { env: e, encoding: 'utf8' }).stdout.trim();
  const log = path.join(where, 'runs.tsv'), rows = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []);
  const before = rows().length, since = new Date().toISOString();
  const r = spawnSync(process.execPath, [path.join(HERE, '..', 'exit.mjs'), '2', 'button'], { env: e, encoding: 'utf8' });
  const until = new Date().toISOString();
  const added = rows().slice(before).map((l) => l.split('\t')), mine = added.filter((c) => c[3] === stamp && c[0] >= since && c[0] <= until && c[1] === '2' && c[2] === 'button' && c[5] === String(r.status));
  const underHome = where.startsWith(path.join(os.userInfo().homedir, 'Projects') + path.sep);
  const strayed = fs.readdirSync(TMP, { recursive: true }).filter((f) => path.basename(String(f)) === 'runs.tsv');
  want(/^[0-9a-f]{40}$/.test(stamp) && underHome && mine.length === 1 && !strayed.length && !r.stdout.includes(TMP), `exit.mjs keeps its plan folder when HOME is moved (logged in ${where}: ${mine.length} row(s) of 2 button with exit ${r.status} under this run's own commit ${stamp.slice(0, 12) || '(none made)'}; ${strayed.length} runs.tsv under the moved HOME; exit ${r.status}: ${r.stdout.trim().split('\n')[0]})`);
}

/* A copy of the stand-in with take's source check off (REFERENCE.md, Testing the tests): it takes a fact with no source,
   so 2f must fail. The copy stands where the stand-in finds the case, two folders up (its CASE). */
const UNSOURCED = (() => {
  const dir = path.join(TMP, 'unsourced', 'fixtures', 'sound-tool'), check = "faults.push(`${file}: ${at(p)}: a fact with no source`);";
  fs.cpSync(path.dirname(STANDIN), dir, { recursive: true });
  fs.symlinkSync(path.join(HERE, 'cases'), path.join(TMP, 'unsourced', 'cases'));
  const f = path.join(dir, 'round-trip.mjs'), src = fs.readFileSync(f, 'utf8');
  if (src.split(check).length !== 2) return null;
  fs.writeFileSync(f, src.replace(check, ';'));
  return f;
})();

/* A copy of the tests where Figma's Variable gains a `unit` field in figma-nodes.json (report 2625e5d7): the ruling that
   Figma has no field for a token in another unit than px is stale there, so m2-button.mjs's 2b must fail naming it. The
   tests' own files are copied, as Node runs a linked file from where it lies; their cases, the fixtures and every other
   folder of tools/ are linked; outside.mjs finds figma-nodes.json two folders above the copy. */
const UNIT = (() => {
  const tools = path.resolve(HERE, '..', '..'), copy = path.join(TMP, 'unit', 'tools'), tests = path.join(copy, 'round-trip', 'tests'), contract = path.join(copy, 'component-contract');
  const link = (dir, into, own) => { for (const e of fs.readdirSync(dir)) if (!own.includes(e)) fs.symlinkSync(path.join(dir, e), path.join(into, e)); };
  fs.mkdirSync(tests, { recursive: true });
  fs.mkdirSync(contract);
  link(tools, copy, ['round-trip', 'component-contract']);
  link(path.join(tools, 'round-trip'), path.join(copy, 'round-trip'), ['tests']);
  link(path.join(tools, 'component-contract'), contract, ['figma-nodes.json']);
  for (const e of fs.readdirSync(HERE)) {
    if (/\.(mjs|json)$/.test(e)) fs.copyFileSync(path.join(HERE, e), path.join(tests, e));
    else fs.symlinkSync(path.join(HERE, e), path.join(tests, e));
  }
  const nodes = JSON.parse(fs.readFileSync(path.join(tools, 'component-contract', 'figma-nodes.json'), 'utf8'));
  nodes.objects.Variable.props.push('unit');
  fs.writeFileSync(path.join(contract, 'figma-nodes.json'), JSON.stringify(nodes));
  return path.join(tests, 'm2-button.mjs');
})();
const m2Unit = run(UNIT);

/* A stand-in Figma (REFERENCE.md, Testing the tests): what the bridge would answer m1-button.mjs's read of the drawn sets,
   built from expected.json as test-judge.mjs's sound fakes are: one variant per weight, scale and state, the root, its
   label and a placed caret holding the light answers in the Plugin API's own fields, each tokened answer bound to a
   variable named for its token, whose light and dark values are the answers'. `wider` draws one variant's end padding 1px
   wider, the wrong value m1's Figma leg must name. */
const EXPECTED = JSON.parse(fs.readFileSync(path.join(HERE, 'cases', 'go-button', 'expected.json'), 'utf8'));
const FACTS = JSON.parse(fs.readFileSync(path.join(HERE, 'cases', 'go-button', 'facts.json'), 'utf8'));
function standInFigma({ wider = false, pinned = false } = {}) {
  const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255, a: 1 });
  const variables = {}, idOf = (t) => `V:${t}`;
  for (const c of EXPECTED.cases) for (const [mode, answers] of Object.entries(c.values)) for (const a of Object.values(answers)) {
    const t = tokenOf(a);
    if (!t) continue;
    variables[idOf(t)] ||= { name: t.replace(/\./g, '/'), collection: 'C:mode', values: {} };
    variables[idOf(t)].values[mode === 'dark' ? 'M:dark' : 'M:light'] = typeof a.value === 'string' && a.value.startsWith('#') ? rgb(a.value) : a.value;
  }
  const at = (a) => (tokenOf(a) ? idOf(tokenOf(a)) : null);
  const paint = (a) => (a.value === 'none' ? [] : [{ type: 'SOLID', visible: true, opacity: a.value.length === 9 ? parseInt(a.value.slice(7), 16) / 255 : 1, color: rgb(a.value), bound: at(a) }]);
  const bound = (pairs) => Object.fromEntries(pairs.filter(([, a]) => a && at(a)).map(([f, a]) => [f, at(a)]));
  const node = (type, fields, b, extra = {}) => ({ id: `n${Math.random().toString(36).slice(2, 8)}`, type, visible: true, fields, bound: b, refs: null, modes: { 'C:mode': 'M:light' }, explicit: {}, children: [], ...extra });
  const SPOT = { start: 'MIN', center: 'CENTER', end: 'MAX', 'space-between': 'SPACE_BETWEEN' };
  const effects = (s) => (s === 'none' ? [] : s.split(/,(?![^(]*\))/).map((one) => {
    const [, r, g, b, a = '1', x, y, blur, spread, inset] = one.trim().match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px( inset)?$/);
    return { type: inset ? 'INNER_SHADOW' : 'DROP_SHADOW', visible: true, color: { r: r / 255, g: g / 255, b: b / 255, a: +a }, offset: { x: +x, y: +y }, radius: +blur, spread: +spread, bound: null };
  }));
  const states = Object.fromEntries(FACTS.facts.filter((f) => f.kind === 'state').map((f) => [f.name, f.value.figma.split('=')]));
  const variants = new Map();
  for (const c of EXPECTED.cases) {
    const v = { weight: c.props.weight, scale: c.props.scale, [states[c.state][0]]: states[c.state][1] }, key = JSON.stringify(v);
    if (variants.has(key)) continue;
    const L = c.values.light, side = (s) => L[`A.line.${s}.width`];
    const [h, vv] = L['A.align'].value.split(', ');
    const root = node('COMPONENT', {
      fills: paint(L['A.ground']), strokes: side('top').value ? paint(L['A.line.top.colour']) : [], strokeTopWeight: side('top').value, strokeRightWeight: side('right').value, strokeBottomWeight: side('bottom').value, strokeLeftWeight: side('left').value, dashPattern: [],
      topLeftRadius: L['A.corner.tl'].value, topRightRadius: L['A.corner.tr'].value, bottomRightRadius: L['A.corner.br'].value, bottomLeftRadius: L['A.corner.bl'].value,
      paddingTop: L['A.pad.top'].value, paddingBottom: L['A.pad.bottom'].value, paddingLeft: L['A.pad.left'].value, paddingRight: L['A.pad.right'].value + (wider && !variants.size ? 1 : 0), itemSpacing: L['A.gap'].value,
      layoutMode: 'HORIZONTAL', primaryAxisAlignItems: SPOT[h], counterAxisAlignItems: SPOT[vv], layoutSizingHorizontal: L['A.width'].value === 'hug' ? 'HUG' : 'FIXED', layoutSizingVertical: 'HUG',
      width: typeof L['A.width'].value === 'number' ? L['A.width'].value : 100, height: L['A.height'].px ?? L['A.height'].value, opacity: L['A.opacity'].value, effects: effects(L['A.shadow'].value),
    }, bound(Object.entries({ paddingTop: L['A.pad.top'], paddingBottom: L['A.pad.bottom'], paddingLeft: L['A.pad.left'], paddingRight: L['A.pad.right'], itemSpacing: L['A.gap'], topLeftRadius: L['A.corner.tl'], topRightRadius: L['A.corner.tr'], bottomRightRadius: L['A.corner.br'], bottomLeftRadius: L['A.corner.bl'], strokeTopWeight: side('top'), strokeRightWeight: side('right'), strokeBottomWeight: side('bottom'), strokeLeftWeight: side('left') })));
    const label = node('TEXT', {
      characters: L['B.words'].value, fontName: { family: L['B.face'].value, style: 'Medium' }, fontWeight: L['B.weight'].value, fontSize: L['B.size'].value, lineHeight: { unit: 'PIXELS', value: L['B.lineHeight'].value },
      letterSpacing: { unit: 'PIXELS', value: L['B.letterSpacing'].value }, fills: paint(L['B.colour']), textCase: { none: 'ORIGINAL', uppercase: 'UPPER' }[L['B.case'].value], textDecoration: { none: 'NONE', underline: 'UNDERLINE' }[L['B.underline'].value],
    }, bound(Object.entries({ fontSize: L['B.size'], lineHeight: L['B.lineHeight'], letterSpacing: L['B.letterSpacing'] })), { refs: { characters: 'wording#1:0' } });
    const line = node('VECTOR', { fills: paint(L['C.fill']), strokes: paint(L['C.stroke']), strokeWeight: L['C.strokeWidth'].value }, bound(Object.entries({ strokeWeight: L['C.strokeWidth'] })));
    const caret = node('INSTANCE', { width: L['C.size'].value, height: L['C.size'].value }, {}, { refs: { visible: 'caret#1:1' }, main: { id: 'stand-in:caret', name: 'Caret icon', set: null }, children: [line], ...(pinned && { explicit: { 'C:mode': 'M:light' } }) });
    root.children = [label, caret];
    variants.set(key, { variant: v, node: root });
  }
  return {
    sets: [
      { contract: 'c_caret_icon', node: 'stand-in:caret', type: 'COMPONENT', name: 'Caret icon', properties: {}, variants: [{ variant: null, node: node('COMPONENT', {}, {}) }] },
      { contract: 'c_go_button', node: 'stand-in:go', type: 'COMPONENT_SET', name: 'Go button', properties: { 'wording#1:0': { type: 'TEXT', defaultValue: 'Next step' }, 'caret#1:1': { type: 'BOOLEAN', defaultValue: true } }, variants: [...variants.values()] },
    ],
    variables, collections: { 'C:mode': { name: 'mode', modes: { 'M:light': 'light', 'M:dark': 'dark' }, default: 'M:light' } },
  };
}
const figmaFile = (name, opts) => { const f = path.join(TMP, `${name}.json`); fs.writeFileSync(f, JSON.stringify(standInFigma(opts))); return f; };
const figmaRuns = Promise.all([run('m1-button.mjs', { ROUND_TRIP_PROJECT: 'stand-in', ROUND_TRIP_FIGMA: figmaFile('figma') }), run('m1-button.mjs', { ROUND_TRIP_PROJECT: 'stand-in', ROUND_TRIP_FIGMA: figmaFile('figma-wider', { wider: true }) }), run('m1-button.mjs', { ROUND_TRIP_PROJECT: 'stand-in', ROUND_TRIP_FIGMA: figmaFile('figma-pinned', { pinned: true }) })]);

const [m1, m2, m1Padding, m2Fact, m2Unsourced, m1Warn, m2Unnamed, m2Held, m2Role, m2Trigger, m2One, m2Home, m2NoAt] = await Promise.all([run('m1-button.mjs'), run('m2-button.mjs'), run('m1-button.mjs', { ROUND_TRIP_PLANT: 'padding' }), run('m2-button.mjs', { ROUND_TRIP_PLANT: 'fact' }), UNSOURCED ? run('m2-button.mjs', { ROUND_TRIP_TOOL: UNSOURCED }) : null, run('m1-button.mjs', { ROUND_TRIP_PLANT: 'warn' }), ...['unnamed', 'held', 'role', 'trigger', 'one', 'home', 'noat'].map((p) => run('m2-button.mjs', { ROUND_TRIP_PLANT: p }))]);

/* m1 on the sound answer: the web component holds; Figma waits for a project, React for its install. */
want(m1.code === 1 && /^m1 button: [12] of 3 legs hold$/.test(m1.line('m1 button:')), `m1 sound: ${m1.line('m1 button:')} (exit ${m1.code})`);
want(m1.line('web component:') === 'web component: holds', `m1 sound: ${m1.line('web component:')}`);
want(m1.line('figma:').startsWith('figma: not checked: ROUND_TRIP_PROJECT'), `m1 sound: ${m1.line('figma:')}`);
const react = m1.line('react:');
want(react === 'react: holds' || react === 'react: not checked: React not installed', `m1 sound: ${react}`);

/* m2 on the sound answer: each mark that runs without Figma holds; 2b's values wait on Figma, 2c's rows and 2f's
   guesses on the hidden plants. */
const marks = {
  '2a': (s) => s === 'holds',
  '2b': (s) => s.startsWith('not checked: both sides read back the same; the values: figma: not checked') && !s.includes('web component'),
  '2c': (s) => s.startsWith('not checked: the 2 open rows are caught and the sound tables taken'),
  '2d': (s) => s === 'holds',
  '2e': (s) => s === 'holds',
  '2f': (s) => s.startsWith('not checked: the open guesses are stopped'),
};
for (const [id, ok] of Object.entries(marks)) {
  const line = m2.line(`${id} `), say = line.slice(line.indexOf(': ') + 2);
  want(ok(say), `m2 sound: ${line.slice(0, 220)}`);
}
for (const beside of ['towards the page:', 'the same twice:']) want(m2.line(beside).endsWith('holds') || m2.line(beside).includes(': holds'), `m2 sound: ${m2.line(beside).slice(0, 120)}`);
want(!m2.line('times:').includes('fails'), `m2 sound: ${m2.line('times:').slice(0, 80)}…`);
/* The capabilities line names exactly what the stand-in's table.json and losses.json leave out of the three lists: counted
   here by a plain set difference, not by capabilities.mjs's own uncovered(). The stand-in names no loss, so the line fails. */
{
  const line = m2.line('capabilities:'), lists = await loadLists();
  if (lists.why) want(line === `capabilities: not checked: ${lists.why}`, `m2 sound: ${line.slice(0, 160)}`);
  else {
    const own = (f) => JSON.parse(fs.readFileSync(path.join(path.dirname(STANDIN), f), 'utf8'));
    const table = own('table.json'), losses = own('losses.json');
    const left = Object.entries({ figma: 'figma', css: 'css', button: 'html' }).flatMap(([list, field]) => {
      const held = new Set([...table.rows.flatMap((r) => [].concat(r[field] ?? [])), ...[...losses.losses, ...losses.out].filter((e) => e.list === list).map((e) => e.name)]);
      return lists[list].filter((n) => !held.has(n)).map((n) => `${list}: ${n}`);
    });
    const shown = `${left.slice(0, 5).join('; ')}${left.length > 5 ? `; and ${left.length - 5} more` : ''}`;
    const said = left.length ? line.startsWith(`capabilities: fails: ${left.length} entries neither held nor named (`) && line.endsWith(`): ${shown}`) : line.startsWith('capabilities: holds:');
    want(said, `m2 sound: ${line.slice(0, 100)}… names the ${left.length} entries the stand-in leaves out`);
  }
}
want(m2.code === 1, `m2 sound exits ${m2.code}, never 0 while Figma and the pictures are not checked`);

/* m1's Figma leg on the stand-in Figma: the sound drawing is judged with nothing wrong, only the ring and the caret's
   path not checked (no Figma field holds them as the answer gives them); one variant's end padding drawn 1px wider fails
   the leg, named; a caret instance that sets the mode to light itself keeps its vector light on the dark reading (the nearest
   wins), so the caret's stroke is named wrong there. */
{
  const [sound, wider, pinned] = await figmaRuns;
  const s = sound.line('figma:'), w = wider.line('figma:');
  want(/^figma: not checked: strong s rest · light · A\.ring\.width: Figma has no field for an outline/.test(s) && !/fails/.test(sound.out.split('\n').filter((l) => /^ {4}/.test(l) && /· /.test(l)).join('\n')), `m1, the stand-in Figma drawn sound: ${s.slice(0, 160)}`);
  want(/^figma: fails: strong s rest · light · A\.pad\.right: wrong value, 10 where the answer is 9/.test(w), `m1, one variant's end padding drawn 1px wider in the stand-in Figma: ${w.slice(0, 160)}`);
  want(/strong s rest · dark · C\.stroke: wrong value, "#fdfcfb" where the answer is "#1a1715"/.test(pinned.out), `m1, the caret instance set to light in the stand-in Figma: ${pinned.line('figma:').slice(0, 160)}`);
}

/* One fault planted in the stand-in's output, and the named leg or mark fails. */
const padded = m1Padding.line('web component:');
want(padded.startsWith('web component: fails:') && /A\.pad\.right: wrong value, 17 where the answer is 16/.test(m1Padding.out), `m1, the end padding planted 1px wider: ${padded.slice(0, 160)}`);
const lost = m2Fact.line('2a ');
want(/2a every fact has a home: fails: 1 of \d+ facts have no home: F055/.test(lost), `m2, the event fact dropped: ${lost.slice(0, 160)}`);
want(/^2a .*: fails: 1 facts listed with a home that is no fact in the contract: event contract\.json#\/facts\/\d+(;|$)/.test(m2Home.line('2a ')), `m2, the event fact listed at a home past the contract's facts: ${m2Home.line('2a ').slice(0, 200)}`);
want(m2Fact.line('2d ').endsWith('holds'), `m2, the event fact dropped: 2d still holds, so the plant is named where it is`);
/* 2b judges a read-back by what each side can hold (report 3a8470b9): a read that names no loss fails, one that drops a
   token both sides hold fails, one that drops the role neither side holds still reads back the same; one that drops, from Figma, who enters
   the hover state fails, as its trigger holds it. */
want(/^2b .*: fails: figma's read names no loss at the home of \d+ facts it cannot hold: .*; css's read names no loss at the home of \d+ facts/.test(m2Unnamed.line('2b ')), `m2, a read that names no loss: ${m2Unnamed.line('2b ').slice(0, 200)}`);
want(/^2b .*: fails: figma read back 1 facts lost and 0 not in the contract: \{[^}]*"token":"step\.wide".*; css read back 1 facts lost/.test(m2Held.line('2b ')), `m2, a read that drops step.wide: ${m2Held.line('2b ').slice(0, 200)}`);
want(m2Role.line('2b ') === m2.line('2b '), `m2, a read that drops the role neither side holds: 2b reads as the sound one (${m2Role.line('2b ').slice(0, 120)})`);
want(/^2b .*: fails: figma read back 1 facts lost and 1 not in the contract: \{[^}]*"kind":"state"[^;]*"by":"person"/.test(m2Trigger.line('2b ')), `m2, a Figma read that drops who enters the hover state, which a Reaction's ON_HOVER trigger holds: ${m2Trigger.line('2b ').slice(0, 200)}`);
/* A loss names its fact by its home, so one loss of a kind covers no other fact of it (report 096d4a1e): a Figma read that
   drops both roles and names the first alone fails on the second, and its css read, naming both, on nothing. */
const one = m2One.line('2b ');
want(/^2b .*: fails: figma's read names no loss at the home of 1 facts it cannot hold: role contract\.json#\/facts\/\d+(;|$)/.test(one) && !one.includes("css's read"), `m2, a Figma read that drops two roles and names one loss: ${one.slice(0, 200)}`);
/* A loss with no `at` names no fact, so it never covers a fact listed with no home: 2b names the roles unnamed. */
want(/^2b .*: fails: figma's read names no loss at the home of \d+ facts it cannot hold: role \(no home\)/.test(m2NoAt.line('2b ')), `m2, the roles listed with no home and their losses named with no at: ${m2NoAt.line('2b ').slice(0, 200)}`);
const unit = (await m2Unit).line('2b ');
want(/^2b .*: fails: .*the test's ruling that figma has no field for a token in a unit other than px is stale: its source now has unit(;|$)/.test(unit), `m2, run where Figma's Variable gains a unit field: 2b fails on the stale ruling: ${unit.slice(0, 200)}`);
/* React's own warning during render fails the React leg, naming it; with React not installed the leg is not checked. */
const warned = m1Warn.line('react:');
want(react === 'react: not checked: React not installed' ? warned === react : /^react: fails: React warned while rendering: .*Invalid DOM property `class`/.test(warned), `m1, the React button's class written as class: ${warned.slice(0, 160)}`);
if (!UNSOURCED) want(false, 'the stand-in\'s source check is not the one line test-sound turns off: the copy could not be made');
else {
  const taken = m2Unsourced.line('2f ');
  want(/^2f .*: fails: .*a fact with no source in the start: take exited 0, not a stop/.test(taken), `m2, a stand-in that takes a fact with no source: ${taken.slice(0, 200)}`);
}

console.log(bad ? `test-sound: ${bad} judged wrong` : 'test-sound: the stand-in holds every leg and mark that runs without Figma; the plants named; exit.mjs refuses the stand-in');
process.exitCode = bad ? 1 : 0;
