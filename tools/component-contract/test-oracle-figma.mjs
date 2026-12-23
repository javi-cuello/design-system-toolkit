/* oracle-figma.mjs: Figma's REST JSON mapped to the stored walk's words and to a contract's, every field held, a bound
   value held as bound, a field REST does not say never passing, and the fetch polite, cached and silent about its token. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readElsewhere, UNHEARD, readVariables, track, restUnread, recordedOf, readAt, BOUND, UNNAMED, plainText, partOurs, FIELDS, NOT_CHECKABLE, REASONS, paintsOf, paintOurs, clearVariables, restWalk, restPart, tracksOf, compareSpec, compareContract as judged, compareVariables, propsOfDefs, linksOf, addressParts, client, fetchSets, versionAt, report } from './oracle-figma.mjs';

const require = createRequire(import.meta.url);
const { compact, resolve } = require('../snapshot/spec.cjs');

/* The fixtures below are written by name, with no recorded ids: this gives each layer an id as Figma writes one (inside an
   instance, I<instance>;<layer>) and says which part each is by its name, so the judge pairs by id as it does a stored walk.
   A case about the pairing itself gives its own `layerParts` and is judged as written. */
const camel = (x) => String(x).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toLowerCase());
const propOf = (ids, ref) => ids[ref] ?? ids[String(ref).replace(/#[^#]*$/, '')];
function byName(flat, variant, propIds, { sameVersion = true } = {}) {
  const found = new Map([['root', variant]]), ambiguous = new Map(), taken = new Set([variant]);
  const kids = (n) => (n.children || []).filter((c) => c.visible !== false);
  const depth = (id) => { let d = 0; for (let p = flat[id] && flat[id].parent; p; p = flat[p] && flat[p].parent) d++; return d; };
  const ids = Object.keys(flat).filter((id) => id !== 'root').sort((a, b) => depth(a) - depth(b));
  const baseOf = (id) => { const last = id.slice(id.lastIndexOf('/') + 1); const m = /^(.*)_(\d+)$/.exec(last); return m ? { base: m[1], nth: +m[2] } : { base: last, nth: 1 }; };
  const fits = (part, base, c) => {
    if (part.name) return part.name === c.name;
    if (camel(c.name) === base) return true;
    // (a part a swap property drives is the layer that property drives, whatever the swapped-in component names it)
    const swap = c.componentPropertyReferences && c.componentPropertyReferences.mainComponent;
    if (part.swappedBy && swap && propOf(propIds, swap) === part.swappedBy) return true;
    const ref = c.componentPropertyReferences && c.componentPropertyReferences.visible, pid = ref && propOf(propIds, ref);
    return !!pid && base === pid + camel(c.name).replace(/^./, (x) => x.toUpperCase());
  };
  for (const id of ids) {
    const part = flat[id], parent = found.get(part.parent || 'root');
    if (!parent) continue;
    const { base, nth } = baseOf(id);
    const fit = kids(parent).filter((c) => fits(part, base, c));
    if (!fit.length) continue;
    // the parts of this parent that the same layers would fit
    const siblings = ids.filter((x) => (flat[x].parent || 'root') === (part.parent || 'root') && baseOf(x).base === base && (flat[x].name || null) === (part.name || null));
    // (fewer parts than layers, each numbered within the layers' count: a contract keeps only some of an instance's rows,
    // and a part's number is its place among every layer of that name, hidden ones too, as derive's paths() counts)
    // (a number counts the drawn layers of one exact name, as derive's paths() counts the walk's, which keeps no hidden
    // one; the file read is the version the snapshot read, so no twin is new; a number past the count, or names differing
    // in case, stays ambiguous; so do fewer parts than layers in a main read at another version, sameVersion false)
    const byNumber = new Set(fit.map((x) => x.name)).size === 1 && siblings.every((x) => baseOf(x).nth <= fit.length)
      && (siblings.length === fit.length || (sameVersion && siblings.length < fit.length));
    const c = fit.length === 1 ? fit[0] : byNumber ? fit[nth - 1] : null;
    if (c && !taken.has(c)) { found.set(id, c); taken.add(c); continue; }
    ambiguous.set(id, fit.map((x) => `${x.name} (#${kids(parent).indexOf(x) + 1})`));
  }
  return { found, ambiguous, taken };
}
function compareContract(name, raw, contract, cx, ...rest) {
  if (cx.layerParts) return judged(name, raw, contract, cx, ...rest);
  const doc = structuredClone(raw), tops = doc.type === 'COMPONENT_SET' ? doc.children : [doc], instances = [];
  let n = 0;
  const number = (node, pre) => {
    const ids = new Map([[node.id, null]]);
    for (const c of node.children || []) {
      const was = c.id, own = `n${++n}`; c.id = pre ? `${pre};${own}` : own; ids.set(was, c.id);
      for (const [a, b] of number(c, c.type === 'INSTANCE' ? (pre ? c.id : `I${c.id}`) : pre)) if (b && !ids.has(a)) ids.set(a, b);
      if (c.type === 'INSTANCE') { instances.push(c); for (const o of c.overrides || []) if (o.id === was) o.id = c.id; else if (ids.has(o.id)) o.id = ids.get(o.id); }
    }
    return ids;
  };
  // (and what points at a layer of the same variant points at its new id)
  const follow = (o, ids) => { for (const [k, x] of Object.entries(o || {})) if ((k === 'destinationId' || k === 'sourceNodeId') && ids.get(x)) o[k] = ids.get(x); else if (x && typeof x === 'object') follow(x, ids); };
  for (const v of tops) follow(v, number(v, null));
  const partsIn = (c, roots, props, idIn) => {
    const at = new Map();
    for (const r of roots) for (const [id, l] of byName(c.anatomy, r, propsOfDefs(props(r) || {}, c.props || {})).found) if (id !== 'root' && !at.has(idIn(r, l.id))) at.set(idIn(r, l.id), id);
    for (const id of Object.keys(c.anatomy)) if (![...at.values()].includes(id)) at.set(`gone ${id}`, id);
    return at;
  };
  const inside = (r, id) => { const x = id.slice(r.id.replace(/^I/, '').length + 2); return x.includes(';') ? `I${x}` : x; };
  const layerParts = (c) => (c === contract ? partsIn(c, tops, () => doc.componentPropertyDefinitions, (_, id) => id) : partsIn(c, instances, (r) => r.componentProperties, inside));
  return judged(name, doc, contract, { ...cx, layerParts }, ...rest);
}
const ctx = { styles: { 'S:1': { name: 'Body/md' }, 'S:2': { name: 'Brand/fill' } }, components: { 'C:9': { key: 'k-icon', name: 'Size=16', componentSetId: 'CS:9' }, 'C:8': { key: 'k-swap', name: 'Star' } }, componentSets: { 'CS:9': { key: 'kset-icon', name: 'Icon' }, 'SET:1': { key: 'kset', name: 'Chip', description: 'A chip.' } } };
const T = (x, y) => [[1, 0, x], [0, 1, y]];

/* Every property Figma's REST specification names, from its openapi.yaml (github.com/figma/rest-api-spec): a key right under a `properties:`. */
const REST_WORDS = new URL('./fixtures/oracle-figma/rest-words.json', import.meta.url);
const restWords = (yaml, commit) => {
  const words = new Set(), at = [];
  for (const line of yaml.split('\n')) {
    const [, pad, key] = /^( *)(?:- )?["']?([A-Za-z_$][\w$-]*)["']?:/.exec(line) || []; if (!key) continue;
    while (at.length && at[at.length - 1].indent >= pad.length) at.pop();
    const up = at[at.length - 1];
    if (up && up.key === 'properties' && !(at.length > 1 && at[at.length - 2].key === 'properties')) words.add(key);
    at.push({ indent: pad.length, key });
  }
  return { source: `https://github.com/figma/rest-api-spec/blob/${commit}/openapi/openapi.yaml`, version: (/^ {2}version: *["']?([\w.]+)/m.exec(yaml) || [])[1], words: [...words].sort() };
};
if (process.argv[2] === '--rest-words') { fs.writeFileSync(REST_WORDS, `${JSON.stringify(restWords(fs.readFileSync(process.argv[3], 'utf8'), process.argv[4])).replace('"words":[', '"words":[\n').replace(/\]\}$/, '\n]}')}\n`); process.exit(0); }

/* ---- the mapping, field by field, against values written out by hand */
{
  const white = { r: 1, g: 1, b: 1, a: 1 };
  // covers oracle: fill-solid
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white }]), ['#ffffff']);
  // covers oracle: fill-opacity
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white, opacity: 0.5 }]), ['rgb(255 255 255 / 0.5)'], 'a paint\'s opacity is its colour\'s alpha');
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white, opacity: 0.00001 }]), [], 'a paint at no opacity paints nothing');
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white, opacity: 0.00001 }], true), ['rgb(255 255 255 / 0)'], 'a stroke\'s is kept');
  // covers oracle: fill-visible
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white, visible: false }]), []);
  // covers oracle: var-color
  assert.deepEqual(paintsOf([{ type: 'SOLID', color: white, boundVariables: { color: { id: 'VariableID:1' } } }]), [BOUND], 'a bound paint is bound, its name not checkable');
  // covers oracle: fill-image-fill
  assert.deepEqual(paintsOf([{ type: 'IMAGE', scaleMode: 'FILL' }]), ['IMAGE:FILL']);
  // the five filters no CSS function draws, each held to the stored one by its own number (ImageFilters, @figma/rest-api-spec)
  // covers oracle: image-filters-no-css
  for (const k of ['exposure', 'temperature', 'tint', 'highlights', 'shadows']) {
    const paint = (n) => ({ type: 'IMAGE', scaleMode: 'FILL', filters: { [k]: n } }), at = (n) => paintsOf([paint(n)]);
    assert.deepEqual([at(0.25), at(0)], [paintOurs([paint(0.25)]), ['IMAGE:FILL']], k); assert.notDeepEqual(at(0.25), paintOurs([paint(-0.25)]), k); }
  // covers oracle: fill-image-crop
  assert.deepEqual(paintsOf([{ type: 'IMAGE', scaleMode: 'STRETCH' }]), ['IMAGE:CROP']);
  const g = paintsOf([{ type: 'GRADIENT_LINEAR', gradientHandlePositions: [{ x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 0 }], gradientStops: [{ position: 0, color: white }, { position: 1, color: { r: 0, g: 0, b: 0, a: 1 } }] }])[0];
  // covers oracle: fill-linear
  assert.equal(g.angle, 180, 'top to bottom is 180°, as CSS says it');
  // covers oracle: gradient-stops
  assert.deepEqual(g.stops.map((s) => s.color), ['#ffffff', '#000000']);
  // a hair short of upright rounds to 0°, never 360°; a contract an older snapshot wrote at 360 reads as 0
  // a paint bound to a variable the stored tokens hold clear in every mode paints nothing, though REST's cached colour
  // for it is opaque (a library's Transparent: REST white at 1, the walk none); the id named through a paint style the node
  // draws, and a variable another style names, opaque in one mode, aliased, or named two ways, still drawn
  { const tokens = { collections: {
      Theme: { modes: ['Light', 'Dark'], values: { Light: { Transparent: 'rgb(255 255 255 / 0)', Half: 'rgb(255 255 255 / 0)', Via: 'rgb(0 0 0 / 0)', Solid: '#ffffff' }, Dark: { Transparent: 'rgb(0 0 0 / 0)', Half: '#000000', Via: 'rgb(0 0 0 / 0)', Solid: '#000000' } }, alias: { Light: { Via: 'Transparent' }, Dark: {} } } },
      paintStyles: [{ name: 'Clear', paints: [{ type: 'SOLID', color: 'Transparent' }] }, { name: 'Half', paints: [{ type: 'SOLID', color: 'Half' }] }, { name: 'Via', paints: [{ type: 'SOLID', color: 'Via' }] }, { name: 'Solid', paints: [{ type: 'SOLID', color: 'Solid' }] }, { name: 'Twice', paints: [{ type: 'SOLID', color: 'Solid' }] }] };
    const b = (id, opacity = 1) => ({ type: 'SOLID', color: white, opacity, boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } });
    const doc = { id: '0', type: 'COMPONENT_SET', children: [
      { id: '1', type: 'FRAME', fills: [b('V:clear', 0.00001)], styles: { fill: 'S:clear' } },
      { id: '2', type: 'FRAME', fills: [b('V:half')], styles: { fills: 'S:half' } },
      { id: '3', type: 'FRAME', fills: [b('V:via')], styles: { fill: 'S:via' } },
      { id: '4', type: 'FRAME', fills: [b('V:twice')], styles: { fill: 'S:twice' } },
      { id: '5', type: 'FRAME', strokes: [b('V:twice')], styles: { stroke: 'S:clear' } }] };
    const styles = { 'S:clear': { name: 'Clear' }, 'S:half': { name: 'Half' }, 'S:via': { name: 'Via' }, 'S:twice': { name: 'Twice' } };
    const ids = clearVariables(tokens, [{ document: doc, styles }]);
    assert.deepEqual([...ids], ['V:clear'], 'clear in every mode, no alias, one name');
    assert.deepEqual(paintsOf([b('V:clear')], false, ids), [], 'bound clear: none, whatever REST cached');
    assert.deepEqual(paintsOf([b('V:clear')], true, ids), [BOUND], "a stroke's or a style's is kept");
    assert.deepEqual(paintsOf([b('V:half')], false, ids), [BOUND], 'another variable: still bound');
    assert.deepEqual(paintsOf([b('V:clear')]), [BOUND], 'no tokens: as before');
    assert.equal(restPart({ id: 'r', name: 'R', type: 'FRAME', size: { x: 1, y: 1 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [b('V:clear')] }, null, { styles: {}, components: {}, componentSets: {}, clearIds: ids }, {}).background, undefined, 'the contract side: no background');
    assert.equal(restWalk({ id: 'r', name: 'R', type: 'FRAME', size: { x: 1, y: 1 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [b('V:clear')] }, { styles: {}, components: {}, componentSets: {}, clearIds: ids }).fills, undefined, 'the spec side: no fills'); }
  const up = paintsOf([{ type: 'GRADIENT_LINEAR', gradientHandlePositions: [{ x: 0.5, y: 1 }, { x: 0.497, y: 0 }, { x: 0, y: 0 }], gradientStops: [] }])[0];
  assert.equal(up.angle, 0);
  assert.equal(paintOurs({ type: 'GRADIENT_LINEAR', angle: 360, stops: [] }).angle, 0);
  assert.equal(paintOurs({ type: 'GRADIENT_LINEAR', angle: -90, stops: [] }).angle, 270);
  // a part is the layer the walk recorded it at, by id, whatever either is named: a swapped-in icon's name, and a layer
  // renamed inside an instance
  { const flat = { root: {}, icon: { kind: 'instance', parent: 'root', component: 'Add', swappedBy: 'swapIcon' } };
    const v = { id: '1:1', name: 'V', children: [{ id: '1:2', name: 'Close', type: 'INSTANCE' }] };
    // covers oracle: instance-swap
    assert.equal(addressParts(flat, v, new Map([['1:1', 'root'], ['1:2', 'icon']])).found.get('icon'), v.children[0]);
    const none = addressParts(flat, { ...v, children: [{ ...v.children[0], name: 'Icon' }] }, new Map([['1:1', 'root']]));
    assert.ok(!none.found.has('icon') && none.unrecorded.has('icon'), 'no id recorded: not paired by its name');
    const inst = { id: 'I5:1;5:2', name: 'I', children: [{ id: 'I5:1;5:2;1:3', name: 'Icon', children: [{ id: 'I5:1;5:2;1:2', name: 'Renamed' }] }] };
    assert.equal(addressParts(flat, inst, new Map([['1:2', 'icon']]), { inst: true }).found.get('icon'), inst.children[0].children[0], "inside an instance: the component's own layer id");
    const twice = addressParts(flat, { ...v, children: [v.children[0], { id: '1:4', name: 'Icon' }] }, new Map([['1:2', 'icon'], ['1:4', 'icon']]));
    assert.ok(twice.ambiguous.has('icon') && !twice.found.has('icon'), 'two drawn layers of one part: ambiguous, never the first'); }
  // two layers whose names are each other's parts': judged by their ids, no width differs; with no id recorded nothing is
  // compared and the count says so
  { const box = (id, name, w, x, kids) => ({ id, name, type: kids ? 'FRAME' : 'RECTANGLE', size: { x: w, y: 10 }, relativeTransform: T(x, 0), constraints: { horizontal: 'LEFT', vertical: 'TOP' }, ...(kids && { children: kids }) });
    const node = { ...box('1:1', 'Host', 100, 0, [box('1:2', 'Second', 20, 0), box('1:3', 'First', 30, 40)]), type: 'COMPONENT' };
    const c = { props: {}, anatomy: { root: { kind: 'container', width: 100, height: 10 }, first: { kind: 'graphic', parent: 'root', width: 20, height: 10 }, second: { kind: 'graphic', parent: 'root', width: 30, height: 10 } }, variants: [] };
    const run = (m) => judged('x', node, c, { styles: {}, components: {}, componentSets: {}, layerParts: () => m });
    assert.deepEqual(run(new Map([['1:1', 'root'], ['1:2', 'first'], ['1:3', 'second']])).rows.filter((x) => x.kind === 'contract:width'), []);
    const none = run(new Map());
    assert.deepEqual(none.rows.filter((x) => /first|second/i.test(x.path)), []);
    assert.equal(Object.entries(none.skipped).filter(([k]) => /by id alone/.test(k)).reduce((m, [, x]) => m + x, 0), 4, 'two parts and two layers, each counted'); }
  // an imported main's layers carry this file's ids and its instances' the library's: each is paired by its place among
  // all the main's layers, hidden ones counted, in the main the instance names by id, whatever it is named
  // (figma-fact:remote-main-ids-differ, no-nested-position-override); another copy of that main, or a swapped nested one, is not
  { const T1 = [[1, 0, 0], [0, 1, 0]], box = (id, name, w, more = {}) => ({ id, name, type: 'RECTANGLE', size: { x: w, y: 10 }, relativeTransform: T1, ...more });
    const node = { id: '1:1', name: 'Host', type: 'COMPONENT', size: { x: 100, y: 10 }, relativeTransform: T1, children: [box('1:2', 'Mark', 50, { type: 'INSTANCE', componentId: '7:1', componentProperties: {}, overrides: [{ id: 'I1:2;900:3', overriddenFields: ['opacity'] }], children: [
      box('I1:2;900:1', 'Gone', 5, { visible: false }), box('I1:2;900:2', 'Second', 20), box('I1:2;900:3', 'First', 31),
      box('I1:2;900:4', 'Dot', 8, { type: 'INSTANCE', componentId: '8:1', componentProperties: {}, children: [box('I1:2;900:4;950:1', 'Ink', 4)] })] })] };
    const c = { props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Mark', key: 'km' } }, variants: [] };
    const main = { component: 'Mark', figma: { key: 'km', name: 'Mark' }, props: {}, anatomy: { root: { kind: 'container' }, first: { kind: 'graphic', parent: 'root', width: 20, height: 10 }, second: { kind: 'graphic', parent: 'root', width: 30, height: 10 } }, variants: [] };
    const tree = (id, dot = '8:1') => ({ id, name: 'Mark', type: 'COMPONENT', children: [{ id: '7:3', name: 'First', type: 'RECTANGLE', index: 1 }, { id: '7:4', name: 'Second', type: 'RECTANGLE', index: 2 }, { id: '7:5', name: 'Dot', type: 'INSTANCE', instanceOfId: dot, index: 3, children: [{ id: 'I7:5;950:1', name: 'Ink', type: 'RECTANGLE' }] }] });
    const parts = new Map([['7:1', 'root'], ['7:3', 'first'], ['7:4', 'second']]);
    const run = (t) => judged('x', node, c, { styles: {}, components: { '7:1': { key: 'km', name: 'Mark', remote: true }, '8:1': { key: 'kd', name: 'Dot', remote: true } }, componentSets: {}, mains: (k) => (k === 'km' ? main : null), layerParts: (x) => (x === c ? new Map([['1:1', 'root'], ['1:2', 'mark']]) : parts), layerTrees: () => [t] });
    const widths = (r) => r.rows.filter((x) => x.kind === 'contract:width' && /first/i.test(x.path)).map((x) => [x.path, x.figma, x.ours]);
    assert.deepEqual(widths(run(tree('7:1'))), [['Mark > First', 31, 30]], 'the third layer is the part recorded third, its hidden sibling counted');
    assert.deepEqual(widths(run(tree('7:9'))), [], 'another copy of the main: which layer is which is not said');
    const flat = { root: {}, first: { parent: 'root' }, ink: { parent: 'root' } }, inkIs = new Map([['7:3', 'first'], ['I7:5;950:1', 'ink']]), mark = node.children[0];
    assert.equal(addressParts(flat, mark, inkIs, { inst: true, trees: [tree('7:1')] }).found.get('ink').id, 'I1:2;900:4;950:1');
    assert.ok(!addressParts(flat, mark, inkIs, { inst: true, trees: [tree('7:1', '8:2')] }).found.has('ink'), 'a nested instance swapped: its layers are not the main\'s'); }
  // a nested instance swapped for another component: its layers are that one's, named by its own ids, and take the main's
  // overrides by name (figma-fact:swap-names-new-mains-layers), so one no part of the main's there is named as is judged
  // by its own component alone; one of that name stays not said. A slot's own content likewise
  { const T1 = [[1, 0, 0], [0, 1, 0]], box = (id, name, w, more = {}) => ({ id, name, type: 'RECTANGLE', size: { x: w, y: 10 }, relativeTransform: T1, ...more });
    const inst = (id, name, componentId, children) => box(id, name, 50, { type: 'INSTANCE', componentId, componentProperties: {}, overrides: [{ id: 'I1:2;7:5;9:2', overriddenFields: ['opacity'] }], children });
    const run = (into, holds) => judged('x', { id: '1:1', name: 'Host', type: 'COMPONENT', size: { x: 100, y: 10 }, relativeTransform: T1, children: [inst('1:2', 'Mark', '7:1', [into])] },
      { props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Mark', key: 'km' } }, variants: [] },
      { styles: {}, components: { '7:1': { key: 'km', name: 'Mark' }, '8:1': { key: 'kd', name: 'Dot' }, '9:1': { key: 'ks', name: 'Star' } }, componentSets: {}, mains: (k) => main[k] || null, layerParts: (c) => (c === main.km ? new Map([['7:1', 'root'], ['7:5', 'dot'], ['I7:5;8:2', 'dot/ink']]) : c === main.ks ? new Map([['9:1', 'root'], ['9:2', 'face']]) : new Map([['1:1', 'root'], ['1:2', 'mark']])) }, holds);
    const main = { km: { component: 'Mark', figma: { key: 'km', name: 'Mark' }, props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', key: 'kd' }, 'dot/ink': { kind: 'graphic', parent: 'dot', width: 6 } }, variants: [] },
      ks: { component: 'Star', figma: { key: 'ks', name: 'Star' }, props: {}, anatomy: { root: { kind: 'container' }, face: { kind: 'graphic', parent: 'root', width: 30, height: 10 } }, variants: [] } };
    const face = (name) => { const r = run(inst('I1:2;7:5', 'Dot', '9:1', [box('I1:2;7:5;9:2', name, 31)])); return r.rows.filter((x) => x.kind === 'contract:width' && x.figma === 31).map((x) => x.ours); };
    assert.deepEqual(face('Face'), [30], 'a swapped-in component\'s layer is its own component\'s to say');
    assert.deepEqual(face('Ink'), [], 'one of the name of a part the main overrides there may carry it: not said'); }
  // a text's weight is its face's name, as the contract says it: Lucida Grande's Regular is 400 though its file says 500
  { // 2026-12-12 (S2 F46): a list-spaced text's list type read off REST's lineTypes as the walk records it (0.138.0)
    const t = (lineTypes, listSpacing = 8) => restWalk({ id: 't', name: 'T', type: 'TEXT', size: { x: 10, y: 10 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], characters: 'A', style: { fontSize: 14, listSpacing }, ...(lineTypes && { lineTypes }) }, { styles: {}, components: {}, componentSets: {} }, 1, null, 0).listType;
    assert.ok(t(['NONE']) === 'NONE' && t(['NONE', 'ORDERED']) === 'MIXED' && t(null) === undefined && t(['NONE'], 0) === undefined, 'a list-spaced text\'s list type off lineTypes, MIXED where lines differ, none where REST gives none or no spacing'); }
  { const tx = (fontStyle) => restPart({ id: 't', name: 'T', type: 'TEXT', size: { x: 10, y: 10 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], characters: 'A', style: { fontFamily: 'Lucida Grande', fontStyle, fontWeight: 500, fontSize: 14, lineHeightPx: 18, lineHeightUnit: 'PIXELS' } }, null, { styles: {}, components: {}, componentSets: {} }, {}).typography.weight;
    // covers oracle: font-weight
    assert.equal(tx('Regular'), 400); assert.equal(tx('Bold'), 700); assert.equal(tx(undefined), 500); }
}
{
  const frame = { id: '1', name: 'Box', type: 'FRAME', size: { x: 100, y: 40 }, relativeTransform: T(4, 6), layoutMode: 'HORIZONTAL', paddingTop: 1, paddingRight: 2, paddingBottom: 3, paddingLeft: 4, itemSpacing: 8, primaryAxisAlignItems: 'SPACE_BETWEEN', counterAxisAlignItems: 'CENTER', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG', cornerRadius: 6, opacity: 0.5, clipsContent: true,
    boundVariables: { itemSpacing: { id: 'v' }, paddingLeft: { id: 'v' } }, strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], individualStrokeWeights: { top: 0, right: 0, bottom: 1, left: 0 }, strokeAlign: 'OUTSIDE', styles: { fill: 'S:2' }, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }] };
  const parent = { type: 'FRAME', size: { x: 200, y: 50 }, absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 50 } };
  const w = restWalk(frame, ctx, 1, parent, 2);
  // covers oracle: position-xy children-order
  assert.deepEqual([w.x, w.y, w.w, w.h, w.index], [4, 6, 100, 40, 2], 'place from the matrix, size from size, index among all siblings');
  // covers oracle: padding
  assert.deepEqual(w.pad, [1, 2, 3, 4], 'padding top, right, bottom, left');
  // covers oracle: item-spacing-auto cross-align
  assert.equal(w.align, 'SPACE_BETWEEN/CENTER');
  // covers oracle: size-fixed size-hug
  assert.equal(w.sizing, 'FIXED/HUG');
  // covers oracle: var-float
  assert.deepEqual(w.bindings, { pad: [null, null, null, BOUND], gap: BOUND });
  // covers oracle: stroke-per-side
  assert.deepEqual(w.strokeSides, [0, 0, 1, 0]);
  // covers oracle: fill-style
  assert.equal(w.fillStyle, 'Brand/fill');
  assert.equal(w.constraints, undefined, 'a layer auto layout places has no constraints said');
  const e = restPart(frame, parent, ctx, {});
  // covers oracle: layout-direction padding item-spacing-auto cross-align var-float
  assert.deepEqual(e.layout, { direction: 'row', gap: BOUND, align: 'space-between', crossAlign: 'center', padding: { top: 1, end: 2, bottom: 3, start: BOUND } });
  // covers oracle: size-fixed size-hug
  assert.deepEqual([e.width, e.height], [100, 'hug']);
  // covers oracle: stroke-outside stroke-per-side stroke-solid
  assert.deepEqual(e.border, { color: '#000000', width: [0, 0, 1, 0], align: 'outside' });
  // covers oracle: radius-uniform
  assert.deepEqual(e.radius, [6, 6, 6, 6]);
  // covers oracle: clips-content
  assert.equal(e.overflow, 'hidden');
  // covers oracle: position-xy
  assert.deepEqual(e.absolute, { x: 4, y: 6, end: 96, bottom: 4 }, 'a layer in a frame with no auto layout is placed');
  // a horizontal mirror is a flip, never a turn of 180
  const m = restWalk({ ...frame, relativeTransform: [[-1, 0, 104], [0, 1, 6]] }, ctx, 1, parent, 0);
  // covers oracle: flip
  assert.equal(m.flip, 'x'); assert.equal(m.rotation, undefined);
  const q = restWalk({ ...frame, relativeTransform: [[0, 1, 0], [-1, 0, 100]], absoluteBoundingBox: { x: 0, y: 0, width: 40, height: 100 } }, ctx, 1, parent, 0);
  // covers oracle: rotation
  assert.equal(q.rotation, 90); assert.deepEqual(q.visual, { x: 0, y: 0, w: 40, h: 100 });
  // a placed layer's constraints in the walk's words
  const placed = restWalk({ ...frame, layoutPositioning: 'ABSOLUTE', constraints: { horizontal: 'LEFT_RIGHT', vertical: 'BOTTOM' } }, ctx, 1, { ...parent, layoutMode: 'VERTICAL' }, 0);
  // covers oracle: constraint-stretch constraint-max absolute-in-auto-layout
  assert.equal(placed.constraints, 'STRETCH/MAX'); assert.equal(placed.absolute, true);
  // a boolean variable showing the layer per mode (snapshot 0.95.0, bindings.visible; contract visible): held bound on both sides
  const shown = { ...frame, boundVariables: { visible: { id: 'vb' } } };
  // covers oracle: var-boolean
  assert.deepEqual(restWalk(shown, ctx, 1, parent, 0).bindings, { visible: BOUND }, 'the walk side: a visibility binding is bound');
  assert.equal(restPart(shown, parent, ctx, {}).visible, BOUND, 'the contract side: visible is bound');
  // effects all hidden: no effect from walk 0.99.1 on (or no walk stamped), the word for an earlier walk's store; one shown, the word
  const fx = (visible) => ({ ...frame, effects: [{ type: 'DROP_SHADOW', visible, radius: 2, offset: { x: 0, y: 1 }, color: { r: 0, g: 0, b: 0, a: 0.2 } }] });
  assert.equal(restWalk(fx(false), ctx, 1, parent, 0).effect, undefined, 'all hidden, no walk stamped: no effect');
  assert.equal(restWalk(fx(false), { ...ctx, walk: '0.99.1' }, 1, parent, 0).effect, undefined, 'all hidden, walk 0.99.1: no effect');
  assert.equal(restWalk(fx(false), { ...ctx, walk: '0.99.0' }, 1, parent, 0).effect, 'literal', 'all hidden, walk 0.99.0: the word, as it stored it');
  assert.equal(restWalk(fx(true), { ...ctx, walk: '0.99.1' }, 1, parent, 0).effect, 'literal', 'one shown: the word');
  // a stroke's join, which REST leaves out at MITER: held from walk 0.144.0 on, which began recording it; never of an earlier one
  const joined = { ...frame, strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], strokeWeight: 2, strokeAlign: 'CENTER', strokeJoin: 'ROUND' };
  assert.equal(restWalk(joined, { ...ctx, walk: '0.144.0' }, 1, parent, 0).strokeJoin, 'ROUND', 'walk 0.144.0: the join is held');
  assert.equal(restWalk(joined, { ...ctx, walk: '0.143.0' }, 1, parent, 0).strokeJoin, undefined, 'walk 0.143.0: it recorded none, so none is held against it');
  assert.equal(restPart(joined, parent, { ...ctx, walk: '0.144.0' }, {}).border.join, 'round', 'the contract side too');
  assert.ok(!('join' in restPart(joined, parent, { ...ctx, walk: '0.143.0' }, {}).border), 'and not of a contract derived from an earlier walk');
  const ring = { ...frame, effects: [{ type: 'DROP_SHADOW', visible: true, radius: 0, spread: 0, offset: { x: 0, y: 0 }, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { spread: { type: 'VARIABLE_ALIAS', id: 'v' } } }] };
  // covers oracle: bound-effect shadow-spread
  assert.deepEqual(restWalk(ring, ctx, 1, parent, 0).effects, ['DROP_SHADOW:spread'], 'a bound spread a colour re-bind stored as 0 is a spread, as the walk tags it');
  assert.equal(partOurs({ kind: 'container', visible: 'Show/Badge' }).visible, BOUND, 'the contract\'s variable name reads as bound');
  assert.ok(!('filled' in partOurs({ kind: 'slot', filled: true })), 'a slot\'s filled mark is derive\'s bookkeeping, no field Figma holds');
  assert.equal(restPart(frame, parent, ctx, {}).visible, undefined, 'none bound, none said');
}
{
  const text = { name: 'Label', type: 'TEXT', size: { x: 30, y: 20 }, relativeTransform: T(0, 0), characters: 'Hi', styles: { text: 'S:1' }, style: { fontFamily: 'Inter', fontStyle: 'Medium', fontWeight: 500, fontSize: 14, textAlignHorizontal: 'CENTER', textAlignVertical: 'TOP', textAutoResize: 'WIDTH_AND_HEIGHT', letterSpacing: 0.28, lineHeightUnit: 'FONT_SIZE_%', lineHeightPx: 21, textCase: 'UPPER' }, componentPropertyReferences: { characters: 'Label text#1:2' }, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }] };
  const w = restWalk(text, ctx, 1, { type: 'FRAME', layoutMode: 'HORIZONTAL' }, 0);
  // covers oracle: text-style
  assert.equal(w.textStyle, 'Body/md'); assert.equal(w.fontSize, undefined, 'a styled text\'s size is its style\'s');
  // covers oracle: line-height-px letter-spacing-px case-upper
  assert.equal(w.lineHeight, 21, 'a line height in px'); assert.equal(w.letterSpacing, 0.28); assert.equal(w.textCase, 'UPPER');
  assert.equal(w.textAlignVertical, undefined, 'top is the default, left out as the walk leaves it');
  const e = restPart(text, null, ctx, { 'Label text': 'labelText' });
  // covers oracle: text-prop
  assert.equal(e.content, '{labelText}', 'a text its property drives says the property');
  // covers oracle: text-fill align-left-center-right text-autoresize-width-height
  assert.equal(e.color, '#000000'); assert.equal(e.textAlign, 'center'); assert.equal(e.autoResize, 'width_and_height');
  const lit = restPart({ ...text, styles: {} }, null, ctx, {});
  // covers oracle: font-size font-family font-weight line-height-px
  assert.deepEqual(lit.typography, { size: 14, lineHeight: 21, weight: 500, italic: false, family: 'Inter' }, 'a literal text by its values, the weight Figma\'s number');
}
{
  const inst = { name: 'Icon', type: 'INSTANCE', size: { x: 16, y: 16 }, relativeTransform: T(0, 0), componentId: 'C:9', componentProperties: { 'Glyph#3:4': { type: 'INSTANCE_SWAP', value: 'C:8' }, Size: { type: 'VARIANT', value: '16' } }, componentPropertyReferences: { mainComponent: 'Icon swap#5:6' }, overrides: [{ id: 'x', overriddenFields: ['inheritFillStyleId', 'fills', 'preserveRatio'] }], children: [] };
  const w = restWalk(inst, ctx, 1, null, 0);
  // covers oracle: nested-instance
  assert.equal(w.instanceOf, 'Icon / Size=16'); assert.equal(w.instanceOfKey, 'kset-icon', 'a variant\'s key is its set\'s');
  // covers oracle: instance-swap variant
  assert.deepEqual(w.props, { Glyph: 'Star', Size: '16' }, 'a swap by its component\'s name');
  // covers oracle: instance-overrides
  assert.deepEqual(w.overrides, ['fillStyleId,fills,constrainProportions'], 'REST\'s override names in the plugin API\'s');
  const e = restPart(inst, null, ctx, { 'Icon swap': 'iconSwap' });
  // covers oracle: instance-swap
  assert.deepEqual([e.kind, e.component, e.key, e.swappedBy], ['instance', 'Icon', 'kset-icon', 'iconSwap']);
}

