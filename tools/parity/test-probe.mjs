#!/usr/bin/env node
// node tools/parity/test-probe.mjs — from the toolkit root. What the probe
// reads, against real Chrome ($CHROME, else the macOS default install); skips,
// saying so, without one.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { launch, newPage, attach, navigate, viewport, call, forceState, findChrome, screenshot } from '../shared/cdp.mjs';
import { paintsOver } from '../shared/paint-order.mjs';
import { probeSource, measure } from './probe.mjs';
import { diff, BAD } from './diff.mjs';
import { adapt } from './adapt.mjs';
import { collect, pairElements } from './pair.mjs';
import { ASKED, heldBy } from './page-only.mjs';

const CHROME = findChrome();
if (!existsSync(CHROME)) {
  console.log(`skip: no Chrome at ${CHROME} — set CHROME to run tools/parity/test-probe.mjs`);
  process.exit(77); // a skip: bin/check says "skip", never "ok"
}
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };

const PAGE = `<!doctype html><html data-theme="dark"><head><style>
  body { margin: 0 }
  #box { box-sizing: content-box; width: 100px; height: 20px; padding: 10px; border: 2px solid; }
  #flex { display: flex; flex-direction: column; } #grid { display: grid; } #row { display: flex; column-gap: 12px; }
  #cut { height: 6px; overflow: hidden; font: 16px/1 sans-serif; }
  #ring { outline: 2px solid rgb(255, 0, 0); outline-offset: 3px; }
  #rround { width: 100px; height: 40px; border-radius: 12px; outline: 2px solid rgb(0, 0, 0); outline-offset: 2px; }
  #rpill { width: 100px; height: 40px; border-radius: 9999px; outline: 2px solid rgb(0, 0, 0); outline-offset: 2px; }
  #rafter { position: relative; width: 40px; height: 40px; border: 1px solid rgb(9, 9, 9); background: rgb(250, 250, 250); }
  #rafter::after { content: ""; position: absolute; inset: -1px; border-radius: 8px; outline: 2px solid rgb(0, 0, 255); outline-offset: -2px; pointer-events: none; }
  #rsquare { width: 100px; height: 40px; outline: 2px solid rgb(0, 0, 0); outline-offset: 2px; }
  #shadow { box-shadow: rgba(0, 0, 0, 0.2) 0px 4px 8px 0px, rgb(0, 0, 255) 0px 0px 0px 3px; }
  #plain { outline-style: none; outline-width: 7px; }
  #turned { width: 40px; height: 10px; transform: rotate(45deg); }
  #pseudo::before { content: ''; display: block; width: 33px; height: 5px; }
  .card:hover .title { color: rgb(0, 0, 255); }
  .field:has(input:focus-visible) { outline: 2px solid rgb(0, 128, 0); }
  .slot:hover { background-color: rgb(255, 0, 0); }
  .group:focus-within { background-color: rgb(255, 255, 0); }
  #edge { border-bottom: 1px solid rgb(0, 0, 0); } #inset { box-shadow: inset 0 -1px 0 0 rgb(0, 0, 0); } #ghost { border: 1px solid transparent; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0); }
  #clamp { -webkit-line-clamp: 2; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; } #nowrap { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
  #tracks { display: grid; grid-template-columns: 50px 50px 50px; justify-content: space-between; width: 400px; } #tracks > i { display: block; height: 10px; }
  #centred { width: 300px; padding: 0 8px; } #centred > i { display: block; width: 100px; height: 10px; margin-inline: auto; }
  #half { width: 300px; } #half > i { display: block; width: 50%; height: 10px; } #half > b { display: block; width: min-content; height: 10px; } #half > u { display: block; width: 150px; margin-left: 8px; height: 10px; }
  #focused { width: 20px; height: 20px; box-shadow: inset 0 0 0 1px rgb(0, 0, 255); outline: 2px solid rgb(255, 0, 0); outline-offset: 2px; }
  #wrapped { display: flex; flex-wrap: wrap; width: 100px; } #wrapped > i { display: block; width: 60px; height: 10px; } #wrapped > i + i { height: 20px; }
  #slot { position: relative; width: 20px; height: 20px; } #slot > span { position: absolute; inset: 0; }
  #inring { width: 20px; height: 20px; outline: 1px solid rgb(0, 0, 0); outline-offset: -1px; }
  #hidden { width: 24px; height: 24px; display: none; } #faded { width: 24px; height: 24px; opacity: 0; }
  #endy { display: flex; justify-content: flex-end; align-items: flex-start; }
  #acut { height: 6px; overflow-x: clip; white-space: nowrap; font: 16px/1 sans-serif; }
  #spin { width: 16px; height: 16px; animation: spin 1s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }
</style></head><body>
  <div style="height: 900px"></div>
  <section id="one"><div id="box">x</div><span id="inline">words</span><div id="flex"><i></i><i></i></div><div id="grid"></div>
    <div id="row"><b></b><b></b></div><div id="cut">Xg</div><div id="ring"></div><div id="rround"></div><div id="rpill"></div><div id="rafter"></div><div id="rsquare"></div><div id="shadow"></div><div id="forced" style="box-shadow: inset 0 0 0 1px rgb(0, 0, 255); outline: 1px solid transparent; outline-offset: -1px"></div><div id="forcedout" style="box-shadow: 0 0 0 2px rgb(0, 0, 255); outline: 2px solid transparent; outline-offset: 0"></div><div id="plain"></div><div id="rings" style="outline: 1px solid red"><i style="outline: 2px solid blue"></i><i style="outline: 2px solid transparent"></i><i style="outline: 2px none red"></i></div><div id="pseudo"></div><div id="turned"></div>
    <x-card><x-label>Go</x-label></x-card>
    <div id="edge">e</div><div id="inset">i</div><div id="ghost">g</div><p id="clamp">two  lines</p><p id="nowrap">one</p><div id="tracks"><i></i><i></i><i></i></div><div id="centred"><i></i></div><div id="wrapped"><i></i><i></i></div><div id="slot"><span></span></div><textarea id="ta" style="border: 0; background: none"></textarea><div id="inring"></div><div id="focused"></div><i id="hidden"></i><i id="faded"></i><div id="empty"></div><input type="checkbox" id="tick"><div id="acut">Xg</div><div id="endy"></div><div id="spin"></div><p id="vfill" style="margin: 0; height: 40px; line-height: 40px">Xg</p><p id="vtop" style="margin: 0; height: 40px; line-height: 20px">Xg</p><p id="vmid" style="margin: 0; height: 40px; line-height: 20px; display: flex; align-items: center">Xg</p><div id="snug" style="display: flex; align-items: center; height: 20px"><i style="display: block; width: 4px; height: 19.2px"></i></div><p id="snugtext" style="margin: 0; height: 16px; font-size: 12px; line-height: 14.4px; display: flex; align-items: center">Xg</p><div id="mixed" style="display: flex; align-items: flex-start; height: 20px"><i style="display: block; width: 4px; height: 19.2px"></i><i style="display: block; width: 4px; height: 10px"></i></div></section>
  <section id="two"><div id="box" style="width: 10px">y</div></section>
  <div class="slot"><div class="card"><p class="title">t</p></div></div><div class="slot"><div class="card"><p class="title">u</p></div></div>
  <div class="group"><label class="field"><input id="in"></label></div>
  <input id="aw" style="outline-width: 0"><input id="ao" style="outline: 0"><div id="ad" style="width: 10px; height: 10px; border-radius: 4px"></div>
  <input id="ab" style="outline-width: 0; border: 0; border-radius: 6px"><div id="aa" style="position: relative; width: 20px; height: 20px"></div>
  <style>#aa::after { content: ""; position: absolute; inset: 0; border-radius: 4px; outline-style: auto; outline-width: 5px; }</style>
  <div id="parabox" style="display: grid; row-gap: 8px; width: 200px"><span id="paras"><span data-paragraph>First one</span><span data-paragraph>second</span></span></div>
  <div id="hooked"><i data-part="a" style="display: block; width: 8px; height: 8px; background: rgb(255, 0, 0)"></i><i data-figma-id="b" style="display: block; width: 8px; height: 8px; background: rgb(0, 0, 255)"></i></div>
  <div id="half"><i></i><b>two words</b><u></u></div>
  <style>.board { display: grid; width: 700px; grid-template-columns: 338px 338px; gap: 8px 16px } .board > i { height: 20px }</style>
  <div class="board" id="board"><i></i><i></i><i style="grid-column: 1 / -1"></i></div><div class="board" id="ended" dir="rtl" style="justify-content: space-between; border: 3px solid; padding: 0 5px"><i></i><i></i></div>
  <div class="board" id="filled" style="grid-template-columns: repeat(auto-fill, minmax(200px, 1fr))"><i></i><i></i><i></i><i></i></div><div class="board" id="before" style="grid-auto-columns: 40px"><i style="grid-column: -5"></i><i></i></div>
  <div class="board" id="mid"><i style="justify-self: center; width: 30px"></i><i style="translate: 4px"></i></div>
  <svg id="viewed" viewBox="0 0 16 16" width="12" height="12"><g id="inner"></g></svg><svg id="unviewed" width="12" height="12"></svg><img id="grown" alt="" width="12" height="12"><img id="kept" alt="" width="12" height="12" style="object-fit: none"><canvas id="canvas" width="16" height="16"></canvas>
  <div id="wobble"></div><script>let w = 1; setInterval(() => { document.getElementById('wobble').style.width = (w++) + 'px'; }, 30);</script>
</body></html>`;
const server = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await launch({ chrome: CHROME });
const tab = await attach(await newPage(browser.endpoint));
await viewport(tab, 800, 600);
await navigate(tab, `http://127.0.0.1:${server.address().port}/`);
await tab.evaluate('scrollTo(0, 500); true');
const read = (layers, opts, scope = '#one') => tab.evaluate(`${probeSource()}(${JSON.stringify({ k: { scope, layers } })}, ${JSON.stringify(opts || {})})`);
const one = async (selector, props, opts) => (await read({ L: { selector, props } }, opts)).k.L;
// the colour drawn at each point of the window, [r, g, b, a]
const coloursAt = async (points) => call(tab, async (png, at) => {
  const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode();
  const g = new OffscreenCanvas(i.width, i.height).getContext('2d'); g.drawImage(i, 0, 0);
  return at.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]);
}, await screenshot(tab), points);

