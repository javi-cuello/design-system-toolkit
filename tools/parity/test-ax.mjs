#!/usr/bin/env node
// node tools/parity/test-ax.mjs — from the toolkit root. The accessibility leg (ax.mjs): its rules on hand-made reads,
// then on fixture components rendered in headless Chrome, read from its accessibility tree, by axe-core and by pressing
// Tab. The Chrome half skips with exit 77 where there is none.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { tabOrder, judge, splitRows, kindOf, blocks, statesSaid, a11yRead, a11ySource, A11Y_SOURCE, RULES, STATES, AXE_FACTS } from './ax.mjs';
import { TAGS } from '../ui-check/axe.mjs';
import { factIds } from '../shared/kb-facts.mjs';
import { always } from '../shared/fixtures/answers.mjs';
import { launch, newPage, attach, navigate, findChrome } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, more = '') => { n++; assert.ok(cond, `${name}${more ? ` — ${more}` : ''}`); console.log('ok', name); };
const B = blocks();
const rules = (rows) => [...new Set(rows.map((r) => r.rule))].sort().join(',');

// every rule's fact is one the knowledge base has, and the kinds are its pages
const ids = new Set(factIds(new URL('../..', import.meta.url).pathname).map((f) => f.id));
const cited = [...Object.values(RULES), ...Object.keys(AXE_FACTS)];
ok('every rule, and every fact axe\'s rules are cited for, is a fact id the accessibility page holds', cited.every((id) => ids.has(id)), cited.filter((id) => !ids.has(id)).join(' '));
ok('a component is the kind its name slugs to, none where the knowledge base has no page', kindOf('Text input', B) === 'text-input' && kindOf('Button', B) === 'button' && kindOf('Fancy widget', B) === null);
ok('a combination says a state by a boolean of its name or a value of it', statesSaid({ State: 'Disabled', size: 'sm' }).join() === 'disabled' && statesSaid({ checked: true, pressed: false }).join() === 'checked' && statesSaid({ Disabled: 'True' }).join() === 'disabled');
ok('the states are the five the tree reports', STATES.join() === 'disabled,checked,pressed,expanded,selected');

// on hand-made reads: the rules alone
const node = (o) => ({ path: 'button:nth-of-type(1)', role: 'button', name: 'Save', text: 'Save', states: {}, focusable: true, ...o });
ok('a named, reached button breaks nothing', judge({ nodes: [node()], tab: [{ path: 'button:nth-of-type(1)', dom: 3 }], axe: [] }, B.button).length === 0);
ok('with no kind, the spec\'s rules still run and the kind\'s do not', rules(judge({ nodes: [node({ role: 'link' })], tab: [], axe: [{ id: 'link-name', paths: ['a'] }], widgets: ['link'] }, null)) === 'axe:link-name,unreachable');
ok('an explicit role lacking what WAI-ARIA requires of it, axe silent: ax\'s own required row', rules(judge({ nodes: [node({ role: 'checkbox', aria: [] })], tab: [{ path: 'button:nth-of-type(1)' }], axe: [] }, null)) === 'required'
  && judge({ nodes: [node({ role: 'checkbox', aria: ['aria-checked'] })], tab: [{ path: 'button:nth-of-type(1)' }], axe: [] }, null).length === 0);
