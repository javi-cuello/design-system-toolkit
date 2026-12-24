#!/usr/bin/env node
/* tools/component-contract/test-access-facts.mjs — the accessibility facts of the knowledge base that generated code can
   be shown to meet with no kind stated and no script of keys (the rest are waived in coverage.json, each with what it
   waits for). Small contracts are generated as the self leg generates them (site.mjs), opened in headless Chrome and
   read by the readers that judge a library: ax.mjs (the tree, axe, Tab), css-lint's gates (static-gates.mjs) and
   shots.mjs (the pixels). Each case is a row: what is drawn, how it is read, and the output spoilt, where the same
   reading must find a fault. A fact today's output breaks has no row: it stays waived, and says so. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { siteFiles, drawnAll } from './site.mjs';
import { BASE, HOUSE } from './to-code.mjs';
import { contractLibrary } from './layers.mjs';
import { CSS_GATES, unreducedMotion } from './static-gates.mjs';
import { serveSite } from './served.mjs';
import { a11yRead, judge } from '../parity/ax.mjs';
import { png } from '../parity/shots.mjs';
import { modifiedClicks } from '../css-lint/lint.mjs';
import { buildTokens } from '../tokens/build-tokens.mjs';
import { findChrome, launch, newPage, attach, navigate, media, viewport, screenshot, waitFor } from '../shared/cdp.mjs';

const { recordSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');
let n = 0, bad = 0;
const ok = (name, cond, more = '') => { n++; if (!cond) bad++; console.log(`${cond ? 'ok' : 'not ok'} ${name}${cond ? '' : ` ${more}`}`); };
if (!fs.existsSync(findChrome())) { console.log('skip: no Chrome'); process.exit(77); } // a skip: bin/check says "skip", never "ok"

/* ── the contracts ── */
const box = (more = {}) => ({ kind: 'container', width: 'hug', height: 'hug', layout: { direction: 'row', gap: 8, crossAlign: 'center', padding: { top: 8, end: 16, bottom: 8, start: 16 } }, ...more });
const text = (content, more = {}) => ({ kind: 'text', parent: 'root', width: 'hug', height: 'hug', color: 'C/ink', typography: 'T/md', content, ...more });
const word = (id, dflt = 'Save') => ({ type: 'string', default: dflt, figma: 'Label', sets: [id] });
const state = { type: 'enum', role: 'interaction', values: ['rest', 'focus'], default: 'rest', pointer: ['focus'], figma: 'State', figmaValues: ['Rest', 'Focus'] };
const flag = (figma) => ({ type: 'boolean', default: false, axis: true, figma });
const ringed = { when: { state: 'focus' }, set: { 'root.border': { color: 'C/focus', width: 3 } } };
const CONTRACTS = {
  action: { component: 'Action', props: { label: word('label'), disabled: flag('Disabled'), state }, anatomy: { root: box({ background: 'C/ground', minHeight: 40 }), label: text('{label}') }, variants: [ringed, { when: { disabled: true }, set: { 'root.opacity': 0.3 } }] },
  'icon-action': { component: 'Icon action', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40, layout: { direction: 'row', align: 'center', crossAlign: 'center' } }, glyph: { kind: 'graphic', parent: 'root', width: 16, height: 16, background: 'C/ink' } }, variants: [] },
  field: { component: 'Field', props: { placeholder: { type: 'string', default: 'Name', figma: 'Placeholder', sets: ['placeholder'] }, value: { type: 'string', default: 'Ada', figma: 'Value', sets: ['value'] }, filled: flag('Filled'), state },
    anatomy: { root: box({ width: 200, background: 'C/ground' }), placeholder: text('{placeholder}', { width: 'fill' }) }, variants: [{ when: { filled: true }, add: { value: text('{value}', { width: 'fill' }) }, remove: ['placeholder'] }, ringed] },
  row: { component: 'Row', props: {}, anatomy: { root: box(), first: { kind: 'instance', parent: 'root', component: 'Action', with: { Label: 'First' }, order: 0 }, second: { kind: 'instance', parent: 'root', component: 'Action', with: { Label: 'Second' }, order: 1 } }, variants: [] },
  surface: { component: 'Surface', props: { faded: flag('Faded') }, anatomy: { root: box({ background: 'C/ground' }), label: text('Words') }, variants: [{ when: { faded: true }, set: { 'root.opacity': 0.5 } }] },
  picture: { component: 'Picture', props: { note: { type: 'boolean', default: false, figma: 'Note', shows: ['note'] } }, anatomy: { root: box(), mark: { kind: 'graphic', parent: 'root', width: 16, height: 16, background: 'C/ink', order: 0 }, label: text('Words', { order: 1 }) }, variants: [{ when: { note: true }, add: { note: text('A note', { order: 2 }) } }] },
  link: { component: 'Link', props: { label: word('label', 'Read') }, anatomy: { root: box(), label: text('{label}') }, variants: [] },
  choice: { component: 'Choice', props: { selected: flag('Selected') }, anatomy: { root: { kind: 'container', width: 80, height: 40, background: 'C/ground' } }, variants: [{ when: { selected: true }, set: { 'root.background': 'C/chosen' } }] },
  moving: { component: 'Moving', props: {}, anatomy: { root: { kind: 'container', width: 80, height: 40, transition: 'opacity 1s' } }, variants: [] },
  fixed: { component: 'Fixed', props: {}, anatomy: { root: box({ width: 100, height: 40 }), label: text('Words that take more than the one line drawn', { width: 'fill' }) }, variants: [] },
};
const SETTINGS = { ...HOUSE, elements: { Action: 'button', 'Icon action': 'button', Field: 'input', Link: 'a' }, textEntry: { placeholder: 'Placeholder', value: 'Value' }, checkedAxis: null };
const library = contractLibrary(Object.entries(CONTRACTS).map(([folder, c]) => [folder, recordSettings({ contract: 1, ...c }, SETTINGS)]));
const drawn = drawnAll(library, { settingsOf: () => SETTINGS, dir: null });
const COLOURS = { '--c-ink': '#595959', '--c-ground': '#fff', '--c-focus': '#000', '--c-chosen': '#bbb' };
const tokens = (more = {}) => `:root { ${Object.entries({ ...COLOURS, ...more }).map(([k, v]) => `${k}: ${v};`).join(' ')} --t-md-font-family: sans-serif; --t-md-font-size: 14px; }`;
/* The same colours as the token build writes them, in two modes the project says are its light and its dark, by names that
   say neither; null where Style Dictionary is not installed (tools/tokens, `pnpm install`), a skip. */
