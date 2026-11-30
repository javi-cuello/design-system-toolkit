#!/usr/bin/env node
// tools/component-contract/offline-figma.mjs: the Figma leg's drawing run in Node, its drawn shape held to an accepted copy;
// and eval.mjs's guards beside it: an accept that gives up a component accepted as the same only by name, and the Figma
// leg's ledger line.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { offlineRun, compareLibrary, shapeDiff, acceptedFile, offlineFile, fakeFigma, runOffline, nodeSetsFrom, nodeSetsJson, readAccepted, perLine, codeKey, keyAt, baseOf, blame, outsideKey, drawLibrary } from './offline-figma.mjs';
import { lostOf, refusedLoss, figmaRoundLines, acceptOutcome, checkOutcome, counts } from './eval.mjs';
import * as T from './to-figma.mjs';

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };
const HERE = path.dirname(fileURLToPath(import.meta.url));

// a project of one component: a rule (a frame holding a Figma line, stroked) and a box that clips
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-'));
const home = path.join(root, 'p', 'figma-design-system');
const comps = path.join(home, 'snapshot', 'components');
fs.mkdirSync(path.join(comps, 'rule'), { recursive: true });
fs.mkdirSync(path.join(home, 'round-trip'), { recursive: true });
fs.writeFileSync(path.join(home, 'design-system-context.md'), '# p\n');
fs.writeFileSync(path.join(home, 'snapshot', 'tokens.json'), JSON.stringify({ collections: {}, textStyles: [], effects: [] }));
fs.writeFileSync(path.join(home, 'snapshot', 'index.json'), JSON.stringify({ components: { rule: { name: 'Rule', page: 'Rules' } } }));
fs.writeFileSync(path.join(comps, 'rule', 'figma.json'), JSON.stringify({ name: 'Rule', id: '1:1', page: 'Rules', props: {}, key: 'a'.repeat(40),
  default: { name: 'Rule', type: 'COMPONENT', w: 120, h: 20, layout: 'VERTICAL', pad: [0, 0, 0, 8], gap: 4, wrap: false, align: 'CENTER/MIN', sizing: 'FIXED/HUG', children: [
    { name: 'Divider', type: 'LINE', w: 112, h: 0, x: 8, y: 0, index: 0, sizing: 'FILL/FIXED', strokes: ['#cccccc'], strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER' },
    { name: 'Box', type: 'FRAME', w: 20, h: 10, x: 8, y: 4, index: 1, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, wrap: false, align: 'MIN/MIN', sizing: 'FIXED/FIXED', clips: true, fills: ['#ff0000'], children: [] }] }, variants: [] }));
fs.writeFileSync(path.join(home, 'round-trip', 'panel.json'), JSON.stringify({ components: ['rule'] }));
// (the roots an accept registers, in a file of the test's own, never this machine's)
const roots = path.join(root, 'round-trip-roots');
const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: roots };
const was = process.env.TOOLKIT_PROJECTS_ROOT, wasRoots = process.env.TOOLKIT_ROUND_TRIP_ROOTS;
process.env.TOOLKIT_PROJECTS_ROOT = root; process.env.TOOLKIT_ROUND_TRIP_ROOTS = roots;
const said = [];
const say = (l) => said.push(l);
// a drawing changed after the fact: every line's strokes and every frame's clip set as `after` says, as a change to
// to-figma.mjs would leave them (2026-11-30: the lines drawn with no stroke, the clips turned off)
const changed = (after) => ({ ...T, pluginCode: (...a) => T.pluginCode(...a).replace(/return __res;$/, `{ const s = await figma.getNodeByIdAsync(__res.set); for (const x of s.findAll(() => true)) { ${after} } }\nreturn __res;`) });
try {
  // (a) the eval.mjs route: no accepted copy fails the check; an accept takes it; the same drawing then passes
  const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'eval.mjs'), '--projects', 'p', '--offline-figma', ...a], { encoding: 'utf8', env });
  const none = cli('--check');
  ok('--offline-figma --check with nothing accepted fails, saying how to accept', none.status === 1 && /--offline-figma --accept once/.test(none.stdout), none.stdout + none.stderr);
  const took = cli('--accept');
  ok('--offline-figma --accept writes each component\'s drawn shape beside its readings and the accepted copy', took.status === 0 && fs.existsSync(acceptedFile(home)) && fs.existsSync(offlineFile(home, 'rule')), took.stdout + took.stderr);
  const again = cli('--check');
  ok('…and a check of the same drawing passes: the stand-in draws the same every time', again.status === 0 && /every offline drawing as accepted/.test(again.stdout), again.stdout + again.stderr);
  ok('…a stray argument or both modes is a usage error', cli('--check', '--accept').status === 2 && cli('rule').status === 2);
  const shape = JSON.parse(fs.readFileSync(offlineFile(home, 'rule'), 'utf8')).shape;
  const line = Object.entries(shape).find(([, x]) => x.type === 'LINE'), box = Object.entries(shape).find(([at]) => at.endsWith('/Box'));
  ok('the drawn shape keeps each node by its path, with its type, strokes, clip, auto layout and padding', !!line && 'strokes' in line[1] && !!box && 'clipsContent' in box[1]
    && Object.values(shape).some((x) => x.layoutMode === 'VERTICAL' && x.paddingLeft === 8 && x.itemSpacing === 4), shape);

  // (b) today's two cuts, made after an accept of a drawing that stroked its lines and clipped: the check fails, naming the
  // component and each node's change
  said.length = 0;
  await offlineRun(['p'], { accept: true, say, toFigma: changed("if (x.type === 'LINE') { x.strokes = [{ type: 'SOLID', color: { r: 0.8, g: 0.8, b: 0.8 } }]; } if (x.type === 'FRAME') x.clipsContent = true;") });
  said.length = 0;
  const rc = await offlineRun(['p'], { check: true, say, toFigma: changed("if (x.type === 'LINE') x.strokes = []; if (x.type === 'FRAME') x.clipsContent = false;") });
  const out = said.join('\n');
  ok('a line drawn without its stroke fails the check, the line\'s path and its strokes named', rc === 1 && new RegExp(`${line[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} strokes: \\[`).test(out), out);
  ok('…and a clip turned off, the node and clipsContent true → false', /\/Box clipsContent: true → false/.test(out), out);
  ok('…the component is named with its count of changes, and how to accept them', /^ {2}rule: \d+ change\(s\)$/m.test(out) && /--offline-figma --accept/.test(out), out);
  // (c) the land's check: every registered root's accepted libraries, from a run under another root
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-none-'));
  const land = (r) => spawnSync(process.execPath, [path.join(HERE, 'offline-figma.mjs'), '--check-registered'], { encoding: 'utf8', env: { ...env, TOOLKIT_PROJECTS_ROOT: empty, TOOLKIT_ROUND_TRIP_ROOTS: r } });
  const landed = land(roots);
  ok('an accept registers its root, and the land\'s check finds its library there and fails on the change, printing it', fs.readFileSync(roots, 'utf8').trim() === path.resolve(root) && landed.status === 1 && /rule: \d+ change/.test(landed.stdout), landed.stdout + landed.stderr);
  const nothing = land(path.join(empty, 'none'));
  ok('…with no library accepted anywhere it is a skip (77), never a pass', nothing.status === 77 && /^skip:/m.test(nothing.stdout), nothing.stdout);
  fs.rmSync(empty, { recursive: true, force: true });
  ok('…a component not in the accepted copy is said, never passed', compareLibrary({}, { rule: { shape: {} } }).unaccepted[0] === 'rule');
  ok('…a node gone or new, or a drawing that failed, is a change', shapeDiff({ shape: { a: { type: 'FRAME' } } }, { shape: {} })[0].field === '(node)' && shapeDiff({ shape: {} }, { error: 'boom' })[0].field === 'error');
} finally {
  if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
  if (wasRoots === undefined) delete process.env.TOOLKIT_ROUND_TRIP_ROOTS; else process.env.TOOLKIT_ROUND_TRIP_ROOTS = wasRoots;
}

