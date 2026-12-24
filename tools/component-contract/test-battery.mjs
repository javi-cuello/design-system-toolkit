#!/usr/bin/env node
/*
 * The battery: made-up contracts, one per cell of the translation table (rules.mjs) — sizing (direction × the box's
 * size × the child's along and across), alignment (direction × along × across), placement (every constraint pair, in
 * a frame and in an auto layout), and the odd ones (an empty box, a negative gap, wrap, min/max, padding per side) —
 * each sent round a path and held to itself by value, never by render. Abstracted from components: a cell that fails
 * here fails in every component that has it.
 *
 *   node tools/component-contract/test-battery.mjs                    contract → to-code's CSS → Chrome → the authored
 *                                                                      reader and the table (from-code's) → contract
 *   node tools/component-contract/test-battery.mjs --figma <fileKey>   also contract → to-figma → the real file → the
 *                                                                      snapshot's walk and derive → contract
 *
 * The browser half skips, saying so, without Chrome (the exit is 0 when the Figma half ran green). The Figma half runs in Node
 * on every run against offline-figma's stand-in (offlineSide: the drawing, then the snapshot's walk and derive); with --figma it
 * also runs in the real file, through a running service the file is connected to (it draws into the file it is given: a scratch file). It belongs to no library: it makes
 * its own fixtures in the file (FIXTURES: two local text styles and a local colour variable, under Battery), and the
 * drawing takes them from the file as a drawing in a library's own file does (to-figma's K.ownFile), never by import.
 * Every run first holds FIXTURES to a fake figma (fixturesSelfTest).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toCss } from './to-code.mjs';
import { sizeFromCss, layoutFromCss, placeFromCss, styleFromCss, linesFromCss, autoResizeOf, LINES_CSS } from './rules.mjs';
import { tokenNames } from './to-code.mjs';
import { sidesOf } from './coverage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const argv = process.argv.slice(2);
// a flag's value; a flag given with none (at the end, or followed by another flag) is refused, never read as absent
const opt = (k) => {
  const i = argv.indexOf(k);
  if (i < 0) return null;
  if (argv[i + 1] == null || argv[i + 1].startsWith('--')) { console.error(`${k} takes a value: test-battery.mjs [--figma <scratch fileKey>]`); process.exit(2); }
  return argv[i + 1];
};

/* ---- the fixtures ---- */
// what the text cases are drawn with, the same names on both paths: in Figma, local to the scratch file (FIXTURES)
export const FIXTURE_SPEC = {
  styles: [
    { name: 'Battery/Body', font: { family: 'Inter', style: 'Regular' }, fontSize: 14, lineHeight: 20 },
    { name: 'Battery/Label', font: { family: 'Inter', style: 'Medium' }, fontSize: 12, lineHeight: 16 },
  ],
  colour: { collection: 'Battery', name: 'Battery/Text', value: { r: 0.12, g: 0.14, b: 0.16, a: 1 }, scopes: ['TEXT_FILL'] },
};
const NAMES = { styles: FIXTURE_SPEC.styles.map((s) => s.name), colour: FIXTURE_SPEC.colour.name };

/* Run in the scratch file (through the bridge, or against a fake `figma` in the self-test): each fixture found by its
   name, made where missing and set back to the spec where it drifted (the colour's scopes too), so a second run changes
   nothing. Its keys, the local ones, are what the drawing binds by (the file holds them: K.ownFile takes them from it);
   `made` and `set` say what this run changed. Refused, changing nothing: while a drawing runs in the file (BEFORE's
   rule: a token beating within the minute), where another variable holds the colour's name (any type, any
   collection: the walk is told no name is shared), and where another style holds a text style's name (a second text
   style of it, or a colour, effect or grid style: the walk records a text's style by its name). */
export const FIXTURES = async (spec) => {
  const beat = +figma.root.getSharedPluginData('toolkit.roundtrip', 'to-figma-beat') || 0, running = +figma.root.getSharedPluginData('toolkit.roundtrip', 'to-figma-running') || 0;
  if (running && Date.now() - Math.max(beat, running) < 60000) return { refused: `another drawing is still running in this file (last heard ${Math.round((Date.now() - Math.max(beat, running)) / 1000)} s ago); wait for it` };
  const c = spec.colour;
  const cols = await figma.variables.getLocalVariableCollectionsAsync();
  let col = cols.find((x) => x.name === c.collection);
  const named = (await figma.variables.getLocalVariablesAsync()).filter((x) => x.name === c.name);
  const clash = named.filter((x) => !(col && x.variableCollectionId === col.id && x.resolvedType === 'COLOR'));
  if (clash.length) return { refused: `${clash.length} other variable(s) named ${c.name} in this file (${clash.map((x) => `${x.resolvedType} in ${(cols.find((k) => k.id === x.variableCollectionId) || { name: 'another collection' }).name}`).join(', ')}); the battery's colour must be the only one of its name` };
  const local = await figma.getLocalTextStylesAsync();
  const others = [...await figma.getLocalPaintStylesAsync(), ...await figma.getLocalEffectStylesAsync(), ...await figma.getLocalGridStylesAsync()];
  const styleClash = spec.styles.map((s) => ({ name: s.name, text: local.filter((x) => x.name === s.name).length, other: others.filter((x) => x.name === s.name).map((x) => x.type) })).filter((x) => x.text > 1 || x.other.length);
  if (styleClash.length) return { refused: `${styleClash.map((x) => `${x.name} is held by ${[x.text > 1 && `${x.text} text styles`, ...x.other.map((t) => `a ${t} style`)].filter(Boolean).join(' and ')}`).join('; ')} in this file; each of the battery's text styles must be the only style of its name` };
  const out = { styles: {}, vars: {}, made: [], set: [] };
  for (const s of spec.styles) {
    let st = local.find((x) => x.name === s.name);
    if (!st) { st = figma.createTextStyle(); st.name = s.name; out.made.push(s.name); }
    const f = st.fontName, lh = st.lineHeight;
    if (!(f && f.family === s.font.family && f.style === s.font.style && st.fontSize === s.fontSize && lh && lh.unit === 'PIXELS' && lh.value === s.lineHeight)) {
      await figma.loadFontAsync(s.font);
      st.fontName = s.font; st.fontSize = s.fontSize; st.lineHeight = { unit: 'PIXELS', value: s.lineHeight };
      if (!out.made.includes(s.name)) out.set.push(s.name);
    }
    out.styles[s.name] = st.key;
  }
  if (!col) { col = figma.variables.createVariableCollection(c.collection); out.made.push(c.collection); }
  let v = named[0];
  if (!v) { v = figma.variables.createVariable(c.name, col, 'COLOR'); out.made.push(c.name); }
  const now = v.valuesByMode[col.defaultModeId];
  const drifted = !(now && typeof now === 'object' && 'r' in now && ['r', 'g', 'b', 'a'].every((k) => Math.abs((now[k] ?? 1) - c.value[k]) < 1 / 512));
  if (drifted) v.setValueForMode(col.defaultModeId, c.value);
  const scoped = [...(v.scopes || [])].sort().join() === [...c.scopes].sort().join();
  if (!scoped) v.scopes = [...c.scopes];
  if ((drifted || !scoped) && !out.made.includes(c.name)) out.set.push(c.name);
  out.vars[c.name] = v.key;
  return out;
};