try {
  // 2026-12-11 (S2 F19): words drawn one block per paragraph (to-markup's data-paragraph) are the text's own: its words a
  // space apart, never run together, and its lines read
  { const p = (await read({ L: { selector: '#paras', props: ['-text', '-max-lines'] } }, {}, '#parabox')).k.L;
    ok('a text drawn one block per paragraph reads its words a space apart and its lines', p['-text'] === 'First one second' && p['-max-lines'] != null, JSON.stringify(p)); }
  { const nodes = await call(tab, collect, '#hooked'), blue = { kind: 'container', background: 'rgb(0 0 255)' };
    const { pairs } = pairElements({ a: blue, b: blue }, nodes, () => ({ background: { want: 0 } }), () => 'differs', undefined, { hookOf: (id) => [id] });
    ok('an element is paired by the name its own markup gives it, read from the page, whatever it draws', pairs.a?.by === 'markup' && pairs.a.node.part === 'a' && pairs.b?.by === 'markup' && pairs.b.node.figmaId === 'b', JSON.stringify(pairs)); }
  ok('an edge is a border or an inset shadow; a transparent one draws nothing',
    (await one('#edge', ['-stroke']))['-stroke'] === 'a border' && (await one('#inset', ['-stroke']))['-stroke'] === 'an inset ring' && (await one('#ghost', ['-stroke']))['-stroke'] === 'none');
  ok('a line clamp is its lines, a nowrap one line, and either is a cut with an ellipsis',
    (await one('#clamp', ['-max-lines', '-truncate']))['-max-lines'] === '2' && (await one('#nowrap', ['-max-lines', '-truncate']))['-truncate'] === 'ellipsis'
    && (await one('#box', ['-max-lines']))['-max-lines'] === 'unlimited' && (await one('#clamp', ['-text']))['-text'] === 'two lines');
  ok('a hidden element keeps its stylesheet width but renders nothing; nor does one at opacity 0, an empty block, or a pseudo-element with no content',
    (await one('#hidden', ['width', '-rendered']))['-rendered'] === 'no' && (await one('#faded', ['-rendered']))['-rendered'] === 'no' && (await one('#box', ['-rendered']))['-rendered'] === 'yes'
    && (await one('#empty', ['-rendered']))['-rendered'] === 'no' && (await one('#box::after', ['-rendered']))['-rendered'] === 'no' && (await one('#pseudo::before', ['-rendered']))['-rendered'] === 'yes');
  // covers probe: width
  ok('a size is the border box, padding and border included, as Figma\'s w is', (await one('#box', ['width', 'height'])).width === '124px');
  // covers probe: width
  ok('a turned box is its own size, not the rect its turn sweeps', (await one('#turned', ['width'])).width === '40px');
  // covers probe: width
  ok('an inline element has a width too (its computed width is auto)', /^\d+(\.\d+)?px$/.test((await one('#inline', ['width'])).width));
  // covers probe: justify-content align-items
  ok('an alignment reads as the sheet wrote it (Chrome 158 says flow-end for flex-end)', (await one('#endy', ['justify-content', 'align-items']))['justify-content'] === 'flex-end' && (await one('#endy', ['align-items']))['align-items'] === 'flex-start');
  // covers probe: row-gap column-gap
  ok('a gap nobody set is 0px, not normal', (await one('#flex', ['row-gap', 'column-gap']))['row-gap'] === '0px' && (await one('#row', ['column-gap']))['column-gap'] === '12px');
  ok('a block, a flex column and a grid all stack their children down the page; a flex row runs across',
    (await one('#box', ['-stacking']))['-stacking'] === 'column' && (await one('#flex', ['-stacking']))['-stacking'] === 'column'
    && (await one('#grid', ['-stacking']))['-stacking'] === 'column' && (await one('#row', ['-stacking']))['-stacking'] === 'row');
  ok('a checkbox draws no glyphs to cut, and a box clipped across only cuts nothing vertically',
    (await one('#tick', ['-clipped']))['-clipped'] === 'no' && (await one('#acut', ['-clipped']))['-clipped'] === 'no');
  ok('a box shorter than the glyphs it clips says by how much', /^vertically by \d/.test((await one('#cut', ['-clipped']))['-clipped']) && (await one('#box', ['-clipped']))['-clipped'] === 'no');
  // The first probe read a grid's direction from its auto-flow, so a job post's
  // three-column grid ran "column", and alignment from the computed property,
  // so a container centred by auto margins read `normal`.
  const tracks = await one('#tracks', ['-stacking', '-place-h']), centred = await one('#centred', ['-stacking', '-place-h', '-place-v']);
  ok('which way children run, and where they sit, are read off their boxes',
    tracks['-stacking'] === 'row' && tracks['-place-h'].run === 'space-between' && centred['-stacking'] === 'column'
    && centred['-place-h'].items === 'center' && centred['-place-h'].run === 'center' && centred['-place-v'].items === null);
  // a wrapped row places each child within its line, which the box cannot
  // say; the run, all of them together, it can
  // Review 2026-10-02 round 3, S7: a fixed-height text centred by its
  // line-height read as `normal` (no child boxes) and was red against CENTER.
  const vfill = await one('#vfill', ['-place-v']), vtop = await one('#vtop', ['-place-v']), vmid = await one('#vmid', ['-place-v']);
  ok('a text leaf is placed by its own lines: filling its box, at the top, centred',
    vfill['-place-v'].items === 'filled' && vtop['-place-v'].items === 'flex-start' && vmid['-place-v'].items === 'center');
  // 2026-11-04: a 19.2 label centred in a 20 box sits 0.4 from each edge,
  // and read as flex-start against the design's CENTER
  ok('a child with under a pixel of room on both sides fills its box', (await one('#snug', ['-place-v']))['-place-v'].items === 'filled');
  ok('a text leaf with under 2px of room fills its box; a filling child leaves the others to say where they sit',
    (await one('#snugtext', ['-place-v']))['-place-v'].items === 'filled' && (await one('#mixed', ['-place-v']))['-place-v'].items === 'flex-start');
  const wrapped = await one('#wrapped', ['-place-h', '-place-v']);
  ok('children wrapped onto several lines are not each placed against the box; their run is', wrapped['-place-v'].items === null && wrapped['-place-h'].run === 'flex-start');
  // The first engine took any box for a drawing: an avatar's empty picture
  // slot read as an Image layer "drawn anyway" on the variants that have none.
  ok('a box that paints nothing is not rendered; a control with no value draws no words',
    (await one('#slot > span', ['-rendered']))['-rendered'] === 'no' && (await one('#ta', ['-rendered']))['-rendered'] === 'no'
    && (await one('#edge', ['-rendered']))['-rendered'] === 'yes' && (await one('#clamp', ['-rendered']))['-rendered'] === 'yes');
  // A focused field carries its stroke inside and its focus ring outside at
  // once, so the inner ring is read apart from the ring.
  const inring = await one('#inring', ['-inner-ring-width', '-inner-ring-color', '-stroke']), inset = await one('#inset', ['-inner-ring-width']);
  const both = await one('#focused', ['-inner-ring-width', '-inner-ring-color', '-ring-width', '-ring-offset']);
  ok('an outline drawn inward or an inset spread is an inner ring, apart from a focus ring outside',
    inring['-inner-ring-width'] === '1px' && inring['-inner-ring-color'] === 'rgb(0, 0, 0)' && inring['-stroke'] === 'an outline' && inset['-inner-ring-width'] === '0px'
    && both['-inner-ring-width'] === '1px' && both['-inner-ring-color'] === 'rgb(0, 0, 255)' && both['-ring-width'] === '2px' && both['-ring-offset'] === '2px');
  // An outline's corners are the box's radius grown by offset and width (Chromium, 2026-10-25).
  ok('a ring\'s outer radius is the box\'s grown by how far the ring reaches; a pill is capped; a square box draws square',
    (await one('#rround', ['-ring-radius']))['-ring-radius'] === '16px' && (await one('#rpill', ['-ring-radius']))['-ring-radius'] === '24px'
    && (await one('#rsquare', ['-ring-radius']))['-ring-radius'] === '0px');
  // a ring drawn by a box of its own over the element (::after, over its border box): read as the element's, its offset
  // from the element's edge, its corners that box's grown by its reach, and counted among the rings
  { const a = await one('#rafter', ['-ring-width', '-ring-offset', '-ring-color', '-ring-radius', '-rings']);
    ok('a ring on ::after is the element\'s ring: width, offset from its edge, colour, corners, counted',
      a['-ring-width'] === '2px' && a['-ring-offset'] === '-2px' && a['-ring-color'] === 'rgb(0, 0, 255)' && a['-ring-radius'] === '8px' && JSON.stringify(a['-rings']) === '["rgb(0, 0, 255)"]'); }
  // round 4 (F6): how each ring is drawn, so the comparator snaps an outline's width and not a shadow's
  const drawn = await one('#focused', ['-ring-drawn', '-inner-ring-drawn']), shadowRing = await one('#shadow', ['-ring-drawn']), plain = await one('#plain', ['-ring-drawn', '-inner-ring-drawn']);
  ok('a ring says how it is drawn: an outline, a shadow, or none', drawn['-ring-drawn'] === 'an outline' && drawn['-inner-ring-drawn'] === 'a shadow'
    && shadowRing['-ring-drawn'] === 'a shadow' && plain['-ring-drawn'] === 'none' && plain['-inner-ring-drawn'] === 'none');
  // a transparent outline beside a shadow ring (to-code's, for forced colours) paints nothing: the shadow is the ring (2026-12-03)
  { const f = await one('#forced', ['-inner-ring-drawn', '-inner-ring-color', '-ring-drawn', '-rings']), o = await one('#forcedout', ['-ring-drawn', '-ring-width', '-ring-color']);
    ok('a clear outline beside a shadow ring is no ring: the shadow is read, inside or out',
      f['-inner-ring-drawn'] === 'a shadow' && f['-inner-ring-color'] === 'rgb(0, 0, 255)' && f['-ring-drawn'] === 'a shadow' && JSON.stringify(f['-rings']) === '[]'
      && o['-ring-drawn'] === 'a shadow' && o['-ring-width'] === '2px' && o['-ring-color'] === 'rgb(0, 0, 255)', JSON.stringify([f, o])); }
  const ring = await one('#ring', ['-ring-width', '-ring-offset', '-ring-color']);
  ok('an outline is the ring: its width, offset and colour', ring['-ring-width'] === '2px' && ring['-ring-offset'] === '3px' && ring['-ring-color'] === 'rgb(255, 0, 0)');
  const shadow = await one('#shadow', ['-ring-width', '-ring-offset', '-ring-color']);
  ok('so is a spread-only shadow layer, whichever layer it is', shadow['-ring-width'] === '3px' && shadow['-ring-offset'] === '0px' && shadow['-ring-color'] === 'rgb(0, 0, 255)');
  ok('the outlines a box and what it holds draw are read by colour, a styleless or clear one not', (await one('#rings', ['-rings']))['-rings'].join() === 'rgb(255, 0, 0),rgb(0, 0, 255)' && (await one('#plain', ['-rings']))['-rings'].length === 0);
  ok('an outline with no style is no ring, whatever width it computes', (await one('#plain', ['-ring-width', '-ring-color']))['-ring-width'] === '0px');
  // covers probe: width
  ok('a pseudo-element is read on its element', (await one('#pseudo::before', ['width']))['width'] === '33px');
  ok('a selector that matches nothing is null, never an empty record', (await read({ L: { selector: '#nothing' }, M: { selector: null } })).k.L === null);
  ok('a scope keeps one section\'s selector out of another\'s', (await read({ L: { selector: '#box', props: ['width'] } }, {}, '#two')).k.L.width === '34px');
  const core = await one('#box', [], { core: true });
  ok('the core record\'s positions are the document\'s, the scroll added', core.top === 900 && core.left === 0);
  ok('the core record reads both gaps, the box and the ring', ['rowGap', 'columnGap', 'w', 'h', 'outline', 'outlineOffset', 'outlineColor', 'shadow'].every((f) => f in core) && core.w === 124);
  const card = await one('x-card', [], { core: true, instance: 'x-{slug}' });
  ok('a held instance is named by the project\'s custom element', card.children.length === 1 && card.children[0].tag === 'label' && card.children[0].text === 'Go');
  ok('the theme stamp comes back with every reading', (await read({})).__theme === 'dark');

  // every state on a page in one call: fetching the document again resets the
  // node ids a state is held against
  await forceState(tab, [{ selector: '.title', pseudo: 'hover', within: '.slot' }, { selector: '#in', pseudo: 'focus-visible' }]);
  const titles = await tab.evaluate(`[...document.querySelectorAll('.title')].map((t) => getComputedStyle(t).color).join(' ')`);
  ok('hover is held on the element and its ancestors, so a rule keyed on an ancestor fires', titles.startsWith('rgb(0, 0, 255)'));
  ok('and only inside `within`: the next card is not hovered, nor `within` itself', !titles.endsWith('rgb(0, 0, 255)')
    && await tab.evaluate(`getComputedStyle(document.querySelector('.slot')).backgroundColor`) !== 'rgb(255, 0, 0)');
  ok('focus is :focus-visible on the element, which a :has() on an ancestor sees',
    await tab.evaluate(`getComputedStyle(document.querySelector('.field')).outlineStyle`) === 'solid');
  ok('and :focus-within on its ancestors', await tab.evaluate(`getComputedStyle(document.querySelector('.group')).backgroundColor`) === 'rgb(255, 255, 0)');
  // focus a pointer gives: `:focus` alone, for a component whose sheet draws the two apart (component-contract/fold-states.mjs)
  await forceState(tab, [{ selector: '#in', pseudo: 'focus', plain: true }]);
  ok('plain focus is :focus alone, :focus-visible left out', await tab.evaluate(`(() => { const e = document.querySelector('#in'); return [e.matches(':focus'), e.matches(':focus-visible'), getComputedStyle(document.querySelector('.field')).outlineStyle].join(' '); })()`) === 'true false none');
  ok('a state selector that matches nothing is refused', await forceState(tab, [{ selector: '#none', pseudo: 'hover' }]).then(() => false, (e) => /matched no element/.test(e.message)));

  // 2026-12-03: an input whose ring was turned off with `outline-width: 0` drew Chrome's own: style auto is painted at
  // any width (CSS UI 4 §3.3), read by the same rule as the reader's (shared/outline.mjs); style none is off, and a
  // forced :focus-visible on what takes no focus is none, as real focus never paints it
  { await forceState(tab, [{ selector: '#aw', pseudo: 'focus-visible' }, { selector: '#ao', pseudo: 'focus-visible' }, { selector: '#ad', pseudo: 'focus-visible' }, { selector: '#ab', pseudo: 'focus-visible' }]);
    const props = ['-ring-width', '-ring-offset', '-rings', '-stroke', '-rendered'];
    const r = (await read({ W: { selector: '#aw', props }, O: { selector: '#ao', props }, D: { selector: '#ad', props } }, { core: true }, null)).k;
    ok('a focused input with `outline-width: 0` draws the browser\'s ring (2px, inside its border); with `outline: 0`, none; a forced focus on a box that takes none, none',
      r.W['-ring-width'] === '2px' && r.W['-ring-offset'] === '-2px' && r.W['-rings'].length === 1 && r.W.outline === 2 && r.W.outlineOffset === -2
      && r.O['-ring-width'] === '0px' && r.O['-rings'].length === 0 && r.O.outline === 0
      && r.D['-ring-width'] === '0px' && r.D['-rings'].length === 0 && r.D['-stroke'] === 'none' && r.D['-rendered'] === 'no');
    // (review of b4745e2bf: the browser's ring is a focus ring, never an inner ring or the box's stroke, as from-code reads
    // it (strokeless); its corners by the same rule, on a box that takes no focus none; a ::after's auto ring by its drawn
    // reach, never its computed width)
    const q = ['-ring-width', '-ring-offset', '-ring-radius', '-inner-ring-width', '-stroke'];
    const t = (await read({ W: { selector: '#aw', props: q }, B: { selector: '#ab', props: q }, D: { selector: '#ad', props: q }, A: { selector: '#aa', props: q } }, {}, null)).k;
    ok('the browser\'s ring is no inner ring and no stroke: bordered and borderless alike; its corners the box\'s grown by its reach',
      t.W['-inner-ring-width'] === '0px' && t.W['-stroke'] === 'a border' && t.W['-ring-radius'] === '0px'
      && t.B['-ring-width'] === '2px' && t.B['-ring-offset'] === '-1px' && t.B['-inner-ring-width'] === '0px' && t.B['-stroke'] === 'none' && t.B['-ring-radius'] === '7px', JSON.stringify([t.W, t.B]));
    ok('…on a box that takes no focus, no ring and no corners; a ::after\'s auto ring reaches as drawn (2px at -1px), not as its computed width',
      t.D['-ring-radius'] === '0px' && t.D['-inner-ring-width'] === '0px' && t.A['-ring-width'] === '2px' && t.A['-ring-offset'] === '-1px' && t.A['-ring-radius'] === '5px', JSON.stringify([t.D, t.A])); }
  // https://drafts.css-houdini.org/css-typed-om-1/#computed-stylepropertymapreadonly-objects: computedStyleMap() keeps the computed
  // keyword or percentage that getComputedStyle resolves to px (https://drafts.csswg.org/cssom/#resolved-values)
  { const only = async (selector) => (await tab.evaluate(`${probeSource()}(${JSON.stringify({ k: { scope: null, layers: { L: { selector, props: ['width'], pageOnly: ASKED } } } })}, {})`)).k.L;
    const [auto, half, min, px] = [await only('#one #centred > i'), await only('#half > i'), await only('#half > b'), await only('#half > u')];
    const ids = (r) => heldBy(r['-page-only']).map((x) => x.id).filter((id) => /^css-(margin-auto|percent-size|intrinsic-keywords)$/.test(id)).join();
    // covers parity: css-margin-auto css-percent-size css-intrinsic-keywords
    ok('an auto margin, a share of the parent and a size by content are read as the page computes them, and lengths are none of them',
      ids(auto) === 'css-margin-auto' && ids(half) === 'css-percent-size' && half.width === '150px' && ids(min) === 'css-intrinsic-keywords' && ids(px) === '', JSON.stringify([auto, half, min, px].map((r) => r['-page-only']))); }
  // covers parity: grid-child-anchor grid-child-span
  { const cells = async (id) => { const sel = [1, 2, 3, 4].map((i) => [i, { selector: `#${id} > :nth-child(${i})`, props: ['-cell'] }]); return Object.values((await read(Object.fromEntries(sel), {}, null)).k).filter(Boolean).map((r) => ['row', 'column'].map((k) => (r['-cell'] || {})[k] || {}).map((x) => (x.unread ? x.unread : `${x.start}/${x.span}`)).join(' ')).join(', '); };
    const got = [await cells('board'), await cells('ended'), await cells('filled'), await cells('before'), await cells('mid')], away = 'it or its grid is drawn away from its place, scaled or turned';
    ok('in Chrome a box the browser places in a grid is read at the line it lands on: past the last written track, counted from the end, right to left with its free space shared out, and in as many columns as fit; one with tracks before the first line, centred in its cell or moved is said',
      got[0] === '1/1 1/1, 1/1 2/1, 2/1 1/2' && got[1] === '1/1 1/1, 1/1 2/1' && got[2] === '1/1 1/1, 1/1 2/1, 1/1 3/1, 2/1 1/1' && got[3] === '1/1 its grid may have tracks before its first line, 1/1 its grid may have tracks before its first line'
      && got[4] === `1/1 its box is at no one line's edge, ${away} ${away}` && await tab.evaluate(`getComputedStyle(document.querySelector('#before')).gridTemplateColumns`) === '40px 40px 338px 338px', JSON.stringify(got)); }
  // covers parity: grid-child-anchor
  // (each grid two columns of 100px, its first two items asked: read, or said; `1/1 1/1, 1/1 2/1` is what is drawn untouched)
  { const G = 'display: grid; width: 216px; grid-template-columns: 100px 100px; gap: 8px 16px; grid-auto-columns: 40px;', two = '<i class="kid"></i><i class="kid"></i>', plain = (inner = two, more = '') => `<div style="${G}${more}">${inner}</div>`;
    const pages = { still: plain(), flipped: plain(two, 'transform: scaleX(-1)'), rotated: plain(two, 'rotate: 180deg'), within: `<div style="scale: -1 1">${plain()}</div>`, path: plain(two, 'offset-path: path(\'M0 0 L-9 0\')'), slid: plain(two, 'translate: 30px 7px'), scrolled: plain(`${two}<b style="height: 400px"></b>`, 'overflow: auto; height: 60px'),
      wrapped: plain(`<u style="display: contents"><b style="grid-column: -4"></b></u>${two}`), pseudo: `<style>.pre::before { content: ""; grid-column: -4 }</style>${plain().replace('<div', '<div class="pre"')}`, swapped: plain(`<b style="grid-column: 2 / -5"></b>${two}`), held: plain(`${two}<b style="grid-column: -3 / -2"></b>`),
      icons: plain(two.replace(/<i class="kid"><\/i>/g, '<svg class="kid" viewBox="0 0 9 9"></svg>')), iconsFlipped: plain(two.replace(/<i class="kid"><\/i>/g, '<svg class="kid" viewBox="0 0 9 9"></svg>'), 'transform: scaleX(-1)'), stuck: `<div style="display: grid; height: 60px; overflow: auto; grid-template-rows: repeat(9, 20px)"><i class="kid" style="position: sticky; top: 0"></i><i class="kid"></i></div>`,
      moved: plain('<i class="kid" style="position: relative; left: 116px"></i><i class="kid" style="translate: -116px"></i>') };
    const got = {};
    for (const [k, html] of Object.entries(pages)) {
      await call(tab, (h) => { document.body.insertAdjacentHTML('beforeend', `<div id="turns"><style>#turns .kid { display: block; height: 20px }</style>${h}</div>`); for (const g of document.querySelectorAll('#turns div')) g.scrollTop = 40; document.querySelectorAll('#turns .kid').forEach((e, i) => { e.id = `turn${i}`; }); return true; }, html);
      const r = (await read({ a: { selector: '#turn0', props: ['-cell'] }, b: { selector: '#turn1', props: ['-cell'] } }, {}, null)).k;
      got[k] = [r.a, r.b].map((x) => ['row', 'column'].map((axis) => (x['-cell'] || {})[axis] || {}).map((x) => (x.unread ? 'said' : `${x.start}/${x.span}`)).join(' ')).join(', ');
      await call(tab, () => { document.querySelector('#turns').remove(); return true; });
    }
    const drawn = '1/1 1/1, 1/1 2/1', right = { still: drawn, slid: drawn, scrolled: drawn, held: drawn, icons: drawn, stuck: 'said said, 2/1 1/1', wrapped: '1/1 said, 1/1 said', pseudo: '1/1 said, 1/1 said', swapped: '1/1 said, 2/1 said' };
    ok('in Chrome a grid mirrored, turned round or moved along a path, by itself or by what holds it, a child stuck or moved, and a track before the first line made in a box of no box, by a pseudo-element or by lines turned round are said; a grid only slid or scrolled is read',
      Object.entries(got).every(([k, v]) => v === (right[k] || 'said said, said said')), JSON.stringify(got)); }
  // https://www.w3.org/TR/css-grid-1/#resolved-track-list; https://www.w3.org/TR/css-align-3/#column-row-gap
  { const [thirds, tiny, gap] = await call(tab, () => { document.body.insertAdjacentHTML('beforeend', '<div id="fine" style="display: grid; width: 100px; column-gap: 10%; grid-template-columns: repeat(2, 1fr) 1fr"></div><div id="tiny" style="display: grid; grid-template-columns: 100.02px 1000.02px"></div>');
      const [a, b] = ['fine', 'tiny'].map((id) => getComputedStyle(document.getElementById(id))), out = [a.gridTemplateColumns, b.gridTemplateColumns, a.columnGap]; for (const id of ['fine', 'tiny']) document.getElementById(id).remove(); return out; });
    ok('in Chrome a used track is a whole number of 1/64 px written to six significant digits, and a percentage gap is given back as a percentage', thirds === '26.6562px 26.6562px 26.6562px' && tiny === '100.016px 1000.02px' && gap === '10%', JSON.stringify([thirds, tiny, gap])); }
  // covers parity: grid-track-sizes
  { await call(tab, () => document.body.insertAdjacentHTML('beforeend', '<div id="made" style="display: grid"><i></i><i></i><i></i></div><div id="part" style="display: grid; grid-template-rows: [a] repeat(2, minmax(5px, auto) [b] calc(4px + 5px)) 20px; grid-auto-rows: 12px 30px"><i style="grid-row: -9"></i></div><div id="fit" style="display: grid; height: 90px; grid-template-rows: repeat(auto-fill, 20px); grid-auto-flow: column"></div><div id="stray" style="display: grid; row-gap: 8px"><i></i><i></i><i style="grid-row: 7"></i></div><div id="named" style="display: grid; grid-template-areas: \'a\' \'.\' \'.\'; grid-auto-rows: 40px"><i></i></div><div id="both" style="display: grid; grid-template: \'a\' 20px \'.\' 20px / 9px; grid-auto-rows: 40px"><i></i></div><div id="filling" style="display: grid; height: 90px; grid-template-rows: repeat(auto-fill, 20px); grid-template-areas: \'a\' \'.\'"><i></i></div>'));
    const at = async (id) => (await read({ L: { selector: `#${id}`, props: ['-tracks'] } }, {}, null)).k.L['-tracks'], said = (x) => x && [x.written, x.auto.join(' '), x.grows, x.before, x.empty].join();
    const got = [...(await Promise.all(['made', 'part', 'fit', 'stray', 'named', 'both', 'filling'].map(at))).map((x) => said(x.row)), said((await at('fit')).column), await at('box')];
    await call(tab, () => { for (const id of ['made', 'part', 'fit', 'stray', 'named', 'both', 'filling']) document.querySelector(`#${id}`).remove(); return true; });
    ok('in Chrome a grid says how many rows its template sizes, a repeat counted out, what sizes the rest, which way its content adds to it, and that some may stand before its first line; one that fills by itself gives no count, and a box that is no grid nothing; the rows a stray line makes are counted, and those its areas draw that hold nothing',
      JSON.stringify(got) === JSON.stringify(['0,auto,true,false,0', '5,12px 30px,true,true,', ',auto,false,false,0', '0,auto,true,false,4', '0,40px,true,false,2', '2,40px,true,false,0', ',auto,true,false,0', '0,auto,true,false,0', null]), JSON.stringify(got)); }
  // covers parity: instance-scale
  { await call(tab, () => { document.body.insertAdjacentHTML('beforeend', `<div id="pictures"><svg width="0" height="0"><symbol id="sixteen" viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></symbol><symbol id="bare"><path d="M0 0h16v16H0z"/></symbol></svg>
        <svg id="padded" viewBox="0 0 16 16" style="box-sizing: border-box; width: 24px; height: 24px; padding: 4px"><path id="padded-in" d="M0 0h16v16H0z"/></svg><svg id="edged" viewBox="0 0 16 16" style="width: 24px; height: 24px; padding: 1px; border: 3px solid"><path id="edged-in" d="M0 0h16v16H0z"/></svg>
        <svg id="used" width="12" height="12"><title>x</title><use id="used-in" href="#sixteen"/></svg><svg id="used-sized" width="12" height="12"><use href="#sixteen" width="16" height="16"/></svg><svg id="used-bare" width="12" height="12"><use href="#bare"/></svg><svg id="used-away" width="12" height="12"><use href="sprite.svg#sixteen"/></svg>
        <svg id="shared" width="12" height="12"><rect width="100%" height="100%"/></svg><svg id="pathed" width="12" height="12"><path d="M0 0h16v16H0z"/></svg><img id="least" alt="" width="12" height="12" style="object-fit: scale-down"><i id="masked" style="mask-image: url(#m)"></i>
        ${Object.entries({ span: ['', ''], block: ['display: block; width: 12px', 'display: block'], two: ['', '', '<b>a</b>'], words: ['', '', 'a'], filled: ['background: red', ''], wider: ['display: block; width: 24px; height: 12px', 'display: block'], turned: ['', 'scale: 0.5'], zoomed: ['', 'zoom: 0.5'], hidden: ['', '', '<b hidden>a</b>'] }).map(([id, [own, svg, more = '']]) => `<div><span id="wrap-${id}" style="${own}"><svg viewBox="0 0 16 16" width="12" height="12" style="${svg}"><path d="M0 0h16v16H0z"/></svg>${more}</span></div>`).join('')}
        <div><span id="wrap-bare"><svg width="12" height="12"><path d="M0 0h16v16H0z"/></svg></span></div><div><span id="wrap-twice"><span><img alt="" width="12" height="12"></span></span></div></div>`); });
    const fills = async (id) => { const x = (await read({ L: { selector: id, props: ['-fills-box'] } }, {}, null)).k.L['-fills-box']; return x && x.w ? `${x.w}x${x.h}` : String(x); }, got = [], more = [], wraps = [];
    for (const id of ['span', 'block', 'hidden', 'twice', 'two', 'words', 'filled', 'wider', 'bare', 'turned', 'zoomed']) wraps.push(await fills(`#wrap-${id}`));
    for (const id of ['#viewed', '#grown', '#canvas', '#unviewed', '#kept', '#inner', '#viewed::before', '#box']) got.push(await fills(id));
    for (const id of ['#padded', '#edged', '#used', '#used-sized', '#used-bare', '#used-away', '#shared', '#pathed', '#least', '#masked']) more.push(await fills(id));
    const wide = await call(tab, () => { const w = ['padded-in', 'edged-in', 'used-in'].map((id) => document.getElementById(id).getBoundingClientRect().width); document.querySelector('#pictures').remove(); return w; });
    ok('in Chrome a picture its box scales is an svg with a viewBox, an image or a canvas; an svg without one, an image kept at its own size, a part of an svg, a pseudo-element and a box of text are not', got.join() === '12x12,12x12,16x16,no,no,no,no,no', got.join());
    ok('in Chrome a picture is scaled to its content box, within its padding and its edges, and an svg of a symbol by the symbol\'s viewBox; one sized by neither, or by what the page does not tell, is said', more.join() === '16x16,24x24,12x12,null,null,null,null,no,null,null' && wide.join() === '16,24,12', JSON.stringify([more, wide]));
    ok('in Chrome an element that draws nothing but the picture filling it is scaled as that picture; one with words, a fill, a second child or room to spare is not, and a picture scaled again inside it is said', wraps.join() === '12x12,12x12,12x12,12x12,no,no,no,no,no,null,null', wraps.join()); }
  // covers parity: reverse-z-index
  // (Chrome's own order: the colour drawn, the top box made clear, the next one drawn, until the page's own white)
  { const cases = await call(tab, () => {
      const host = document.body.appendChild(document.createElement('div')); host.id = 'piles';
      const pick = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const looks = ['', '', '', 'position: relative', 'position: absolute', 'position: relative; z-index: 1', 'position: absolute; z-index: 2', 'position: relative; z-index: -1', 'position: relative; z-index: 0', 'opacity: 0.9999', 'z-index: 2', 'z-index: -1',
        'order: 1', 'order: -1', 'position: relative; order: 1', 'position: absolute; order: 1', 'z-index: 1; order: -1', 'opacity: 0.9999; order: 1', 'float: left', 'display: flex', 'display: grid', 'display: contents', 'display: inline-block', 'contain: paint', 'clip-path: inset(0)', 'perspective: 9px',
        'mask-image: linear-gradient(red, red)', 'view-transition-name: x', 'content-visibility: auto', 'transform-style: preserve-3d', 'contain: layout', 'will-change: clip-path', 'position: sticky',
        'display: inline', 'display: inline', 'display: inline; padding-right: 20px', 'display: inline; padding-right: 20px; position: relative', 'display: inline; padding-right: 20px; opacity: 0.9999', 'display: inline; will-change: opacity', 'display: inline; padding-right: 20px; will-change: transform'];
      return Array.from({ length: 400 }, (_, seed) => {
        const next = pick(seed * 7919 + 1), all = [], top = host.appendChild(document.createElement('div'));
        top.style.cssText = `position: fixed; left: ${(seed % 20) * 20}px; top: ${Math.floor(seed / 20) * 20}px; width: 20px; height: 20px; overflow: hidden; isolation: isolate; z-index: 9; font: 20px/20px monospace; background: white`;
        const grow = (up, deep) => { for (let i = 0; i < 1 + Math.floor(next() * 3); i++) { const n = up.appendChild(document.createElement('div')); n.id = `pile${seed}-${all.length}`; n.style.cssText = `width: 20px; height: 20px; flex: none; margin-bottom: -20px; background: rgb(${(all.length % 16) * 16}, ${(all.length >> 4) * 16}, 0); ${looks[Math.floor(next() * looks.length)]}`; all.push(n.id); if (deep < 3 && next() < 0.7) grow(n, deep + 1); } };
        grow(top, 0);
        return { all, hit: [], html: top.outerHTML };
      });
    });
    const middles = cases.map((_, k) => [(k % 20) * 20 + 10, Math.floor(k / 20) * 20 + 10]);
    const got = (await read(Object.fromEntries(cases.flatMap((c) => c.all.map((h) => [h, { selector: `#${h}`, props: ['-stack'] }]))), {}, null)).k;
    for (let left = true; left;) {
      const tops = (await coloursAt(middles)).map(([r, g, blue], k) => (blue > 127 ? null : cases[k].all[Math.round(r / 16) + Math.round(g / 16) * 16]));
      tops.forEach((id, k) => id && cases[k].hit.push(id));
      left = await call(tab, (ids) => { for (const id of ids) document.getElementById(id).style.background = 'none'; return ids.length > 0; }, tops.filter(Boolean));
    }
    // (one pair the page cannot settle by its two elements alone is said, never answered: a line broken round a block)
    let asked = 0, broken = 0; const wrong = [], over = (x, y) => paintsOver(got[x]['-stack'], got[y]['-stack']);
    for (const c of cases) c.hit.forEach((x, i) => c.hit.slice(i + 1).forEach((y) => { asked++; if (/broken round a block/.test(over(x, y).unread) && /broken round a block/.test(over(y, x).unread)) broken++; else if (over(x, y) !== true || over(y, x) !== false) wrong.push([x, y, c.html]); }));
    await call(tab, () => { document.querySelector('#piles').remove(); return true; });
    ok('in Chrome which of two boxes paints on top is read as the browser stacks them, whatever wraps, orders, floats or isolates them; a line broken round a block that holds the other is said', asked > 19000 && broken === 2 && wrong.length === 0, `${wrong.length} of ${asked}, ${broken} said: ${JSON.stringify(wrong.sort((p, q) => p[2].length - q[2].length).slice(0, 3))}`); }
  // covers probe: z-index isolation perspective
  // (each property the browser knows named in will-change, each value that may stack, and animations that ended: a box that
  // stacks is drawn over the one after it)
  { const asks = await call(tab, () => {
      const names = [...new Set([...getComputedStyle(document.body), 'mask', 'mask-border', 'mask-border-source', 'offset', '-webkit-transform', '-webkit-box-reflect', '-webkit-mask-box-image', '-webkit-mask-box-image-source', 'scroll-position', 'contents'])].filter((p) => !p.startsWith('--')).map((p) => `will-change: ${p}`);
      const said = ['transform: translate(0)', 'translate: 0px', 'rotate: 0deg', 'scale: 1', 'offset-path: path("M10 10 L20 10")', 'offset-position: 5px 5px', 'perspective: 9px', 'transform-style: preserve-3d', 'backface-visibility: hidden', 'contain: layout', 'contain: paint', 'contain: style', 'contain: size', 'contain: content',
        'content-visibility: auto', 'content-visibility: hidden', 'container-type: size', 'filter: blur(0)', 'backdrop-filter: blur(0)', 'opacity: 0.9999', 'clip-path: inset(0)', 'mask-image: linear-gradient(red, red)', '-webkit-mask-box-image: linear-gradient(red, red)', '-webkit-box-reflect: below', 'isolation: isolate', 'mix-blend-mode: darken',
        'view-transition-name: q', 'overflow: hidden', 'columns: 2', 'z-index: 1', 'zoom: 1.0001', 'position: relative', 'position: sticky', 'will-change: top, transform'];
      const to = ['opacity: 1', 'transform: none', 'translate: none', 'rotate: none', 'scale: none', 'filter: none', 'backdrop-filter: none', 'clip-path: none', 'offset-path: none', 'perspective: none', 'mask-image: none', 'color: red'], ended = to.flatMap((_, i) => ['', 'forwards'].map((fill) => `animation: ended${i} 1ms ${fill}`)), host = document.body.appendChild(document.createElement('div'));
      host.id = 'stacks'; host.style.cssText = 'position: fixed; inset: 0; z-index: 9; background: white; font: 10px/14px monospace';
      host.innerHTML = `<style>${to.map((css, i) => `@keyframes ended${i} { to { ${css} } }`).join(' ')}</style>`;
      const all = [...names, ...said, ...ended].flatMap((css) => [['div', 'width: 14px; height: 14px', 'margin-top: -14px', css], ['span', 'padding-right: 40px', 'margin-left: -40px', css]]);
      host.insertAdjacentHTML('beforeend', all.map(([tag, size, back, css], i) => `<div style="position: absolute; isolation: isolate; overflow: hidden; width: 14px; height: 14px; left: ${(i % 50) * 16}px; top: ${Math.floor(i / 50) * 16}px"><${tag} id="stack${i}" style='${size}; background: red; ${css}'></${tag}><${tag} id="after${i}" style="${size}; ${back}; background: blue"></${tag}></div>`).join(''));
      for (const a of host.getAnimations({ subtree: true })) a.finish();
      return all.map(([tag, , , css]) => `${tag} { ${css} }`);
    });
    const at = asks.map((_, i) => [(i % 50) * 16 + 7, Math.floor(i / 50) * 16 + 7]), seen = await coloursAt(at);
    const got = (await read(Object.fromEntries(asks.flatMap((_, i) => ['stack', 'after'].map((w) => [`${w}${i}`, { selector: `#${w}${i}`, props: ['-stack'] }]))), {}, null)).k;
    // (a box moved off the point, or drawing nothing there, is neither colour nor the two darkened to black: none is let by)
    const wrong = asks.filter((_, i) => { const over = paintsOver(got[`stack${i}`]['-stack'], got[`after${i}`]['-stack']); return !/^(255,0,0|0,0,0|0,0,255)$/.test(seen[i].slice(0, 3).join()) || over !== (seen[i][2] === 0); });
    await call(tab, () => { document.querySelector('#stacks').remove(); return true; });
    ok('in Chrome what makes a stacking context is read as the browser makes it: each property named in will-change, each value, and an animation that ended and holds, on a block and in a line', asks.length > 800 && wrong.length === 0, `${wrong.length} of ${asks.length}: ${wrong.join(' ')} ${JSON.stringify(asks.map((x, i) => [x, seen[i]]).filter(([x, c]) => c[1] || wrong.includes(x)))}`); }
  // covers parity: reverse-z-index
  { await call(tab, () => { document.body.insertAdjacentHTML('beforeend', '<div id="over"><div style="position: relative; z-index: 2"><i id="wrapped-a"></i></div><b id="beside" style="position: relative; z-index: 1"></b><b id="high" style="position: fixed; z-index: 5"></b><dialog id="modal"><i id="bar" style="position: relative; z-index: 1"></i></dialog><p id="pop" popover="manual"><i id="tip"></i></p><dialog id="open-only"><i id="plain"></i></dialog></div>');
      document.querySelector('#modal').showModal(); document.querySelector('#pop').showPopover(); document.querySelector('#open-only').show(); });
    const ids = ['wrapped-a', 'beside', 'high', 'bar', 'tip', 'plain'], got = (await read(Object.fromEntries(ids.map((k) => [k, { selector: `#${k}`, props: ['-stack'] }])), {}, null)).k, over = (a, b) => paintsOver(got[a]['-stack'], got[b]['-stack']);
    const seen = await call(tab, () => { document.querySelector('#over').remove(); return true; });
    ok('in Chrome what a wrapper of a higher z-index holds is over a lower one beside it, and what a modal dialog or a popover holds is over any z-index outside; between the two, or in a dialog not modal, it is not taken for so',
      seen && over('wrapped-a', 'beside') === true && over('bar', 'high') === true && over('high', 'bar') === false && over('tip', 'high') === true && !!over('tip', 'bar').unread && over('plain', 'high') === false, JSON.stringify(got)); }
  // covers parity: reverse-z-index
  { await call(tab, () => { document.body.insertAdjacentHTML('beforeend', '<style>#host::after { content: ""; position: absolute; inset: 0 }</style><div id="host"><i id="light" slot="last" style="position: absolute; inset: 0"></i><i id="undrawn"></i></div><div id="read" style="display: ruby"></div>');
      document.querySelector('#host').attachShadow({ mode: 'open' }).innerHTML = '<p></p><p></p><p></p><slot name="last"></slot>'; });
    const got = (await read(Object.fromEntries([['after', '#host::after'], ['light', '#light'], ['undrawn', '#undrawn'], ['ruby', '#read']].map(([k, selector]) => [k, { selector, props: ['-stack'] }])), {}, null)).k, over = (a, b) => paintsOver(got[a]['-stack'], got[b]['-stack']);
    await call(tab, () => { document.querySelector('#host').remove(); document.querySelector('#read').remove(); return true; });
    ok('in Chrome a ::after is over all its element\'s shadow tree holds; a child no slot draws, or a box of a display not known, is said', over('after', 'light') === true && over('light', 'after') === false && !!over('undrawn', 'light').unread && !!over('ruby', 'light').unread, JSON.stringify(got)); }
  const still = await measure(tab, { k: { scope: '#one', layers: { L: { selector: '#box', props: ['width'] } } } });
  ok('two readings of a still page agree', still.moved.length === 0 && still.read.k.L.width === '124px');
  const moving = await measure(tab, { k: { scope: null, layers: { W: { selector: '#wobble', props: ['width'] } } } });
  const spinning = await measure(tab, { k: { scope: null, layers: { S: { selector: '#spin', props: ['width'] } } } }, { core: true });
  ok('an animation that never ends is held at its start, so its box reads the same twice', spinning.moved.length === 0 && spinning.read.k.S.w === 16);
  ok('a value that moves between the readings is named with both values', moving.moved.length === 1 && /^k › W › width: "\d+px" vs "\d+px"$/.test(moving.moved[0]));
  // The planted defect, end to end (the loop's own proof that red is reachable): the design draws a box with 12px of padding
  // (a fixture tree), adapt.mjs makes its assertions, the probe reads the code's box in Chrome (#box: 10px of padding), and diff
  // holds the one to the other. The same design held to code drawn right (12px) must read green: a loop that cannot go red, or
  // that is red for nothing, is not a measure, and the step from design to assertion is held too, never typed in beside it.
  const design = (pad) => ({ name: 'Box', type: 'FRAME', w: 100, h: 44, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', pad: [pad, pad, pad, pad], gap: 0, children: [] });
  const asserted = (pad) => adapt(design(pad), { layers: { $root: '#box' } }, { snapshot: { collections: {}, textStyles: [], effects: [], paintStyles: [], _meta: { components: [] } }, tier: 'Dark' });
  const sides = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left'];
  const planted = await measure(tab, { k: { scope: '#one', layers: { $root: { selector: '#box', props: sides } } } });
  const held = (pad) => diff(asserted(pad), planted.read.k).filter((r) => sides.includes(r.prop)).map((r) => r.kind).join();
  ok('a planted wrong component (design 12px padding, code 10px) is reported differs on every side, and the design drawn at 10 matches',
    held(12) === 'differs,differs,differs,differs' && held(10) === 'match,match,match,match' && BAD.includes('differs'), JSON.stringify([planted.read.k, asserted(12)[0].assertions.slice(0, 2)]));
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${n} passed`);