ok('what axe could not decide is an unmeasured row, never a pass', rules(judge({ nodes: [], tab: [], axe: [], incomplete: [{ id: 'color-contrast', paths: ['p'] }] }, null)) === 'unmeasured');
{
  // judged elsewhere, never a row (2026-12-08: two projects' pushes refused on rows the components did not cause)
  const aside = [];
  ok('a badge, a box with no role, and a spinner, a hidden picture: none of their roles present is no missing row, said aside',
    judge({ nodes: [], tab: [], axe: [] }, B.badge, {}, aside).length === 0 && judge({ nodes: [], tab: [], axe: [] }, B.spinner, {}, aside).length === 0 && aside.filter((a) => a.rule === 'missing').length === 2, JSON.stringify(aside));
  ok('a button with no button in the tree is still missing: its own part takes a role', rules(judge({ nodes: [], tab: [], axe: [] }, B.button)) === 'missing');
  const inside = (role, child) => judge({ nodes: [node({ path: 'div:nth-of-type(1)', role, focusable: false }), node({ path: 'div:nth-of-type(1) > a:nth-of-type(1)', role: child })], tab: [{ path: 'div:nth-of-type(1) > a:nth-of-type(1)' }], axe: [], widgets: ['button', 'checkbox', 'link'] }, B[role === 'status' ? 'toast' : role === 'dialog' ? 'modal-dialog' : role]);
  ok('a part a key only moves focus to (the toast region, F8) is no control: a checkbox in a toast is still a role row', B.toast.parts.some((p) => p.role === 'status' && p.keys.includes('F8')) && rules(inside('status', 'checkbox')) === 'role' && !inside('status', 'button').length, JSON.stringify(inside('status', 'checkbox')));
  ok('a part whose keys work from inside it (a dialog, a feed) still answers for the content it holds: a link in one is no role row', !inside('dialog', 'link').length && !inside('feed', 'link').length, JSON.stringify([inside('dialog', 'link'), inside('feed', 'link')]));
  const item = { nodes: [node({ path: 'div:nth-of-type(1) > button:nth-of-type(1)', role: 'menuitem' })], tab: [{ path: 'div:nth-of-type(1) > button:nth-of-type(1)' }], axe: [{ id: 'aria-required-parent', paths: ['div:nth-of-type(1) > button:nth-of-type(1)'] }], composite: ['menuitem'], widgets: ['menuitem'] };
  const away = [];
  ok('an item with only generic boxes above it, of a kind whose parts take none of its context roles: no row, its container\'s, said aside with why', judge(item, B.button, {}, away).every((r) => r.rule !== 'axe:aria-required-parent') && away.length === 1 && away[0].why === 'context', JSON.stringify(away));
  ok('the same item with no kind to say whether the component owns its context: unmeasured, never set aside', rules(judge(item, null)) === 'unmeasured', JSON.stringify(judge(item, null)));
  const inGroup = { ...item, nodes: [node({ path: 'div:nth-of-type(1)', role: 'group', focusable: false }), ...item.nodes] };
  ok('the same item under a wrong parent inside the scope: axe\'s row stands', rules(judge(inGroup, null)) === 'axe:aria-required-parent', JSON.stringify(judge(inGroup, null)));
  const lone = { nodes: [node({ path: 'button:nth-of-type(1)', role: 'tab' })], tab: [], axe: [{ id: 'aria-required-parent', paths: ['button:nth-of-type(1)'] }], composite: ['tab'], widgets: ['tab'] };
  ok('tabs whose root renders no tablist: the kind owns its tablist, so required parent and unreachable are rows', rules(judge(lone, B.tabs)).split(',').includes('axe:aria-required-parent') && rules(judge(lone, B.tabs)).split(',').includes('unreachable'), JSON.stringify(judge(lone, B.tabs)));
  const loneAside = [];
  ok('a tab alone in a kind that owns no tablist: its roving tabindex the container\'s, said aside', judge(lone, B.button, {}, loneAside).every((r) => r.rule === 'missing' || r.rule === 'role') && loneAside.some((a) => a.rule === 'unreachable') && loneAside.some((a) => a.rule === 'axe:aria-required-parent'), JSON.stringify(loneAside));
  ok('a tab inside its tablist that Tab never reaches: the row stands', rules(judge({ ...lone, axe: [], nodes: [node({ path: ':scope', role: 'tablist', focusable: false }), ...lone.nodes] }, null)) === 'unreachable');
  const li = { nodes: [node({ path: 'li:nth-of-type(1)', role: 'listitem', focusable: false })], tab: [], axe: [{ id: 'listitem', paths: ['li:nth-of-type(1)'] }] };
  const liAside = [];
  ok('a list item of a kind that owns its list (card): a row; of one that does not (badge): aside', rules(judge(li, B.card)).split(',').includes('axe:listitem') && !judge(li, B.badge, {}, liAside).some((r) => r.rule === 'axe:listitem') && liAside.length >= 1, JSON.stringify(liAside));
  const dl = { nodes: [], tab: [], axe: [{ id: 'dlitem', paths: ['dt:nth-of-type(1)'] }] };
  ok('a description-list item with no kind: unmeasured, never set aside', rules(judge(dl, null)) === 'unmeasured');
  const seg = (k) => node({ path: `span:nth-of-type(1) > input:nth-of-type(1) > div:nth-of-type(1) > span:nth-of-type(${k})`, role: 'spinbutton' });
  const date = { nodes: [seg(1), seg(2)], tab: [{ path: 'span:nth-of-type(1) > input:nth-of-type(1)' }], axe: [], widgets: ['spinbutton'] };
  ok('a native control\'s own segments, under a void element, are reached where the control is', judge(date, null).length === 0, JSON.stringify(judge(date, null)));
  ok('and unreached when the control is not', rules(judge({ ...date, tab: [] }, null)) === 'unreachable');
  const shown = [];
  ok('a spinner whose picture is neither hidden nor named shows a node: its missing status is a row, not aside', rules(judge({ nodes: [node({ path: 'svg:nth-of-type(1)', role: 'img', focusable: false })], tab: [], axe: [] }, B.spinner, {}, shown)).split(',').includes('missing') && !shown.length, JSON.stringify(shown));
  const { blocking, look } = splitRows(judge({ nodes: [], tab: [], axe: [{ id: 'button-name', paths: ['b'] }], incomplete: [{ id: 'duplicate-id-aria', paths: ['i'] }] }, null));
  ok('what axe could not decide needs a look and fails no run; a violation does (the person\'s ruling 2026-12-08)', blocking.length === 1 && blocking[0].rule === 'axe:button-name' && look.length === 1 && look[0].rule === 'unmeasured', JSON.stringify({ blocking, look }));
}
{
  // (report 5198258e's sibling: rows the contrast criterion's inactive-component exception does not ask for)
  const cc = (n) => ({ nodes: n, tab: [], axe: [{ id: 'color-contrast', paths: ['button:nth-of-type(1) > span:nth-of-type(1)'] }] });
  ok('colour contrast under a node the tree says is disabled is no row (SC 1.4.3: inactive component)', judge(cc([node({ states: { disabled: true }, focusable: false })]), null).length === 0);
  ok('a combination drawn disabled with the node saying so: no contrast row; with no node saying so, only the state row', judge(cc([node({ states: { disabled: true } })]), B.button, { State: 'Disabled' }).length === 0 && rules(judge(cc([node()]), B.button, { State: 'Disabled' })) === 'state');
  ok('an enabled component\'s contrast row stands', rules(judge(cc([node({ path: 'a:nth-of-type(1)' })]), null)) === 'axe:color-contrast' && rules(judge(cc([node()]), null, { State: 'Rest' })) === 'axe:color-contrast');
}
ok('the read cache\'s question carries the rules axe is asked by value: another TAGS is another question', A11Y_SOURCE.includes(JSON.stringify(TAGS)) && a11ySource([...TAGS, 'best-practice']) !== A11Y_SOURCE);