/* ---- where REST and the plugin API word the same fact differently (each met on a real library) */
{
  // a group's child: REST places it in the group, the plugin API in the frame holding the group
  const group = { name: 'G', type: 'GROUP', size: { x: 10, y: 10 }, relativeTransform: T(3, 4), children: [{ name: 'V', type: 'VECTOR', size: { x: 2, y: 2 }, relativeTransform: T(1, 1) }] };
  const w = restWalk({ name: 'F', type: 'FRAME', size: { x: 20, y: 20 }, relativeTransform: T(0, 0), children: [group] }, ctx);
  // covers oracle: group
  assert.deepEqual([w.children[0].children[0].x, w.children[0].children[0].y], [4, 5]);
  // a prototype link overridden: REST's transition fields, the plugin API's reactions
  const inst = { name: 'I', type: 'INSTANCE', componentId: 'C:9', size: { x: 1, y: 1 }, relativeTransform: T(0, 0), overrides: [{ id: 'a', overriddenFields: ['transitionNodeID', 'transitionDuration', 'width'] }], children: [] };
  // covers oracle: instance-overrides
  assert.deepEqual(restWalk(inst, ctx).overrides, ['reactions,width']);
  // 0.101.0: a layer hidden, renamed or re-propped inside an instance opens it, as the walk reads it; the instance's own
  // such fields do not; a walk before 0.101.0 opened neither
  { const kid = { id: 'I:9;1', name: 'K', type: 'FRAME', size: { x: 1, y: 1 }, relativeTransform: T(0, 0) };
    const host = (ovs) => ({ id: 'I:9', name: 'H', type: 'INSTANCE', componentId: 'C:9', size: { x: 1, y: 1 }, relativeTransform: T(0, 0), overrides: ovs, children: [kid] });
    const inner = restWalk(host([{ id: 'I:9;1', overriddenFields: ['visible'] }]), ctx);
    // covers oracle: instance-overrides
    assert.ok(Array.isArray(inner.children) && inner.children.length === 1, 'an inner visibility override opens the instance');
    assert.ok(!('children' in restWalk(host([{ id: 'I:9', overriddenFields: ['componentProperties', 'visible'] }]), ctx)), 'its own props and visibility do not');
    assert.ok(!('children' in restWalk(host([{ id: 'I:9;1', overriddenFields: ['visible'] }]), { ...ctx, walk: '0.100.5' })), 'a walk before 0.101.0 opened neither');
    // 0.108.0: a plugin's data opens nothing, on the instance or inside it, and is not among what it records
    assert.ok(!('children' in restWalk(host([{ id: 'I:9', overriddenFields: ['name', 'pluginData'] }, { id: 'I:9;1', overriddenFields: ['pluginData'] }]), ctx)), 'a plugin\'s data opens nothing');
    assert.deepEqual(restWalk(host([{ id: 'I:9;1', overriddenFields: ['pluginData', 'fills'] }]), ctx).overrides, ['fills'], 'and is left out of the overrides beside one that opens it');
    assert.ok(Array.isArray(restWalk(host([{ id: 'I:9;1', overriddenFields: ['pluginData'] }]), { ...ctx, walk: '0.107.1' }).children), 'a walk before 0.108.0 opened on it'); }
  // a swap to a component the response does not name is held by neither side
  const unnamed = restWalk({ ...inst, componentProperties: { 'Icon#1:1': { type: 'INSTANCE_SWAP', value: '99:99' } } }, ctx);
  assert.equal(unnamed.props.Icon, UNNAMED);
  // a quarter-turned layer's sizing words are on its parent's axes: said on its own where the contract draws it turned
  // in a wrapper (to-code turnedParts), else in Figma's order, its own size beside them, as derive says it
  const ln = { name: 'L', type: 'LINE', size: { x: 0, y: 20 }, relativeTransform: [[0, 1, 0], [-1, 0, 20]], layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FIXED' };
  const line = restPart(ln, { type: 'FRAME', layoutMode: 'HORIZONTAL' }, ctx, {}, undefined, { turned: true });
  assert.deepEqual([line.width, line.height], [0, 'fill']);
  const inPlace = restPart(ln, { type: 'FRAME', layoutMode: 'HORIZONTAL' }, ctx, {});
  // covers oracle: size-fill-main
  assert.deepEqual([inPlace.width, inPlace.height], ['fill', 20]);
  // a description: REST plain, the walk markdown
  // covers oracle: description
  assert.equal(plainText('**Size**\nChoose one. [Guide](https://x)'), plainText('SizeChoose one. Guide'));
  assert.equal(plainText('Intro\n\n- Focus on it'), plainText('Intro\n\n\nFocus on it'), 'a list marker is markdown');
  // a bound size is size.x and size.y in REST
  // covers oracle: var-float
  assert.deepEqual(restWalk({ name: 'S', type: 'FRAME', size: { x: 14, y: 14 }, relativeTransform: T(0, 0), boundVariables: { size: { x: { id: 'v' }, y: { id: 'v' } }, rectangleCornerRadii: { RECTANGLE_TOP_LEFT_CORNER_RADIUS: { id: 'v' } } } }, ctx).bindings, { radius: [BOUND, null, null, null], w: BOUND, h: BOUND });
  // a part inside a group is placed in the group's own box, as the contract places it; one inside a boolean, in the frame holding it
  const frame = { type: 'FRAME', size: { x: 50, y: 50 }, absoluteBoundingBox: { x: 0, y: 0, width: 50, height: 50 } };
  const grp = { type: 'GROUP', size: { x: 20, y: 20 }, absoluteBoundingBox: { x: 10, y: 10, width: 20, height: 20 } };
  const inside = (type) => restPart({ name: 'V', type: 'VECTOR', size: { x: 4, y: 4 }, relativeTransform: T(2, 2) }, { ...grp, type }, ctx, {}, frame).absolute;
  assert.deepEqual([inside('GROUP'), inside('BOOLEAN_OPERATION').x], [{ x: 2, y: 2, end: 14, bottom: 14 }, 12]);
  // a border's per-side widths said as `sides`
  // covers oracle: stroke-per-side
  assert.deepEqual(partOurs({ kind: 'container', border: { color: '#000000', sides: { top: 0, end: 0, bottom: 1, start: 0 } } }).border.width, [0, 0, 1, 0]);
}

/* ---- the table: every field the mapping writes is a row of FIELDS; nothing not checkable is also compared */
{
  const said = FIELDS.map((f) => `${f.spec || ''}, ${f.contract || ''}`).join(', ');
  const words = new Set(said.split(/[^A-Za-z.]+/).filter(Boolean));
  const walkKeys = ['name', 'type', 'w', 'h', 'x', 'y', 'index', 'visual', 'layout', 'pad', 'gap', 'wrap', 'crossGap', 'firstOnTop', 'align', 'sizing', 'absolute', 'constraints', 'minWidth', 'radius', 'smoothing', 'mask', 'opacity', 'bindings', 'modes', 'clips', 'blendMode', 'dashed', 'strokeCap', 'strokeJoin', 'arc', 'flip', 'rotation', 'fills', 'fillStyle', 'strokes', 'strokeSides', 'strokeAlign', 'strokesInLayout', 'effect', 'effects', 'text', 'textStyle', 'fontSize', 'textAlign', 'textAutoResize', 'truncate', 'maxLines', 'textCase', 'textDecoration', 'textAlignVertical', 'letterSpacing', 'lineHeight', 'instanceOf', 'instanceOfKey', 'props', 'overrides'];
  for (const k of walkKeys.filter((x) => x !== 'name')) assert.ok(words.has(k), `FIELDS lists the walk's ${k}`);
  for (const k of ['kind', 'width', 'height', 'background', 'color', 'border', 'radius', 'overflow', 'position', 'content', 'typography', 'autoResize', 'verticalAlign', 'component', 'key', 'with', 'swappedBy', 'shadow', 'blend', 'visible']) assert.ok(words.has(k) || said.includes(k), `FIELDS lists the contract's ${k}`);
  const nc = NOT_CHECKABLE.map((x) => x.field).join(' ');
  for (const k of ['variable names', 'paths', 'of a note', 'reaction points at', 'flipped-boolean', 'modes']) assert.ok(nc.includes(k), `${k} is listed as not checkable`);
  assert.ok(NOT_CHECKABLE.every((x) => x.why && REASONS.includes(x.reason)), 'each says why, for a reason from the closed list');
  assert.ok(FIELDS.every((f) => ['value', 'bound', 'where-stated'].includes(f.how) && f.rest), 'each field says where REST has it and how it is held');
}

/* ---- a set: the stored spec and the contract held to it, and each difference caught */
const variant = (name, x, size, label) => ({ id: name, name, type: 'COMPONENT', size: { x: size, y: 32 }, relativeTransform: T(x, 0), layoutMode: 'HORIZONTAL', paddingLeft: 8, paddingRight: 8, itemSpacing: 4, counterAxisAlignItems: 'CENTER', layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'FIXED', cornerRadius: 4,
  fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 }, boundVariables: { color: { id: 'VariableID:2' } } }],
  children: [
    { id: name + 't', name: 'Label', type: 'TEXT', size: { x: size - 16, y: 20 }, relativeTransform: T(8, 6), layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', characters: label, componentPropertyReferences: { characters: 'Label#1:0' }, styles: { text: 'S:1' }, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], style: { fontFamily: 'Inter', fontStyle: 'Regular', fontWeight: 400, fontSize: 14, textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP', textAutoResize: 'WIDTH_AND_HEIGHT', lineHeightUnit: 'PIXELS', lineHeightPx: 20 } },
    { id: name + 'h', name: 'Hidden', type: 'FRAME', visible: false, size: { x: 1, y: 1 }, relativeTransform: T(0, 0) },
  ] });
const setNode = { id: 'SET:1', name: 'Chip', type: 'COMPONENT_SET', size: { x: 200, y: 32 }, componentPropertyDefinitions: { Size: { type: 'VARIANT', defaultValue: 'Small', variantOptions: ['Small', 'Large'] }, 'Label#1:0': { type: 'TEXT', defaultValue: 'Chip' } },
  children: [variant('Size=Small', 0, 60, 'Chip'), variant('Size=Large', 100, 90, 'Chip')] };
// what the walk stored for it, written out by hand in its words
const storedTree = (name, x, size) => ({ name, type: 'COMPONENT', w: size, h: 32, layout: 'HORIZONTAL', pad: [0, 8, 0, 8], gap: 4, wrap: false, align: 'MIN/CENTER', sizing: 'HUG/FIXED', radius: 4, fills: ['Brand/red'],
  children: [{ name: 'Label', type: 'TEXT', w: size - 16, h: 20, x: 8, y: 6, index: 0, sizing: 'HUG/HUG', fills: ['#000000'], text: 'Chip', textStyle: 'Body/md', textAlign: 'LEFT', textAutoResize: 'WIDTH_AND_HEIGHT', lineHeight: '20' }], place: { x, y: 0 } });
const storedFull = () => ({ name: 'Chip', id: 'SET:1', description: 'A chip.', props: { Size: ['Small', 'Large'], Label: 'TEXT' }, set: { w: 200, h: 32 }, links: { Label: { kind: 'characters', layers: [['Label']] } }, defaultVariant: 'Size=Small', key: 'kset',
  variants: [storedTree('Size=Small', 0, 60), storedTree('Size=Large', 100, 90)] });