/* Every file a registered project uses, by key: the files its routing block names (its libraries, tokens and icons
   sources, screens), and each components library's own, its tokens source (sourceLibrary) and its draw scratch file
   (draw.scratch). The battery writes fixtures into none of them. `P` is projects.cjs, handed in by the self-test. */
export function projectFiles(P = req('../snapshot/projects.cjs')) {
  const out = new Map();
  for (const pr of P.projects().list) {
    const keys = Object.values(pr.files || {}).flat().map((f) => f && f.key);
    for (const [k, lib] of Object.entries(P.auditContext(pr.doc).libraries || {})) keys.push(k, lib.sourceLibrary, (lib.draw || {}).scratch);
    for (const k of keys) if (typeof k === 'string' && k) out.set(k, pr.name);
  }
  return out;
}

/* The keys a drawing of the battery takes, from what FIXTURES returned: the file's own (ownFile), nothing else to
   import, and the colour's own value where its variable cannot be bound. */
export const batteryKeys = (fx, spec = FIXTURE_SPEC) => {
  const hex = '#' + ['r', 'g', 'b'].map((k) => Math.round(spec.colour.value[k] * 255).toString(16).padStart(2, '0')).join('');
  return { ownFile: true, styles: { ...fx.styles }, vars: { ...fx.vars }, values: { [spec.colour.name]: hex }, icons: {}, iconContainer: null, fillStyles: {}, fillStyleColours: {}, held: {}, effects: {}, modes: {}, variants: {}, textVars: {} };
};