// the stand-in on its own: a Figma line is made with Figma's default stroke, kept in the shape unless the drawing clears it
{
  const fake = fakeFigma();
  const r = await runOffline('const s = figma.combineAsVariants([figma.createComponent()], figma.currentPage); s.children[0].appendChild(figma.createLine()); return { set: s.id, missing: [] };', fake);
  const l = Object.values(r.shape || {}).find((x) => x.type === 'LINE');
  ok('the stand-in\'s line carries Figma\'s default stroke, and the shape says it unwritten', !!l && l.strokes.length === 1 && l.strokeWeight === 1, r);
}

// an accept gives up a component accepted as the same only by name; a check says it as lost, a stale one too
{
  const accepted = { figma: { a: 0, b: 0, c: 3, d: 0, e: 0 }, 'figma left': { e: 1 } };
  const legs = { figma: { a: { rows: [] }, b: { rows: [{ at: 'x' }] }, c: { rows: [] }, d: { rows: [], stale: 'its spec moved' }, e: { rows: [{ at: 'y' }] } } };
  const lost = lostOf(accepted, legs);
  ok('lost: the same as accepted and now differing or stale, by name; one accepted differing, or with rows left to code, is not', JSON.stringify(lost.map((l) => l.component)) === '["b","d"]' && /differing/.test(lost[0].why) && /stale/.test(lost[1].why), lost);
  ok('…one accepted as the same and not measured at all is lost too', lostOf({ self: { z: 0 } }, { self: {} })[0].why === 'not measured');
  ok('…a leg not measured in this run is left as it is', lostOf({ self: { z: 0 } }, { figma: {} }).length === 0);
  ok('an accept with a loss not named is refused, naming each; named with --lose, it goes through', /b \(1 differing row\(s\)\)/.test(refusedLoss(lost, ['d']) || '') && !/ d \(/.test(refusedLoss(lost, ['d'])) && refusedLoss(lost, ['b', 'd']) === null);
  const src = fs.readFileSync(path.join(HERE, 'eval.mjs'), 'utf8');
  ok('…eval.mjs refuses its accept on it and its check says each lost one', /acceptOutcome\(was, readJson\(causesFile\)/.test(src) && /checkOutcome\(was, now, m\.legs\)/.test(src) && /opt\('--lose'\)/.test(src));
}

// the Figma leg's count goes to the rounds ledger with the toolkit's commit, at a draw's end and at an accept
{
  const m = { legs: { self: { a: { rows: [] } }, figma: { a: { rows: [] }, b: { rows: [{ at: 'x', library: 1, drawn: 2 }] }, c: { rows: [], stale: 'moved' } } } };
  const lines = figmaRoundLines('p', m, { commit: 'abc', date: 'd', at: 'draw' });
  ok('a Figma ledger line: its leg alone, the commit, the same and stale counts, and what wrote it', lines.length === 1 && lines[0].leg === 'figma' && lines[0].commit === 'abc' && lines[0].same === 1 && lines[0].stale === 1 && lines[0].of === 3 && lines[0].at === 'draw', lines);
  ok('…none where the leg has no reading', figmaRoundLines('p', { legs: { figma: {} } }, { commit: 'abc', date: 'd', at: 'accept' }).length === 0);
  const src = fs.readFileSync(path.join(HERE, 'eval.mjs'), 'utf8');
  ok('…eval.mjs writes one after a --draw and at an --accept', /at: 'draw'/.test(src) && /at: 'accept'/.test(src));
}
// the stand-in's nodes have their type's properties as Figma's typings declare them: what a drawing asks of a node
// before it writes (a radius, a per-side weight, a cap) it writes here as there; what a type lacks it refuses
{
  const { figma } = fakeFigma();
  const by = { FRAME: figma.createFrame(), COMPONENT: figma.createComponent(), RECTANGLE: figma.createRectangle(), TEXT: figma.createText(), LINE: figma.createLine(), VECTOR: figma.createVector(), ELLIPSE: figma.createEllipse() };
  by.INSTANCE = by.COMPONENT.createInstance();
  const boxy = ['FRAME', 'COMPONENT', 'INSTANCE', 'RECTANGLE'];
  const corner = ['cornerRadius', 'topLeftRadius', 'strokeTopWeight', 'strokeLeftWeight', 'strokeAlign', 'dashPattern', 'strokeCap', 'cornerSmoothing'];
  ok('frames, components, instances and rectangles have corner radii, per-side weights, stroke align, dashes, cap and smoothing', boxy.every((t) => corner.every((k) => k in by[t])), boxy.map((t) => [t, corner.filter((k) => !(k in by[t]))]));
  ok('…every scene node has layoutSizing*', Object.values(by).every((n) => 'layoutSizingHorizontal' in n && 'layoutSizingVertical' in n));
  ok('…a text, a line and a vector have no children, layoutMode or clipsContent', ['TEXT', 'LINE', 'VECTOR'].every((t) => !('children' in by[t]) && !('layoutMode' in by[t]) && !('clipsContent' in by[t])) && by.TEXT.children === undefined);
  let refused = null; try { by.TEXT.layoutMode = 'HORIZONTAL'; } catch (e) { refused = e.message; }
  ok('…a property its type lacks refuses a write, as Figma\'s does', /not extensible/.test(refused || ''), refused);
  const sets = JSON.parse(fs.readFileSync(path.join(HERE, 'figma-nodes.json'), 'utf8'));
  // (the typings as a checkout installs them: this one's plugins, or the main checkout's where this is a worktree)
  const roots = [path.resolve(HERE, '..', '..')];
  const common = spawnSync('git', ['-C', HERE, 'rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim();
  if (common) roots.push(path.dirname(path.resolve(HERE, common)));
  // (each install found, with its version; the one of the file's version held to it)
  const found = roots.flatMap((r) => { try { return fs.readdirSync(path.join(r, 'plugins')).map((p) => path.join(r, 'plugins', p, 'node_modules', '@figma', 'plugin-typings', 'plugin-api.d.ts')); } catch { return []; } })
    .filter((f) => fs.existsSync(f)).map((f) => ({ f, version: JSON.parse(fs.readFileSync(path.join(path.dirname(f), 'package.json'), 'utf8')).version }));
  const same = found.find((x) => x.version === sets.typings);
  if (same) ok(`figma-nodes.json is what the plugin typings ${same.version} declare, node type by node type`, fs.readFileSync(path.join(HERE, 'figma-nodes.json'), 'utf8') === nodeSetsJson(fs.readFileSync(same.f, 'utf8'), same.version));
  // (an install of another version fails: the file is regenerated from it, never left to drift; none installed is said)
  else if (found.length) ok(`figma-nodes.json (typings ${sets.typings}) is the installed typings' (${found.map((x) => x.version).join(', ')}): node offline-figma.mjs --node-sets ${found[0].f}`, false);
  else console.log(`skip: figma-nodes.json (typings ${sets.typings}) not held to the typings: none installed here`);
  ok('…the generator reads a mixin\'s members through every interface that extends it', JSON.stringify(nodeSetsFrom('interface AMixin { a: number\n f(): void }\ninterface FrameNode extends AMixin, BMixin { readonly type: \'FRAME\' }\ninterface BMixin { b?: string }').FRAME) === '{"props":["a","b","type"],"methods":["f"]}');
}

// a radius the drawing asks for before it writes reaches the shape; each child's place among its siblings is kept
{
  const draw = (order) => runOffline(`const c = figma.createComponent(); c.name = 'C'; const r = figma.createRectangle(); r.name = 'R'; const t = figma.createText(); t.name = 'T';
    for (const n of ${JSON.stringify(order)}.map((x) => (x === 'R' ? r : t))) c.appendChild(n);
    if ('topLeftRadius' in r) r.topLeftRadius = 4; if ('strokeCap' in r) r.strokeCap = 'ROUND'; return { set: c.id, missing: [] };`, fakeFigma());
  const a = await draw(['R', 'T']), b = await draw(['T', 'R']);
  ok('a radius and a cap written where the node has them are in the shape', a.shape && a.shape['C/R'].topLeftRadius === 4 && a.shape['C/R'].strokeCap === 'ROUND', a);
  ok('…and each child\'s index: the same children in another order is a change', a.shape['C/R'].index === 0 && shapeDiff(a, b).some((r) => r.at === 'C/R' && r.field === 'index'), shapeDiff(a, b));
}

// a set's props with their defaults and options; a stubbed call kept with its arguments; an unknown one, or a FILL or HUG
// Figma refuses, throws
{
  const r = await runOffline(`const s = figma.combineAsVariants(['Size=S', 'Size=L'].map((n) => { const c = figma.createComponent(); c.name = n; return c; }), figma.currentPage); s.name = 'Set';
    s.addComponentProperty('Label', 'TEXT', 'Hi'); const t = figma.createText(); s.children[0].appendChild(t); t.setRangeFills(0, 1, []); return { set: s.id, missing: [] };`, fakeFigma());
  ok('a set records each prop\'s type, default and options', JSON.stringify((r.shape || {}).Set?.defs) === '{"Label":{"defaultValue":"Hi","type":"TEXT"},"Size":{"defaultValue":"S","type":"VARIANT","variantOptions":["S","L"]}}', r);
  ok('…a stubbed call is kept in the shape with its arguments', JSON.stringify((r.shape || {})['Set/Size=S/Text']?.calls) === '["setRangeFills(0, 1, [])"]', r);
  const { figma } = fakeFigma();
  const f = figma.createFrame(), kid = figma.createFrame();
  f.appendChild(kid);
  const thrown = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
  ok('…a method the stand-in does not act out throws, naming it', /does not act out FRAME\.rescale/.test(thrown(() => f.rescale(2)) || ''));
  ok('…a FILL where the parent has no auto layout throws, as in Figma; in one with it, it holds', /FILL can only be set/.test(thrown(() => { kid.layoutSizingHorizontal = 'FILL'; }) || '') && thrown(() => { f.layoutMode = 'VERTICAL'; kid.layoutSizingHorizontal = 'FILL'; }) === null);
  ok('…a HUG on a frame with no auto layout throws', /HUG can only be set/.test(thrown(() => { figma.createFrame().layoutSizingVertical = 'HUG'; }) || ''));
}

// the accepted copy is keyed by content: each drawing file's blob id as the accept read it (a dirty tree's too), and
// each component's library inputs; a land that did not move the drawing code skips a copy another change outdated, a
// land that moved it is held to it, and inputs moved since the accept are a stale line, never a red
{
  const g = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-git-'));
  const git = (...a) => spawnSync('git', ['-C', g, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(g, 'draw.mjs'), 'one\n'); fs.writeFileSync(path.join(g, 'nodes.json'), '{}\n');
  git('add', '.'); git('commit', '-qm', 'one');
  const files = [path.join(g, 'draw.mjs'), path.join(g, 'nodes.json')];
  const clean = codeKey(g, files);
  ok('the content key: each file by its path and blob id, as git holds it', clean['draw.mjs'] === git('rev-parse', 'HEAD:draw.mjs').stdout.trim() && Object.keys(clean).length === 2, clean);
  fs.writeFileSync(path.join(g, 'draw.mjs'), 'two\n');
  const dirty = codeKey(g, files);
  ok('…a dirty file by the content the accept read, not HEAD\'s', dirty['draw.mjs'] === git('hash-object', 'draw.mjs').stdout.trim() && dirty['draw.mjs'] !== clean['draw.mjs']);
  ok('…the same paths at a commit, null where it lacks one', JSON.stringify(keyAt(g, 'HEAD', ['draw.mjs', 'gone.mjs'])) === JSON.stringify({ 'draw.mjs': clean['draw.mjs'], 'gone.mjs': null }));
  git('checkout', '-q', '-b', 'work');
  ok('…the base a change is measured from: where the branch left main', baseOf(g, ['main']) === git('rev-parse', 'main').stdout.trim());
  fs.rmSync(g, { recursive: true, force: true });
  const A = { 'd.mjs': 'a' }, B = { 'd.mjs': 'b' }, C = { 'd.mjs': 'c' };
  ok('the rule: the drawing code as accepted, held to it', blame({ accepted: A, now: A, base: A }) === 'held' && blame({ accepted: A, now: A, base: B }) === 'held');
  ok('…a change that moved the drawing code, held to it until accepted', blame({ accepted: A, now: B, base: A }) === 'held' && blame({ accepted: A, now: C, base: B }) === 'held');
  ok('…an unrelated change over a drawing another change moved since the accept, a skip', blame({ accepted: A, now: B, base: B }) === 'skip');
  ok('…no base to measure from, or no key accepted: held', blame({ accepted: A, now: B, base: null }) === 'held' && blame({ accepted: null, now: B, base: A }) === 'held');

  const r2 = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-key-'));
  const h2 = path.join(r2, 'q', 'figma-design-system');
  fs.cpSync(path.dirname(path.dirname(comps)), h2, { recursive: true });
  const home2 = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-home-'));
  const env2 = { ...process.env, TOOLKIT_PROJECTS_ROOT: r2, HOME: home2 };
  delete env2.TOOLKIT_ROUND_TRIP_ROOTS;
  const acc = spawnSync(process.execPath, [path.join(HERE, 'eval.mjs'), '--projects', 'q', '--offline-figma', '--accept'], { encoding: 'utf8', env: env2 });
  const kept = acc.status === 0 && readAccepted(h2);
  ok('an accept records the drawing code\'s content key and each component\'s inputs, and leaves no temp file', kept && JSON.stringify(kept.code) === JSON.stringify(codeKey()) && /^[0-9a-f]{40}$/.test(kept.inputs.rule || '')
    && !!kept.components.rule && !fs.readdirSync(path.join(h2, 'round-trip')).some((f) => f.endsWith('.tmp')), acc.stdout + acc.stderr);
  ok('…the key holds every file the drawing runs through and figma-nodes.json', ['to-figma.mjs', 'derive.cjs', 'geometry.mjs', 'figma-nodes.json'].every((f) => `tools/component-contract/${f}` in kept.code) && !('tools/component-contract/eval.mjs' in kept.code), Object.keys(kept.code || {}));
  ok('…made under a temp projects root, it writes nothing into this machine\'s registry', !fs.existsSync(path.join(home2, '.toolkit', 'round-trip-roots')));
  // (the same drawing moved, judged by the rule: held where the code is as accepted, skipped where another change moved it)
  const prev = { TOOLKIT_PROJECTS_ROOT: process.env.TOOLKIT_PROJECTS_ROOT };
  process.env.TOOLKIT_PROJECTS_ROOT = r2;
  try {
    const moved = changed("if (x.type === 'LINE') x.strokes = [];");
    const lines = [];
    const run = async (code) => { lines.length = 0; return offlineRun(['q'], { check: true, say: (l) => lines.push(l), toFigma: moved, codeOf: () => code }); };
    const old = { 'tools/component-contract/to-figma.mjs': 'old' }, now = { 'tools/component-contract/to-figma.mjs': 'new' };
    fs.writeFileSync(acceptedFile(h2), perLine(kept.components, { code: old, inputs: kept.inputs }));
    ok('a land that did not move the drawing code, over a copy another change outdated, skips it, naming the library', await run({ now, base: now }) === 0 && lines.some((l) => /^skip: q: /.test(l)), lines);
    ok('…a land that moved it fails on the change', await run({ now, base: old }) === 1 && lines.some((l) => /rule: \d+ change/.test(l)), lines);
    fs.writeFileSync(acceptedFile(h2), perLine(kept.components, { code: now, inputs: kept.inputs }));
    ok('…and one whose code is as accepted fails on it too', await run({ now, base: old }) === 1);
    // (the library's own inputs moved since the accept: a spec changed under the component)
    const spec = path.join(h2, 'snapshot', 'components', 'rule', 'figma.json');
    fs.writeFileSync(spec, fs.readFileSync(spec, 'utf8').replace('#ff0000', '#00ff00'));
    const rc = await run({ now, base: old });
    ok('…a component whose inputs moved since the accept is a stale line, never a red', rc === 0 && lines.some((l) => /^skip: q: rule: its inputs moved since the accept/.test(l)), lines);
    // (and the panel: a component added to it since the accept)
    fs.writeFileSync(path.join(h2, 'round-trip', 'panel.json'), JSON.stringify({ components: ['rule', 'later'] }));
    ok('…as is one in the panel the accept never drew', await run({ now, base: now }) === 0 && lines.some((l) => /^skip: q: later: /.test(l)), lines);
  } finally { process.env.TOOLKIT_PROJECTS_ROOT = prev.TOOLKIT_PROJECTS_ROOT; }
  fs.rmSync(r2, { recursive: true, force: true }); fs.rmSync(home2, { recursive: true, force: true });
}

// what the check cache keys a run by takes in the accepted copies, which live outside the tree
{
  const before = outsideKey();
  const r3 = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-out-'));
  const h3 = path.join(r3, 'q', 'figma-design-system');
  fs.cpSync(path.dirname(path.dirname(comps)), h3, { recursive: true });
  const reg = path.join(r3, 'roots');
  fs.writeFileSync(reg, `${r3}\n`);
  const wasReg = process.env.TOOLKIT_ROUND_TRIP_ROOTS;
  process.env.TOOLKIT_ROUND_TRIP_ROOTS = reg;
  try {
    const a = outsideKey();
    fs.writeFileSync(acceptedFile(h3), perLine({ rule: { shape: {} } }, { code: {}, inputs: {} }));
    const b = outsideKey();
    fs.writeFileSync(acceptedFile(h3), perLine({ rule: { shape: { x: { type: 'FRAME' } } } }, { code: {}, inputs: {} }));
    ok('the outside key moves with an accepted copy written or changed under a registered root', typeof before === 'string' && a !== b && b !== outsideKey());
  } finally { if (wasReg === undefined) delete process.env.TOOLKIT_ROUND_TRIP_ROOTS; else process.env.TOOLKIT_ROUND_TRIP_ROOTS = wasReg; }
  fs.rmSync(r3, { recursive: true, force: true });
}

// resize does what Figma's does: an auto layout frame's sizing turns fixed, a text's resizing NONE; so a drawing that
// does not say a text's resizing again after it sizes the text draws it otherwise
{
  const { figma } = fakeFigma();
  const f = figma.createFrame(); f.layoutMode = 'HORIZONTAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO';
  f.resize(40, 20);
  const t = figma.createText(); t.textAutoResize = 'HEIGHT'; t.resize(60, 16);
  ok('resize turns an auto layout frame\'s sizing fixed and a text\'s resizing NONE', f.primaryAxisSizingMode === 'FIXED' && f.counterAxisSizingMode === 'FIXED' && t.textAutoResize === 'NONE');
  ok('…and its layoutSizing with it; a HUG said after it hugs again on that axis alone, as the shorthand does', f.layoutSizingHorizontal === 'FIXED' && (() => { f.layoutSizingVertical = 'HUG'; return f.counterAxisSizingMode === 'AUTO' && f.primaryAxisSizingMode === 'FIXED'; })());
  const same = figma.createFrame(); same.layoutMode = 'VERTICAL'; same.primaryAxisSizingMode = 'AUTO'; same.counterAxisSizingMode = 'AUTO'; same.resize(same.width, 30);
  ok('…only on the axis whose size it changes: a width resized to the width it has hugs on (the live leg\'s reading)', same.primaryAxisSizingMode === 'FIXED' && same.counterAxisSizingMode === 'AUTO' && same.layoutSizingHorizontal === 'HUG');
  const label = path.join(comps, 'label');
  fs.mkdirSync(label, { recursive: true });
  fs.writeFileSync(path.join(label, 'figma.json'), JSON.stringify({ name: 'Label', id: '2:1', page: 'Rules', props: {}, key: 'b'.repeat(40),
    default: { name: 'Label', type: 'COMPONENT', w: 80, h: 20, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, wrap: false, align: 'MIN/MIN', sizing: 'FIXED/HUG', children: [
      { name: 'Words', type: 'TEXT', w: 60, h: 16, x: 0, y: 0, index: 0, sizing: 'FIXED/HUG', characters: 'Hi', textAutoResize: 'HEIGHT', textStyle: 'literal', fontFamily: 'Inter', fontStyle: 'Regular', fontSize: 12 }] }, variants: [] }));
  const resets = "Math.max(e.height, 0.01) : n.height); if (e.autoResize) n.textAutoResize = e.autoResize.toUpperCase(); }";
  ok('(to-figma says a text\'s resizing again after it sizes it)', fs.readFileSync(path.join(HERE, 'to-figma.mjs'), 'utf8').includes(resets));
  const without = { ...T, pluginCode: (...a) => T.pluginCode(...a).replace(resets, 'Math.max(e.height, 0.01) : n.height); }') };
  const words = (d) => { const s = (d.label || {}).shape || {}; const w = Object.values(s).find((x) => x.type === 'TEXT'); return w && w.textAutoResize; };
  const wasRoot = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    const kept = await drawLibrary('p', { only: ['label'] }), cut = await drawLibrary('p', { only: ['label'], toFigma: without });
    ok('…a text sized and its resizing said again keeps it; without the re-set it draws NONE', words(kept) === 'HEIGHT' && words(cut) === 'NONE', [words(kept), words(cut), kept.label]);
  } finally { process.env.TOOLKIT_PROJECTS_ROOT = wasRoot; fs.rmSync(label, { recursive: true, force: true }); }
}

// Figma's value-time refusals: what only an auto layout takes throws on a node without one (2026-11-30: a set's
// strokesIncludedInLayout, written on every set with no auto layout, threw in the live redraw and passed here)
{
  const { figma } = fakeFigma();
  const thrown = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
  const s = figma.combineAsVariants([figma.createComponent()], figma.currentPage);
  ok('strokesIncludedInLayout on a set with no auto layout throws, as Figma\'s does', /Can only set strokesIncludedInLayout on nodes with layoutMode !== NONE/.test(thrown(() => { s.strokesIncludedInLayout = false; }) || ''));
  ok('…layoutWrap too; with auto layout both hold', /layoutWrap/.test(thrown(() => { s.layoutWrap = 'NO_WRAP'; }) || '') && thrown(() => { s.layoutMode = 'HORIZONTAL'; s.strokesIncludedInLayout = false; s.layoutWrap = 'WRAP'; }) === null);
  const f = figma.createFrame(); f.layoutMode = 'HORIZONTAL';
  ok('…counterAxisAlignContent changed on a frame that does not wrap throws', /counterAxisAlignContent/.test(thrown(() => { f.counterAxisAlignContent = 'SPACE_BETWEEN'; }) || '') && thrown(() => { f.layoutWrap = 'WRAP'; f.counterAxisAlignContent = 'SPACE_BETWEEN'; }) === null);
  const r = await runOffline('const s = figma.combineAsVariants([figma.createComponent(), figma.createComponent()], figma.currentPage); s.layoutMode = "NONE"; s.strokesIncludedInLayout = false; return { set: s.id, missing: [] };', fakeFigma());
  ok('…and a drawing that writes it on such a set fails offline', !!r.error && /strokesIncludedInLayout/.test(r.error), r);
}

// --lose gives up a component by name, dropping its accepted value where it is stale or not measured, so the next check
// passes; one gone from the library leaves the accepted counts
{
  const was = { figma: { a: 0, b: 0, c: 0, gone: 0 } };
  const legs = { figma: { a: { rows: [] }, b: { rows: [], stale: 'its spec moved' }, c: {} } };
  const store = ['a', 'b', 'c'];
  const no = acceptOutcome(was, {}, counts(legs), {}, legs, { store, only: ['a', 'b', 'c'] });
  ok('an accept with a stale and an unmeasured loss unnamed is refused, naming both', /figma b \(stale/.test(no.refused || '') && /figma c \(not measured\)/.test(no.refused || ''), no);
  const yes = acceptOutcome(was, {}, counts(legs), {}, legs, { store, only: ['a', 'b', 'c'], lose: ['b', 'c'] });
  ok('…named, it goes through with no --accept-stale, their accepted values dropped and the gone one with them', !yes.refused && JSON.stringify(yes.counts.figma) === '{"a":0}' && yes.given.length === 2, yes);
  const then = checkOutcome(yes.counts, counts(legs), legs);
  ok('…and the check after it passes: nothing given up is said lost again', !then.fail, then.lines);
  const before = checkOutcome(was, counts(legs), legs);
  ok('…where before it the same check fails, each loss named', before.fail && before.lines.filter((l) => /lost: /.test(l)).length === 3, before.lines);
}
// bin/check's step prints every skip, a green's and a skip's alike: each library and component the check could not judge
{
  const src = fs.readFileSync(path.join(HERE, '..', '..', 'bin', 'check'), 'utf8');
  const step = src.slice(src.indexOf('s_offline_figma() {'), src.indexOf('}', src.indexOf('s_offline_figma() {')));
  ok('bin/check prints every skipped library, not the first', /grep -E 'as accepted\|\^skip:'/.test(step) && /skip "\$\(printf '%s\\n' "\$OUT" \| grep '\^skip:'\)"/.test(step), step);
}
fs.rmSync(root, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
