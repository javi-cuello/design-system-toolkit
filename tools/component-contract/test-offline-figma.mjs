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
import { offlineRun, compareLibrary, shapeDiff, acceptedFile, offlineFile, fakeFigma, runOffline } from './offline-figma.mjs';
import { lostOf, refusedLoss, figmaRoundLines } from './eval.mjs';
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
  fs.rmSync(root, { recursive: true, force: true });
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
  ok('…eval.mjs refuses its accept on it and its check says each lost one', /refusedLoss\(lostOf\(/.test(src) && /lost: \$\{l\.leg\} \$\{l\.component\}/.test(src) && /opt\('--lose'\)/.test(src));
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
console.log(`${n}/${n} passed`);