/* ---- the cases ---- */
// the text styles and the colour a text case is drawn with (FIXTURE_SPEC's)
export function battery({ styles = NAMES.styles, colour = NAMES.colour } = {}) {
  const A = {};
  let k = 0;
  const part = (id, e) => { A[id] = { kind: 'container', ...e }; };
  const L = (direction, extra = {}) => ({ direction, gap: 4, padding: { top: 0, end: 0, bottom: 0, start: 0 }, align: 'start', crossAlign: 'start', ...extra });
  const label = {};
  const covers = {};
  // (the capabilities a case holds on the browser path where they differ from its own: what that path reads back, and the
  // size the box renders at, by Figma's rule, where a case says one)
  const browserCovers = {}, renders = {};
  // a case, and the capabilities (capabilities.json) it holds
  const box = (name, e, caps = []) => { const id = `k${k}`; label[id] = name; covers[id] = caps; part(id, { parent: 'root', order: k++, ...e }); return id; };
  const filler = (p, order) => part(`${p}/a${order}`, { parent: p, order, width: 40, height: 20 });
  // a subject that hugs holds something to hug
  const subject = (p, w, h) => {
    part(`${p}/b`, { parent: p, order: 1, width: w, height: h, ...((w === 'hug' || h === 'hug') && { layout: L('row') }) });
    if (w === 'hug' || h === 'hug') part(`${p}/b/x`, { parent: `${p}/b`, order: 0, width: 20, height: 10 });
  };
  part('root', { layout: L('column', { gap: 8 }), width: 'hug', height: 'hug' });
  const sizes = ['hug', 'fill', 60];
  for (const dir of ['row', 'column']) for (const outer of ['hug', 'fixed']) for (const along of sizes) for (const across of sizes) {
    const [w, h] = dir === 'row' ? [along, across] : [across, along];
    const id = box(`size: ${dir}, box ${outer}, child ${along} along and ${across} across`, { layout: L(dir), width: outer === 'hug' ? 'hug' : 200, height: outer === 'hug' ? 'hug' : 80 }, ['layout-direction', 'item-spacing', 'padding', 'size-fixed', ...((outer === 'hug' || along === 'hug' || across === 'hug') ? ['size-hug'] : []), ...(along === 'fill' ? ['size-fill-main'] : []), ...(across === 'fill' ? ['size-fill-cross'] : [])]);
    filler(id, 0); subject(id, w, h);
  }
  for (const dir of ['row', 'column']) for (const align of ['start', 'center', 'end', 'space-between']) for (const crossAlign of ['start', 'center', 'end']) {
    const id = box(`align: ${dir}, ${align} along, ${crossAlign} across`, { layout: L(dir, { align, crossAlign }), width: 200, height: 80 }, [align === 'space-between' ? 'item-spacing-auto' : 'main-align-start-center-end', 'cross-align']);
    filler(id, 0); subject(id, 30, 30);
  }
  // as the snapshot says placement: absolute only inside an auto layout, pinned top left left out, a far offset where it pins
  const cons = ['min', 'max', 'center', 'stretch', 'scale'];
  for (const inFlow of [false, true]) for (const h of cons) for (const v of cons) {
    const id = box(`place: ${inFlow ? 'in an auto layout' : 'in a frame'}, ${h} / ${v}`, { ...(inFlow && { layout: L('row') }), width: 200, height: 100 }, [inFlow ? 'absolute-in-auto-layout' : 'layout-none', 'position-xy', `constraint-${h}`, `constraint-${v}`]);
    if (inFlow) filler(id, 0);
    const far = { ...((h === 'stretch' || h === 'max') && { end: 130 }), ...((v === 'stretch' || v === 'max') && { bottom: 60 }) };
    part(`${id}/p`, { parent: id, order: inFlow ? 1 : 0, ...(inFlow && { position: 'absolute' }), ...(!(h === 'min' && v === 'min') && { constraints: { horizontal: h, vertical: v } }), absolute: { x: 20, y: 10, ...far }, ...(h !== 'stretch' && { width: 50 }), ...(v !== 'stretch' && { height: 30 }) });
  }
  let id = box('an empty box at a fixed size', { layout: L('row'), width: 'hug', height: 'hug' }, ['size-fixed']); part(`${id}/e`, { parent: id, order: 0, width: 24, height: 12 });
  id = box('an empty box filling one way, fixed the other', { layout: L('row'), width: 200, height: 'hug' }, ['size-fill-main']); part(`${id}/e`, { parent: id, order: 0, width: 'fill', height: 20 });
  id = box('a negative gap, first on top', { layout: L('row', { gap: -8, firstOnTop: true }), width: 'hug', height: 'hug' }, ['negative-gap']); filler(id, 0); filler(id, 1);
  id = box('a negative gap beside a placed part', { layout: L('row', { gap: -8 }), width: 'hug', height: 'hug' }, ['negative-gap', 'absolute-in-auto-layout']); filler(id, 0); part(`${id}/p`, { parent: id, order: 1, position: 'absolute', constraints: { horizontal: 'max', vertical: 'min' }, absolute: { x: 50, y: 0, end: 0 }, width: 22, height: 10 }); filler(id, 2);
  id = box('wrap with its own line gap', { layout: L('row', { wrap: true, crossGap: 6 }), width: 100, height: 'hug' }, ['wrap', 'counter-axis-spacing']); for (let i = 0; i < 4; i++) filler(id, i);
  id = box('a minimum and a maximum', { layout: L('row'), width: 'hug', height: 'hug', minWidth: 120, maxWidth: 300 }, ['min-width', 'max-width']); filler(id, 0);
  // (on a part with no auto layout of its own, held by one: Figma takes it there too, to-figma sets it once placed)
  id = box('a minimum and a maximum on a part an auto layout holds', { layout: L('row'), width: 200, height: 'hug' }, ['min-width', 'max-width']); part(`${id}/m`, { parent: id, order: 0, width: 'fill', height: 20, minWidth: 40, maxWidth: 160 });
  id = box('padding per side', { layout: L('row', { padding: { top: 1, end: 2, bottom: 3, start: 4 } }), width: 'hug', height: 'hug' }, ['padding']); filler(id, 0);
  // strokes, by Figma's mechanics (figma-fact:stroke-room-own-inside-only): an auto layout's own inside stroke takes room
  // when included (a CSS border), and draws over the content when not; a centre or an outside one never takes room
  // (the browser path reads no stroke back, only the size the box renders at: there a case holds strokes taking room, by
  // the box's size, and nothing of the stroke's paint, which the Figma path holds as a border)
  const ring = (border, caps, name) => {
    id = box(`a stroke: ${name}`, { layout: L('row', { padding: { top: 4, end: 4, bottom: 4, start: 4 } }), width: 'hug', height: 'hug', border: { color: colour, ...border } }, ['stroke-solid', ...caps]); filler(id, 0);
    const w = border.sides ? [border.sides.top, border.sides.end, border.sides.bottom, border.sides.start] : [0, 0, 0, 0].map(() => border.width);
    const room = border.inLayout && (border.align || 'inside') === 'inside' ? w : [0, 0, 0, 0];
    renders[id] = { width: 40 + 8 + room[1] + room[3], height: 20 + 8 + room[0] + room[2] };
    browserCovers[id] = caps.includes('strokes-in-layout') ? ['strokes-in-layout'] : [];
  };
  ring({ width: 2, inLayout: true }, ['stroke-inside', 'stroke-weight', 'strokes-in-layout'], 'inside, taking room');
  ring({ width: 2 }, ['stroke-inside', 'stroke-weight'], 'inside, over the content');
  ring({ width: 2, align: 'center' }, ['stroke-center'], 'on its centre');
  ring({ width: 2, align: 'outside' }, ['stroke-outside'], 'outside');
  ring({ sides: { top: 1, end: 0, bottom: 3, start: 0 }, inLayout: true }, ['stroke-per-side', 'strokes-in-layout'], 'a weight per side, taking room');
  ring({ width: 1, dash: [4, 4] }, ['stroke-dash'], 'dashed');
  // text: its style, colour and alignment, how it resizes (its sizes, rules.mjs), and where it is cut
  // (a text that hugs its width holds more words than its box has room for: it grows on one line on both sides)
  const words = 'The quick brown fox jumps over the lazy dog';
  for (const [w, h] of [['hug', 'hug'], ['fill', 'hug'], [160, 'hug'], [160, 40]]) for (const textAlign of ['start', 'center', 'end']) {
    id = box(`text: ${w} wide, ${h} high, ${textAlign}`, { layout: L('column'), width: 240, height: 'hug' }, ['text-style', 'text-fill', 'align-left-center-right', `text-autoresize-${w === 'hug' ? 'width-height' : h === 'hug' ? 'height' : 'none'}`, ...(w === 'fill' ? ['size-fill-cross'] : [])]);
    part(`${id}/t`, { kind: 'text', parent: id, order: 0, width: w, height: h, typography: styles[0], color: colour, textAlign, autoResize: w === 'hug' ? 'width_and_height' : h === 'hug' ? 'height' : 'none', content: words });
  }
  for (const lines of [1, 2, 3]) {
    id = box(`text cut at ${lines} line${lines > 1 ? 's' : ''}`, { layout: L('column'), width: 120, height: 'hug' }, lines > 1 ? ['max-lines'] : ['truncation-ending']);
    part(`${id}/t`, { kind: 'text', parent: id, order: 0, width: 'fill', height: 'hug', typography: styles[1], color: colour, textAlign: 'start', autoResize: 'height', maxLines: lines, truncate: true, content: `${words}, twice: ${words}` });
  }
  return { contract: { contract: 1, component: 'Battery', props: {}, anatomy: A, variants: [] }, label, covers, browserCovers, renders };
}

