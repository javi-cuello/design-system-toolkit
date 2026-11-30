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
import { offlineRun, compareLibrary, shapeDiff, acceptedFile, offlineFile, fakeFigma, runOffline, nodeSetsFrom, nodeSetsJson, readAccepted, perLine } from './offline-figma.mjs';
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
  else console.log(`skip: figma-nodes.json (typings ${sets.typings}) not held to the typings: ${found.length ? `installed ${found.map((x) => x.version).join(', ')}; node offline-figma.mjs --node-sets ${found[0].f}` : 'none installed here'}`);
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

// the accepted copy records the commit it was accepted at and is written whole; a land skips one this checkout's
// history does not hold, naming it; an accept under a temp root never writes this machine's own registry
{
  const r2 = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-commit-'));
  const h2 = path.join(r2, 'q', 'figma-design-system');
  fs.cpSync(path.dirname(path.dirname(comps)), h2, { recursive: true });
  const home2 = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-home-'));
  const env2 = { ...process.env, TOOLKIT_PROJECTS_ROOT: r2, HOME: home2 };
  delete env2.TOOLKIT_ROUND_TRIP_ROOTS;
  const acc = spawnSync(process.execPath, [path.join(HERE, 'eval.mjs'), '--projects', 'q', '--offline-figma', '--accept'], { encoding: 'utf8', env: env2 });
  const head = spawnSync('git', ['-C', HERE, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const kept = acc.status === 0 && readAccepted(h2);
  ok('an accept records the toolkit commit it was made at, the components beside it, and leaves no temp file', kept && kept.commit === head && !!kept.components.rule && !fs.readdirSync(path.join(h2, 'round-trip')).some((f) => f.endsWith('.tmp')), acc.stdout + acc.stderr);
  ok('…made under a temp projects root, it writes nothing into this machine\'s registry', !fs.existsSync(path.join(home2, '.toolkit', 'round-trip-roots')));
  const reg = path.join(r2, 'roots');
  fs.writeFileSync(reg, `${r2}\n`);
  const at = (commit) => { fs.writeFileSync(acceptedFile(h2), perLine(kept.components, commit)); return spawnSync(process.execPath, [path.join(HERE, 'offline-figma.mjs'), '--check-registered'], { encoding: 'utf8', env: { ...env2, TOOLKIT_PROJECTS_ROOT: path.join(r2, 'none'), TOOLKIT_ROUND_TRIP_ROOTS: reg } }); };
  const foreign = at('0123456789abcdef0123456789abcdef01234567');
  ok('a land\'s check skips a copy accepted at a commit not in this checkout\'s history, naming it, never a red', foreign.status === 77 && /skip: q's accepted offline drawing was accepted at 012345678/.test(foreign.stdout), foreign.stdout + foreign.stderr);
  ok('…one accepted at this commit is checked', at(head).status === 0);
  fs.rmSync(r2, { recursive: true, force: true }); fs.rmSync(home2, { recursive: true, force: true });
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
fs.rmSync(root, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