// the page is let draw a rendering update before the first Tab (2026-12-18: a tooltip's button was a Tab stop in one
// combination and its neighbour's run to run: Tab pressed before the update that a held pointer state or the scope's
// focus owed focused a control that update then hid, and it blurred). Asked of the calls in order, on a tab that is told.
{
  const calls = [];
  const fake = { send: async (m) => { calls.push(m); }, evaluate: async (x) => { calls.push(String(x).includes('requestAnimationFrame') ? 'frame' : 'evaluate'); return /__axSeen = new WeakSet/.test(x) ? { max: 2, ahead: [], own: null } : { end: true }; } };
  await tabOrder(fake, '#s');
  const firstKey = calls.indexOf('Input.dispatchKeyEvent');
  const lastKey = calls.lastIndexOf('Input.dispatchKeyEvent');
  ok('the landing is read only after a rendering frame has passed since the press', calls[lastKey + 1] === 'frame' && calls[lastKey + 2] === 'evaluate', JSON.stringify(calls));
  ok('Tab is pressed only after a rendering frame has passed since the scope took focus', firstKey > 0 && calls.slice(0, firstKey).includes('frame'), JSON.stringify(calls));
}
// Report: 2a19d505 — a timer of 200 ms could end the wait before the frames came, and the landing was read as if they had.
// The page's own wait is run here on a page whose frames come when told, its clock ten times as fast (`every`: ms to a
// frame, null where none is ever drawn; the update after a press hides the control Tab landed on)
{
  const paged = (every, moving = 0) => {
    let drawnSince = 0, asks = 0; const put = [];
    const raf = (f) => { if (every !== null) setTimeout(() => { drawnSince++; f(); }, every); };
    const document = { documentElement: { getBoundingClientRect: always({}) } };
    return { put, send: async () => { drawnSince = 0; }, evaluate: async (x) => { const src = String(x);
      if (/__axRadio = new WeakMap/.test(src)) return { max: 2, ahead: [], own: null };
      if (src.includes('requestAnimationFrame')) return new Function('requestAnimationFrame', 'document', 'setTimeout', `return ${src}`)(raf, document, (f, ms) => setTimeout(f, ms / 10));
      if (src.includes('getAnimations')) return asks++ >= moving;
      if (src.includes('delete window.__axSeen')) { put.push('put back'); return true; }
      return drawnSince >= 2 && asks >= moving ? { end: true } : { path: 'button', dom: 0, hidden: false }; } };
  };
  const late = await tabOrder(paged(40), '#s');
  ok('frames that come late are waited for: a control the update hides is no tab stop, however slow the machine', late.stops.length === 0, JSON.stringify(late));
  const moved = await tabOrder(paged(1, 2), '#s');
  ok('what the focus itself sets moving is run to its end before the landing is read', moved.stops.length === 0, JSON.stringify(moved));
  const still = paged(null), said = await tabOrder(still, '#s').then((r) => JSON.stringify(r), (e) => e.message);
  ok('a page that draws no frame is no answer: the walk stops saying so, and what it held is put back', /drew no frame/.test(said) && still.put.length === 1, said);
}
const CHROME = findChrome();
if (!existsSync(CHROME)) {
  console.log(`skip: no Chrome at ${CHROME} — set CHROME to run the rendered half of tools/parity/test-ax.mjs (${n} passed)`);
  process.exit(77);
}

