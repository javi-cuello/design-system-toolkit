#!/usr/bin/env node
// node tools/ui-check/test-check.mjs — each design-standard rule the page check
// measures, fired on a page that breaks it and quiet on one that keeps it.
// Needs Chrome ($CHROME, else the macOS default install); skips, saying so, without one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { atOnce, checkPages, judge, limits } from './check.mjs';

let n = 0;
const ok = (name, cond, seen = '') => { n++; assert.ok(cond, `${name} ${seen}`.trim()); console.log('ok', name); };
const L = limits();
ok('the limits are the house settings', L.maxSegments === 4 && typeof L.shiftTolerance === 'number');

// The judge alone, on surveys: one breach per rule, then a clean page.
const clean = { groups: [{ name: 'g', buttons: 4 }], tablists: [{ name: 't', rows: 1, tabs: 3 }], menus: [{ name: 'm', disabled: false, first: 'All areas (5)', choosable: 2, hidden: 0 }], bars: [{ name: 'b', facetAfterSearch: false }] };
ok('a page keeping every rule has no finding', judge(clean, [{ name: 'Files', tops: [100, 100, 100] }], L).length === 0);
const hit = (patch, tops = [100, 100]) => judge(Object.assign({}, clean, patch), [{ name: 'Files', tops }], L);
ok('rule 4: five segmented buttons', hit({ groups: [{ name: 'g', buttons: 5 }] }).some((x) => /rule 4/.test(x)));
ok('rule 3: tabs on two rows', hit({ tablists: [{ name: 't', rows: 2, tabs: 9 }] }).some((x) => /rule 3/.test(x)));
ok('rule 3: a facet after the search', hit({ bars: [{ name: 'b', facetAfterSearch: true }] }).some((x) => /rule 3/.test(x)));
ok('rule 5: a menu with nothing to choose, enabled', hit({ menus: [{ name: 'm', disabled: false, first: 'All areas (0)', choosable: 0, hidden: 0 }] }).some((x) => /rule 5/.test(x)));
ok('…and quiet once disabled', !hit({ menus: [{ name: 'm', disabled: true, first: 'All areas (0)', choosable: 0, hidden: 0 }] }).some((x) => /rule 5/.test(x)));
ok('rule 5: a hidden option', hit({ menus: [{ name: 'm', disabled: false, first: 'All areas (5)', choosable: 2, hidden: 1 }] }).some((x) => /rule 5/.test(x)));
ok('rule 12: a menu opening on a bare "All (5)"', hit({ menus: [{ name: 'm', disabled: false, first: 'All (5)', choosable: 2, hidden: 0 }] }).some((x) => /rule 12/.test(x)));
ok('rule 2: a tab switch that moves the bar 62px', hit({}, [424, 362, 424]).some((x) => /rule 2/.test(x)));
ok('…and none within the tolerance', !hit({}, [424, 424 + L.shiftTolerance]).some((x) => /rule 2/.test(x)));
ok('pages are read four at a time at the most, and no more than the machine has cores', [1, 2, 12].map(atOnce).join() === '1,2,4');