const { contract, label, covers, browserCovers, renders } = battery(NAMES);
const A = contract.anatomy;
const cases = Object.keys(label);
// a row's case: the id before its first '/' or '.' (a case box's own field is `k12.layout.gap`)
const caseOf = (id) => id.split(/[/.]/)[0];
const report = (side, rows) => {
  const bad = Object.keys(rows).filter((c) => c in label), other = Object.keys(rows).filter((c) => !(c in label));
  console.log(`${side}: ${cases.length - bad.length}/${cases.length} cases come back the same${other.length ? `, and ${other.length} difference(s) outside the cases` : ''}`);
  for (const c of bad) console.log(`  not the same — ${label[c]}\n    ${rows[c].join('\n    ')}`);
  // the battery's own box, its props, its name: nothing a case owns, and still a difference, never dropped
  for (const c of other) console.log(`  not the same — ${c}\n    ${rows[c].join('\n    ')}`);
  return { failed: bad.length + other.length, bad };
};
/* Coverage: of every capability Figma and CSS can say for a component (capabilities.json, read from Figma's plugin
   API reference and MDN), the share the battery holds, a capability counted only where every case holding it came
   back the same on the path run, said once per path. */
function coverage(paths, failedCases, held_ = covers) {
  const caps = JSON.parse(fs.readFileSync(path.join(HERE, 'capabilities.json'), 'utf8'));
  const known = new Set(caps.map((r) => r.id));
  const unknown = [...new Set(Object.values(covers).flat())].filter((x) => !known.has(x));
  if (unknown.length) throw new Error(`a case names a capability capabilities.json does not have: ${unknown.join(', ')}`);
  const held = new Set(), lost = new Set();
  for (const [c, ids] of Object.entries(held_)) for (const x of ids) (failedCases.includes(c) ? lost : held).add(x);
  const fam = {};
  for (const r of caps) { const f = (fam[r.family] = fam[r.family] || [0, 0]); f[1]++; if (held.has(r.id) && !lost.has(r.id)) f[0]++; }
  const all = Object.values(fam).reduce((t, [a, b]) => [t[0] + a, t[1] + b], [0, 0]);
  // what both sides can say (the same, or by a synonym) is what a round trip can hold; one side's own is counted apart
  const both = caps.filter((r) => sidesOf(r).figma && sidesOf(r).css), bothHeld = both.filter((r) => held.has(r.id) && !lost.has(r.id)).length;
  console.log(`coverage (${paths}): ${all[0]} of ${all[1]} capabilities, ${Math.round((100 * all[0]) / all[1])}%; of the ${both.length} both sides can say, ${bothHeld} (${Math.round((100 * bothHeld) / both.length)}%) — ${Object.entries(fam).map(([f, [a, b]]) => `${f} ${a}/${b}`).join(', ')}`);
}

