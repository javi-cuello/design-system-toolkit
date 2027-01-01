#!/usr/bin/env node
// tools/component-contract/offline-figma.mjs: the Figma leg's drawing run in Node, and the land's gate that draws it under
// a change's base code and its own; and eval.mjs's guards beside it: an accept that gives up a component accepted as the same only by name, and the Figma
// leg's ledger line.
import { sourceOf } from './source-of.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { shapeOf, actFills, frozenCounts, sayFrozen, compareLibrary, firstDrawn, shapeDiff, sayRows, offlineFile, fakeFigma, runOffline, nodeSetsFrom, nodeSetsJson, valueSetsFrom, codeKey, keyAt, baseOf, shapeExcuses, PUBLIC_MARK, closureAt, codeFiles, drawLibrary, clipsOf, sentence, offlineRun } from './offline-figma.mjs';
const { aliasKey, aliasOf } = (await import('node:module')).createRequire(import.meta.url)('../shared/privacy.cjs');
import { readDrawSet } from './panel.mjs';
import { lostOf, refusedLoss, figmaRoundLines, acceptOutcome, checkOutcome, counts } from './eval.mjs';
import * as T from './to-figma.mjs';
import { NS as DATA_NS_T } from '../shared/cloud-draw.mjs';
import { notBuilt } from '../shared/built.mjs';
import { heard } from './fixtures/cases.mjs';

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
// (the roots a run registers, in a file of the test's own, never this machine's)
const roots = path.join(root, 'round-trip-roots');
const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: roots };
const was = process.env.TOOLKIT_PROJECTS_ROOT, wasRoots = process.env.TOOLKIT_ROUND_TRIP_ROOTS;
process.env.TOOLKIT_PROJECTS_ROOT = root; process.env.TOOLKIT_ROUND_TRIP_ROOTS = roots;
// (the alias key, a test's own, never this machine's ~/.toolkit/alias-key: made on first use)
process.env.TOOLKIT_ALIAS_KEY_FILE = path.join(root, 'keys', 'alias-key');
const { said, say } = heard();
// a drawing changed after the fact: every line's strokes and every frame's clip set as `after` says, as a change to
// to-figma.mjs would leave them (2026-11-30: the lines drawn with no stroke, the clips turned off)
const changed = (after) => ({ ...T, pluginCode: (...a) => T.pluginCode(...a).replace(/return __res;$/, `{ const s = await figma.getNodeByIdAsync(__res.set); for (const x of s.findAll(() => true)) { ${after} } }\nreturn __res;`) });
try {
  // (a) the eval.mjs route: a run draws the panel and writes each shape beside the library's readings
  const cli = (...a) => spawnSync(process.execPath, [path.join(HERE, 'eval.mjs'), '--projects', 'p', '--offline-figma', ...a], { encoding: 'utf8', env });
  const run = cli();
  ok('--offline-figma draws each panel component, writes its shape beside its readings and registers its root', run.status === 0 && fs.existsSync(offlineFile(home, 'rule')) && fs.readFileSync(roots, 'utf8').trim() === path.resolve(root), run.stdout + run.stderr);
  ok('…a stray argument, or --accept (no copy is kept), is a usage error', cli('rule').status === 2 && cli('--accept').status === 2);
  const shape = JSON.parse(fs.readFileSync(offlineFile(home, 'rule'), 'utf8')).shape;
  const line = Object.entries(shape).find(([, x]) => x.type === 'LINE'), box = Object.entries(shape).find(([at]) => at.endsWith('/Box'));
  ok('the drawn shape keeps each node by its path, with its type, strokes, clip, auto layout and padding', !!line && 'strokes' in line[1] && !!box && 'clipsContent' in box[1]
    && Object.values(shape).some((x) => x.layoutMode === 'VERTICAL' && x.paddingLeft === 8 && x.itemSpacing === 4), shape);
  const again = await drawLibrary('p');
  ok('…and the stand-in draws the same every time', Object.keys(compareLibrary({ rule: JSON.parse(fs.readFileSync(offlineFile(home, 'rule'), 'utf8')) }, again)).length === 0);
  // the cloud route sends the drawing's code without its comments (snapshot/mcp.mjs stripped): it draws the same
  const { stripped } = await import('../snapshot/mcp.mjs');
  const bare = await drawLibrary('p', { toFigma: { ...T, pluginCode: (...a) => stripped(T.pluginCode(...a)) } });
  ok('…and the drawing\'s code without its comments, as the cloud route sends it, draws the same', !bare.rule.error && Object.keys(compareLibrary(again, bare)).length === 0, bare.rule.error);

  // (b) today's two cuts, a base that stroked its lines and clipped against a head that does neither: each node's change named
  const at = await drawLibrary('p', { toFigma: changed("if (x.type === 'LINE') { x.strokes = [{ type: 'SOLID', color: { r: 0.8, g: 0.8, b: 0.8 } }]; } if (x.type === 'FRAME') x.clipsContent = true;") });
  const now = await drawLibrary('p', { toFigma: changed("if (x.type === 'LINE') x.strokes = []; if (x.type === 'FRAME') x.clipsContent = false;") });
  const out = Object.values(compareLibrary(at, now)).flatMap((rows) => sayRows(rows, 99)).join('\n');
  ok('a line drawn without its stroke is a change, the line\'s path and its strokes named', new RegExp(`${line[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} strokes: \\[`).test(out), out);
  ok('…and a clip turned off, the node and clipsContent true → false', /\/Box clipsContent: true → false/.test(out), out);
  ok('…a node gone or new, or a drawing that failed, is a change', shapeDiff({ shape: { a: { type: 'FRAME' } } }, { shape: {} })[0].field === '(node)' && shapeDiff({ shape: {} }, { error: 'boom' })[0].field === 'error');
  // (a property id the stand-in numbers itself, `<name>#<n>:0`, is its own counter's: renumbered when the drawing makes
  // another count of nodes before it, and no change of what is drawn; its name, or a library's id, still is)
  const refs = (k, props = {}) => ({ shape: { a: { type: 'FRAME', componentPropertyReferences: { visible: k }, props } } });
  ok('…a property id the stand-in\'s counter renumbers is no change; another name is', shapeDiff(refs('Show label#358:0', { 'Show label#358:0': true }), refs('Show label#344:0', { 'Show label#344:0': true })).length === 0
    && shapeDiff(refs('Show label#358:0'), refs('Show value#358:0')).length === 1 && shapeDiff(refs('Show label#12:7'), refs('Show label#12:8')).length === 1, shapeDiff(refs('Show label#358:0'), refs('Show label#344:0')));
  const swapDef = (id) => ({ shape: { a: { type: 'COMPONENT_SET', defs: { Icon: { type: 'INSTANCE_SWAP', defaultValue: id } } } } });
  ok('…and a swap\'s default, a node of the stand-in\'s own numbering, renumbered is no change; another type of node, or a library\'s id, is',
    shapeDiff(swapDef('C:548'), swapDef('C:596')).length === 0 && shapeDiff(swapDef('C:548'), swapDef('I:548')).length === 1 && shapeDiff(swapDef('12:3'), swapDef('12:4')).length === 1 && shapeDiff({ shape: { a: { type: 'TEXT', characters: 'A:1' } } }, { shape: { a: { type: 'TEXT', characters: 'A:2' } } }).length === 1, shapeDiff(swapDef('C:548'), swapDef('C:596')));
} finally {
  if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
  if (wasRoots === undefined) delete process.env.TOOLKIT_ROUND_TRIP_ROOTS; else process.env.TOOLKIT_ROUND_TRIP_ROOTS = wasRoots;
}

// the stand-in on its own: a Figma line is made with Figma's default stroke, kept in the shape unless the drawing clears it
{ // a name no Figma node type has is refused on read, as Figma refuses it; one another type has, and `then`, answer undefined
  const { fakeFigma } = await import('./offline-figma.mjs');
  const r = fakeFigma().figma.createRectangle();
  let said = null; try { r.place; } catch (e) { said = e.message; }
  ok('the stand-in refuses a read of a name no node type has, in Figma\'s words', said === "node.place: no such property 'place' on RECTANGLE node", said);
  ok('…and answers undefined for a name another type has, and for then', r.children === undefined && r.then === undefined);
}
{
  const fake = fakeFigma();
  const r = await runOffline('const s = figma.combineAsVariants([figma.createComponent()], figma.currentPage); s.children[0].appendChild(figma.createLine()); return { set: s.id, missing: [] };', fake);
  const l = Object.values(r.shape || {}).find((x) => x.type === 'LINE');
  ok('the stand-in\'s line carries Figma\'s default stroke, and the shape says it unwritten', !!l && l.strokes.length === 1 && l.strokeWeight === 1, r);
  // (fills set on a layer that carries a colour style detach it, as Figma's do; a style set keeps its paints)
  const { figma } = fakeFigma();
  const f = figma.createFrame(); await f.setFillStyleIdAsync('S:x');
  const styled = f.fillStyleId; f.fills = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }];
  ok('…fills set on a styled layer clear its colour style', styled === 'S:x' && f.fillStyleId === '', [styled, f.fillStyleId]);
  // (a refusal a case says Figma makes there (`__refuses`, as a known component's `own` gives it) throws at the write)
  const g = figma.createFrame(); g.__refuses = ['itemReverseZIndex'];
  let said = null; try { g.itemReverseZIndex = true; } catch (e) { said = e.message; }
  ok('…a write a case says is refused throws, naming it', /in set_itemReverseZIndex: refused/.test(said || ''), said);
  // (a variable of a type its field does not take: Figma refuses it; where `types` does not name the variable, it is taken)
  { const T = fakeFigma({ types: { 'k-num': 'FLOAT', 'k-bool': 'BOOLEAN', 'k-col': 'COLOR' } }).figma, fr = T.createFrame();
    const tries = async (f, key) => { try { fr.setBoundVariable(f, await T.variables.importVariableByKeyAsync(key)); return null; } catch (e) { return e.message; } };
    const bad = [await tries('visible', 'k-num'), await tries('width', 'k-bool'), await tries('paddingLeft', 'k-col')], good = [await tries('visible', 'k-bool'), await tries('width', 'k-num'), await tries('paddingLeft', 'k-num'), await tries('width', 'k-other')];
    let paint = null; try { T.variables.setBoundVariableForPaint({ type: 'SOLID' }, 'color', await T.variables.importVariableByKeyAsync('k-num')); } catch (e) { paint = e.message; }
    ok('a variable is taken only on a field of its type: visible a BOOLEAN, a paint a COLOR, the rest FLOAT; one `types` does not name is taken anywhere',
      bad.every((x) => /cannot be bound/.test(x || '')) && good.every((x) => x === null) && /cannot be bound/.test(paint || ''), JSON.stringify([bad, good, paint])); }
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
  const src = sourceOf('eval.mjs');
  ok('…eval.mjs refuses its accept on it and its check says each lost one', /acceptOutcome\(was, readJson\(causesFile\)/.test(src) && /checkOutcome\(was, now, m\.legs\)/.test(src) && /opt\('--lose'\)/.test(src));
}