const contract = () => ({ contract: 1, component: 'Chip', props: { size: { type: 'enum', values: ['small', 'large'], default: 'small', figmaValues: ['Small', 'Large'], figma: 'Size' }, label: { type: 'string', default: 'Chip', figma: 'Label', sets: ['label'] } },
  anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, align: 'start', crossAlign: 'center', padding: { top: 0, end: 8, bottom: 0, start: 8 } }, width: 'hug', height: 32, background: 'Brand/red', radius: 4 },
    label: { kind: 'text', parent: 'root', order: 0, width: 'hug', height: 'hug', typography: 'Body/md', color: '#000000', content: '{label}', textAlign: 'start', autoResize: 'width_and_height' } },
  variants: [], invalid: [] });
{
  // covers oracle: text-prop
  assert.deepEqual(linksOf(setNode.children), { Label: { kind: 'characters', layers: [['Label']] } });
  // walk 0.90.0 on: a set's own key inside a placed instance is the set's, another's is its component's; each layer's own
  // variants where fewer than the property's; before (no keys), not into instances, as that walk read them
  { const inst = (refs) => ({ name: 'Menu', type: 'INSTANCE', children: [{ name: 'Text', type: 'TEXT', componentPropertyReferences: refs }] });
    const v = (name, extra) => ({ name, children: [{ name: 'Label', type: 'TEXT', componentPropertyReferences: { characters: 'Label#1:1' } }, ...extra] });
    const roots = [v('Size=Large', [inst({ characters: 'Label#1:1' })]), v('Size=Small', [inst({ characters: 'Own#9:9' })])];
    assert.deepEqual(linksOf(roots, new Set(['Label#1:1'])), { Label: { kind: 'characters', layers: [['Label'], ['Menu', 'Text']], layerVariants: [['Size=Large', 'Size=Small'], ['Size=Large']] } });
    assert.deepEqual(linksOf(roots), { Label: { kind: 'characters', layers: [['Label']] } }); }
  // 0.90.2 (narrow): inside instances only for a key no outer layer takes
  { const inst = (refs) => ({ name: 'Menu', type: 'INSTANCE', children: [{ name: 'Text', type: 'TEXT', componentPropertyReferences: refs }] });
    const roots = [{ name: 'V', children: [{ name: 'Label', type: 'TEXT', componentPropertyReferences: { characters: 'Title#1:1' } }, inst({ characters: 'Badge#2:2', visible: 'Title#1:1' })] }];
    assert.deepEqual(linksOf(roots, new Set(['Title#1:1', 'Badge#2:2']), true), { Title: { kind: 'characters', layers: [['Label']] }, Badge: { kind: 'characters', layers: [['Menu', 'Text']] } }); }
  const sp = compareSpec('chip', setNode, storedFull(), ctx);
  assert.deepEqual(sp.rows, [], 'a spec that says what Figma says has no row');
  assert.ok(sp.checked > 20, 'and its fields were checked, each counted');
  // 0.102.0: a set's own auto layout recorded beside its size is not held to REST's size alone
  { const s = storedFull(); if (s.set) { s.set = { ...s.set, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, wrap: false, align: 'MIN/MIN' }; assert.deepEqual(compareSpec('chip', setNode, s, ctx).rows, [], 'a set\'s recorded layout is no row against its size'); } else assert.fail('the fixture records no set size'); }
  // a REST key on a layer that nothing reads is skipped by name, never dropped: one a comparison asks for, or Figma's own
  // bookkeeping (REST_IGNORED), is not
  { const grown = { ...setNode, children: (setNode.children || []).map((v, i) => (i ? v : { ...v, zzNewKey: 1, pluginData: { a: 1 }, children: (v.children || []).map((c, j) => (j ? c : { ...c, zzDeepKey: true })) })) };
    for (const r of [compareSpec('chip', grown, storedFull(), ctx), compareContract('chip', grown, contract(), ctx)]) {
      assert.equal(r.skipped['REST key not read: zzNewKey'], 1, 'a key on a variant that nothing reads is a skipped field, by name');
      assert.equal(r.skipped['REST key not read: zzDeepKey'], 1, 'and one on a layer inside it');
      assert.ok(!Object.keys(r.skipped).some((k) => /REST key not read: pluginData$/.test(k)), 'a key Figma keeps for itself is not skipped');
    }
    assert.ok(!Object.keys(sp.skipped).some((k) => /zz/.test(k)), 'a REST tree without them skips none'); }
  // read per kind of layer, and an `in` probe is no read
  { const seen = new Map(), root = track({ type: 'FRAME', characters: 'x', zzProbe: 1, children: [{ type: 'TEXT', characters: 'y' }] }, seen);
    void root.children[0].characters; void root.type; void root.children; void ('zzProbe' in root);
    assert.deepEqual(restUnread(root, seen), { characters: 1, zzProbe: 1 }, 'a key read on a text is unread on the frame carrying it, and a probe with `in` reads nothing'); }
  const cp = compareContract('chip', setNode, contract(), ctx);
  assert.deepEqual(cp.rows, [], 'a contract that says what Figma says has no row');
  assert.ok(cp.checked > 10, 'and its fields were checked, each counted');
  // 2026-12-01: REST states a slot's settings and preferred instances on its SLOT definition, once listed as not checkable
  { const slotSet = { ...setNode, componentPropertyDefinitions: { ...setNode.componentPropertyDefinitions, 'Items#3:1': { type: 'SLOT', slotSettings: { minChildren: 1, maxChildren: null }, preferredValues: [{ type: 'COMPONENT_SET', key: 'k1' }, { type: 'COMPONENT', key: 'k2' }] } } };
    const s = storedFull(); s.props = { ...s.props, Items: 'SLOT' }; s.slots = { Items: { settings: { maxChildren: null, minChildren: 1 }, preferred: ['k1'] } };
    // covers oracle: slot
    assert.deepEqual(compareSpec('chip', slotSet, s, ctx).rows.map((r) => [r.path, r.figma, r.ours]), [['slots.Items.preferred', ['k1', 'k2'], ['k1']]], 'a preferred instance the walk lacks is a row; settings in another key order none');
    const c = contract(); c.props.items = { type: 'slot', figma: 'Items', settings: { minChildren: 1, maxChildren: null }, preferred: ['k1', 'k2'] };
    assert.deepEqual(compareContract('chip', slotSet, c, ctx).rows, [], 'a contract slot that says what Figma says has no row');
    c.props.items.preferred = ['k2', 'k1']; s.slots.Items.preferred = ['k2', 'k1'];
    assert.deepEqual([...compareContract('chip', slotSet, c, ctx).rows, ...compareSpec('chip', slotSet, s, ctx).rows], [], 'preferred keys in another order: no row, as roundTrip compares them sorted');
    delete s.slots; assert.ok(compareSpec('chip', slotSet, s, ctx).rows.some((r) => r.path === 'slots.Items' && r.ours === 'missing'), 'a slot the walk did not record is said missing, never skipped'); }
  // two properties of one name (Title the boolean, Title the words) are two props, each paired by its type and key:
  // no false type row, and a twin Figma lacks is said missing
  { const twinSet = { ...setNode, componentPropertyDefinitions: { ...setNode.componentPropertyDefinitions, 'Title#2:1': { type: 'BOOLEAN', defaultValue: true }, 'Title#2:2': { type: 'TEXT', defaultValue: 'T' } } };
    const twin = contract(); twin.props.title = { type: 'boolean', default: true, figma: 'Title' }; twin.props.title_2 = { type: 'string', default: 'T', figma: 'Title' };
    assert.deepEqual(compareContract('chip', twinSet, twin, ctx).rows, [], 'two props of one name: each its own property, no row');
    const { 'Title#2:2': _, ...lone } = twinSet.componentPropertyDefinitions;
    assert.ok(compareContract('chip', { ...twinSet, componentPropertyDefinitions: lone }, twin, ctx).rows.some((x) => JSON.stringify(x).includes('props.title_2')), 'a twin Figma lacks is said missing');
    // two of one name and type: told apart by their defaults before their order
    assert.deepEqual(propsOfDefs({ 'Title#2:1': { type: 'TEXT', defaultValue: 'B' }, 'Title#2:2': { type: 'TEXT', defaultValue: 'A' } }, { title: { type: 'string', default: 'A', figma: 'Title' }, title_2: { type: 'string', default: 'B', figma: 'Title' } }), { 'Title#2:1': 'title_2', 'Title#2:2': 'title' });
    assert.deepEqual(propsOfDefs({ 'Title#2:1': { type: 'BOOLEAN' }, 'Title#2:2': { type: 'TEXT' } }, { title_2: { type: 'string', figma: 'Title' }, title: { type: 'boolean', figma: 'Title' } }), { 'Title#2:1': 'title', 'Title#2:2': 'title_2' }); }
  const kinds = (r) => r.rows.map((x) => x.kind);
  // each change to the stored spec is a row of its field
  const cases = [
    [(s) => { s.variants[0].gap = 6; }, 'spec:gap'],
    [(s) => { s.variants[0].pad = [0, 8, 0, 9]; }, 'spec:pad'],
    [(s) => { s.variants[0].fills = ['#ff0000']; }, 'spec:fills'],
    [(s) => { s.variants[0].children[0].text = 'Other'; }, 'spec:text'],
    [(s) => { s.variants[0].children[0].textStyle = 'Body/lg'; }, 'spec:textStyle'],
    [(s) => { s.variants[1].place = { x: 0, y: 0 }; }, 'spec:place'],
    [(s) => { s.variants[0].children.push({ name: 'Extra', type: 'FRAME', w: 1, h: 1 }); }, 'spec:layer'],
    [(s) => { s.props.Size = ['Small']; }, 'spec:props'],
    [(s) => { s.defaultVariant = 'Size=Large'; }, 'spec:defaultVariant'],
    [(s) => { s.links = {}; }, 'spec:links'],
    [(s) => { s.variants.pop(); }, 'spec:variant'],
  ];
  for (const [change, kind] of cases) {
    const s = storedFull(); change(s);
    // covers oracle: item-spacing padding fill-solid characters text-style variant
    assert.ok(kinds(compareSpec('chip', setNode, s, ctx)).includes(kind), `a changed ${kind} is caught`);
  }
  // a token's name is not checkable: another name for the same bound fill is no row; the fill is still checked as bound
  { const s = storedFull(); s.variants[0].fills = ['Brand/other']; const r = compareSpec('chip', setNode, s, ctx); assert.deepEqual(r.rows, []); assert.equal(r.checked, sp.checked); }
  // fields REST does not say are neither rows nor checks
  { const s = storedFull(); s.variants[0].notes = [{ text: 'x' }]; s.variants[0].children[0].paths = [{ data: 'M 0 0' }]; const r = compareSpec('chip', setNode, s, ctx); assert.deepEqual(r.rows, []); assert.equal(r.checked, sp.checked); }
  // mixed text and a swap REST does not name are skipped, counted as such, never passing
  {
    const set = structuredClone(setNode); set.children[0].children[0].characterStyleOverrides = [0, 1];
    const r = compareSpec('chip', set, storedFull(), ctx);
    assert.equal(r.skipped['textStyle of mixed text'], undefined);
    assert.equal(r.checked, sp.checked, 'its base style, which REST names, is held to the one the store names');
    const said = (style, textStyle, typography) => { const one = structuredClone(set); for (const v of one.children) { v.children[0].characterStyleOverrides = [0, 1]; if (!style) delete v.children[0].styles.text; }
      const st = storedFull(); for (const v of st.variants) v.children[0].textStyle = textStyle; const c = contract(); c.anatomy.label.typography = typography;
      const a = compareSpec('chip', one, st, ctx), b = compareContract('chip', one, c, ctx); return [a.rows.some((x) => x.kind === 'spec:textStyle'), !!a.skipped['textStyle of mixed text'], b.rows.some((x) => x.kind === 'contract:typography'), !!b.skipped['textStyle of mixed text']]; };
    assert.deepEqual([said(true, 'Body/md', 'Body/md'), said(true, 'Body/lg', 'Body/lg'), said(false, 'Body/lg', 'Body/lg'), said(true, 'mixed', 'mixed')], [[false, false, false, false], [true, false, true, false], [false, true, false, true], [false, true, false, true]], 'a text of mixed runs: the style both sides name, compared; one side naming none, said');
    // its own letter spacing, which the contract leaves out, stays a row
    { const one = structuredClone(set); one.children[0].children[0].style.letterSpacing = 0.28; assert.ok(compareContract('chip', one, contract(), ctx).rows.some((x) => /label.*letterSpacing|letterSpacing/.test(`${x.path} ${x.kind}`)), 'a mixed text\'s spacing'); }
  }
  // a boolean's flipped tree is the walk's own, not a variant Figma lacks, and it is counted as skipped
  {
    const set = structuredClone(setNode); set.componentPropertyDefinitions['Show#2:0'] = { type: 'BOOLEAN', defaultValue: false };
    const s = storedFull(); s.props.Show = 'BOOLEAN'; s.variants.push({ ...storedTree('Size=Small, Show=True', 0, 60) });
    const r = compareSpec('chip', set, s, ctx);
    assert.ok(!kinds(r).includes('spec:variant')); assert.equal(r.skipped['flipped-boolean tree'], 1);
  }
  // and each change to the contract
  const ccases = [
    [(c) => { c.anatomy.root.layout.padding.start = 10; }, 'contract:layout.padding'],
    [(c) => { c.anatomy.root.background = '#ff0000'; }, 'contract:background'],
    [(c) => { c.anatomy.root.width = 60; }, 'contract:width'],
    [(c) => { c.anatomy.label.content = 'Chip'; }, 'contract:content'],
    [(c) => { c.anatomy.label.typography = 'literal 14/20 regular Inter'; }, 'contract:typography'],
    [(c) => { c.anatomy.extra = { kind: 'container', parent: 'root', order: 1, width: 1, height: 1 }; }, 'contract:part'],
    [(c) => { delete c.anatomy.label; }, 'contract:part'],
    [(c) => { c.variants.push({ when: { size: 'large' }, set: { 'root.radius': 8 } }); }, 'contract:radius'],
    [(c) => { c.props.size.default = 'large'; }, 'contract:props.default'],
    [(c) => { c.invalid = [{ size: 'large' }]; }, 'contract:invalid'],
  ];
  for (const [change, kind] of ccases) {
    const c = contract(); change(c);
    // covers oracle: padding fill-solid size-hug text-prop text-style radius-uniform variant
    assert.ok(kinds(compareContract('chip', setNode, c, ctx)).includes(kind), `a changed ${kind} is caught`);
  }
  // a vector's per-vertex radius (mixed) is the walk's word, which REST never states: a named skip, not a row
  { const c = contract(); c.anatomy.root.radius = 'mixed'; const square = structuredClone(setNode); for (const v of square.children) delete v.cornerRadius;
    const r = compareContract('chip', square, c, ctx); assert.ok(!kinds(r).includes('contract:radius') && Object.keys(r.skipped).some((k) => /mixed/.test(k)), 'mixed: skipped by name'); }
  { const st = storedFull(); for (const v of st.variants) v.radius = 'mixed'; const square = structuredClone(setNode); for (const v of square.children) delete v.cornerRadius;
    assert.ok(!compareSpec('chip', square, st, ctx).rows.some((x) => x.kind === 'spec:radius'), 'and in the spec leg'); }
  // a smoothing on a layer with no radius on either side: REST states cornerSmoothing only beside a radius, a named skip;
  // beside a radius REST leaves it out of, still a row
  { const c = contract(); delete c.anatomy.root.radius; c.anatomy.root.smoothing = 1; const square = structuredClone(setNode); for (const v of square.children) delete v.cornerRadius;
    const r = compareContract('chip', square, c, ctx); assert.ok(!kinds(r).includes('contract:smoothing') && Object.keys(r.skipped).some((k) => /smoothing: no radius/.test(k)), 'no radius: skipped by name');
    // covers oracle: corner-smoothing
    const c2 = contract(); c2.anatomy.root.smoothing = 1; assert.ok(kinds(compareContract('chip', setNode, c2, ctx)).includes('contract:smoothing'), 'with a radius: a row');
    const st = storedFull(); for (const v of st.variants) { delete v.radius; v.smoothing = 1; }
    assert.ok(!compareSpec('chip', square, st, ctx).rows.some((x) => x.kind === 'spec:smoothing'), 'and in the spec leg');
    const st2 = storedFull(); for (const v of st2.variants) v.smoothing = 1;
    assert.ok(compareSpec('chip', setNode, st2, ctx).rows.some((x) => x.kind === 'spec:smoothing'), 'the spec leg, with a radius: a row'); }
  // smoothing capped only where the layer is fixed on both axes (spec.cjs smoothingEffect): a hugging root keeps the
  // stored 0.6, as derive does, so a contract derived from the walk is no row against REST
  { const at = (sz) => { const n = structuredClone(setNode); for (const v of n.children) { v.cornerRadius = 12; v.cornerSmoothing = 0.6; v.layoutSizingHorizontal = sz; v.layoutSizingVertical = sz; if (v.size) v.size.y = 32; } return n; };
    const c = contract(); c.anatomy.root.radius = [12, 12, 12, 12]; c.anatomy.root.smoothing = 0.6;
    assert.ok(!kinds(compareContract('chip', at('HUG'), c, ctx)).includes('contract:smoothing'), 'a hugging layer keeps its stored smoothing: no row');
    assert.ok(kinds(compareContract('chip', at('FIXED'), c, ctx)).includes('contract:smoothing'), 'a fixed one draws it cut to the side: a row against the stored'); }
  // a stretched layer, in REST's words (LEFT_RIGHT), grows with its parent: its smoothing kept as stored, as the walk's
  // STRETCH keeps it in derive; one pinned at REST's default, or placed by auto layout, is cut to its side
  { const ctx0 = { styles: {}, components: {}, componentSets: {}, clearIds: new Set() };
    const ring = (constraints, parent) => restPart({ id: 'r', name: 'Ring', type: 'RECTANGLE', size: { x: 80, y: 32 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], cornerRadius: 12, cornerSmoothing: 0.6, constraints }, parent, ctx0, {}).smoothing;
    const free = { type: 'FRAME', layoutMode: 'NONE' }, flow = { type: 'FRAME', layoutMode: 'HORIZONTAL' };
    // covers oracle: corner-smoothing
    assert.equal(ring({ horizontal: 'LEFT_RIGHT', vertical: 'TOP' }, free), 0.6, 'a REST stretch keeps the stored smoothing');
    assert.equal(ring({ horizontal: 'LEFT', vertical: 'TOP' }, free), 0.33, 'REST\'s default is cut to the side');
    assert.equal(ring({ horizontal: 'LEFT_RIGHT', vertical: 'TOP' }, flow), 0.33, 'auto layout places it: its constraints say nothing'); }
  // a radius of four zeros (an instance squaring off its component's corners) is what REST says by leaving it out
  { const c = contract(); c.anatomy.root.radius = 0; const square = structuredClone(setNode); for (const v of square.children) delete v.cornerRadius;
    // covers oracle: radius-uniform
    assert.ok(!kinds(compareContract('chip', square, c, ctx)).includes('contract:radius'), 'a 0 radius is REST\'s none');
    assert.ok(kinds(compareContract('chip', setNode, c, ctx)).includes('contract:radius'), 'and a 0 where Figma rounds differs'); }
  // inside an instance: a field Figma has and the contract leaves unsaid is a row, as is a layer no part is
  {
    const inst = (v) => ({ id: v.id + 'i', name: 'Icon', type: 'INSTANCE', componentId: 'C:9', size: { x: 16, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', opacity: 0.5,
      overrides: [{ id: 'x', overriddenFields: ['opacity'] }], children: [{ id: v.id + 'g', name: 'Glyph', type: 'VECTOR', size: { x: 12, y: 12 }, relativeTransform: T(2, 2) }] });
    const set = structuredClone(setNode); for (const v of set.children) v.children.push(inst(v));
    const c = contract(); c.anatomy.icon = { kind: 'instance', parent: 'root', order: 1, component: 'Icon', key: 'kset-icon', width: 16, height: 16 };
    const r = compareContract('chip', set, c, ctx);
    assert.ok(r.rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon.opacity'), 'the instance\'s own opacity, unsaid');
    assert.ok(r.rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'a layer inside a walked instance that no part is, its main without a contract');
    // another library's main, or one of this library's icons: what is inside is said there, a named skip; the
    // instance's own opacity (not its place) too, unless an instance overrides it
    const remote = { ...ctx, components: { ...ctx.components, 'C:9': { ...ctx.components['C:9'], remote: true } } };
    for (const [cx, why] of [[remote, /another library/], [{ ...ctx, icons: new Set(['Icon']) }, /an icon/]]) {
      const r2 = compareContract('chip', set, c, cx);
      assert.ok(!r2.rows.some((x) => x.kind === 'contract:not stated'), 'nothing left unsaid inside');
      assert.ok(Object.keys(r2.skipped).some((k) => why.test(k)), 'counted as a named skip');
    }
    const c2 = structuredClone(c); delete c2.anatomy.icon.width;
    const r3 = compareContract('chip', set, c2, remote);
    assert.ok(r3.rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon.width'), 'a placed instance\'s own size is the host\'s, never skipped');
    const set2 = structuredClone(set); for (const v of set2.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.overrides = [{ id: v.id + 'g', overriddenFields: ['fills'] }]; }
    assert.ok(compareContract('chip', set2, c, remote).rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'a layer an instance overrides stays a row');
    // only the field overridden stays a row: a colour override on the instance leaves its opacity the main's
    const own = (fields) => { const s = structuredClone(set); for (const v of s.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.overrides = [{ id: i.id, overriddenFields: fields }]; } return compareContract('chip', s, c, remote).rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon.opacity'); };
    // covers oracle: instance-overrides
    assert.ok(!own(['fills']), 'a fill override is not an opacity one');
    assert.ok(own(['opacity']), 'an opacity override is the host\'s, unsaid');
    assert.ok(own(['someNewField']), 'a field no contract field maps keeps every row');
    // an inner layer the contract names: only its overridden field stays a row
    const c3 = structuredClone(c); c3.anatomy['icon/glyph'] = { kind: 'graphic', parent: 'icon', order: 0, name: 'Glyph' };
    const inner = (fields) => { const s = structuredClone(set); for (const v of s.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.children[0].opacity = 0.5; i.overrides = fields ? [{ id: v.id + 'g', overriddenFields: fields }] : []; } return compareContract('chip', s, c3, remote).rows.filter((x) => x.kind === 'contract:not stated' && /glyph/i.test(x.path)).map((x) => x.path.split('.').pop()); };
    assert.deepEqual(inner(null), [], 'nothing overridden: the glyph is its library\'s');
    assert.deepEqual(inner(['fills', 'exportSettings']), [], 'a colour override and an ignored one leave its opacity the main\'s');
    assert.ok(inner(['opacity']).includes('opacity'), 'its opacity, overridden here, unsaid: a row');
    // a text inside the instance tied to a property is tied to its component's, though the host has one of that name
    { const s = structuredClone(set); for (const v of s.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.children.push({ id: v.id + 'c', name: 'Caption', type: 'TEXT', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), characters: 'Go', componentPropertyReferences: { characters: 'Label#9:9' } }); }
      const c5 = structuredClone(c); c5.anatomy['icon/caption'] = { kind: 'text', parent: 'icon', order: 1, name: 'Caption', content: 'Go' };
      assert.ok(!compareContract('chip', s, c5, ctx).rows.some((x) => x.kind === 'contract:content'), 'its words are what it draws, not the host\'s {label}');
      // by the host's own key it is the host's still (a property exposed deep down)
      const c6 = structuredClone(c5); c6.anatomy['icon/caption'].content = '{label}';
      const s3 = structuredClone(s); for (const v of s3.children) v.children.find((x) => x.type === 'INSTANCE').children.find((x) => x.name === 'Caption').componentPropertyReferences = { characters: 'Label#1:0' };
      assert.ok(!compareContract('chip', s3, c6, ctx).rows.some((x) => x.kind === 'contract:content'), 'the host\'s own key, deep down, is the host\'s {label}'); }
    // a chain with a contract-less main that is neither another library's nor an icon keeps its rows
    const chain = structuredClone(set); for (const v of chain.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.children[0] = { id: v.id + 'n', name: 'Nested', type: 'INSTANCE', componentId: 'C:4', size: { x: 12, y: 12 }, relativeTransform: T(2, 2), overrides: [{ id: v.id + 'nv', overriddenFields: ['fills'] }], children: [{ id: v.id + 'nv', name: 'Dot', type: 'VECTOR', size: { x: 4, y: 4 }, relativeTransform: T(0, 0) }] }; }
    const cx4 = { ...remote, components: { ...remote.components, 'C:4': { key: 'k-local', name: 'Local' } } };
    assert.ok(compareContract('chip', chain, c, cx4).rows.some((x) => x.kind === 'contract:not stated' && /Dot/.test(x.path)), 'a local main without a contract in the chain: not stated');
    // an icon's own place stays the host's too
    const c4 = structuredClone(c); delete c4.anatomy.icon.width;
    assert.ok(compareContract('chip', set, c4, { ...ctx, icons: new Set(['Icon']) }).rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon.width'));
    // a component this project stores, though remote (a sibling file's) or named as an icon: its insides stay unsaid
    for (const cx of [{ ...remote, own: new Set(['Icon']) }, { ...ctx, icons: new Set(['Icon']), own: new Set(['Icon']) }])
      assert.ok(compareContract('chip', set, c, cx).rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'the project\'s own component: not another library\'s');
    // …but a remote one that only shares a stored component's name, under another key, is another library's copy
    assert.ok(!compareContract('chip', set, c, { ...remote, own: new Set(['Icon']), ownKeys: new Map([['Icon', new Set(['k-ours'])]]) }).rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'a namesake: said there');
    assert.ok(compareContract('chip', set, c, { ...remote, own: new Set(['Icon']), ownKeys: new Map([['Icon', new Set([remote.components['C:9'].componentSetId ? remote.componentSets[remote.components['C:9'].componentSetId].key : remote.components['C:9'].key])]]) }).rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'its own key: ours');
    // a layer inside another library's component that an instance shows: the host's to say
    const shown = structuredClone(set); for (const v of shown.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.overrides = [{ id: v.id + 'g', overriddenFields: ['visible'] }]; }
    // covers oracle: boolean-visibility
    assert.ok(compareContract('chip', shown, c, remote).rows.some((x) => x.kind === 'contract:not stated' && /Glyph/.test(x.path)), 'a visibility override stays a row');
    // another library's instance nested in a main with a contract that does not name it: its presence is that main's gap
    {
      const nest = structuredClone(set);
      for (const v of nest.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.componentId = 'C:3'; i.children = [{ id: v.id + 'r', name: 'Remote', type: 'INSTANCE', componentId: 'C:2', size: { x: 4, y: 4 }, relativeTransform: T(0, 0), children: [{ id: v.id + 'rv', name: 'Shape', type: 'VECTOR', size: { x: 4, y: 4 }, relativeTransform: T(0, 0) }] }]; }
      const box = { contract: 1, component: 'Box', figma: { name: 'Box', key: 'k-box3' }, props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 } }, variants: [] };
      const cx = { ...ctx, components: { ...ctx.components, 'C:3': { key: 'k-box3', name: 'Box' }, 'C:2': { key: 'k-far', name: 'Far', remote: true } }, mains: (key) => (key === 'k-box3' ? box : null) };
      const c5 = structuredClone(c); c5.anatomy.icon = { ...c5.anatomy.icon, component: 'Box', key: 'k-box3' };
      const r5 = compareContract('chip', nest, c5, cx);
      assert.ok(r5.rows.some((x) => /Remote$/.test(x.path) && ['contract:part', 'contract:not stated'].includes(x.kind)), 'the nested instance itself is a row, not skipped');
      // named as a host part with its width unsaid: its place is a row, never skipped as its library's
      const c6 = structuredClone(c5); c6.anatomy['icon/remote'] = { kind: 'instance', parent: 'icon', order: 0, component: 'Far', key: 'k-far', name: 'Remote' };
      assert.ok(compareContract('chip', nest, c6, cx).rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon/remote.width'), 'a nested instance\'s own width, unsaid: a row');
    }
    // a main with no contract that is neither: still "not stated"
    assert.ok(compareContract('chip', set, c, { ...ctx, icons: new Set(['Other']) }).rows.some((x) => x.kind === 'contract:not stated'));
    // a glyph folded into its icon (derive's ownGlyph): the one graphic a contract-less instance draws, scaled both ways;
    // the icon's clipping is its own, nothing a host says, though the main is neither another library's nor an icon (and,
    // deeper, inside one that is neither too); its size, place and constraints derive states (2026-11-27), so one the
    // contract leaves unsaid is a row
    {
      const glyphed = (s0, f) => { const s = structuredClone(s0); for (const v of s.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.clipsContent = true; i.overrides = []; f(i, v); } return s; };
      const scaled = (i) => { i.children[0].constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; };
      const c7 = structuredClone(c); c7.anatomy['icon/glyph'] = { kind: 'graphic', parent: 'icon', order: 0, name: 'Glyph' }; delete c7.anatomy.icon.opacity;
      const unsaid = (s, cx = ctx, cc = c7) => compareContract('chip', s, cc, cx).rows.filter((x) => x.kind === 'contract:not stated' && /glyph\.|icon\.overflow/.test(x.path)).map((x) => x.path).sort();
      const r8 = compareContract('chip', glyphed(set, scaled), c7, ctx);
      assert.ok(!unsaid(glyphed(set, scaled)).includes('icon.overflow') && unsaid(glyphed(set, scaled)).includes('icon/glyph.width'), 'the icon\'s clipping: the icon\'s; the glyph\'s size unsaid: a row');
      assert.ok(Object.keys(r8.skipped).some((k) => /folded into its icon/.test(k)), 'counted as a named skip');
      assert.ok(unsaid(glyphed(set, () => {})).includes('icon/glyph.width'), 'a glyph not scaled both ways is placed by someone: a row');
      assert.ok(unsaid(glyphed(set, (i, v) => { scaled(i); i.children.push({ id: v.id + 'g2', name: 'Dot', type: 'VECTOR', size: { x: 2, y: 2 }, relativeTransform: T(0, 0) }); })).includes('icon/glyph.width'), 'one of two layers is no glyph folded: a row');
      const c8 = structuredClone(c7); c8.anatomy['icon/glyph'].width = 99;
      assert.ok(compareContract('chip', glyphed(set, scaled), c8, ctx).rows.some((x) => x.kind === 'contract:width' && x.path === 'icon/glyph'), 'a size the contract states is still compared');
      // the icon inside a contract-less, local main the host places: the same
      const deep = structuredClone(set); for (const v of deep.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); v.children[v.children.indexOf(i)] = { id: v.id + 'w', name: 'Wrap', type: 'INSTANCE', componentId: 'C:4', size: { x: 16, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', overrides: [], children: [i] }; }
      const cx9 = { ...ctx, components: { ...ctx.components, 'C:4': { key: 'k-wrap', name: 'Wrap' } } };
      const c9 = structuredClone(c7); c9.anatomy.wrap = { kind: 'instance', parent: 'root', order: 1, component: 'Wrap', key: 'k-wrap', width: 16, height: 16 };
      c9.anatomy['wrap/icon'] = { ...c7.anatomy.icon, parent: 'wrap', order: 0 }; c9.anatomy['wrap/icon/glyph'] = { ...c7.anatomy['icon/glyph'], parent: 'wrap/icon' }; delete c9.anatomy.icon; delete c9.anatomy['icon/glyph'];
      const dr = compareContract('chip', glyphed(deep, (w) => { w.clipsContent = false; const i = w.children[0]; i.clipsContent = true; scaled(i); }), c9, cx9).rows.filter((x) => x.kind === 'contract:not stated');
      assert.ok(!dr.some((x) => /icon\.overflow/.test(x.path)) && dr.some((x) => /glyph\.width/.test(x.path)), 'inside a local main: the icon\'s clipping too; the glyph\'s size unsaid, a row');
    }
  }
  // inside an instance whose main has a contract: the main's expansion, the host's overrides over it, held to Figma
  {
    const inst = (v) => ({ id: v.id + 'i', name: 'Icon', type: 'INSTANCE', componentId: 'C:9', size: { x: 16, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', opacity: 0.5,
      componentProperties: { Size: { type: 'VARIANT', value: '16' }, 'Tint#7:0': { type: 'TEXT', value: 'Go' }, 'Glyph#3:4': { type: 'INSTANCE_SWAP', value: 'C:8' } },
      overrides: [{ id: 'x', overriddenFields: ['opacity'] }], children: [
        { id: v.id + 'g', name: 'Glyph', type: 'VECTOR', size: { x: 12, y: 12 }, relativeTransform: T(2, 2) },
        { id: v.id + 'b', name: 'Badge', type: 'INSTANCE', componentId: 'C:8', size: { x: 4, y: 4 }, relativeTransform: T(0, 0), componentPropertyReferences: { mainComponent: 'Glyph#3:4' } },
        { id: v.id + 'n', name: 'Note', type: 'TEXT', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), characters: 'Go', componentPropertyReferences: { characters: 'Tint#7:0' }, styles: { text: 'S:1' }, style: { fontSize: 14, textAlignHorizontal: 'LEFT', textAutoResize: 'NONE' } },
      ] });
    const set = structuredClone(setNode); for (const v of set.children) v.children.push(inst(v));
    const host = contract(); host.anatomy.icon = { kind: 'instance', parent: 'root', order: 1, component: 'Icon', key: 'kset-icon', with: { Size: '16', Tint: 'Go', Glyph: 'Star' }, withKeys: { Glyph: 'k-swap' }, width: 16, height: 16, opacity: 0.5 };
    const icon = () => ({ contract: 1, component: 'Icon', figma: { name: 'Icon', key: 'kset-icon' }, props: { size: { type: 'enum', values: ['s16', 's24'], figmaValues: ['16', '24'], default: 's24', figma: 'Size' }, tint: { type: 'string', default: 'x', figma: 'Tint' }, glyph: { type: 'instance', figma: 'Glyph', swaps: ['badge'] } },
      anatomy: { root: { kind: 'container', width: 24, height: 24 },
        glyph: { kind: 'graphic', parent: 'root', order: 0, width: 20, height: 20, absolute: { x: 2, y: 2 } },
        badge: { kind: 'instance', parent: 'root', order: 1, component: 'Dot', key: 'k-dot', width: 4, height: 4, absolute: { x: 0, y: 0 } },
        note: { kind: 'text', parent: 'root', order: 2, width: 10, height: 10, absolute: { x: 0, y: 0 }, content: '{tint}', typography: 'Body/md', textAlign: 'start', autoResize: 'none' } },
      variants: [{ when: { size: 's16' }, set: { 'root.width': 16, 'root.height': 16, 'glyph.width': 12, 'glyph.height': 12 } }] });
    const mains = (key) => (key === 'kset-icon' ? icon() : null);
    const r = compareContract('chip', set, host, { ...ctx, mains });
    assert.deepEqual(r.rows, [], 'the main\'s own contract, at the instance\'s props, says what Figma draws');
    // a placed instance with two properties of one name (Tint the words, Tint the boolean): each value its own prop's,
    // by its full key, never folded into one name (the words would be lost, the note's Go read as the default)
    { const twinSet = structuredClone(set); for (const v of twinSet.children) { const i = v.children.at(-1); i.componentProperties = { ...i.componentProperties, 'Tint#7:1': { type: 'BOOLEAN', value: false } }; }
      const twinMain = icon(); twinMain.props.tintOn = { type: 'boolean', default: true, figma: 'Tint' };
      // the limit: the host contract's `with` is keyed by Figma name, so it holds one of two same-named props; the other's
      // value (Tint false) against the one it holds ('Go') is a contract:with row, and nothing else is
      const rows = compareContract('chip', twinSet, host, { ...ctx, mains: (key) => (key === 'kset-icon' ? twinMain : null) }).rows;
      assert.deepEqual(rows.filter((x) => x.kind !== 'contract:with'), [], 'twin props of a placed instance: each value its own');
      assert.ok(rows.some((x) => x.kind === 'contract:with' && x.figma.Tint === false && x.ours.Tint === 'Go'), 'the host\'s with, keyed by name, holds one of the two: a row'); }
    const plain = compareContract('chip', set, host, ctx);
    assert.ok(r.checked > plain.checked, 'the insides are checked, not skipped');
    // a vector the main's contract says is rounded per vertex (mixed), REST silent: a skip, never a row
    { const mx = icon(); mx.anatomy.glyph.radius = 'mixed';
      assert.ok(!compareContract('chip', set, host, { ...ctx, mains: () => mx }).rows.some((x) => x.kind === 'contract:radius'), 'the main\'s mixed: skipped'); }
    // the main's own swap property on one of its parts is the main's to say: at the host it is no row
    { const sw = icon(); sw.anatomy.badge.swappedBy = 'tint';
      assert.ok(!compareContract('chip', set, host, { ...ctx, mains: () => sw }).rows.some((x) => x.kind === 'contract:swappedBy'), 'the main\'s swap: not the host\'s'); }
    // what an instance's swap property holds is held by its key: a layer drawing another component of the same name is a row
    { const twin = structuredClone(set); for (const v of twin.children) v.children.at(-1).children.find((x) => x.name === 'Badge').componentId = 'C:88';
      const cx = { ...ctx, components: { ...ctx.components, 'C:88': { ...ctx.components['C:8'], key: 'k-twin' } }, mains }, keyed = (of) => compareContract('chip', of, host, cx);
      assert.deepEqual([keyed(set), keyed(twin)].map((x) => [...new Set(x.rows.map((y) => `${y.kind} ${y.path} ${y.figma} ${y.ours}`))]), [[], ['contract:key Icon > Badge k-twin k-swap']], 'another component of the swapped-in one\'s name'); }
    // a part the main swaps to another component by its prop states the swapped-out one's styling: where the target's own
    // main says its root, that main's word holds (no radius), never the outer's; with no contract for the target, the
    // outer's word still stands, so a difference there stays a row
    { const out = icon(); out.anatomy.badge.radius = 2;
      const star = { contract: 1, component: 'Star', figma: { name: 'Star', key: 'k-swap' }, props: {}, anatomy: { root: { kind: 'container', width: 4, height: 4 } }, variants: [] };
      const radii = (m) => compareContract('chip', set, host, { ...ctx, mains: m }).rows.filter((x) => x.kind === 'contract:radius');
      assert.deepEqual(radii((key) => (key === 'kset-icon' ? out : key === 'k-swap' ? star : null)), [], 'the swap target\'s own main says its styling');
      assert.ok(radii((key) => (key === 'kset-icon' ? out : null)).length > 0, 'no contract for the target: the outer\'s word, a row');
      // the outer main's own override on the slot (an opacity its swapped-out component's root does not state) survives
      // the swap: still compared, so Figma's drawing without it is a row; the swapped-out root's own radius goes
      const own = icon(); own.anatomy.badge.radius = 2; own.anatomy.badge.opacity = 0.5;
      const dot = { contract: 1, component: 'Dot', figma: { name: 'Dot', key: 'k-dot' }, props: {}, anatomy: { root: { kind: 'container', radius: 2 } }, variants: [] };
      const kinds = compareContract('chip', set, host, { ...ctx, mains: (key) => (key === 'kset-icon' ? own : key === 'k-swap' ? star : key === 'k-dot' ? dot : null) }).rows.map((x) => x.kind);
      assert.ok(kinds.includes('contract:opacity') && !kinds.includes('contract:radius'), 'the outer main\'s own override on the slot is compared; the old root\'s radius is not: ' + kinds); }
    // a slot the main fills from its own slot property: what the instance puts there is the instance's, no row at the host
    { const sl = icon(); sl.props.items = { type: 'slot', figma: 'Items' }; sl.anatomy.items = { kind: 'slot', parent: 'root', order: 3, width: 10, height: 10, absolute: { x: 0, y: 0 }, content: '{items}' };
      const withSlot = structuredClone(set); for (const v of withSlot.children) v.children.find((x) => x.type === 'INSTANCE').children.push({ id: v.id + 's', name: 'Items', type: 'SLOT', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), componentPropertyReferences: { slotContentId: 'Items#1:1' } });
      const rs = compareContract('chip', withSlot, host, { ...ctx, mains: () => sl });
      // covers oracle: slot
      assert.ok(!rs.rows.some((x) => x.kind === 'contract:content'), 'the main\'s slot property: not the host\'s');
      assert.ok(rs.rows.length === 0, 'and the slot itself is held to the main: ' + JSON.stringify(rs.rows)); }
    // …whatever value the instance gives the slot property, a string one included: never taken as the slot's words
    { const sl = icon(); sl.props.items = { type: 'slot', figma: 'Items' }; sl.anatomy.items = { kind: 'slot', parent: 'root', order: 3, width: 10, height: 10, absolute: { x: 0, y: 0 }, content: '{items}' };
      const withSlot = structuredClone(set); for (const v of withSlot.children) { const i = v.children.find((x) => x.type === 'INSTANCE'); i.componentProperties = { ...i.componentProperties, 'Items#1:1': { type: 'SLOT', value: 'Filled' } };
        i.children.push({ id: v.id + 's', name: 'Items', type: 'SLOT', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), componentPropertyReferences: { slotContentId: 'Items#1:1' } }); }
      const rs = compareContract('chip', withSlot, host, { ...ctx, mains: () => sl });
      assert.ok(!rs.rows.some((x) => x.kind === 'contract:content'), 'a string slot value: no content row ' + JSON.stringify(rs.rows)); }
    // a main that says otherwise is a real row, never "not stated"
    const wrong = icon(); wrong.variants[0].set['glyph.width'] = 14;
    const r2 = compareContract('chip', set, host, { ...ctx, mains: () => wrong });
    // covers oracle: nested-instance
    assert.ok(r2.rows.some((x) => x.kind === 'contract:width' && /Glyph/.test(x.path)), 'the expansion differs from Figma: a row of the field');
    assert.ok(!r2.rows.some((x) => x.kind === 'contract:not stated'));
    // the host's override, unsaid, is a difference once the main says the field
    const h2 = contract(); h2.anatomy.icon = { ...host.anatomy.icon }; delete h2.anatomy.icon.opacity;
    // covers oracle: opacity instance-overrides
    assert.ok(compareContract('chip', set, h2, { ...ctx, mains }).rows.some((x) => x.kind === 'contract:opacity' && x.path === 'icon'));
    // a layer Figma draws inside it that neither the host nor the main says is a part row
    const set2 = structuredClone(set); for (const v of set2.children) v.children.find((c) => c.type === 'INSTANCE').children.push({ id: v.id + 'x', name: 'Extra', type: 'FRAME', size: { x: 1, y: 1 }, relativeTransform: T(0, 0) });
    assert.ok(compareContract('chip', set2, host, { ...ctx, mains }).rows.some((x) => x.kind === 'contract:part' && /Extra/.test(x.path)));
    // a main enum with no Figma spelling: the instance's value is not guessed and the default never expanded by accident
    const bare = icon(); delete bare.props.size.figmaValues;
    const r4 = compareContract('chip', set, host, { ...ctx, mains: () => bare });
    assert.ok(!r4.rows.some((x) => /Glyph/.test(x.path) && x.kind === 'contract:width'), 'not held to the default (24) variant');
    assert.ok(r4.skipped["an instance's props its main's contract cannot spell"] > 0, 'counted as skipped');
    // a combination the main's set does not draw (its `invalid`: a variant deleted while an instance of it stands), its
    // default said wide: the default's look is not that instance's, so the main says nothing of it, as with no contract
    { const gone = icon(), when = Object.fromEntries(Object.entries(gone.props).filter(([, p]) => p.values).map(([k, p]) => [k, p.values]));
      gone.anatomy.glyph.width = 99; for (const v of gone.variants) delete v.set['glyph.width'];
      assert.ok(compareContract('chip', set, host, { ...ctx, mains: () => gone }).rows.some((x) => x.kind === 'contract:width' && x.ours === 99), 'drawn, the main is held to: the case bites');
      gone.invalid = Object.entries(when).flatMap(([k, vs]) => vs.map((v) => ({ [k]: v })));
      const r = compareContract('chip', set, host, { ...ctx, mains: () => gone });
      assert.ok(!r.rows.some((x) => x.ours === 99), 'an undrawn combination is never held to the default: ' + JSON.stringify(r.rows.filter((x) => x.ours === 99)));
      assert.ok(r.rows.some((x) => x.kind === 'contract:not stated'), 'and what the instance draws is said by nothing: a row'); }
    // no contract for the main: the fields stay "not stated"
    const r3 = compareContract('chip', set, h2, { ...ctx, mains: () => null });
    assert.ok(r3.rows.some((x) => x.kind === 'contract:not stated' && x.path === 'icon.opacity'));
  }
  // a layer stretched with neither width nor end said has its width held to Figma's box
  {
    const set = structuredClone(setNode);
    for (const v of set.children) { delete v.layoutMode; v.children[0].constraints = { horizontal: 'LEFT_RIGHT', vertical: 'TOP' }; }
    const c = contract(); delete c.anatomy.root.layout; delete c.anatomy.label.width; c.anatomy.label.absolute = { x: 8, y: 6 }; c.anatomy.label.constraints = { horizontal: 'stretch', vertical: 'min' };
    // covers oracle: constraint-stretch
    assert.ok(compareContract('chip', set, c, ctx).rows.some((x) => x.kind === 'contract:width' && x.path === 'label'));
    // the far edge of a layer whose own constraint keeps one is the contract's to say: left out, a row; under any other, said as a gap
    const far = (horizontal) => { c.anatomy.label.constraints = { horizontal, vertical: 'min' }; const x = compareContract('chip', set, c, ctx); return [x.rows.some((y) => y.kind === 'contract:absolute.end' && y.path === 'label'), !!x.skipped['absolute.end: unsaid, the contract silent']]; };
    assert.deepEqual(['stretch', 'max', 'center', 'min', 'scale'].map(far), [[true, false], [true, false], [true, false], [false, true], [false, true]]);
  }
  // a placed instance's size is its placement's, never its main's root's, and the size an empty main keeps only while
  // empty (whileEmpty) is not the instance's: a ring stretched round its box, its end and bottom said, sized by them
  {
    const ring = (v) => ({ id: v.id + 'r', name: 'Ring', type: 'INSTANCE', componentId: 'C:7', size: { x: v.size.x + 4, y: 36 }, relativeTransform: T(-2, -2), layoutPositioning: 'ABSOLUTE', constraints: { horizontal: 'LEFT_RIGHT', vertical: 'TOP_BOTTOM' }, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', children: [] });
    const set = structuredClone(setNode); for (const v of set.children) v.children.push(ring(v));
    const c = contract(); c.anatomy.ring = { kind: 'instance', parent: 'root', order: 1, component: 'Ring', key: 'k-ring', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' } };
    const main = { contract: 1, component: 'Ring', figma: { name: 'Ring', key: 'k-ring' }, props: {}, anatomy: { root: { kind: 'container', width: 'hug', height: 'hug', minWidth: 69, minHeight: 40, whileEmpty: ['minWidth', 'minHeight'] } }, variants: [] };
    const cx = { ...ctx, components: { ...ctx.components, 'C:7': { key: 'k-ring', name: 'Ring' } }, mains: (key) => (key === 'k-ring' ? main : null) };
    const rows = compareContract('chip', set, c, cx).rows.filter((x) => x.path === 'ring');
    assert.deepEqual(rows, [], 'neither the main\'s hug nor its empty minimum is held to the placed ring');
    assert.ok(compareContract('chip', set, c, cx).skipped["minWidth: an empty main's minimum (whileEmpty), an instance's keeps none"] > 0, 'the minimum dropped is counted as skipped');
    // with no contract for its main, its size is still its place's (end and bottom said): no "not stated" size, skipped
    const none = compareContract('chip', set, c, { ...cx, mains: () => null });
    assert.ok(!none.rows.some((x) => x.kind === 'contract:not stated' && /^ring\.(width|height)$/.test(x.path)), 'a stretched size its place says is not unstated ' + JSON.stringify(none.rows));
    assert.ok(none.skipped["width: said by the stretched layer's end"] > 0, 'and counted as skipped');
  }
  // a styled text's decoration and case are its style's: unsaid by a contract that names the style, skipped
  {
    const set = structuredClone(setNode); for (const v of set.children) Object.assign(v.children[0].style, { textDecoration: 'UNDERLINE', textCase: 'UPPER' });
    const r = compareContract('chip', set, contract(), ctx);
    assert.ok(!r.rows.some((x) => /textDecoration|textCase/.test(x.kind)), 'no row for a styled text\'s decoration or case ' + JSON.stringify(r.rows));
    assert.ok(r.skipped["textDecoration: a styled text's, unsaid"] > 0 && r.skipped["textCase: a styled text's, unsaid"] > 0, 'both counted as skipped');
    // one the contract states is compared; a literal text's is held
    const said = contract(); said.anatomy.label.textDecoration = 'strikethrough';
    // covers oracle: decoration-strikethrough
    assert.ok(compareContract('chip', set, said, ctx).rows.some((x) => x.kind === 'contract:textDecoration'), 'a stated decoration is held');
    const lit = structuredClone(set); for (const v of lit.children) delete v.children[0].styles;
    // covers oracle: decoration-underline
    assert.ok(compareContract('chip', lit, contract(), ctx).rows.some((x) => x.kind === 'contract:textDecoration'), 'a literal text\'s decoration is held');
    // 2026-12-05 (F4c): REST's TypeStyle holds paragraphIndent (not the decoration's face, the wrap or the hanging: listed as not checkable)
    const indented = structuredClone(lit); for (const v of indented.children) v.children[0].style.paragraphIndent = 12;
    const saidIndent = contract(); saidIndent.anatomy.label.paragraphIndent = 12;
    // covers oracle: paragraph-indent
    assert.ok(compareContract('chip', indented, contract(), ctx).rows.some((x) => x.kind === 'contract:paragraphIndent' || /paragraphIndent/.test(x.kind || '')), 'a literal text\'s indent the contract leaves out is a row ' + JSON.stringify(compareContract('chip', indented, contract(), ctx).rows));
    assert.ok(!compareContract('chip', indented, saidIndent, ctx).rows.some((x) => /paragraphIndent/.test(x.kind || '')), 'one the contract states is held');
    // 2026-12-23: the spacing between paragraphs and list items is held on both sides, the list's only where the text holds
    // one (derive's dropUnlistedSpacing); every text that stated the first was a row, `none` against its 8, Figma's 8 unread
    for (const [field, lineTypes] of [['paragraphSpacing', ['NONE']], ['listSpacing', ['UNORDERED']]]) {
      const spaced = structuredClone(lit); for (const v of spaced.children) Object.assign(v.children[0], { lineTypes }).style[field] = 8;
      const says = (value) => { const c = contract(); if (value !== undefined) c.anatomy.label[field] = value; return compareContract('chip', spaced, c, ctx).rows.filter((x) => x.kind === `contract:${field}`).map((x) => [x.figma, x.ours]); };
      assert.deepEqual(says(8), [], `${field} the contract states is held`);
      assert.ok(says(undefined).length > 0 && says(undefined).every(([f, o]) => f === 8 && o === undefined), `${field} left out is a row`);
      assert.ok(says(12).length > 0 && says(12).every(([f, o]) => f === 8 && o === 12), `another ${field} is a row`);
    }
    // (a styled text's is its style's, which the part names, a run of its own colour or none)
    for (const characterStyleOverrides of [[], [1]]) {
      const styled = structuredClone(setNode); for (const v of styled.children) Object.assign(v.children[0], { characterStyleOverrides }).style.paragraphSpacing = 8;
      assert.ok(styled.children[0].children[0].styles?.text, 'the label names a style');
      assert.ok(!compareContract('chip', styled, contract(), ctx).rows.some((x) => x.kind === 'contract:paragraphSpacing'), `a styled text's spacing is no row, runs ${characterStyleOverrides.length}`);
    }
    { const unlisted = structuredClone(lit); for (const v of unlisted.children) Object.assign(v.children[0], { lineTypes: ['NONE'] }).style.listSpacing = 8;
      assert.ok(!compareContract('chip', unlisted, contract(), ctx).rows.some((x) => x.kind === 'contract:listSpacing'), 'a list spacing of a text with no list is said by no one'); }
    const textNode = { id: 't', name: 'T', type: 'TEXT', size: { x: 10, y: 10 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], characters: 'Hi', style: { fontSize: 12, fontFamily: 'Inter', paragraphIndent: 12, textAlignHorizontal: 'LEFT' } };
    // covers oracle: paragraph-indent
    assert.equal(restWalk(textNode, { styles: {}, components: {}, componentSets: {} }).paragraphIndent, 12, 'the walk\'s words carry it');
    const nc = NOT_CHECKABLE.map((x) => x.field).join(' ');
    // (not a covered cell: REST holds none of these, so no behaviour is asserted; their cells are waived as unmeasured by Figma's REST)
    assert.ok(['textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor', 'textDecorationSkipInk', 'textWrapStyle', 'hangingPunctuation', 'hangingList'].every((k) => nc.includes(k)), 'what REST\'s TypeStyle leaves out is named, not silently passed');
    // and inside an instance whose main has no contract: a styled text's spacing the part leaves to the style it names is
    // no "not stated" row
    const tagged = structuredClone(setNode);
    for (const v of tagged.children) v.children.push({ id: v.id + 'g', name: 'Tag', type: 'INSTANCE', componentId: 'C:7', size: { x: 30, y: 20 }, relativeTransform: T(40, 6), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', children: [
      { id: v.id + 'gt', name: 'Name', type: 'TEXT', size: { x: 30, y: 20 }, relativeTransform: T(0, 0), characters: 'Tag', styles: { text: 'S:1' }, fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], style: { ...v.children[0].style, letterSpacing: 0.5 } }] });
    const tc = contract(); tc.anatomy.tag = { kind: 'instance', parent: 'root', order: 1, component: 'Tag', key: 'k-tag', width: 30, height: 20 };
    tc.anatomy['tag/name'] = { kind: 'text', parent: 'tag', order: 0, typography: 'Body/md', content: 'Tag' };
    const tr = compareContract('chip', tagged, tc, { ...ctx, components: { ...ctx.components, 'C:7': { key: 'k-tag', name: 'Tag' } }, mains: () => null });
    assert.ok(tr.rows.some((x) => x.path.startsWith('tag/name.')), 'the text\'s other unstated fields stay rows');
    assert.ok(!tr.rows.some((x) => x.path === 'tag/name.letterSpacing'), 'a styled text\'s spacing is not unstated ' + JSON.stringify(tr.rows.filter((x) => /letter/.test(x.path))));
    // the contract holds no spacing for a text that names its style, so another there is a gap that says so; one it states is held
    { const own = structuredClone(setNode); for (const v of own.children) v.children[0].style = { ...v.children[0].style, letterSpacing: 0.28 };
      const spaced = (n) => { const c = contract(); if (n !== undefined) c.anatomy.label.letterSpacing = n; const x = compareContract('chip', own, c, ctx); return [x.rows.some((y) => y.kind === 'contract:letterSpacing'), !!x.skipped['letterSpacing: a styled text\'s, the contract silent']]; };
      assert.deepEqual([spaced(), spaced(0.28), spaced(0.5)], [[false, true], [false, false], [true, false]]); }
    // where the store keeps the spacing its style was authored with, in Figma's own unit and bound to nothing, that is held
    { const own = structuredClone(setNode); for (const v of own.children) v.children[0].style = { ...v.children[0].style, letterSpacing: 0.28 };
      const held = (...styles) => { const x = compareContract('chip', own, contract(), { ...ctx, textStyles: styles.map((o) => ({ name: 'Body/md', size: 14, ...o })) }); return [x.rows.filter((y) => y.kind === 'contract:letterSpacing').map((y) => y.ours)[0] ?? null, !!x.skipped['letterSpacing: a styled text\'s, the contract silent']]; }, at = (unit, value, bound = {}) => ({ authored: { letterSpacing: { unit, value } }, bound });
      assert.deepEqual([held(at('PIXELS', 0.28)), held(at('PERCENT', 2)), held(at('PIXELS', 0.5)), held(at('PERCENT', 5)), held(at('PIXELS', 0.5, { letterSpacing: {} })), held({}), held(at('PIXELS', 0.5), at('PIXELS', 0.28))],
        [[null, false], [null, false], [0.5, false], [0.7, false], [null, true], [null, true], [null, true]]); }
    // inside another library's component: its styled text's decoration is that library's to say, unless the instance
    // overrides it here, when it stays a row (derive never states it, so the row is the override's only signal)
    const remote = (ov, fields = ['textDecoration']) => { const s2 = structuredClone(tagged); for (const v of s2.children) { const g = v.children.find((c) => c.name === 'Tag'); g.children[0].style.textDecoration = 'UNDERLINE'; if (ov) g.overrides = [{ id: g.children[0].id, overriddenFields: fields }]; } return s2; };
    const rcx = { ...ctx, components: { ...ctx.components, 'C:7': { key: 'k-tag', name: 'Tag', remote: true } }, mains: () => null };
    const deco = (ov) => compareContract('chip', remote(ov), tc, rcx).rows.filter((x) => x.path === 'tag/name.textDecoration');
    assert.equal(deco(false).length, 0, 'not overridden: left to its library');
    assert.ok(deco(true).length > 0, 'overridden here: a row');
    // an override that touches none of them (its fill's variable swapped) leaves the style's spacing, case and decoration silent
    const fillOnly = compareContract('chip', remote(true, ['fills', 'boundVariables']), tc, rcx).rows.filter((x) => /^tag\/name\.(textDecoration|textCase|letterSpacing)$/.test(x.path));
    assert.deepEqual(fillOnly, [], 'a fill override raises no text-field row');
    // nor does a style swapped, whose new style brings its own (REST lists them beside inheritTextStyleId)
    assert.equal(compareContract('chip', remote(true, ['inheritTextStyleId', 'textDecoration', 'letterSpacing']), tc, rcx).rows.filter((x) => /^tag\/name\.(textDecoration|letterSpacing)$/.test(x.path)).length, 0, 'a style swap raises no text-field row');
  }
  // an instance whose fill the host overrides (its own paint, the style detached) keeps none of its main's fill style
  {
    const red = { r: 1, g: 0, b: 0, a: 1 };
    const box = (v) => ({ id: v.id + 'b', name: 'Box', type: 'INSTANCE', componentId: 'C:6', size: { x: 10, y: 10 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', fills: [{ type: 'SOLID', color: red }], children: [] });
    const set = structuredClone(setNode); for (const v of set.children) v.children.push(box(v));
    const c = contract(); c.anatomy.box = { kind: 'instance', parent: 'root', order: 1, component: 'Box', key: 'k-box', width: 10, height: 10, background: '#ff0000' };
    const main = { contract: 1, component: 'Box', figma: { name: 'Box', key: 'k-box' }, props: {}, anatomy: { root: { kind: 'container', width: 10, height: 10, background: 'rgb(0 0 0 / 0)', fillStyle: 'Clear/Clear' } }, variants: [] };
    const cx = { ...ctx, components: { ...ctx.components, 'C:6': { key: 'k-box', name: 'Box' } }, mains: (key) => (key === 'k-box' ? main : null) };
    assert.deepEqual(compareContract('chip', set, c, cx).rows.filter((x) => x.path === 'box'), [], 'the host\'s paint is the whole fill');
    // and one the host leaves its main's fill keeps the main's style, held
    const c2 = contract(); c2.anatomy.box = { ...c.anatomy.box }; delete c2.anatomy.box.background;
    assert.ok(compareContract('chip', set, c2, cx).rows.some((x) => x.path === 'box' && x.kind === 'contract:fillStyle'), 'the main\'s style, where Figma has none, a row');
  }
  // a part turned a quarter: its words swapped where the contract draws it in a wrapper, as it stands where it is placed
  {
    const turn = (v, abs) => ({ id: v.id + 'q', name: 'Spacer', type: 'LINE', size: { x: 16, y: 0 }, relativeTransform: [[0, -1, 40], [1, 0, 0]], layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FILL', ...(abs && { layoutPositioning: 'ABSOLUTE' }), children: [] });
    const rowsOf = (abs, width, height) => {
      const set = structuredClone(setNode); for (const v of set.children) v.children.push(turn(v, abs));
      const c = contract(); c.anatomy.spacer = { kind: 'graphic', parent: 'root', order: 1, width, height, rotation: -90, ...(abs && { position: 'absolute', absolute: { x: 40, y: 0 } }) };
      return compareContract('chip', set, c, ctx).rows.filter((x) => x.path === 'spacer' && /width|height/.test(x.kind));
    };
    assert.deepEqual(rowsOf(false, 'fill', 0), [], 'drawn in a wrapper: its own axes');
    assert.deepEqual(rowsOf(true, 16, 'fill'), [], 'placed, turned in place: Figma\'s order, its own size');
  }
  // inside a resized instance, a layer its constraints move with the instance's box is held where they put it: its
  // main's place and size moved as each constraint says (scaled, at the far edge, centred, stretched) by how much its
  // parent grew; where the main's parent size is not known (a root that fills), skipped, counted
  {
    const H2 = { min: 'LEFT', max: 'RIGHT', center: 'CENTER', stretch: 'LEFT_RIGHT', scale: 'SCALE' };
    const anim = (v, w, sizing, bar) => ({ id: v.id + 'a', name: 'Anim', type: 'INSTANCE', componentId: 'C:5', size: { x: w, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: sizing, layoutSizingVertical: 'FIXED', clipsContent: true,
      overrides: [{ id: v.id + 'a', overriddenFields: ['width'] }],
      children: [{ id: v.id + 'ab', name: 'Bar', type: 'RECTANGLE', size: { x: bar.w, y: 16 }, relativeTransform: T(bar.x, 0), constraints: { horizontal: H2[bar.c], vertical: 'TOP' } }] });
    const mainOf = (rootW, bar) => ({ contract: 1, component: 'Anim', figma: { name: 'Anim', key: 'k-anim' }, props: {}, anatomy: { root: { kind: 'container', width: rootW, height: 16, overflow: 'hidden' },
      bar: { kind: 'graphic', parent: 'root', order: 0, width: bar.w, height: 16, shape: 'rectangle', constraints: { horizontal: bar.c, vertical: 'min' }, absolute: { x: bar.x, y: 0 } } }, variants: [] });
    const run = ({ rootW = 160, w, sizing = 'FIXED', main, drawn }) => {
      const set = structuredClone(setNode); for (const v of set.children) v.children.push(anim(v, w, sizing, drawn));
      const c = contract(); c.anatomy.anim = { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: sizing === 'HUG' ? 'hug' : w, height: 16 };
      c.anatomy['anim/bar'] = { kind: 'graphic', parent: 'anim', order: 0, shape: 'rectangle' };
      const M = mainOf(rootW, main);
      const r = compareContract('chip', set, c, { ...ctx, components: { ...ctx.components, 'C:5': { key: 'k-anim', name: 'Anim' } }, mains: (key) => (key === 'k-anim' ? M : null) });
      return { rows: r.rows.filter((x) => x.path === 'anim/bar'), skipped: r.skipped["absolute: the main's, moved by its constraints in a resized instance"] || 0 };
    };
    const clean = (r, why) => { assert.deepEqual(r.rows, [], why); assert.equal(r.skipped, 0, why + ': checked, not skipped'); };
    // an instance that stops its main's clip says so (rules.mjs UNCLIPPED): held to Figma's no clip, and a clip there a row;
    // one that says nothing is its main's clip, and Figma's none there a row
    {
      const clipRows = (clips, said) => {
        const set = structuredClone(setNode); for (const v of set.children) { const x = anim(v, 160, 'FIXED', { c: 'min', x: 0, w: 160 }); x.clipsContent = clips; v.children.push(x); }
        const c = contract(); c.anatomy.anim = { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 160, height: 16, ...(said && { overflow: said }) };
        const M = mainOf(160, { c: 'min', x: 0, w: 160 });
        return compareContract('chip', set, c, { ...ctx, components: { ...ctx.components, 'C:5': { key: 'k-anim', name: 'Anim' } }, mains: (key) => (key === 'k-anim' ? M : null) }).rows.filter((x) => x.path === 'anim' && x.kind === 'contract:overflow');
      };
      // covers oracle: clips-content
      assert.deepEqual(clipRows(false, 'visible'), [], 'a clip said stopped, none in Figma: no row');
      assert.ok(clipRows(true, 'visible').length > 0, 'a clip said stopped, Figma clipping: a row');
      assert.deepEqual(clipRows(true, undefined), [], 'nothing said, its main\'s clip, Figma clipping: no row');
      assert.ok(clipRows(false, undefined).length > 0, 'nothing said, its main\'s clip, none in Figma: a row');
    }
    // a layer inside an instance that sets its main's blend back says so (rules.mjs UNBLENDED): held to Figma's none, and a
    // blend there a row; one that says nothing is its main's blend, and Figma's none there a row
    {
      const blendRows = (mode, said) => {
        const set = structuredClone(setNode); for (const v of set.children) { const x = anim(v, 160, 'FIXED', { c: 'min', x: 0, w: 160 }); x.children[0].blendMode = mode; v.children.push(x); }
        const c = contract(); c.anatomy.anim = { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 160, height: 16 };
        c.anatomy['anim/bar'] = { kind: 'graphic', parent: 'anim', order: 0, shape: 'rectangle', ...(said && { blend: said }) };
        const M = mainOf(160, { c: 'min', x: 0, w: 160 }); M.anatomy.bar.blend = 'darken';
        return compareContract('chip', set, c, { ...ctx, components: { ...ctx.components, 'C:5': { key: 'k-anim', name: 'Anim' } }, mains: (key) => (key === 'k-anim' ? M : null) }).rows.filter((x) => x.path === 'anim/bar' && x.kind === 'contract:blend');
      };
      // covers oracle: blend-standard blend-pass-through
      assert.deepEqual(blendRows('PASS_THROUGH', 'none'), [], 'a blend said set back, none in Figma: no row');
      assert.deepEqual(blendRows('NORMAL', 'normal'), [], 'Figma\'s NORMAL, which isolates, said so: no row');
      assert.deepEqual([blendRows('DARKEN', 'none'), blendRows('NORMAL', 'none'), blendRows('PASS_THROUGH', 'normal'), blendRows('DARKEN', 'normal')].map((l) => l.length > 0), [true, true, true, true], 'set back is not isolating, and a blend is neither: a row each');
      assert.deepEqual(blendRows('DARKEN', undefined), [], 'nothing said, its main\'s blend, Figma blending: no row');
      assert.ok(blendRows('PASS_THROUGH', undefined).length > 0, 'nothing said, its main\'s blend, none in Figma: a row');
    }
    clean(run({ w: 80, main: { c: 'scale', x: -160, w: 160 }, drawn: { c: 'scale', x: -80, w: 80 } }), 'scaled with the instance');
    // covers oracle: constraint-scale
    assert.ok(run({ w: 80, main: { c: 'scale', x: -160, w: 160 }, drawn: { c: 'scale', x: -60, w: 80 } }).rows.some((x) => x.kind === 'contract:absolute.x'), 'scaled elsewhere than the constraint puts it: a row');
    assert.ok(run({ w: 80, main: { c: 'scale', x: -160, w: 160 }, drawn: { c: 'scale', x: -80, w: 60 } }).rows.some((x) => x.kind === 'contract:width'), 'scaled to another size: a row');
    clean(run({ w: 80, main: { c: 'max', x: 140, w: 20 }, drawn: { c: 'max', x: 60, w: 20 } }), 'at the far edge, moved with it');
    // covers oracle: constraint-max
    assert.ok(run({ w: 80, main: { c: 'max', x: 140, w: 20 }, drawn: { c: 'max', x: 140, w: 20 } }).rows.some((x) => x.kind === 'contract:absolute.x'), 'not moved with the far edge: a row');
    clean(run({ w: 80, main: { c: 'center', x: 70, w: 20 }, drawn: { c: 'center', x: 30, w: 20 } }), 'centred, moved half as far');
    clean(run({ w: 80, main: { c: 'stretch', x: 10, w: 140 }, drawn: { c: 'stretch', x: 10, w: 60 } }), 'stretched, its size grown with its parent');
    // covers oracle: constraint-stretch
    assert.ok(run({ w: 80, main: { c: 'stretch', x: 10, w: 140 }, drawn: { c: 'stretch', x: 20, w: 60 } }).rows.some((x) => x.kind === 'contract:absolute.x'), 'a stretched layer\'s x, held');
    clean(run({ rootW: 'hug', w: 160, sizing: 'HUG', main: { c: 'scale', x: -160, w: 160 }, drawn: { c: 'scale', x: -160, w: 160 } }), 'a main that hugs, placed hugging: not resized');
    const fill = run({ rootW: 'fill', w: 80, main: { c: 'scale', x: -160, w: 160 }, drawn: { c: 'scale', x: -80, w: 80 } });
    assert.ok(fill.rows.length === 0 && fill.skipped > 0, 'a main that fills: its size unknown, skipped, counted');
    // 2026-12-17 (report 3a6bfe78): a layer turned a quarter is moved by its constraints on its turned box, on the
    // instance's axes (figma-fact:turned-constraints-on-parent-axes): a 60 by 10 bar turned 90 or -90, its turned box 10
    // by 60 at 30, 50 in a 100 by 200 main, in an instance made 150 by 300 stands as Figma's probe drew it: centred across
    // and stretched down, 55, 50 and its own width 160; scaled both ways, 45, 75 and 90 by 15. Its far edges are derive's,
    // by its own sizes. Elsewhere a row; one turned any other way is not predicted, skipped, counted
    const turnedRun = ({ rot, cons, main, own, seen, origin, said = {} }) => {
      const H3 = { min: 'LEFT', max: 'RIGHT', center: 'CENTER', stretch: 'LEFT_RIGHT', scale: 'SCALE' }, V3 = { min: 'TOP', max: 'BOTTOM', center: 'CENTER', stretch: 'TOP_BOTTOM', scale: 'SCALE' };
      const rad = rot * Math.PI / 180, cos = Math.round(Math.cos(rad) * 1e6) / 1e6, sin = Math.round(Math.sin(rad) * 1e6) / 1e6;
      const set = structuredClone(setNode);
      for (const v of set.children) v.children.push({ id: v.id + 'a', name: 'Anim', type: 'INSTANCE', componentId: 'C:5', size: { x: 150, y: 300 }, relativeTransform: T(40, 8), absoluteBoundingBox: { x: 1000, y: 1000, width: 150, height: 300 }, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED',
        overrides: [{ id: v.id + 'a', overriddenFields: ['width', 'height'] }],
        children: [{ id: v.id + 'ab', name: 'Bar', type: 'RECTANGLE', size: { x: own[0], y: own[1] }, relativeTransform: [[cos, sin, origin[0]], [-sin, cos, origin[1]]], absoluteBoundingBox: { x: 1000 + seen[0], y: 1000 + seen[1], width: seen[2], height: seen[3] }, constraints: { horizontal: H3[cons.horizontal], vertical: V3[cons.vertical] } }] });
      const c = contract(); c.anatomy.anim = { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 150, height: 300 }; c.anatomy['anim/bar'] = { kind: 'graphic', parent: 'anim', order: 0, shape: 'rectangle', ...said };
      const M = { contract: 1, component: 'Anim', figma: { name: 'Anim', key: 'k-anim' }, props: {}, anatomy: { root: { kind: 'container', width: 100, height: 200 }, bar: { kind: 'graphic', parent: 'root', order: 0, width: 60, height: 10, rotation: rot, shape: 'rectangle', constraints: cons, absolute: main } }, variants: [] };
      const r = compareContract('chip', set, c, { ...ctx, components: { ...ctx.components, 'C:5': { key: 'k-anim', name: 'Anim' } }, mains: (key) => (key === 'k-anim' ? M : null) });
      return { rows: r.rows.filter((x) => x.path === 'anim/bar' && /absolute|width|height/.test(x.kind)), skipped: r.skipped["absolute: the main's, moved by its constraints in a resized instance"] || 0 };
    };
    // (centred across and stretched down: derive's far edges, end 100 - 30 - 60, bottom 200 - 50 - 10)
    const cs = { horizontal: 'center', vertical: 'stretch' }, csMain = { x: 30, y: 50, end: 10, bottom: 140 };
    // covers oracle: rotation constraint-center constraint-stretch constraint-scale
    clean(turnedRun({ rot: 90, cons: cs, main: csMain, own: [160, 10], seen: [55, 50, 10, 160], origin: [55, 210] }), 'turned 90, centred across and stretched down: its turned box moved and grown');
    clean(turnedRun({ rot: -90, cons: cs, main: csMain, own: [160, 10], seen: [55, 50, 10, 160], origin: [65, 50] }), 'turned -90, the same');
    clean(turnedRun({ rot: 90, cons: { horizontal: 'scale', vertical: 'scale' }, main: { x: 30, y: 50 }, own: [90, 15], seen: [45, 75, 15, 90], origin: [45, 165] }), 'turned 90, scaled both ways: its turned box scaled');
    clean(turnedRun({ rot: 90, cons: { horizontal: 'max', vertical: 'max' }, main: { x: 30, y: 50, end: 10, bottom: 140 }, own: [60, 10], seen: [80, 150, 10, 60], origin: [80, 210] }), 'turned 90, at both far edges: moved by the growth');
    // (pinned at the near edge across, stretched down: its far edge across, where the main states one, moves by the
    // growth, and back by its own grown length, 150 - 30 - 160; and its own length the host states, held as said, its
    // far edges by it)
    clean(turnedRun({ rot: 90, cons: { horizontal: 'min', vertical: 'stretch' }, main: csMain, own: [160, 10], seen: [30, 50, 10, 160], origin: [30, 210] }), 'turned 90, pinned left and stretched down: its far edge across by the growth and its length');
    clean(turnedRun({ rot: 90, cons: cs, main: csMain, own: [160, 10], seen: [55, 50, 10, 160], origin: [55, 210], said: { width: 160 } }), 'turned 90, its length the host states: its far edges by it');
    const off = turnedRun({ rot: 90, cons: cs, main: csMain, own: [110, 10], seen: [55, 50, 10, 110], origin: [55, 160] });
    assert.ok(off.rows.some((x) => /width|absolute/.test(x.kind)), 'turned, its own length grown on its own axis (as an unturned layer\'s would): a row');
    const slant = turnedRun({ rot: 45, cons: cs, main: csMain, own: [60, 10], seen: [55, 50, 50, 50], origin: [55, 50] });
    assert.ok(slant.skipped > 0, 'turned any other way: skipped, counted');
  }
  // the same, on the vertical axis; through a stretched frame whose size its main says by its edges alone; and a size an
  // instance around the layer, an outer one too, lists as overridden: a stated value, held as said, never predicted
  {
    const cx2 = (M, W) => ({ ...ctx, components: { ...ctx.components, 'C:5': { key: 'k-anim', name: 'Anim' }, 'C:7': { key: 'k-wrap', name: 'Wrap' } }, mains: (key) => (key === 'k-anim' ? M : key === 'k-wrap' ? W : null) });
    const W = { contract: 1, component: 'Wrap', figma: { name: 'Wrap', key: 'k-wrap' }, props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 }, anim: { kind: 'instance', parent: 'root', order: 0, component: 'Anim', key: 'k-anim', width: 160, height: 16 } }, variants: [] };
    const run = ({ M, inst, parts, wrap = null }) => {
      const set = structuredClone(setNode);
      for (const v of set.children) { const a = inst(v); v.children.push(wrap ? { id: v.id + 'w', name: 'Wrap', type: 'INSTANCE', componentId: 'C:7', size: a.size, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', overrides: wrap(v), children: [{ ...a, relativeTransform: T(0, 0) }] } : a); }
      const c = contract(); const pre = wrap ? 'wrap/' : '';
      if (wrap) c.anatomy.wrap = { kind: 'instance', parent: 'root', order: 1, component: 'Wrap', key: 'k-wrap', width: inst({ id: 'x' }).size.x, height: inst({ id: 'x' }).size.y };
      for (const [k, e] of Object.entries(parts)) c.anatomy[pre + k] = { ...e, parent: e.parent === 'root' ? (wrap ? 'wrap' : 'root') : pre + e.parent };
      return compareContract('chip', set, c, cx2(M, W)).rows.filter((x) => x.path.startsWith(pre + 'anim/'));
    };
    // vertical: at the bottom edge of a box 16 tall drawn 8 tall, moved up by 8
    const Mv = { contract: 1, component: 'Anim', figma: { name: 'Anim', key: 'k-anim' }, props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 }, bar: { kind: 'graphic', parent: 'root', order: 0, width: 160, height: 4, shape: 'rectangle', constraints: { horizontal: 'min', vertical: 'max' }, absolute: { x: 0, y: 12 } } }, variants: [] };
    const vInst = (y) => (v) => ({ id: v.id + 'a', name: 'Anim', type: 'INSTANCE', componentId: 'C:5', size: { x: 160, y: 8 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', overrides: [{ id: v.id + 'a', overriddenFields: ['height'] }],
      children: [{ id: v.id + 'ab', name: 'Bar', type: 'RECTANGLE', size: { x: 160, y: 4 }, relativeTransform: T(0, y), constraints: { horizontal: 'LEFT', vertical: 'BOTTOM' } }] });
    const vParts = { anim: { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 160, height: 8 }, 'anim/bar': { kind: 'graphic', parent: 'anim', order: 0, shape: 'rectangle' } };
    assert.deepEqual(run({ M: Mv, inst: vInst(4), parts: vParts }), [], 'vertical: at the bottom edge, moved with it');
    assert.ok(run({ M: Mv, inst: vInst(12), parts: vParts }).some((x) => x.kind === 'contract:absolute.y'), 'vertical: left at the main\'s y, a row');
    // nested: a box stretched 10 in from each side (no width of its own), its bar at its far edge
    const Mn = { contract: 1, component: 'Anim', figma: { name: 'Anim', key: 'k-anim' }, props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 },
      box: { kind: 'container', parent: 'root', order: 0, height: 16, constraints: { horizontal: 'stretch', vertical: 'min' }, absolute: { x: 10, y: 0, end: 10 } },
      'box/bar': { kind: 'graphic', parent: 'box', order: 0, width: 20, height: 16, shape: 'rectangle', constraints: { horizontal: 'max', vertical: 'min' }, absolute: { x: 120, y: 0 } } }, variants: [] };
    const nInst = (bx) => (v) => ({ id: v.id + 'a', name: 'Anim', type: 'INSTANCE', componentId: 'C:5', size: { x: 80, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', overrides: [{ id: v.id + 'a', overriddenFields: ['width'] }],
      children: [{ id: v.id + 'ab', name: 'Box', type: 'FRAME', size: { x: 60, y: 16 }, relativeTransform: T(10, 0), constraints: { horizontal: 'LEFT_RIGHT', vertical: 'TOP' },
        children: [{ id: v.id + 'abc', name: 'Bar', type: 'RECTANGLE', size: { x: 20, y: 16 }, relativeTransform: T(bx, 0), constraints: { horizontal: 'RIGHT', vertical: 'TOP' } }] }] });
    const nParts = { anim: { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 80, height: 16 }, 'anim/box': { kind: 'container', parent: 'anim', order: 0 }, 'anim/box/bar': { kind: 'graphic', parent: 'anim/box', order: 0, shape: 'rectangle' } };
    assert.deepEqual(run({ M: Mn, inst: nInst(40), parts: nParts }).filter((x) => x.path === 'anim/box/bar'), [], 'nested: the box\'s size its main says by its edges, the bar moved with its far edge');
    assert.ok(run({ M: Mn, inst: nInst(120), parts: nParts }).some((x) => x.path === 'anim/box/bar' && x.kind === 'contract:absolute.x'), 'nested: left at the main\'s x, a row');
    // listed: the bar drawn 50 wide where scaling would make it 80, its width listed as overridden (on the instance, or on
    // an instance around it): the main's width compared, never the prediction; the host saying 50 holds it
    const Ms = { contract: 1, component: 'Anim', figma: { name: 'Anim', key: 'k-anim' }, props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 }, bar: { kind: 'graphic', parent: 'root', order: 0, width: 160, height: 16, shape: 'rectangle', constraints: { horizontal: 'scale', vertical: 'min' }, absolute: { x: 0, y: 0 } } }, variants: [] };
    const sInst = (own) => (v) => ({ id: v.id + 'a', name: 'Anim', type: 'INSTANCE', componentId: 'C:5', size: { x: 80, y: 16 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', overrides: [{ id: v.id + 'a', overriddenFields: ['width'] }, ...(own ? [{ id: v.id + 'ab', overriddenFields: ['width'] }] : [])],
      children: [{ id: v.id + 'ab', name: 'Bar', type: 'RECTANGLE', size: { x: 50, y: 16 }, relativeTransform: T(0, 0), constraints: { horizontal: 'SCALE', vertical: 'TOP' } }] });
    const sParts = (w) => ({ anim: { kind: 'instance', parent: 'root', order: 1, component: 'Anim', key: 'k-anim', width: 80, height: 16 }, 'anim/bar': { kind: 'graphic', parent: 'anim', order: 0, shape: 'rectangle', ...(w && { width: w }) } });
    const width = (rows) => rows.find((x) => x.kind === 'contract:width');
    assert.equal((width(run({ M: Ms, inst: sInst(false), parts: sParts() })) || {}).ours, 80, 'unlisted: the scaled width predicted');
    assert.equal((width(run({ M: Ms, inst: sInst(true), parts: sParts() })) || {}).ours, 160, 'listed on the instance: the main\'s width, as said');
    assert.equal((width(run({ M: Ms, inst: sInst(false), parts: sParts(), wrap: (v) => [{ id: v.id + 'ab', overriddenFields: ['width'] }] })) || {}).ours, 160, 'listed on an instance around it: the main\'s width, as said');
    assert.equal(width(run({ M: Ms, inst: sInst(true), parts: sParts(50) })), undefined, 'listed and said by the host: held');
  }
  // an instance that clears its main's colour style or stroke says `none`: held to Figma's having neither
  {
    const box = (v, strokes) => ({ id: v.id + 'b', name: 'Box', type: 'INSTANCE', componentId: 'C:6', size: { x: 10, y: 10 }, relativeTransform: T(40, 8), layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', fills: [], strokes, strokeWeight: 1, children: [] });
    const main = { contract: 1, component: 'Box', figma: { name: 'Box', key: 'k-box' }, props: {}, anatomy: { root: { kind: 'container', width: 10, height: 10, fillStyle: 'Clear/Clear', border: { color: '#000000', width: 1 } } }, variants: [] };
    const cx = { ...ctx, components: { ...ctx.components, 'C:6': { key: 'k-box', name: 'Box' } }, mains: (key) => (key === 'k-box' ? main : null) };
    const run = (strokes) => { const set = structuredClone(setNode); for (const v of set.children) v.children.push(box(v, strokes)); const c = contract(); c.anatomy.box = { kind: 'instance', parent: 'root', order: 1, component: 'Box', key: 'k-box', width: 10, height: 10, fillStyle: 'none', border: 'none' }; return compareContract('chip', set, c, cx).rows.filter((x) => x.path === 'box'); };
    // covers oracle: instance-cleared
    assert.deepEqual(run([]), [], 'cleared in Figma, said cleared: no row');
    assert.ok(run([{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }]).some((x) => x.kind === 'contract:border'), 'a stroke Figma draws, said cleared: a row');
  }
  // the walk keeps an instance's first eight overrides, then a style's alone is left out: REST's list is cut the same way
  {
    const fields = [['inheritFillStyleId'], ['fills', 'inheritFillStyleId'], ['inheritFillStyleId'], ['fills'], ['inheritFillStyleId'], ['fills'], ['inheritFillStyleId'], ['inheritFillStyleId'], ['fills'], ['fills']];
    const set = structuredClone(setNode);
    for (const v of set.children) v.children.push({ id: v.id + 'i', name: 'Icon', type: 'INSTANCE', componentId: 'C:9', size: { x: 16, y: 16 }, relativeTransform: T(40, 8), overrides: fields.map((f, i) => ({ id: `${v.id}i;${i}`, overriddenFields: f })), children: [] });
    const s = storedFull();
    for (const v of s.variants) v.children.push({ name: 'Icon', type: 'INSTANCE', overrides: fields.slice(0, 8).map((f) => f.map((x) => x.replace('inheritFillStyleId', 'fillStyleId')).join(',')), children: [] });
    // covers oracle: instance-overrides
    assert.deepEqual(compareSpec('chip', set, s, ctx).rows.filter((x) => x.kind === 'spec:overrides'), [], 'three of the first eight, not four of ten');
    // an effect style's override is REST's `effects` where the plugin API says effectStyleId
    for (const v of set.children) v.children.at(-1).overrides[0].overriddenFields = ['effects', 'inheritFillStyleId'];
    for (const v of s.variants) v.children.at(-1).overrides[0] = 'effectStyleId,fillStyleId';
    assert.deepEqual(compareSpec('chip', set, s, ctx).rows.filter((x) => x.kind === 'spec:overrides'), [], 'one override, named two ways');
    // and a stroke style's, REST's `strokes`
    for (const v of set.children) v.children.at(-1).overrides[2].overriddenFields = ['strokes'];
    for (const v of s.variants) v.children.at(-1).overrides[2] = 'strokeStyleId';
    assert.deepEqual(compareSpec('chip', set, s, ctx).rows.filter((x) => x.kind === 'spec:overrides'), [], 'a stroke style\'s, named two ways');
  }
  // the counts: a component nothing was checked on is not checked, never a match
  const R = (checked, rows = [], skipped = {}) => ({ rows, checked, skipped });
  const rep = report('lib', [
    { component: 'chip', spec: R(10), contract: R(5) },
    { component: 'other', spec: R(10, [{ kind: 'spec:gap', against: 'spec', component: 'other' }]), contract: R(5) },
    { component: 'empty', spec: R(0, [], { 'textStyle of mixed text': 2 }), contract: R(0) },
    { component: 'gone', missing: true },
    { component: 'unsaid', spec: R(4), contract: R(3, [{ kind: 'contract:not stated', against: 'contract', component: 'unsaid' }, { kind: 'contract:not stated', against: 'contract', component: 'unsaid' }]) },
  ]);
  assert.deepEqual(rep.spec, { matched: 2, differing: 1, notStated: 0, notChecked: 2, checked: 24, skipped: 2, differences: 1, unstated: 0 });
  // "not stated" is its own column: a component with only those is neither a match nor a difference
  assert.deepEqual(rep.contract, { matched: 2, differing: 0, notStated: 1, notChecked: 2, checked: 13, skipped: 0, differences: 0, unstated: 2 });
  assert.deepEqual([rep.components, rep.unread, rep.both], [5, 1, 1]);
  assert.equal(rep.top[0].kind, 'spec:gap');
  assert.ok(!rep.top.some((k) => k.kind === 'contract:not stated'), 'the top kinds are differences only');
  assert.ok(resolve(compact(storedFull())).variants.length === 2);
}

/* ---- two readings of REST's that faked differences, each on a real layer's fields as the cache holds them */
{
  // REST leaves individualStrokeWeights out when the four sides are equal; their bindings are still per side
  const ring = { type: 'INSTANCE', name: 'Focus ring', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), strokes: [{ blendMode: 'NORMAL', type: 'SOLID', color: { r: 0.2745, g: 0.5333, b: 0.9255, a: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:c' } } }], strokeWeight: 2, strokeAlign: 'OUTSIDE',
    boundVariables: { individualStrokeWeights: { BORDER_TOP_WEIGHT: { type: 'VARIABLE_ALIAS', id: 'VariableID:w' }, BORDER_BOTTOM_WEIGHT: { type: 'VARIABLE_ALIAS', id: 'VariableID:w' }, BORDER_LEFT_WEIGHT: { type: 'VARIABLE_ALIAS', id: 'VariableID:w' }, BORDER_RIGHT_WEIGHT: { type: 'VARIABLE_ALIAS', id: 'VariableID:w' } }, strokes: [{ type: 'VARIABLE_ALIAS', id: 'VariableID:c' }] } };
  // covers oracle: stroke-per-side var-float
  assert.deepEqual(restPart(ring, null, ctx, {}).border.width, [BOUND, BOUND, BOUND, BOUND], 'four sides bound, the weights unsaid because equal');
  // a weight with no paint draws no stroke (derive's normalForm says none): bound sides and no paint are no border
  assert.equal(restPart({ ...ring, strokes: [] }, null, ctx, {}).border, undefined, 'no paint, no border');
  // the plugin API's `textStyleId` override is REST's `inheritTextStyleId,text`: an entry still, so the counts agree
  const inst = (overrides) => ({ id: 'i', name: 'Item', type: 'INSTANCE', componentId: 'C:9', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), overrides, children: [] });
  const host = { id: 'h', name: 'Host', type: 'COMPONENT', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), children: [inst([{ id: 'i', overriddenFields: ['height', 'width'] }, { id: 'I;t', overriddenFields: ['inheritTextStyleId', 'text'] }])] };
  const stored = (ov) => ({ name: 'Host', id: 'h', key: 'kh', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', w: 10, h: 10, children: [{ ...restWalk(host.children[0], ctx, 1, host), overrides: ov }] }] });
  const ovRows = (ov) => compareSpec('host', host, stored(ov), ctx).rows.filter((x) => x.kind === 'spec:overrides');
  assert.deepEqual(ovRows(['height,width', 'textStyleId']), [], 'one text-style override each side');
  assert.equal(ovRows(['textStyleId']).length, 1, 'a layer overridden in Figma and not in the walk is still a row');
  // a style-only override the plugin lists and REST does not (a stroke style's) fakes no row
  const host2 = structuredClone(host); host2.children[0].overrides = [{ id: 'i', overriddenFields: ['height', 'width'] }];
  assert.deepEqual(compareSpec('host', host2, stored(['height,width', 'strokeStyleId']), ctx).rows.filter((x) => x.kind === 'spec:overrides'), [], 'a plugin-only strokeStyleId');
  // REST's `text` is always beside inheritTextStyleId: the text style's, wherever the entry has other styles too
  const host3 = structuredClone(host); host3.children[0].overrides[1].overriddenFields = ['inheritFillStyleId', 'inheritTextStyleId', 'text'];
  assert.deepEqual(compareSpec('host', host3, stored(['height,width', 'fillStyleId,textStyleId']), ctx).rows.filter((x) => x.kind === 'spec:overrides'), [], 'a fill and a text style, named two ways');
}

/* ---- one real pair: a small component as Figma's REST and the snapshot gave it (names of its library scrubbed) */
{
  const F = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixtures', 'oracle-figma');
  const rest = JSON.parse(fs.readFileSync(path.join(F, 'rest.json'), 'utf8'));
  const stored = JSON.parse(fs.readFileSync(path.join(F, 'figma.json'), 'utf8'));
  const con = JSON.parse(fs.readFileSync(path.join(F, 'contract.json'), 'utf8'));
  const rctx = { styles: rest.styles, components: rest.components, componentSets: rest.componentSets };
  const s = compareSpec('real', rest.document, resolve(stored), rctx);
  assert.deepEqual(s.rows, [], 'the walk read this component as Figma says it');
  assert.ok(s.checked > 50, `its fields checked (${s.checked})`);
  const c = compareContract('real', rest.document, con, rctx);
  assert.ok(c.checked > 20, `the contract's fields checked (${c.checked})`);
  assert.deepEqual(c.rows.filter((x) => x.kind === 'contract:part' || x.kind === 'contract:ambiguous'), [], 'every part found in Figma\'s own tree');
  // and a real value changed is a real row
  const changed = structuredClone(rest); changed.document.children[0].paddingLeft = (changed.document.children[0].paddingLeft || 0) + 3;
  // covers oracle: padding
  assert.ok(compareSpec('real', changed.document, resolve(stored), rctx).rows.some((x) => x.kind === 'spec:pad'));
}

/* ---- the fetch: one at a time, a 429 waits, the token in the header and nowhere else, four failures stop it */
{
  const token = 'figd_secret_token_value';
  const seen = [], logs = [], waits = [];
  let n = 0;
  const fake = async (url, init) => { seen.push([url, init.headers['X-Figma-Token']]); n++; return n === 1 ? { status: 429, headers: { get: (h) => (h === 'retry-after' ? '3' : null) }, json: async () => ({ err: 'Rate limit' }) } : { status: 200, json: async () => ({ ok: true }) }; };
  const get = client(token, { interval: 0, fetch: fake, sleep: async (ms) => { waits.push(ms); }, log: (s) => logs.push(s) });
  assert.deepEqual(await get('/v1/files/K/nodes?ids=1'), { ok: true });
  assert.deepEqual(waits, [3500], 'a 429 waits its Retry-After, by the shared rule (half a second over)');
  const told = (h) => client(token, { interval: 0, fetch: async () => ({ status: 429, headers: { get: (k) => (k === 'retry-after' ? h : null) }, json: async () => ({ err: 'Rate limit' }) }), sleep: async (ms) => { waits.push(ms); }, log: (s) => logs.push(s) });
  waits.length = 0;
  await assert.rejects(told(null)('/v1/x?ids=1'), /429 reading \/v1\/x: rate limited; Figma gave no Retry-After/, 'none: said, never guessed as 60 s');
  await assert.rejects(told('0x10')('/v1/x'), /an unreadable Retry-After \(0x10\)/);
  await assert.rejects(told('86400')('/v1/x'), /Figma asks for 24 h/, 'days: said, never waited ten minutes four times');
  assert.deepEqual(waits, [], 'none of them waited');
  logs.length = 0;
  await assert.rejects(told('86400')('/v1/y'), /24 h/);
  assert.ok(/\/v1\/y answered 429 .*Figma asks for 24 h/.test(logs.join('\n')), 'a 429 not waited is logged before the throw');
  let m = 0;
  const html = client(token, { interval: 0, fetch: async () => (m++ ? { status: 200, json: async () => ({ ok: 1 }) } : { status: 429, headers: { get: (h) => (h === 'retry-after' ? '4' : null) }, json: async () => { throw new SyntaxError('Unexpected token <'); } }), sleep: async (ms) => { waits.push(ms); } });
  assert.deepEqual(await html('/v1/z'), { ok: 1 }); assert.deepEqual(waits, [4500], 'a 429 with a body that is not JSON keeps its Retry-After');
  waits.length = 0;
  let k = 0;
  const ten = client(token, { interval: 0, fetch: async () => (k++ ? { status: 200, json: async () => ({ ok: true }) } : { status: 429, headers: { get: (h) => (h === 'retry-after' ? '600' : null) }, json: async () => ({}) }), sleep: async (ms) => { waits.push(ms); } });
  assert.deepEqual(await ten('/v1/x'), { ok: true }); assert.deepEqual(waits, [600500], 'up to ten minutes waited: the crawl runs unattended');
  assert.ok(seen.every(([u, t]) => u.startsWith('https://api.figma.com/') && t === token));
  assert.ok(!logs.join(' ').includes(token), 'the token is never logged');
  const bad = client(token, { interval: 0, fetch: async () => { throw new Error('down'); }, sleep: async () => {}, log: (s) => logs.push(s) });
  await assert.rejects(bad('/v1/x'), (e) => !e.message.includes(token), 'four failures throw, the token unsaid');
  const forbidden = client(token, { interval: 0, fetch: async () => ({ status: 403, json: async () => ({ message: 'Invalid scope' }) }), sleep: async () => {} });
  await assert.rejects(forbidden('/v1/x'), /403/, 'a 403 is not retried');
}
{
  // versionAt: the first version saved at or after the snapshot, compared as dates; never pinned (no version is stored)
  const pages = { versions: [{ id: 'v3', created_at: '2026-11-24T12:00:00Z' }, { id: 'v2', created_at: '2026-11-24T09:00:00Z' }, { id: 'v1', created_at: '2026-11-24T08:00:00Z' }] };
  assert.deepEqual(await versionAt(async () => pages, 'K', '2026-11-24T08:30:00Z'), { id: 'v2', at: '2026-11-24T09:00:00Z', pinned: false });
  assert.equal(await versionAt(async () => pages, 'K', '2026-11-24T13:00:00Z'), null, 'none since: the file as it is');
  assert.equal(await versionAt(async () => pages, 'K', null), null, 'no snapshot time: the file as it is');
  // as dates: a version saved at 08:26:13 is before a snapshot at 08:26:13.582, which a string comparison says it is not
  const close = { versions: [{ id: 'b', created_at: '2026-11-24T09:00:00Z' }, { id: 'a', created_at: '2026-11-24T08:26:13Z' }] };
  assert.equal((await versionAt(async () => close, 'K', '2026-11-24T08:26:13.582Z')).id, 'b');
  // pages followed until a version older than the snapshot is met
  const pagesAsked = [];
  const paged = async (p) => { pagesAsked.push(p); return p.includes('before=') ? { versions: [{ id: 'v1', created_at: '2026-11-24T08:00:00Z' }] } : { versions: [{ id: 'v3', created_at: '2026-11-24T12:00:00Z' }, { id: 'v2', created_at: '2026-11-24T09:00:00Z' }], pagination: { next_page: 'https://api.figma.com/v1/files/K/versions?page_size=50&before=2' } }; };
  assert.equal((await versionAt(paged, 'K', '2026-11-24T08:30:00Z')).id, 'v2');
  assert.equal(pagesAsked.length, 2, 'the second page read');
  // a next page off Figma's host is never followed (the token goes to Figma only)
  const off = async () => ({ versions: [{ id: 'v2', created_at: '2026-11-24T09:00:00Z' }], pagination: { next_page: 'https://elsewhere.example/v' } });
  assert.equal((await versionAt(off, 'K', '2026-11-24T08:30:00Z')).id, 'v2');
  // each result says which version it read and that it is unpinned
  assert.match(readAt({ id: 'v2', at: '2026-11-24T09:00:00Z', pinned: false }, '2026-11-24T08:30:00Z'), /read at v2, 2026-11-24T09:00:00Z.*unpinned: may include later edits/);
  assert.match(readAt(null, '2026-11-24T08:30:00Z'), /read at latest.*unpinned: may include later edits/);
  // the version the router recorded when the snapshot arrived: the snapshot is at or after it, and said so
  const pin = recordedOf({ sources: { K: { at: '2026-11-24', atOrAfter: { id: 'v7', at: '2026-11-24T08:20:00Z' } } } }, 'K');
  assert.deepEqual(pin, { id: 'v7', at: '2026-11-24T08:20:00Z', atOrAfter: true });
  assert.equal(recordedOf({ sources: { K: { at: '2026-11-24' } } }, 'K'), null, 'an older snapshot records none: unpinned');
  assert.equal(recordedOf(undefined, 'K'), null);
  const said = readAt(pin, '2026-11-24T08:30:00Z');
  assert.match(said, /read at v7, 2026-11-24T08:20:00Z; the snapshot is at or after v7$/);
  assert.ok(!/pinned/.test(said), 'never "pinned": the snapshot may hold edits after the version');
  // fetchSets: batched, cached by file and version, read back without a request
  const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-figma-'));
  const asked = [];
  const get = async (p) => { asked.push(p); const ids = decodeURIComponent(/ids=([^&]+)/.exec(p)[1]).split(','); return { version: 'v2', nodes: Object.fromEntries(ids.map((id) => [id, { document: { id, type: 'COMPONENT_SET', children: [{ fillGeometry: [1] }] }, components: {}, componentSets: {}, styles: {} }])) }; };
  const sets = [{ id: '1:1', count: 100 }, { id: '1:2', count: 100 }, { id: '1:3', count: 1 }];
  const got = await fetchSets(get, 'K', sets, { version: 'v2', cache });
  assert.equal(asked.length, 2, 'batched under the variants bound');
  assert.ok(asked.every((p) => p.includes('version=v2') && p.includes('geometry=paths')));
  assert.equal(got['1:1'].document.children[0].fillGeometry, undefined, 'geometry stripped before it is kept');
  const again = await fetchSets(async () => { throw new Error('no request'); }, 'K', sets, { version: 'v2', cache });
  assert.deepEqual(Object.keys(again).sort(), ['1:1', '1:2', '1:3']);
  assert.ok(fs.existsSync(path.join(cache, 'K', 'v2')), 'keyed by file and version');
  for (const f of fs.readdirSync(path.join(cache, 'K', 'v2'))) assert.ok(!fs.readFileSync(path.join(cache, 'K', 'v2', f), 'utf8').includes('figd_'), 'no token in the cache');
  fs.rmSync(cache, { recursive: true, force: true });
}
// a layer centred in a resized instance moves by the frame's middle's move, each middle rounded to whole px half up, its far
// edge by the rest (figma-fact:centre-follows-rounded-middle: 134 and 133 in a 379 main, -16 and -16 in an 80 instance)
{ const { constrained } = await import('./oracle-figma.mjs');
  const q = { size: { x: 80, y: 40 } }, n = { constraints: { horizontal: 'CENTER', vertical: 'TOP' }, layoutPositioning: 'ABSOLUTE' };
  const x = { byNode: new Map([[n, 'text']]), flat: { root: { width: 379, height: 40 }, text: { parent: 'root', width: 112, absolute: { x: 134, end: 133, y: 0 } } } };
  const got = constrained(n, q, { q, x }, {});
  assert.ok(got && got.at.absolute.x === -16 && got.at.absolute.end === -16, `a centred layer in a resized instance follows the rounded middle: ${JSON.stringify(got)}`);
  console.log('ok a centred layer in a resized instance follows the rounded middle'); }
// a group states no constraint of its own (REST gives it TOP and LEFT): its children's one word is its own, so it scales with
// them in a resized instance (12 of its main's 16: 4.97 is drawn at 3.73)
{ const { constrained } = await import('./oracle-figma.mjs');
  const kid = (horizontal, vertical = horizontal) => ({ type: 'VECTOR', constraints: { horizontal, vertical } });
  const at = (children) => { const q = { size: { x: 12, y: 12 } }, n = { type: 'GROUP', constraints: { horizontal: 'LEFT', vertical: 'TOP' }, children };
    const x = { byNode: new Map([[n, 'icon']]), flat: { root: { width: 16, height: 16 }, icon: { parent: 'root', width: 8, height: 8, absolute: { x: 2, y: 4.969727 } } } }, got = constrained(n, q, { q, x }, {});
    return got && got.at.absolute ? [got.at.absolute.x, got.at.absolute.y, got.at.width] : null; };
  assert.deepEqual(at([kid('SCALE'), kid('SCALE')]), [1.5, 3.73, 6], 'a group of scaled layers scales');
  assert.deepEqual(at([{ type: 'GROUP', constraints: { horizontal: 'LEFT', vertical: 'TOP' }, children: [kid('SCALE')] }]), [1.5, 3.73, 6], 'a group in a group, by its own children');
  const gap = (children) => { const q = { size: { x: 12, y: 12 } }, n = { type: 'GROUP', constraints: { horizontal: 'LEFT', vertical: 'TOP' }, children };
    const got = constrained(n, q, { q, x: { byNode: new Map([[n, 'icon']]), flat: { root: { width: 16, height: 16 }, icon: { parent: 'root', width: 8, height: 8, absolute: { x: 2, y: 4 } } } } }, {}); return [got.at, got.mixed]; };
  { const q = { size: { x: 32, y: 32 } }, n = { type: 'BOOLEAN_OPERATION', constraints: { horizontal: 'CENTER', vertical: 'CENTER' }, children: [kid('SCALE'), { type: 'GROUP', constraints: { horizontal: 'LEFT', vertical: 'TOP' }, children: [kid('SCALE')] }] };
    const got = constrained(n, q, { q, x: { byNode: new Map([[n, 'icon']]), flat: { root: { width: 16, height: 16 }, icon: { parent: 'root', width: 11.33, height: 8, absolute: { x: 2, y: 4 } } } } }, {});
    assert.deepEqual([got.at.absolute.x, got.at.absolute.y, got.at.width], [4, 8, 22.66], 'a boolean operation by the layers it joins, never by the CENTER REST says of it'); }
  assert.equal(at([kid('SCALE'), kid('LEFT', 'TOP')]), null, 'children of two words give their group none');
  assert.deepEqual(gap([kid('SCALE'), kid('LEFT', 'TOP')]), [{}, ['absolute.x', 'absolute.end', 'width', 'absolute.y', 'absolute.bottom', 'height']], 'a group no one word moves is a said gap, never held at its main\'s place');
  assert.deepEqual(gap([kid('SCALE', 'TOP'), kid('SCALE', 'BOTTOM')]), [{ absolute: { x: 1.5, y: 4 }, width: 6 }, ['absolute.y', 'absolute.bottom', 'height']], 'each axis by its own word');
  assert.deepEqual(gap([kid('LEFT_RIGHT', 'TOP'), kid('LEFT_RIGHT', 'TOP')])[0], { width: 4 }, 'stretched layers grow their group by the frame\'s change');
  console.log('ok a group in a resized instance is placed by its children\'s constraints'); }
/* ---- the capabilities, a row each: a layer as REST states it, and the words of the walk that are held against it -------- */
{
  const bare = { styles: { 'S:9': { name: 'Raised' } }, components: {}, componentSets: {} };
  const solid = (r) => ({ type: 'SOLID', color: { r, g: 0, b: 0, a: 1 } });
  const across = (stops) => ({ type: 'GRADIENT_LINEAR', gradientHandlePositions: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }, { x: 0, y: 1 }], gradientStops: stops });
  const red = { r: 1, g: 0, b: 0, a: 1 }, black = { r: 0, g: 0, b: 0, a: 1 };
  const auto = (o) => ({ layoutMode: 'HORIZONTAL', ...o }), text = (style, o) => ({ type: 'TEXT', characters: 'Save', style: { fontFamily: 'Inter', fontStyle: 'Regular', fontWeight: 400, fontSize: 20, ...style }, ...o });
  const lined = (o) => ({ strokes: [solid(1)], strokeWeight: 2, strokeAlign: 'CENTER', ...o });
  const shadow = { type: 'DROP_SHADOW', visible: true, radius: 2, offset: { x: 0, y: 1 }, color: black };
  // [the capability, the layer in REST's JSON (its keys and values: https://github.com/figma/rest-api-spec/blob/af027cd20aca8326a41115e4d15bbdf875158e81/openapi/openapi.yaml),
  // what it is as the plugin API names it (the address the capability's entry in capabilities.json gives, each row held to have one), what the walk stored where it says the same in other words]
  const rows = [
    ['auto-layout-frame', auto(), { layout: 'HORIZONTAL' }],
    ['main-align-start-center-end', auto({ primaryAxisAlignItems: 'MIN' }), { align: 'MIN/MIN' }],
    ['main-align-start-center-end', auto({ primaryAxisAlignItems: 'CENTER' }), { align: 'CENTER/MIN' }],
    ['main-align-start-center-end', auto({ primaryAxisAlignItems: 'MAX' }), { align: 'MAX/MIN' }],
    ['cross-align-baseline', auto({ counterAxisAlignItems: 'BASELINE' }), { align: 'MIN/BASELINE' }],
    ['wrap', auto({ layoutWrap: 'WRAP' }), { wrap: true }],
    ['wrap', auto({ layoutWrap: 'NO_WRAP' }), { wrap: false }],
    ['counter-axis-spacing', auto({ layoutWrap: 'WRAP', itemSpacing: 4, counterAxisSpacing: 12 }), { gap: 4, crossGap: 12 }],
    ['reverse-z-index', auto({ itemReverseZIndex: true }), { firstOnTop: true }],
    ['strokes-in-layout', auto(lined({ strokesIncludedInLayout: true })), { strokesInLayout: true }],
    ['strokes-in-layout', auto(lined({ strokesIncludedInLayout: false })), { strokesInLayout: false }],
    ['negative-gap', auto({ itemSpacing: -4 }), { gap: -4 }],
    ['size-fill-cross', { layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FILL' }, { sizing: 'FIXED/FILL' }],
    ['min-width', { minWidth: 10, minHeight: 20 }, { minWidth: 10, minHeight: 20 }],
    ['max-width', { maxWidth: 30, maxHeight: 40 }, { maxWidth: 30, maxHeight: 40 }],
    ['text-autoresize-height', text({ textAutoResize: 'HEIGHT' }), { textAutoResize: 'HEIGHT' }],
    ['text-autoresize-none', text({}), { textAutoResize: 'NONE' }],
    ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), { textAutoResize: 'TRUNCATE' }],
    ['fill-image-fit', { fills: [{ type: 'IMAGE', scaleMode: 'FIT' }] }, { fills: ['IMAGE:FIT'] }],
    ['fill-multiple', { fills: [solid(1), solid(0)] }, { fills: ['#ff0000', '#000000'] }],
    ['bound-gradient-stop', { fills: [across([{ position: 0, color: red, boundVariables: { color: { id: 'v' } } }, { position: 1, color: black }])] },
      { fills: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: BOUND }, { position: 1, color: '#000000' }] }] }, { fills: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: 'Brand' }, { position: 1, color: '#000000' }] }] }],
    ['stroke-center', lined(), { strokeAlign: 'CENTER' }],
    ['stroke-weight', lined({ strokeWeight: 3 }), { strokeSides: [3, 3, 3, 3] }],
    ['stroke-gradient', lined({ strokes: [across([{ position: 0, color: red }, { position: 1, color: black }])] }), { strokes: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#000000' }] }] }],
    ['stroke-multiple', lined({ strokes: [solid(1), solid(0)] }), { strokes: ['#ff0000', '#000000'] }],
    ['stroke-dash', lined({ strokeDashes: [4, 2] }), { dashed: [4, 2] }],
    ['stroke-cap', lined({ strokeCap: 'ROUND' }), { strokeCap: 'ROUND' }],
    ['stroke-join', lined({ strokeJoin: 'BEVEL' }), { strokeJoin: 'BEVEL' }],
    ['shadow-multiple', { effects: [shadow, { ...shadow, type: 'INNER_SHADOW' }] }, { effects: ['DROP_SHADOW', 'INNER_SHADOW'] }],
    ['effect-style', { styles: { effect: 'S:9' }, effects: [shadow] }, { effect: 'Raised' }],
    ['blend-plus-lighter', { blendMode: 'LINEAR_DODGE' }, { blendMode: 'LINEAR_DODGE' }],
    ['blend-plus-darker', { blendMode: 'LINEAR_BURN' }, { blendMode: 'LINEAR_BURN' }],
    ['radius-per-corner', { rectangleCornerRadii: [1, 2, 3, 4] }, { radius: [1, 2, 3, 4] }],
    ['radius-full', { cornerRadius: 9999 }, { radius: 9999 }],
    ['font-style-name', text({ fontStyle: 'Semibold Italic' }), { fontStyle: 'Semibold Italic' }],
    // (REST gives a percent's height in px beside the percent; the walk stores the percent: 150% of 20 is 30)
    ['line-height-percent', text({ lineHeightUnit: 'FONT_SIZE_%', lineHeightPercentFontSize: 150, lineHeightPx: 30 }), { lineHeight: 30 }, { lineHeight: '150%' }],
    ['line-height-auto', text({ lineHeightUnit: 'INTRINSIC_%', lineHeightPx: 24.2 }), { lineHeight: 'auto' }],
    ['align-justified', text({ textAlignHorizontal: 'JUSTIFIED' }), { textAlign: 'JUSTIFIED' }],
    ['align-vertical', text({ textAlignVertical: 'CENTER' }), { textAlignVertical: 'CENTER' }],
    ['align-vertical', text({ textAlignVertical: 'BOTTOM' }), { textAlignVertical: 'BOTTOM' }],
    ['truncation-ending', text({ textTruncation: 'ENDING' }), { truncate: 'ENDING' }],
    ['max-lines', text({ textTruncation: 'ENDING', maxLines: 3 }), { truncate: 'ENDING', maxLines: 3 }],
    ['case-lower', text({ textCase: 'LOWER' }), { textCase: 'LOWER' }],
    ['case-title', text({ textCase: 'TITLE' }), { textCase: 'TITLE' }],
    ['case-small-caps', text({ textCase: 'SMALL_CAPS' }), { textCase: 'SMALL_CAPS' }],
    ['case-small-caps-forced', text({ textCase: 'SMALL_CAPS_FORCED' }), { textCase: 'SMALL_CAPS_FORCED' }],
    ['paragraph-spacing', text({ paragraphSpacing: 8 }), { paragraphSpacing: 8 }],
    ['list-spacing', text({ listSpacing: 6 }), { listSpacing: 6 }],
    ['vector-shape', { type: 'VECTOR' }, { type: 'VECTOR' }],
    ['vector-shape', { type: 'ELLIPSE' }, { type: 'ELLIPSE' }],
    ['vector-shape', { type: 'RECTANGLE' }, { type: 'RECTANGLE' }],
    ['explicit-mode', { explicitVariableModes: { 'C:1': '1:0' } }, { modes: BOUND }, { modes: { Theme: 'Dark' } }],
  ];
  const sources = new Map(JSON.parse(fs.readFileSync(new URL('./capabilities.json', import.meta.url), 'utf8')).map((c) => [c.id, c.source]));
  const root = (kids) => ({ id: 'c', name: 'Box', type: 'COMPONENT', size: { x: 50, y: 50 }, relativeTransform: T(0, 0), children: kids });
  const layer = (o) => ({ id: 'l', name: 'Layer', type: 'FRAME', size: { x: 10, y: 10 }, relativeTransform: T(3, 4), ...o });
  // the rows a stored layer raises on the fields a capability states
  const held = (rest, stored, fields) => compareSpec('box', root([rest]), { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Layer', ...stored }] }] }, bare)
    .rows.filter((r) => r.path === 'Layer' && fields.includes(r.kind.replace('spec:', ''))).map((r) => r.kind);
  // covers oracle: auto-layout-frame main-align-start-center-end cross-align-baseline wrap counter-axis-spacing reverse-z-index strokes-in-layout negative-gap
  // covers oracle: size-fill-cross min-width max-width text-autoresize-height text-autoresize-none text-autoresize-truncate fill-image-fit fill-multiple bound-gradient-stop
  // covers oracle: stroke-center stroke-weight stroke-gradient stroke-multiple stroke-dash stroke-cap stroke-join shadow-multiple effect-style blend-plus-lighter blend-plus-darker radius-per-corner radius-full
  // covers oracle: font-style-name line-height-percent line-height-auto align-justified align-vertical truncation-ending max-lines case-lower case-title case-small-caps case-small-caps-forced paragraph-spacing list-spacing vector-shape explicit-mode
  for (const [id, stated, want, stored = want] of rows) {
    const rest = layer(stated), fields = Object.keys(want), read = () => { const w = restWalk(rest, bare, 1, root([rest]), 0); return Object.fromEntries(fields.map((k) => [k, w[k]])); };
    assert.match(sources.get(id) || '', /^https:/, `${id} is a capability with a source`);
    assert.deepEqual(read(), want, id); assert.deepEqual(read(), read(), `${id}: the same twice`);
    assert.deepEqual(held(rest, stored, fields), [], `${id}: a walk that stored it has no row`);
    assert.deepEqual(held(rest, {}, fields).sort(), fields.map((k) => `spec:${k}`).sort(), `${id}: a walk that stored none of it has one a field`);
  }
  // the facts recorded by the walks of 0.94.0 to 0.145.0, each held on both sides: the walk's words, the contract's, and a
  // store or contract saying another value a row (REST's keys: api_types.ts of the same commit)
  {
    const far = (type) => ({ type, gradientHandlePositions: [{ x: 0.5, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }], gradientStops: [{ position: 0, color: red }, { position: 1, color: black }] });
    // (the transform that takes the centre to (0.5, 0.5) and the end, (0.5, 1), to (1, 0.5): figma-fact:angular-gradient-sweep)
    const kept = (type) => ({ type, transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#000000' }] });
    const fx = (o) => ({ ...shadow, blendMode: 'NORMAL', ...o }), one = { x: 0, y: 1, blur: 2, spread: 0, color: '#000000', blendMode: 'NORMAL' };
    const grid = { layoutMode: 'GRID', gridColumnCount: 3, gridRowCount: 1, gridColumnGap: 8, gridRowGap: 4, gridColumnsSizing: '100px repeat(2, minmax(0, 1fr))', gridRowsSizing: 'fit-content(100%)' };
    const held3 = { columns: 3, rows: 1, columnGap: 8, rowGap: 4, columnSizes: [{ type: 'FIXED', value: 100 }, { type: 'FLEX', value: 1 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] };
    const linked = { type: 'URL', value: 'https://example.com' }, lay = (o) => ({ layout: { direction: 'grid', grid: { ...held3, ...o } } });
    const filtered = (filters) => ({ type: 'IMAGE', scaleMode: 'FILL', filters }), pattern = { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 0.5, spacing: { x: 4, y: 2 }, horizontalAlignment: 'CENTER', verticalAlignment: 'START' };
    const fade = { startRadius: 1, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }, grain = { type: 'NOISE', noiseType: 'DUOTONE', noiseSize: 2, density: 0.5, blendMode: 'MULTIPLY' };
    const layers = (...effectLayers) => ({ effectLayers }), cast = (...l) => ({ shadow: { layers: l } });
    // [id, the layer, what the walk stored, what another value is, the contract part's words, another value there]
    const both = [
      ['layout-grid', grid, { grid: held3 }, { grid: { ...held3, columns: 2 } }, lay(), lay({ columns: 2 })],
      ['grid-track-sizes', grid, { grid: held3 }, { grid: { ...held3, columnSizes: [...held3.columnSizes].reverse() } }, lay(), lay({ rowSizes: [{ type: 'FIXED', value: 9 }] })],
      ['grid-gap', grid, { grid: held3 }, { grid: { ...held3, columnGap: 4 } }, lay(), lay({ rowGap: 8 })],
      ['grid-gap', { ...grid, boundVariables: { gridRowGap: { id: 'v' } } }, { bindings: { gridRowGap: 'Space/1' } }, { bindings: {} }, lay({ rowGap: 'Space/1' }), lay({ rowGap: 4 })],
      ['drop-shadow', { effects: [fx({ spread: 3 })] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one, spread: 3 }] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one }] }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, spread: 3 }] } }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, y: 2, spread: 3 }] } }],
      ['inner-shadow', { effects: [fx({ type: 'INNER_SHADOW' })] }, { effectLayers: [{ type: 'INNER_SHADOW', ...one }] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one }] }, { shadow: { layers: [{ type: 'INNER_SHADOW', ...one }] } }, { shadow: { layers: [{ type: 'INNER_SHADOW', ...one, blur: 9 }] } }],
      ['shadow-behind-node', { effects: [fx({ showShadowBehindNode: true })] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one, showShadowBehindNode: true }] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one, showShadowBehindNode: false }] }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, showShadowBehindNode: true }] } }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one }] } }],
      ['shadow-blend', { effects: [fx({ blendMode: 'MULTIPLY' })] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one, blendMode: 'MULTIPLY' }] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one }] }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, blendMode: 'MULTIPLY' }] } }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one }] } }],
      ['shadow-on-text', text({}, { effects: [fx({ boundVariables: { color: { id: 'v' } } })] }), { effectLayers: [{ type: 'DROP_SHADOW', ...one, bound: { color: { name: 'Ink' } } }] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one }] }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, color: 'Ink' }] } }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one }] } }],
      ['layer-blur', { effects: [{ type: 'LAYER_BLUR', visible: true, radius: 6 }] }, { effectLayers: [{ type: 'LAYER_BLUR', blur: 6 }] }, { effectLayers: [{ type: 'LAYER_BLUR', blur: 5 }] }, { shadow: { layers: [{ type: 'LAYER_BLUR', blur: 6 }] } }, { shadow: { layers: [{ type: 'LAYER_BLUR', blur: 5 }] } }],
      ['background-blur', { effects: [{ type: 'BACKGROUND_BLUR', visible: true, radius: 6 }] }, { effectLayers: [{ type: 'BACKGROUND_BLUR', blur: 6 }] }, { effectLayers: [{ type: 'LAYER_BLUR', blur: 6 }] }, { shadow: { layers: [{ type: 'BACKGROUND_BLUR', blur: 6 }] } }, { shadow: { layers: [{ type: 'LAYER_BLUR', blur: 6 }] } }],
      ['align-content', auto({ layoutWrap: 'WRAP', counterAxisAlignContent: 'SPACE_BETWEEN' }), { counterAxisAlignContent: 'SPACE_BETWEEN' }, {}, { layout: { counterAxisAlignContent: 'SPACE_BETWEEN' } }, { layout: {} }],
      ['aspect-ratio', { targetAspectRatio: { x: 16, y: 9 } }, { targetAspectRatio: { x: 16, y: 9 } }, { targetAspectRatio: { x: 4, y: 3 } }, { targetAspectRatio: { x: 16, y: 9 } }, { targetAspectRatio: { x: 4, y: 3 } }],
      // (2 is the limit of 60 degrees: 1 / sin(30))
      ['stroke-miter', lined({ strokeMiterAngle: 60 }), { strokeMiterLimit: 2 }, { strokeMiterLimit: 8 }, { border: { strokeMiterLimit: 2 } }, { border: {} }],
      ['stroke-style', lined({ styles: { stroke: 'S:9' } }), { strokeStyle: 'Raised' }, { strokeStyle: 'Flat' }, { border: { strokeStyle: 'Raised' } }, { border: {} }],
      ['opentype', text({ opentypeFlags: { TNUM: 1, LIGA: 0 } }), { openTypeFeatures: { TNUM: true, LIGA: false } }, { openTypeFeatures: { TNUM: true } }, { openTypeFeatures: { TNUM: true, LIGA: false } }, { openTypeFeatures: { TNUM: false, LIGA: false } }],
      ['hyperlink', text({ hyperlink: { type: 'URL', url: linked.value } }), { hyperlink: linked }, { hyperlink: { ...linked, value: 'https://example.org' } }, { hyperlink: linked }, { hyperlink: { type: 'NODE', value: '1:2' } }],
      ['fill-radial', { fills: [far('GRADIENT_RADIAL')] }, { fills: [kept('GRADIENT_RADIAL')] }, { fills: [{ ...kept('GRADIENT_RADIAL'), transform: [[1, 0, 0], [0, 1, 0]] }] }, { background: kept('GRADIENT_RADIAL') }, { background: 'GRADIENT_RADIAL' }],
      ['fill-angular', { fills: [far('GRADIENT_ANGULAR')] }, { fills: [kept('GRADIENT_ANGULAR')] }, { fills: [{ ...kept('GRADIENT_ANGULAR'), stops: [] }] }, { background: kept('GRADIENT_ANGULAR') }, { background: kept('GRADIENT_RADIAL') }],
      ['fill-diamond', { fills: [far('GRADIENT_DIAMOND')] }, { fills: [kept('GRADIENT_DIAMOND')] }, { fills: [kept('GRADIENT_RADIAL')] }, { background: kept('GRADIENT_DIAMOND') }, { background: { ...kept('GRADIENT_DIAMOND'), transform: [[1, 0, 0], [0, 1, 0]] } }],
      ['image-filters', { fills: [filtered({ exposure: 0.25, contrast: 0, tint: -0.5 })] }, { fills: [filtered({ exposure: 0.25, tint: -0.5 })] }, { fills: ['IMAGE:FILL'] }, { background: filtered({ exposure: 0.25, tint: -0.5 }) }, { background: filtered({ exposure: 0.5, tint: -0.5 }) }],
      ['fill-video', { fills: [{ type: 'VIDEO' }] }, { fills: [{ type: 'VIDEO', scaleMode: 'FILL' }] }, { fills: ['IMAGE:FILL'] }, { background: { type: 'VIDEO' } }, { background: 'IMAGE:FILL' }],
      ['fill-pattern', { fills: [pattern] }, { fills: [pattern] }, { fills: [{ ...pattern, spacing: { x: 4, y: 8 } }] }, { background: pattern }, { background: { ...pattern, tileType: 'HORIZONTAL_HEXAGONAL' } }],
      ['shadow-on-vector', { type: 'VECTOR', effects: [fx({})] }, { effectLayers: [{ type: 'DROP_SHADOW', ...one }] }, {}, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one }] } }, { shadow: { layers: [{ type: 'DROP_SHADOW', ...one, x: 5 }] } }],
      ['progressive-blur', { effects: [{ type: 'LAYER_BLUR', visible: true, radius: 6, blurType: 'PROGRESSIVE', ...fade }] }, layers({ type: 'LAYER_BLUR', blur: 6, blurType: 'PROGRESSIVE', ...fade }), layers({ type: 'LAYER_BLUR', blur: 6, blurType: 'PROGRESSIVE', ...fade, startRadius: 3 }), cast({ type: 'LAYER_BLUR', blur: 6, blurType: 'PROGRESSIVE', ...fade }), cast({ type: 'LAYER_BLUR', blur: 6, blurType: 'PROGRESSIVE', ...fade, endOffset: { x: 1, y: 1 } })],
      ['noise', { effects: [{ ...grain, visible: true, color: black, secondaryColor: red }] }, layers({ ...grain, color: '#000000', secondaryColor: '#ff0000' }), layers({ ...grain, color: '#000000', secondaryColor: '#000000' }), cast({ ...grain, color: '#000000', secondaryColor: '#ff0000' }), cast({ ...grain, density: 0.75, color: '#000000', secondaryColor: '#ff0000' })],
      ['noise', { effects: [{ ...grain, visible: true, noiseType: 'MULTITONE', color: black, opacity: 0.5 }] }, layers({ ...grain, noiseType: 'MULTITONE', opacity: 0.5, color: '#000000' }), layers({ ...grain, noiseType: 'MULTITONE', color: '#000000' }), cast({ ...grain, noiseType: 'MULTITONE', opacity: 0.5, color: '#000000' }), cast({ ...grain, noiseType: 'MULTITONE', opacity: 1, color: '#000000' })],
      ['texture', { effects: [{ type: 'TEXTURE', visible: true, noiseSize: 2, radius: 6, clipToShape: true }] }, layers({ type: 'TEXTURE', blur: 6, noiseSize: 2, clipToShape: true }), layers({ type: 'TEXTURE', blur: 6, noiseSize: 2, clipToShape: false }), cast({ type: 'TEXTURE', blur: 6, noiseSize: 2, clipToShape: true }), cast({ type: 'TEXTURE', blur: 6, noiseSize: 3, clipToShape: true })],
      ['grid-auto-tracks', { ...grid, gridAutoTracks: 'ROWS', gridItemsPositioning: 'MANUAL' }, { grid: { ...held3, gridAutoTracks: 'ROWS' } }, { grid: held3 }, lay({ gridAutoTracks: 'ROWS' }), lay()],
      ['grid-auto-flow', { ...grid, gridAutoTracks: 'NONE', gridItemsPositioning: 'ROW_AUTO_FLOW' }, { grid: { ...held3, gridItemsPositioning: 'ROW_AUTO_FLOW' } }, { grid: held3 }, lay({ gridItemsPositioning: 'ROW_AUTO_FLOW' }), lay()],
      ['css-overflow-scroll', { overflowDirection: 'VERTICAL_SCROLLING' }, { overflowDirection: 'VERTICAL' }, { overflowDirection: 'BOTH' }, { overflowDirection: 'VERTICAL' }, { overflowDirection: 'HORIZONTAL' }],
      ['css-overflow-scroll', { overflowDirection: 'HORIZONTAL_AND_VERTICAL_SCROLLING' }, { overflowDirection: 'BOTH' }, {}, { overflowDirection: 'BOTH' }, { overflowDirection: 'VERTICAL' }],
      ['fill-image-tile', { fills: [{ type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 0.5 }] }, { fills: [{ type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 0.5 }] }, { fills: ['IMAGE:TILE'] }, { background: { type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 0.5 } }, { background: { type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 2 } }],
      ['fill-blend', { fills: [{ ...solid(1), blendMode: 'MULTIPLY' }] }, { fills: [{ type: 'SOLID', color: '#ff0000', blendMode: 'MULTIPLY' }] }, { fills: ['#ff0000'] }, { background: { type: 'SOLID', color: '#ff0000', blendMode: 'MULTIPLY' } }, { background: '#ff0000' }],
      ['layout-grids', { layoutGrids: [{ pattern: 'COLUMNS', visible: true, color: red, alignment: 'STRETCH', sectionSize: 0, gutterSize: 16, offset: 24, count: 12 }] }, { layoutGrids: [{ pattern: 'COLUMNS', visible: true, color: red, alignment: 'STRETCH', gutterSize: 16, offset: 24, count: 12 }] }, { layoutGrids: [{ pattern: 'COLUMNS', visible: true, color: red, alignment: 'STRETCH', gutterSize: 8, offset: 24, count: 12 }] },
        { layoutGrids: [{ pattern: 'COLUMNS', visible: true, color: red, alignment: 'STRETCH', gutterSize: 16, offset: 24, count: 12 }] }, { layoutGrids: [] }],
      ['mask', { isMask: true, maskType: 'LUMINANCE' }, { mask: true, maskType: 'LUMINANCE' }, { mask: true, maskType: 'ALPHA' }, { mask: true, maskType: 'LUMINANCE' }, { mask: true, maskType: 'VECTOR' }],
    ];
    const cellRest = { gridRowAnchorIndex: 0, gridColumnAnchorIndex: 1, gridRowSpan: 1, gridColumnSpan: 2, gridChildHorizontalAlign: 'CENTER', gridChildVerticalAlign: 'AUTO', layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FIXED' };
    const cell = { row: 0, column: 1, rowSpan: 1, columnSpan: 2, alignX: 'CENTER' };
    for (const [id, off] of [['grid-child-span', { columnSpan: 1 }], ['grid-child-anchor', { column: 0 }], ['grid-child-align', { alignX: 'MAX' }]]) both.push([id, cellRest, { cell }, { cell: { ...cell, ...off } }, { cell }, { cell: { ...cell, ...off } }, grid]);
    both.push(['fill-in-grid', cellRest, { sizing: 'FILL/FIXED' }, { sizing: 'FIXED/FIXED' }, { width: 'fill' }, { width: 10 }, grid]);
    const parted = (raw, o, up) => { const a = restPart(layer(raw), up, bare, new Map()), b = partOurs({ ...base(a), ...o, ...(o.layout && { layout: { ...unbound(a.layout), ...o.layout } }), ...(o.border && { border: { ...plainBorder(a.border), ...o.border } }) });
      return Object.keys(o).filter((k) => !alike(a[k], b[k])); };
    // (the rest of a layout or a border as Figma has it, so only the fact in hand can differ)
    const base = () => ({}), unbound = ({ grid: g, counterAxisAlignContent, ...l }) => l, plainBorder = ({ strokeMiterLimit, strokeStyle, ...x }) => x;
    const drop = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, drop(x)])) : v);
    const alike = (a, b) => { try { assert.deepEqual(drop(a), drop(b)); return true; } catch { return false; } };
    const raised = (raw, stored, fields, up, walk) => compareSpec('box', { ...root([layer(raw)]), ...up }, { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Layer', ...stored }] }] }, { ...bare, walk })
      .rows.filter((r) => r.path === 'Layer' && fields.includes(r.kind.replace('spec:', '').split('.')[0])).map((r) => r.kind);
    // covers oracle: layout-grid grid-track-sizes grid-gap grid-child-span grid-child-anchor grid-child-align fill-in-grid drop-shadow inner-shadow shadow-behind-node shadow-blend shadow-on-text
    // covers oracle: layer-blur background-blur align-content aspect-ratio stroke-miter stroke-style opentype hyperlink fill-radial fill-angular fill-image-tile fill-blend layout-grids mask
    // covers oracle: fill-diamond image-filters fill-video fill-pattern shadow-on-vector progressive-blur noise texture grid-auto-tracks grid-auto-flow css-overflow-scroll
    for (const [id, raw, stored, other, part, otherPart, up] of both) {
      const fields = Object.keys(stored);
      assert.match(sources.get(id) || '', /^https:/, `${id} is a capability with a source`);
      assert.deepEqual(raised(raw, stored, fields, up), [], `${id}: a walk that stored it has no row`);
      assert.equal(raised(raw, other, fields, up).length, 1, `${id}: a walk that stored another value has one`);
      assert.deepEqual(parted(raw, part, up), [], `${id}: a contract that says it is alike`);
      assert.equal(parted(raw, otherPart, up).length, 1, `${id}: a contract that says otherwise is not`);
      // a walk from before any of them recorded none of it: nothing of it is a row
      if (id !== 'fill-in-grid') assert.deepEqual(raised(raw, id === 'mask' ? { mask: true } : id === 'fill-blend' ? { fills: ['#ff0000'] } : id === 'fill-image-tile' ? { fills: ['IMAGE:TILE'] } : id === 'image-filters' ? { fills: ['IMAGE:FILL'] } : /^fill-/.test(id) ? { fills: [raw.fills[0].type] } : {}, fields, up, '0.90.0'), [], `${id}: an older walk's silence is no row`);
    }
    // what REST has no word for is left out of the comparison and said by name, on both sides: a video's scale mode and
    // a noise's size where its two axes differ
    const quiet = (raw, stored, part) => { const doc = root([layer(raw)]);
      const spec = compareSpec('box', doc, { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Layer', ...stored }] }] }, bare);
      const code = compareContract('box', doc, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, layer: { kind: 'container', parent: 'root', ...part } } }, { ...bare, mains: new Map(), icons: new Set() });
      return [spec, code].map((x) => [x.rows.filter((r) => /:(fills|effectLayers|background|shadow)$/.test(r.kind)).length, Object.entries(x.skipped).filter(([k]) => /unread|REST silent/.test(k) && /^(fills|effectLayers|background|shadow)/.test(k))]); };
    const video = { type: 'VIDEO', scaleMode: 'FILL' }, uneven = { ...grain, noiseSize: { x: 2, y: 3 }, color: '#000000' }, unlike = { ...uneven, noiseSize: { x: 1, y: 3 } };
    assert.deepEqual(quiet({ fills: [{ type: 'VIDEO' }] }, { fills: [video] }, { background: video }), [[0, [['fills.scaleMode: REST silent', 1]]], [0, [['background.scaleMode: REST silent', 1]]]]);
    assert.deepEqual(quiet({ effects: [{ ...grain, color: black }] }, layers(uneven), cast(uneven)), [[0, [['effectLayers.noiseSize.y: REST silent', 1]]], [0, [['shadow.noiseSize.y: REST silent', 1]]]]);
    // REST's one number is the first axis's (to-figma's noiseSizeVector, whose x noiseSize must equal): another there is a row
    assert.deepEqual(quiet({ effects: [{ ...grain, color: black }] }, layers(unlike), cast(unlike)).map((x) => x[0]), [1, 1], 'a noise whose first axis is not the size REST states');
    // a paint's own opacity where no colour holds it is held (the walk of 0.145.0 records it); how an image is cropped is unread
    const dim = (o) => ({ type: 'IMAGE', scaleMode: 'FILL', opacity: 0.5, ...o }), cropped = { type: 'IMAGE', scaleMode: 'CROP', imageTransform: [[0.5, 0, 0], [0, 0.5, 0]] };
    assert.deepEqual([dim(), dim({ opacity: 0.8 }), 'IMAGE:FILL'].map((v) => quiet({ fills: [dim()] }, { fills: [v] }, { background: v })), [[[0, []], [0, []]], [[1, []], [1, []]], [[1, []], [1, []]]]);
    assert.deepEqual(quiet({ fills: [{ ...cropped, scaleMode: 'STRETCH' }] }, { fills: [cropped] }, { background: cropped }), [[0, []], [0, []]]);
    { const other = { ...cropped, imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0]] }, { imageTransform, ...untold } = cropped, run = (rest, ours) => quiet({ fills: [{ ...rest, scaleMode: 'STRETCH' }] }, { fills: [ours] }, { background: ours });
      assert.deepEqual(run(cropped, other).map((x) => x[0]), [1, 1], 'an image cropped elsewhere than REST says');
      assert.deepEqual([run(untold, cropped), run(cropped, 'IMAGE:CROP')], [[[0, [['fills.imageTransform: REST silent', 1]]], [0, [['background.imageTransform: REST silent', 1]]]], [[1, []], [1, []]]], 'a crop one side leaves out: said where it is REST, a row where it is the store'); }
    // the third handle, which determines the gradient's width (developers.figma.com/docs/rest-api/file-property-types, Paint),
    // is where the stored transform reaches (0.5, 1): moved alone, a row
    for (const type of ['GRADIENT_RADIAL', 'GRADIENT_ANGULAR', 'GRADIENT_DIAMOND']) { const wide = far(type); wide.gradientHandlePositions[2] = { x: 0.25, y: 0.5 };
      assert.deepEqual([far(type), wide].map((g) => quiet({ fills: [g] }, { fills: [kept(type)] }, { background: kept(type) })), [[[0, []], [0, []]], [[1, []], [1, []]]], type); }
    // the same answer in another time zone and locale: every layer above, compared again by a process in each
    const child = `import fs from 'node:fs'; const { restWalk, restPart, compareSpec } = await import(process.argv[1]); const { layers, ctx } = JSON.parse(fs.readFileSync(0, 'utf8'));
      const root = (kids) => ({ id: 'c', name: 'Box', type: 'COMPONENT', size: { x: 50, y: 50 }, children: kids });
      console.log(JSON.stringify([new Date(17e11).getHours(), (1234.5).toLocaleString(), layers.map(([l, stored]) => [restWalk(l, ctx, 1, root([l]), 0), restPart(l, root([l]), ctx, new Map()), compareSpec('box', root([l]), { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Layer', ...stored }] }] }, ctx)])]));`;
    const input = JSON.stringify({ ctx: bare, layers: [...rows, ...both].map(([, raw, stored]) => [layer(raw), stored]) });
    const [here, there] = [{ TZ: 'UTC', LC_ALL: 'en_US.UTF-8' }, { TZ: 'Pacific/Kiritimati', LC_ALL: 'tr_TR.UTF-8' }].map((env) => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', child, new URL('./oracle-figma.mjs', import.meta.url).href], { input, env: { ...process.env, ...env }, encoding: 'utf8', maxBuffer: 1 << 26 }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); });
    assert.deepEqual([here[0], there[0], here[1], there[1]], [22, 12, '1,234.5', '1.234,5'], 'the two processes are in two zones and two locales');
    assert.equal(here[2].length, rows.length + both.length); assert.deepEqual(there[2], here[2], 'the same answer in both');
    // the whole comparison, a contract's grid, cell, border and shadow each held field by field; a bound spread, stored as 0 or not, is held as bound
    const boundSpread = { type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 'Shadow/Spread', color: '#000000', blendMode: 'NORMAL' };
    const whole = (says) => compareContract('box', { ...root([{ ...layer(lined({ strokeMiterAngle: 60, effects: [fx({ spread: 0, boundVariables: { spread: { id: 'v' } } })] })), ...cellRest }]), ...grid },
      { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'grid', grid: { ...held3, ...says.grid } } }, layer: { kind: 'container', parent: 'root', cell: { ...cell, ...says.cell }, border: { color: '#ff0000', width: 2, align: 'center', strokeMiterLimit: says.miter || 2 }, shadow: { layers: [{ ...boundSpread, y: says.y || 1 }] } } } }, { ...bare, mains: new Map(), icons: new Set() });
    const about = (x) => x.rows.map((q) => q.kind.replace('contract:', '')).filter((k) => /^(layout\.grid|cell|border|shadow)/.test(k)).sort();
    assert.deepEqual(about(whole({})), [], 'a contract that says what Figma says');
    // each length a variable binds on an effect is held as bound: said by its name it is alike; a number where REST states a
    // binding, or a name where REST states none, is a row; a blur an older walk did not name is said, never a row
    { const one = (effect, l, walk) => compareContract('box', root([layer({ effects: [effect] })]), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, layer: { kind: 'container', parent: 'root', shadow: { layers: [l] } } } }, { ...bare, walk, mains: new Map(), icons: new Set() });
      const shadowRows = (...a) => one(...a).rows.filter((q) => q.kind === 'contract:shadow').length, plain = { type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000', blendMode: 'NORMAL' };
      for (const [rest, ours] of [['offsetX', 'x'], ['offsetY', 'y'], ['radius', 'blur'], ['spread', 'spread']]) { const held = fx({ spread: 0, boundVariables: { [rest]: { id: 'v' } } }), free = fx({ spread: 0 }), says = { ...plain, [ours]: 'Shadow/Token' };
        assert.deepEqual([shadowRows(held, says), shadowRows(held, plain), shadowRows(free, says), shadowRows(free, plain)], [0, 1, 1, 0], `a bound ${ours}`); }
      const soft = { type: 'LAYER_BLUR', visible: true, radius: 4, boundVariables: { radius: { id: 'v' } } }, old = one(soft, { type: 'LAYER_BLUR', blur: 4 }, '0.100.5');
      assert.deepEqual([shadowRows(soft, { type: 'LAYER_BLUR', blur: 'Blur/Token' }), shadowRows(soft, { type: 'LAYER_BLUR', blur: 4 }), old.rows.filter((q) => q.kind === 'contract:shadow').length, old.skipped["shadow: stated by REST, not recorded by the store's older walk"]], [0, 1, 0, 1], 'a bound blur'); }
    assert.deepEqual(about(whole({ grid: { rowGap: 9 }, cell: { alignX: 'MAX' }, miter: 8, y: 3 })), ['border.strokeMiterLimit', 'cell.alignX', 'layout.grid.rowGap', 'shadow'], 'each fact said otherwise is its own row');
    // a track list in a form not known is unread and said, never guessed; what REST leaves out is skipped by name
    assert.deepEqual([tracksOf('auto 10px'), tracksOf('')], [undefined, undefined]);
    const odd = compareSpec('box', root([layer({ ...grid, gridColumnsSizing: 'auto 10px' })]), { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Layer', grid: held3, leadingTrim: 'CAP_HEIGHT' }] }] }, bare);
    assert.deepEqual([odd.skipped['grid.columnSizes: REST silent'], odd.skipped['leadingTrim: REST silent']], [1, 1]);
  }
  // (plugin API: a frame with no auto layout places its children by their own x and y; a layer not visible draws nothing)
  { const free = restWalk(root([layer({ layoutMode: 'NONE' }), layer({ id: 'h', name: 'Hidden', visible: false })]), bare);
    // covers oracle: layout-none
    assert.deepEqual(['layout' in free, 'layout' in free.children[0], free.children[0].x, free.children[0].y], [false, false, 3, 4], 'no auto layout: placed by its own x and y');
    // covers oracle: hidden-layer
    assert.deepEqual(free.children.map((c) => c.name), ['Layer'], 'a hidden layer is not walked');
    // MIN on both axes is the constraint a layer is made with, and the walk leaves it out: any other is said
    // covers oracle: constraint-min
    assert.deepEqual([{ horizontal: 'LEFT', vertical: 'TOP' }, { horizontal: 'LEFT', vertical: 'BOTTOM' }].map((constraints) => restWalk(layer({ constraints }), bare, 1, root([]), 0).constraints), [undefined, 'MIN/MAX']); }
  // REST's characterStyleOverrides: a range styled on its own (a trailing zero is the text's own style, left out)
  // covers oracle: mixed-ranges
  assert.deepEqual([[0, 3, 3], []].map((characterStyleOverrides) => restWalk(layer(text({}, { characterStyleOverrides })), bare).textStyle), ['mixed', 'literal'], 'a text with a range of its own is mixed');
  // each variant is a tree of its own in REST, its layers' names in `name`: one a pointer state renames is held by that name
  { const at = (state, name) => ({ id: state, name: `State=${state}`, type: 'COMPONENT', size: { x: 9, y: 9 }, relativeTransform: T(0, 0), children: [layer({ id: state + 'l', name })] });
    const set = { id: 's', name: 'Box', type: 'COMPONENT_SET', children: [at('Default', 'Label'), at('Hover', 'Label hover')] };
    const names = (hover) => compareSpec('box', set, { name: 'Box', variants: [['Default', 'Label'], ['Hover', hover]].map(([s, name]) => ({ name: `State=${s}`, type: 'COMPONENT', w: 9, h: 9, children: [{ name, type: 'FRAME', w: 10, h: 10, x: 3, y: 4, index: 0 }] })) }, bare)
      .rows.filter((r) => r.kind === 'spec:layer').map((r) => [r.path, r.figma, r.ours]);
    // covers oracle: pointer-name
    assert.deepEqual([names('Label hover'), names('Label')], [[], [['Label hover', 'present', 'missing'], ['Label', 'missing', 'present']]], 'a layer the hover variant renames is held by its name there'); }
}
/* ---- what REST states of a layer in a prototype and in Dev Mode, and of a variable */
{ const T = (x, y) => [[1, 0, x], [0, 1, y]], bare = { styles: {}, components: {}, componentSets: {} };
  const kid = (name, o) => ({ id: name, name, type: 'FRAME', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), scrollBehavior: 'SCROLLS', ...o });
  const doc = (kids, o) => ({ id: 'c', name: 'Box', type: 'COMPONENT', size: { x: 50, y: 50 }, overflowDirection: 'VERTICAL_SCROLLING', ...o, children: kids });
  const stored = (kids, o) => ({ name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, overflowDirection: 'VERTICAL', ...o, children: kids }] });
  const rows = (x, f) => x.rows.filter((r) => r.kind.split(':')[1].split('.')[0] === f).map((r) => [r.path, r.figma, r.ours]);
  const part = (d, says, walk) => compareContract('box', d, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', ...says } } }, { ...bare, walk, mains: new Map(), icons: new Set() });
  const spec = (d, says, on, walk) => compareSpec('box', d, stored([{ name: 'Bar', ...on }], says), { ...bare, walk });
  // Figma's own answers (a probe of 2026-12-23): one fixed child is the last of three, and in an auto layout of reversed
  // order the plugin API counts 0 where REST says FIXED: the store's silence there is a difference
  const pinned = (o) => doc([kid('A'), kid('B'), kid('Bar', { scrollBehavior: 'FIXED' })], o), auto = { layoutMode: 'VERTICAL', itemReverseZIndex: true };
  // covers oracle: css-fixed
  assert.deepEqual([rows(spec(pinned(), { numberOfFixedChildren: 1 }), 'numberOfFixedChildren'), rows(spec(pinned(), {}), 'numberOfFixedChildren'), rows(spec(pinned(auto), {}), 'numberOfFixedChildren')], [[], [['$root', 1, undefined]], []], 'a fixed layer the store does not count is a difference, but in an auto layout, where the plugin counts 0');
  { const FLOW = "scrollBehavior: an auto layout's, which the plugin API counts as 0", a = spec(pinned(auto), {}), b = part(pinned(auto), {}), c = part(pinned(auto), { position: 'sticky' });
    assert.deepEqual([a.skipped[FLOW] > 0, b.skipped[FLOW], rows(a, 'scrollBehavior'), rows(b, 'position'), rows(c, 'position').length], [true, 1, [], [], 1], 'unread there, and said; a contract that states another word is still held');
    assert.deepEqual([rows(spec(pinned(), { numberOfFixedChildren: 1 }, { scrollBehavior: 'FIXED' }), 'scrollBehavior'), rows(spec(pinned(), { numberOfFixedChildren: 1 }, {}, '0.145.0'), 'scrollBehavior'), rows(spec(pinned(), { numberOfFixedChildren: 1 }), 'scrollBehavior').length], [[], [], 1], 'the layer itself, as the walk of 0.146.0 names it'); }
  assert.deepEqual([{ position: 'fixed' }, {}, { position: 'sticky' }].map((x) => rows(part(pinned(), x), 'position').map((r) => r.slice(1))), [[], [['fixed', undefined]], [['fixed', 'sticky']]]);
  const stuck = doc([kid('Bar', { scrollBehavior: 'STICKY_SCROLLS' })]);
  // covers oracle: css-sticky
  assert.deepEqual([{ position: 'sticky' }, {}, { position: 'fixed' }].map((x) => rows(part(stuck, x), 'position').map((r) => r.slice(1))), [[], [['sticky', undefined]], [['sticky', 'fixed']]]);
  assert.deepEqual(rows(spec(stuck, {}), 'position'), [['Bar', 'sticky', undefined]], 'the store has no word for it, and that is said');
  assert.deepEqual([rows(spec(pinned(), {}, {}, '0.90.0'), 'numberOfFixedChildren'), rows(part(stuck, {}, '0.90.0'), 'position')], [[], []], 'an older walk recorded neither');
  // REST's Annotation (file-property-types): a label and pinned properties; the category is the walk's alone
  const noted = doc([kid('Bar', { annotations: [{ label: 'Opens a menu', properties: [{ type: 'width' }] }] })]), note = { text: '**Opens** a menu', category: 'Behaviour', properties: ['width'] };
  // covers oracle: annotations
  for (const [say, n] of [[[note], 0], [[{ ...note, text: 'Closes' }], 1], [[{ ...note, properties: ['height'] }], 1], [undefined, 1]]) {
    const a = spec(noted, {}, say && { notes: say }), b = part(noted, say && { annotations: say });
    assert.deepEqual([rows(a, 'notes').length, rows(b, 'annotations').length], [n, n], JSON.stringify(say));
    if (say) assert.deepEqual([a.skipped['notes.category: REST silent'], b.skipped['annotations.category: REST silent']], [1, 1]);
  }
  assert.equal(spec(doc([kid('Bar')]), {}, { notes: [note] }).skipped['notes: REST silent'], 1, 'a layer REST gives no annotations key is unread, never judged');
  // REST's Interaction: a trigger and actions; the ids are one file's own, and a duration's unit is stated by REST alone
  const move = { trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: '1:2', navigation: 'CHANGE_TO', transition: { type: 'DISSOLVE', duration: 300, easing: { type: 'EASE_OUT' } } }] };
  const kept = { trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', transition: { type: 'DISSOLVE', duration: 0.3, easing: { type: 'EASE_OUT' } } }] };
  const linked = doc([kid('Bar', { interactions: [move] })]), hover = { ...kept, trigger: { type: 'ON_HOVER' } };
  // covers oracle: reactions
  assert.deepEqual([[kept], [hover], undefined].map((reactions) => [rows(spec(linked, {}, reactions && { reactions }), 'reactions').length, rows(part(linked, reactions && { reactions }), 'reactions').length]), [[0, 0], [1, 1], [1, 1]]);
  assert.deepEqual([spec(linked, {}, { reactions: [kept] }).skipped['reactions: durations, unread'], spec(doc([kid('Bar')]), {}, { reactions: [kept] }).skipped['reactions: REST silent']], [1, 1]);
  // where a reaction goes, by what another file can find (0.146.0): a component's key, a variant of this set, a layer of this
  // component by the file's own id alone, and nowhere
  { const named = { ...bare, components: { '7:1': { key: 'k-menu', name: 'Menu' }, '7:2': { key: 'k-open', name: 'Open=true', componentSetId: '7:0' } }, componentSets: { '7:0': { key: 'k-set', name: 'Menu' } } };
    const to = (destinationId) => doc([kid('Bar', { interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId, navigation: 'NAVIGATE' }] }] })]);
    const says = (destination) => ({ reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'NAVIGATE', ...(destination !== undefined && { destination }) }] }] });
    const held = (id, d, side) => { const x = side === 'spec' ? compareSpec('box', to(id), stored([{ name: 'Bar', ...says(d) }]), named) : compareContract('box', to(id), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', ...says(d) } } }, { ...named, mains: new Map(), icons: new Set() }); return [rows(x, 'reactions').length, x.skipped['reactions.destination: named by one file\'s own id, unread'] || 0]; };
    for (const side of ['spec', 'contract']) assert.deepEqual([held('7:1', { component: 'k-menu' }, side), held('7:1', { component: 'k-other' }, side), held('7:2', { component: 'k-set', variant: 'Open=true' }, side), held('7:2', { component: 'k-set', variant: 'Open=false' }, side), held(null, null, side), held(null, { component: 'k-menu' }, side), held('Bar', { layer: 'Bar' }, side), held('7:1', undefined, side), held('7:1', { layer: 'Bar' }, side), held('Bar', { layer: 'Foo' }, side), held('Bar', { component: 'k-menu' }, side), held('Bar', undefined, side), held('9:9', { layer: 'Bar' }, side)],
      [[0, 0], [1, 0], [0, 0], [1, 0], [0, 0], [1, 0], [0, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [0, 1]], `${side}: one REST names and the store dropped is a difference`);
    { const x = compareSpec('box', to('7:1'), stored([{ name: 'Bar', ...says() }]), { ...named, walk: '0.145.0' }); assert.deepEqual([rows(x, 'reactions'), x.skipped["reactions.destination: stated by REST, not recorded by the store's older walk"]], [[], 1]); } }
  // a word said cleared is none: Figma's having one is a row
  for (const [k, on] of Object.entries({ targetAspectRatio: { targetAspectRatio: { x: 16, y: 9 } }, layoutGrids: { layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }] }, overflowDirection: { overflowDirection: 'VERTICAL_SCROLLING' }, reactions: { interactions: [move] } }))
    assert.deepEqual([{ interactions: [] }, on].map((o) => rows(part(doc([kid('Bar', o)]), { [k]: 'none' }), k).filter((x) => x[0] === 'bar').length), [0, 1], `${k}: none`);
  // what Figma's REST has no word for is said, and never a row: a main axis spread by CSS's two other words, an instance's scale
  const flowed = doc([kid('Bar', { layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'SPACE_BETWEEN' })]);
  const lay = (align) => part(flowed, { layout: { direction: 'row', gap: 0, align, crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } } });
  // covers oracle: main-align-space-evenly main-align-space-around
  for (const w of ['space-evenly', 'space-around']) assert.deepEqual([rows(lay(w), 'layout'), lay(w).skipped[`layout.align ${w}: Figma's REST has no such value`]], [[], 1], w);
  assert.deepEqual([rows(lay('space-between'), 'layout'), rows(lay('center'), 'layout').length], [[], 1]);
  // a word REST does have, stated, is that word: a frame it says is centred, at its start or at its end is none spread evenly
  { const at = (primaryAxisAlignItems, align) => { const x = part(doc([kid('Bar', { layoutMode: 'HORIZONTAL', ...(primaryAxisAlignItems && { primaryAxisAlignItems }) })]), { layout: { direction: 'row', gap: 0, align, crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } } }); return [rows(x, 'layout').length, Object.keys(x.skipped).filter((k) => /^layout\.align/.test(k)).length]; };
    for (const w of ['space-evenly', 'space-around']) assert.deepEqual([at('CENTER', w), at('MIN', w), at('MAX', w), at(null, w), at('SPACE_EVENLY', 'space-evenly')], [[1, 0], [1, 0], [1, 0], [0, 1], [0, 1]], `${w} against a word REST states`); }
  // covers oracle: instance-scale
  { const x = part(doc([kid('Bar')]), { scaleFactor: 1.5 }), y = spec(doc([kid('Bar')]), {}, { scaleFactor: 1.5 }); assert.deepEqual([rows(x, 'scaleFactor'), rows(y, 'scaleFactor'), x.skipped['scaleFactor: REST silent'], y.skipped['scaleFactor: REST silent']], [[], [], 1, 1]); }
  // a shader is a paint or an effect by its type; which one, and what it is set to, is one file's own
  // covers oracle: fill-shader shader-effect
  { const run = (o, says) => part(doc([kid('Bar', o)]), says), P = { fills: [{ type: 'SHADER' }] }, E = { effects: [{ type: 'SHADER', visible: true }] }, L = (type) => ({ shadow: { layers: [{ type }] } });
    assert.deepEqual([run(P, { background: { type: 'SHADER' } }), run(P, { background: '#ff0000' }), run(E, L('SHADER')), run(E, L('NOISE'))].map((x) => [x.rows.filter((r) => /background|shadow/.test(r.kind)).length, Object.entries(x.skipped).filter(([k]) => /shader's id/.test(k)).length]), [[0, 1], [1, 0], [0, 1], [1, 0]]); }
  // a glass's six numbers (GlassEffect, @figma/plugin-typings), the walk's from 0.145.0
  // covers oracle: glass
  { const g = { lightIntensity: 0.8, lightAngle: 45, refraction: 0.5, depth: 20, dispersion: 0.3 }, d = doc([kid('Bar', { effects: [{ type: 'GLASS', visible: true, radius: 12, ...g }] })]), L = (o) => ({ shadow: { layers: [{ type: 'GLASS', blur: 12, ...g, ...o }] } });
    assert.deepEqual([rows(part(d, L()), 'shadow'), rows(part(d, L({ depth: 9 })), 'shadow').length, rows(part(d, { shadow: { layers: [{ type: 'GLASS' }] } }, '0.144.1'), 'shadow')], [[], 1, []]); }
  // a colour outside sRGB is a colour, never a token's name; REST states sRGB's numbers alone, so its value is unread and said
  // covers oracle: color-space
  { const wide = 'color(display-p3 1 0 0)', d = doc([kid('Bar', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }] })]), x = part(d, { background: wide });
    assert.deepEqual([paintOurs(wide), rows(x, 'background'), x.skipped['background: a Display P3 colour, REST names no space'], rows(part(doc([kid('Bar')]), { background: wide }), 'background').length], [wide, [], 1, 1]);
    // the space alone is unread: another channel or another alpha is a row, in a gradient's stop and a shadow too
    assert.deepEqual(['color(display-p3 0 1 0)', 'color(display-p3 1 0.01 0)', 'color(display-p3 1 0 0 / 0.5)', 'color(display-p3 1 0.0019 0)'].map((background) => rows(part(d, { background }), 'background').length), [1, 1, 1, 0]);
    const shade = doc([kid('Bar', { effects: [{ type: 'DROP_SHADOW', visible: true, radius: 4, offset: { x: 0, y: 1 }, color: { r: 1, g: 0, b: 0, a: 0.5 } }] })]), L = (color) => ({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 4, spread: 0, color }] } });
    assert.deepEqual(['color(display-p3 1 0 0 / 0.5)', 'color(display-p3 0 0 1 / 0.5)'].map((c) => rows(part(shade, L(c)), 'shadow').length), [0, 1]); }
  // a grid's tracks and flow and a cell's alignment, where REST states its default or leaves it out (its documentation's default)
  { const grid = (o, cell) => doc([kid('Bar', cell)], { layoutMode: 'GRID', gridColumnCount: 1, gridRowCount: 1, ...o }), g = { columns: 1, rows: 1 }, at = (d, on, c, walk) => spec(d, { grid: { ...g, ...on } }, { cell: { row: 0, column: 0, ...c } }, walk);
    const c0 = { gridRowAnchorIndex: 0, gridColumnAnchorIndex: 0 };
    assert.deepEqual([{ gridAutoTracks: 'NONE', gridItemsPositioning: 'MANUAL' }, {}].flatMap((o) => [{}, { gridAutoTracks: 'ROWS' }, { gridItemsPositioning: 'ROW_AUTO_FLOW' }].map((on) => rows(at(grid(o, c0), on), 'grid').length)), [0, 1, 1, 0, 1, 1]);
    assert.deepEqual([{ gridChildHorizontalAlign: 'AUTO' }, {}].flatMap((o) => [{}, { alignX: 'CENTER' }].map((c) => rows(at(grid({}, { ...c0, ...o }), {}, c), 'cell').length)), [0, 1, 0, 1]); }
  // strokes counted in the layout: REST leaves false out on an auto-layout frame, and says nothing of another layer
  assert.deepEqual([{ layoutMode: 'VERTICAL' }, {}, { layoutMode: 'VERTICAL', strokesIncludedInLayout: true }].map((o) => { const d = doc([kid('Bar', o)]), x = spec(d, {}, { strokesInLayout: true }); return [rows(x, 'strokesInLayout').length, x.skipped['strokesInLayout: REST silent'] || 0]; }), [[1, 0], [0, 1], [0, 0]]);
  // a text one side calls mixed and REST gives one style is a difference
  { const d = { ...doc([{ ...kid('Bar'), type: 'TEXT', characters: 'Hi', style: {}, styles: { text: 'S:1' } }]) }, x = compareSpec('box', d, stored([{ name: 'Bar', type: 'TEXT', textStyle: 'mixed' }]), { ...bare, styles: { 'S:1': { name: 'Body', styleType: 'TEXT' } } }); assert.deepEqual(rows(x, 'textStyle'), [['Bar', 'Body', 'mixed']]); }
  // a placed layer's note is its component's only where its component holds it; a component the answer lacks is said
  { const inst = { ...kid('Bar'), id: '9:1', type: 'INSTANCE', componentId: '8:1', annotations: [] }, main = { id: '8:1', name: 'Main', type: 'COMPONENT', annotations: [{ label: 'Opens a menu' }], children: [] };
    const run = (text, ctx) => { const x = compareSpec('box', doc([inst]), stored([{ name: 'Bar', notes: [{ text }] }]), { ...bare, ...ctx }); return [rows(x, 'notes').length, ...Object.keys(x.skipped).filter((k) => /^notes: a placed/.test(k))]; }, all = readElsewhere([main]);
    assert.deepEqual([run('Opens a menu', all), run('Made up', all), run('Made up', {})], [[0, "notes: a placed layer's, its component's own"], [1], [0, "notes: a placed layer's, its component not in the answer"]]); }
  // a stroke of varying width: REST's typings leave its trait empty, so it is said unread
  // covers oracle: stroke-variable-width
  { const x = part(doc([kid('Bar', { strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], strokeWeight: 2 })]), { border: { color: '#000000', width: 2, variableWidthStrokeProperties: { widthProfile: 'WEDGE' } } }); assert.deepEqual([rows(x, 'border'), x.skipped['border.variableWidthStrokeProperties: REST silent']], [[], 1]); }
  // the words said to be silent are held to every word of Figma's REST specification: one it gains turns this red. The list is
  // the specification's own, written from its openapi.yaml: node test-oracle-figma.mjs --rest-words <openapi.yaml> <commit>
  { const { version, words } = JSON.parse(fs.readFileSync(REST_WORDS, 'utf8')), has = new Set(words), gained = (list) => list.filter((k) => has.has(k));
    assert.deepEqual([gained(UNHEARD), gained([...UNHEARD, 'cornerSmoothing', 'opentypeFlags'])], [[], ['cornerSmoothing', 'opentypeFlags']], `REST ${version} states a word the oracle calls silent: read it, and take it out of NOT_CHECKABLE's silent`);
    assert.ok(UNHEARD.length && UNHEARD.every((k) => NOT_CHECKABLE.some((x) => (x.silent || []).includes(k) && x.reason === 'not in the response')), 'each silent word is one NOT_CHECKABLE gives a reason for');
    assert.deepEqual(restWords("openapi: 3.1.0\ninfo:\n  version: 9.9.9\ncomponents:\n  schemas:\n    Node:\n      properties:\n        leadingTrim:\n          type: string\n", 'c').words.includes('leadingTrim'), true); }
  // …and an answer that states one is said so, on the layer and in its type style, never called silent
  { const d = doc([kid('Bar', { scaleFactor: 2 })]), w = doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular', hangingList: true } }]), said = (x, k) => [x.skipped[`${k}: REST silent`], x.skipped[`${k}: REST states it, and it is not read`]];
    assert.deepEqual([said(part(d, { scaleFactor: 1.5 }), 'scaleFactor'), said(spec(d, {}, { scaleFactor: 1.5 }), 'scaleFactor'), said(part(w, { kind: 'text', hangingList: true }), 'hangingList'), said(spec(w, {}, { type: 'TEXT', hangingList: true }), 'hangingList')], Array(4).fill([undefined, 1])); }
  // two of them Figma's answers do state in a text's style, though its specification names neither (the cached answers of three public
  // libraries: hangingPunctuation true on 170 texts, leadingTrim CAP_HEIGHT on 2): held where stated, said silent where not
  { const w = (style) => doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular', ...style } }]);
    for (const [k, v] of [['hangingPunctuation', true], ['leadingTrim', 'CAP_HEIGHT']]) for (const read of [(d, o) => part(d, { kind: 'text', ...o }), (d, o) => spec(d, {}, { type: 'TEXT', ...o })]) {
      assert.deepEqual([rows(read(w({ [k]: v }), { [k]: v }), k), rows(read(w({ [k]: v }), {}), k).map((r) => r.slice(1))], [[], [[v, undefined]]], k);
      assert.deepEqual([rows(read(w({}), { [k]: v }), k), read(w({}), { [k]: v }).skipped[`${k}: REST silent`]], [[], 1], k); } }
  // the same answer read twice: the same rows and the same skips, byte for byte
  { const d = () => doc([kid('Bar', { cornerRadius: 4, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }], zzNew: 1 })]), once = () => JSON.stringify([part(d(), { radius: 6, background: '#0000ff', scaleFactor: 2 }), spec(d(), {}, { radius: 6, fills: ['#0000ff'], scaleFactor: 2 })]);
    assert.equal(once(), once()); assert.ok(JSON.parse(once()).every((x) => x.rows.length > 1 && Object.keys(x.skipped).length > 1), once()); }
  // a list whose marks hang is the plugin API's alone
  // covers oracle: hanging-list
  { const d = doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular' } }]), x = part(d, { kind: 'text', hangingList: true }), y = spec(d, {}, { type: 'TEXT', hangingList: true }); assert.deepEqual([rows(x, 'hangingList'), rows(y, 'hangingList'), x.skipped['hangingList: REST silent'], y.skipped['hangingList: REST silent']], [[], [], 1, 1]); }
  // a literal face with a bound field is an object: each field held, a bound one as bound
  { const face = { fontSize: 14, fontFamily: 'Brand', fontStyle: 'Semi Bold', fontWeight: 600, lineHeightPx: 20, lineHeightUnit: 'PIXELS' }, d = (bv) => doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: face, boundVariables: bv }]), id = [{ type: 'VARIABLE_ALIAS', id: 'V:1' }];
    const T2 = (o) => ({ kind: 'text', typography: { fontFamily: 'Brand', fontSize: 14, fontWeight: 600, lineHeight: 20, ...o } });
    assert.deepEqual([rows(part(d({ fontSize: id }), T2({ fontSize: 'Font/Size' })), 'typography'), rows(part(d({ fontFamily: id, fontStyle: id }), T2({ fontFamily: { token: 'Font/Brand' }, fontStyle: { token: 'Font/Style' } })), 'typography'), rows(part(d({}), T2({ fontSize: 'Font/Size' })), 'typography').length, rows(part(d({ fontSize: id }), T2({ fontSize: 16 })), 'typography').length, rows(part(d({ fontSize: id }), T2({ fontSize: 'Font/Size', fontStyle: { token: 'Font/Style' } })), 'typography').length], [[], [], 1, 1, 1]);
    // a family or line height is bound only as { token }: a typed family where REST states a binding is a row, and the other way
    const faces = (bv, o) => rows(part(d(bv), T2(o)), 'typography').length;
    assert.deepEqual([faces({ fontFamily: id }, {}), faces({}, { fontFamily: { token: 'Font/Brand' } }), faces({ lineHeight: id }, { lineHeight: { token: 'Font/Line' } }), faces({ lineHeight: id }, {}), faces({}, { lineHeight: { token: 'Font/Line' } })], [1, 1, 0, 1, 1]);
    // a percent of a size that is a token is a number neither side states: said, never a row
    const share = part(d({ fontSize: id }), T2({ fontSize: 'Font/Size', lineHeight: '150%' }));
    assert.deepEqual([rows(share, 'typography'), share.skipped['typography.lineHeight: a percent of a bound size']], [[], 1]);
    assert.deepEqual([rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT', bindings: { fontStyle: 'Font/Style' } }), 'bindings'), rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT' }), 'bindings').length, rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT' }, '0.145.0'), 'bindings')], [[], 1, []]); }
  // what REST states of a layer beside its looks is compared, never a row for want of reading it: its id, the component each
  // swap holds and whether the instance is exposed; the collection of a bound name, which it cannot state, is said by name
  { const at = { ...bare, components: { 'C:1': { key: 'k1', name: 'Size=16', componentSetId: 'S:1' }, 'C:2': { key: 'k2', name: 'Dot' } }, componentSets: { 'S:1': { key: 's1', name: 'Icon' } } };
    const d = (o) => doc([{ ...kid('Bar'), id: '4:2', type: 'INSTANCE', componentId: 'C:2', componentProperties: { 'Icon#1:0': { type: 'INSTANCE_SWAP', value: 'C:1' }, 'Dot#1:1': { type: 'INSTANCE_SWAP', value: 'C:2' }, 'Far#1:2': { type: 'INSTANCE_SWAP', value: '9:9' } }, ...o }]);
    const S1 = { Icon: { id: 'C:1', key: 'k1', setKey: 's1', variant: 'Size=16' }, Dot: { id: 'C:2', key: 'k2' }, Far: { id: '9:9', key: 'kf' } }, K1 = { Icon: 's1', Dot: 'k2', Far: 'kf' };
    const sp = (r, on, walk) => compareSpec('box', r, stored([{ name: 'Bar', type: 'INSTANCE', ...on }], {}), { ...at, walk }), co = (r, says, walk) => compareContract('box', r, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'instance', component: 'Dot', key: 'k2', parent: 'root', ...says } } }, { ...at, walk });
    const count = (x, k) => rows(x, k).length;
    assert.deepEqual([count(sp(d(), { id: '4:2' }), 'id'), count(sp(d(), { id: '4:9' }), 'id'), count(sp(d(), {}, '0.146.0'), 'id') > 0, count(sp(d(), {}, '0.134.0'), 'id')], [0, 1, true, 0], 'a layer\'s id');
    assert.equal(sp(d(), {}, '0.134.0').skipped["id: stated by REST, not recorded by the store's older walk"], 2);
    assert.deepEqual([count(sp(d(), { swaps: S1 }), 'swaps'), count(sp(d(), { swaps: { ...S1, Icon: { ...S1.Icon, variant: 'Size=20' } } }), 'swaps'), count(sp(d(), {}), 'swaps'), count(sp(d(), {}, '0.134.0'), 'swaps')], [0, 1, 1, 0], 'a swap by its component');
    assert.deepEqual([count(co(d(), { withKeys: K1 }), 'withKeys'), count(co(d(), { withKeys: { ...K1, Icon: 's9' } }), 'withKeys'), count(co(d(), {}), 'withKeys'), count(co(d(), {}, '0.134.0'), 'withKeys')], [0, 1, 1, 0], '…and by its key');
    assert.deepEqual([[true, true], [true, undefined], [undefined, true]].flatMap(([r, o]) => [count(sp(d({ isExposedInstance: r }), o ? { exposed: o } : {}), 'exposed'), co(d({ isExposedInstance: r }), o ? { exposed: o } : {}).rows.filter((x) => /exposed/.test(x.kind + x.path)).length]), [0, 0, 1, 1, 1, 1], 'an exposed instance, one only REST states a row of its own (not stated)');
    const held = { collections: { 'C/a': 'Color' } }, two = [sp(d(), held), co(d(), held)];
    assert.deepEqual(two.map((x) => [count(x, 'collections'), x.skipped['collections: compared with nothing']]), [[0, 1], [0, 1]], 'a bound name\'s collection');
    // a swap whose component REST does not name is still one it states: a side without it is a row, and so is another id where the store keeps it
    { const { Far, ...S2 } = S1, { Far: far, ...K2 } = K1, un = (x) => x.skipped['swap REST does not name'] || 0;
      const seen = [sp(d(), { swaps: S1 }), sp(d(), { swaps: S2 }), sp(d(), { swaps: { ...S1, Far: { ...Far, id: '9:8' } } })].map((x) => count(x, 'swaps')), code = [co(d(), { withKeys: K1 }), co(d(), { withKeys: K2 })];
      assert.deepEqual([seen, code.map((x) => count(x, 'withKeys')), un(code[0]) > 0], [[0, 1, 1], [0, 1], true], 'a swap REST names by id alone'); }
    // a slot, which REST lists with an object for its value and the walk's API with none, is a gap that says so, never a row
    { const slotted = d({ componentProperties: { 'Body#1:3': { type: 'SLOT', value: { guid: {} } }, 'On#1:4': { type: 'BOOLEAN', value: true } } }), seen = [sp(slotted, { props: { On: true } }), co(slotted, { with: { On: true } })];
      assert.deepEqual(seen.map((x) => [count(x, 'props') + count(x, 'with'), x.skipped["a slot among an instance's properties, the store silent"]]), [[0, 1], [0, 1]], 'a slot among an instance\'s properties'); }
    // a part's place and name, by which its layer is found, and an empty frame's minimum
    const named = co(d(), { name: 'Bar', whileEmpty: ['minWidth'] }).skipped;
    assert.deepEqual(['parent: what the part\'s layer is found by', 'name: what the part\'s layer is found by', 'whileEmpty: compared with nothing'].map((k) => named[k]), [1, 1, 1]); }
  // a layer two mains around it state: the outer one's component and props are its own whole word, so the swap keys of the
  // component it took out, which the inner one states, go with that component
  { const leaf = { ...kid('Leaf'), id: 'l', type: 'INSTANCE', componentId: 'C:3', componentProperties: { On: { type: 'VARIANT', value: 'yes' } } }, mid = { ...kid('Mid'), id: 'm', type: 'INSTANCE', componentId: 'C:2', overrides: [{ id: 'l', overriddenFields: ['fills'] }], children: [leaf] }, out = { ...kid('Out'), id: 'o', type: 'INSTANCE', componentId: 'C:1', overrides: [{ id: 'm', overriddenFields: ['opacity'] }], children: [mid] };
    const at = { ...bare, components: { 'C:1': { key: 'ko', name: 'Out' }, 'C:2': { key: 'km', name: 'Mid' }, 'C:3': { key: 'kt', name: 'Tick' } } };
    const main = (component, key, parts) => ({ contract: 1, component, figma: { name: component, key }, props: {}, variants: [], anatomy: { root: { kind: 'container' }, ...parts } });
    const tick = { kind: 'instance', parent: 'mid', component: 'Tick', key: 'kt', with: { On: 'yes' } };
    const keys = (over) => compareContract('box', doc([out]), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, out: { kind: 'instance', component: 'Out', key: 'ko', parent: 'root' } } },
      { ...at, mains: (k) => ({ ko: main('Out', 'ko', { mid: { kind: 'instance', parent: 'root', component: 'Mid', key: 'km' }, leaf: { ...tick, ...over } }), km: main('Mid', 'km', { leaf: { kind: 'instance', parent: 'root', component: 'Dot', key: 'kd', with: { Glyph: 'A' }, withKeys: { Glyph: 'ka' } } }) })[k] || null }).rows.filter((x) => /withKeys/.test(x.kind)).map((x) => x.ours);
    assert.deepEqual([keys({}), keys({ withKeys: { Glyph: 'kb' } })], [[], [{ Glyph: 'kb' }]], 'the outer main\'s word on what it swapped in'); }
  // a pattern's source by its component's key, a layer's unread
  { const named = { ...bare, components: { '7:1': { key: 'k-dot', name: 'Dot' } }, mains: new Map(), icons: new Set() }, P = { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1 };
    const run = (sourceNodeId, source) => { const x = compareContract('box', doc([kid('Bar', { fills: [{ ...P, sourceNodeId }] })]), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', background: { ...P, ...(source && { source }) } } } }, named); return [rows(x, 'background').length, x.skipped['background.source: named by one file\'s own id, unread'] || 0]; };
    assert.deepEqual([run('7:1', { component: 'k-dot' }), run('7:1', { component: 'k-x' }), run('Bar', { layer: 'Bar' }), run('7:1'), run('7:1', { layer: 'Bar' }), run('Bar', { layer: 'Foo' }), run('9:9', { layer: 'Bar' })], [[0, 0], [1, 0], [0, 0], [1, 0], [1, 0], [1, 0], [0, 1]]); }
  // GET /v1/files/:key/variables/local in its documented shape (developers.figma.com/docs/rest-api/variables-endpoints;
  // GetLocalVariablesResponse, figma/rest-api-spec dist/api_types.ts:6773), made here: no live answer has met it
  const v = (id, name, o) => ({ id, name, key: `k${id}`, variableCollectionId: 'C:1', resolvedType: 'COLOR', remote: false, description: '', hiddenFromPublishing: false, scopes: ['ALL_SCOPES'], codeSyntax: {}, valuesByMode: { '1:0': { r: 1, g: 0, b: 0, a: 1 }, '1:1': { r: 0, g: 0, b: 0, a: 1 } }, ...o });
  const answer = { status: 200, error: false, meta: { variableCollections: { 'C:1': { id: 'C:1', name: 'Color', key: 'kc', modes: [{ modeId: '1:0', name: 'Light' }, { modeId: '1:1', name: 'Dark' }], defaultModeId: '1:0', remote: false, hiddenFromPublishing: false, variableIds: ['V:1', 'V:2'] } },
    variables: { 'V:1': v('V:1', 'Red', { hiddenFromPublishing: true }), 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': { type: 'VARIABLE_ALIAS', id: 'V:1' }, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } };
  const token = (o) => ({ collections: { Color: { modes: ['Light', 'Dark'], values: {}, alias: { Light: { Danger: 'Red' }, Dark: {} }, scopes: { Red: ['ALL_SCOPES'], Danger: ['FRAME_FILL', 'TEXT_FILL'] }, codeSyntax: { Danger: { WEB: '--danger' } }, hidden: ['Red'], ...o } } });
  const off = (o) => compareVariables(token(o), answer).rows.map((r) => [r.kind, r.path, r.figma, r.ours]);
  assert.deepEqual(off({}), []);
  assert.deepEqual(off({ types: { Red: 'COLOR', Danger: 'STRING' } }), [['variables:type', 'Color/Danger', 'COLOR', 'STRING']]);
  // covers oracle: var-alias var-scopes var-code-syntax var-hidden
  assert.deepEqual(off({ alias: { Light: {}, Dark: { Danger: 'Red' } } }), [['variables:alias', 'Color/Danger @Light', 'Red', null], ['variables:alias', 'Color/Danger @Dark', null, 'Red']]);
  assert.deepEqual(off({ scopes: { Red: ['ALL_SCOPES'], Danger: ['TEXT_FILL'] } }), [['variables:scopes', 'Color/Danger', ['FRAME_FILL', 'TEXT_FILL'], ['TEXT_FILL']]]);
  assert.deepEqual(off({ codeSyntax: {} }), [['variables:codeSyntax', 'Color/Danger', { WEB: '--danger' }, {}]]);
  assert.deepEqual(off({ hidden: ['Danger'] }), [['variables:hidden', 'Color/Red', true, false], ['variables:hidden', 'Color/Danger', false, true]]);
  assert.deepEqual(compareVariables({ collections: {} }, answer).rows.map((r) => [r.kind, r.path, r.ours]), [['variables:collection', 'Color', 'missing']]);
  // the run reads them once a project, kept for --offline; a refusal (Enterprise alone has the endpoint) is said, never a red
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-variables-')), lines = [], asked = [], log = (l) => lines.push(l);
    const get = async (p) => { asked.push(p); return answer; }, no = async () => { throw new Error('figma /v1/files/K/variables/local: 403 no scope'); };
    const read = [await readVariables(no, 'K', { cache: dir, log }), await readVariables(no, 'K', { cache: dir, offline: true, log }), await readVariables(get, 'K', { cache: dir, log }), await readVariables(no, 'K', { cache: dir, offline: true, log })];
    assert.deepEqual([read, asked, lines], [[null, null, answer, answer], ['/v1/files/K/variables/local'], ['variables not read: figma /v1/files/K/variables/local: 403 no scope', 'variables not read: none kept']]);
    fs.rmSync(dir, { recursive: true }); }
  // a colour of another colour and an opacity (developers.figma.com/docs/plugins/api/VariableValue): no alias, and never read as none
  // covers oracle: var-composed-color
  { const mixed = (raw) => ({ ...answer, meta: { ...answer.meta, variables: { ...answer.meta.variables, 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': raw, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } }), id = { type: 'VARIABLE_ALIAS', id: 'V:1' };
    const held = (Danger, more = {}, plugin = '0.148.1') => { const x = compareVariables({ _meta: { plugin }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Red: '#ff0000', ...(Danger && { Danger }) } } }), ...more }, mixed({ color: id, opacity: 40 })); return [x.rows.map((r) => [r.kind, r.path, r.figma, r.ours]), Object.keys(x.skipped).filter((k) => /^value/.test(k))]; };
    const red = { variable: 'Red', collection: 'Color' }, at = 'Color/Danger @Light';
    assert.deepEqual([held({ color: red, opacity: 40 }), held({ color: { ...red, variable: 'Blue' }, opacity: 40 }), held({ color: red, opacity: 50 }), held({ color: '#ff0000', opacity: 40 }), held('#ff0000')],
      [[[], []], [[['variables:value', `${at} color`, 'Red', 'Blue']], []], [[['variables:value', `${at} opacity`, 40, 50]], []], [[['variables:value', `${at} color`, 'Red', '#ff0000']], []], [[['variables:value', at, 'a colour and an opacity', '#ff0000']], []]], 'each part held to the variable it names or its value');
    // another library's collection of that name, told by its id; what the store does not settle is a skip by name
    const two = (color, plugin) => { const t = token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Red: '#ff0000', Danger: { color, opacity: 40 } } } }); t.collections['Color (remote)'] = { id: 'C:9', remote: true, modes: ['Light'], values: { Light: { Red: '#00ff00' } } }; return held(null, t, plugin); };
    const unsettled = "value: a composed colour's variable, its collection not settled by the store";
    assert.deepEqual([two(red), two({ ...red, collection: 'Color (remote)' }), two(red, '0.148.0'), held({ color: { variable: 'V:1' }, opacity: 40 }), held(null)],
      [[[], []], [[['variables:value', `${at} color collection`, 'C:1', ['C:9']]], []], [[], [unsettled]], [[], [unsettled]], [[], ['value: the store keeps none']]]);
    const own = compareVariables({ _meta: { plugin: '0.148.1' }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Danger: { color: '#ff0000', opacity: { variable: 'Gone', collection: 'Color' } } } } }) }, mixed({ color: { r: 1, g: 0, b: 0 }, opacity: { type: 'VARIABLE_ALIAS', id: 'V:7' } }));
    assert.deepEqual([own.rows, own.skipped['alias: its target is not in the answer']], [[], 1]);
    const plain = compareVariables({ _meta: { plugin: '0.148.1' }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Danger: { color: '#ff0000', opacity: 40 } } } }) }, mixed({ color: { r: 1, g: 0, b: 0 }, opacity: { type: 'VARIABLE_ALIAS', id: 'V:7' } }));
    assert.deepEqual(plain.rows.map((r) => [r.path, r.figma, r.ours]), [[`${at} opacity`, 'V:7', 40]], 'an opacity bound to a variable the answer does not name, kept as a plain number'); }
  // covers oracle: var-easing-timing
  { const types = { Red: 'EASING', Danger: 'TIMING' }, untyped = structuredClone(answer); for (const x of Object.values(untyped.meta.variables)) delete x.resolvedType;
    assert.deepEqual(off({ types }), [['variables:type', 'Color/Red', 'COLOR', 'EASING'], ['variables:type', 'Color/Danger', 'COLOR', 'TIMING']], 'a type REST states is held, whatever the store calls it');
    const x = compareVariables(token({ types }), untyped); assert.deepEqual([x.rows, x.skipped['type: REST silent']], [compareVariables(token({}), answer).rows, 2]); }
  // an alias to a variable the answer does not name: the store that holds a plain value there, or another id, differs
  { const gone = { ...answer, meta: { ...answer.meta, variables: { ...answer.meta.variables, 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': { type: 'VARIABLE_ALIAS', id: 'V:7' }, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } };
    const run = (alias, Danger) => { const x = compareVariables(token({ alias: { Light: alias, Dark: {} }, values: { Light: { Danger } } }), gone); return [x.rows.map((r) => [r.kind, r.path, r.figma, r.ours]), x.skipped['alias: its target is not in the answer'] || 0]; }, at = 'Color/Danger @Light';
    assert.deepEqual([run({ Danger: 'Far' }, '#ff0000'), run({}, { type: 'VARIABLE_ALIAS', id: 'V:7' }), run({}, undefined), run({}, '#ff0000'), run({}, { type: 'VARIABLE_ALIAS', id: 'V:8' })],
      [[[], 1], [[], 0], [[], 1], [[['variables:alias', at, 'V:7', '#ff0000']], 0], [[['variables:alias', at, 'V:7', 'V:8']], 0]]); }
  assert.deepEqual([compareVariables(token({ scopes: undefined, codeSyntax: undefined }), answer).skipped, compareVariables(token({}), { meta: {} }).checked], [{ 'type: the store keeps none': 2, 'scopes: the store keeps none': 2, 'codeSyntax: the store keeps none': 2 }, 0], 'a store from before a fact was kept is unread, and an empty answer checks nothing');
}
/* ---- nothing falls silent: what a store's older walk could not hold, and what either side leaves out, is a skip by name */
{
  const at = { relativeTransform: T(3, 4), size: { x: 10, y: 10 } }, ink = { r: 0, g: 0, b: 0, a: 1 };
  const doc = (o) => ({ id: '1:1', name: 'Box', type: 'COMPONENT', relativeTransform: T(0, 0), size: { x: 50, y: 50 }, children: [{ id: '1:2', name: 'Bar', type: 'FRAME', ...at, ...o }] });
  const by = (walk) => ({ styles: {}, components: {}, componentSets: {}, mains: () => null, icons: new Set(), walk });
  const spec = (d, on, walk) => compareSpec('box', d, { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, children: [{ name: 'Bar', type: 'FRAME', w: 10, h: 10, x: 3, y: 4, index: 0, ...on }] }] }, by(walk));
  const part = (d, says, walk) => compareContract('box', d, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', ...says } } }, by(walk));
  const OLD = (k) => `${k}: stated by REST, not recorded by the store's older walk`;
  const wrap = { layoutMode: 'HORIZONTAL', layoutWrap: 'WRAP', counterAxisAlignContent: 'SPACE_BETWEEN' }, line = { strokes: [{ type: 'SOLID', color: ink }], strokeWeight: 1, strokeAlign: 'INSIDE' };
  const link = { interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }] };
  for (const [o, sk, ck] of [[wrap, 'counterAxisAlignContent', 'layout'], [{ ...line, strokeMiterAngle: 60 }, 'strokeMiterLimit', 'border'], [{ ...line, strokeJoin: 'ROUND' }, 'strokeJoin', 'border'], [{ blendMode: 'NORMAL' }, 'blendMode', 'blend'],
    [{ fills: [{ type: 'SOLID', color: ink, blendMode: 'MULTIPLY' }] }, 'fills', 'background'], [{ scrollBehavior: 'STICKY_SCROLLS' }, 'position', 'position'], [{ overflowDirection: 'VERTICAL_SCROLLING' }, 'overflowDirection', 'overflowDirection'], [link, 'reactions', 'reactions']]) {
    const d = doc(o), was = [spec(d, {}, '0.143.0'), part(d, {}, '0.143.0')], now = [spec(d, {}), part(d, {})];
    assert.deepEqual(was.map((x, i) => x.skipped[OLD([sk, ck][i])]), [1, 1], `${sk}: an older walk's silence is counted, by name`);
    assert.deepEqual(now.map((x, i) => x.skipped[OLD([sk, ck][i])]), [undefined, undefined], `${sk}: and the newest walk's is held, never excused`);
    assert.ok(now.every((x) => x.rows.length > 0), `${sk}: a row there`);
  }
  // every field a stored layer or a part holds is compared or skipped by its name, one nobody has heard of included
  const names = (x) => [...x.rows.map((r) => r.kind.split(':')[1]), ...Object.keys(x.skipped).map((k) => k.split(/[:. ]/)[0])];
  const odd = (keys) => Object.fromEntries(keys.map((k) => [k, ['zz']])), S = ['paths', 'outline', 'unrecorded', 'reactions', 'zzNew'], C = ['paths', 'modes', 'canvas', 'shows', 'filled', 'order', 'zzNew'];
  for (const walk of [undefined, '0.143.0']) {
    const a = names(spec(doc({}), { ...odd(S), reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [] }] }, walk)), b = names(part(doc({}), odd(C), walk));
    assert.deepEqual([S.filter((k) => !a.includes(k)), C.filter((k) => !b.includes(k))], [[], []], 'a field compared nowhere says so');
  }
}
/* ---- what the walk keeps of a layer and REST states too: its modes' ids, its export presets, an opened instance's layers,
   a bare icon's colour. Each held both ways: the same fact is no row, another, a missing or a made-up one is */
{
  const ink = { r: 0, g: 0, b: 0, a: 1 }, at = { relativeTransform: T(3, 4), size: { x: 10, y: 10 } };
  const bound = (id) => ({ type: 'SOLID', color: ink, boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } });
  const ctx = (walk, remote = false) => ({ styles: {}, components: { '9:1': { key: 'k1', name: 'Star', remote } }, componentSets: {}, mains: () => null, icons: new Set(['Star']), walk });
  const rows = (rest, on, c = ctx()) => compareSpec('box', { id: '1:1', name: 'Box', type: 'COMPONENT', relativeTransform: T(0, 0), size: { x: 50, y: 50 }, children: [{ id: '1:2', name: 'Bar', type: 'FRAME', ...at, ...rest }] },
    { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', id: '1:1', w: 50, h: 50, children: [{ name: 'Bar', type: 'FRAME', id: '1:2', w: 10, h: 10, x: 3, y: 4, index: 0, ...on }] }] }, c);
  const of = (kind, ...a) => rows(...a).rows.filter((r) => r.kind === kind).map((r) => [r.path, r.figma, r.ours]);
  // covers oracle: explicit-mode
  const dark = { explicitVariableModes: { 'C:1': '1:0' } }, kept = { modes: { Theme: 'Dark' } };
  assert.deepEqual([of('spec:modeIds', dark, { ...kept, modeIds: { 'C:1': '1:0' } }), of('spec:modeIds', dark, { ...kept, modeIds: { 'C:1': '1:1' } }).length, of('spec:modeIds', dark, kept).length, of('spec:modeIds', {}, { modeIds: { 'C:1': '1:0' } }).length, of('spec:modeIds', dark, kept, ctx('0.134.0')).length], [[], 1, 1, 1, 0], 'the mode Figma states, no other, and none asked of a walk from before it was kept');
  const png = { suffix: '@2x', format: 'PNG', constraint: { type: 'SCALE', value: 2 } }, svg = { suffix: '', format: 'SVG', constraint: { type: 'SCALE', value: 1 } }, out = { exportSettings: [png, svg] };
  const both = [{ format: 'PNG', constraint: 'SCALE', value: 2, suffix: '@2x' }, { format: 'SVG' }];
  assert.deepEqual([of('spec:exports', out, { exports: both }), of('spec:exports', out, { exports: [{ ...both[0], value: 3 }, both[1]] }).length, of('spec:exports', out, {}).length, of('spec:exports', {}, { exports: both }).length, of('spec:exports', out, {}, ctx('0.134.0')).length], [[], 1, 1, 1, 0], 'each preset, an SVG said without the scale REST gives it');
  // covers oracle: instance-overrides
  const leaf = { id: 'I1:2;9:2', name: 'Shape', type: 'VECTOR', relativeTransform: T(1, 1), size: { x: 4, y: 4 } }, mine = { name: 'Shape', type: 'VECTOR', id: 'I1:2;9:2', w: 4, h: 4, x: 1, y: 1 };
  const inst = (more = {}) => ({ type: 'INSTANCE', componentId: '9:1', overrides: [], children: [leaf], ...more }), held = { type: 'INSTANCE', instanceOf: 'Star', instanceOfKey: 'k1' };
  const layers = (children) => rows(inst(), { ...held, children }, ctx(undefined, true)).rows.filter((r) => /Shape|Ghost/.test(r.path)).map((r) => [r.kind, r.path]);
  assert.deepEqual([layers([mine]), layers([mine, { ...mine, name: 'Ghost', id: 'I1:2;9:3' }]), layers([]), layers([{ ...mine, w: 5 }])],
    [[], [['spec:layer', 'Bar > Ghost']], [['spec:layer', 'Bar > Shape']], [['spec:w', 'Bar > Shape']]], "a layer kept in an instance with no override is Figma's own: a made-up, a lost and a changed one are rows");
  assert.equal(rows(inst(), held, ctx(undefined, true)).skipped["children: an instance kept bare, its component's own"], 1, 'and one kept bare is a skip by name');
  const icon = (...fills) => inst({ children: fills.map((f, i) => ({ ...leaf, id: `I1:2;9:${i + 2}`, name: `Shape ${i}`, fills: [f] })) }), glyph = (rest, says, c) => of('spec:glyph', rest, { ...held, ...(says && { glyph: says }) }, c).length;
  const red = { type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } };
  assert.deepEqual([glyph(icon(bound('V:1')), 'Ink'), glyph(icon(bound('V:1'), bound('V:1')), 'Ink'), glyph(icon(bound('V:1'))), glyph(icon(red), 'Ink'), glyph(icon(), 'Ink'), glyph(icon(bound('V:1'), red), 'Ink'), glyph(icon({ ...bound('V:1'), opacity: 0.5 }), 'Ink'), glyph(icon(bound('V:1')), null, ctx('0.133.0'))],
    [0, 0, 1, 1, 1, 1, 1, 0], 'one bound colour is held as bound; none kept, a literal, none painted, two colours or a thinned one is a row');
  const flips = rows({ ...icon(bound('V:1')), componentProperties: { 'Dot#1:0': { type: 'BOOLEAN', value: true } } }, { ...held, glyph: 'Ink' });
  assert.deepEqual([flips.rows.filter((r) => r.kind === 'spec:glyph').length, flips.skipped["glyph: an instance's own booleans or swaps may draw other layers than its component"]], [0, 1], 'what REST cannot say of the component is a skip by name');
}
/* ---- a text REST measures two ways, its component's width kept by the store: what hugs, fills beside and follows it is held to
   Figma's own layout at that width, and any other value is a row */
{
  const text = (id, w, more = {}) => ({ id, name: 'Keys', type: 'TEXT', characters: '⌘C', style: { fontFamily: 'Face', fontSize: 14, textAutoResize: 'WIDTH_AND_HEIGHT' }, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', relativeTransform: T(0, 0), size: { x: w, y: 20 }, ...more });
  const end = (more) => ({ id: '1:4', name: 'End', type: 'FRAME', layoutMode: 'HORIZONTAL', itemSpacing: 8, layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', relativeTransform: T(56, 0), size: { x: 44, y: 20 }, children: [text('I1:4;9:3', 16, more), { id: '1:5', name: 'Mark', type: 'RECTANGLE', layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', relativeTransform: T(24, 0), size: { x: 20, y: 20 } }] });
  const box = (more, rest = {}) => ({ id: '1:1', name: 'Box', type: 'COMPONENT', layoutMode: 'HORIZONTAL', itemSpacing: 12, layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'HUG', relativeTransform: T(0, 0), size: { x: 100, y: 20 }, children: [{ id: '1:2', name: 'Body', type: 'RECTANGLE', layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FIXED', relativeTransform: T(0, 0), size: { x: 44, y: 20 } }, end(more)], ...rest });
  const run = ({ body = 39, endX = 51, endW = 49, keys = 21, mark = 29 } = {}, main = text('9:3', 21), more = {}, rest = {}) => {
    const r = compareSpec('box', box(more, rest), { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', id: '1:1', w: 100, h: 20, children: [{ name: 'Body', type: 'RECTANGLE', id: '1:2', w: body, h: 20, x: 0, y: 0 }, { name: 'End', type: 'FRAME', id: '1:4', w: endW, h: 20, x: endX, y: 0, children: [{ name: 'Keys', type: 'TEXT', id: 'I1:4;9:3', w: keys, h: 20, x: 0, y: 0, text: '⌘C' }, { name: 'Mark', type: 'RECTANGLE', id: '1:5', w: 20, h: 20, x: mark, y: 0 }] }] }] },
      { styles: {}, components: {}, componentSets: {}, mains: () => null, ...readElsewhere([main]) });
    return [r.rows.filter((x) => ['spec:w', 'spec:x'].includes(x.kind)).map((x) => `${x.path.split(' > ').pop()} ${x.kind.slice(5)} ${x.ours}`), Object.entries(r.skipped).filter(([k]) => k.includes('hugging text')).reduce((n, [, v]) => n + v, 0)];
  };
  const all = ['Body w 39', 'End w 49', 'End x 51', 'Keys w 21', 'Mark x 29'];
  const sorted = (r) => [r[0].sort(), r[1]];
  assert.deepEqual(sorted(run()), [[], 5], "the store's layout at the width the text's component has: five skips by name");
  assert.deepEqual(run({ body: 44, endX: 56, endW: 44, keys: 16, mark: 24 }), [[], 0], "the instance's own width is a plain match");
  assert.deepEqual([run({ keys: 22 }), run({ body: 40 }), run({ endX: 52 }), run({ endW: 48 }), run({ mark: 30 })], [[['Keys w 22'], 4], [['Body w 40'], 4], [['End x 52'], 4], [['End w 48'], 4], [['Mark x 30'], 4]], 'a third value is a row, each layer alone');
  assert.deepEqual([run({}, text('9:3', 16)), run({}, text('9:3', 21, { characters: '⌘V' })), run({}, text('9:3', 21, { style: { fontFamily: 'Face', fontSize: 16 } })), run({}, text('9:4', 21))].map(sorted), Array(4).fill([all, 0]), 'a component that agrees, says other words, another style, or is not read excuses nothing');
  assert.deepEqual(sorted(run({}, undefined, {}, { layoutWrap: 'WRAP' }))[0], ['Body w 39', 'End w 49', 'End x 51'], 'a layout not settled here stays a row');
}
/* ---- a bare icon whose layers the component around it paints over: listed there, never again on the instance placed of it.
   The store's glyph is the icon's own colour, which REST does not show here */
{
  const leaf = (id) => ({ id, name: 'Shape', type: 'VECTOR', fills: [], relativeTransform: T(1, 1), size: { x: 4, y: 4 } }), at = { relativeTransform: T(0, 0), size: { x: 10, y: 10 } };
  const run = (fields, id = 'I5:2;9:2') => {
    const elsewhere = readElsewhere([{ id: '5:1', type: 'COMPONENT', children: [{ id: '5:2', type: 'INSTANCE', overrides: [{ id, overriddenFields: fields }] }] }]);
    const r = compareSpec('box', { id: '1:1', name: 'Box', type: 'COMPONENT', ...at, children: [{ id: 'I1:2;5:2', name: 'Star', type: 'INSTANCE', componentId: '9:1', overrides: [], ...at, children: [leaf('I1:2;5:2;9:2')] }] },
      { name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', id: '1:1', w: 10, h: 10, children: [{ name: 'Star', type: 'INSTANCE', id: 'I1:2;5:2', instanceOf: 'Star', instanceOfKey: 'k1', glyph: 'Ink', w: 10, h: 10, x: 0, y: 0 }] }] },
      { styles: {}, components: { '9:1': { key: 'k1', name: 'Star', remote: false } }, componentSets: {}, mains: () => null, icons: new Set(['Star']), ...elsewhere });
    return [r.rows.filter((x) => x.kind === 'spec:glyph').length, r.skipped["glyph: an instance around the icon paints its layers over, its component's own colour not read"] || 0];
  };
  assert.deepEqual([run(['fills']), run(['name']), run(['fills'], 'I5:2;9:7'), run(['fills'], 'I5:3;9:2')], [[0, 1], [1, 0], [1, 0], [1, 0]], 'painted over is a skip by name; another field, another layer or another instance listed leaves the row');
}
console.log('oracle-figma: ok');