// The browser half: the survey and the tab switch read a real page.
const CHROME = (await import('../shared/cdp.mjs')).findChrome();
if (!fs.existsSync(CHROME)) { console.log(`skip: no Chrome at ${CHROME}; the browser half did not run`); console.log(`${n}/${n} passed`); process.exit(77); } // a skip: bin/check says "skip", never "ok"
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-check-'));
const write = (name, body) => { const f = path.join(dir, name); fs.writeFileSync(f, `<!doctype html><title>t</title><main><h1>Page</h1>${body}</main>`); return 'file://' + f; };
// Breaks each rule: the second tab grows the header 800ms after the click (late content)
// and shows a panel whose menu opens on a bare "All"; the search sits in an icon wrapper.
const bad = write('bad.html', `<div id="head" style="height:20px"></div>
<div role="tablist" aria-label="Files"><button role="tab" aria-selected="true" onclick="document.getElementById('head').style.height='20px';document.getElementById('p2').hidden=true">One</button><button role="tab" aria-selected="false" onclick="setTimeout(()=>document.getElementById('head').style.height='80px',800);document.getElementById('p2').hidden=false">Two</button></div>
<div class="bar"><span class="icon"><input type="search" aria-label="Filter"></span><select aria-label="Area"><option>All areas (0)</option><option disabled>Empty (0)</option></select></div>
<div role="group" aria-label="Level">${'<button aria-pressed="false">x</button>'.repeat(4)}<button aria-pressed="true">y</button></div>
<div id="p2" hidden><select aria-label="Kind"><option>All (3)</option><option>A (3)</option></select></div>`);
// Keeps every rule, and carries what is not a filter: a labelled form field, a toolbar of independent toggles, link tabs.
const good = write('good.html', `<style>@media (prefers-color-scheme: dark) { body { background: #000; color: #fff } }</style><div role="tablist" aria-label="Pages"><a role="tab" href="#a">A</a><a role="tab" href="#b">B</a></div>
<div class="bar"><select aria-label="Area"><option>All areas (5)</option><option>Components (5)</option></select><input type="search" aria-label="Filter"></div>
<div role="group" aria-label="Level"><button aria-pressed="true">All</button><button aria-pressed="false">Draft</button></div>
<div role="group" aria-label="Format">${'<button aria-pressed="false">B</button>'.repeat(6)}</div>
<label>Country <select><option>Spain</option></select></label>
<fieldset><legend>How did you hear?</legend>${['A','B','C','D','E'].map((x, i) => `<label><input type="radio" name="h"${i ? '' : ' checked'}> ${x}</label>`).join('')}</fieldset>`);
// Rule 7 (a heading as far from its own text as from the section above) and rule 19 (columns that leave the page, swap or
// overlap when narrow), each broken on one page and kept on another.
const GAPS = 'h2, h3, p, ul { margin: 0 } p { line-height: 20px }';
const far = write('far.html', `<style>${GAPS} h2 { margin: 24px 0 } h3 { margin: 30px 0 12px } .kicker + h2 { margin: 4px 0 12px } .kicker { margin-top: 40px }</style>
<p>Intro.</p><h2>As far below as above</h2><p>Its text.</p><h3>Near its text</h3><p>Its text.</p><p class="kicker">Kicker</p><h2>Under a kicker</h2><p>Its text.</p><h2>No text of its own</h2><h3 style="margin:24px 0">Straight under it</h3><p>Its text.</p>`);
const wrapped = write('wrapped.html', `<style>${GAPS} section { margin-top: 16px } header { margin-bottom: 20px }</style><p>Intro.</p><section><header><h2>In a header</h2></header><p>Its text.</p></section>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:24px"><div><h3>Card</h3><p style="margin-top:8px">Text</p></div><div><h3>Card two</h3><p style="margin-top:8px">Text</p></div></div>`);
const COLS = (id, narrow, style = 'display:flex;gap:16px') => `<style>#${id} { ${style} } #${id} > * { flex: 1; min-height: 40px } @media (max-width: 600px) { ${narrow} }</style><div id="${id}"><div id="${id}-list">List</div><div id="${id}-preview">Preview</div></div>`;
const narrow = write('narrow.html', COLS('swap', '#swap { flex-direction: column-reverse }') + COLS('over', '#over { display: block } #over-preview { margin-top: -20px }') + COLS('fine', '#fine { flex-direction: column }'));
const wide = write('wide.html', '<div style="display:flex"><div style="width:400px;flex:none">A</div><div style="width:400px;flex:none">B</div></div>');
const cut = ['html { overflow-x: hidden }', 'body { overflow-x: hidden }', 'html { overflow-x: clip }', 'html { overflow-x: auto } body { overflow-x: hidden; width: 900px }'].map((css, i) => write(`cut${i}.html`, `<style>${css}</style><div style="display:flex"><div style="width:400px;flex:none">A</div><div style="width:400px;flex:none">B</div></div>`));
const ROW = (what, below, beside) => `<p>Text before.</p><p>More.</p><div style="display:flex;gap:8px;margin:16px 0 ${below}px"><h2>${what}</h2>${beside}</div><p>Its text.</p>`;
const rows = write('rows.html', `<style>${GAPS}</style>${ROW('By a button', 60, '<button>Add</button>')}${ROW('By a count', 60, '<span>12</span>')}${ROW('By an icon link', 60, '<div><a href="#"><svg width="16" height="16"></svg></a></div>')}${ROW('Near its text', 8, '<button>Add</button>')}${ROW('Its text beside', 60, '<div><p>Its own text, beside it.</p></div>')}`);
// Rule 7's room is between what is drawn: padding nothing shows is room, and a box that draws an edge ends at it.
const ROOM = (what, above, below, gap = 8) => `${above}<h2 style="margin:${gap}px 0">${what}</h2>${below}`, TEXT = '<p>Its text.</p>', BOX = (style) => `<p>Intro.</p><div style="${style}"><p>Above.</p></div>`;
const rooms = write('rooms.html', `<style>${GAPS} .say::after { content: 'More'; display: block; line-height: 40px } .unmade::after { border-bottom: 1px solid #000 } .rule { position: relative } .rule::after { content: ''; position: absolute; inset: auto 0 0; border-bottom: 1px solid #000 }</style>${[
  ROOM('Padding above', BOX('padding-bottom:32px'), TEXT), ROOM('Under a top line', BOX('border-top:1px solid #000;padding-bottom:32px'), TEXT), ROOM('Under white on white', BOX('background:#fff;padding-bottom:32px'), TEXT), ROOM('A border nobody sees', BOX('border-bottom:1px solid transparent;padding-bottom:32px'), TEXT),
  ROOM('Padding deep below', '<p>Intro.</p><p>Above.</p>', '<section><div style="padding-top:24px"><p>Its text.</p></div></section>'), ROOM('Its own padding', BOX(''), TEXT).replace('margin:8px 0', 'margin:8px 0;padding-bottom:24px'),
  ROOM('Under a card', BOX('background:#ddd;padding-bottom:32px'), TEXT), ROOM('Under a line', BOX('border-bottom:1px solid #000;padding-bottom:32px'), TEXT), ROOM('Under a shadow', BOX('box-shadow:0 1px 2px #000;padding-bottom:32px'), TEXT),
  ROOM('Under a fill', BOX('background-image:linear-gradient(red,blue);padding-bottom:32px'), TEXT), ROOM('Over a chart', '<p>Intro.</p><p style="margin-bottom:24px">Above.</p>', '<svg width="90" height="90" style="display:block"><rect y="60" width="9" height="9"/></svg>'),
  ROOM('Under a tall line', '<p>Intro.</p><p style="line-height:80px"><b>Above.</b></p>', TEXT), ROOM('Under loose text', '<p>Intro.</p><div><p>Above.</p>Loose text.</div>', TEXT),
  ROOM('By a badge', '<p>Intro.</p><div style="position:relative;padding-bottom:32px"><p>Above.</p><div style="position:absolute;bottom:0">New</div></div>', TEXT), ROOM('Under a film', '<p>Intro.</p><div style="position:relative;padding-bottom:90px"><iframe style="position:absolute;inset:0;border:0;height:100%"></iframe></div>', TEXT),
  ROOM('By a fixed bar', '<p>Intro.</p><div style="padding-bottom:32px"><p>Above.</p><div style="position:fixed;top:0;left:0;width:9px;height:20000px">Bar</div></div>', TEXT), ROOM('Over a film', '<p>Intro.</p><p style="margin-bottom:24px">Above.</p>', '<div style="position:relative;padding-bottom:90px"><iframe style="position:absolute;inset:0;border:0;height:100%"></iframe></div>'),
  ROOM('Over a figure', '<p>Intro.</p><p style="margin-bottom:24px">Above.</p>', '<figure style="margin:0"><img width="90" height="60" alt="" style="display:block"><figcaption>Its text.</figcaption></figure>'),
  ROOM('Over a linked figure', '<p>Intro.</p><p style="margin-bottom:24px">Above.</p>', '<figure style="margin:0"><a href="#"><svg width="90" height="60" style="display:block"></svg></a><figcaption>Its text.</figcaption></figure>'),
  ROOM('Under a captioned image', '<p>Intro.</p><figure style="margin:0"><img width="90" height="60" alt=""><div style="padding-bottom:32px"><p>Its caption.</p></div></figure>', TEXT), ROOM('Under a linked image', '<p>Intro.</p><figure style="margin:0"><a href="#"><img width="90" height="60" alt=""></a><div style="padding-bottom:32px"><p>Its caption.</p></div></figure>', TEXT),
  ROOM('Under an after never made', '<p>Intro.</p><div class="unmade" style="padding-bottom:32px"><p>Above.</p></div>', TEXT),
  ROOM('Under words after', '<p>Intro.</p><div class="say"><p>Above.</p></div>', TEXT), ROOM('Under a shadow root', '<p>Intro.</p><div><template shadowrootmode="open"><slot></slot><div style="height:60px;background:#ddd"></div></template><p>Above.</p></div>', TEXT),
  ROOM('Under a border image', BOX('border-bottom:4px solid transparent;border-image:linear-gradient(red,blue) 1;padding-bottom:32px'), TEXT), ROOM('Under a blur', BOX('backdrop-filter:blur(2px);padding-bottom:32px'), TEXT),
  ROOM('Under a padded section', '<p>Intro.</p><section style="padding-top:48px"><p>One.</p><p>Two.</p></section>', TEXT),
  ROOM('Under a button', '<p>Intro.</p><div><p>Above.</p><button style="margin-top:20px">Go</button></div>', TEXT), ROOM('Under a side line', BOX('border-left:4px solid #000;padding-bottom:32px'), TEXT),
  ROOM('Under an outline', BOX('outline:1px solid #000;padding-bottom:32px'), TEXT), ROOM('Under a drawn after', '<p>Intro.</p><div class="rule" style="padding-bottom:32px"><p>Above.</p></div>', TEXT),
  ROOM('Under a clipped box', '<p>Intro.</p><div style="height:20px;overflow:hidden"><p>Above.</p><p>Cut.</p><p>Cut.</p></div>', TEXT), ROOM('Under closed details', '<p>Intro.</p><details><summary>Above</summary><p>Shut.</p></details>', TEXT),
  ROOM('Under a wrapper', '<p>Intro.</p><div><p>Above.</p><div style="display:contents"><p style="margin-top:20px">Wrapped.</p></div></div>', TEXT),
  ROOM('Wide clear border on a box', BOX('border-bottom:10px solid transparent'), TEXT), ROOM('Wide clear border on words', '<p>Intro.</p><p style="border-bottom:10px solid transparent">Above.</p>', TEXT),
  ROOM('A shadow nobody sees', BOX('box-shadow:0 0 #0000, 0 1px 2px transparent;padding-bottom:32px'), TEXT), ROOM('A colour nobody sees', BOX('background:oklch(0.5 0.1 200 / 0);padding-bottom:32px'), TEXT),
].join('')}`);
// Read side by side: two pages of one origin that write the same key, each moving its tabs where the key is not its own; and
// one that takes over half the settle time to move, after a tab switch and after it narrows.
const TABS = (two) => `<div id="lift" style="height:20px"></div><div role="tablist" aria-label="Files"><button role="tab" onclick="lift.style.height='20px'">One</button><button role="tab" onclick="${two}">Two</button></div>`;
const store = ['a', 'b'].map((k) => write(`store-${k}.html`, `<script>localStorage.setItem('page', '${k}')</script>${TABS(`lift.style.height=localStorage.getItem('page')==='${k}'?'20px':'80px'`)}`));
const LATE = L.settleMs * 0.6;
const settles = write('settles.html', `${TABS(`setTimeout(()=>lift.style.height='80px',${LATE})`)}<div id="box">Box</div><script>addEventListener('resize', () => setTimeout(() => { box.style.width = innerWidth < 600 ? '800px' : ''; }, ${LATE}))</script>`);
const [storeA, storeB, settlesR, farR, wrappedR, narrowR, wideR, rowsR, roomsR, ...cutR] = await checkPages([...store, settles, far, wrapped, narrow, wide, rows, rooms, ...cut]);
const of = (r, rule) => (r.findings || [r.error]).filter((x) => x.includes(`rule ${rule}:`));
ok('rule 7: a heading as far from its text as from what is above it is found; one near its text, one under a kicker, one with no text of its own and one straight under another heading are not', of(farR, 7).length === 1 && /"As far below as above" .*24px.*24px/.test(of(farR, 7)[0]));
ok('rule 7: a heading in a header is measured to the section above and to the text after its header, and a card beside another is not measured against it', of(wrappedR, 7).length === 1 && /"In a header" .*20px.*16px/.test(of(wrappedR, 7)[0]));
const ROOMS = (names) => names.filter((h) => of(roomsR, 7).some((x) => x.includes(`"${h}"`)));
ok('rule 7: padding nothing shows above a heading is room above it, and a drawing below begins at its box', !ROOMS(['Padding above', 'Under a top line', 'A border nobody sees', 'Wide clear border on a box', 'Wide clear border on words', 'A shadow nobody sees', 'A colour nobody sees', 'By a fixed bar', 'Over a film', 'Over a chart', 'Over a figure', 'Over a linked figure', 'Under a captioned image', 'Under a linked image', 'Under an after never made']).length, JSON.stringify(roomsR));
ok('rule 7: padding nothing shows before its text is room below it, its own included', ['Padding deep below', 'Its own padding'].every((h) => of(roomsR, 7).some((x) => x.includes(`"${h}" stands 32px from its own text and 8px`))), JSON.stringify(roomsR));
const EDGED = ['a card', 'a line', 'a side line', 'an outline', 'a drawn after', 'a shadow', 'a fill', 'a tall line', 'loose text', 'a button', 'a clipped box', 'closed details', 'a wrapper', 'white on white', 'a film', 'words after', 'a shadow root', 'a border image', 'a blur', 'a padded section'].map((x) => `Under ${x}`);
ok('rule 7: a box that draws a colour, an image, a line, an outline or a shadow ends at its edge, a clipped one where it clips, and words at their line', EDGED.every((x) => ROOMS([x]).length) && ROOMS(['By a badge']).length, EDGED.filter((x) => !ROOMS([x]).length).join());
ok('rule 7: a heading in a row with a button, a count or an icon is measured from the row; one whose own text stands beside it is not', of(rowsR, 7).length === 3 && ['By a button', 'By a count', 'By an icon link'].every((h) => of(rowsR, 7).some((x) => x.includes(`"${h}" stands 60px from its own text and 16px`))), JSON.stringify(rowsR));
ok('rule 19: a page whose sideways overflow is hidden does not scroll; one whose body alone is, under a root that scrolls, does', cutR.map((r) => of(r, 19).filter((x) => /scrolls sideways/.test(x)).length).join() === '0,0,0,1', JSON.stringify(cutR));
ok('rule 19: columns that stack in the wrong order, or one over the other, are found at phone width; ones that stack in order are not', of(narrowR, 19).length === 2 && of(narrowR, 19).some((x) => /"swap-preview" .*above "swap-list"/.test(x)) && of(narrowR, 19).some((x) => /"over-preview" .*over "over-list"/.test(x)));
ok('rule 19: a page that scrolls sideways at phone width is found, with by how much', of(wideR, 19).length === 1 && /sideways by \d+px at 390px/.test(of(wideR, 19)[0]));
ok('two pages of one origin read at once do not write each other\'s storage', [storeA, storeB].every((r) => r.findings && !r.findings.length), JSON.stringify([storeA, storeB]));
ok('a page read beside others is given its whole settle time, on a tab switch and at phone width', of(settlesR, 2).length === 1 && of(settlesR, 19).length === 1, JSON.stringify(settlesR));
// A window that does not open (its socket to the browser refused): the others read its pages, and with none open each page is named.
const Socket = globalThis.WebSocket;
const refusing = async (windows) => {
  let asked = 0;
  globalThis.WebSocket = class extends Socket { constructor(url) { if (/\/devtools\/browser\//.test(url) && ++asked <= windows) throw new Error('no window today'); super(url); } };
  try { return await checkPages([wrapped, wide]); } finally { globalThis.WebSocket = Socket; }
};
if (atOnce() > 1) ok('a window that does not open leaves its pages to the others', (await refusing(1)).map((r) => r.findings?.length).join() === '1,1');
ok('…and with none open each page is an error, by name', (await refusing(Infinity)).map((r) => `${r.url} ${r.error}`).join() === [wrapped, wide].map((u) => `${u} not read: no window opened for it (no window today)`).join());
// report e8864f15: a page that threw, or whose error boundary logged, is not checked, never clean
const threw = write('threw.html', '<script>throw new TypeError("boom on load")</script>');
const bounded = write('bounded.html', '<script>console.error("The above error occurred in the <Form> component")</script>');
const [t, b] = await checkPages([threw, bounded]);
ok('a page that threw while loading is an error naming the exception', /failed while it loaded.*exception: TypeError: boom on load/.test(t.error || '') && !t.findings);
ok('a page whose error boundary logged is an error too', /console\.error: The above error occurred/.test(b.error || ''));
const [styled] = await checkPages([write('styled.html', `<style>.gone { display: none }</style><select aria-label="Status"><option>All statuses (3)</option><option>Open (3)</option><option class="gone">Closed (0)</option><optgroup class="gone" label="Old"><option>Archived (0)</option></optgroup></select>`)]);
ok('rule 5: an option hidden by a stylesheet, or by its group, is seen as one hidden inline is', (styled.findings || []).some((x) => /rule 5: menu "Status" hides 2 option/.test(x)), JSON.stringify(styled));
const { crashed } = await import('./trouble.mjs');
ok('an error from any script counts, a CDN-hosted bundle\'s included; a failed request does not', crashed(['exception: TypeError: x (from https://cdn.example/app.js)', 'request failed: net::ERR_ABORTED']).length === 1);
ok('--allow leaves out what the caller names: a dev server\'s warning, a known widget', crashed(['console.error: Each child in a list should have a unique "key" prop.', 'console.error: beacon refused (from https://widget.example/w.js)'], /unique "key"|widget\.example/).length === 0);
const { spawnSync } = await import('node:child_process');
const usage = (...a) => spawnSync('node', [new URL('./check.mjs', import.meta.url).pathname, 'file:///x', ...a], { encoding: 'utf8' });
ok('--allow with no pattern, an empty one or a broken one is a usage error, exit 2, never a pass-all', [['--allow'], ['--allow', '--project', 'p'], ['--allow', ''], ['--allow', '(']].every((a) => { const r = usage(...a); return r.status === 2 && /--allow: not a pattern/.test(r.stderr) && !r.stdout; }));
const [late] = await checkPages([write('late.html', '<div role="tablist" aria-label="T"><button role="tab" onclick="null.x">A</button><button role="tab">B</button></div>')]);
ok('a crash on a tab switch is a finding beside the measured ones, not a page unchecked', !late.error && late.findings.some((f) => /failed after it loaded.*TypeError/.test(f)));
const shotsDir = path.join(dir, 'shots');
fs.mkdirSync(shotsDir);
const [r, g, e] = await checkPages([bad, good, 'file://' + path.join(dir, 'missing.html')], { shots: shotsDir });
const has = (re) => r.findings.some((x) => re.test(x));
ok('in a browser: five segmented buttons are found', has(/rule 4/));
ok('in a browser: the facet after a wrapped search is found', has(/rule 3: in/));
ok('in a browser: the menu with nothing to choose is found', has(/rule 5: menu "Area" offers nothing/));
ok('in a browser: a bare "All" in the second tab\'s view is found', has(/rule 12: menu "Kind"/));
ok('in a browser: the tab bar that moves 60px on a switch is found', has(/rule 2: switching tabs in "Files" moves it 60px/));
ok('in a browser: a page keeping every rule is clean, its form field, five-option radio question, toolbar and link tabs left alone', g.findings.length === 0 && g.notMeasured.length === 1);
ok('a page that cannot be loaded is an error, never findings or clean', Boolean(e.error) && !e.findings);
// 2026-10-11: --shots saves each page whole in the three looks a reviewer needs, and they differ.
const png = (f) => fs.readFileSync(f);
ok('--shots saves desktop, dark and phone for each page checked', g.files.length === 3 && g.files.every((f) => fs.existsSync(f) && png(f).length > 1000) && /-desktop\.png$/.test(g.files[0]) && /-dark\.png$/.test(g.files[1]) && /-phone\.png$/.test(g.files[2]));
ok('…the dark one is not the light one', !png(g.files[0]).equals(png(g.files[1])));
ok('a project with no settings of its own gets the house limits', limits('no-such-project').maxSegments === L.maxSegments);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`${n}/${n} passed`);