// the Figma leg's count goes to the rounds ledger with the toolkit's commit, at a draw's end and at an accept
{
  const m = { legs: { self: { a: { rows: [] } }, figma: { a: { rows: [] }, b: { rows: [{ at: 'x', library: 1, drawn: 2 }] }, c: { rows: [], stale: 'moved' } } } };
  const lines = figmaRoundLines('p', m, { commit: 'abc', date: 'd', at: 'draw' });
  ok('a Figma ledger line: its leg alone, the commit, the same and stale counts, and what wrote it', lines.length === 1 && lines[0].leg === 'figma' && lines[0].commit === 'abc' && lines[0].same === 1 && lines[0].stale === 1 && lines[0].of === 3 && lines[0].at === 'draw', lines);
  ok('…none where the leg has no reading', figmaRoundLines('p', { legs: { figma: {} } }, { commit: 'abc', date: 'd', at: 'accept' }).length === 0);
  const src = sourceOf('eval.mjs');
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
  let ro = null; try { by.FRAME.width = 10; } catch (e) { ro = e.message; }
  ok('…a property the typings make read-only (width) refuses the drawing\'s write; resize still sets it', /read only property 'width'/.test(ro || '') && (by.FRAME.resize(10, 10), by.FRAME.width === 10), ro);
  ok('…a method\'s generic signature over several lines adds no member: a text has no Pick', !('Pick' in by.TEXT) && !JSON.parse(fs.readFileSync(path.join(HERE, 'figma-nodes.json'), 'utf8')).types.TEXT.methods.includes('Pick'));
  const sets = JSON.parse(fs.readFileSync(path.join(HERE, 'figma-nodes.json'), 'utf8'));
  // (a list of Figma's names the code types is held to the file the typings made, so a name no typings declare is met here;
  // stokeTopWeight is spelled so in NodeChangeProperty alone, which test-contract.mjs reads)
  { const TYPINGS = /https:\/\/unpkg\.com\/@figma\/plugin-typings@([\d.]+)\//g, props = new Set(Object.values(sets.types).flatMap((t) => t.props)), root = path.resolve(HERE, '..', '..'), src = (f) => fs.readFileSync(path.join(root, f), 'utf8');
    const between = (s, a, b) => { const i = s.indexOf(a), to = s.indexOf(b, i); return i < 0 || to < 0 ? '' : s.slice(i, to); }, D = 'tools/component-contract/derive.cjs', P = 'plugins/design-system-snapshot/code.js', S = 'tools/snapshot/spec.cjs';
    const typed = { [D]: [...between(src(D), 'const FIELD_OF = {', '\n};').matchAll(/each\('([^']+)'/g)].flatMap((m) => m[1].split(' ')), [P]: [...between(src(P), 'const RENDERABLE = [', '];').matchAll(/'(\w+)'/g)].map((m) => m[1]) };
    const strange = Object.entries(typed).flatMap(([f, names]) => names.filter((n) => !props.has(n) && n !== 'stokeTopWeight').map((n) => `${f}: ${n}`));
    ok('every name of Figma\'s a list in the code types is one the typings declare', Object.values(typed).every((x) => x.length > 20) && !strange.length, strange.join(', '));
    const cited = [D, P, S].map((f) => [f, [...src(f).matchAll(TYPINGS)].map((m) => m[1])]);
    ok('…and each says the version of the typings figma-nodes.json was made from', cited.every(([, vs]) => vs.length && vs.every((v) => v === sets.typings)), JSON.stringify(cited)); }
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
  ok('…the generator reads a mixin\'s members through every interface that extends it', JSON.stringify(nodeSetsFrom('interface AMixin { a: number\n f(): void }\ninterface FrameNode extends AMixin, BMixin { readonly type: \'FRAME\' }\ninterface BMixin { b?: string }').FRAME) === '{"props":["a","b","type"],"methods":["f"],"readonly":["type"]}');
  // the words a field takes, from the same typings: a named list, one written on the field, one several object types share
  { const v = valueSetsFrom("type Mask = 'ALPHA' | 'VECTOR'\ninterface AMixin {\n mask: Mask | PluginAPI['mixed']\n align: 'MIN' | 'MAX'\n height: Tall\n fills: ReadonlyArray<Paint>\n parent: Host\n width: number\n}\ntype Tall =\n  | {\n      readonly value: number\n      readonly unit: 'PIXELS' | 'PERCENT'\n    }\n  | {\n      readonly unit: 'AUTO'\n    }\ntype Paint = Solid\ninterface Solid {\n readonly type: 'SOLID'\n readonly mode?: Mask\n readonly alpha?: number\n}\ninterface Host {\n kind: 'HOST'\n remove(): void\n}\ninterface FrameNode extends AMixin {}\n");
    ok('the words a field takes are read by node type and field, a named list and one written on the field alike, a field of no words left out', JSON.stringify(v.values.FRAME) === '{"align":["MIN","MAX"],"mask":["ALPHA","VECTOR"]}', v.values.FRAME);
    ok('…and each value object a field holds, through a union or a type literal, with its own; one with methods is none', JSON.stringify(v.objects) === '{"Solid":{"props":["alpha","mode","type"],"values":{"mode":["ALPHA","VECTOR"],"type":["SOLID"]}},"Tall":{"props":["unit","value"],"values":{"unit":["PIXELS","PERCENT","AUTO"]}}}', v.objects); }
  { const parts = ["interface AMixin {\n mask: 'ALPHA' | 'VECTOR'\n fills: Paint\n}\n", "interface Paint {\n type: 'SOLID'\n}\n", 'interface FrameNode extends AMixin {}\n', "interface TextNode extends AMixin {\n textCase: 'UPPER'\n}\n"], made = (list) => nodeSetsJson(list.join(''), '1');
    ok('…the file made twice is the same, byte for byte, whatever order the typings declare their types in', made(parts) === made(parts) && made([...parts].reverse()) === made(parts)); }
  ok('…a member read-only where it is declared so, and a generic\'s or a signature\'s own lines no member', JSON.stringify(nodeSetsFrom('interface FrameNode { readonly width: number\n get<\n  T,\n >(\n  x: T,\n ): Array<\n  Pick<T, \'a\'>\n >\n on: (e: number) => void }').FRAME) === '{"props":["on","width"],"methods":["get"],"readonly":["width"]}');
}

// a hugging auto layout re-hugs as Figma's does (the bridge probe of 2026-12-01, figma-facts.json hug-follows-flow-child):
// set to hug empty it keeps its 160; a child joining its flow at 24 makes it 24, and that child placed absolutely leaves it
{
  const { figma } = fakeFigma();
  const f = figma.createFrame(); f.layoutMode = 'VERTICAL'; f.resize(160, 160); f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO';
  const empty = [f.width, f.height];
  const r = figma.createRectangle(); f.appendChild(r); r.resize(24, 24);
  const flowing = [f.width, f.height];
  r.layoutPositioning = 'ABSOLUTE'; r.resize(10, 10);
  ok('the stand-in re-hugs a hugging auto layout as Figma does: empty it keeps its size, a child in its flow sizes it, one placed absolutely leaves it',
    JSON.stringify([empty, flowing, [f.width, f.height]]) === '[[160,160],[24,24],[24,24]]', JSON.stringify([empty, flowing, [f.width, f.height]]));
  const g = figma.createFrame(); g.layoutMode = 'HORIZONTAL'; g.itemSpacing = 4; g.paddingLeft = 2; g.paddingRight = 2; g.paddingTop = 1; g.paddingBottom = 1; g.layoutSizingHorizontal = 'HUG'; g.layoutSizingVertical = 'HUG';
  for (const [w, h] of [[10, 20], [30, 6]]) { const x = figma.createRectangle(); g.appendChild(x); x.resize(w, h); }
  ok('…its flow along its direction with its gaps and padding, the largest across', g.width === 48 && g.height === 22, JSON.stringify([g.width, g.height]));
  // (one hugging along its direction a layer in its flow fills keeps the size it has there, its fill's room what the rest
  // leave: figma-fact:hug-along-fill-keeps-size; across, it still hugs)
  const h = figma.createFrame(); h.layoutMode = 'VERTICAL'; h.resize(100, 120); h.layoutSizingHorizontal = 'FIXED'; h.layoutSizingVertical = 'FIXED';
  const top = figma.createRectangle(); h.appendChild(top); top.resize(100, 40);
  const fill = figma.createFrame(); h.appendChild(fill); fill.layoutSizingVertical = 'FILL';
  h.layoutSizingVertical = 'HUG'; top.resize(100, 30); top.visible = false;
  ok('…one hugging along a layer in its flow that fills there keeps its size', h.height === 120, JSON.stringify([h.width, h.height]));
}

// …its own inside stroke, visible and included in its layout, takes room on each side by its weight, on top of its
// padding; excluded, centred, outside or unpainted it takes none (figma-fact:stroke-room-own-inside-only, the bridge probe
// of 2026-12-02: a 4 px stroke round a 20 x 20 child, 28 x 28 with the child at 4,4; 22 x 24 at 2,4 with top 4 and left 2)
{
  const { figma } = fakeFigma();
  const framed = (set) => { const f = figma.createFrame(); f.layoutMode = 'HORIZONTAL'; f.layoutSizingHorizontal = 'HUG'; f.layoutSizingVertical = 'HUG'; const k = figma.createRectangle(); f.appendChild(k); k.resize(20, 20);
    f.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; f.strokeWeight = 4; set(f); return [f.width, f.height, k.x, k.y]; };
  const got = {
    inside: framed(() => {}),
    sides: framed((f) => { f.strokeTopWeight = 4; f.strokeRightWeight = 0; f.strokeBottomWeight = 0; f.strokeLeftWeight = 2; }),
    padded: framed((f) => { f.paddingLeft = 2; f.paddingTop = 2; f.strokeWeight = 5; }),
    excluded: framed((f) => { f.strokesIncludedInLayout = false; }),
    centre: framed((f) => { f.strokeAlign = 'CENTER'; }),
    hidden: framed((f) => { f.strokes = [{ type: 'SOLID', visible: false, color: { r: 0, g: 0, b: 0 } }]; }),
  };
  ok('the stand-in gives an included inside stroke its room, side by side and on top of padding, and every other stroke none',
    JSON.stringify(got) === '{"inside":[28,28,4,4],"sides":[22,24,2,4],"padded":[32,32,7,7],"excluded":[20,20,0,0],"centre":[20,20,0,0],"hidden":[20,20,0,0]}', JSON.stringify(got));
}

// …its flow placed again when its padding, spacing, alignment or size change; a place written on a layer in its flow
// changes nothing, as Figma keeps it
{
  const { figma } = fakeFigma();
  const f = figma.createFrame(); f.layoutMode = 'HORIZONTAL'; f.resize(100, 40);
  const a = figma.createRectangle(), b = figma.createRectangle(); f.appendChild(a); f.appendChild(b); a.resize(20, 20); b.resize(20, 20);
  f.paddingLeft = 10; f.itemSpacing = 5; const padded = [a.x, b.x];
  f.primaryAxisAlignItems = 'MAX'; f.counterAxisAlignItems = 'CENTER'; const aligned = [a.x, b.x, a.y];
  f.resize(200, 60); const grown = [a.x, b.x, a.y];
  b.x = 3; b.y = 3; const kept = [b.x, b.y];
  ok('the stand-in places its flow again on a change of padding, spacing, alignment or size, and keeps a flow layer\'s place against a write',
    JSON.stringify([padded, aligned, grown, kept]) === '[[10,35],[55,80,10],[155,180,20],[180,20]]', JSON.stringify([padded, aligned, grown, kept]));
}

// a layer that fills, sized once the drawing is done (actFills) by its parent on that axis
// (figma-fact:size-binding-inert-under-fill), only where every number Figma's layout reads for it is known; else frozen,
// its shape saying why. One case per entry of the allow-list and per finding, each its own assertion.
{
  const fresh = () => fakeFigma().figma;
  const rowOf = (figma, w, h, mode = 'HORIZONTAL') => { const r = figma.createFrame(); r.layoutMode = mode; r.resize(w, h); return r; };
  const rect = (figma, r, w, h) => { const x = figma.createRectangle(); r.appendChild(x); x.resize(w, h); return x; };
  // a row of 100: a 20 px sibling and a filler, after the case's change; the filler's width and why it is frozen, if so
  const filled = (change = () => {}, w = 100) => {
    const figma = fresh(), r = rowOf(figma, w, 20), s = rect(figma, r, 20, 10), f = rect(figma, r, 10, 10);
    f.layoutSizingHorizontal = 'FILL';
    change({ figma, r, s, f });
    actFills(r);
    return [f.width, (f.__frozen || {}).width || null];
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let got;
  got = filled(); ok('fill: along a row, the room its sibling leaves (100 - 20 = 80)', same(got, [80, null]), JSON.stringify(got));
  got = filled(({ r }) => { r.paddingLeft = 4; r.itemSpacing = 6; }); ok('fill: a written padding and gap take their room (100 - 4 - 20 - 6 = 70)', same(got, [70, null]), JSON.stringify(got));
  got = filled(({ r, s }) => { s.layoutPositioning = 'ABSOLUTE'; }); ok('fill (H1): a sibling placed absolutely after the fill leaves the flow: the filler takes all 100', same(got, [100, null]), JSON.stringify(got));
  got = filled(({ s }) => { s.visible = false; }); ok('fill (H1): a sibling hidden after the fill leaves the flow too', same(got, [100, null]), JSON.stringify(got));
  got = filled(({ s }) => { s.rotation = 90; }); ok('fill (H1): a sibling turned after the fill freezes it', same(got, [10, 'turned']), JSON.stringify(got));
  got = filled(({ f }) => { f.rotation = 90; }); ok('fill: a turned filler is frozen', same(got, [10, 'turned']), JSON.stringify(got));
  got = filled(({ s }) => { s.relativeTransform = [[-1, 0, 20], [0, 1, 0]]; }); ok('fill: a flipped sibling freezes it', same(got, [10, 'turned']), JSON.stringify(got));
  got = filled(({ s }) => { s.minWidth = 30; }); ok('fill (H1, H3): a minimum written on a sibling after the fill freezes it', same(got, [10, 'min-max']), JSON.stringify(got));
  got = filled(({ r }) => { r.maxWidth = 90; }); ok('fill (H3): a maximum on the parent freezes it', same(got, [10, 'min-max']), JSON.stringify(got));
  got = filled(({ f }) => { f.minWidth = 5; }); ok('fill (H3): a minimum on the filler itself freezes it', same(got, [10, 'min-max']), JSON.stringify(got));
  got = filled(({ r }) => { r.setBoundVariable('paddingLeft', { id: 'VariableID:1:1' }); }); ok('fill: a bound padding freezes it', same(got, [10, 'bound-padding']), JSON.stringify(got));
  got = filled(({ r }) => { r.setBoundVariable('itemSpacing', { id: 'VariableID:1:2' }); }); ok('fill: a bound gap freezes it', same(got, [10, 'bound-gap']), JSON.stringify(got));
  got = filled(({ r }) => { r.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; r.strokeAlign = 'INSIDE'; r.strokesIncludedInLayout = true; r.setBoundVariable('strokeLeftWeight', { id: 'VariableID:1:3' }); }); ok('fill (H2): a bound stroke weight taking room freezes it', same(got, [10, 'bound-stroke']), JSON.stringify(got));
  got = filled(({ r }) => { r.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; r.strokeAlign = 'INSIDE'; r.strokesIncludedInLayout = true; r.strokeWeight = 2; }); ok('fill (H2): a written stroke weight taking room is room (100 - 2 - 2 - 20 = 76)', same(got, [76, null]), JSON.stringify(got));
  got = filled(({ r }) => { r.primaryAxisAlignItems = 'SPACE_BETWEEN'; }); ok('fill (M1): SPACE_BETWEEN freezes it', same(got, [10, 'space-between']), JSON.stringify(got));
  got = filled(({ r }) => { r.layoutWrap = 'WRAP'; }); ok('fill (M2): a wrap freezes it, said', same(got, [10, 'wrap']), JSON.stringify(got));
  // (a parent hugging along it keeps the size the drawing set it to, figma-fact:hug-along-fill-keeps-size: the filler takes
  // the room left there; at a size nothing set, its size is not known, and the filler frozen, said)
  got = filled(({ r }) => { r.layoutSizingHorizontal = 'HUG'; }); ok('fill (M2): a parent hugging along it at a size the drawing set keeps it: the room its sibling leaves', same(got, [80, null]), JSON.stringify(got));
  { const figma = fresh(), r = figma.createFrame(); r.layoutMode = 'HORIZONTAL'; rect(figma, r, 20, 10); const f = rect(figma, r, 10, 10); f.layoutSizingHorizontal = 'FILL'; r.layoutSizingHorizontal = 'HUG'; actFills(r);
    ok('…at a size nothing set it freezes it, said', (f.__frozen || {}).width === 'hug-along', JSON.stringify([f.width, f.__frozen])); }
  got = filled(({ r }) => { r.setBoundVariable('width', { id: 'VariableID:1:4' }); }); ok('fill (M5): a parent whose width is bound is no known size', same(got, [10, 'parent-size']), JSON.stringify(got));
  got = filled(({ s }) => { s.setBoundVariable('width', { id: 'VariableID:1:5' }); }); ok('fill (M5): a sibling whose width is bound is no known size', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = filled(({ figma, r }) => { const t = figma.createText(); r.appendChild(t); t.resize(30, 10); t.textAutoResize = 'WIDTH_AND_HEIGHT'; }); ok('fill: a text that grows with its characters is no known size', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = filled(({ figma, r }) => { const e = figma.createFrame(); r.appendChild(e); e.layoutMode = 'HORIZONTAL'; e.layoutSizingHorizontal = 'HUG'; e.resize(e.width, 18); }); ok('fill (M4): an empty hug, its default handed back by a resize, is no known size', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = filled(({ figma, r }) => { const h = figma.createFrame(); r.appendChild(h); h.layoutMode = 'HORIZONTAL'; rect(figma, h, 30, 10); h.layoutSizingHorizontal = 'HUG'; }); ok('fill: a hug of known layers is known (100 - 20 - 30 = 50)', same(got, [50, null]), JSON.stringify(got));
  got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); r.appendChild(main.createInstance()); }); ok('fill: an instance takes its main\'s size (100 - 20 - 25 = 55)', same(got, [55, null]), JSON.stringify(got));
  // a hug sibling measured from the final tree: 30 and 10 hugged is 40, so the filler takes 100 - 20 - 40 = 40
  const hugged = (change = () => {}) => filled(({ figma, r }) => {
    const h = figma.createFrame(); r.appendChild(h); h.layoutMode = 'HORIZONTAL'; const a = rect(figma, h, 30, 10), b = rect(figma, h, 10, 10); h.layoutSizingHorizontal = 'HUG';
    change({ figma, h, a, b });
  });
  got = hugged(); ok('fill: a hug sibling is measured from its layers (100 - 20 - 40 = 40)', same(got, [40, null]), JSON.stringify(got));
  got = hugged(({ b }) => { b.visible = false; }); ok('fill (H1): a layer of the hug sibling hidden after: measured again (100 - 20 - 30 = 50)', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ b }) => { b.layoutPositioning = 'ABSOLUTE'; }); ok('fill (H1): a layer of the hug sibling placed absolutely after: measured again', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ b }) => { b.remove(); }); ok('fill (H1): a layer of the hug sibling removed after: measured again', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h }) => { h.layoutMode = 'VERTICAL'; }); ok('fill (H1): the hug sibling turned to a column after: its width the largest layer (100 - 20 - 30 = 50)', same(got, [50, null]), JSON.stringify(got));
  // (a hug fixed after its layers changed keeps the size Figma had kept current: 30, so 100 - 20 - 30 = 50)
  got = hugged(({ h, b }) => { b.visible = false; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (H1): a hug fixed after a layer hidden keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h, b }) => { b.layoutPositioning = 'ABSOLUTE'; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (H1): a hug fixed after a layer placed absolutely keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h, b }) => { b.remove(); h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (H1): a hug fixed after a layer removed keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h }) => { h.layoutMode = 'VERTICAL'; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (H1): a hug fixed after it turned to a column keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h, b }) => { b.visible = false; h.layoutMode = 'NONE'; }); ok('fill (H1): a hug whose auto layout is removed after a layer hidden keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = hugged(({ h, b }) => { b.visible = false; h.primaryAxisSizingMode = 'FIXED'; }); ok('fill (H1): a hug fixed by its axis mode keeps its true size', same(got, [50, null]), JSON.stringify(got));
  got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const i = main.createInstance(); r.appendChild(i); i.resize(i.width, 30); main.resize(40, 10); }); ok('fill (H1): a resize of one axis says that axis only: an instance resized on its height still takes its main\'s width (100 - 20 - 40 = 40)', same(got, [40, null]), JSON.stringify(got));
  // (said asks measure: a FIXED or NONE landing on a hug is known only where measure knows it then, else frozen with its why)
  const inHug = (figma, r, main) => { const h = figma.createFrame(); r.appendChild(h); h.layoutMode = 'HORIZONTAL'; const i = main.createInstance(); h.appendChild(i); h.layoutSizingHorizontal = 'HUG'; return [h, i]; };
  { let hw; got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const [h] = inHug(figma, r, main); main.resize(40, 10); hw = h.width; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): a hug follows its instance\'s main resized, then FIXED keeps it (100 - 20 - 40 = 40)', same([hw, ...got], [40, 40, null]), JSON.stringify([hw, got])); }
  { let hw; got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const [h] = inHug(figma, r, main); main.resize(40, 10); hw = h.width; h.layoutMode = 'NONE'; }); ok('fill (said): …and NONE keeps it too', same([hw, ...got], [40, 40, null]), JSON.stringify([hw, got])); }
  { let hw; got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const [h, i] = inHug(figma, r, main); const other = figma.createComponent(); other.resize(30, 10); i.swapComponent(other); hw = h.width; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): a hug follows its instance swapped, then FIXED keeps it (100 - 20 - 30 = 50)', same([hw, ...got], [30, 50, null]), JSON.stringify([hw, got])); }
  got = filled(({ figma, r }) => { const h = figma.createFrame(); r.appendChild(h); h.layoutMode = 'HORIZONTAL'; const t = figma.createText(); h.appendChild(t); t.resize(30, 10); t.textAutoResize = 'WIDTH_AND_HEIGHT'; h.layoutSizingHorizontal = 'HUG'; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FIXED over a hug holding a growing text is not known, frozen with its why', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = hugged(({ h, a }) => { a.minWidth = 30; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FIXED over a hug holding a minimum, frozen with its why', same(got, [10, 'min-max']), JSON.stringify(got));
  got = hugged(({ h }) => { h.setBoundVariable('paddingLeft', { id: 'VariableID:3:1' }); h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FIXED over a hug with a bound padding, frozen with its why', same(got, [10, 'bound-padding']), JSON.stringify(got));
  got = hugged(({ h }) => { h.layoutWrap = 'WRAP'; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FIXED over a hug that wraps, frozen with its why', same(got, [10, 'wrap']), JSON.stringify(got));
  got = hugged(({ h, a }) => { a.rotation = 90; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FIXED over a hug holding a turned layer, frozen with its why', same(got, [10, 'turned']), JSON.stringify(got));
  got = hugged(({ h, b }) => { h.layoutWrap = 'WRAP'; b.visible = false; h.layoutWrap = 'NO_WRAP'; h.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): a wrap undone is measured again, then FIXED keeps it (100 - 20 - 30 = 50)', same(got, [50, null]), JSON.stringify(got));
  got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const i = main.createInstance(); r.appendChild(i); i.layoutSizingHorizontal = 'FIXED'; main.resize(40, 10); }); ok('fill (said): FIXED alone never says an instance\'s axis: it follows its main (100 - 20 - 40 = 40)', same(got, [40, null]), JSON.stringify(got));
  got = filled(({ figma, r }) => { const t = figma.createText(); r.appendChild(t); t.resize(t.width, 20); }); ok('fill (said): a text resized on one axis says that one only: its width the stand-in\'s guess, frozen', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = filled(({ figma, r }) => { const x = figma.createRectangle(); r.appendChild(x); x.layoutSizingHorizontal = 'FILL'; x.layoutSizingHorizontal = 'FIXED'; }); ok('fill (said): FILL to FIXED on a layer never resized is not said, frozen', same(got, [10, 'sibling-size']), JSON.stringify(got));
  { let hw; hugged(({ h, b }) => { h.layoutWrap = 'WRAP'; b.visible = false; h.layoutWrap = 'NO_WRAP'; hw = h.width; }); ok('fill (said): a wrap undone measures its hug again (30)', hw === 30, String(hw)); }
  {
    const figma = fresh(), main = figma.createComponent(); main.layoutMode = 'HORIZONTAL'; main.primaryAxisSizingMode = 'AUTO'; const x = rect(figma, main, 20, 10); const i = main.createInstance();
    x.resize(35, 10);
    ok('fill (said): a main that hugs anew carries its size to its instances (35)', same([main.width, i.width], [35, 35]), JSON.stringify([main.width, i.width]));
  }
  {
    const figma = fresh(), row = figma.createFrame(); row.layoutMode = 'HORIZONTAL'; row.layoutSizingHorizontal = 'HUG'; rect(figma, row, 10, 10);
    const col = figma.createFrame(); row.appendChild(col); col.layoutMode = 'VERTICAL'; col.counterAxisAlignItems = 'CENTER'; const item = rect(figma, col, 30, 10); const div = rect(figma, col, 50, 1); col.layoutSizingHorizontal = 'HUG'; div.layoutSizingHorizontal = 'FILL';
    const before = [col.width, row.width, item.x]; col.layoutSizingHorizontal = 'FIXED';
    ok('fill (said): FIXED over a column whose filler was drawn wider keeps the size measure gives (50 to 30)', same([before[0], col.width], [50, 30]), JSON.stringify([before, col.width]));
    ok('fill (said): …and its parent hugs that size (60 to 40)', same([before[1], row.width], [60, 40]), JSON.stringify([before, row.width]));
    ok('fill (said): …and its flow is placed in it again (the centred item 10 to 0)', same([before[2], item.x], [10, 0]), JSON.stringify([before, item.x]));
  }
  {
    const figma = fresh(), main = figma.createComponent(); main.layoutMode = 'VERTICAL'; main.counterAxisSizingMode = 'AUTO'; rect(figma, main, 30, 10); const div = rect(figma, main, 50, 1); div.layoutSizingHorizontal = 'FILL';
    const i = main.createInstance(), before = i.width; main.counterAxisSizingMode = 'FIXED';
    ok('fill (said): …and a main so corrected carries it to its instances (50 to 30)', same([before, main.width, i.width], [50, 30, 30]), JSON.stringify([before, main.width, i.width]));
  }
  got = hugged(({ h, a }) => { a.minWidth = 30; h.layoutSizingHorizontal = 'FIXED'; h.resize(h.width, 30); }); ok('fill (said): a resize that leaves a frozen axis as it was keeps it frozen with its why', same(got, [10, 'min-max']), JSON.stringify(got));
  got = hugged(({ a }) => { a.minWidth = 30; }); ok('fill (M1): a minimum on a layer inside the hug sibling freezes it', same(got, [10, 'min-max']), JSON.stringify(got));
  got = hugged(({ a }) => { a.rotation = 90; }); ok('fill: a turned layer inside the hug sibling freezes it', same(got, [10, 'turned']), JSON.stringify(got));
  got = hugged(({ figma, h }) => { const h2 = figma.createFrame(); h.appendChild(h2); h2.layoutMode = 'HORIZONTAL'; rect(figma, h2, 15, 10); h2.layoutSizingHorizontal = 'HUG'; }); ok('fill: a hug of a hug is measured through both (100 - 20 - 55 = 25)', same(got, [25, null]), JSON.stringify(got));
  got = hugged(({ figma, h }) => { const t = figma.createText(); h.appendChild(t); t.resize(5, 10); t.textAutoResize = 'WIDTH_AND_HEIGHT'; }); ok('fill: a hug holding a growing text is no known size', same(got, [10, 'sibling-size']), JSON.stringify(got));
  got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); r.appendChild(main.createInstance()); main.resize(40, 10); }); ok('fill (M2): an instance never resized takes its main\'s size as it is now (100 - 20 - 40 = 40)', same(got, [40, null]), JSON.stringify(got));
  got = filled(({ figma, r }) => { const main = figma.createComponent(); main.resize(25, 10); const i = main.createInstance(); r.appendChild(i); const other = figma.createComponent(); other.resize(30, 10); i.swapComponent(other); }); ok('fill (M2): an instance swapped takes its new main\'s size (100 - 20 - 30 = 50)', same(got, [50, null]), JSON.stringify(got));
  {
    const figma = fresh(), r = rowOf(figma, 100, 20); rect(figma, r, 20, 10); const main = figma.createComponent(); main.resize(25, 10); const i = main.createInstance(); r.appendChild(i);
    const f = rect(figma, r, 10, 10); f.layoutSizingHorizontal = 'FILL'; main.resize(40, 10); actFills(r);
    ok('fill (M5): a size the pass measured is kept on the layer, so places agree with it (instance 40, filler at 20 + 40)', same([i.width, f.width, f.x], [40, 40, 60]), JSON.stringify([i.width, f.width, f.x]));
  }
  {
    const figma = fresh(), r = figma.createFrame(); r.layoutMode = 'HORIZONTAL'; const f = rect(figma, r, 10, 10); f.layoutSizingHorizontal = 'FILL'; actFills(r);
    ok('fill: a parent whose size was never written is no known room', same([f.width, f.__frozen.width], [10, 'parent-size']), JSON.stringify([f.width, f.__frozen]));
  }
  for (const [what, k, why] of [['paddingTop', 'height', 'bound-padding'], ['strokeTopWeight', 'height', 'bound-stroke']]) {
    const figma = fresh(), r = rowOf(figma, 100, 30), f = rect(figma, r, 10, 10); f.layoutSizingVertical = 'FILL';
    if (why === 'bound-stroke') { r.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; r.strokeAlign = 'INSIDE'; r.strokesIncludedInLayout = true; }
    r.setBoundVariable(what, { id: `VariableID:2:${what}` }); actFills(r);
    ok(`fill: across a row, a bound ${what} freezes it`, same([f[k], (f.__frozen || {})[k]], [10, why]), JSON.stringify([f[k], f.__frozen]));
  }
  {
    const figma = fresh(), r = rowOf(figma, 100, 20); rect(figma, r, 20, 10); const f = rect(figma, r, 10, 10); f.layoutSizingHorizontal = 'FILL';
    let at = figma.createFrame(); r.appendChild(at);
    for (let i = 0; i < 70; i++) { at.layoutMode = 'HORIZONTAL'; at.layoutSizingHorizontal = 'HUG'; const next = figma.createFrame(); at.appendChild(next); at = next; }
    at.resize(5, 5); actFills(r);
    ok('fill: a measure nested past 64 levels stops, frozen by depth', same([f.width, f.__frozen.width], [10, 'depth']), JSON.stringify([f.width, f.__frozen]));
  }
  {
    const figma = fresh(), r = rowOf(figma, 100, 20), s = rect(figma, r, 20, 10);
    const m = figma.createFrame(); r.appendChild(m); m.layoutMode = 'HORIZONTAL'; const inner = rect(figma, m, 10, 10); rect(figma, m, 10, 10);
    m.layoutSizingHorizontal = 'FILL'; inner.layoutSizingHorizontal = 'FILL'; actFills(r);
    ok('fill (M3): a filler inside one this pass sized takes its room from it (80 - 10 = 70)', same([m.width, inner.width], [80, 70]), JSON.stringify([m.width, inner.width]));
    s.setBoundVariable('width', { id: 'VariableID:1:6' }); actFills(r);
    ok('fill (M3): …and frozen with it when it is frozen: known-ness passes down', same([inner.__frozen.width, m.__frozen.width], ['parent-frozen', 'sibling-size']), JSON.stringify([m.__frozen, inner.__frozen]));
  }
  {
    // (figma-fact:fill-across-hug-stretches, the probe's three steps: the divider wider than the item at first, as its
    // own size counts for nothing there)
    const figma = fresh(), col = figma.createFrame(); col.layoutMode = 'VERTICAL'; const item = rect(figma, col, 40, 10); const div = rect(figma, col, 50, 1);
    col.layoutSizingHorizontal = 'HUG'; div.layoutSizingHorizontal = 'FILL'; actFills(col); const first = [div.width, col.width, div.__frozen.width || null];
    item.resize(60, 10); actFills(col); const grown = [div.width, col.width];
    rect(figma, col, 20, 10); actFills(col); const added = [div.width, col.width];
    ok('fill: across a parent that hugs there, the filler stretches to its largest other layer, the parent hugging those (40/40)', same(first, [40, 40, null]), JSON.stringify(first));
    ok('fill: …that layer resized, both follow it (60/60)', same(grown, [60, 60]), JSON.stringify(grown));
    ok('fill: …a narrower layer added, neither moves (60/60)', same(added, [60, 60]), JSON.stringify(added));
    const lone = figma.createFrame(); lone.layoutMode = 'VERTICAL'; const only = rect(figma, lone, 30, 10); lone.layoutSizingHorizontal = 'HUG'; only.layoutSizingHorizontal = 'FILL'; actFills(lone);
    ok('fill: across a hug that holds only fillers there, nothing gives the size: frozen, said', same([only.width, only.__frozen.width], [30, 'stretch']), JSON.stringify([only.width, only.__frozen]));
  }
  {
    const figma = fresh(), r = rowOf(figma, 100, 30), f = rect(figma, r, 10, 10); f.layoutSizingVertical = 'FILL'; r.paddingTop = 2; r.paddingBottom = 3; actFills(r);
    ok('fill: across a fixed parent, the whole room inside its padding (30 - 5 = 25)', f.height === 25, String(f.height));
  }
  {
    const figma = fresh(), r = rowOf(figma, 100, 20), a = rect(figma, r, 10, 10), b = rect(figma, r, 10, 10); a.layoutSizingHorizontal = 'FILL'; b.layoutSizingHorizontal = 'FILL'; r.itemSpacing = 4; actFills(r);
    ok('fill: two fillers share the room evenly and are placed after it ((100 - 4) / 2 = 48, the second at 52)', same([a.width, b.width, b.x], [48, 48, 52]), JSON.stringify([a.width, b.width, b.x]));
  }
  {
    const figma = fresh(), r = rowOf(figma, 100, 20), f = rect(figma, r, 10, 10); f.layoutSizingHorizontal = 'FILL';
    actFills(r); const shapeBefore = shapeOf(f).frozen; r.setBoundVariable('paddingRight', { id: 'VariableID:1:7' }); actFills(r);
    const counts = frozenCounts({ c: { shape: { a: shapeOf(f), b: { frozen: { height: 'wrap' } }, d: {}, e: { frozen: { width: 'bound-padding' } } } } });
    ok('fill (M7): a frozen fill\'s shape says why, an acted one\'s nothing, and the gate counts them by why', shapeBefore === undefined && same(shapeOf(f).frozen, { width: 'bound-padding' }) && same(counts, { 'bound-padding': 2, wrap: 1 }) && /^L: 3 fill\(s\) frozen, .*: 2 bound-padding, 1 wrap$/.test(sayFrozen('L', counts)), JSON.stringify([shapeBefore, shapeOf(f).frozen, counts]));
  }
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
  ok('…a method the stand-in does not act out throws, naming it', /does not act out FRAME\.outlineStroke/.test(thrown(() => f.outlineStroke()) || ''));
  ok('…a FILL where the parent has no auto layout throws, as in Figma; in one with it, it holds', /FILL can only be set/.test(thrown(() => { kid.layoutSizingHorizontal = 'FILL'; }) || '') && thrown(() => { f.layoutMode = 'VERTICAL'; kid.layoutSizingHorizontal = 'FILL'; }) === null);
  ok('…a HUG on a frame with no auto layout throws', /HUG can only be set/.test(thrown(() => { figma.createFrame().layoutSizingVertical = 'HUG'; }) || ''));
  // (Figma's rule for the rest: any value, FIXED too, only on an auto layout frame, its child or a text; the message as
  // a live drawing met it, report e8c8e429)
  { const loose = figma.createFrame(), inner = figma.createFrame(), al = figma.createFrame(), t = figma.createText(); loose.appendChild(inner); al.layoutMode = 'HORIZONTAL';
    ok('…a FIXED on a frame neither in nor with auto layout throws; on an auto layout frame, its child or a text it holds',
      /node must be an auto-layout frame or a child of an auto-layout frame/.test(thrown(() => { inner.layoutSizingHorizontal = 'FIXED'; }) || '') && thrown(() => { al.layoutSizingVertical = 'FIXED'; }) === null
      && thrown(() => { kid.layoutSizingVertical = 'FIXED'; }) === null && thrown(() => { t.layoutSizingHorizontal = 'FIXED'; }) === null); }
}

// the drawing code by content: each file by its blob id as the working tree holds it, and at a commit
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
  ok('…a dirty file by the content it holds, not HEAD\'s', dirty['draw.mjs'] === git('hash-object', 'draw.mjs').stdout.trim() && dirty['draw.mjs'] !== clean['draw.mjs']);
  ok('…the same paths at a commit, null where it lacks one', JSON.stringify(keyAt(g, 'HEAD', ['draw.mjs', 'gone.mjs'])) === JSON.stringify({ 'draw.mjs': clean['draw.mjs'], 'gone.mjs': null }));
  git('checkout', '-q', '-b', 'work');
  ok('…the base a change is measured from: where the branch left main', baseOf(g, ['main']) === git('rev-parse', 'main').stdout.trim());
  { const was = process.env.TOOLKIT_CHECK_BASE;
    process.env.TOOLKIT_CHECK_BASE = 'no-such-commit';
    try { ok('…and on a branch a TOOLKIT_CHECK_BASE is ignored, so it cannot excuse its reds (gate-base.mjs checkBase: read only at main\'s own tip)', baseOf(g, ['main']) === git('rev-parse', 'main').stdout.trim()); }
    finally { if (was === undefined) delete process.env.TOOLKIT_CHECK_BASE; else process.env.TOOLKIT_CHECK_BASE = was; } }
  git('commit', '-qam', 'two\n\nFigma-shape: p/rule, p/chip: a line takes its stroke from its style now');
  git('commit', '-q', '--allow-empty', '-m', 'three\n\nFigma-shape: p/box: <why>');
  git('commit', '-q', '--allow-empty', '-m', 'again\n\nFigma-shape: p/chip: its corners too');
  git('commit', '-q', '--allow-empty', '-m', 'four\n\nFigma-shape: the lines lose their stroke');
  const { excused, refused } = shapeExcuses(g, baseOf(g, ['main']));
  ok('a Figma-shape trailer excuses only what it names, each by library/component, with its why', JSON.stringify([...excused]) === '[["p/chip","its corners too; a line takes its stroke from its style now"],["p/rule","a line takes its stroke from its style now"]]', [...excused]);
  ok('…one with a placeholder why, or naming no component, excuses nothing and is said', refused.length === 2 && /p\/box: <why> \(no why/.test(refused.join('\n')) && /lose their stroke \(name each/.test(refused.join('\n')), refused);
  const held = shapeExcuses(g, baseOf(g, ['main']), (lib) => (lib === 'p' ? ['chip'] : []));
  ok('…and one naming a held-out component excuses nothing and is said: it is measured, never fixed by name', !held.excused.has('p/rule') && !held.excused.has('p/chip') && /p\/chip: held-out components are measured, never fixed by name/.test(held.refused.join('\n')), held.refused);
  const unread = shapeExcuses(g, baseOf(g, ['main']), () => { throw new Error('does not parse'); });
  ok('…and where a library\'s held-out set cannot be read, its trailer is refused, never taken as excusing', !unread.excused.size && /held-out set unreadable: does not parse/.test(unread.refused.join('\n')), unread.refused);
  git('commit', '-q', '--allow-empty', '-m', `five\n\nFigma-shape: ${aliasOf('p')}/box, p-00000000/rule: a box takes its stroke from its set now`);
  {
    const keyFile = process.env.TOOLKIT_ALIAS_KEY_FILE, alias = aliasOf('p'), mode = fs.statSync(keyFile).mode & 0o777;
    const sha1 = createHash('sha1').update('p').digest('hex').slice(0, 8), hmac = createHmac('sha256', fs.readFileSync(keyFile, 'utf8').trim()).update('p').digest('hex').slice(0, 8);
    const other = path.join(root, 'keys2', 'alias-key'); fs.mkdirSync(path.dirname(other)); fs.writeFileSync(other, 'b'.repeat(64), { mode: 0o600 });
    const blocked = path.join(root, 'nokeys'); fs.writeFileSync(blocked, 'a file where the key\'s folder would be');
    const locked = path.join(root, 'locked'); fs.mkdirSync(locked, { mode: 0o500 });
    const bad = path.join(root, 'keys3', 'alias-key'); fs.mkdirSync(path.dirname(bad)); fs.writeFileSync(bad, 'short', { mode: 0o600 });
    const wide = path.join(root, 'keys4', 'alias-key'); fs.mkdirSync(path.dirname(wide)); fs.writeFileSync(wide, 'c'.repeat(64), { mode: 0o644 }); fs.chmodSync(wide, 0o644);
    const refusal = (f) => { try { aliasKey(f); return ''; } catch (e) { return e.message; } };
    ok('the alias is the label\'s HMAC-SHA256 under a key made once, mode 600: never the label\'s plain sha1, another key another alias, a key that cannot be read, none to be made, a malformed one or one readable beyond its owner refused, never a plain hash',
      alias === `p-${hmac}` && alias !== `p-${sha1}` && mode === 0o600 && aliasKey(keyFile) === aliasKey(keyFile)
      && createHmac('sha256', aliasKey(other)).update('p').digest('hex').slice(0, 8) !== hmac
      && /could not be read/.test(refusal(path.join(blocked, 'alias-key'))) && /none could be made there/.test(refusal(path.join(locked, 'alias-key'))) && /not 64 hex/.test(refusal(bad)) && /beyond its owner/.test(refusal(wide)), JSON.stringify({ alias, sha1, mode }));
  }
  const aliased = shapeExcuses(g, baseOf(g, ['main']), (lib) => (lib === 'p' ? ['chip'] : []), (lib) => (lib === aliasOf('p') ? 'p' : lib));
  ok('a library named by its alias (p- and 8 hex of its label\'s keyed HMAC) is its label\'s: its component excused under the label, a wrong alias excusing nothing of it', /^p-[0-9a-f]{8}$/.test(aliasOf('p')) && aliased.excused.get('p/box') === 'a box takes its stroke from its set now' && aliased.excused.has('p-00000000/rule') && !aliased.excused.has('p/rule'), [...aliased.excused]);
  ok('…and its held-out set is its label\'s', /p\/chip: held-out/.test(aliased.refused.join('\n')), aliased.refused);
  fs.rmSync(g, { recursive: true, force: true });
}

// the land's gate, live: the panel drawn under the base's code and under HEAD's, with the same library inputs, in a
// copy of the toolkit as its own repo, with TOOLKIT_PROJECTS_ROOT unset (the default root: the folder the copy sits
// in, where the base's own code, taken out elsewhere, would resolve another). Four lands: an unrelated one, one that
// touches the drawing code and draws the same, one that moves a shape (red until its commit names it), and a re-snapshot
{
  const R = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'offline-figma-land-')));
  const repo = path.join(R, 'tk');
  for (const d of ['tools', 'standards']) fs.cpSync(path.join(HERE, '..', '..', d), path.join(repo, d), { recursive: true, filter: notBuilt });
  // (two libraries under the default root: the fixture, and a copy of it)
  for (const l of ['p', 'q']) fs.cpSync(path.dirname(home), path.join(R, l), { recursive: true });
  // (q is a project's own library: no panel, drawn whole from its accepted Figma leg, panel.mjs readDrawSet)
  fs.rmSync(path.join(R, 'q', 'figma-design-system', 'round-trip', 'panel.json'));
  fs.writeFileSync(path.join(R, 'q', 'figma-design-system', 'round-trip', 'accepted.json'), JSON.stringify({ browser: { other: 1 }, figma: { rule: 0 } }));
  const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
  git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'base');
  git('checkout', '-q', '-b', 'work');
  ok('the base\'s drawing code read from its blobs, nothing taken out, is the key of the same files on disk', JSON.stringify(closureAt(repo, 'main')) === JSON.stringify(codeKey(repo, codeFiles(path.join(repo, 'tools', 'component-contract')))), [closureAt(repo, 'main')]);
  { // (a git call a file was over a second of every gate run, and a suite of a hundred runs passed its ceiling: 2026-12-26)
    const bin = path.join(R, 'counted'), calls = path.join(R, 'git-calls'), was = process.env.PATH, real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, 'git'), `#!/bin/sh\necho x >> '${calls}'\nexec '${real}' "$@"\n`, { mode: 0o755 });
    process.env.PATH = `${bin}${path.delimiter}${was}`;
    let read; try { read = Object.keys(closureAt(repo, 'main')).length; } finally { process.env.PATH = was; }
    const n = fs.readFileSync(calls, 'utf8').trim().split('\n').length, data = codeFiles().filter((f) => !/\.[cm]?js$/.test(f)).length;
    ok('…read in one git call, never one a code file', read > 20 && n <= 4 + data, { read, calls: n, data }); }
  ok('…and it holds what the drawing reads the panel with (panel.mjs), not eval.mjs', codeFiles().some((f) => f.endsWith('/panel.mjs')) && !codeFiles().some((f) => f.endsWith('/eval.mjs')));
  const cache = path.join(R, 'cache'), reg = path.join(R, 'roots');
  const env = { ...process.env, TOOLKIT_ROUND_TRIP_ROOTS: reg, TOOLKIT_OFFLINE_FIGMA_CACHE: cache };
  delete env.TOOLKIT_PROJECTS_ROOT;
  const gate = (more = {}) => spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'offline-figma.mjs'), '--check-registered'], { encoding: 'utf8', env: { ...env, ...more } });
  const draw = path.join(repo, 'tools', 'component-contract', 'to-figma.mjs');
  const said = (r) => r.stdout + r.stderr;

  fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'README.md'), '\nA line.\n'); git('commit', '-qam', 'docs');
  const unrelated = gate();
  ok('an unrelated land: the drawing code is its base\'s, so nothing is drawn and it passes, its frozen fills said as not counted with no base drawing cached', unrelated.status === 0 && /the drawing code is its base's/.test(unrelated.stdout) && !fs.existsSync(cache) && /^p: its frozen fills not counted \(no drawing of this base cached\)$/m.test(unrelated.stdout), said(unrelated));

  fs.appendFileSync(draw, '\n// a note the drawing never reads\n'); git('commit', '-qam', 'a note');
  const same = gate();
  ok('a land that touches the drawing code and draws the same passes, with the variable unset: the base drawn under the root HEAD resolves', same.status === 0 && /p: every offline drawing as at the base \(1, .*the base's drawn\)/.test(same.stdout) && /q: every offline drawing as at the base/.test(same.stdout), said(same));
  ok('…the base taken out once and drawn in one run for both libraries', (same.stdout.match(/the base \([0-9a-f]+\) drawn once for p, q/g) || []).length === 1, said(same));
  const twice = gate();
  ok('…and the next land over that base and those inputs reuses the base\'s drawing, drawing nothing of it', twice.status === 0 && /p: .*drawing reused/.test(twice.stdout) && !/drawn once for/.test(twice.stdout), said(twice));
  { // an archived project (snapshot-standard 18) is drawn by no gate: said in a line, the rest judged as before
    const qDoc = path.join(R, 'q', 'figma-design-system', 'design-system-context.md'), qWas = fs.readFileSync(qDoc, 'utf8');
    fs.writeFileSync(qDoc, '# q\n\n```json project\n{ "name": "Q", "phase": "archived" }\n```\n');
    const shelved = gate();
    fs.writeFileSync(qDoc, qWas);
    ok('an archived library is not drawn, said in a line by its alias; the others are judged', shelved.status === 0 && new RegExp(`^archived: ${aliasOf('q')}: not drawn$`, 'm').test(shelved.stdout) && /p: .*as at the base/.test(shelved.stdout) && !/^q: /m.test(shelved.stdout), said(shelved));
  }

  { // a library a session left on a side branch is drawn at its default branch's tip (trial.cjs judgedAt), said in a line;
    // 2026-12-11: one project left on a local branch refused every toolkit land for 2.5 h
    const P = path.join(R, 'p'), pg = (...a) => spawnSync('git', ['-C', P, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    const ruleSpec = path.join(P, 'figma-design-system', 'snapshot', 'components', 'rule', 'figma.json'), ruleWas = fs.readFileSync(ruleSpec, 'utf8');
    pg('init', '-q', '-b', 'main'); pg('add', '.'); pg('commit', '-qm', 'p');
    pg('checkout', '-q', '-b', 'local/redraw'); fs.writeFileSync(ruleSpec, '{ not a spec'); pg('commit', '-qam', 'WIP, not for push');
    const side = gate();
    ok('a library checked out on a side branch is drawn at its default branch: the side branch\'s broken spec unread, the gate passes, said in a line', side.status === 0 && /^p: judged at its default branch main \([0-9a-f]{8}\), not the checkout's local\/redraw$/m.test(side.stdout) && /p: every offline drawing as at the base/.test(side.stdout) && /q: every offline drawing as at the base|q: .*drawing reused/.test(side.stdout), said(side));
    ok('…and its checkout is left on that branch, nothing written', pg('symbolic-ref', '--short', 'HEAD').stdout.trim() === 'local/redraw' && pg('status', '--porcelain').stdout === '', pg('status', '--porcelain').stdout);
    pg('checkout', '-q', 'main'); fs.rmSync(path.join(P, '.git'), { recursive: true, force: true });
    ok('(the library as it was)', fs.readFileSync(ruleSpec, 'utf8') === ruleWas);
  }


  { // the base moved to here, drawn once by a land that touches the drawing code; then a land of docs alone over it
    const main = git('rev-parse', 'main').stdout.trim(), here = git('rev-parse', 'HEAD').stdout.trim();
    git('branch', '-f', 'main', here);
    fs.appendFileSync(draw, '\n// another note\n'); git('commit', '-qam', 'another note'); gate(); git('reset', '-q', '--hard', here);
    fs.appendFileSync(path.join(repo, 'tools', 'component-contract', 'README.md'), '\nAnother line.\n'); git('commit', '-qam', 'docs again');
    const counted = gate();
    ok('an unrelated land over a base whose drawing is cached says its frozen fills from that drawing, drawing nothing', counted.status === 0 && /the drawing code is its base's/.test(counted.stdout) && /^p: (no fill frozen|\d+ fill\(s\) frozen, .*)$/m.test(counted.stdout) && !/not counted/.test(counted.stdout), said(counted));
    git('reset', '-q', '--hard', here); git('branch', '-f', 'main', main);
  }

  { // a drawing that leaves a fill frozen: the gate says it, per library and by why
    const before = fs.readFileSync(draw, 'utf8');
    fs.writeFileSync(draw, before.replace(/return __res;/, "{ const __s = await figma.getNodeByIdAsync(__res.set); for (const x of __s.findAll((n) => n.name === 'Box')) { x.layoutSizingHorizontal = 'FILL'; x.minWidth = 5; } }\\nreturn __res;"));
    git('commit', '-qam', 'a box that fills, with a minimum');
    const frozen = gate();
    ok('the gate prints each library\'s frozen fills by why', /^p: \d+ fill\(s\) frozen, their size the drawing's, not measured: \d+ min-max$/m.test(frozen.stdout), said(frozen));
    // (the base's run says nothing on stdout, which may name a library: a failure's reason is read from stderr alone)
    const out = path.join(R, 'drawn.json'), d = spawnSync(process.execPath, [path.join(repo, 'tools', 'component-contract', 'offline-figma.mjs'), '--draw', out, 'p'], { encoding: 'utf8', env });
    ok('--draw writes each library\'s drawing, a frozen fill among it, and prints nothing', d.status === 0 && d.stdout === '' && JSON.stringify(JSON.parse(fs.readFileSync(out, 'utf8')).p).includes('min-max'), said(d));
    git('reset', '-q', '--hard', 'HEAD~1');
  }
  const src = fs.readFileSync(draw, 'utf8');
  ok('(the drawing\'s code ends its run where a change can be put)', /return __res;/.test(src));
  fs.writeFileSync(draw, src.replace(/return __res;/, "{ const __s = await figma.getNodeByIdAsync(__res.set); for (const x of __s.findAll(() => true)) if (x.type === 'LINE') x.strokes = []; }\\nreturn __res;"));
  git('commit', '-qam', 'lines unstroked');
  const moved = gate();
  ok('a land that moves a shape is red, naming the component and the line\'s strokes, and how to name it', moved.status === 1 && /p: this change moves 1 component/.test(moved.stdout) && /Divider strokes: \[/.test(moved.stdout) && /Figma-shape: <library>\/<component>/.test(moved.stdout), said(moved));
  const suggested = moved.stdout.split('\n').filter((l) => /the trailer, where each is meant/.test(l));
  ok('…the trailer it suggests, for a library under the default projects root, names it by its alias, never its label', suggested.length === 2 && suggested.every((l) => !/ (p|q)\//.test(l)) && suggested.some((l) => l.includes(`Figma-shape: ${aliasOf('p')}/rule: <why>`)) && /by its alias \(p-…\), never its label/.test(moved.stdout), said(moved));
  // (bin/check shows a red step's first and last 30 lines: the per-library lines fall between them on a long diff, so the
  // last line carries the whole trailer, by alias, to paste: 2026-12-18, a session pasted the label and the message check
  // refused it)
  const last = moved.stdout.trim().split('\n').filter((l) => /^the drawing moved/.test(l))[0] || '';
  ok('…and its last line is the whole trailer to paste, every library by its alias', last.endsWith(`the trailer to paste, its why written: Figma-shape: ${aliasOf('p')}/rule, ${aliasOf('q')}/rule: <why>`) && !/ (p|q)\//.test(last), said(moved));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: p-00000000/rule, ${aliasOf('q')}/rule: a line takes its stroke from its style now`);
  const wrong = gate();
  ok('…a wrong alias excuses nothing, a right one its own library\'s component', wrong.status === 1 && /p: this change moves 1 component\(s\)' drawing, 1 not named/.test(wrong.stdout) && /q: every offline drawing|q: this change moves 1 component\(s\)' drawing, 0 not named/.test(wrong.stdout), said(wrong));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: ${aliasOf('p')}/rule, ${aliasOf('q')}/rule: a line takes its stroke from its style now`);
  const byAlias = gate();
  ok('…and both by their aliases pass', byAlias.status === 0, said(byAlias));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: p/rule, ${aliasOf('q')}/rule: a line takes its stroke from its style now`);
  const labelled = gate();
  ok('…a trailer naming a project\'s library by its label is refused, pointing to its alias, and excuses nothing', labelled.status === 1 && new RegExp(`^refused: Figma-shape: p/rule, .*named by its alias, ${aliasOf('p')}, never its label`, 'm').test(labelled.stdout) && /p: this change moves 1 component\(s\)' drawing, 1 not named/.test(labelled.stdout), said(labelled));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: ${aliasOf('p')}/rule: a line takes its stroke from its style now`);
  const half = gate();
  ok('…a trailer naming one library\'s component excuses it alone: the other library\'s stays red', half.status === 1 && /rule: \d+ change\(s\), as the change says: a line takes its stroke/.test(half.stdout) && /q: this change moves 1 component\(s\)' drawing, 1 not named/.test(half.stdout), said(half));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: ${aliasOf('p')}/rule, ${aliasOf('q')}/rule: <why>`);
  const placeholder = gate();
  ok('…a placeholder why excuses nothing, and is said', placeholder.status === 1 && new RegExp(`^refused: Figma-shape: ${aliasOf('p')}/rule, ${aliasOf('q')}/rule: <why>`, 'm').test(placeholder.stdout), said(placeholder));
  git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: ${aliasOf('p')}/rule, ${aliasOf('q')}/rule: a line takes its stroke from its style now`);
  const meant = gate();
  ok('…and passes once every moved component is named with why, the diff still printed', meant.status === 0 && /Divider strokes/.test(meant.stdout), said(meant));
  { // another root, not the default: its libraries named by alias unless it is registered and marked public (publicRoot)
    const R2 = path.join(R, 'elsewhere'); fs.mkdirSync(R2);
    for (const l of ['p', 'q']) fs.cpSync(path.join(R, l), path.join(R2, l), { recursive: true });
    git('commit', '-q', '--amend', '-m', 'lines unstroked');
    fs.writeFileSync(reg, `${R2}\n`);
    const closed = gate({ TOOLKIT_PROJECTS_ROOT: R2 });
    ok('…under another root, registered but not marked public, the trailer suggested names each library by its alias', closed.status === 1 && closed.stdout.includes(`Figma-shape: ${aliasOf('p')}/rule: <why>`) && !/Figma-shape: p\/rule/.test(closed.stdout), said(closed));
    fs.writeFileSync(path.join(R2, PUBLIC_MARK), '');
    const opened = gate({ TOOLKIT_PROJECTS_ROOT: R2 });
    git('commit', '-q', '--amend', '-m', 'lines unstroked\n\nFigma-shape: p/rule, q/rule: a line takes its stroke from its style now');
    const named = gate({ TOOLKIT_PROJECTS_ROOT: R2, TOOLKIT_ALIAS_KEY_FILE: path.join(root, 'nokeys', 'alias-key') });
    ok('…marked public and registered, by its label, which then excuses, with no alias key to be had: a public root needs none', opened.status === 1 && opened.stdout.includes('Figma-shape: p/rule: <why>') && named.status === 0, said(opened) + said(named));
    // (a public root's library left on a side branch: drawn at its default branch in a copy that stays public, its label excusing)
    const pg2 = (...a) => spawnSync('git', ['-C', path.join(R2, 'p'), '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    pg2('init', '-q', '-b', 'main'); pg2('add', '.'); pg2('commit', '-qm', 'p'); pg2('checkout', '-q', '-b', 'local/x'); pg2('commit', '-q', '--allow-empty', '-m', 'WIP');
    const pubSide = gate({ TOOLKIT_PROJECTS_ROOT: R2, TOOLKIT_ALIAS_KEY_FILE: path.join(root, 'nokeys', 'alias-key') });
    ok('…and one of its libraries left on a side branch is judged at its default branch in a copy still public: its label excuses', pubSide.status === 0 && /^p: judged at its default branch main/m.test(pubSide.stdout) && /rule: \d+ change\(s\), as the change says/.test(pubSide.stdout), said(pubSide));
    fs.rmSync(reg, { force: true }); fs.rmSync(R2, { recursive: true, force: true });
  }

  git('reset', '-q', '--hard', 'HEAD~1');
  const spec = path.join(R, 'p', 'figma-design-system', 'snapshot', 'components', 'rule', 'figma.json'), before = fs.readFileSync(spec, 'utf8');
  fs.writeFileSync(spec, before.replace('#ff0000', '#00ff00').replace('"w":112', '"w":100'));
  const resnap = gate();
  ok('a re-snapshot of a library under a land that touches the drawing: both drawn with the new inputs, its base drawn again, a pass', resnap.status === 0 && /the base \([0-9a-f]+\) drawn once for p\b/.test(resnap.stdout) && /p: every offline drawing as at the base/.test(resnap.stdout) && /q: .*drawing reused/.test(resnap.stdout), said(resnap));
  fs.mkdirSync(path.join(R, 'q', 'figma-design-system', 'contracts'), { recursive: true });
  fs.writeFileSync(path.join(R, 'q', 'figma-design-system', 'contracts', `${'c'.repeat(40)}.json`), '{}');
  const stored = gate();
  ok('…a contract stored since moves the base drawing\'s key too: drawn again', stored.status === 0 && /drawn once for q\b/.test(stored.stdout), said(stored));
  git('reset', '-q', '--hard', 'HEAD~1');
  const quiet = gate();
  ok('…and under an unrelated land, nothing to draw: no stale copy can turn a land red or off', quiet.status === 0 && /the drawing code is its base's/.test(quiet.stdout), said(quiet));

  // (a run that warns before it fails: its reason is what it said last, not a warning it printed first; 2026-12-03, a
  // land's reading gate said a run "broke: guess: …", eval's own reason never shown)
  ok('a failed run is said by its last line where no Error line is printed', sentence('guess: a value taken by its name\nno panel at x: make one') === 'no panel at x: make one');
  { // (real Node stderr: an uncaught crash ends on "Node.js v…", and a coded error prints `Error [ERR_…]: …`)
    const crash = (await import('node:child_process')).spawnSync(process.execPath, ['--input-type=module', '-e', 'await import("/nonexistent/x.mjs")'], { encoding: 'utf8' }).stderr;
    ok('a Node crash is said by its coded Error line, never by "Node.js v…"', /^Cannot find module '\/nonexistent\/x\.mjs'/.test(sentence(crash)), sentence(crash));
    ok('…an AssertionError with its code too', sentence("node:assert:1\n  ^\n\nAssertionError [ERR_ASSERTION]: the case failed\n    at f (x.mjs:1)\n{\n  code: 'ERR_ASSERTION'\n}\n\nNode.js v26.14.0") === 'the case failed');
    ok('…and with no Error line, the last line that is not Node\'s own trailer, its hint, a caret or an object', sentence('the reason\n  ^^^\n{\n}\n(Use `node --trace-uncaught ...` to show where the exception was thrown)\n\nNode.js v26.14.0') === 'the reason');
    ok('…and of two Error lines, the last: the fatal one, after one logged', sentence('Error: logged and carried on\nlater\nTypeError: x is not a function\n    at f (x.mjs:1)') === 'x is not a function');
  }
  ok('…and by its Error line where one is', sentence('guess: a\nfile:///x.mjs:1\nError: it broke\n    at f (x.mjs:1)') === 'it broke');
  // (a base whose drawing hangs or fails: a skip that says so in a sentence, never a stack, never a red)
  git('checkout', '-q', 'main'); git('checkout', '-q', '-b', 'slow');
  const off = path.join(repo, 'tools', 'component-contract', 'offline-figma.mjs'), offSrc = fs.readFileSync(off, 'utf8');
  fs.writeFileSync(off, offSrc.replace("if (process.argv[2] === '--draw'", "if (process.argv[2] === '--draw' && process.env.HANG) await new Promise(() => setInterval(() => {}, 1000));\n  if (process.argv[2] === '--draw' && process.env.BOOM) throw new Error('the base cannot draw today');\n  if (process.argv[2] === '--draw'"));
  git('commit', '-qam', 'a base that hangs'); git('branch', '-f', 'main');
  git('checkout', '-q', '-b', 'over'); fs.appendFileSync(draw, '\n// another note\n'); git('commit', '-qam', 'note');
  const hung = gate({ HANG: '1', TOOLKIT_OFFLINE_FIGMA_TIMEOUT_S: '2', TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(R, 'cache2') });
  ok('a base drawing past its time is stopped, a skip that says so', hung.status === 77 && /^skip: p: the base \([0-9a-f]+\): its drawing took over 2 s and was stopped/m.test(hung.stdout), said(hung));
  const boom = gate({ BOOM: '1', TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(R, 'cache3') });
  ok('…and one that fails, a skip whose reason is a sentence, no stack', boom.status === 77 && /^skip: p: the base \([0-9a-f]+\): it could not draw: the base cannot draw today$/m.test(boom.stdout) && !/^\s+at /m.test(boom.stdout), said(boom));
  { // (report 7c078734: a base drawing past its time passed a land with a line said, and nothing ever judged that change)
    const words = path.join(R, 'owed'), p = aliasOf('p'), wordsOf = () => { let t = ''; try { t = fs.readFileSync(words, 'utf8'); } catch { /* none said */ } fs.rmSync(words, { force: true }); return t.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((w) => w.library === p); };
    const at = (rev) => git('rev-parse', rev).stdout.trim(), record = path.join(repo, '.git', 'land-queue', '.owed.json');
    git('checkout', '-q', '-b', 'unjudged', 'main');
    fs.writeFileSync(draw, fs.readFileSync(draw, 'utf8').replace(/return __res;/, "{ const __s = await figma.getNodeByIdAsync(__res.set); for (const x of __s.findAll(() => true)) if (x.type === 'LINE') x.strokes = []; }\\nreturn __res;"));
    git('commit', '-qam', 'lines unstroked');
    const from = at('main'), cache = { TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(R, 'cache4') };
    const passed = gate({ ...cache, HANG: '1', TOOLKIT_OFFLINE_FIGMA_TIMEOUT_S: '2', TOOLKIT_OWED_FILE: words }), said1 = wordsOf();
    ok('a library whose base drawing ran out of time is said to the land as owed, from that base', passed.status === 77 && said1.length === 1 && said1[0].slow === true && said1[0].base === from, said(passed) + JSON.stringify(said1));
    ok('…while one that could not be drawn for another cause is not', (gate({ BOOM: '1', TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(R, 'cache5'), TOOLKIT_OWED_FILE: words }), wordsOf().length === 0));
    // (that change landed, unjudged; the next one leaves the drawing as it is)
    fs.mkdirSync(path.dirname(record), { recursive: true });
    fs.writeFileSync(record, JSON.stringify([{ check: said1[0].check, library: p, base: from }]));
    git('branch', '-f', 'main', 'unjudged'); git('checkout', '-q', '-b', 'after');
    fs.writeFileSync(path.join(repo, 'notes.txt'), 'nothing drawn\n'); git('add', 'notes.txt'); git('commit', '-qm', 'notes');
    const found = gate({ ...cache, TOOLKIT_OWED_FILE: words }), said2 = wordsOf();
    ok('the next land judges an owed library from the base it is owed from: the shape the unjudged change moved is red', found.status === 1 && new RegExp(`^owed: ${p}: .*judged from ${from.slice(0, 9)}`, 'm').test(found.stdout) && /^p: this change moves 1 component/m.test(found.stdout) && /^the drawing code is its base's .*\(p, q\)$/m.test(found.stdout), said(found));
    ok('…and says it judged from there, then from its own', said2.map((w) => `${w.slow} ${w.base}`).join() === `false ${from},false ${at('main')}`, JSON.stringify(said2));
    git('checkout', '-q', 'unjudged'); git('commit', '-q', '--amend', '-m', `lines unstroked\n\nFigma-shape: ${p}/rule: a line takes its stroke from its style now`);
    git('branch', '-f', 'main', 'unjudged'); git('checkout', '-q', '-B', 'after', 'main'); git('commit', '-q', '--allow-empty', '-m', 'notes');
    const excused = gate({ ...cache, TOOLKIT_OWED_FILE: words });
    ok('…its own trailer still counting', excused.status === 0 && /as the change says: a line takes its stroke/.test(excused.stdout), said(excused)); wordsOf();
    // (a later change that moves the same component, no trailer of its own, before the owed one is judged)
    git('checkout', '-q', '-B', 'moves', 'main'); const drawn = fs.readFileSync(draw, 'utf8');
    fs.writeFileSync(draw, drawn.replace("if (x.type === 'LINE') x.strokes = [];", "if (x.type === 'LINE') { x.strokes = []; x.opacity = 0.5; }")); git('commit', '-qam', 'lines fainter');
    const mine = gate({ ...cache, TOOLKIT_OWED_FILE: words }); wordsOf();
    ok('…and never excusing what a later change moves of it: that one is judged from its own base too', mine.status === 1 && /as the change says: a line takes its stroke/.test(mine.stdout) && /not named in a Figma-shape trailer/.test(mine.stdout), said(mine));
    git('checkout', '-q', 'after');
    const again = gate({ HANG: '1', TOOLKIT_OFFLINE_FIGMA_TIMEOUT_S: '2', TOOLKIT_OFFLINE_FIGMA_CACHE: path.join(R, 'cache6'), TOOLKIT_OWED_FILE: words }), said3 = wordsOf();
    ok('…and out of time a second time it is a skip, still owed from there, never a refusal', again.status === 0 && said3.length === 2 && said3[0].slow === true && said3[0].base === from, said(again) + JSON.stringify(said3));
    fs.writeFileSync(record, JSON.stringify([{ check: said1[0].check, library: p, base: 'd'.repeat(40) }]));
    const lost = gate({ ...cache, TOOLKIT_OWED_FILE: words });
    ok('an owed base that is no commit here is said, and this change is judged from its own', lost.status === 0 && /^owed: .*from d{9}, a commit this history does not hold/m.test(lost.stdout) && wordsOf()[0]?.base === at('main'), said(lost));
  }
  fs.rmSync(R, { recursive: true, force: true });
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

// derive's `cut` carried end to end: offline-figma and the run's drawingOf pass it into the drawing, and drawingKey
// moves with it. A row whose Chip hides its own label (kept whole there) holds a Tag its own turn cut to its overrides
// (2026-12-02: a sidebar's menu items drawn with their label hidden; then a cut guessed with the drawing's mains)
{
  const txt = { name: 'Text', type: 'TEXT', text: 'Hi', textStyle: 'literal', fontFamily: 'Inter', fontStyle: 'Regular', fontSize: 12, sizing: 'HUG/HUG' };
  const dot = { name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6 };
  const box = { layout: 'HORIZONTAL', sizing: 'HUG/HUG' };
  const one = (name, children) => ({ name, id: `${name.length}:9`, page: 'Rules', props: {}, default: { name, type: 'COMPONENT', ...box, children }, variants: [] });
  const tagOf = (kids) => ({ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', ...box, overrides: ['fills'], children: kids });
  const specs = { tag: one('Tag', [dot, txt]), chip: one('Chip', [{ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', ...box, children: [] }, txt]),
    row: one('Row', [{ name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', ...box, overrides: ['fills'], children: [tagOf([dot, txt])] }]) };
  for (const [f, s] of Object.entries(specs)) { fs.mkdirSync(path.join(comps, f), { recursive: true }); fs.writeFileSync(path.join(comps, f, 'figma.json'), JSON.stringify(s)); }
  const wasRoot = process.env.TOOLKIT_PROJECTS_ROOT;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  try {
    const given = [];
    const watch = { ...T, pluginCode: (c, k, o) => { const code = T.pluginCode(c, k, o); given.push({ o, code }); return code; } };
    const drawn = await drawLibrary('p', { only: ['row'], toFigma: watch });
    const packedOf = (code) => JSON.parse(code.match(/const P = (\{.*?\}); for \(const v of P\.variants\)/s)[1]);
    const { o = {}, code = '' } = given[0] || {}, at = (o.cut && Object.values(o.cut)[0]) || [], P = packedOf(code);
    ok('offline-figma passes derive\'s cut into the drawing: the Tag under the Chip kept whole, the variant drawn holding it', !(drawn.row || {}).error && Object.values(o.whole || {}).flat().includes('chip') && at.includes('chip/tag') && (P.variants[0].cut || []).includes('chip/tag'), { o, drawn: drawn.row && drawn.row.error, v: P.variants[0] });
    // (the run's drawingOf: its contract the library's own, so derive is read beside it)
    const derive = (await import('./derive.cjs')).default, projects = (await import('../snapshot/projects.cjs')).default;
    const where = projects.layout(null, 'p'), dir = where.paths.components, opts = projects.deriveOptionsFor(dir);
    const c = derive.derive(specs.row, ['Row', 'Chip', 'Tag'], opts('row'));
    fs.writeFileSync(path.join(dir, 'row', 'contract.json'), JSON.stringify(c));
    const S = T.drawSettings({ libKey: 'L', lib: {} }), tokenFile = { collections: {}, textStyles: [], effects: [] };
    const args = (deriveOptions) => ({ settings: S, into: 'F', folder: 'row', mains: opts('row').mains, tokenFile, index: {}, deriveOptions });
    const d = T.drawingOf(c, where, args(opts));
    // (derive read with mains that do not resolve the Tag: the same contract, kept whole the same, no cut)
    const blind = (f) => { const x = opts(f), m = x.mains; return { ...x, mains: (n, k) => (n === 'Tag' ? null : m(n, k)) }; };
    const b = T.drawingOf(c, where, args(blind));
    // (the layers derive cut as a component's own travel apart, as keys.ownParts, and what they need beside the rest
    // (a text style keyed by name alone, ownUnkeyed, said where such a layer is drawn): what one derive cut, the other did not)
    const own = ({ ownParts, ownUnkeyed, ...k }) => k;
    ok('drawingOf carries derive\'s cut beside whole, by the variant\'s name; one derive did not cut is in none', Object.values(d.opts.cut || {}).flat().includes('chip/tag')
      && JSON.stringify(d.opts.whole) === JSON.stringify(b.opts.whole) && JSON.stringify(own(d.keys)) === JSON.stringify(own(b.keys)) && !Object.values(b.opts.cut || {}).flat().length && !b.keys.ownParts && Object.keys((d.keys.ownParts || {})[d.p.variants[0].name] || {}).length > 0 && (d.keys.ownUnkeyed || []).every((u) => !(d.keys.unkeyed || []).includes(u)), [d.opts, b.opts, d.keys.ownParts, d.keys.unkeyed, d.keys.ownUnkeyed]);
    ok('drawingKey moves with the cut alone', T.drawingKey(c, where, args(opts)) !== T.drawingKey(c, where, args(blind)) && T.drawingKey(c, where, args(opts)) === T.drawingKey(c, where, args(opts)));
  } finally { process.env.TOOLKIT_PROJECTS_ROOT = wasRoot; for (const f of Object.keys(specs)) fs.rmSync(path.join(comps, f), { recursive: true, force: true }); }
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
// a frame Figma makes takes its strokes' room until told not to: drawings left at the default were walked so, 12,184 rows
// of one library's (2026-12-01); the twin starts there, so a drawing that leaves the setting unsaid replays that
{
  const { figma } = fakeFigma();
  const f = figma.createFrame(); f.layoutMode = 'VERTICAL';
  ok('a new auto layout frame takes its strokes\' room by default, as Figma\'s does', f.strokesIncludedInLayout === true, f.strokesIncludedInLayout);
  const c = figma.createComponent(); c.layoutMode = 'VERTICAL'; c.strokesIncludedInLayout = false;
  ok('…an instance takes its main component\'s, as Figma\'s does', c.createInstance().strokesIncludedInLayout === false);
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
// …and a named component never accepted as the same (a count above 0), stale or not measured, is dropped as well, with or
// without --accept-stale, from the counts, those derived from them and the causes: --lose names it, whatever it was
// accepted as (2026-12-09: two such were kept, their stale readings refused every land, and the project dropped them by hand)
{
  const was = { browser: { a: 0, b: 13, c: 22, d: 4 }, 'browser left': { b: 1 } }, wasC = { browser: { b: { x: 13 }, c: { y: 22 }, d: { z: 4 } } };
  const legs = { browser: { a: { rows: [] }, b: { rows: [{}], stale: 'its spec moved' }, c: {}, d: { rows: [{}], stale: 'its spec moved' } } };
  for (const acceptStale of [false, true]) {
    const out = acceptOutcome(was, wasC, counts(legs), { browser: {} }, legs, { store: ['a', 'b', 'c', 'd'], lose: ['b', 'c'], acceptStale });
    if (!acceptStale) { ok('a named stale component never accepted as the same, unnamed one beside it, still needs --accept-stale', /browser: d/.test(out.refused || ''), out); continue; }
    ok('…named, never accepted as the same, it leaves the counts, the derived counts and the causes; an unnamed stale one keeps its own',
      !out.refused && !('b' in out.counts.browser) && !('c' in out.counts.browser) && !('b' in (out.counts['browser left'] || {})) && !('b' in out.causes.browser) && !('c' in out.causes.browser) && out.counts.browser.d === 4 && out.causes.browser.d.z === 4, out);
  }
  const alone = { browser: { b: 13 } }, one = { browser: { b: { rows: [{}], stale: 'its spec moved' } } };
  const out = acceptOutcome(alone, {}, counts(one), {}, one, { store: ['b'], lose: ['b'] });
  ok('…and named alone it needs no --accept-stale, its value dropped, and said with what it was accepted at', !out.refused && !('b' in out.counts.browser) && JSON.stringify(out.dropped) === '[{"leg":"browser","component":"b","was":13}]', out);
  const um = acceptOutcome({ browser: { c: 22, e: 5 } }, {}, counts({ browser: { c: {}, e: {} } }), {}, { browser: { c: {}, e: {} } }, { store: ['c', 'e'], lose: ['c'] });
  ok('…a named one not measured is not counted among those kept; one unnamed is', JSON.stringify(um.kept) === '{"browser":1}' && um.counts.browser.e === 5 && !('c' in um.counts.browser), um);
  const panel = acceptOutcome({ browser: { b: 13, p: 2 } }, {}, counts(one), {}, { browser: { ...one.browser, p: { rows: [{}, {}] } } }, { store: ['b', 'p'], lose: ['b'], only: ['p'], acceptStale: true });
  ok('…and a panel\'s accept never drops a named component outside the panel', panel.counts.browser.b === 13 && !panel.dropped.length, panel);
}
// an accept drops a held-out component's entries from both files (never accepted, so stale); another component out of --only keeps its own
{
  const legs = { browser: { a: { rows: [] }, h: { rows: [] } } };
  const was = { browser: { a: 0, h: 3, o: 2 } }, wasC = { browser: { a: {}, h: { 'root.smoothing': 1 }, o: { x: 1 } } };
  const out = acceptOutcome(was, wasC, counts(legs), { browser: { a: {}, h: {} } }, legs, { only: ['a', 'h'], held: ['h'], store: ['a', 'h', 'o'] });
  ok('an accept drops a held-out component from the counts and the causes, and keeps one out of its scope', !('h' in out.counts.browser) && !('h' in out.causes.browser) && out.counts.browser.o === 2 && out.causes.browser.o.x === 1, out);
}
// bin/check's step prints every skip, a green's and a skip's alike: each library and component the check could not judge
{
  const src = fs.readFileSync(path.join(HERE, '..', '..', 'bin', 'check'), 'utf8');
  // (the function whole, to its closing line: a `${CI:-}` inside it ends at its first brace)
  const step = src.slice(src.indexOf('s_offline_figma() {'), src.indexOf('\n}\n', src.indexOf('s_offline_figma() {')));
  ok('in CI, where no round-trip library can be, the step is not applicable, never a skip that fails it', /\[ \$RC -eq 77 \] && \[ -n "\$\{CI:-\}" \]; then echo "not applicable in CI/.test(step), step);
  ok('bin/check prints every skipped library, not the first', /grep -E 'as at the base\|is its base\|as the change says\|\^owed:\|\^skip:\|\^refused:'/.test(step) && /skip "\$\(printf '%s\\n' "\$OUT" \| grep '\^skip:'\)"/.test(step), step);
}
// a slot's property made with its layer and renamed with it, its id kept; a set lists its variants' slot properties
// (figma-fact:slot-property-follows-layer-name; 2026-12-02: every drawing with a slot was said to draw no layer of it)
{ const { figma } = fakeFigma();
  const c = figma.createComponent(), s = c.createSlot(), k0 = s.componentPropertyReferences.slotContentId;
  const made = s.name === 'Slot' && /^Slot#/.test(k0) && c.componentPropertyDefinitions[k0].type === 'SLOT' && c.componentPropertyDefinitions[k0].description === null;
  s.name = 'Items';
  const k1 = s.componentPropertyReferences.slotContentId, two = c.createSlot();
  ok('the stand-in\'s createSlot makes a Slot and its property; a rename renames it, id kept; a second has its own', made && k1 === `Items#${k0.split('#')[1]}` && !!c.componentPropertyDefinitions[k1] && !c.componentPropertyDefinitions[k0]
    && two.componentPropertyReferences.slotContentId !== k0 && /^Slot#/.test(two.componentPropertyReferences.slotContentId), JSON.stringify(c.componentPropertyDefinitions));
  // (two variants' slots of one name merge on combineAsVariants into one property under a new id, both referencing it;
  // one appended after with another name has its own: figma-fact:slot-properties-merge-by-name)
  const variant = (name) => { const v = figma.createComponent(), sl = v.createSlot(); sl.name = name; return [v, sl]; };
  const [a, sa] = variant('Content'), [b, sb] = variant('Content'), was = [sa, sb].map((x) => x.componentPropertyReferences.slotContentId);
  const set = figma.combineAsVariants([a, b], figma.currentPage), slots = Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === 'SLOT');
  const merged = slots.length === 1 && /^Content#/.test(slots[0][0]) && !was.includes(slots[0][0]) && [sa, sb].every((x) => x.componentPropertyReferences.slotContentId === slots[0][0])
    && !Object.keys(a.componentPropertyDefinitions).length && !Object.keys(b.componentPropertyDefinitions).length;
  const [o, so] = variant('Other'), own = so.componentPropertyReferences.slotContentId; set.appendChild(o);
  const other = so.componentPropertyReferences.slotContentId;
  ok('…and combined, same-named slots share one new property; one appended with another name has its own; an edit reaches it through the set',
    merged && /^Other#/.test(other) && other !== own && !set.componentPropertyDefinitions[own] && !!set.componentPropertyDefinitions[other] && Object.values(set.componentPropertyDefinitions).filter((d) => d.type === 'SLOT').length === 2
    && (set.editComponentProperty(slots[0][0], { description: 'x' }), set.componentPropertyDefinitions[slots[0][0]].description === 'x'), JSON.stringify([was, set.componentPropertyDefinitions]));
  // (a slot made on a variant already in the set: the set's property; renamed to a name the set holds, never merged; a
  // further one its own: figma-fact:slot-on-variant-goes-to-set)
  const late = a.createSlot(), lk = late.componentPropertyReferences.slotContentId, onSet = !!set.componentPropertyDefinitions[lk] && !a.componentPropertyDefinitions[lk];
  late.name = 'Content';
  const contents = Object.keys(set.componentPropertyDefinitions).filter((k) => k.startsWith('Content#'));
  const extra = a.createSlot(); extra.name = 'Extra';
  ok('…a slot made on a variant in a set is the set\'s; renamed to a name the set holds it stays its own, id kept; a further one its own too',
    onSet && contents.length === 2 && late.componentPropertyReferences.slotContentId === `Content#${lk.split('#')[1]}` && sa.componentPropertyReferences.slotContentId === slots[0][0]
    && /^Extra#/.test(extra.componentPropertyReferences.slotContentId) && !!set.componentPropertyDefinitions[extra.componentPropertyReferences.slotContentId], JSON.stringify(set.componentPropertyDefinitions)); }
{ // a variant moved from one set into another: its slot relinked to the target's property of its name, the source's
  // left unreferenced, its name rewritten, the first axis the source set's name and each value one axis on
  // (figma-fact:slot-merges-on-move); a slot's links cleared read back empty (figma-fact:slot-references-cleared)
  const { figma } = fakeFigma();
  const v = (name) => { const c = figma.createComponent(); c.name = name; const sl = c.createSlot(); sl.name = 'Content'; return [c, sl]; };
  const [ta, tsl] = v('State=A, Size=sm'), target = figma.combineAsVariants([ta], figma.currentPage);
  const [sc, ssl] = v('State=C, Size=lg'), source = figma.combineAsVariants([sc], figma.currentPage); source.name = 'Component 2';
  const theirs = ssl.componentPropertyReferences.slotContentId;
  target.appendChild(sc);
  const name = sc.name, relinked = ssl.componentPropertyReferences.slotContentId === tsl.componentPropertyReferences.slotContentId;
  sc.name = 'State=C, Size=lg'; ssl.componentPropertyReferences = {};
  ok('a variant moved into another set: its slot on the set\'s property of its name, the source\'s kept, its name rewritten by the probed rule, set back; a slot unlinked reads {}',
    relinked && !!source.componentPropertyDefinitions[theirs] && name === 'State=Component 2, Size=C, Property 3=lg'
    && JSON.stringify(sc.variantProperties) === '{"State":"C","Size":"lg"}' && JSON.stringify(ssl.componentPropertyReferences) === '{}', JSON.stringify([name, sc.variantProperties]));
}
{ // a swap's component imported once per key, however many instances swap to it: a key Figma never answers cost each
  // instance its two waits, and a component with three dozen nested icon buttons outran the drawing's nine minutes at its
  // first variant (report 74eb0ecf)
  const fake = fakeFigma({ known: { kB: { name: 'Button', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } } } } });
  let asked = 0;
  for (const f of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { const was = fake.figma[f]; fake.figma[f] = (k) => (k === 'kS' ? (asked++, new Promise(() => {})) : was(k)); }
  const N = 3, anatomy = { root: { kind: 'container' } };
  for (let i = 0; i < N; i++) anatomy[`b${i}`] = { kind: 'instance', parent: 'root', component: 'Button', name: `Button ${i}`, with: { Icon: 'Star' } };
  // (only the import's wait shortened, in the code itself: no other timer touched)
  const code = T.pluginCode({ contract: 1, component: 'Bar', props: {}, anatomy, variants: [] }, { variants: { Button: { Button: 'kB' }, Star: { Star: 'kS' } } });
  assert.ok(code.includes('IMPORT_WAIT = 8000;'), 'the import wait is where the test shortens it');
  const r = await runOffline(code.replace('IMPORT_WAIT = 8000;', 'IMPORT_WAIT = 5;'), fake);
  ok(`${N} nested instances swapped to a component whose key Figma never answers ask Figma for it once (its two waits, set and component each), never once per instance`,
    !r.error && asked === 4 && r.missing.some((m) => /Star.*no answer/.test(m)), { asked, r });
}
{ // an icon is imported as a component, once per key: one the library does not have is one row and the drawing is kept;
  // a key that is a set's places none of its variants, said
  const known = { kC: { name: 'Icon container', props: { 'Icon#1:0': { type: 'INSTANCE_SWAP', defaultValue: 'none' } }, variants: { 'Size=24': 'kC24' } },
    kSet: { name: 'Stars', variants: { 'Style=Filled': 'kSetF' } } };
  const fake = fakeFigma({ known });
  const asks = [];
  // (kSet answered with its set, stubbed: the defensive branch that only the library's own file reaches, own() answering a
  // key it holds as a set's; an import by a set's key outside it is not probed here)
  const setOf = fake.figma.importComponentSetByKeyAsync;
  for (const f of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { const was = fake.figma[f]; fake.figma[f] = (k) => { asks.push(`${f === 'importComponentByKeyAsync' ? 'c' : 's'}:${k}`); return k === 'kGone' ? Promise.reject(new Error('not found')) : k === 'kSet' ? setOf(k) : was(k); }; }
  const anatomy = { root: { kind: 'container' } };
  for (const [i, asset] of ['gone', 'gone', 'stars', 'stars'].entries()) anatomy[`i${i}`] = { kind: 'graphic', parent: 'root', name: `Icon ${i}`, asset, width: 24, height: 24 };
  const r = await runOffline(T.pluginCode({ contract: 1, component: 'Bar', props: {}, anatomy, variants: [] }, { iconContainer: 'kC', icons: { gone: 'kGone', stars: 'kSet' } }), fake);
  const rows = (r.missing || []).filter((m) => /gone/.test(m)), placed = Object.values(r.shape || {}).filter((x) => x.props && x.props.Icon);
  // (2026-12-11, no-guess audit row 91: a set's key placed its default variant; which variant is not stated, so none, said)
  ok('an icon the library does not have is one row and the drawing kept; each icon key asked once, as a component; (defensive, stubbed) one answered with a set places no variant of it, said',
    !r.error && rows.length === 1 && asks.filter((a) => a === 'c:kGone').length === 1 && asks.filter((a) => a === 'c:kSet').length === 1 && !asks.some((a) => a === 's:kGone' || a === 's:kSet')
    && !placed.some((x) => x.props.Icon === 'node Style=Filled') && r.missing.includes("icon stars (its key is a set's: which variant is not stated)"), { r, asks });
}
{ // the auto layout version (figma-fact:fixed-size-clamped-to-padding, figma-fact:space-between-lone-child-stored-centred):
  // a frame made here is on the new one, a copy of a library's legacy frame keeps the legacy one, a copy of that copy too,
  // and one taken off auto layout is new once laid out again
  const { figma } = fakeFigma();
  const pad = (f) => { f.layoutMode = 'HORIZONTAL'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.paddingTop = 10; f.paddingRight = 10; f.paddingBottom = 10; f.paddingLeft = 10; f.resize(8, 8); return [f.width, f.height]; };
  const lib = figma.createFrame(); lib.__legacy = true; figma.createFrame().appendChild(lib);
  const lone = (f) => { f.layoutMode = 'HORIZONTAL'; f.primaryAxisAlignItems = 'SPACE_BETWEEN'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(48, 48); const r = figma.createRectangle(); r.resize(32, 32); f.appendChild(r); return r.x; };
  const off = lib.clone(); off.layoutMode = 'NONE';
  ok('the stand-in\'s auto layout version: a made frame is clamped to its padding and starts a lone layer spaced between; a library\'s legacy frame\'s copy (put on the page shown, not beside it), and its copy, are not and centre it; one taken off auto layout is new again',
    pad(figma.createFrame()).join() === '20,20' && pad(lib.clone()).join() === '8,8' && pad(lib.clone().clone()).join() === '8,8' && pad(off).join() === '20,20'
    && lone(figma.createFrame()) === 0 && lone(lib.clone()) === 8 && lib.clone().parent === figma.currentPage);
}
{ // a part the library holds on the legacy auto layout is drawn from a clone of the library's own frame, stripped to a frame
  // made here: the same shape as one made with createFrame but its size, which Figma does not clamp; with no such frame in the
  // file, it is made as any frame, on the new version, and said
  const anatomy = { root: { kind: 'container', layout: { direction: 'column' } }, label: { kind: 'container', parent: 'root', name: 'Skeleton label', layout: { direction: 'row', padding: { top: 15, end: 16, bottom: 15, start: 16 } }, width: 40, height: 8, background: 'Skeleton' } };
  const contract = { contract: 1, component: 'Select', props: {}, anatomy, variants: [] }, vname = T.plan(contract).variants[0].name;
  const fileWith = () => {
    const fake = fakeFigma(), { figma } = fake, comp = figma.createComponent(); comp.name = vname;
    const f = figma.createFrame(); f.__legacy = true; f.name = 'Skeleton label'; f.layoutMode = 'HORIZONTAL'; f.strokes = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }]; f.cornerRadius = 4; f.opacity = 0.5; f.itemSpacing = 78;
    f.setPluginData('theirs', 'x'); f.setSharedPluginData(DATA_NS_T, 'to-figma-record', 'old'); f.appendChild(figma.createRectangle()); comp.appendChild(f);
    return { fake, comp };
  };
  const { fake, comp } = fileWith();
  const seeded = await runOffline(T.pluginCode(contract, { legacy: { [vname]: ['label'] }, legacySeeds: { set: comp.id, seeds: [{ variant: vname, at: [0], names: ['Skeleton label'] }] } }), fake);
  const madeIn = fileWith(), made = await runOffline(T.pluginCode(contract, {}), madeIn.fake);
  // (every property either frame has, read as the drawing left it, the two drawn parts alike but their height)
  const drawn = (f, lib) => f.nodes.find((x) => x.name === 'Skeleton label' && !x.removed && x.parent && x.parent.type === 'COMPONENT' && x.parent !== lib);
  const props = (x) => Object.fromEntries(['fills', 'strokes', 'strokeWeight', 'strokeAlign', 'effects', 'opacity', 'blendMode', 'topLeftRadius', 'cornerSmoothing', 'clipsContent', 'itemSpacing', 'counterAxisSpacing', 'paddingLeft', 'paddingTop', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'strokesIncludedInLayout', 'layoutWrap', 'minWidth', 'visible', 'locked', 'isMask', 'rotation', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'boundVariables', 'layoutGrids', 'width'].map((k) => [k, x[k]]).concat([['data', x.getPluginDataKeys()], ['shared', x.getSharedPluginDataKeys(DATA_NS_T)]]));
  const none = await runOffline(T.pluginCode(contract, { legacy: { [vname]: ['label'] }, legacySeeds: null }), fileWith().fake);
  const at = (r) => Object.entries(r.shape || {}).find(([k]) => k.endsWith('/Skeleton label')) || [null, {}];
  const [, s] = at(seeded), [, m] = at(made), { width: sw, height: sh, ...sRest } = s, { width: mw, height: mh, ...mRest } = m;
  ok('a legacy part drawn from the library\'s frame keeps its stored size below its padding, and nothing of that frame: every other property as a made frame\'s; the blank it was cloned from is gone',
    !seeded.error && sw === 40 && sh === 8 && mh === 30 && JSON.stringify(sRest) === JSON.stringify(mRest) && JSON.stringify(props(drawn(fake, comp))) === JSON.stringify(props(drawn(madeIn.fake, madeIn.comp))) && drawn(fake, comp).height === 8 && !seeded.missing.some((x) => /legacy/.test(x))
    && comp.children.length === 1 && comp.children[0].children.length === 1 && fake.figma.currentPage.children.filter((x) => x.name === 'Frame').length === 0, { seeded, made, a: props(drawn(fake, comp)), b: props(drawn(madeIn.fake, madeIn.comp)) });
  ok('…and with no legacy frame given, it is made as any frame, clamped, and said', !none.error && at(none)[1].height === 30 && none.missing.some((x) => /legacy auto layout frame \(the library's own frames are not in this file\)/.test(x)), none);
}
{ // a component's own frame the library holds on the legacy version: drawn from an instance of the library's component,
  // detached and made a component, every property as a component made here has it but its size
  const contract = { contract: 1, component: 'Divider', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', padding: { top: 10, end: 0, bottom: 10, start: 0 } }, width: 40, height: 8 } }, variants: [] };
  const fileWith = () => { const fake = fakeFigma(), lib = fake.figma.createComponent(); lib.name = ''; lib.layoutMode = 'VERTICAL'; lib.__legacy = true; lib.opacity = 0.5; lib.description = 'Theirs'; lib.fills = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }]; lib.appendChild(fake.figma.createRectangle()); return { fake, lib }; };
  const a = fileWith(), b = fileWith();
  const seeded = await runOffline(T.pluginCode(contract, { legacy: { '': ['root'] }, legacySeeds: { set: a.lib.id, seeds: [{ variant: '', at: [], names: [] }] } }), a.fake);
  const made = await runOffline(T.pluginCode(contract, {}), b.fake);
  const root = (f, lib) => f.nodes.find((x) => x.type === 'COMPONENT' && x !== lib && !x.removed && x.parent && x.name === 'Divider');
  const look = (x) => Object.fromEntries(['fills', 'opacity', 'strokes', 'clipsContent', 'paddingTop', 'itemSpacing', 'layoutMode', 'width'].map((k) => [k, x[k]]));
  ok('a legacy component root drawn from the library\'s component keeps its height below its padding, and nothing else of it; the library\'s component untouched',
    !seeded.error && root(a.fake, a.lib).height === 8 && root(b.fake, b.lib).height === 20 && JSON.stringify(look(root(a.fake, a.lib))) === JSON.stringify(look(root(b.fake, b.lib)))
    && a.lib.children.length === 1 && a.lib.opacity === 0.5 && !seeded.missing.some((x) => /legacy/.test(x)), { seeded, a: root(a.fake, a.lib) && look(root(a.fake, a.lib)), b: look(root(b.fake, b.lib)) });
}
{ // a removed node, and every node it held, takes no change, as Figma's
  const { figma } = fakeFigma();
  const thrown = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
  const f = figma.createFrame(), c = figma.createFrame(); f.appendChild(c); f.remove();
  ok('a removed node and what it held are removed, and refuse a property set or a child',
    c.removed && /was removed/.test(thrown(() => { c.name = 'x'; }) || '') && /was removed/.test(thrown(() => { f.opacity = 0.5; }) || '') && /was removed/.test(thrown(() => c.appendChild(figma.createFrame())) || ''));
}
// (the gate's draw set: a panel, else a project's accepted Figma leg, so a land guards a project's own components)
{
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'draw-set-')), rt = path.join(h, 'round-trip');
  fs.mkdirSync(rt);
  ok('a library with neither a panel nor an accepted Figma leg is not drawn by the gate', readDrawSet(h) === null);
  fs.writeFileSync(path.join(rt, 'accepted.json'), JSON.stringify({ browser: { zeta: 1 }, figma: { beta: 2, alpha: 0 } }));
  ok('a project with no panel is drawn whole: every component its Figma leg accepted, and only that leg\'s', JSON.stringify(readDrawSet(h)) === '["alpha","beta"]');
  fs.writeFileSync(path.join(rt, 'accepted.json'), '{ not json');
  ok('an accepted.json that does not parse is refused, never taken for no set', (() => { try { readDrawSet(h); return false; } catch (e) { return /does not parse/.test(e.message); } })());
  fs.writeFileSync(path.join(rt, 'panel.json'), JSON.stringify({ components: ['gamma'] }));
  ok('a panel, where there is one, is the set', JSON.stringify(readDrawSet(h)) === '["gamma"]');
  fs.rmSync(h, { recursive: true, force: true });
  const shape = (w) => ({ shape: { root: { type: 'COMPONENT_SET', w } }, missing: [] });
  ok('a component the base never drew is drawn first, not a move', Object.keys(compareLibrary({ a: shape(1) }, { a: shape(1), b: shape(2) })).length === 0 && firstDrawn({ a: shape(1) }, { a: shape(1), b: shape(2) }).join() === 'b');
  ok('…but one the base drew and HEAD does not is a move, and one drawn otherwise is too', Object.keys(compareLibrary({ a: shape(1), b: shape(2) }, { a: shape(3) })).sort().join() === 'a,b');
}
{ // an instance holds a clone of its main's layers, as Figma's does; an imported main holds the `layers` a `known` entry lists
  const f = fakeFigma({ known: { 'k-dot': { name: 'Dot', props: { Label: { type: 'TEXT', defaultValue: 'x' } } },
    'k-box': { name: 'Box', layers: [{ type: 'FRAME', name: 'inner', opacity: 0.5, layers: [{ type: 'VECTOR', name: 'glyph' }, { type: 'INSTANCE', name: 'dot', of: 'k-dot' }] }] } } });
  const box = await f.figma.importComponentByKeyAsync('k-box'), one = box.createInstance(), two = box.createInstance();
  const [inner] = one.children;
  ok('an instance of a main with layers holds a clone of them, each with its own properties, and what it holds in turn', one.children.length === 1 && inner.name === 'inner' && inner.opacity === 0.5 && inner.children.map((c) => c.name).join() === 'glyph,dot' && inner.children[1].type === 'INSTANCE' && inner.children[1].mainComponent.name === 'Dot' && inner.children[1].componentProperties.Label.value === 'x');
  inner.opacity = 0.2;
  ok('…a clone, never the main\'s own layer: a change on one instance reaches neither the main nor another instance', box.children[0].opacity === 0.5 && two.children[0].opacity === 0.5 && two.children[0] !== inner && two.children[0].parent === two);
  ok('…and an instance of a main with none holds none', (await f.figma.importComponentByKeyAsync('k-dot')).createInstance().children.length === 0);
  { const dot = f.figma.createComponent(), one = dot.createInstance(), two = dot.createInstance(); two.remove();
    ok('a main lists its instances in the file, one removed no more', (await dot.getInstancesAsync()).length === 1 && (await dot.getInstancesAsync())[0] === one); }
  { const v = f.figma.createComponent(); v.name = 'State=On'; const set = f.figma.combineAsVariants([v], f.figma.currentPage), first = await set.getPublishStatusAsync(); set.__set('__publishStatus', 'CURRENT');
    ok('a set is unpublished unless a test says otherwise, and its variant reads UNPUBLISHED either way', first === 'UNPUBLISHED' && await set.getPublishStatusAsync() === 'CURRENT' && await v.getPublishStatusAsync() === 'UNPUBLISHED');
    set.__set('__publishStatus', new Error('not signed in')); ok('…and an error a test sets is what the call rejects with', await set.getPublishStatusAsync().then(() => false, (e) => e.message === 'not signed in')); }
}
{ // figma-fact:two-properties-can-share-a-name: a second property added under a held name is numbered; one renamed to it keeps both
  const f = fakeFigma(), c = f.figma.createComponent(), names = () => Object.keys(c.componentPropertyDefinitions).map((k) => k.replace(/#.*$/, '')).join();
  const [a, b, d] = [c.addComponentProperty('Icon', 'TEXT', 'x'), c.addComponentProperty('Icon', 'BOOLEAN', true), c.addComponentProperty('Icon', 'TEXT', 'y')];
  ok('a property added under a name the component has is numbered, whatever its type, and no other is lost', names() === 'Icon,Icon2,Icon3' && c.componentPropertyDefinitions[a].defaultValue === 'x' && /^Icon2#/.test(b) && /^Icon3#/.test(d), names());
  const own = [a, b, d].map((k) => c.editComponentProperty(k, { name: 'Icon' }));
  ok('…and two of one name each keep a key of their own, renamed to it or not', new Set(own).size === 3 && own.every((k) => /^Icon#/.test(k)) && Object.keys(c.componentPropertyDefinitions).length === 3, own.join());
}
{ // an imported main clips as the walk recorded it (a layer recorded `clips` only where Figma clips), so an instance of
  // it does too: an icon a placer holds as an instance of another file's component drew clipped where Figma's is not
  const spec = { name: 'Icon', key: 'k-icon', default: { name: 'size=s', type: 'COMPONENT' }, variants: [{ name: 'size=m', delta: { clips: true } }] };
  ok('clipsOf reads each variant\'s clip from the stored spec, default plus its delta', JSON.stringify(clipsOf(spec)) === '{"size=s":false,"size=m":true}');
  const f = fakeFigma({ known: { 'k-icon': { name: 'Icon', variants: { 'size=s': 'k-s', 'size=m': 'k-m' }, clips: clipsOf(spec) }, 'k-lone': { name: 'Lone' } } });
  const set = await f.figma.importComponentSetByKeyAsync('k-icon');
  const [s, m] = set.children;
  ok('an instance of a known main its walk recorded unclipped does not clip, one recorded clipped does', s.createInstance().clipsContent === false && m.createInstance().clipsContent === true);
  ok('…and a main the store records nothing of keeps the stand-in\'s default', (await f.figma.importComponentByKeyAsync('k-lone')).createInstance().clipsContent === true);
  const lone = { name: 'Dot', key: 'k-dot2', default: { name: 'Default', type: 'COMPONENT' }, variants: [] };
  ok('a lone component whose spec records no clip reads unclipped under its own name and its variant\'s', JSON.stringify(clipsOf(lone)) === '{"Default":false,"Dot":false}');
  const g = fakeFigma({ known: { 'k-dot2': { name: 'Dot', clips: clipsOf(lone) } } });
  ok('…and an instance of it does not clip', (await g.figma.importComponentByKeyAsync('k-dot2')).createInstance().clipsContent === false);
  let threw = null; try { clipsOf({ name: 'Bad', default: { name: 'a' }, variants: 7 }); } catch (e) { threw = e.message; }
  ok('a malformed spec throws with its name, never read as recording no clip', /^clipsOf: Bad: /.test(threw || ''));
}
{
  // VariableComposedColor (@figma/plugin-typings 1.142.0): a colour and an opacity, one part at least an alias, each of its part's type
  const { figma } = fakeFigma({ types: { 'k-sea': 'COLOR' } }), V = figma.variables, col = V.createVariableCollection('A'), m = col.defaultModeId, red = { r: 1, g: 0, b: 0 };
  const [ink, half, mix] = [['Ink', 'COLOR'], ['Half', 'FLOAT'], ['Mix', 'COLOR']].map(([k, t]) => V.createVariable(k, col, t)), link = V.createVariableAlias;
  const takes = (x, v = mix) => { try { v.setValueForMode(m, x); return v.valuesByMode[m] === x; } catch (e) { return /Mismatched variable resolved type/.test(e.message) ? false : e.message; } };
  const sea = await V.importVariableByKeyAsync('k-sea');
  ok('a colour variable takes a colour at an opacity where a part is an alias of its type', [{ color: link(ink), opacity: 40 }, { color: red, opacity: link(half) }, { color: link(ink), opacity: link(half) }, { color: link(sea), opacity: 40 }].every((x) => takes(x) === true));
  ok('…and refuses one of two values, of a part of the wrong type, or on a variable of another type', [{ color: red, opacity: 40 }, { color: link(half), opacity: 40 }, { color: red, opacity: link(ink) }, { color: link(ink), opacity: '40' }, { color: 1, opacity: link(half) }].every((x) => takes(x) === false) && takes({ color: link(ink), opacity: 40 }, half) === false);
}
fs.rmSync(root, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