/* ---- contract → CSS → Chrome → contract ---- */
async function browserSide() {
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs');
  const { authoredWidth } = await import('../parity/external.mjs');
  if (!fs.existsSync(findChrome())) { console.log(`skip: no Chrome at ${findChrome()} — set CHROME to run the browser half`); return null; }
  const css = toCss(contract, 'battery');
  const cls = Object.fromEntries([...(/\/\* Parts: (.*?)\. \*\//.exec(css) || ['', ''])[1].matchAll(/([\w/]+) \.([\w-]+)/g)].map((m) => [m[1], m[2]]));
  cls.root = 'battery';
  const kids = (id) => Object.keys(A).filter((x) => A[x].parent === id).sort((a, b) => A[a].order - A[b].order);
  const esc = (t) => String(t).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
  const html = (id) => `<div class="${cls[id]}" data-id="${id}">${A[id].kind === 'text' ? esc(A[id].content) : kids(id).map(html).join('')}</div>`;
  // (the colour token the cases paint with, defined as the token build would: a var() with nothing behind it makes a whole
  // border declaration invalid, drawing nothing and taking no room)
  const tokenVar = /var\((--[^),]+)/.exec(tokenNames.token(NAMES.colour)), c = FIXTURE_SPEC.colour.value;
  const tokens = tokenVar ? `:root{${tokenVar[1]}:rgb(${[c.r, c.g, c.b].map((v) => Math.round(v * 255)).join(' ')})}` : '';
  const page = `<!doctype html><html><head><style>html{font-size:16px}body{margin:0}${tokens}${css}</style></head><body><main style="display:block;width:1200px">${html('root')}</main></body></html>`;
  const b = await launch({});
  const rows = {};
  try {
    const tab = await attach(await newPage(b.endpoint));
    await navigate(tab, 'http://battery.test/', { html: page });
    const shown = await call(tab, () => Object.fromEntries([...document.querySelectorAll('[data-id]')].map((n) => [n.dataset.id, [getComputedStyle(n).display, getComputedStyle(n.parentElement).display]])));
    if (Object.keys(shown).length !== Object.keys(A).length) throw new Error(`the page drew ${Object.keys(shown).length} of ${Object.keys(A).length} parts`);
    const cache = new Map();
    const read = async (id, props) => { const o = {}; for (const p of props) o[p] = await authoredWidth(tab, `[data-id="${id}"]`, p, { raw: true, cache }); return o; };
    const SIZING = ['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self', 'justify-self', 'justify-items', 'flex', 'flex-grow', 'flex-basis', 'inline-size', 'width', 'block-size', 'height'];
    const LAYOUT = ['gap', 'row-gap', 'column-gap', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'padding-block', 'padding-inline', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end'];
    const TEXT = ['font-family', 'font-weight', 'font-size', 'line-height', 'letter-spacing', 'color', 'text-align'];
    const PLACE = ['position', 'inset', 'inset-inline-start', 'inset-inline-end', 'inset-block-start', 'inset-block-end', 'left', 'right', 'top', 'bottom', 'translate', 'transform'];
    const px = (v) => { const m = /^(-?[\d.]+)(px|rem)?$/.exec(String(v ?? '').trim()); return m ? +(+m[1] * (m[2] === 'rem' ? 16 : 1)).toFixed(2) : v; };
    const diff = (id, f, want, got) => { if (JSON.stringify(want) !== JSON.stringify(got)) (rows[caseOf(id)] = rows[caseOf(id)] || []).push(`${id}.${f}: wrote ${JSON.stringify(want)}, read ${JSON.stringify(got)}`); };
    let readAny = 0;
    for (const id of Object.keys(A)) {
      if (id === 'root') continue;
      const e = A[id];
      const own = await read(id, [...SIZING, ...LAYOUT, ...PLACE, ...(e.kind === 'text' ? [...TEXT, ...LINES_CSS] : [])]);
      const up = await read(e.parent, SIZING);
      readAny += Object.values(own).filter((v) => v != null).length;
      if (own.display == null) own.display = shown[id][0];
      if (up.display == null) up.display = shown[id][1];
      // (the size it renders at, where a case says one by Figma's rule: a stroke taking room or not)
      if (renders[id]) { const r = await call(tab, (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { width: Math.round(b.width * 100) / 100, height: Math.round(b.height * 100) / 100 }; }, `[data-id="${id}"]`); diff(id, 'rendered size', renders[id], r); }
      const place = placeFromCss(own);
      if (e.position === 'absolute' || e.constraints || e.absolute) { diff(id, 'constraints', e.constraints || { horizontal: 'min', vertical: 'min' }, place && place.constraints); continue; }
      if (place) diff(id, 'placed', null, place.constraints);
      const got = {};
      for (const axis of ['width', 'height']) { const v = sizeFromCss(axis, own, up, { root: false }).value; got[axis] = v === 'hug' || v === 'fill' ? v : px(v); diff(id, axis, e[axis], got[axis]); }
      if (e.kind === 'text') {
        diff(id, 'typography', e.typography, styleFromCss(own, NAMES.styles, tokenNames.textStyle));
        diff(id, 'color', e.color, own.color === tokenNames.token(NAMES.colour) ? NAMES.colour : own.color);
        diff(id, 'textAlign', e.textAlign, { left: 'start', right: 'end', start: 'start', end: 'end', center: 'center', justify: 'justify' }[own['text-align'] ?? 'start']);
        // how it resizes, as it renders: a text that hugs its width on one line, one that hugs its height as tall as its
        // lines, cut where it is cut (its sizes say what was written; this says what Chrome did with it)
        const r = await call(tab, (sel) => {
          const n = document.querySelector(sel), g = document.createRange(), cs = getComputedStyle(n); g.selectNodeContents(n);
          const lh = parseFloat(cs.lineHeight) || 1.2 * parseFloat(cs.fontSize), b = n.getBoundingClientRect();
          return { lines: new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size, shown: Math.round(n.clientHeight / lh), wide: n.scrollWidth > n.clientWidth + 1, tall: n.scrollHeight > n.clientHeight + 1, w: Math.round(b.width), h: Math.round(b.height) };
        }, `[data-id="${id}"]`);
        const rendered = got.width === 'hug' ? (r.lines === 1 ? 'width_and_height' : `wraps to ${r.lines} lines`)
          : e.truncate ? 'height'
          : got.height === 'hug' ? (r.lines > 1 && !r.wide && !r.tall ? 'height' : `${r.lines} line(s), ${r.wide ? 'overflowing sideways' : 'not wrapping'}`)
          : r.w === e.width && r.h === e.height ? 'none' : `drawn ${r.w}×${r.h}`;
        // and cut where it is cut, as shown: the lines it shows, the rest hidden
        if (e.truncate) diff(id, 'cut as shown', `${e.maxLines} line(s), the rest hidden`, `${r.shown} line(s), ${(e.maxLines === 1 ? r.wide : r.tall) ? 'the rest hidden' : 'nothing hidden'}`);
        diff(id, 'autoResize', e.autoResize, rendered);
        const lines = linesFromCss(own) || {};
        diff(id, 'maxLines', e.maxLines, lines.maxLines); diff(id, 'truncate', e.truncate, lines.truncate);
        continue;
      }
      if (!e.layout) continue;
      const second = kids(id).filter((x) => !(A[x].position === 'absolute' || A[x].absolute))[1];
      const l = layoutFromCss(own, second ? await read(second, ['margin-inline-start', 'margin-block-start', 'margin-left', 'margin-top']) : null) || {};
      for (const f of ['direction', 'align', 'crossAlign']) diff(id, `layout.${f}`, e.layout[f], l[f]);
      if (e.layout.align !== 'space-between') diff(id, 'layout.gap', e.layout.gap, px(l.gap));
      diff(id, 'layout.padding', e.layout.padding, l.padding && Object.fromEntries(Object.entries(l.padding).map(([s, v]) => [s, px(v)])));
      if (e.layout.wrap) { diff(id, 'layout.wrap', true, !!l.wrap); diff(id, 'layout.crossGap', e.layout.crossGap, px(l.crossGap)); }
    }
    // a reader that reads nothing passes every case: it is a failure of the probe, never a clean result
    if (readAny < 3 * Object.keys(A).length) throw new Error(`the reader returned ${readAny} declarations for ${Object.keys(A).length} parts: it read nothing`);
  } finally { await b.close(); }
  return report('contract → CSS → Chrome → contract', rows);
}

/* ---- contract → Figma → contract ---- */
async function figmaSide(into) {
  // a file a project uses (its library, a source, its scratch file) is refused before the bridge is asked anything: an
  // unclaimed library file would otherwise take the battery's styles and variable
  const used = projectFiles().get(into);
  if (used) throw new Error(`refused: ${into} is a file project ${used} uses; run the battery in a scratch file of its own`);
  const { connectedService, figmaExec } = await import('../figma-audit/services.mjs');
  const svc = await connectedService([into]);
  if (!svc) throw new Error(`${into}: no running service of this checkout has the file connected; open it in Figma with the Desktop Bridge plugin running`);
  const exec = (code, timeout) => figmaExec(svc, into, code, timeout, { long: 'the battery\'s walk of a drawn set is one call (180 s)', does: 'writes' });
  const { drawRun, drawingPage, houseSettings, roundTrip } = await import('./to-figma.mjs'), { takenSaid } = await import('./gap-list.mjs');
  // a file a project claims is refused before anything is made in it (drawRun asks again, and claims nothing)
  const owner = await exec("return figma.root.getSharedPluginData('toolkit.roundtrip', 'round-trip-project') || null;", 30000);
  if (owner) throw new Error(`refused: ${into} is ${owner}'s scratch file; run the battery in a scratch file of its own`);
  const fx = await exec(`return (${FIXTURES.toString()})(${JSON.stringify(FIXTURE_SPEC)});`, 60000);
  if (fx.refused) throw new Error(`refused: ${fx.refused}`);
  if (fx.made.length || fx.set.length) console.log(`fixtures in ${into}: ${[fx.made.length && `made ${fx.made.join(', ')}`, fx.set.length && `set back to the spec ${fx.set.join(', ')}`].filter(Boolean).join('; ')}`);
  // drawn as the runner draws (drawRun, its one path), with the house's settings and the file's own keys, on the page a
  // drawing in a library's own file takes
  const house = houseSettings();
  const { res, p, ms, notes } = await drawRun(exec, contract, batteryKeys(fx), { into, project: null, own: true, axisOrder: house.axisOrder || [], sizeAxis: house.sizeAxis || null });
  const name = p.name, page = drawingPage(name, true);
  for (const x of notes) console.log(`note: ${x}`);
  const missing = res.missing || [];
  console.log(`${name}: drawn into ${into} in ${(ms / 1000).toFixed(1)}s; ${missing.length ? `not bound: ${missing.join(', ')}` : 'every value bound'}${takenSaid(res.taken)}`);
  // the one this run drew, as its page records it
  const setId = await exec(`await figma.loadAllPagesAsync(); const pg = figma.root.children.find((x) => x.name === ${JSON.stringify(page)}); const rec = pg && JSON.parse(pg.getSharedPluginData('toolkit.roundtrip', 'drawings') || '{"by":{}}'); return (rec && rec.by[${JSON.stringify(name)}]) || null;`, 30000);
  if (!setId) throw new Error(`${name}: not found drawn in ${into}`);
  const walk = fs.readFileSync(path.join(HERE, '../../plugins/design-system-snapshot/code.js'), 'utf8');
  // (no name the battery binds is held by two collections: SHARED empty, so the walk reads no tokens of the file's)
  const live = await exec(`const SCOPE = ${JSON.stringify([setId])}; const SHARED = [];\n${walk}\nreturn __headless();`, 180000);
  const comp = ((live && live.components) || []).find((x) => x.id === setId);
  if (!comp) throw new Error(`${name}: the walk did not read ${setId} in ${into}`);
  // the walk names a set after its page where the two differ (Page/Set): the drawing page's prefix taken off, as the
  // runner's --verify does
  if (comp.name === `${page}/${name}`) comp.name = name;
  const { compact } = req('../snapshot/spec.cjs');
  const { derive } = req('./derive.cjs');
  // derived under the house defaults, as a component no project stores is
  const now = derive(compact(comp), [], {});
  const rows = {};
  for (const r of roundTrip(contract, now).rows) (rows[caseOf(r.at)] = rows[caseOf(r.at)] || []).push(`${r.at}: wrote ${JSON.stringify(r.library)}, read ${JSON.stringify(r.drawn)}`);
  return report('contract → Figma → contract', rows);
}

/* ---- contract → Figma (the stand-in) → contract: the Figma half, run in Node, so bin/check holds it ---- */
// The drawing run against offline-figma's stand-in (what it cannot see is in that file's header), then read by the
// snapshot's own walk and derive, as figmaSide reads a file: the cases whose drawing the stand-in acts out are held every
// run, with no Figma; --figma <file> still measures the real one.
async function offlineSide() {
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const { pluginCode, roundTrip } = await import('./to-figma.mjs');
  const fx = { styles: Object.fromEntries(NAMES.styles.map((n, i) => [n, `k-style-${i}`])), vars: { [NAMES.colour]: 'k-colour' } };
  const f = fakeFigma({ types: { 'k-colour': 'COLOR' }, names: { 'k-colour': NAMES.colour, ...Object.fromEntries(NAMES.styles.map((n, i) => [`k-style-${i}`, n])) }, families: FIXTURE_SPEC.styles.map((x) => x.font.family) });
  // (a variable the stand-in hands the walk holds no value, which the walk reads as a clear colour and leaves unbound: each is given
  // its own, the spec's colour for its name; a name the spec has no colour for is a failure of the probe, never a made-up one)
  const asked = f.figma.variables.getVariableByIdAsync;
  f.figma.variables.getVariableByIdAsync = async (id) => {
    const v = await asked(id);
    if (!v) return v;
    if (v.name !== FIXTURE_SPEC.colour.name) throw new Error(`the stand-in has no colour for the variable ${v.name}: the spec holds ${FIXTURE_SPEC.colour.name} only`);
    return { ...v, valuesByMode: { 'M:0': { ...FIXTURE_SPEC.colour.value } } };
  };
  const r = await runOffline(pluginCode(contract, batteryKeys(fx)), f);
  if (r.error) throw new Error(`offline drawing: ${r.error}`);
  const set = [...f.byId.values()].find((n) => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET')));
  const walk = fs.readFileSync(path.join(HERE, '../../plugins/design-system-snapshot/code.js'), 'utf8');
  const saved = globalThis.figma; globalThis.figma = f.figma;
  let live;
  try { live = await new (Object.getPrototypeOf(async () => {}).constructor)(`const SCOPE = ${JSON.stringify([set.id])}; const SHARED = [];\n${walk}\nreturn __headless();`)(); } finally { if (saved === undefined) delete globalThis.figma; else globalThis.figma = saved; }
  const comp = ((live && live.components) || []).find((x) => x.id === set.id);
  if (!comp) throw new Error('the walk did not read the offline drawing');
  comp.name = contract.component;
  const { compact } = req('../snapshot/spec.cjs');
  const { derive } = req('./derive.cjs');
  const rows = {};
  for (const x of roundTrip(contract, derive(compact(comp), [], {})).rows) (rows[caseOf(x.at)] = rows[caseOf(x.at)] || []).push(`${x.at}: wrote ${JSON.stringify(x.library)}, read ${JSON.stringify(x.drawn)}`);
  // The cases the stand-in cannot act out (offline-figma.mjs: a hugging box round a layer that fills along keeps the size it has,
  // where Figma re-hugs it), each held to the one row it says: the along-axis size written "hug", whatever the stand-in reads, and
  // nothing else (any other row, or none, is red: a row that differs is a finding, and one that is gone is a stale entry). The live
  // half (--figma) is where their size is held.
  const blind = Object.keys(label).filter((id) => /^size: (row|column), box hug, child fill along/.test(label[id]));
  const alongOf = (id) => `${id}.${/^size: row/.test(label[id]) ? 'width' : 'height'}: wrote "hug", read `;
  const stale = [], moved = [];
  for (const id of blind) {
    const got = rows[id] || [];
    if (!got.length) stale.push(id);
    else if (got.length !== 1 || !got[0].startsWith(alongOf(id))) moved.push(id);
    else delete rows[id];
  }
  console.log(`the stand-in cannot act out ${blind.length - stale.length - moved.length} case(s) (a hugging box round a layer filling along it): their size is held by --figma only`);
  const out = report('contract → Figma (stand-in) → contract', rows);
  if (stale.length) { console.log(`  stale: ${stale.map((id) => label[id]).join('; ')} now come back the same on the stand-in: take them off the list`); out.failed += stale.length; }
  return out;
}

/* ---- the self-test: FIXTURES against a fake figma ---- */
export async function fixturesSelfTest() {
  // a file as FIXTURES reads it: its plugin data, text styles, collections and variables; `calls` what changed it
  const file = () => {
    let n = 0;
    const data = {}, styles = [], otherStyles = [], cols = [], vars = [], calls = [];
    const figma = {
      root: { getSharedPluginData: (ns, k) => data[k] || '', setSharedPluginData: (ns, k, v) => { data[k] = v; } },
      getLocalTextStylesAsync: async () => [...styles],
      getLocalPaintStylesAsync: async () => otherStyles.filter((s) => s.type === 'PAINT'),
      getLocalEffectStylesAsync: async () => otherStyles.filter((s) => s.type === 'EFFECT'),
      getLocalGridStylesAsync: async () => otherStyles.filter((s) => s.type === 'GRID'),
      createTextStyle: () => { const s = { key: `S${++n}`, name: '', fontName: { family: 'Inter', style: 'Regular' }, fontSize: 12, lineHeight: { unit: 'AUTO' } }; styles.push(s); calls.push('createTextStyle'); return s; },
      loadFontAsync: async (font) => { calls.push(`loadFont ${font.family} ${font.style}`); },
      variables: {
        getLocalVariableCollectionsAsync: async () => [...cols],
        createVariableCollection: (name) => { const c = { id: `C${++n}`, name, defaultModeId: `M${n}` }; cols.push(c); calls.push('createVariableCollection'); return c; },
        getLocalVariablesAsync: async (type) => vars.filter((v) => !type || v.resolvedType === type),
        // (the collection itself, never its id: the id form is deprecated under dynamic-page)
        createVariable: (name, col, type) => {
          if (!col || typeof col !== 'object') throw new Error('createVariable takes the collection, not its id');
          let scopes = ['ALL_SCOPES'];
          const v = { key: `V${++n}`, name, variableCollectionId: col.id, resolvedType: type, valuesByMode: {}, setValueForMode(m, x) { this.valuesByMode[m] = x; calls.push('setValueForMode'); },
            get scopes() { return scopes; }, set scopes(x) { scopes = x; calls.push('scopes'); } };
          vars.push(v); calls.push('createVariable'); return v;
        },
      },
    };
    return { figma, data, styles, otherStyles, cols, vars, calls };
  };
  const fails = [];
  const ok = (cond, what) => { if (!cond) fails.push(what); };
  const run = (f) => { globalThis.figma = f.figma; return FIXTURES(FIXTURE_SPEC); };
  const C = FIXTURE_SPEC.colour;
  try {
    const f = file();
    const a = await run(f);
    ok(!a.refused && a.made.join() === [...NAMES.styles, C.collection, C.name].join() && !a.set.length, `an empty file: every fixture made (made ${a.made}; set ${a.set}; ${a.refused || ''})`);
    ok(FIXTURE_SPEC.styles.every((s, i) => f.styles[i].name === s.name && f.styles[i].fontSize === s.fontSize && f.styles[i].lineHeight.value === s.lineHeight && f.styles[i].fontName.style === s.font.style), 'each style as the spec says');
    ok(f.calls.includes('loadFont Inter Medium'), "a style's font loaded before it is set");
    const mine = f.vars[0];
    ok(a.vars[C.name] === mine.key && mine.valuesByMode[f.cols[0].defaultModeId] === C.value && mine.scopes.join() === 'TEXT_FILL', `the colour at the spec, scoped to text fills (${mine.scopes})`);
    const before = f.calls.length;
    const b = await run(f);
    ok(!b.made.length && !b.set.length && f.calls.length === before, `a second run changes nothing (made ${b.made}; set ${b.set}; ${f.calls.length - before} call(s))`);
    ok(JSON.stringify(b.styles) === JSON.stringify(a.styles) && JSON.stringify(b.vars) === JSON.stringify(a.vars), 'a second run returns the same keys');
    // drifted: set back, by the same fixture
    f.styles[0].fontSize = 99; mine.valuesByMode[f.cols[0].defaultModeId] = { r: 1, g: 0, b: 0, a: 1 }; mine.scopes = ['ALL_SCOPES'];
    const c = await run(f);
    ok(c.set.join() === [NAMES.styles[0], C.name].join() && !c.made.length && f.styles[0].fontSize === FIXTURE_SPEC.styles[0].fontSize && mine.valuesByMode[f.cols[0].defaultModeId].r === C.value.r && mine.scopes.join() === 'TEXT_FILL' && f.styles.length === 2 && f.vars.length === 1, `a drifted fixture set back, nothing made (set ${c.set}; made ${c.made}; scopes ${mine.scopes})`);
    const k = batteryKeys(c);
    ok(k.ownFile === true && k.styles[NAMES.styles[1]] === a.styles[NAMES.styles[1]] && k.vars[C.name] === mine.key && k.values[C.name] === '#1f2429', `the keys are the file's own (${JSON.stringify(k.values)})`);
    // the colour's name held by another variable, of any type in any collection: refused, nothing made
    for (const [type, colId] of [['FLOAT', 'elsewhere'], ['COLOR', 'elsewhere'], ['STRING', null]]) {
      const g = file();
      if (!colId) g.cols.push({ id: 'B', name: C.collection, defaultModeId: 'm' });
      g.vars.push({ key: 'X', name: C.name, variableCollectionId: colId || 'B', resolvedType: type, valuesByMode: {} });
      const r = await run(g);
      ok(r.refused && /other variable/.test(r.refused) && !g.calls.length, `a ${type} of the colour's name in ${colId ? 'another' : 'its own'} collection refused, nothing made (${r.refused || `made ${r.made}`})`);
    }
    // a text style's name held by another style: a second text style of it, or a colour, effect or grid style; refused, nothing made
    for (const [what, put] of [['two text styles', (g) => g.styles.push({ key: 'T1', name: NAMES.styles[0] }, { key: 'T2', name: NAMES.styles[0] })],
      ...['PAINT', 'EFFECT', 'GRID'].map((t) => [`a ${t} style`, (g) => g.otherStyles.push({ key: 'O', type: t, name: NAMES.styles[1] })])]) {
      const g = file(); put(g);
      const r = await run(g);
      ok(r.refused && /must be the only style of its name/.test(r.refused) && !g.calls.length && !g.vars.length, `${what} of a text style's name refused, nothing made (${r.refused || `made ${r.made}`})`);
    }
    // and one text style of the name, the battery's own from an earlier run, is reused, never a clash
    const once = file(); once.styles.push({ key: 'T1', name: NAMES.styles[0], fontName: { ...FIXTURE_SPEC.styles[0].font }, fontSize: 14, lineHeight: { unit: 'PIXELS', value: 20 } });
    const ro = await run(once);
    ok(!ro.refused && ro.styles[NAMES.styles[0]] === 'T1' && !ro.made.includes(NAMES.styles[0]), `the battery's own text style reused (${ro.refused || ro.made})`);
    // the files projects use, from their routing and their libraries' settings (a made-up registry)
    const P = { projects: () => ({ list: [{ name: 'alpha', doc: 'a.md', files: { library: [{ key: 'LIB' }, { key: 'TOK', roles: ['tokens'] }], screens: { key: 'SCR' } } }, { name: 'beta', doc: 'b.md', files: {} }] }),
      auditContext: (doc) => ({ libraries: doc === 'a.md' ? { LIB: { sourceLibrary: 'TOK', draw: { scratch: 'SCRATCH' } } } : { OWN: { sourceLibrary: null } } }) };
    const pf = projectFiles(P);
    ok(['LIB', 'TOK', 'SCR', 'SCRATCH'].every((k) => pf.get(k) === 'alpha') && pf.get('OWN') === 'beta' && !pf.has('FREE') && pf.size === 5, `every file a project uses is known, by project (${JSON.stringify([...pf])})`);
    // a drawing running in the file: refused before anything is read or made; a stale one (silent past the minute) is not
    const h = file();
    h.data['to-figma-running'] = String(Date.now() - 5000); h.data['to-figma-beat'] = String(Date.now() - 1000);
    const r = await run(h);
    ok(r.refused && /still running/.test(r.refused) && !h.calls.length, `a running drawing refused (${r.refused || `made ${r.made}`})`);
    h.data['to-figma-running'] = String(Date.now() - 300000); h.data['to-figma-beat'] = String(Date.now() - 120000);
    ok(!(await run(h)).refused, 'a stalled drawing is no refusal');
    // the cases bind the fixtures alone: no style or colour FIXTURES does not make
    const used = new Set(Object.values(contract.anatomy).flatMap((e) => [e.typography, e.color]).filter(Boolean));
    ok([...used].sort().join() === [...NAMES.styles, C.name].sort().join(), `the cases bind the fixtures alone (${[...used].join(', ')})`);
  } finally { delete globalThis.figma; }
  console.log(`fixtures against a fake figma: ${fails.length ? `${fails.length} failed` : 'pass'}`);
  for (const x of fails) console.log(`  failed: ${x}`);
  return fails.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  if (argv.includes('--project')) { console.error('usage: test-battery.mjs [--figma <scratch fileKey>] — the Figma half takes no project: it makes its own fixtures in the file'); process.exit(2); }
  const into = opt('--figma');
  let failed = await fixturesSelfTest();
  const b = await browserSide();
  // the Figma half runs every time, in Node, against the stand-in; --figma is the live file, which is the real measure
  const o = await offlineSide(); failed += o.failed;
  if (b === null && !into) { if (!failed) console.log('skip: no Chrome, so the browser half did not run (the Figma half ran against the stand-in)'); process.exit(failed ? 1 : 0); }
  if (b) { failed += b.failed; coverage('the browser path', b.bad, { ...covers, ...browserCovers }); }
  if (into) { const f = await figmaSide(into); failed += f.failed; coverage('the Figma path', f.bad); }
  process.exit(failed ? 1 : 0);
}