const browser = await launch({});
const tab = await attach(await newPage(browser.endpoint));
const read = async (body) => {
  await navigate(tab, 'http://fixture.invalid/', { html: `<!doctype html><html lang="en"><head><style>a, button, input { min-inline-size: 24px; min-block-size: 24px; display: inline-block }</style></head><body><main><a href="#before">before</a><section id="s">${body}</section><a href="#after">after</a></main></body></html>` });
  return a11yRead(tab, '#s');
};
const at = async (body, kind, combo) => { const r = await read(body); return { r, rows: judge(r, kind ? B[kind] : null, combo) }; };

try {
  {
    // Report: 2a19d505 — (a page whose frames never come, as a tab in the background has none)
    const none = await read('<button>Save</button><script>window.requestAnimationFrame = () => 0;</script>');
    ok('a page that draws no frame gives an unread accessibility leg with why, never a list', /drew no frame/.test(none.unread || '') && !none.tab, JSON.stringify(none));
  }
  {
    const { r, rows } = await at('<button>Save</button>', 'button');
    ok('a native button: its role, name and Tab stop read off the tree', r.nodes.length === 1 && r.nodes[0].role === 'button' && r.nodes[0].name === 'Save' && r.nodes[0].focusable && r.tab.length === 1 && r.tab[0].path === r.nodes[0].path, JSON.stringify(r.nodes));
    ok('a native button breaks no rule', rows.length === 0, JSON.stringify(rows));
  }
  {
    const { rows } = await at('<button><svg aria-hidden="true" width="12" height="12"></svg></button>', 'button');
    // covers kb: code-a11y.accessible-names-and-descriptions.1
    ok('a button holding only a hidden glyph has no name: axe\'s button-name, on that button', rules(rows) === 'axe:button-name' && rows[0].path === 'button:nth-of-type(1)', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<button aria-label="Submit message">Send</button>', 'button');
    // covers kb: code-a11y.accessible-names-and-descriptions.2 code-a11y.accessible-names-and-descriptions.8
    ok('a button showing "Send" named "Submit message": the label is not in the name, axe\'s row', rules(rows) === 'axe:label-content-name-mismatch', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<div role="checkbox" tabindex="0">Opt</div>', 'checkbox');
    // covers spec: aria:checkbox.aria-checked
    ok('a checkbox role with no checked state: the spec\'s required attribute, axe\'s row, and ax\'s own not again', rules(rows) === 'axe:aria-required-attr', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<div tabindex="0" onclick="">Save</div>', 'button');
    ok('a clickable div in place of a button: no button in the tree, the kind\'s row', rules(rows) === 'missing', JSON.stringify(rows));
    const { rows: link } = await at('<a href="#x">Save</a>', 'button');
    ok('a link in place of a button: the wrong role and no button, the kind\'s rows', rules(link) === 'missing,role', JSON.stringify(link));
    const { rows: none } = await at('<a href="#x">Save</a>', null);
    ok('the same link with no kind to hold it to: nothing the spec\'s rules find', none.length === 0, JSON.stringify(none));
  }
  {
    const { rows: checkedTree } = await at('<ul role="tree" aria-label="Files" aria-multiselectable="true"><li role="treeitem" aria-checked="true" tabindex="0">A</li><li role="treeitem" aria-checked="false" tabindex="-1">B</li></ul>', null);
    const { rows: bare } = await at('<ul role="tree" aria-label="Files"><li role="treeitem" tabindex="0">A</li></ul>', null);
    // covers spec: aria:treeitem.aria-checked aria:treeitem.aria-selected
    ok('a multi-select tree whose items carry aria-checked passes (ARIA 1.3, APG: the standing exception); an item with neither fails', checkedTree.every((r) => r.rule !== 'required')
      && bare.some((r) => r.rule === 'required' && /treeitem with none of aria-selected, aria-checked/.test(r.detail)), JSON.stringify({ checkedTree, bare }));
    const { rows: script } = await at('<h2 tabindex="-1">Title</h2><div role="dialog" aria-label="D" tabindex="-1"><button>Close</button></div>', null);
    ok('a heading and a dialog focusable by script only are no unreachable widgets', script.length === 0, JSON.stringify(script));
    const { rows: radios } = await at('<fieldset><legend>Size</legend><label><input type="radio" name="s" checked> S</label><label><input type="radio" name="s"> M</label></fieldset>', null);
    ok('a native radio group is one stop: its other radios are no unreachable rows', radios.every((r) => r.rule !== 'unreachable'), JSON.stringify(radios));
    {
      // (report 5198258e: fragments of one page, radios of one name outside a form are one group; the other fragment's checked one)
      await navigate(tab, 'http://fixture.invalid/', { html: '<!doctype html><html lang="en"><body><section id="a"><label><input type="radio" name="x"> A</label><label><input type="radio" name="x"> B</label></section><section id="b"><label><input type="radio" name="x" checked> C</label></section></body></html>' });
      const first = await a11yRead(tab, '#a');
      ok('radios of one name in another fragment, the other checked: this fragment\'s radios are reached, no unreachable row', first.tab.length >= 1 && judge(first, null).every((r) => r.rule !== 'unreachable'), JSON.stringify(first.tab));
      const after = await tab.evaluate('[...document.querySelectorAll("input")].map((i) => i.name + ":" + i.checked).join()');
      ok('and the page is put back as it was: names and checkedness', after === 'x:false,x:false,x:true', after);
    }
    const { rows } = await at('<button tabindex="-1">Save</button>', 'button');
    // covers kb: code-a11y.keyboard-access-and-modified-clicks.1
    ok('a button taken out of the Tab order is unreachable: a row axe has no rule for', rules(rows) === 'unreachable', JSON.stringify(rows));
    {
      // (2026-12-09: a file input hidden and out of the order, opened by a visible Upload button, read never reached)
      const { rows: proxy } = await at('<button>Upload</button><input type="file" tabindex="-1" style="position:absolute;width:1px;height:1px;opacity:0">', null);
      ok('a control hidden from sight and taken out of the order is a proxy\'s, reached through the button: no row', proxy.every((r) => r.rule !== 'unreachable'), JSON.stringify(proxy));
      // (2026-12-09: Tab in an open menu closes it and hands focus back to its trigger; the controls after it were "never reached")
      const menu = '<button id="t">Menu</button><div id="m"><button>One</button></div><button>After</button>'
        + '<script>document.getElementById("m").addEventListener("keydown", (e) => { if (e.key === "Tab") { e.preventDefault(); document.getElementById("m").remove(); document.getElementById("t").focus(); } });</script>';
      const { r: mr, rows: mrows } = await at(menu, null);
      ok('one met again once (a menu Tab closes, focus handed back) does not end the walk: the control after it is reached', mrows.every((x) => x.rule !== 'unreachable') && mr.tab.length >= 3, JSON.stringify(mr.tab));
      const trap = '<button id="a1">A</button><button id="a2">B</button><button>Out</button>'
        + '<script>document.getElementById("a2").addEventListener("keydown", (e) => { if (e.key === "Tab") { e.preventDefault(); document.getElementById("a1").focus(); } });</script>';
      const { rows: trows } = await at(trap, null);
      ok('…but a trap that cycles still ends it: what it keeps out is unreachable', rules(trows) === 'unreachable', JSON.stringify(trows));
      // (2026-12-09: a menu's choices and actions, two item roles in one menu, one tab stop; the actions read never reached)
      const { rows: mixed } = await at('<div role="menu" aria-label="Workspaces"><button role="menuitemradio" aria-checked="true" tabindex="0">One</button><button role="menuitem" tabindex="-1">New</button></div>', null);
      ok('a menu\'s items of two roles are one tab stop: one reached is all reachable, no unreachable row', mixed.every((x) => x.rule !== 'unreachable'), JSON.stringify(mixed));
      const { rows: apart } = await at('<div role="menu" aria-label="A"><button role="menuitem" tabindex="0">One</button></div><div role="menu" aria-label="B"><button role="menuitem" tabindex="-1">Two</button></div>', null);
      ok('…but another menu\'s items are not reached through this one\'s', rules(apart) === 'unreachable', JSON.stringify(apart));
    }
  }
  {
    const { rows } = await at('<button style="min-inline-size:0;min-block-size:0;inline-size:12px;block-size:12px;padding:0" aria-label="Close"></button><button>Save</button>', 'button');
    // covers kb: design-a11y.target-size.1
    ok('a 12px button beside another: under the 24px target, axe\'s target-size row', rules(rows) === 'axe:target-size' && rows[0].fact === 'design-a11y.target-size.1', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<button>One</button><button tabindex="1">Two</button>', 'button');
    // covers kb: code-a11y.keyboard-access-and-modified-clicks.2
    ok('a positive tabindex: axe\'s tabindex row, and never again as unreachable', rules(rows) === 'axe:tabindex', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<button>Save</button>', 'button', { State: 'Disabled' });
    // covers kb: code-a11y.aria-the-first-rule-and-when-it-is.6
    ok('a combination that is disabled rendered enabled: no node says so, a row', rules(rows) === 'state', JSON.stringify(rows));
    const { rows: held } = await at('<button disabled>Save</button>', 'button', { State: 'Disabled' });
    ok('rendered disabled, the tree says so and nothing is unreachable', held.length === 0, JSON.stringify(held));
    const { rows: pressed } = await at('<button aria-pressed="true">Bold</button>', 'button', { pressed: true });
    const { rows: word } = await at('<input type="checkbox" id="c" checked><label for="c">Opt</label>', 'checkbox', { Selected: 'True' });
    ok('a checkbox drawn "Selected": a checkbox takes no aria-selected (aria-query), so nothing is asked', word.length === 0, JSON.stringify(word));
    await navigate(tab, 'http://fixture.invalid/', { html: '<!doctype html><html lang="en"><body><main><label>Opt <input type="checkbox" id="root" style="inline-size:24px;block-size:24px"></label></main></body></html>' });
    const own = await a11yRead(tab, '#root');
    ok('a scope that is itself the tab stop (an input mapped as the root) is reached', own.tab.length === 1 && own.tab[0].path === ':scope' && judge(own, B.checkbox).every((r) => r.rule !== 'unreachable'), JSON.stringify(own));
    ok('a pressed toggle the tree reports pressed breaks nothing', pressed.length === 0, JSON.stringify(pressed));
  }
  {
    const tabs = (second) => `<div role="tablist" aria-label="Views"><button role="tab" aria-selected="true">One</button><button role="tab" aria-selected="false"${second}>Two</button></div>`;
    const { r, rows } = await at(tabs(''), 'tabs');
    ok('tab, option and menuitem are a composite widget\'s items, read from axe\'s copy of WAI-ARIA; button is not', ['tab', 'option', 'menuitem', 'treeitem'].every((x) => r.composite.includes(x)) && !r.composite.includes('button'), JSON.stringify(r.composite));
    // covers kb: code-a11y.composite-widgets-and-roving-tabindex.1 code-a11y.composite-widgets-and-roving-tabindex.4
    ok('tabs each a tab stop, where arrows move between them: a row', rules(rows) === 'stops', JSON.stringify(rows));
    const { rows: roving } = await at(tabs(' tabindex="-1"'), null);
    const { rows: list } = await at('<div role="listbox" aria-label="Fruit" tabindex="0"><div role="option" tabindex="-1" aria-selected="true">Apple</div><div role="option" tabindex="-1">Pear</div></div>', null);
    ok('a listbox\'s roving options, reached through the listbox, are no unreachable rows: option descends from composite through select', !list.some((r) => r.rule === 'unreachable' && /div:nth-of-type\(1\) > div/.test(r.path)), JSON.stringify(list));
    ok('tabs with a roving tabindex are one stop, and that one reaches them, kind or none', roving.length === 0, JSON.stringify(roving));
  }
  {
    const { rows } = await at('<button>Save</button><div aria-hidden="true"><button>Close</button></div>', 'button');
    // covers kb: code-a11y.hidden-content.2
    ok('a button aria-hidden takes out of the tree that Tab still reaches: axe\'s row', rules(rows) === 'axe:aria-hidden-focus', JSON.stringify(rows));
  }
  {
    const { rows } = await at('<input type="checkbox" role="switch" id="w"><label for="w">Wifi</label>', 'switch');
    ok('a switch named by its label breaks nothing', rows.length === 0, JSON.stringify(rows));
    const { rows: bare } = await at('<input type="checkbox" role="switch">', 'switch', { checked: true });
    ok('an unlabelled switch drawn checked but rendered unchecked: no name (axe\'s label) and no state, rows', rules(bare) === 'axe:label,state', JSON.stringify(bare));
  }
  {
    const { rows } = await at('<p style="background-image: linear-gradient(#000, #fff); color: #777">Over an image</p>', null);
    ok('contrast over a background image: axe cannot decide, so the row is unmeasured, not met', rows.some((r) => r.rule === 'unmeasured' && /color-contrast/.test(r.detail)), JSON.stringify(rows));
  }
  {
    await navigate(tab, 'http://fixture.invalid/', { html: '<!doctype html><html lang="en"><body><main><section id="s"><button>Go</button></section></main><script>window.axe = { run: () => Promise.reject(new Error("rule threw")), getRules: () => [], utils: { getStandards: () => ({ ariaRoles: {} }) } };</script></body></html>' });
    const r = await a11yRead(tab, '#s');
    ok('axe rejecting fails this combination\'s read alone: unread, with the reason, never a thrown target', /rule threw/.test(r.unread || ''), JSON.stringify(r));
  }
  {
    const { r, rows } = await at('<div id="h"><template shadowrootmode="open"><button>Go</button></template></div>', null);
    ok('a button in an open shadow root is under the scope: read, reached by Tab, no unreachable row', r.nodes.some((x) => x.role === 'button' && x.path) && r.tab.length === 1 && rows.every((x) => x.rule !== 'unreachable'), JSON.stringify({ nodes: r.nodes, tab: r.tab, rows }));
    const { r: bad } = await at('<div id="h"><template shadowrootmode="open"><p>Text</p><button></button></template></div>', null);
    ok('a violation inside a shadow root is filed under the element it is on, never its host', bad.axe.some((v) => v.id === 'button-name') && bad.axe.every((v) => v.paths.join() === 'div:nth-of-type(1) > button:nth-of-type(1)'), JSON.stringify(bad.axe));
  }
  {
    // (2026-12-04, a library's button: its custom element host is display: contents, with no node of its own in the tree)
    await navigate(tab, 'http://fixture.invalid/', { html: '<!doctype html><html lang="en"><body><main><a href="#a">before</a><div><a href="#b">sibling</a><x-host id="h" style="display:contents"><button>Save</button></x-host></div><a href="#c">after</a></main></body></html>' });
    const r = await a11yRead(tab, '#h');
    ok('a scope with no node of its own (display: contents) reads what is under it, and Tab reaches it from its nearest boxed ancestor', !r.unread && r.nodes.length === 1 && r.nodes[0].role === 'button' && r.tab.length === 1 && judge(r, B.button).length === 0, JSON.stringify(r.nodes));
    ok('the walk leaves the page as it found it: no tabindex left on the ancestor it held', await tab.evaluate('!document.querySelector("[tabindex]") && document.activeElement === document.body'));
  }
  {
    const aside = [];
    const r = await read('<button role="tab" aria-selected="false" tabindex="-1">Two</button>');
    ok('a tab rendered alone in a kind owning no tablist: neither required parent nor unreachable is a row, both said aside', judge(r, B.button, {}, aside).every((x) => !/required-parent|unreachable/.test(x.rule)) && aside.some((a) => a.rule === 'axe:aria-required-parent') && aside.some((a) => a.rule === 'unreachable'), JSON.stringify(aside));
    ok('the same tab as the tabs kind, which owns its tablist: rows', judge(r, B.tabs).some((x) => x.rule === 'axe:aria-required-parent'), JSON.stringify(judge(r, B.tabs)));
    const { rows: wrong } = await at('<div role="group" aria-label="G"><button role="tab" aria-selected="true">One</button></div>', null);
    ok('a tab whose parent inside the component is a group, not a tablist: axe\'s row stands', wrong.some((x) => x.rule === 'axe:aria-required-parent'), JSON.stringify(wrong));
    const li = [];
    const lr = judge(await read('<li>Item</li>'), B.badge, {}, li);
    ok('a list item rendered alone in a kind owning no list: said aside', !lr.some((x) => x.rule === 'axe:listitem') && li.some((a) => a.rule === 'axe:listitem'), JSON.stringify({ lr, li }));
  }
  {
    const { r, rows } = await at('<label>Due <input type="date"></label>', null);
    // covers kb: code-a11y.keyboard-access-and-modified-clicks.1
    ok('a native date input: its day, month and year segments, read under the input, are reached where the input is, no unreachable rows', r.nodes.filter((x) => /input:nth-of-type\(1\) > /.test(x.path || '')).length >= 3 && rows.every((x) => x.rule !== 'unreachable'), JSON.stringify({ nodes: r.nodes, tab: r.tab, rows }));
  }
  {
    const r = await read('');
    ok('a scope with nothing in it reads no node and no stop', r.nodes.length === 0 && r.tab.length === 0, JSON.stringify(r.nodes));
    await navigate(tab, 'http://fixture.invalid/', { html: '<!doctype html><p>no scope</p>' });
    const gone = await a11yRead(tab, '#s');
    ok('a scope that matched nothing is unread, said with why', /matched no element/.test(gone.unread || ''), JSON.stringify(gone));
  }
} finally { tab.close(); await browser.close(); }
console.log(`${n} passed`);