const sd = (() => { try { return createRequire(new URL('../tokens/package.json', import.meta.url)).resolve('style-dictionary'); } catch { return null; } })();
const builtTokens = async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'access-facts-'));
  try {
    fs.mkdirSync(path.join(dir, 'tier'));
    for (const [mode, ground, ink] of [['chalk', '#ffffff', '#000000'], ['slate', '#000000', '#ffffff']]) fs.writeFileSync(path.join(dir, 'tier', `${mode}.json`), JSON.stringify({ tier: { c: { ground: { $type: 'color', $value: ground }, ink: { $type: 'color', $value: ink } } } }));
    const made = await buildTokens((await import(pathToFileURL(sd).href)).default, { tokens: dir, out: '', write: false, modes: { Tier: { colorScheme: { light: 'Chalk', dark: 'Slate' } } } });
    return `${made.get('_tokens.scss')}\n:root { --t-md-font-family: sans-serif; --t-md-font-size: 14px; }`;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
const files = (tokensCss) => siteFiles(library, { tokensCss, settingsOf: () => SETTINGS, drawn });

const browser = await launch({});
const sites = [];
try {
  const tab = await attach(await newPage(browser.endpoint));
  await viewport(tab, 400, 200);
  /* The site opened, as generated or with one file changed (a change that changes nothing is an error, never a pass). */
  const open = async ({ tokensCss = tokens(), spoil = null } = {}) => {
    const made = files(tokensCss);
    if (spoil) { const [file, from, to] = spoil, was = made[file]; made[file] = was.replaceAll(from, to); if (made[file] === was) throw new Error(`nothing in ${file} to spoil: ${from}`); }
    const site = await serveSite(made); sites.push(site);
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready');
    await media(tab, { 'forced-colors': 'none', 'prefers-color-scheme': 'light' });
    await tab.evaluate(`document.documentElement.lang = 'en'; document.title = 'Facts'; document.body.style.cssText = 'margin: 0; background: #fff'; document.getElementById('stage').style.cssText = 'padding: 40px'; true`);
  };
  const show = (...of) => tab.evaluate(`document.getElementById('stage').replaceChildren(...${JSON.stringify(of)}.map(([f, args]) => window.R[f](args || {}))); true`);
  const read = async () => { const r = await a11yRead(tab, '#stage'); if (r.unread) throw new Error(r.unread); return r; };
  const rows = async (combo) => judge(await read(), null, combo).map((r) => r.rule);
  const at = (sel) => tab.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })()`);
  const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  const tabKey = async () => { for (const type of ['keyDown', 'keyUp']) await tab.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 }); };
  const focused = (sel) => tab.evaluate(`document.activeElement === document.querySelector(${JSON.stringify(sel)})`);
  /* Whether the control's edge is drawn: the pixel a px inside its left side, at half its height, is dark. */
  const edge = async (sel) => {
    const b = await at(sel), { width, channels, data } = png(Buffer.from(await screenshot(tab), 'base64')), i = (Math.round(b.y + b.height / 2) * width + Math.round(b.x) + 1) * channels;
    return data[i] + data[i + 1] + data[i + 2] < 384;
  };
  /* One row: `faults` read on the output as it is generated finds none, and on each output spoilt finds some. */
  const holds = async (faults, spoilt) => {
    await open(); const as = await faults();
    const out = [];
    for (const s of spoilt) { await open(s); out.push(await faults(s)); }
    return { is: as.length === 0 && out.length > 0 && out.every((x) => x.length > 0), said: JSON.stringify({ generated: as, spoilt: out }) };
  };
  const css = (from, to) => ({ spoil: ['all.css', from, to] }), js = (folder, from, to) => ({ spoil: [`components/${folder}/${folder}.js`, from, to] });
  let r;

  // ── focus ──
  // (a field's ring is its host's, which holds the input)
  const button = 'ds-action > button', input = 'ds-field > input';
  const byPointer = async (sel, folder, ring = sel) => { await show([folder]); const b = await at(sel); await click(b.x + b.width / 2, b.y + b.height / 2); if (!await focused(sel)) throw new Error(`a click does not focus ${sel}`); return edge(ring); };
  const byTab = async (sel, folder, ring = sel) => { await show([folder]); await tabKey(); if (!await focused(sel)) throw new Error(`Tab does not reach ${sel}`); return edge(ring); };
  r = await holds(async () => [...(await byTab(button, 'action') ? [] : ['no ring from Tab']), ...(await byPointer(button, 'action') ? ['a ring from a click'] : [])], [css(':focus-visible', ':focus')]);
  // covers kb: code-a11y.visible-focus.4
  ok('a button shows its ring to Tab and none to a click: the design\'s focus is :focus-visible', r.is, r.said);
  r = await holds(async () => [...(await byTab(input, 'field', 'ds-field') ? [] : ['no ring from Tab']), ...(await byPointer(input, 'field', 'ds-field') ? [] : ['no ring from a click'])], [css('box-shadow: inset 0 0 0 3px var(--c-focus);', '')]);
  // covers kb: code-a11y.visible-focus.2
  ok('a text input shows its ring however it was focused, by Tab and by a click', r.is, r.said);
  const inForced = async () => { await media(tab, { 'forced-colors': 'active', 'prefers-color-scheme': 'light' }); await show(['action']); const rest = await edge(button), ring = await byTab(button, 'action'); return [...(rest ? ['an edge at rest'] : []), ...(ring ? [] : ['no ring'])]; };
  r = await holds(inForced, [css('outline: 3px solid transparent;', '')]);
  // covers kb: code-a11y.visible-focus.6
  ok('a ring drawn as a shadow is drawn in forced colours, by the outline beside it', r.is, r.said);
  r = await holds(async (s) => { const sheet = s ? drawn.action.sheet.replaceAll(s.spoil[1], s.spoil[2]) : drawn.action.sheet; return [...CSS_GATES['css:outlineNone'](sheet).map((l) => `outline off by its style, line ${l}`), ...(await byTab(button, 'action') ? [] : ['no ring'])]; },
    [css('outline: 3px solid transparent;', 'outline: none;'), css('box-shadow: inset 0 0 0 3px var(--c-focus);', '')]);
  // covers kb: code-a11y.visible-focus.7
  ok('no ring is turned off by outline: none, and the browser\'s is taken away only where another is drawn', r.is, r.said);

  // ── order, targets and hiding ──
  const order = async () => {
    await show(['row']); const x = await read(), seen = await tab.evaluate(`[...document.querySelectorAll('#stage button')].map((b) => b.getBoundingClientRect().x)`);
    return [...judge(x, null).map((y) => y.rule), ...(x.tab.length === 2 ? [] : [`${x.tab.length} stops`]), ...(x.tab.every((s, i) => !i || s.dom > x.tab[i - 1].dom) && seen.every((v, i) => !i || v > seen[i - 1]) ? [] : ['drawn in another order than Tab takes'])];
  };
  r = await holds(order, [css('flex-direction: row;', 'flex-direction: row-reverse;'), js('action', 'h("button", {', 'h("button", { tabindex: "2",')]);
  // covers kb: code-a11y.keyboard-access-and-modified-clicks.4 design-a11y.focus-order-and-reading-order.9
  ok('two controls in a row are reached in the order they are drawn, none by a positive tabindex', r.is, r.said);
  const hit = async () => {
    await show(['icon-action', { 'aria-label': 'Add' }], ['icon-action', { 'aria-label': 'Copy' }]);
    const g = await at('ds-icon-action [data-part="glyph"]'), on = await tab.evaluate(`!!(document.elementFromPoint(${g.x - 8}, ${g.y - 8}) || document.body).closest('button')`);
    return [...await rows(), ...(on ? [] : ['a press beside the glyph misses the button'])];
  };
  r = await holds(hit, [css(/(ds-icon-action > button \{[^}]*?)inline-size: 2.5rem;([^}]*?)block-size: 2.5rem;/g, '$1$2')]);
  // covers kb: design-a11y.target-size.4
  ok('an icon button takes a press beside its glyph: its area is its own, not the glyph\'s', r.is, r.said);
  const hidden = async () => {
    await show(['picture']); const marks = await tab.send('Accessibility.getFullAXTree'), said = marks.nodes.filter((x) => !x.ignored && x.role && x.role.value === 'StaticText').map((x) => x.name.value);
    const m = await tab.evaluate(`(() => { const e = document.querySelector('ds-picture > [data-part="mark"]'); return { seen: e.checkVisibility() && e.getBoundingClientRect().width > 0, kept: e.getAttribute('aria-hidden') === 'true' }; })()`);
    return [...(said.join() === 'Words' ? [] : [`a screen reader is given ${said.join()}`]), ...(m.seen ? [] : ['the picture is hidden from sight']), ...(m.kept ? [] : ['the picture is given to a screen reader'])];
  };
  r = await holds(hidden, [js('picture', '(note) &&', ''), js('picture', '"aria-hidden": "true"', 'hidden: true'), js('picture', ', "aria-hidden": "true"', '')]);
  // covers kb: code-a11y.hidden-content.1
  ok('a part switched off is kept from everyone, a decoration from a screen reader alone', r.is, r.said);

  // ── names and links ──
  const named = async () => { await show(['action', { label: 'Save', 'aria-label': 'Save now', 'aria-labelledby': 'said' }]); await tab.evaluate(`document.getElementById('stage').insertAdjacentHTML('beforeend', '<p id="said">Save the draft</p>'); true`); return (await read()).nodes.filter((x) => x.role === 'button' && x.name !== 'Save the draft').map((x) => `named ${x.name}`); };
  r = await holds(named, [js('action', '...rest, type', '...rest, "aria-labelledby": null, type')]);
  // covers kb: code-a11y.accessible-names-and-descriptions.5
  ok('a button given aria-labelledby and aria-label is named by the first, over its own words', r.is, r.said);
  const opened = async (s) => {
    await show(['link', { href: '#there' }]); const b = await at('ds-link > a');
    await tab.evaluate(`window.stopped = null; addEventListener('click', (e) => { window.stopped = e.defaultPrevented; e.preventDefault(); }, { once: true }); true`);
    for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x: b.x + b.width / 2, y: b.y + b.height / 2, button: 'left', clickCount: 1, modifiers: process.platform === 'darwin' ? 4 : 2 });
    const src = s ? drawn.link.markup.replaceAll(s.spoil[1], s.spoil[2]) : drawn.link.markup;
    return [...(modifiedClicks(src) ? ['a handler takes a modified click'] : []), ...(await tab.evaluate('window.stopped') === false ? [] : ['the browser is kept from the click'])];
  };
  r = await holds(opened, [js('link', 'h("a", { ...rest }', 'h("a", { ...rest, onClick: (e) => { e.preventDefault(); location.href = rest.href; } }')]);
  // covers kb: code-a11y.keyboard-access-and-modified-clicks.3 code-a11y.keyboard-access-and-modified-clicks.7
  ok('a modified click on a link is the browser\'s: nothing generated takes it', r.is, r.said);

  // ── contrast ──
  const dark = (ink) => `${tokens()} @media (prefers-color-scheme: dark) { :root { --c-ground: #000; --c-ink: ${ink}; } }`;
  const inModes = async () => { const out = []; for (const scheme of ['light', 'dark']) { await media(tab, { 'forced-colors': 'none', 'prefers-color-scheme': scheme }); await show(['surface']); out.push(...(await rows()).map((x) => `${scheme}: ${x}`)); } return out; };
  const pass = tokens({ '--c-ink': '#767676' }), fail = tokens({ '--c-ink': '#777777' });
  await open({ tokensCss: pass }); await show(['surface']); const over = await rows();
  await open({ tokensCss: fail }); await show(['surface']); const under = await rows();
  // covers kb: design-a11y.colour-independence-and-contrast.6
  ok('text at 4.54:1 passes and at 4.48:1 fails, though both round to 4.5', over.length === 0 && under.join() === 'axe:color-contrast', JSON.stringify({ over, under }));
  await open({ tokensCss: dark('#fff') }); const both = await inModes();
  await open({ tokensCss: dark('#555') }); const one = await inModes();
  // covers kb: design-a11y.colour-independence-and-contrast.2
  ok('text is measured on its own ground in each mode: one that fails in the dark alone is found there alone', both.length === 0 && one.join() === 'dark: axe:color-contrast', JSON.stringify({ both, one }));
  await open(); await show(['surface', { faded: false }]); const whole = await rows();
  await show(['surface', { faded: true }]); const faded = await rows();
  // covers kb: design-a11y.colour-independence-and-contrast.8
  ok('text in a box drawn at half opacity is measured as it lands, though its tokens pass', whole.length === 0 && faded.join() === 'axe:color-contrast', JSON.stringify({ whole, faded }));
  if (sd) {
    const tokensCss = await builtTokens();
    // (`Canvas` is the ground the browser gives its own parts, https://drafts.csswg.org/css-color-4/#css-system-colors, picked by color-scheme)
    const native = async () => {
      const out = [];
      for (const system of ['light', 'dark']) for (const [where, mode] of [['page', null], ['page', 'chalk'], ['page', 'slate'], ['part', 'chalk'], ['part', 'slate']]) {
        await media(tab, { 'forced-colors': 'none', 'prefers-color-scheme': system }); await show(['surface']);
        const [ours, theirs] = await tab.evaluate(`(() => {
          const page = document.documentElement, stage = document.getElementById('stage'), at = ${where === 'page'} ? page : stage;
          for (const e of [page, stage]) e.removeAttribute('data-tier'); if (${JSON.stringify(mode)}) at.setAttribute('data-tier', ${JSON.stringify(mode)});
          stage.insertAdjacentHTML('beforeend', '<i id="own" style="background: Canvas"></i>');
          return [document.querySelector('ds-surface'), document.getElementById('own')].map((e) => getComputedStyle(e).backgroundColor.match(/[\\d.]+/g).slice(0, 3).reduce((a, x) => a + Number(x), 0) < 384);
        })()`);
        if (ours !== theirs) out.push(`${system} system, ${where} ${mode || 'unchosen'}: ${theirs ? 'dark' : 'light'} controls on a ${ours ? 'dark' : 'light'} ground`);
      }
      return out;
    };
    await open({ tokensCss }); const follows = await native(), spoilt = [];
    for (const to of ['', 'color-scheme: light dark;']) { await open({ tokensCss: tokensCss.replaceAll(/(?<![-\w])color-scheme: (?:light|dark);/g, to) }); spoilt.push(await native()); }
    // covers kb: code-a11y.reduced-motion-and-colour-scheme-in-code.3 code-a11y.reduced-motion-and-colour-scheme-in-code.7
    ok('the browser\'s own parts take the theme\'s ground, chosen by the system, on the page or on a part, from the built tokens', follows.length === 0 && spoilt.every((x) => x.length > 0), JSON.stringify({ follows, spoilt }));
  } else console.log('skip: style-dictionary is not installed in tools/tokens (`pnpm install` there): the built tokens\' color-scheme is not read');
  const dimmed = async () => { await show(['action', { disabled: true }]); const o = await tab.evaluate(`['ds-action > button', 'ds-action [data-part="label"]'].map((s) => Number(getComputedStyle(document.querySelector(s)).opacity))`); return [...await rows({ disabled: true }), ...(o.join() === '0.3,1' ? [] : [`dimmed ${o.join(' and ')}`])]; };
  r = await holds(dimmed, [js('action', 'disabled: disabled', '"data-disabled": String(disabled)'), css('--ds-dim: 1;', 'opacity: 0.3;')]);
  // covers kb: design-a11y.colour-independence-and-contrast.9
  ok('a disabled button is disabled to a screen reader and dimmed once, so its text owes no contrast', r.is, r.said);

  // ── what today's output breaks: each fact is waived in coverage.json as broken. One that no longer breaks is red here,
  // so its waiver goes with its fix: its case is written above, tagged, and its line here taken out ──
  const broken = (what, still) => ok(`waived as broken, and still is: ${what}`, still, 'it holds now: write its case, and take its fact out of coverage.json');
  await open(); await media(tab, { 'forced-colors': 'active', 'prefers-color-scheme': 'light' });
  const shot = async (args) => { await show(['choice', args]); return screenshot(tab); };
  broken('chosen by its fill alone, a choice looks unchosen in forced colours', await shot({ selected: true }) === await shot({ selected: false }));
  broken('a transition is written with no reduced form', unreducedMotion(drawn.moving.sheet, drawn.moving.markup, BASE).length > 0);
  await show(['fixed']);
  broken('text runs out of a box of a stated height', await tab.evaluate(`(() => { const b = document.querySelector('ds-fixed'); return b.scrollHeight > b.clientHeight; })()`));
} finally { for (const s of sites) await s.close(); await browser.close(); }
console.log(`test-access-facts: ${n - bad} of ${n} passed`);
process.exit(bad ? 1 : sd ? 0 : 77);
